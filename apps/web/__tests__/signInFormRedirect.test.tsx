// @vitest-environment jsdom
import { ANALYTICS_EVENT } from "@repo/analytics/events";
import { globalTranslations } from "@repo/internationalization/translations/global";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    authState,
    envMock,
    pushMock,
    signInMutateMock,
    googleSignInMutateMock,
    isNewAccountMock,
    setAuthorizationHeaderMock,
    trackEventMock,
} = vi.hoisted(() => ({
    authState: {
        user: null as { id: string } | null,
        loading: false,
    },
    envMock: { NEXT_PUBLIC_APP_URL: undefined as string | undefined },
    pushMock: vi.fn(),
    signInMutateMock: vi.fn(),
    googleSignInMutateMock: vi.fn(),
    isNewAccountMock: vi.fn(),
    setAuthorizationHeaderMock: vi.fn(),
    trackEventMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("@repo/analytics/events-context", () => ({
    useAnalyticsEvent: () => trackEventMock,
}));

vi.mock("@repo/auth/client", () => ({
    isNewAccount: (...args: unknown[]) => isNewAccountMock(...args),
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        user: authState.user,
        loading: authState.loading,
        signIn: { isPending: false, mutate: signInMutateMock },
        signInWithGoogle: { isPending: false, mutate: googleSignInMutateMock },
    }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        setAuthorizationHeader: (...args: unknown[]) =>
            setAuthorizationHeaderMock(...args),
    },
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "en" }),
    usePathname: () => "/en/sign-in",
    useRouter: () => ({ push: pushMock }),
}));

vi.mock("next/link", () => ({
    default: ({
        children,
        ...props
    }: {
        children: ReactNode;
        [prop: string]: unknown;
    }) => <a {...props}>{children}</a>,
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { SignInFormClient } = await import(
    "@/app/[locale]/sign-in/components/sign-in-form-client"
);

const signInCopy = globalTranslations.en.apps.web.pages.signIn;
const SIGNED_IN_USER = { id: "user-1" };
const VALID_EMAIL = "qa-web-auth-forms@example.com";
const VALID_PASSWORD = "valid-password";

function tree() {
    return (
        <LocaleProvider>
            <SignInFormClient />
        </LocaleProvider>
    );
}

function inputNamed(container: HTMLElement, name: string): HTMLInputElement {
    const input = container.querySelector<HTMLInputElement>(
        `input[name="${name}"]`
    );
    if (!input) {
        throw new Error(`no input named "${name}" was rendered`);
    }
    return input;
}

beforeEach(() => {
    vi.clearAllMocks();
    authState.user = null;
    authState.loading = false;
    envMock.NEXT_PUBLIC_APP_URL = undefined;
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe("web SignInFormClient redirect", () => {
    it("sends a visitor who arrives already signed in to the locale home", () => {
        authState.user = SIGNED_IN_USER;

        render(tree());

        expect(pushMock).toHaveBeenCalledWith("/en");
    });

    it("sends a visitor who arrives already signed in to the panel home when the panel is configured", () => {
        const assignMock = vi.fn();
        vi.stubGlobal("location", { ...window.location, assign: assignMock });
        envMock.NEXT_PUBLIC_APP_URL = "https://app.example.com/";
        authState.user = SIGNED_IN_USER;

        render(tree());

        expect(assignMock).toHaveBeenCalledWith("https://app.example.com/en");
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("stays on the form while nobody is signed in", () => {
        render(tree());

        expect(pushMock).not.toHaveBeenCalled();
        expect(
            screen.getByRole("button", { name: signInCopy.form.submit })
        ).toBeTruthy();
    });

    it("waits for the auth state to settle before navigating", () => {
        authState.user = SIGNED_IN_USER;
        authState.loading = true;

        render(tree());

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("leaves the navigation of an e-mail sign-in started on this screen to the auth provider", async () => {
        const { container, rerender } = render(tree());
        fireEvent.change(inputNamed(container, "email"), {
            target: { value: VALID_EMAIL },
        });
        fireEvent.change(inputNamed(container, "password"), {
            target: { value: VALID_PASSWORD },
        });
        fireEvent.click(
            screen.getByRole("button", { name: signInCopy.form.submit })
        );
        await waitFor(() => expect(signInMutateMock).toHaveBeenCalledTimes(1));
        expect(signInMutateMock.mock.calls[0]?.[0]).toEqual({
            email: VALID_EMAIL,
            password: VALID_PASSWORD,
        });

        authState.user = SIGNED_IN_USER;
        rerender(tree());

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("leaves the navigation of a Google sign-in started on this screen to the auth provider", () => {
        const { rerender } = render(tree());
        fireEvent.click(
            screen.getByRole("button", { name: signInCopy.googleSignIn })
        );
        expect(googleSignInMutateMock).toHaveBeenCalledTimes(1);

        authState.user = SIGNED_IN_USER;
        rerender(tree());

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("sends home a user who signs in elsewhere after an attempt here was refused", async () => {
        const { container, rerender } = render(tree());
        fireEvent.change(inputNamed(container, "email"), {
            target: { value: VALID_EMAIL },
        });
        fireEvent.change(inputNamed(container, "password"), {
            target: { value: VALID_PASSWORD },
        });
        fireEvent.click(
            screen.getByRole("button", { name: signInCopy.form.submit })
        );
        await waitFor(() => expect(signInMutateMock).toHaveBeenCalledTimes(1));

        authState.user = SIGNED_IN_USER;
        rerender(tree());
        expect(pushMock).not.toHaveBeenCalled();

        authState.user = null;
        rerender(tree());
        expect(
            screen.getByRole("button", { name: signInCopy.form.submit })
        ).toBeTruthy();

        authState.user = SIGNED_IN_USER;
        rerender(tree());

        expect(pushMock).toHaveBeenCalledWith("/en");
    });

    it("leaves e-mail validation to the translated form messages instead of the browser bubble", async () => {
        const { container } = render(tree());

        expect(container.querySelector("form")?.noValidate).toBe(true);

        fireEvent.change(inputNamed(container, "email"), {
            target: { value: "abc" },
        });
        fireEvent.change(inputNamed(container, "password"), {
            target: { value: VALID_PASSWORD },
        });
        fireEvent.click(
            screen.getByRole("button", { name: signInCopy.form.submit })
        );

        expect(
            await screen.findByText(signInCopy.validation.emailInvalid)
        ).toBeTruthy();
        expect(signInMutateMock).not.toHaveBeenCalled();
    });

    it("hands the session and its Authorization header to the auth provider", async () => {
        isNewAccountMock.mockReturnValue(true);
        const { container } = render(tree());
        fireEvent.change(inputNamed(container, "email"), {
            target: { value: VALID_EMAIL },
        });
        fireEvent.change(inputNamed(container, "password"), {
            target: { value: VALID_PASSWORD },
        });
        fireEvent.click(
            screen.getByRole("button", { name: signInCopy.form.submit })
        );
        await waitFor(() => expect(signInMutateMock).toHaveBeenCalledTimes(1));
        expect(signInMutateMock.mock.calls[0]?.[0]).toEqual({
            email: VALID_EMAIL,
            password: VALID_PASSWORD,
        });

        fireEvent.click(
            screen.getByRole("button", { name: signInCopy.googleSignIn })
        );
        const googleOptions = googleSignInMutateMock.mock.calls[0]?.[1] as {
            onSuccess: (credential: unknown) => unknown;
        };
        const credential = {
            user: { getIdToken: () => Promise.resolve("id-token") },
        };
        await googleOptions.onSuccess(credential);

        expect(trackEventMock).toHaveBeenCalledWith(ANALYTICS_EVENT.signUp, {
            method: "google",
        });
        expect(setAuthorizationHeaderMock).not.toHaveBeenCalled();
    });
});

// @vitest-environment jsdom
import { PASSWORD_MIN_LENGTH } from "@repo/shared/utils/helpers/passwordPolicy";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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
    envMock,
    signUpApiMock,
    signInMutateMock,
    sendEmailVerificationMock,
    assignMock,
} = vi.hoisted(() => ({
    envMock: { NEXT_PUBLIC_APP_URL: undefined as string | undefined },
    signUpApiMock: vi.fn(),
    signInMutateMock: vi.fn(),
    sendEmailVerificationMock: vi.fn(),
    assignMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("@repo/analytics/events-context", () => ({
    useAnalyticsEvent: () => vi.fn(),
}));

vi.mock("@repo/auth/client", () => ({ isNewAccount: () => false }));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        loading: false,
        user: null,
        signIn: { isPending: false, mutate: signInMutateMock },
        signInWithGoogle: { isPending: false, mutateAsync: vi.fn() },
    }),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: vi.fn(), successAlert: vi.fn() }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        setAuthorizationHeader: vi.fn(),
        authApi: {
            signUp: (...args: unknown[]) => signUpApiMock(...args),
            sendEmailVerification: (...args: unknown[]) =>
                sendEmailVerificationMock(...args),
        },
    },
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "es" }),
    usePathname: () => "/es/sign-up",
    useRouter: () => ({ push: vi.fn() }),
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
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);
const { SignUpFormClient } = await import(
    "@/app/[locale]/sign-up/components/sign-up-form-client"
);

const signUpCopy = globalTranslations.es.apps.web.pages.signUp;
const EMAIL = "qa-signup-code@example.com";
const PASSWORD = "a".repeat(PASSWORD_MIN_LENGTH);
const APP_URL = "http://localhost:3000/";
const originalLocation = window.location;

type SignInOptions = { onSuccess?: () => void } | undefined;

function inputNamed(name: string): HTMLInputElement {
    const input = document.querySelector<HTMLInputElement>(
        `input[name="${name}"]`
    );
    if (!input) {
        throw new Error(`the ${name} field was not rendered`);
    }
    return input;
}

async function signUpAndSignIn(): Promise<unknown> {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    render(
        <QueryClientProvider client={queryClient}>
            <LocaleProvider>
                <SignUpFormClient available />
            </LocaleProvider>
        </QueryClientProvider>
    );
    fireEvent.change(inputNamed("email"), { target: { value: EMAIL } });
    fireEvent.change(inputNamed("password"), { target: { value: PASSWORD } });
    fireEvent.change(inputNamed("confirmPassword"), {
        target: { value: PASSWORD },
    });
    fireEvent.click(
        screen.getByRole("button", { name: signUpCopy.form.submit })
    );
    await waitFor(() => expect(signInMutateMock).toHaveBeenCalledTimes(1));
    const [credentials, options] = signInMutateMock.mock.calls[0] as [
        unknown,
        SignInOptions,
    ];
    options?.onSuccess?.();
    return credentials;
}

beforeEach(() => {
    vi.clearAllMocks();
    envMock.NEXT_PUBLIC_APP_URL = APP_URL;
    Object.defineProperty(window, "location", {
        configurable: true,
        value: { ...originalLocation, assign: assignMock },
    });
});

afterEach(() => {
    cleanup();
    Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
    });
});

describe("landing sign-up and the email verification code", () => {
    it("asks the API for the code in the browsing language and sends the visitor to the app's code screen", async () => {
        signUpApiMock.mockResolvedValue({
            created: true,
            emailVerificationRequired: true,
        });

        const signInCredentials = await signUpAndSignIn();

        expect(signInCredentials).toEqual({ email: EMAIL, password: PASSWORD });
        expect(signUpApiMock).toHaveBeenCalledWith({
            email: EMAIL,
            password: PASSWORD,
            locale: "es",
        });
        expect(assignMock).toHaveBeenCalledWith(
            "http://localhost:3000/es/confirm-email"
        );
        expect(sendEmailVerificationMock).not.toHaveBeenCalled();
    });

    it("stays on the landing when the fork sends no email", async () => {
        signUpApiMock.mockResolvedValue({
            created: true,
            emailVerificationRequired: false,
        });

        await signUpAndSignIn();

        expect(assignMock).not.toHaveBeenCalled();
    });

    it("stays on the landing without the app address", async () => {
        envMock.NEXT_PUBLIC_APP_URL = undefined;
        signUpApiMock.mockResolvedValue({
            created: true,
            emailVerificationRequired: true,
        });

        await signUpAndSignIn();

        expect(assignMock).not.toHaveBeenCalled();
    });
});

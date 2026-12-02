import { globalTranslations } from "@repo/internationalization/translations/global";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { signUpApiMock } = vi.hoisted(() => ({ signUpApiMock: vi.fn() }));

vi.mock("@tanstack/react-query", () => ({
    useMutation: () => ({ isPending: false, mutate: vi.fn() }),
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        loading: false,
        user: null,
        signIn: { isPending: false, mutate: vi.fn() },
        signInWithGoogle: { isPending: false, mutate: vi.fn() },
    }),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: vi.fn(),
        infoAlert: vi.fn(),
        successAlert: vi.fn(),
        warningAlert: vi.fn(),
    }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        authApi: {
            signUp: (...args: unknown[]) => signUpApiMock(...args),
        },
    },
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "en" }),
    usePathname: () => "/en/sign-up",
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
const { SignUpFormClient } = await import(
    "@/app/[locale]/sign-up/components/sign-up-form-client"
);

const signUpCopy = globalTranslations.en.apps.web.pages.signUp;

function asHtmlText(text: string): string {
    return text.replaceAll("'", "&#x27;");
}

function renderForm(available: boolean): string {
    return renderToString(
        <LocaleProvider>
            <SignUpFormClient available={available} />
        </LocaleProvider>
    );
}

beforeEach(() => {
    signUpApiMock.mockReset();
});

describe("sign-up form without the API", () => {
    it("replaces the email form with the unavailable notice", () => {
        const html = renderForm(false);

        expect(html).toContain(signUpCopy.unavailable.title);
        expect(html).toContain(asHtmlText(signUpCopy.unavailable.description));
        expect(html).not.toContain('type="email"');
        expect(html).not.toContain('type="submit"');
        expect(html).not.toContain(signUpCopy.orContinueWith);
        expect(signUpApiMock).not.toHaveBeenCalled();
    });

    it("keeps the Google button and the sign-in link", () => {
        const html = renderForm(false);

        expect(html).toContain(signUpCopy.googleSignIn);
        expect(html).toContain('href="/en/sign-in"');
    });
});

describe("sign-up form with the API", () => {
    it("shows the email form and no unavailable notice", () => {
        const html = renderForm(true);

        expect(html).toContain('type="email"');
        expect(html).toContain('type="submit"');
        expect(html).not.toContain(signUpCopy.unavailable.title);
    });
});

// @vitest-environment jsdom
import type { SignInMethod } from "@repo/auth/last-sign-in-method";
import { globalTranslations } from "@repo/internationalization/translations/global";
import { type Locale, locales } from "@repo/internationalization/utils";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { params } = vi.hoisted(() => ({
    params: { locale: "en" } as Record<string, string>,
}));

vi.mock("@/env", () => ({ env: { NEXT_PUBLIC_APP_URL: undefined } }));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        user: null,
        loading: false,
        signIn: { isPending: false, mutate: vi.fn() },
        signInWithGoogle: { isPending: false, mutate: vi.fn() },
    }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { setAuthorizationHeader: vi.fn() },
}));

vi.mock("next/navigation", () => ({
    useParams: () => params,
    usePathname: () => `/${params.locale}/sign-in`,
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
const { SignInFormClient } = await import(
    "@/app/[locale]/sign-in/components/sign-in-form-client"
);

function renderSignIn(lastSignInMethod: SignInMethod | null, locale: Locale) {
    params.locale = locale;
    render(
        <LocaleProvider>
            <SignInFormClient lastSignInMethod={lastSignInMethod} />
        </LocaleProvider>
    );
}

const copyIn = (locale: Locale) => ({
    signIn: globalTranslations[locale].apps.web.pages.signIn,
    lastUsed: globalTranslations[locale].packages.auth.lastUsedSignInMethod,
});

const markedButtons = (lastUsed: string) =>
    screen
        .getAllByRole("button")
        .filter((button) => button.textContent?.includes(lastUsed));

afterEach(cleanup);

describe("selo do último método no login da landing", () => {
    it.each(locales)("google.com marca o botão do Google em %s", (locale) => {
        const { signIn, lastUsed } = copyIn(locale);
        renderSignIn("google.com", locale);

        expect(
            screen.getByRole("button", {
                name: `${signIn.googleSignIn} ${lastUsed}`,
            })
        ).toBeTruthy();
        expect(markedButtons(lastUsed)).toHaveLength(1);
    });

    it("password marca o botão de envio", () => {
        const { signIn, lastUsed } = copyIn("en");
        renderSignIn("password", "en");

        expect(
            screen.getByRole("button", {
                name: `${signIn.form.submit} ${lastUsed}`,
            })
        ).toBeTruthy();
        expect(markedButtons(lastUsed)).toHaveLength(1);
    });

    it.each(["github.com", "microsoft.com", "emailLink"] as const)(
        "%s, que a landing não oferece, não mostra selo",
        (method) => {
            const { lastUsed } = copyIn("en");
            renderSignIn(method, "en");

            expect(markedButtons(lastUsed)).toHaveLength(0);
        }
    );

    it("sem método gravado, nenhum selo", () => {
        const { lastUsed } = copyIn("en");
        renderSignIn(null, "en");

        expect(markedButtons(lastUsed)).toHaveLength(0);
    });
});

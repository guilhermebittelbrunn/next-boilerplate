import { globalTranslations } from "@repo/internationalization/translations/global";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookieValues } = vi.hoisted(() => ({
    cookieValues: new Map<string, string>(),
}));

vi.mock("next/headers", () => ({
    cookies: () =>
        Promise.resolve({
            get: (name: string) => {
                const value = cookieValues.get(name);
                return value === undefined ? undefined : { name, value };
            },
        }),
}));

vi.mock("@repo/seo/metadata", () => ({
    createMetadata: (value: unknown) => value,
}));

vi.mock(
    "@/app/[locale]/(unauthenticated)/sign-in/components/SignInForm",
    () => ({
        SignInForm: () => null,
    })
);

vi.mock(
    "@/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient",
    () => ({ default: () => null })
);

const { default: SignIn, generateMetadata: generateSignInMetadata } =
    await import("@/app/[locale]/(unauthenticated)/sign-in/page");
const { default: SignUp, generateMetadata: generateSignUpMetadata } =
    await import("@/app/[locale]/(unauthenticated)/sign-up/page");
const { SignInForm } = await import(
    "@/app/[locale]/(unauthenticated)/sign-in/components/SignInForm"
);
const { default: SignUpFormClient } = await import(
    "@/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient"
);

type PageElement = {
    type: unknown;
    props: { redirect: string | null; lastSignInMethod?: string | null };
};

beforeEach(() => {
    cookieValues.clear();
});

const pages = [
    {
        name: "sign-in",
        Page: SignIn,
        Form: SignInForm,
        generateMetadata: generateSignInMetadata,
        metaKey: "signIn",
    },
    {
        name: "sign-up",
        Page: SignUp,
        Form: SignUpFormClient,
        generateMetadata: generateSignUpMetadata,
        metaKey: "signUp",
    },
] as const;

async function render(
    Page: (typeof pages)[number]["Page"],
    searchParams: { redirect?: string | string[] }
) {
    return (await Page({
        params: Promise.resolve({ locale: "pt-br" }),
        searchParams: Promise.resolve(searchParams),
    })) as unknown as PageElement;
}

describe.each(pages)(
    "$name page",
    ({ Page, Form, generateMetadata, metaKey }) => {
        it("hands the redirect from the URL to the form", async () => {
            const element = await render(Page, {
                redirect: "/pt-br/account?tab=billing&plan=price_1",
            });

            expect(element.type).toBe(Form);
            expect(element.props.redirect).toBe(
                "/pt-br/account?tab=billing&plan=price_1"
            );
        });

        it("hands no redirect when the URL has none", async () => {
            const element = await render(Page, {});

            expect(element.props.redirect).toBeNull();
        });

        it("hands no redirect when the parameter repeats", async () => {
            const element = await render(Page, {
                redirect: ["/pt-br/account", "/pt-br/entities"],
            });

            expect(element.props.redirect).toBeNull();
        });

        it.each(["pt-br", "en", "es"] as const)(
            "reads the metadata from the app namespace in %s",
            async (locale) => {
                const metadata = await generateMetadata({
                    params: Promise.resolve({ locale }),
                });

                expect(metadata).toBe(
                    globalTranslations[locale].apps.app.pages[metaKey].meta
                );
            }
        );
    }
);

describe("último método de login nas páginas de entrada", () => {
    it("o login entrega ao formulário o método lido do cookie", async () => {
        cookieValues.set("bp:last-sign-in-method", "github.com");

        const element = await render(SignIn, {});

        expect(element.props.lastSignInMethod).toBe("github.com");
    });

    it("o login descarta um valor desconhecido no cookie", async () => {
        cookieValues.set("bp:last-sign-in-method", "xyz");

        const element = await render(SignIn, {});

        expect(element.props.lastSignInMethod).toBeNull();
    });

    it("o login sem cookie não entrega método", async () => {
        const element = await render(SignIn, {});

        expect(element.props.lastSignInMethod).toBeNull();
    });

    it("o cadastro não recebe o método, mesmo com o cookie gravado", async () => {
        cookieValues.set("bp:last-sign-in-method", "password");

        const element = await render(SignUp, {});

        expect(element.props).not.toHaveProperty("lastSignInMethod");
    });
});

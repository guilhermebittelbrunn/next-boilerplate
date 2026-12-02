import { afterEach, describe, expect, it, vi } from "vitest";

const { cookieValue } = vi.hoisted(() => ({
    cookieValue: { current: undefined as string | undefined },
}));

vi.mock("next/headers", () => ({
    cookies: async () => ({
        get: (name: string) =>
            name === "bp:last-sign-in-method" &&
            cookieValue.current !== undefined
                ? { name, value: cookieValue.current }
                : undefined,
    }),
}));

vi.mock("@repo/internationalization/server", () => ({
    getDictionary: vi.fn(),
}));

vi.mock("@/app/[locale]/sign-in/components/sign-in-form", () => ({
    SignInForm: () => null,
}));

const { default: SignIn } = await import("@/app/[locale]/sign-in/page");

async function renderedLastSignInMethod(value: string | undefined) {
    cookieValue.current = value;
    const element = (await SignIn()) as {
        props: { lastSignInMethod: string | null };
    };
    return element.props.lastSignInMethod;
}

afterEach(() => {
    cookieValue.current = undefined;
});

describe("landing sign-in page", () => {
    it.each(["password", "google.com", "github.com", "emailLink"])(
        "passes the remembered method %s to the form",
        async (method) => {
            expect(await renderedLastSignInMethod(method)).toBe(method);
        }
    );

    it("passes null when the cookie is absent", async () => {
        expect(await renderedLastSignInMethod(undefined)).toBeNull();
    });

    it.each(["xyz", "GitHub.com", "", "<script>alert(1)</script>"])(
        "discards the unknown cookie value %j",
        async (value) => {
            expect(await renderedLastSignInMethod(value)).toBeNull();
        }
    );
});

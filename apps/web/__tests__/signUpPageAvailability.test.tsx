import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@repo/internationalization/server", () => ({
    getDictionary: vi.fn(),
    getTranslations: vi.fn(),
}));

vi.mock("@/app/[locale]/sign-up/components/sign-up-form", () => ({
    SignUpForm: () => null,
}));

vi.mock("@/shared/lib/signUpAccess", () => ({
    loadSignUpAccess: () => Promise.resolve({ mode: "open", waitlist: false }),
}));

const { default: SignUp } = await import("@/app/[locale]/sign-up/page");

async function renderedAvailability(apiUrl: string | undefined) {
    vi.stubEnv("NEXT_PUBLIC_API_URL", apiUrl);
    const element = await SignUp({
        params: Promise.resolve({ locale: "en" }),
    });
    return (element as { props: { available: boolean } }).props.available;
}

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("sign-up page availability", () => {
    it("shows the email form when the API URL is set", async () => {
        await expect(
            renderedAvailability("http://localhost:3002")
        ).resolves.toBe(true);
    });

    it.each([
        ["absent", undefined],
        ["empty", ""],
    ])(
        "shows the unavailable notice when the API URL is %s",
        async (_case, value) => {
            await expect(renderedAvailability(value)).resolves.toBe(false);
        }
    );
});

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@repo/internationalization/server", () => ({
    getDictionary: vi.fn(),
}));

vi.mock("@/app/[locale]/sign-up/components/sign-up-form", () => ({
    SignUpForm: () => null,
}));

const { default: SignUp } = await import("@/app/[locale]/sign-up/page");

function renderedAvailability(apiUrl: string | undefined) {
    vi.stubEnv("NEXT_PUBLIC_API_URL", apiUrl);
    return (SignUp() as { props: { available: boolean } }).props.available;
}

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("sign-up page availability", () => {
    it("shows the email form when the API URL is set", () => {
        expect(renderedAvailability("http://localhost:3002")).toBe(true);
    });

    it.each([
        ["absent", undefined],
        ["empty", ""],
    ])(
        "shows the unavailable notice when the API URL is %s",
        (_case, value) => {
            expect(renderedAvailability(value)).toBe(false);
        }
    );
});

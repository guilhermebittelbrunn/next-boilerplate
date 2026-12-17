// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const { redirectMock } = vi.hoisted(() => ({
    redirectMock: vi.fn(() => {
        throw new Error("NEXT_REDIRECT");
    }),
}));

vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("@/app/[locale]/(authenticated)/(common)/(pages)/page", () => ({
    default() {
        return null;
    },
}));

const { default: DashboardPage } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/dashboard/page"
);

const { default: CommonHome } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/page"
);

const params = Promise.resolve({ locale: "es" });

afterEach(() => {
    vi.unstubAllEnvs();
    redirectMock.mockClear();
});

describe("/{locale}/dashboard", () => {
    it("renders the common home in the single layout", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        const element = await DashboardPage({ params });

        expect(redirectMock).not.toHaveBeenCalled();
        expect(element.type).toBe(CommonHome);
    });

    it.each([
        ["absent", undefined],
        ["split", "split"],
    ])(
        "sends the visitor to /{locale} with a temporary redirect when the layout is %s",
        async (_label, layout) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);

            await expect(DashboardPage({ params })).rejects.toThrow(
                "NEXT_REDIRECT"
            );
            expect(redirectMock).toHaveBeenCalledWith("/es");
        }
    );
});

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@next/bundle-analyzer", () => ({
    default: () => (sourceConfig: unknown) => sourceConfig,
}));

async function loadConfig(list: string) {
    vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", list);
    vi.resetModules();
    return (await import("@/next.config")).default;
}

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("api build configuration", () => {
    it("loads with a valid list", async () => {
        await expect(loadConfig("pt-br,en")).resolves.toBeDefined();
    });

    it("stops the build on an invalid one", async () => {
        await expect(loadConfig("fr")).rejects.toThrow(
            "NEXT_PUBLIC_LAUNCH_LOCALES"
        );
    });
});

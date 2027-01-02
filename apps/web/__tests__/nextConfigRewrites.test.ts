import { buildAppZoneRewrites } from "@repo/next-config/app-layout";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@next/bundle-analyzer", () => ({
    default: () => (sourceConfig: unknown) => sourceConfig,
}));

type Rewrites = {
    beforeFiles: unknown[];
    afterFiles: unknown[];
    fallback: unknown[];
};

async function loadConfig(layout: string | undefined, zoneUrl?: string) {
    vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);
    vi.stubEnv("APP_ZONE_URL", zoneUrl);
    vi.resetModules();
    return (await import("@/next.config")).default;
}

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe("landing rewrites to the app zone", () => {
    it.each([
        ["absent", undefined],
        ["empty", ""],
        ["split", "split"],
    ])("declares no rewrite when the layout is %s", async (_label, layout) => {
        const nextConfig = await loadConfig(layout, "http://localhost:3000");

        expect(nextConfig.rewrites).toBeUndefined();
    });

    it("rewrites the panel paths before the filesystem in single", async () => {
        const nextConfig = await loadConfig("single", "http://localhost:3000");
        const rewrites = (await nextConfig.rewrites?.()) as Rewrites;

        expect(rewrites.beforeFiles).toEqual(
            buildAppZoneRewrites("http://localhost:3000")
        );
        expect(rewrites.beforeFiles.length).toBeGreaterThan(0);
        expect(rewrites.afterFiles).toEqual([]);
        expect(rewrites.fallback).toEqual([]);
    });

    it.each([
        ["absent", undefined],
        ["empty", ""],
        ["invalid", "not a url"],
    ])(
        "builds without rewrites and warns when APP_ZONE_URL is %s",
        async (_label, zoneUrl) => {
            const warn = vi.spyOn(console, "warn").mockImplementation(vi.fn());

            const nextConfig = await loadConfig("single", zoneUrl);
            const rewrites = (await nextConfig.rewrites?.()) as Rewrites;

            expect(rewrites.beforeFiles).toEqual([]);
            expect(warn).toHaveBeenCalledWith(
                expect.stringContaining("APP_ZONE_URL")
            );
        }
    );

    it("does not change the shared config object it starts from", async () => {
        vi.stubEnv("NODE_ENV", "production");
        await loadConfig("single", "http://localhost:3000");
        const { config } = await import("@repo/next-config");

        expect(config.redirects).toBeUndefined();
        expect(config.rewrites).toBeUndefined();
    });
});

describe("launch locales at build time", () => {
    it("stops the build on a list without the default language", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "en");
        vi.resetModules();

        await expect(import("@/next.config")).rejects.toThrow(
            "NEXT_PUBLIC_LAUNCH_LOCALES"
        );
    });
});

describe("browser error reporting at build time", () => {
    it.each([
        ["https://public-key@collector.example.com/1", "true"],
        ["", "false"],
        ["nope", "false"],
    ])("publishes only whether %j is a collector", async (dsn, expected) => {
        vi.stubEnv("SENTRY_DSN", dsn);
        vi.resetModules();

        const { env } = (await import("@/next.config")).default;

        expect(env).toEqual({ CLIENT_ERROR_REPORTING_ENABLED: expected });
    });
});

// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const GOOGLE_AVATAR_PATTERN = {
    protocol: "https",
    hostname: "lh3.googleusercontent.com",
};

async function loadImagesConfig(bucket: string | undefined) {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", bucket);
    vi.resetModules();
    return (await import("@/next.config")).default.images;
}

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("app image optimizer hosts", () => {
    it("serves only the product bucket from Cloud Storage", async () => {
        const images = await loadImagesConfig("demo.appspot.com");

        expect(images?.remotePatterns).toEqual([
            GOOGLE_AVATAR_PATTERN,
            {
                protocol: "https",
                hostname: "storage.googleapis.com",
                pathname: "/demo.appspot.com/**",
            },
        ]);
    });

    it("trims the bucket name before building the path", async () => {
        const images = await loadImagesConfig("  demo.appspot.com  ");

        expect(images?.remotePatterns).toContainEqual(
            expect.objectContaining({ pathname: "/demo.appspot.com/**" })
        );
    });

    it.each([
        ["absent", undefined],
        ["empty, the way the example env ships it", ""],
        ["only whitespace", "   "],
    ])(
        "leaves Cloud Storage out when the bucket is %s",
        async (_label, bucket) => {
            const images = await loadImagesConfig(bucket);

            expect(images?.remotePatterns).toEqual([GOOGLE_AVATAR_PATTERN]);
        }
    );

    it("declares no host through the deprecated domains list", async () => {
        const images = await loadImagesConfig("demo.appspot.com");

        expect(images?.domains).toBeUndefined();
    });
});

describe("app as a zone of the single layout", () => {
    async function loadConfig(layout: string | undefined, webUrl?: string) {
        vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "");
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", webUrl);
        vi.resetModules();
        return (await import("@/next.config")).default;
    }

    it("asks for its build files under /app-static, skips the optimizer and trusts the public host for Server Actions", async () => {
        const nextConfig = await loadConfig("single", "https://example.com");

        expect(nextConfig.assetPrefix).toBe("/app-static");
        expect(nextConfig.images?.unoptimized).toBe(true);
        expect(nextConfig.images?.remotePatterns).toEqual([
            GOOGLE_AVATAR_PATTERN,
        ]);
        expect(nextConfig.experimental?.serverActions?.allowedOrigins).toEqual([
            "example.com",
        ]);
    });

    it("trusts no extra origin when the public URL is empty", async () => {
        const nextConfig = await loadConfig("single", "");

        expect(nextConfig.experimental?.serverActions?.allowedOrigins).toEqual(
            []
        );
    });

    it.each([
        ["absent", undefined],
        ["empty", ""],
        ["split", "split"],
    ])("keeps today's config when the layout is %s", async (_label, layout) => {
        const nextConfig = await loadConfig(layout, "https://example.com");

        expect(nextConfig.assetPrefix).toBeUndefined();
        expect(nextConfig.images?.unoptimized).toBeUndefined();
        expect(nextConfig.experimental?.serverActions).toBeUndefined();
        expect(nextConfig.images?.remotePatterns).toEqual([
            GOOGLE_AVATAR_PATTERN,
        ]);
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

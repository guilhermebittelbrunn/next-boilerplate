import { afterEach, describe, expect, it, vi } from "vitest";
import {
    APP_ZONE_LOCALE_SEGMENTS,
    buildAppZoneRewrites,
    commonHomeSuffix,
    getAppLayout,
    isAppZonePath,
} from "../app-layout";

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getAppLayout", () => {
    it.each([
        ["absent", undefined, "split"],
        ["empty", "", "split"],
        ["uppercase", "SINGLE", "split"],
        ["split", "split", "split"],
        ["single", "single", "single"],
    ])("reads %s as %s", (_label, value, expected) => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", value);
        expect(getAppLayout()).toBe(expected);
    });
});

describe("commonHomeSuffix", () => {
    it("keeps the home at the locale root in split", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "split");
        expect(commonHomeSuffix()).toBe("");
    });

    it("moves the home to /dashboard in single", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        expect(commonHomeSuffix()).toBe("/dashboard");
    });
});

describe("isAppZonePath", () => {
    it.each([
        ["/pt-br/entities/create", true],
        ["/pt-br/dashboard", true],
        ["/en/admin/users", true],
        ["/pt-br/sign-in", true],
        ["/pt-br/sign-in/second-factor", true],
        ["/es/invite", true],
        ["/api/auth/session", true],
        ["/api/auth", true],
        ["/api/dictionary/app/es", true],
        ["/api/dictionary/web/es", false],
        ["/app-static/_next/static/a.js", true],
        ["/icon.png", true],
        ["/apple-icon.png", true],
        ["/favicon.ico", true],
        ["/pt-br", false],
        ["/pt-br/", false],
        ["/pt-br/pricing", false],
        ["/pt-br/legal/privacy", false],
        ["/pt-br/entitiesx", false],
        ["/entities", false],
        ["/api", false],
        ["/api/authx", false],
        ["/app-staticx/a.js", false],
        ["/_next/static/a.js", false],
        ["/", false],
    ])("%s → %s", (pathname, expected) => {
        expect(isAppZonePath(pathname)).toBe(expected);
    });
});

describe("buildAppZoneRewrites", () => {
    it.each([
        ["absent", undefined],
        ["empty", ""],
        ["only whitespace", "   "],
        ["not a URL", "app.internal"],
        ["not http", "ftp://app.internal"],
    ])("yields nothing when the destination is %s", (_label, destination) => {
        expect(buildAppZoneRewrites(destination)).toEqual([]);
    });

    it("rewrites every panel segment 1:1 to the app origin", () => {
        const rewrites = buildAppZoneRewrites("https://app.example.vercel.app");

        expect(rewrites).toContainEqual({
            source: "/:locale/entities",
            destination: "https://app.example.vercel.app/:locale/entities",
        });
        expect(rewrites).toContainEqual({
            source: "/:locale/entities/:path+",
            destination:
                "https://app.example.vercel.app/:locale/entities/:path+",
        });
        expect(rewrites).toContainEqual({
            source: "/api/auth",
            destination: "https://app.example.vercel.app/api/auth",
        });
        expect(rewrites).toContainEqual({
            source: "/api/auth/:path+",
            destination: "https://app.example.vercel.app/api/auth/:path+",
        });
        expect(rewrites).toContainEqual({
            source: "/icon.png",
            destination: "https://app.example.vercel.app/icon.png",
        });
        expect(
            rewrites.filter(({ source }) => source.startsWith("/:locale/"))
        ).toHaveLength(APP_ZONE_LOCALE_SEGMENTS.length * 2);
    });

    it("never uses an optional path segment, which Vercel compiles into a trailing slash", () => {
        for (const { source, destination } of buildAppZoneRewrites(
            "https://app.example.vercel.app"
        )) {
            expect(source).not.toContain(":path*");
            expect(destination).not.toContain(":path*");
            expect(destination.endsWith("/")).toBe(false);
        }
    });

    it("drops a trailing slash and any path from the destination", () => {
        const [first] = buildAppZoneRewrites("http://localhost:3000/ignored/");

        expect(first?.destination).toBe(
            "http://localhost:3000/:locale/dashboard"
        );
    });

    it("only rewrites paths that isAppZonePath claims", () => {
        const sampleFor = (source: string) =>
            source.replace(":locale", "pt-br").replace("/:path+", "/x");

        for (const { source } of buildAppZoneRewrites(
            "http://localhost:3000"
        )) {
            expect(isAppZonePath(sampleFor(source))).toBe(true);
        }
    });
});

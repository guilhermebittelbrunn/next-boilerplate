// @vitest-environment node
import { readdirSync } from "node:fs";
import { join, sep } from "node:path";
import {
    APP_ZONE_LOCALE_SEGMENTS,
    APP_ZONE_ROOT_FILES,
} from "@repo/next-config/app-layout";
import { describe, expect, it } from "vitest";

const APP_DIR = join(__dirname, "../app");
const ROUTE_FILE = /^(page|route)\.tsx?$/;

const isGroup = (segment: string) => segment.startsWith("(");

/** First URL segment, after the locale, of every page or route handler under `[locale]`. */
function localeRouteSegments(): Set<string> {
    const files = readdirSync(join(APP_DIR, "[locale]"), {
        recursive: true,
        encoding: "utf8",
    });
    const segments = files
        .filter((file) => ROUTE_FILE.test(file.split(sep).at(-1) ?? ""))
        .map((file) =>
            file
                .split(sep)
                .slice(0, -1)
                .find((s) => !isGroup(s))
        )
        .filter((segment): segment is string => segment !== undefined);
    return new Set(segments);
}

describe("app zone contract", () => {
    it("lists exactly the first segment of every route under [locale], so the landing rewrites each one in the single layout", () => {
        expect([...localeRouteSegments()].sort()).toEqual(
            [...APP_ZONE_LOCALE_SEGMENTS].sort()
        );
    });

    it("keeps route handlers under the prefixes the landing rewrites", () => {
        expect(readdirSync(join(APP_DIR, "api"))).toEqual([
            "auth",
            "dictionary",
        ]);
        expect(readdirSync(join(APP_DIR, "api/dictionary"))).toEqual(["app"]);
    });

    it("serves every root file the landing rewrites", () => {
        const rootFiles = readdirSync(APP_DIR).map((file) => `/${file}`);

        for (const file of APP_ZONE_ROOT_FILES) {
            expect(rootFiles).toContain(file);
        }
    });
});

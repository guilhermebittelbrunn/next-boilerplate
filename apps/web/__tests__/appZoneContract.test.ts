import { readdirSync } from "node:fs";
import { join } from "node:path";
import { APP_ZONE_LOCALE_SEGMENTS } from "@repo/next-config/app-layout";
import { describe, expect, it } from "vitest";

const APP_DIR = join(__dirname, "../app");

/** Folders under `[locale]` that become a URL segment (route groups and `[...rest]` do not). */
const landingSegments = () =>
    readdirSync(join(APP_DIR, "[locale]"), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .filter((name) => !(name.startsWith("(") || name.startsWith("[")));

describe("landing × app zone contract", () => {
    it("only shares sign-in and sign-up with the app, which the rewrite shadows in the single layout", () => {
        const appSegments = new Set<string>(APP_ZONE_LOCALE_SEGMENTS);
        const shared = landingSegments().filter((name) =>
            appSegments.has(name)
        );

        expect(shared.sort()).toEqual(["sign-in", "sign-up"]);
    });

    it("keeps route handlers to sessions and the landing texts, which the app does not shadow", () => {
        expect(readdirSync(join(APP_DIR, "api"))).toEqual([
            "auth",
            "dictionary",
        ]);
        expect(readdirSync(join(APP_DIR, "api/dictionary"))).toEqual(["web"]);
    });
});

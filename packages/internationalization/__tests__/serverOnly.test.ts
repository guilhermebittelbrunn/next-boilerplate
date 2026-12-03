import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getTranslations } from "../server";
import { globalTranslations } from "../translations/global";
import { type Locale, resolveLocale } from "../utils";

const USE_SERVER_DIRECTIVE = /^\s*["']use server["']/m;
const SERVER_ONLY_IMPORT = /^import ["']server-only["'];/m;

const serverSource = readFileSync(join(__dirname, "..", "server.ts"), "utf8");

describe("server dictionary module", () => {
    it("is not a Server Actions module, so its exports are never public endpoints", () => {
        expect(
            serverSource,
            'server.ts must not declare "use server": every export would become a POST endpoint'
        ).not.toMatch(USE_SERVER_DIRECTIVE);
    });

    it("keeps the server-only marker so a client import fails the build", () => {
        expect(serverSource, 'server.ts must import "server-only"').toMatch(
            SERVER_ONLY_IMPORT
        );
    });
});

describe("getTranslations with an unsupported locale", () => {
    it.each(["__proto__", "constructor", "fr", ""])(
        "returns the default dictionary for %j",
        async (value) => {
            const dictionary = await getTranslations(value as Locale);

            expect(dictionary).toBe(
                globalTranslations[resolveLocale(undefined)]
            );
        }
    );

    it("returns the requested dictionary for a supported locale", async () => {
        expect(await getTranslations("es")).toBe(globalTranslations.es);
    });
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import {
    DEFAULT_BRAND_NAME,
    LOCALES,
    PANEL_PROBE_SEGMENT,
    TEMPLATE_NOTICE,
} from "../checks.mjs";

const DEFAULT_BRAND_NAME_RE = /DEFAULT_BRAND_NAME = "([^"]+)"/;
const BOILERPLATE_RE = /boilerplate/i;

const LOCALES_SOURCE = /export const locales = (\[[^\]]+\])/;
const ZONE_SEGMENTS_SOURCE = /APP_ZONE_LOCALE_SEGMENTS = \[([^\]]+)\]/;
const repoRoot = path.join(import.meta.dirname, "..", "..", "..");
const read = (file) => readFile(path.join(repoRoot, file), "utf8");

describe("constants copied from the product", () => {
    it("has the same locales", async () => {
        const source = await read("packages/internationalization/utils.ts");
        const list = LOCALES_SOURCE.exec(source)?.[1];
        assert.deepEqual(LOCALES, JSON.parse(list));
    });

    it("has the same default brand name", async () => {
        const source = await read("packages/next-config/brand.ts");
        assert.equal(
            DEFAULT_BRAND_NAME,
            DEFAULT_BRAND_NAME_RE.exec(source)?.[1]
        );
    });

    it("probes a segment the landing hands to the panel in single", async () => {
        const source = await read("packages/next-config/app-layout.ts");
        const segments = ZONE_SEGMENTS_SOURCE.exec(source)?.[1];
        assert.ok(segments.includes(`"${PANEL_PROBE_SEGMENT}"`));
    });

    // A fork that rewrote the legal texts has no such line left.
    it("recognizes every template notice still in the legal texts", async () => {
        const source = await read(
            "packages/internationalization/translations/apps/web/pages/legal/index.ts"
        );
        for (const line of source.split("\n")) {
            if (BOILERPLATE_RE.test(line)) {
                assert.match(line, TEMPLATE_NOTICE);
            }
        }
    });
});

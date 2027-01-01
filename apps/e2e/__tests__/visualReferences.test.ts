import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readSectionIds } from "../visual/sections";

const REFERENCES = path.join(__dirname, "../visual/references");

// Only leftovers fail here: a new section without a reference is reported by the visual
// comparison, which warns without blocking.
describe.skipIf(!existsSync(REFERENCES))("visual references", () => {
    it.each(["light", "dark", "mobile"])(
        "has no leftover image of a removed section in %s",
        (variant) => {
            const known = new Set(readSectionIds().map((id) => `${id}.png`));
            const leftovers = readdirSync(
                path.join(REFERENCES, variant)
            ).filter((file) => !known.has(file));

            expect(leftovers).toEqual([]);
        }
    );
});

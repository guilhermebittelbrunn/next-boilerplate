import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const PLAYGROUND_PAGE = join(
    import.meta.dirname,
    "../app/[locale]/(authenticated)/(common)/(pages)/playground/page.tsx"
);

// Accented letters only Portuguese and Spanish use: a literal with them means copy
// that skipped the dictionary.
const LATIN_ACCENTS = /[áàâãéêíóôõúçñ¿¡]/i;

describe("playground copy", () => {
    it("reads every visible text from the dictionary", () => {
        const source = readFileSync(PLAYGROUND_PAGE, "utf8");
        const offendingLines = source
            .split("\n")
            .filter((line) => LATIN_ACCENTS.test(line));

        expect(offendingLines).toEqual([]);
    });

    it("formats numbers with the active locale", () => {
        const source = readFileSync(PLAYGROUND_PAGE, "utf8");

        expect(source).not.toContain('toLocaleString("pt-BR")');
    });
});

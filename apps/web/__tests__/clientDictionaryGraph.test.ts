// @vitest-environment node
import { join } from "node:path";
import { findTranslationImports } from "@repo/internationalization/testing/clientImportGraph";
import { describe, expect, it } from "vitest";

describe("client bundle dictionaries", () => {
    it("never reaches translations/ from a client file, which would ship every language", () => {
        const { clientFiles, chains } = findTranslationImports(
            join(__dirname, "..")
        );

        expect(clientFiles).toBeGreaterThan(0);
        expect(chains).toEqual([]);
    });
});

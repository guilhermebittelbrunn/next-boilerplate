import { describe, expect, it } from "vitest";
import { buildSearchTermsPatch } from "../scripts/searchTermsPatch.mjs";

const FIELDS = ["name"];

describe("buildSearchTermsPatch", () => {
    it("writes only the terms of a record that has none", () => {
        expect(buildSearchTermsPatch({ name: "Sá" }, FIELDS)).toEqual({
            searchTerms: ["s", "sa"],
        });
    });

    it("has nothing to write on a second run", () => {
        const data = { name: "Sá" };
        const patched = { ...data, ...buildSearchTermsPatch(data, FIELDS) };

        expect(buildSearchTermsPatch(patched, FIELDS)).toBeNull();
    });

    it("rewrites stale terms", () => {
        expect(
            buildSearchTermsPatch(
                { name: "Bia", searchTerms: ["a", "an", "ana"] },
                FIELDS
            )
        ).toEqual({ searchTerms: ["b", "bi", "bia"] });
    });

    it("gives a record without a string field an empty list once", () => {
        expect(buildSearchTermsPatch({ name: null }, FIELDS)).toEqual({
            searchTerms: [],
        });
        expect(
            buildSearchTermsPatch({ name: null, searchTerms: [] }, FIELDS)
        ).toBeNull();
    });
});

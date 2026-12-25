import { describe, expect, it } from "vitest";
import {
    buildSearchTerms,
    matchesSearch,
    pickAnchorWord,
    SEARCH_PREFIX_MAX,
    SEARCH_TERMS_MAX,
    toSearchPrefix,
    toSearchWords,
} from "@/(shared)/lib/search-terms.mjs";

const NAME_MAX = 255;
const ASTRAL_LETTER = "𝔘";
const LONGER_THAN_A_PREFIX = SEARCH_PREFIX_MAX * 2;

describe("toSearchWords", () => {
    it.each([
        ["João da Silva", ["joao", "da", "silva"]],
        ["D'Ávila & Cia.", ["d", "avila", "cia"]],
        ["1º Andar", ["1o", "andar"]],
        ["İstanbul", ["istanbul"]],
        ["123.456.789-00", ["123", "456", "789", "00"]],
        ["한국어 회사", ["한국어", "회사"]],
        ["Ana ana ANA", ["ana"]],
        ["❤️ 👍", []],
        ["...", []],
    ])("splits %s", (text, words) => {
        expect(toSearchWords(text)).toEqual(words);
    });

    it("keeps the marks that are part of a word in other scripts", () => {
        expect(toSearchWords("が")).toEqual(["が"]);
    });
});

describe("toSearchPrefix", () => {
    it("cuts by code point, never through a surrogate pair", () => {
        const word = "𠀋".repeat(LONGER_THAN_A_PREFIX);

        expect(toSearchPrefix(word)).toBe("𠀋".repeat(SEARCH_PREFIX_MAX));
    });

    it("folds compatibility letters before cutting", () => {
        expect(toSearchWords(ASTRAL_LETTER)).toEqual(["u"]);
    });
});

describe("buildSearchTerms", () => {
    it("lists every prefix of every word of the declared fields", () => {
        expect(
            buildSearchTerms({ name: "Ana Sá", description: "x" }, ["name"])
        ).toEqual(["a", "an", "ana", "s", "sa"]);
    });

    it("ignores a field that is absent or not a string", () => {
        expect(buildSearchTerms({ name: 42 }, ["name", "nickname"])).toEqual(
            []
        );
    });

    it("stops at the ceiling instead of failing the write", () => {
        const long = Array.from(
            { length: 40 },
            (_, index) => `${index}${"x".repeat(SEARCH_PREFIX_MAX)}`
        ).join(" ");

        expect(buildSearchTerms({ name: long }, ["name"])).toHaveLength(
            SEARCH_TERMS_MAX
        );
    });

    it("stays under the ceiling for the longest name the API accepts", () => {
        const words = Array.from({ length: 13 }, (_, index) =>
            String.fromCharCode("a".charCodeAt(0) + index).repeat(
                SEARCH_PREFIX_MAX
            )
        );
        const name = words.join(" ").slice(0, NAME_MAX);

        expect(buildSearchTerms({ name }, ["name"]).length).toBeLessThan(
            SEARCH_TERMS_MAX
        );
    });
});

describe("pickAnchorWord", () => {
    it("takes the longest word, the first one on a tie", () => {
        expect(pickAnchorWord(["da", "silva", "souza"])).toBe("silva");
    });
});

describe("matchesSearch", () => {
    const record = { name: "João da Silva" };

    it("accepts the words in any order, as word starts only", () => {
        expect(matchesSearch(record, ["name"], ["sil", "jo"])).toBe(true);
        expect(matchesSearch(record, ["name"], ["ilva"])).toBe(false);
        expect(matchesSearch(record, ["name"], ["joao", "pereira"])).toBe(
            false
        );
    });

    it("compares a word longer than the stored prefix in full", () => {
        const long = "abcdefghijklmnopqrstuvwxy";

        expect(matchesSearch({ name: long }, ["name"], [long])).toBe(true);
        expect(
            matchesSearch(
                { name: `${long.slice(0, SEARCH_PREFIX_MAX)}zzzzz` },
                ["name"],
                [long]
            )
        ).toBe(false);
    });

    it("matches nothing when the field is absent", () => {
        expect(matchesSearch({}, ["name"], ["a"])).toBe(false);
    });
});

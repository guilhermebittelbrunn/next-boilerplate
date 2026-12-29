import { LIST_SEARCH_MAX_LENGTH } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { describe, expect, it } from "vitest";
import { parseSearchWords } from "@/(shared)/validation/search.schema";

const request = (search?: string) =>
    new Request(
        `http://localhost:3002/entities${search === undefined ? "" : `?search=${encodeURIComponent(search)}`}`
    );

describe("parseSearchWords", () => {
    it.each([
        ["absent", undefined],
        ["empty", ""],
        ["only spaces", "   "],
    ])("reads a term %s as no search", (_label, term) => {
        expect(parseSearchWords(request(term))).toEqual({
            ok: true,
            value: null,
        });
    });

    it("normalizes the term into words", () => {
        expect(parseSearchWords(request("  JOÃO silva "))).toEqual({
            ok: true,
            value: ["joao", "silva"],
        });
    });

    it("reads punctuation alone as a search that can match nothing", () => {
        expect(parseSearchWords(request("@@"))).toEqual({
            ok: true,
            value: [],
        });
    });

    it("accepts the longest term and refuses one character more", async () => {
        expect(
            parseSearchWords(request("a".repeat(LIST_SEARCH_MAX_LENGTH))).ok
        ).toBe(true);

        const refused = parseSearchWords(
            request("a".repeat(LIST_SEARCH_MAX_LENGTH + 1))
        );

        if (refused.ok) {
            throw new Error("expected a refusal");
        }
        expect(refused.response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await refused.response.json()).toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
    });
});

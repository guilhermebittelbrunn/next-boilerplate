/** biome-ignore-all lint/style/noMagicNumbers: the fixtures are positions and sizes, read next to the input that produces them */
import { describe, expect, it } from "vitest";
import { splitIntoBatches } from "@/shared/lib/splitIntoBatches";

describe("splitIntoBatches", () => {
    it("closes a batch at the item cap", () => {
        expect(
            splitIntoBatches([1, 2, 3, 4, 5], { maxItems: 2, maxBytes: 1000 })
        ).toEqual([[1, 2], [3, 4], [5]]);
    });

    it("closes a batch at the byte cap, counting multibyte characters", () => {
        // Each item is 5 bytes of JSON and a comma.
        expect(
            splitIntoBatches(["é!", "é!", "é!"], {
                maxItems: 10,
                maxBytes: 13,
            })
        ).toEqual([["é!", "é!"], ["é!"]]);
    });

    it("sends an item larger than the cap on its own", () => {
        expect(
            splitIntoBatches(["x".repeat(50), "y"], {
                maxItems: 10,
                maxBytes: 10,
            })
        ).toEqual([["x".repeat(50)], ["y"]]);
    });

    it("has no batch for no items", () => {
        expect(splitIntoBatches([], { maxItems: 1, maxBytes: 1 })).toEqual([]);
    });
});

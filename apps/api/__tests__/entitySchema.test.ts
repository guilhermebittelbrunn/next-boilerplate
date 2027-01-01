import { describe, expect, it } from "vitest";
import { updateEntitySchema } from "@/(shared)/validation/entity.schema";

const VERSION = "2026-01-01T00:00:00.000Z";
const OVER_VERSION_MAX = 101;
const accepts = (body: unknown) => updateEntitySchema.safeParse(body).success;

describe("update entity schema · expected version", () => {
    it("takes the version as opaque text", () => {
        expect(accepts({ name: "a", expectedUpdatedAt: VERSION })).toBe(true);
        expect(accepts({ name: "a", expectedUpdatedAt: "old stamp" })).toBe(
            true
        );
    });

    it.each([
        ["empty", ""],
        ["too long", "x".repeat(OVER_VERSION_MAX)],
        ["a number", 1],
    ])("refuses a version that is %s", (_label, expectedUpdatedAt) => {
        expect(accepts({ name: "a", expectedUpdatedAt })).toBe(false);
    });

    it("refuses a body with nothing but the version", () => {
        expect(accepts({ expectedUpdatedAt: VERSION })).toBe(false);
    });
});

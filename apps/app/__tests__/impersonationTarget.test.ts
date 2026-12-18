import { describe, expect, it } from "vitest";
import { impersonationTargetOf } from "@/shared/lib/impersonationTarget";

const REFERENCE_ID = "abcdefgh12345678";

function target(overrides: {
    displayName?: string | null;
    email?: string | null;
}) {
    return impersonationTargetOf({
        reference_id: REFERENCE_ID,
        displayName: null,
        email: null,
        ...overrides,
    });
}

describe("impersonationTargetOf", () => {
    it("uses the reference id as the uid the API resolves the target by", () => {
        expect(target({ displayName: "Ana" }).uid).toBe(REFERENCE_ID);
    });

    it("labels the target by the trimmed display name first", () => {
        expect(
            target({ displayName: "  Ana  ", email: "ana@example.com" }).label
        ).toBe("Ana");
    });

    it("falls back to the trimmed email when the name is blank", () => {
        expect(
            target({ displayName: "   ", email: " ana@example.com " }).label
        ).toBe("ana@example.com");
    });

    it("falls back to the first eight characters of the reference id", () => {
        expect(target({ displayName: null, email: "  " }).label).toBe(
            "abcdefgh"
        );
    });
});

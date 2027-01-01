import { PASSWORD_MIN_LENGTH } from "@repo/shared/utils/helpers/passwordPolicy";
import { describe, expect, it } from "vitest";
import { COMMON_PASSWORD_LIST } from "@/(shared)/lib/common-password-list";
import { isCommonPassword } from "@/(shared)/lib/common-passwords";

const ASVS_MINIMUM_ENTRIES = 3000;

describe("common password list", () => {
    const entries = COMMON_PASSWORD_LIST.split("\n");

    it("has enough unique, lowercase entries that the length rule lets through", () => {
        expect(entries.length).toBeGreaterThanOrEqual(ASVS_MINIMUM_ENTRIES);
        expect(new Set(entries).size).toBe(entries.length);
        expect(
            entries.filter(
                (entry) =>
                    entry.length < PASSWORD_MIN_LENGTH ||
                    entry !== entry.toLowerCase()
            )
        ).toEqual([]);
    });

    it("ignores case and nothing else", () => {
        expect(isCommonPassword("12345678")).toBe(true);
        expect(isCommonPassword("PASSWORD")).toBe(true);
        expect(isCommonPassword("password ")).toBe(false);
        expect(isCommonPassword("brand-new-secret")).toBe(false);
    });
});

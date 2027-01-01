/** biome-ignore-all lint/style/noMagicNumbers: the numbers are the cases under test */
import { describe, expect, it } from "vitest";
import { isNearPlanLimit } from "../src/types/payments/plan-limit";

describe("isNearPlanLimit", () => {
    it.each([
        [5, 4],
        [10, 8],
        [12, 10],
        [35, 28],
    ])("limit %s warns from %s on", (limit, threshold) => {
        expect(isNearPlanLimit({ limit, used: threshold - 1 })).toBe(false);
        expect(isNearPlanLimit({ limit, used: threshold })).toBe(true);
        expect(isNearPlanLimit({ limit, used: limit })).toBe(true);
    });

    it.each([0, 1, 4])("never warns with limit %s", (limit) => {
        expect(isNearPlanLimit({ limit, used: limit })).toBe(false);
    });

    it("never warns without a limit", () => {
        expect(isNearPlanLimit({ limit: null, used: null })).toBe(false);
    });
});

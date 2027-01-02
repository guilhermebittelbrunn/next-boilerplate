/** biome-ignore-all lint/style/noMagicNumbers: the numbers are the cases under test */
import { describe, expect, it } from "vitest";
import { decidePlanLimitNotice } from "@/(shared)/lib/plan-limit-notice-state";

const DAY_MS = 86_400_000;
const NOW = new Date("2026-12-29T12:00:00.000Z");
const LIMIT = 10;

function stored(daysAgo: number, overrides: { rearmed?: boolean } = {}) {
    return {
        limit: LIMIT,
        notifiedAt: new Date(NOW.getTime() - daysAgo * DAY_MS),
        rearmed: false,
        ...overrides,
    };
}

const decide = (
    state: ReturnType<typeof stored> | null,
    { limit = LIMIT, crossed = false } = {}
) => decidePlanLimitNotice(state, { limit, crossed, now: NOW });

describe("decidePlanLimitNotice", () => {
    it("notifies someone never told, crossing or not", () => {
        expect(decide(null)).toBe("notify");
    });

    it("skips when nothing changed, however long ago", () => {
        expect(decide(stored(90))).toBe("skip");
    });

    it.each([
        ["a new crossing", {}, { crossed: true }],
        ["a remembered drop", { rearmed: true }, {}],
        ["a changed limit", {}, { limit: 20 }],
    ])("notifies again for %s from day 30 on", (_label, state, input) => {
        expect(decide(stored(30, state), input)).toBe("notify");
        expect(decide(stored(29, state), input)).not.toBe("notify");
    });

    it("remembers a drop seen inside the interval, once", () => {
        expect(decide(stored(1), { crossed: true })).toBe("rearm");
        expect(decide(stored(1, { rearmed: true }), { crossed: true })).toBe(
            "skip"
        );
    });

    it("keeps the old limit stored when only the limit changed", () => {
        expect(decide(stored(1), { limit: 20 })).toBe("skip");
    });
});

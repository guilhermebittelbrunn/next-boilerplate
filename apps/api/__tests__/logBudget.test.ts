import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLogBudget } from "@/(shared)/lib/log-budget";

const WINDOW_MS = 1000;

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("log budget", () => {
    it("writes each key once, up to the ceiling, and says so once", () => {
        const claim = createLogBudget({ maxLines: 2, windowMs: WINDOW_MS });

        expect(["a", "a", "b", "c", "d", "a"].map(claim)).toEqual([
            "write",
            "skip",
            "write",
            "exhausted",
            "skip",
            "skip",
        ]);
    });

    it("starts over in the next window", () => {
        const claim = createLogBudget({ maxLines: 1, windowMs: WINDOW_MS });
        claim("a");
        claim("b");

        vi.advanceTimersByTime(WINDOW_MS);

        expect(["a", "b"].map(claim)).toEqual(["write", "exhausted"]);
    });
});

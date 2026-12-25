import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";

const DELAY_MS = 300;

afterEach(() => {
    vi.useRealTimers();
});

describe("useDebouncedValue", () => {
    it("moves only after the value stops changing", () => {
        vi.useFakeTimers();
        const { result, rerender } = renderHook(
            ({ value }) => useDebouncedValue(value, DELAY_MS),
            { initialProps: { value: "" } }
        );

        rerender({ value: "j" });
        act(() => {
            vi.advanceTimersByTime(DELAY_MS - 1);
        });
        rerender({ value: "jo" });
        act(() => {
            vi.advanceTimersByTime(DELAY_MS - 1);
        });
        expect(result.current).toBe("");

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(result.current).toBe("jo");
    });
});

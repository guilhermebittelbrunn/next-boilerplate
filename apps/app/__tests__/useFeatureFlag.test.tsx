import { cleanup, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryMock } = vi.hoisted(() => ({ queryMock: vi.fn() }));

vi.mock("@/shared/hooks/useAuthorizedQuery", () => ({
    useAuthorizedQuery: queryMock,
}));
vi.mock("@/shared/lib/client", () => ({ apiClient: {} }));

const { useFeatureFlag } = await import("@/shared/hooks/useFeatureFlag");

const KEY = "playgroundExample";
const read = () => renderHook(() => useFeatureFlag(KEY)).result.current;

beforeEach(() => {
    cleanup();
    queryMock.mockReset();
});

describe("useFeatureFlag", () => {
    it.each([
        ["loading", { data: undefined, isError: false }],
        ["a key the answer lacks", { data: {}, isError: false }],
        [
            "failed over an older answer",
            { data: { [KEY]: true }, isError: true },
        ],
    ])("answers the default in the code while %s", (_state, result) => {
        queryMock.mockReturnValue(result);

        expect(read()).toBe(false);
    });

    it("answers what the API decided", () => {
        queryMock.mockReturnValue({ data: { [KEY]: true }, isError: false });

        expect(read()).toBe(true);
    });

    it("polls often enough to keep the one minute promise", () => {
        queryMock.mockReturnValue({ data: undefined, isError: false });
        read();

        expect(queryMock).toHaveBeenCalledWith(
            expect.objectContaining({
                refetchInterval: 40_000,
                staleTime: 40_000,
                refetchOnWindowFocus: true,
            })
        );
    });
});

/** biome-ignore-all lint/suspicious/useAwait: only an async act flushes the promises the generation settles on. */
import type { AiGenerationOptions } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { generateMock } = vi.hoisted(() => ({ generateMock: vi.fn() }));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { ai: { generate: generateMock } },
}));

const { useAiGeneration } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/playground/(hooks)/useAiGeneration"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");

type Call = AiGenerationOptions & {
    resolve: (outcome: { truncated: boolean }) => void;
    reject: (error: unknown) => void;
};

const ENDED_AT = 10_000;
const RESTART_GUARD_MS = 500;

let calls: Call[];
let queryClient: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const render = () => renderHook(() => useAiGeneration(), { wrapper });

beforeEach(() => {
    calls = [];
    queryClient = new QueryClient();
    generateMock.mockReset();
    generateMock.mockImplementation(
        (_body: unknown, options: AiGenerationOptions) =>
            new Promise((resolve, reject) => {
                calls.push({ ...options, resolve, reject });
            })
    );
});

describe("useAiGeneration", () => {
    it("accumulates the text, ends and refreshes the credits", async () => {
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = render();

        act(() => {
            result.current.start("oi");
            result.current.start("oi");
        });
        expect(generateMock).toHaveBeenCalledTimes(1);
        expect(result.current.status).toBe("waiting");

        await act(async () => {
            calls[0]?.onText("um ");
            calls[0]?.onText("dois");
            calls[0]?.resolve({ truncated: false });
        });

        expect(result.current.status).toBe("done");
        expect(result.current.text).toBe("um dois");
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.payments.credits(),
        });
    });

    it("keeps the partial text and the error when it fails", async () => {
        const { result } = render();
        act(() => {
            result.current.start("oi");
        });

        const failure = new Error("boom");
        await act(async () => {
            calls[0]?.onText("parcial");
            calls[0]?.reject(failure);
        });

        expect(result.current.status).toBe("failed");
        expect(result.current.text).toBe("parcial");
        expect(result.current.error).toBe(failure);
    });

    it.each([
        ["parcial", "stopped"],
        ["", "idle"],
    ])("stopping with text %j lands on %s", async (text, status) => {
        const { result } = render();
        act(() => {
            result.current.start("oi");
        });
        act(() => {
            if (text) {
                calls[0]?.onText(text);
            }
        });

        await act(async () => {
            result.current.stop();
            calls[0]?.reject(new Error("aborted"));
        });

        expect(calls[0]?.signal.aborted).toBe(true);
        expect(result.current.status).toBe(status);
        expect(result.current.text).toBe(text);
    });

    it("ignores what a stopped generation still sends", async () => {
        const { result } = render();
        act(() => {
            result.current.start("um");
        });
        act(() => {
            result.current.stop();
        });
        act(() => {
            result.current.start("dois");
        });

        await act(async () => {
            calls[0]?.onText("velho");
            calls[0]?.resolve({ truncated: true });
            calls[1]?.onText("novo");
        });

        expect(result.current.text).toBe("novo");
        expect(result.current.status).toBe("streaming");
    });

    it("aborts when the screen goes away", async () => {
        const { result, unmount } = render();
        act(() => {
            result.current.start("oi");
        });

        unmount();

        await waitFor(() => expect(calls[0]?.signal.aborted).toBe(true));
    });

    it("ignores a start for 500 ms after an answer ends on its own", async () => {
        const now = vi.spyOn(Date, "now").mockReturnValue(ENDED_AT);
        const { result } = render();
        act(() => {
            result.current.start("um");
        });
        await act(async () => {
            calls[0]?.onText("resposta");
            calls[0]?.resolve({ truncated: false });
        });

        now.mockReturnValue(ENDED_AT + RESTART_GUARD_MS - 1);
        act(() => {
            result.current.start("dois");
        });
        expect(generateMock).toHaveBeenCalledTimes(1);
        expect(result.current.text).toBe("resposta");

        now.mockReturnValue(ENDED_AT + RESTART_GUARD_MS);
        act(() => {
            result.current.start("dois");
        });
        expect(generateMock).toHaveBeenCalledTimes(2);
        now.mockRestore();
    });
});

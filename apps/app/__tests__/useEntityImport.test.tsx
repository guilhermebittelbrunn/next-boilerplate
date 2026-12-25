/** biome-ignore-all lint/style/noMagicNumbers: the fixtures are positions and sizes, read next to the input that produces them */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEntityImport } from "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityImport";
import { queryKeys } from "@/shared/lib/queryKeys";

const { importBatchMock } = vi.hoisted(() => ({ importBatchMock: vi.fn() }));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        entity: {
            importBatch: (...args: unknown[]) => importBatchMock(...args),
        },
    },
}));
vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
}));

const RECORDS = Array.from({ length: 250 }, (_, index) => ({
    name: `row-${index}`,
    description: "",
    type: "customer" as never,
}));

type Body = { importId: string; rows: { index: number }[] };

const bodies = () => importBatchMock.mock.calls.map(([body]) => body as Body);

const accept = (body: Body) =>
    Promise.resolve({ created: body.rows.length, existing: 0, rejected: [] });

function setup() {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const view = renderHook(() => useEntityImport(), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={queryClient}>
                {children}
            </QueryClientProvider>
        ),
    });
    return { ...view, invalidate };
}

beforeEach(() => {
    importBatchMock.mockReset();
    importBatchMock.mockImplementation(accept);
});

describe("useEntityImport", () => {
    it("sends the batches in order and refreshes what creating refreshes", async () => {
        const { result, invalidate } = setup();

        act(() => result.current.start(RECORDS));
        await waitFor(() => expect(result.current.run?.sent).toBe(250));
        await waitFor(() => expect(result.current.isSending).toBe(false));

        expect(bodies().map((body) => body.rows.length)).toEqual([
            100, 100, 50,
        ]);
        expect(result.current.run?.imported).toBe(250);
        expect(
            invalidate.mock.calls.map(([filters]) => filters?.queryKey)
        ).toEqual([
            queryKeys.entities.list(),
            queryKeys.entities.summary(),
            queryKeys.entities.usage(),
            queryKeys.payments.credits(),
        ]);
    });

    it("resumes from the failed batch under the same importId", async () => {
        importBatchMock
            .mockImplementationOnce(accept)
            .mockRejectedValueOnce(new Error("offline"));
        const { result } = setup();

        act(() => result.current.start(RECORDS));
        await waitFor(() => expect(result.current.errorMessage).not.toBeNull());
        expect(result.current.run?.imported).toBe(100);

        act(() => result.current.resume());
        await waitFor(() => expect(result.current.run?.sent).toBe(250));

        expect(bodies().map((body) => body.rows[0]?.index)).toEqual([
            0, 100, 100, 200,
        ]);
        expect(new Set(bodies().map((body) => body.importId)).size).toBe(1);
        expect(result.current.run?.imported).toBe(250);
    });

    it("counts existing rows as imported and collects the refused ones", async () => {
        importBatchMock.mockResolvedValue({
            created: 1,
            existing: 1,
            rejected: [2],
        });
        const { result } = setup();

        act(() => result.current.start(RECORDS.slice(0, 3)));
        await waitFor(() => expect(result.current.run?.sent).toBe(3));

        expect(result.current.run).toMatchObject({
            imported: 2,
            rejected: [2],
        });
    });

    it("runs once for two clicks", async () => {
        const { result } = setup();

        act(() => {
            result.current.start(RECORDS.slice(0, 1));
            result.current.start(RECORDS.slice(0, 1));
            result.current.resume();
        });
        await waitFor(() => expect(result.current.run?.sent).toBe(1));

        expect(importBatchMock).toHaveBeenCalledTimes(1);
    });

    it("sends no other batch after the page is left", async () => {
        let finishFirst: () => void = vi.fn();
        importBatchMock.mockImplementationOnce(
            (body: Body) =>
                new Promise((resolve) => {
                    finishFirst = () => resolve(accept(body));
                })
        );
        const { result, unmount } = setup();

        act(() => result.current.start(RECORDS));
        await waitFor(() => expect(importBatchMock).toHaveBeenCalledTimes(1));
        unmount();
        await act(async () => finishFirst());

        expect(importBatchMock).toHaveBeenCalledTimes(1);
    });

    it("marks the rows of a lost answer until a later attempt answers", async () => {
        importBatchMock.mockRejectedValueOnce(new Error("offline"));
        const { result, invalidate } = setup();

        act(() => result.current.start(RECORDS));
        await waitFor(() => expect(result.current.errorMessage).not.toBeNull());

        expect(result.current.run).toMatchObject({
            sent: 0,
            unconfirmed: 100,
        });
        expect(invalidate).toHaveBeenCalled();

        importBatchMock.mockRejectedValueOnce({
            response: {
                status: 403,
                data: { error: { code: "PLAN_LIMIT_REACHED" } },
            },
        });
        act(() => result.current.resume());
        await waitFor(() => expect(importBatchMock).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(result.current.isSending).toBe(false));
        expect(result.current.run?.unconfirmed).toBe(100);

        act(() => result.current.resume());
        await waitFor(() => expect(result.current.run?.sent).toBe(250));
        expect(result.current.run?.unconfirmed).toBe(0);
    });
});

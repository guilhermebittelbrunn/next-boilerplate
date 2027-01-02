/** biome-ignore-all lint/style/noMagicNumbers: record counts and page sizes are the boundaries under test */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEntityExport } from "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityExport";

const {
    exportPageMock,
    downloadMock,
    successAlertMock,
    warningAlertMock,
    errorAlertMock,
} = vi.hoisted(() => ({
    exportPageMock: vi.fn(),
    downloadMock: vi.fn(),
    successAlertMock: vi.fn(),
    warningAlertMock: vi.fn(),
    errorAlertMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        entity: {
            exportPage: (...args: unknown[]) => exportPageMock(...args),
        },
    },
}));
vi.mock("@/shared/lib/downloadTextFile", () => ({
    downloadTextFile: (...args: unknown[]) => downloadMock(...args),
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        successAlert: successAlertMock,
        warningAlert: warningAlertMock,
        errorAlert: errorAlertMock,
    }),
}));
vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
}));

const entity = (index: number) => ({
    id: `e${index}`,
    name: `row-${index}`,
    description: "",
    type: "customer",
    genre: null,
    birthdate: null,
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
});

/** Serves `total` records in pages of 100, the cursor being the next offset. */
function givenRecords(total: number) {
    exportPageMock.mockImplementation(
        ({ cursor }: { cursor: string | null }) => {
            const from = Number(cursor ?? 0);
            const to = Math.min(from + 100, total);
            return Promise.resolve({
                items: Array.from({ length: to - from }, (_, index) =>
                    entity(from + index)
                ),
                nextCursor: to < total ? String(to) : null,
            });
        }
    );
}

function setup() {
    const queryClient = new QueryClient();
    return renderHook(() => useEntityExport(), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={queryClient}>
                {children}
            </QueryClientProvider>
        ),
    });
}

const downloadedLines = () =>
    (downloadMock.mock.calls[0]?.[1] as string).trimEnd().split("\r\n");

beforeEach(() => {
    for (const mock of [
        exportPageMock,
        downloadMock,
        successAlertMock,
        warningAlertMock,
        errorAlertMock,
    ]) {
        mock.mockReset();
    }
});

describe("useEntityExport", () => {
    it("walks every page into one file with the screen's labels", async () => {
        givenRecords(250);
        const { result } = setup();

        act(() => result.current.exportList());
        await waitFor(() => expect(downloadMock).toHaveBeenCalled());

        expect(exportPageMock).toHaveBeenCalledTimes(3);
        expect(downloadedLines()).toHaveLength(251);
        expect(downloadedLines()[0]).toContain(
            "Nome;Tipo;Descrição;Gênero;Data de nascimento;Ativo;Criado em"
        );
        expect(downloadedLines()[1]).toBe(
            "row-0;Cliente;;;;Sim;2026-01-01T00:00:00.000Z"
        );
        expect(successAlertMock).toHaveBeenCalledWith(
            "250 entidades exportadas."
        );
    });

    it.each([
        [5000, false],
        [5001, true],
    ])("with %i records warns about the cap: %s", async (total, warns) => {
        givenRecords(total);
        const { result } = setup();

        act(() => result.current.exportList());
        await waitFor(() => expect(downloadMock).toHaveBeenCalled());

        expect(downloadedLines()).toHaveLength(5001);
        expect(warningAlertMock).toHaveBeenCalledTimes(warns ? 1 : 0);
        expect(successAlertMock).toHaveBeenCalledTimes(warns ? 0 : 1);
    });

    it("downloads nothing when a page fails", async () => {
        exportPageMock.mockRejectedValue(new Error("offline"));
        const { result } = setup();

        act(() => result.current.exportList());
        await waitFor(() => expect(errorAlertMock).toHaveBeenCalled());

        expect(downloadMock).not.toHaveBeenCalled();
    });

    it("runs once for two clicks", async () => {
        givenRecords(1);
        const { result } = setup();

        act(() => {
            result.current.exportList();
            result.current.exportList();
        });
        await waitFor(() => expect(downloadMock).toHaveBeenCalled());

        expect(exportPageMock).toHaveBeenCalledTimes(1);
    });
});

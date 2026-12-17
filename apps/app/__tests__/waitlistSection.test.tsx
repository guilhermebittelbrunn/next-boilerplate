import { globalTranslations } from "@repo/internationalization/translations/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { summaryMock, exportMock, downloadMock, errorAlertMock } = vi.hoisted(
    () => ({
        summaryMock: vi.fn(),
        exportMock: vi.fn(),
        downloadMock: vi.fn(),
        errorAlertMock: vi.fn(),
    })
);

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/(hooks)/useWaitlistSummary",
    () => ({ useWaitlistSummary: () => summaryMock() })
);

vi.mock("@/shared/lib/client", () => ({
    apiClient: { waitlist: { export: () => exportMock() } },
}));

vi.mock("@/shared/lib/downloadTextFile", () => ({
    downloadTextFile: (...args: unknown[]) => downloadMock(...args),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: errorAlertMock,
        infoAlert: vi.fn(),
        successAlert: vi.fn(),
        warningAlert: vi.fn(),
    }),
}));

const { WaitlistSection } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/WaitlistSection"
);

const CSV_FILE_NAME = /^waitlist-\d{4}-\d{2}-\d{2}\.csv$/;

const waitlistCopy =
    globalTranslations["pt-br"].apps.app.pages.admin.home.waitlist;

function givenSummary(data?: {
    enabled: boolean;
    total: number;
    last7Days: number;
}) {
    summaryMock.mockReturnValue({
        data,
        isLoading: !data,
        error: null,
        refetch: vi.fn(),
        isFetching: false,
    });
}

function renderSection() {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <WaitlistSection />
        </QueryClientProvider>
    );
}

const exportButton = () =>
    screen.getByRole("button", { name: waitlistCopy.export.button });

beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    givenSummary({ enabled: true, total: 2, last7Days: 1 });
    exportMock.mockResolvedValue([
        {
            email: "+qa-waitlist@example.com",
            locale: "pt-br",
            source: "home",
            consentVersion: "2026-12-16",
            createdAt: "2026-12-16T23:19:00.000Z",
        },
    ]);
});

describe("WaitlistSection visibility", () => {
    it("stays out of the home when the list was never opened", () => {
        givenSummary({ enabled: false, total: 0, last7Days: 0 });

        const { container } = renderSection();

        expect(container.innerHTML).toBe("");
    });

    it("stays visible after closing while anyone is still on the list", () => {
        givenSummary({ enabled: false, total: 3, last7Days: 0 });

        renderSection();

        expect(screen.getByText(waitlistCopy.closedNotice)).toBeTruthy();
    });

    it("disables the export with nobody on an open list", () => {
        givenSummary({ enabled: true, total: 0, last7Days: 0 });

        renderSection();

        expect((exportButton() as HTMLButtonElement).disabled).toBe(true);
    });
});

describe("WaitlistSection export", () => {
    it("downloads a CSV with the translated header and a neutralized formula", async () => {
        renderSection();

        fireEvent.click(exportButton());
        fireEvent.click(exportButton());

        await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(1));
        expect(exportMock).toHaveBeenCalledTimes(1);
        const [fileName, csv, mime] = downloadMock.mock.calls[0] as [
            string,
            string,
            string,
        ];
        expect(fileName).toMatch(CSV_FILE_NAME);
        expect(mime).toBe("text/csv;charset=utf-8");
        expect(csv).toContain(
            [
                waitlistCopy.export.columns.email,
                waitlistCopy.export.columns.locale,
                waitlistCopy.export.columns.source,
                waitlistCopy.export.columns.createdAt,
            ].join(",")
        );
        expect(csv).toContain("'+qa-waitlist@example.com,pt-br,home,");
    });

    it("reports a failed export through the alert", async () => {
        exportMock.mockRejectedValue(new Error("boom"));
        renderSection();

        fireEvent.click(exportButton());

        await waitFor(() => expect(errorAlertMock).toHaveBeenCalledTimes(1));
        expect(downloadMock).not.toHaveBeenCalled();
    });
});

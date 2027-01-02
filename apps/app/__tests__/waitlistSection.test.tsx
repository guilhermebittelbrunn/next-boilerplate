import { globalTranslations } from "@repo/internationalization/translations/global";
import type { WaitlistLaunchNoticeDTO } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    summary: vi.fn(),
    export: vi.fn(),
    download: vi.fn(),
    errorAlert: vi.fn(),
    preview: vi.fn(),
    start: vi.fn(),
    sendTest: vi.fn(),
    deleteAll: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/(hooks)/useWaitlistSummary",
    () => ({ useWaitlistSummary: () => mocks.summary() })
);

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        waitlist: {
            export: () => mocks.export(),
            launchNoticePreview: (locale: string) => mocks.preview(locale),
            startLaunchNotice: () => mocks.start(),
            sendLaunchNoticeTest: (body: unknown) => mocks.sendTest(body),
            deleteAll: () => mocks.deleteAll(),
        },
    },
}));
vi.mock("@/shared/stores/panelStore", () => ({
    usePanelState: (select: (state: unknown) => unknown) =>
        select({ sdkAuthorized: true }),
}));

vi.mock("@/shared/lib/downloadTextFile", () => ({
    downloadTextFile: (...args: unknown[]) => mocks.download(...args),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: mocks.errorAlert,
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

const NOTICE: WaitlistLaunchNoticeDTO = {
    status: "idle",
    running: false,
    missing: [],
    sent: 0,
    failed: 0,
    remaining: 2,
    estimatedDays: 1,
    pausedBy: null,
    lastRunAt: null,
    deletedAt: null,
};

function givenSummary(
    counts?: { enabled: boolean; total: number; last7Days: number },
    notice: Partial<WaitlistLaunchNoticeDTO> = {}
) {
    const data = counts && {
        ...counts,
        launchNotice: { ...NOTICE, ...notice },
    };
    mocks.summary.mockReturnValue({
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
    mocks.export.mockResolvedValue([
        {
            email: "+qa-waitlist@example.com",
            locale: "pt-br",
            source: "home",
            consentVersion: "2026-12-16",
            createdAt: "2026-12-16T23:19:00.000Z",
            launchNotice: "unconfirmed",
        },
    ]);
    mocks.preview.mockResolvedValue({ subject: "Subject", html: "<p>hi</p>" });
    mocks.start.mockResolvedValue(undefined);
    mocks.sendTest.mockResolvedValue(undefined);
    mocks.deleteAll.mockResolvedValue(undefined);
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

        await waitFor(() => expect(mocks.download).toHaveBeenCalledTimes(1));
        expect(mocks.export).toHaveBeenCalledTimes(1);
        const [fileName, csv, mime] = mocks.download.mock.calls[0] as [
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
                waitlistCopy.export.columns.launchNotice,
            ].join(",")
        );
        expect(csv).toContain("'+qa-waitlist@example.com,pt-br,home,");
        expect(csv).toContain(",unconfirmed");
    });

    it("reports a failed export through the alert", async () => {
        mocks.export.mockRejectedValue(new Error("boom"));
        renderSection();

        fireEvent.click(exportButton());

        await waitFor(() => expect(mocks.errorAlert).toHaveBeenCalledTimes(1));
        expect(mocks.download).not.toHaveBeenCalled();
    });
});

const noticeCopy = waitlistCopy.launchNotice;
const byName = (name: string) =>
    screen.queryByRole("button", { name }) as HTMLButtonElement | null;
const OPEN = { enabled: true, total: 2, last7Days: 1 };

describe("WaitlistSection launch notice states", () => {
    it("disables send, export and delete with an empty list", () => {
        givenSummary({ ...OPEN, total: 0 }, { remaining: 0 });

        renderSection();

        expect(byName(noticeCopy.send)?.disabled).toBe(true);
        expect(byName(waitlistCopy.delete.button)?.disabled).toBe(true);
    });

    it("says what is missing and keeps send disabled without the link addresses", () => {
        givenSummary(OPEN, { missing: ["webUrl", "scheduler"] });

        renderSection();

        expect(byName(noticeCopy.send)?.disabled).toBe(true);
        expect(screen.getByText(noticeCopy.missing.webUrl)).toBeTruthy();
        expect(screen.getByText(noticeCopy.missing.scheduler)).toBeTruthy();
    });

    it.each([
        ["scheduler", false],
        ["email", true],
    ] as const)(
        "without %s still previews but never confirms",
        async (requirement, testDisabled) => {
            givenSummary(OPEN, { missing: [requirement] });
            renderSection();

            fireEvent.click(byName(noticeCopy.send) as HTMLButtonElement);
            await screen.findByTitle(noticeCopy.dialog.frameTitle);

            expect(byName(noticeCopy.dialog.test)?.disabled).toBe(testDisabled);
            expect(
                byName(noticeCopy.dialog.confirm.replace("{count}", "2"))
                    ?.disabled
            ).toBe(true);
        }
    );

    it("shows the counts and hides delete while sending", () => {
        givenSummary(OPEN, { status: "sending", sent: 1, pausedBy: "quota" });

        renderSection();

        expect(screen.getByText(noticeCopy.metrics.sent.label)).toBeTruthy();
        expect(screen.getByText(noticeCopy.situation.quota)).toBeTruthy();
        expect(byName(noticeCopy.send)).toBeNull();
        expect(byName(waitlistCopy.delete.button)).toBeNull();
    });

    it.each([
        [0, noticeCopy.situation.done],
        [1, noticeCopy.situation.doneWithFailures],
    ])("reminds to delete once done with %i failed", (failed, message) => {
        givenSummary(OPEN, { status: "done", failed, remaining: 0 });

        renderSection();

        expect(screen.getByText(message)).toBeTruthy();
        expect(byName(waitlistCopy.delete.button)?.disabled).toBe(false);
    });

    it("keeps delete available for a removal left halfway", () => {
        givenSummary(
            { enabled: false, total: 0, last7Days: 0 },
            { status: "deleting" }
        );

        renderSection();

        expect(byName(waitlistCopy.delete.button)?.disabled).toBe(false);
    });

    it("says when the list was deleted", () => {
        givenSummary(
            { ...OPEN, total: 0 },
            { status: "deleted", deletedAt: "2027-01-10T12:00:00.000Z" }
        );

        renderSection();

        expect(
            screen.getByText(
                new RegExp(noticeCopy.situation.deleted.split("{date}")[0])
            )
        ).toBeTruthy();
    });
});

describe("WaitlistSection launch notice actions", () => {
    it("previews in a sandboxed frame and starts once on a double click", async () => {
        renderSection();

        fireEvent.click(byName(noticeCopy.send) as HTMLButtonElement);
        const frame = await screen.findByTitle(noticeCopy.dialog.frameTitle);
        expect(frame.getAttribute("sandbox")).toBe("");
        expect(frame.getAttribute("srcdoc")).toBe("<p>hi</p>");
        expect(mocks.preview).toHaveBeenCalledWith("pt-br");

        const confirm = byName(
            noticeCopy.dialog.confirm.replace("{count}", "2")
        ) as HTMLButtonElement;
        fireEvent.click(confirm);
        fireEvent.click(confirm);

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull()
        );
        expect(mocks.start).toHaveBeenCalledTimes(1);
    });

    it("hides the language picker when only one language is published", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");
        renderSection();

        fireEvent.click(byName(noticeCopy.send) as HTMLButtonElement);
        await screen.findByTitle(noticeCopy.dialog.frameTitle);

        expect(
            screen.queryByRole("group", { name: noticeCopy.dialog.language })
        ).toBeNull();
        expect(screen.queryByRole("radio")).toBeNull();
        vi.unstubAllEnvs();
    });

    it("sends the test in the previewed language", async () => {
        renderSection();

        fireEvent.click(byName(noticeCopy.send) as HTMLButtonElement);
        await screen.findByTitle(noticeCopy.dialog.frameTitle);
        fireEvent.click(byName(noticeCopy.dialog.test) as HTMLButtonElement);

        await waitFor(() =>
            expect(mocks.sendTest).toHaveBeenCalledWith({ locale: "pt-br" })
        );
    });

    it("warns that nobody was told and deletes only after confirming", async () => {
        renderSection();

        fireEvent.click(
            byName(waitlistCopy.delete.button) as HTMLButtonElement
        );
        expect(
            screen.getByText(waitlistCopy.delete.dialog.notSent)
        ).toBeTruthy();
        expect(mocks.deleteAll).not.toHaveBeenCalled();

        fireEvent.click(
            byName(waitlistCopy.delete.dialog.confirm) as HTMLButtonElement
        );

        await waitFor(() => expect(mocks.deleteAll).toHaveBeenCalledTimes(1));
    });
});

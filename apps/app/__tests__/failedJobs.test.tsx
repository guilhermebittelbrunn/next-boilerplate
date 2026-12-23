import { globalTranslations } from "@repo/internationalization/translations/global";
import { JobErrorCode, JobType } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listMock, retryMock, listHookMock, successAlertMock, errorAlertMock } =
    vi.hoisted(() => ({
        listMock: vi.fn(),
        retryMock: vi.fn(),
        listHookMock: vi.fn(),
        successAlertMock: vi.fn(),
        errorAlertMock: vi.fn(),
    }));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock("@/shared/lib/client", () => ({
    apiClient: { job: { listFailed: listMock, retry: retryMock } },
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/jobs/(hooks)/useListFailedJobs",
    () => ({ useListFailedJobs: () => listHookMock() })
);
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        successAlert: successAlertMock,
        errorAlert: errorAlertMock,
    }),
}));
vi.mock("@/shared/components/ui/Header", () => ({ Header: () => null }));

const { FailedJobsClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/jobs/(pages)/(home)/FailedJobsClient"
);

const copy =
    globalTranslations["pt-br"].apps.app.pages.admin.backgroundJobs.list;

const JOB = {
    id: "job-1",
    type: JobType.WELCOME_EMAIL,
    attempts: 5,
    errorCode: JobErrorCode.PROVIDER_ERROR,
    failedAt: "2026-12-23T13:04:11.000Z",
    createdAt: "2026-12-19T18:20:02.000Z",
};

function renderScreen(list: Record<string, unknown> = {}) {
    listHookMock.mockReturnValue({
        data: [JOB],
        isLoading: false,
        isFetching: false,
        refetch: vi.fn(),
        error: null,
        fetchNextPage: vi.fn(),
        hasNextPage: false,
        isFetchingNextPage: false,
        ...list,
    });
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    render(
        <QueryClientProvider client={queryClient}>
            <FailedJobsClient />
        </QueryClientProvider>
    );
    return { invalidate };
}

const RETRY_NAME = /boas-vindas/;
const retryButton = () => screen.getByRole("button", { name: RETRY_NAME });

beforeEach(() => {
    vi.resetAllMocks();
});

describe("FailedJobsClient", () => {
    it("shows the job, the translated error and its code", () => {
        renderScreen();

        expect(screen.getByText(copy.typeLabels.welcomeEmail)).toBeTruthy();
        expect(screen.getByText(copy.errorLabels.PROVIDER_ERROR)).toBeTruthy();
        expect(screen.getByText("PROVIDER_ERROR")).toBeTruthy();
    });

    it("says so when nothing failed", () => {
        renderScreen({ data: [] });

        expect(screen.getByText(copy.empty)).toBeTruthy();
    });

    it("replaces the table with the load error", () => {
        renderScreen({ data: [], error: new Error("boom") });

        expect(screen.getByRole("alert")).toBeTruthy();
        expect(screen.queryByRole("table")).toBeNull();
    });

    it("sends one request on a double click", () => {
        retryMock.mockReturnValue(new Promise(Boolean));
        renderScreen();

        fireEvent.click(retryButton());
        fireEvent.click(retryButton());

        return waitFor(() =>
            expect(retryMock).toHaveBeenCalledExactlyOnceWith("job-1")
        );
    });

    it("confirms and reloads the list once the job is back in the queue", async () => {
        retryMock.mockResolvedValue({ id: "job-1" });
        const { invalidate } = renderScreen();

        fireEvent.click(retryButton());

        await waitFor(() =>
            expect(successAlertMock).toHaveBeenCalledWith(copy.retried)
        );
        expect(invalidate).toHaveBeenCalledWith({ queryKey: ["failedJobs"] });
    });

    it("asks for the next page", () => {
        const fetchNextPage = vi.fn();
        renderScreen({ hasNextPage: true, fetchNextPage });

        fireEvent.click(
            screen.getByRole("button", {
                name: globalTranslations["pt-br"].components.table.loadMore,
            })
        );

        expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it("reloads the list after a refusal", async () => {
        retryMock.mockRejectedValue(new Error("409"));
        const { invalidate } = renderScreen();

        fireEvent.click(retryButton());

        await waitFor(() =>
            expect(invalidate).toHaveBeenCalledWith({
                queryKey: ["failedJobs"],
            })
        );
        expect(errorAlertMock).toHaveBeenCalledTimes(1);
    });
});

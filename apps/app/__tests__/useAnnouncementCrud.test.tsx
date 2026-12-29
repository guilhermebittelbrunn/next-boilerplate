import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAnnouncementCrud } from "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/announcements/(hooks)/useAnnouncementCrud";
import { queryKeys } from "@/shared/lib/queryKeys";

const { endMock, errorAlertMock, successAlertMock } = vi.hoisted(() => ({
    endMock: vi.fn(),
    errorAlertMock: vi.fn(),
    successAlertMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { announcement: { end: endMock } },
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        successAlert: successAlertMock,
        errorAlert: errorAlertMock,
    }),
}));

const queryClient = new QueryClient();
const invalidate = vi.spyOn(queryClient, "invalidateQueries");

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const end = () =>
    renderHook(() => useAnnouncementCrud(), {
        wrapper,
    }).result.current.endAnnouncementMutation.mutateAsync("a1");

const refused = (code: string) => ({
    isAxiosError: true,
    response: { data: { error: { code } } },
});

beforeEach(() => {
    vi.clearAllMocks();
});

describe("useAnnouncementCrud", () => {
    it("refreshes the announcements after ending one", async () => {
        endMock.mockResolvedValue({ id: "a1" });

        await end();

        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.announcements.all,
        });
        expect(successAlertMock).toHaveBeenCalled();
    });

    it("refreshes when it had already ended elsewhere", async () => {
        endMock.mockRejectedValue(refused("ANNOUNCEMENT_ENDED"));

        await expect(end()).rejects.toBeTruthy();

        expect(errorAlertMock).toHaveBeenCalled();
        await vi.waitFor(() => expect(invalidate).toHaveBeenCalled());
    });

    it("keeps the cache on any other failure", async () => {
        endMock.mockRejectedValue(refused("ADMIN_FORBIDDEN"));

        await expect(end()).rejects.toBeTruthy();

        expect(invalidate).not.toHaveBeenCalled();
    });
});

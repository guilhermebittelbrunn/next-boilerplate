import type { UserOverviewDTO } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/shared/lib/queryKeys";

const { updateMock } = vi.hoisted(() => ({ updateMock: vi.fn() }));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { user: { update: updateMock } },
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ successAlert: vi.fn(), errorAlert: vi.fn() }),
}));

const { useUserCrud } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useUserCrud"
);

const USER_ID = "profile-target";
const ACTIVE = {
    user: { id: USER_ID, disabled: false },
    billing: null,
    organization: null,
} as unknown as UserOverviewDTO;

function apiError(code: string): AxiosError {
    const config = { headers: new AxiosHeaders() };
    return new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, {}, {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        statusText: "Internal Server Error",
        headers: new AxiosHeaders(),
        config,
        data: { error: { code } },
    } as never);
}

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}

const cachedOverview = () =>
    queryClient.getQueryData<UserOverviewDTO>(
        queryKeys.users.overview(USER_ID)
    );

async function disable() {
    const { result } = renderHook(() => useUserCrud(), { wrapper });
    result.current.toggleUserStatusMutation.mutate({
        id: USER_ID,
        disabled: true,
    });
    await waitFor(() => {
        const { isSuccess, isError } = result.current.toggleUserStatusMutation;
        expect(isSuccess || isError).toBe(true);
    });
}

beforeEach(() => {
    queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    queryClient.setQueryData(queryKeys.users.overview(USER_ID), ACTIVE);
    updateMock.mockReset();
});

describe("useUserCrud and the cached overview", () => {
    it("shows the new status", async () => {
        updateMock.mockResolvedValue({});

        await disable();

        expect(cachedOverview()?.user.disabled).toBe(true);
    });

    it("rolls back when the API refuses", async () => {
        updateMock.mockRejectedValue(apiError("ACCOUNT_UPDATE_FAILED"));

        await disable();

        expect(cachedOverview()).toEqual(ACTIVE);
    });

    it("keeps the account disabled when only ending the sessions failed", async () => {
        updateMock.mockRejectedValue(apiError("USERS_SESSIONS_NOT_REVOKED"));

        await disable();

        expect(cachedOverview()?.user.disabled).toBe(true);
    });
});

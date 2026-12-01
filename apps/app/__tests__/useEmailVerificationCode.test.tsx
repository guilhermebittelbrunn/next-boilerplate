import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendMock, confirmMock, successAlertMock, errorAlertMock } = vi.hoisted(
    () => ({
        sendMock: vi.fn(),
        confirmMock: vi.fn(),
        successAlertMock: vi.fn(),
        errorAlertMock: vi.fn(),
    })
);

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        authApi: {
            emailVerificationCodeStatus: vi.fn(),
            sendEmailVerificationCode: (...args: unknown[]) =>
                sendMock(...args),
            confirmEmailVerificationCode: (...args: unknown[]) =>
                confirmMock(...args),
        },
    },
}));

vi.mock("@/shared/hooks/useAuthorizedQuery", async () => {
    const { useQuery } = await import("@tanstack/react-query");
    return { useAuthorizedQuery: useQuery };
});

vi.mock("@repo/auth/client", () => ({
    reloadCurrentUser: () => Promise.resolve(null),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        successAlert: successAlertMock,
        errorAlert: errorAlertMock,
    }),
}));

const { useEmailVerificationCodeMutations } = await import(
    "@/app/[locale]/(authenticated)/confirm-email/(hooks)/useEmailVerificationCode"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");

const apiErrorsCopy = globalTranslations["pt-br"].packages.utils.apiErrors;

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}

function renderMutations() {
    return renderHook(
        () => useEmailVerificationCodeMutations({ onInvalidCode: vi.fn() }),
        { wrapper }
    );
}

function refusal(status: number, code: string): AxiosError {
    const config = { headers: new AxiosHeaders() };
    return new AxiosError("Request failed", "ERR_BAD_REQUEST", config, {}, {
        status,
        statusText: "",
        headers: new AxiosHeaders(),
        config,
        data: { error: { code } },
    } as never);
}

beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });
});

describe("useEmailVerificationCodeMutations · sendCodeMutation refusals", () => {
    it.each([
        "EMAIL_VERIFICATION_CODE_SEND_LIMIT",
        "EMAIL_VERIFICATION_CODE_RECENTLY_SENT",
    ] as const)("re-reads the status after %s", async (code) => {
        sendMock.mockRejectedValue(
            refusal(HTTP_STATUS.TOO_MANY_REQUESTS, code)
        );
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderMutations();

        result.current.sendCodeMutation.mutate();

        await waitFor(() =>
            expect(result.current.sendCodeMutation.isError).toBe(true)
        );
        expect(errorAlertMock).toHaveBeenCalledTimes(1);
        expect(errorAlertMock).toHaveBeenCalledWith(apiErrorsCopy[code]);
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.emailVerification.codeStatus(),
        });
    });

    it("keeps the status when the email could not be sent", async () => {
        sendMock.mockRejectedValue(
            refusal(HTTP_STATUS.SERVICE_UNAVAILABLE, "EMAIL_SEND_FAILED")
        );
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderMutations();

        result.current.sendCodeMutation.mutate();

        await waitFor(() =>
            expect(result.current.sendCodeMutation.isError).toBe(true)
        );
        expect(errorAlertMock).toHaveBeenCalledTimes(1);
        expect(errorAlertMock).toHaveBeenCalledWith(
            apiErrorsCopy.EMAIL_SEND_FAILED
        );
        expect(invalidate).not.toHaveBeenCalled();
    });

    it("keeps the status on a network failure without an API code", async () => {
        sendMock.mockRejectedValue(new Error("Network Error"));
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderMutations();

        result.current.sendCodeMutation.mutate();

        await waitFor(() =>
            expect(result.current.sendCodeMutation.isError).toBe(true)
        );
        expect(errorAlertMock).toHaveBeenCalledTimes(1);
        expect(invalidate).not.toHaveBeenCalled();
    });
});

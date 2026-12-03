import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    statusMock,
    sendMock,
    confirmMock,
    reloadCurrentUserMock,
    signOutMock,
    successAlertMock,
    errorAlertMock,
    replaceMock,
} = vi.hoisted(() => ({
    statusMock: vi.fn(),
    sendMock: vi.fn(),
    confirmMock: vi.fn(),
    reloadCurrentUserMock: vi.fn(),
    signOutMock: vi.fn(),
    successAlertMock: vi.fn(),
    errorAlertMock: vi.fn(),
    replaceMock: vi.fn(),
}));

// The password manager badge tracking polls on timers that outlive the jsdom teardown.
vi.mock("input-otp", async (importOriginal) => {
    const original = await importOriginal<typeof import("input-otp")>();
    const OTPInput = (props: ComponentProps<typeof original.OTPInput>) => (
        <original.OTPInput {...props} pushPasswordManagerStrategy="none" />
    );
    return { ...original, OTPInput };
});

class NoopObserver {
    observe() {
        return;
    }
    unobserve() {
        return;
    }
    disconnect() {
        return;
    }
}
globalThis.ResizeObserver ??=
    NoopObserver as unknown as typeof globalThis.ResizeObserver;

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        authApi: {
            emailVerificationCodeStatus: () => statusMock(),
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
    reloadCurrentUser: () => reloadCurrentUserMock(),
}));

vi.mock("@repo/auth/provider", () => {
    const useAuthMock = () => ({
        signOut: { mutate: signOutMock, isPending: false },
    });
    return { default: useAuthMock, useAuthActions: useAuthMock };
});

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        successAlert: successAlertMock,
        errorAlert: errorAlertMock,
    }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br/confirm-email",
}));

const { ConfirmEmailClient } = await import(
    "@/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");

const codeCopy =
    globalTranslations["pt-br"].apps.app.pages.emailVerification.code;
const apiErrorsCopy = globalTranslations["pt-br"].packages.utils.apiErrors;
const DESTINATION = "/pt-br/invite?token=abc";
const MASKED = "q•••e@example.com";
const originalLocation = window.location;

const PAST = "2020-01-01T00:00:00.000Z";
const ONE_MINUTE_MS = 60_000;
const RESEND_COUNTDOWN = /Reenviar em \d+ s/;
const FAR_FUTURE = "2999-01-01T00:00:00.000Z";
const LONG_MASKED = "q•••3@alunos.universidadefederaldoriograndedosul.edu.br";
const HOURLY_CEILING_WAIT_MS = 2_997_000;
const HOURLY_CEILING_LABEL = "Reenviar em 50 min";
const DAILY_CEILING_WAIT_MS = 71_997_000;
const DAILY_CEILING_LABEL = "Reenviar em 20 h";
const BREAK_ANYWHERE = "[overflow-wrap:anywhere]";

function noCodeStatus(resendAvailableAt: string | null = null) {
    return {
        required: true,
        pending: false,
        expiresAt: null,
        resendAvailableAt,
    };
}

function pendingStatus(resendAvailableAt: string | null = null): {
    required: boolean;
    pending: boolean;
    expiresAt: string | null;
    resendAvailableAt: string | null;
} {
    return {
        required: true,
        pending: true,
        expiresAt: FAR_FUTURE,
        resendAvailableAt,
    };
}

function apiError(status: number, code: string): AxiosError {
    const headers = new AxiosHeaders();
    const config = { headers };
    return new AxiosError("Request failed", "ERR_BAD_REQUEST", config, {}, {
        status,
        statusText: "",
        headers: new AxiosHeaders(),
        config,
        data: { error: { code } },
    } as never);
}

type CodeStatus = ReturnType<typeof pendingStatus>;

let prefetchedStatus: CodeStatus | undefined;

/**
 * Stands for the status the page prefetches on the server and hydrates: the screen
 * paints its body on the first render, and later reads go through `statusMock`.
 */
function prefetchStatus(status: CodeStatus) {
    prefetchedStatus = status;
    statusMock.mockResolvedValue(status);
}

function renderClient(maskedEmail = MASKED, dataRights?: ReactNode) {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false, staleTime: Number.POSITIVE_INFINITY },
            mutations: { retry: false },
        },
    });
    if (prefetchedStatus) {
        queryClient.setQueryData(
            queryKeys.emailVerification.codeStatus(),
            prefetchedStatus
        );
    }
    return render(
        <QueryClientProvider client={queryClient}>
            <ConfirmEmailClient
                dataRights={dataRights}
                destination={DESTINATION}
                maskedEmail={maskedEmail}
            />
        </QueryClientProvider>
    );
}

function typeCode(code: string) {
    fireEvent.change(screen.getByLabelText(codeCopy.fieldLabel), {
        target: { value: code },
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    prefetchedStatus = undefined;
    reloadCurrentUserMock.mockResolvedValue(null);
    Object.defineProperty(window, "location", {
        configurable: true,
        value: {
            pathname: "/pt-br/confirm-email",
            replace: replaceMock,
            search: "",
        },
    });
});

afterEach(() => {
    cleanup();
    Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
    });
});

describe("ConfirmEmailClient", () => {
    it("renders the data rights section it receives, above the sign out link", () => {
        prefetchStatus(noCodeStatus());
        renderClient(MASKED, <section data-testid="data-rights" />);

        const section = screen.getByTestId("data-rights");
        const signOut = screen.getByRole("button", { name: codeCopy.signOut });
        expect(section.nextElementSibling).toBe(signOut);
    });

    it("offers to send a code when none is live, naming the masked address", async () => {
        prefetchStatus({
            required: true,
            pending: false,
            expiresAt: null,
            resendAvailableAt: null,
        });
        renderClient();

        const send = screen.getByRole("button", { name: codeCopy.send });
        expect(
            screen.getByText(
                codeCopy.noCodeDescription.replace("{email}", MASKED)
            )
        ).toBeTruthy();
        expect(screen.queryByLabelText(codeCopy.fieldLabel)).toBeNull();
        await waitFor(() => expect(send.hasAttribute("disabled")).toBe(false));
    });

    it("shows the code field once a code is sent, with the resend countdown", async () => {
        prefetchStatus({
            required: true,
            pending: false,
            expiresAt: null,
            resendAvailableAt: null,
        });
        const resendAt = new Date(Date.now() + ONE_MINUTE_MS).toISOString();
        sendMock.mockResolvedValue({
            sent: true,
            expiresAt: FAR_FUTURE,
            resendAvailableAt: resendAt,
        });
        renderClient();

        const send = screen.getByRole("button", { name: codeCopy.send });
        await waitFor(() => expect(send.hasAttribute("disabled")).toBe(false));
        fireEvent.click(send);
        fireEvent.click(send);

        await screen.findByLabelText(codeCopy.fieldLabel);
        expect(sendMock).toHaveBeenCalledTimes(1);
        expect(sendMock).toHaveBeenCalledWith({ locale: "pt-br" });
        expect(successAlertMock).toHaveBeenCalledWith(codeCopy.sent);
        const resend = screen.getByRole("button", {
            name: RESEND_COUNTDOWN,
        });
        expect(resend.hasAttribute("disabled")).toBe(true);
        expect(
            screen.getByText(codeCopy.description.replace("{email}", MASKED))
        ).toBeTruthy();
    });

    it("confirms the typed code once, reloads the user and leaves for the destination", async () => {
        prefetchStatus(pendingStatus(PAST));
        confirmMock.mockResolvedValue({ confirmed: true });
        renderClient();

        screen.getByLabelText(codeCopy.fieldLabel);
        typeCode("048213");
        const confirm = screen.getByRole("button", { name: codeCopy.confirm });
        fireEvent.click(confirm);
        fireEvent.click(confirm);

        await waitFor(() =>
            expect(replaceMock).toHaveBeenCalledWith(DESTINATION)
        );
        expect(confirmMock).toHaveBeenCalledTimes(1);
        expect(confirmMock).toHaveBeenCalledWith({ code: "048213" });
        expect(reloadCurrentUserMock).toHaveBeenCalledTimes(1);
    });

    it("refuses an incomplete code inline without calling the API", async () => {
        prefetchStatus(pendingStatus(PAST));
        renderClient();

        screen.getByLabelText(codeCopy.fieldLabel);
        typeCode("0482");
        fireEvent.click(screen.getByRole("button", { name: codeCopy.confirm }));

        await screen.findByText(codeCopy.validation.length);
        expect(confirmMock).not.toHaveBeenCalled();
    });

    it("puts a wrong code error on the field and clears it", async () => {
        prefetchStatus(pendingStatus(PAST));
        confirmMock.mockRejectedValue(
            apiError(HTTP_STATUS.BAD_REQUEST, "EMAIL_VERIFICATION_CODE_INVALID")
        );
        renderClient();

        screen.getByLabelText(codeCopy.fieldLabel);
        typeCode("111111");
        fireEvent.click(screen.getByRole("button", { name: codeCopy.confirm }));

        await screen.findByText(apiErrorsCopy.EMAIL_VERIFICATION_CODE_INVALID, {
            exact: false,
        });
        const field = screen.getByLabelText(
            codeCopy.fieldLabel
        ) as HTMLInputElement;
        expect(field.value).toBe("");
        expect(field.getAttribute("aria-invalid")).toBe("true");
        expect(errorAlertMock).not.toHaveBeenCalled();
        expect(replaceMock).not.toHaveBeenCalled();
    });

    it("goes back to offering a new code when the code is locked", async () => {
        prefetchStatus(pendingStatus(PAST));
        statusMock.mockResolvedValue(noCodeStatus());
        confirmMock.mockRejectedValue(
            apiError(
                HTTP_STATUS.TOO_MANY_REQUESTS,
                "EMAIL_VERIFICATION_CODE_LOCKED"
            )
        );
        renderClient();

        screen.getByLabelText(codeCopy.fieldLabel);
        typeCode("111111");
        fireEvent.click(screen.getByRole("button", { name: codeCopy.confirm }));

        await screen.findByRole("button", { name: codeCopy.send });
        expect(errorAlertMock).toHaveBeenCalledWith(
            expect.stringContaining(
                apiErrorsCopy.EMAIL_VERIFICATION_CODE_LOCKED
            )
        );
    });

    it("keeps the typed code and lets it be sent again when the provider fails to confirm", async () => {
        prefetchStatus(pendingStatus(PAST));
        confirmMock
            .mockRejectedValueOnce(
                apiError(
                    HTTP_STATUS.SERVICE_UNAVAILABLE,
                    "EMAIL_VERIFICATION_CODE_CONFIRM_FAILED"
                )
            )
            .mockResolvedValue({ confirmed: true });
        renderClient();

        screen.getByLabelText(codeCopy.fieldLabel);
        typeCode("048213");
        fireEvent.click(screen.getByRole("button", { name: codeCopy.confirm }));

        await waitFor(() =>
            expect(errorAlertMock).toHaveBeenCalledWith(
                expect.stringContaining(
                    apiErrorsCopy.EMAIL_VERIFICATION_CODE_CONFIRM_FAILED
                )
            )
        );
        const field = screen.getByLabelText(
            codeCopy.fieldLabel
        ) as HTMLInputElement;
        expect(field.value).toBe("048213");
        expect(field.getAttribute("aria-invalid")).not.toBe("true");
        expect(replaceMock).not.toHaveBeenCalled();
        expect(statusMock).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: codeCopy.confirm }));

        await waitFor(() =>
            expect(replaceMock).toHaveBeenCalledWith(DESTINATION)
        );
        expect(confirmMock).toHaveBeenCalledTimes(2);
        expect(confirmMock).toHaveBeenLastCalledWith({ code: "048213" });
    });

    it("reports a refused send with the translated code", async () => {
        prefetchStatus({
            required: true,
            pending: false,
            expiresAt: null,
            resendAvailableAt: null,
        });
        sendMock.mockRejectedValue(
            apiError(HTTP_STATUS.SERVICE_UNAVAILABLE, "EMAIL_SEND_FAILED")
        );
        renderClient();

        const send = screen.getByRole("button", { name: codeCopy.send });
        await waitFor(() => expect(send.hasAttribute("disabled")).toBe(false));
        fireEvent.click(send);

        await waitFor(() =>
            expect(errorAlertMock).toHaveBeenCalledWith(
                expect.stringContaining(apiErrorsCopy.EMAIL_SEND_FAILED)
            )
        );
        expect(
            screen.getByRole("button", { name: codeCopy.send })
        ).toBeTruthy();
    });

    it.each([
        [
            "EMAIL_VERIFICATION_CODE_RECENTLY_SENT",
            () =>
                pendingStatus(
                    new Date(Date.now() + ONE_MINUTE_MS).toISOString()
                ),
            RESEND_COUNTDOWN,
        ],
        [
            "EMAIL_VERIFICATION_CODE_SEND_LIMIT",
            () =>
                noCodeStatus(
                    new Date(Date.now() + HOURLY_CEILING_WAIT_MS).toISOString()
                ),
            HOURLY_CEILING_LABEL,
        ],
    ] as const)(
        "disables the send button with the wait read again after %s, without a reload",
        async (code, refreshedStatus, waitLabel) => {
            prefetchStatus(noCodeStatus());
            statusMock.mockResolvedValue(refreshedStatus());
            sendMock.mockRejectedValue(
                apiError(HTTP_STATUS.TOO_MANY_REQUESTS, code)
            );
            renderClient();

            const send = screen.getByRole("button", { name: codeCopy.send });
            await waitFor(() =>
                expect(send.hasAttribute("disabled")).toBe(false)
            );
            fireEvent.click(send);

            const resend = await screen.findByRole("button", {
                name: waitLabel,
            });
            expect(resend.hasAttribute("disabled")).toBe(true);
            expect(sendMock).toHaveBeenCalledTimes(1);
            expect(statusMock).toHaveBeenCalledTimes(1);
            expect(errorAlertMock).toHaveBeenCalledWith(
                expect.stringContaining(apiErrorsCopy[code])
            );
        }
    );

    it("offers to try again when the status cannot be read", async () => {
        statusMock
            .mockRejectedValueOnce(new Error("network"))
            .mockResolvedValue(pendingStatus(PAST));
        renderClient();

        await screen.findByText(codeCopy.loadError);
        act(() => {
            fireEvent.click(
                screen.getByRole("button", {
                    name: globalTranslations["pt-br"].components.button.retry,
                })
            );
        });

        await screen.findByLabelText(codeCopy.fieldLabel);
    });

    it("leaves at once when the account no longer needs the code", async () => {
        prefetchStatus({
            required: false,
            pending: false,
            expiresAt: null,
            resendAvailableAt: null,
        });
        renderClient();

        await waitFor(() =>
            expect(replaceMock).toHaveBeenCalledWith(DESTINATION)
        );
    });

    it("signs out from the secondary link", () => {
        prefetchStatus(pendingStatus(PAST));
        renderClient();

        fireEvent.click(screen.getByRole("button", { name: codeCopy.signOut }));

        expect(signOutMock).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["with a live code", pendingStatus(PAST), codeCopy.description],
        ["without a code", noCodeStatus(), codeCopy.noCodeDescription],
    ])(
        "lets an address with no break point wrap inside the card %s",
        (_state, status, template) => {
            prefetchStatus(status);
            renderClient(LONG_MASKED);

            const paragraph = screen.getByText(
                template.replace("{email}", LONG_MASKED)
            );

            expect(paragraph.className).toContain(BREAK_ANYWHERE);
        }
    );

    it.each([
        ["with a live code", pendingStatus],
        ["without a code", noCodeStatus],
    ])(
        "shows the hourly ceiling in minutes, with its message, %s",
        (_state, statusFor) => {
            prefetchStatus(
                statusFor(
                    new Date(Date.now() + HOURLY_CEILING_WAIT_MS).toISOString()
                )
            );
            renderClient();

            const resend = screen.getByRole("button", {
                name: HOURLY_CEILING_LABEL,
            });

            expect(resend.hasAttribute("disabled")).toBe(true);
            expect(
                screen.getByText(
                    apiErrorsCopy.EMAIL_VERIFICATION_CODE_SEND_LIMIT
                )
            ).toBeTruthy();
            expect(
                screen.queryByRole("button", { name: RESEND_COUNTDOWN })
            ).toBeNull();
        }
    );

    it.each([
        ["with a live code", pendingStatus],
        ["without a code", noCodeStatus],
    ])(
        "shows the daily ceiling in hours, with its message, %s",
        (_state, statusFor) => {
            prefetchStatus(
                statusFor(
                    new Date(Date.now() + DAILY_CEILING_WAIT_MS).toISOString()
                )
            );
            renderClient();

            const resend = screen.getByRole("button", {
                name: DAILY_CEILING_LABEL,
            });

            expect(resend.hasAttribute("disabled")).toBe(true);
            expect(
                screen.getByText(
                    apiErrorsCopy.EMAIL_VERIFICATION_CODE_SEND_LIMIT
                )
            ).toBeTruthy();
        }
    );

    it("keeps the seconds and no ceiling message inside the resend interval", () => {
        prefetchStatus(
            pendingStatus(new Date(Date.now() + ONE_MINUTE_MS).toISOString())
        );
        renderClient();

        screen.getByRole("button", { name: RESEND_COUNTDOWN });

        expect(
            screen.queryByText(apiErrorsCopy.EMAIL_VERIFICATION_CODE_SEND_LIMIT)
        ).toBeNull();
    });
});

// @vitest-environment jsdom
import { globalTranslations } from "@repo/internationalization/translations/global";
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
import { AxiosError, type AxiosResponse } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { unsubscribeMock, errorAlertMock } = vi.hoisted(() => ({
    unsubscribeMock: vi.fn(),
    errorAlertMock: vi.fn(),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: errorAlertMock,
        infoAlert: vi.fn(),
        successAlert: vi.fn(),
        warningAlert: vi.fn(),
    }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        account: {
            unsubscribeEmails: (...args: unknown[]) => unsubscribeMock(...args),
        },
    },
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br/email-preferences/unsubscribe",
    useRouter: () => ({ push: vi.fn() }),
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { UnsubscribeEmailsClient } = await import(
    "@/app/[locale]/email-preferences/unsubscribe/unsubscribe-emails-client"
);

const pageCopy =
    globalTranslations["pt-br"].apps.web.pages.emailPreferences.unsubscribe;
const apiErrors = globalTranslations["pt-br"].packages.utils
    .apiErrors as Record<string, string>;

function apiError(status: number, code: string): AxiosError {
    return new AxiosError(
        "request failed",
        "ERR_BAD_REQUEST",
        undefined,
        undefined,
        {
            status,
            statusText: "",
            data: { error: { code } },
            headers: {},
            config: {},
        } as unknown as AxiosResponse
    );
}

function renderPage(token: string) {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    render(
        <QueryClientProvider client={queryClient}>
            <LocaleProvider>
                <UnsubscribeEmailsClient token={token} />
            </LocaleProvider>
        </QueryClientProvider>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    unsubscribeMock.mockResolvedValue({ unsubscribed: true });
    window.history.replaceState(
        null,
        "",
        "/pt-br/email-preferences/unsubscribe?token=tok"
    );
});

afterEach(cleanup);

describe("unsubscribe emails page", () => {
    it("explains the broken link and offers no button without a token", () => {
        renderPage("");

        expect(screen.getByText(pageCopy.invalid.title)).toBeTruthy();
        expect(screen.queryByRole("button")).toBeNull();
    });

    it("drops the token from the address bar and waits for a click", async () => {
        renderPage("tok");

        await waitFor(() => expect(window.location.search).toBe(""));
        expect(unsubscribeMock).not.toHaveBeenCalled();
    });

    it("unsubscribes once, even with two clicks while pending, and focuses the result", async () => {
        let resolveCall: ((value: { unsubscribed: true }) => void) | undefined;
        unsubscribeMock.mockReturnValue(
            new Promise((resolve) => {
                resolveCall = resolve;
            })
        );
        renderPage("tok");
        const button = screen.getByRole("button", { name: pageCopy.button });

        fireEvent.click(button);
        fireEvent.click(button);
        await act(async () => {
            resolveCall?.({ unsubscribed: true });
            await Promise.resolve();
        });

        expect(unsubscribeMock).toHaveBeenCalledTimes(1);
        expect(unsubscribeMock).toHaveBeenCalledWith({ token: "tok" });
        expect(await screen.findByText(pageCopy.done.title)).toBeTruthy();
        expect(document.activeElement?.textContent).toBe(pageCopy.done.title);
    });

    it("points to the account preferences when the link no longer works", async () => {
        unsubscribeMock.mockRejectedValue(
            apiError(HTTP_STATUS.NOT_FOUND, "EMAIL_UNSUBSCRIBE_LINK_INVALID")
        );
        renderPage("tok");

        fireEvent.click(screen.getByRole("button", { name: pageCopy.button }));

        expect(await screen.findByText(pageCopy.expired.title)).toBeTruthy();
        expect(screen.getByText(pageCopy.expired.description)).toBeTruthy();
        expect(screen.queryByRole("button")).toBeNull();
    });

    it("keeps the button and shows the translated error on any other failure", async () => {
        unsubscribeMock.mockRejectedValue(
            apiError(HTTP_STATUS.TOO_MANY_REQUESTS, "AUTH_RATE_LIMITED")
        );
        renderPage("tok");

        fireEvent.click(screen.getByRole("button", { name: pageCopy.button }));

        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toContain(apiErrors.AUTH_RATE_LIMITED);
        expect(errorAlertMock).toHaveBeenCalledTimes(1);
        expect(
            screen.getByRole("button", { name: pageCopy.button })
        ).toBeTruthy();
    });
});

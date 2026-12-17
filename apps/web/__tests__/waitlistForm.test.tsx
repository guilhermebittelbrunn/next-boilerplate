// @vitest-environment jsdom
import { globalTranslations } from "@repo/internationalization/translations/global";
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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { joinMock, errorAlertMock, trackEventMock } = vi.hoisted(() => ({
    joinMock: vi.fn(),
    errorAlertMock: vi.fn(),
    trackEventMock: vi.fn(),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: errorAlertMock,
        infoAlert: vi.fn(),
        successAlert: vi.fn(),
        warningAlert: vi.fn(),
    }),
}));

vi.mock("@repo/analytics/events-context", () => ({
    useAnalyticsEvent: () => trackEventMock,
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        waitlist: { join: (...args: unknown[]) => joinMock(...args) },
    },
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br",
    useRouter: () => ({ push: vi.fn() }),
}));

// Radix measures the checkbox to size its hidden native input; jsdom has no layout.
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

const { LocaleProvider } = await import("@repo/internationalization/client");
const { WaitlistFormClient } = await import(
    "@/app/[locale]/components/waitlist/waitlist-form-client"
);
const { buildWaitlistFormSchema } = await import(
    "@/app/[locale]/components/waitlist/validations/waitlist"
);

const waitlistCopy = globalTranslations["pt-br"].apps.web.pages.waitlist;
const TYPED_EMAIL = "qa-waitlist@example.com";

function renderForm(available = true) {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    render(
        <QueryClientProvider client={queryClient}>
            <LocaleProvider>
                <WaitlistFormClient available={available} source="pricing" />
            </LocaleProvider>
        </QueryClientProvider>
    );
}

const emailField = () =>
    screen.getByLabelText(waitlistCopy.form.email) as HTMLInputElement;
const consentBox = () => screen.getByRole("checkbox");
const submitButton = () =>
    screen.getByRole("button", { name: waitlistCopy.form.cta });

function fill({ consent = true } = {}) {
    fireEvent.change(emailField(), { target: { value: TYPED_EMAIL } });
    if (consent) {
        fireEvent.click(consentBox());
    }
}

function unavailableError(): AxiosError {
    const headers = new AxiosHeaders();
    const config = { headers };
    return new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, {}, {
        status: 503,
        statusText: "Service Unavailable",
        headers,
        config,
        data: { error: { code: "WAITLIST_UNAVAILABLE" } },
    } as never);
}

beforeEach(() => {
    vi.clearAllMocks();
    joinMock.mockResolvedValue({ joined: true });
});

afterEach(cleanup);

describe("buildWaitlistFormSchema", () => {
    it.each(["pt-br", "en", "es"] as const)(
        "explains missing consent and a bad email in %s",
        (locale) => {
            const dictionary = globalTranslations[locale];
            const result = buildWaitlistFormSchema(dictionary).safeParse({
                email: "nope",
                consent: false,
                website: "",
            });
            const messages = result.success
                ? []
                : result.error.issues.map((issue) => issue.message);
            const validation = dictionary.apps.web.pages.waitlist.validation;

            expect(messages).toContain(validation.emailInvalid);
            expect(messages).toContain(validation.consentRequired);
        }
    );
});

describe("waitlist form", () => {
    it("starts with the consent box unchecked", () => {
        renderForm();

        expect(consentBox().getAttribute("aria-checked")).toBe("false");
    });

    it("sends nothing without consent", async () => {
        renderForm();
        fill({ consent: false });

        fireEvent.click(submitButton());

        expect(
            await screen.findByText(waitlistCopy.validation.consentRequired)
        ).toBeTruthy();
        expect(joinMock).not.toHaveBeenCalled();
    });

    it("sends consent, source and language, and tracks the lead without the email", async () => {
        renderForm();
        fill();

        fireEvent.click(submitButton());

        expect(await screen.findByRole("status")).toBeTruthy();
        expect(document.activeElement?.textContent).toBe(
            waitlistCopy.sent.title
        );
        expect(joinMock).toHaveBeenCalledWith({
            email: TYPED_EMAIL,
            consent: true,
            source: "pricing",
            locale: "pt-br",
            website: undefined,
        });
        expect(trackEventMock).toHaveBeenCalledWith("generate_lead", {
            form: "waitlist",
        });
        expect(JSON.stringify(trackEventMock.mock.calls)).not.toContain(
            TYPED_EMAIL
        );
    });

    it("shows the translated message when the API is closed", async () => {
        joinMock.mockRejectedValue(unavailableError());
        renderForm();
        fill();

        fireEvent.click(submitButton());

        const message =
            globalTranslations["pt-br"].packages.utils.apiErrors
                .WAITLIST_UNAVAILABLE;
        await waitFor(() =>
            expect(errorAlertMock).toHaveBeenCalledWith(message)
        );
        expect(screen.getByRole("alert").textContent).toBe(message);
        expect(trackEventMock).not.toHaveBeenCalled();
    });

    it("sends once when the form is submitted twice in the same task", async () => {
        joinMock.mockReturnValue(new Promise(vi.fn()));
        renderForm();
        fill();
        await act(async () => {
            await Promise.resolve();
        });
        const form = submitButton().closest("form") as HTMLFormElement;

        fireEvent.submit(form);
        fireEvent.submit(form);
        await waitFor(() => expect(joinMock).toHaveBeenCalled());
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });

        expect(joinMock).toHaveBeenCalledTimes(1);
    });

    it("shows the closed notice instead of the form when unavailable", () => {
        renderForm(false);

        expect(screen.getByText(waitlistCopy.unavailable.title)).toBeTruthy();
        expect(screen.queryByRole("textbox")).toBeNull();
    });
});

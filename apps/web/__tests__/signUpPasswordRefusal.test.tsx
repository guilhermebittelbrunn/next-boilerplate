// @vitest-environment jsdom
import { globalTranslations } from "@repo/internationalization/translations/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { signUpMock, errorAlertMock } = vi.hoisted(() => ({
    signUpMock: vi.fn(),
    errorAlertMock: vi.fn(),
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        user: null,
        loading: false,
        signIn: { isPending: false, mutate: vi.fn() },
        signInWithGoogle: { isPending: false, mutate: vi.fn() },
    }),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: errorAlertMock }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { authApi: { signUp: signUpMock } },
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "es" }),
    usePathname: () => "/es/sign-up",
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/link", () => ({
    default: ({
        children,
        ...props
    }: {
        children: ReactNode;
        [prop: string]: unknown;
    }) => <a {...props}>{children}</a>,
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { SignUpFormClient } = await import(
    "@/app/[locale]/sign-up/components/sign-up-form-client"
);

const dictionary = globalTranslations.es;
const apiErrorCopy = dictionary.packages.utils.apiErrors;

function apiError(code: string): AxiosError {
    const config = { headers: new AxiosHeaders() };
    return new AxiosError(
        "Request failed",
        "ERR_BAD_REQUEST",
        config,
        {},
        {
            status: 400,
            statusText: "Bad Request",
            headers: new AxiosHeaders(),
            config,
            data: { error: { code } },
        }
    );
}

function fillAndSubmit(): HTMLInputElement {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    const { container } = render(
        <QueryClientProvider client={queryClient}>
            <LocaleProvider>
                <SignUpFormClient available />
            </LocaleProvider>
        </QueryClientProvider>
    );
    const field = (name: string) => {
        const input = container.querySelector<HTMLInputElement>(
            `input[name="${name}"]`
        );
        if (!input) {
            throw new Error(`the ${name} field was not rendered`);
        }
        return input;
    };
    fireEvent.change(field("email"), {
        target: { value: "qa-refused-password-web@example.com" },
    });
    fireEvent.change(field("password"), {
        target: { value: "brand-new-secret" },
    });
    fireEvent.change(field("confirmPassword"), {
        target: { value: "brand-new-secret" },
    });
    fireEvent.click(
        screen.getByRole("button", {
            name: dictionary.apps.web.pages.signUp.form.submit,
        })
    );
    return field("password");
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(cleanup);

describe("web SignUpFormClient password refusal", () => {
    it("shows it on the field, with no toast and no form-level error", async () => {
        signUpMock.mockRejectedValue(apiError("AUTH_PASSWORD_COMPROMISED"));

        const field = fillAndSubmit();

        const message = await screen.findByText(
            apiErrorCopy.AUTH_PASSWORD_COMPROMISED
        );
        expect(field.getAttribute("aria-invalid")).toBe("true");
        expect(field.getAttribute("aria-describedby")).toContain(message.id);
        expect(document.activeElement).toBe(field);
        expect(screen.queryByRole("alert")).toBeNull();
        expect(errorAlertMock).not.toHaveBeenCalled();
    });

    it("keeps the toast and the form-level error for any other code", async () => {
        signUpMock.mockRejectedValue(apiError("VALIDATION_FAILED"));

        fillAndSubmit();

        await waitFor(() =>
            expect(errorAlertMock).toHaveBeenCalledWith(
                apiErrorCopy.VALIDATION_FAILED
            )
        );
        expect(screen.getByRole("alert").textContent).toBe(
            apiErrorCopy.VALIDATION_FAILED
        );
    });
});

import { globalTranslations } from "@repo/internationalization/translations/global";
import type { AccountDTO } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    changePasswordMock,
    setPasswordMock,
    createUserMock,
    errorAlertMock,
    pushMock,
} = vi.hoisted(() => ({
    changePasswordMock: vi.fn(),
    setPasswordMock: vi.fn(),
    createUserMock: vi.fn(),
    errorAlertMock: vi.fn(),
    pushMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        account: {
            changePassword: changePasswordMock,
            setPassword: setPasswordMock,
        },
        user: { create: createUserMock },
    },
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ successAlert: vi.fn(), errorAlert: errorAlertMock }),
}));

vi.mock("@repo/auth/client", () => ({
    linkProvider: vi.fn(),
    reauthenticateWithProvider: vi.fn().mockResolvedValue("fresh-token"),
}));

vi.mock("@repo/auth/provider", () => {
    const useAuthMock = () => ({ signOut: { mutate: vi.fn() } });
    return { default: useAuthMock, useAuthActions: useAuthMock };
});

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({ isImpersonating: false }),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useListUserInvitations",
    () => ({
        useListUserInvitations: () => ({
            data: { enabled: false },
            isError: false,
            isFetching: false,
            refetch: vi.fn(),
        }),
    })
);

vi.mock("@/shared/components/ui/Header", () => ({ Header: () => null }));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: pushMock, back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

const { AccountSecurityForm } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecurityForm"
);
const { CreateUserClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/create/CreateUserClient"
);

const dictionary = globalTranslations["pt-br"];
const apiErrorCopy = dictionary.packages.utils.apiErrors;
const PASSWORD = "brand-new-secret";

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

function accountWith(providerId: string): AccountDTO {
    return {
        providerData: [
            {
                providerId,
                uid: `${providerId}-uid`,
                displayName: null,
                email: "owner@example.com",
                phoneNumber: null,
            },
        ],
    } as unknown as AccountDTO;
}

type PasswordScreen = {
    screen: string;
    ui: () => ReactNode;
    values: Record<string, string>;
    apiMock: typeof createUserMock;
};

const SCREENS: PasswordScreen[] = [
    {
        screen: "password change",
        ui: () => (
            <AccountSecurityForm
                account={accountWith("password")}
                passwordOnly
            />
        ),
        values: {
            currentPassword: "current-secret",
            password: PASSWORD,
            confirmPassword: PASSWORD,
        },
        apiMock: changePasswordMock,
    },
    {
        screen: "first password",
        ui: () => (
            <AccountSecurityForm
                account={accountWith("google.com")}
                passwordOnly
            />
        ),
        values: { password: PASSWORD, confirmPassword: PASSWORD },
        apiMock: setPasswordMock,
    },
    {
        screen: "user creation by the admin",
        ui: () => <CreateUserClient />,
        values: {
            email: "qa-refused-password@example.com",
            password: PASSWORD,
            confirmPassword: PASSWORD,
        },
        apiMock: createUserMock,
    },
];

function renderAndSubmit(ui: ReactNode, values: Record<string, string>) {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    const { container } = render(
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    );
    for (const [name, value] of Object.entries(values)) {
        const input = container.querySelector(`input[name="${name}"]`);
        if (!input) {
            throw new Error(`the ${name} field was not rendered`);
        }
        fireEvent.change(input, { target: { value } });
    }
    const form = container.querySelector("form");
    if (!form) {
        throw new Error("the form was not rendered");
    }
    fireEvent.submit(form);
    return container.querySelector<HTMLInputElement>('input[name="password"]');
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe.each(SCREENS)("$screen", ({ ui, values, apiMock }) => {
    it("shows a refused password on the field, without a toast", async () => {
        apiMock.mockRejectedValue(apiError("AUTH_PASSWORD_COMPROMISED"));

        const field = renderAndSubmit(ui(), values);

        const message = await screen.findByText(
            apiErrorCopy.AUTH_PASSWORD_COMPROMISED
        );
        expect(field?.getAttribute("aria-invalid")).toBe("true");
        expect(field?.getAttribute("aria-describedby")).toContain(message.id);
        expect(document.activeElement).toBe(field);
        expect(errorAlertMock).not.toHaveBeenCalled();
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("keeps alerting on any other error", async () => {
        apiMock.mockRejectedValue(apiError("VALIDATION_FAILED"));

        const field = renderAndSubmit(ui(), values);

        await waitFor(() =>
            expect(errorAlertMock).toHaveBeenCalledWith(
                apiErrorCopy.VALIDATION_FAILED
            )
        );
        expect(field?.getAttribute("aria-invalid")).toBe("false");
    });
});

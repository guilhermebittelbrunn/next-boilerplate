import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    errorAlertMock,
    goToSecondFactorMock,
    resolvePathMock,
    signInWithProviderMock,
    successAlertMock,
} = vi.hoisted(() => ({
    errorAlertMock: vi.fn(),
    goToSecondFactorMock: vi.fn(),
    resolvePathMock: vi.fn(),
    signInWithProviderMock: vi.fn(),
    successAlertMock: vi.fn(),
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        loading: false,
        user: null,
        signIn: { isPending: false, mutate: vi.fn() },
    }),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: errorAlertMock,
        infoAlert: vi.fn(),
        successAlert: successAlertMock,
        warningAlert: vi.fn(),
    }),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { setAuthorizationHeader: vi.fn(), authApi: {} },
}));

vi.mock("@/shared/hooks/useSignedInRedirect", () => ({
    useSignedInRedirect: vi.fn(),
}));

vi.mock("@/shared/hooks/useEmailLinkSignIn", () => ({
    useEmailLinkAvailability: () => ({ data: undefined, isLoading: false }),
}));

vi.mock("@/shared/lib/postLoginNavigation", () => ({
    resolveAppPostLoginPath: (...args: unknown[]) => resolvePathMock(...args),
}));

vi.mock("@/shared/lib/secondFactorNavigation", () => ({
    goToSecondFactor: (...args: unknown[]) => goToSecondFactorMock(...args),
}));

vi.mock("@/shared/lib/socialSignInApi", () => {
    class SecondFactorRequiredMock extends Error {
        constructor() {
            super("Second factor required");
            this.name = "SecondFactorRequiredError";
        }
    }
    return {
        SecondFactorRequiredError: SecondFactorRequiredMock,
        signInWithProviderViaApi: (...args: unknown[]) =>
            signInWithProviderMock(...args),
    };
});

vi.mock(
    "@/app/[locale]/(unauthenticated)/components/SocialSignInButtons",
    () => ({
        SocialSignInButtons: ({
            onSelect,
        }: {
            onSelect: (providerId: string) => void;
        }) => (
            <button onClick={() => onSelect("google.com")} type="button">
                social-google
            </button>
        ),
    })
);

const { SecondFactorRequiredError } = await import(
    "@/shared/lib/socialSignInApi"
);
const { SignInForm } = await import(
    "@/app/[locale]/(unauthenticated)/sign-in/components/SignInForm"
);
const { default: SignUpFormClient } = await import(
    "@/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient"
);

const screens: [string, () => ReactNode][] = [
    ["login", () => <SignInForm />],
    ["cadastro", () => <SignUpFormClient />],
];

function renderScreen(screenOf: () => ReactNode) {
    const queryClient = new QueryClient({
        defaultOptions: {
            mutations: { retry: false },
            queries: { retry: false },
        },
    });
    render(
        <QueryClientProvider client={queryClient}>
            {screenOf()}
        </QueryClientProvider>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    cleanup();
});

describe.each(screens)("login social na tela de %s", (_, screenOf) => {
    it("leva ao desafio do segundo fator quando a conta exige, sem alerta de erro", async () => {
        signInWithProviderMock.mockRejectedValue(
            new SecondFactorRequiredError()
        );
        renderScreen(screenOf);

        fireEvent.click(screen.getByRole("button", { name: "social-google" }));

        await waitFor(() =>
            expect(goToSecondFactorMock).toHaveBeenCalledWith("pt-br")
        );
        expect(errorAlertMock).not.toHaveBeenCalled();
        expect(successAlertMock).not.toHaveBeenCalled();
        expect(resolvePathMock).not.toHaveBeenCalled();
    });

    it("mostra o erro e não vai ao desafio quando a falha é outra", async () => {
        signInWithProviderMock.mockRejectedValue(new Error("popup closed"));
        renderScreen(screenOf);

        fireEvent.click(screen.getByRole("button", { name: "social-google" }));

        await waitFor(() => expect(errorAlertMock).toHaveBeenCalledTimes(1));
        expect(goToSecondFactorMock).not.toHaveBeenCalled();
    });
});

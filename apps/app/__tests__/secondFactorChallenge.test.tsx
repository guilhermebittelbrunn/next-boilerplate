import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

const {
    authState,
    completeSecondFactorMock,
    signOutMutateMock,
    verifyMock,
    endSessionMock,
    setAuthorizationHeaderMock,
    routerReplaceMock,
    errorAlertMock,
} = vi.hoisted(() => ({
    authState: {
        loading: false,
        user: null as { getIdToken: () => Promise<string> } | null,
    },
    completeSecondFactorMock: vi.fn(),
    signOutMutateMock: vi.fn(),
    verifyMock: vi.fn(),
    endSessionMock: vi.fn(),
    setAuthorizationHeaderMock: vi.fn(),
    routerReplaceMock: vi.fn(),
    errorAlertMock: vi.fn(),
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        loading: authState.loading,
        user: authState.user,
        completeSecondFactor: completeSecondFactorMock,
        signOut: { mutate: signOutMutateMock, isPending: false },
    }),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: errorAlertMock,
        successAlert: vi.fn(),
        infoAlert: vi.fn(),
        warningAlert: vi.fn(),
    }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        setAuthorizationHeader: (...args: unknown[]) =>
            setAuthorizationHeaderMock(...args),
        authApi: {
            verifySecondFactor: (...args: unknown[]) => verifyMock(...args),
            endSession: () => endSessionMock(),
        },
    },
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: routerReplaceMock, push: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

const { QueryClient, QueryClientProvider } = await import(
    "@tanstack/react-query"
);
const { SecondFactorChallenge } = await import(
    "@/app/[locale]/(unauthenticated)/sign-in/second-factor/components/SecondFactorChallenge"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const ptBr = globalTranslations["pt-br"];
const challengeCopy = ptBr.apps.app.pages.signIn.secondFactor;
const apiErrors = ptBr.packages.utils.apiErrors;
const STATUS_BAD_REQUEST = 400;
const STATUS_UNAUTHORIZED = 401;

function apiError(status: number, code: string): AxiosError {
    const headers = new AxiosHeaders();
    const config = { headers };
    return new AxiosError("Request failed", "ERR_BAD_REQUEST", config, {}, {
        status,
        statusText: "Error",
        headers,
        config,
        data: { error: { code } },
    } as never);
}

function renderChallenge() {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <SecondFactorChallenge />
        </QueryClientProvider>
    );
}

async function submitCode(value: string) {
    fireEvent.change(screen.getByRole("textbox"), { target: { value } });
    await act(async () => {
        fireEvent.click(
            screen.getByRole("button", { name: challengeCopy.submit })
        );
        await Promise.resolve();
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    authState.loading = false;
    authState.user = { getIdToken: () => Promise.resolve("pending-id-token") };
    verifyMock.mockResolvedValue({ verified: true });
    completeSecondFactorMock.mockResolvedValue(undefined);
    endSessionMock.mockResolvedValue(undefined);
});

afterEach(() => cleanup());

describe("SecondFactorChallenge", () => {
    it("manda o código do app com o ID token do login pendente e conclui a sessão", async () => {
        renderChallenge();

        await submitCode("287082");

        await waitFor(() =>
            expect(completeSecondFactorMock).toHaveBeenCalledTimes(1)
        );
        expect(setAuthorizationHeaderMock).toHaveBeenCalledWith(
            "pending-id-token"
        );
        expect(verifyMock).toHaveBeenCalledWith({ code: "287082" });
    });

    it("troca para código de recuperação e manda no campo certo", async () => {
        renderChallenge();

        fireEvent.click(
            screen.getByRole("button", { name: challengeCopy.useRecoveryCode })
        );
        expect(
            screen.getByText(challengeCopy.recoveryDescription)
        ).toBeTruthy();
        await submitCode("abcde-23456");

        await waitFor(() =>
            expect(verifyMock).toHaveBeenCalledWith({
                recoveryCode: "abcde-23456",
            })
        );
    });

    it("mostra o código inválido no campo, sem sair", async () => {
        verifyMock.mockRejectedValue(
            apiError(STATUS_BAD_REQUEST, "AUTH_SECOND_FACTOR_INVALID_CODE")
        );
        renderChallenge();

        await submitCode("000000");

        expect(
            await screen.findByText(apiErrors.AUTH_SECOND_FACTOR_INVALID_CODE)
        ).toBeTruthy();
        expect(signOutMutateMock).not.toHaveBeenCalled();
        expect(completeSecondFactorMock).not.toHaveBeenCalled();
    });

    it("sai e avisa quando as tentativas acabam", async () => {
        verifyMock.mockRejectedValue(
            apiError(
                STATUS_UNAUTHORIZED,
                "AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS"
            )
        );
        renderChallenge();

        await submitCode("000000");

        await waitFor(() => expect(signOutMutateMock).toHaveBeenCalledTimes(1));
        expect(errorAlertMock).toHaveBeenCalledWith(
            apiErrors.AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS
        );
    });

    it("recusa enviar código fora do formato", async () => {
        renderChallenge();

        await submitCode("12");

        expect(
            await screen.findByText(challengeCopy.validation.codeLength)
        ).toBeTruthy();
        expect(verifyMock).not.toHaveBeenCalled();
    });

    it("cancelar encerra o login pendente na API e sai", async () => {
        renderChallenge();

        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: challengeCopy.cancel })
            );
            await Promise.resolve();
        });

        await waitFor(() => expect(signOutMutateMock).toHaveBeenCalledTimes(1));
        expect(endSessionMock).toHaveBeenCalledTimes(1);
        expect(setAuthorizationHeaderMock).toHaveBeenCalledWith(
            "pending-id-token"
        );
    });

    it("sem usuário no navegador, volta ao login", async () => {
        authState.user = null;

        renderChallenge();

        await waitFor(() =>
            expect(routerReplaceMock).toHaveBeenCalledWith("/pt-br/sign-in")
        );
    });
});

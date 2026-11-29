import { EXISTING_PASSWORD_MIN_LENGTH } from "@repo/shared/utils/helpers/passwordPolicy";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getIdTokenMock, setAuthorizationHeaderMock, signInFnMock, mutateSpy } =
    vi.hoisted(() => ({
        getIdTokenMock: vi.fn(),
        mutateSpy: vi.fn(),
        setAuthorizationHeaderMock: vi.fn(),
        signInFnMock: vi.fn(),
    }));

vi.mock("@repo/auth/provider", async () => {
    const { useMutation } = await import("@tanstack/react-query");
    const { createContext, createElement, useContext } = await import("react");
    const SignInContext = createContext<unknown>(null);

    function SignInMutationProvider({ children }: { children: ReactNode }) {
        const signIn = useMutation({
            mutationFn: (credentials: unknown) => signInFnMock(credentials),
        });
        return createElement(
            SignInContext.Provider,
            { value: signIn },
            children
        );
    }

    return {
        AuthTestProvider: SignInMutationProvider,
        default: () => {
            const signIn = useContext(SignInContext) as {
                mutate: (...args: unknown[]) => void;
            };
            return {
                loading: false,
                user: null,
                signIn: {
                    ...signIn,
                    mutate: (...args: unknown[]) => {
                        mutateSpy(...args);
                        signIn.mutate(...args);
                    },
                },
            };
        },
    };
});

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: vi.fn(),
        infoAlert: vi.fn(),
        successAlert: vi.fn(),
        warningAlert: vi.fn(),
    }),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        setAuthorizationHeader: (...args: unknown[]) =>
            setAuthorizationHeaderMock(...args),
    },
}));

vi.mock("@/shared/lib/socialSignInApi", () => ({
    signInWithProviderViaApi: vi.fn(),
}));

vi.mock("@/shared/lib/postLoginNavigation", () => ({
    resolveAppPostLoginPath: vi.fn(),
}));

const { AuthTestProvider } = (await import(
    "@repo/auth/provider"
)) as unknown as {
    AuthTestProvider: (props: { children: ReactNode }) => ReactNode;
};
const { LocaleProvider } = await import("@repo/internationalization/client");
const { SignInForm } = await import(
    "@/app/[locale]/(unauthenticated)/sign-in/components/SignInForm"
);

const EMAIL = "qa-auth-session-hygiene@example.com";
const PASSWORD = "a".repeat(EXISTING_PASSWORD_MIN_LENGTH);
const MACROTASK_ROUNDS = 5;

function renderForm() {
    const queryClient = new QueryClient({
        defaultOptions: {
            mutations: { retry: false },
            queries: { retry: false },
        },
    });
    render(
        <QueryClientProvider client={queryClient}>
            <AuthTestProvider>
                <LocaleProvider>
                    <SignInForm />
                </LocaleProvider>
            </AuthTestProvider>
        </QueryClientProvider>
    );
}

function inputNamed(name: string): HTMLInputElement {
    const input = document.querySelector<HTMLInputElement>(
        `input[name="${name}"]`
    );
    if (!input) {
        throw new Error(`the ${name} field was not rendered`);
    }
    return input;
}

beforeEach(() => {
    vi.clearAllMocks();
    getIdTokenMock.mockResolvedValue("id-token");
    signInFnMock.mockResolvedValue({ user: { getIdToken: getIdTokenMock } });
});

describe("formulário de login da app e o header Authorization", () => {
    it("envia só os valores e não grava o token no apiClient depois do sucesso", async () => {
        renderForm();
        fireEvent.change(inputNamed("email"), { target: { value: EMAIL } });
        fireEvent.change(inputNamed("password"), {
            target: { value: PASSWORD },
        });

        await act(async () => {
            fireEvent.submit(inputNamed("email").form as HTMLFormElement);
            for (let round = 0; round < MACROTASK_ROUNDS; round++) {
                await new Promise((resolve) => setTimeout(resolve, 0));
            }
        });

        expect(mutateSpy).toHaveBeenCalledTimes(1);
        expect(mutateSpy.mock.calls[0]).toEqual([
            { email: EMAIL, password: PASSWORD },
        ]);
        expect(signInFnMock).toHaveBeenCalledTimes(1);
        expect(getIdTokenMock).not.toHaveBeenCalled();
        expect(setAuthorizationHeaderMock).not.toHaveBeenCalled();
    });
});

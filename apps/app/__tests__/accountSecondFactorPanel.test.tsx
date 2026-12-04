import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
})) as unknown as typeof window.matchMedia;

const {
    panelMock,
    statusMock,
    startSetupMock,
    enableMock,
    disableMock,
    regenerateMock,
    signOutMutateMock,
} = vi.hoisted(() => ({
    panelMock: vi.fn(),
    statusMock: vi.fn(),
    startSetupMock: vi.fn(),
    enableMock: vi.fn(),
    disableMock: vi.fn(),
    regenerateMock: vi.fn(),
    signOutMutateMock: vi.fn(),
}));

vi.mock("@repo/auth/provider", () => {
    const useAuthMock = () => ({
        signOut: { mutate: signOutMutateMock, isPending: false },
    });
    return { default: useAuthMock, useAuthActions: useAuthMock };
});

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));

vi.mock("@/shared/lib/formatDisplayDateTime", () => ({
    useFormatDisplayDateTime: () => (value: string) => `quando:${value}`,
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useFindAccountSecondFactor",
    () => ({ useFindAccountSecondFactor: () => statusMock() })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useAccountSecondFactorMutations",
    async () => {
        const { useMutation } = await import("@tanstack/react-query");
        return {
            useAccountSecondFactorMutations: () => ({
                startSetupMutation: useMutation({ mutationFn: startSetupMock }),
                enableMutation: useMutation({ mutationFn: enableMock }),
                disableMutation: useMutation({ mutationFn: disableMock }),
                regenerateMutation: useMutation({ mutationFn: regenerateMock }),
            }),
        };
    }
);

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

const { QueryClient, QueryClientProvider } = await import(
    "@tanstack/react-query"
);
const { AccountSecondFactorPanel } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorPanel"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const secondFactorCopy =
    globalTranslations["pt-br"].apps.app.pages.common.account.security
        .secondFactor;

const RECOVERY_CODES = Array.from(
    { length: 10 },
    (_, index) => `AAAA${index}-BBBB${index}`
);

function statusOf(overrides: Record<string, unknown> = {}) {
    return {
        data: {
            available: true,
            enabled: false,
            enabledAt: null,
            recoveryCodesRemaining: 0,
            recoveryCodesGeneratedAt: null,
            ...overrides,
        },
        isLoading: false,
        isFetching: false,
        error: null,
        refetch: vi.fn(),
    };
}

function renderPanel() {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <AccountSecondFactorPanel />
        </QueryClientProvider>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    panelMock.mockReturnValue({ isImpersonating: false });
    statusMock.mockReturnValue(statusOf());
    startSetupMock.mockResolvedValue({
        secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
        otpauthUri: "otpauth://totp/App:qa?secret=GEZDGNBVGY3TQOJQ",
        expiresAt: "2026-11-28T12:10:00.000Z",
    });
    enableMock.mockResolvedValue({ recoveryCodes: RECOVERY_CODES });
});

afterEach(() => cleanup());

describe("AccountSecondFactorPanel", () => {
    it("não renderiza nada quando a API não tem a chave", () => {
        statusMock.mockReturnValue(statusOf({ available: false }));

        const { container } = renderPanel();

        expect(container.innerHTML).toBe("");
    });

    it("ativa em três passos e só conclui com a caixa marcada", async () => {
        renderPanel();

        fireEvent.click(
            screen.getByRole("button", { name: secondFactorCopy.enable })
        );
        await screen.findByText("GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ");
        expect(
            screen
                .getByRole("link", {
                    name: secondFactorCopy.setup.stepSecret.openApp,
                })
                .getAttribute("href")
        ).toContain("otpauth://totp/");

        fireEvent.click(
            screen.getByRole("button", {
                name: secondFactorCopy.setup.stepSecret.next,
            })
        );
        const codeInput = await screen.findByRole("textbox");
        fireEvent.change(codeInput, { target: { value: "287082" } });
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", {
                    name: secondFactorCopy.setup.stepCode.confirm,
                })
            );
            await Promise.resolve();
        });

        await waitFor(() =>
            expect(enableMock).toHaveBeenCalledWith(
                { code: "287082" },
                expect.anything()
            )
        );
        for (const code of RECOVERY_CODES) {
            expect(await screen.findByText(code)).toBeTruthy();
        }
        const done = screen.getByRole("button", {
            name: secondFactorCopy.setup.stepRecovery.done,
        });
        expect(done.hasAttribute("disabled")).toBe(true);

        fireEvent.click(
            screen.getByRole("checkbox", {
                name: secondFactorCopy.setup.stepRecovery.acknowledge,
            })
        );
        expect(done.hasAttribute("disabled")).toBe(false);
    });

    it("ao abrir a ativação, o foco entra no diálogo antes de a chave carregar", async () => {
        const neverSettles = new Promise<never>(() => {
            // the key stays loading, which is when the dialog has nothing focusable
        });
        startSetupMock.mockReturnValue(neverSettles);
        renderPanel();
        const enableButton = screen.getByRole("button", {
            name: secondFactorCopy.enable,
        });
        enableButton.focus();

        fireEvent.click(enableButton);

        const dialog = await screen.findByRole("alertdialog");
        await waitFor(() =>
            expect(dialog.contains(document.activeElement)).toBe(true)
        );
        expect(document.activeElement).toBe(
            screen.getByRole("heading", { name: secondFactorCopy.setup.title })
        );
    });

    it("mostra a data, os códigos restantes e o aviso quando estão acabando", () => {
        statusMock.mockReturnValue(
            statusOf({
                enabled: true,
                enabledAt: "2026-11-01T00:00:00.000Z",
                recoveryCodesRemaining: 2,
            })
        );

        renderPanel();

        expect(
            screen.getByText(
                secondFactorCopy.enabledAt.replace(
                    "{date}",
                    "quando:2026-11-01T00:00:00.000Z"
                )
            )
        ).toBeTruthy();
        expect(
            screen.getByText(
                secondFactorCopy.recoveryRemaining.replace("{count}", "2")
            )
        ).toBeTruthy();
        expect(screen.getByText(secondFactorCopy.recoveryLow)).toBeTruthy();
    });

    it("desabilita as ações sob personificação", () => {
        panelMock.mockReturnValue({ isImpersonating: true });
        statusMock.mockReturnValue(statusOf({ enabled: true }));

        renderPanel();

        for (const name of [
            secondFactorCopy.regenerate,
            secondFactorCopy.disable,
        ]) {
            expect(
                screen.getByRole("button", { name }).hasAttribute("disabled")
            ).toBe(true);
        }
    });

    it("mostra o erro de carregamento com tentar de novo", () => {
        statusMock.mockReturnValue({
            ...statusOf(),
            data: undefined,
            error: new Error("network"),
        });

        renderPanel();

        expect(screen.getByRole("alert")).toBeTruthy();
    });

    describe("sessão aberta há mais de 5 minutos", () => {
        const recentSignInRefusal = () =>
            Object.assign(new Error("refused"), {
                response: {
                    status: 400,
                    data: {
                        error: { code: "ACCOUNT_RECENT_SIGN_IN_REQUIRED" },
                    },
                },
            });

        it("a ativação pede para entrar de novo e volta para esta página", async () => {
            startSetupMock.mockRejectedValue(recentSignInRefusal());
            const assign = vi.fn();
            const originalLocation = window.location;
            Object.defineProperty(window, "location", {
                configurable: true,
                value: {
                    ...originalLocation,
                    assign,
                    pathname: "/pt-br/account",
                    search: "?tab=security",
                },
            });
            signOutMutateMock.mockImplementation(
                (_: unknown, options: { onSuccess: () => void }) =>
                    options.onSuccess()
            );

            try {
                renderPanel();
                fireEvent.click(
                    screen.getByRole("button", {
                        name: secondFactorCopy.enable,
                    })
                );

                expect(
                    await screen.findByText(
                        secondFactorCopy.recentSignIn.description
                    )
                ).toBeTruthy();
                fireEvent.click(
                    screen.getByRole("button", {
                        name: secondFactorCopy.recentSignIn.action,
                    })
                );

                expect(signOutMutateMock).toHaveBeenCalledTimes(1);
                expect(assign).toHaveBeenCalledWith(
                    `/pt-br/sign-in?redirect=${encodeURIComponent("/pt-br/account?tab=security")}`
                );
            } finally {
                Object.defineProperty(window, "location", {
                    configurable: true,
                    value: originalLocation,
                });
            }
        });

        it("desligar mostra o aviso no lugar do formulário, sem erro no campo", async () => {
            statusMock.mockReturnValue(
                statusOf({ enabled: true, recoveryCodesRemaining: 5 })
            );
            disableMock.mockRejectedValue(recentSignInRefusal());

            renderPanel();
            fireEvent.click(
                screen.getByRole("button", { name: secondFactorCopy.disable })
            );
            const codeInput = await screen.findByRole("textbox");
            fireEvent.change(codeInput, { target: { value: "ABCDE-23456" } });
            await act(async () => {
                fireEvent.click(
                    screen.getByRole("button", {
                        name: secondFactorCopy.disableDialog.confirm,
                    })
                );
                await Promise.resolve();
            });

            expect(
                await screen.findByText(
                    secondFactorCopy.recentSignIn.description
                )
            ).toBeTruthy();
            expect(screen.queryByRole("textbox")).toBeNull();
            expect(signOutMutateMock).not.toHaveBeenCalled();
        });
    });
});

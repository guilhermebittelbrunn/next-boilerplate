import type { AccountDTO } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    panelMock,
    linkProviderMock,
    reloadCurrentUserMock,
    confirmLinkedMock,
    unlinkMock,
    successAlertMock,
    errorAlertMock,
    signOutMutateMock,
    signInProvidersMock,
} = vi.hoisted(() => ({
    signInProvidersMock: vi.fn(),
    panelMock: vi.fn(),
    linkProviderMock: vi.fn(),
    reloadCurrentUserMock: vi.fn(),
    confirmLinkedMock: vi.fn(),
    unlinkMock: vi.fn(),
    successAlertMock: vi.fn(),
    errorAlertMock: vi.fn(),
    signOutMutateMock: vi.fn(),
}));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));

vi.mock("@repo/auth/provider", () => {
    const useAuthMock = () => ({ signOut: { mutate: signOutMutateMock } });
    return { default: useAuthMock, useAuthActions: useAuthMock };
});

vi.mock("@repo/auth/client", () => ({
    linkProvider: (...args: unknown[]) => linkProviderMock(...args),
    reauthenticateWithProvider: vi.fn(),
    reloadCurrentUser: (...args: unknown[]) => reloadCurrentUserMock(...args),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        authApi: {
            signInProviders: (...args: unknown[]) =>
                signInProvidersMock(...args),
        },
        account: {
            confirmSignInMethodLinked: (...args: unknown[]) =>
                confirmLinkedMock(...args),
            unlinkSignInMethod: (...args: unknown[]) => unlinkMock(...args),
            setPassword: vi.fn(),
        },
    },
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: errorAlertMock,
        successAlert: successAlertMock,
    }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

const { AccountSignInMethodsPanel } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSignInMethodsPanel"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const accountCopy = globalTranslations["pt-br"].apps.app.pages.common.account;
const methodsCopy = accountCopy.security.signInMethods;
const firebaseErrors =
    globalTranslations["pt-br"].packages.auth.provider.firebase.error;
const GOOGLE_EMAIL = "owner.google@example.com";
const SETTLE_DELAY_MS = 20;
const NOT_LINKED_ROWS_WITH_EVERY_PROVIDER = 3;

function accountWith(...providerIds: string[]): AccountDTO {
    return {
        providerData: providerIds.map((providerId) => ({
            providerId,
            uid: `${providerId}-uid`,
            displayName: null,
            email: providerId === "google.com" ? GOOGLE_EMAIL : null,
            phoneNumber: null,
        })),
    } as unknown as AccountDTO;
}

function firebaseError(code: string) {
    return Object.assign(new Error(`Firebase: Error (${code}).`), { code });
}

function renderPanel(account: AccountDTO | undefined) {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <AccountSignInMethodsPanel account={account} />
        </QueryClientProvider>
    );
}

const unlinkButton = (methodLabel: string) =>
    screen.getByRole("button", {
        name: methodsCopy.unlinkAriaLabel.replace("{method}", methodLabel),
    }) as HTMLButtonElement;

const linkButtonName = (providerLabel: string) =>
    methodsCopy.linkProvider.replace("{provider}", providerLabel);

const linkProviderButton = (providerLabel: string) =>
    screen.getByRole("button", {
        name: linkButtonName(providerLabel),
    }) as HTMLButtonElement;

const linkGoogleButton = () => linkProviderButton("Google");

beforeEach(() => {
    for (const mock of [
        panelMock,
        linkProviderMock,
        reloadCurrentUserMock,
        confirmLinkedMock,
        unlinkMock,
        successAlertMock,
        errorAlertMock,
        signOutMutateMock,
        signInProvidersMock,
    ]) {
        mock.mockReset();
    }
    signInProvidersMock.mockResolvedValue({ providers: ["google.com"] });
    panelMock.mockReturnValue({ isImpersonating: false });
    linkProviderMock.mockResolvedValue({});
    confirmLinkedMock.mockResolvedValue({ confirmed: true });
    unlinkMock.mockResolvedValue(undefined);
    reloadCurrentUserMock.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe("AccountSignInMethodsPanel — lista", () => {
    it("lista senha e Google com o e-mail da conta Google", () => {
        renderPanel(accountWith("password", "google.com"));

        expect(screen.getByText(methodsCopy.methods.password)).toBeTruthy();
        expect(screen.getByText(methodsCopy.methods.google)).toBeTruthy();
        expect(screen.getAllByText(methodsCopy.linked)).toHaveLength(2);
        expect(screen.getByText(GOOGLE_EMAIL)).toBeTruthy();
        expect(unlinkButton(methodsCopy.methods.password).disabled).toBe(false);
        expect(unlinkButton(methodsCopy.methods.google).disabled).toBe(false);
    });

    it("com um método só, desabilita o desvínculo e explica por quê", () => {
        renderPanel(accountWith("google.com"));

        expect(unlinkButton(methodsCopy.methods.google).disabled).toBe(true);
        expect(screen.getByText(methodsCopy.lastMethodHint)).toBeTruthy();
        expect(screen.getByText(methodsCopy.notLinked)).toBeTruthy();
    });

    it("mostra um provedor desconhecido pelo id cru", () => {
        renderPanel(accountWith("password", "apple.com"));

        expect(screen.getByText("apple.com")).toBeTruthy();
        expect(unlinkButton("apple.com").disabled).toBe(false);
    });

    it("sem GitHub e Microsoft ligados, não oferece vincular nenhum dos dois", async () => {
        renderPanel(accountWith("password"));

        await waitFor(() => expect(signInProvidersMock).toHaveBeenCalled());
        await new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY_MS));
        expect(screen.queryByText(methodsCopy.methods.github)).toBeNull();
        expect(screen.queryByText(methodsCopy.methods.microsoft)).toBeNull();
        expect(linkGoogleButton()).toBeTruthy();
    });

    it("só oferece o Google quando a disponibilidade falha", async () => {
        signInProvidersMock.mockRejectedValue(new Error("network"));
        renderPanel(accountWith("password"));

        await waitFor(() => expect(signInProvidersMock).toHaveBeenCalled());
        await new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY_MS));
        expect(screen.queryByText(methodsCopy.methods.github)).toBeNull();
        expect(linkGoogleButton()).toBeTruthy();
    });

    it("com GitHub e Microsoft ligados, lista os dois com o botão de vincular", async () => {
        signInProvidersMock.mockResolvedValue({
            providers: ["google.com", "github.com", "microsoft.com"],
        });
        renderPanel(accountWith("password"));

        await waitFor(() =>
            expect(linkProviderButton(methodsCopy.methods.github)).toBeTruthy()
        );
        expect(linkProviderButton(methodsCopy.methods.microsoft)).toBeTruthy();
        expect(screen.getAllByText(methodsCopy.notLinked)).toHaveLength(
            NOT_LINKED_ROWS_WITH_EVERY_PROVIDER
        );
    });

    it("mantém o GitHub vinculado e desvinculável mesmo desligado", async () => {
        renderPanel(accountWith("password", "github.com"));

        await waitFor(() => expect(signInProvidersMock).toHaveBeenCalled());
        expect(screen.getByText(methodsCopy.methods.github)).toBeTruthy();
        expect(unlinkButton(methodsCopy.methods.github).disabled).toBe(false);
        expect(
            screen.queryByRole("button", {
                name: linkButtonName(methodsCopy.methods.github),
            })
        ).toBeNull();
    });

    it("não lista nada enquanto a conta carrega", () => {
        renderPanel(undefined);

        expect(screen.queryByText(methodsCopy.methods.password)).toBeNull();
        expect(screen.queryAllByRole("button")).toHaveLength(0);
    });

    it("desabilita todas as ações durante uma personificação", () => {
        panelMock.mockReturnValue({ isImpersonating: true });
        renderPanel(accountWith("password"));

        expect(linkGoogleButton().disabled).toBe(true);
        expect(unlinkButton(methodsCopy.methods.password).disabled).toBe(true);
    });
});

describe("AccountSignInMethodsPanel — vincular o Google", () => {
    it("vincula pelo popup e depois registra na API", async () => {
        renderPanel(accountWith("password"));

        fireEvent.click(linkGoogleButton());

        await waitFor(() =>
            expect(successAlertMock).toHaveBeenCalledWith(
                accountCopy.messages.signInMethodLinked.replace(
                    "{provider}",
                    "Google"
                )
            )
        );
        expect(linkProviderMock).toHaveBeenCalledTimes(1);
        expect(linkProviderMock).toHaveBeenCalledWith("google.com");
        expect(confirmLinkedMock).toHaveBeenCalledWith({
            providerId: "google.com",
        });
        expect(linkProviderMock.mock.invocationCallOrder[0]).toBeLessThan(
            confirmLinkedMock.mock.invocationCallOrder[0] ?? 0
        );
        expect(errorAlertMock).not.toHaveBeenCalled();
    });

    it.each(["auth/popup-closed-by-user", "auth/cancelled-popup-request"])(
        "fechar o popup (%s) não abre alerta nem chama a API",
        async (code) => {
            linkProviderMock.mockRejectedValue(firebaseError(code));
            renderPanel(accountWith("password"));

            fireEvent.click(linkGoogleButton());

            await waitFor(() => expect(linkProviderMock).toHaveBeenCalled());
            await waitFor(() =>
                expect(linkGoogleButton().disabled).toBe(false)
            );
            await new Promise((resolve) =>
                setTimeout(resolve, SETTLE_DELAY_MS)
            );
            expect(linkProviderMock).toHaveBeenCalledTimes(1);
            expect(confirmLinkedMock).not.toHaveBeenCalled();
            expect(errorAlertMock).not.toHaveBeenCalled();
            expect(successAlertMock).not.toHaveBeenCalled();
        }
    );

    it.each([
        "auth/credential-already-in-use",
        "auth/popup-blocked",
        "auth/unauthorized-domain",
        "auth/operation-not-allowed",
    ] as const)("traduz %s e não registra vínculo", async (code) => {
        linkProviderMock.mockRejectedValue(firebaseError(code));
        renderPanel(accountWith("password"));

        fireEvent.click(linkGoogleButton());

        await waitFor(() =>
            expect(errorAlertMock).toHaveBeenCalledWith(firebaseErrors[code])
        );
        expect(confirmLinkedMock).not.toHaveBeenCalled();
    });
});

describe("AccountSignInMethodsPanel — vincular GitHub e Microsoft", () => {
    it.each([
        ["github.com", "github"],
        ["microsoft.com", "microsoft"],
    ] as const)(
        "vincula %s pelo popup e registra o id certo na API",
        async (providerId, labelKey) => {
            signInProvidersMock.mockResolvedValue({
                providers: ["google.com", providerId],
            });
            const label = methodsCopy.methods[labelKey];
            renderPanel(accountWith("password"));

            await waitFor(() => expect(linkProviderButton(label)).toBeTruthy());
            fireEvent.click(linkProviderButton(label));

            await waitFor(() =>
                expect(successAlertMock).toHaveBeenCalledWith(
                    accountCopy.messages.signInMethodLinked.replace(
                        "{provider}",
                        label
                    )
                )
            );
            expect(linkProviderMock).toHaveBeenCalledWith(providerId);
            expect(confirmLinkedMock).toHaveBeenCalledWith({ providerId });
        }
    );

    it("o diálogo de desvincular o GitHub usa o aviso genérico", () => {
        renderPanel(accountWith("password", "github.com"));

        fireEvent.click(unlinkButton(methodsCopy.methods.github));

        expect(
            screen.getByText(methodsCopy.unlinkDialog.otherWarning)
        ).toBeTruthy();
    });
});

describe("AccountSignInMethodsPanel — desvincular", () => {
    it("só desvincula depois da confirmação, sem consultar o Firebase do navegador", async () => {
        renderPanel(accountWith("password", "google.com"));

        fireEvent.click(unlinkButton(methodsCopy.methods.google));
        expect(
            screen.getByText(methodsCopy.unlinkDialog.googleWarning)
        ).toBeTruthy();
        expect(unlinkMock).not.toHaveBeenCalled();

        fireEvent.click(
            screen.getByRole("button", {
                name: methodsCopy.unlinkDialog.confirm,
            })
        );

        await waitFor(() =>
            expect(successAlertMock).toHaveBeenCalledWith(
                accountCopy.messages.signInMethodUnlinked
            )
        );
        expect(unlinkMock).toHaveBeenCalledWith("google.com");
        expect(reloadCurrentUserMock).not.toHaveBeenCalled();
        expect(signOutMutateMock).not.toHaveBeenCalled();
    });

    it("pede a confirmação do desvínculo com o botão destrutivo", () => {
        renderPanel(accountWith("password", "google.com"));

        fireEvent.click(unlinkButton(methodsCopy.methods.google));

        expect(
            screen
                .getByRole("button", { name: methodsCopy.unlinkDialog.confirm })
                .getAttribute("data-variant")
        ).toBe("destructive");
    });

    it("desvincular a senha encerra a sessão", async () => {
        renderPanel(accountWith("password", "google.com"));

        fireEvent.click(unlinkButton(methodsCopy.methods.password));
        fireEvent.click(
            screen.getByRole("button", {
                name: methodsCopy.unlinkDialog.confirm,
            })
        );

        await waitFor(() => expect(signOutMutateMock).toHaveBeenCalledTimes(1));
        expect(unlinkMock).toHaveBeenCalledWith("password");
        expect(successAlertMock).toHaveBeenCalledWith(
            accountCopy.messages.passwordUnlinked
        );
        expect(reloadCurrentUserMock).not.toHaveBeenCalled();
        expect(errorAlertMock).not.toHaveBeenCalled();
    });

    it("não sai da conta quando a API recusa o desvínculo da senha", async () => {
        unlinkMock.mockRejectedValue(new Error("boom"));
        renderPanel(accountWith("password", "google.com"));

        fireEvent.click(unlinkButton(methodsCopy.methods.password));
        fireEvent.click(
            screen.getByRole("button", {
                name: methodsCopy.unlinkDialog.confirm,
            })
        );

        await waitFor(() => expect(errorAlertMock).toHaveBeenCalled());
        expect(signOutMutateMock).not.toHaveBeenCalled();
    });

    it("o diálogo da senha avisa que e-mail e senha deixam de abrir a conta", () => {
        renderPanel(accountWith("password", "google.com"));

        fireEvent.click(unlinkButton(methodsCopy.methods.password));

        expect(
            screen.getByText(methodsCopy.unlinkDialog.passwordWarning)
        ).toBeTruthy();
    });

    it("cancelar o diálogo não chama a API", () => {
        renderPanel(accountWith("password", "google.com"));

        fireEvent.click(unlinkButton(methodsCopy.methods.google));
        fireEvent.click(
            screen.getByRole("button", {
                name: methodsCopy.unlinkDialog.cancel,
            })
        );

        expect(unlinkMock).not.toHaveBeenCalled();
    });

    it("bloqueia as outras ações enquanto um desvínculo roda", async () => {
        let finishUnlink: (() => void) | undefined;
        unlinkMock.mockReturnValue(
            new Promise<void>((resolve) => {
                finishUnlink = resolve;
            })
        );
        renderPanel(accountWith("password", "google.com"));

        fireEvent.click(unlinkButton(methodsCopy.methods.google));
        fireEvent.click(
            screen.getByRole("button", {
                name: methodsCopy.unlinkDialog.confirm,
            })
        );

        await waitFor(() =>
            expect(unlinkButton(methodsCopy.methods.password).disabled).toBe(
                true
            )
        );
        finishUnlink?.();
        await waitFor(() => expect(successAlertMock).toHaveBeenCalled());
    });
});

import type { AccountDTO } from "@repo/sdk/src/types";
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { storageEnabledMock, updateProfileMutateMock } = vi.hoisted(() => ({
    storageEnabledMock: vi.fn(),
    updateProfileMutateMock: vi.fn(),
}));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({ isImpersonating: false }),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useAccountMutations",
    () => ({
        useAccountMutations: () => ({
            updateProfileMutation: {
                mutate: updateProfileMutateMock,
                isPending: false,
            },
            updatePreferencesMutation: { mutate: vi.fn(), isPending: false },
        }),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountEmailChangeDialog",
    () => ({ AccountEmailChangeDialog: () => null })
);

vi.mock("@/shared/lib/storageEnabled", () => ({
    isStorageEnabled: () => storageEnabledMock(),
}));

vi.mock("@/shared/hooks/useFileUpload", () => ({
    useFileUpload: () => ({ uploadFile: vi.fn(), isUploading: false }),
}));

vi.mock("next-themes", () => ({
    useTheme: () => ({ setTheme: vi.fn() }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

const { UnsavedChangesProvider, useGuardedLinkNavigate } = await import(
    "@/shared/providers/UnsavedChangesProvider"
);
const { AccountProfileForm } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountProfileForm"
);
const { AccountPreferencesForm } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const accountProfile =
    globalTranslations["pt-br"].apps.app.pages.common.account.profile;

type NavigateHandler =
    | ((event: { preventDefault: () => void }) => void)
    | undefined;

const captured: { onNavigate: NavigateHandler } = { onNavigate: undefined };

function LinkProbe() {
    const guardNavigation = useGuardedLinkNavigate();
    captured.onNavigate = guardNavigation("/pt-br/entities");
    return null;
}

function linkIsBlocked() {
    const event = { preventDefault: vi.fn() };
    act(() => {
        captured.onNavigate?.(event);
    });
    return event.preventDefault.mock.calls.length > 0;
}

function profileAccount(displayName: string): AccountDTO {
    return {
        id: "account-1",
        email: "qa-unsaved@example.com",
        displayName,
        phone: null,
        avatar: "https://example.com/avatar.png",
        avatarUrl: "https://example.com/avatar.png",
        providerData: [],
    } as unknown as AccountDTO;
}

function preferencesAccount(locale: "pt-br" | "en" | "es"): AccountDTO {
    return {
        id: "account-1",
        preferences: { theme: "dark", locale },
    } as unknown as AccountDTO;
}

beforeEach(() => {
    globalThis.ResizeObserver ??= class {
        observe() {
            return;
        }
        unobserve() {
            return;
        }
        disconnect() {
            return;
        }
    };
    vi.clearAllMocks();
    captured.onNavigate = undefined;
});

describe("AccountProfileForm com o aviso de alterações não salvas", () => {
    it.each([
        ["sem storage", false],
        ["com upload de imagem", true],
    ])(
        "abre limpo quando a conta chega, %s",
        async (_label, storageEnabled) => {
            storageEnabledMock.mockReturnValue(storageEnabled);
            const { rerender } = render(
                <UnsavedChangesProvider>
                    <LinkProbe />
                    <AccountProfileForm account={undefined} />
                </UnsavedChangesProvider>
            );

            rerender(
                <UnsavedChangesProvider>
                    <LinkProbe />
                    <AccountProfileForm account={profileAccount("QA")} />
                </UnsavedChangesProvider>
            );

            await waitFor(() => {
                expect(
                    screen
                        .getByRole("textbox", {
                            name: accountProfile.displayName,
                        })
                        .getAttribute("value")
                ).toBe("QA");
            });
            expect(linkIsBlocked()).toBe(false);
        }
    );

    it("bloqueia ao editar o nome e libera quando a conta salva volta do servidor", async () => {
        storageEnabledMock.mockReturnValue(false);
        const { rerender } = render(
            <UnsavedChangesProvider>
                <LinkProbe />
                <AccountProfileForm account={profileAccount("QA")} />
            </UnsavedChangesProvider>
        );

        fireEvent.change(
            screen.getByRole("textbox", { name: accountProfile.displayName }),
            { target: { value: "QA editado" } }
        );
        await waitFor(() => expect(linkIsBlocked()).toBe(true));

        rerender(
            <UnsavedChangesProvider>
                <LinkProbe />
                <AccountProfileForm account={profileAccount("QA editado")} />
            </UnsavedChangesProvider>
        );

        await waitFor(() => expect(linkIsBlocked()).toBe(false));
    });

    it("continua bloqueando quando o salvar falha e a conta não muda", async () => {
        storageEnabledMock.mockReturnValue(false);
        render(
            <UnsavedChangesProvider>
                <LinkProbe />
                <AccountProfileForm account={profileAccount("QA")} />
            </UnsavedChangesProvider>
        );

        fireEvent.change(
            screen.getByRole("textbox", { name: accountProfile.displayName }),
            { target: { value: "QA editado" } }
        );
        fireEvent.click(
            screen.getByRole("button", { name: accountProfile.save })
        );

        await waitFor(() => {
            expect(updateProfileMutateMock).toHaveBeenCalledTimes(1);
        });
        expect(linkIsBlocked()).toBe(true);
    });
});

describe("AccountPreferencesForm com o aviso de alterações não salvas", () => {
    it("abre limpo quando a conta chega e continua limpo depois do refetch", async () => {
        const { rerender } = render(
            <UnsavedChangesProvider>
                <LinkProbe />
                <AccountPreferencesForm account={undefined} />
            </UnsavedChangesProvider>
        );

        rerender(
            <UnsavedChangesProvider>
                <LinkProbe />
                <AccountPreferencesForm account={preferencesAccount("es")} />
            </UnsavedChangesProvider>
        );
        await waitFor(() => expect(linkIsBlocked()).toBe(false));

        rerender(
            <UnsavedChangesProvider>
                <LinkProbe />
                <AccountPreferencesForm account={preferencesAccount("es")} />
            </UnsavedChangesProvider>
        );
        expect(linkIsBlocked()).toBe(false);
    });

    it("bloqueia ao trocar o tema", async () => {
        render(
            <UnsavedChangesProvider>
                <LinkProbe />
                <AccountPreferencesForm account={preferencesAccount("en")} />
            </UnsavedChangesProvider>
        );

        const accountPreferences =
            globalTranslations["pt-br"].apps.app.pages.common.account
                .preferences;
        fireEvent.click(
            screen.getByRole("radio", {
                name: accountPreferences.themeOptions.light,
            })
        );

        await waitFor(() => expect(linkIsBlocked()).toBe(true));
    });
});

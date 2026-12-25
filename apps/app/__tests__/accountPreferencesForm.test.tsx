import type { AccountDTO } from "@repo/sdk/src/types";
import { removeCookie } from "@repo/shared/utils/helpers/cookies";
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
    updatePreferencesMutateMock,
    setThemeMock,
    pushMock,
    navigateInLocaleMock,
} = vi.hoisted(() => ({
    panelMock: vi.fn(),
    updatePreferencesMutateMock: vi.fn(),
    setThemeMock: vi.fn(),
    pushMock: vi.fn(),
    navigateInLocaleMock: vi.fn(),
}));

vi.mock("@/shared/lib/localeNavigation", () => ({
    navigateInLocale: navigateInLocaleMock,
}));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useAccountMutations",
    () => ({
        useAccountMutations: () => ({
            updatePreferencesMutation: {
                mutate: updatePreferencesMutateMock,
                isPending: false,
            },
        }),
    })
);

vi.mock("next-themes", () => ({
    useTheme: () => ({ setTheme: setThemeMock }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: pushMock, refresh: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

const { AccountPreferencesForm } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const accountPreferences =
    globalTranslations["pt-br"].apps.app.pages.common.account.preferences;

function accountWith(
    locale: "pt-br" | "en" | "es",
    theme: "light" | "dark",
    extra: { reengagementEmails?: boolean; available?: boolean } = {}
) {
    return {
        id: "account-1",
        preferences: {
            theme,
            locale,
            reengagementEmails: extra.reengagementEmails ?? true,
        },
        reengagementEmailsAvailable: extra.available ?? false,
    } as unknown as AccountDTO;
}

describe("AccountPreferencesForm", () => {
    beforeEach(() => {
        // O primitivo de select observa o tamanho do gatilho; o jsdom não traz a API.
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
        navigateInLocaleMock.mockImplementation(
            (_locale: string, _href: string, navigate: () => void) => navigate()
        );
        panelMock.mockReturnValue({ isImpersonating: false });
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllEnvs();
    });

    it("com um idioma publicado esconde o campo e salva sem tocar no idioma", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");
        render(<AccountPreferencesForm account={accountWith("en", "dark")} />);

        expect(
            screen.queryByRole("combobox", {
                name: accountPreferences.language,
            })
        ).toBeNull();

        fireEvent.click(
            screen.getByRole("button", { name: accountPreferences.save })
        );

        await waitFor(() => {
            expect(updatePreferencesMutateMock).toHaveBeenCalledTimes(1);
        });
        expect(updatePreferencesMutateMock.mock.calls[0]?.[0]).toEqual({
            preferences: { theme: "dark", reengagementEmails: true },
        });
    });

    it("mostra o padrão quando o idioma salvo saiu do ar", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br,en");
        render(<AccountPreferencesForm account={accountWith("es", "light")} />);

        await waitFor(() => {
            expect(
                screen.getByRole("combobox", {
                    name: accountPreferences.language,
                }).textContent
            ).toContain("Português");
        });
    });

    it("com dois idiomas, salvar grava o padrão no lugar do idioma que saiu do ar", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br,en");
        render(<AccountPreferencesForm account={accountWith("es", "light")} />);

        fireEvent.click(
            screen.getByRole("button", { name: accountPreferences.save })
        );

        await waitFor(() => {
            expect(updatePreferencesMutateMock).toHaveBeenCalledTimes(1);
        });
        expect(updatePreferencesMutateMock.mock.calls[0]?.[0]).toEqual({
            preferences: {
                theme: "light",
                locale: "pt-br",
                reengagementEmails: true,
            },
        });
    });

    it("mantém o idioma da conta quando o dado chega depois do primeiro render", async () => {
        const { rerender } = render(
            <AccountPreferencesForm account={undefined} />
        );

        rerender(
            <AccountPreferencesForm account={accountWith("es", "light")} />
        );

        await waitFor(() => {
            expect(
                screen.getByRole("combobox", {
                    name: accountPreferences.language,
                }).textContent
            ).toContain("Español");
        });

        fireEvent.click(
            screen.getByRole("button", { name: accountPreferences.save })
        );

        await waitFor(() => {
            expect(updatePreferencesMutateMock).toHaveBeenCalledTimes(1);
        });
        expect(updatePreferencesMutateMock.mock.calls[0]?.[0]).toEqual({
            preferences: {
                theme: "light",
                locale: "es",
                reengagementEmails: true,
            },
        });
    });

    it("esconde o switch de e-mails de retorno quando o ambiente não manda esses e-mails", async () => {
        render(
            <AccountPreferencesForm account={accountWith("pt-br", "dark")} />
        );

        await waitFor(() => {
            expect(
                screen.getByRole("radio", {
                    name: accountPreferences.themeOptions.dark,
                })
            ).toBeTruthy();
        });
        expect(
            screen.queryByRole("switch", {
                name: accountPreferences.reengagementEmails,
            })
        ).toBeNull();
    });

    it("mostra o estado gravado e envia o desligamento junto das outras preferências", async () => {
        render(
            <AccountPreferencesForm
                account={accountWith("pt-br", "dark", { available: true })}
            />
        );

        const toggle = await screen.findByRole("switch", {
            name: accountPreferences.reengagementEmails,
        });
        await waitFor(() => {
            expect(toggle.getAttribute("aria-checked")).toBe("true");
        });

        fireEvent.click(toggle);
        fireEvent.click(
            screen.getByRole("button", { name: accountPreferences.save })
        );

        await waitFor(() => {
            expect(updatePreferencesMutateMock).toHaveBeenCalledTimes(1);
        });
        expect(updatePreferencesMutateMock.mock.calls[0]?.[0]).toEqual({
            preferences: {
                theme: "dark",
                locale: "pt-br",
                reengagementEmails: false,
            },
        });
    });

    it("mostra desligado quem já saiu pelo link do e-mail", async () => {
        render(
            <AccountPreferencesForm
                account={accountWith("pt-br", "dark", {
                    available: true,
                    reengagementEmails: false,
                })}
            />
        );

        const toggle = await screen.findByRole("switch", {
            name: accountPreferences.reengagementEmails,
        });
        await waitFor(() => {
            expect(toggle.getAttribute("aria-checked")).toBe("false");
        });
    });

    it.each([
        [undefined, "/en/account?tab=preferences"],
        ["/admin/account", "/en/admin/account?tab=preferences"],
    ])(
        "com accountPath %j, salvar navega para %s no idioma escolhido",
        async (accountPath, expectedUrl) => {
            // Saving writes the x-locale cookie, which the dictionary of the next render reads.
            removeCookie("x-locale");
            updatePreferencesMutateMock.mockImplementation(
                (_body, options: { onSuccess: () => void }) =>
                    options.onSuccess()
            );

            render(
                <AccountPreferencesForm
                    account={accountWith("en", "dark")}
                    accountPath={accountPath}
                />
            );

            await waitFor(() => {
                expect(
                    screen.getByRole("combobox", {
                        name: accountPreferences.language,
                    }).textContent
                ).toContain("English");
            });

            fireEvent.click(
                screen.getByRole("button", { name: accountPreferences.save })
            );

            await waitFor(() => {
                expect(pushMock).toHaveBeenCalledWith(expectedUrl);
            });
        }
    );

    it("só navega depois que os textos do novo idioma estão disponíveis", async () => {
        removeCookie("x-locale");
        navigateInLocaleMock.mockReset();
        updatePreferencesMutateMock.mockImplementation(
            (_body, options: { onSuccess: () => void }) => options.onSuccess()
        );
        render(<AccountPreferencesForm account={accountWith("en", "dark")} />);
        await waitFor(() => {
            expect(
                screen.getByRole("combobox", {
                    name: accountPreferences.language,
                }).textContent
            ).toContain("English");
        });

        fireEvent.click(
            screen.getByRole("button", { name: accountPreferences.save })
        );

        await waitFor(() => {
            expect(navigateInLocaleMock).toHaveBeenCalledWith(
                "en",
                "/en/account?tab=preferences",
                expect.any(Function)
            );
        });
        expect(pushMock).not.toHaveBeenCalled();
    });
});

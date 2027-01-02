import type { PlanDTO } from "@repo/sdk/src/types";
import { formatPeriodEnd } from "@repo/shared/utils/helpers/formatPlanPrice";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    panelMock,
    listPlansMock,
    checkoutMutateMock,
    portalMutateMock,
    mutationsState,
    confirmationMock,
    confirmSessionMock,
    searchParamsMock,
    purchasesSectionMock,
    creditsSectionMock,
} = vi.hoisted(() => ({
    confirmSessionMock: vi.fn(),
    purchasesSectionMock: vi.fn(),
    creditsSectionMock: vi.fn(),
    panelMock: vi.fn(),
    listPlansMock: vi.fn(),
    checkoutMutateMock: vi.fn(),
    portalMutateMock: vi.fn(),
    mutationsState: {
        checkout: {
            isPending: false,
            isSuccess: false,
            variables: undefined as { priceId: string } | undefined,
        },
        portal: { isPending: false, isSuccess: false },
        purchaseRedirecting: false,
    },
    confirmationMock: vi.fn(),
    searchParamsMock: vi.fn(),
}));

const { measuringState } = vi.hoisted(() => ({
    measuringState: { value: false },
}));

vi.mock("@repo/analytics/events-context", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@repo/analytics/events-context")
    >()),
    useAnalyticsMeasuring: () => measuringState.value,
}));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock(),
}));

vi.mock("next/navigation", () => ({
    useSearchParams: () => searchParamsMock(),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListPlans",
    () => ({
        useListPlans: () => listPlansMock(),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListWithdrawals",
    () => ({
        useListWithdrawals: () => ({
            data: undefined,
            isError: false,
            isFetching: false,
            refetch: vi.fn(),
        }),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useWithdrawalMutation",
    () => ({
        useWithdrawalMutation: () => ({
            mutate: vi.fn(),
            isPending: false,
            variables: undefined,
        }),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useCheckoutConfirmation",
    () => ({
        useCheckoutConfirmation: (waiting: boolean) =>
            confirmationMock(waiting),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useConfirmCheckoutSession",
    () => ({
        useConfirmCheckoutSession: (
            sessionId: string | null,
            enabled: boolean
        ) => confirmSessionMock(sessionId, enabled),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/usePaymentsMutations",
    () => ({
        usePaymentsMutations: () => ({
            checkoutMutation: {
                mutate: checkoutMutateMock,
                ...mutationsState.checkout,
            },
            portalMutation: {
                mutate: portalMutateMock,
                ...mutationsState.portal,
            },
        }),
        useIsPurchaseRedirecting: () => mutationsState.purchaseRedirecting,
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountCreditsSection",
    () => ({
        AccountCreditsSection: (props: unknown) => {
            creditsSectionMock(props);
            return null;
        },
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPurchasesSection",
    () => ({
        AccountPurchasesSection: (props: unknown) => {
            purchasesSectionMock(props);
            return null;
        },
    })
);

const { AccountBillingPanel } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const SUBSCRIPTION_WORDING = /assinatura|subscription|suscripci/i;

const billingCopy =
    globalTranslations["pt-br"].apps.app.pages.common.account.billing;

const PRO_PLAN: PlanDTO = {
    priceId: "price_pro",
    productId: "prod_pro",
    name: "Pro",
    description: "Para times pequenos",
    features: ["5 membros"],
    unitAmount: 2900,
    currency: "brl",
    interval: "month",
    intervalCount: 1,
};
const BUSINESS_PLAN = {
    ...PRO_PLAN,
    priceId: "price_business",
    productId: "prod_business",
    name: "Business",
    unitAmount: 9900,
};

function subscription(overrides: Record<string, unknown> = {}) {
    return {
        subscriptionId: "sub_qa",
        status: "active",
        priceId: "price_pro",
        productId: "prod_pro",
        unitAmount: 2900,
        currency: "brl",
        interval: "month",
        intervalCount: 1,
        currentPeriodEnd: "2026-10-24T12:00:00.000Z",
        cancelAtPeriodEnd: false,
        lastEventAt: "2026-09-24T12:00:00.000Z",
        ...overrides,
    };
}

const accountWith = (overrides: Record<string, unknown> = {}) =>
    ({ id: "profile-1", ...overrides }) as never;

const plain = (value: string | null) => value?.replace(/\s/g, " ") ?? "";

function catalog(plans = [PRO_PLAN, BUSINESS_PLAN]) {
    listPlansMock.mockReturnValue({
        data: { enabled: true, plans },
        isLoading: false,
        isError: false,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    measuringState.value = false;
    window.localStorage.clear();
    mutationsState.checkout = {
        isPending: false,
        isSuccess: false,
        variables: undefined,
    };
    mutationsState.portal = { isPending: false, isSuccess: false };
    mutationsState.purchaseRedirecting = false;
    panelMock.mockReturnValue({ isImpersonating: false });
    searchParamsMock.mockReturnValue(new URLSearchParams("tab=billing"));
    catalog();
});

afterEach(cleanup);

describe("AccountBillingPanel — carga e modo degradado", () => {
    it("mostra o skeleton enquanto os planos carregam", () => {
        listPlansMock.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        const { container } = render(
            <AccountBillingPanel account={accountWith()} />
        );

        expect(
            container.querySelectorAll('[data-slot="skeleton"]').length
        ).toBeGreaterThan(0);
        expect(screen.queryByText(billingCopy.plansTitle)).toBeNull();
    });

    it("com a cobrança desligada, mostra o mesmo placeholder de antes", () => {
        listPlansMock.mockReturnValue({
            data: { enabled: false, plans: [] },
            isLoading: false,
            isError: false,
        });

        render(<AccountBillingPanel account={accountWith()} />);

        expect(screen.getByText(billingCopy.emptyTitle)).toBeTruthy();
        expect(screen.getByText(billingCopy.emptyDescription)).toBeTruthy();
        expect(screen.queryByRole("button")).toBeNull();
    });

    it("diz que não carregou quando a Stripe falha e não há assinatura", () => {
        listPlansMock.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        render(<AccountBillingPanel account={accountWith()} />);

        expect(screen.getByText(billingCopy.loadError)).toBeTruthy();
        expect(screen.queryByText(billingCopy.noPlans)).toBeNull();
    });

    it("mantém o plano atual quando a listagem falha", () => {
        listPlansMock.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        expect(screen.getByText(billingCopy.currentPlan)).toBeTruthy();
        expect(screen.getByText(billingCopy.unknownPlan)).toBeTruthy();
        expect(
            screen.getByRole("button", { name: billingCopy.manage })
        ).toBeTruthy();
    });

    it("avisa quando o catálogo está vazio", () => {
        catalog([]);

        render(<AccountBillingPanel account={accountWith()} />);

        expect(screen.getByText(billingCopy.noPlans)).toBeTruthy();
    });
});

describe("AccountBillingPanel — preço do assinante fora do catálogo", () => {
    it("acha o nome pelo produto e mantém o valor que a pessoa paga", () => {
        catalog([{ ...PRO_PLAN, priceId: "price_new", unitAmount: 5900 }]);

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        expect(screen.queryByText(billingCopy.unknownPlan)).toBeNull();
        expect(plain(document.body.textContent)).toContain("R$ 29,00 / mês");
    });
});

describe("AccountBillingPanel — sem assinatura viva", () => {
    it("lista os planos com preço e botão de assinar", () => {
        render(<AccountBillingPanel account={accountWith()} />);

        expect(screen.getByText("Pro")).toBeTruthy();
        expect(screen.getByText("Business")).toBeTruthy();
        expect(
            screen.getByText((text) => plain(text) === "R$ 29,00 / mês")
        ).toBeTruthy();
        expect(
            screen.getAllByRole("button", { name: billingCopy.subscribe })
        ).toHaveLength(2);
    });

    it("dispara o checkout do plano clicado", () => {
        render(<AccountBillingPanel account={accountWith()} />);

        fireEvent.click(
            screen.getAllByRole("button", { name: billingCopy.subscribe })[1]
        );

        expect(checkoutMutateMock).toHaveBeenCalledWith({
            priceId: "price_business",
        });
    });

    it("oferece os planos de novo depois de uma assinatura cancelada", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription({ status: "canceled" }),
                })}
            />
        );

        expect(screen.queryByText(billingCopy.currentPlan)).toBeNull();
        expect(
            screen.getAllByRole("button", { name: billingCopy.subscribe })
        ).toHaveLength(2);
    });

    it("trava todos os botões de plano enquanto redireciona", () => {
        mutationsState.checkout = {
            isPending: true,
            isSuccess: false,
            variables: { priceId: "price_pro" },
        };

        const { container } = render(
            <AccountBillingPanel account={accountWith()} />
        );

        const buttons = container.querySelectorAll("button");
        expect(buttons).toHaveLength(2);
        for (const button of buttons) {
            expect(button.disabled).toBe(true);
        }
    });

    it("continua travado depois do sucesso, até a página sair", () => {
        mutationsState.checkout = {
            isPending: false,
            isSuccess: true,
            variables: { priceId: "price_pro" },
        };

        const { container } = render(
            <AccountBillingPanel account={accountWith()} />
        );

        for (const button of container.querySelectorAll("button")) {
            expect(button.disabled).toBe(true);
        }
    });

    it("desabilita assinar durante personificação", () => {
        panelMock.mockReturnValue({ isImpersonating: true });

        render(<AccountBillingPanel account={accountWith()} />);

        for (const button of screen.getAllByRole("button", {
            name: billingCopy.subscribe,
        })) {
            expect((button as HTMLButtonElement).disabled).toBe(true);
        }
    });
});

describe("AccountBillingPanel — assinatura viva", () => {
    it("mostra o plano atual pelo priceId, com preço, status e renovação", () => {
        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        expect(screen.getByText(billingCopy.currentPlan)).toBeTruthy();
        expect(screen.getByText("Pro")).toBeTruthy();
        expect(screen.getByText(billingCopy.status.active)).toBeTruthy();
        expect(
            screen.getByText((text) =>
                text.startsWith(billingCopy.renewsOn.replace("{date}", ""))
            )
        ).toBeTruthy();
        expect(
            screen.queryByRole("button", { name: billingCopy.subscribe })
        ).toBeNull();
    });

    it("diz quando termina se o cancelamento está agendado", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription({ cancelAtPeriodEnd: true }),
                })}
            />
        );

        expect(
            screen.getByText((text) =>
                text.startsWith(billingCopy.endsOn.replace("{date}", ""))
            )
        ).toBeTruthy();
    });

    it("omite a data quando o fim do período não veio", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription({ currentPeriodEnd: null }),
                })}
            />
        );

        expect(
            screen.queryByText((text) =>
                text.startsWith(billingCopy.renewsOn.replace("{date}", ""))
            )
        ).toBeNull();
    });

    it.each(["past_due", "unpaid"] as const)(
        "%s mostra o badge e o pedido de atualizar o cartão",
        (status) => {
            render(
                <AccountBillingPanel
                    account={accountWith({
                        subscription: subscription({ status }),
                    })}
                />
            );

            expect(screen.getByText(billingCopy.status[status])).toBeTruthy();
            expect(screen.getByText(billingCopy.pastDueHint)).toBeTruthy();
        }
    );

    it("abre o portal no clique de gerenciar", () => {
        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        fireEvent.click(
            screen.getByRole("button", { name: billingCopy.manage })
        );

        expect(portalMutateMock).toHaveBeenCalledTimes(1);
    });

    it("desabilita gerenciar durante personificação", () => {
        panelMock.mockReturnValue({ isImpersonating: true });

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        const manage = screen.getByRole("button", {
            name: billingCopy.manage,
        }) as HTMLButtonElement;
        expect(manage.disabled).toBe(true);
    });
});

describe("AccountBillingPanel — teste grátis", () => {
    const TRIAL_END = "2026-12-13T12:00:00.000Z";
    const PERIOD_END = "2026-10-24T12:00:00.000Z";

    const lineStartingWith = (template: string) => (text: string) =>
        text.startsWith(template.replace("{date}", ""));

    it("em teste, mostra o fim do teste no lugar da renovação", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription({
                        status: "trialing",
                        trialEnd: TRIAL_END,
                    }),
                })}
            />
        );

        expect(
            screen.getByText(
                billingCopy.trialEndsOn.replace(
                    "{date}",
                    formatPeriodEnd(TRIAL_END, "pt-br") ?? ""
                )
            )
        ).toBeTruthy();
        expect(screen.getByText(billingCopy.status.trialing)).toBeTruthy();
        expect(
            screen.queryByText(lineStartingWith(billingCopy.renewsOn))
        ).toBeNull();
    });

    it("em teste com cancelamento agendado, diz quando termina", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription({
                        status: "trialing",
                        trialEnd: TRIAL_END,
                        cancelAtPeriodEnd: true,
                    }),
                })}
            />
        );

        expect(
            screen.getByText(lineStartingWith(billingCopy.endsOn))
        ).toBeTruthy();
        expect(
            screen.queryByText(lineStartingWith(billingCopy.trialEndsOn))
        ).toBeNull();
    });

    it("em teste sem trialEnd gravado, mostra a renovação como antes", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription({ status: "trialing" }),
                })}
            />
        );

        expect(
            screen.getByText(lineStartingWith(billingCopy.renewsOn))
        ).toBeTruthy();
        expect(
            screen.queryByText(lineStartingWith(billingCopy.trialEndsOn))
        ).toBeNull();
    });

    it("ativa com trialEnd antigo, mostra a renovação pelo fim do período", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription({
                        status: "active",
                        trialEnd: TRIAL_END,
                    }),
                })}
            />
        );

        expect(
            screen.getByText(
                billingCopy.renewsOn.replace(
                    "{date}",
                    formatPeriodEnd(PERIOD_END, "pt-br") ?? ""
                )
            )
        ).toBeTruthy();
        expect(
            screen.queryByText(lineStartingWith(billingCopy.trialEndsOn))
        ).toBeNull();
    });
});

describe("AccountBillingPanel — volta do checkout", () => {
    it("com success e sem assinatura ainda, avisa que está confirmando e revalida", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        expect(screen.getByText(billingCopy.checkoutPending)).toBeTruthy();
        expect(confirmationMock).toHaveBeenLastCalledWith(true);
    });

    it("com success e a assinatura já viva, confirma e para de revalidar", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success")
        );

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        expect(screen.getByText(billingCopy.checkoutConfirmed)).toBeTruthy();
        expect(confirmationMock).toHaveBeenLastCalledWith(false);
    });

    it("com canceled, avisa que nada foi cobrado", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=canceled")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        expect(screen.getByText(billingCopy.checkoutCanceled)).toBeTruthy();
        expect(confirmationMock).toHaveBeenLastCalledWith(false);
    });

    it("com success e sem assinatura viva, trava assinar para não abrir uma segunda assinatura", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        const subscribeButtons = screen.getAllByRole("button", {
            name: billingCopy.subscribe,
        }) as HTMLButtonElement[];
        expect(subscribeButtons).toHaveLength(2);
        for (const button of subscribeButtons) {
            expect(button.disabled).toBe(true);
        }

        fireEvent.click(subscribeButtons[0]);
        expect(checkoutMutateMock).not.toHaveBeenCalled();
    });

    it("com success e assinatura anterior cancelada, também trava assinar", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success")
        );

        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription({ status: "canceled" }),
                })}
            />
        );

        expect(screen.getByText(billingCopy.checkoutPending)).toBeTruthy();
        for (const button of screen.getAllByRole("button", {
            name: billingCopy.subscribe,
        })) {
            expect((button as HTMLButtonElement).disabled).toBe(true);
        }
        expect(confirmationMock).toHaveBeenLastCalledWith(true);
    });

    it("com success e a assinatura já viva, libera gerenciar", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success")
        );

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        const manage = screen.getByRole("button", {
            name: billingCopy.manage,
        }) as HTMLButtonElement;
        expect(manage.disabled).toBe(false);
    });

    it.each(["tab=billing", "tab=billing&checkout=canceled"])(
        "com %s, assinar continua habilitado",
        (query) => {
            searchParamsMock.mockReturnValue(new URLSearchParams(query));

            render(<AccountBillingPanel account={accountWith()} />);

            const subscribeButtons = screen.getAllByRole("button", {
                name: billingCopy.subscribe,
            }) as HTMLButtonElement[];
            for (const button of subscribeButtons) {
                expect(button.disabled).toBe(false);
            }

            fireEvent.click(subscribeButtons[0]);
            expect(checkoutMutateMock).toHaveBeenCalledWith({
                priceId: "price_pro",
            });
        }
    );

    it("com success e o id da sessão, pede a confirmação dessa sessão", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success&session_id=cs_9")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", true);
        expect(confirmationMock).toHaveBeenLastCalledWith(true);
    });

    it("personificando, não pede a confirmação da sessão", () => {
        panelMock.mockReturnValue({ isImpersonating: true });
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success&session_id=cs_9")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", false);
    });

    it("com a assinatura já viva, não pede a confirmação da sessão", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success&session_id=cs_9")
        );

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", false);
    });

    it("com a assinatura já viva e medindo, pede a confirmação para medir a compra", () => {
        measuringState.value = true;
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success&session_id=cs_9")
        );

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", true);
    });

    it("medindo, sessão já medida não pede a confirmação de novo", () => {
        measuringState.value = true;
        window.localStorage.setItem("analytics:transaction:cs_9", "1");
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success&session_id=cs_9")
        );

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", false);
    });

    it("medindo e personificando, não pede a confirmação", () => {
        measuringState.value = true;
        panelMock.mockReturnValue({ isImpersonating: true });
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success&session_id=cs_9")
        );

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", false);
    });

    it("com a conta ainda carregando, espera para pedir a confirmação", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success&session_id=cs_9")
        );

        render(<AccountBillingPanel account={undefined} />);

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", false);
    });

    it("voltando de uma compra, o painel não confirma pela assinatura", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&purchase=success&session_id=cs_1")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_1", false);
    });

    it("sem o parâmetro, não mostra aviso nem revalida", () => {
        render(<AccountBillingPanel account={accountWith()} />);

        expect(screen.queryByRole("alert")).toBeNull();
        expect(confirmationMock).toHaveBeenLastCalledWith(false);
    });
});

describe("AccountBillingPanel — plano escolhido na página de preços", () => {
    it("põe o selo só no card do plano que veio em ?plan=", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&plan=price_business")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        const badges = screen.getAllByText(billingCopy.chosenPlan);
        expect(badges).toHaveLength(1);
        const highlightedCard = badges[0].closest('[data-slot="card"]');
        expect(highlightedCard?.textContent).toContain("Business");
        expect(highlightedCard?.textContent).not.toContain("Pro");
        for (const button of screen.getAllByRole("button", {
            name: billingCopy.subscribe,
        })) {
            expect((button as HTMLButtonElement).disabled).toBe(false);
        }
    });

    it("durante personificação, mostra o selo e mantém assinar desligado", () => {
        panelMock.mockReturnValue({ isImpersonating: true });
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&plan=price_business")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        const badges = screen.getAllByText(billingCopy.chosenPlan);
        expect(badges).toHaveLength(1);
        expect(badges[0].closest('[data-slot="card"]')?.textContent).toContain(
            "Business"
        );
        for (const button of screen.getAllByRole("button", {
            name: billingCopy.subscribe,
        })) {
            expect((button as HTMLButtonElement).disabled).toBe(true);
        }
    });

    it("não destaca nada quando o plano não está no catálogo", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&plan=price_unknown")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        expect(screen.queryByText(billingCopy.chosenPlan)).toBeNull();
        expect(
            screen.getAllByRole("button", { name: billingCopy.subscribe })
        ).toHaveLength(2);
    });

    it("com assinatura viva, não lista planos nem mostra o selo", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&plan=price_business")
        );

        render(
            <AccountBillingPanel
                account={accountWith({ subscription: subscription() })}
            />
        );

        expect(screen.queryByText(billingCopy.chosenPlan)).toBeNull();
        expect(
            screen.queryByRole("button", { name: billingCopy.subscribe })
        ).toBeNull();
        expect(screen.getByText(billingCopy.currentPlan)).toBeTruthy();
    });
});

describe("AccountBillingPanel — pagamento assíncrono", () => {
    const DAY_MS = 86_400_000;
    const PENDING_DAYS_LEFT = 3;
    const checkoutPayment = (overrides: Record<string, unknown> = {}) => ({
        sessionId: "cs_qa",
        mode: "subscription",
        status: "pending",
        subscriptionId: "sub_qa",
        expiresAt: new Date(
            Date.now() + PENDING_DAYS_LEFT * DAY_MS
        ).toISOString(),
        lastEventAt: new Date().toISOString(),
        ...overrides,
    });

    it("pendente sem assinatura: mostra o card com o portal e esconde os planos", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    stripeCustomerId: "cus_qa",
                    checkoutPayment: checkoutPayment(),
                })}
            />
        );

        expect(screen.getByText(billingCopy.pendingPaymentTitle)).toBeTruthy();
        expect(
            screen.getByText(billingCopy.pendingPaymentDescription)
        ).toBeTruthy();
        expect(
            screen.queryAllByRole("button", { name: billingCopy.subscribe })
        ).toHaveLength(0);

        fireEvent.click(
            screen.getByRole("button", {
                name: billingCopy.pendingPaymentAction,
            })
        );
        expect(portalMutateMock).toHaveBeenCalledTimes(1);
    });

    it.each(["pt-br", "en", "es"] as const)(
        "texto do card pendente não promete assinatura (%s), porque o slot também guarda compra avulsa",
        (locale) => {
            const pendingDescription =
                globalTranslations[locale].apps.app.pages.common.account.billing
                    .pendingPaymentDescription;

            expect(pendingDescription).not.toMatch(SUBSCRIPTION_WORDING);
        }
    );

    it("pendente de compra avulsa (mode payment): mesmo card, sem falar em assinatura", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    stripeCustomerId: "cus_qa",
                    checkoutPayment: checkoutPayment({
                        mode: "payment",
                        subscriptionId: null,
                    }),
                })}
            />
        );

        expect(screen.getByText(billingCopy.pendingPaymentTitle)).toBeTruthy();
        expect(
            screen.getByText(billingCopy.pendingPaymentDescription)
        ).toBeTruthy();
        expect(screen.queryByText(SUBSCRIPTION_WORDING)).toBeNull();
    });

    it("pendente sem cliente na Stripe: card sem o botão do portal", () => {
        render(
            <AccountBillingPanel
                account={accountWith({ checkoutPayment: checkoutPayment() })}
            />
        );

        expect(screen.getByText(billingCopy.pendingPaymentTitle)).toBeTruthy();
        expect(
            screen.queryByRole("button", {
                name: billingCopy.pendingPaymentAction,
            })
        ).toBeNull();
    });

    it("assinatura incomplete sem evento da sessão: mesmo card", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    stripeCustomerId: "cus_qa",
                    subscription: subscription({ status: "incomplete" }),
                })}
            />
        );

        expect(screen.getByText(billingCopy.pendingPaymentTitle)).toBeTruthy();
        expect(
            screen.queryAllByRole("button", { name: billingCopy.subscribe })
        ).toHaveLength(0);
    });

    it("pendente expirado: volta a listar os planos, sem card", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    checkoutPayment: checkoutPayment({
                        expiresAt: new Date(Date.now() - DAY_MS).toISOString(),
                    }),
                })}
            />
        );

        expect(screen.queryByText(billingCopy.pendingPaymentTitle)).toBeNull();
        expect(
            screen.getAllByRole("button", { name: billingCopy.subscribe })
        ).toHaveLength(2);
    });

    it("falhou: alerta acima dos planos, que voltam a ser assináveis", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    checkoutPayment: checkoutPayment({ status: "failed" }),
                })}
            />
        );

        expect(screen.getByText(billingCopy.paymentFailed)).toBeTruthy();
        const buttons = screen.getAllByRole("button", {
            name: billingCopy.subscribe,
        }) as HTMLButtonElement[];
        expect(buttons).toHaveLength(2);
        expect(buttons.every((button) => !button.disabled)).toBe(true);
    });

    it("falha antiga não aparece mais", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    checkoutPayment: checkoutPayment({
                        status: "failed",
                        expiresAt: new Date(Date.now() - DAY_MS).toISOString(),
                    }),
                })}
            />
        );

        expect(screen.queryByText(billingCopy.paymentFailed)).toBeNull();
    });

    it("personificando: o card aparece com o botão desabilitado", () => {
        panelMock.mockReturnValue({ isImpersonating: true });

        render(
            <AccountBillingPanel
                account={accountWith({
                    stripeCustomerId: "cus_qa",
                    checkoutPayment: checkoutPayment(),
                })}
            />
        );

        const action = screen.getByRole("button", {
            name: billingCopy.pendingPaymentAction,
        }) as HTMLButtonElement;
        expect(action.disabled).toBe(true);
    });

    it("volta com success e pendente: encerra a espera e diz que aguarda a compensação", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&checkout=success")
        );

        render(
            <AccountBillingPanel
                account={accountWith({
                    stripeCustomerId: "cus_qa",
                    checkoutPayment: checkoutPayment(),
                })}
            />
        );

        expect(
            screen.getByText(billingCopy.checkoutPaymentPending)
        ).toBeTruthy();
        expect(confirmationMock).toHaveBeenLastCalledWith(false);
        const action = screen.getByRole("button", {
            name: billingCopy.pendingPaymentAction,
        }) as HTMLButtonElement;
        expect(action.disabled).toBe(false);
    });

    it("assinatura viva e pagamento pendente: o card atual ganha a linha de compensação", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription(),
                    checkoutPayment: checkoutPayment(),
                })}
            />
        );

        expect(screen.getByText(billingCopy.paymentPendingHint)).toBeTruthy();
        expect(screen.queryByText(billingCopy.pendingPaymentTitle)).toBeNull();
    });
});

describe("AccountBillingPanel — moeda da assinatura", () => {
    it("sem valor na assinatura, completa pela opção da moeda no catálogo", () => {
        catalog([
            {
                ...PRO_PLAN,
                currencyOptions: [
                    { currency: "brl", unitAmount: 2900 },
                    { currency: "usd", unitAmount: 900 },
                ],
            },
        ]);

        render(
            <AccountBillingPanel
                account={accountWith({
                    subscription: subscription({
                        currency: "usd",
                        unitAmount: null,
                    }),
                })}
            />
        );

        expect(
            screen.getByText((text) => plain(text) === "US$ 9,00 / mês")
        ).toBeTruthy();
    });
});

const ONE_DAY_MS = 86_400_000;

describe("AccountBillingPanel — compras avulsas", () => {
    it("monta a seção de compras só com a cobrança ligada", () => {
        render(<AccountBillingPanel account={accountWith()} />);

        expect(purchasesSectionMock).toHaveBeenLastCalledWith({
            canConfirm: true,
            disabled: false,
            ownedProductIds: [],
            onWithdraw: expect.any(Function),
            withdrawDisabled: false,
            withdrawals: undefined,
        });
    });

    it("créditos e compras recebem o mesmo disabled", () => {
        render(<AccountBillingPanel account={accountWith()} />);

        expect(creditsSectionMock).toHaveBeenLastCalledWith({
            disabled: false,
        });
        expect(purchasesSectionMock).toHaveBeenLastCalledWith(
            expect.objectContaining({ disabled: false })
        );
    });

    it("uma compra a caminho da Stripe, de qualquer seção, trava as duas seções e os planos", () => {
        mutationsState.purchaseRedirecting = true;

        render(<AccountBillingPanel account={accountWith()} />);

        expect(creditsSectionMock).toHaveBeenLastCalledWith({
            disabled: true,
        });
        expect(purchasesSectionMock).toHaveBeenLastCalledWith(
            expect.objectContaining({ disabled: true })
        );
        for (const button of screen.getAllByRole("button", {
            name: billingCopy.subscribe,
        })) {
            expect((button as HTMLButtonElement).disabled).toBe(true);
        }
    });

    it("com o catálogo de planos em erro, créditos e compras continuam montados", () => {
        listPlansMock.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        render(<AccountBillingPanel account={accountWith()} />);

        expect(creditsSectionMock).toHaveBeenLastCalledWith({
            disabled: false,
        });
        expect(purchasesSectionMock).toHaveBeenLastCalledWith(
            expect.objectContaining({ disabled: false })
        );
    });

    it("com a cobrança desligada, a seção não é montada", () => {
        listPlansMock.mockReturnValue({
            data: { enabled: false, plans: [] },
            isLoading: false,
            isError: false,
        });

        render(<AccountBillingPanel account={accountWith()} />);

        expect(purchasesSectionMock).not.toHaveBeenCalled();
        expect(creditsSectionMock).not.toHaveBeenCalled();
    });

    it("repassa os produtos comprados e trava a compra com pagamento pendente", () => {
        render(
            <AccountBillingPanel
                account={accountWith({
                    purchaseAccess: {
                        features: ["reports"],
                        productIds: ["prod_life"],
                        updatedAt: "2026-11-29T10:00:00.000Z",
                    },
                    checkoutPayment: {
                        sessionId: "cs_qa",
                        mode: "payment",
                        status: "pending",
                        subscriptionId: null,
                        expiresAt: new Date(
                            Date.now() + ONE_DAY_MS
                        ).toISOString(),
                        lastEventAt: new Date().toISOString(),
                    },
                })}
            />
        );

        expect(purchasesSectionMock).toHaveBeenLastCalledWith({
            canConfirm: true,
            disabled: true,
            ownedProductIds: ["prod_life"],
            onWithdraw: expect.any(Function),
            withdrawDisabled: false,
            withdrawals: undefined,
        });
    });

    it("personificando, a compra fica travada", () => {
        panelMock.mockReturnValue({ isImpersonating: true });

        render(<AccountBillingPanel account={accountWith()} />);

        expect(purchasesSectionMock).toHaveBeenLastCalledWith(
            expect.objectContaining({ canConfirm: false, disabled: true })
        );
    });

    it("voltar de uma compra não liga a espera pela assinatura nem trava os planos", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&purchase=success&session_id=cs_1")
        );

        render(<AccountBillingPanel account={accountWith()} />);

        expect(confirmationMock).toHaveBeenLastCalledWith(false);
        for (const button of screen.getAllByRole("button", {
            name: billingCopy.subscribe,
        })) {
            expect((button as HTMLButtonElement).disabled).toBe(false);
        }
    });
});

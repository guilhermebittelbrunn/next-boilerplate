import type { Stripe } from "@repo/payments";
import type { SubscriptionState } from "@repo/sdk/src/types";
import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import {
    decideEntitlementsWrite,
    decideSubscriptionWrite,
    isLiveSubscription,
    toEntitlementsState,
    toPaidInvoiceRecord,
    toPlanDTO,
    toPlanLabel,
    toSubscriptionState,
    trialDaysOf,
} from "@/(shared)/lib/billing-state";

const PERIOD_END_SECONDS = 1_790_000_000;
const EVENT_SECONDS = 1_780_000_000;
const MS = 1000;
const LATER_SECONDS = 1_780_000_005;
const AMOUNT_WITH_TAX = 3090;
const EXCLUSIVE_TAX = 150;
const INCLUSIVE_TAX = 40;

function subscription(
    overrides: Partial<Stripe.Subscription> = {}
): Stripe.Subscription {
    return {
        id: "sub_qa",
        object: "subscription",
        status: "active",
        customer: "cus_qa",
        cancel_at_period_end: false,
        metadata: {},
        items: {
            object: "list",
            data: [
                {
                    id: "si_qa",
                    current_period_end: PERIOD_END_SECONDS,
                    price: {
                        id: "price_pro",
                        product: "prod_pro",
                        unit_amount: 2900,
                        currency: "brl",
                        recurring: { interval: "month", interval_count: 1 },
                    },
                },
            ],
        },
        ...overrides,
    } as unknown as Stripe.Subscription;
}

function price(overrides: Record<string, unknown> = {}): Stripe.Price {
    return {
        id: "price_pro",
        object: "price",
        active: true,
        currency: "brl",
        unit_amount: 2900,
        recurring: { interval: "month", interval_count: 1 },
        product: {
            id: "prod_pro",
            object: "product",
            active: true,
            name: "Pro",
            description: "Para times pequenos",
            marketing_features: [
                { name: "5 membros" },
                { name: "Suporte por e-mail" },
                {},
            ],
        },
        ...overrides,
    } as unknown as Stripe.Price;
}

function state(overrides: Partial<SubscriptionState> = {}): SubscriptionState {
    return {
        subscriptionId: "sub_qa",
        status: "active",
        priceId: "price_pro",
        productId: "prod_pro",
        unitAmount: 2900,
        currency: "brl",
        interval: "month",
        intervalCount: 1,
        currentPeriodEnd: new Date(PERIOD_END_SECONDS * MS),
        trialEnd: null,
        cancelAtPeriodEnd: false,
        lastEventAt: new Date(EVENT_SECONDS * MS),
        ...overrides,
    };
}

/** The shape the document holds: Firestore hands dates back as `Timestamp`. */
function stored(overrides: Partial<SubscriptionState> = {}) {
    const value = state(overrides);
    return {
        ...value,
        lastEventAt: Timestamp.fromDate(value.lastEventAt),
        currentPeriodEnd: value.currentPeriodEnd
            ? Timestamp.fromDate(value.currentPeriodEnd)
            : null,
    };
}

const UPDATED = "customer.subscription.updated";
const CREATED = "customer.subscription.created";
const DELETED = "customer.subscription.deleted";

describe("isLiveSubscription", () => {
    it.each(["active", "trialing", "past_due", "unpaid", "paused"])(
        "%s conta como viva",
        (status) => {
            expect(isLiveSubscription({ status })).toBe(true);
        }
    );

    it.each(["incomplete", "incomplete_expired", "canceled"])(
        "%s não conta como viva",
        (status) => {
            expect(isLiveSubscription({ status })).toBe(false);
        }
    );

    it("perfil sem assinatura não tem assinatura viva", () => {
        expect(isLiveSubscription(undefined)).toBe(false);
        expect(isLiveSubscription(null)).toBe(false);
    });
});

describe("toSubscriptionState", () => {
    it("grava o fim do teste grátis quando a assinatura tem trial_end", () => {
        const result = toSubscriptionState(
            subscription({
                status: "trialing",
                trial_end: PERIOD_END_SECONDS,
            }),
            EVENT_SECONDS
        );

        expect(result.status).toBe("trialing");
        expect(result.trialEnd?.getTime()).toBe(PERIOD_END_SECONDS * MS);
    });

    it("grava trialEnd null quando a assinatura não tem teste", () => {
        const result = toSubscriptionState(
            subscription({ trial_end: null }),
            EVENT_SECONDS
        );

        expect(result.trialEnd).toBeNull();
    });

    it("lê o fim do período do primeiro item da assinatura", () => {
        const result = toSubscriptionState(subscription(), EVENT_SECONDS);

        expect(result.currentPeriodEnd?.toISOString()).toBe(
            new Date(PERIOD_END_SECONDS * MS).toISOString()
        );
    });

    it("guarda o preço, a moeda e o intervalo no snapshot", () => {
        expect(toSubscriptionState(subscription(), EVENT_SECONDS)).toEqual(
            state()
        );
    });

    it("usa o instante do evento como lastEventAt", () => {
        const result = toSubscriptionState(subscription(), LATER_SECONDS);

        expect(result.lastEventAt.getTime()).toBe(LATER_SECONDS * MS);
    });

    it("grava null quando o payload não traz itens", () => {
        const result = toSubscriptionState(
            subscription({ items: { data: [] } as never }),
            EVENT_SECONDS
        );

        expect(result).toMatchObject({
            priceId: null,
            productId: null,
            unitAmount: null,
            currency: null,
            interval: null,
            intervalCount: null,
            currentPeriodEnd: null,
        });
    });

    it("aceita o produto expandido no preço", () => {
        const expanded = subscription();
        (
            expanded.items.data[0].price as unknown as { product: unknown }
        ).product = { id: "prod_expanded" };

        expect(toSubscriptionState(expanded, EVENT_SECONDS).productId).toBe(
            "prod_expanded"
        );
    });

    it("guarda a moeda cobrada pela assinatura e o valor nessa moeda", () => {
        const charged = subscription({ currency: "usd" } as never);
        (
            charged.items.data[0].price as unknown as Record<string, unknown>
        ).currency_options = {
            brl: { unit_amount: 2900 },
            usd: { unit_amount: 900 },
        };

        expect(toSubscriptionState(charged, EVENT_SECONDS)).toMatchObject({
            currency: "usd",
            unitAmount: 900,
        });
    });

    it("valor null quando o payload não traz a opção da moeda cobrada", () => {
        expect(
            toSubscriptionState(
                subscription({ currency: "usd" } as never),
                EVENT_SECONDS
            )
        ).toMatchObject({ currency: "usd", unitAmount: null });
    });

    it("com uma moeda só, mesma moeda e valor do preço", () => {
        expect(
            toSubscriptionState(
                subscription({ currency: "brl" } as never),
                EVENT_SECONDS
            )
        ).toMatchObject({ currency: "brl", unitAmount: 2900 });
    });

    it("carrega o cancelamento agendado", () => {
        const result = toSubscriptionState(
            subscription({ cancel_at_period_end: true }),
            EVENT_SECONDS
        );

        expect(result.cancelAtPeriodEnd).toBe(true);
    });
});

describe("toPlanDTO", () => {
    it("mapeia nome, descrição, features e preço do produto expandido", () => {
        expect(toPlanDTO(price())).toEqual({
            priceId: "price_pro",
            productId: "prod_pro",
            name: "Pro",
            description: "Para times pequenos",
            features: ["5 membros", "Suporte por e-mail"],
            unitAmount: 2900,
            currency: "brl",
            interval: "month",
            intervalCount: 1,
        });
    });

    it("lista as moedas do preço, a padrão primeiro e as outras em ordem alfabética", () => {
        const plan = toPlanDTO(
            price({
                currency_options: {
                    usd: { unit_amount: 900 },
                    brl: { unit_amount: 2900 },
                    eur: { unit_amount: 800 },
                },
            })
        );

        expect(plan).toMatchObject({ unitAmount: 2900, currency: "brl" });
        expect(plan?.currencyOptions).toEqual([
            { currency: "brl", unitAmount: 2900 },
            { currency: "eur", unitAmount: 800 },
            { currency: "usd", unitAmount: 900 },
        ]);
    });

    it("sem currency_options no preço, o plano não ganha currencyOptions", () => {
        expect(toPlanDTO(price())).not.toHaveProperty("currencyOptions");
    });

    it("descarta produto arquivado", () => {
        const archived = price();
        (archived.product as { active: boolean }).active = false;

        expect(toPlanDTO(archived)).toBeNull();
    });

    it("descarta produto apagado", () => {
        expect(
            toPlanDTO(price({ product: { id: "prod_x", deleted: true } }))
        ).toBeNull();
    });

    it("descarta preço avulso", () => {
        expect(toPlanDTO(price({ recurring: null }))).toBeNull();
    });

    it("descarta preço inativo", () => {
        expect(toPlanDTO(price({ active: false }))).toBeNull();
    });

    it("descarta preço cujo produto não veio expandido", () => {
        expect(toPlanDTO(price({ product: "prod_pro" }))).toBeNull();
    });
});

describe("decideSubscriptionWrite", () => {
    it("aplica quando não há nada gravado", () => {
        expect(decideSubscriptionWrite(undefined, state(), CREATED)).toEqual({
            kind: "apply",
        });
        expect(decideSubscriptionWrite(null, state(), UPDATED)).toEqual({
            kind: "apply",
        });
    });

    it("aplica uma assinatura nova quando a gravada terminou", () => {
        const decision = decideSubscriptionWrite(
            stored({ subscriptionId: "sub_old", status: "canceled" }),
            state({ subscriptionId: "sub_new", status: "incomplete" }),
            CREATED
        );

        expect(decision).toEqual({ kind: "apply" });
    });

    it("não deixa o deleted atrasado de uma assinatura antiga derrubar a atual", () => {
        const decision = decideSubscriptionWrite(
            stored({ subscriptionId: "sub_current", status: "active" }),
            state({ subscriptionId: "sub_old", status: "canceled" }),
            DELETED
        );

        expect(decision).toEqual({
            kind: "skip",
            reason: "older-subscription-ended",
        });
    });

    it("troca de assinatura viva para outra viva", () => {
        const decision = decideSubscriptionWrite(
            stored({ subscriptionId: "sub_a", status: "active" }),
            state({ subscriptionId: "sub_b", status: "active" }),
            UPDATED
        );

        expect(decision).toEqual({ kind: "apply" });
    });

    it.each([
        [
            "mais antigo: ignora",
            "active",
            -1,
            { kind: "skip", reason: "stale" },
        ],
        ["do mesmo segundo: aplica", "active", 0, { kind: "apply" }],
        ["mais novo: aplica", "active", 1, { kind: "apply" }],
        [
            "mais antigo, gravada encerrada: aplica",
            "canceled",
            -1,
            { kind: "apply" },
        ],
    ] as const)(
        "outra assinatura viva, evento %s",
        (_case, storedStatus, offset, expected) => {
            const decision = decideSubscriptionWrite(
                stored({ subscriptionId: "sub_b", status: storedStatus }),
                state({
                    subscriptionId: "sub_a",
                    status: "active",
                    lastEventAt: new Date((EVENT_SECONDS + offset) * MS),
                }),
                UPDATED
            );

            expect(decision).toEqual(expected);
        }
    );

    it("aplica outra assinatura quando o instante gravado não é legível", () => {
        const decision = decideSubscriptionWrite(
            { ...stored({ subscriptionId: "sub_b" }), lastEventAt: "?" },
            state({
                subscriptionId: "sub_a",
                lastEventAt: new Date((EVENT_SECONDS - 1) * MS),
            }),
            UPDATED
        );

        expect(decision).toEqual({ kind: "apply" });
    });

    it("não ressuscita uma assinatura cancelada", () => {
        const decision = decideSubscriptionWrite(
            stored({ status: "canceled" }),
            state({
                status: "active",
                lastEventAt: new Date((EVENT_SECONDS + 60) * MS),
            }),
            UPDATED
        );

        expect(decision).toEqual({ kind: "skip", reason: "terminal" });
    });

    it("trata incomplete_expired como terminal também", () => {
        const decision = decideSubscriptionWrite(
            stored({ status: "incomplete_expired" }),
            state({
                status: "active",
                lastEventAt: new Date((EVENT_SECONDS + 60) * MS),
            }),
            UPDATED
        );

        expect(decision).toEqual({ kind: "skip", reason: "terminal" });
    });

    it("ignora created da mesma assinatura já conhecida, mesmo no mesmo segundo", () => {
        const decision = decideSubscriptionWrite(
            stored({ status: "active" }),
            state({ status: "incomplete" }),
            CREATED
        );

        expect(decision).toEqual({
            kind: "skip",
            reason: "created-after-known",
        });
    });

    it("ignora evento mais antigo que o último aplicado", () => {
        const decision = decideSubscriptionWrite(
            stored({ status: "past_due" }),
            state({
                status: "active",
                lastEventAt: new Date((EVENT_SECONDS - 1) * MS),
            }),
            UPDATED
        );

        expect(decision).toEqual({ kind: "skip", reason: "stale" });
    });

    it("aplica evento do mesmo segundo, que chegou depois", () => {
        const decision = decideSubscriptionWrite(
            stored({ status: "active" }),
            state({ status: "past_due" }),
            UPDATED
        );

        expect(decision).toEqual({ kind: "apply" });
    });

    it("aplica evento mais novo da mesma assinatura", () => {
        const decision = decideSubscriptionWrite(
            stored({ status: "active" }),
            state({
                status: "canceled",
                lastEventAt: new Date((EVENT_SECONDS + 60) * MS),
            }),
            DELETED
        );

        expect(decision).toEqual({ kind: "apply" });
    });

    it("lê lastEventAt gravado como string ISO", () => {
        const decision = decideSubscriptionWrite(
            {
                ...state(),
                lastEventAt: new Date(EVENT_SECONDS * MS).toISOString(),
            },
            state({ lastEventAt: new Date((EVENT_SECONDS - 1) * MS) }),
            UPDATED
        );

        expect(decision).toEqual({ kind: "skip", reason: "stale" });
    });

    it("trata documento sem subscriptionId como nada gravado", () => {
        expect(
            decideSubscriptionWrite({ status: "active" }, state(), UPDATED)
        ).toEqual({ kind: "apply" });
    });
});

const PAID_AT_SECONDS = 1_780_000_100;

function invoice(overrides: Record<string, unknown> = {}): Stripe.Invoice {
    return {
        id: "in_qa",
        object: "invoice",
        amount_paid: 2900,
        currency: "brl",
        billing_reason: "subscription_create",
        customer: "cus_qa",
        customer_email: "pessoa@example.com",
        status_transitions: { paid_at: PAID_AT_SECONDS },
        parent: {
            type: "subscription_details",
            subscription_details: { subscription: "sub_parent", metadata: {} },
        },
        lines: {
            object: "list",
            data: [
                {
                    subscription: "sub_line",
                    pricing: {
                        type: "price_details",
                        price_details: {
                            price: "price_pro",
                            product: "prod_pro",
                        },
                    },
                },
            ],
        },
        ...overrides,
    } as unknown as Stripe.Invoice;
}

describe("toPaidInvoiceRecord", () => {
    it("lê valor, moeda, motivo, assinatura, preço e o instante do pagamento", () => {
        expect(toPaidInvoiceRecord(invoice(), EVENT_SECONDS)).toEqual({
            invoiceId: "in_qa",
            customerId: "cus_qa",
            subscriptionId: "sub_parent",
            priceId: "price_pro",
            billingReason: "subscription_create",
            amountPaid: 2900,
            taxAmount: 0,
            currency: "brl",
            paidAt: new Date(PAID_AT_SECONDS * MS),
        });
    });

    it("soma o imposto de total_taxes, incluso ou por fora", () => {
        const record = toPaidInvoiceRecord(
            invoice({
                amount_paid: AMOUNT_WITH_TAX,
                total_taxes: [
                    { amount: EXCLUSIVE_TAX, tax_behavior: "exclusive" },
                    { amount: INCLUSIVE_TAX, tax_behavior: "inclusive" },
                ],
            }),
            EVENT_SECONDS
        );

        expect(record.amountPaid).toBe(AMOUNT_WITH_TAX);
        expect(record.taxAmount).toBe(EXCLUSIVE_TAX + INCLUSIVE_TAX);
    });

    it("imposto 0 quando a fatura não traz total_taxes", () => {
        expect(
            toPaidInvoiceRecord(invoice({ total_taxes: null }), EVENT_SECONDS)
                .taxAmount
        ).toBe(0);
    });

    it("cai no instante do evento quando a fatura não traz paid_at", () => {
        const record = toPaidInvoiceRecord(
            invoice({ status_transitions: { paid_at: null } }),
            EVENT_SECONDS
        );

        expect(record.paidAt).toEqual(new Date(EVENT_SECONDS * MS));
    });

    it("usa a assinatura da primeira linha quando não há parent (versão de API anterior)", () => {
        const record = toPaidInvoiceRecord(
            invoice({ parent: null }),
            EVENT_SECONDS
        );

        expect(record.subscriptionId).toBe("sub_line");
    });

    it("aceita o customer expandido como objeto", () => {
        const record = toPaidInvoiceRecord(
            invoice({ customer: { id: "cus_obj", object: "customer" } }),
            EVENT_SECONDS
        );

        expect(record.customerId).toBe("cus_obj");
    });

    it("fatura avulsa, sem linhas nem assinatura, fica sem preço e sem assinatura", () => {
        const record = toPaidInvoiceRecord(
            invoice({
                parent: null,
                billing_reason: "manual",
                lines: { object: "list", data: [] },
            }),
            EVENT_SECONDS
        );

        expect(record.subscriptionId).toBeNull();
        expect(record.priceId).toBeNull();
        expect(record.billingReason).toBe("manual");
    });

    it("não carrega e-mail nem outro dado pessoal da fatura", () => {
        const record = toPaidInvoiceRecord(invoice(), EVENT_SECONDS);

        expect(JSON.stringify(record)).not.toContain("pessoa@example.com");
    });
});

describe("toPlanLabel", () => {
    it("usa o nome do produto expandido", () => {
        expect(toPlanLabel(price())).toEqual({
            name: "Pro",
            productId: "prod_pro",
            interval: "month",
            intervalCount: 1,
        });
    });

    it("mantém o nome de um produto arquivado, que ainda tem assinantes", () => {
        const archived = price({
            active: false,
            product: {
                id: "prod_old",
                object: "product",
                active: false,
                name: "Legado",
            },
        });

        expect(toPlanLabel(archived).name).toBe("Legado");
    });

    it("cai no nickname do preço quando o produto foi apagado", () => {
        const label = toPlanLabel(
            price({
                nickname: "Pro anual",
                product: { id: "prod_gone", object: "product", deleted: true },
            })
        );

        expect(label.name).toBe("Pro anual");
        expect(label.productId).toBe("prod_gone");
    });

    it("devolve nome nulo quando o produto não veio expandido e não há nickname", () => {
        const label = toPlanLabel(
            price({ nickname: null, product: "prod_pro" })
        );

        expect(label.name).toBeNull();
        expect(label.productId).toBe("prod_pro");
    });
});

describe("toEntitlementsState", () => {
    it("drops repeated keys and sorts the list, so the stored document is stable", () => {
        expect(
            toEntitlementsState(
                ["priority-support", "advanced-reports", "priority-support"],
                EVENT_SECONDS
            )
        ).toEqual({
            features: ["advanced-reports", "priority-support"],
            lastEventAt: new Date(EVENT_SECONDS * MS),
        });
    });

    it("keeps an empty list, which is how a customer loses every feature", () => {
        expect(toEntitlementsState([], EVENT_SECONDS).features).toEqual([]);
    });
});

describe("decideEntitlementsWrite", () => {
    const next = (seconds: number) =>
        toEntitlementsState(["advanced-reports"], seconds);

    it("applies when nothing is stored", () => {
        expect(decideEntitlementsWrite(undefined, next(EVENT_SECONDS))).toEqual(
            { kind: "apply" }
        );
        expect(decideEntitlementsWrite(null, next(EVENT_SECONDS))).toEqual({
            kind: "apply",
        });
    });

    it("skips a summary older than the stored one", () => {
        const storedEntitlements = {
            features: [],
            lastEventAt: Timestamp.fromMillis(LATER_SECONDS * MS),
        };

        expect(
            decideEntitlementsWrite(storedEntitlements, next(EVENT_SECONDS))
        ).toEqual({
            kind: "skip",
            reason: "stale",
        });
    });

    it("applies a summary from the same second, so the last delivery stays", () => {
        const storedEntitlements = {
            features: [],
            lastEventAt: Timestamp.fromMillis(EVENT_SECONDS * MS),
        };

        expect(
            decideEntitlementsWrite(storedEntitlements, next(EVENT_SECONDS))
        ).toEqual({
            kind: "apply",
        });
    });

    it("applies a newer summary", () => {
        const storedEntitlements = {
            features: ["advanced-reports"],
            lastEventAt: new Date(EVENT_SECONDS * MS),
        };

        expect(
            decideEntitlementsWrite(storedEntitlements, next(LATER_SECONDS))
        ).toEqual({
            kind: "apply",
        });
    });

    it("applies over a stored instant it cannot read", () => {
        expect(
            decideEntitlementsWrite(
                { features: [], lastEventAt: "not a date" },
                next(EVENT_SECONDS)
            )
        ).toEqual({ kind: "apply" });
        expect(
            decideEntitlementsWrite({ features: [] }, next(EVENT_SECONDS))
        ).toEqual({ kind: "apply" });
    });
});

describe("trialDaysOf", () => {
    const withTrial = (value?: string) =>
        price({
            metadata: value === undefined ? {} : { trial_period_days: value },
        });

    it.each(["14", " 14 ", "1", "730"])("aceita %j", (value) => {
        expect(trialDaysOf(withTrial(value))).toBe(Number(value.trim()));
    });

    it.each(["", "  ", "0", "-1", "14.5", "abc", "731", "1e2", "0x10"])(
        "trata %j como plano sem teste",
        (value) => {
            expect(trialDaysOf(withTrial(value))).toBeNull();
        }
    );

    it("trata metadado ausente como plano sem teste", () => {
        expect(trialDaysOf(withTrial())).toBeNull();
        expect(
            trialDaysOf({ metadata: undefined } as unknown as Stripe.Price)
        ).toBeNull();
    });
});

describe("toSubscriptionState — cancelamento agendado", () => {
    const flexible = (cancelAt: number) =>
        toSubscriptionState(
            subscription({ cancel_at: cancelAt }),
            EVENT_SECONDS
        ).cancelAtPeriodEnd;

    it("reconhece cancel_at no fim do período corrente", () => {
        expect(flexible(PERIOD_END_SECONDS)).toBe(true);
    });

    it("não trata como agendado um término depois do período corrente", () => {
        expect(flexible(PERIOD_END_SECONDS + 1)).toBe(false);
    });

    it("sem fim de período no payload, cancel_at basta", () => {
        const withoutItems = subscription({
            cancel_at: PERIOD_END_SECONDS,
            items: { data: [] },
        } as unknown as Partial<Stripe.Subscription>);

        expect(
            toSubscriptionState(withoutItems, EVENT_SECONDS).cancelAtPeriodEnd
        ).toBe(true);
    });
});

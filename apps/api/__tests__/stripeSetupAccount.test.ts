import { describe, expect, it } from "vitest";
import {
    applySetup,
    buildSetupPlan,
    readAccount,
} from "../scripts/stripeSetupAccount.mjs";
import { createFakeStripe, type FakePlan, plan } from "./stripeSetupFake";

const context = {
    webhookEvents: ["invoice.paid", "charge.refunded"],
    webhookPath: "/webhooks/payments",
    apiVersion: "v1",
    portalMetadataKey: "kickoff_portal",
    fileKeys: [] as string[],
};
const URL_TARGET = {
    kind: "public",
    url: "https://api.example.com/webhooks/payments",
};

const monthly = plan({ lookupKey: "pro_month" });
const yearly = plan({
    lookupKey: "pro_year",
    interval: "year",
    unitAmount: 49_900,
});

const product = (overrides = {}) => ({
    id: "prod_a",
    name: "Pro",
    active: true,
    metadata: {},
    marketing_features: [{ name: "Unlimited" }],
    ...overrides,
});

const price = (overrides = {}) => ({
    id: "price_a",
    active: true,
    lookup_key: "pro_month",
    product: "prod_a",
    unit_amount: 4990,
    currency: "brl",
    recurring: { interval: "month", interval_count: 1 },
    ...overrides,
});

async function setup(
    plans: FakePlan[],
    seed: Parameters<typeof createFakeStripe>[0] = {},
    target: { kind: string; url?: string } = { kind: "none" }
) {
    const fake = createFakeStripe(seed);
    const account = await readAccount(
        fake.client,
        plans.map((entry) => entry.lookupKey)
    );
    const setupPlan = buildSetupPlan(plans, account, target, {
        ...context,
        fileKeys: plans.map((entry) => entry.lookupKey as string),
    });
    const events: string[] = [];
    const apply = () =>
        applySetup(fake.client, setupPlan, (message: string) =>
            events.push(message)
        );
    return { fake, setupPlan, apply, events };
}

const statuses = (setupPlan: { entries: { status: string }[] }) =>
    setupPlan.entries.map((entry) => entry.status);

describe("produtos e preços", () => {
    it("cria um produto para mensal e anual iguais", async () => {
        const { fake, apply } = await setup([monthly, yearly]);
        await apply();

        expect(fake.calls()).toEqual([
            "products.create",
            "prices.create",
            "prices.create",
            "configurations.create",
        ]);
        expect(fake.writes[0].params).toEqual({
            name: "Pro",
            marketing_features: [{ name: "Unlimited" }],
            metadata: { kickoff_plan: "pro_month" },
        });
        expect(fake.writes[1].params).toEqual({
            product: "prod_1",
            currency: "brl",
            unit_amount: 4990,
            recurring: { interval: "month" },
            lookup_key: "pro_month",
            metadata: { kickoff_plan: "pro_month" },
        });
    });

    it("cria um produto cada quando os itens diferem", async () => {
        const { fake, apply } = await setup([
            monthly,
            { ...yearly, includes: ["2 months free"] },
        ]);
        await apply();

        expect(
            fake.calls().filter((call) => call === "products.create")
        ).toHaveLength(2);
    });

    it("reaproveita o produto do preço irmão", async () => {
        const { fake, setupPlan, apply } = await setup([monthly, yearly], {
            products: [product()],
            prices: [price()],
        });
        await apply();

        expect(statuses(setupPlan)).toEqual(["exists", "create"]);
        expect(fake.writes[0]).toMatchObject({
            call: "prices.create",
            params: { product: "prod_a" },
        });
    });

    it("acha pelo metadado o produto que ficou sem preço", async () => {
        const { fake, apply } = await setup([monthly], {
            products: [product({ metadata: { kickoff_plan: "pro_month" } })],
        });
        await apply();

        expect(fake.calls()).not.toContain("products.create");
    });

    it("não reaproveita produto com o intervalo ocupado", async () => {
        const { fake, apply } = await setup([monthly, yearly], {
            products: [product()],
            prices: [
                price({
                    lookup_key: "pro_year",
                    recurring: { interval: "month" },
                }),
            ],
        });
        await apply();

        expect(fake.calls()).toContain("products.create");
    });

    it("relata diferenças sem recriar", async () => {
        const { setupPlan } = await setup([monthly], {
            products: [product({ name: "Old", marketing_features: [] })],
            prices: [
                price({
                    unit_amount: 9990,
                    currency: "usd",
                    recurring: { interval: "year" },
                }),
            ],
        });

        expect(statuses(setupPlan)).toEqual(["differs"]);
        expect(setupPlan.entries[0].differences).toEqual([
            "unit_amount 9990 in Stripe, 4990 in kickoff.json",
            "currency usd in Stripe, brl in kickoff.json",
            "interval year in Stripe, month in kickoff.json",
            "product name Old in Stripe, Pro in kickoff.json",
            'includes [] in Stripe, ["Unlimited"] in kickoff.json',
        ]);
    });

    it.each([
        ["preço", {}, { active: false }],
        ["produto", { active: false }, {}],
    ])("%s arquivado é só relatado", async (_label, onProduct, onPrice) => {
        const { setupPlan } = await setup([monthly], {
            products: [product(onProduct)],
            prices: [price(onPrice)],
        });

        expect(statuses(setupPlan)).toEqual(["archived"]);
        expect(setupPlan.entries).toHaveLength(1);
    });

    it("procura as chaves em blocos de 10, ativos e arquivados", async () => {
        const plans = Array.from({ length: 11 }, (_, index) =>
            plan({ name: `P${index}`, lookupKey: `k${index}` })
        );
        const { fake } = await setup(plans, {
            configurations: [{ id: "bpc_d", is_default: true, metadata: {} }],
        });

        expect(
            fake.priceQueries.map((query) => [
                query.lookup_keys.length,
                query.active,
            ])
        ).toEqual([
            [10, true],
            [10, false],
            [1, true],
            [1, false],
        ]);
    });

    it("relata o produto fora do arquivo", async () => {
        const { setupPlan } = await setup([monthly], {
            products: [
                product({
                    id: "prod_old",
                    name: "Gone",
                    metadata: { kickoff_plan: "gone_month" },
                }),
            ],
        });

        expect(setupPlan.orphans).toEqual([
            { id: "prod_old", name: "Gone", key: "gone_month" },
        ]);
    });

    it("avisa sobre produto homônimo feito à mão", async () => {
        const { setupPlan } = await setup([monthly], {
            products: [product({ id: "prod_hand" })],
        });

        expect(setupPlan.entries[0].homonym).toBe("prod_hand");
    });
});

describe("webhook", () => {
    const endpoint = (overrides = {}) => ({
        url: "https://api.example.com/webhooks/payments/",
        status: "disabled",
        enabled_events: ["invoice.paid"],
        api_version: null,
        ...overrides,
    });

    it("cria com os eventos e a versão do core e mostra o segredo", async () => {
        const { fake, apply, events } = await setup([monthly], {}, URL_TARGET);
        await apply();

        const created = fake.writes.find(
            (entry) => entry.call === "webhookEndpoints.create"
        );
        expect(created?.params).toEqual({
            url: URL_TARGET.url,
            enabled_events: context.webhookEvents,
            api_version: "v1",
        });
        expect(events.join("\n")).toContain("whsec_fake_secret");
    });

    it("confere o existente sem alterar", async () => {
        const { setupPlan } = await setup(
            [monthly],
            { endpoints: [endpoint()] },
            URL_TARGET
        );

        expect(setupPlan.webhook).toMatchObject({
            status: "exists",
            endpoints: [
                {
                    state: "disabled",
                    missingEvents: ["charge.refunded"],
                    otherVersion: true,
                },
            ],
        });
    });

    it("`*` cobre todos os eventos, também sem --api-url", async () => {
        const { setupPlan } = await setup([monthly], {
            endpoints: [
                endpoint({
                    url: "https://other.io/webhooks/payments",
                    enabled_events: ["*"],
                }),
            ],
        });

        expect(setupPlan.webhook.endpoints[0].missingEvents).toEqual([]);
    });

    it("sem --api-url e sem endpoint, avisa a falta", async () => {
        const { setupPlan } = await setup([monthly]);

        expect(setupPlan.webhook).toEqual({ status: "missing" });
    });
});

describe("portal", () => {
    const own = (products: unknown[]) => ({
        id: "bpc_own",
        is_default: false,
        metadata: { kickoff_portal: "true" },
        features: { subscription_update: { products } },
    });

    it("cria com troca de plano proporcional e cancelamento no fim do período", async () => {
        const { fake, apply } = await setup([monthly]);
        await apply();

        expect(fake.writes.at(-1)?.params).toEqual({
            features: {
                subscription_cancel: { enabled: true, mode: "at_period_end" },
                subscription_update: {
                    enabled: true,
                    default_allowed_updates: ["price"],
                    proration_behavior: "create_prorations",
                    products: [{ product: "prod_1", prices: ["price_2"] }],
                },
                payment_method_update: { enabled: true },
                invoice_history: { enabled: true },
                customer_update: { enabled: true, allowed_updates: ["email"] },
            },
            metadata: { kickoff_portal: "true" },
        });
    });

    it("não toca no portal configurado no Dashboard", async () => {
        const { setupPlan } = await setup([monthly], {
            configurations: [{ id: "bpc_d", is_default: true, metadata: {} }],
        });

        expect(setupPlan.portal).toEqual({ status: "dashboard" });
    });

    it("inclui o plano novo e preserva produto de fora", async () => {
        const foreign = { product: "prod_x", prices: ["price_x"] };
        const { fake, apply } = await setup([monthly, yearly], {
            products: [product()],
            prices: [price()],
            configurations: [
                own([{ product: "prod_a", prices: ["price_a"] }, foreign]),
            ],
        });
        await apply();

        expect(fake.writes.at(-1)).toEqual({
            call: "configurations.update",
            params: {
                features: {
                    subscription_update: {
                        products: [
                            {
                                product: "prod_a",
                                prices: ["price_a", "price_1"],
                            },
                            foreign,
                        ],
                    },
                },
            },
        });
    });

    it("não atualiza quando nada falta", async () => {
        const { setupPlan } = await setup([monthly], {
            products: [product()],
            prices: [price()],
            configurations: [own([{ product: "prod_a", prices: ["price_a"] }])],
        });

        expect(setupPlan.portal.status).toBe("exists");
        expect(setupPlan.hasWrites).toBe(false);
    });

    it("recusa mais de 10 produtos", async () => {
        const plans = Array.from({ length: 11 }, (_, index) =>
            plan({ name: `P${index}`, lookupKey: `k${index}` })
        );
        const { setupPlan } = await setup(plans);

        expect(setupPlan.problems).toEqual([
            "customer portal: 11 products, Stripe accepts 10",
        ]);
    });

    describe("dois preços do mesmo produto e intervalo", () => {
        const dollar = plan({ currency: "USD", lookupKey: "pro_usd_month" });
        const catalog = {
            products: [product()],
            prices: [
                price(),
                price({
                    id: "price_usd",
                    lookup_key: "pro_usd_month",
                    currency: "usd",
                }),
            ],
        };

        it("são recusados antes de escrever", async () => {
            const { setupPlan } = await setup([monthly, dollar], catalog);

            expect(setupPlan.problems).toHaveLength(1);
            expect(setupPlan.problems[0]).toContain(
                "pro_month and pro_usd_month are both month prices of prod_a"
            );
        });

        it("não param o comando com o portal do Dashboard", async () => {
            const { setupPlan } = await setup([monthly, dollar], {
                ...catalog,
                configurations: [
                    { id: "bpc_d", is_default: true, metadata: {} },
                ],
            });

            expect(setupPlan.problems).toEqual([]);
        });
    });

    it("não oferece preço avulso que tem a chave do plano", async () => {
        const { setupPlan } = await setup([monthly], {
            products: [product()],
            prices: [price({ recurring: null })],
        });

        expect(statuses(setupPlan)).toEqual(["differs"]);
        expect(setupPlan.portal.status).toBe("empty");
    });
});

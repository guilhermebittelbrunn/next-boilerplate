import type { Stripe } from "@repo/payments";
import { STRIPE_WEBHOOK_EVENTS } from "@repo/payments/account-setup";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { processMock, findProcessedIdsMock, alertMock, logMock } = vi.hoisted(
    () => ({
        processMock: vi.fn(),
        findProcessedIdsMock: vi.fn(),
        alertMock: vi.fn(),
        logMock: vi.fn(),
    })
);

vi.mock("@/(shared)/lib/payment-events", () => ({
    processPaymentEvent: processMock,
}));
vi.mock("@/(shared)/repositories/payment-event.repository", () => ({
    PAYMENT_EVENT_RETENTION_DAYS: 30,
    paymentEventRepository: { findProcessedIds: findProcessedIdsMock },
}));
vi.mock("@repo/shared/utils/helpers/errorCollector", () => ({
    alertEvent: alertMock,
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent: logMock }));

const { PaymentEventListingError, runPaymentEventRecovery } = await import(
    "@/(shared)/lib/payment-event-recovery"
);

const NOW = 1_800_000_000_000;
const MS = 1000;
const NOW_SECONDS = NOW / MS;
const HOUR = 3600;
const LISTING_BUDGET_MS = 20_000;
const SLOW_EVENT_MS = 25_000;
const IDS_OR_DETAIL = /evt_|cus_secret/;
const DAYS_30 = 2_592_000;
const GRACE = 900;
const PINNED = "2025-09-30.clover";

const listMock = vi.fn();
const retrieveSubscription = vi.fn();
const retrieveInvoice = vi.fn();
const stripe = {
    events: { list: listMock },
    subscriptions: { retrieve: retrieveSubscription },
    invoices: { retrieve: retrieveInvoice },
} as unknown as Stripe;

const processed = new Set<string>();

function event(
    id: string,
    type = "customer.subscription.updated",
    apiVersion: string | null = PINNED
) {
    return {
        id,
        type,
        created: NOW_SECONDS - HOUR,
        api_version: apiVersion,
        data: { object: { id: `obj_${id}` } },
    };
}

/** Pages as Stripe answers them: newest first. */
function pages(...data: ReturnType<typeof event>[][]) {
    data.forEach((page, index) => {
        listMock.mockResolvedValueOnce({
            data: page,
            has_more: index < data.length - 1,
        });
    });
}

const run = (options: { dryRun?: boolean; now?: () => number } = {}) =>
    runPaymentEventRecovery(stripe, {
        dryRun: false,
        requestId: "req_1",
        now: () => NOW,
        ...options,
    });

const handledIds = () => processMock.mock.calls.map(([, item]) => item.id);

beforeEach(() => {
    vi.resetAllMocks();
    processed.clear();
    findProcessedIdsMock.mockImplementation((ids: string[]) =>
        Promise.resolve(new Set(ids.filter((id) => processed.has(id))))
    );
    processMock.mockImplementation((_stripe, item: { id: string }) => {
        processed.add(item.id);
        return Promise.resolve("processed");
    });
});

describe("runPaymentEventRecovery", () => {
    it("pede os tipos do webhook, a janela com folga e pagina pelo último id", async () => {
        pages([event("evt_3")], [event("evt_2")]);

        await run();

        const query = {
            types: [...STRIPE_WEBHOOK_EVENTS],
            created: {
                gte: NOW_SECONDS - DAYS_30,
                lte: NOW_SECONDS - GRACE,
            },
            limit: 100,
        };
        expect(listMock.mock.calls.map(([params]) => params)).toEqual([
            query,
            { ...query, starting_after: "evt_3" },
        ]);
    });

    it("processa do mais antigo ao mais novo, só o que não tem marca", async () => {
        processed.add("evt_2");
        pages(
            [event("evt_4"), event("evt_3")],
            [event("evt_2"), event("evt_1")]
        );

        const summary = await run();

        expect(handledIds()).toEqual(["evt_1", "evt_3", "evt_4"]);
        expect(summary).toMatchObject({
            listed: 4,
            recovered: 3,
            failed: 0,
            remaining: 0,
        });
    });

    it("segue depois de uma falha e alerta uma vez por nome, sem ids", async () => {
        pages([event("evt_3"), event("evt_2", "invoice.paid"), event("evt_1")]);
        processMock.mockImplementation((_stripe, item: { id: string }) =>
            item.id === "evt_2"
                ? Promise.reject(new TypeError("cus_secret"))
                : Promise.resolve("processed")
        );

        const summary = await run();

        expect(handledIds()).toEqual(["evt_1", "evt_2", "evt_3"]);
        expect(summary).toMatchObject({ recovered: 2, failed: 1 });
        expect(alertMock.mock.calls).toEqual([
            [
                "payments",
                "payment-events-recovered",
                {
                    count: 2,
                    types: "customer.subscription.updated:2",
                    remaining: 0,
                    truncated: false,
                    mayPredateWindow: true,
                    requestId: "req_1",
                },
            ],
            [
                "payments",
                "payment-event-recovery-failed",
                { count: 1, types: "invoice.paid:1", requestId: "req_1" },
            ],
        ]);
        expect(JSON.stringify(logMock.mock.calls)).not.toMatch(IDS_OR_DETAIL);
    });

    it("não conta nem alerta o que o webhook processou no meio do caminho", async () => {
        pages([event("evt_1")]);
        processMock.mockResolvedValue("duplicate");

        expect(await run()).toMatchObject({ recovered: 0, remaining: 0 });
        expect(alertMock).not.toHaveBeenCalled();
    });

    it("na simulação lista os pendentes sem processar nem alertar", async () => {
        pages([event("evt_2"), event("evt_1")]);

        const summary = await run({ dryRun: true });

        expect(summary.events?.map(({ id }) => id)).toEqual(["evt_1", "evt_2"]);
        expect(summary).toMatchObject({ recovered: 0, remaining: 2 });
        expect(processMock).not.toHaveBeenCalled();
        expect(alertMock).not.toHaveBeenCalled();
    });

    it("para de listar aos 20 s e marca a lista como truncada", async () => {
        let clock = NOW;
        listMock.mockImplementation(() => {
            clock += LISTING_BUDGET_MS;
            return Promise.resolve({
                data: [event("evt_1")],
                has_more: true,
            });
        });

        const summary = await run({ now: () => clock });

        expect(listMock).toHaveBeenCalledTimes(1);
        expect(summary).toMatchObject({
            truncated: true,
            mayPredateWindow: false,
            recovered: 1,
        });
    });

    it("para de processar aos 40 s e informa o que sobrou", async () => {
        let clock = NOW;
        pages([event("evt_3"), event("evt_2"), event("evt_1")]);
        processMock.mockImplementation(() => {
            clock += SLOW_EVENT_MS;
            return Promise.resolve("processed");
        });

        expect(await run({ now: () => clock })).toMatchObject({
            recovered: 2,
            remaining: 1,
        });
    });

    it.each([
        ["o mais antigo sem marca", [], [event("evt_2"), event("evt_1")], true],
        [
            "o mais antigo marcado",
            ["evt_1"],
            [event("evt_2"), event("evt_1")],
            false,
        ],
        ["lista vazia", [], [], false],
    ])("mayPredateWindow com %s", async (_case, marked, page, expected) => {
        for (const id of marked) {
            processed.add(id);
        }
        pages(page);

        expect((await run()).mayPredateWindow).toBe(expected);
    });

    it.each(["2024-06-20", null])(
        "busca de novo assinatura e fatura quando a versão é %s",
        async (version) => {
            retrieveSubscription.mockResolvedValue({ id: "fresh_sub" });
            retrieveInvoice.mockResolvedValue({ id: "fresh_invoice" });
            pages([
                event("evt_3", "charge.refunded", version),
                event("evt_2", "invoice.paid", version),
                event("evt_1", "customer.subscription.deleted", version),
            ]);

            await run();

            const options = { timeout: 10_000, maxNetworkRetries: 0 };
            expect(retrieveSubscription).toHaveBeenCalledWith(
                "obj_evt_1",
                {},
                options
            );
            expect(retrieveInvoice).toHaveBeenCalledWith(
                "obj_evt_2",
                {},
                options
            );
            expect(
                processMock.mock.calls.map(([, item]) => item.data.object.id)
            ).toEqual(["fresh_sub", "fresh_invoice", "obj_evt_3"]);
        }
    );

    it("usa o evento como veio dentro da mesma família de versão", async () => {
        pages([event("evt_1", "invoice.paid", "2025-11-17.clover")]);

        await run();

        expect(retrieveInvoice).not.toHaveBeenCalled();
    });

    it("conta como falha a busca que não responde e segue para os próximos", async () => {
        retrieveInvoice.mockRejectedValue(new Error("timeout"));
        pages([
            event("evt_2", "charge.refunded", null),
            event("evt_1", "invoice.paid", null),
        ]);

        const summary = await run();

        expect(handledIds()).toEqual(["evt_2"]);
        expect(summary).toMatchObject({
            recovered: 1,
            failed: 1,
            remaining: 0,
        });
    });

    it("transforma só a falha da lista em PaymentEventListingError", async () => {
        listMock.mockRejectedValueOnce(
            Object.assign(new Error("no"), {
                type: "StripeAuthenticationError",
            })
        );
        await expect(run()).rejects.toMatchObject({
            reason: "StripeAuthenticationError",
        });

        pages([event("evt_1")]);
        findProcessedIdsMock.mockRejectedValueOnce(new Error("firestore"));
        const failure = await run().catch((error: unknown) => error);
        expect(failure).not.toBeInstanceOf(PaymentEventListingError);
        expect(processMock).not.toHaveBeenCalled();
    });
});

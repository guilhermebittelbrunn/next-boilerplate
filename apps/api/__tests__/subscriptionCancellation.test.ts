import type { Stripe } from "@repo/payments";
import { describe, expect, it } from "vitest";
import { isCancellationScheduled } from "@/(shared)/lib/billing-state";
import {
    type CancellationRecord,
    decideCancellationWrite,
    PRODUCT_CANCELLATION_COMMENT,
    type StoredCancellation,
    summarizeCancellations,
    toCancellationRecord,
    WITHDRAWAL_CANCELLATION_COMMENT,
} from "@/(shared)/lib/subscription-cancellation";

const MS = 1000;
const PERIOD_END = 1_790_000_000;
const REQUESTED = 1_780_000_000;
const EVENT = 1_780_000_100;

function subscription(
    overrides: Record<string, unknown> = {}
): Stripe.Subscription {
    return {
        id: "sub_qa",
        status: "active",
        cancel_at_period_end: true,
        cancel_at: null,
        canceled_at: REQUESTED,
        ended_at: null,
        cancellation_details: {
            reason: "cancellation_requested",
            feedback: "too_expensive",
            comment: null,
        },
        items: {
            data: [
                { current_period_end: PERIOD_END, price: { id: "price_pro" } },
            ],
        },
        ...overrides,
    } as unknown as Stripe.Subscription;
}

const details = (overrides: Record<string, unknown>) => ({
    cancellation_details: {
        reason: null,
        feedback: null,
        comment: null,
        ...overrides,
    },
});

const at = (seconds: number) => new Date(seconds * MS);

function incoming(
    overrides: Partial<CancellationRecord> = {}
): CancellationRecord {
    return {
        cause: "requested",
        feedback: "too_expensive",
        priceId: "price_pro",
        canceledAt: at(REQUESTED),
        ended: false,
        ...overrides,
    };
}

function stored(
    overrides: Partial<StoredCancellation> = {}
): StoredCancellation {
    return { ...incoming(), lastEventAt: at(EVENT), ...overrides };
}

describe("isCancellationScheduled", () => {
    it.each([
        [{ cancel_at_period_end: true }, true],
        [{ cancel_at_period_end: false, cancel_at: PERIOD_END }, true],
        [{ cancel_at_period_end: false, cancel_at: PERIOD_END + 1 }, false],
        [{ cancel_at_period_end: false, cancel_at: null }, false],
    ])("%o -> %s", (overrides, expected) => {
        expect(isCancellationScheduled(subscription(overrides))).toBe(expected);
    });
});

describe("toCancellationRecord", () => {
    it("usa a data do pedido, o motivo e o plano", () => {
        expect(toCancellationRecord(subscription(), EVENT)).toEqual(incoming());
    });

    it("cai para o fim da assinatura e depois para o evento", () => {
        const noRequest = { canceled_at: null, ended_at: REQUESTED + 1 };

        expect(
            toCancellationRecord(subscription(noRequest), EVENT)?.canceledAt
        ).toEqual(at(REQUESTED + 1));
        expect(
            toCancellationRecord(
                subscription({ canceled_at: null, ended_at: null }),
                EVENT
            )?.canceledAt
        ).toEqual(at(EVENT));
    });

    it.each([
        { status: "incomplete_expired" },
        { cancel_at_period_end: false },
        { status: "past_due", cancel_at_period_end: false },
    ])("não registra %o", (overrides) => {
        expect(toCancellationRecord(subscription(overrides), EVENT)).toBeNull();
    });

    it("registra o teste grátis cancelado", () => {
        expect(
            toCancellationRecord(subscription({ status: "trialing" }), EVENT)
                ?.cause
        ).toBe("requested");
    });

    it.each([
        [{ reason: "payment_failed" }, "payment_failed"],
        [{ reason: "payment_disputed" }, "payment_disputed"],
        [{ comment: PRODUCT_CANCELLATION_COMMENT }, "account_closed"],
        [
            { comment: PRODUCT_CANCELLATION_COMMENT, feedback: "unused" },
            "requested",
        ],
        [{ comment: WITHDRAWAL_CANCELLATION_COMMENT }, "withdrawal"],
        [{ reason: "something_new" }, "requested"],
        [{}, "requested"],
    ])("causa de %o é %s", (overrides, cause) => {
        const record = toCancellationRecord(
            subscription({ status: "canceled", ...details(overrides) }),
            EVENT
        );

        expect(record).toMatchObject({ cause, ended: true });
    });
});

describe("decideCancellationWrite", () => {
    it("cria o registro, e não cria nada sem cancelamento", () => {
        expect(decideCancellationWrite(null, incoming(), at(EVENT))).toEqual(
            stored()
        );
        expect(decideCancellationWrite(null, null, at(EVENT))).toBeNull();
    });

    it("completa o motivo num evento posterior, mantendo a primeira data", () => {
        const next = decideCancellationWrite(
            stored({ feedback: null }),
            incoming({ canceledAt: at(REQUESTED + 1) }),
            at(EVENT + 1)
        );

        expect(next).toEqual(stored({ lastEventAt: at(EVENT + 1) }));
    });

    it("um evento sem motivo não apaga o que já havia", () => {
        expect(
            decideCancellationWrite(
                stored(),
                incoming({ feedback: null }),
                at(EVENT)
            )?.feedback
        ).toBe("too_expensive");
    });

    it("tira da conta na desistência e recusa o agendamento atrasado", () => {
        const withdrawn = decideCancellationWrite(
            stored(),
            null,
            at(EVENT + 1)
        );

        expect(withdrawn).toMatchObject({ canceledAt: null, feedback: null });
        expect(
            decideCancellationWrite(withdrawn, incoming(), at(EVENT))
        ).toBeNull();
    });

    it("conta de novo, com a data nova, quem cancela outra vez", () => {
        const next = decideCancellationWrite(
            stored({ canceledAt: null, feedback: null }),
            incoming({ canceledAt: at(EVENT + 2), feedback: null }),
            at(EVENT + 2)
        );

        expect(next).toMatchObject({
            canceledAt: at(EVENT + 2),
            feedback: null,
        });
    });

    it("não reabre uma assinatura encerrada", () => {
        const closed = stored({ ended: true });

        expect(decideCancellationWrite(closed, null, at(EVENT + 1))).toBeNull();
        expect(
            decideCancellationWrite(closed, incoming(), at(EVENT + 1))
        ).toBeNull();
    });

    it("aplica o fim mesmo fora de ordem, sem voltar o relógio", () => {
        expect(
            decideCancellationWrite(
                stored(),
                incoming({ ended: true }),
                at(EVENT - 1)
            )
        ).toMatchObject({ ended: true, lastEventAt: at(EVENT) });
    });

    it("quem pediu para sair e depois excluiu a conta mantém a própria causa", () => {
        const byProduct = incoming({
            cause: "account_closed",
            feedback: null,
            ended: true,
        });

        expect(
            decideCancellationWrite(stored(), byProduct, at(EVENT + 1))
        ).toMatchObject({ cause: "requested", feedback: "too_expensive" });
        expect(
            decideCancellationWrite(
                stored({ canceledAt: null, feedback: null }),
                byProduct,
                at(EVENT + 1)
            )
        ).toMatchObject({ cause: "account_closed" });
    });
});

describe("summarizeCancellations", () => {
    it("agrupa por motivo e causa, com desconhecido, ausente e empate", () => {
        const requested = (feedback: string | null) => ({
            cause: "requested" as const,
            feedback,
        });

        expect(
            summarizeCancellations([
                requested(null),
                requested("brand_new_reason"),
                requested("unused"),
                requested("too_expensive"),
                requested("too_expensive"),
                requested(null),
                { cause: "payment_failed", feedback: "unused" },
                { cause: "account_closed", feedback: null },
            ])
        ).toEqual({
            windowDays: 90,
            requested: [
                { reason: "too_expensive", count: 2 },
                { reason: "not_informed", count: 2 },
                { reason: "unused", count: 1 },
                { reason: "other", count: 1 },
            ],
            otherCauses: [
                { cause: "account_closed", count: 1 },
                { cause: "payment_failed", count: 1 },
            ],
        });
    });
});

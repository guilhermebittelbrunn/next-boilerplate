import type { CheckoutPaymentState } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import {
    decideCheckoutPaymentWrite,
    PENDING_CHECKOUT_PAYMENT_TTL_DAYS,
    refusePendingCheckout,
    toCheckoutPaymentState,
} from "@/(shared)/lib/checkout-payment-state";

const EVENT_SECONDS = 1_780_000_000;
const MS = 1000;
const MS_PER_DAY = 86_400_000;
const TTL_DAYS = 7;
const TEN_SECONDS = 10;
const ONE_MINUTE = 60;
const TWO_MINUTES = 120;
const TEN_MINUTES = 600;

function state(
    overrides: Partial<CheckoutPaymentState> = {}
): CheckoutPaymentState {
    return {
        sessionId: "cs_1",
        mode: "subscription",
        status: "pending",
        subscriptionId: "sub_1",
        expiresAt: new Date(EVENT_SECONDS * MS + TTL_DAYS * MS_PER_DAY),
        lastEventAt: new Date(EVENT_SECONDS * MS),
        ...overrides,
    };
}

const later = (seconds: number) => new Date((EVENT_SECONDS + seconds) * MS);

describe("toCheckoutPaymentState", () => {
    it("monta o estado da sessão com o prazo de 7 dias a partir do evento", () => {
        const result = toCheckoutPaymentState(
            {
                id: "cs_1",
                mode: "subscription",
                subscription: { id: "sub_1" },
            } as never,
            "pending",
            EVENT_SECONDS
        );

        expect(PENDING_CHECKOUT_PAYMENT_TTL_DAYS).toBe(TTL_DAYS);
        expect(result).toEqual(state());
    });

    it("guarda o modo payment e assinatura nula para a compra avulsa", () => {
        const result = toCheckoutPaymentState(
            { id: "cs_2", mode: "payment", subscription: null } as never,
            "paid",
            EVENT_SECONDS
        );

        expect(result).toMatchObject({
            mode: "payment",
            status: "paid",
            subscriptionId: null,
        });
    });
});

describe("decideCheckoutPaymentWrite", () => {
    it("1. nada gravado aplica", () => {
        expect(decideCheckoutPaymentWrite(undefined, state())).toEqual({
            kind: "apply",
        });
        expect(decideCheckoutPaymentWrite({}, state())).toEqual({
            kind: "apply",
        });
    });

    it("2. outra sessão aplica só se o evento não for mais antigo", () => {
        const stored = state({
            sessionId: "cs_old",
            lastEventAt: later(ONE_MINUTE),
        });

        expect(
            decideCheckoutPaymentWrite(
                stored,
                state({ lastEventAt: later(TWO_MINUTES) })
            )
        ).toEqual({ kind: "apply" });
        expect(
            decideCheckoutPaymentWrite(
                stored,
                state({ lastEventAt: later(ONE_MINUTE) })
            )
        ).toEqual({ kind: "apply" });
        expect(decideCheckoutPaymentWrite(stored, state())).toEqual({
            kind: "skip",
            reason: "stale",
        });
    });

    it.each(["paid", "failed"] as const)(
        "3. mesma sessão %s é terminal para qualquer evento",
        (status) => {
            const stored = state({ status });

            for (const next of ["pending", "paid", "failed"] as const) {
                expect(
                    decideCheckoutPaymentWrite(
                        stored,
                        state({ status: next, lastEventAt: later(TEN_MINUTES) })
                    )
                ).toEqual({ kind: "skip", reason: "terminal" });
            }
        }
    );

    it("3. lê o Timestamp gravado no Firestore", () => {
        const stored = {
            ...state({ status: "paid" }),
            lastEventAt: Timestamp.fromMillis(EVENT_SECONDS * MS),
        };

        expect(decideCheckoutPaymentWrite(stored, state())).toEqual({
            kind: "skip",
            reason: "terminal",
        });
    });

    it("4. pendente repetido da mesma sessão é duplicado", () => {
        expect(
            decideCheckoutPaymentWrite(
                state(),
                state({ lastEventAt: later(TEN_SECONDS) })
            )
        ).toEqual({ kind: "skip", reason: "duplicate" });
    });

    it.each(["paid", "failed"] as const)(
        "5. pendente da mesma sessão vai para %s",
        (status) => {
            expect(
                decideCheckoutPaymentWrite(
                    state(),
                    state({ status, lastEventAt: later(ONE_MINUTE) })
                )
            ).toEqual({ kind: "apply" });
        }
    );
});

describe("refusePendingCheckout", () => {
    const NOW = new Date(EVENT_SECONDS * MS + MS_PER_DAY);

    it("recusa com 409 enquanto o pagamento está pendente", async () => {
        const response = refusePendingCheckout(
            { checkoutPayment: state(), subscription: null },
            NOW
        );

        expect(response?.status).toBe(HTTP_STATUS.CONFLICT);
        await expect(response?.json()).resolves.toEqual({
            error: { code: "PAYMENTS_CHECKOUT_PAYMENT_PENDING" },
        });
    });

    it("recusa com assinatura incomplete mesmo sem o evento da sessão", () => {
        const response = refusePendingCheckout(
            {
                subscription: {
                    status: "incomplete",
                } as never,
            },
            NOW
        );

        expect(response?.status).toBe(HTTP_STATUS.CONFLICT);
    });

    it.each([
        ["expirado", state({ expiresAt: new Date(NOW.getTime() - 1) })],
        ["falho", state({ status: "failed" })],
        ["pago", state({ status: "paid" })],
    ])("deixa passar o pagamento %s", (_label, checkoutPayment) => {
        expect(refusePendingCheckout({ checkoutPayment }, NOW)).toBeNull();
    });

    it("deixa passar quem nunca pagou de forma assíncrona", () => {
        expect(refusePendingCheckout({}, NOW)).toBeNull();
    });
});

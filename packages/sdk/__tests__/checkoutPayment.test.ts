import { describe, expect, it } from "vitest";
import {
    isCheckoutPaymentPending,
    isCheckoutPaymentRecentlyFailed,
} from "../src/types/payments/checkout-payment";

const NOW = new Date("2026-11-29T12:00:00.000Z");
const FUTURE = new Date("2026-12-02T12:00:00.000Z");
const PAST = new Date("2026-11-20T12:00:00.000Z");

describe("isCheckoutPaymentPending", () => {
    it.each([
        ["Date futura", FUTURE],
        ["ISO futura", FUTURE.toISOString()],
    ])("pendente com expiresAt em %s segura a conta", (_label, expiresAt) => {
        expect(
            isCheckoutPaymentPending({ status: "pending", expiresAt }, NOW)
        ).toBe(true);
    });

    it.each([
        ["expirado (Date)", { status: "pending", expiresAt: PAST }],
        [
            "expirado (ISO)",
            { status: "pending", expiresAt: PAST.toISOString() },
        ],
        ["sem expiresAt", { status: "pending" }],
        ["expiresAt ilegível", { status: "pending", expiresAt: "ontem" }],
        ["pago", { status: "paid", expiresAt: FUTURE }],
        ["falhou", { status: "failed", expiresAt: FUTURE }],
    ])("não está pendente quando %s", (_label, state) => {
        expect(isCheckoutPaymentPending(state, NOW)).toBe(false);
    });

    it("ausente não está pendente", () => {
        expect(isCheckoutPaymentPending(null, NOW)).toBe(false);
        expect(isCheckoutPaymentPending(undefined, NOW)).toBe(false);
    });
});

describe("isCheckoutPaymentRecentlyFailed", () => {
    it("só avisa a falha enquanto ela é recente", () => {
        expect(
            isCheckoutPaymentRecentlyFailed(
                { status: "failed", expiresAt: FUTURE.toISOString() },
                NOW
            )
        ).toBe(true);
        expect(
            isCheckoutPaymentRecentlyFailed(
                { status: "failed", expiresAt: PAST },
                NOW
            )
        ).toBe(false);
        expect(
            isCheckoutPaymentRecentlyFailed(
                { status: "pending", expiresAt: FUTURE },
                NOW
            )
        ).toBe(false);
    });
});

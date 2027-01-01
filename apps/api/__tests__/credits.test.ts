import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const debit = vi.fn();
const reverseDebit = vi.fn();
const isBillingEnabled = vi.fn();
const logEvent = vi.fn();
const claimLowBalanceNotice = vi.fn();
const emitNotificationQuietly = vi.fn();
const env: { CREDITS_LOW_BALANCE?: string } = {};

vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: { debit, reverseDebit, claimLowBalanceNotice },
}));
vi.mock("@/env", () => ({ env }));
vi.mock("@/(shared)/lib/notifications", () => ({ emitNotificationQuietly }));
vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled }));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent }));

const { chargeCredits, creditChargeOf, insufficientCredits, lowCreditBalance } =
    await import("@/(shared)/lib/credits");

const CHARGE = { amount: 5, reason: "entityCreate" };
const NEGATIVE_COST = -5;
const FRACTIONAL_COST = 2.5;

beforeEach(() => {
    vi.clearAllMocks();
    env.CREDITS_LOW_BALANCE = undefined;
    isBillingEnabled.mockReturnValue(true);
    claimLowBalanceNotice.mockResolvedValue(true);
    debit.mockResolvedValue({ ok: true, entryId: "entry-1", balance: 95 });
    reverseDebit.mockResolvedValue("reversed");
});

describe("creditChargeOf", () => {
    it("cobra o custo declarado com a cobrança ligada", () => {
        expect(creditChargeOf(CHARGE.amount, "entityCreate")).toEqual(CHARGE);
    });

    it("não cobra com a cobrança desligada, nem sem custo", () => {
        isBillingEnabled.mockReturnValue(false);
        expect(creditChargeOf(CHARGE.amount, "entityCreate")).toBeNull();
        isBillingEnabled.mockReturnValue(true);
        expect(creditChargeOf(null, "entityCreate")).toBeNull();
    });

    it.each([
        0,
        NEGATIVE_COST,
        FRACTIONAL_COST,
        Number.NaN,
        Number.POSITIVE_INFINITY,
    ])("não cobra custo que não é inteiro positivo (%s)", (amount) => {
        expect(creditChargeOf(amount, "entityCreate")).toBeNull();
    });
});

describe("chargeCredits", () => {
    it("sem cobrança executa a ação sem tocar no saldo", async () => {
        const action = vi.fn().mockResolvedValue("done");

        await expect(chargeCredits("user-1", null, action)).resolves.toEqual({
            ok: true,
            value: "done",
        });
        expect(debit).not.toHaveBeenCalled();
    });

    it("saldo insuficiente não executa a ação", async () => {
        debit.mockResolvedValue({ ok: false, balance: 2 });
        const action = vi.fn();

        await expect(chargeCredits("user-1", CHARGE, action)).resolves.toEqual({
            ok: false,
        });
        expect(action).not.toHaveBeenCalled();
        expect(debit).toHaveBeenCalledWith({ userId: "user-1", ...CHARGE });
    });

    it("ação concluída mantém o débito", async () => {
        const result = await chargeCredits("user-1", CHARGE, async () => "ok");

        expect(result).toEqual({ ok: true, value: "ok" });
        expect(reverseDebit).not.toHaveBeenCalled();
    });

    it("ação que responde null devolve o débito", async () => {
        const result = await chargeCredits("user-1", CHARGE, async () => null);

        expect(result).toEqual({ ok: true, value: null });
        expect(reverseDebit).toHaveBeenCalledWith("entry-1");
    });

    it("ação que lança devolve o débito e relança", async () => {
        const failure = new Error("provider down");

        await expect(
            chargeCredits("user-1", CHARGE, () => Promise.reject(failure))
        ).rejects.toBe(failure);
        expect(reverseDebit).toHaveBeenCalledWith("entry-1");
        expect(logEvent).not.toHaveBeenCalled();
    });

    it("devolução que falha vai ao log e o erro original da ação é relançado", async () => {
        const failure = new Error("provider down");
        reverseDebit.mockRejectedValue(new Error("firestore unavailable"));

        await expect(
            chargeCredits("user-1", CHARGE, () => Promise.reject(failure))
        ).rejects.toBe(failure);
        expect(logEvent).toHaveBeenCalledWith(
            "payments",
            "credit-reversal-failed",
            { entryId: "entry-1" }
        );
    });
});

describe("insufficientCredits", () => {
    it("responde 402 com o código traduzível", async () => {
        const response = insufficientCredits();

        expect(response.status).toBe(HTTP_STATUS.PAYMENT_REQUIRED);
        await expect(response.json()).resolves.toEqual({
            error: { code: "CREDITS_INSUFFICIENT" },
        });
    });
});

describe("low credit balance", () => {
    const done = async () => "ok";

    beforeEach(() => {
        env.CREDITS_LOW_BALANCE = "10";
        debit.mockResolvedValue({ ok: true, entryId: "entry-1", balance: 7 });
    });

    it("notifies once the action counted", async () => {
        await chargeCredits("user-1", CHARGE, done);

        expect(claimLowBalanceNotice).toHaveBeenCalledWith("user-1", 10);
        expect(emitNotificationQuietly).toHaveBeenCalledWith({
            userId: "user-1",
            type: "creditBalanceLow",
            params: {},
        });
    });

    it("stays quiet when the balance is exactly the minimum", async () => {
        debit.mockResolvedValue({ ok: true, entryId: "entry-1", balance: 10 });

        await chargeCredits("user-1", CHARGE, done);

        expect(claimLowBalanceNotice).not.toHaveBeenCalled();
    });

    it("stays quiet when someone was already told", async () => {
        claimLowBalanceNotice.mockResolvedValue(false);

        await chargeCredits("user-1", CHARGE, done);

        expect(emitNotificationQuietly).not.toHaveBeenCalled();
    });

    it("stays quiet for a debit that was given back", async () => {
        await chargeCredits("user-1", CHARGE, async () => null);
        await expect(
            chargeCredits("user-1", CHARGE, () =>
                Promise.reject(new Error("provider"))
            )
        ).rejects.toThrow("provider");

        expect(claimLowBalanceNotice).not.toHaveBeenCalled();
    });

    it("keeps the debit when the notice cannot be claimed", async () => {
        claimLowBalanceNotice.mockRejectedValue(new TypeError("path/secret"));

        await expect(chargeCredits("user-1", CHARGE, done)).resolves.toEqual({
            ok: true,
            value: "ok",
        });
        expect(reverseDebit).not.toHaveBeenCalled();
        expect(logEvent).toHaveBeenCalledWith(
            "payments",
            "low-balance-claim-failed",
            { reason: "TypeError" }
        );
    });

    it.each([undefined, "", "0", "-1", "2.5", "abc"])(
        "is off when the minimum is %j",
        async (raw) => {
            env.CREDITS_LOW_BALANCE = raw;

            await chargeCredits("user-1", CHARGE, done);

            expect(lowCreditBalance()).toBeNull();
            expect(claimLowBalanceNotice).not.toHaveBeenCalled();
        }
    );

    it("is off with billing off", () => {
        isBillingEnabled.mockReturnValue(false);

        expect(lowCreditBalance()).toBeNull();
    });
});

import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const debit = vi.fn();
const reverseDebit = vi.fn();
const isBillingEnabled = vi.fn();
const logEvent = vi.fn();

vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: { debit, reverseDebit },
}));
vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled }));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent }));

const { chargeCredits, creditChargeOf, insufficientCredits } = await import(
    "@/(shared)/lib/credits"
);

const CHARGE = { amount: 5, reason: "entityCreate" };
const NEGATIVE_COST = -5;
const FRACTIONAL_COST = 2.5;

beforeEach(() => {
    vi.clearAllMocks();
    isBillingEnabled.mockReturnValue(true);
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

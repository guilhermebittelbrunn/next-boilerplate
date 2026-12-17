import { CREDITS_INSUFFICIENT } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { creditRepository } from "../repositories/credit.repository";
import { isBillingEnabled } from "./billing";

export type CreditCharge = { amount: number; reason: string };

export type CreditChargeResult<T> =
    | { ok: true; value: T | null }
    | { ok: false };

/** `null` when nothing is charged: billing is off, or the action declares no cost. */
export function creditChargeOf(
    amount: number | null,
    reason: string
): CreditCharge | null {
    const chargeable =
        amount !== null && Number.isInteger(amount) && amount > 0;
    return chargeable && isBillingEnabled() ? { amount, reason } : null;
}

export function insufficientCredits(): Response {
    return Response.json(
        { error: { code: CREDITS_INSUFFICIENT } },
        { status: HTTP_STATUS.PAYMENT_REQUIRED }
    );
}

/**
 * Debits before the action and gives the credits back when it throws or answers `null`
 * (it did not happen). An action that calls a paid provider cannot sit inside a Firestore
 * transaction, so the credits are reserved first and never spent beyond the balance.
 */
export async function chargeCredits<T>(
    userId: string,
    charge: CreditCharge | null,
    action: () => Promise<T | null>
): Promise<CreditChargeResult<T>> {
    if (!charge) {
        return { ok: true, value: await action() };
    }

    const debited = await creditRepository.debit({ userId, ...charge });
    if (!debited.ok) {
        return { ok: false };
    }

    try {
        const value = await action();
        if (value === null) {
            await creditRepository.reverseDebit(debited.entryId);
        }
        return { ok: true, value };
    } catch (error) {
        await creditRepository.reverseDebit(debited.entryId).catch(() => {
            logEvent("payments", "credit-reversal-failed", {
                entryId: debited.entryId,
            });
        });
        throw error;
    }
}

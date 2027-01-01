import { CREDITS_INSUFFICIENT } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";
import { creditRepository } from "../repositories/credit.repository";
import { isBillingEnabled } from "./billing";
import { emitNotificationQuietly } from "./notifications";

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

/** `null` when billing is off or the product declares no minimum. */
export function lowCreditBalance(): number | null {
    const parsed = Number(env.CREDITS_LOW_BALANCE);
    const declared = Number.isInteger(parsed) && parsed > 0;
    return declared && isBillingEnabled() ? parsed : null;
}

/**
 * Call after a debit that counted has committed. Never throws: inside `chargeCredits` an
 * error would give back credits for an action that did happen. `balance` only spares the
 * read when it is already known to be enough.
 */
export async function notifyLowCreditsQuietly(
    userId: string,
    balance?: number
): Promise<void> {
    const minimum = lowCreditBalance();
    if (minimum === null || (balance !== undefined && balance >= minimum)) {
        return;
    }
    let claimed = false;
    try {
        claimed = await creditRepository.claimLowBalanceNotice(userId, minimum);
    } catch (error) {
        // Only the error name: a Firestore message echoes document paths and payloads.
        logEvent("payments", "low-balance-claim-failed", {
            reason: error instanceof Error ? error.name : "unknown",
        });
    }
    if (claimed) {
        await emitNotificationQuietly({
            userId,
            type: "creditBalanceLow",
            params: {},
        });
    }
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
        } else {
            await notifyLowCreditsQuietly(userId, debited.balance);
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

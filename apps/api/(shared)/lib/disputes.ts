import type { Stripe } from "@repo/payments";
import type { NotificationType } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { purchaseRepository } from "../repositories/purchase.repository";
import { userRepository } from "../repositories/user.repository";
import { idOf } from "./billing-sync";
import {
    type DisputeNotice,
    type DisputeSnapshot,
    disputePhaseOf,
} from "./dispute-state";
import { emitNotification } from "./notifications";

const MS_PER_SECOND = 1000;

const NOTIFICATION_TYPE = {
    dispute: "paymentDisputeOpened",
    inquiry: "paymentInquiryOpened",
} as const satisfies Record<DisputeNotice, NotificationType>;

function toDisputeSnapshot(
    dispute: Stripe.Dispute,
    eventSeconds: number
): DisputeSnapshot | null {
    const paymentIntentId = idOf(dispute.payment_intent);
    const paymentId = paymentIntentId ?? idOf(dispute.charge);
    if (!paymentId) {
        return null;
    }
    const dueBy = dispute.evidence_details?.due_by;
    return {
        id: dispute.id,
        paymentId,
        paymentIntentId,
        status: dispute.status,
        amount: dispute.amount,
        currency: dispute.currency,
        respondBy:
            dueBy && disputePhaseOf(dispute.status) !== "lost"
                ? new Date(dueBy * MS_PER_SECOND).toISOString()
                : null,
        livemode: dispute.livemode,
        eventAt: new Date(eventSeconds * MS_PER_SECOND),
    };
}

/**
 * Throws when any admin was left out, so the event is delivered again. The dedupe key keeps
 * the ones already told from hearing it twice.
 */
async function notifyAdmins(
    notice: DisputeNotice,
    dispute: DisputeSnapshot
): Promise<void> {
    const adminIds = await userRepository.listActiveAdminIds();
    const sent = await Promise.allSettled(
        adminIds.map((userId) =>
            emitNotification({
                userId,
                type: NOTIFICATION_TYPE[notice],
                params: {
                    amount: dispute.amount,
                    currency: dispute.currency,
                    respondBy: dispute.respondBy,
                    paymentId: dispute.paymentId,
                    livemode: dispute.livemode,
                },
                dedupeKey: `${dispute.id}_${userId}`,
            })
        )
    );
    if (sent.some((result) => result.status === "rejected")) {
        throw new Error("Dispute notice not stored for every admin");
    }
}

/** Decides from the status in the payload; the provider is not asked again. */
export async function reconcileDispute(
    event: Stripe.Event,
    dispute: Stripe.Dispute,
    requestId: string | null
): Promise<void> {
    const snapshot = toDisputeSnapshot(dispute, event.created);
    if (!snapshot) {
        logEvent("payments", "webhook-dispute-without-payment", {
            eventType: event.type,
            requestId,
        });
        return;
    }

    const { purchase, notice } =
        await purchaseRepository.applyDispute(snapshot);
    logEvent("payments", "webhook-dispute-reconciled", {
        eventType: event.type,
        status: snapshot.status,
        result: purchase,
        requestId,
    });

    if (!notice) {
        return;
    }
    await notifyAdmins(notice, snapshot);
    await purchaseRepository.markDisputeNoticed(
        snapshot.paymentId,
        snapshot.id,
        notice
    );
}

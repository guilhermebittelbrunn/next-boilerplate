export type DisputeNotice = "inquiry" | "dispute";
export type DisputePhase = "inquiry" | "open" | "lost" | "settled";

export type DisputeSnapshot = {
    id: string;
    /** `payment_intent`, or the charge id when there is none. */
    paymentId: string;
    paymentIntentId: string | null;
    status: string;
    amount: number;
    currency: string;
    respondBy: string | null;
    livemode: boolean;
    eventAt: Date;
};

export type StoredDispute = {
    status: string;
    eventAt: Date;
    noticedAs: DisputeNotice | null;
};

/** Every dispute of one payment, by dispute id. */
export type StoredDisputes = Record<string, StoredDispute>;

const FINAL_STATUSES = ["won", "lost", "warning_closed", "prevented"];

/**
 * Compares text because the provider has statuses its SDK types do not list; an unknown one
 * counts as open.
 */
export function disputePhaseOf(status: string): DisputePhase {
    if (status === "lost") {
        return "lost";
    }
    if (FINAL_STATUSES.includes(status)) {
        return "settled";
    }
    return status.startsWith("warning_") ? "inquiry" : "open";
}

/**
 * Events arrive in any order, so the newest one wins. Two in the same second cannot take a
 * final status back. An identical event applies again: it is the retry of a failed notice.
 */
export function decideDisputeWrite(
    stored: StoredDispute | undefined,
    next: { status: string; eventAt: Date }
): "apply" | "skip" {
    if (!stored) {
        return "apply";
    }
    const drift = next.eventAt.getTime() - stored.eventAt.getTime();
    if (drift !== 0) {
        return drift > 0 ? "apply" : "skip";
    }
    return FINAL_STATUSES.includes(stored.status) &&
        !FINAL_STATUSES.includes(next.status)
        ? "skip"
        : "apply";
}

/** What the disputes of one payment make of a purchase that was paid. */
export function disputedStatusOf(
    disputes: StoredDisputes
): "paid" | "disputed" | "refunded" {
    const phases = Object.values(disputes).map((dispute) =>
        disputePhaseOf(dispute.status)
    );
    if (phases.includes("lost")) {
        return "refunded";
    }
    return phases.includes("open") ? "disputed" : "paid";
}

/** One notice per phase: an inquiry that turns into a dispute is announced again. */
export function dueNoticeOf(dispute: StoredDispute): DisputeNotice | null {
    const phase = disputePhaseOf(dispute.status);
    if (phase === "settled") {
        return null;
    }
    if (phase === "inquiry") {
        return dispute.noticedAs ? null : "inquiry";
    }
    return dispute.noticedAs === "dispute" ? null : "dispute";
}

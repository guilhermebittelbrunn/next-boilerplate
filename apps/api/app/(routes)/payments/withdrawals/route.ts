import { getStripe } from "@repo/payments";
import { JobType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { isSellingEnabled } from "@/(shared)/lib/billing";
import { jobQueue } from "@/(shared)/lib/jobs/queue";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { scheduleWithdrawalConfirmation } from "@/(shared)/lib/withdrawal-email";
import {
    toWithdrawalDTO,
    type WithdrawalRefusal,
} from "@/(shared)/lib/withdrawal-state";
import {
    type AcceptOutcome,
    acceptWithdrawal,
    completeWithdrawal,
    listWithdrawals,
} from "@/(shared)/lib/withdrawals";
import { withdrawalRepository } from "@/(shared)/repositories/withdrawal.repository";
import { parseRequestWithdrawal } from "@/(shared)/validation/payments.schema";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

const REFUSALS: Record<WithdrawalRefusal, [code: string, status: number]> = {
    notFound: ["PAYMENTS_WITHDRAWAL_NOT_FOUND", HTTP_STATUS.NOT_FOUND],
    expired: ["PAYMENTS_WITHDRAWAL_EXPIRED", HTTP_STATUS.CONFLICT],
    creditsSpent: ["PAYMENTS_WITHDRAWAL_CREDITS_SPENT", HTTP_STATUS.CONFLICT],
    unavailable: ["PAYMENTS_WITHDRAWAL_UNAVAILABLE", HTTP_STATUS.CONFLICT],
};

/** The request already stands, so a failure here is left to the queue or to a retry. */
async function advanceWithdrawal(
    outcome: Exclude<AcceptOutcome, { kind: "refused" }>,
    uid: string,
    requestId: string | null
): Promise<void> {
    const { id } = outcome.withdrawal;
    // A job waiting for its next attempt is not due, so a retry by hand runs directly.
    if (outcome.kind === "accepted") {
        const jobId = await jobQueue.enqueue({
            type: JobType.PURCHASE_WITHDRAWAL,
            payload: { withdrawalId: id },
            subjectId: uid,
            requestId,
            dedupeKey: id,
        });
        if (jobId) {
            await jobQueue.run(jobId);
            return;
        }
    }
    try {
        await completeWithdrawal(id, requestId);
    } catch {
        // Already reported, and the stored `requested` status is what the answer shows.
    }
}

export const GET = requireCommonPanelApi(async (req, ctx) =>
    Response.json({
        data: await listWithdrawals(ctx.subjectProfile, requestIdFrom(req)),
    })
);

/** The body only names the target: the amount and the dates come from the records. */
export const POST = requireCommonPanelApi(async (req, ctx) => {
    const stripe = getStripe();
    if (!(stripe && isSellingEnabled())) {
        return refuse(
            "PAYMENTS_NOT_CONFIGURED",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseRequestWithdrawal(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const profile = ctx.subjectProfile;
    const requestId = requestIdFrom(req);
    try {
        const outcome = await acceptWithdrawal(
            stripe,
            profile,
            parsed.value.targetId,
            new Date()
        );
        if (outcome.kind === "refused") {
            return refuse(...REFUSALS[outcome.reason]);
        }
        if (outcome.kind === "accepted") {
            scheduleWithdrawalConfirmation({
                to: ctx.user.email,
                name: ctx.user.displayName,
                profile,
                withdrawal: outcome.withdrawal,
                requestId,
            });
        }
        await advanceWithdrawal(outcome, profile.reference_id, requestId);
        const current = await withdrawalRepository
            .find(outcome.withdrawal.id)
            .catch(() => null);
        return Response.json({
            data: toWithdrawalDTO(current ?? outcome.withdrawal),
        });
    } catch {
        logEvent("payments", "withdrawal-failed", { requestId });
        return refuse(
            "PAYMENTS_PROVIDER_UNAVAILABLE",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }
});

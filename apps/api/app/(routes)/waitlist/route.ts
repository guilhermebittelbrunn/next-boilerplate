import { resolveLocale } from "@repo/internationalization/utils";
import { AuditAction, AuditTargetType, JobType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { after } from "next/server";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import { jobQueue } from "@/(shared)/lib/jobs/queue";
import { toLaunchNoticeDTO } from "@/(shared)/lib/launch-notice";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    isWaitlistEnabled,
    normalizeWaitlistEmail,
    WAITLIST_CONSENT_VERSION,
    waitlistEntryId,
} from "@/(shared)/lib/waitlist";
import { waitlistConfirmationJob } from "@/(shared)/lib/waitlist-confirmation";
import { jobRepository } from "@/(shared)/repositories/job.repository";
import { waitlistEntryRepository } from "@/(shared)/repositories/waitlist-entry.repository";
import { waitlistLaunchNoticeRepository } from "@/(shared)/repositories/waitlist-launch-notice.repository";
import { parseJoinWaitlist } from "@/(shared)/validation/waitlist.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

export const maxDuration = 60;

const waitlistUnavailable = () =>
    Response.json(
        { error: { code: "WAITLIST_UNAVAILABLE" } },
        { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
    );

/**
 * The same status and body for a new address, a repeated one and a bot, so the answer
 * never tells whether an address was already on the list.
 */
const joined = () => Response.json({ data: { joined: true } });

export async function POST(req: Request) {
    if (!isWaitlistEnabled()) {
        return waitlistUnavailable();
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseJoinWaitlist(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const { email, source, locale, website, signupOrigin } = parsed.value;
    if (website) {
        return joined();
    }

    const normalizedEmail = normalizeWaitlistEmail(email);
    const id = waitlistEntryId(normalizedEmail);

    const { outcome, jobId } = await waitlistEntryRepository.join(
        {
            id,
            email: normalizedEmail,
            locale: resolveLocale(locale),
            source,
            consentVersion: WAITLIST_CONSENT_VERSION,
            ...(signupOrigin ? { signupOrigin } : {}),
        },
        waitlistConfirmationJob(id, requestIdFrom(req))
    );

    // Sent after the response: the provider round trip only happens for a new address,
    // and paying it before answering would reveal the difference through timing.
    if (outcome === "joined" && jobId) {
        after(() => jobQueue.run(jobId));
    }

    return joined();
}

const deletionRefused = () =>
    Response.json(
        { error: { code: "WAITLIST_LAUNCH_NOTICE_IN_PROGRESS" } },
        { status: HTTP_STATUS.CONFLICT }
    );

/** Removes the whole list, and refuses while someone is still owed the launch notice. */
export const DELETE = requireAdminApi(async (req, ctx) => {
    const now = new Date();
    const [{ total }, handled, record] = await Promise.all([
        waitlistEntryRepository.summary(),
        waitlistEntryRepository.countLaunchNoticeHandled(),
        waitlistLaunchNoticeRepository.find(),
    ]);
    const notice = toLaunchNoticeDTO(record, { total, handled }, now);
    if (
        notice.status === "sending" ||
        !(await waitlistLaunchNoticeRepository.startDeletion(now))
    ) {
        return deletionRefused();
    }

    await recordAuditEvent({
        action: AuditAction.WAITLIST_DELETE,
        actorUserId: ctx.actorProfile.id,
        actorUid: ctx.user.uid,
        actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
        targetType: AuditTargetType.WAITLIST,
        targetUserId: null,
        targetLabel: null,
        requestId: requestIdFrom(req),
    });

    try {
        await waitlistEntryRepository.purgeEntries();
        // A confirmation job names the entry by the hash of its address.
        await jobRepository.purgeByType(JobType.WAITLIST_CONFIRMATION);
        await waitlistLaunchNoticeRepository.finishDeletion(new Date());
    } catch {
        logEvent("email", "waitlist-delete-incomplete");
        return Response.json(
            { error: { code: "WAITLIST_DELETE_INCOMPLETE" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }

    return new Response(null, { status: 204 });
});

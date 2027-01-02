import { sendEmail } from "@repo/email";
import { actionLinkEmail } from "@repo/email/templates/action-link";
import type { Locale } from "@repo/internationalization/utils";
import { logEvent } from "@repo/shared/utils/helpers/log";
import {
    type AuthEmailKind,
    authEmailSendRepository,
} from "../repositories/auth-email-send.repository";
import { mintAuthActionLink } from "./auth-action-links";
import type { SendRefusal } from "./send-limits";

const EMAIL_ACTION_BY_KIND = {
    "reset-password": "resetPassword",
    "sign-in": "confirmAccess",
    "verify-email": "verifyEmail",
} as const;

type AuthActionEmailInput = {
    kind: AuthEmailKind;
    uid: string;
    email: string;
    name: string;
    locale: Locale;
    requestId: string | null;
};

export type AuthActionEmailDelivery =
    | { status: "sent" }
    | { status: "send-failed" }
    | SendRefusal;

async function mintAndSend({
    kind,
    email,
    name,
    locale,
}: AuthActionEmailInput): Promise<boolean> {
    const url = await mintAuthActionLink(kind, email, locale);
    if (!url) {
        return false;
    }

    const result = await sendEmail({
        template: actionLinkEmail,
        to: email,
        locale,
        data: { name, url, action: EMAIL_ACTION_BY_KIND[kind] },
    });
    return result.sent;
}

/**
 * Counts the send before minting the link, so a request over the ceiling costs neither a
 * link nor an email. A send that cannot be counted does not happen.
 */
export async function sendAuthActionEmail(
    input: AuthActionEmailInput
): Promise<AuthActionEmailDelivery> {
    const { kind, uid, requestId } = input;
    const now = new Date();

    const reservation = await authEmailSendRepository.reserve({
        uid,
        kind,
        now,
    });
    if (reservation.status !== "reserved") {
        logEvent("auth-action-link", "capped", {
            kind,
            reason: reservation.status,
            requestId,
        });
        return reservation;
    }

    let sent = false;
    try {
        sent = await mintAndSend(input);
    } finally {
        if (!sent) {
            await authEmailSendRepository
                .releaseInterval({ uid, kind, reservedAt: now })
                .catch(() =>
                    logEvent("auth-action-link", "interval-release-failed", {
                        kind,
                        requestId,
                    })
                );
        }
    }
    return { status: sent ? "sent" : "send-failed" };
}

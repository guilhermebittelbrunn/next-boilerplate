import { getAuthInstance } from "@repo/auth/server";
import { sendEmail } from "@repo/email";
import { isEmailEnabled } from "@repo/email/enabled";
import {
    type SecurityAlertEvent,
    securityAlertEmail,
} from "@repo/email/templates/security-alert";
import type { Locale } from "@repo/internationalization/utils";
import { type UserDTO, UserType } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { after } from "next/server";
import { env } from "@/env";
import { userRepository } from "../repositories/user.repository";
import { lifecycleEmailLocale } from "./lifecycle-emails";

export type SecurityAlertInput = {
    /** Null when only the address is known; the account is then looked up by it. */
    uid: string | null;
    to: string | null | undefined;
    name: string | null | undefined;
    event: SecurityAlertEvent;
    occurredAt?: Date;
    /** Read after the response when the caller has not loaded it. */
    profile?: UserDTO | null;
    requestId: string | null;
};

async function accountOf(
    to: string
): Promise<{ uid: string; name: string | undefined } | null> {
    try {
        const user = await getAuthInstance().getUserByEmail(to);
        return { uid: user.uid, name: user.displayName };
    } catch {
        return null;
    }
}

function profileOf(uid: string): Promise<UserDTO | null> {
    return userRepository.findByReferenceId(uid).catch(() => null);
}

function linksFor(locale: Locale, profile: UserDTO | null) {
    if (!env.NEXT_PUBLIC_APP_URL) {
        return {};
    }
    const base = `${env.NEXT_PUBLIC_APP_URL}/${locale}`;
    const panel = profile?.type === UserType.ADMIN ? "/admin" : "";
    return {
        accountUrl: `${base}${panel}/account?tab=security`,
        resetPasswordUrl: `${base}/forgot-password`,
    };
}

/** Never throws: the change it reports has already happened. */
export async function deliverSecurityAlert(
    input: SecurityAlertInput
): Promise<void> {
    const { to } = input;
    if (!to) {
        return;
    }
    try {
        const account = input.uid ? null : await accountOf(to);
        const uid = input.uid ?? account?.uid;
        const profile = input.profile ?? (uid ? await profileOf(uid) : null);
        const locale = lifecycleEmailLocale(profile ?? {});

        await sendEmail({
            template: securityAlertEmail,
            to,
            locale,
            data: {
                name: input.name || account?.name || to,
                event: input.event,
                occurredAt: (input.occurredAt ?? new Date()).toISOString(),
                ...linksFor(locale, profile),
            },
        });
    } catch {
        logEvent("email", "security-alert-failed", {
            requestId: input.requestId,
            kind: input.event.kind,
        });
    }
}

/** Sends once the response is out, so the provider never delays or fails the operation. */
export function scheduleSecurityAlert(input: SecurityAlertInput): void {
    if (!(isEmailEnabled() && input.to)) {
        return;
    }
    const occurredAt = input.occurredAt ?? new Date();
    after(() => deliverSecurityAlert({ ...input, occurredAt }));
}

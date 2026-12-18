import { getAuthInstance } from "@repo/auth/server";
import { isEmailEnabled, sendEmail } from "@repo/email";
import { reengagementEmail } from "@repo/email/templates/reengagement";
import { welcomeEmail } from "@repo/email/templates/welcome";
import type { Locale } from "@repo/internationalization/utils";
import { commonHomeSuffix } from "@repo/next-config/app-layout";
import { type UserDTO, UserType } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";
import { emailUnsubscribeTokenRepository } from "../repositories/email-unsubscribe-token.repository";
import { userRepository } from "../repositories/user.repository";
import {
    isReengagementDue,
    lifecycleEmailLocale,
    REENGAGEMENT_MAX_SENDS_PER_RUN,
    REENGAGEMENT_SCAN_PAGE,
    reengagementWindow,
    resolveReengagementConfig,
} from "./lifecycle-emails";

const appLink = (locale: Locale): string | undefined =>
    env.NEXT_PUBLIC_APP_URL
        ? `${env.NEXT_PUBLIC_APP_URL}/${locale}${commonHomeSuffix()}`
        : undefined;

const unsubscribeLink = (token: string, locale: Locale): string =>
    `${env.NEXT_PUBLIC_WEB_URL}/${locale}/email-preferences/unsubscribe?token=${encodeURIComponent(token)}`;

async function sendWelcome(uid: string): Promise<void> {
    const authUser = await getAuthInstance().getUser(uid);
    if (!(authUser.email && authUser.emailVerified)) {
        return;
    }

    const profile = await userRepository.findByReferenceId(uid);
    if (
        !profile ||
        profile.type !== UserType.COMMON ||
        profile.lifecycleEmails?.welcome !== "pending"
    ) {
        return;
    }

    if (!(await userRepository.claimWelcomeEmail(profile.id))) {
        return;
    }

    const locale = lifecycleEmailLocale(profile);
    const result = await sendEmail({
        template: welcomeEmail,
        to: authUser.email,
        locale,
        data: {
            name: authUser.displayName ?? authUser.email,
            url: appLink(locale),
        },
    });

    if (!result.sent) {
        await userRepository.releaseWelcomeEmail(profile.id);
        throw new Error("welcome-send-failed");
    }
}

/**
 * Never throws: the account is already confirmed, and a missed email must not undo it.
 * Only self sign-ups carry the "pending" marker, so accounts the admin creates never get it.
 */
export async function deliverWelcomeEmailOnce(input: {
    uid: string;
    requestId: string | null;
}): Promise<void> {
    if (!isEmailEnabled()) {
        return;
    }
    try {
        await sendWelcome(input.uid);
    } catch {
        logEvent("email", "welcome-failed", { requestId: input.requestId });
    }
}

export type ReengagementRunSummary = {
    scanned: number;
    sent: number;
    failed: number;
    skipped: number;
};

type AuthAccount = {
    email?: string;
    emailVerified: boolean;
    disabled: boolean;
    displayName?: string;
};

async function resolveAccounts(
    profiles: UserDTO[]
): Promise<Map<string, AuthAccount>> {
    if (profiles.length === 0) {
        return new Map();
    }
    const { users } = await getAuthInstance().getUsers(
        profiles.map((profile) => ({ uid: profile.reference_id }))
    );
    return new Map(users.map((user) => [user.uid, user]));
}

async function sendReminder(
    profile: UserDTO,
    account: AuthAccount & { email: string },
    token: string
): Promise<boolean> {
    const locale = lifecycleEmailLocale(profile);
    const result = await sendEmail({
        template: reengagementEmail,
        to: account.email,
        locale,
        data: {
            name: account.displayName ?? account.email,
            appUrl: appLink(locale) ?? "",
            unsubscribeUrl: unsubscribeLink(token, locale),
        },
    });
    return result.sent;
}

/**
 * A failed send gives the claim back, so the next run can retry, and deletes the token it
 * issued: no email carries it.
 */
async function remind(
    profile: UserDTO,
    account: AuthAccount & { email: string },
    now: Date
): Promise<"sent" | "failed" | "skipped"> {
    const claim = await userRepository.claimReengagementEmail(
        profile.id,
        now,
        isReengagementDue
    );
    if (!claim) {
        return "skipped";
    }

    const token = await emailUnsubscribeTokenRepository
        .issue(profile.id)
        .catch(() => null);
    const sent = token
        ? await sendReminder(profile, account, token).catch(() => false)
        : false;
    if (sent) {
        return "sent";
    }

    if (token) {
        await emailUnsubscribeTokenRepository
            .revoke(token)
            .catch(() => logEvent("email", "unsubscribe-token-revoke-failed"));
    }
    await userRepository
        .releaseReengagementEmail(profile.id, claim.previous)
        .catch(() => logEvent("email", "reengagement-release-failed"));
    return "failed";
}

const canReceive = (
    account: AuthAccount | undefined
): account is AuthAccount & { email: string } =>
    Boolean(account?.email && account.emailVerified && !account.disabled);

const attempts = (summary: ReengagementRunSummary): number =>
    summary.sent + summary.failed;

/** Mutates `summary` so the per-run cap holds across pages. */
async function remindPage(
    page: UserDTO[],
    now: Date,
    summary: ReengagementRunSummary
): Promise<void> {
    const due = page.filter(
        (profile) =>
            profile.type === UserType.COMMON && isReengagementDue(profile)
    );
    summary.skipped += page.length - due.length;
    const accounts = await resolveAccounts(due);

    for (const profile of due) {
        if (attempts(summary) >= REENGAGEMENT_MAX_SENDS_PER_RUN) {
            return;
        }
        const account = accounts.get(profile.reference_id);
        const outcome = canReceive(account)
            ? await remind(profile, account, now)
            : "skipped";
        summary[outcome] += 1;
    }
}

/**
 * One run of the daily job. A single failed send is counted, never thrown, so one bad
 * address does not stop the rest of the run.
 */
export async function runReengagementJob(
    now: Date
): Promise<ReengagementRunSummary> {
    const { inactiveDays } = resolveReengagementConfig();
    const window = reengagementWindow(now, inactiveDays);
    const summary: ReengagementRunSummary = {
        scanned: 0,
        sent: 0,
        failed: 0,
        skipped: 0,
    };
    let cursor: UserDTO | null = null;

    while (attempts(summary) < REENGAGEMENT_MAX_SENDS_PER_RUN) {
        const page: UserDTO[] = await userRepository.listReengagementCandidates(
            {
                ...window,
                startAfterId: cursor?.id ?? null,
                startAfterAccess: (cursor?.lastAccessAt as Date | null) ?? null,
                limit: REENGAGEMENT_SCAN_PAGE,
            }
        );
        if (page.length === 0) {
            break;
        }
        summary.scanned += page.length;
        await remindPage(page, now, summary);

        if (page.length < REENGAGEMENT_SCAN_PAGE) {
            break;
        }
        cursor = page.at(-1) ?? null;
    }

    return summary;
}

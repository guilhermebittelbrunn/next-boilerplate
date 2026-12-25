import { createHash } from "node:crypto";
import { getAuthInstance } from "@repo/auth/server";
import { sendEmail } from "@repo/email";
import { welcomeEmail } from "@repo/email/templates/welcome";
import { type JobType, UserType } from "@repo/sdk/src/types";
import { userRepository } from "../repositories/user.repository";
import { sendOutcome } from "./jobs/policy";
import type { JobHandler } from "./jobs/types";
import { appLink } from "./lifecycle-email-delivery";
import { lifecycleEmailLocale } from "./lifecycle-emails";

async function findAuthAccount(uid: string) {
    try {
        return await getAuthInstance().getUser(uid);
    } catch (error) {
        if ((error as { code?: unknown }).code === "auth/user-not-found") {
            return null;
        }
        throw error;
    }
}

/**
 * The key covers the content because the provider refuses a key reused with another
 * payload: a name or language changed between two attempts has to get a new one.
 */
const idempotencyKeyFor = (profileId: string, content: unknown[]): string =>
    `welcome/${profileId}/${createHash("sha256").update(JSON.stringify(content)).digest("hex")}`;

/**
 * Marked as sent only after the provider accepted it, so a worker that dies in between
 * repeats the send instead of losing the email. Only self sign-ups carry "pending", so
 * accounts the admin creates never get it.
 */
export const runWelcomeEmail: JobHandler<JobType.WELCOME_EMAIL> = async ({
    uid,
}) => {
    const authUser = await findAuthAccount(uid);
    if (!(authUser?.email && authUser.emailVerified)) {
        return { kind: "obsolete" };
    }

    const profile = await userRepository.findByReferenceId(uid);
    if (
        !profile ||
        profile.type !== UserType.COMMON ||
        profile.lifecycleEmails?.welcome !== "pending"
    ) {
        return { kind: "obsolete" };
    }

    const locale = lifecycleEmailLocale(profile);
    const name = authUser.displayName ?? authUser.email;
    const url = appLink(locale);
    const result = await sendEmail({
        template: welcomeEmail,
        to: authUser.email,
        locale,
        data: { name, url },
        idempotencyKey: idempotencyKeyFor(profile.id, [
            authUser.email,
            locale,
            name,
            url,
        ]),
    });

    if (result.sent) {
        await userRepository.markWelcomeSent(profile.id);
    }
    return sendOutcome(result);
};

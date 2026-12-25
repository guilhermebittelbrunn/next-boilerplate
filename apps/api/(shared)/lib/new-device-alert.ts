import { getAuthInstance } from "@repo/auth/server";
import { isEmailEnabled } from "@repo/email/enabled";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { after } from "next/server";
import type { SessionRecord } from "../mappers/session.mapper";
import { sessionRepository } from "../repositories/session.repository";
import { userRepository } from "../repositories/user.repository";
import { requiresEmailCodeVerification } from "./email-verification-code";
import { deliverSecurityAlert } from "./security-alerts";
import type { DeviceDescription } from "./user-agent";

const MS_PER_SECOND = 1000;

export type NewDeviceCheckInput = {
    uid: string;
    sessionKey: string;
    device: DeviceDescription;
    requestId: string | null;
};

/**
 * A session still waiting for its own check, or for the second factor, has not been shown
 * to reach the account, so it cannot make its device a known one.
 */
function reachedAccount(session: SessionRecord): boolean {
    if (session.newDeviceCheckedAt !== null) {
        return true;
    }
    const owesSecondFactor =
        session.secondFactorRequired && session.secondFactorVerifiedAt === null;
    return !(session.newDeviceCheckRequired || owesSecondFactor);
}

/** False with nothing to compare against: the first sign-in is never news. */
export function isUnseenDevice(
    device: DeviceDescription,
    others: SessionRecord[]
): boolean {
    const known = others.filter(
        (session) => session.browser !== null && reachedAccount(session)
    );
    return (
        known.length > 0 &&
        !known.some(
            (session) =>
                session.browser === device.browser && session.os === device.os
        )
    );
}

async function checkNewDevice({
    uid,
    sessionKey,
    device,
    requestId,
}: NewDeviceCheckInput): Promise<void> {
    const checkedAt = new Date();
    // Claimed before anything is sent: at most one alert per session, never a retry loop.
    if (
        !(await sessionRepository.claimNewDeviceCheck(
            uid,
            sessionKey,
            checkedAt
        ))
    ) {
        return;
    }

    // Two sign-ins from the same new device checked at once would each find the other and
    // both stay silent, so only the sessions checked before this one count.
    const others = (await sessionRepository.listByUid(uid)).filter(
        (session) =>
            session.sessionKey !== sessionKey &&
            (session.newDeviceCheckedAt === null ||
                Date.parse(session.newDeviceCheckedAt) < checkedAt.getTime())
    );
    if (!isUnseenDevice(device, others)) {
        return;
    }

    const [user, profile] = await Promise.all([
        getAuthInstance().getUser(uid),
        userRepository.findByReferenceId(uid),
    ]);
    // Anyone can create a Firebase account with someone else's address. Without a profile
    // there is no telling whether it had to be confirmed, so nothing is sent to it.
    if (
        user.disabled ||
        !(user.email && profile) ||
        requiresEmailCodeVerification({
            email: user.email,
            emailVerified: user.emailVerified,
            type: profile.type,
        })
    ) {
        return;
    }

    await deliverSecurityAlert({
        uid,
        to: user.email,
        name: user.displayName,
        profile,
        // The time of the sign-in, which may be well before this check.
        occurredAt: new Date(Number(sessionKey) * MS_PER_SECOND),
        event: { kind: "newDevice", browser: device.browser, os: device.os },
        requestId,
    });
}

export function scheduleNewDeviceCheck(input: NewDeviceCheckInput): void {
    if (!isEmailEnabled()) {
        return;
    }
    after(async () => {
        try {
            await checkNewDevice(input);
        } catch {
            logEvent("email", "new-device-check-failed", {
                requestId: input.requestId,
            });
        }
    });
}

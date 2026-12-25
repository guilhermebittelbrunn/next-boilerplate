import type { FeedbackDTO, FeedbackListItemDTO } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { userRepository } from "../repositories/user.repository";
import { authUsersByUid } from "./organization-member-profiles";

type Sender = Pick<FeedbackListItemDTO, "senderName" | "senderEmail">;

async function resolveSenders(userIds: string[]): Promise<Map<string, Sender>> {
    const profiles = await Promise.all(
        userIds.map((userId) => userRepository.findById(userId))
    );
    const uidByUser = new Map<string, string>();
    for (const [index, profile] of profiles.entries()) {
        const userId = userIds[index];
        if (userId && profile?.reference_id) {
            uidByUser.set(userId, profile.reference_id);
        }
    }

    const authByUid = await authUsersByUid([...new Set(uidByUser.values())]);

    const senders = new Map<string, Sender>();
    for (const [userId, uid] of uidByUser) {
        const auth = authByUid.get(uid);
        senders.set(userId, {
            senderName: auth?.displayName ?? null,
            senderEmail: auth?.email ?? null,
        });
    }
    return senders;
}

/**
 * Names and addresses come from Firebase Auth at read time. An archived account, or a lookup
 * that fails, leaves both empty instead of taking the list down.
 */
export async function withSenders(
    items: FeedbackDTO[]
): Promise<FeedbackListItemDTO[]> {
    let senders = new Map<string, Sender>();
    try {
        senders = await resolveSenders([
            ...new Set(items.map((item) => item.userId)),
        ]);
    } catch (error) {
        logEvent("feedback", "sender-lookup-failed", {
            reason: error instanceof Error ? error.name : "unknown",
        });
    }

    return items.map((item) => ({
        ...item,
        ...(senders.get(item.userId) ?? {
            senderName: null,
            senderEmail: null,
        }),
    }));
}

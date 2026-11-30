import type {
    NotificationDTO,
    NotificationListItemDTO,
} from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { userRepository } from "../repositories/user.repository";
import { authUsersByUid } from "./organization-member-profiles";

function actorUserIdOf(notification: NotificationDTO): string | null {
    const actorUserId = notification.params.actorUserId;
    return typeof actorUserId === "string" && actorUserId.length > 0
        ? actorUserId
        : null;
}

async function resolveActorNames(
    actorIds: string[]
): Promise<Map<string, string>> {
    const profiles = await Promise.all(
        actorIds.map((actorId) => userRepository.findById(actorId))
    );
    const uidByActor = new Map<string, string>();
    for (const [index, profile] of profiles.entries()) {
        const actorId = actorIds[index];
        if (actorId && profile?.reference_id) {
            uidByActor.set(actorId, profile.reference_id);
        }
    }

    const authByUid = await authUsersByUid([...new Set(uidByActor.values())]);

    const names = new Map<string, string>();
    for (const [actorId, uid] of uidByActor) {
        const auth = authByUid.get(uid);
        const name = auth?.displayName || auth?.email;
        if (name) {
            names.set(actorId, name);
        }
    }
    return names;
}

/**
 * Names come from Firebase Auth at read time, so they stay current and an account that is
 * gone resolves to `null`. A failed lookup never takes the list down: the notices still
 * show, only without the name.
 */
export async function withActorNames(
    items: NotificationDTO[]
): Promise<NotificationListItemDTO[]> {
    const actorIds = [
        ...new Set(
            items.map(actorUserIdOf).filter((id): id is string => id !== null)
        ),
    ];
    if (actorIds.length === 0) {
        return items.map((item) => ({ ...item, actorName: null }));
    }

    let names = new Map<string, string>();
    try {
        names = await resolveActorNames(actorIds);
    } catch (error) {
        logEvent("notifications", "actor-lookup-failed", {
            reason: error instanceof Error ? error.name : "unknown",
        });
    }

    return items.map((item) => {
        const actorId = actorUserIdOf(item);
        return {
            ...item,
            actorName: actorId ? (names.get(actorId) ?? null) : null,
        };
    });
}

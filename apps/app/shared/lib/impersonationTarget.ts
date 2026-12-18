import type { UserWithAuthDTO } from "@repo/sdk/src/types";

const REFERENCE_ID_PREVIEW_LENGTH = 8;

export type ImpersonationTarget = { uid: string; label: string };

export function impersonationTargetOf(
    user: Pick<UserWithAuthDTO, "reference_id" | "displayName" | "email">
): ImpersonationTarget {
    return {
        uid: user.reference_id,
        label:
            user.displayName?.trim() ||
            user.email?.trim() ||
            user.reference_id.slice(0, REFERENCE_ID_PREVIEW_LENGTH),
    };
}

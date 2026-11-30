import type { AccountActivityItemDTO, AuditAction } from "@repo/sdk/src/types";

export type AccountActivityCopy = {
    actions: Record<AuditAction, string>;
    byOthers: Partial<Record<AuditAction, string>>;
    byOthersFallback: string;
    unknownAction: string;
};

export function activityPhrase(
    copy: AccountActivityCopy,
    item: Pick<AccountActivityItemDTO, "action" | "actorRole">
): string {
    if (item.actorRole === "operator") {
        return copy.byOthers[item.action] ?? copy.byOthersFallback;
    }
    return copy.actions[item.action] ?? copy.unknownAction;
}

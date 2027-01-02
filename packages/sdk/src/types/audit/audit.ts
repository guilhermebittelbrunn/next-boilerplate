/** biome-ignore-all lint/style/noEnum: stable string union for API */
import type { PlanInterval } from "../payments/payments";

export enum AuditAction {
    IMPERSONATION_SESSION = "impersonation.session",
    USER_UPDATE = "user.update",
    USER_DELETE = "user.delete",
    ACCOUNT_SESSIONS_REVOKE = "account.sessions.revoke",
    ACCOUNT_SESSION_REVOKE = "account.session.revoke",
    ACCOUNT_SESSIONS_REVOKE_OTHERS = "account.sessions.revokeOthers",
    ACCOUNT_PASSWORD_CHANGE = "account.password.change",
    ACCOUNT_EMAIL_CHANGE = "account.email.change",
    ACCOUNT_DATA_EXPORT = "account.data.export",
    ACCOUNT_DELETE = "account.delete",
    ACCOUNT_PASSWORD_SET = "account.password.set",
    ACCOUNT_SIGN_IN_METHOD_LINK = "account.signInMethod.link",
    ACCOUNT_SIGN_IN_METHOD_UNLINK = "account.signInMethod.unlink",
    ACCOUNT_SECOND_FACTOR_ENABLE = "account.secondFactor.enable",
    ACCOUNT_SECOND_FACTOR_DISABLE = "account.secondFactor.disable",
    ACCOUNT_SECOND_FACTOR_RECOVERY_REGENERATE = "account.secondFactor.recoveryRegenerate",
    ACCOUNT_SECOND_FACTOR_RECOVERY_USED = "account.secondFactor.recoveryUsed",
    ORGANIZATION_OWNERSHIP_TRANSFER = "organization.ownership.transfer",
    ORGANIZATION_ADMIN_GRANT = "organization.admin.grant",
    ORGANIZATION_ADMIN_REVOKE = "organization.admin.revoke",
    ORGANIZATION_INVITATION_SEND = "organization.invitation.send",
    ORGANIZATION_INVITATION_ACCEPT = "organization.invitation.accept",
    ORGANIZATION_MEMBER_REMOVE = "organization.member.remove",
    ORGANIZATION_MEMBER_LEAVE = "organization.member.leave",
    USER_CREATE = "user.create",
    USER_INVITATION_SEND = "user.invitation.send",
    USER_INVITATION_ACCEPT = "user.invitation.accept",
    ACCOUNT_SIGN_UP = "account.signUp",
    ACCOUNT_EMAIL_VERIFY = "account.email.verify",
    ACCOUNT_ONBOARDING_COMPLETE = "account.onboarding.complete",
    SUBSCRIPTION_ACTIVATE = "subscription.activate",
    SUBSCRIPTION_PLAN_CHANGE = "subscription.plan.change",
    SUBSCRIPTION_CANCELLATION_SCHEDULE = "subscription.cancellation.schedule",
    SUBSCRIPTION_END = "subscription.end",
    JOB_RETRY = "job.retry",
    FEATURE_FLAG_UPDATE = "featureFlag.update",
    ANNOUNCEMENT_CREATE = "announcement.create",
    ANNOUNCEMENT_UPDATE = "announcement.update",
    ANNOUNCEMENT_END = "announcement.end",
    WAITLIST_LAUNCH_NOTICE_START = "waitlist.launchNotice.start",
    WAITLIST_DELETE = "waitlist.delete",
    PLAN_PRICE_UPDATE = "plan.price.update",
}

/** `sensitive` changes access or data; `info` records an account lifecycle fact. */
export enum AuditLevel {
    SENSITIVE = "sensitive",
    INFO = "info",
}

export enum AuditTargetType {
    USER = "user",
    ACCOUNT = "account",
    SESSION = "session",
    ORGANIZATION = "organization",
    JOB = "job",
    FEATURE_FLAG = "featureFlag",
    ANNOUNCEMENT = "announcement",
    WAITLIST = "waitlist",
    PLAN = "plan",
}

export type AuditPriceChange = {
    currency: string;
    /** Both in the smallest unit of `currency`. */
    from: number;
    to: number;
    interval: PlanInterval;
    intervalCount: number;
};

export type AuditEventDTO = {
    id: string;
    action: AuditAction;
    /** Derived from the action on the server. Events recorded before levels existed read as `sensitive`. */
    level: AuditLevel;
    /** Firestore document id of the profile that acted. */
    actorUserId: string;
    actorUid: string;
    /** Email or name as it stood when the event happened, so the trail survives a deletion. */
    actorLabel: string | null;
    /** Whose account the actor was operating on. Only impersonation fills it. */
    onBehalfOfUserId: string | null;
    targetType: AuditTargetType;
    targetUserId: string | null;
    targetLabel: string | null;
    /** Field names only — never the values that changed. */
    changedFields: string[];
    /** Only on a plan price change: a catalog price is not personal data. */
    priceChange?: AuditPriceChange;
    /** Actor, target and subject merged, which is what the user filter matches against. */
    involvedUserIds: string[];
    requestId: string | null;
    /** End of the impersonation window this event stands for. `null` on every other action. */
    windowEndsAt: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

export type AuditEventListQuery = {
    /** Profile document id. Matches the actor, the target or the subject of the event. */
    userId?: string;
    /** `YYYY-MM-DD`, inclusive, read as UTC. */
    from?: string;
    /** `YYYY-MM-DD`, inclusive through the end of the day, read as UTC. */
    to?: string;
    level?: AuditLevel;
};

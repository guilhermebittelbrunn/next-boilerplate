/** biome-ignore-all lint/style/noEnum: stable string union for API */
export enum JobType {
    WELCOME_EMAIL = "welcomeEmail",
    WAITLIST_CONFIRMATION = "waitlistConfirmation",
    PURCHASE_WITHDRAWAL = "purchaseWithdrawal",
}

export enum JobErrorCode {
    PROVIDER_ERROR = "PROVIDER_ERROR",
    EMAIL_NOT_CONFIGURED = "EMAIL_NOT_CONFIGURED",
    LINK_NOT_CONFIGURED = "LINK_NOT_CONFIGURED",
    INVALID_RECIPIENT = "INVALID_RECIPIENT",
    LEASE_EXPIRED = "LEASE_EXPIRED",
    UNKNOWN_TYPE = "UNKNOWN_TYPE",
    UNEXPECTED = "UNEXPECTED",
}

/** A job that ran out of attempts. The payload stays on the server. */
export type FailedJobDTO = {
    id: string;
    type: JobType;
    attempts: number;
    errorCode: JobErrorCode;
    failedAt: string | null;
    createdAt: string;
};

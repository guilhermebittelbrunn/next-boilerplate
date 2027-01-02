import type { UserPreferences, UserType } from "./user";

export type UserInvitationStatus = "pending" | "expired";

/** The token never leaves the server: the invitation only travels by email. */
export type UserInvitationDTO = {
    id: string;
    email: string;
    displayName: string | null;
    type: UserType;
    status: UserInvitationStatus;
    expiresAt: string;
    lastSentAt: string;
    createdAt: string;
};

export type UserInvitationsDTO = {
    /** Whether this deployment can email the link. When false, accounts are created with a password. */
    enabled: boolean;
    items: UserInvitationDTO[];
};

export type CreateUserInvitationRequest = {
    email: string;
    type: UserType;
    displayName?: string;
    /** Language of the invitation email and of the link inside it. */
    locale?: UserPreferences["locale"];
};

export type UserInvitationDelivery = "sent" | "failed";

export type CreateUserInvitationResponse = {
    invitation: UserInvitationDTO;
    delivery: UserInvitationDelivery;
};

export type UserInvitationPreviewDTO = { email: string; expiresAt: string };

export type AcceptUserInvitationRequest = {
    token: string;
    password: string;
    locale?: UserPreferences["locale"];
};

export type AcceptUserInvitationResponse = { email: string };

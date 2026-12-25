import type {
    UserInvitationDTO,
    UserType,
    UserWithAuthDTO,
} from "@repo/sdk/src/types";

/** The searched and displayed fields sit at the top, whatever the row stands for. */
type SharedFields = {
    id: string;
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
    type: UserType;
};

export type UserListRow = SharedFields &
    (
        | { kind: "account"; account: UserWithAuthDTO }
        | { kind: "invitation"; invitation: UserInvitationDTO }
    );

/**
 * Invitations come first, so they are not lost past the first page. One whose address
 * already has a listed account can no longer be accepted, so it is left out.
 */
export function buildUserListRows(
    users: UserWithAuthDTO[],
    invitations: UserInvitationDTO[]
): UserListRow[] {
    const taken = new Set(users.map((user) => user.email?.toLowerCase()));

    return [
        ...invitations
            .filter((invitation) => !taken.has(invitation.email))
            .sort((a, b) => b.lastSentAt.localeCompare(a.lastSentAt))
            .map((invitation) => ({
                kind: "invitation" as const,
                id: invitation.id,
                email: invitation.email,
                displayName: invitation.displayName,
                photoURL: null,
                type: invitation.type,
                invitation,
            })),
        ...users.map((account) => ({
            kind: "account" as const,
            id: account.id,
            email: account.email ?? null,
            displayName: account.displayName ?? null,
            photoURL: account.photoURL ?? null,
            type: account.type,
            account,
        })),
    ];
}

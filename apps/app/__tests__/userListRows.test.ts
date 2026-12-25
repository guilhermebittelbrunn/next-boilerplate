import {
    type UserInvitationDTO,
    UserType,
    type UserWithAuthDTO,
} from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import { buildUserListRows } from "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/userListRows";

const invitation = (email: string, lastSentAt: string): UserInvitationDTO => ({
    id: email,
    email,
    displayName: null,
    type: UserType.COMMON,
    status: "pending",
    expiresAt: lastSentAt,
    lastSentAt,
    createdAt: lastSentAt,
});

const account = {
    id: "u1",
    email: "Taken@example.com",
    displayName: "Ana",
    type: UserType.COMMON,
} as UserWithAuthDTO;

describe("buildUserListRows", () => {
    it("puts the newest invitation first and hides a taken address", () => {
        const rows = buildUserListRows(
            [account],
            [
                invitation("old@example.com", "2026-01-01"),
                invitation("new@example.com", "2026-02-01"),
                invitation("taken@example.com", "2026-03-01"),
            ]
        );

        expect(rows.map((row) => row.email)).toEqual([
            "new@example.com",
            "old@example.com",
            "Taken@example.com",
        ]);
        expect(rows[2].displayName).toBe("Ana");
    });
});

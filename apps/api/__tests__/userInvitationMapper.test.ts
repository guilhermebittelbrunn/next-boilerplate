import { UserType } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    toUserInvitationDTO,
    userInvitationMapper,
} from "@/(shared)/mappers/user-invitation.mapper";

const SENT = new Date("2026-01-01T00:00:00.000Z");
const EXPIRES = new Date("2026-01-08T00:00:00.000Z");

const record = userInvitationMapper.toDTO({
    id: "i1",
    email: "a@example.com",
    type: "owner",
    tokenHash: "hash",
    expiresAt: { toDate: () => EXPIRES },
    lastSentAt: SENT,
    createdAt: SENT,
    updatedAt: SENT,
});

describe("user invitation mapper", () => {
    it("normalizes instants and falls back to the common type", () => {
        expect(record.expiresAt).toBe(EXPIRES.toISOString());
        expect(record.type).toBe(UserType.COMMON);
        expect(record.displayName).toBeNull();
    });

    it("never exposes the token hash, and expires at the exact instant", () => {
        expect(toUserInvitationDTO(record, SENT)).not.toHaveProperty(
            "tokenHash"
        );
        expect(toUserInvitationDTO(record, SENT).status).toBe("pending");
        expect(toUserInvitationDTO(record, EXPIRES).status).toBe("expired");
    });
});

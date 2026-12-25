import { UserType } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    parseAcceptUserInvitation,
    parseCreateUserInvitation,
} from "@/(shared)/validation/user-invitation.schema";

const NAME_OVER_LIMIT = 121;

const errorCodeOf = async (result: { ok: boolean; response?: Response }) =>
    (await result.response?.json())?.error.code;

describe("user invitation schemas", () => {
    it("treats a blank name as absent", () => {
        const parsed = parseCreateUserInvitation({
            email: "a@example.com",
            type: UserType.COMMON,
            displayName: "   ",
        });

        expect(parsed.ok && parsed.value.displayName).toBeUndefined();
    });

    it("refuses a name over 120 characters and an invalid address", () => {
        const base = { email: "a@example.com", type: UserType.COMMON };

        expect(
            parseCreateUserInvitation({
                ...base,
                displayName: "a".repeat(NAME_OVER_LIMIT),
            }).ok
        ).toBe(false);
        expect(parseCreateUserInvitation({ ...base, email: "a" }).ok).toBe(
            false
        );
    });

    it("answers a short password with its own code", async () => {
        const parsed = parseAcceptUserInvitation({
            token: "any",
            password: "short",
        });

        expect(await errorCodeOf(parsed)).toBe("AUTH_PASSWORD_TOO_SHORT");
    });
});

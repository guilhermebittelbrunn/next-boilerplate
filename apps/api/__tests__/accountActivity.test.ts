import {
    AuditAction,
    type AuditEventDTO,
    AuditLevel,
    AuditTargetType,
} from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    activityRefOf,
    decodeActivityCursor,
    encodeActivityCursor,
    toAccountActivityItem,
} from "@/(shared)/lib/account-activity";

const HOLDER_PROFILE = "profile-holder";
const OPERATOR_PROFILE = "profile-admin";
const OPERATOR_UID = "AdminUid0123456789abcdefXYZ1";
const IMPERSONATION_ID = `imp_${OPERATOR_UID}_HolderUid_1764504000000`;
const REF_LENGTH = 32;
const HEX_RE = /^[0-9a-f]+$/;
const DIGEST_SHAPED_REF = "a".repeat(REF_LENGTH);
const NEXT_CURSOR_VERSION = 2;

function event(overrides: Partial<AuditEventDTO> = {}): AuditEventDTO {
    return {
        id: "evt-1",
        action: AuditAction.ACCOUNT_PASSWORD_CHANGE,
        level: AuditLevel.SENSITIVE,
        actorUserId: HOLDER_PROFILE,
        actorUid: "HolderUid",
        actorLabel: "holder@example.com",
        onBehalfOfUserId: null,
        targetType: AuditTargetType.ACCOUNT,
        targetUserId: HOLDER_PROFILE,
        targetLabel: "holder@example.com",
        changedFields: ["password"],
        involvedUserIds: [HOLDER_PROFILE],
        requestId: "req-1",
        windowEndsAt: null,
        createdAt: "2026-11-30T12:00:00.123Z",
        updatedAt: "2026-11-30T12:00:00.123Z",
        deletedAt: null,
        ...overrides,
    };
}

function rawCursor(payload: unknown): string {
    return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

describe("toAccountActivityItem", () => {
    it("reduces the holder's own event to action, role and instant", () => {
        const item = toAccountActivityItem(event(), HOLDER_PROFILE);

        expect(Object.keys(item).sort()).toEqual([
            "action",
            "actorRole",
            "createdAt",
            "id",
        ]);
        expect(item).toMatchObject({
            action: AuditAction.ACCOUNT_PASSWORD_CHANGE,
            actorRole: "self",
            createdAt: "2026-11-30T12:00:00.123Z",
        });
    });

    it("reads an impersonation as an operator's, without the operator's uid or label", () => {
        const item = toAccountActivityItem(
            event({
                id: IMPERSONATION_ID,
                action: AuditAction.IMPERSONATION_SESSION,
                actorUserId: OPERATOR_PROFILE,
                actorUid: OPERATOR_UID,
                actorLabel: "admin@example.com",
                onBehalfOfUserId: HOLDER_PROFILE,
            }),
            HOLDER_PROFILE
        );
        const serialized = JSON.stringify(item);

        expect(item.actorRole).toBe("operator");
        expect(serialized).not.toContain(OPERATOR_UID);
        expect(serialized).not.toContain(OPERATOR_PROFILE);
        expect(serialized).not.toContain("admin@example.com");
        expect(serialized).not.toContain("imp_");
    });

    it("keeps the amounts and the plan name of a price change out", () => {
        const item = toAccountActivityItem(
            event({
                action: AuditAction.PLAN_PRICE_UPDATE,
                targetType: AuditTargetType.PLAN,
                targetLabel: "Pro",
                priceChange: {
                    currency: "brl",
                    from: 4990,
                    to: 5990,
                    interval: "month",
                    intervalCount: 1,
                },
            }),
            HOLDER_PROFILE
        );

        expect(Object.keys(item).sort()).toEqual([
            "action",
            "actorRole",
            "createdAt",
            "id",
        ]);
    });
});

describe("activityRefOf", () => {
    it("is stable, fixed-length hex and does not spell out the id", () => {
        const ref = activityRefOf(IMPERSONATION_ID);

        expect(ref).toBe(activityRefOf(IMPERSONATION_ID));
        expect(ref).toMatch(HEX_RE);
        expect(ref).toHaveLength(REF_LENGTH);
        expect(ref).not.toContain(OPERATOR_UID.toLowerCase());
    });

    it("tells two events apart", () => {
        expect(activityRefOf("a")).not.toBe(activityRefOf("b"));
    });
});

describe("encodeActivityCursor / decodeActivityCursor", () => {
    it("round-trips the instant and the ref", () => {
        const item = toAccountActivityItem(
            event({ id: IMPERSONATION_ID }),
            HOLDER_PROFILE
        );

        const decoded = decodeActivityCursor(encodeActivityCursor(item));

        expect(decoded?.ref).toBe(item.id);
        expect(decoded?.at.toISOString()).toBe(item.createdAt);
    });

    it("carries no document id inside", () => {
        const item = toAccountActivityItem(
            event({ id: IMPERSONATION_ID }),
            HOLDER_PROFILE
        );
        const inside = Buffer.from(
            encodeActivityCursor(item),
            "base64url"
        ).toString("utf8");

        expect(inside).not.toContain(OPERATOR_UID);
        expect(inside).not.toContain("imp_");
    });

    it.each([
        ["not base64 json", "%%%"],
        ["json that is not an object", rawCursor("text")],
        [
            "another version",
            rawCursor({
                v: NEXT_CURSOR_VERSION,
                at: "2026-11-30T12:00:00.000Z",
                ref: DIGEST_SHAPED_REF,
            }),
        ],
        [
            "the document id cursor of other listings",
            rawCursor({ v: 1, id: "evt-1" }),
        ],
        [
            "an unreadable instant",
            rawCursor({ v: 1, at: "yesterday", ref: DIGEST_SHAPED_REF }),
        ],
        [
            "a ref that is not a digest",
            rawCursor({
                v: 1,
                at: "2026-11-30T12:00:00.000Z",
                ref: IMPERSONATION_ID,
            }),
        ],
    ])("refuses %s", (_label, raw) => {
        expect(decodeActivityCursor(raw)).toBeNull();
    });
});

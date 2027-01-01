import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import { authEmailSendMapper } from "@/(shared)/mappers/auth-email-send.mapper";

const AT = new Date("2026-01-01T12:00:00.000Z");

describe("authEmailSendMapper", () => {
    it("reads timestamps as ISO strings", () => {
        const at = Timestamp.fromDate(AT);

        expect(
            authEmailSendMapper.toDTO({
                id: "uid-1_sign-in",
                lastSentAt: at,
                sendWindowStartedAt: at,
                sendsInWindow: 2,
                dailyWindowStartedAt: at,
                sendsInDailyWindow: 7,
                createdAt: at,
                updatedAt: at,
                deletedAt: null,
            })
        ).toEqual({
            id: "uid-1_sign-in",
            lastSentAt: AT.toISOString(),
            sendWindowStartedAt: AT.toISOString(),
            sendsInWindow: 2,
            dailyWindowStartedAt: AT.toISOString(),
            sendsInDailyWindow: 7,
            createdAt: AT.toISOString(),
            updatedAt: AT.toISOString(),
            deletedAt: null,
        });
    });

    it("reads a released interval and missing counts as empty", () => {
        const record = authEmailSendMapper.toDTO({
            id: "uid-1_sign-in",
            lastSentAt: null,
            createdAt: AT,
            updatedAt: AT,
        });

        expect(record).toMatchObject({
            lastSentAt: null,
            sendWindowStartedAt: null,
            sendsInWindow: 0,
            dailyWindowStartedAt: null,
            sendsInDailyWindow: 0,
        });
    });
});

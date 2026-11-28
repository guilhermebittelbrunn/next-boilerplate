import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import { emailVerificationCodeMapper } from "@/(shared)/mappers/email-verification-code.mapper";

const ISO = "2026-11-28T12:00:00.000Z";

describe("emailVerificationCodeMapper", () => {
    it("turns every stored Timestamp into an ISO string", () => {
        const stamp = Timestamp.fromDate(new Date(ISO));
        const dto = emailVerificationCodeMapper.toDTO({
            id: "uid-1",
            addressHash: "address-hash",
            codeHash: "code-hash",
            codeSalt: "salt",
            expiresAt: stamp,
            failedAttempts: 2,
            lastSentAt: stamp,
            sendWindowStartedAt: stamp,
            sendsInWindow: 3,
            createdAt: stamp,
            updatedAt: stamp,
            deletedAt: null,
        });

        expect(dto).toEqual({
            id: "uid-1",
            addressHash: "address-hash",
            codeHash: "code-hash",
            codeSalt: "salt",
            expiresAt: ISO,
            failedAttempts: 2,
            lastSentAt: ISO,
            sendWindowStartedAt: ISO,
            sendsInWindow: 3,
            createdAt: ISO,
            updatedAt: ISO,
            deletedAt: null,
        });
    });

    it("reads a cleared or partial challenge as no code and zero counters", () => {
        const dto = emailVerificationCodeMapper.toDTO({
            id: "uid-1",
            addressHash: "address-hash",
            codeHash: null,
            codeSalt: null,
            expiresAt: null,
            lastSentAt: null,
            failedAttempts: "lots",
        });

        expect(dto).toMatchObject({
            codeHash: null,
            codeSalt: null,
            expiresAt: null,
            lastSentAt: null,
            failedAttempts: 0,
            sendsInWindow: 0,
            deletedAt: null,
        });
    });

    it("writes only the challenge fields, never the id or the stamps", () => {
        expect(
            emailVerificationCodeMapper.toPersistence({
                id: "uid-1",
                codeHash: null,
                failedAttempts: 1,
                createdAt: ISO,
            })
        ).toEqual({ codeHash: null, failedAttempts: 1 });
    });
});

import { randomUUID } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { emailVerificationCodeRepository } = await import(
    "@/(shared)/repositories/email-verification-code.repository"
);
const {
    hashVerificationAddress,
    hashVerificationCode,
    VERIFICATION_CODE_MAX_ATTEMPTS,
} = await import("@/(shared)/lib/email-verification-code");

const RUN_ID = randomUUID();
const COLLECTION = "emailVerificationCode";
const EMAIL = "qa-signup-code@example.com";
const CODE = "048213";
const SALT = "0123456789abcdef0123456789abcdef";
const TEN_MINUTES_MS = 600_000;
const usedUids: string[] = [];

const db = () => getFirestoreAdmin();

function newUid(label: string): string {
    const uid = `emu-code-${label}-${RUN_ID}`;
    usedUids.push(uid);
    return uid;
}

async function seedChallenge(uid: string, failedAttempts = 0): Promise<void> {
    const now = new Date();
    await db()
        .collection(COLLECTION)
        .doc(uid)
        .set({
            addressHash: hashVerificationAddress(EMAIL),
            codeSalt: SALT,
            codeHash: hashVerificationCode(CODE, SALT),
            expiresAt: new Date(now.getTime() + TEN_MINUTES_MS),
            failedAttempts,
            lastSentAt: now,
            sendWindowStartedAt: now,
            sendsInWindow: 1,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
        });
}

const wrongAttempt = (uid: string) =>
    emailVerificationCodeRepository.attempt(uid, {
        addressHash: hashVerificationAddress(EMAIL),
        code: "111111",
        now: new Date(),
    });

afterAll(async () => {
    await Promise.all(
        usedUids.map((uid) => db().collection(COLLECTION).doc(uid).delete())
    );
});

describe("emailVerificationCode against the Firestore emulator", () => {
    it("counts every concurrent wrong guess", async () => {
        const uid = newUid("concurrent");
        await seedChallenge(uid);

        const outcomes = await Promise.all([
            wrongAttempt(uid),
            wrongAttempt(uid),
        ]);

        expect(outcomes.map((outcome) => outcome.status)).toEqual([
            "invalid",
            "invalid",
        ]);
        const stored = await db().collection(COLLECTION).doc(uid).get();
        expect(stored.get("failedAttempts")).toBe(2);
    });

    it("lets no guess past the attempt limit, even racing", async () => {
        const uid = newUid("limit");
        await seedChallenge(uid, VERIFICATION_CODE_MAX_ATTEMPTS - 2);

        const outcomes = await Promise.all([
            wrongAttempt(uid),
            wrongAttempt(uid),
            wrongAttempt(uid),
        ]);
        const statuses = outcomes.map((outcome) => outcome.status).sort();

        expect(statuses).toEqual(["invalid", "locked", "locked"]);
        const stored = await db().collection(COLLECTION).doc(uid).get();
        expect(stored.get("failedAttempts")).toBe(
            VERIFICATION_CODE_MAX_ATTEMPTS
        );
        expect(stored.get("codeHash")).toBeNull();

        const rightCode = await emailVerificationCodeRepository.attempt(uid, {
            addressHash: hashVerificationAddress(EMAIL),
            code: CODE,
            now: new Date(),
        });
        expect(rightCode.status).toBe("locked");
    });

    it("issues one code to two racing sends and stores the instants as Timestamps", async () => {
        const uid = newUid("issue");
        const now = new Date();

        const outcomes = await Promise.all([
            emailVerificationCodeRepository.issue({
                uid,
                addressHash: hashVerificationAddress(EMAIL),
                now,
            }),
            emailVerificationCodeRepository.issue({
                uid,
                addressHash: hashVerificationAddress(EMAIL),
                now,
            }),
        ]);

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([
            "issued",
            "recently-sent",
        ]);
        const stored = await db().collection(COLLECTION).doc(uid).get();
        expect(stored.get("expiresAt")).toBeInstanceOf(Timestamp);
        expect(stored.get("lastSentAt")).toBeInstanceOf(Timestamp);
        expect(stored.get("sendsInWindow")).toBe(1);
        expect(stored.get("dailyWindowStartedAt")).toBeInstanceOf(Timestamp);
        expect(stored.get("sendsInDailyWindow")).toBe(1);

        const record = await emailVerificationCodeRepository.findByUid(uid);
        expect(record?.expiresAt).toBe(
            new Date(now.getTime() + TEN_MINUTES_MS).toISOString()
        );
        expect(JSON.stringify(stored.data())).not.toContain(EMAIL);
    });

    it("drops a code the provider failed to deliver, so a new one can go at once", async () => {
        const uid = newUid("release");
        const issued = await emailVerificationCodeRepository.issue({
            uid,
            addressHash: hashVerificationAddress(EMAIL),
            now: new Date(),
        });
        if (issued.status !== "issued") {
            throw new Error(`expected a code, got ${issued.status}`);
        }

        await emailVerificationCodeRepository.releaseAfterFailedSend(
            uid,
            issued.codeHash
        );
        const again = await emailVerificationCodeRepository.issue({
            uid,
            addressHash: hashVerificationAddress(EMAIL),
            now: new Date(),
        });

        expect(again.status).toBe("issued");
        const stored = await db().collection(COLLECTION).doc(uid).get();
        expect(stored.get("sendsInWindow")).toBe(2);
    });
});

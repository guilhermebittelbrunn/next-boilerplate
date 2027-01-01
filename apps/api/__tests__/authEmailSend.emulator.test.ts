import { randomUUID } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { AUTH_EMAIL_KINDS, authEmailSendRepository } = await import(
    "@/(shared)/repositories/auth-email-send.repository"
);

const RUN_ID = randomUUID();
const TWO_MINUTES_MS = 120_000;
const RACERS = 10;
const HOURLY_CEILING = 5;
const usedUids: string[] = [];

const doc = (id: string) =>
    getFirestoreAdmin().collection("authEmailSend").doc(id);

function newUid(label: string): string {
    const uid = `emu-send-${label}-${RUN_ID}`;
    usedUids.push(uid);
    return uid;
}

const reserve = (uid: string, now = new Date()) =>
    authEmailSendRepository.reserve({ uid, kind: "reset-password", now });

afterAll(async () => {
    await Promise.all(
        usedUids.map((uid) => authEmailSendRepository.purgeByUid(uid))
    );
});

describe("authEmailSend against the Firestore emulator", () => {
    it("lets one of ten concurrent reservations through", async () => {
        const uid = newUid("concurrent");
        const now = new Date();

        const outcomes = await Promise.all(
            Array.from({ length: RACERS }, () => reserve(uid, now))
        );

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([
            ...new Array(RACERS - 1).fill("recently-sent"),
            "reserved",
        ]);
        const stored = await doc(`${uid}_reset-password`).get();
        expect(stored.get("sendsInWindow")).toBe(1);
        expect(stored.get("lastSentAt")).toBeInstanceOf(Timestamp);
        expect(Object.keys(stored.data() ?? {}).sort()).toEqual([
            "createdAt",
            "dailyWindowStartedAt",
            "deletedAt",
            "lastSentAt",
            "sendWindowStartedAt",
            "sendsInDailyWindow",
            "sendsInWindow",
            "updatedAt",
        ]);
    });

    it("stops at the hourly ceiling even when two race for the last send", async () => {
        const uid = newUid("hourly");
        const earlier = new Date(Date.now() - TWO_MINUTES_MS);
        await doc(`${uid}_reset-password`).set({
            lastSentAt: earlier,
            sendWindowStartedAt: earlier,
            sendsInWindow: HOURLY_CEILING - 1,
            dailyWindowStartedAt: earlier,
            sendsInDailyWindow: HOURLY_CEILING - 1,
            createdAt: earlier,
            updatedAt: earlier,
            deletedAt: null,
        });

        const outcomes = await Promise.all([reserve(uid), reserve(uid)]);

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([
            "limit-reached",
            "reserved",
        ]);
        const stored = await doc(`${uid}_reset-password`).get();
        expect(stored.get("sendsInWindow")).toBe(HOURLY_CEILING);
    });

    it("counts each kind on its own", async () => {
        const uid = newUid("kinds");
        const now = new Date();

        const outcomes = await Promise.all(
            AUTH_EMAIL_KINDS.map((kind) =>
                authEmailSendRepository.reserve({ uid, kind, now })
            )
        );

        expect(outcomes.map((outcome) => outcome.status)).toEqual([
            "reserved",
            "reserved",
            "reserved",
        ]);
    });

    it("frees the interval only for the reservation that holds it", async () => {
        const uid = newUid("release");
        const now = new Date();
        await reserve(uid, now);
        const release = (reservedAt: Date) =>
            authEmailSendRepository.releaseInterval({
                uid,
                kind: "reset-password",
                reservedAt,
            });

        await release(new Date(now.getTime() - 1));
        await expect(reserve(uid, now)).resolves.toMatchObject({
            status: "recently-sent",
        });

        await release(now);
        await expect(reserve(uid, now)).resolves.toEqual({
            status: "reserved",
        });
        const stored = await doc(`${uid}_reset-password`).get();
        expect(stored.get("sendsInWindow")).toBe(2);
    });

    it("purges the three counters of one account and nothing else", async () => {
        const uid = newUid("purge");
        const other = newUid("kept");
        const now = new Date();
        await Promise.all(
            [uid, other].flatMap((owner) =>
                AUTH_EMAIL_KINDS.map((kind) =>
                    authEmailSendRepository.reserve({ uid: owner, kind, now })
                )
            )
        );

        await authEmailSendRepository.purgeByUid(uid);

        const exists = (owner: string) =>
            Promise.all(
                AUTH_EMAIL_KINDS.map(
                    async (kind) => (await doc(`${owner}_${kind}`).get()).exists
                )
            );
        await expect(exists(uid)).resolves.toEqual([false, false, false]);
        await expect(exists(other)).resolves.toEqual([true, true, true]);
    });
});

import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { default: db } = await import("@/(shared)/infra/database");
const { digestRecipientId } = await import("@/(shared)/lib/weekly-digest");
const { weeklyDigestRepository } = await import(
    "@/(shared)/repositories/weekly-digest.repository"
);

const RECIPIENT = `emu-digest-${randomUUID()}@example.com`;
const WEEK = "2026-12-14";
const claim = () => weeklyDigestRepository.claim(RECIPIENT, WEEK, new Date());
const unsent = () => weeklyDigestRepository.filterUnsent([RECIPIENT], WEEK);

afterAll(async () => {
    await db
        .collection("weeklyDigest")
        .doc(digestRecipientId(RECIPIENT))
        .delete();
});

describe("weekly digest claim against the Firestore emulator", () => {
    it("has one winner, reopens on release and closes once sent", async () => {
        const outcomes = await Promise.all([claim(), claim()]);
        expect(outcomes.sort()).toEqual([false, true]);

        await weeklyDigestRepository.release(RECIPIENT);
        expect(await claim()).toBe(true);
        expect(await unsent()).toEqual([RECIPIENT]);

        await weeklyDigestRepository.markSent(RECIPIENT, WEEK, new Date());
        expect(await claim()).toBe(false);
        expect(await unsent()).toEqual([]);
        expect(
            await weeklyDigestRepository.claim(
                RECIPIENT,
                "2026-12-21",
                new Date()
            )
        ).toBe(true);
    });
});

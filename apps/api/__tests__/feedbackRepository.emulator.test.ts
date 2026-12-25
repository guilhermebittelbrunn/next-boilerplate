import { randomUUID } from "node:crypto";
import { FeedbackStatus, FeedbackType } from "@repo/sdk/src/types";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { feedbackRepository } = await import(
    "@/(shared)/repositories/feedback.repository"
);
const { FEEDBACK_DAILY_LIMIT } = await import("@/(shared)/lib/feedback-quota");

const RUN_ID = randomUUID();
const RACE_TIMEOUT_MS = 60_000;
const owners: string[] = [];

function newOwner(label: string): string {
    const userId = `emu-feedback-${label}-${RUN_ID}`;
    owners.push(userId);
    return userId;
}

function message(userId: string) {
    return {
        userId,
        type: FeedbackType.PROBLEM,
        message: "emulator",
        page: "/entities",
        locale: "en",
        status: FeedbackStatus.OPEN,
    };
}

afterAll(async () => {
    await Promise.all(
        owners.map((userId) => feedbackRepository.purgeAllByUserId(userId))
    );
});

describe("feedback repository against the Firestore emulator", () => {
    it(
        "two messages racing for the day's last slot store exactly one",
        async () => {
            const userId = newOwner("race");
            const now = new Date();
            for (let sent = 1; sent < FEEDBACK_DAILY_LIMIT; sent += 1) {
                await feedbackRepository.createForToday(message(userId), now);
            }

            const outcomes = await Promise.all([
                feedbackRepository.createForToday(message(userId), now),
                feedbackRepository.createForToday(message(userId), now),
            ]);

            const stored = await getFirestoreAdmin()
                .collection("feedback")
                .where("userId", "==", userId)
                .get();
            expect(outcomes.filter(Boolean)).toHaveLength(1);
            expect(stored.size).toBe(FEEDBACK_DAILY_LIMIT);
        },
        RACE_TIMEOUT_MS
    );

    it("keeps the quota key in the document and out of the DTO, flags a cut export and purges by owner", async () => {
        const userId = newOwner("owner");
        const now = new Date();
        const first = await feedbackRepository.createForToday(
            message(userId),
            now
        );
        await feedbackRepository.createForToday(message(userId), now);

        const cut = await feedbackRepository.findAllByUserId(userId, 1);
        const whole = await feedbackRepository.findAllByUserId(userId, 2);
        const raw = await getFirestoreAdmin()
            .collection("feedback")
            .doc(first?.id as string)
            .get();

        expect(raw.data()?.quotaKey).toBeDefined();
        expect(whole.items[0]).not.toHaveProperty("quotaKey");
        expect(typeof whole.items[0]?.createdAt).toBe("string");
        expect([cut.items.length, cut.truncated]).toEqual([1, true]);
        expect([whole.items.length, whole.truncated]).toEqual([2, false]);
        expect(await feedbackRepository.purgeAllByUserId(userId)).toBe(2);
    });
});

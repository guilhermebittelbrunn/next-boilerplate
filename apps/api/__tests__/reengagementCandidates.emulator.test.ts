import { randomUUID } from "node:crypto";
import { UserType } from "@repo/sdk/src/types";
import { Timestamp } from "firebase-admin/firestore";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { userRepository } = await import(
    "@/(shared)/repositories/user.repository"
);
const { isReengagementDue } = await import("@/(shared)/lib/lifecycle-emails");

const RUN_ID = randomUUID();
const createdIds: string[] = [];

const WINDOW_FROM = new Date("2001-01-01T00:00:00.000Z");
const WINDOW_TO = new Date("2001-01-08T00:00:00.000Z");
const INSIDE = new Date("2001-01-03T00:00:00.000Z");
const LATER_INSIDE = new Date("2001-01-05T00:00:00.000Z");
const NOW = new Date("2001-02-10T00:00:00.000Z");

async function writeProfile(
    label: string,
    fields: Record<string, unknown>
): Promise<string> {
    const ref = await getFirestoreAdmin()
        .collection("user")
        .add({
            reference_id: `emu-reengagement-${label}-${RUN_ID}`,
            type: UserType.COMMON,
            createdAt: WINDOW_FROM,
            updatedAt: WINDOW_FROM,
            deletedAt: null,
            preferences: { theme: "dark", locale: "es" },
            ...fields,
        });
    createdIds.push(ref.id);
    return ref.id;
}

const readAll = async (limit: number) => {
    const ids: string[] = [];
    let cursor: { id: string; lastAccessAt: Date } | null = null;
    for (;;) {
        const page = await userRepository.listReengagementCandidates({
            from: WINDOW_FROM,
            to: WINDOW_TO,
            startAfterId: cursor?.id ?? null,
            startAfterAccess: cursor?.lastAccessAt ?? null,
            limit,
        });
        ids.push(...page.map((profile) => profile.id));
        if (page.length < limit) {
            return { ids, last: page };
        }
        const tail = page.at(-1);
        cursor = tail
            ? { id: tail.id, lastAccessAt: tail.lastAccessAt as Date }
            : null;
    }
};

afterAll(async () => {
    const db = getFirestoreAdmin();
    await Promise.all(
        createdIds.map((id) => db.collection("user").doc(id).delete())
    );
});

describe("listReengagementCandidates against the Firestore emulator", () => {
    it("pages through live profiles in the window, oldest first, without losing ties", async () => {
        const atFloor = await writeProfile("floor", {
            lastAccessAt: WINDOW_FROM,
        });
        const tieA = await writeProfile("tie-a", { lastAccessAt: INSIDE });
        const tieB = await writeProfile("tie-b", { lastAccessAt: INSIDE });
        const later = await writeProfile("later", {
            lastAccessAt: LATER_INSIDE,
        });
        await writeProfile("at-ceiling", { lastAccessAt: WINDOW_TO });
        await writeProfile("deleted", {
            lastAccessAt: INSIDE,
            deletedAt: NOW,
        });
        await writeProfile("never-accessed", {});

        const { ids } = await readAll(2);

        const ties = [tieA, tieB].sort();
        expect(ids).toEqual([atFloor, ...ties, later]);
    });

    it("hands back lastAccessAt as a Date that works as the next cursor", async () => {
        const { last } = await readAll(10);

        expect(last.length).toBeGreaterThan(0);
        for (const profile of last) {
            expect(profile.lastAccessAt).toBeInstanceOf(Date);
        }
    });
});

describe("re-engagement claim against the Firestore emulator", () => {
    it("stamps once, refuses a second claim and gives the previous value back on release", async () => {
        const id = await writeProfile("claim", { lastAccessAt: INSIDE });

        const first = await userRepository.claimReengagementEmail(
            id,
            NOW,
            isReengagementDue
        );
        const second = await userRepository.claimReengagementEmail(
            id,
            NOW,
            isReengagementDue
        );

        expect(first).toEqual({ previous: null });
        expect(second).toBe(false);
        const stamped = (
            await getFirestoreAdmin().collection("user").doc(id).get()
        ).data();
        expect(stamped?.lifecycleEmails.reengagementSentAt).toBeInstanceOf(
            Timestamp
        );
        expect(stamped?.updatedAt.toDate()).toEqual(WINDOW_FROM);

        await userRepository.releaseReengagementEmail(id, null);

        const third = await userRepository.claimReengagementEmail(
            id,
            NOW,
            isReengagementDue
        );
        expect(third).toEqual({ previous: null });
    });

    it("runs two overlapping claims and lets only one through", async () => {
        const id = await writeProfile("race", { lastAccessAt: INSIDE });

        const outcomes = await Promise.all([
            userRepository.claimReengagementEmail(id, NOW, isReengagementDue),
            userRepository.claimReengagementEmail(id, NOW, isReengagementDue),
        ]);

        expect(outcomes.filter((outcome) => outcome !== false)).toHaveLength(1);
    });

    it("turns the reminders off without touching the rest of the preferences", async () => {
        const id = await writeProfile("prefs", { lastAccessAt: INSIDE });

        await userRepository.setReengagementEmails(id, false);

        const stored = (
            await getFirestoreAdmin().collection("user").doc(id).get()
        ).data();
        expect(stored?.preferences).toEqual({
            theme: "dark",
            locale: "es",
            reengagementEmails: false,
        });
    });
});

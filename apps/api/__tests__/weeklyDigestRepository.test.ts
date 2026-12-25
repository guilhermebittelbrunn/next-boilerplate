import { beforeEach, describe, expect, it, vi } from "vitest";

const { store, fakeDb } = vi.hoisted(() => {
    const data: Record<string, unknown> = {};
    const snapshot = { get: (field: string) => data[field] };
    const set = (_ref: unknown, value: Record<string, unknown>) => {
        Object.assign(data, value);
    };
    return {
        store: data,
        fakeDb: {
            collection: () => ({ doc: () => ({}) }),
            runTransaction: (run: (transaction: unknown) => unknown) =>
                Promise.resolve(
                    run({ get: () => Promise.resolve(snapshot), set })
                ),
        },
    };
});

vi.mock("server-only", () => ({}));
vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));

const { weeklyDigestRepository } = await import(
    "@/(shared)/repositories/weekly-digest.repository"
);

const WEEK = "2026-12-14";
const NOW = new Date("2026-12-21T11:00:00.000Z");
const CLAIM_MS = 300_000;

const claimAt = (offsetMs: number) =>
    weeklyDigestRepository.claim(
        "a@example.com",
        WEEK,
        new Date(NOW.getTime() + offsetMs)
    );

/** Firestore hands stored dates back as timestamps, not as `Date`. */
const heldUntil = (date: Date) => ({ toDate: () => date });

beforeEach(() => {
    for (const key of Object.keys(store)) {
        delete store[key];
    }
    store.claimedUntil = heldUntil(new Date(NOW.getTime() + CLAIM_MS));
});

describe("weekly digest claim left behind by a dead run", () => {
    it.each([0, CLAIM_MS - 1])("still holds %i ms later", async (offset) => {
        await expect(claimAt(offset)).resolves.toBe(false);
    });

    it.each([CLAIM_MS, CLAIM_MS + 1])(
        "can be taken again %i ms later",
        async (offset) => {
            await expect(claimAt(offset)).resolves.toBe(true);
        }
    );
});

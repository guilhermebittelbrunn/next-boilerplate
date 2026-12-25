import { beforeEach, describe, expect, it, vi } from "vitest";

const { fakeDb, clauses, state } = vi.hoisted(() => {
    const seen: [string, unknown][] = [];
    const db = { count: 0, created: [] as Record<string, unknown>[] };

    const query = {
        where: (field: string, _op: string, value: unknown) => {
            seen.push([field, value]);
            return query;
        },
        orderBy: () => query,
        limit: () => query,
        count: () => "count",
        get: () => Promise.resolve({ docs: [] }),
    };

    const firestore = {
        collection: () => ({ ...query, doc: () => ({ id: "new-id" }) }),
        runTransaction: (run: (tx: unknown) => unknown) =>
            run({
                get: () =>
                    Promise.resolve({
                        data: () => ({ count: db.count }),
                    }),
                create: (_ref: unknown, data: Record<string, unknown>) =>
                    db.created.push(data),
            }),
    };

    return { fakeDb: firestore, clauses: seen, state: db };
});

vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));

const { feedbackRepository } = await import(
    "@/(shared)/repositories/feedback.repository"
);

const LAST_FREE_SLOT = 9;
const DAILY_CEILING = 10;
const DATA = {
    userId: "u1",
    type: "other",
    message: "hi",
    page: "/",
    locale: "en",
    status: "open",
} as Parameters<typeof feedbackRepository.createForToday>[0];
const NOW = new Date("2026-12-23T10:00:00.000Z");

beforeEach(() => {
    clauses.length = 0;
    state.count = 0;
    state.created.length = 0;
});

describe("feedbackRepository", () => {
    it("counts the day's key and stores it, without answering it", async () => {
        state.count = LAST_FREE_SLOT;

        const created = await feedbackRepository.createForToday(DATA, NOW);

        expect(clauses).toEqual([["quotaKey", "u1_2026-12-23"]]);
        expect(state.created[0]?.quotaKey).toBe("u1_2026-12-23");
        expect(created).not.toHaveProperty("quotaKey");
    });

    it("answers null and writes nothing at the ceiling", async () => {
        state.count = DAILY_CEILING;

        expect(await feedbackRepository.createForToday(DATA, NOW)).toBeNull();
        expect(state.created).toEqual([]);
    });

    it("filters the list by status only, never by deletedAt", async () => {
        await feedbackRepository.listPage({}, { limit: 20, cursorId: null });
        expect(clauses).toEqual([]);

        await feedbackRepository.listPage(
            { status: "resolved" } as Parameters<
                typeof feedbackRepository.listPage
            >[0],
            { limit: 20, cursorId: null }
        );
        expect(clauses).toEqual([["status", "resolved"]]);
    });
});

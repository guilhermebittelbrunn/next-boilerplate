import { beforeEach, describe, expect, it, vi } from "vitest";

const { fakeDb, store, setMock } = vi.hoisted(() => {
    const docs = new Map<string, Record<string, unknown>>();
    const set = vi.fn();
    const transaction = {
        get: (ref: { id: string }) =>
            Promise.resolve({ data: () => docs.get(ref.id) }),
        set: (ref: { id: string }, data: Record<string, unknown>) => {
            set(ref.id, data);
            docs.set(ref.id, data);
        },
    };
    return {
        store: docs,
        setMock: set,
        fakeDb: {
            collection: () => ({ doc: (id: string) => ({ id }) }),
            runTransaction: (run: (tx: typeof transaction) => unknown) =>
                Promise.resolve(run(transaction)),
        },
    };
});

vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));

const { featureFlagRepository } = await import(
    "@/(shared)/repositories/feature-flag.repository"
);

const KEY = "playgroundExample";
const CREATED_AT = new Date("2026-12-01T00:00:00.000Z");

const stored = (mode: string, organizationIds: string[]) => ({
    mode,
    organizationIds,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    deletedAt: null,
});

beforeEach(() => {
    store.clear();
    setMock.mockClear();
});

describe("featureFlagRepository.save", () => {
    it("creates the document under the key, ready for the active-records filter", async () => {
        const result = await featureFlagRepository.save(KEY, { mode: "off" });

        expect(result.changedFields).toEqual(["mode"]);
        expect(setMock).toHaveBeenCalledWith(KEY, {
            mode: "off",
            organizationIds: [],
            createdAt: expect.any(Date),
            updatedAt: expect.any(Date),
            deletedAt: null,
        });
    });

    it("names what changed and keeps the creation instant", async () => {
        store.set(KEY, stored("off", []));

        const result = await featureFlagRepository.save(KEY, {
            mode: "selected",
            organizationIds: ["org_a"],
        });

        expect(result.changedFields).toEqual(["mode", "organizationIds"]);
        expect(store.get(KEY)?.createdAt).toBe(CREATED_AT);
    });

    it("writes nothing when only the order of the list differs", async () => {
        store.set(KEY, stored("selected", ["org_a", "org_b"]));

        const result = await featureFlagRepository.save(KEY, {
            mode: "selected",
            organizationIds: ["org_b", "org_a"],
        });

        expect(result.changedFields).toEqual([]);
        expect(setMock).not.toHaveBeenCalled();
    });

    it.each(["off", "on"] as const)(
        "keeps the account list when switching to %s",
        async (mode) => {
            store.set(KEY, stored("selected", ["org_a"]));

            const result = await featureFlagRepository.save(KEY, { mode });

            expect(result.changedFields).toEqual(["mode"]);
            expect(result.record.organizationIds).toEqual(["org_a"]);
        }
    );
});

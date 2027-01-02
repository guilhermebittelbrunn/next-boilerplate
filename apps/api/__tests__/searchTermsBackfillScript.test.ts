import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSearchTerms } from "@/(shared)/lib/search-terms.mjs";

const { state } = vi.hoisted(() => ({
    state: {
        docs: [] as { id: string; data: Record<string, unknown> }[],
        commits: [] as number[],
    },
}));

vi.mock("firebase-admin/app", () => ({
    cert: vi.fn(),
    initializeApp: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => {
    const toSnapshot = (doc: (typeof state.docs)[number]) => ({
        ref: doc,
        data: () => doc.data,
    });
    const query = (after: string | null, size: number) => ({
        select: () => query(after, size),
        limit: (value: number) => query(after, value),
        startAfter: (snapshot: { ref: { id: string } }) =>
            query(snapshot.ref.id, size),
        get: () => {
            const docs = state.docs
                .filter((doc) => after === null || doc.id > after)
                .slice(0, size)
                .map(toSnapshot);
            return Promise.resolve({
                docs,
                size: docs.length,
                empty: docs.length === 0,
            });
        },
    });

    return {
        FieldPath: { documentId: () => "__name__" },
        getFirestore: () => ({
            collection: () => ({ orderBy: () => query(null, 0) }),
            batch: () => {
                const writes: (() => void)[] = [];
                return {
                    update: (
                        ref: (typeof state.docs)[number],
                        patch: Record<string, unknown>
                    ) =>
                        writes.push(() => {
                            ref.data = { ...ref.data, ...patch };
                        }),
                    commit: () => {
                        for (const write of writes) {
                            write();
                        }
                        state.commits.push(writes.length);
                        return Promise.resolve();
                    },
                };
            },
        }),
    };
});

const BATCH_SIZE = 100;
const LAST_BATCH = 50;
const TOTAL = BATCH_SIZE + BATCH_SIZE + LAST_BATCH;
const LAST_NAME = `Registro ${TOTAL - 1}`;
const ID_WIDTH = 3;
const BATCHES = [BATCH_SIZE, BATCH_SIZE, LAST_BATCH];
const originalArgv = process.argv;

async function runBackfill(...flags: string[]) {
    const output: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
        output.push(String(chunk));
        return true;
    });
    process.argv = ["node", "backfill-search-terms.mjs", ...flags];
    vi.resetModules();
    await import("../scripts/backfill-search-terms.mjs");
    await vi.waitFor(() => {
        if (!output.join("").includes("scanned")) {
            throw new Error("the script has not reported yet");
        }
    });
    vi.restoreAllMocks();
    return output.join("");
}

afterEach(() => {
    process.argv = originalArgv;
    vi.unstubAllEnvs();
});

describe("backfill-search-terms script", () => {
    it("walks every batch, writes only with --apply and finds nothing on a rerun", async () => {
        vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:1");
        state.docs = Array.from({ length: TOTAL }, (_, index) => ({
            id: String(index).padStart(ID_WIDTH, "0"),
            data: { name: `Registro ${index}` },
        }));

        expect(await runBackfill()).toContain(
            `${TOTAL} scanned, ${TOTAL} would be`
        );
        expect(state.commits).toEqual([]);

        expect(await runBackfill("--apply")).toContain(`${TOTAL} updated`);
        expect(state.commits).toEqual(BATCHES);
        expect(state.docs.at(-1)?.data.searchTerms).toEqual(
            buildSearchTerms({ name: LAST_NAME }, ["name"])
        );

        expect(await runBackfill()).toContain("0 would be updated");
    });
});

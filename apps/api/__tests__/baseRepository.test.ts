import type { EntityDTO } from "@repo/sdk/src/types";
import { EntityType, UserType } from "@repo/sdk/src/types";
import { Timestamp } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
type Clause = [string, string, unknown];
type Order = [string, string];

const MISSING = Symbol("missing");

const DOCUMENT_ID_FIELD = "__name__";

/** The gRPC status Firestore attaches when `update()` targets a missing document. */
const GRPC_NOT_FOUND = 5;

/** Firestore's canonical value ordering: timestamps sort before strings. */
const VALUE_TYPE_RANK = {
    nullish: 0,
    boolean: 1,
    number: 2,
    instant: 3,
    string: 4,
    other: 5,
} as const;

/**
 * In-memory stand-in for the firebase-admin Firestore surface the repositories rely on.
 * `exists` is deliberately a boolean property (not a method, as in the client SDK) so any
 * leftover client-SDK dialect fails loudly instead of silently returning undefined.
 */
const { fakeDb } = vi.hoisted(() => {
    const collections = new Map<string, Map<string, Record<string, unknown>>>();
    const committedBatchSizes: number[] = [];
    const emittedQueries: {
        table: string;
        clauses: Clause[];
        orders: Order[];
        limit: number | null;
    }[] = [];
    let autoId = 0;

    const table = (name: string) => {
        const existing = collections.get(name);
        if (existing) {
            return existing;
        }
        const created = new Map<string, Record<string, unknown>>();
        collections.set(name, created);
        return created;
    };

    const matches = (row: Record<string, unknown>, clauses: Clause[]) =>
        clauses.every(([field, op, value]) => {
            if (op === "array-contains") {
                const list = row[field];
                return Array.isArray(list) && list.includes(value);
            }
            if (op !== "==") {
                throw new Error(`Unsupported query operator: ${op}`);
            }
            // Firestore does not return documents missing the compared field, not even for null.
            const actual = field in row ? row[field] : MISSING;
            return actual === value;
        });

    /**
     * Firestore sorts by value type before value, which is why a collection holding
     * `createdAt` both as a Timestamp and as an ISO string comes back in an order that is
     * not chronological. The ranks below follow that ordering: timestamps precede strings.
     */
    const typeRank = (value: unknown) => {
        if (value === null || value === undefined) {
            return VALUE_TYPE_RANK.nullish;
        }
        if (typeof value === "boolean") {
            return VALUE_TYPE_RANK.boolean;
        }
        if (typeof value === "number") {
            return VALUE_TYPE_RANK.number;
        }
        if (instantMillis(value) !== null) {
            return VALUE_TYPE_RANK.instant;
        }
        if (typeof value === "string") {
            return VALUE_TYPE_RANK.string;
        }
        return VALUE_TYPE_RANK.other;
    };

    function instantMillis(value: unknown): number | null {
        if (value instanceof Date) {
            return value.getTime();
        }
        if (
            typeof value === "object" &&
            value !== null &&
            typeof (value as { toDate?: unknown }).toDate === "function"
        ) {
            return (value as { toDate: () => Date }).toDate().getTime();
        }
        return null;
    }

    const compareValues = (a: unknown, b: unknown) => {
        const rankDelta = typeRank(a) - typeRank(b);
        if (rankDelta !== 0) {
            return rankDelta;
        }
        const millisA = instantMillis(a);
        if (millisA !== null) {
            return millisA - (instantMillis(b) ?? 0);
        }
        if (typeof a === "number" && typeof b === "number") {
            return a - b;
        }
        if (typeof a === "string" && typeof b === "string") {
            return a.localeCompare(b);
        }
        return 0;
    };

    type Entry = { id: string; row: Record<string, unknown> };

    const orderValue = (entry: Entry, field: string) =>
        field === DOCUMENT_ID_FIELD ? entry.id : entry.row[field];

    const compareEntries = (a: Entry, b: Entry, orders: Order[]) => {
        for (const [field, direction] of orders) {
            const delta = compareValues(
                orderValue(a, field),
                orderValue(b, field)
            );
            if (delta !== 0) {
                return direction === "desc" ? -delta : delta;
            }
        }
        return 0;
    };

    type QueryState = {
        table: string;
        clauses: Clause[];
        orders: Order[];
        limit: number | null;
        after: Entry | null;
    };

    const makeQuery = (state: QueryState) => ({
        where(field: string, op: string, value: unknown) {
            return makeQuery({
                ...state,
                clauses: [...state.clauses, [field, op, value]],
            });
        },
        orderBy(field: unknown, direction = "asc") {
            const path = typeof field === "string" ? field : DOCUMENT_ID_FIELD;
            return makeQuery({
                ...state,
                orders: [...state.orders, [path, direction] as Order],
            });
        },
        limit(count: number) {
            return makeQuery({ ...state, limit: count });
        },
        // The projection only saves bandwidth; the fake hands back whole rows.
        select() {
            return makeQuery(state);
        },
        startAfter(snapshot: { id: string; data: () => Row | undefined }) {
            return makeQuery({
                ...state,
                after: { id: snapshot.id, row: snapshot.data() ?? {} },
            });
        },
        count() {
            const { table: name, clauses } = state;

            return {
                get() {
                    emittedQueries.push({
                        table: name,
                        clauses,
                        orders: [],
                        limit: null,
                    });

                    const matched = [...table(name).values()].filter((row) =>
                        matches(row, clauses)
                    );

                    return Promise.resolve({
                        data: () => ({ count: matched.length }),
                    });
                },
            };
        },
        get() {
            const { table: name, clauses, orders, after } = state;
            const limitTo = state.limit;

            emittedQueries.push({
                table: name,
                clauses,
                orders,
                limit: limitTo,
            });

            let entries: Entry[] = [...table(name).entries()]
                .filter(([, row]) => matches(row, clauses))
                .map(([id, row]) => ({ id, row }));

            if (orders.length > 0) {
                entries.sort((a, b) => compareEntries(a, b, orders));
            }

            if (after) {
                entries = entries.filter(
                    (entry) => compareEntries(entry, after, orders) > 0
                );
            }

            if (limitTo !== null) {
                entries = entries.slice(0, limitTo);
            }

            const docs = entries.map(({ id, row }) => ({
                id,
                ref: { id, table: name },
                exists: true,
                data: () => ({ ...row }),
                get: (field: string) => row[field],
            }));

            return Promise.resolve({ docs, empty: docs.length === 0 });
        },
    });

    const db = {
        runTransaction<T>(
            work: (tx: {
                get: (ref: { get: () => unknown }) => unknown;
                update: (
                    ref: { update: (patch: Row) => unknown },
                    patch: Row
                ) => void;
            }) => Promise<T>
        ) {
            return work({
                get: (ref) => ref.get(),
                update: (ref, patch) => {
                    ref.update(patch);
                },
            });
        },
        batch() {
            const removals: { id: string; table: string }[] = [];
            const patches: {
                ref: { id: string; table: string };
                patch: Row;
            }[] = [];
            return {
                delete(ref: { id: string; table: string }) {
                    removals.push(ref);
                },
                update(ref: { id: string; table: string }, patch: Row) {
                    patches.push({ ref, patch });
                },
                commit() {
                    for (const ref of removals) {
                        table(ref.table).delete(ref.id);
                    }
                    for (const { ref, patch } of patches) {
                        const row = table(ref.table).get(ref.id);
                        table(ref.table).set(ref.id, { ...row, ...patch });
                    }
                    committedBatchSizes.push(removals.length + patches.length);
                    return Promise.resolve([]);
                },
            };
        },
        collection(name: string) {
            return {
                ...makeQuery({
                    table: name,
                    clauses: [],
                    orders: [],
                    limit: null,
                    after: null,
                }),
                doc(id: string) {
                    return {
                        id,
                        get() {
                            const row = table(name).get(id);
                            return Promise.resolve({
                                id,
                                exists: row !== undefined,
                                data: () => (row ? { ...row } : undefined),
                                get: (field: string) => row?.[field],
                            });
                        },
                        update(patch: Row) {
                            const row = table(name).get(id);
                            if (!row) {
                                return Promise.reject(
                                    Object.assign(
                                        new Error(
                                            `No document to update: ${id}`
                                        ),
                                        { code: GRPC_NOT_FOUND }
                                    )
                                );
                            }
                            table(name).set(id, { ...row, ...patch });
                            return Promise.resolve({});
                        },
                        delete() {
                            table(name).delete(id);
                            return Promise.resolve({});
                        },
                    };
                },
                add(data: Row) {
                    autoId += 1;
                    const id = `doc-${autoId}`;
                    table(name).set(id, { ...data });
                    return Promise.resolve({ id });
                },
            };
        },
        seed(name: string, id: string, row: Row) {
            table(name).set(id, row);
        },
        read(name: string, id: string) {
            return table(name).get(id);
        },
        queries: emittedQueries,
        batches: committedBatchSizes,
        count(name: string) {
            return table(name).size;
        },
        reset() {
            collections.clear();
            emittedQueries.length = 0;
            committedBatchSizes.length = 0;
            autoId = 0;
        },
    };

    return { fakeDb: db };
});

const { getUsersMock } = vi.hoisted(() => ({ getUsersMock: vi.fn() }));

vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ getUsers: getUsersMock }),
    getCurrentUser: vi.fn(),
}));

const { buildSearchTerms } = await import("@/(shared)/lib/search-terms.mjs");
const { BaseRepository, PaginationCursorError, PurgeNotFinishedError } =
    await import("@/(shared)/repositories/base.repository");
const { entityMapper } = await import("@/(shared)/mappers/entity.mapper");
const { entityRepository } = await import(
    "@/(shared)/repositories/entity.repository"
);
const { userRepository } = await import(
    "@/(shared)/repositories/user.repository"
);

const repository = new BaseRepository<EntityDTO>(
    fakeDb as never,
    "entity",
    entityMapper
);

const CREATED_AT_ISO = "2024-03-01T10:00:00.000Z";
const DOCUMENT_ID_MAX_BYTES = 1500;
const TWO_BYTE_CHAR = "é";
const CLOCK_LEAD_MS = 60_000;

function entityRow(overrides: Row = {}): Row {
    return {
        organizationId: "org-1",
        userId: "profile-1",
        name: "Acme",
        description: "an entity",
        type: EntityType.CUSTOMER,
        enabled: true,
        createdAt: new Date(CREATED_AT_ISO),
        updatedAt: new Date(CREATED_AT_ISO),
        deletedAt: null,
        ...overrides,
    };
}

/** A record written before organizations existed: the field is absent, not null. */
function unstampedRow(overrides: Row = {}): Row {
    const { organizationId: _absent, ...row } = entityRow(overrides);
    return row;
}

/** Stand-in for a firebase-admin Timestamp: only `toDate()` is relied upon. */
function adminTimestamp(iso: string) {
    return { toDate: () => new Date(iso) };
}

/**
 * Four rows of the same owner sharing one instant — the shape the emulator seed produces,
 * and the case that repeats or skips records when the cursor has no tie-break.
 */
function seedTiedEntities() {
    for (const id of ["doc-a", "doc-b", "doc-c", "doc-d"]) {
        fakeDb.seed(
            "entity",
            id,
            entityRow({ createdAt: adminTimestamp(CREATED_AT_ISO) })
        );
    }
}

function authRecord(uid: string) {
    return {
        uid,
        email: `${uid}@example.com`,
        emailVerified: true,
        displayName: null,
        photoURL: null,
        phoneNumber: null,
        disabled: false,
        metadata: {
            creationTime: "Mon, 01 Jan 2024 00:00:00 GMT",
            lastSignInTime: null,
            lastRefreshTime: null,
        },
        providerData: [],
        customClaims: null,
        tokensValidAfterTime: undefined,
    };
}

beforeEach(() => {
    fakeDb.reset();
    getUsersMock.mockReset();
    getUsersMock.mockImplementation((ids: { uid: string }[]) =>
        Promise.resolve({
            users: ids.map(({ uid }) => authRecord(uid)),
            notFound: [],
        })
    );
});

describe("BaseRepository.findById", () => {
    it("returns null for a document that does not exist", async () => {
        await expect(repository.findById("ghost")).resolves.toBeNull();
    });

    it("returns null for a soft-deleted document", async () => {
        fakeDb.seed(
            "entity",
            "e1",
            entityRow({ deletedAt: new Date("2024-04-01T00:00:00.000Z") })
        );

        await expect(repository.findById("e1")).resolves.toBeNull();
    });

    it("normalizes a Timestamp-shaped createdAt to an ISO string", async () => {
        fakeDb.seed(
            "entity",
            "e1",
            entityRow({
                createdAt: adminTimestamp(CREATED_AT_ISO),
                updatedAt: adminTimestamp(CREATED_AT_ISO),
            })
        );

        const found = await repository.findById("e1");

        expect(found?.createdAt).toBe(CREATED_AT_ISO);
        expect(found?.updatedAt).toBe(CREATED_AT_ISO);
    });

    it.each([
        ["a slash", "a/b"],
        ["two slashes", "a/b/c"],
        ["a reserved name", "__reserved__"],
        ["a single dot", "."],
        ["a double dot", ".."],
        ["ASCII over 1500 bytes", "x".repeat(DOCUMENT_ID_MAX_BYTES + 1)],
        [
            "two-byte characters over 1500 bytes",
            TWO_BYTE_CHAR.repeat(DOCUMENT_ID_MAX_BYTES / 2 + 1),
        ],
    ])(
        "returns null without touching Firestore for an id with %s",
        async (_label, id) => {
            const collectionSpy = vi.spyOn(fakeDb, "collection");

            try {
                await expect(repository.findById(id)).resolves.toBeNull();
                expect(collectionSpy).not.toHaveBeenCalled();
            } finally {
                collectionSpy.mockRestore();
            }
        }
    );

    it("still reads an id of exactly 1500 bytes", async () => {
        const collectionSpy = vi.spyOn(fakeDb, "collection");

        try {
            await expect(
                repository.findById(
                    TWO_BYTE_CHAR.repeat(DOCUMENT_ID_MAX_BYTES / 2)
                )
            ).resolves.toBeNull();
            expect(collectionSpy).toHaveBeenCalledWith("entity");
        } finally {
            collectionSpy.mockRestore();
        }
    });

    it("keeps an already-ISO createdAt untouched", async () => {
        fakeDb.seed(
            "entity",
            "e1",
            entityRow({ createdAt: CREATED_AT_ISO, updatedAt: CREATED_AT_ISO })
        );

        const found = await repository.findById("e1");

        expect(found?.createdAt).toBe(CREATED_AT_ISO);
        expect(found?.id).toBe("e1");
    });
});

describe("BaseRepository.findAll", () => {
    it("queries only documents whose deletedAt is null", async () => {
        fakeDb.seed("entity", "kept", entityRow());
        fakeDb.seed(
            "entity",
            "gone",
            entityRow({ deletedAt: new Date("2024-04-01T00:00:00.000Z") })
        );

        const rows = await repository.findAll();

        expect(rows.map((row) => row.id)).toEqual(["kept"]);
        expect(fakeDb.queries.at(-1)).toEqual({
            table: "entity",
            clauses: [["deletedAt", "==", null]],
            orders: [],
            limit: null,
        });
    });

    it("applies the row mapper, like findById does", async () => {
        fakeDb.seed(
            "entity",
            "kept",
            entityRow({ createdAt: adminTimestamp(CREATED_AT_ISO) })
        );

        const [row] = await repository.findAll();

        expect(row.createdAt).toBe(CREATED_AT_ISO);
    });

    it("falls back to the raw row when the repository has no mapper", async () => {
        const unmapped = new BaseRepository<EntityDTO>(
            fakeDb as never,
            "entity"
        );
        fakeDb.seed("entity", "kept", entityRow({ createdAt: CREATED_AT_ISO }));

        const [row] = await unmapped.findAll();

        expect(row).toMatchObject({ id: "kept", createdAt: CREATED_AT_ISO });
    });
});

describe("BaseRepository.create", () => {
    it("stamps the timestamps, clears deletedAt and returns a mapped DTO", async () => {
        const created = await repository.create({
            organizationId: "org-1",
            userId: "profile-1",
            name: "Acme",
            description: "an entity",
            type: EntityType.CUSTOMER,
            photo: null,
            attachments: [],
            genre: null,
            birthdate: null,
            enabled: true,
        });

        expect(created.id).toBe("doc-1");
        expect(created.deletedAt).toBeNull();
        expect(new Date(created.createdAt).getTime()).not.toBeNaN();
        expect(created.updatedAt).toBe(created.createdAt);

        const stored = fakeDb.read("entity", "doc-1");
        expect(stored?.deletedAt).toBeNull();
        expect(stored?.createdAt).toBeInstanceOf(Date);
    });
});

describe("BaseRepository document id precedence", () => {
    const FORGED_ID = "forged";

    function unmappedRepository() {
        return new BaseRepository<EntityDTO>(fakeDb as never, "entity");
    }

    it("findById with a mapper keeps the document id over a stored id field", async () => {
        fakeDb.seed("entity", "e1", entityRow({ id: FORGED_ID }));

        const found = await repository.findById("e1");

        expect(found?.id).toBe("e1");
    });

    it("findAll with a mapper keeps the document id over a stored id field", async () => {
        fakeDb.seed("entity", "e1", entityRow({ id: FORGED_ID }));

        const rows = await repository.findAll();

        expect(rows.map((row) => row.id)).toEqual(["e1"]);
    });

    it("findAll without a mapper keeps the document id over a stored id field", async () => {
        fakeDb.seed("entity", "e1", entityRow({ id: FORGED_ID }));

        const rows = await unmappedRepository().findAll();

        expect(rows.map((row) => row.id)).toEqual(["e1"]);
    });

    it("findById without a mapper keeps the document id over a stored id field", async () => {
        fakeDb.seed("entity", "e1", entityRow({ id: FORGED_ID }));

        const found = await unmappedRepository().findById("e1");

        expect(found?.id).toBe("e1");
    });

    it("paginate keeps the document id over a stored id field", async () => {
        fakeDb.seed("entity", "e1", entityRow({ id: FORGED_ID }));

        const page = await entityRepository.listByOrganization("org-1", {
            limit: 20,
            cursorId: null,
        });

        expect(page.items.map((row) => row.id)).toEqual(["e1"]);
    });

    it("create returns the generated id even if the payload carries one", async () => {
        const created = await repository.create({
            id: FORGED_ID,
            organizationId: "org-1",
            userId: "profile-1",
            name: "Acme",
            description: "an entity",
            type: EntityType.CUSTOMER,
            photo: null,
            attachments: [],
            genre: null,
            birthdate: null,
            enabled: true,
        } as never);

        expect(created.id).toBe("doc-1");
    });

    it("findByReferenceId resolves the profile by its document id, not a stored id field", async () => {
        fakeDb.seed("user", "p1", {
            id: "victim",
            reference_id: "auth-uid-1",
            type: "common",
            deletedAt: null,
        });

        const profile = await userRepository.findByReferenceId("auth-uid-1");

        expect(profile?.id).toBe("p1");
    });
});

describe("BaseRepository.update and delete", () => {
    it("returns the id and refreshes updatedAt", async () => {
        fakeDb.seed("entity", "e1", entityRow());

        const id = await repository.update({ id: "e1", name: "Renamed" });

        expect(id).toBe("e1");
        const stored = fakeDb.read("entity", "e1");
        expect(stored?.name).toBe("Renamed");
        expect(stored?.updatedAt).toBeInstanceOf(Date);
    });

    it("leaves createdAt in the stored type instead of writing the mapped string back", async () => {
        const storedInstant = adminTimestamp(CREATED_AT_ISO);
        fakeDb.seed("entity", "e1", entityRow({ createdAt: storedInstant }));

        await repository.update({ id: "e1", name: "Renamed" });
        await repository.update({ id: "e1", name: "Renamed again" });

        expect(fakeDb.read("entity", "e1")?.createdAt).toBe(storedInstant);
    });

    it("writes only the fields it was given", async () => {
        fakeDb.seed("entity", "e1", entityRow());

        await repository.update({ id: "e1", name: "Renamed" });

        const stored = fakeDb.read("entity", "e1");
        expect(stored?.name).toBe("Renamed");
        expect(stored?.description).toBe("an entity");
    });

    it("soft-deletes instead of removing the document", async () => {
        fakeDb.seed("entity", "e1", entityRow());

        await repository.delete("e1");

        const stored = fakeDb.read("entity", "e1");
        expect(stored).toBeDefined();
        expect(stored?.deletedAt).toBeInstanceOf(Date);
        await expect(repository.findById("e1")).resolves.toBeNull();
    });
});

describe("BaseRepository.updateIfUnchanged", () => {
    const reachable = (current: EntityDTO) =>
        current.organizationId === "org-1";
    const unreachable = (current: EntityDTO) =>
        current.organizationId === "org-2";
    const rename = (expected: string, isReachable = reachable) =>
        repository.updateIfUnchanged(
            { id: "e1", name: "Renamed" },
            expected,
            isReachable
        );
    const stored = () => fakeDb.read("entity", "e1");
    const stampOf = () => (stored()?.updatedAt as Date).getTime();

    it.each([
        ["a Date", new Date(CREATED_AT_ISO), CREATED_AT_ISO],
        [
            "a Timestamp with digits past the millisecond",
            adminTimestamp("2024-03-01T10:00:00.000456Z"),
            CREATED_AT_ISO,
        ],
        [
            "an old ISO string without milliseconds",
            "2024-03-01T10:00:00Z",
            "2024-03-01T10:00:00Z",
        ],
        ["absent", undefined, new Date(0).toISOString()],
    ])(
        "writes over the version it was read at, stored as %s",
        async (_label, updatedAt, expected) => {
            fakeDb.seed("entity", "e1", entityRow({ updatedAt }));

            const result = await rename(expected);

            expect(result.status).toBe("updated");
            expect(stored()?.name).toBe("Renamed");
        }
    );

    it("answers the record as it was before the write", async () => {
        fakeDb.seed("entity", "e1", entityRow());

        const result = await rename(CREATED_AT_ISO);

        expect(result.status === "updated" && result.previous.name).toBe(
            "Acme"
        );
    });

    it("writes nothing over another version", async () => {
        fakeDb.seed("entity", "e1", entityRow());

        await expect(rename("2020-01-01T00:00:00.000Z")).resolves.toEqual({
            status: "changed",
        });
        expect(stored()?.name).toBe("Acme");
    });

    it.each([
        ["soft-deleted", { deletedAt: new Date() }, reachable],
        ["out of reach", {}, unreachable],
    ])(
        "answers not-found for a %s record, whatever the version",
        async (_label, overrides, isReachable) => {
            fakeDb.seed("entity", "e1", entityRow(overrides));

            for (const expected of [CREATED_AT_ISO, "stale"]) {
                await expect(rename(expected, isReachable)).resolves.toEqual({
                    status: "not-found",
                });
            }
            expect(stored()?.name).toBe("Acme");
        }
    );

    it.each(["missing", "a/b"])(
        "answers not-found for the id %s",
        async (id) => {
            await expect(
                repository.updateIfUnchanged(
                    { id, name: "x" },
                    CREATED_AT_ISO,
                    reachable
                )
            ).resolves.toEqual({ status: "not-found" });
        }
    );

    it("stamps after the version it replaces, even with the clock behind", async () => {
        const ahead = new Date(Date.now() + CLOCK_LEAD_MS);
        fakeDb.seed("entity", "e1", entityRow({ updatedAt: ahead }));

        await rename(ahead.toISOString());

        expect(stampOf()).toBe(ahead.getTime() + 1);
    });

    it("rewrites the search terms of a renamed record", async () => {
        fakeDb.seed("entity", "e1", entityRow());

        await rename(CREATED_AT_ISO);

        expect(stored()?.searchTerms).toContain("renamed");
    });

    it("rewrites the search terms when a rename travels with files", async () => {
        fakeDb.seed("entity", "e1", entityRow({ attachments: [] }));

        await entityRepository.updateWithAttachments({
            id: "e1",
            organizationId: "org-1",
            fields: { name: "Renamed" },
            add: [
                {
                    id: "f1",
                    name: "contract.pdf",
                    contentType: "application/pdf",
                    size: 1,
                },
            ],
            removeIds: [],
            maxFiles: 10,
            expectedUpdatedAt: CREATED_AT_ISO,
        });

        expect(stored()?.searchTerms).toContain("renamed");
    });
});

describe("BaseRepository.findByIdIncludingDeleted", () => {
    it("hands back a soft-deleted document that findById hides", async () => {
        const deletedAt = new Date("2024-04-01T00:00:00.000Z");
        fakeDb.seed("entity", "e1", entityRow({ deletedAt }));

        const found = await repository.findByIdIncludingDeleted("e1");

        expect(found?.id).toBe("e1");
        expect(found?.deletedAt).toBe(deletedAt.toISOString());
        await expect(repository.findById("e1")).resolves.toBeNull();
    });

    it("hands back an active document", async () => {
        fakeDb.seed("entity", "e1", entityRow());

        const found = await repository.findByIdIncludingDeleted("e1");

        expect(found?.deletedAt).toBeNull();
    });

    it("returns null for a document that does not exist", async () => {
        await expect(
            repository.findByIdIncludingDeleted("ghost")
        ).resolves.toBeNull();
    });

    it.each([
        ["a slash", "a/b"],
        ["a reserved name", "__reserved__"],
    ])(
        "returns null without touching Firestore for an id with %s",
        async (_label, id) => {
            const collectionSpy = vi.spyOn(fakeDb, "collection");

            try {
                await expect(
                    repository.findByIdIncludingDeleted(id)
                ).resolves.toBeNull();
                expect(collectionSpy).not.toHaveBeenCalled();
            } finally {
                collectionSpy.mockRestore();
            }
        }
    );
});

describe("BaseRepository.restore", () => {
    it("writes deletedAt as null, not as an absent field, and refreshes updatedAt", async () => {
        const deletedAt = new Date("2024-04-01T00:00:00.000Z");
        fakeDb.seed("entity", "e1", entityRow({ deletedAt }));

        await expect(repository.restore("e1")).resolves.toBe(true);

        const stored = fakeDb.read("entity", "e1");
        expect(stored && "deletedAt" in stored).toBe(true);
        expect(stored?.deletedAt).toBeNull();
        expect(stored?.updatedAt).toBeInstanceOf(Date);
        expect((stored?.updatedAt as Date).getTime()).toBeGreaterThan(
            new Date(CREATED_AT_ISO).getTime()
        );
        expect(stored?.name).toBe("Acme");
        await expect(repository.findById("e1")).resolves.not.toBeNull();
    });

    it("brings the record back into the active-record query", async () => {
        fakeDb.seed("entity", "e1", entityRow());
        await repository.delete("e1");
        expect(await repository.findAll()).toHaveLength(0);

        await repository.restore("e1");

        expect((await repository.findAll()).map((row) => row.id)).toEqual([
            "e1",
        ]);
    });

    it("answers false when the document no longer exists", async () => {
        await expect(repository.restore("ghost")).resolves.toBe(false);
    });

    it.each([
        ["a slash", "a/b"],
        ["a reserved name", "__reserved__"],
    ])(
        "answers false without touching Firestore for an id with %s",
        async (_label, id) => {
            const collectionSpy = vi.spyOn(fakeDb, "collection");

            try {
                await expect(repository.restore(id)).resolves.toBe(false);
                expect(collectionSpy).not.toHaveBeenCalled();
            } finally {
                collectionSpy.mockRestore();
            }
        }
    );

    it("rethrows any other Firestore failure", async () => {
        const failure = Object.assign(new Error("unavailable"), { code: 14 });
        const collectionSpy = vi.spyOn(fakeDb, "collection").mockReturnValue({
            doc: () => ({ update: () => Promise.reject(failure) }),
        } as never);

        try {
            await expect(repository.restore("e1")).rejects.toBe(failure);
        } finally {
            collectionSpy.mockRestore();
        }
    });
});

describe("EntityRepository.listByOrganization", () => {
    const firstPage = { limit: 20, cursorId: null };

    it("scopes by organization, drops soft-deleted rows and sorts by createdAt desc", async () => {
        fakeDb.seed(
            "entity",
            "older",
            entityRow({ createdAt: adminTimestamp("2024-01-01T00:00:00.000Z") })
        );
        fakeDb.seed(
            "entity",
            "newer",
            entityRow({ createdAt: adminTimestamp("2024-06-01T00:00:00.000Z") })
        );
        fakeDb.seed(
            "entity",
            "removed",
            entityRow({ deletedAt: new Date("2024-07-01T00:00:00.000Z") })
        );
        fakeDb.seed(
            "entity",
            "other-organization",
            entityRow({ organizationId: "org-2" })
        );
        fakeDb.seed(
            "entity",
            "by-another-member",
            entityRow({
                userId: "profile-2",
                createdAt: adminTimestamp("2024-03-01T00:00:00.000Z"),
            })
        );
        fakeDb.seed("entity", "unstamped", unstampedRow());

        const page = await entityRepository.listByOrganization(
            "org-1",
            firstPage
        );

        expect(page.items.map((row) => row.id)).toEqual([
            "newer",
            "by-another-member",
            "older",
        ]);
        expect(page.nextCursorId).toBeNull();
    });

    it("pushes the soft-delete filter, the ordering and the size into the query", async () => {
        fakeDb.seed("entity", "kept", entityRow());

        await entityRepository.listByOrganization("org-1", {
            limit: 2,
            cursorId: null,
        });

        expect(fakeDb.queries.at(-1)).toEqual({
            table: "entity",
            clauses: [
                ["organizationId", "==", "org-1"],
                ["deletedAt", "==", null],
            ],
            orders: [
                ["createdAt", "desc"],
                [DOCUMENT_ID_FIELD, "desc"],
            ],
            // One more than asked, which is how the page learns there is a next one
            // without counting the collection.
            limit: 3,
        });
    });

    it("hands back the requested size plus a cursor when more rows exist", async () => {
        seedTiedEntities();

        const page = await entityRepository.listByOrganization("org-1", {
            limit: 2,
            cursorId: null,
        });

        expect(page.items.map((row) => row.id)).toEqual(["doc-d", "doc-c"]);
        expect(page.nextCursorId).toBe("doc-c");
    });

    it("walks every row exactly once when createdAt is identical across the page break", async () => {
        seedTiedEntities();

        const first = await entityRepository.listByOrganization("org-1", {
            limit: 2,
            cursorId: null,
        });
        const second = await entityRepository.listByOrganization("org-1", {
            limit: 2,
            cursorId: first.nextCursorId,
        });

        expect([...first.items, ...second.items].map((row) => row.id)).toEqual([
            "doc-d",
            "doc-c",
            "doc-b",
            "doc-a",
        ]);
        expect(second.nextCursorId).toBeNull();
    });

    it("keeps anchoring on a row that was soft-deleted after the page was served", async () => {
        seedTiedEntities();
        fakeDb.seed(
            "entity",
            "doc-c",
            entityRow({
                createdAt: adminTimestamp(CREATED_AT_ISO),
                deletedAt: new Date("2024-07-01T00:00:00.000Z"),
            })
        );

        const page = await entityRepository.listByOrganization("org-1", {
            limit: 2,
            cursorId: "doc-c",
        });

        expect(page.items.map((row) => row.id)).toEqual(["doc-b", "doc-a"]);
    });

    it("refuses a cursor whose anchor is not there", async () => {
        seedTiedEntities();

        await expect(
            entityRepository.listByOrganization("org-1", {
                limit: 2,
                cursorId: "never-existed",
            })
        ).rejects.toBeInstanceOf(PaginationCursorError);
    });

    it("never returns another organization's rows when the cursor points at their document", async () => {
        seedTiedEntities();
        fakeDb.seed(
            "entity",
            "doc-intruder",
            entityRow({
                createdAt: adminTimestamp(CREATED_AT_ISO),
                organizationId: "org-2",
            })
        );

        const page = await entityRepository.listByOrganization("org-1", {
            limit: 20,
            cursorId: "doc-intruder",
        });

        expect(page.items.map((row) => row.id)).toEqual([
            "doc-d",
            "doc-c",
            "doc-b",
            "doc-a",
        ]);
        expect(page.items.every((row) => row.organizationId === "org-1")).toBe(
            true
        );
    });
});

describe("UserRepository.findByReferenceId", () => {
    it("emits both equality filters and returns the profile", async () => {
        fakeDb.seed("user", "p1", {
            reference_id: "auth-uid-1",
            type: "common",
            deletedAt: null,
        });

        const profile = await userRepository.findByReferenceId("auth-uid-1");

        expect(profile?.id).toBe("p1");
        expect(fakeDb.queries.at(-1)).toEqual({
            table: "user",
            clauses: [
                ["reference_id", "==", "auth-uid-1"],
                ["deletedAt", "==", null],
            ],
            orders: [],
            limit: null,
        });
    });

    it("returns null when no profile matches", async () => {
        await expect(
            userRepository.findByReferenceId("auth-uid-missing")
        ).resolves.toBeNull();
    });

    it("hands back the stored instants as Date", async () => {
        fakeDb.seed("user", "p1", {
            reference_id: "auth-uid-1",
            type: "common",
            createdAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            updatedAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            deletedAt: null,
        });

        const profile = await userRepository.findByReferenceId("auth-uid-1");

        expect(profile?.createdAt).toBeInstanceOf(Date);
        expect(profile?.createdAt.toISOString()).toBe(CREATED_AT_ISO);
        expect(profile?.updatedAt).toBeInstanceOf(Date);
        expect(profile?.deletedAt).toBeNull();
    });
});

describe("UserRepository.findById", () => {
    it("hands back the stored instants as Date", async () => {
        fakeDb.seed("user", "p1", {
            reference_id: "auth-uid-1",
            type: "common",
            createdAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            updatedAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            deletedAt: null,
        });

        const profile = await userRepository.findById("p1");

        expect(profile?.id).toBe("p1");
        expect(profile?.createdAt).toBeInstanceOf(Date);
        expect(profile?.createdAt.toISOString()).toBe(CREATED_AT_ISO);
        expect(profile?.updatedAt).toBeInstanceOf(Date);
    });

    it("answers null for a soft-deleted profile", async () => {
        fakeDb.seed("user", "p1", {
            reference_id: "auth-uid-1",
            type: "common",
            createdAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            updatedAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            deletedAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
        });

        await expect(userRepository.findById("p1")).resolves.toBeNull();
    });
});

describe("UserRepository.listPage over the Firestore driver", () => {
    const PAGE = { limit: 20, cursorId: null };
    const PROFILES = 300;

    function seedProfile(id: string, referenceId: string, type: UserType) {
        fakeDb.seed("user", id, {
            reference_id: referenceId,
            type,
            createdAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            updatedAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            deletedAt: null,
        });
    }

    it("serializes the stored timestamps and merges the auth account", async () => {
        seedProfile("p1", "auth-1", UserType.COMMON);

        const { items } = await userRepository.listPage({}, PAGE);

        expect(items[0].id).toBe("p1");
        expect(items[0].email).toBe("auth-1@example.com");
        expect(items[0].createdAt).toBe(CREATED_AT_ISO);
        expect(JSON.stringify(items)).not.toContain("_seconds");
    });

    it("reads one page, not the collection", async () => {
        for (let index = 0; index < PROFILES; index += 1) {
            seedProfile(`p${index}`, `auth-${index}`, UserType.COMMON);
        }

        const page = await userRepository.listPage({}, PAGE);

        expect(page.items).toHaveLength(PAGE.limit);
        expect(page.nextCursorId).not.toBeNull();
        expect(fakeDb.queries.map((query) => query.limit)).toEqual([
            PAGE.limit + 1,
        ]);
        expect(getUsersMock).toHaveBeenCalledTimes(1);
        expect(getUsersMock.mock.calls[0][0]).toHaveLength(PAGE.limit);
    });

    it("leaves out soft-deleted profiles", async () => {
        seedProfile("p1", "auth-1", UserType.COMMON);
        fakeDb.seed("user", "p2", {
            reference_id: "auth-2",
            type: UserType.COMMON,
            createdAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            deletedAt: Timestamp.fromDate(new Date("2024-04-01T00:00:00.000Z")),
        });

        const { items } = await userRepository.listPage({}, PAGE);

        expect(items.map((user) => user.id)).toEqual(["p1"]);
    });

    it("keeps only the requested type", async () => {
        seedProfile("p1", "auth-1", UserType.COMMON);
        seedProfile("p2", "auth-2", UserType.ADMIN);

        const { items } = await userRepository.listPage(
            { type: UserType.ADMIN },
            PAGE
        );

        expect(items.map((user) => user.id)).toEqual(["p2"]);
        expect(getUsersMock.mock.calls[0][0]).toEqual([{ uid: "auth-2" }]);
    });
});

describe("UserRepository.update and delete", () => {
    function seedProfile() {
        fakeDb.seed("user", "p1", {
            reference_id: "auth-1",
            type: UserType.COMMON,
            createdAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            updatedAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            deletedAt: null,
        });
    }

    it("update writes only the given fields", async () => {
        seedProfile();

        await userRepository.update({ id: "p1", type: UserType.ADMIN });

        const stored = fakeDb.read("user", "p1");
        expect(stored?.type).toBe(UserType.ADMIN);
        expect(stored?.createdAt).toBeInstanceOf(Timestamp);
        expect(stored?.updatedAt).toBeInstanceOf(Date);
    });

    it("soft-deletes the profile instead of removing the document", async () => {
        seedProfile();

        await userRepository.delete("p1");

        expect(fakeDb.read("user", "p1")?.deletedAt).toBeInstanceOf(Date);
        await expect(userRepository.findById("p1")).resolves.toBeNull();
        await expect(
            userRepository.findByReferenceId("auth-1")
        ).resolves.toBeNull();
    });
});

describe("UserRepository.touchLastAccess", () => {
    const ACCESS_AT_ISO = "2026-09-17T14:45:00.000Z";

    function seedProfile() {
        fakeDb.seed("user", "p1", {
            reference_id: "auth-1",
            type: UserType.COMMON,
            createdAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            updatedAt: Timestamp.fromDate(new Date(CREATED_AT_ISO)),
            deletedAt: null,
        });
    }

    it("writes the stamp on the profile document", async () => {
        seedProfile();

        await userRepository.touchLastAccess("p1", new Date(ACCESS_AT_ISO));

        const stored = fakeDb.read("user", "p1");
        expect((stored?.lastAccessAt as Date).toISOString()).toBe(
            ACCESS_AT_ISO
        );
    });

    /**
     * An access is not an edit of the profile: `updatedAt` has to stay on the instant of
     * the last real change, which is what the screens that show it mean by the word.
     */
    it("leaves updatedAt on the instant of the last real edit", async () => {
        seedProfile();

        await userRepository.touchLastAccess("p1", new Date(ACCESS_AT_ISO));

        const stored = fakeDb.read("user", "p1");
        expect(stored?.updatedAt).toBeInstanceOf(Timestamp);
        expect((stored?.updatedAt as Timestamp).toDate().toISOString()).toBe(
            CREATED_AT_ISO
        );
    });

    it("touches no other field of the profile", async () => {
        seedProfile();

        await userRepository.touchLastAccess("p1", new Date(ACCESS_AT_ISO));

        const stored = fakeDb.read("user", "p1");
        expect(stored?.type).toBe(UserType.COMMON);
        expect(stored?.reference_id).toBe("auth-1");
        expect(stored?.deletedAt).toBeNull();
    });
});

describe("EntityRepository.summaryByOrganization", () => {
    const LIVE_OWNED_ENTITIES = 3;
    const AGGREGATIONS_PER_SUMMARY = 5;

    function seedSummaryFixture() {
        fakeDb.seed(
            "entity",
            "own-franchise",
            entityRow({ type: EntityType.FRANCHISE })
        );
        fakeDb.seed(
            "entity",
            "own-customer",
            entityRow({ type: EntityType.CUSTOMER })
        );
        fakeDb.seed(
            "entity",
            "own-collaborator-off",
            entityRow({ type: EntityType.COLLABORATOR, enabled: false })
        );
        fakeDb.seed(
            "entity",
            "own-deleted",
            entityRow({ type: EntityType.CUSTOMER, deletedAt: new Date() })
        );
        fakeDb.seed(
            "entity",
            "another-organization",
            entityRow({ organizationId: "org-2", type: EntityType.CUSTOMER })
        );
    }

    it("counts only the organization's live records", async () => {
        seedSummaryFixture();

        const summary = await entityRepository.summaryByOrganization("org-1");

        expect(summary.total).toBe(LIVE_OWNED_ENTITIES);
        expect(summary.enabled).toBe(2);
        expect(summary.byType).toEqual({
            franchise: 1,
            customer: 1,
            collaborator: 1,
        });
    });

    it("scopes every count by organization and soft delete", async () => {
        seedSummaryFixture();

        await entityRepository.summaryByOrganization("org-1");

        expect(fakeDb.queries).toHaveLength(AGGREGATIONS_PER_SUMMARY);
        for (const query of fakeDb.queries) {
            expect(query.table).toBe("entity");
            expect(query.clauses).toEqual(
                expect.arrayContaining([
                    ["organizationId", "==", "org-1"],
                    ["deletedAt", "==", null],
                ])
            );
        }
    });

    it("takes the total from its own count, not from the sum of the types", async () => {
        fakeDb.seed(
            "entity",
            "typed",
            entityRow({ type: EntityType.CUSTOMER })
        );
        // Written outside the API, so it carries no `type` and falls out of all three
        // per-type counts. The total is what must not lose it.
        fakeDb.seed("entity", "untyped", {
            organizationId: "org-1",
            userId: "profile-1",
            name: "No type",
            enabled: true,
            createdAt: new Date(CREATED_AT_ISO),
            updatedAt: new Date(CREATED_AT_ISO),
            deletedAt: null,
        });

        const summary = await entityRepository.summaryByOrganization("org-1");

        expect(summary.total).toBe(2);
        expect(
            summary.byType.franchise +
                summary.byType.customer +
                summary.byType.collaborator
        ).toBe(1);
    });

    it("never reads the documents it is counting", async () => {
        seedSummaryFixture();

        await entityRepository.summaryByOrganization("org-1");

        expect(fakeDb.queries.every((query) => query.limit === null)).toBe(
            true
        );
        expect(fakeDb.queries.every((query) => query.orders.length === 0)).toBe(
            true
        );
    });
});

describe("UserRepository.summary", () => {
    const LIVE_PROFILES = 3;

    function profileRow(overrides: Row = {}): Row {
        return {
            reference_id: "auth-1",
            type: UserType.COMMON,
            createdAt: new Date(CREATED_AT_ISO),
            updatedAt: new Date(CREATED_AT_ISO),
            deletedAt: null,
            ...overrides,
        };
    }

    it("counts live profiles by type", async () => {
        fakeDb.seed("user", "p1", profileRow({ type: UserType.ADMIN }));
        fakeDb.seed("user", "p2", profileRow());
        fakeDb.seed("user", "p3", profileRow());
        fakeDb.seed("user", "p4", profileRow({ deletedAt: new Date() }));

        const summary = await userRepository.summary();

        expect(summary.total).toBe(LIVE_PROFILES);
        expect(summary.byType).toEqual({ admin: 1, common: 2 });
    });

    it("counts a profile whose Firebase Auth account is gone, unlike the listing", async () => {
        fakeDb.seed("user", "p1", profileRow());
        getUsersMock.mockResolvedValue({ users: [], notFound: [] });

        await expect(
            userRepository.listPage({}, { limit: 20, cursorId: null })
        ).resolves.toMatchObject({ items: [] });
        await expect(userRepository.summary()).resolves.toMatchObject({
            total: 1,
        });
    });
});

/** Exposes the protected sweep so the bounded loop can be exercised directly. */
class PurgeableRepository extends BaseRepository<EntityDTO> {
    purgeEverything(): Promise<number> {
        return this.purgeAll(
            this.db.collection(this.table) as unknown as Parameters<
                PurgeableRepository["purgeAll"]
            >[0]
        );
    }
}

/**
 * A collection whose batch deletes never take effect, so every pass reads a full page
 * again. It is the shape of a sweep that would spin forever without a pass ceiling.
 */
function undrainableDb() {
    const PAGE = 500;
    const state = { committedBatches: 0 };

    const page = Array.from({ length: PAGE }, (_, index) => ({
        id: `stuck-${index}`,
        ref: { id: `stuck-${index}` },
        exists: true,
        data: () => ({}),
    }));

    const query = {
        where: () => query,
        orderBy: () => query,
        startAfter: () => query,
        limit: () => query,
        get: () => Promise.resolve({ docs: page, empty: false }),
    };

    const db = {
        collection: () => query,
        batch: () => ({
            delete: () => {
                // Nothing leaves the collection, on purpose.
            },
            commit: () => {
                state.committedBatches += 1;
                return Promise.resolve([]);
            },
        }),
    };

    return {
        db,
        get committedBatches() {
            return state.committedBatches;
        },
    };
}

describe("purge vs. delete", () => {
    const BATCH_LIMIT = 500;

    it("keeps `delete` a soft delete, stamping instead of removing", async () => {
        fakeDb.seed("entity", "e1", entityRow());

        await repository.delete("e1");

        expect(fakeDb.read("entity", "e1")).toBeDefined();
        expect(fakeDb.read("entity", "e1")?.deletedAt).toBeInstanceOf(Date);
    });

    it("removes the profile document for good", async () => {
        fakeDb.seed("user", "p1", {
            reference_id: "auth-1",
            type: UserType.COMMON,
            phone: "+55 51 99999-0000",
            lastAccessAt: new Date(CREATED_AT_ISO),
            deletedAt: null,
        });

        await userRepository.purgeProfile("p1");

        expect(fakeDb.read("user", "p1")).toBeUndefined();
    });

    it("erases the organization's records, soft-deleted ones included and whoever wrote them", async () => {
        fakeDb.seed("entity", "e1", entityRow());
        fakeDb.seed(
            "entity",
            "e2",
            entityRow({ deletedAt: new Date("2024-04-01T00:00:00.000Z") })
        );
        fakeDb.seed("entity", "e3", entityRow({ userId: "profile-2" }));
        fakeDb.seed("entity", "e4", entityRow({ organizationId: "org-2" }));

        const removed = await entityRepository.purgeByOrganization("org-1");

        expect(removed).toBe(["e1", "e2", "e3"].length);
        expect(fakeDb.read("entity", "e1")).toBeUndefined();
        expect(fakeDb.read("entity", "e2")).toBeUndefined();
        expect(fakeDb.read("entity", "e3")).toBeUndefined();
        expect(fakeDb.read("entity", "e4")).toBeDefined();
    });

    it("erases only the person's unstamped records, never a stamped one", async () => {
        fakeDb.seed("entity", "legacy", unstampedRow());
        fakeDb.seed("entity", "home", entityRow());
        fakeDb.seed(
            "entity",
            "elsewhere",
            entityRow({ organizationId: "org-2" })
        );
        fakeDb.seed(
            "entity",
            "legacy-of-someone-else",
            unstampedRow({ userId: "profile-2" })
        );

        const removed =
            await entityRepository.purgeUnscopedByUserId("profile-1");

        expect(removed).toBe(1);
        expect(fakeDb.read("entity", "legacy")).toBeUndefined();
        expect(fakeDb.read("entity", "home")).toBeDefined();
        expect(fakeDb.read("entity", "elsewhere")).toBeDefined();
        expect(fakeDb.read("entity", "legacy-of-someone-else")).toBeDefined();
    });

    it("drains the collection in batches of 500", async () => {
        for (let index = 0; index < BATCH_LIMIT + 1; index++) {
            fakeDb.seed("entity", `e${index}`, entityRow());
        }

        const removed = await entityRepository.purgeByOrganization("org-1");

        expect(removed).toBe(BATCH_LIMIT + 1);
        expect(fakeDb.batches).toEqual([BATCH_LIMIT, 1]);
        expect(fakeDb.count("entity")).toBe(0);
    });

    it("never orders the erasure query, so it needs no composite index", async () => {
        fakeDb.seed("entity", "e1", entityRow());

        await entityRepository.purgeByOrganization("org-1");
        await entityRepository.purgeUnscopedByUserId("profile-1");

        for (const query of fakeDb.queries.filter(
            (emitted) => emitted.table === "entity"
        )) {
            expect(query.orders).toEqual([]);
        }
    });

    it("stops and reports instead of looping when the query never drains", async () => {
        const MAX_PASSES = 100;
        const undrainable = undrainableDb();
        const repositoryOverUndrainable = new PurgeableRepository(
            undrainable.db as never,
            "entity"
        );

        await expect(
            repositoryOverUndrainable.purgeEverything()
        ).rejects.toBeInstanceOf(PurgeNotFinishedError);
        expect(undrainable.committedBatches).toBe(MAX_PASSES);
    });
});

describe("EntityRepository.findAllByUserId", () => {
    it("reads every record of the owner, soft-deleted ones included", async () => {
        fakeDb.seed("entity", "e1", entityRow());
        fakeDb.seed(
            "entity",
            "e2",
            entityRow({ deletedAt: new Date("2024-04-01T00:00:00.000Z") })
        );
        fakeDb.seed("entity", "e3", entityRow({ userId: "profile-2" }));

        const page = await entityRepository.findAllByUserId("profile-1", 10);

        expect(page.items.map((item) => item.id).sort()).toEqual(["e1", "e2"]);
        expect(page.truncated).toBe(false);
    });

    it("reports truncation instead of silently dropping records", async () => {
        fakeDb.seed("entity", "e1", entityRow());
        fakeDb.seed("entity", "e2", entityRow());

        const page = await entityRepository.findAllByUserId("profile-1", 1);

        expect(page.items).toHaveLength(1);
        expect(page.truncated).toBe(true);
    });
});

describe("EntityRepository.findInOrganization", () => {
    it("hands back a record of the organization, whoever created it", async () => {
        fakeDb.seed("entity", "e1", entityRow({ userId: "profile-2" }));

        const row = await entityRepository.findInOrganization("e1", "org-1");

        expect(row?.id).toBe("e1");
        expect(row?.organizationId).toBe("org-1");
    });

    it.each([
        ["of another organization", entityRow({ organizationId: "org-2" })],
        ["soft-deleted", entityRow({ deletedAt: new Date(CREATED_AT_ISO) })],
        ["not stamped yet", unstampedRow()],
    ])("answers null for a record %s", async (_label, row) => {
        fakeDb.seed("entity", "e1", row);

        expect(
            await entityRepository.findInOrganization("e1", "org-1")
        ).toBeNull();
    });

    /** An unstamped record maps to an empty id; an empty scope must not match it. */
    it("answers null for an empty organization id", async () => {
        fakeDb.seed("entity", "e1", unstampedRow());

        expect(await entityRepository.findInOrganization("e1", "")).toBeNull();
    });
});

describe("EntityRepository.findInOrganizationIncludingDeleted", () => {
    it("hands back a soft-deleted record of the organization", async () => {
        fakeDb.seed(
            "entity",
            "e1",
            entityRow({ deletedAt: new Date(CREATED_AT_ISO) })
        );

        const row = await entityRepository.findInOrganizationIncludingDeleted(
            "e1",
            "org-1"
        );

        expect(row?.id).toBe("e1");
        expect(row?.deletedAt).toBe(CREATED_AT_ISO);
    });

    it.each([
        [
            "of another organization",
            entityRow({
                organizationId: "org-2",
                deletedAt: new Date(CREATED_AT_ISO),
            }),
        ],
        ["not stamped yet", unstampedRow()],
    ])("answers null for a record %s", async (_label, row) => {
        fakeDb.seed("entity", "e1", row);

        expect(
            await entityRepository.findInOrganizationIncludingDeleted(
                "e1",
                "org-1"
            )
        ).toBeNull();
    });

    it("answers null for an empty organization id", async () => {
        fakeDb.seed("entity", "e1", unstampedRow());

        expect(
            await entityRepository.findInOrganizationIncludingDeleted("e1", "")
        ).toBeNull();
    });
});

describe("EntityRepository.claimUnscopedByUserId", () => {
    it("stamps only the person's unstamped records and leaves updatedAt alone", async () => {
        const untouched = new Date("2023-05-05T00:00:00.000Z");
        fakeDb.seed("entity", "legacy", unstampedRow({ updatedAt: untouched }));
        fakeDb.seed(
            "entity",
            "legacy-deleted",
            unstampedRow({ deletedAt: new Date(CREATED_AT_ISO) })
        );
        fakeDb.seed(
            "entity",
            "elsewhere",
            entityRow({ organizationId: "org-2" })
        );
        fakeDb.seed(
            "entity",
            "someone-else",
            unstampedRow({ userId: "profile-2" })
        );

        const outcome = await entityRepository.claimUnscopedByUserId(
            "profile-1",
            "org-1"
        );

        expect(outcome).toBe("finished");
        expect(fakeDb.read("entity", "legacy")).toMatchObject({
            organizationId: "org-1",
            updatedAt: untouched,
        });
        expect(fakeDb.read("entity", "legacy-deleted")?.organizationId).toBe(
            "org-1"
        );
        expect(fakeDb.read("entity", "elsewhere")?.organizationId).toBe(
            "org-2"
        );
        expect(fakeDb.read("entity", "someone-else")).not.toHaveProperty(
            "organizationId"
        );
    });

    it("writes nothing on a second pass", async () => {
        fakeDb.seed("entity", "legacy", unstampedRow());

        await entityRepository.claimUnscopedByUserId("profile-1", "org-1");
        const batchesAfterFirst = fakeDb.batches.length;
        await entityRepository.claimUnscopedByUserId("profile-1", "org-1");

        expect(fakeDb.batches).toHaveLength(batchesAfterFirst);
    });

    it("needs no composite index: one equality, no ordering", async () => {
        fakeDb.seed("entity", "legacy", unstampedRow());

        await entityRepository.claimUnscopedByUserId("profile-1", "org-1");

        expect(fakeDb.queries.at(-1)).toMatchObject({
            table: "entity",
            clauses: [["userId", "==", "profile-1"]],
            orders: [],
        });
    });
});

const newEntity = (name: string) => ({
    organizationId: "org-1",
    userId: "profile-1",
    name,
    description: "an entity",
    type: EntityType.CUSTOMER,
    photo: null,
    attachments: [],
    genre: null,
    birthdate: null,
    enabled: true,
});

describe("BaseRepository search terms", () => {
    const storedTerms = (id: string) => fakeDb.read("entity", id)?.searchTerms;

    it("stores them on create and keeps them out of the DTO", async () => {
        const created = await repository.create(newEntity("Sá"));

        expect(storedTerms(created.id)).toEqual(["s", "sa"]);
        expect(created).not.toHaveProperty("searchTerms");
        await expect(
            repository.findById(created.id)
        ).resolves.not.toHaveProperty("searchTerms");
    });

    it("keeps them out of a repository that has no mapper", async () => {
        const unmapped = new BaseRepository<EntityDTO>(
            fakeDb as never,
            "entity"
        );

        const created = await unmapped.create(newEntity("Sá"));

        expect(created).not.toHaveProperty("searchTerms");
        await expect(unmapped.findById(created.id)).resolves.not.toHaveProperty(
            "searchTerms"
        );
        const [listed] = await unmapped.findAll();
        expect(listed).not.toHaveProperty("searchTerms");
    });

    it("rebuilds them on a rename and leaves them alone otherwise", async () => {
        const { id } = await repository.create(newEntity("Sá"));

        await repository.update({ id, enabled: false });
        await repository.delete(id);
        await repository.restore(id);
        expect(storedTerms(id)).toEqual(["s", "sa"]);

        await repository.update({ id, name: "Bo" });
        expect(storedTerms(id)).toEqual(["b", "bo"]);
    });

    it("ignores terms sent in a patch that renames", async () => {
        const { id } = await repository.create(newEntity("Sá"));

        await repository.update({
            id,
            name: "Bo",
            searchTerms: ["forged"],
        } as never);

        expect(storedTerms(id)).toEqual(["b", "bo"]);
    });

    it("keeps the other field's terms when a patch carries only one of two", async () => {
        const twoFields = new BaseRepository<EntityDTO>(
            fakeDb as never,
            "entity",
            undefined,
            ["name", "description"]
        );
        const { id } = await twoFields.create({
            ...newEntity("Sá"),
            description: "Ox",
        });

        await twoFields.update({ id, name: "Bo" });

        expect(storedTerms(id)).toEqual(["b", "bo", "o", "ox"]);
    });

    it("writes no terms for a collection that declares no search", async () => {
        const plain = new BaseRepository<EntityDTO>(fakeDb as never, "other");

        const { id } = await plain.create(newEntity("Sá"));

        expect(fakeDb.read("other", id)).not.toHaveProperty("searchTerms");
    });
});

describe("EntityRepository.searchInOrganization", () => {
    const BASE = Date.parse(CREATED_AT_ISO);
    const PAGE_LIMIT = 20;
    const SCAN_MAX = 300;
    /** More matches of the anchor word than one request reads. */
    const PAST_THE_SCAN = SCAN_MAX + PAGE_LIMIT;
    const SEVERAL_PAGES = 130;
    const ID_WIDTH = 3;
    const MATCH_EVERY = 3;
    const idOf = (index: number) => `r${String(index).padStart(ID_WIDTH, "0")}`;

    /** Seeded newest first: `r000` is the newest, so the listing order is the id order. */
    function seedNames(names: string[]) {
        names.forEach((name, index) => {
            fakeDb.seed(
                "entity",
                idOf(index),
                entityRow({
                    name,
                    searchTerms: buildSearchTerms({ name }, ["name"]),
                    createdAt: new Date(BASE - index),
                })
            );
        });
    }

    const search = (
        words: string[],
        limit = PAGE_LIMIT,
        cursorId: string | null = null
    ) =>
        entityRepository.searchInOrganization("org-1", words, {
            limit,
            cursorId,
        });

    it("narrows by the longest word inside the organization's live records", async () => {
        seedNames(["João da Silva"]);
        fakeDb.seed(
            "entity",
            "foreign",
            entityRow({
                organizationId: "org-2",
                searchTerms: ["silva", "joao"],
                name: "João Silva",
            })
        );
        fakeDb.seed(
            "entity",
            "gone",
            entityRow({
                deletedAt: new Date(),
                searchTerms: ["silva", "joao"],
                name: "João Silva",
            })
        );

        const page = await search(["joao", "silva"]);

        expect(page.items.map((row) => row.id)).toEqual([idOf(0)]);
        expect(fakeDb.queries.at(-1)?.clauses).toEqual([
            ["organizationId", "==", "org-1"],
            ["deletedAt", "==", null],
            ["searchTerms", "array-contains", "silva"],
        ]);
    });

    it("walks every match once across pages and chunks", async () => {
        const names = Array.from({ length: SEVERAL_PAGES }, (_, index) =>
            index % MATCH_EVERY === 0 ? "Silva Joao" : "Silva Ana"
        );
        seedNames(names);
        const expected = names.flatMap((name, index) =>
            name.endsWith("Joao") ? [idOf(index)] : []
        );

        const seen: string[] = [];
        let cursor: string | null = null;
        do {
            const page = await search(["silva", "joao"], PAGE_LIMIT, cursor);
            expect(page.items.length).toBeLessThanOrEqual(PAGE_LIMIT);
            seen.push(...page.items.map((row) => row.id));
            cursor = page.nextCursorId;
        } while (cursor);

        expect(seen).toEqual(expected);
    });

    it("stops at 300 documents and points the cursor at the last one read", async () => {
        seedNames([
            ...Array.from({ length: PAST_THE_SCAN }, () => "Silva Ana"),
            "Silva Jo",
        ]);

        const first = await search(["silva", "jo"]);

        expect(first).toEqual({
            items: [],
            nextCursorId: idOf(SCAN_MAX - 1),
        });

        const second = await search(
            ["silva", "jo"],
            PAGE_LIMIT,
            first.nextCursorId
        );

        expect(second.items.map((row) => row.id)).toEqual([
            idOf(PAST_THE_SCAN),
        ]);
        expect(second.nextCursorId).toBeNull();
    });

    it("answers empty without querying when there is no word to look for", async () => {
        seedNames(["Ana"]);

        await expect(search([])).resolves.toEqual({
            items: [],
            nextCursorId: null,
        });
        expect(fakeDb.queries).toHaveLength(0);
    });
});

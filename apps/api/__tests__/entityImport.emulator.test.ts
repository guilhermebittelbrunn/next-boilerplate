import { randomUUID } from "node:crypto";
import { EntityType } from "@repo/sdk/src/types";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { entityRepository } = await import(
    "@/(shared)/repositories/entity.repository"
);
const { creditRepository } = await import(
    "@/(shared)/repositories/credit.repository"
);

const RUN_ID = randomUUID();
const ROWS = 3;
const COST = 2;
const BALANCE = 100;
const RACE_TIMEOUT_MS = 60_000;
const db = () => getFirestoreAdmin();

const usedOrganizations: string[] = [];
const usedUsers: string[] = [];

async function newScope(label: string, balance = BALANCE) {
    const organizationId = `emu-import-${label}-${RUN_ID}`;
    const userId = `emu-import-user-${label}-${RUN_ID}`;
    usedOrganizations.push(organizationId);
    usedUsers.push(userId);
    await db().collection("creditBalance").doc(userId).set({ balance });
    return { organizationId, userId, importId: randomUUID() };
}

type Scope = Awaited<ReturnType<typeof newScope>>;

function record({ organizationId, userId }: Scope, name: string) {
    return {
        organizationId,
        userId,
        name,
        description: "import",
        type: EntityType.CUSTOMER,
        photo: null,
        attachments: [],
        genre: null,
        birthdate: null,
        enabled: true,
    };
}

function importRows(scope: Scope, limit: number | null = null) {
    return entityRepository.importInOrganization({
        organizationId: scope.organizationId,
        importId: scope.importId,
        rows: Array.from({ length: ROWS }, (_, index) => ({
            index,
            data: record(scope, `row-${index}`),
        })),
        limit,
        charge: { amount: COST, reason: "entityImport" },
        userId: scope.userId,
    });
}

const activeCount = (scope: Scope) =>
    entityRepository.countActiveInOrganization(scope.organizationId);

const debitsOf = async (scope: Scope) =>
    (await creditRepository.listByUserId(scope.userId, 10)).items.length;

afterAll(async () => {
    const drop = async (collection: string, field: string, value: string) => {
        const snapshot = await db()
            .collection(collection)
            .where(field, "==", value)
            .get();
        await Promise.all(snapshot.docs.map((doc) => doc.ref.delete()));
    };
    for (const organizationId of usedOrganizations) {
        await drop("entity", "organizationId", organizationId);
    }
    for (const userId of usedUsers) {
        await drop("creditEntry", "userId", userId);
        await db().collection("creditBalance").doc(userId).delete();
    }
});

describe("entity import against the Firestore emulator", () => {
    it("writes and debits once however often the batch is sent", async () => {
        const scope = await newScope("repeat");

        await expect(importRows(scope)).resolves.toEqual({
            ok: true,
            created: ROWS,
            existing: 0,
            total: null,
        });
        await expect(importRows(scope)).resolves.toEqual({
            ok: true,
            created: 0,
            existing: ROWS,
            total: null,
        });

        expect(await activeCount(scope)).toBe(ROWS);
        expect(await debitsOf(scope)).toBe(1);
        expect(await creditRepository.getBalance(scope.userId)).toBe(
            BALANCE - ROWS * COST
        );
    });

    it("answers the count after the batch when there is a limit", async () => {
        const scope = await newScope("total");

        await expect(importRows(scope, ROWS * 2)).resolves.toMatchObject({
            total: ROWS,
        });
    });

    it(
        "two equal batches at once produce one set of records and one debit",
        async () => {
            const scope = await newScope("race");

            const outcomes = await Promise.all([
                importRows(scope),
                importRows(scope),
            ]);

            expect(
                outcomes.map((outcome) => outcome.ok && outcome.created).sort()
            ).toEqual([0, ROWS]);
            expect(await activeCount(scope)).toBe(ROWS);
            expect(await debitsOf(scope)).toBe(1);
        },
        RACE_TIMEOUT_MS
    );

    it(
        "an import and a manual creation racing for the last slots stay within the limit",
        async () => {
            const scope = await newScope("limit");

            const [imported, created] = await Promise.all([
                importRows(scope, ROWS),
                entityRepository.createInOrganizationWithinLimit(
                    record(scope, "manual"),
                    ROWS
                ),
            ]);

            expect(await activeCount(scope)).toBeLessThanOrEqual(ROWS);
            expect(Number(imported.ok) + Number(created !== null)).toBe(1);
            expect(await debitsOf(scope)).toBe(imported.ok ? 1 : 0);
        },
        RACE_TIMEOUT_MS
    );

    it("writes nothing when the balance does not cover the batch", async () => {
        const scope = await newScope("broke", ROWS * COST - 1);

        await expect(importRows(scope)).resolves.toEqual({
            ok: false,
            reason: "charge-refused",
        });

        expect(await activeCount(scope)).toBe(0);
        expect(await debitsOf(scope)).toBe(0);
    });

    it("does not bring back a record deleted before the retry", async () => {
        const scope = await newScope("deleted");
        await importRows(scope);
        const snapshot = await db()
            .collection("entity")
            .where("organizationId", "==", scope.organizationId)
            .limit(1)
            .get();
        await entityRepository.delete(snapshot.docs[0]?.id ?? "");

        await expect(importRows(scope)).resolves.toEqual({
            ok: true,
            created: 0,
            existing: ROWS,
            total: null,
        });
        expect(await activeCount(scope)).toBe(ROWS - 1);
    });

    it("never pages another organization's records from a borrowed cursor", async () => {
        const mine = await newScope("cursor-mine");
        const theirs = await newScope("cursor-theirs");
        await importRows(mine);
        await importRows(theirs);
        const foreign = await entityRepository.listByOrganization(
            theirs.organizationId,
            { limit: 1, cursorId: null }
        );

        const page = await entityRepository.listByOrganization(
            mine.organizationId,
            { limit: ROWS * 2, cursorId: foreign.nextCursorId }
        );

        expect(
            page.items.filter(
                (item) => item.organizationId !== mine.organizationId
            )
        ).toEqual([]);
    });

    it("lists every member's active records and leaves deleted ones out", async () => {
        const mine = await newScope("listed");
        await importRows(mine);
        const member = await entityRepository.createInOrganizationWithinLimit(
            { ...record(mine, "member"), userId: `${mine.userId}-other` },
            ROWS + 1
        );
        const before = await entityRepository.listByOrganization(
            mine.organizationId,
            { limit: ROWS * 2, cursorId: null }
        );
        await entityRepository.delete(before.items.at(-1)?.id ?? "");

        const after = await entityRepository.listByOrganization(
            mine.organizationId,
            { limit: ROWS * 2, cursorId: null }
        );

        expect(before.items.map((item) => item.id)).toContain(
            member?.record.id
        );
        expect(after.items).toHaveLength(ROWS);
    });
});

import { randomUUID } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { afterAll, describe, expect, it, vi } from "vitest";
import { patch as normalizeInstants } from "../migrations/202609162335-normalize-instants.mjs";
import { REGISTRY, runMigrations } from "../scripts/migrate.mjs";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");

const PREFIX = `emu-migration-${randomUUID()}`;
const db = () => getFirestoreAdmin();
const used: string[] = [];

function newMigration(label: string, patch: unknown) {
    const name = `${PREFIX}-${label}`;
    used.push(name);
    return { id: name, collections: [name], patch };
}

async function run(database: unknown, migration: unknown) {
    const output: string[] = [];
    const code = await runMigrations({
        db: database,
        migrations: [migration],
        apply: true,
        rerun: undefined,
        print: (message: string) => output.push(message),
    });
    return { code, output: output.join("\n") };
}

const isRegistered = async (id: string) =>
    (await db().collection(REGISTRY).doc(id).get()).exists;

afterAll(async () => {
    for (const name of used) {
        const snapshot = await db().collection(name).get();
        await Promise.all(snapshot.docs.map((doc) => doc.ref.delete()));
        await db().collection(REGISTRY).doc(name).delete();
    }
});

describe("data migrations against the Firestore emulator", () => {
    it("does not overwrite a document edited after it was read", async () => {
        const migration = newMigration(
            "race",
            (data: { name: string; copy?: string }) =>
                data.copy === data.name ? null : { copy: data.name }
        );
        const ref = db().collection(migration.id).doc("one");
        await ref.set({ name: "old" });
        const editedMidway = {
            collection: (name: string) => db().collection(name),
            batch: () => {
                const batch = db().batch();
                return {
                    update: batch.update.bind(batch),
                    commit: async () => {
                        await ref.update({ name: "new" });
                        return batch.commit();
                    },
                };
            },
        };

        const refused = await run(editedMidway, migration);

        expect(refused.code).toBe(1);
        expect(refused.output).toContain("FAILED_PRECONDITION");
        expect((await ref.get()).data()).toEqual({ name: "new" });
        expect(await isRegistered(migration.id)).toBe(false);

        expect((await run(db(), migration)).code).toBe(0);
        expect((await ref.get()).data()).toEqual({ name: "new", copy: "new" });
    });

    it("makes old documents match deletedAt == null and sort with the others", async () => {
        const migration = newMigration("instants", normalizeInstants);
        const collection = db().collection(migration.id);
        await collection
            .doc("old")
            .set({ createdAt: "2026-01-01T00:00:00.000Z" });
        await collection.doc("new").set({
            createdAt: Timestamp.fromDate(new Date("2026-02-01T00:00:00.000Z")),
            deletedAt: null,
        });
        const live = async () =>
            (await collection.where("deletedAt", "==", null).get()).size;
        const newestFirst = async () =>
            (await collection.orderBy("createdAt", "desc").get()).docs.map(
                (doc) => doc.id
            );

        expect(await live()).toBe(1);
        expect(await newestFirst()).toEqual(["old", "new"]);

        expect((await run(db(), migration)).code).toBe(0);

        expect(await live()).toBe(2);
        expect(await newestFirst()).toEqual(["new", "old"]);
        expect(await isRegistered(migration.id)).toBe(true);
    });
});

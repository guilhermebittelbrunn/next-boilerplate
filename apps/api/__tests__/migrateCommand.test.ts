import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
    loadMigrations,
    MIGRATIONS_DIR,
    REGISTRY,
    readArgs,
    resolveTarget,
    runMigrations,
} from "../scripts/migrate.mjs";

const VALID = "export const collections = []; export const patch = () => null;";
const directories: string[] = [];

function folder(files: Record<string, string>): string {
    const directory = mkdtempSync(path.join(tmpdir(), "migrations-"));
    directories.push(directory);
    for (const [name, content] of Object.entries(files)) {
        writeFileSync(path.join(directory, name), content);
    }
    return directory;
}

afterEach(() => {
    for (const directory of directories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});

describe("loading the migrations", () => {
    it("loads the real folder with the core ones in order", async () => {
        const ids = (await loadMigrations(MIGRATIONS_DIR)).map(({ id }) => id);
        const core = [
            "202609162335-normalize-instants",
            "202611271636-fill-audit-levels",
            "202612251339-fill-search-terms",
        ];

        expect(ids.filter((id) => core.includes(id))).toEqual(core);
    });

    it("orders by name, ties included, and ignores dot files", async () => {
        const directory = folder({
            "202701020000-b.mjs": VALID,
            "202701020000-a.mjs": VALID,
            "202701010000-z.mjs": VALID,
            ".DS_Store": "",
        });

        expect((await loadMigrations(directory)).map(({ id }) => id)).toEqual([
            "202701010000-z",
            "202701020000-a",
            "202701020000-b",
        ]);
    });

    it("refuses a file outside the naming pattern", async () => {
        const directory = folder({ "0001-first.mjs": VALID });

        await expect(loadMigrations(directory)).rejects.toThrow("is not named");
    });

    it("refuses a migration without both exports", async () => {
        const directory = folder({
            "202701010000-half.mjs": "export const collections = [];",
        });

        await expect(loadMigrations(directory)).rejects.toThrow("must export");
    });
});

const REAL_ENV = {
    FIREBASE_ADMIN_PROJECT_ID: "shop",
    FIREBASE_ADMIN_CLIENT_EMAIL: "admin@shop.test",
    FIREBASE_ADMIN_PRIVATE_KEY: "line1\\nline2",
};
const HOST = "127.0.0.1:8080";

describe("choosing the target", () => {
    it("follows the Firestore emulator host, with or without the Auth one", () => {
        const env = {
            FIRESTORE_EMULATOR_HOST: HOST,
            NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-shop",
        };
        const expected = { projectId: "demo-shop", real: false };

        expect(resolveTarget(env)).toEqual(expected);
        expect(
            resolveTarget({ ...env, FIREBASE_AUTH_EMULATOR_HOST: HOST })
        ).toEqual(expected);
    });

    it("refuses the Auth host alone, even with a real credential", () => {
        expect(
            resolveTarget({ ...REAL_ENV, FIREBASE_AUTH_EMULATOR_HOST: HOST })
                .error
        ).toContain("FIRESTORE_EMULATOR_HOST is not");
    });

    it("needs the three credentials for a real project and unescapes the key", () => {
        expect(resolveTarget(REAL_ENV)).toMatchObject({
            projectId: "shop",
            real: true,
            serviceAccount: { privateKey: "line1\nline2" },
        });
        expect(
            resolveTarget({ ...REAL_ENV, FIREBASE_ADMIN_PRIVATE_KEY: "" }).error
        ).toContain("FIREBASE_ADMIN_PRIVATE_KEY");
    });

    it("refuses an emulator without a project id", () => {
        expect(
            resolveTarget({ FIRESTORE_EMULATOR_HOST: HOST }).error
        ).toContain("No project id");
    });
});

describe("reading the arguments", () => {
    const real = { projectId: "shop", real: true };
    const emulated = { projectId: "demo-shop", real: false };

    it("simulates by default and applies to an emulator with --apply alone", () => {
        expect(readArgs([], real)).toEqual({ apply: false });
        expect(readArgs(["--", "--apply"], emulated)).toEqual({ apply: true });
    });

    it("only writes to a real project that was named", () => {
        expect(readArgs(["--apply"], real).error).toContain("REAL project");
        expect(readArgs(["--apply", "--project=shop"], real)).toEqual({
            apply: true,
        });
    });

    it("refuses another project id, simulations included", () => {
        expect(readArgs(["--project=other"], real).error).toContain(
            "Nothing was read"
        );
    });

    it("refuses an unknown argument", () => {
        expect(readArgs(["--aply"], emulated).error).toContain("Usage:");
    });
});

type Data = Record<string, unknown>;
type Doc = { id: string; data: Data };

const ID_WIDTH = 3;

function fakeFirestore(seed: Record<string, Data[]>) {
    const store: Record<string, Doc[]> = {};
    for (const [name, documents] of Object.entries(seed)) {
        store[name] = documents.map((data, index) => ({
            id: `d${String(index).padStart(ID_WIDTH, "0")}`,
            data,
        }));
    }
    const commits: number[] = [];

    const toSnapshot = (doc: Doc) => ({
        id: doc.id,
        ref: doc,
        data: () => doc.data,
    });
    const collection = (name: string) => {
        store[name] ??= [];
        const rows = store[name];
        const query = (after: string, size: number) => ({
            limit: (value: number) => query(after, value),
            startAfter: (snapshot: { id: string }) => query(snapshot.id, size),
            get: () =>
                Promise.resolve({
                    docs: rows
                        .filter((doc) => doc.id > after)
                        .slice(0, size)
                        .map(toSnapshot),
                }),
        });
        return {
            orderBy: () => query("", rows.length),
            count: () => ({
                get: () =>
                    Promise.resolve({
                        data: () => ({ count: rows.length }),
                    }),
            }),
            get: () => Promise.resolve({ docs: rows.map(toSnapshot) }),
            doc: (id: string) => ({
                set: (data: Data) => {
                    const found = rows.find((doc) => doc.id === id);
                    if (found) {
                        found.data = data;
                    } else {
                        rows.push({ id, data });
                    }
                    return Promise.resolve();
                },
            }),
        };
    };
    const batch = () => {
        const writes: [Doc, Data][] = [];
        return {
            update: (doc: Doc, changes: Data) => writes.push([doc, changes]),
            commit: () => {
                for (const [doc, changes] of writes) {
                    doc.data = { ...doc.data, ...changes };
                }
                commits.push(writes.length);
                return Promise.resolve();
            },
        };
    };

    return { db: { collection, batch }, store, commits };
}

const PAGE = 100;
const LAST_PAGE = 50;
const TOTAL = PAGE + PAGE + LAST_PAGE;
const BATCHES = [PAGE, PAGE, LAST_PAGE];
const FAILING_CALL = 121;
const rows = (count: number) => Array.from({ length: count }, () => ({}));

const mark = (id: string, field: string, collections = ["item"]) => ({
    id,
    collections,
    patch: (data: Data) => (data[field] ? null : { [field]: true }),
});

async function run(
    db: unknown,
    migrations: ReturnType<typeof mark>[],
    options: { apply?: boolean; rerun?: string } = {}
) {
    const output: string[] = [];
    const code = await runMigrations({
        db,
        migrations,
        apply: false,
        rerun: undefined,
        ...options,
        print: (message: string) => output.push(message),
    });
    return { code, output: output.join("\n") };
}

const registered = (store: Record<string, Doc[]>) =>
    (store[REGISTRY] ?? []).map(({ id }) => id);

describe("running the migrations", () => {
    it("simulates without writing documents or the registry", async () => {
        const { db, store, commits } = fakeFirestore({ item: rows(TOTAL) });

        const { code, output } = await run(db, [mark("m1", "a")]);

        expect(code).toBe(0);
        expect(output).toContain(`item: ${TOTAL} documents`);
        expect(output).toContain(`${TOTAL} read, ${TOTAL} would change`);
        expect(output).toContain("Nothing was written");
        expect(commits).toEqual([]);
        expect(registered(store)).toEqual([]);
    });

    it("applies in pages, registers and does not run again", async () => {
        const { db, store, commits } = fakeFirestore({ item: rows(TOTAL) });

        await run(db, [mark("m1", "a")], { apply: true });

        expect(commits).toEqual(BATCHES);
        expect(store[REGISTRY][0]).toMatchObject({
            id: "m1",
            data: { scanned: TOTAL, changed: TOTAL },
        });

        const again = await run(db, [mark("m1", "a")], { apply: true });

        expect(again).toEqual({ code: 0, output: "No pending migrations." });
        expect(commits).toEqual(BATCHES);
    });

    it("stops the queue on a failure and finishes what was left when repeated", async () => {
        const { db, store } = fakeFirestore({ item: rows(TOTAL) });
        let calls = 0;
        const flaky = {
            ...mark("m2", "b"),
            patch: (data: Data) => {
                calls += 1;
                if (calls === FAILING_CALL) {
                    throw new Error("boom");
                }
                return data.b ? null : { b: true };
            },
        };
        const queue = [mark("m1", "a"), flaky, mark("m3", "c")];

        const failed = await run(db, queue, { apply: true });

        expect(failed.code).toBe(1);
        expect(failed.output).toContain(
            "Stopped at m2: item, after document d099 (100 read, 100 changed): boom"
        );
        expect(failed.output).not.toContain("\nm3");
        expect(registered(store)).toEqual(["m1"]);

        const repeated = await run(db, queue, { apply: true });

        expect(repeated.code).toBe(0);
        expect(repeated.output).toContain(
            `${TOTAL} read, ${PAGE + LAST_PAGE} changed`
        );
        expect(registered(store)).toEqual(["m1", "m2", "m3"]);
        expect(store.item).toHaveLength(TOTAL);
    });

    it("runs a pending migration older than an applied one and warns about a missing file", async () => {
        const { db, store } = fakeFirestore({ item: rows(1) });
        await run(db, [mark("202702-b", "b")], { apply: true });

        const { output } = await run(db, [mark("202701-a", "a")], {
            apply: true,
        });

        expect(output).toContain("1 registered migration(s) missing");
        expect(registered(store)).toEqual(["202702-b", "202701-a"]);
    });

    it("registers an empty collection and a migration without collections", async () => {
        const { db, store } = fakeFirestore({ item: [] });

        await run(db, [mark("m1", "a"), mark("m2", "b", [])], { apply: true });

        expect(store[REGISTRY].map(({ data }) => data.scanned)).toEqual([0, 0]);
    });

    it("runs a registered migration again only on --rerun", async () => {
        const { db, store } = fakeFirestore({ item: rows(2) });
        const queue = [mark("m1", "a")];
        await run(db, queue, { apply: true });
        store.item[0].data = {};

        const rerun = await run(db, queue, { apply: true, rerun: "m1" });

        expect(rerun.code).toBe(0);
        expect(store[REGISTRY][0].data).toMatchObject({ changed: 1 });
    });

    it("refuses to rerun a pending or unknown migration", async () => {
        const { db, commits } = fakeFirestore({ item: rows(1) });

        for (const rerun of ["m1", "nope"]) {
            const { code } = await run(db, [mark("m1", "a")], {
                apply: true,
                rerun,
            });
            expect(code).toBe(1);
        }
        expect(commits).toEqual([]);
    });

    it("stays pending when the registry write fails after the documents were converted", async () => {
        const { db, store } = fakeFirestore({ item: rows(2) });
        const unregistrable = {
            ...db,
            collection: (name: string) =>
                name === REGISTRY
                    ? {
                          ...db.collection(name),
                          doc: () => ({
                              set: () => Promise.reject(new Error("offline")),
                          }),
                      }
                    : db.collection(name),
        };

        const failed = await run(unregistrable, [mark("m1", "a")], {
            apply: true,
        });

        expect(failed.code).toBe(1);
        expect(failed.output).toContain("Stopped at m1: offline");
        expect(registered(store)).toEqual([]);

        await run(db, [mark("m1", "a")], { apply: true });

        expect(store[REGISTRY][0].data).toMatchObject({
            scanned: 2,
            changed: 0,
        });
    });

    it("keeps the previous registry entry when a --rerun fails", async () => {
        const { db, store } = fakeFirestore({ item: rows(2) });
        const migration = mark("m1", "a");
        await run(db, [migration], { apply: true });
        const before = store[REGISTRY][0].data;
        const broken = {
            ...migration,
            patch: () => {
                throw new Error("boom");
            },
        };

        const { code } = await run(db, [broken], { apply: true, rerun: "m1" });

        expect(code).toBe(1);
        expect(store[REGISTRY][0].data).toBe(before);
    });
});

describe("the command line", () => {
    const script = path.join(MIGRATIONS_DIR, "../scripts/migrate.mjs");
    const command = (env: Record<string, string>, ...args: string[]) =>
        spawnSync(process.execPath, [script, ...args], {
            // Nothing inherited: a credential exported in the shell must not get in.
            env: env as NodeJS.ProcessEnv,
            encoding: "utf8",
        });

    it("exits 1 instead of writing to a real project that was not named", () => {
        const { status, stdout } = command(REAL_ENV, "--apply");

        expect(status).toBe(1);
        expect(stdout).toContain('"shop" is a REAL project');
    });

    it("exits 1 when only the Auth emulator host is set", () => {
        const { status, stdout } = command(
            { ...REAL_ENV, FIREBASE_AUTH_EMULATOR_HOST: HOST },
            "--apply",
            "--project=shop"
        );

        expect(status).toBe(1);
        expect(stdout).toContain("FIRESTORE_EMULATOR_HOST is not");
    });
});

import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { cert, initializeApp } from "firebase-admin/app";
import { FieldPath, getFirestore } from "firebase-admin/firestore";
import { readEmulatorTarget } from "./emulatorTarget.mjs";

export const REGISTRY = "dataMigration";
export const MIGRATIONS_DIR = path.resolve(
    import.meta.dirname,
    "../migrations"
);

// A document can carry hundreds of index entries, and a commit has a size ceiling.
const PAGE_SIZE = 100;
const FILE_NAME = /^\d{12}-[a-z0-9]+(?:-[a-z0-9]+)*\.mjs$/;

export const USAGE = `Usage: pnpm --filter api migrate [--apply] [--project=<id>] [--rerun=<migration>]

Lists the data migrations of apps/api/migrations that this Firebase project has not run yet
and simulates them. Nothing is written without --apply, which a real project only accepts
together with --project=<id>.

--rerun=<migration> runs one that is already registered, for instance after a rollback.`;

/** Every visible file has to be a migration: one skipped in silence would never run. */
export async function loadMigrations(directory) {
    const files = readdirSync(directory)
        .filter((file) => !file.startsWith("."))
        .sort();
    const migrations = [];

    for (const file of files) {
        if (!FILE_NAME.test(file)) {
            throw new Error(
                `${file} is not named <YYYYMMDDHHmm>-<kebab-case-description>.mjs`
            );
        }
        const { collections, patch } = await import(
            pathToFileURL(path.join(directory, file)).href
        );
        if (!(Array.isArray(collections) && typeof patch === "function")) {
            throw new Error(`${file} must export "collections" and "patch"`);
        }
        migrations.push({ id: path.parse(file).name, collections, patch });
    }

    return migrations;
}

/** Only the Firestore host decides where the writes go, whatever the Auth one says. */
export function resolveTarget(env) {
    const { firestoreHost, authHost, projectId } = readEmulatorTarget(env);

    if (firestoreHost) {
        return projectId
            ? { projectId, real: false }
            : { error: "No project id. Set NEXT_PUBLIC_FIREBASE_PROJECT_ID." };
    }
    if (authHost) {
        return {
            error: "FIREBASE_AUTH_EMULATOR_HOST is set and FIRESTORE_EMULATOR_HOST is not. Fill in both for the emulator, or empty both for a real project.",
        };
    }

    const clientEmail = env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const privateKey = env.FIREBASE_ADMIN_PRIVATE_KEY;
    if (!(env.FIREBASE_ADMIN_PROJECT_ID && clientEmail && privateKey)) {
        return {
            error: "A real project needs FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY (apps/api/.env).",
        };
    }
    return {
        projectId,
        real: true,
        serviceAccount: {
            projectId,
            clientEmail,
            // Env files carry the key with escaped newlines; the Admin SDK needs the real ones.
            privateKey: privateKey.replace(/\\n/g, "\n"),
        },
    };
}

export function readArgs(argv, target) {
    let values;
    try {
        ({ values } = parseArgs({
            args: argv.filter((arg) => arg !== "--"),
            options: {
                apply: { type: "boolean", default: false },
                project: { type: "string" },
                rerun: { type: "string" },
            },
        }));
    } catch (error) {
        return { error: `${error.message}\n\n${USAGE}` };
    }

    const { apply, project, rerun } = values;
    if (project !== undefined && project !== target.projectId) {
        return {
            error: `--project is "${project}", but the environment points at "${target.projectId}". Nothing was read.`,
        };
    }
    if (apply && target.real && project === undefined) {
        return {
            error: `"${target.projectId}" is a REAL project. To write to it, pass its id in --project as well.`,
        };
    }
    return { apply, rerun };
}

async function runPage({ db, docs, collection, patch, apply }) {
    const batch = db.batch();
    let changed = 0;
    for (const doc of docs) {
        const changes = patch(doc.data(), collection);
        if (changes) {
            // Refuses the page when someone edited the document after it was read.
            batch.update(doc.ref, changes, { lastUpdateTime: doc.updateTime });
            changed++;
        }
    }
    if (apply && changed > 0) {
        await batch.commit();
    }
    return changed;
}

async function runCollection({ db, collection, patch, apply, print }) {
    const source = db.collection(collection);
    const ordered = source.orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
    const total = (await source.count().get()).data().count;
    print(`  ${collection}: ${total} documents`);

    let last = null;
    let scanned = 0;
    let changed = 0;
    try {
        for (;;) {
            const { docs } = await (last
                ? ordered.startAfter(last)
                : ordered
            ).get();
            changed += await runPage({ db, docs, collection, patch, apply });
            scanned += docs.length;
            if (docs.length < PAGE_SIZE) {
                return { scanned, changed };
            }
            last = docs.at(-1);
        }
    } catch (error) {
        const where = last ? `after document ${last.id}` : "at the first page";
        throw new Error(
            `${collection}, ${where} (${scanned} read, ${changed} ${apply ? "changed" : "to change"}): ${error?.message ?? error}`
        );
    }
}

async function runMigration({ db, migration, apply, print }) {
    const { id, collections, patch } = migration;
    print(`\n${id}`);

    const result = { scanned: 0, changed: 0 };
    for (const collection of collections) {
        const done = await runCollection({
            db,
            collection,
            patch,
            apply,
            print,
        });
        result.scanned += done.scanned;
        result.changed += done.changed;
    }
    if (apply) {
        await db
            .collection(REGISTRY)
            .doc(id)
            .set({ appliedAt: new Date(), ...result });
    }

    print(
        `  ${result.scanned} read, ${result.changed} ${apply ? "changed" : "would change"}`
    );
    return result;
}

async function planQueue({ db, migrations, rerun, print }) {
    const { docs } = await db.collection(REGISTRY).get();
    const registered = new Set(docs.map(({ id }) => id));
    const pending = migrations.filter(({ id }) => !registered.has(id));
    const known = migrations.filter(({ id }) => registered.has(id));

    if (registered.size > known.length) {
        print(
            `${registered.size - known.length} registered migration(s) missing from this checkout. Is the branch behind what ran on this project?`
        );
    }
    return rerun === undefined
        ? pending
        : known.filter(({ id }) => id === rerun);
}

export async function runMigrations({ db, migrations, apply, rerun, print }) {
    const queue = await planQueue({ db, migrations, rerun, print });
    if (queue.length === 0) {
        print(
            rerun === undefined
                ? "No pending migrations."
                : `"${rerun}" is not registered on this project, so there is nothing to run again.`
        );
        return rerun === undefined ? 0 : 1;
    }
    print(`To run:\n${queue.map(({ id }) => `  ${id}`).join("\n")}`);

    let reads = 0;
    let writes = 0;
    for (const migration of queue) {
        try {
            const done = await runMigration({ db, migration, apply, print });
            reads += done.scanned;
            writes += done.changed;
        } catch (error) {
            print(
                `\nStopped at ${migration.id}: ${error.message}\nThis run was not registered and the next ones did not start. Fix the cause and repeat the command: what was already converted is left alone.`
            );
            return 1;
        }
    }

    if (!apply) {
        print(
            `\nNothing was written. Applying reads the ${reads} documents again and writes ${writes}.\nThe counts look at the data as it is now: a migration can change what the next one finds.`
        );
    }
    return 0;
}

async function main(print) {
    const target = resolveTarget(process.env);
    if (target.error) {
        print(`${target.error}\n\n${USAGE}`);
        return 1;
    }
    const args = readArgs(process.argv.slice(2), target);
    if (args.error) {
        print(args.error);
        return 1;
    }

    print(
        `${args.apply ? "Applying to" : "Simulating against"} the ${target.real ? "REAL" : "emulated"} project "${target.projectId}".`
    );
    const migrations = await loadMigrations(MIGRATIONS_DIR);
    initializeApp(
        target.real
            ? { credential: cert(target.serviceAccount) }
            : { projectId: target.projectId }
    );
    return runMigrations({ db: getFirestore(), migrations, print, ...args });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    try {
        process.exitCode = await main((message) =>
            process.stdout.write(`${message}\n`)
        );
    } catch (error) {
        process.stderr.write(`Migration failed: ${error?.message ?? error}\n`);
        process.exitCode = 1;
    }
}

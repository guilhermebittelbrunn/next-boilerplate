import { cert, initializeApp } from "firebase-admin/app";
import { FieldPath, getFirestore } from "firebase-admin/firestore";
import { SEARCH_TERMS_FIELD } from "../(shared)/lib/search-terms.mjs";
import { SEARCHABLE_FIELDS } from "../(shared)/lib/searchable-fields.mjs";
import { isRealProjectTarget, readEmulatorTarget } from "./emulatorTarget.mjs";
import { buildSearchTermsPatch } from "./searchTermsPatch.mjs";

// Each document carries dozens of index entries, and a batch has a size ceiling.
const BATCH_SIZE = 100;
const COLLECTION_FLAG = "--collection=";

const USAGE = `Usage: pnpm --filter api backfill-search-terms [--collection=<name>] [--apply]

Writes the search terms of every record whose stored ones differ from what its searchable
fields produce, so the list search finds records written before it existed. Soft-deleted
records are included, because they can be restored. Leaves updatedAt untouched.

Without --collection it walks every collection declared in
apps/api/(shared)/lib/searchable-fields.mjs. The flag can be repeated.

Against the emulators (FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST filled in) no
credentials are needed. Against a real Firebase project it needs the service account —
FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, FIREBASE_ADMIN_PRIVATE_KEY
(apps/api/.env).

Runs as a dry run unless --apply is given. Safe to run more than once. A record renamed
while the script runs can keep the old terms, so repeat the dry run until it reports 0.`;

function parseArgs(argv) {
    let apply = false;
    const collections = [];

    for (const arg of argv) {
        const name = arg.startsWith(COLLECTION_FLAG)
            ? arg.slice(COLLECTION_FLAG.length)
            : null;

        if (arg === "--apply") {
            apply = true;
        } else if (name && Object.hasOwn(SEARCHABLE_FIELDS, name)) {
            collections.push(name);
        } else {
            return { error: `Unknown argument: ${arg}` };
        }
    }

    return {
        apply,
        collections:
            collections.length > 0
                ? collections
                : Object.keys(SEARCHABLE_FIELDS),
    };
}

function readServiceAccount() {
    const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

    if (!(projectId && clientEmail && privateKey)) {
        process.stderr.write(
            `Missing Firebase Admin credentials.\n\n${USAGE}\n`
        );
        process.exit(1);
    }

    return {
        projectId,
        clientEmail,
        // Env files carry the key with escaped newlines; the Admin SDK needs the real ones.
        privateKey: privateKey.replace(/\\n/g, "\n"),
    };
}

function initializeTarget() {
    const target = readEmulatorTarget();

    if (!isRealProjectTarget(target)) {
        initializeApp({ projectId: target.projectId });
        return { projectId: target.projectId, real: false };
    }

    const serviceAccount = readServiceAccount();
    initializeApp({ credential: cert(serviceAccount) });
    return { projectId: serviceAccount.projectId, real: true };
}

/** Pages by document id so the collection never has to fit in memory at once. */
async function backfill(db, collection, apply) {
    const fields = SEARCHABLE_FIELDS[collection];
    const ordered = db
        .collection(collection)
        .orderBy(FieldPath.documentId())
        .select(...fields, SEARCH_TERMS_FIELD);
    let cursor = null;
    let scanned = 0;
    let pending = 0;

    for (;;) {
        const page = await (cursor ? ordered.startAfter(cursor) : ordered)
            .limit(BATCH_SIZE)
            .get();

        if (page.empty) {
            return { scanned, pending };
        }

        const batch = db.batch();
        let queued = 0;

        for (const doc of page.docs) {
            const patch = buildSearchTermsPatch(doc.data(), fields);
            if (patch) {
                batch.update(doc.ref, patch);
                queued++;
            }
        }

        if (apply && queued > 0) {
            await batch.commit();
        }

        scanned += page.size;
        pending += queued;

        if (page.size < BATCH_SIZE) {
            return { scanned, pending };
        }
        cursor = page.docs.at(-1);
    }
}

async function main() {
    const parsed = parseArgs(process.argv.slice(2));
    if (parsed.error) {
        process.stderr.write(`${parsed.error}\n\n${USAGE}\n`);
        process.exit(1);
    }

    const { projectId, real } = initializeTarget();
    const where = real ? "REAL project" : "emulated project";

    process.stdout.write(
        [
            parsed.apply
                ? `Writing to ${where} "${projectId}".`
                : `Dry run against ${where} "${projectId}". Nothing will be written.`,
            "",
        ].join("\n")
    );

    const db = getFirestore();
    for (const collection of parsed.collections) {
        const { scanned, pending } = await backfill(
            db,
            collection,
            parsed.apply
        );

        process.stdout.write(
            `${collection}: ${scanned} scanned, ${pending} ${parsed.apply ? "updated" : "would be updated"}\n`
        );
    }

    if (!parsed.apply) {
        process.stdout.write("\nRe-run with --apply to write these changes.\n");
    }
}

main().catch((error) => {
    process.stderr.write(`Backfill failed: ${error?.message ?? error}\n`);
    process.exit(1);
});

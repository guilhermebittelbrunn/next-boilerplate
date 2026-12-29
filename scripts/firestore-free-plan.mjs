import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const outputDir = path.resolve(
    process.argv[2] ?? path.join(repoRoot, ".firebase", "free-plan")
);
const INDEXES_FILE = "firestore.indexes.json";

const spec = JSON.parse(
    readFileSync(path.join(repoRoot, INDEXES_FILE), "utf8")
);

// Without the key, the CLI leaves a policy already on the project alone; `ttl: false`
// would turn it off.
const withoutTtl = JSON.stringify(
    spec,
    (key, value) => (key === "ttl" ? undefined : value),
    2
);

mkdirSync(outputDir, { recursive: true });
writeFileSync(path.join(outputDir, INDEXES_FILE), withoutTtl);
writeFileSync(
    path.join(outputDir, "firebase.json"),
    JSON.stringify({ firestore: { indexes: INDEXES_FILE } })
);

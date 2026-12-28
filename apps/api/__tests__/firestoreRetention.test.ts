import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type FieldOverride = {
    collectionGroup: string;
    fieldPath: string;
    ttl?: boolean;
    indexes: unknown[];
};
type RepositorySource = { file: string; code: string; mappers: string[] };

const REPO_ROOT = join(import.meta.dirname, "..", "..", "..");
const REPOSITORIES = join(import.meta.dirname, "..", "(shared)/repositories");

const TABLE = /super\(\s*db,\s*"(\w+)"/;
const MAPPER_IMPORT = /from "(\.\.\/mappers\/[^"]+)"/g;
const EXPIRY_FIELD = /\bexpir\w*At\b/;
const EXPIRY_QUERY = /(?:where|orderBy)\(\s*"expir\w*At"/;
const ROPA_ROW =
    /^\| `(\w+)` \| `expiresAt` \| (\d+) dias \| `(\w+)` em `([^`]+)` \|$/gm;

const WITHOUT_TTL: Record<string, string> = {
    emailVerificationCode:
        "the same document holds the send limits, which must outlive the code",
    job: "the cron route deletes done and failed jobs with a range query on `expiresAt`, which needs the field's indexes",
    user: "only `checkoutPayment`, inside the profile, expires; the profile does not",
    userSecondFactor:
        "`expiresAt` is only in the answer; the document stores `pendingCreatedAt`",
};

const read = (...path: string[]) => readFileSync(join(...path), "utf8");

const indexesFile = JSON.parse(read(REPO_ROOT, "firestore.indexes.json")) as {
    fieldOverrides: FieldOverride[];
};
const { fieldOverrides } = indexesFile;
const policies = fieldOverrides.filter((override) => override.ttl);

const repositories: RepositorySource[] = readdirSync(REPOSITORIES)
    .filter(
        (file) =>
            file.endsWith(".repository.ts") && file !== "base.repository.ts"
    )
    .map((file) => {
        const code = read(REPOSITORIES, file);
        return {
            file,
            code,
            // Repositories normalize timestamps in their mapper, so one that writes
            // `...record` only names the field there.
            mappers: [...code.matchAll(MAPPER_IMPORT)].map(([, path]) =>
                read(REPOSITORIES, `${path}.ts`)
            ),
        };
    });

function expiringCollections(sources: RepositorySource[]): string[] {
    return sources
        .filter(({ code, mappers }) =>
            [code, ...mappers].some((text) => EXPIRY_FIELD.test(text))
        )
        .map(({ file, code }) => code.match(TABLE)?.[1] ?? file)
        .sort();
}

function retentionGaps(
    sources: RepositorySource[],
    overrides: FieldOverride[]
) {
    const expiring = expiringCollections(sources);
    const declared = overrides
        .filter((override) => override.ttl)
        .map((override) => override.collectionGroup);
    const excused = Object.keys(WITHOUT_TTL);
    return {
        missing: expiring.filter(
            (name) => !(declared.includes(name) || excused.includes(name))
        ),
        unexpected: declared.filter(
            (name) => !expiring.includes(name) || excused.includes(name)
        ),
        staleExceptions: excused.filter((name) => !expiring.includes(name)),
    };
}

/**
 * The emulator never expires documents, so a collection left without a policy only shows
 * up as data kept past the declared period in a real project.
 */
describe("Firestore retention", () => {
    it("reads the collection name of every repository", () => {
        const unnamed = repositories
            .filter(({ code }) => !TABLE.test(code))
            .map(({ file }) => file);

        expect(unnamed).toEqual([]);
    });

    it("gives every collection that expires a policy or a reason not to", () => {
        expect(retentionGaps(repositories, fieldOverrides)).toEqual({
            missing: [],
            unexpected: [],
            staleExceptions: [],
        });
    });

    it.each(policies.map((policy) => policy.collectionGroup))(
        "reports %s when its policy is removed",
        (collection) => {
            const remaining = fieldOverrides.filter(
                (override) => override.collectionGroup !== collection
            );

            expect(retentionGaps(repositories, remaining).missing).toEqual([
                collection,
            ]);
        }
    );

    it("finds a new collection whose expiry only appears in the mapper", () => {
        const coupon: RepositorySource = {
            file: "coupon.repository.ts",
            code: 'super(db, "coupon", couponMapper);',
            mappers: ["expiresAt: toDate(data.expiresAt)"],
        };

        expect(
            retentionGaps([...repositories, coupon], fieldOverrides).missing
        ).toEqual(["coupon"]);
    });

    it("declares each policy in the shape the CLI recognizes as published", () => {
        expect(fieldOverrides).toEqual(
            fieldOverrides.map(({ collectionGroup }) => ({
                collectionGroup,
                fieldPath: "expiresAt",
                ttl: true,
                indexes: [],
            }))
        );
    });

    it("never queries an expiry field with a policy, whose single-field indexes are off", () => {
        const withPolicy = new Set(
            policies.map((policy) => policy.collectionGroup)
        );
        const querying = repositories
            .filter(
                ({ code }) =>
                    EXPIRY_QUERY.test(code) &&
                    withPolicy.has(code.match(TABLE)?.[1] ?? "")
            )
            .map(({ file }) => file);

        expect(querying).toEqual([]);
    });

    it("keeps the periods in the ROPA equal to the ones the code applies", () => {
        const rows = [...read(REPO_ROOT, "docs/ROPA.md").matchAll(ROPA_ROW)];

        expect(rows.map(([, collection]) => collection).sort()).toEqual(
            policies.map((policy) => policy.collectionGroup).sort()
        );
        for (const [, , days, constant, file] of rows) {
            expect(read(REPO_ROOT, file)).toContain(
                `const ${constant} = ${days};`
            );
        }
    });

    it("builds the free plan copy by dropping only the ttl key", () => {
        const outputDir = mkdtempSync(join(tmpdir(), "free-plan-"));
        try {
            execFileSync(process.execPath, [
                join(REPO_ROOT, "scripts/firestore-free-plan.mjs"),
                outputDir,
            ]);

            expect(
                JSON.parse(read(outputDir, "firestore.indexes.json"))
            ).toEqual({
                ...indexesFile,
                fieldOverrides: fieldOverrides.map(
                    ({ ttl: _ttl, ...override }) => override
                ),
            });
            expect(JSON.parse(read(outputDir, "firebase.json"))).toEqual({
                firestore: { indexes: "firestore.indexes.json" },
            });
        } finally {
            rmSync(outputDir, { recursive: true, force: true });
        }
    });
});

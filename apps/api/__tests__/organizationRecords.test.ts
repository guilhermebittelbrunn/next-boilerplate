import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const API_ROOT = join(import.meta.dirname, "..");
const REPOSITORIES = join(API_ROOT, "(shared)", "repositories");

/** Purged by name in `account-erasure.ts`, not through the registry. */
const ERASED_DIRECTLY = [
    "entity",
    "organization-member",
    "organization-invitation",
];

/** Organization internals, not records: their listings are not paginated by creation. */
const MEMBERSHIP_REPOSITORIES = [
    "organization-member",
    "organization-invitation",
];
const COLLECTION_NAME = /super\(\s*db,\s*"(\w+)"/;

const registry = readFileSync(
    join(API_ROOT, "(shared)", "lib", "organization-records.ts"),
    "utf8"
);

const repositories = readdirSync(REPOSITORIES)
    .filter((file) => file.endsWith(".repository.ts"))
    .map((file) => ({
        name: file.replace(".repository.ts", ""),
        source: readFileSync(join(REPOSITORIES, file), "utf8"),
    }));

const { indexes } = JSON.parse(
    readFileSync(join(API_ROOT, "..", "..", "firestore.indexes.json"), "utf8")
) as { indexes: { collectionGroup: string; fields: unknown[] }[] };

describe("organization records registry", () => {
    it("imports every repository that can purge an organization", () => {
        const missing = repositories
            .filter(
                ({ name, source }) =>
                    source.includes("purgeByOrganization(") &&
                    !ERASED_DIRECTLY.includes(name)
            )
            .filter(({ name }) => !registry.includes(`/${name}.repository"`))
            .map(({ name }) => name);

        expect(missing).toEqual([]);
    });

    it("has the listing index of every organization-scoped collection", () => {
        const listed = repositories.filter(
            ({ name, source }) =>
                source.includes("listByOrganization(") &&
                !MEMBERSHIP_REPOSITORIES.includes(name)
        );

        expect(listed.length).toBeGreaterThan(0);
        for (const { source } of listed) {
            const collection = source.match(COLLECTION_NAME)?.[1];

            expect(indexes).toContainEqual({
                collectionGroup: collection,
                queryScope: "COLLECTION",
                fields: [
                    { fieldPath: "organizationId", order: "ASCENDING" },
                    { fieldPath: "deletedAt", order: "ASCENDING" },
                    { fieldPath: "createdAt", order: "DESCENDING" },
                ],
            });
        }
    });
});

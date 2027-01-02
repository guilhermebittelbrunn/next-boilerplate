import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { AuditLevel } from "@repo/sdk/src/types";
import { beforeAll, describe, expect, it, vi } from "vitest";
import db from "@/(shared)/infra/database";
import { activityRefOf } from "@/(shared)/lib/account-activity";
import { auditEventRepository } from "@/(shared)/repositories/audit-event.repository";
import { BaseRepository } from "@/(shared)/repositories/base.repository";
import { feedbackRepository } from "@/(shared)/repositories/feedback.repository";
import { organizationInvitationRepository } from "@/(shared)/repositories/organization-invitation.repository";
import { INDEX_EXEMPTIONS } from "./firestoreIndexExemptions";
import {
    type CompositeIndex,
    type DeclaredIndexes,
    isOrdered,
    needOf,
    type StructuredQuery,
    serves,
    verdictOf,
} from "./firestoreIndexRules";
import {
    argumentSets,
    type Documents,
    FOUND_ID,
    installProbe,
    noDocuments,
    readSources,
    record,
} from "./firestoreQueryProbe";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@repo/auth/server", async () => {
    const { Firestore } = await import("firebase-admin/firestore");
    const client = new Firestore({
        projectId: "demo-index-coverage",
        host: "127.0.0.1:1",
        ssl: false,
    });
    return {
        getFirestoreAdmin: () => client,
        getAuthInstance: () => {
            throw new Error("The index probe has no Auth");
        },
    };
});

const API_ROOT = join(import.meta.dirname, "..");
const REPOSITORIES = join(API_ROOT, "(shared)", "repositories");
const SWEEP_TIMEOUT_MS = 60_000;
const INVITATION_TTL_MS = 60_000;

const declared = JSON.parse(
    readFileSync(join(API_ROOT, "..", "..", "firestore.indexes.json"), "utf8")
) as DeclaredIndexes;
const sources = readSources(API_ROOT, ["(shared)", "app"]);

const sent: { caller: string; query: StructuredQuery }[] = [];
const exercised = new Set<string>();

async function run(caller: string, fixture: Documents, call: () => unknown) {
    const { queries, calls } = await record(fixture, call);
    const wire = JSON.stringify(queries);
    for (const { site, field } of calls) {
        if (wire.includes(`"fieldPath":${JSON.stringify(field)}`)) {
            exercised.add(site);
        }
    }
    sent.push(...queries.map((query) => ({ caller, query })));
}

const anything: Documents = () => ({ createdAt: new Date() });

/**
 * Calls every public method of every repository, on an empty and on a filled database,
 * with and without what is optional.
 */
async function sweep() {
    const files = readdirSync(REPOSITORIES).filter((file) =>
        file.endsWith(".ts")
    );
    for (const file of files) {
        const exported = await import(join(REPOSITORIES, file));
        for (const [name, repository] of Object.entries(exported)) {
            if (!(repository instanceof BaseRepository)) {
                continue;
            }
            const seen = new Set<string>();
            let prototype = Object.getPrototypeOf(repository);
            while (prototype !== Object.prototype) {
                for (const key of Object.getOwnPropertyNames(prototype)) {
                    const method = sources.methods.get(
                        `${prototype.constructor.name}.${key}`
                    );
                    if (!method || seen.has(key)) {
                        continue;
                    }
                    seen.add(key);
                    for (const values of argumentSets(method.parameters)) {
                        for (const fixture of [noDocuments, anything]) {
                            await run(`${name}.${key}`, fixture, () =>
                                (
                                    repository as unknown as Record<
                                        string,
                                        (...args: unknown[]) => unknown
                                    >
                                )[key].apply(repository, values)
                            );
                        }
                    }
                }
                prototype = Object.getPrototypeOf(prototype);
            }
        }
    }
}

/**
 * What the sweep cannot build from the written types. Every combination of optional
 * filters belongs here: each one can need an index of its own.
 */
async function explicitCases() {
    const now = new Date();
    const page = { limit: 10, cursorId: null };

    for (const userId of [undefined, "user-1"]) {
        for (const level of [undefined, AuditLevel.INFO]) {
            for (const from of [undefined, now]) {
                await run("auditEventRepository.listPage", noDocuments, () =>
                    auditEventRepository.listPage(
                        { userId, level, from, to: from },
                        page
                    )
                );
            }
        }
    }

    await run("auditEventRepository.listPageForInvolvedUser", anything, () =>
        auditEventRepository.listPageForInvolvedUser("user-1", {
            limit: 10,
            anchor: { at: now, ref: activityRefOf(FOUND_ID) },
        })
    );

    await run("feedbackRepository.listPage", noDocuments, () =>
        feedbackRepository.listPage({ status: "new" } as never, page)
    );

    // Someone who owns another organization is asked about its members before joining.
    const invited: Documents = (collection, id) => {
        if (collection === "organizationInvitation") {
            return {
                organizationId: "inviting",
                email: "invited@example.com",
                expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
            };
        }
        if (collection === "organization") {
            return { ownerUserId: "host" };
        }
        if (collection === "organizationMember") {
            return id === "host"
                ? { organizationId: "inviting" }
                : { organizationId: "owned", role: "owner" };
        }
        return {};
    };
    await run(
        "organizationInvitationRepository.acceptByTokenHash",
        invited,
        () =>
            organizationInvitationRepository.acceptByTokenHash({
                tokenHash: "hash",
                userId: "guest",
                email: "invited@example.com",
                now,
            })
    );
}

const describeIndex = ({ collectionGroup, fields }: CompositeIndex) =>
    `${collectionGroup}: ${fields
        .map((field) => `${field.fieldPath} ${field.order ?? "CONTAINS"}`)
        .join(", ")}`;

function evaluate(against: DeclaredIndexes) {
    const problems = new Map<string, Set<string>>();
    const used = new Set<CompositeIndex>();
    const exempted = new Set<(typeof INDEX_EXEMPTIONS)[number]>();
    const report = (problem: string, caller: string) =>
        problems.set(problem, (problems.get(problem) ?? new Set()).add(caller));

    for (const { caller, query } of sent) {
        let need: ReturnType<typeof needOf>;
        try {
            need = needOf(query);
        } catch (error) {
            const exemption = INDEX_EXEMPTIONS.find(
                (candidate) =>
                    "query" in candidate && candidate.query === caller
            );
            if (exemption) {
                exempted.add(exemption);
            } else {
                report(
                    `runs a query whose index cannot be deduced: ${(error as Error).message}. If it is served, exempt it in firestoreIndexExemptions.ts by name, with the reason.`,
                    caller
                );
            }
            continue;
        }

        const verdict = verdictOf(need, against);
        if (verdict.kind === "composite") {
            used.add(verdict.index);
        } else if (verdict.kind === "missing-single-field") {
            report(
                `needs the single field index of ${describeIndex(verdict.index)}, which "fieldOverrides" in firestore.indexes.json turns off or does not declare. A composite index cannot replace it.`,
                caller
            );
        } else if (verdict.kind === "missing-composite") {
            const ordered = isOrdered(need);
            const exemption = INDEX_EXEMPTIONS.find(
                (candidate) =>
                    "index" in candidate &&
                    Boolean(candidate.ordered) === ordered &&
                    serves(candidate.index, need)
            );
            if (exemption) {
                exempted.add(exemption);
            } else {
                report(
                    `needs an index that firestore.indexes.json does not declare. Add to "indexes":\n\n${JSON.stringify(verdict.index)}\n\nIf Firestore serves this query without it, add the block to firestoreIndexExemptions.ts with ${ordered ? '"ordered: true" and ' : ""}the reason.`,
                    caller
                );
            }
        }
    }

    return {
        problems: [...problems].map(
            ([problem, callers]) => `${[...callers].join(", ")} ${problem}`
        ),
        used,
        exempted,
    };
}

/**
 * The emulator serves any query, indexed or not, so a missing declaration only surfaces
 * against a real project, as a refused query. This reads the queries instead.
 */
describe("firestore.indexes.json", () => {
    beforeAll(async () => {
        vi.stubGlobal("fetch", () =>
            Promise.reject(new Error("The index probe has no network"))
        );
        await installProbe(db);
        await sweep();
        await explicitCases();
    }, SWEEP_TIMEOUT_MS);

    it("declares an index for every query the repositories run", () => {
        expect(exercised.size).toBeGreaterThan(0);

        const { problems } = evaluate(declared);
        if (problems.length > 0) {
            expect.fail(`\n${problems.join("\n\n")}`);
        }
    });

    it("gives a reason for every exempted query", () => {
        expect(INDEX_EXEMPTIONS.filter(({ reason }) => !reason.trim())).toEqual(
            []
        );
    });

    it("fails when any index in use is removed", () => {
        const { used } = evaluate(declared);
        expect(used.size).toBeGreaterThan(0);

        const unnoticed = [...used].filter((removed) => {
            const indexes = declared.indexes.filter(
                (index) => index !== removed
            );
            return evaluate({ ...declared, indexes }).problems.length === 0;
        });

        expect(unnoticed.map(describeIndex)).toEqual([]);
    });

    it("reports unused indexes, idle exemptions and queries no test ran", () => {
        const { used, exempted } = evaluate(declared);
        const sections = [
            [
                "Indexes in firestore.indexes.json that no query uses:",
                declared.indexes
                    .filter((index) => !used.has(index))
                    .map(describeIndex),
            ],
            [
                "Exemptions in firestoreIndexExemptions.ts that no query needs:",
                INDEX_EXEMPTIONS.filter(
                    (exemption) => !exempted.has(exemption)
                ).map((exemption) =>
                    "query" in exemption
                        ? exemption.query
                        : describeIndex(exemption.index)
                ),
            ],
            [
                "Queries no test ran, so nothing checked their index:",
                [...sources.sites]
                    .filter(([site]) => !exercised.has(site))
                    .map(([, description]) => description),
            ],
        ] as const;

        const warnings = sections
            .filter(([, lines]) => lines.length > 0)
            .map(([title, lines]) => `${title}\n  ${lines.join("\n  ")}`);
        console.warn(
            warnings.join("\n\n") ||
                `${exercised.size} of ${sources.sites.size} query sites checked`
        );
    });
});

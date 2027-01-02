import { beforeEach, describe, expect, it, vi } from "vitest";

const { fakeDb, documents, writes } = vi.hoisted(() => {
    const stored = new Map<string, Record<string, unknown>>();
    const written: unknown[][] = [];
    const snapshot = (path: string) => ({
        exists: stored.has(path),
        get: (field: string) => stored.get(path)?.[field],
    });

    return {
        documents: stored,
        writes: written,
        fakeDb: {
            collection: (name: string) => ({
                doc: (id: string) => ({ path: `${name}/${id}` }),
            }),
            runTransaction: (run: (tx: unknown) => Promise<unknown>) =>
                run({
                    get: (ref: { path: string }) =>
                        Promise.resolve(snapshot(ref.path)),
                    update: (ref: { path: string }, data: unknown) =>
                        written.push(["update", ref.path, data]),
                    delete: (ref: { path: string }) =>
                        written.push(["delete", ref.path]),
                }),
        },
    };
});

vi.mock("server-only", () => ({}));
vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));

const { organizationMemberRepository } = await import(
    "@/(shared)/repositories/organization-member.repository"
);

const ORGANIZATION_ID = "org-1";
const NOW = new Date("2026-06-01T12:00:00.000Z");

function person(
    id: string,
    role: string,
    options: { organizationId?: string; archived?: boolean } = {}
) {
    documents.set(`organizationMember/${id}`, {
        organizationId: options.organizationId ?? ORGANIZATION_ID,
        role,
        deletedAt: null,
    });
    documents.set(`user/${id}`, {
        reference_id: `${id}-uid`,
        deletedAt: options.archived ? NOW : null,
    });
}

const remove = (actorUserId: string, targetUserId: string) =>
    organizationMemberRepository.removeAsManager({
        organizationId: ORGANIZATION_ID,
        actorUserId,
        targetUserId,
    });

const change = (
    actorUserId: string,
    targetUserId: string,
    role: "admin" | "member"
) =>
    organizationMemberRepository.changeRole({
        organizationId: ORGANIZATION_ID,
        actorUserId,
        targetUserId,
        role,
        now: NOW,
    });

beforeEach(() => {
    documents.clear();
    writes.length = 0;
    person("owner", "owner");
    person("admin", "admin");
    person("admin-2", "admin");
    person("member", "member");
    person("member-2", "member");
    person("outsider", "member", { organizationId: "org-2" });
});

describe("removeAsManager", () => {
    it.each([
        ["owner", "admin", "removed"],
        ["owner", "member", "removed"],
        ["owner", "owner", "owner"],
        ["admin", "member", "removed"],
        ["admin", "owner", "owner"],
        ["admin", "admin-2", "admin-target"],
        ["admin", "admin", "admin-target"],
        ["admin", "outsider", "not-member"],
        ["owner", "nobody", "not-member"],
        ["member", "member-2", "forbidden"],
        ["member", "outsider", "forbidden"],
        ["outsider", "member", "forbidden"],
    ])("by %s on %s answers %s", async (actor, target, outcome) => {
        await expect(remove(actor, target)).resolves.toBe(outcome);
        expect(writes).toEqual(
            outcome === "removed"
                ? [["delete", `organizationMember/${target}`]]
                : []
        );
    });
});

describe("changeRole", () => {
    it.each([
        ["owner", "member", "admin", "changed"],
        ["owner", "admin", "member", "changed"],
        ["owner", "admin", "admin", "unchanged"],
        ["owner", "member", "member", "unchanged"],
        ["owner", "owner", "member", "target-owner"],
        ["owner", "outsider", "admin", "not-member"],
        ["admin", "member", "admin", "forbidden"],
        ["admin", "outsider", "admin", "forbidden"],
        ["member", "admin", "member", "forbidden"],
    ] as const)(
        "by %s on %s to %s answers %s",
        async (actor, target, role, status) => {
            await expect(change(actor, target, role)).resolves.toMatchObject({
                status,
            });
            expect(writes).toEqual(
                status === "changed"
                    ? [
                          [
                              "update",
                              `organizationMember/${target}`,
                              { role, updatedAt: NOW },
                          ],
                      ]
                    : []
            );
        }
    );

    it("does not promote a deactivated account, but still demotes one", async () => {
        person("member", "member", { archived: true });
        person("admin", "admin", { archived: true });

        await expect(change("owner", "member", "admin")).resolves.toEqual({
            status: "target-archived",
        });
        await expect(change("owner", "admin", "member")).resolves.toEqual({
            status: "changed",
            targetReferenceId: "admin-uid",
        });
    });
});

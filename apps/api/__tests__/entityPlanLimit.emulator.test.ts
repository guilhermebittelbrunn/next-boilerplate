import { randomUUID } from "node:crypto";
import { EntityType } from "@repo/sdk/src/types";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { entityRepository } = await import(
    "@/(shared)/repositories/entity.repository"
);
const { organizationMemberRepository } = await import(
    "@/(shared)/repositories/organization-member.repository"
);

const RUN_ID = randomUUID();
const ROUNDS = 4;
const LIMIT = 3;
const RACE_TIMEOUT_MS = 60_000;
const db = () => getFirestoreAdmin();

const usedOrganizations: string[] = [];

function newOrganization(label: string): string {
    const organizationId = `emu-plan-limit-${label}-${RUN_ID}`;
    usedOrganizations.push(organizationId);
    return organizationId;
}

function record(organizationId: string, name: string) {
    return {
        organizationId,
        userId: `profile-${RUN_ID}`,
        name,
        description: "plan limit race",
        type: EntityType.CUSTOMER,
        photo: null,
        attachments: [],
        genre: null,
        birthdate: null,
        enabled: true,
    };
}

async function seed(organizationId: string, active: number): Promise<void> {
    for (let index = 0; index < active; index += 1) {
        await entityRepository.create(record(organizationId, `seed-${index}`));
    }
}

afterAll(async () => {
    await Promise.all(
        usedOrganizations.map(async (organizationId) => {
            const snapshot = await db()
                .collection("entity")
                .where("organizationId", "==", organizationId)
                .get();
            await Promise.all(snapshot.docs.map((doc) => doc.ref.delete()));
        })
    );
});

describe("entity plan limit against the Firestore emulator", () => {
    it(
        "two creations racing for the last slot let exactly one through",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const organizationId = newOrganization(`create-${round}`);
                await seed(organizationId, LIMIT - 1);

                const outcomes = await Promise.all([
                    entityRepository.createInOrganizationWithinLimit(
                        record(organizationId, "a"),
                        LIMIT
                    ),
                    entityRepository.createInOrganizationWithinLimit(
                        record(organizationId, "b"),
                        LIMIT
                    ),
                ]);

                expect(
                    outcomes.filter((created) => created !== null),
                    `round ${round}`
                ).toHaveLength(1);
                expect(
                    await entityRepository.countActiveInOrganization(
                        organizationId
                    ),
                    `round ${round}`
                ).toBe(LIMIT);
            }
        },
        RACE_TIMEOUT_MS
    );

    it(
        "a creation and a restore racing for the last slot let exactly one through",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const organizationId = newOrganization(`restore-${round}`);
                await seed(organizationId, LIMIT - 1);
                const deleted = await entityRepository.create(
                    record(organizationId, "deleted")
                );
                await entityRepository.delete(deleted.id);

                const [created, restored] = await Promise.all([
                    entityRepository.createInOrganizationWithinLimit(
                        record(organizationId, "new"),
                        LIMIT
                    ),
                    entityRepository.restoreInOrganizationWithinLimit(
                        deleted.id,
                        organizationId,
                        LIMIT
                    ),
                ]);

                const passed =
                    Number(created !== null) +
                    Number(restored.status === "restored");
                expect(passed, `round ${round}`).toBe(1);
                expect(
                    await entityRepository.countActiveInOrganization(
                        organizationId
                    ),
                    `round ${round}`
                ).toBe(LIMIT);
            }
        },
        RACE_TIMEOUT_MS
    );

    it(
        "simultaneous creations see consecutive totals and only one claims the notice",
        async () => {
            const organizationId = newOrganization("notice");
            const profileId = `emu-notice-${RUN_ID}`;
            const memberRef = db()
                .collection("organizationMember")
                .doc(profileId);
            await memberRef.set({ organizationId, userId: profileId });
            await seed(organizationId, LIMIT - 1);
            const claim = () =>
                organizationMemberRepository.claimPlanLimitNotice({
                    userId: profileId,
                    organizationId,
                    resource: "entity",
                    limit: LIMIT,
                    crossed: true,
                    now: new Date(),
                });

            const created = await Promise.all(
                ["a", "b"].map((name) =>
                    entityRepository.createInOrganizationWithinLimit(
                        record(organizationId, name),
                        LIMIT + 1
                    )
                )
            );
            expect(created.map((outcome) => outcome?.total).sort()).toEqual([
                LIMIT,
                LIMIT + 1,
            ]);

            const claims = await Promise.all([claim(), claim()]);
            expect(claims.filter(Boolean)).toHaveLength(1);
            // The second creation of the same month only remembers the drop.
            await expect(claim()).resolves.toBe(false);
            expect(
                (await memberRef.get()).get("planLimitNotices.entity.rearmed")
            ).toBe(true);
            await memberRef.delete();
        },
        RACE_TIMEOUT_MS
    );

    it("does not count soft-deleted records nor other organizations", async () => {
        const organizationId = newOrganization("scope");
        const other = newOrganization("scope-other");
        await seed(organizationId, LIMIT - 1);
        await seed(other, LIMIT);
        const deleted = await entityRepository.create(
            record(organizationId, "deleted")
        );
        await entityRepository.delete(deleted.id);

        const created = await entityRepository.createInOrganizationWithinLimit(
            record(organizationId, "fits"),
            LIMIT
        );
        expect(created?.total).toBe(LIMIT);
        expect(created?.record.organizationId).toBe(organizationId);
        expect(created?.record.deletedAt).toBeNull();

        await expect(
            entityRepository.createInOrganizationWithinLimit(
                record(organizationId, "over"),
                LIMIT
            )
        ).resolves.toBeNull();
        await expect(
            entityRepository.restoreInOrganizationWithinLimit(
                deleted.id,
                organizationId,
                LIMIT
            )
        ).resolves.toEqual({ status: "limit-reached" });
        expect(await entityRepository.findById(deleted.id)).toBeNull();
    });

    it("answers restored for an active record and not-found for a missing one", async () => {
        const organizationId = newOrganization("restore-edges");
        const active = await entityRepository.create(
            record(organizationId, "active")
        );

        await expect(
            entityRepository.restoreInOrganizationWithinLimit(
                active.id,
                organizationId,
                0
            )
        ).resolves.toEqual({ status: "restored", total: null });
        await expect(
            entityRepository.restoreInOrganizationWithinLimit(
                `missing-${RUN_ID}`,
                organizationId,
                LIMIT
            )
        ).resolves.toEqual({ status: "not-found" });
    });
});

describe("plan limit notice against the Firestore emulator", () => {
    const usedMembers: string[] = [];
    const members = () => db().collection("organizationMember");
    const claim = (userId: string, organizationId: string) =>
        organizationMemberRepository.claimPlanLimitNotice({
            userId,
            organizationId,
            resource: "entity",
            limit: 10,
            crossed: true,
            now: new Date(),
        });

    afterAll(async () => {
        await Promise.all(usedMembers.map((id) => members().doc(id).delete()));
    });

    it("refuses without a membership and does not create one", async () => {
        const userId = `emu-notice-missing-${RUN_ID}`;

        await expect(claim(userId, `org-${RUN_ID}`)).resolves.toBe(false);
        expect((await members().doc(userId).get()).exists).toBe(false);
    });

    it("refuses a membership of another organization and writes nothing", async () => {
        const userId = `emu-notice-moved-${RUN_ID}`;
        usedMembers.push(userId);
        await members().doc(userId).set({ organizationId: "current-org" });

        await expect(claim(userId, "previous-org")).resolves.toBe(false);
        expect((await members().doc(userId).get()).data()).toEqual({
            organizationId: "current-org",
        });
    });
});

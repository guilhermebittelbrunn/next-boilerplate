import { randomUUID } from "node:crypto";
import { EntityType } from "@repo/sdk/src/types";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { entityRepository } = await import(
    "@/(shared)/repositories/entity.repository"
);

const RUN_ID = randomUUID();
const ROUNDS = 4;
const LIMIT = 3;
const ROUND_TRIP_RECORDS = 5;
const STATUS_RECORDS = 3;
const LIMIT_RECORDS = 6;
const UNSTAMPED_ID = `emu-bulk-unstamped-${RUN_ID}`;
const RACE_TIMEOUT_MS = 60_000;
const db = () => getFirestoreAdmin();

const usedOrganizations: string[] = [];

function newOrganization(label: string): string {
    const organizationId = `emu-bulk-${label}-${RUN_ID}`;
    usedOrganizations.push(organizationId);
    return organizationId;
}

function record(organizationId: string, name: string) {
    return {
        organizationId,
        userId: `profile-${RUN_ID}`,
        name,
        description: "bulk write",
        type: EntityType.CUSTOMER,
        photo: null,
        attachments: [],
        genre: null,
        birthdate: null,
        enabled: true,
    };
}

async function seed(organizationId: string, count: number): Promise<string[]> {
    const ids: string[] = [];
    for (let index = 0; index < count; index += 1) {
        const created = await entityRepository.create(
            record(organizationId, `seed-${index}`)
        );
        ids.push(created.id);
    }
    return ids;
}

const raw = async (id: string) =>
    (await db().collection("entity").doc(id).get()).data();

afterAll(async () => {
    await db().collection("entity").doc(UNSTAMPED_ID).delete();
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

describe("entity bulk writes against the Firestore emulator", () => {
    it("writes only the organization's records and leaves the others untouched", async () => {
        const organizationId = newOrganization("scope");
        const other = newOrganization("scope-other");
        const [own, alreadyDeleted] = await seed(organizationId, 2);
        const [foreign] = await seed(other, 1);
        await entityRepository.delete(alreadyDeleted);
        await db()
            .collection("entity")
            .doc(UNSTAMPED_ID)
            .set({ name: "unstamped", deletedAt: null });
        const untouched = [alreadyDeleted, foreign, UNSTAMPED_ID];
        const before = await Promise.all(untouched.map(raw));
        const ids = [
            own,
            alreadyDeleted,
            foreign,
            UNSTAMPED_ID,
            `missing-${RUN_ID}`,
            "a/b",
            "__x__",
        ];

        await expect(
            entityRepository.deleteBulkInOrganization(ids, organizationId)
        ).resolves.toEqual({ applied: 2, changedIds: [own] });
        await expect(
            entityRepository.deleteBulkInOrganization([UNSTAMPED_ID], "")
        ).resolves.toEqual({ applied: 0, changedIds: [] });

        expect(await Promise.all(untouched.map(raw))).toEqual(before);
        expect(await entityRepository.findById(own)).toBeNull();
        expect((await raw(`missing-${RUN_ID}`)) ?? null).toBeNull();
    });

    it("brings the list and the summary back after deleting and restoring", async () => {
        const organizationId = newOrganization("round-trip");
        const ids = await seed(organizationId, ROUND_TRIP_RECORDS);
        const summary =
            await entityRepository.summaryByOrganization(organizationId);

        await entityRepository.deleteBulkInOrganization(ids, organizationId);
        expect(
            await entityRepository.countActiveInOrganization(organizationId)
        ).toBe(0);

        await expect(
            entityRepository.restoreBulkInOrganization(
                ids,
                organizationId,
                null
            )
        ).resolves.toEqual({
            result: { applied: ROUND_TRIP_RECORDS, changedIds: ids },
            total: null,
        });
        expect(
            await entityRepository.summaryByOrganization(organizationId)
        ).toEqual(summary);
    });

    it("stamps only the records whose status changes and skips deleted ones", async () => {
        const organizationId = newOrganization("status");
        const [enabled, disabled, deleted] = await seed(
            organizationId,
            STATUS_RECORDS
        );
        await db()
            .collection("entity")
            .doc(disabled)
            .update({ enabled: false });
        await entityRepository.delete(deleted);
        const before = await Promise.all([disabled, deleted].map(raw));

        await expect(
            entityRepository.setEnabledBulkInOrganization(
                [enabled, disabled, deleted],
                organizationId,
                false
            )
        ).resolves.toEqual({ applied: 2, changedIds: [enabled] });

        expect((await raw(enabled))?.enabled).toBe(false);
        expect(await Promise.all([disabled, deleted].map(raw))).toEqual(before);
    });

    it("restores what fits, in the order asked, without spending a slot on active records", async () => {
        const organizationId = newOrganization("limit");
        const [active, ...rest] = await seed(organizationId, LIMIT_RECORDS);
        await entityRepository.deleteBulkInOrganization(rest, organizationId);
        const asked = [active, ...[...rest].reverse()];
        // One record is already active, which leaves room for two more.
        const fitting = asked.slice(1, LIMIT);

        await expect(
            entityRepository.restoreBulkInOrganization(
                asked,
                organizationId,
                LIMIT
            )
        ).resolves.toEqual({
            result: { applied: LIMIT, changedIds: fitting },
            total: LIMIT,
        });
        expect(
            await entityRepository.countActiveInOrganization(organizationId)
        ).toBe(LIMIT);
    });

    it(
        "a bulk restore and a creation racing for the last slot never exceed the limit",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const organizationId = newOrganization(`race-${round}`);
                await seed(organizationId, LIMIT - 1);
                const deleted = await seed(organizationId, 2);
                await entityRepository.deleteBulkInOrganization(
                    deleted,
                    organizationId
                );

                const [created, restored] = await Promise.all([
                    entityRepository.createInOrganizationWithinLimit(
                        record(organizationId, "new"),
                        LIMIT
                    ),
                    entityRepository.restoreBulkInOrganization(
                        deleted,
                        organizationId,
                        LIMIT
                    ),
                ]);

                expect(
                    Number(created !== null) +
                        restored.result.changedIds.length,
                    `round ${round}`
                ).toBe(1);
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
});

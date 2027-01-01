import { randomUUID } from "node:crypto";
import { EntityType } from "@repo/sdk/src/types";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { entityRepository } = await import(
    "@/(shared)/repositories/entity.repository"
);

const ROUNDS = 4;
const RACE_TIMEOUT_MS = 60_000;
const ORGANIZATION_ID = `emu-concurrent-edit-${randomUUID()}`;
const db = () => getFirestoreAdmin();

const create = () =>
    entityRepository.create({
        organizationId: ORGANIZATION_ID,
        userId: "profile",
        name: "Original",
        description: "concurrent edit race",
        type: EntityType.CUSTOMER,
        photo: null,
        attachments: [],
        genre: null,
        birthdate: null,
        enabled: true,
    });

const versionOf = async (id: string) => {
    const record = await entityRepository.findById(id);
    return record?.updatedAt ?? "";
};

afterAll(async () => {
    const snapshot = await db()
        .collection("entity")
        .where("organizationId", "==", ORGANIZATION_ID)
        .get();
    await Promise.all(snapshot.docs.map((doc) => doc.ref.delete()));
});

describe("concurrent edits against the Firestore emulator", () => {
    it(
        "lets exactly one of two writes over the same version through",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const { id } = await create();
                const version = await versionOf(id);
                const rename = (name: string) =>
                    entityRepository.updateIfUnchanged(
                        { id, name },
                        version,
                        () => true
                    );

                const outcomes = await Promise.all([rename("a"), rename("b")]);

                expect(
                    outcomes.map((outcome) => outcome.status).sort(),
                    `round ${round}`
                ).toEqual(["changed", "updated"]);
                expect(await versionOf(id)).not.toBe(version);
            }
        },
        RACE_TIMEOUT_MS
    );

    it(
        "does the same when the writes carry files",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const { id } = await create();
                const version = await versionOf(id);
                const attach = (name: string) =>
                    entityRepository.updateWithAttachments({
                        id,
                        organizationId: ORGANIZATION_ID,
                        fields: { name },
                        add: [
                            {
                                id: name,
                                name: `${name}.pdf`,
                                contentType: "application/pdf",
                                size: 1,
                            },
                        ],
                        removeIds: [],
                        maxFiles: 10,
                        expectedUpdatedAt: version,
                    });

                const outcomes = await Promise.all([attach("a"), attach("b")]);

                expect(
                    outcomes.map((outcome) => outcome.status).sort(),
                    `round ${round}`
                ).toEqual(["changed", "updated"]);
                const stored = await entityRepository.findById(id);
                expect(stored?.attachments).toHaveLength(1);
            }
        },
        RACE_TIMEOUT_MS
    );
});

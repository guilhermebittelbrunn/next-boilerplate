import { randomUUID } from "node:crypto";
import { EntityType } from "@repo/sdk/src/types";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildSearchTerms } from "@/(shared)/lib/search-terms.mjs";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { entityRepository } = await import(
    "@/(shared)/repositories/entity.repository"
);

const RUN_ID = randomUUID();
const ORGANIZATION = `emu-search-${RUN_ID}`;
const OTHER_ORGANIZATION = `emu-search-other-${RUN_ID}`;
const TOTAL = 60;
/** More than one page, so the two-word search has to continue from a cursor. */
const BOTH_WORDS = 25;
const PAGE = { limit: 20, cursorId: null };
/** One instant for a whole group, so only the document id can break the tie. */
const TIED_INSTANT = new Date("2025-03-01T00:00:00.000Z");
const OLDEST_INSTANT = new Date("2025-01-01T00:00:00.000Z");

const collection = () => getFirestoreAdmin().collection("entity");

const write = (
    organizationId: string,
    name: string,
    createdAt = TIED_INSTANT
) =>
    collection().add({
        organizationId,
        userId: "emu-search",
        name,
        description: "",
        type: EntityType.CUSTOMER,
        photo: null,
        genre: null,
        birthdate: null,
        enabled: true,
        createdAt,
        updatedAt: createdAt,
        deletedAt: null,
        searchTerms: buildSearchTerms({ name }, ["name"]),
    });

const search = (words: string[], cursorId: string | null = null) =>
    entityRepository.searchInOrganization(ORGANIZATION, words, {
        ...PAGE,
        cursorId,
    });

let oldestId = "";

beforeAll(async () => {
    oldestId = (await write(ORGANIZATION, "Zacarias Antigo", OLDEST_INSTANT))
        .id;
    await Promise.all([
        ...Array.from({ length: TOTAL - 1 }, (_, index) =>
            write(ORGANIZATION, index < BOTH_WORDS ? "Silva Joao" : "Silva Ana")
        ),
        write(OTHER_ORGANIZATION, "Zacarias Alheio"),
    ]);
});

afterAll(async () => {
    const snapshots = await Promise.all(
        [ORGANIZATION, OTHER_ORGANIZATION].map((organizationId) =>
            collection().where("organizationId", "==", organizationId).get()
        )
    );
    await Promise.all(
        snapshots.flatMap((snapshot) =>
            snapshot.docs.map((docSnap) => docSnap.ref.delete())
        )
    );
});

describe("entity search against the Firestore emulator", () => {
    it("finds the oldest record on the first page, only in its organization", async () => {
        const page = await search(["zaca"]);

        expect(page.items.map((row) => row.id)).toEqual([oldestId]);
        expect(page.nextCursorId).toBeNull();
    });

    it("pages two words over records sharing one instant, once each", async () => {
        const first = await search(["silva", "joao"]);
        const second = await search(["silva", "joao"], first.nextCursorId);

        const ids = [...first.items, ...second.items].map((row) => row.id);
        expect(first.items).toHaveLength(PAGE.limit);
        expect(new Set(ids).size).toBe(BOTH_WORDS);
        expect(ids).toHaveLength(BOTH_WORDS);
        expect(second.nextCursorId).toBeNull();
    });

    it("drops a deleted record and brings it back when restored", async () => {
        await entityRepository.delete(oldestId);
        expect((await search(["zacarias"])).items).toEqual([]);

        await entityRepository.restore(oldestId);
        expect((await search(["zacarias"])).items).toHaveLength(1);
    });
});

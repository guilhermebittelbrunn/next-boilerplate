import { randomUUID } from "node:crypto";
import { UserType } from "@repo/sdk/src/types";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("@repo/auth/server", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@repo/auth/server")>()),
    getAuthInstance: () => ({
        getUsers: (ids: { uid: string }[]) =>
            Promise.resolve({
                users: ids.map(({ uid }) => ({
                    uid,
                    email: `${uid}@example.com`,
                    metadata: {},
                    providerData: [],
                })),
                notFound: [],
            }),
    }),
}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { userRepository } = await import(
    "@/(shared)/repositories/user.repository"
);

const RUN_ID = randomUUID();
// Far in the future, so profiles left by other suites sort after these.
const TIED = new Date("2099-01-01T00:00:00.000Z");
const NEWER = new Date("2099-01-02T00:00:00.000Z");
const ADMIN_STAMP = new Date("2099-01-03T00:00:00.000Z");
const idOf = (label: string) => `emu-page-${label}-${RUN_ID}`;

const PROFILES = [
    { label: "admin", type: UserType.ADMIN, createdAt: ADMIN_STAMP },
    { label: "newer", type: UserType.COMMON, createdAt: NEWER },
    { label: "tied-a", type: UserType.COMMON, createdAt: TIED },
    { label: "tied-b", type: UserType.COMMON, createdAt: TIED },
    { label: "tied-c", type: UserType.COMMON, createdAt: TIED },
];

const collection = () => getFirestoreAdmin().collection("user");

beforeAll(async () => {
    await Promise.all(
        PROFILES.map(({ label, type, createdAt }) =>
            collection()
                .doc(idOf(label))
                .set({
                    reference_id: idOf(label),
                    type,
                    createdAt,
                    deletedAt: null,
                })
        )
    );
});

afterAll(async () => {
    await Promise.all(
        PROFILES.map(({ label }) => collection().doc(idOf(label)).delete())
    );
});

describe("userRepository.listPage against the Firestore emulator", () => {
    it("walks the pages newest first, ties broken by id, without repeating", async () => {
        const first = await userRepository.listPage(
            { type: UserType.COMMON },
            { limit: 2, cursorId: null }
        );
        const second = await userRepository.listPage(
            { type: UserType.COMMON },
            { limit: 2, cursorId: first.nextCursorId }
        );

        expect([...first.items, ...second.items].map(({ id }) => id)).toEqual(
            ["newer", "tied-c", "tied-b", "tied-a"].map(idOf)
        );
    });

    it("includes every type when none is asked for", async () => {
        const { items } = await userRepository.listPage(
            {},
            { limit: 2, cursorId: null }
        );

        expect(items.map(({ id }) => id)).toEqual(["admin", "newer"].map(idOf));
    });
});

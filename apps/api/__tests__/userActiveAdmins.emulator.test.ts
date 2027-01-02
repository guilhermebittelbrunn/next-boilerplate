import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { userRepository } = await import(
    "@/(shared)/repositories/user.repository"
);

const RUN_ID = randomUUID();
const db = () => getFirestoreAdmin();
const idOf = (label: string) => `emu-active-admin-${label}-${RUN_ID}`;

const PROFILES = [
    { label: "admin", type: "admin", deletedAt: null },
    { label: "other-admin", type: "admin", deletedAt: null },
    { label: "deleted-admin", type: "admin", deletedAt: new Date() },
    { label: "common", type: "common", deletedAt: null },
];

afterAll(async () => {
    await Promise.all(
        PROFILES.map(({ label }) =>
            db().collection("user").doc(idOf(label)).delete()
        )
    );
});

describe("userRepository.listActiveAdminIds contra o emulador do Firestore", () => {
    it("traz só os admins que não foram apagados", async () => {
        await Promise.all(
            PROFILES.map(({ label, type, deletedAt }) =>
                db()
                    .collection("user")
                    .doc(idOf(label))
                    .set({ reference_id: idOf(label), type, deletedAt })
            )
        );

        const ids = await userRepository.listActiveAdminIds();

        expect(ids.filter((id) => id.endsWith(RUN_ID)).sort()).toEqual([
            idOf("admin"),
            idOf("other-admin"),
        ]);
    });
});

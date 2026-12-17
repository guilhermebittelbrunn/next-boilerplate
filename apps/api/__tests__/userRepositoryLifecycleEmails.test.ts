import { Timestamp } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { fakeDb, docs, updates, transactionUpdates } = vi.hoisted(() => {
    const store = new Map<string, Record<string, unknown>>();
    const plainUpdates: { id: string; data: Record<string, unknown> }[] = [];
    const txUpdates: { id: string; data: Record<string, unknown> }[] = [];

    return {
        docs: store,
        updates: plainUpdates,
        transactionUpdates: txUpdates,
        fakeDb: {
            runTransaction: (
                work: (transaction: {
                    get: (ref: { id: string }) => Promise<unknown>;
                    update: (
                        ref: { id: string },
                        data: Record<string, unknown>
                    ) => void;
                }) => Promise<unknown>
            ) =>
                work({
                    get: (ref) =>
                        Promise.resolve({
                            id: ref.id,
                            exists: store.has(ref.id),
                            data: () => store.get(ref.id),
                        }),
                    update: (ref, data) => {
                        txUpdates.push({ id: ref.id, data });
                    },
                }),
            collection: () => ({
                doc: (id: string) => ({
                    id,
                    update: (data: Record<string, unknown>) => {
                        plainUpdates.push({ id, data });
                        return Promise.resolve();
                    },
                }),
            }),
        },
    };
});

vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));
vi.mock("@repo/auth/server", () => ({ getAuthInstance: () => ({}) }));

const { userRepository } = await import(
    "@/(shared)/repositories/user.repository"
);

const NOW = new Date("2026-12-17T12:00:00.000Z");
const LAST_ACCESS = Timestamp.fromDate(new Date("2026-11-10T00:00:00.000Z"));
const alwaysDue = () => true;

beforeEach(() => {
    docs.clear();
    updates.length = 0;
    transactionUpdates.length = 0;
});

describe("claimWelcomeEmail", () => {
    it("moves a pending welcome to sent, once", async () => {
        docs.set("p1", { lifecycleEmails: { welcome: "pending" } });

        expect(await userRepository.claimWelcomeEmail("p1")).toBe(true);
        expect(transactionUpdates).toEqual([
            { id: "p1", data: { "lifecycleEmails.welcome": "sent" } },
        ]);
    });

    it.each([
        ["already sent", { lifecycleEmails: { welcome: "sent" } }],
        ["without the marker", {}],
    ])("refuses a profile %s", async (_case, row) => {
        docs.set("p1", row);

        expect(await userRepository.claimWelcomeEmail("p1")).toBe(false);
        expect(transactionUpdates).toHaveLength(0);
    });
});

describe("claimReengagementEmail", () => {
    it("stamps the send without touching updatedAt and answers the previous stamp", async () => {
        docs.set("p1", { deletedAt: null, lastAccessAt: LAST_ACCESS });

        expect(
            await userRepository.claimReengagementEmail("p1", NOW, alwaysDue)
        ).toEqual({ previous: null });
        expect(transactionUpdates).toEqual([
            {
                id: "p1",
                data: { "lifecycleEmails.reengagementSentAt": NOW },
            },
        ]);
    });

    it("hands the rule a profile with readable instants", async () => {
        docs.set("p1", { deletedAt: null, lastAccessAt: LAST_ACCESS });
        const isDue = vi.fn().mockReturnValue(true);

        await userRepository.claimReengagementEmail("p1", NOW, isDue);

        expect(isDue.mock.calls[0][0].lastAccessAt).toEqual(
            LAST_ACCESS.toDate()
        );
    });

    it("refuses a profile the rule no longer considers due", async () => {
        docs.set("p1", { deletedAt: null, lastAccessAt: LAST_ACCESS });

        expect(
            await userRepository.claimReengagementEmail("p1", NOW, () => false)
        ).toBe(false);
        expect(transactionUpdates).toHaveLength(0);
    });

    it("refuses an archived profile", async () => {
        docs.set("p1", { deletedAt: Timestamp.fromDate(NOW) });

        expect(
            await userRepository.claimReengagementEmail("p1", NOW, alwaysDue)
        ).toBe(false);
    });

    it("refuses a profile that is gone", async () => {
        expect(
            await userRepository.claimReengagementEmail("gone", NOW, alwaysDue)
        ).toBe(false);
    });
});

describe("setReengagementEmails", () => {
    it("writes only the one preference, by dotted path", async () => {
        await userRepository.setReengagementEmails("p1", false);

        expect(updates).toHaveLength(1);
        expect(updates[0].data).toMatchObject({
            "preferences.reengagementEmails": false,
        });
        expect(Object.keys(updates[0].data)).toEqual([
            "preferences.reengagementEmails",
            "updatedAt",
        ]);
    });
});

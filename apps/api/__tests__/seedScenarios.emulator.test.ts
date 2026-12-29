/* biome-ignore-all lint/style/noMagicNumbers: expected values are the seed fixture */
import { randomUUID } from "node:crypto";
import { UserType } from "@repo/sdk/src/types";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
    buildScenarioDocuments,
    SCENARIO_ACCOUNTS,
    writeScenarioDocuments,
} from "../scripts/seedScenarios.mjs";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@repo/auth/server", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@repo/auth/server")>()),
    getAuthInstance: () => ({
        getUsers: (identifiers: { uid: string }[]) =>
            Promise.resolve({
                users: identifiers.map(({ uid }) => ({
                    uid,
                    email: `${uid}@example.com`,
                })),
            }),
    }),
}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { userRepository } = await import(
    "@/(shared)/repositories/user.repository"
);
const { creditRepository } = await import(
    "@/(shared)/repositories/credit.repository"
);
const { purchaseRepository } = await import(
    "@/(shared)/repositories/purchase.repository"
);
const { organizationMemberRepository } = await import(
    "@/(shared)/repositories/organization-member.repository"
);
const { organizationInvitationRepository } = await import(
    "@/(shared)/repositories/organization-invitation.repository"
);
const { buildBillingSummary } = await import("@/(shared)/lib/billing-summary");
const { invitationDocumentId } = await import(
    "@/(shared)/lib/organization-invitation"
);

const RUN_ID = randomUUID();
const PREFIX = `emu-${RUN_ID}`;
// A month nothing else writes to, so the summary only sees these documents.
const NOW = new Date("2099-03-20T12:00:00.000Z");
const ORGANIZATION_ID = `${PREFIX}_team`;
const SEEDED_SUBSCRIPTIONS = 4;
const EXPECTED_BALANCE = 85;
const PURCHASE_LIMIT = 10;
const EXPECTED_LEDGER = [
    [-10, 85],
    [-5, 95],
    [100, 100],
    [-50, 0],
    [50, 50],
];

const profileIds: Record<string, string> = Object.fromEntries(
    SCENARIO_ACCOUNTS.map(({ key }) => [key, `emu-seed-${key}-${RUN_ID}`])
);
const documents = buildScenarioDocuments({
    now: NOW,
    profileIds,
    idPrefix: PREFIX,
});

beforeAll(async () => {
    const db = getFirestoreAdmin();
    await Promise.all(
        Object.values(profileIds).map((id) =>
            db.collection("user").doc(id).set({
                reference_id: id,
                type: UserType.COMMON,
                createdAt: NOW,
                updatedAt: NOW,
                deletedAt: null,
            })
        )
    );
    await writeScenarioDocuments(db, documents);
});

afterAll(async () => {
    const db = getFirestoreAdmin();
    await Promise.all(
        documents.map(({ collection, id }) =>
            db.collection(collection).doc(id).delete()
        )
    );
    await Promise.all(
        Object.values(profileIds).map((id) =>
            db.collection("user").doc(id).delete()
        )
    );
});

describe("seed scenarios read back through the repositories", () => {
    it.each([
        ["active", "active"],
        ["pastDue", "past_due"],
        ["trial", "trialing"],
        ["canceled", "canceled"],
    ])("reads the %s subscription", async (key, status) => {
        const profile = await userRepository.findById(profileIds[key]);

        expect(profile?.subscription?.status).toBe(status);
        expect(profile?.subscription?.currentPeriodEnd).toBeInstanceOf(Date);
        if (key === "trial") {
            expect(profile?.subscription?.trialEnd).toBeInstanceOf(Date);
        }
    });

    it("feeds the admin billing summary", async () => {
        const summary = await buildBillingSummary(NOW);

        expect(summary.revenue.byCurrency).toEqual([
            { currency: "brl", amountPaid: 7900, invoiceCount: 2 },
        ]);
        expect(summary.conversion.current).toMatchObject({
            signUps: 3,
            newSubscriptions: 1,
            oneTimePurchases: 1,
        });
        expect(summary.conversion.previous).toMatchObject({
            signUps: 4,
            newSubscriptions: 3,
            oneTimePurchases: 1,
        });
        const activations = summary.recentActivations.slice(
            0,
            SEEDED_SUBSCRIPTIONS
        );
        expect(activations.map(({ planName }) => planName).sort()).toEqual([
            "Pro",
            "Pro",
            "Starter",
            "Starter",
        ]);
        for (const activation of activations) {
            expect(activation.subscriber?.email).toContain(RUN_ID);
        }
        const ownPlans = summary.plans.filter(({ priceId }) =>
            priceId?.includes(RUN_ID)
        );
        expect(ownPlans.map(({ name, count }) => [name, count])).toEqual([
            ["Pro", 2],
            ["Starter", 1],
        ]);
        expect(summary.cancellations.requested).toEqual([
            { reason: "too_expensive", count: 1 },
        ]);
    });

    it("reads the balance, the ledger and both purchases", async () => {
        const userId = profileIds.credits;

        expect(await creditRepository.getBalance(userId)).toBe(
            EXPECTED_BALANCE
        );
        const { items } = await purchaseRepository.listByUserId(
            userId,
            PURCHASE_LIMIT
        );
        expect(items.map(({ status }) => status)).toEqual(["paid", "refunded"]);
        const ledger = await creditRepository.listPageByUserId(userId, {
            limit: PURCHASE_LIMIT,
            cursorId: null,
        });
        expect(
            ledger.items.map(({ amount, balanceAfter }) => [
                amount,
                balanceAfter,
            ])
        ).toEqual(EXPECTED_LEDGER);
    });

    it("reads the team and its pending invitation", async () => {
        const members =
            await organizationMemberRepository.listByOrganization(
                ORGANIZATION_ID
            );
        const invitations =
            await organizationInvitationRepository.listPendingByOrganization(
                ORGANIZATION_ID
            );

        expect(members.map(({ role }) => role).sort()).toEqual([
            "member",
            "owner",
        ]);
        expect(invitations.map(({ id }) => id)).toEqual([
            invitationDocumentId(ORGANIZATION_ID, "invited@example.com"),
        ]);
    });
});

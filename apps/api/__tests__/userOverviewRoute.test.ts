/** biome-ignore-all lint/style/noMagicNumbers: the statuses, amounts and counts are the values under test. */
import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { Timestamp } from "firebase-admin/firestore";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    resolveApiActor: vi.fn(),
    getUser: vi.fn(),
    getUsers: vi.fn(),
    findByReferenceId: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    planFind: vi.fn(),
    getBalance: vi.fn(),
    listByUserId: vi.fn(),
    listWithdrawals: vi.fn(),
    findMembership: vi.fn(),
    findOrganization: vi.fn(),
    billingEnabled: vi.fn(),
    membersEnabled: vi.fn(),
}));

vi.mock("@/(shared)/lib/activity-recorder", () => ({
    recordUserActivity: vi.fn(),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: mocks.resolveApiActor,
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        getUser: mocks.getUser,
        getUsers: mocks.getUsers,
    }),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: mocks.findByReferenceId,
        findById: mocks.findById,
        create: mocks.create,
        touchLastAccess: vi.fn(),
    },
}));
vi.mock("@/(shared)/repositories/plan-label.repository", () => ({
    planLabelRepository: { find: mocks.planFind },
}));
vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: { getBalance: mocks.getBalance },
}));
vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: { listByUserId: mocks.listByUserId },
}));
vi.mock("@/(shared)/repositories/withdrawal.repository", () => ({
    withdrawalRepository: { listByUserId: mocks.listWithdrawals },
}));
vi.mock("@/(shared)/repositories/organization-member.repository", () => ({
    organizationMemberRepository: { findByUserId: mocks.findMembership },
}));
vi.mock("@/(shared)/repositories/organization.repository", () => ({
    organizationRepository: { findById: mocks.findOrganization },
}));
vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: mocks.billingEnabled,
}));
vi.mock("@/(shared)/lib/organization-members", () => ({
    isOrganizationMembersEnabled: mocks.membersEnabled,
}));
vi.mock("@repo/payments", () => ({
    getStripeCustomerUrl: (id: string | null | undefined) =>
        id ? `https://dashboard.stripe.com/test/customers/${id}` : null,
}));

const { GET } = await import("@/app/(routes)/users/[id]/overview/route");

const ADMIN_UID = "auth-admin";
const INSTANT = "2026-03-01T10:00:00.000Z";
const stamp = Timestamp.fromDate(new Date(INSTANT));

const authRecord = (uid: string, overrides: object = {}) => ({
    uid,
    email: `${uid}@example.com`,
    emailVerified: true,
    displayName: `Name of ${uid}`,
    photoURL: null,
    phoneNumber: "+5511999999999",
    disabled: false,
    metadata: {
        creationTime: "Mon, 01 Jan 2024 00:00:00 GMT",
        lastSignInTime: "Mon, 01 Jan 2024 00:00:00 GMT",
        lastRefreshTime: null,
    },
    providerData: [
        {
            providerId: "google.com",
            uid: "google-subject",
            email: "other@example.com",
        },
    ],
    customClaims: { role: "secret" },
    tokensValidAfterTime: "Mon, 01 Jan 2024 00:00:00 GMT",
    ...overrides,
});

const profile = (id: string, overrides: object = {}) => ({
    id,
    reference_id: `uid-${id}`,
    type: UserType.COMMON,
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
    lastAccessAt: stamp,
    phone: "+5511999999999",
    preferences: { theme: "dark", locale: "pt-br" },
    lifecycleEmails: { welcome: "sent" },
    onboarding: { step: "profile", completedAt: null },
    entitlements: { features: ["x"] },
    purchaseAccess: { productIds: ["prod_1"] },
    stripeCustomerId: "cus_123",
    subscription: {
        subscriptionId: "sub_1",
        status: "active",
        priceId: "price_1",
        productId: "prod_1",
        unitAmount: 5800,
        currency: "brl",
        interval: "month",
        intervalCount: 1,
        currentPeriodEnd: stamp,
        cancelAtPeriodEnd: false,
        lastEventAt: stamp,
    },
    ...overrides,
});

const ADMIN_PROFILE = profile("admin", {
    reference_id: ADMIN_UID,
    type: UserType.ADMIN,
    stripeCustomerId: null,
    subscription: null,
});

let profiles: Record<string, ReturnType<typeof profile>>;

const request = () =>
    ({
        method: "GET",
        url: "http://localhost:3002/",
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: ADMIN_UID,
        }),
    }) as unknown as NextRequest;

async function read(id: string) {
    const response = await GET(request(), {
        params: Promise.resolve({ id }),
    });
    return { status: response.status, body: await response.json() };
}

const keysOf = (value: object) => Object.keys(value).sort();

beforeEach(() => {
    for (const mock of Object.values(mocks)) {
        mock.mockReset();
    }
    profiles = { p1: profile("p1"), admin: ADMIN_PROFILE };
    mocks.resolveApiActor.mockResolvedValue(authRecord(ADMIN_UID));
    mocks.findByReferenceId.mockResolvedValue(ADMIN_PROFILE);
    mocks.findById.mockImplementation((id: string) =>
        Promise.resolve(profiles[id] ?? null)
    );
    mocks.getUser.mockImplementation((uid: string) =>
        Promise.resolve(authRecord(uid))
    );
    mocks.getUsers.mockImplementation((ids: { uid: string }[]) =>
        Promise.resolve({ users: ids.map(({ uid }) => authRecord(uid)) })
    );
    mocks.planFind.mockResolvedValue({ name: "Pro" });
    mocks.getBalance.mockResolvedValue(-5);
    mocks.listByUserId.mockResolvedValue({ items: [], truncated: false });
    mocks.listWithdrawals.mockResolvedValue({ items: [], truncated: false });
    mocks.findMembership.mockResolvedValue({
        organizationId: "org-1",
        role: "owner",
        joinedAt: INSTANT,
    });
    mocks.findOrganization.mockResolvedValue({ ownerUserId: "boss" });
    mocks.billingEnabled.mockReturnValue(true);
    mocks.membersEnabled.mockReturnValue(true);
});

describe("GET /users/:id/overview", () => {
    it("answers with exactly the listed fields, whatever the records carry", async () => {
        const { status, body } = await read("p1");

        expect(status).toBe(HTTP_STATUS.OK);
        expect(keysOf(body.data)).toEqual(["billing", "organization", "user"]);
        expect(keysOf(body.data.user)).toEqual([
            "createdAt",
            "disabled",
            "displayName",
            "email",
            "id",
            "lastAccessAt",
            "lastTokenRefreshAt",
            "photoURL",
            "reference_id",
            "signInProviderIds",
            "type",
            "uid",
        ]);
        expect(keysOf(body.data.billing)).toEqual([
            "creditBalance",
            "paymentPending",
            "purchases",
            "purchasesTruncated",
            "stripeCustomerUrl",
            "subscription",
        ]);
        expect(keysOf(body.data.billing.subscription)).toEqual([
            "cancelAtPeriodEnd",
            "currency",
            "currentPeriodEnd",
            "interval",
            "intervalCount",
            "planName",
            "refundStatus",
            "status",
            "trialEnd",
            "unitAmount",
        ]);
        expect(keysOf(body.data.organization)).toEqual([
            "joinedAt",
            "owner",
            "role",
        ]);
        expect(body.data.user.createdAt).toBe(INSTANT);
        expect(body.data.user.signInProviderIds).toEqual(["google.com"]);
        expect(body.data.billing.subscription.planName).toBe("Pro");
        expect(body.data.billing.creditBalance).toBe(-5);
        expect(body.data.organization.owner).toBeNull();
    });

    it("answers a disabled account", async () => {
        mocks.getUser.mockResolvedValue(
            authRecord("uid-p1", { disabled: true })
        );

        const { status, body } = await read("p1");

        expect(status).toBe(HTTP_STATUS.OK);
        expect(body.data.user.disabled).toBe(true);
    });

    it("refuses a caller without a valid credential", async () => {
        mocks.resolveApiActor.mockResolvedValue(null);

        expect(await read("p1")).toEqual({
            status: HTTP_STATUS.UNAUTHORIZED,
            body: { error: { code: "AUTH_INVALID_TOKEN" } },
        });
    });

    it("refuses a common account", async () => {
        mocks.findByReferenceId.mockResolvedValue(profile("p1"));

        expect(await read("p1")).toEqual({
            status: HTTP_STATUS.FORBIDDEN,
            body: { error: { code: "ADMIN_FORBIDDEN" } },
        });
    });

    it("answers 404 for an unknown or archived id, and for an auth uid, creating nothing", async () => {
        expect(await read("uid-p1")).toEqual({
            status: HTTP_STATUS.NOT_FOUND,
            body: { error: { code: "USERS_NOT_FOUND" } },
        });
        expect(mocks.getUser).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it("answers 404 when the auth account is gone", async () => {
        mocks.getUser.mockRejectedValue({ code: "auth/user-not-found" });

        const { status } = await read("p1");

        expect(status).toBe(HTTP_STATUS.NOT_FOUND);
    });

    it("does not turn another auth failure into a 404", async () => {
        mocks.getUser.mockRejectedValue({ code: "auth/internal-error" });

        await expect(read("p1")).rejects.toEqual({
            code: "auth/internal-error",
        });
    });

    it("reads nothing about billing when it is switched off", async () => {
        mocks.billingEnabled.mockReturnValue(false);

        const { body } = await read("p1");

        expect(body.data.billing).toBeNull();
        expect(mocks.getBalance).not.toHaveBeenCalled();
        expect(mocks.listByUserId).not.toHaveBeenCalled();
        expect(mocks.planFind).not.toHaveBeenCalled();
    });

    it("leaves billing out for an admin who never paid", async () => {
        const { body } = await read("admin");

        expect(body.data.billing).toBeNull();
    });

    it("keeps billing for an admin with a payment history", async () => {
        profiles.admin = profile("admin", { type: UserType.ADMIN });

        const { body } = await read("admin");

        expect(body.data.billing.stripeCustomerUrl).toContain("cus_123");
    });

    it("answers an empty billing block for a person who bought nothing", async () => {
        profiles.p1 = profile("p1", {
            stripeCustomerId: null,
            subscription: null,
        });
        mocks.getBalance.mockResolvedValue(0);

        const { body } = await read("p1");

        expect(body.data.billing).toEqual({
            subscription: null,
            paymentPending: false,
            creditBalance: 0,
            purchases: [],
            purchasesTruncated: false,
            stripeCustomerUrl: null,
        });
    });

    it("tells how the refund of each withdrawal is going", async () => {
        mocks.listByUserId.mockResolvedValue({
            items: [
                { id: "cs_failed", status: "refunded" },
                { id: "cs_kept", status: "paid" },
            ],
            truncated: false,
        });
        mocks.listWithdrawals.mockResolvedValue({
            items: [
                {
                    id: "pi_1",
                    targetId: "cs_failed",
                    refundStatus: "failed",
                    failureReason: "expired_or_canceled_card",
                },
                { id: "pi_2", targetId: "sub_1", refundStatus: "pending" },
            ],
            truncated: false,
        });

        const { body } = await read("p1");

        expect(body.data.billing.purchases).toEqual([
            { id: "cs_failed", status: "refunded", refundStatus: "failed" },
            { id: "cs_kept", status: "paid", refundStatus: null },
        ]);
        expect(body.data.billing.subscription.refundStatus).toBe("pending");
        expect(mocks.listWithdrawals).toHaveBeenCalledWith("p1", 100);
    });

    it("says when the purchase list is incomplete", async () => {
        mocks.listByUserId.mockResolvedValue({ items: [], truncated: true });

        const { body } = await read("p1");

        expect(body.data.billing.purchasesTruncated).toBe(true);
        expect(mocks.listByUserId).toHaveBeenCalledWith("p1", 100);
    });

    it.each([
        ["members are off", () => mocks.membersEnabled.mockReturnValue(false)],
        [
            "there is no membership",
            () => mocks.findMembership.mockResolvedValue(null),
        ],
    ])("leaves the organization out when %s", async (_, given) => {
        given();

        const { body } = await read("p1");

        expect(body.data.organization).toBeNull();
    });

    it("identifies a member's organization by its owner", async () => {
        profiles.boss = profile("boss");
        mocks.findMembership.mockResolvedValue({
            organizationId: "org-1",
            role: "member",
            joinedAt: INSTANT,
        });

        const { body } = await read("p1");

        expect(body.data.organization.owner).toEqual({
            id: "boss",
            displayName: "Name of uid-boss",
            email: "uid-boss@example.com",
        });
    });

    it("answers a null owner when the owner is archived", async () => {
        mocks.findMembership.mockResolvedValue({
            organizationId: "org-1",
            role: "member",
            joinedAt: INSTANT,
        });

        const { body } = await read("p1");

        expect(body.data.organization).toEqual({
            role: "member",
            joinedAt: INSTANT,
            owner: null,
        });
    });
});

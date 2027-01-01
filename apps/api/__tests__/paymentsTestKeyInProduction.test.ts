import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { stripeAccessed, configured } = vi.hoisted(() => ({
    stripeAccessed: vi.fn(),
    configured: { value: true },
}));

vi.mock("server-only", () => ({}));

vi.mock("@repo/auth/server", () => ({
    getFirestoreAdmin: () => ({ collection: () => ({}) }),
}));

vi.mock("@repo/payments", () => ({
    getStripe: () =>
        configured.value
            ? new Proxy({}, { get: (_, name) => stripeAccessed(name) })
            : null,
    isPaymentsConfigured: () => configured.value,
}));

vi.mock("@/env", () => ({
    env: { NEXT_PUBLIC_APP_URL: "http://localhost:3000" },
}));

vi.mock("@/app/(guards)/common-panel", () => ({
    requireCommonPanelApi:
        (handler: (req: Request, ctx: unknown) => unknown) => (req: Request) =>
            handler(req, {
                subjectProfile: { id: "profile-1" },
                user: { email: "owner@example.com" },
            }),
}));

vi.mock("@/app/(guards)/admin", () => ({
    requireAdminApi: (handler: () => unknown) => () => handler(),
}));

vi.mock("@/(shared)/lib/billing-summary", () => ({
    buildBillingSummary: () => Promise.resolve({ activeSubscriptions: 1 }),
}));

const { isBillingEnabled, isSellingEnabled } = await import(
    "@/(shared)/lib/billing"
);
const { toPlanAccess } = await import("@/(shared)/lib/plan-access");
const { creditChargeOf } = await import("@/(shared)/lib/credits");

const writes = {
    checkout: (await import("@/app/(routes)/payments/checkout/route")).POST,
    "checkout/confirm": (
        await import("@/app/(routes)/payments/checkout/confirm/route")
    ).POST,
    purchases: (await import("@/app/(routes)/payments/purchases/route")).POST,
    portal: (await import("@/app/(routes)/payments/portal/route")).POST,
};

const { GET: getSummary } = await import(
    "@/app/(routes)/payments/summary/route"
);

const reads = {
    plans: {
        GET: (await import("@/app/(routes)/payments/plans/route")).GET,
        list: "plans",
    },
    products: {
        GET: (await import("@/app/(routes)/payments/products/route")).GET,
        list: "products",
    },
    catalog: {
        GET: (await import("@/app/(routes)/payments/catalog/route")).GET,
        list: "plans",
    },
};

const request = (method = "GET") =>
    new Request("http://localhost:3002/payments", { method });

beforeEach(() => {
    stripeAccessed.mockClear();
    configured.value = true;
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_offline_qa");
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("test key in production", () => {
    it.each(Object.entries(writes))(
        "refuses to sell through %s",
        async (_, handler) => {
            const response = await handler(
                request("POST") as never,
                {} as never
            );

            expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
            expect(await response.json()).toEqual({
                error: { code: "PAYMENTS_NOT_CONFIGURED" },
            });
            expect(stripeAccessed).not.toHaveBeenCalled();
        }
    );

    it.each(Object.entries(reads))(
        "answers %s as switched off",
        async (_, { GET, list }) => {
            const response = await GET(request() as never, {} as never);

            expect(response.status).toBe(HTTP_STATUS.OK);
            expect(await response.json()).toEqual({
                data: { enabled: false, [list]: [] },
            });
            expect(stripeAccessed).not.toHaveBeenCalled();
        }
    );

    it("keeps what is paid locked", () => {
        expect(isSellingEnabled()).toBe(false);
        expect(toPlanAccess({}).enforced).toBe(true);
        expect(creditChargeOf(1, "entity")).not.toBeNull();
    });

    it("keeps showing the admin what was already sold", async () => {
        const response = await getSummary(request() as never, {} as never);

        expect(await response.json()).toEqual({
            data: { enabled: true, activeSubscriptions: 1 },
        });
    });

    it("sells again with the exception on", () => {
        vi.stubEnv("BILLING_TEST_KEY_IN_PRODUCTION_ENABLED", "true");

        expect(isSellingEnabled()).toBe(true);
    });

    it.each(Object.entries(writes))(
        "lets %s past the sales check with the exception on",
        async (_, handler) => {
            vi.stubEnv("BILLING_TEST_KEY_IN_PRODUCTION_ENABLED", "true");

            const response = await handler(
                request("POST") as never,
                {} as never
            );

            expect(response.status).not.toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        }
    );

    it("sells with a live key", () => {
        vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_offline_qa");

        expect(isSellingEnabled()).toBe(true);
    });

    it("stays off altogether without Stripe keys", () => {
        configured.value = false;

        expect(isBillingEnabled()).toBe(false);
        expect(isSellingEnabled()).toBe(false);
    });
});

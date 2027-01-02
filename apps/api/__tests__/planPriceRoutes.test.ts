import { UserRoleLevel } from "@repo/auth/types";
import { AuditAction, AuditTargetType, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    auditOnceMock,
    getStripeMock,
    sellingMock,
    listMock,
    updateMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    auditOnceMock: vi.fn(),
    getStripeMock: vi.fn(),
    sellingMock: vi.fn(),
    listMock: vi.fn(),
    updateMock: vi.fn(),
}));

vi.mock("@repo/payments", () => ({ getStripe: getStripeMock }));
vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: () => true,
    isSellingEnabled: sellingMock,
}));
vi.mock("@/(shared)/lib/plan-price", () => ({
    listPlanPrices: listMock,
    updatePlanPrice: updateMock,
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: resolveApiActorMock,
}));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEventOnce: auditOnceMock,
    recordImpersonationSession: vi.fn(),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: findByReferenceIdMock,
        touchLastAccess: vi.fn(),
    },
}));

const { GET } = await import("@/app/(routes)/payments/plan-prices/route");
const { PUT } = await import("@/app/(routes)/payments/plan-prices/[id]/route");

const ADMIN = { id: "admin-profile", type: UserType.ADMIN };
const COMMON = { id: "common-profile", type: UserType.COMMON };

function request(
    method: string,
    actor: "admin" | "common",
    body?: unknown,
    impersonating = false
): NextRequest {
    const role = actor === "admin" ? UserRoleLevel.ADMIN : UserRoleLevel.COMMON;
    return {
        method,
        url: "http://localhost:3002/payments/plan-prices",
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: actor,
            [AUTH_REQUEST_HEADER.USER_ROLE]: role,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: impersonating
                ? UserRoleLevel.COMMON
                : role,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: impersonating
                ? "common"
                : actor,
        }),
        text: () => Promise.resolve(JSON.stringify(body)),
        json: () => Promise.resolve(body),
    } as unknown as NextRequest;
}

const signInAs = (actor: "admin" | "common") =>
    resolveApiActorMock.mockResolvedValue({ uid: actor, email: `${actor}@x` });

const put = (body: unknown, id = "price_old", impersonating = false) =>
    PUT(request("PUT", "admin", body, impersonating), { params: { id } });

async function codeOf(response: Response): Promise<string> {
    return ((await response.json()) as { error: { code: string } }).error.code;
}

beforeEach(() => {
    signInAs("admin");
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(uid === "admin" ? ADMIN : COMMON)
    );
    getStripeMock.mockReturnValue({});
    sellingMock.mockReturnValue(true);
    listMock.mockReset().mockResolvedValue({ ok: true, value: [] });
    updateMock.mockReset().mockResolvedValue({
        ok: true,
        value: { plan: { priceId: "price_new" }, portal: "unchanged" },
    });
    auditOnceMock.mockReset();
});

describe("GET /payments/plan-prices", () => {
    it("answers switched off without asking the provider", async () => {
        sellingMock.mockReturnValue(false);

        const response = await GET(request("GET", "admin"));

        await expect(response.json()).resolves.toEqual({
            data: { enabled: false, plans: [] },
        });
        expect(listMock).not.toHaveBeenCalled();
    });

    it("answers the code of a provider refusal", async () => {
        listMock.mockResolvedValue({
            ok: false,
            code: "PAYMENTS_PROVIDER_PERMISSION_DENIED",
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        });

        const response = await GET(request("GET", "admin"));

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe(
            "PAYMENTS_PROVIDER_PERMISSION_DENIED"
        );
    });

    it("refuses a visitor and a common account", async () => {
        signInAs("common");
        const common = await GET(request("GET", "common"));
        expect(common.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(common)).toBe("ADMIN_FORBIDDEN");

        resolveApiActorMock.mockResolvedValue(null);
        const visitor = await GET(request("GET", "common"));
        expect(visitor.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(listMock).not.toHaveBeenCalled();
    });
});

describe("PUT /payments/plan-prices/[id]", () => {
    it("changes the price and records who did it", async () => {
        updateMock.mockImplementation(async (_stripe, input) => {
            await input.onPriceLive({
                newPriceId: "price_new",
                planName: "Pro",
                currency: "brl",
                from: 4990,
                to: 5990,
                interval: "month",
                intervalCount: 1,
            });
            return { ok: true, value: { portal: "unchanged" } };
        });

        const response = await put({ unitAmount: 5990 });

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(auditOnceMock).toHaveBeenCalledWith(
            "plan-price_price_new",
            expect.objectContaining({
                action: AuditAction.PLAN_PRICE_UPDATE,
                actorUserId: ADMIN.id,
                targetType: AuditTargetType.PLAN,
                targetUserId: null,
                targetLabel: "Pro",
                changedFields: ["unitAmount"],
                priceChange: {
                    currency: "brl",
                    from: 4990,
                    to: 5990,
                    interval: "month",
                    intervalCount: 1,
                },
            })
        );
    });

    it("refuses a write while impersonating, without touching the provider", async () => {
        const response = await put({ unitAmount: 5990 }, "price_old", true);

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
        expect(updateMock).not.toHaveBeenCalled();
    });

    it("answers not configured while billing is off", async () => {
        getStripeMock.mockReturnValue(null);

        const response = await put({ unitAmount: 5990 });

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_NOT_CONFIGURED");
    });

    it.each([
        ["a zero amount", { unitAmount: 0 }, "price_old"],
        ["a fraction", { unitAmount: 49.9 }, "price_old"],
        ["a text", { unitAmount: "5990" }, "price_old"],
        ["an extra key", { unitAmount: 5990, currency: "usd" }, "price_old"],
        ["a foreign id", { unitAmount: 5990 }, "prod_1"],
    ])("refuses %s", async (_label, body, id) => {
        const response = await put(body, id);

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
        expect(updateMock).not.toHaveBeenCalled();
    });
});

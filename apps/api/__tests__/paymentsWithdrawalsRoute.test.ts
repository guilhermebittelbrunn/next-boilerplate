/** biome-ignore-all lint/style/noMagicNumbers: the days, amounts and instants are the values under test */
// @vitest-environment node

import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    actor: vi.fn(),
    profile: vi.fn(),
    stripe: vi.fn(),
    billingEnabled: vi.fn(),
    accept: vi.fn(),
    complete: vi.fn(),
    list: vi.fn(),
    find: vi.fn(),
    enqueue: vi.fn(),
    run: vi.fn(),
    email: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: vi.fn(),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: mocks.actor,
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: mocks.profile,
        touchLastAccess: vi.fn(),
    },
}));
vi.mock("@repo/payments", () => ({ getStripe: mocks.stripe }));
vi.mock("@/(shared)/lib/billing", () => ({
    isSellingEnabled: mocks.billingEnabled,
}));
vi.mock("@/(shared)/lib/withdrawals", () => ({
    acceptWithdrawal: mocks.accept,
    completeWithdrawal: mocks.complete,
    listWithdrawals: mocks.list,
}));
vi.mock("@/(shared)/lib/withdrawal-email", () => ({
    scheduleWithdrawalConfirmation: mocks.email,
}));
vi.mock("@/(shared)/lib/jobs/queue", () => ({
    jobQueue: { enqueue: mocks.enqueue, run: mocks.run },
}));
vi.mock("@/(shared)/repositories/withdrawal.repository", () => ({
    withdrawalRepository: { find: mocks.find },
}));

const { GET, POST } = await import("@/app/(routes)/payments/withdrawals/route");

const UID = "common-9";
const PROFILE = { id: "profile-1", reference_id: UID, type: UserType.COMMON };
const HEADERS = {
    [AUTH_REQUEST_HEADER.USER_ID]: UID,
    [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
    [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
    [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: UID,
};
const IMPERSONATING = {
    [AUTH_REQUEST_HEADER.USER_ID]: "admin-1",
    [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
    [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
    [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: UID,
};

const withdrawal = {
    id: "pi_1",
    targetId: "cs_1",
    kind: "purchase",
    name: "Pack",
    amount: 4900,
    currency: "brl",
    requestedAt: new Date("2026-12-29T12:00:00.000Z"),
    refundStatus: "requested",
};

const post = (body: unknown = { targetId: "cs_1" }, headers = HEADERS) =>
    POST(
        new Request("http://localhost:3002/payments/withdrawals", {
            method: "POST",
            headers,
            body: JSON.stringify(body),
        }) as unknown as NextRequest,
        undefined as never
    );

const codeOf = async (response: Response) => (await response.json()).error.code;

beforeEach(() => {
    vi.resetAllMocks();
    mocks.actor.mockImplementation((req: Request) =>
        Promise.resolve({
            uid: req.headers.get(AUTH_REQUEST_HEADER.USER_ID),
            email: "owner@example.com",
            emailVerified: true,
            displayName: "Owner",
        })
    );
    mocks.profile.mockImplementation((uid: string) =>
        Promise.resolve(
            uid === UID
                ? PROFILE
                : { id: "admin", reference_id: uid, type: UserType.ADMIN }
        )
    );
    mocks.stripe.mockReturnValue({});
    mocks.billingEnabled.mockReturnValue(true);
    mocks.accept.mockResolvedValue({ kind: "accepted", withdrawal });
    mocks.enqueue.mockResolvedValue("job-1");
    mocks.find.mockResolvedValue(withdrawal);
    mocks.complete.mockResolvedValue(undefined);
});

describe("POST /payments/withdrawals", () => {
    it("queues the first attempt and confirms by e-mail", async () => {
        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.OK);
        await expect(response.json()).resolves.toMatchObject({
            data: { targetId: "cs_1", refundStatus: "requested" },
        });
        expect(mocks.run).toHaveBeenCalledWith("job-1");
        expect(mocks.email).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["a repeated request", "resumed", "job-1"],
        ["a queue that is down", "accepted", null],
    ])("completes directly for %s", async (_label, kind, jobId) => {
        mocks.accept.mockResolvedValue({ kind, withdrawal });
        mocks.enqueue.mockResolvedValue(jobId);
        mocks.complete.mockRejectedValue(new Error("provider"));

        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(mocks.complete).toHaveBeenCalled();
        expect(mocks.run).not.toHaveBeenCalled();
        expect(mocks.email).toHaveBeenCalledTimes(kind === "accepted" ? 1 : 0);
    });

    it.each([
        ["notFound", "PAYMENTS_WITHDRAWAL_NOT_FOUND", 404],
        ["expired", "PAYMENTS_WITHDRAWAL_EXPIRED", 409],
        ["creditsSpent", "PAYMENTS_WITHDRAWAL_CREDITS_SPENT", 409],
        ["unavailable", "PAYMENTS_WITHDRAWAL_UNAVAILABLE", 409],
    ])("refuses %s with %s", async (reason, code, status) => {
        mocks.accept.mockResolvedValue({ kind: "refused", reason });

        const response = await post();

        expect(response.status).toBe(status);
        await expect(codeOf(response)).resolves.toBe(code);
        expect(mocks.email).not.toHaveBeenCalled();
    });

    it.each(["pi_1", "", "cs_a/b", `cs_${"a".repeat(300)}`])(
        "refuses the target %s",
        async (targetId) => {
            const response = await post({ targetId });

            expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
            expect(mocks.accept).not.toHaveBeenCalled();
        }
    );

    it("answers 503 with billing off", async () => {
        mocks.billingEnabled.mockReturnValue(false);

        await expect(codeOf(await post())).resolves.toBe(
            "PAYMENTS_NOT_CONFIGURED"
        );
    });

    it("answers 503 when the provider fails before accepting", async () => {
        mocks.accept.mockRejectedValue(new Error("down"));

        await expect(codeOf(await post())).resolves.toBe(
            "PAYMENTS_PROVIDER_UNAVAILABLE"
        );
    });

    it("refuses an impersonating admin", async () => {
        const response = await post({ targetId: "cs_1" }, IMPERSONATING);

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(mocks.accept).not.toHaveBeenCalled();
    });
});

describe("GET /payments/withdrawals", () => {
    it("lists for the profile, billing on or off", async () => {
        mocks.billingEnabled.mockReturnValue(false);
        mocks.list.mockResolvedValue({ options: [] });

        const response = await GET(
            new Request("http://localhost:3002/payments/withdrawals", {
                headers: HEADERS,
            }) as unknown as NextRequest,
            undefined as never
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(mocks.list.mock.calls[0]?.[0]).toBe(PROFILE);
    });
});

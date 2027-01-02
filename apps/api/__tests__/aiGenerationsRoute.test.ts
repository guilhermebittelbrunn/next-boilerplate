/** biome-ignore-all lint/style/noMagicNumbers: the statuses, limits and counts are the values under test, and naming each one would hide what is being asserted. */
import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    consumeMock,
    getBalanceMock,
    debitMock,
    reverseDebitMock,
    openMock,
    isBillingEnabledMock,
    afterMock,
    envMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    consumeMock: vi.fn(),
    getBalanceMock: vi.fn(),
    debitMock: vi.fn(),
    reverseDebitMock: vi.fn(),
    openMock: vi.fn(),
    isBillingEnabledMock: vi.fn(),
    afterMock: vi.fn(),
    envMock: {} as Record<string, string | undefined>,
}));

vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));
vi.mock("next/server", () => ({ after: afterMock }));
vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: () => isBillingEnabledMock(),
}));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: vi.fn(),
}));
vi.mock("@/(shared)/lib/activity-recorder", () => ({
    recordUserActivity: vi.fn(),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
    },
}));
vi.mock("@/(shared)/repositories/ai-usage.repository", () => ({
    aiUsageRepository: {
        consume: (...args: unknown[]) => consumeMock(...args),
    },
}));
vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: {
        getBalance: (...args: unknown[]) => getBalanceMock(...args),
        debit: (...args: unknown[]) => debitMock(...args),
        reverseDebit: (...args: unknown[]) => reverseDebitMock(...args),
    },
}));
vi.mock("@/(shared)/lib/ai-generation", () => ({
    openAiGeneration: (...args: unknown[]) => openMock(...args),
}));

const { GET, POST } = await import("@/app/(routes)/ai/generations/route");
const { AiProviderError } = await import("@/(shared)/lib/ai-provider");

const UID = "common-9";
const PROFILE = { id: "profile-1", reference_id: UID, type: UserType.COMMON };
const COST = 2;
const RETRY_AFTER = 120;
const PROMPT_MAX = 4000;

function request(body: unknown, method = "POST"): NextRequest {
    return {
        method,
        url: "http://localhost:3002/ai/generations",
        signal: new AbortController().signal,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: UID,
        }),
        json: () => Promise.resolve(body),
    } as unknown as NextRequest;
}

const post = (prompt: unknown = "oi") => POST(request({ prompt }));

async function codeOf(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        consumeMock,
        getBalanceMock,
        debitMock,
        reverseDebitMock,
        openMock,
        isBillingEnabledMock,
        afterMock,
    ]) {
        mock.mockReset();
    }
    envMock.AI_API_KEY = "key";
    envMock.AI_MODEL = "model";
    envMock.AI_CREDIT_COST = String(COST);
    envMock.AI_DAILY_LIMIT = undefined;
    isBillingEnabledMock.mockReturnValue(true);
    resolveApiActorMock.mockResolvedValue({ uid: UID });
    findByReferenceIdMock.mockResolvedValue(PROFILE);
    consumeMock.mockResolvedValue({ ok: true });
    getBalanceMock.mockResolvedValue(COST);
    debitMock.mockResolvedValue({ ok: true, entryId: "debit-1" });
    reverseDebitMock.mockResolvedValue("reversed");
    openMock.mockResolvedValue({
        body: new Response("data: x\n\n").body,
        finished: Promise.resolve(),
    });
});

describe("GET /ai/generations", () => {
    it.each([
        ["key", true],
        [undefined, false],
    ])("with key %s answers enabled=%s", async (key, enabled) => {
        envMock.AI_API_KEY = key;

        const response = await GET(request(null, "GET"));

        expect(await response.json()).toEqual({ data: { enabled } });
    });
});

describe("POST /ai/generations", () => {
    it("debits, streams and keeps the debit", async () => {
        const response = await post("  oi  ");

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toContain(
            "text/event-stream"
        );
        expect(response.headers.get("cache-control")).toBe(
            "no-store, no-transform"
        );
        expect(await response.text()).toBe("data: x\n\n");
        expect(debitMock).toHaveBeenCalledWith({
            userId: PROFILE.id,
            amount: COST,
            reason: "aiGeneration",
        });
        expect(openMock.mock.calls[0]?.[0].prompt).toBe("oi");
        expect(consumeMock.mock.calls[0]?.[0].limit).toBe(50);
        expect(reverseDebitMock).not.toHaveBeenCalled();
        expect(afterMock).toHaveBeenCalledTimes(2);
    });

    it("refuses without configuration before reading anything", async () => {
        envMock.AI_MODEL = undefined;

        const response = await post("");

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("AI_NOT_CONFIGURED");
        expect(consumeMock).not.toHaveBeenCalled();
    });

    it("accepts the longest prompt", async () => {
        const response = await post("a".repeat(PROMPT_MAX));

        expect(response.status).toBe(200);
    });

    it.each([
        ["empty", ""],
        ["blank", "   "],
        ["too long", "a".repeat(PROMPT_MAX + 1)],
        ["not a string", 1],
    ])(
        "refuses a %s prompt without counting or debiting",
        async (_l, prompt) => {
            const response = await post(prompt);

            expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
            expect(await codeOf(response)).toBe("VALIDATION_FAILED");
            expect(consumeMock).not.toHaveBeenCalled();
            expect(debitMock).not.toHaveBeenCalled();
        }
    );

    it("refuses past the daily ceiling without debiting or calling the provider", async () => {
        consumeMock.mockResolvedValue({
            ok: false,
            retryAfterSeconds: RETRY_AFTER,
        });

        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
        expect(response.headers.get("Retry-After")).toBe(String(RETRY_AFTER));
        expect(await codeOf(response)).toBe("AI_DAILY_LIMIT_REACHED");
        expect(debitMock).not.toHaveBeenCalled();
        expect(openMock).not.toHaveBeenCalled();
    });

    it("answers 402 without calling the provider", async () => {
        debitMock.mockResolvedValue({ ok: false });

        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.PAYMENT_REQUIRED);
        expect(await codeOf(response)).toBe("CREDITS_INSUFFICIENT");
        expect(openMock).not.toHaveBeenCalled();
    });

    it("gives the debit back when nothing was generated", async () => {
        openMock.mockRejectedValue(new AiProviderError(500));

        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("AI_PROVIDER_FAILED");
        expect(reverseDebitMock).toHaveBeenCalledWith("debit-1");
    });

    it.each([
        [
            "the cost is empty",
            () => {
                envMock.AI_CREDIT_COST = undefined;
            },
        ],
        ["billing is off", () => isBillingEnabledMock.mockReturnValue(false)],
    ])("debits nothing when %s", async (_label, arrange) => {
        arrange();

        const response = await post();

        expect(response.status).toBe(200);
        expect(debitMock).not.toHaveBeenCalled();
    });

    it("refuses an impersonating admin before counting or debiting", async () => {
        findByReferenceIdMock.mockImplementation((uid: string) =>
            Promise.resolve(
                uid === "admin-1"
                    ? { id: "a", reference_id: uid, type: UserType.ADMIN }
                    : PROFILE
            )
        );
        resolveApiActorMock.mockResolvedValue({ uid: "admin-1" });
        const impersonating = request({ prompt: "oi" });
        impersonating.headers.set(AUTH_REQUEST_HEADER.USER_ID, "admin-1");
        impersonating.headers.set(
            AUTH_REQUEST_HEADER.USER_ROLE,
            UserRoleLevel.ADMIN
        );

        const response = await POST(impersonating);

        expect(await codeOf(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
        expect(consumeMock).not.toHaveBeenCalled();
        expect(debitMock).not.toHaveBeenCalled();
    });

    it("does not count an attempt against the ceiling when the balance is short", async () => {
        getBalanceMock.mockResolvedValue(COST - 1);

        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.PAYMENT_REQUIRED);
        expect(consumeMock).not.toHaveBeenCalled();
        expect(debitMock).not.toHaveBeenCalled();
    });
});

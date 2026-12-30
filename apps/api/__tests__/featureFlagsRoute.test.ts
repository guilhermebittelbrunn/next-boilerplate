import { UserRoleLevel } from "@repo/auth/types";
import {
    AuditAction,
    AuditTargetType,
    FEATURE_FLAG_KEYS,
    UserType,
} from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    findAllMock,
    saveMock,
    auditMock,
    resolveAccountsMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    findAllMock: vi.fn(),
    saveMock: vi.fn(),
    auditMock: vi.fn(),
    resolveAccountsMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled: () => false }));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: resolveApiActorMock,
}));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: auditMock,
    recordImpersonationSession: vi.fn(),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: findByReferenceIdMock,
        touchLastAccess: vi.fn(),
    },
}));
vi.mock("@/(shared)/lib/organization-membership", () => ({
    resolveOrganizationMembership: () =>
        Promise.resolve({ organizationId: "org_a", role: "owner" }),
}));
vi.mock("@/(shared)/repositories/feature-flag.repository", () => ({
    featureFlagRepository: { findAll: findAllMock, save: saveMock },
}));
vi.mock("@/(shared)/lib/feature-flag-accounts", () => ({
    resolveFeatureFlagAccounts: resolveAccountsMock,
    describeFeatureFlag: (key: string) => Promise.resolve({ key }),
}));

const { GET: listFlags } = await import("@/app/(routes)/feature-flags/route");
const { PUT } = await import("@/app/(routes)/feature-flags/[id]/route");
const { GET: decisions } = await import(
    "@/app/(routes)/feature-flags/decisions/route"
);
const { GET: example } = await import(
    "@/app/(routes)/feature-flags/example/route"
);
const { resetFeatureFlagCache } = await import("@/(shared)/lib/feature-flags");

const KEY = "playgroundExample";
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
        url: "http://localhost:3002/feature-flags",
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
        json: () => Promise.resolve(body),
    } as unknown as NextRequest;
}

const signInAs = (actor: "admin" | "common") =>
    resolveApiActorMock.mockResolvedValue({ uid: actor, email: `${actor}@x` });

const put = (body: unknown, key = KEY, impersonating = false) =>
    PUT(request("PUT", "admin", body, impersonating), {
        params: { id: key },
    });

async function codeOf(response: Response): Promise<string> {
    return ((await response.json()) as { error: { code: string } }).error.code;
}

beforeEach(() => {
    resetFeatureFlagCache();
    signInAs("admin");
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(uid === "admin" ? ADMIN : COMMON)
    );
    findAllMock.mockReset().mockResolvedValue([]);
    saveMock
        .mockReset()
        .mockResolvedValue({ record: {}, changedFields: ["mode"] });
    auditMock.mockReset();
    resolveAccountsMock.mockReset().mockResolvedValue(["org_a"]);
});

describe("GET /feature-flags", () => {
    it("lists exactly the keys in the code", async () => {
        const response = await listFlags(request("GET", "admin"));

        await expect(response.json()).resolves.toEqual({
            data: FEATURE_FLAG_KEYS.map((key) => ({ key })),
        });
    });

    it("lets a read failure surface instead of answering with defaults", async () => {
        findAllMock.mockRejectedValue(new Error("unavailable"));

        await expect(listFlags(request("GET", "admin"))).rejects.toThrow(
            "unavailable"
        );
    });

    it("refuses a common account", async () => {
        signInAs("common");

        const response = await listFlags(request("GET", "common"));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
    });
});

describe("PUT /feature-flags/[id]", () => {
    it("saves and records who changed which fields, never the values", async () => {
        const response = await put({
            mode: "selected",
            organizationIds: [],
            addUserIds: ["common-profile"],
        });

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(saveMock).toHaveBeenCalledWith(KEY, {
            mode: "selected",
            organizationIds: ["org_a"],
        });
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: AuditAction.FEATURE_FLAG_UPDATE,
                actorUserId: ADMIN.id,
                targetType: AuditTargetType.FEATURE_FLAG,
                targetUserId: null,
                targetLabel: KEY,
                changedFields: ["mode"],
            })
        );
    });

    it("records nothing when nothing changed", async () => {
        saveMock.mockResolvedValue({ record: {}, changedFields: [] });

        await put({ mode: "off" });

        expect(auditMock).not.toHaveBeenCalled();
    });

    it("answers 404 for a key that is not in the code", async () => {
        const response = await put({ mode: "on" }, "gone");

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe("FEATURE_FLAG_NOT_FOUND");
        expect(saveMock).not.toHaveBeenCalled();
    });

    it("answers VALIDATION_FAILED for a body outside the schema", async () => {
        const response = await put({ mode: "on", extra: true });

        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
        expect(saveMock).not.toHaveBeenCalled();
    });

    it("writes nothing when an account is invalid", async () => {
        resolveAccountsMock.mockResolvedValue(null);

        const response = await put({
            mode: "selected",
            organizationIds: ["ghost"],
            addUserIds: [],
        });

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("FEATURE_FLAG_ACCOUNT_INVALID");
        expect(saveMock).not.toHaveBeenCalled();
    });

    it("refuses a write while impersonating", async () => {
        const response = await put({ mode: "on" }, KEY, true);

        expect(await codeOf(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
        expect(saveMock).not.toHaveBeenCalled();
    });
});

describe("account routes", () => {
    beforeEach(() => {
        signInAs("common");
    });

    it("answers one boolean per key and nothing else", async () => {
        findAllMock.mockResolvedValue([
            { id: KEY, mode: "selected", organizationIds: ["org_a", "org_b"] },
        ]);

        const response = await decisions(request("GET", "common"));

        await expect(response.json()).resolves.toEqual({
            data: { [KEY]: true },
        });
    });

    it("guards the example with the flag", async () => {
        const refused = await example(request("GET", "common"));
        expect(refused.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(refused)).toBe("FEATURE_DISABLED");

        resetFeatureFlagCache();
        findAllMock.mockResolvedValue([
            { id: KEY, mode: "on", organizationIds: [] },
        ]);
        const served = await example(request("GET", "common"));
        await expect(served.json()).resolves.toEqual({
            data: { available: true },
        });
    });

    it("has no key that a static route segment would shadow", () => {
        expect(FEATURE_FLAG_KEYS).not.toContain("decisions");
        expect(FEATURE_FLAG_KEYS).not.toContain("example");
    });
});

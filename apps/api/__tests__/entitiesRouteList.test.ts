import { UserRoleLevel } from "@repo/auth/types";
import {
    EntityType,
    LIST_SEARCH_MAX_LENGTH,
    UserType,
} from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { encodeCursor } from "@/(shared)/lib/pagination";
import { PaginationCursorError } from "@/(shared)/repositories/base.repository";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    listByOrganizationMock,
    resolveMembershipMock,
    searchInOrganizationMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    listByOrganizationMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
    searchInOrganizationMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));
vi.mock("@/(shared)/lib/plan-limit-notice", () => ({
    notifyPlanLimitQuietly: vi.fn(),
}));
// Billing reaches Stripe through `server-only`; switched off, nothing is plan-gated,
// which is how every environment without Stripe keys behaves.
vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled: () => false }));
vi.mock("@/env", () => ({ env: {} }));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: vi.fn(),
}));

vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        touchLastAccess: vi.fn(),
    },
}));

vi.mock("@/(shared)/lib/organization-membership", () => ({
    resolveOrganizationMembership: (...args: unknown[]) =>
        resolveMembershipMock(...args),
}));

vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: { debit: vi.fn(), reverseDebit: vi.fn() },
}));

vi.mock("@/(shared)/repositories/entity.repository", () => ({
    entityRepository: {
        listByOrganization: (...args: unknown[]) =>
            listByOrganizationMock(...args),
        searchInOrganization: (...args: unknown[]) =>
            searchInOrganizationMock(...args),
        findInOrganization: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
    },
}));

// Not `importActual`: the real module reaches Firebase Admin through `server-only`,
// which refuses to load outside a server component.
vi.mock("@/(shared)/lib/storage", () => ({
    isStorageConfigured: () => false,
    signReadUrl: vi.fn(),
    deleteObjectQuietly: vi.fn(),
    isStorageObjectPath: () => false,
    isOwnedBy: () => false,
}));

const { GET } = await import("@/app/(routes)/entities/route");

const OWNER_UID = "common-9";
const OWNER_PROFILE = {
    id: "p2",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};
const ORGANIZATION_ID = "org-1";

function entity(id: string) {
    return {
        id,
        organizationId: ORGANIZATION_ID,
        userId: OWNER_PROFILE.id,
        name: `Entity ${id}`,
        description: "",
        type: EntityType.CUSTOMER,
        photo: null,
        genre: null,
        birthdate: null,
        enabled: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        deletedAt: null,
    };
}

function listRequest(query = ""): NextRequest {
    return {
        method: "GET",
        url: `http://localhost:3002/entities${query}`,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
        }),
        json: () => Promise.resolve({}),
    } as unknown as NextRequest;
}

async function errorCode(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

async function pageOf(response: Response) {
    const body = (await response.json()) as {
        data: { items: { id: string }[]; nextCursor: string | null };
    };
    return body.data;
}

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        listByOrganizationMock,
        resolveMembershipMock,
        searchInOrganizationMock,
    ]) {
        mock.mockReset();
    }

    resolveApiActorMock.mockResolvedValue({ uid: OWNER_UID });
    findByReferenceIdMock.mockResolvedValue(OWNER_PROFILE);
    resolveMembershipMock.mockResolvedValue({
        organizationId: ORGANIZATION_ID,
        role: "owner",
    });
    listByOrganizationMock.mockResolvedValue({
        items: [entity("e1")],
        nextCursorId: null,
    });
    searchInOrganizationMock.mockResolvedValue({
        items: [entity("e9")],
        nextCursorId: null,
    });
});

describe("GET /entities", () => {
    it("answers a page envelope instead of a bare array", async () => {
        const response = await GET(listRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        const page = await pageOf(response);
        expect(page.items.map((row) => row.id)).toEqual(["e1"]);
        expect(page.nextCursor).toBeNull();
    });

    it("scopes the query to the caller's organization and uses the default page size", async () => {
        await GET(listRequest());

        expect(resolveMembershipMock).toHaveBeenCalledWith(OWNER_PROFILE.id);
        expect(listByOrganizationMock).toHaveBeenCalledWith(ORGANIZATION_ID, {
            limit: 20,
            cursorId: null,
        });
    });

    it("hands back an opaque cursor when the repository reports another page", async () => {
        listByOrganizationMock.mockResolvedValue({
            items: [entity("e2"), entity("e1")],
            nextCursorId: "e1",
        });

        const page = await pageOf(await GET(listRequest("?limit=2")));

        expect(page.nextCursor).toBe(encodeCursor("e1"));
        expect(page.nextCursor).not.toContain("e1");
    });

    it("resolves the cursor back into the anchor id for the repository", async () => {
        await GET(listRequest(`?limit=2&cursor=${encodeCursor("e1")}`));

        expect(listByOrganizationMock).toHaveBeenCalledWith(ORGANIZATION_ID, {
            limit: 2,
            cursorId: "e1",
        });
    });

    it("clamps an oversized page instead of letting the response grow", async () => {
        await GET(listRequest("?limit=99999"));

        expect(listByOrganizationMock).toHaveBeenCalledWith(ORGANIZATION_ID, {
            limit: 100,
            cursorId: null,
        });
    });

    it("refuses an invalid page size", async () => {
        const response = await GET(listRequest("?limit=0"));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await errorCode(response)).toBe("VALIDATION_FAILED");
        expect(listByOrganizationMock).not.toHaveBeenCalled();
    });

    it("refuses a forged cursor before touching the repository", async () => {
        const response = await GET(listRequest("?cursor=clearly-not-a-cursor"));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await errorCode(response)).toBe("PAGINATION_CURSOR_INVALID");
        expect(listByOrganizationMock).not.toHaveBeenCalled();
    });

    it("turns a cursor whose anchor vanished into a client error, not a crash", async () => {
        listByOrganizationMock.mockRejectedValue(
            new PaginationCursorError("gone")
        );

        const response = await GET(
            listRequest(`?cursor=${encodeCursor("gone")}`)
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await errorCode(response)).toBe("PAGINATION_CURSOR_INVALID");
    });

    it("degrades to 503 while the composite index is not published", async () => {
        listByOrganizationMock.mockRejectedValue(
            Object.assign(
                new Error(
                    "9 FAILED_PRECONDITION: The query requires an index. You can create it here: https://console.firebase.google.com/..."
                ),
                { code: 9 }
            )
        );

        const response = await GET(listRequest());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await errorCode(response)).toBe("PAGINATION_INDEX_MISSING");
    });

    it("lets an unrelated failure bubble up instead of mislabelling it", async () => {
        listByOrganizationMock.mockRejectedValue(
            new Error("deadline exceeded")
        );

        await expect(GET(listRequest())).rejects.toThrow("deadline exceeded");
    });
});

describe("GET /entities with a search", () => {
    it("searches inside the caller's organization with the normalized words", async () => {
        const page = await pageOf(
            await GET(listRequest("?search=Jo%C3%A3o%20Silva"))
        );

        expect(searchInOrganizationMock).toHaveBeenCalledWith(
            ORGANIZATION_ID,
            ["joao", "silva"],
            { limit: 20, cursorId: null }
        );
        expect(listByOrganizationMock).not.toHaveBeenCalled();
        expect(page.items.map((row) => row.id)).toEqual(["e9"]);
    });

    it("lists normally when the term is blank", async () => {
        await GET(listRequest("?search=%20%20"));

        expect(listByOrganizationMock).toHaveBeenCalled();
        expect(searchInOrganizationMock).not.toHaveBeenCalled();
    });

    it("refuses a term that is too long without reading anything", async () => {
        const response = await GET(
            listRequest(`?search=${"a".repeat(LIST_SEARCH_MAX_LENGTH + 1)}`)
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await errorCode(response)).toBe("VALIDATION_FAILED");
        expect(searchInOrganizationMock).not.toHaveBeenCalled();
        expect(listByOrganizationMock).not.toHaveBeenCalled();
    });

    it("degrades to 503 while the search index is not published", async () => {
        searchInOrganizationMock.mockRejectedValue(
            Object.assign(
                new Error(
                    "9 FAILED_PRECONDITION: The query requires an index."
                ),
                { code: 9 }
            )
        );

        const response = await GET(listRequest("?search=ana"));

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await errorCode(response)).toBe("PAGINATION_INDEX_MISSING");
    });
});

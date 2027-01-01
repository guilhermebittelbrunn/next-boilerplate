import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { UserRoleLevel } from "@repo/auth/types";
import { type OrganizationRole, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { resolveMembershipMock } = vi.hoisted(() => ({
    resolveMembershipMock: vi.fn(),
}));

vi.mock("@/env", () => ({
    env: {
        NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED: "true",
        NEXT_PUBLIC_APP_URL: "https://app.example.com",
    },
}));
vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled: () => false }));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: vi.fn(),
}));
vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: () => Promise.resolve({ uid: "caller-uid" }),
}));
vi.mock("@/(shared)/lib/organization-membership", () => ({
    resolveOrganizationMembership: () => resolveMembershipMock(),
}));
vi.mock("@/(shared)/lib/auth-action-links", () => ({
    canSendAuthActionLink: () => true,
}));
vi.mock("@repo/email", () => ({
    sendEmail: () => Promise.resolve({ sent: true }),
}));
vi.mock("@repo/email/templates/action-link", () => ({
    actionLinkEmail: {},
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        getUsers: () => Promise.resolve({ users: [] }),
        getUser: () => Promise.resolve({}),
        getUserByEmail: () =>
            Promise.reject(
                Object.assign(new Error("none"), {
                    code: "auth/user-not-found",
                })
            ),
    }),
}));
vi.mock("@/(shared)/lib/email-delivery-issues", () => ({
    readEmailDeliveryIssues: () => Promise.resolve(new Map()),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: () =>
            Promise.resolve({
                id: "caller-profile",
                reference_id: "caller-uid",
                type: UserType.COMMON,
            }),
        findById: () => Promise.resolve(null),
        touchLastAccess: vi.fn(),
    },
}));
vi.mock("@/(shared)/repositories/organization.repository", () => ({
    organizationRepository: {
        findById: () =>
            Promise.resolve({ id: "org-1", ownerUserId: "owner-profile" }),
    },
}));
vi.mock("@/(shared)/repositories/organization-member.repository", () => ({
    organizationMemberRepository: {
        listByOrganization: () => Promise.resolve([]),
        findInOrganization: () => Promise.resolve(null),
        remove: () => Promise.resolve("removed"),
        removeAsManager: () => Promise.resolve("removed"),
        changeRole: () => Promise.resolve({ status: "unchanged" }),
        transferOwnership: () =>
            Promise.resolve({
                status: "transferred",
                targetReferenceId: null,
            }),
    },
}));
vi.mock("@/(shared)/repositories/organization-invitation.repository", () => ({
    organizationInvitationRepository: {
        listPendingByOrganization: () => Promise.resolve([]),
        findPendingInOrganization: () => Promise.resolve(null),
        revoke: vi.fn(),
        issue: () => Promise.resolve({ status: "recently-sent" }),
    },
}));

const ADMIN_REQUIRED = "ORGANIZATION_ADMIN_REQUIRED";
const OWNER_ONLY = "ORGANIZATION_FORBIDDEN";
const ROUTES_DIR = join(__dirname, "../app/(routes)/organization");

type Handler = (req: NextRequest, ctx?: unknown) => Promise<Response>;

/** `null` means the role gets past the authorization of the route. */
type Expected = Record<OrganizationRole, string | null>;

const EVERYONE: Expected = { owner: null, admin: null, member: null };
const MANAGERS: Expected = {
    owner: null,
    admin: null,
    member: ADMIN_REQUIRED,
};
const OWNER: Expected = { owner: null, admin: OWNER_ONLY, member: OWNER_ONLY };

const MATRIX: [route: string, method: string, expected: Expected][] = [
    ["route.ts", "GET", EVERYONE],
    ["members/route.ts", "GET", EVERYONE],
    ["invitations/route.ts", "GET", MANAGERS],
    ["invitations/route.ts", "POST", MANAGERS],
    ["invitations/[id]/route.ts", "DELETE", MANAGERS],
    ["members/[id]/route.ts", "DELETE", MANAGERS],
    ["members/[id]/role/route.ts", "PUT", OWNER],
    ["members/[id]/ownership/route.ts", "POST", OWNER],
    [
        "leave/route.ts",
        "POST",
        {
            owner: "ORGANIZATION_OWNER_CANNOT_LEAVE",
            admin: null,
            member: null,
        },
    ],
];

const ROUTE_MODULES: Record<string, () => Promise<unknown>> = {
    "route.ts": () => import("@/app/(routes)/organization/route"),
    "members/route.ts": () =>
        import("@/app/(routes)/organization/members/route"),
    "invitations/route.ts": () =>
        import("@/app/(routes)/organization/invitations/route"),
    "invitations/[id]/route.ts": () =>
        import("@/app/(routes)/organization/invitations/[id]/route"),
    "members/[id]/route.ts": () =>
        import("@/app/(routes)/organization/members/[id]/route"),
    "members/[id]/role/route.ts": () =>
        import("@/app/(routes)/organization/members/[id]/role/route"),
    "members/[id]/ownership/route.ts": () =>
        import("@/app/(routes)/organization/members/[id]/ownership/route"),
    "leave/route.ts": () => import("@/app/(routes)/organization/leave/route"),
};

const AUTHORIZATION_CODES = [
    ADMIN_REQUIRED,
    OWNER_ONLY,
    "ORGANIZATION_OWNER_CANNOT_LEAVE",
];

function request(method: string): NextRequest {
    return {
        method,
        url: "http://localhost:3002/organization",
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: "caller-uid",
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: "caller-uid",
        }),
        json: () =>
            Promise.resolve({ role: "admin", email: "new@example.com" }),
    } as unknown as NextRequest;
}

async function refusalOf(response: Response): Promise<string | null> {
    const text = await response.text();
    const code = text ? JSON.parse(text).error?.code : undefined;
    return AUTHORIZATION_CODES.includes(code) ? code : null;
}

beforeEach(() => {
    resolveMembershipMock.mockReset();
});

describe("organization routes by role", () => {
    it("covers every method of every organization route", () => {
        const exported = readdirSync(ROUTES_DIR, {
            recursive: true,
            encoding: "utf8",
        })
            .filter((path) => path.endsWith("route.ts"))
            .flatMap((path) => {
                const source = readFileSync(join(ROUTES_DIR, path), "utf8");
                const file = relative(ROUTES_DIR, join(ROUTES_DIR, path));
                return [
                    ...source.matchAll(
                        /export const (GET|POST|PUT|PATCH|DELETE)\b/g
                    ),
                ].map((match) => `${match[1]} ${file}`);
            });

        expect(exported.sort()).toEqual(
            MATRIX.map(([route, method]) => `${method} ${route}`).sort()
        );
    });

    const cases = MATRIX.flatMap(([route, method, expected]) =>
        (Object.keys(expected) as OrganizationRole[]).map(
            (role) => [method, route, role, expected[role]] as const
        )
    );

    it.each(cases)("%s %s as %s", async (method, route, role, refusal) => {
        resolveMembershipMock.mockResolvedValue({
            organizationId: "org-1",
            role,
        });
        const routeModule = (await (
            ROUTE_MODULES[route] as () => Promise<unknown>
        )()) as Record<string, Handler>;

        const response = await (routeModule[method] as Handler)(
            request(method),
            { params: { id: "target-profile" } }
        );

        expect(await refusalOf(response)).toBe(refusal);
    });
});

import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    profilesMock,
    waitlistMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    profilesMock: vi.fn(),
    waitlistMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        touchLastAccess: vi.fn(),
        listSignupOriginsSince: (...args: unknown[]) => profilesMock(...args),
    },
}));
vi.mock("@/(shared)/repositories/waitlist-entry.repository", () => ({
    waitlistEntryRepository: {
        listSignupOriginsSince: (...args: unknown[]) => waitlistMock(...args),
    },
}));

const { GET } = await import("@/app/(routes)/users/signup-origins/route");
const { summarizeSignupOrigins, SIGNUP_ORIGINS_READ_LIMIT } = await import(
    "@/(shared)/lib/signup-origins"
);

function request(query = "", type = UserType.ADMIN): NextRequest {
    findByReferenceIdMock.mockResolvedValue({
        id: "p1",
        reference_id: "uid",
        type,
    });
    const role =
        type === UserType.ADMIN ? UserRoleLevel.ADMIN : UserRoleLevel.COMMON;
    return {
        method: "GET",
        url: `http://localhost:3002/users/signup-origins${query}`,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: "uid",
            [AUTH_REQUEST_HEADER.USER_ROLE]: role,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: role,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: "uid",
        }),
    } as unknown as NextRequest;
}

beforeEach(() => {
    vi.clearAllMocks();
    resolveApiActorMock.mockResolvedValue({ uid: "uid" });
    profilesMock.mockResolvedValue([]);
    waitlistMock.mockResolvedValue([]);
});

describe("GET /users/signup-origins", () => {
    it("refuses a common user", async () => {
        const response = await GET(request("", UserType.COMMON));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(profilesMock).not.toHaveBeenCalled();
    });

    it("defaults to 30 days", async () => {
        const response = await GET(request());

        expect((await response.json()).data).toMatchObject({
            days: 30,
            truncated: false,
        });
    });

    it.each(["15", "0", "abc", ""])("refuses days=%s", async (days) => {
        const response = await GET(request(`?days=${days}`));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
    });

    it.each([
        [SIGNUP_ORIGINS_READ_LIMIT, false],
        [SIGNUP_ORIGINS_READ_LIMIT + 1, true],
    ])("reads %i records as truncated=%s", async (size, truncated) => {
        profilesMock.mockResolvedValue(Array.from({ length: size }));

        const { data } = await (await GET(request("?days=7"))).json();

        expect(data.truncated).toBe(truncated);
        expect(data.unknown.signUps).toBe(SIGNUP_ORIGINS_READ_LIMIT);
    });
});

describe("summarizeSignupOrigins", () => {
    it("names by source, referrer, campaign then medium, and sorts", () => {
        const { origins, unknown, others } = summarizeSignupOrigins({
            signUps: [
                { source: "b" },
                { source: "b" },
                { referrer: "a.com" },
                { campaign: "c", medium: "m" },
                { medium: "m" },
                { source: "__proto__" },
                undefined,
                "junk",
            ],
            waitlist: [{ referrer: "a.com" }, undefined],
        });

        expect(origins).toEqual([
            { origin: "a.com", signUps: 1, waitlist: 1 },
            { origin: "b", signUps: 2, waitlist: 0 },
            { origin: "__proto__", signUps: 1, waitlist: 0 },
            { origin: "c", signUps: 1, waitlist: 0 },
            { origin: "m", signUps: 1, waitlist: 0 },
        ]);
        expect(unknown).toEqual({ signUps: 2, waitlist: 1 });
        expect(others).toBeNull();
    });

    it("folds everything past ten rows into others", () => {
        const signUps = Array.from({ length: 12 }, (_, index) => ({
            source: `s${String(index).padStart(2, "0")}`,
        }));

        const { origins, others } = summarizeSignupOrigins({
            signUps,
            waitlist: [],
        });

        expect(origins).toHaveLength(10);
        expect(others).toEqual({ origins: 2, signUps: 2, waitlist: 0 });
    });
});

import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, createUserMock, refuseCompromisedMock } = vi.hoisted(() => ({
    envMock: {
        SIGNUP_ACCESS_MODE: undefined as string | undefined,
        NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED: undefined as string | undefined,
    },
    createUserMock: vi.fn(),
    refuseCompromisedMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@/(shared)/repositories/user-invitation.repository", () => ({
    userInvitationRepository: {
        hasOpenByEmail: () => Promise.resolve(false),
    },
}));
vi.mock("@/(shared)/repositories/organization-invitation.repository", () => ({
    organizationInvitationRepository: {},
}));
vi.mock("@/(shared)/lib/organization-invitation", () => ({
    isOrganizationActive: vi.fn(),
}));
vi.mock("@/(shared)/lib/compromised-password", () => ({
    refuseCompromisedPassword: (...args: unknown[]) =>
        refuseCompromisedMock(...args),
}));
vi.mock("@/(shared)/lib/email-verification-code-delivery", () => ({
    issueAndSendVerificationCode: vi.fn(),
}));
vi.mock("@/(shared)/lib/user-merge", () => ({
    createDefaultUserProfile: vi.fn(),
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ createUser: createUserMock }),
}));

const { GET, POST } = await import("@/app/(routes)/auth/sign-up/route");

const request = () =>
    new Request("http://localhost:3002/auth/sign-up", {
        method: "POST",
        body: JSON.stringify({
            email: "qa-signup-route@example.com",
            password: "brand-new-secret",
        }),
    });

beforeEach(() => {
    vi.clearAllMocks();
    envMock.SIGNUP_ACCESS_MODE = undefined;
    envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = undefined;
});

describe("GET /auth/sign-up", () => {
    it.each([
        [undefined, undefined, { mode: "open", waitlist: false }],
        ["invite", "true", { mode: "invite", waitlist: true }],
        ["closed", undefined, { mode: "closed", waitlist: false }],
    ])("reads mode %s and waitlist %s", async (mode, waitlist, data) => {
        envMock.SIGNUP_ACCESS_MODE = mode;
        envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = waitlist;

        await expect(GET().json()).resolves.toEqual({ data });
    });
});

describe("POST /auth/sign-up restricted", () => {
    it.each([
        ["closed", "AUTH_SIGN_UP_CLOSED"],
        ["invite", "AUTH_SIGN_UP_INVITE_REQUIRED"],
    ])(
        "refuses in %s before the password lookup and the account",
        async (mode, code) => {
            envMock.SIGNUP_ACCESS_MODE = mode;

            const response = await POST(request());

            expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
            await expect(response.json()).resolves.toEqual({
                error: { code },
            });
            expect(refuseCompromisedMock).not.toHaveBeenCalled();
            expect(createUserMock).not.toHaveBeenCalled();
        }
    );
});

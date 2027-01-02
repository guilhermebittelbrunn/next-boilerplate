import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    getUserMock,
    findByReferenceIdMock,
    createMock,
    fillMock,
    logEventMock,
} = vi.hoisted(() => ({
    getUserMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    createMock: vi.fn(),
    fillMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/organization-membership", () => ({
    ensureOrganizationMembershipQuietly: vi.fn(),
}));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAccountLifecycleEvent: vi.fn(),
}));
vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        getUser: (...args: unknown[]) => getUserMock(...args),
    }),
    verifyIdTokenClaims: vi.fn(),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        hasArchivedProfile: () => Promise.resolve(false),
        create: (...args: unknown[]) => createMock(...args),
        fillSignupOrigin: (...args: unknown[]) => fillMock(...args),
    },
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

vi.mock("@/(shared)/lib/signup-access", () => ({
    signupAccessMode: () => "open",
    signupRefusalFor: () => Promise.resolve(null),
}));

const { getMergedUserByUid } = await import("@/(shared)/lib/user-merge");
const { parseSignUp, parseSocialSignIn } = await import(
    "@/(shared)/validation/auth.schema"
);
const { parseJoinWaitlist } = await import(
    "@/(shared)/validation/waitlist.schema"
);

const UID = "uid-1";
const ORIGIN = { source: "ads" };
const PAST_THE_WINDOW_MS = 301_000;
const PASSWORD_LENGTH = 20;
const NOT_AN_OBJECT = 7;

const profile = (extra: Record<string, unknown> = {}) => ({
    id: "profile-1",
    reference_id: UID,
    type: "common",
    createdAt: new Date(),
    ...extra,
});

beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({
        uid: UID,
        metadata: {},
        providerData: [],
    });
    createMock.mockImplementation((data: Record<string, unknown>) =>
        Promise.resolve({ id: "profile-1", ...data })
    );
    fillMock.mockResolvedValue("filled");
});

describe("sign-up origin on the profile", () => {
    it("is written when the profile is created", async () => {
        findByReferenceIdMock.mockResolvedValue(null);
        await getMergedUserByUid(UID, { signupOrigin: ORIGIN });

        expect(createMock.mock.calls[0]?.[0].signupOrigin).toEqual(ORIGIN);
    });

    it("leaves no key on a profile without origin", async () => {
        findByReferenceIdMock.mockResolvedValue(null);
        await getMergedUserByUid(UID);

        expect(createMock.mock.calls[0]?.[0]).not.toHaveProperty(
            "signupOrigin"
        );
    });

    it("fills a profile that another request just created", async () => {
        findByReferenceIdMock.mockResolvedValue(profile());
        await getMergedUserByUid(UID, { signupOrigin: ORIGIN });

        expect(fillMock).toHaveBeenCalledWith(
            "profile-1",
            ORIGIN,
            expect.any(Date)
        );
    });

    it.each([
        [
            "an old profile",
            { createdAt: new Date(Date.now() - PAST_THE_WINDOW_MS) },
        ],
        ["a profile with an origin", { signupOrigin: { source: "first" } }],
    ])("does not write on %s", async (_label, extra) => {
        findByReferenceIdMock.mockResolvedValue(profile(extra));
        await getMergedUserByUid(UID, { signupOrigin: ORIGIN });

        expect(fillMock).not.toHaveBeenCalled();
    });

    it("keeps the sign-in going when the write fails", async () => {
        findByReferenceIdMock.mockResolvedValue(profile());
        fillMock.mockRejectedValue(new Error("down"));

        await expect(
            getMergedUserByUid(UID, { signupOrigin: ORIGIN })
        ).resolves.not.toBeNull();
        expect(logEventMock).toHaveBeenCalledWith(
            "auth",
            "signup-origin-fill-failed",
            { reason: "Error" }
        );
    });
});

describe("sign-up origin in the request body", () => {
    const signUp = {
        email: "a@example.com",
        password: "a".repeat(PASSWORD_LENGTH),
    };
    const waitlist = {
        email: "a@example.com",
        consent: true,
        source: "home",
    };

    it.each([
        ["sign-up", parseSignUp, signUp],
        ["social sign-in", parseSocialSignIn, { idToken: "token" }],
        ["waitlist", parseJoinWaitlist, waitlist],
    ])("is optional and never refuses %s", (_label, parse, body) => {
        for (const signupOrigin of [
            undefined,
            NOT_AN_OBJECT,
            "x",
            [],
            { source: "" },
        ]) {
            const parsed = parse({ ...body, signupOrigin });
            expect(parsed.ok && parsed.value.signupOrigin).toBeUndefined();
            expect(parsed.ok).toBe(true);
        }
        const parsed = parse({ ...body, signupOrigin: { source: " ADS " } });
        expect(parsed.ok && parsed.value.signupOrigin).toEqual(ORIGIN);
    });
});

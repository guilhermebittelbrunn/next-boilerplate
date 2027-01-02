import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    deleteUserMock,
    findByReferenceIdMock,
    hasArchivedProfileMock,
    revokeMock,
    purgeAllByUidMock,
    getUserMock,
    logEventMock,
} = vi.hoisted(() => ({
    deleteUserMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    hasArchivedProfileMock: vi.fn(),
    revokeMock: vi.fn(),
    purgeAllByUidMock: vi.fn(),
    getUserMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        deleteUser: deleteUserMock,
        getUser: getUserMock,
    }),
    decodeSessionCookie: vi.fn(),
    verifyIdTokenClaims: vi.fn(),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        hasArchivedProfile: (...args: unknown[]) =>
            hasArchivedProfileMock(...args),
    },
}));
vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: {
        revoke: (...args: unknown[]) => revokeMock(...args),
        purgeAllByUid: (...args: unknown[]) => purgeAllByUidMock(...args),
    },
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { discardRefusedSignup, endRefusedSession } = await import(
    "@/(shared)/lib/refused-signup"
);

const UID = "refused-uid";
const AUTH_TIME = 1_800_000_000;
const OLD_MS = 301_000;

function session({
    providers = ["google.com"],
    createdAt = new Date().toUTCString() as string | undefined,
} = {}) {
    return {
        user: {
            uid: UID,
            providerData: providers.map((providerId) => ({ providerId })),
            metadata: { creationTime: createdAt },
        },
        decoded: { auth_time: AUTH_TIME },
    } as unknown as Parameters<typeof discardRefusedSignup>[0];
}

const ENDED_SESSION = [UID, String(AUTH_TIME), "signed-out", expect.any(Date)];

beforeEach(() => {
    vi.clearAllMocks();
    findByReferenceIdMock.mockResolvedValue(null);
    hasArchivedProfileMock.mockResolvedValue(false);
    deleteUserMock.mockResolvedValue(undefined);
    revokeMock.mockResolvedValue(undefined);
    purgeAllByUidMock.mockResolvedValue(1);
    getUserMock.mockResolvedValue({ uid: UID });
});

describe("discardRefusedSignup", () => {
    it("deletes the account the popup just created, with its sessions", async () => {
        await discardRefusedSignup(session());

        expect(deleteUserMock).toHaveBeenCalledWith(UID);
        expect(purgeAllByUidMock).toHaveBeenCalledWith(UID);
        expect(revokeMock).not.toHaveBeenCalled();
    });

    it.each([
        ["has a password", session({ providers: ["google.com", "password"] })],
        ["has no social provider", session({ providers: [] })],
        [
            "is older than five minutes",
            session({
                createdAt: new Date(Date.now() - OLD_MS).toUTCString(),
            }),
        ],
        ["has no creation date", session({ createdAt: "" })],
    ])(
        "keeps an account that %s and ends its session",
        async (_case, refused) => {
            await discardRefusedSignup(refused);

            expect(deleteUserMock).not.toHaveBeenCalled();
            expect(revokeMock).toHaveBeenCalledWith(...ENDED_SESSION);
        }
    );

    it.each([
        ["a profile", findByReferenceIdMock, { id: "profile-1" }],
        ["an archived profile", hasArchivedProfileMock, true],
    ])("touches nothing when %s shows up", async (_case, lookup, value) => {
        lookup.mockResolvedValue(value);

        await discardRefusedSignup(session());

        expect(deleteUserMock).not.toHaveBeenCalled();
        expect(revokeMock).not.toHaveBeenCalled();
        expect(purgeAllByUidMock).not.toHaveBeenCalled();
    });

    it("counts an account that is already gone as deleted", async () => {
        deleteUserMock.mockRejectedValue({ code: "auth/user-not-found" });

        await discardRefusedSignup(session());

        expect(purgeAllByUidMock).toHaveBeenCalledWith(UID);
        expect(revokeMock).not.toHaveBeenCalled();
    });

    it("still resolves when the session documents cannot be purged", async () => {
        purgeAllByUidMock.mockRejectedValue(new Error("down"));

        await expect(discardRefusedSignup(session())).resolves.toBeUndefined();
        expect(logEventMock).toHaveBeenCalledWith(
            "auth",
            "refused-signup-session-failed",
            { reason: "Error" }
        );
    });

    it("ends the session when the deletion fails, logging neither address nor uid", async () => {
        deleteUserMock.mockRejectedValue({ code: "auth/internal-error" });

        await discardRefusedSignup(session());

        expect(revokeMock).toHaveBeenCalledWith(...ENDED_SESSION);
        expect(purgeAllByUidMock).not.toHaveBeenCalled();
        expect(logEventMock).toHaveBeenCalledWith(
            "auth",
            "refused-signup-cleanup-failed",
            { reason: "auth/internal-error" }
        );
        expect(JSON.stringify(logEventMock.mock.calls)).not.toContain(UID);
    });

    it("deletes nothing when the profile cannot be read", async () => {
        findByReferenceIdMock.mockRejectedValue(new Error("unavailable"));

        await expect(discardRefusedSignup(session())).rejects.toThrow(
            "unavailable"
        );
        expect(deleteUserMock).not.toHaveBeenCalled();
    });
});

describe("endRefusedSession", () => {
    it("does not fail when the session cannot be written", async () => {
        revokeMock.mockRejectedValue(new Error("down"));

        await expect(endRefusedSession(UID, "1")).resolves.toBeUndefined();
    });

    it("purges what it wrote when another request already deleted the account", async () => {
        getUserMock.mockRejectedValue({ code: "auth/user-not-found" });

        await endRefusedSession(UID, "1");

        expect(purgeAllByUidMock).toHaveBeenCalledWith(UID);
    });

    it("keeps the revocation when the account cannot be looked up", async () => {
        getUserMock.mockRejectedValue(new Error("down"));

        await expect(endRefusedSession(UID, "1")).resolves.toBeUndefined();
        expect(purgeAllByUidMock).not.toHaveBeenCalled();
    });

    it("writes nothing without a session key", async () => {
        await endRefusedSession(UID, null);

        expect(revokeMock).not.toHaveBeenCalled();
    });
});

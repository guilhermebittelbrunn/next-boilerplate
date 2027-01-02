import { UserType } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getUsersMock, getUserByEmailMock } = vi.hoisted(() => ({
    getUsersMock: vi.fn(),
    getUserByEmailMock: vi.fn(),
}));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        getUsers: getUsersMock,
        getUserByEmail: getUserByEmailMock,
    }),
    getCurrentUser: vi.fn(),
}));

vi.mock("@/(shared)/infra/database", () => ({
    default: {
        collection: () => {
            const query = { where: () => query };
            return query;
        },
    },
}));

const { userRepository } = await import(
    "@/(shared)/repositories/user.repository"
);

const ADMIN_PROFILE = {
    id: "p1",
    reference_id: "auth-admin",
    type: UserType.ADMIN,
};
const ALICE_PROFILE = {
    id: "p2",
    reference_id: "auth-alice",
    type: UserType.COMMON,
};
const GHOST_PROFILE = {
    id: "p3",
    reference_id: "auth-ghost",
    type: UserType.COMMON,
};
const PAGE = { limit: 20, cursorId: null };

function authRecord(uid: string, email: string) {
    return {
        uid,
        email,
        emailVerified: true,
        displayName: null,
        photoURL: null,
        phoneNumber: null,
        disabled: false,
        metadata: {
            creationTime: "Mon, 01 Jan 2024 00:00:00 GMT",
            lastSignInTime: null,
            lastRefreshTime: null,
        },
        providerData: [],
        customClaims: null,
        tokensValidAfterTime: undefined,
    };
}

function givenPage(items: unknown[], nextCursorId: string | null = null) {
    vi.spyOn(userRepository as any, "paginate").mockResolvedValue({
        items,
        nextCursorId,
    });
}

/** Answers in reverse, as `getUsers` promises no order. */
function givenAccounts(...uids: string[]) {
    getUsersMock.mockResolvedValue({
        users: [...uids]
            .reverse()
            .map((uid) => authRecord(uid, `${uid}@example.com`)),
        notFound: [],
    });
}

beforeEach(() => {
    vi.restoreAllMocks();
    getUsersMock.mockReset();
    getUserByEmailMock.mockReset();
});

describe("userRepository.listPage", () => {
    it("keeps the order of the page with one auth lookup", async () => {
        givenPage([ADMIN_PROFILE, ALICE_PROFILE], "p2");
        givenAccounts("auth-admin", "auth-alice");

        const page = await userRepository.listPage({}, PAGE);

        expect(page.items.map((user) => user.id)).toEqual(["p1", "p2"]);
        expect(page.items[0].email).toBe("auth-admin@example.com");
        expect(page.nextCursorId).toBe("p2");
        expect(getUsersMock).toHaveBeenCalledTimes(1);
        expect(getUsersMock).toHaveBeenCalledWith([
            { uid: "auth-admin" },
            { uid: "auth-alice" },
        ]);
    });

    it("omits a profile without an auth account and keeps the cursor", async () => {
        givenPage([ALICE_PROFILE, GHOST_PROFILE], "p3");
        givenAccounts("auth-alice");

        const page = await userRepository.listPage({}, PAGE);

        expect(page.items.map((user) => user.id)).toEqual(["p2"]);
        expect(page.nextCursorId).toBe("p3");
    });

    it("answers an empty page that still has a next one", async () => {
        givenPage([GHOST_PROFILE], "p3");
        givenAccounts();

        await expect(userRepository.listPage({}, PAGE)).resolves.toEqual({
            items: [],
            nextCursorId: "p3",
        });
    });

    it("does not ask Auth when no profile carries a uid", async () => {
        givenPage([{ id: "p9", reference_id: "", type: UserType.COMMON }]);

        await expect(userRepository.listPage({}, PAGE)).resolves.toEqual({
            items: [],
            nextCursorId: null,
        });
        expect(getUsersMock).not.toHaveBeenCalled();
    });

    it("propagates a transient auth failure instead of hiding records", async () => {
        givenPage([ALICE_PROFILE]);
        getUsersMock.mockRejectedValue(new Error("quota exceeded"));

        await expect(userRepository.listPage({}, PAGE)).rejects.toThrow(
            "quota exceeded"
        );
    });
});

describe("userRepository.findByEmail", () => {
    const EMAIL = "auth-alice@example.com";

    function givenAccountAndProfile(profile: unknown) {
        getUserByEmailMock.mockResolvedValue(authRecord("auth-alice", EMAIL));
        vi.spyOn(userRepository, "findByReferenceId").mockResolvedValue(
            profile as any
        );
    }

    it("merges the account with its profile", async () => {
        givenAccountAndProfile(ALICE_PROFILE);

        await expect(userRepository.findByEmail(EMAIL)).resolves.toMatchObject({
            id: "p2",
            email: EMAIL,
        });
    });

    it("answers null for an address without an account", async () => {
        getUserByEmailMock.mockRejectedValue(
            Object.assign(new Error("no user"), { code: "auth/user-not-found" })
        );

        await expect(userRepository.findByEmail(EMAIL)).resolves.toBeNull();
    });

    it("answers null without a live profile, and never creates one", async () => {
        // Archived profiles are already left out by `findByReferenceId`.
        givenAccountAndProfile(null);
        const create = vi.spyOn(userRepository, "create");

        await expect(userRepository.findByEmail(EMAIL)).resolves.toBeNull();
        expect(create).not.toHaveBeenCalled();
    });

    it("answers null for a profile of another type", async () => {
        givenAccountAndProfile(ALICE_PROFILE);

        await expect(
            userRepository.findByEmail(EMAIL, UserType.ADMIN)
        ).resolves.toBeNull();
    });

    it("propagates any other auth failure", async () => {
        getUserByEmailMock.mockRejectedValue(new Error("unavailable"));

        await expect(userRepository.findByEmail(EMAIL)).rejects.toThrow(
            "unavailable"
        );
    });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const { findProfileByIdMock, getUsersMock } = vi.hoisted(() => ({
    findProfileByIdMock: vi.fn(),
    getUsersMock: vi.fn(),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findById: (...args: unknown[]) => findProfileByIdMock(...args),
    },
}));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        getUsers: (...args: unknown[]) => getUsersMock(...args),
    }),
}));

const { withActorNames } = await import("@/(shared)/lib/notification-actors");

function notification(
    id: string,
    type: string,
    params: Record<string, string | number | boolean | null> = {}
) {
    return {
        id,
        userId: "recipient",
        type,
        params,
        readAt: null,
        expiresAt: "2027-02-27T03:00:00.000Z",
        createdAt: "2026-11-29T03:00:00.000Z",
        updatedAt: "2026-11-29T03:00:00.000Z",
        deletedAt: null,
    };
}

beforeEach(() => {
    findProfileByIdMock.mockReset();
    getUsersMock.mockReset();
    findProfileByIdMock.mockImplementation((id: string) =>
        Promise.resolve({ id, reference_id: `${id}-uid` })
    );
    getUsersMock.mockResolvedValue({ users: [] });
});

describe("withActorNames", () => {
    it("touches neither Firestore nor Auth when no item names an actor", async () => {
        const items = [notification("n1", "welcome")];

        expect(await withActorNames(items)).toEqual([
            { ...items[0], actorName: null },
        ]);
        expect(findProfileByIdMock).not.toHaveBeenCalled();
        expect(getUsersMock).not.toHaveBeenCalled();
    });

    it("reads a repeated actor once and prefers the display name", async () => {
        getUsersMock.mockResolvedValue({
            users: [
                {
                    uid: "ana-uid",
                    displayName: "Ana Souza",
                    email: "qa-ana@example.com",
                },
            ],
        });

        const result = await withActorNames([
            notification("n1", "organizationMemberLeft", {
                actorUserId: "ana",
            }),
            notification("n2", "organizationMemberJoined", {
                actorUserId: "ana",
            }),
            notification("n3", "welcome"),
        ]);

        expect(result.map((item) => item.actorName)).toEqual([
            "Ana Souza",
            "Ana Souza",
            null,
        ]);
        expect(findProfileByIdMock).toHaveBeenCalledTimes(1);
        expect(getUsersMock).toHaveBeenCalledWith([{ uid: "ana-uid" }]);
    });

    it("falls back to the e-mail when the account has no display name", async () => {
        getUsersMock.mockResolvedValue({
            users: [{ uid: "bob-uid", email: "qa-bob@example.com" }],
        });

        const [item] = await withActorNames([
            notification("n1", "organizationMemberJoined", {
                actorUserId: "bob",
            }),
        ]);

        expect(item?.actorName).toBe("qa-bob@example.com");
    });

    it("leaves the name empty for an archived profile or a deleted account", async () => {
        findProfileByIdMock.mockImplementation((id: string) =>
            Promise.resolve(
                id === "archived" ? null : { id, reference_id: `${id}-uid` }
            )
        );

        const result = await withActorNames([
            notification("n1", "organizationMemberLeft", {
                actorUserId: "archived",
            }),
            notification("n2", "organizationMemberLeft", {
                actorUserId: "deleted-account",
            }),
        ]);

        expect(result.map((item) => item.actorName)).toEqual([null, null]);
        expect(getUsersMock).toHaveBeenCalledWith([
            { uid: "deleted-account-uid" },
        ]);
    });

    it("ignores an actor id that is not a string", async () => {
        const [item] = await withActorNames([
            notification("n1", "organizationMemberLeft", { actorUserId: 7 }),
        ]);

        expect(item?.actorName).toBeNull();
        expect(findProfileByIdMock).not.toHaveBeenCalled();
    });

    it("keeps the list when Auth fails, only without names", async () => {
        getUsersMock.mockRejectedValue(new Error("unavailable"));

        const result = await withActorNames([
            notification("n1", "organizationMemberLeft", {
                actorUserId: "ana",
            }),
            notification("n2", "welcome"),
        ]);

        expect(result.map((item) => [item.id, item.actorName])).toEqual([
            ["n1", null],
            ["n2", null],
        ]);
    });
});

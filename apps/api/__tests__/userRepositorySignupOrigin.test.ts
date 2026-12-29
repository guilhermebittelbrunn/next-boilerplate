import { beforeEach, describe, expect, it, vi } from "vitest";

const { getMock, updateMock } = vi.hoisted(() => ({
    getMock: vi.fn(),
    updateMock: vi.fn(),
}));

vi.mock("@/(shared)/infra/database", () => ({
    default: {
        collection: () => ({ doc: () => ({}) }),
        runTransaction: (run: (transaction: unknown) => unknown) =>
            run({ get: getMock, update: updateMock }),
    },
}));
vi.mock("@repo/auth/server", () => ({ getAuthInstance: vi.fn() }));

const { userRepository } = await import(
    "@/(shared)/repositories/user.repository"
);

const SINCE = new Date("2026-01-01T00:00:00Z");
const AFTER = new Date("2026-01-02T00:00:00Z");
const BEFORE = new Date("2025-12-31T00:00:00Z");
const ORIGIN = { source: "ads" };

const fill = (data: Record<string, unknown> | undefined) => {
    getMock.mockResolvedValue({ data: () => data });
    return userRepository.fillSignupOrigin("p1", ORIGIN, SINCE);
};

beforeEach(() => vi.clearAllMocks());

describe("fillSignupOrigin", () => {
    it("writes on a recent profile without origin", async () => {
        await expect(fill({ createdAt: AFTER })).resolves.toBe("filled");
        expect(updateMock.mock.calls[0]?.[1]).toMatchObject({
            signupOrigin: ORIGIN,
        });
    });

    it.each([
        ["a missing document", undefined],
        ["a profile with origin", { createdAt: AFTER, signupOrigin: {} }],
        ["an older profile", { createdAt: BEFORE }],
    ])("skips %s", async (_label, data) => {
        await expect(fill(data)).resolves.toBe("skipped");
        expect(updateMock).not.toHaveBeenCalled();
    });
});

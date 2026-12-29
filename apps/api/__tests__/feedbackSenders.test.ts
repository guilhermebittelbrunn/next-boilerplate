import type { FeedbackDTO } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findByIdMock, authUsersByUidMock } = vi.hoisted(() => ({
    findByIdMock: vi.fn(),
    authUsersByUidMock: vi.fn(),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: { findById: findByIdMock },
}));
vi.mock("@/(shared)/lib/organization-member-profiles", () => ({
    authUsersByUid: authUsersByUidMock,
}));

const { withSenders } = await import("@/(shared)/lib/feedback-senders");

const item = (userId: string) => ({ id: userId, userId }) as FeedbackDTO;

beforeEach(() => {
    findByIdMock.mockReset();
    authUsersByUidMock.mockReset();
});

describe("withSenders", () => {
    it("leaves an archived account without name or address", async () => {
        findByIdMock.mockImplementation((id: string) =>
            Promise.resolve(id === "live" ? { reference_id: "uid-1" } : null)
        );
        authUsersByUidMock.mockResolvedValue(
            new Map([["uid-1", { displayName: "Ana", email: "a@example.com" }]])
        );

        const [live, gone] = await withSenders([item("live"), item("gone")]);

        expect(live?.senderName).toBe("Ana");
        expect(gone).toMatchObject({ senderName: null, senderEmail: null });
    });

    it("keeps the list when the lookup fails", async () => {
        findByIdMock.mockRejectedValue(new Error("down"));

        const items = await withSenders([item("live")]);

        expect(items).toHaveLength(1);
        expect(items[0]?.senderEmail).toBeNull();
    });
});

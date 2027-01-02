import { beforeEach, describe, expect, it, vi } from "vitest";

const claimPlanLimitNotice = vi.fn();
const emitNotificationQuietly = vi.fn();
const logEvent = vi.fn();

vi.mock("@/(shared)/repositories/organization-member.repository", () => ({
    organizationMemberRepository: { claimPlanLimitNotice },
}));
vi.mock("@/(shared)/lib/notifications", () => ({ emitNotificationQuietly }));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent }));

const { notifyPlanLimitQuietly } = await import(
    "@/(shared)/lib/plan-limit-notice"
);

const BASE = {
    userId: "profile-1",
    organizationId: "org-1",
    resource: "entity" as const,
    limit: 10,
    total: 8,
    added: 1,
};

beforeEach(() => {
    vi.clearAllMocks();
    claimPlanLimitNotice.mockResolvedValue(true);
});

describe("notifyPlanLimitQuietly", () => {
    it("treats an import jumping from 70% to 100% as one crossing", async () => {
        await notifyPlanLimitQuietly({ ...BASE, total: 10, added: 3 });

        expect(claimPlanLimitNotice).toHaveBeenCalledWith(
            expect.objectContaining({ crossed: true, limit: 10 })
        );
        expect(emitNotificationQuietly).toHaveBeenCalledWith({
            userId: "profile-1",
            type: "planLimitNear",
            params: {},
        });
    });

    it("says it was not a crossing when the usage was already near", async () => {
        await notifyPlanLimitQuietly({ ...BASE, total: 9 });

        expect(claimPlanLimitNotice).toHaveBeenCalledWith(
            expect.objectContaining({ crossed: false })
        );
    });

    it.each([
        ["no limit", { limit: null }],
        ["nothing counted", { total: null }],
        ["nothing added", { added: 0 }],
        ["below 80%", { total: 7 }],
        ["a limit under 5", { limit: 3, total: 3 }],
    ])("reads nothing with %s", async (_label, input) => {
        await notifyPlanLimitQuietly({ ...BASE, ...input });

        expect(claimPlanLimitNotice).not.toHaveBeenCalled();
        expect(emitNotificationQuietly).not.toHaveBeenCalled();
    });

    it("sends nothing when the claim is refused", async () => {
        claimPlanLimitNotice.mockResolvedValue(false);

        await notifyPlanLimitQuietly(BASE);

        expect(emitNotificationQuietly).not.toHaveBeenCalled();
    });

    it("logs only the error name when the claim fails", async () => {
        claimPlanLimitNotice.mockRejectedValue(new TypeError("path/secret"));

        await expect(notifyPlanLimitQuietly(BASE)).resolves.toBeUndefined();

        expect(logEvent).toHaveBeenCalledWith(
            "notifications",
            "plan-limit-claim-failed",
            { reason: "TypeError" }
        );
        expect(emitNotificationQuietly).not.toHaveBeenCalled();
    });
});

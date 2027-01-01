import { beforeEach, describe, expect, it, vi } from "vitest";

const { configuredMock, getAllMock, logEventMock } = vi.hoisted(() => ({
    configuredMock: vi.fn(),
    getAllMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("@repo/email/enabled", () => ({
    isEmailWebhookConfigured: () => configuredMock(),
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));
vi.mock("@/(shared)/infra/database", () => ({
    default: {
        collection: () => ({ doc: (id: string) => ({ id }) }),
        getAll: (...refs: unknown[]) => getAllMock(...refs),
    },
}));

const { readEmailDeliveryIssues } = await import(
    "@/(shared)/lib/email-delivery-issues"
);
const { emailDeliveryIssueId } = await import("@/(shared)/lib/email-delivery");

const EMAIL = "user@example.com";
const REPORTED_AT = "2026-12-28T12:00:00.000Z";

const stored = (overrides: Record<string, unknown> = {}) => ({
    id: emailDeliveryIssueId(EMAIL),
    exists: true,
    data: () => ({
        reason: "bounced",
        lastEventAt: new Date(REPORTED_AT),
        failedMessageIds: ["msg-1"],
        expiresAt: new Date("2099-01-01T00:00:00.000Z"),
        ...overrides,
    }),
});

beforeEach(() => {
    vi.clearAllMocks();
    configuredMock.mockReturnValue(true);
    getAllMock.mockResolvedValue([stored()]);
});

describe("readEmailDeliveryIssues", () => {
    it("reads each address once and answers its mark and failed messages", async () => {
        const issues = await readEmailDeliveryIssues([
            EMAIL,
            EMAIL.toUpperCase(),
            null,
        ]);

        expect(getAllMock).toHaveBeenCalledTimes(1);
        expect(getAllMock.mock.calls[0]).toHaveLength(1);
        expect(issues.issueOf(EMAIL)).toEqual({
            reason: "bounced",
            reportedAt: REPORTED_AT,
        });
        expect(issues.failedMessage(EMAIL, "msg-1")).toBe(true);
        expect(issues.failedMessage(EMAIL, "msg-2")).toBe(false);
        expect(issues.failedMessage(EMAIL, null)).toBe(false);
    });

    it.each([
        ["a lapsed document", { expiresAt: new Date(0) }],
        ["a cleared mark", { reason: null }],
        ["an unknown reason", { reason: "deferred" }],
    ])("reports no issue for %s", async (_label, overrides) => {
        getAllMock.mockResolvedValue([stored(overrides)]);

        const issues = await readEmailDeliveryIssues([EMAIL]);

        expect(issues.issueOf(EMAIL)).toBeUndefined();
    });

    it("does not read while the webhook is not configured", async () => {
        configuredMock.mockReturnValue(false);

        const issues = await readEmailDeliveryIssues([EMAIL]);

        expect(getAllMock).not.toHaveBeenCalled();
        expect(issues.issueOf(EMAIL)).toBeUndefined();
    });

    it("answers empty and logs when the read fails", async () => {
        getAllMock.mockRejectedValue(new Error(EMAIL));

        const issues = await readEmailDeliveryIssues([EMAIL]);

        expect(issues.issueOf(EMAIL)).toBeUndefined();
        expect(logEventMock).toHaveBeenCalledWith(
            "email",
            "delivery-issues-read-failed"
        );
    });
});

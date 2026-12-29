// @vitest-environment node

import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { configuredMock, verifyMock, applyMock, alertMock } = vi.hoisted(() => ({
    configuredMock: vi.fn(),
    verifyMock: vi.fn(),
    applyMock: vi.fn(),
    alertMock: vi.fn(),
}));

vi.mock("@repo/email", () => ({
    isEmailWebhookConfigured: () => configuredMock(),
    verifyEmailWebhook: (...args: unknown[]) => verifyMock(...args),
}));
vi.mock("@repo/shared/utils/helpers/errorCollector", () => ({
    alertEvent: (...args: unknown[]) => alertMock(...args),
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent: vi.fn() }));
vi.mock("@/(shared)/repositories/email-delivery-issue.repository", () => ({
    emailDeliveryIssueRepository: {
        apply: (...args: unknown[]) => applyMock(...args),
    },
}));

const { POST } = await import("@/app/(routes)/webhooks/email/route");

const OVER_BODY_CAP = 262_145;
const EVENT = {
    type: "email.complained",
    created_at: "2026-12-28T12:00:00.000Z",
    data: { email_id: "msg-1", to: ["user@example.com"] },
};

const request = (body = JSON.stringify(EVENT)) =>
    new Request("http://localhost:3002/webhooks/email", {
        method: "POST",
        body,
    });

const codeOf = async (response: Response) =>
    ((await response.json()) as { error: { code: string } }).error.code;

beforeEach(() => {
    vi.clearAllMocks();
    configuredMock.mockReturnValue(true);
    verifyMock.mockReturnValue(EVENT);
});

describe("POST /webhooks/email", () => {
    it("applies a signed event", async () => {
        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ ok: true });
        expect(applyMock).toHaveBeenCalledWith(
            "user@example.com",
            expect.objectContaining({ outcome: "complained" })
        );
    });

    it("answers 503 while unconfigured", async () => {
        configuredMock.mockReturnValue(false);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("EMAIL_NOT_CONFIGURED");
        expect(applyMock).not.toHaveBeenCalled();
    });

    it("refuses an oversized body before verifying it", async () => {
        const response = await POST(request("x".repeat(OVER_BODY_CAP)));

        expect(response.status).toBe(HTTP_STATUS.PAYLOAD_TOO_LARGE);
        expect(verifyMock).not.toHaveBeenCalled();
        expect(applyMock).not.toHaveBeenCalled();
    });

    it("refuses a bad signature", async () => {
        verifyMock.mockReturnValue(null);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
        expect(applyMock).not.toHaveBeenCalled();
    });

    it("accepts and alerts on an unexpected shape", async () => {
        verifyMock.mockReturnValue({ type: "email.delivered" });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(alertMock).toHaveBeenCalledWith(
            "email",
            "webhook-malformed",
            expect.anything()
        );
        expect(applyMock).not.toHaveBeenCalled();
    });

    it("asks for a retry when the write fails, without logging the address", async () => {
        applyMock.mockRejectedValue(new Error("user@example.com"));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(await codeOf(response)).toBe("EMAIL_WEBHOOK_HANDLER_FAILED");
        expect(JSON.stringify(alertMock.mock.calls)).not.toContain("@");
    });
});

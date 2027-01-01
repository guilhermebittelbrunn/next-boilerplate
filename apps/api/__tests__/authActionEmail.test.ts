import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    reserveMock,
    releaseIntervalMock,
    mintAuthActionLinkMock,
    sendEmailMock,
    logEventMock,
} = vi.hoisted(() => ({
    reserveMock: vi.fn(),
    releaseIntervalMock: vi.fn(),
    mintAuthActionLinkMock: vi.fn(),
    sendEmailMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("@/(shared)/repositories/auth-email-send.repository", () => ({
    authEmailSendRepository: {
        reserve: (...args: unknown[]) => reserveMock(...args),
        releaseInterval: (...args: unknown[]) => releaseIntervalMock(...args),
    },
}));

vi.mock("@/(shared)/lib/auth-action-links", () => ({
    mintAuthActionLink: (...args: unknown[]) => mintAuthActionLinkMock(...args),
}));

vi.mock("@repo/email", () => ({
    sendEmail: (...args: unknown[]) => sendEmailMock(...args),
}));

vi.mock("@repo/email/templates/action-link", () => ({
    actionLinkEmail: { id: "action-link" },
}));

vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { sendAuthActionEmail } = await import(
    "@/(shared)/lib/auth-action-email"
);

const URL = "https://app.example.com/en/reset-password?oobCode=code";
const INPUT = {
    kind: "reset-password" as const,
    uid: "uid-1",
    email: "person@example.com",
    name: "Person",
    locale: "en" as const,
    requestId: "req-1",
};
const RELEASE = {
    uid: "uid-1",
    kind: "reset-password",
    reservedAt: expect.any(Date),
};

beforeEach(() => {
    vi.clearAllMocks();
    reserveMock.mockResolvedValue({ status: "reserved" });
    releaseIntervalMock.mockResolvedValue(undefined);
    mintAuthActionLinkMock.mockResolvedValue(URL);
    sendEmailMock.mockResolvedValue({ sent: true, id: "mail-1" });
});

describe("sendAuthActionEmail", () => {
    it("counts, then mints, then sends, and keeps the interval", async () => {
        await expect(sendAuthActionEmail(INPUT)).resolves.toEqual({
            status: "sent",
        });

        expect(reserveMock.mock.invocationCallOrder[0]).toBeLessThan(
            mintAuthActionLinkMock.mock.invocationCallOrder[0]
        );
        expect(mintAuthActionLinkMock.mock.invocationCallOrder[0]).toBeLessThan(
            sendEmailMock.mock.invocationCallOrder[0]
        );
        expect(releaseIntervalMock).not.toHaveBeenCalled();
    });

    it.each([
        ["reset-password", "resetPassword"],
        ["sign-in", "confirmAccess"],
        ["verify-email", "verifyEmail"],
    ] as const)("mails %s as the %s action", async (kind, action) => {
        await sendAuthActionEmail({ ...INPUT, kind, locale: "es" });

        expect(sendEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({
                to: INPUT.email,
                locale: "es",
                data: { name: "Person", url: URL, action },
            })
        );
    });

    it("mints and mails nothing when refused, and logs without the address", async () => {
        const refusal = { status: "limit-reached", retryAfterSeconds: 10 };
        reserveMock.mockResolvedValue(refusal);

        await expect(sendAuthActionEmail(INPUT)).resolves.toEqual(refusal);

        expect(mintAuthActionLinkMock).not.toHaveBeenCalled();
        expect(sendEmailMock).not.toHaveBeenCalled();
        expect(logEventMock.mock.calls).toEqual([
            [
                "auth-action-link",
                "capped",
                {
                    kind: "reset-password",
                    reason: "limit-reached",
                    requestId: "req-1",
                },
            ],
        ]);
    });

    it("frees the interval when no link is minted", async () => {
        mintAuthActionLinkMock.mockResolvedValue(null);

        await expect(sendAuthActionEmail(INPUT)).resolves.toEqual({
            status: "send-failed",
        });

        expect(releaseIntervalMock).toHaveBeenCalledWith(RELEASE);
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("frees the interval when the email is not accepted", async () => {
        sendEmailMock.mockResolvedValue({ sent: false, reason: "refused" });

        await expect(sendAuthActionEmail(INPUT)).resolves.toEqual({
            status: "send-failed",
        });

        expect(releaseIntervalMock).toHaveBeenCalledWith(RELEASE);
    });

    it("frees the interval and keeps the original error when minting throws", async () => {
        mintAuthActionLinkMock.mockRejectedValue(new Error("auth down"));
        releaseIntervalMock.mockRejectedValue(new Error("firestore down"));

        await expect(sendAuthActionEmail(INPUT)).rejects.toThrow("auth down");

        expect(releaseIntervalMock).toHaveBeenCalledWith(RELEASE);
        expect(logEventMock).toHaveBeenCalledWith(
            "auth-action-link",
            "interval-release-failed",
            { kind: "reset-password", requestId: "req-1" }
        );
    });

    it("sends nothing when the send cannot be counted", async () => {
        reserveMock.mockRejectedValue(new Error("firestore down"));

        await expect(sendAuthActionEmail(INPUT)).rejects.toThrow(
            "firestore down"
        );

        expect(sendEmailMock).not.toHaveBeenCalled();
    });
});

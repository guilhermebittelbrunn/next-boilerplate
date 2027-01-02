import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, sendEmailMock, findByIdMock, addTokenHashMock } = vi.hoisted(
    () => ({
        envMock: {} as Record<string, string | undefined>,
        sendEmailMock: vi.fn(),
        findByIdMock: vi.fn(),
        addTokenHashMock: vi.fn(),
    })
);

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/email", () => ({
    isEmailEnabled: () => true,
    sendEmail: (...args: unknown[]) => sendEmailMock(...args),
}));
vi.mock("@repo/email/templates/waitlist-confirmation", () => ({
    waitlistConfirmationEmail: { id: "waitlist-confirmation" },
}));
vi.mock("@/(shared)/repositories/waitlist-entry.repository", () => ({
    waitlistEntryRepository: {
        findById: (id: string) => findByIdMock(id),
        addTokenHash: (...args: unknown[]) => addTokenHashMock(...args),
    },
}));

const { runWaitlistConfirmation } = await import(
    "@/(shared)/lib/waitlist-confirmation"
);
const { hashWaitlistToken } = await import("@/(shared)/lib/waitlist");

const run = () => runWaitlistConfirmation({ entryId: "entry-1" });
const sentToken = (call: number) =>
    new URL(sendEmailMock.mock.calls[call]?.[0].data.leaveUrl).searchParams.get(
        "token"
    ) as string;

beforeEach(() => {
    vi.resetAllMocks();
    envMock.NEXT_PUBLIC_WEB_URL = "https://web.example.com";
    findByIdMock.mockResolvedValue({
        email: "qa-waitlist@example.com",
        locale: "es",
    });
    addTokenHashMock.mockResolvedValue(true);
    sendEmailMock.mockResolvedValue({ sent: true, id: "mail-1" });
});

describe("runWaitlistConfirmation", () => {
    it("stores the hash before sending a link in the sign-up language", async () => {
        await expect(run()).resolves.toEqual({ kind: "done" });

        expect(addTokenHashMock).toHaveBeenCalledWith(
            "entry-1",
            hashWaitlistToken(sentToken(0))
        );
        expect(addTokenHashMock.mock.invocationCallOrder[0]).toBeLessThan(
            sendEmailMock.mock.invocationCallOrder[0]
        );
        expect(sendEmailMock.mock.calls[0]?.[0].data.leaveUrl).toContain(
            "https://web.example.com/es/waitlist/leave?token="
        );
    });

    it("issues a new token on every attempt", async () => {
        await run();
        await run();

        expect(sentToken(0)).not.toBe(sentToken(1));
    });

    it("sends nothing to someone who left", async () => {
        findByIdMock.mockResolvedValue(null);

        await expect(run()).resolves.toEqual({ kind: "obsolete" });
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("sends nothing once the launch notice reached the entry", async () => {
        findByIdMock.mockResolvedValue({
            email: "qa-waitlist@example.com",
            locale: "es",
            launchNotice: "sent",
        });

        await expect(run()).resolves.toEqual({ kind: "obsolete" });
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("sends nothing when the entry goes away before the hash lands", async () => {
        addTokenHashMock.mockResolvedValue(false);

        await expect(run()).resolves.toEqual({ kind: "obsolete" });
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("fails without a landing address to link to", async () => {
        envMock.NEXT_PUBLIC_WEB_URL = undefined;

        await expect(run()).resolves.toEqual({
            kind: "fail",
            code: "LINK_NOT_CONFIGURED",
        });
    });

    it("retries what the provider refused", async () => {
        sendEmailMock.mockResolvedValue({
            sent: false,
            reason: "provider-error",
        });

        await expect(run()).resolves.toEqual({
            kind: "retry",
            code: "PROVIDER_ERROR",
        });
    });
});

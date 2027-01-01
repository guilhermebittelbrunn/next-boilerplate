/** biome-ignore-all lint/style/noMagicNumbers: the index of each send is the scenario itself */
import { UserType } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    envMock,
    sendEmailMock,
    getUserMock,
    findByReferenceIdMock,
    markSentMock,
    enqueueMock,
    runMock,
    logEventMock,
    emailEnabledMock,
    afterTasks,
} = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
    sendEmailMock: vi.fn(),
    getUserMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    markSentMock: vi.fn(),
    enqueueMock: vi.fn(),
    runMock: vi.fn(),
    logEventMock: vi.fn(),
    emailEnabledMock: vi.fn(),
    afterTasks: [] as Array<() => unknown>,
}));

vi.mock("@/(shared)/repositories/email-delivery-issue.repository", () => ({
    emailDeliveryIssueRepository: {},
}));
vi.mock("@/env", () => ({ env: envMock }));
vi.mock("next/server", () => ({
    after: (task: () => unknown) => {
        afterTasks.push(task);
    },
}));
vi.mock("@repo/email", () => ({
    isEmailEnabled: () => emailEnabledMock(),
    sendEmail: (...args: unknown[]) => sendEmailMock(...args),
}));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: () => true }));
vi.mock("@repo/email/templates/welcome", () => ({
    welcomeEmail: { id: "welcome" },
}));
vi.mock("@repo/email/templates/reengagement", () => ({
    reengagementEmail: { id: "reengagement" },
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ getUser: getUserMock }),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (uid: string) => findByReferenceIdMock(uid),
        markWelcomeSent: (id: string) => markSentMock(id),
    },
}));
vi.mock("@/(shared)/repositories/email-unsubscribe-token.repository", () => ({
    emailUnsubscribeTokenRepository: {},
}));
vi.mock("@/(shared)/lib/jobs/queue", () => ({
    jobQueue: {
        enqueue: (job: unknown) => enqueueMock(job),
        run: (id: string) => runMock(id),
    },
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { runWelcomeEmail } = await import("@/(shared)/lib/welcome-email");
const { scheduleWelcomeEmail } = await import(
    "@/(shared)/lib/schedule-welcome-email"
);

const IDEMPOTENCY_KEY = /^welcome\/profile-1\/[0-9a-f]{64}$/;
const ACCOUNT = {
    email: "qa-welcome@example.com",
    emailVerified: true,
    displayName: "Jane",
};
const PROFILE = {
    id: "profile-1",
    type: UserType.COMMON,
    preferences: { locale: "es" },
    lifecycleEmails: { welcome: "pending" },
};
const run = () => runWelcomeEmail({ uid: "uid-1" });
const keyOf = (call: number): string =>
    sendEmailMock.mock.calls[call]?.[0].idempotencyKey;

beforeEach(() => {
    vi.resetAllMocks();
    afterTasks.length = 0;
    emailEnabledMock.mockReturnValue(true);
    envMock.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    getUserMock.mockResolvedValue(ACCOUNT);
    findByReferenceIdMock.mockResolvedValue(PROFILE);
    sendEmailMock.mockResolvedValue({ sent: true, id: "mail-1" });
});

describe("runWelcomeEmail", () => {
    it("sends in the account's language and only then marks it", async () => {
        await expect(run()).resolves.toEqual({ kind: "done" });

        expect(sendEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({
                to: ACCOUNT.email,
                locale: "es",
                data: { name: "Jane", url: "https://app.example.com/es" },
            })
        );
        expect(markSentMock).toHaveBeenCalledWith("profile-1");
        expect(sendEmailMock.mock.invocationCallOrder[0]).toBeLessThan(
            markSentMock.mock.invocationCallOrder[0]
        );
    });

    it("greets an account without a name by its address", async () => {
        getUserMock.mockResolvedValue({ ...ACCOUNT, displayName: undefined });

        await run();

        expect(sendEmailMock.mock.calls[0]?.[0].data.name).toBe(ACCOUNT.email);
    });

    it("still sends without a panel address to link to", async () => {
        envMock.NEXT_PUBLIC_APP_URL = undefined;

        await expect(run()).resolves.toEqual({ kind: "done" });

        expect(sendEmailMock.mock.calls[0]?.[0].data.url).toBeUndefined();
    });

    it("leaves the profile pending when the provider refuses", async () => {
        sendEmailMock.mockResolvedValue({
            sent: false,
            reason: "provider-error",
        });

        await expect(run()).resolves.toMatchObject({ kind: "retry" });
        expect(markSentMock).not.toHaveBeenCalled();
    });

    it("throws when the mark fails, so the next attempt repeats the send", async () => {
        markSentMock.mockRejectedValue(new Error("firestore down"));

        await expect(run()).rejects.toThrow();
    });

    it("repeats the key for the same content and changes it with name or language", async () => {
        await run();
        await run();
        getUserMock.mockResolvedValue({ ...ACCOUNT, displayName: "Janet" });
        await run();
        findByReferenceIdMock.mockResolvedValue({
            ...PROFILE,
            preferences: { locale: "en" },
        });
        await run();

        expect(keyOf(0)).toMatch(IDEMPOTENCY_KEY);
        expect(keyOf(1)).toBe(keyOf(0));
        expect(keyOf(2)).not.toBe(keyOf(0));
        expect(keyOf(3)).not.toBe(keyOf(2));
    });

    it.each([
        [
            "an unverified account",
            { ...ACCOUNT, emailVerified: false },
            PROFILE,
        ],
        [
            "a welcome already sent",
            ACCOUNT,
            { ...PROFILE, lifecycleEmails: { welcome: "sent" } },
        ],
        ["an admin", ACCOUNT, { ...PROFILE, type: UserType.ADMIN }],
        ["no profile", ACCOUNT, null],
    ])("is obsolete for %s", async (_case, account, profile) => {
        getUserMock.mockResolvedValue(account);
        findByReferenceIdMock.mockResolvedValue(profile);

        await expect(run()).resolves.toEqual({ kind: "obsolete" });
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("is obsolete for a deleted account", async () => {
        getUserMock.mockRejectedValue({ code: "auth/user-not-found" });

        await expect(run()).resolves.toEqual({ kind: "obsolete" });
    });
});

describe("scheduleWelcomeEmail", () => {
    const schedule = () =>
        scheduleWelcomeEmail({ uid: "uid-1", requestId: "req-1" });

    it("queues one job per account and runs it after the response", async () => {
        enqueueMock.mockResolvedValue("job-1");

        await schedule();

        expect(enqueueMock).toHaveBeenCalledWith(
            expect.objectContaining({
                payload: { uid: "uid-1" },
                subjectId: "uid-1",
                dedupeKey: "uid-1",
            })
        );
        expect(runMock).not.toHaveBeenCalled();
        await afterTasks[0]?.();
        expect(runMock).toHaveBeenCalledWith("job-1");
    });

    it("records and schedules nothing without email configured", async () => {
        emailEnabledMock.mockReturnValue(false);

        await schedule();

        expect(enqueueMock).not.toHaveBeenCalled();
        expect(afterTasks).toHaveLength(0);
    });

    it("still sends once when the job cannot be stored", async () => {
        enqueueMock.mockResolvedValue(null);

        await schedule();
        await afterTasks[0]?.();

        expect(sendEmailMock).toHaveBeenCalledTimes(1);
        expect(logEventMock).toHaveBeenCalledWith(
            "email",
            "welcome-enqueue-failed",
            { requestId: "req-1" }
        );
    });

    it("logs and does not throw when that single send fails", async () => {
        enqueueMock.mockResolvedValue(null);
        getUserMock.mockRejectedValue(new Error("auth down"));

        await schedule();
        await afterTasks[0]?.();

        expect(logEventMock).toHaveBeenCalledWith("email", "welcome-failed", {
            requestId: "req-1",
        });
    });
});

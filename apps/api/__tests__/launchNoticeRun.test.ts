/** biome-ignore-all lint/style/noMagicNumbers: statuses and counts are the inputs and expectations under test. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    sendEmail: vi.fn(),
    list: vi.fn(),
    claim: vi.fn(),
    releaseEntry: vi.fn(),
    settle: vi.fn(),
    release: vi.fn(),
    issueOf: vi.fn(),
}));

vi.mock("@/env", () => ({
    env: {
        NEXT_PUBLIC_WEB_URL: "https://web.example.com",
        NEXT_PUBLIC_APP_URL: "https://app.example.com",
    },
}));
vi.mock("@repo/email", () => ({
    sendEmail: (...args: unknown[]) => mocks.sendEmail(...args),
}));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: () => true }));
vi.mock("@repo/email/templates/waitlist-launch", () => ({
    waitlistLaunchEmail: { id: "waitlist-launch" },
}));
vi.mock("@/(shared)/lib/email-delivery-issues", () => ({
    readEmailDeliveryIssues: async () => ({ issueOf: mocks.issueOf }),
}));
vi.mock("@/(shared)/repositories/waitlist-entry.repository", () => ({
    waitlistEntryRepository: {
        listForLaunchNotice: (...args: unknown[]) => mocks.list(...args),
        claimLaunchNotice: (...args: unknown[]) => mocks.claim(...args),
        releaseLaunchNotice: (...args: unknown[]) =>
            mocks.releaseEntry(...args),
    },
}));
vi.mock("@/(shared)/repositories/waitlist-launch-notice.repository", () => ({
    waitlistLaunchNoticeRepository: {
        settle: (...args: unknown[]) => mocks.settle(...args),
        release: (...args: unknown[]) => mocks.release(...args),
    },
}));

const { runLaunchNotice } = await import(
    "@/(shared)/lib/launch-notice-delivery"
);

const RUN = { leaseId: "lease-1", cursor: null, windowSent: 0 };
const OK = { sent: true, id: "mail" };
const refused = (status: number | null) => ({
    sent: false,
    reason: "provider-error",
    status,
});

const entries = (count: number, status: string | null = null) =>
    Array.from({ length: count }, (_, index) => ({
        id: `entry-${index}`,
        email: `qa-${index}@example.com`,
        locale: "es",
        status,
        createdAt: new Date(Date.UTC(2027, 0, 1, 0, 0, index)),
    }));

const page = (list: ReturnType<typeof entries>) =>
    mocks.list.mockResolvedValue({ entries: list, next: null });

const settledResults = () =>
    mocks.settle.mock.calls.map((call) => call[0].result);

async function run(input: Parameters<typeof runLaunchNotice>[0] = RUN) {
    const pending = runLaunchNotice(input);
    const outcome = pending.catch((error) => error);
    await vi.runAllTimersAsync();
    await outcome;
    return pending;
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    mocks.claim.mockResolvedValue("claimed");
    mocks.sendEmail.mockResolvedValue(OK);
    mocks.releaseEntry.mockResolvedValue(undefined);
    mocks.settle.mockResolvedValue(undefined);
    mocks.release.mockResolvedValue(undefined);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("runLaunchNotice", () => {
    it("sends each entry once, in its language, with both links", async () => {
        page(entries(2));

        await expect(run()).resolves.toEqual({
            sent: 2,
            failed: 0,
            pausedBy: null,
        });

        const message = mocks.sendEmail.mock.calls[0]?.[0];
        expect(message).toMatchObject({
            to: "qa-0@example.com",
            locale: "es",
            data: { signUpUrl: "https://app.example.com/es/sign-up" },
        });
        expect(message.data.leaveUrl).toContain(
            "https://web.example.com/es/waitlist/leave?token="
        );
        expect(message.idempotencyKey).toBe(
            `waitlist-launch/${mocks.claim.mock.calls[0]?.[1]}`
        );
        expect(mocks.release).toHaveBeenCalledWith(
            "lease-1",
            null,
            expect.any(Date)
        );
    });

    it("skips whoever was handled and whoever another run claimed", async () => {
        page([...entries(1, "sent"), ...entries(1, "failed"), ...entries(1)]);
        mocks.claim.mockResolvedValue("handled");

        await run();

        expect(mocks.sendEmail).not.toHaveBeenCalled();
        expect(mocks.settle).not.toHaveBeenCalled();
    });

    it("closes an entry a dead run left behind without sending again", async () => {
        page(entries(1, "sending"));

        await run();

        expect(mocks.sendEmail).not.toHaveBeenCalled();
        expect(settledResults()).toEqual([
            { status: "failed", reason: "unconfirmed" },
        ]);
    });

    it("does not send to an address with a delivery problem", async () => {
        page(entries(1));
        mocks.issueOf.mockReturnValue({ reason: "bounce" });

        await run();

        expect(mocks.claim).not.toHaveBeenCalled();
        expect(mocks.sendEmail).not.toHaveBeenCalled();
        expect(settledResults()).toEqual([
            { status: "failed", reason: "undeliverable" },
        ]);
    });

    it("stops at the quota, giving the entry back", async () => {
        page(entries(10));
        mocks.sendEmail
            .mockResolvedValueOnce(OK)
            .mockResolvedValueOnce(OK)
            .mockResolvedValueOnce(refused(429));

        await expect(run()).resolves.toEqual({
            sent: 2,
            failed: 0,
            pausedBy: "quota",
        });
        expect(mocks.sendEmail).toHaveBeenCalledTimes(3);
        expect(mocks.releaseEntry).toHaveBeenCalledWith(
            "entry-2",
            mocks.claim.mock.calls[2]?.[1]
        );
    });

    it("stops after three refusals in a row", async () => {
        page(entries(10));
        mocks.sendEmail.mockResolvedValue(refused(422));

        await expect(run()).resolves.toEqual({
            sent: 0,
            failed: 3,
            pausedBy: "provider",
        });
    });

    it("stops at 50 in one batch, counting what the batch already spent", async () => {
        page(entries(60));
        await expect(run()).resolves.toMatchObject({ sent: 50 });

        mocks.sendEmail.mockClear();
        await run({ ...RUN, windowSent: 48 });
        expect(mocks.sendEmail).toHaveBeenCalledTimes(2);
    });

    it("stops starting sends after the time budget", async () => {
        page(entries(10));
        mocks.sendEmail.mockImplementation(async () => {
            await new Promise((resolve) => setTimeout(resolve, 15_000));
            return OK;
        });

        await expect(run()).resolves.toMatchObject({ sent: 3 });
    });

    it("repeats an unanswered send once, with the same key", async () => {
        page(entries(1));
        mocks.sendEmail
            .mockResolvedValueOnce(refused(null))
            .mockResolvedValueOnce(OK);

        await expect(run()).resolves.toMatchObject({ sent: 1 });

        const [first, second] = mocks.sendEmail.mock.calls;
        expect(second?.[0]).toBe(first?.[0]);
    });

    it("leaves as unconfirmed when the repeat is not accepted either", async () => {
        page(entries(3));
        mocks.sendEmail
            .mockResolvedValueOnce(refused(500))
            .mockResolvedValueOnce(refused(429));

        await expect(run()).resolves.toEqual({
            sent: 0,
            failed: 1,
            pausedBy: "provider",
        });
        expect(mocks.releaseEntry).not.toHaveBeenCalled();
    });

    it("resumes a minute before the cursor and walks every page", async () => {
        const [first, second] = entries(2);
        const after = { createdAt: "position", id: "entry-0" };
        mocks.list
            .mockResolvedValueOnce({ entries: [first], next: after })
            .mockResolvedValueOnce({ entries: [second], next: null });
        const cursor = new Date("2027-01-01T12:00:00.000Z");

        await expect(run({ ...RUN, cursor })).resolves.toMatchObject({
            sent: 2,
        });

        const from = new Date("2027-01-01T11:59:00.000Z");
        expect(mocks.list.mock.calls.map(([query]) => query)).toEqual([
            { from, after: null, limit: 100 },
            { from, after, limit: 100 },
        ]);
    });

    it("frees the lease when something throws", async () => {
        page(entries(1));
        mocks.settle.mockRejectedValue(new Error("firestore down"));

        await expect(run()).rejects.toThrow("firestore down");
        expect(mocks.release).toHaveBeenCalledWith(
            "lease-1",
            null,
            expect.any(Date)
        );
    });
});

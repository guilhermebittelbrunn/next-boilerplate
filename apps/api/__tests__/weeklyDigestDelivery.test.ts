import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    env: {} as Record<string, string | undefined>,
    sendEmail: vi.fn(),
    logEvent: vi.fn(),
    billingEnabled: vi.fn(),
    waitlistEnabled: vi.fn(),
    funnel: vi.fn(),
    signUps: vi.fn(),
    paid: vi.fn(),
    waitlist: vi.fn(),
    filterUnsent: vi.fn(),
    claim: vi.fn(),
    markSent: vi.fn(),
    release: vi.fn(),
}));

vi.mock("@/env", () => ({ env: mocks.env }));
vi.mock("@repo/email", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@repo/email/templates/weekly-digest", () => ({
    weeklyDigestEmail: { id: "weekly-digest" },
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent: mocks.logEvent }));
vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: mocks.billingEnabled,
}));
vi.mock("@/(shared)/lib/waitlist", () => ({
    isWaitlistEnabled: mocks.waitlistEnabled,
}));
vi.mock("@/(shared)/lib/billing-summary", async () => {
    const actual = await vi.importActual<
        typeof import("@/(shared)/lib/billing-summary")
    >("@/(shared)/lib/billing-summary");
    return {
        sumByCurrency: actual.sumByCurrency,
        countFunnelPeriod: mocks.funnel,
    };
});
vi.mock("@/(shared)/infra/database", () => ({ default: {} }));
vi.mock("@repo/auth/server", () => ({ getAuthInstance: vi.fn() }));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: { countCreatedBetween: mocks.signUps },
}));
vi.mock("@/(shared)/repositories/paid-invoice.repository", () => ({
    paidInvoiceRepository: { listPaidBetween: mocks.paid },
}));
vi.mock("@/(shared)/repositories/waitlist-entry.repository", () => ({
    waitlistEntryRepository: { countCreatedBetween: mocks.waitlist },
}));
vi.mock("@/(shared)/repositories/weekly-digest.repository", () => ({
    weeklyDigestRepository: {
        filterUnsent: mocks.filterUnsent,
        claim: mocks.claim,
        markSent: mocks.markSent,
        release: mocks.release,
    },
}));

const { runWeeklyDigest } = await import(
    "@/(shared)/lib/weekly-digest-delivery"
);

const NOW = new Date("2026-12-21T11:00:00.000Z");
const WEEK = "2026-12-14";
const SIGN_UPS = 4;
const WAITLIST = 9;
const A = "a@example.com";
const B = "b@example.com";

const sentData = () => mocks.sendEmail.mock.calls[0]?.[0].data;
const sentKeys = () =>
    mocks.sendEmail.mock.calls.map(([input]) => input.idempotencyKey);

beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    mocks.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    mocks.billingEnabled.mockReturnValue(true);
    mocks.waitlistEnabled.mockReturnValue(true);
    mocks.funnel.mockResolvedValue({
        signUps: 3,
        newSubscriptions: 2,
        oneTimePurchases: 1,
    });
    mocks.paid.mockResolvedValue([{ amountPaid: 500, currency: "BRL" }]);
    mocks.signUps.mockResolvedValue(SIGN_UPS);
    mocks.waitlist.mockResolvedValue(WAITLIST);
    mocks.filterUnsent.mockImplementation((recipients: string[]) =>
        Promise.resolve(recipients)
    );
    mocks.claim.mockResolvedValue(true);
    mocks.markSent.mockResolvedValue(undefined);
    mocks.release.mockResolvedValue(undefined);
    mocks.sendEmail.mockResolvedValue({ sent: true, id: "1" });
});

describe("runWeeklyDigest", () => {
    it("counts nothing and sends nothing once the week went out", async () => {
        mocks.filterUnsent.mockResolvedValue([]);

        await expect(runWeeklyDigest(NOW, [A, B])).resolves.toEqual({
            week: WEEK,
            sent: 0,
            failed: 0,
            skipped: 2,
        });
        expect(mocks.funnel).not.toHaveBeenCalled();
        expect(mocks.waitlist).not.toHaveBeenCalled();
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    it("sends the closed week and records it for each recipient", async () => {
        await expect(runWeeklyDigest(NOW, [A, B])).resolves.toMatchObject({
            sent: 2,
            failed: 0,
        });
        expect(sentData()).toEqual({
            weekStart: "2026-12-14T00:00:00.000Z",
            weekEnd: "2026-12-21T00:00:00.000Z",
            adminUrl: "https://app.example.com/pt-br/admin",
            signUps: { current: 3, previous: 3 },
            billing: {
                newSubscriptions: { current: 2, previous: 2 },
                oneTimePurchases: { current: 1, previous: 1 },
                revenue: [{ currency: "brl", current: 500, previous: 500 }],
            },
            waitlistEntries: { current: WAITLIST, previous: WAITLIST },
        });
        expect(
            mocks.markSent.mock.calls.map(([to, week]) => [to, week])
        ).toEqual([
            [A, WEEK],
            [B, WEEK],
        ]);
    });

    it("gives each recipient its own key, stable for the same content and free of the address", async () => {
        await runWeeklyDigest(NOW, [A, B]);
        await runWeeklyDigest(NOW, [A]);
        mocks.waitlist.mockResolvedValue(10);
        await runWeeklyDigest(NOW, [A]);
        const [first, other, repeated, changed] = sentKeys();

        expect(first).toMatch(`weekly-digest/${WEEK}/`);
        expect(first).not.toContain("@");
        expect(other).not.toBe(first);
        expect(repeated).toBe(first);
        expect(changed).not.toBe(first);
    });

    it("releases a refused recipient and still sends to the other", async () => {
        mocks.sendEmail.mockResolvedValueOnce({
            sent: false,
            reason: "provider-error",
        });

        await expect(runWeeklyDigest(NOW, [A, B])).resolves.toMatchObject({
            sent: 1,
            failed: 1,
        });
        expect(mocks.release.mock.calls).toEqual([[A]]);
        expect(mocks.markSent).toHaveBeenCalledTimes(1);
    });

    it("skips a recipient another run holds, and counts a failed claim", async () => {
        mocks.claim
            .mockResolvedValueOnce(false)
            .mockRejectedValueOnce(new Error("unavailable"));

        await expect(runWeeklyDigest(NOW, [A, B])).resolves.toMatchObject({
            sent: 0,
            failed: 1,
            skipped: 1,
        });
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    it("still reports an accepted email as sent when recording it fails", async () => {
        mocks.markSent.mockRejectedValue(new Error("unavailable"));

        await expect(runWeeklyDigest(NOW, [A])).resolves.toMatchObject({
            sent: 1,
            failed: 0,
        });
        expect(mocks.logEvent).toHaveBeenCalledWith(
            "email",
            "weekly-digest-mark-failed"
        );
    });

    it("goes on to the next recipient when releasing a refused one fails", async () => {
        mocks.sendEmail.mockResolvedValueOnce({
            sent: false,
            reason: "provider-error",
        });
        mocks.release.mockRejectedValue(new Error("unavailable"));

        await expect(runWeeklyDigest(NOW, [A, B])).resolves.toMatchObject({
            sent: 1,
            failed: 1,
        });
        expect(mocks.logEvent).toHaveBeenCalledWith(
            "email",
            "weekly-digest-release-failed"
        );
    });

    it("claims nobody when a count fails", async () => {
        mocks.waitlist.mockRejectedValue(new Error("unavailable"));

        await expect(runWeeklyDigest(NOW, [A])).rejects.toThrow("unavailable");
        expect(mocks.claim).not.toHaveBeenCalled();
    });

    it("never queries a section that is off", async () => {
        mocks.billingEnabled.mockReturnValue(false);
        mocks.waitlistEnabled.mockReturnValue(false);

        await runWeeklyDigest(NOW, [A]);

        expect(sentData()).toMatchObject({
            signUps: { current: SIGN_UPS, previous: SIGN_UPS },
            billing: null,
            waitlistEntries: null,
        });
        expect(mocks.funnel).not.toHaveBeenCalled();
        expect(mocks.paid).not.toHaveBeenCalled();
        expect(mocks.waitlist).not.toHaveBeenCalled();
    });

    it("writes in the default language of the product", async () => {
        vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "en");

        await runWeeklyDigest(NOW, [A]);

        expect(mocks.sendEmail.mock.calls[0]?.[0].locale).toBe("en");
        expect(sentData().adminUrl).toBe("https://app.example.com/en/admin");
    });
});

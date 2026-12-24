import { UserType } from "@repo/sdk/src/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    envMock,
    isEmailEnabledMock,
    sendEmailMock,
    getUserMock,
    getUsersMock,
    findByReferenceIdMock,
    claimWelcomeMock,
    releaseWelcomeMock,
    listCandidatesMock,
    claimReengagementMock,
    releaseReengagementMock,
    issueTokenMock,
    revokeTokenMock,
    logEventMock,
} = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
    isEmailEnabledMock: vi.fn(),
    sendEmailMock: vi.fn(),
    getUserMock: vi.fn(),
    getUsersMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    claimWelcomeMock: vi.fn(),
    releaseWelcomeMock: vi.fn(),
    listCandidatesMock: vi.fn(),
    claimReengagementMock: vi.fn(),
    releaseReengagementMock: vi.fn(),
    issueTokenMock: vi.fn(),
    revokeTokenMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/email", () => ({
    isEmailEnabled: () => isEmailEnabledMock(),
    sendEmail: (...args: unknown[]) => sendEmailMock(...args),
}));
vi.mock("@repo/email/enabled", () => ({
    isEmailEnabled: () => isEmailEnabledMock(),
}));
vi.mock("@repo/email/templates/welcome", () => ({
    welcomeEmail: { id: "welcome" },
}));
vi.mock("@repo/email/templates/reengagement", () => ({
    reengagementEmail: { id: "reengagement" },
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ getUser: getUserMock, getUsers: getUsersMock }),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        claimWelcomeEmail: (...args: unknown[]) => claimWelcomeMock(...args),
        releaseWelcomeEmail: (...args: unknown[]) =>
            releaseWelcomeMock(...args),
        listReengagementCandidates: (...args: unknown[]) =>
            listCandidatesMock(...args),
        claimReengagementEmail: (...args: unknown[]) =>
            claimReengagementMock(...args),
        releaseReengagementEmail: (...args: unknown[]) =>
            releaseReengagementMock(...args),
    },
}));
vi.mock("@/(shared)/repositories/email-unsubscribe-token.repository", () => ({
    emailUnsubscribeTokenRepository: {
        issue: (...args: unknown[]) => issueTokenMock(...args),
        revoke: (...args: unknown[]) => revokeTokenMock(...args),
    },
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { deliverWelcomeEmailOnce, runReengagementJob } = await import(
    "@/(shared)/lib/lifecycle-email-delivery"
);

const UID = "uid-1";
const EMAIL = "qa-lifecycle-emails@example.com";
const NOW = new Date("2026-12-17T12:00:00.000Z");
const DAY_MS = 86_400_000;
const DEFAULT_INACTIVE_DAYS = 30;
const LOOKBACK_DAYS = 7;
const MAX_SENDS_PER_RUN = 50;

const verifiedAccount = (uid = UID, extra: Record<string, unknown> = {}) => ({
    uid,
    email: `${uid}@example.com`,
    emailVerified: true,
    disabled: false,
    displayName: null,
    ...extra,
});

const profile = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    reference_id: `uid-${id}`,
    type: UserType.COMMON,
    lastAccessAt: new Date(
        NOW.getTime() - (DEFAULT_INACTIVE_DAYS + 1) * DAY_MS
    ),
    preferences: { locale: "en" },
    ...extra,
});

afterEach(() => {
    vi.unstubAllEnvs();
});

beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(envMock)) {
        delete envMock[key];
    }
    envMock.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    envMock.NEXT_PUBLIC_WEB_URL = "https://example.com";
    isEmailEnabledMock.mockReturnValue(true);
    sendEmailMock.mockResolvedValue({ sent: true, id: "mail-1" });
    getUserMock.mockResolvedValue({
        uid: UID,
        email: EMAIL,
        emailVerified: true,
        displayName: "Jane",
    });
    findByReferenceIdMock.mockResolvedValue({
        id: "profile-1",
        type: UserType.COMMON,
        preferences: { locale: "es" },
        lifecycleEmails: { welcome: "pending" },
    });
    claimWelcomeMock.mockResolvedValue(true);
    claimReengagementMock.mockResolvedValue({ previous: null });
    issueTokenMock.mockResolvedValue("token+/=");
    releaseReengagementMock.mockResolvedValue(undefined);
    revokeTokenMock.mockResolvedValue(undefined);
});

describe("deliverWelcomeEmailOnce", () => {
    it("sends the welcome email once, in the account's language", async () => {
        await deliverWelcomeEmailOnce({ uid: UID, requestId: "req-1" });

        expect(claimWelcomeMock).toHaveBeenCalledWith("profile-1");
        expect(sendEmailMock).toHaveBeenCalledWith({
            template: { id: "welcome" },
            to: EMAIL,
            locale: "es",
            data: { name: "Jane", url: "https://app.example.com/es" },
        });
        expect(releaseWelcomeMock).not.toHaveBeenCalled();
    });

    it.each([
        [
            "the sign-up language without a saved preference",
            undefined,
            "en",
            "en",
        ],
        [
            "the saved preference over the sign-up language",
            { locale: "es" },
            "en",
            "es",
        ],
        ["the default with neither stored", undefined, undefined, "pt-br"],
    ])("writes in %s", async (_case, preferences, signUpLocale, expected) => {
        findByReferenceIdMock.mockResolvedValue({
            id: "profile-1",
            type: UserType.COMMON,
            preferences,
            lifecycleEmails: { welcome: "pending", locale: signUpLocale },
        });

        await deliverWelcomeEmailOnce({ uid: UID, requestId: null });

        expect(sendEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({
                locale: expected,
                data: expect.objectContaining({
                    url: `https://app.example.com/${expected}`,
                }),
            })
        );
    });

    it("sends nothing when another request already claimed it", async () => {
        claimWelcomeMock.mockResolvedValue(false);

        await deliverWelcomeEmailOnce({ uid: UID, requestId: null });

        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it.each([
        ["already sent", { welcome: "sent" }],
        ["absent (admin-created or older profile)", undefined],
    ])("sends nothing when the marker is %s", async (_case, state) => {
        findByReferenceIdMock.mockResolvedValue({
            id: "profile-1",
            type: UserType.COMMON,
            lifecycleEmails: state,
        });

        await deliverWelcomeEmailOnce({ uid: UID, requestId: null });

        expect(claimWelcomeMock).not.toHaveBeenCalled();
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("sends nothing to an admin profile", async () => {
        findByReferenceIdMock.mockResolvedValue({
            id: "profile-1",
            type: UserType.ADMIN,
            lifecycleEmails: { welcome: "pending" },
        });

        await deliverWelcomeEmailOnce({ uid: UID, requestId: null });

        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("sends nothing to an unverified account", async () => {
        getUserMock.mockResolvedValue({
            uid: UID,
            email: EMAIL,
            emailVerified: false,
        });

        await deliverWelcomeEmailOnce({ uid: UID, requestId: null });

        expect(findByReferenceIdMock).not.toHaveBeenCalled();
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("tries nothing without email delivery", async () => {
        isEmailEnabledMock.mockReturnValue(false);

        await deliverWelcomeEmailOnce({ uid: UID, requestId: null });

        expect(getUserMock).not.toHaveBeenCalled();
    });

    it("falls back to the address and leaves the button out without the app URL", async () => {
        envMock.NEXT_PUBLIC_APP_URL = undefined;
        getUserMock.mockResolvedValue({
            uid: UID,
            email: EMAIL,
            emailVerified: true,
        });

        await deliverWelcomeEmailOnce({ uid: UID, requestId: null });

        expect(sendEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({ data: { name: EMAIL, url: undefined } })
        );
    });

    it("releases the claim and logs without throwing when the send fails", async () => {
        sendEmailMock.mockResolvedValue({
            sent: false,
            reason: "provider-error",
        });

        await expect(
            deliverWelcomeEmailOnce({ uid: UID, requestId: "req-2" })
        ).resolves.toBeUndefined();

        expect(releaseWelcomeMock).toHaveBeenCalledWith("profile-1");
        expect(logEventMock).toHaveBeenCalledWith("email", "welcome-failed", {
            requestId: "req-2",
        });
    });

    it("never throws when the Auth lookup fails", async () => {
        getUserMock.mockRejectedValue(new Error("auth down"));

        await expect(
            deliverWelcomeEmailOnce({ uid: UID, requestId: null })
        ).resolves.toBeUndefined();
    });
});

describe("runReengagementJob", () => {
    const pageOf = (profiles: ReturnType<typeof profile>[]) => {
        listCandidatesMock
            .mockResolvedValueOnce(profiles)
            .mockResolvedValue([]);
        getUsersMock.mockImplementation(
            async (ids: Array<{ uid: string }>) => ({
                users: ids.map(({ uid }) => verifiedAccount(uid)),
            })
        );
    };

    it("emails a person past the limit with the way back and the unsubscribe link", async () => {
        pageOf([profile("p1")]);

        const summary = await runReengagementJob(NOW);

        expect(summary).toEqual({ scanned: 1, sent: 1, failed: 0, skipped: 0 });
        expect(listCandidatesMock).toHaveBeenCalledWith({
            from: new Date(
                NOW.getTime() - (DEFAULT_INACTIVE_DAYS + LOOKBACK_DAYS) * DAY_MS
            ),
            to: new Date(NOW.getTime() - DEFAULT_INACTIVE_DAYS * DAY_MS),
            startAfterId: null,
            startAfterAccess: null,
            limit: 100,
        });
        expect(claimReengagementMock).toHaveBeenCalledWith(
            "p1",
            NOW,
            expect.any(Function)
        );
        expect(issueTokenMock).toHaveBeenCalledWith("p1");
        expect(sendEmailMock).toHaveBeenCalledWith({
            template: { id: "reengagement" },
            to: "uid-p1@example.com",
            locale: "en",
            data: {
                name: "uid-p1@example.com",
                appUrl: "https://app.example.com/en",
                unsubscribeUrl:
                    "https://example.com/en/email-preferences/unsubscribe?token=token%2B%2F%3D",
            },
        });
    });

    it("points the way back at /{locale}/dashboard in the single layout", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        envMock.NEXT_PUBLIC_APP_URL = "https://example.com";
        pageOf([profile("p1")]);

        await runReengagementJob(NOW);

        expect(sendEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    appUrl: "https://example.com/en/dashboard",
                }),
            })
        );
    });

    it("points the links at the same language as the body", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");
        pageOf([profile("p1")]);

        await runReengagementJob(NOW);

        expect(sendEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({
                locale: "pt-br",
                data: expect.objectContaining({
                    appUrl: "https://app.example.com/pt-br",
                }),
            })
        );
    });

    it("sends nothing on a second run once the send is stamped", async () => {
        pageOf([
            profile("p1", {
                lifecycleEmails: {
                    reengagementSentAt: new Date(NOW.getTime() - DAY_MS),
                },
            }),
        ]);

        const summary = await runReengagementJob(NOW);

        expect(summary).toEqual({ scanned: 1, sent: 0, failed: 0, skipped: 1 });
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("leaves out admins and people who turned the reminders off", async () => {
        pageOf([
            profile("admin", { type: UserType.ADMIN }),
            profile("off", { preferences: { reengagementEmails: false } }),
        ]);

        const summary = await runReengagementJob(NOW);

        expect(summary.sent).toBe(0);
        expect(summary.skipped).toBe(2);
        expect(getUsersMock).not.toHaveBeenCalled();
    });

    it.each([
        ["unverified", { emailVerified: false }],
        ["disabled", { disabled: true }],
        ["without an address", { email: undefined }],
    ])("leaves out an %s account", async (_case, extra) => {
        listCandidatesMock
            .mockResolvedValueOnce([profile("p1")])
            .mockResolvedValue([]);
        getUsersMock.mockResolvedValue({
            users: [verifiedAccount("uid-p1", extra)],
        });

        const summary = await runReengagementJob(NOW);

        expect(summary).toEqual({ scanned: 1, sent: 0, failed: 0, skipped: 1 });
        expect(claimReengagementMock).not.toHaveBeenCalled();
    });

    it("skips a profile another run claimed first", async () => {
        pageOf([profile("p1")]);
        claimReengagementMock.mockResolvedValue(false);

        const summary = await runReengagementJob(NOW);

        expect(summary.skipped).toBe(1);
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("counts a failed send and gives the claim back", async () => {
        pageOf([profile("p1"), profile("p2")]);
        claimReengagementMock.mockResolvedValue({ previous: "earlier" });
        sendEmailMock
            .mockResolvedValueOnce({ sent: false, reason: "provider-error" })
            .mockResolvedValue({ sent: true, id: "mail-2" });

        const summary = await runReengagementJob(NOW);

        expect(summary).toEqual({ scanned: 2, sent: 1, failed: 1, skipped: 0 });
        expect(releaseReengagementMock).toHaveBeenCalledWith("p1", "earlier");
        expect(revokeTokenMock).toHaveBeenCalledTimes(1);
        expect(revokeTokenMock).toHaveBeenCalledWith("token+/=");
    });

    it("keeps the token of a reminder that went out", async () => {
        pageOf([profile("p1")]);

        await runReengagementJob(NOW);

        expect(revokeTokenMock).not.toHaveBeenCalled();
    });

    it("still gives the claim back when deleting the unused token fails", async () => {
        pageOf([profile("p1")]);
        sendEmailMock.mockResolvedValue({
            sent: false,
            reason: "provider-error",
        });
        revokeTokenMock.mockRejectedValue(new Error("firestore down"));

        const summary = await runReengagementJob(NOW);

        expect(summary.failed).toBe(1);
        expect(releaseReengagementMock).toHaveBeenCalledWith("p1", null);
        expect(logEventMock).toHaveBeenCalledWith(
            "email",
            "unsubscribe-token-revoke-failed"
        );
    });

    it("writes the reminder in the sign-up language when no preference was saved", async () => {
        pageOf([
            profile("p1", {
                preferences: undefined,
                lifecycleEmails: { locale: "es" },
            }),
        ]);

        await runReengagementJob(NOW);

        expect(sendEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({
                locale: "es",
                data: expect.objectContaining({
                    unsubscribeUrl: expect.stringContaining(
                        "https://example.com/es/email-preferences/unsubscribe"
                    ),
                }),
            })
        );
    });

    it("counts a thrown send as failed instead of stopping the run", async () => {
        pageOf([profile("p1")]);
        issueTokenMock.mockRejectedValue(new Error("firestore down"));

        const summary = await runReengagementJob(NOW);

        expect(summary.failed).toBe(1);
        expect(releaseReengagementMock).toHaveBeenCalledWith("p1", null);
        expect(sendEmailMock).not.toHaveBeenCalled();
        expect(revokeTokenMock).not.toHaveBeenCalled();
    });

    it("stops at 50 sends per run and pages through the rest", async () => {
        const firstPage = Array.from({ length: 100 }, (_, index) =>
            profile(`a${index}`)
        );
        listCandidatesMock
            .mockResolvedValueOnce(firstPage)
            .mockResolvedValue([]);
        getUsersMock.mockImplementation(
            async (ids: Array<{ uid: string }>) => ({
                users: ids.map(({ uid }) => verifiedAccount(uid)),
            })
        );

        const summary = await runReengagementJob(NOW);

        expect(summary.sent).toBe(MAX_SENDS_PER_RUN);
        expect(sendEmailMock).toHaveBeenCalledTimes(MAX_SENDS_PER_RUN);
        expect(listCandidatesMock).toHaveBeenCalledTimes(1);
    });

    it("counts failed sends toward the 50 per run cap and gives every claim back", async () => {
        const firstPage = Array.from({ length: 60 }, (_, index) =>
            profile(`f${index}`)
        );
        listCandidatesMock
            .mockResolvedValueOnce(firstPage)
            .mockResolvedValue([]);
        getUsersMock.mockImplementation(
            async (ids: Array<{ uid: string }>) => ({
                users: ids.map(({ uid }) => verifiedAccount(uid)),
            })
        );
        sendEmailMock.mockResolvedValue({
            sent: false,
            reason: "provider-error",
        });

        const summary = await runReengagementJob(NOW);

        expect(summary).toEqual({
            scanned: 60,
            sent: 0,
            failed: MAX_SENDS_PER_RUN,
            skipped: 0,
        });
        expect(sendEmailMock).toHaveBeenCalledTimes(MAX_SENDS_PER_RUN);
        expect(claimReengagementMock).toHaveBeenCalledTimes(MAX_SENDS_PER_RUN);
        expect(releaseReengagementMock).toHaveBeenCalledTimes(
            MAX_SENDS_PER_RUN
        );
        expect(revokeTokenMock).toHaveBeenCalledTimes(MAX_SENDS_PER_RUN);
    });

    it("stops at the cap when sends and failures are mixed across pages", async () => {
        const adminsOnFirstPage = 70;
        const fullPage = Array.from({ length: 100 }, (_, index) =>
            profile(
                `m${index}`,
                index < adminsOnFirstPage ? { type: UserType.ADMIN } : {}
            )
        );
        const secondPage = Array.from({ length: 40 }, (_, index) =>
            profile(`n${index}`)
        );
        listCandidatesMock
            .mockResolvedValueOnce(fullPage)
            .mockResolvedValueOnce(secondPage)
            .mockResolvedValue([]);
        getUsersMock.mockImplementation(
            async (ids: Array<{ uid: string }>) => ({
                users: ids.map(({ uid }) => verifiedAccount(uid)),
            })
        );
        let call = 0;
        sendEmailMock.mockImplementation(() => {
            call += 1;
            return Promise.resolve(
                call % 2 === 0
                    ? { sent: true, id: `mail-${call}` }
                    : { sent: false, reason: "provider-error" }
            );
        });

        const summary = await runReengagementJob(NOW);

        expect(summary.sent + summary.failed).toBe(MAX_SENDS_PER_RUN);
        expect(sendEmailMock).toHaveBeenCalledTimes(MAX_SENDS_PER_RUN);
        expect(listCandidatesMock).toHaveBeenCalledTimes(2);
    });

    it("asks for the next page after a full one, from the last profile read", async () => {
        const firstPage = Array.from({ length: 100 }, (_, index) =>
            profile(`a${index}`, { type: UserType.ADMIN })
        );
        listCandidatesMock
            .mockResolvedValueOnce(firstPage)
            .mockResolvedValue([]);

        await runReengagementJob(NOW);

        expect(listCandidatesMock).toHaveBeenCalledTimes(2);
        expect(listCandidatesMock.mock.calls[1][0]).toMatchObject({
            startAfterId: "a99",
            startAfterAccess: firstPage[99].lastAccessAt,
        });
    });
});

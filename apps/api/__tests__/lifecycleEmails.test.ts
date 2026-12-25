import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, isEmailEnabledMock } = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
    isEmailEnabledMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/email/enabled", () => ({
    isEmailEnabled: () => isEmailEnabledMock(),
}));

const {
    isCronAuthorized,
    isReengagementDue,
    reengagementEmailsAvailable,
    reengagementWindow,
    resolveReengagementConfig,
} = await import("@/(shared)/lib/lifecycle-emails");

const DAY_MS = 86_400_000;
const DEFAULT_INACTIVE_DAYS = 30;
const LOOKBACK_DAYS = 7;
const CUSTOM_INACTIVE_DAYS = 45;

beforeEach(() => {
    for (const key of Object.keys(envMock)) {
        delete envMock[key];
    }
    isEmailEnabledMock.mockReturnValue(true);
});

describe("resolveReengagementConfig", () => {
    it("keeps the job off with no environment at all", () => {
        expect(resolveReengagementConfig()).toEqual({
            enabled: false,
            inactiveDays: 30,
        });
    });

    it.each(["true", " TRUE "])("turns the job on with %j", (value) => {
        envMock.REENGAGEMENT_EMAILS_ENABLED = value;
        expect(resolveReengagementConfig().enabled).toBe(true);
    });

    it.each(["1", "yes", "on", ""])("keeps the job off with %j", (value) => {
        envMock.REENGAGEMENT_EMAILS_ENABLED = value;
        expect(resolveReengagementConfig().enabled).toBe(false);
    });

    it("reads a whole number of days", () => {
        envMock.REENGAGEMENT_INACTIVE_DAYS = String(CUSTOM_INACTIVE_DAYS);
        expect(resolveReengagementConfig().inactiveDays).toBe(
            CUSTOM_INACTIVE_DAYS
        );
    });

    it.each(["0", "-3", "2.5", "abc", "  "])(
        "falls back to 30 days for %j",
        (value) => {
            envMock.REENGAGEMENT_INACTIVE_DAYS = value;
            expect(resolveReengagementConfig().inactiveDays).toBe(
                DEFAULT_INACTIVE_DAYS
            );
        }
    );
});

describe("reengagementWindow", () => {
    it("covers the week before the inactivity limit", () => {
        const now = new Date("2026-12-17T12:00:00.000Z");

        const { from, to } = reengagementWindow(now, DEFAULT_INACTIVE_DAYS);

        expect(now.getTime() - to.getTime()).toBe(
            DEFAULT_INACTIVE_DAYS * DAY_MS
        );
        expect(to.getTime() - from.getTime()).toBe(LOOKBACK_DAYS * DAY_MS);
    });
});

describe("isReengagementDue", () => {
    const lastAccessAt = new Date("2026-11-10T00:00:00.000Z");

    it("is due for someone never reminded", () => {
        expect(isReengagementDue({ lastAccessAt })).toBe(true);
    });

    it("is due when the person came back after the last reminder", () => {
        expect(
            isReengagementDue({
                lastAccessAt,
                lifecycleEmails: {
                    reengagementSentAt: new Date("2026-10-01T00:00:00.000Z"),
                },
            })
        ).toBe(true);
    });

    it("is not due twice in the same stretch of inactivity", () => {
        expect(
            isReengagementDue({
                lastAccessAt,
                lifecycleEmails: {
                    reengagementSentAt: new Date("2026-12-11T00:00:00.000Z"),
                },
            })
        ).toBe(false);
    });

    it("is not due for someone who turned the reminders off", () => {
        expect(
            isReengagementDue({
                lastAccessAt,
                preferences: {
                    theme: "system",
                    locale: "pt-br",
                    reengagementEmails: false,
                },
            })
        ).toBe(false);
    });

    it("is not due without a last access", () => {
        expect(isReengagementDue({ lastAccessAt: null })).toBe(false);
    });
});

describe("isCronAuthorized", () => {
    const secret = "s3cret-value";
    const longSecretRepeats = 40;

    it("accepts the exact bearer secret", () => {
        expect(isCronAuthorized(`Bearer ${secret}`, secret)).toBe(true);
    });

    it.each([
        ["no header", null],
        ["another secret", "Bearer wrong-value!"],
        ["a prefix of the secret", "Bearer s3cret"],
        ["the secret without the scheme", secret],
        ["a much longer secret", `Bearer ${secret.repeat(longSecretRepeats)}`],
        ["the secret with a multibyte character", `Bearer ${secret}é`],
        ["a same-length multibyte lookalike", "Bearer s3crét-valu"],
    ])("refuses %s", (_case, header) => {
        expect(isCronAuthorized(header, secret)).toBe(false);
    });

    it("accepts a multibyte secret sent exactly", () => {
        const multibyteSecret = "ségrédo-ção-🔑";
        expect(
            isCronAuthorized(`Bearer ${multibyteSecret}`, multibyteSecret)
        ).toBe(true);
    });
});

describe("reengagementEmailsAvailable", () => {
    const configure = () => {
        envMock.REENGAGEMENT_EMAILS_ENABLED = "true";
        envMock.NEXT_PUBLIC_APP_URL = "https://app.example.com";
        envMock.NEXT_PUBLIC_WEB_URL = "https://example.com";
    };

    it("is available with the switch, email and both links", () => {
        configure();
        expect(reengagementEmailsAvailable()).toBe(true);
    });

    it.each([
        "REENGAGEMENT_EMAILS_ENABLED",
        "NEXT_PUBLIC_APP_URL",
        "NEXT_PUBLIC_WEB_URL",
    ])("is not available without %s", (key) => {
        configure();
        delete envMock[key];
        expect(reengagementEmailsAvailable()).toBe(false);
    });

    it("is not available without email delivery", () => {
        configure();
        isEmailEnabledMock.mockReturnValue(false);
        expect(reengagementEmailsAvailable()).toBe(false);
    });
});

describe("lifecycleEmailLocale with a restricted list", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("sends an unpublished choice to the default, not to the sign-up language", async () => {
        const { lifecycleEmailLocale } = await import(
            "@/(shared)/lib/lifecycle-emails"
        );
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br,es");

        expect(
            lifecycleEmailLocale({
                preferences: { locale: "en" },
                lifecycleEmails: { locale: "es" },
            } as never)
        ).toBe("pt-br");
    });
});

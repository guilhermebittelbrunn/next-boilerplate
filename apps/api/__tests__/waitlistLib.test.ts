import { Timestamp } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, sendEmailMock } = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
    sendEmailMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/email", () => ({
    sendEmail: (...args: unknown[]) => sendEmailMock(...args),
}));
vi.mock("@repo/email/templates/waitlist-confirmation", () => ({
    waitlistConfirmationEmail: { id: "waitlist-confirmation" },
}));

const {
    deliverWaitlistConfirmation,
    hashWaitlistToken,
    isWaitlistEnabled,
    normalizeWaitlistEmail,
    waitlistEntryId,
} = await import("@/(shared)/lib/waitlist");
const { joinWaitlistSchema, leaveWaitlistSchema } = await import(
    "@/(shared)/validation/waitlist.schema"
);
const { waitlistEntryMapper } = await import(
    "@/(shared)/mappers/waitlist-entry.mapper"
);

const SHA256_HEX = /^[0-9a-f]{64}$/;
const LEAVE_TOKEN_OVER_LIMIT = 129;

const VALID_JOIN = {
    email: "qa-waitlist@example.com",
    consent: true,
    source: "home",
};

beforeEach(() => {
    for (const key of Object.keys(envMock)) {
        delete envMock[key];
    }
    sendEmailMock.mockReset();
    sendEmailMock.mockResolvedValue({ sent: true, id: "mail-1" });
    vi.spyOn(console, "warn").mockImplementation(vi.fn());
});

describe("isWaitlistEnabled", () => {
    it.each([
        [undefined, false],
        ["", false],
        ["false", false],
        ["1", false],
        ["true", true],
        [" TRUE ", true],
    ])("reads %j as %s", (value, expected) => {
        envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = value;
        expect(isWaitlistEnabled()).toBe(expected);
    });
});

describe("waitlist identity", () => {
    it("gives the same id to the same address in another case and with spaces", () => {
        expect(
            waitlistEntryId(normalizeWaitlistEmail(" QA-Waitlist@Example.com "))
        ).toBe(
            waitlistEntryId(normalizeWaitlistEmail("qa-waitlist@example.com"))
        );
    });

    it("hashes the token deterministically and never stores it in clear", () => {
        expect(hashWaitlistToken("abc")).toBe(hashWaitlistToken("abc"));
        expect(hashWaitlistToken("abc")).not.toContain("abc");
        expect(hashWaitlistToken("abc")).toMatch(SHA256_HEX);
    });
});

describe("joinWaitlistSchema", () => {
    it("accepts a complete sign-up and trims the address", () => {
        const parsed = joinWaitlistSchema.parse({
            ...VALID_JOIN,
            email: "  qa-waitlist@example.com  ",
        });
        expect(parsed.email).toBe("qa-waitlist@example.com");
    });

    it.each([
        ["consent missing", { email: VALID_JOIN.email, source: "home" }],
        ["consent false", { ...VALID_JOIN, consent: false }],
        ["consent as a string", { ...VALID_JOIN, consent: "true" }],
        ["unknown source", { ...VALID_JOIN, source: "footer" }],
        ["invalid email", { ...VALID_JOIN, email: "not-an-email" }],
        ["blank email", { ...VALID_JOIN, email: "   " }],
        ["unknown locale", { ...VALID_JOIN, locale: "fr" }],
    ])("refuses %s", (_label, body) => {
        expect(joinWaitlistSchema.safeParse(body).success).toBe(false);
    });

    it("refuses an empty or oversized leave token", () => {
        expect(leaveWaitlistSchema.safeParse({ token: "" }).success).toBe(
            false
        );
        expect(
            leaveWaitlistSchema.safeParse({
                token: "x".repeat(LEAVE_TOKEN_OVER_LIMIT),
            }).success
        ).toBe(false);
    });
});

describe("waitlistEntryMapper", () => {
    const CREATED = new Date("2026-12-16T23:19:00.000Z");

    it("turns the Timestamp into ISO and leaves the token hash out", () => {
        const dto = waitlistEntryMapper.toDTO({
            id: "hash",
            email: "qa-waitlist@example.com",
            locale: "es",
            source: "pricing",
            consentVersion: "2026-12-16",
            tokenHash: "secret-hash",
            createdAt: Timestamp.fromDate(CREATED),
        });

        expect(dto).toEqual({
            email: "qa-waitlist@example.com",
            locale: "es",
            source: "pricing",
            consentVersion: "2026-12-16",
            createdAt: CREATED.toISOString(),
        });
        expect(JSON.stringify(dto)).not.toContain("secret-hash");
    });

    it("falls back to the default language and source on a malformed row", () => {
        const dto = waitlistEntryMapper.toDTO({
            id: "hash",
            email: "qa-waitlist@example.com",
            locale: "fr",
            source: "footer",
            createdAt: Timestamp.fromDate(CREATED),
        });

        expect(["pt-br", "en", "es"]).toContain(dto.locale);
        expect(dto.locale).not.toBe("fr");
        expect(dto.source).toBe("home");
    });
});

describe("deliverWaitlistConfirmation", () => {
    it("sends the leave link on the landing, in the sign-up language", async () => {
        envMock.NEXT_PUBLIC_WEB_URL = "https://web.example.com";

        await deliverWaitlistConfirmation({
            to: "qa-waitlist@example.com",
            token: "tok/en+1",
            locale: "en",
        });

        expect(sendEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({
                to: "qa-waitlist@example.com",
                locale: "en",
                data: {
                    leaveUrl:
                        "https://web.example.com/en/waitlist/leave?token=tok%2Fen%2B1",
                },
            })
        );
    });

    it("skips the email without a landing address to link to", async () => {
        await deliverWaitlistConfirmation({
            to: "qa-waitlist@example.com",
            token: "token",
            locale: "en",
        });

        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("swallows a provider failure and logs no address or token", async () => {
        envMock.NEXT_PUBLIC_WEB_URL = "https://web.example.com";
        sendEmailMock.mockRejectedValue(new Error("qa-waitlist@example.com"));
        const warn = vi.spyOn(console, "warn").mockImplementation(vi.fn());

        await expect(
            deliverWaitlistConfirmation({
                to: "qa-waitlist@example.com",
                token: "secret-token",
                locale: "en",
            })
        ).resolves.toBeUndefined();

        const logged = warn.mock.calls.flat().join(" ");
        expect(logged).not.toContain("qa-waitlist@example.com");
        expect(logged).not.toContain("secret-token");
    });
});

describe("waitlistEntryMapper with a restricted list", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("keeps the sign-up language even when it is no longer published", () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");

        const dto = waitlistEntryMapper.toDTO({
            id: "hash",
            email: "qa-waitlist@example.com",
            locale: "en",
        });

        expect(dto.locale).toBe("en");
    });
});

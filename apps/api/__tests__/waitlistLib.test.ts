import { Timestamp } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock } = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
}));

vi.mock("@/env", () => ({ env: envMock }));
const {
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
            launchNotice: null,
        });
        expect(JSON.stringify(dto)).not.toContain("secret-hash");
    });

    it.each([
        [{ status: "sent", reason: null }, "sent"],
        [{ status: "failed", reason: "refused" }, "failed"],
        [{ status: "failed", reason: "undeliverable" }, "failed"],
        [{ status: "failed", reason: "unconfirmed" }, "unconfirmed"],
        [{ status: "sending", reason: null }, "unconfirmed"],
    ])("reads the launch notice %o as %s", (launchNotice, expected) => {
        expect(
            waitlistEntryMapper.toDTO({ id: "hash", launchNotice }).launchNotice
        ).toBe(expected);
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

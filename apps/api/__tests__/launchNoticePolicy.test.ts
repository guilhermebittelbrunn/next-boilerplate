/** biome-ignore-all lint/style/noMagicNumbers: statuses and counts are the inputs and expectations under test. */

import type { SendResult } from "@repo/email";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, isEmailEnabledMock } = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
    isEmailEnabledMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/email/enabled", () => ({
    isEmailEnabled: () => isEmailEnabledMock(),
}));

const {
    didNotAnswer,
    missingRequirements,
    opensNewWindow,
    toLaunchNoticeDTO,
    verdictOf,
} = await import("@/(shared)/lib/launch-notice");

const refused = (status: number | null): SendResult => ({
    sent: false,
    reason: "provider-error",
    status,
});

const NOW = new Date("2027-01-10T14:00:00.000Z");
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);

const record = {
    phase: "sending" as const,
    cursor: null,
    sent: 49,
    failed: 1,
    windowStartedAt: hoursAgo(1),
    windowSent: 50,
    leaseUntil: null,
    lastRunAt: hoursAgo(1),
    pausedBy: "quota" as const,
    deletedAt: null,
};

beforeEach(() => {
    isEmailEnabledMock.mockReturnValue(true);
    envMock.NEXT_PUBLIC_WEB_URL = "https://web.example.com";
    envMock.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    envMock.CRON_SECRET = "secret";
});

describe("verdictOf", () => {
    it.each([
        ["accepted", { sent: true, id: "1" } as SendResult, { kind: "sent" }],
        ["429", refused(429), { kind: "release", pause: "quota" }],
        ["403", refused(403), { kind: "release", pause: "provider" }],
        [
            "not configured",
            { sent: false, reason: "not-configured" } as SendResult,
            { kind: "release", pause: "provider" },
        ],
        [
            "400",
            refused(400),
            { kind: "failed", reason: "refused", pause: null },
        ],
        [
            "422",
            refused(422),
            { kind: "failed", reason: "refused", pause: null },
        ],
    ])("%s", (_label, result, expected) => {
        expect(verdictOf(result, false)).toEqual(expected);
    });

    it.each([refused(429), refused(409), refused(null), refused(500)])(
        "leaves a repeat that was not accepted as unconfirmed (%o)",
        (result) => {
            expect(verdictOf(result, true)).toEqual({
                kind: "failed",
                reason: "unconfirmed",
                pause: "provider",
            });
        }
    );

    it("repeats only when the provider did not answer", () => {
        expect(didNotAnswer(refused(null))).toBe(true);
        expect(didNotAnswer(refused(503))).toBe(true);
        expect(didNotAnswer(refused(429))).toBe(false);
        expect(didNotAnswer({ sent: true, id: null })).toBe(false);
    });
});

describe("the batch window", () => {
    it("opens again 16 hours after the last one started", () => {
        expect(opensNewWindow({ windowStartedAt: hoursAgo(15) }, NOW)).toBe(
            false
        );
        expect(opensNewWindow({ windowStartedAt: hoursAgo(16) }, NOW)).toBe(
            true
        );
        expect(opensNewWindow({ windowStartedAt: null }, NOW)).toBe(true);
    });
});

describe("missingRequirements", () => {
    it("is empty when everything is there", () => {
        expect(missingRequirements()).toEqual([]);
    });

    it("names what is missing", () => {
        isEmailEnabledMock.mockReturnValue(false);
        envMock.NEXT_PUBLIC_WEB_URL = "";
        envMock.NEXT_PUBLIC_APP_URL = undefined;
        envMock.CRON_SECRET = "";

        expect(missingRequirements()).toEqual([
            "email",
            "webUrl",
            "appUrl",
            "scheduler",
        ]);
    });
});

describe("toLaunchNoticeDTO", () => {
    const dto = (
        value: Parameters<typeof toLaunchNoticeDTO>[0],
        total: number,
        handled: number
    ) => toLaunchNoticeDTO(value, { total, handled }, NOW);

    it("is idle before any send, with the estimate of the whole list", () => {
        expect(dto(null, 120, 0)).toMatchObject({
            status: "idle",
            sent: 0,
            remaining: 120,
            estimatedDays: 3,
        });
    });

    it("is sending while someone is left", () => {
        expect(dto(record, 120, 50)).toMatchObject({
            status: "sending",
            running: false,
            sent: 49,
            failed: 1,
            remaining: 70,
            estimatedDays: 2,
            pausedBy: "quota",
        });
    });

    it("is sending while a run holds the lease", () => {
        const leased = { ...record, leaseUntil: hoursAgo(-0.05) };

        expect(dto(leased, 50, 50)).toMatchObject({
            status: "sending",
            running: true,
        });
    });

    it("is done with nobody left, and keeps what was sent after people leave", () => {
        expect(dto(record, 40, 40)).toMatchObject({
            status: "done",
            sent: 49,
            remaining: 0,
            pausedBy: null,
        });
    });

    it("reports a removal in progress", () => {
        expect(dto({ ...record, phase: "deleting" }, 12, 12).status).toBe(
            "deleting"
        );
    });

    it("reports a removed list, and a new one as idle with no counters", () => {
        const deleted = {
            ...record,
            phase: "deleted" as const,
            deletedAt: NOW,
        };

        expect(dto(deleted, 0, 0)).toMatchObject({
            status: "deleted",
            deletedAt: NOW.toISOString(),
        });
        expect(dto(deleted, 3, 0)).toMatchObject({
            status: "idle",
            sent: 0,
            failed: 0,
            deletedAt: null,
        });
    });
});

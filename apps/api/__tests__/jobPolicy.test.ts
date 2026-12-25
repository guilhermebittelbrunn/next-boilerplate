/** biome-ignore-all lint/style/noMagicNumbers: the delays and retention periods are the values under test */
import { JobErrorCode } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    claimDecision,
    sendOutcome,
    settledFields,
} from "@/(shared)/lib/jobs/policy";
import type { JobOutcome } from "@/(shared)/lib/jobs/types";

const NOW = new Date("2026-12-23T12:00:00.000Z");
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const retry: JobOutcome = { kind: "retry", code: JobErrorCode.PROVIDER_ERROR };

const at = (ms: number) => new Date(NOW.getTime() + ms);

describe("settledFields", () => {
    it.each([
        [1, 5],
        [2, 30],
        [3, 120],
        [4, 720],
    ])("after failed attempt %i waits %i minutes", (attempts, minutes) => {
        expect(settledFields(retry, attempts, NOW)).toMatchObject({
            status: "pending",
            dueAt: at(minutes * MINUTE_MS),
            lastErrorCode: "PROVIDER_ERROR",
            expiresAt: null,
        });
    });

    it("gives up on the fifth failure and keeps the job for 30 days", () => {
        expect(settledFields(retry, 5, NOW)).toEqual({
            leaseId: null,
            status: "failed",
            dueAt: null,
            lastErrorCode: "PROVIDER_ERROR",
            failedAt: NOW,
            expiresAt: at(30 * DAY_MS),
        });
    });

    it("gives up at once on a definitive failure", () => {
        const outcome: JobOutcome = {
            kind: "fail",
            code: JobErrorCode.EMAIL_NOT_CONFIGURED,
        };
        expect(settledFields(outcome, 1, NOW).status).toBe("failed");
    });

    it.each(["done", "obsolete"] as const)(
        "keeps a %s job for 7 days",
        (kind) => {
            expect(settledFields({ kind }, 1, NOW)).toMatchObject({
                status: "done",
                dueAt: null,
                lastErrorCode: null,
                expiresAt: at(7 * DAY_MS),
            });
        }
    );
});

describe("claimDecision", () => {
    it.each([
        {
            name: "a due pending job",
            job: { status: "pending", attempts: 0, dueAt: at(0) },
            expected: "claim",
        },
        {
            name: "a pending job still waiting",
            job: { status: "pending", attempts: 1, dueAt: at(1) },
            expected: "skip",
        },
        {
            name: "a running job with a live lease",
            job: { status: "running", attempts: 1, dueAt: at(1) },
            expected: "skip",
        },
        {
            name: "a running job whose lease ran out",
            job: { status: "running", attempts: 4, dueAt: at(-1) },
            expected: "claim",
        },
        {
            name: "a dead worker's fifth attempt",
            job: { status: "running", attempts: 5, dueAt: at(-1) },
            expected: "exhausted",
        },
        {
            name: "a finished job",
            job: { status: "done", attempts: 1, dueAt: null },
            expected: "skip",
        },
        {
            name: "a failed job",
            job: { status: "failed", attempts: 5, dueAt: null },
            expected: "skip",
        },
    ] as const)("$name", ({ job, expected }) => {
        expect(claimDecision(job, NOW)).toBe(expected);
    });
});

describe("sendOutcome", () => {
    it.each([
        ["provider-error", "retry", "PROVIDER_ERROR"],
        ["not-configured", "fail", "EMAIL_NOT_CONFIGURED"],
        ["invalid-recipient", "fail", "INVALID_RECIPIENT"],
    ] as const)("reads %s as %s", (reason, kind, code) => {
        expect(sendOutcome({ sent: false, reason })).toEqual({ kind, code });
    });
});

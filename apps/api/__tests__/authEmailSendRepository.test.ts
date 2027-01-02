import { describe, expect, it, vi } from "vitest";

const { documents, fakeDb } = vi.hoisted(() => {
    const stored = new Map<string, Record<string, unknown>>();
    const snapshotOf = (id: string) => ({
        id,
        data: () => stored.get(id),
        get: (field: string) => stored.get(id)?.[field],
    });
    const tx = {
        get: (ref: { id: string }) => Promise.resolve(snapshotOf(ref.id)),
        set: (ref: { id: string }, value: Record<string, unknown>) => {
            stored.set(ref.id, value);
        },
    };
    const db = {
        collection: () => ({ doc: (id: string) => ({ id }) }),
        runTransaction: (run: (transaction: typeof tx) => unknown) => run(tx),
    };
    return { documents: stored, fakeDb: db };
});

vi.mock("server-only", () => ({}));
vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));

const { AUTH_EMAIL_KINDS, authEmailSendRepository } = await import(
    "@/(shared)/repositories/auth-email-send.repository"
);

const NOW = new Date("2026-03-10T12:00:00.000Z");
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const TWENTY_TWO_HOURS_IN_SECONDS = 79_200;

const before = (ms: number) => new Date(NOW.getTime() - ms);

function reserveOver(
    kind: (typeof AUTH_EMAIL_KINDS)[number],
    counter: {
        hour: number;
        day: number;
        windowsAgeMs: number;
        lastAgoMs?: number;
    }
) {
    const startedAt = before(counter.windowsAgeMs);
    documents.set(`uid-1_${kind}`, {
        lastSentAt: before(counter.lastAgoMs ?? 2 * MINUTE_MS),
        sendWindowStartedAt: startedAt,
        sendsInWindow: counter.hour,
        dailyWindowStartedAt: startedAt,
        sendsInDailyWindow: counter.day,
        createdAt: startedAt,
        updatedAt: startedAt,
        deletedAt: null,
    });
    return authEmailSendRepository.reserve({ uid: "uid-1", kind, now: NOW });
}

describe.each(AUTH_EMAIL_KINDS)("authEmailSend limits for %s", (kind) => {
    it("refuses a second send inside 60 seconds", async () => {
        await expect(
            reserveOver(kind, {
                hour: 1,
                day: 1,
                windowsAgeMs: 59_000,
                lastAgoMs: 59_000,
            })
        ).resolves.toEqual({ status: "recently-sent", retryAfterSeconds: 1 });
    });

    it("allows the fifth send of the hour and refuses the sixth", async () => {
        const windowsAgeMs = 10 * MINUTE_MS;

        await expect(
            reserveOver(kind, { hour: 4, day: 4, windowsAgeMs })
        ).resolves.toEqual({ status: "reserved" });
        await expect(
            reserveOver(kind, { hour: 5, day: 5, windowsAgeMs })
        ).resolves.toEqual({
            status: "limit-reached",
            retryAfterSeconds: 3000,
        });
    });

    it("allows the twentieth send of the day and refuses the twenty-first", async () => {
        const windowsAgeMs = 2 * HOUR_MS;

        await expect(
            reserveOver(kind, { hour: 5, day: 19, windowsAgeMs })
        ).resolves.toEqual({ status: "reserved" });
        await expect(
            reserveOver(kind, { hour: 5, day: 20, windowsAgeMs })
        ).resolves.toEqual({
            status: "limit-reached",
            retryAfterSeconds: TWENTY_TWO_HOURS_IN_SECONDS,
        });
    });
});

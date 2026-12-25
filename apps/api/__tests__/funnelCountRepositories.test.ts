import { beforeEach, describe, expect, it, vi } from "vitest";

const { fakeDb, queryLog } = vi.hoisted(() => {
    const log: unknown[][] = [];
    const COUNT = 7;

    const query = {
        where: (...args: unknown[]) => {
            log.push(["where", ...args]);
            return query;
        },
        count: () => {
            log.push(["count"]);
            return {
                get: () => Promise.resolve({ data: () => ({ count: COUNT }) }),
            };
        },
    };

    return {
        queryLog: log,
        fakeDb: {
            collection: (table: string) => {
                log.push(["collection", table]);
                return query;
            },
        },
    };
});

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));

vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ getUsers: vi.fn() }),
}));

const { userRepository } = await import(
    "@/(shared)/repositories/user.repository"
);
const { subscriptionActivationRepository } = await import(
    "@/(shared)/repositories/subscription-activation.repository"
);
const { purchaseRepository } = await import(
    "@/(shared)/repositories/purchase.repository"
);

const { waitlistEntryRepository } = await import(
    "@/(shared)/repositories/waitlist-entry.repository"
);

const COUNT_RESULT = 7;
const START = new Date("2026-09-01T00:00:00.000Z");
const END = new Date("2026-10-01T00:00:00.000Z");

beforeEach(() => {
    queryLog.length = 0;
});

describe("contagens do funil por intervalo [início, fim)", () => {
    it.each([
        [
            "cadastros",
            "user",
            "createdAt",
            () => userRepository.countCreatedBetween(START, END),
        ],
        [
            "novas assinaturas",
            "subscriptionActivation",
            "activatedAt",
            () =>
                subscriptionActivationRepository.countActivatedBetween(
                    START,
                    END
                ),
        ],
        [
            "compras avulsas pagas",
            "purchase",
            "paidAt",
            () => purchaseRepository.countPaidBetween(START, END),
        ],
        [
            "entradas na lista de espera",
            "waitlistEntry",
            "createdAt",
            () => waitlistEntryRepository.countCreatedBetween(START, END),
        ],
    ])(
        "%s agregam com count() em campo único",
        async (_case, table, field, run) => {
            await expect(run()).resolves.toBe(COUNT_RESULT);

            expect(queryLog).toEqual([
                ["collection", table],
                ["where", field, ">=", START],
                ["where", field, "<", END],
                ["count"],
            ]);
        }
    );
});

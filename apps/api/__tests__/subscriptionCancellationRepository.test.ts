import { createHash } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { fakeDb, rows, setMock, queryLog, queryResult } = vi.hoisted(() => {
    const store = new Map<string, Record<string, unknown>>();
    const log: { op: string; args: unknown[] }[] = [];
    const result: { docs: { data: () => unknown }[] } = { docs: [] };
    const set = vi.fn((id: string, data: Record<string, unknown>) => {
        store.set(id, data);
    });

    return {
        rows: store,
        setMock: set,
        queryLog: log,
        queryResult: result,
        fakeDb: {
            collection: (table: string) => {
                log.push({ op: "collection", args: [table] });
                const chain = {
                    where: (...args: unknown[]) => {
                        log.push({ op: "where", args });
                        return chain;
                    },
                    select: (...args: unknown[]) => {
                        log.push({ op: "select", args });
                        return chain;
                    },
                    get: () => Promise.resolve(result),
                    doc: (id: string) => ({ id }),
                };
                return chain;
            },
            runTransaction: (run: (transaction: unknown) => Promise<unknown>) =>
                run({
                    get: (ref: { id: string }) =>
                        Promise.resolve({ data: () => store.get(ref.id) }),
                    set: (ref: { id: string }, data: Record<string, unknown>) =>
                        set(ref.id, data),
                }),
        },
    };
});

vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));

const { subscriptionCancellationRepository } = await import(
    "@/(shared)/repositories/subscription-cancellation.repository"
);

const REQUESTED_AT = new Date("2026-09-20T10:00:00.000Z");
const EVENT_AT = new Date("2026-09-20T10:00:02.000Z");
const HASHED_ID = createHash("sha256").update("sub_qa").digest("hex");

const incoming = {
    cause: "requested" as const,
    feedback: "too_expensive",
    priceId: "price_pro",
    canceledAt: REQUESTED_AT,
    ended: false,
};

beforeEach(() => {
    rows.clear();
    setMock.mockClear();
    queryLog.length = 0;
    queryResult.docs = [];
});

describe("subscriptionCancellationRepository.reconcile", () => {
    it("grava sob o hash, sem o id da assinatura no documento", async () => {
        await expect(
            subscriptionCancellationRepository.reconcile(
                "sub_qa",
                incoming,
                EVENT_AT
            )
        ).resolves.toBe("written");

        expect([...rows.keys()]).toEqual([HASHED_ID]);
        expect(rows.get(HASHED_ID)).toEqual({
            ...incoming,
            lastEventAt: EVENT_AT,
            recordedAt: expect.any(Date),
        });
        expect(JSON.stringify(rows.get(HASHED_ID))).not.toContain("sub_qa");
    });

    it("lê os Timestamps do documento e preserva a primeira gravação", async () => {
        const recordedAt = Timestamp.fromDate(REQUESTED_AT);
        rows.set(HASHED_ID, {
            ...incoming,
            canceledAt: Timestamp.fromDate(REQUESTED_AT),
            lastEventAt: Timestamp.fromDate(EVENT_AT),
            recordedAt,
        });

        await subscriptionCancellationRepository.reconcile(
            "sub_qa",
            { ...incoming, canceledAt: EVENT_AT },
            EVENT_AT
        );

        expect(rows.get(HASHED_ID)).toMatchObject({
            canceledAt: REQUESTED_AT,
            recordedAt,
        });
    });

    it("conta de novo, com a data nova, quem relê um documento sem data e volta a cancelar", async () => {
        rows.set(HASHED_ID, {
            ...incoming,
            feedback: null,
            canceledAt: null,
            lastEventAt: Timestamp.fromDate(REQUESTED_AT),
            recordedAt: Timestamp.fromDate(REQUESTED_AT),
        });

        await subscriptionCancellationRepository.reconcile(
            "sub_qa",
            { ...incoming, canceledAt: EVENT_AT },
            EVENT_AT
        );

        expect(rows.get(HASHED_ID)).toMatchObject({
            canceledAt: EVENT_AT,
            feedback: "too_expensive",
        });
    });

    it("não escreve quando não há nada a registrar", async () => {
        await expect(
            subscriptionCancellationRepository.reconcile(
                "sub_qa",
                null,
                EVENT_AT
            )
        ).resolves.toBe("skipped");
        expect(setMock).not.toHaveBeenCalled();
    });
});

describe("subscriptionCancellationRepository.listRequestedSince", () => {
    it("filtra pela data do pedido e lê só causa e motivo", async () => {
        queryResult.docs = [
            { data: () => ({ cause: "requested", feedback: null }) },
        ];

        await expect(
            subscriptionCancellationRepository.listRequestedSince(REQUESTED_AT)
        ).resolves.toEqual([{ cause: "requested", feedback: null }]);

        expect(queryLog).toContainEqual({
            op: "where",
            args: ["canceledAt", ">=", REQUESTED_AT],
        });
        expect(queryLog).toContainEqual({
            op: "select",
            args: ["cause", "feedback"],
        });
    });
});

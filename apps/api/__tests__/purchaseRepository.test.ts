import { Timestamp } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DisputeSnapshot } from "@/(shared)/lib/dispute-state";
import type { PurchaseRecord } from "@/(shared)/lib/purchase-state";

type Row = Record<string, unknown>;
type Ref = { kind: "doc"; table: string; id: string };
type QueryRef = {
    kind: "query";
    table: string;
    filters: [string, unknown][];
    max: number | null;
    limit: (n: number) => QueryRef;
    where: (field: string, op: string, value: unknown) => QueryRef;
    get: () => Promise<{ empty: boolean; docs: DocSnap[] }>;
};
type DocSnap = {
    id: string;
    exists: boolean;
    data: () => Row;
    get: (field: string) => unknown;
    ref: Ref;
};

const { fakeDb, tables, opLog } = vi.hoisted(() => {
    const store = new Map<string, Map<string, Row>>();
    const log: string[] = [];
    const table = (name: string) => {
        let rows = store.get(name);
        if (!rows) {
            rows = new Map();
            store.set(name, rows);
        }
        return rows;
    };
    const snapOf = (ref: Ref): DocSnap => {
        const row = table(ref.table).get(ref.id);
        return {
            id: ref.id,
            exists: Boolean(row),
            data: () => ({ ...(row ?? {}) }),
            get: (field) => row?.[field],
            ref,
        };
    };
    const runQuery = (query: QueryRef) => {
        const docs = [...table(query.table).entries()]
            .filter(([, row]) =>
                query.filters.every(([field, value]) => row[field] === value)
            )
            .slice(0, query.max ?? undefined)
            .map(([id]) => snapOf({ kind: "doc", table: query.table, id }));
        return { empty: docs.length === 0, docs };
    };
    const makeQuery = (
        name: string,
        filters: [string, unknown][],
        max: number | null
    ): QueryRef => ({
        kind: "query",
        table: name,
        filters,
        max,
        where: (field, _op, value) =>
            makeQuery(name, [...filters, [field, value]], max),
        limit: (n) => makeQuery(name, filters, n),
        get() {
            return Promise.resolve(runQuery(this));
        },
    });

    const db = {
        collection: (name: string) => ({
            ...makeQuery(name, [], null),
            doc: (id: string): Ref => ({ kind: "doc", table: name, id }),
        }),
        batch: () => {
            const deletes: Ref[] = [];
            return {
                delete: (ref: Ref) => deletes.push(ref),
                commit: () => {
                    for (const ref of deletes) {
                        table(ref.table).delete(ref.id);
                    }
                    return Promise.resolve();
                },
            };
        },
        runTransaction: async <T>(
            fn: (tx: unknown) => Promise<T>
        ): Promise<T> => {
            const writes: (() => void)[] = [];
            const tx = {
                get: (target: Ref | QueryRef) => {
                    log.push(`read:${target.table}`);
                    return Promise.resolve(
                        target.kind === "doc"
                            ? snapOf(target)
                            : runQuery(target)
                    );
                },
                set: (ref: Ref, data: Row) => {
                    log.push(`write:${ref.table}`);
                    writes.push(() => table(ref.table).set(ref.id, data));
                },
                create: (ref: Ref, data: Row) => {
                    log.push(`write:${ref.table}`);
                    writes.push(() => {
                        if (table(ref.table).has(ref.id)) {
                            throw new Error("ALREADY_EXISTS");
                        }
                        table(ref.table).set(ref.id, data);
                    });
                },
                update: (ref: Ref, data: Row) => {
                    log.push(`write:${ref.table}`);
                    writes.push(() => {
                        const current = table(ref.table).get(ref.id);
                        if (!current) {
                            throw new Error("NOT_FOUND");
                        }
                        table(ref.table).set(ref.id, { ...current, ...data });
                    });
                },
            };
            const result = await fn(tx);
            for (const write of writes) {
                write();
            }
            return result;
        },
    };
    return { fakeDb: db, tables: table, opLog: log };
});

vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));

const { purchaseRepository } = await import(
    "@/(shared)/repositories/purchase.repository"
);

const PAID_AT = new Date("2026-11-29T10:00:00.000Z");
const LATER = new Date("2026-11-30T10:00:00.000Z");

function record(overrides: Partial<PurchaseRecord> = {}): PurchaseRecord {
    return {
        id: "cs_1",
        userId: "profile-1",
        paymentIntentId: "pi_1",
        priceId: "price_1",
        productId: "prod_1",
        productName: "Lifetime",
        features: ["reports"],
        credits: null,
        amountTotal: 29_900,
        currency: "brl",
        status: "paid",
        eventAt: PAID_AT,
        ...overrides,
    };
}

const userAccess = () =>
    tables("user").get("profile-1")?.purchaseAccess as
        | { features: string[]; productIds: string[] }
        | undefined;

beforeEach(() => {
    for (const name of [
        "user",
        "purchase",
        "purchaseRefund",
        "purchaseDispute",
        "creditBalance",
        "creditEntry",
    ]) {
        tables(name).clear();
    }
    opLog.length = 0;
    tables("user").set("profile-1", { displayName: "QA" });
});

describe("purchaseRepository.applyTransition", () => {
    it("grava a compra paga e libera os recursos no perfil", async () => {
        await expect(
            purchaseRepository.applyTransition(record())
        ).resolves.toBe("applied");

        expect(tables("purchase").get("cs_1")).toMatchObject({
            userId: "profile-1",
            status: "paid",
            paidAt: PAID_AT,
            refundedAt: null,
            createdAt: PAID_AT,
        });
        expect(userAccess()).toMatchObject({
            features: ["reports"],
            productIds: ["prod_1"],
        });
    });

    it("lê tudo antes de escrever", async () => {
        await purchaseRepository.applyTransition(record());

        const firstWrite = opLog.findIndex((op) => op.startsWith("write:"));
        expect(
            opLog.slice(firstWrite).every((op) => op.startsWith("write:"))
        ).toBe(true);
        expect(opLog.slice(0, firstWrite)).toEqual([
            "read:purchase",
            "read:user",
            "read:purchase",
            "read:purchaseRefund",
            "read:purchaseDispute",
        ]);
    });

    it("reentrega do mesmo evento não regrava nada", async () => {
        await purchaseRepository.applyTransition(record());
        const before = tables("purchase").get("cs_1");

        await expect(
            purchaseRepository.applyTransition(record({ eventAt: LATER }))
        ).resolves.toBe("skipped");
        expect(tables("purchase").get("cs_1")).toBe(before);
    });

    it("completed atrasado (pendente) não regride a compra paga", async () => {
        await purchaseRepository.applyTransition(record());

        await expect(
            purchaseRepository.applyTransition(
                record({ status: "pending", eventAt: LATER })
            )
        ).resolves.toBe("skipped");
        expect(tables("purchase").get("cs_1")?.status).toBe("paid");
        expect(userAccess()?.productIds).toEqual(["prod_1"]);
    });

    it("pendente não libera; compensado libera e mantém a criação", async () => {
        await purchaseRepository.applyTransition(
            record({ status: "pending", paymentIntentId: null })
        );
        expect(userAccess()).toMatchObject({ features: [], productIds: [] });

        await purchaseRepository.applyTransition(
            record({ status: "paid", eventAt: LATER })
        );
        expect(tables("purchase").get("cs_1")).toMatchObject({
            status: "paid",
            createdAt: PAID_AT,
            paidAt: LATER,
            paymentIntentId: "pi_1",
        });
        expect(userAccess()?.features).toEqual(["reports"]);
    });

    it("recalcula a partir das outras compras do dono, sem perder produto", async () => {
        tables("purchase").set("cs_other", {
            userId: "profile-1",
            status: "paid",
            productId: "prod_2",
            features: ["exports"],
        });
        tables("purchase").set("cs_stranger", {
            userId: "profile-2",
            status: "paid",
            productId: "prod_9",
            features: ["admin"],
        });

        await purchaseRepository.applyTransition(record());

        expect(userAccess()).toMatchObject({
            features: ["exports", "reports"],
            productIds: ["prod_1", "prod_2"],
        });
    });

    it("perfil ausente: nada gravado", async () => {
        tables("user").clear();

        await expect(
            purchaseRepository.applyTransition(record())
        ).resolves.toBe("missing");
        expect(tables("purchase").size).toBe(0);
    });
});

describe("purchaseRepository.markRefunded", () => {
    it("estorno total retira o acesso e é terminal", async () => {
        await purchaseRepository.applyTransition(record());

        await expect(
            purchaseRepository.markRefunded("pi_1", LATER)
        ).resolves.toBe("applied");
        expect(tables("purchase").get("cs_1")).toMatchObject({
            status: "refunded",
            refundedAt: LATER,
            paidAt: PAID_AT,
        });
        expect(userAccess()).toMatchObject({ features: [], productIds: [] });

        await expect(
            purchaseRepository.applyTransition(record({ eventAt: LATER }))
        ).resolves.toBe("skipped");
        await expect(
            purchaseRepository.markRefunded("pi_1", LATER)
        ).resolves.toBe("skipped");
        expect(userAccess()?.productIds).toEqual([]);
    });

    it("estorno que chega antes do pagamento: o pago atrasado entra estornado", async () => {
        await expect(
            purchaseRepository.markRefunded("pi_1", PAID_AT)
        ).resolves.toBe("unmatched");

        await expect(
            purchaseRepository.applyTransition(record())
        ).resolves.toBe("applied");
        expect(tables("purchase").get("cs_1")?.status).toBe("refunded");
        expect(userAccess()).toMatchObject({ features: [], productIds: [] });
    });
});

describe("purchaseRepository.applyDispute", () => {
    const dispute = (overrides: Partial<DisputeSnapshot> = {}) => ({
        id: "dp_1",
        paymentId: "pi_1",
        paymentIntentId: "pi_1",
        status: "needs_response",
        amount: 29_900,
        currency: "brl",
        respondBy: null,
        livemode: false,
        eventAt: LATER,
        ...overrides,
    });
    const LATEST = new Date("2026-12-01T10:00:00.000Z");
    const status = () => tables("purchase").get("cs_1")?.status;

    it("abre a disputa: mantém o acesso e a data do pagamento", async () => {
        await purchaseRepository.applyTransition(record());

        await expect(
            purchaseRepository.applyDispute(dispute())
        ).resolves.toEqual({ purchase: "applied", notice: "dispute" });

        expect(tables("purchase").get("cs_1")).toMatchObject({
            status: "disputed",
            paidAt: PAID_AT,
            createdAt: PAID_AT,
            refundedAt: null,
        });
        expect(userAccess()?.productIds).toEqual(["prod_1"]);
    });

    it("ganha volta a paga sem mudar paidAt", async () => {
        await purchaseRepository.applyTransition(record());
        await purchaseRepository.applyDispute(dispute());

        await expect(
            purchaseRepository.applyDispute(
                dispute({ status: "won", eventAt: LATEST })
            )
        ).resolves.toEqual({ purchase: "applied", notice: null });

        expect(tables("purchase").get("cs_1")).toMatchObject({
            status: "paid",
            paidAt: PAID_AT,
        });
    });

    it("perdida retira o acesso, e o created atrasado não muda nem avisa", async () => {
        await purchaseRepository.applyTransition(record());
        await purchaseRepository.applyDispute(
            dispute({ status: "lost", eventAt: LATEST })
        );

        expect(status()).toBe("refunded");
        expect(userAccess()?.productIds).toEqual([]);
        await expect(
            purchaseRepository.applyDispute(dispute())
        ).resolves.toEqual({ purchase: "skipped", notice: null });
        expect(status()).toBe("refunded");
    });

    it.each([
        ["needs_response", "disputed"],
        ["lost", "refunded"],
    ])(
        "disputa %s antes da compra: o pago entra como %s",
        async (disputeStatus, expected) => {
            await expect(
                purchaseRepository.applyDispute(
                    dispute({ status: disputeStatus })
                )
            ).resolves.toEqual({ purchase: "unmatched", notice: "dispute" });

            await purchaseRepository.applyTransition(record());

            expect(status()).toBe(expected);
        }
    );

    it("compra pendente só guarda a disputa", async () => {
        await purchaseRepository.applyTransition(record({ status: "pending" }));

        await expect(
            purchaseRepository.applyDispute(dispute())
        ).resolves.toEqual({ purchase: "skipped", notice: "dispute" });
        expect(status()).toBe("pending");

        await purchaseRepository.applyTransition(record({ eventAt: LATEST }));
        expect(status()).toBe("disputed");
    });

    it("duas disputas: ganhar uma mantém em disputa, perder a outra estorna", async () => {
        await purchaseRepository.applyTransition(record());
        await purchaseRepository.applyDispute(dispute());
        await purchaseRepository.applyDispute(dispute({ id: "dp_2" }));

        await purchaseRepository.applyDispute(
            dispute({ status: "won", eventAt: LATEST })
        );
        expect(status()).toBe("disputed");

        await purchaseRepository.applyDispute(
            dispute({ id: "dp_2", status: "lost", eventAt: LATEST })
        );
        expect(status()).toBe("refunded");
    });

    it("pacote: perder debita uma vez só", async () => {
        await purchaseRepository.applyTransition(record({ credits: 100 }));
        await purchaseRepository.applyDispute(dispute());
        const lost = dispute({ status: "lost", eventAt: LATEST });

        await purchaseRepository.applyDispute(lost);
        await purchaseRepository.applyDispute(lost);

        expect([...tables("creditEntry").keys()]).toHaveLength(2);
        expect([...tables("creditBalance").values()][0]?.balance).toBe(0);
    });

    it("a reentrega depois de avisado não avisa de novo", async () => {
        await purchaseRepository.applyDispute(dispute());
        const entry = tables("purchaseDispute").get("pi_1")?.disputes as Record<
            string,
            Row
        >;
        entry.dp_1.noticedAs = "dispute";

        await expect(
            purchaseRepository.applyDispute(dispute())
        ).resolves.toMatchObject({ notice: null });
    });

    const PACK = 100;
    const balance = () => [...tables("creditBalance").values()][0]?.balance;
    const entries = () => tables("creditEntry").size;

    it("consulta do banco avisa sem mexer na compra paga", async () => {
        await purchaseRepository.applyTransition(record());

        await expect(
            purchaseRepository.applyDispute(
                dispute({ status: "warning_needs_response" })
            )
        ).resolves.toMatchObject({ notice: "inquiry" });

        expect(status()).toBe("paid");
        expect(userAccess()?.productIds).toEqual(["prod_1"]);
    });

    it("pacote: ganhar a disputa não cria lançamento nem muda o saldo", async () => {
        await purchaseRepository.applyTransition(record({ credits: PACK }));
        await purchaseRepository.applyDispute(dispute());

        await purchaseRepository.applyDispute(
            dispute({ status: "won", eventAt: LATEST })
        );

        expect(status()).toBe("paid");
        expect(entries()).toBe(1);
        expect(balance()).toBe(PACK);
    });

    it("pacote: estorno durante a disputa debita uma vez, mesmo com a perda depois", async () => {
        await purchaseRepository.applyTransition(record({ credits: PACK }));
        await purchaseRepository.applyDispute(dispute());

        await expect(
            purchaseRepository.markRefunded("pi_1", LATER)
        ).resolves.toBe("applied");
        await purchaseRepository.applyDispute(
            dispute({ status: "lost", eventAt: LATEST })
        );

        expect(status()).toBe("refunded");
        expect(entries()).toBe(2);
        expect(balance()).toBe(0);
    });

    it("disputa de compra já estornada avisa e não debita de novo", async () => {
        await purchaseRepository.applyTransition(record({ credits: PACK }));
        await purchaseRepository.markRefunded("pi_1", LATER);

        await expect(
            purchaseRepository.applyDispute(
                dispute({ status: "lost", eventAt: LATEST })
            )
        ).resolves.toEqual({ purchase: "skipped", notice: "dispute" });

        expect(status()).toBe("refunded");
        expect(entries()).toBe(2);
        expect(balance()).toBe(0);
    });
});

describe("purchaseRepository.listByUserId", () => {
    it("só as compras do dono, da mais nova para a mais antiga", async () => {
        tables("purchase").set("cs_old", {
            userId: "profile-1",
            status: "refunded",
            productId: "prod_1",
            productName: "Old",
            priceId: "price_1",
            amountTotal: 100,
            currency: "brl",
            createdAt: Timestamp.fromDate(PAID_AT),
            paidAt: Timestamp.fromDate(PAID_AT),
            refundedAt: Timestamp.fromDate(LATER),
        });
        tables("purchase").set("cs_new", {
            userId: "profile-1",
            status: "pending",
            productId: "prod_2",
            productName: "New",
            priceId: "price_2",
            amountTotal: null,
            currency: null,
            createdAt: Timestamp.fromDate(LATER),
            paidAt: null,
            refundedAt: null,
        });
        tables("purchase").set("cs_stranger", {
            userId: "profile-2",
            status: "paid",
            createdAt: Timestamp.fromDate(LATER),
        });

        const { items, truncated } = await purchaseRepository.listByUserId(
            "profile-1",
            10
        );

        expect(truncated).toBe(false);
        expect(items).toEqual([
            {
                id: "cs_new",
                priceId: "price_2",
                productId: "prod_2",
                productName: "New",
                amountTotal: null,
                currency: null,
                status: "pending",
                createdAt: LATER.toISOString(),
                paidAt: null,
                refundedAt: null,
            },
            {
                id: "cs_old",
                priceId: "price_1",
                productId: "prod_1",
                productName: "Old",
                amountTotal: 100,
                currency: "brl",
                status: "refunded",
                createdAt: PAID_AT.toISOString(),
                paidAt: PAID_AT.toISOString(),
                refundedAt: LATER.toISOString(),
            },
        ]);
    });

    it("marca truncado acima do teto", async () => {
        for (const id of ["a", "b", "c"]) {
            tables("purchase").set(id, {
                userId: "profile-1",
                createdAt: PAID_AT,
            });
        }

        const page = await purchaseRepository.listByUserId("profile-1", 2);

        expect(page.items).toHaveLength(2);
        expect(page.truncated).toBe(true);
    });

    it("expurgo apaga só as compras do dono", async () => {
        tables("purchase").set("a", { userId: "profile-1" });
        tables("purchase").set("b", { userId: "profile-2" });

        await expect(
            purchaseRepository.purgeAllByUserId("profile-1")
        ).resolves.toBe(1);
        expect([...tables("purchase").keys()]).toEqual(["b"]);
    });
});

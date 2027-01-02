import type { Stripe } from "@repo/payments";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { applyDisputeMock, markNoticedMock, listAdminsMock, emitMock, logMock } =
    vi.hoisted(() => ({
        applyDisputeMock: vi.fn(),
        markNoticedMock: vi.fn(),
        listAdminsMock: vi.fn(),
        emitMock: vi.fn(),
        logMock: vi.fn(),
    }));

vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logMock(...args),
}));
vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: {
        applyDispute: applyDisputeMock,
        markDisputeNoticed: markNoticedMock,
    },
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: { listActiveAdminIds: listAdminsMock },
}));
vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotification: emitMock,
}));
vi.mock("@/(shared)/lib/billing-sync", () => ({
    idOf: (value: string | { id: string } | null) =>
        typeof value === "string" ? value : (value?.id ?? null),
}));

const { reconcileDispute } = await import("@/(shared)/lib/disputes");

const CREATED = 1_798_761_600;
const DUE_BY = 1_799_539_200;
const AMOUNT = 29_900;
const MS_PER_SECOND = 1000;

const dispute = (overrides: Record<string, unknown> = {}) =>
    ({
        id: "dp_1",
        charge: "ch_1",
        payment_intent: "pi_1",
        status: "needs_response",
        amount: AMOUNT,
        currency: "brl",
        livemode: false,
        evidence_details: { due_by: DUE_BY },
        ...overrides,
    }) as unknown as Stripe.Dispute;

const run = (overrides: Record<string, unknown> = {}) =>
    reconcileDispute(
        {
            type: "charge.dispute.created",
            created: CREATED,
        } as unknown as Stripe.Event,
        dispute(overrides),
        "req_1"
    );

beforeEach(() => {
    vi.clearAllMocks();
    applyDisputeMock.mockResolvedValue({
        purchase: "applied",
        notice: "dispute",
    });
    listAdminsMock.mockResolvedValue(["a1", "a2"]);
    emitMock.mockResolvedValue("created");
});

describe("reconcileDispute", () => {
    it("avisa cada admin com os valores crus e marca o aviso", async () => {
        await run();

        expect(emitMock.mock.calls.map(([input]) => input)).toEqual(
            ["a1", "a2"].map((userId) => ({
                userId,
                type: "paymentDisputeOpened",
                params: {
                    amount: AMOUNT,
                    currency: "brl",
                    respondBy: new Date(DUE_BY * MS_PER_SECOND).toISOString(),
                    paymentId: "pi_1",
                    livemode: false,
                },
                dedupeKey: `dp_1_${userId}`,
            }))
        );
        expect(markNoticedMock).toHaveBeenCalledWith("pi_1", "dp_1", "dispute");
    });

    it.each([
        ["due_by nulo", { evidence_details: { due_by: null } }],
        ["due_by zero", { evidence_details: { due_by: 0 } }],
        ["disputa perdida", { status: "lost" }],
    ])("%s não tem prazo", async (_label, overrides) => {
        await run(overrides);

        expect(emitMock.mock.calls[0]?.[0].params.respondBy).toBeNull();
    });

    it("sem payment_intent usa a cobrança como chave", async () => {
        await run({ payment_intent: null });

        expect(applyDisputeMock).toHaveBeenCalledWith(
            expect.objectContaining({
                paymentId: "ch_1",
                paymentIntentId: null,
            })
        );
    });

    it("falha parcial tenta todos, lança e não marca o aviso", async () => {
        emitMock.mockRejectedValueOnce(new Error("unavailable"));

        await expect(run()).rejects.toThrow();

        expect(emitMock).toHaveBeenCalledTimes(2);
        expect(markNoticedMock).not.toHaveBeenCalled();
    });

    it("não registra id nem valor no log", async () => {
        await run();

        const logged = JSON.stringify(logMock.mock.calls);
        for (const secret of ["pi_1", "dp_1", "ch_1", String(AMOUNT)]) {
            expect(logged).not.toContain(secret);
        }
    });

    it("sem nada a avisar, não lê os admins", async () => {
        applyDisputeMock.mockResolvedValue({
            purchase: "skipped",
            notice: null,
        });

        await run();

        expect(listAdminsMock).not.toHaveBeenCalled();
    });
});

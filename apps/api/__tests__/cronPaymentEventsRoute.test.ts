import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, runMock, configuredMock, alertMock, logMock, ListingError } =
    vi.hoisted(() => ({
        envMock: {} as Record<string, string | undefined>,
        runMock: vi.fn(),
        configuredMock: vi.fn(),
        alertMock: vi.fn(),
        logMock: vi.fn(),
        ListingError: class extends Error {
            readonly reason = "StripePermissionError";
        },
    }));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/payments", () => ({
    getStripe: () => ({}),
    isPaymentsConfigured: configuredMock,
}));
vi.mock("@/(shared)/lib/lifecycle-emails", () => ({
    isCronAuthorized: (header: string | null, secret: string) =>
        header === `Bearer ${secret}`,
}));
vi.mock("@/(shared)/lib/payment-event-recovery", () => ({
    PaymentEventListingError: ListingError,
    runPaymentEventRecovery: runMock,
}));
vi.mock("@repo/shared/utils/helpers/errorCollector", () => ({
    alertEvent: alertMock,
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent: logMock }));

const { GET } = await import("@/app/(routes)/cron/payment-events/route");

const SECRET = "test-secret";
const SUMMARY = {
    dryRun: false,
    recovered: 1,
    events: [{ id: "evt_1", type: "invoice.paid", created: "x" }],
};

async function call(header?: string, query = "") {
    const response = await GET(
        new Request(`http://localhost:3002/cron/payment-events${query}`, {
            headers: header ? { authorization: header } : {},
        })
    );
    return { status: response.status, body: await response.json() };
}

const authorized = (query?: string) => call(`Bearer ${SECRET}`, query);

const refusal = (status: number, code: string) => ({
    status,
    body: { error: { code } },
});

beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    envMock.CRON_SECRET = SECRET;
    configuredMock.mockReturnValue(true);
    runMock.mockResolvedValue(SUMMARY);
});

describe("GET /cron/payment-events", () => {
    it.each([undefined, "Bearer wrong"])(
        "answers 401 to %s even with billing off",
        async (header) => {
            configuredMock.mockReturnValue(false);

            expect(await call(header, "?dry-run=true")).toEqual(
                refusal(HTTP_STATUS.UNAUTHORIZED, "CRON_UNAUTHORIZED")
            );
            expect(runMock).not.toHaveBeenCalled();
        }
    );

    it.each([SECRET, undefined])(
        "answers 200 enabled=false with billing off (secret %s)",
        async (secret) => {
            envMock.CRON_SECRET = secret;
            configuredMock.mockReturnValue(false);

            expect(await authorized()).toEqual({
                status: HTTP_STATUS.OK,
                body: { data: { enabled: false } },
            });
            expect(runMock).not.toHaveBeenCalled();
        }
    );

    it.each([
        ["blocked", undefined, false],
        ["allowed", "true", true],
    ])(
        "with a test key %s in production (exception %s), answers enabled=%s",
        async (_, exception, enabled) => {
            vi.stubEnv("VERCEL_ENV", "production");
            vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_offline_qa");
            vi.stubEnv("BILLING_TEST_KEY_IN_PRODUCTION_ENABLED", exception);

            const { status, body } = await authorized();

            expect(status).toBe(HTTP_STATUS.OK);
            expect(body.data.enabled).toBe(enabled);
            expect(runMock).toHaveBeenCalledTimes(enabled ? 1 : 0);
        }
    );

    it("answers 503 CRON_NOT_CONFIGURED with billing on and no secret", async () => {
        envMock.CRON_SECRET = undefined;

        expect(await call()).toEqual(
            refusal(HTTP_STATUS.SERVICE_UNAVAILABLE, "CRON_NOT_CONFIGURED")
        );
        expect(runMock).not.toHaveBeenCalled();
    });

    it.each([
        ["", false],
        ["?dry-run=1", false],
        ["?dry-run=true", true],
    ])("runs with query '%s' as dryRun=%s", async (query, dryRun) => {
        expect(await authorized(query)).toEqual({
            status: HTTP_STATUS.OK,
            body: { data: { enabled: true, ...SUMMARY } },
        });
        expect(runMock.mock.calls[0]?.[1]).toMatchObject({ dryRun });
        expect(JSON.stringify(logMock.mock.calls)).not.toContain("evt_1");
    });

    it.each([
        ["", 1],
        ["?dry-run=true", 0],
    ])(
        "answers 503 when Stripe does not list (query '%s', %s alert)",
        async (query, alerts) => {
            runMock.mockRejectedValue(new ListingError());

            expect(await authorized(query)).toEqual(
                refusal(
                    HTTP_STATUS.SERVICE_UNAVAILABLE,
                    "PAYMENTS_PROVIDER_UNAVAILABLE"
                )
            );
            expect(alertMock).toHaveBeenCalledTimes(alerts);
        }
    );

    it("deixa subir o erro que não é da lista, sem alertar", async () => {
        const failure = new Error("firestore");
        runMock.mockRejectedValue(failure);

        await expect(authorized()).rejects.toBe(failure);
        expect(alertMock).not.toHaveBeenCalled();
    });
});

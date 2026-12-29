import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, isEmailEnabledMock, runMock, logEventMock } = vi.hoisted(
    () => ({
        envMock: {} as Record<string, string | undefined>,
        isEmailEnabledMock: vi.fn(),
        runMock: vi.fn(),
        logEventMock: vi.fn(),
    })
);

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/email", () => ({ isEmailEnabled: () => isEmailEnabledMock() }));
vi.mock("@repo/email/enabled", () => ({
    isEmailEnabled: () => isEmailEnabledMock(),
}));
vi.mock("@/(shared)/lib/weekly-digest-delivery", () => ({
    runWeeklyDigest: (...args: unknown[]) => runMock(...args),
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { GET } = await import("@/app/(routes)/cron/weekly-digest/route");

const SECRET = "cron-secret-for-tests";
const SUMMARY = { week: "2026-12-14", sent: 2, failed: 0, skipped: 0 };

const call = async (authorization?: string) => {
    const response = await GET(
        new Request("http://localhost:3002/cron/weekly-digest", {
            headers: authorization ? { authorization } : {},
        })
    );
    return { status: response.status, body: await response.json() };
};

const authorized = () => call(`Bearer ${SECRET}`);

const refusal = (status: number, code: string) => ({
    status,
    body: { error: { code } },
});

const off = { status: HTTP_STATUS.OK, body: { data: { enabled: false } } };

beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(envMock)) {
        delete envMock[key];
    }
    Object.assign(envMock, {
        CRON_SECRET: SECRET,
        WEEKLY_DIGEST_RECIPIENTS: "a@example.com,b@example.com",
        NEXT_PUBLIC_APP_URL: "https://app.example.com",
    });
    isEmailEnabledMock.mockReturnValue(true);
    runMock.mockResolvedValue(SUMMARY);
});

describe("GET /cron/weekly-digest", () => {
    it.each([undefined, "Bearer not-the-secret"])(
        "answers 401 to %s before saying whether the digest is on",
        async (header) => {
            envMock.WEEKLY_DIGEST_RECIPIENTS = undefined;

            expect(await call(header)).toEqual(
                refusal(HTTP_STATUS.UNAUTHORIZED, "CRON_UNAUTHORIZED")
            );
            expect(runMock).not.toHaveBeenCalled();
        }
    );

    it.each([SECRET, undefined])(
        "answers 200 enabled=false without recipients (secret %s)",
        async (secret) => {
            envMock.CRON_SECRET = secret;
            envMock.WEEKLY_DIGEST_RECIPIENTS = " , ";

            expect(await authorized()).toEqual(off);
            expect(runMock).not.toHaveBeenCalled();
        }
    );

    it("answers 503 CRON_NOT_CONFIGURED with recipients and no secret", async () => {
        envMock.CRON_SECRET = undefined;

        expect(await call()).toEqual(
            refusal(HTTP_STATUS.SERVICE_UNAVAILABLE, "CRON_NOT_CONFIGURED")
        );
        expect(runMock).not.toHaveBeenCalled();
    });

    it.each([
        ["WEEKLY_DIGEST_RECIPIENTS", "not-an-address"],
        ["NEXT_PUBLIC_APP_URL", undefined],
    ])(
        "answers 503 WEEKLY_DIGEST_UNAVAILABLE when %s is %s",
        async (key, value) => {
            envMock[key] = value;

            expect(await authorized()).toEqual(
                refusal(
                    HTTP_STATUS.SERVICE_UNAVAILABLE,
                    "WEEKLY_DIGEST_UNAVAILABLE"
                )
            );
            expect(runMock).not.toHaveBeenCalled();
        }
    );

    it("answers 503 EMAIL_NOT_CONFIGURED without an email provider", async () => {
        isEmailEnabledMock.mockReturnValue(false);

        expect(await authorized()).toEqual(
            refusal(HTTP_STATUS.SERVICE_UNAVAILABLE, "EMAIL_NOT_CONFIGURED")
        );
        expect(runMock).not.toHaveBeenCalled();
    });

    it("runs for the valid recipients and logs counts, never addresses", async () => {
        envMock.WEEKLY_DIGEST_RECIPIENTS = "a@example.com,broken";

        expect(await authorized()).toEqual({
            status: HTTP_STATUS.OK,
            body: { data: { enabled: true, ...SUMMARY } },
        });
        expect(runMock).toHaveBeenCalledWith(expect.any(Date), [
            "a@example.com",
        ]);
        expect(logEventMock.mock.calls).toEqual([
            [
                "email",
                "weekly-digest-recipients-dropped",
                { invalid: 1, overLimit: 0 },
            ],
            ["email", "weekly-digest-run", SUMMARY],
        ]);
    });
});

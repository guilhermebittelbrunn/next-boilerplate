import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, isEmailEnabledMock, runJobMock, logEventMock } = vi.hoisted(
    () => ({
        envMock: {} as Record<string, string | undefined>,
        isEmailEnabledMock: vi.fn(),
        runJobMock: vi.fn(),
        logEventMock: vi.fn(),
    })
);

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/email", () => ({ isEmailEnabled: () => isEmailEnabledMock() }));
vi.mock("@repo/email/enabled", () => ({
    isEmailEnabled: () => isEmailEnabledMock(),
}));
vi.mock("@/(shared)/lib/lifecycle-email-delivery", () => ({
    runReengagementJob: (...args: unknown[]) => runJobMock(...args),
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { GET } = await import("@/app/(routes)/cron/reengagement/route");

const SECRET = "cron-secret-for-tests";
const SUMMARY = { scanned: 3, sent: 1, failed: 0, skipped: 2 };

const call = (authorization?: string) =>
    GET(
        new Request("http://localhost:3002/cron/reengagement", {
            headers: authorization ? { authorization } : {},
        })
    );

async function answerOf(response: Response) {
    return { status: response.status, body: await response.json() };
}

const refusal = (status: number, code: string) => ({
    status,
    body: { error: { code } },
});

beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(envMock)) {
        delete envMock[key];
    }
    Object.assign(envMock, {
        CRON_SECRET: SECRET,
        REENGAGEMENT_EMAILS_ENABLED: "true",
        NEXT_PUBLIC_APP_URL: "https://app.example.com",
        NEXT_PUBLIC_WEB_URL: "https://example.com",
    });
    isEmailEnabledMock.mockReturnValue(true);
    runJobMock.mockResolvedValue(SUMMARY);
});

describe("GET /cron/reengagement", () => {
    it("answers 503 CRON_NOT_CONFIGURED without a secret, even to a caller that sends one", async () => {
        envMock.CRON_SECRET = undefined;

        expect(await answerOf(await call(`Bearer ${SECRET}`))).toEqual(
            refusal(HTTP_STATUS.SERVICE_UNAVAILABLE, "CRON_NOT_CONFIGURED")
        );
        expect(runJobMock).not.toHaveBeenCalled();
    });

    it.each([
        ["without the header", undefined],
        ["with another secret", "Bearer not-the-secret"],
    ])("answers 401 CRON_UNAUTHORIZED %s", async (_case, header) => {
        expect(await answerOf(await call(header))).toEqual(
            refusal(HTTP_STATUS.UNAUTHORIZED, "CRON_UNAUTHORIZED")
        );
        expect(runJobMock).not.toHaveBeenCalled();
    });

    it("checks the secret before revealing whether the job is on", async () => {
        envMock.REENGAGEMENT_EMAILS_ENABLED = undefined;

        expect((await call("Bearer wrong")).status).toBe(
            HTTP_STATUS.UNAUTHORIZED
        );
    });

    it.each([
        "REENGAGEMENT_EMAILS_ENABLED",
        "NEXT_PUBLIC_WEB_URL",
        "NEXT_PUBLIC_APP_URL",
    ])("answers 503 REENGAGEMENT_UNAVAILABLE without %s", async (key) => {
        delete envMock[key];

        expect(await answerOf(await call(`Bearer ${SECRET}`))).toEqual(
            refusal(HTTP_STATUS.SERVICE_UNAVAILABLE, "REENGAGEMENT_UNAVAILABLE")
        );
        expect(runJobMock).not.toHaveBeenCalled();
    });

    it("answers 503 EMAIL_NOT_CONFIGURED without Resend", async () => {
        isEmailEnabledMock.mockReturnValue(false);

        expect(await answerOf(await call(`Bearer ${SECRET}`))).toEqual(
            refusal(HTTP_STATUS.SERVICE_UNAVAILABLE, "EMAIL_NOT_CONFIGURED")
        );
        expect(runJobMock).not.toHaveBeenCalled();
    });

    it("runs the job and answers the counters, logging only the counters", async () => {
        expect(await answerOf(await call(`Bearer ${SECRET}`))).toEqual({
            status: HTTP_STATUS.OK,
            body: { data: SUMMARY },
        });
        expect(runJobMock).toHaveBeenCalledWith(expect.any(Date));
        expect(logEventMock).toHaveBeenCalledWith(
            "email",
            "reengagement-run",
            SUMMARY
        );
    });
});

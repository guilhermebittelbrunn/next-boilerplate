import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, runDueJobsMock } = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
    runDueJobsMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@/(shared)/lib/jobs/queue", () => ({
    runDueJobs: () => runDueJobsMock(),
}));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: () => true }));

const { GET } = await import("@/app/(routes)/cron/jobs/route");

const SECRET = "cron-secret-for-tests";
const SUMMARY = {
    due: 0,
    done: 0,
    retried: 0,
    failed: 0,
    skipped: 0,
    purged: 0,
};

const call = (authorization?: string) =>
    GET(
        new Request("http://localhost:3002/cron/jobs", {
            headers: authorization ? { authorization } : {},
        })
    );

beforeEach(() => {
    vi.resetAllMocks();
    envMock.CRON_SECRET = SECRET;
    runDueJobsMock.mockResolvedValue(SUMMARY);
    vi.spyOn(console, "warn").mockImplementation(vi.fn());
});

describe("GET /cron/jobs", () => {
    it("answers 503 without the secret configured", async () => {
        envMock.CRON_SECRET = undefined;

        const response = await call(`Bearer ${SECRET}`);

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await response.json()).toEqual({
            error: { code: "CRON_NOT_CONFIGURED" },
        });
        expect(runDueJobsMock).not.toHaveBeenCalled();
    });

    it.each([undefined, "Bearer wrong", SECRET])(
        "answers 401 to the header %j",
        async (header) => {
            const response = await call(header);

            expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
            expect(runDueJobsMock).not.toHaveBeenCalled();
        }
    );

    it("answers the counts, even with nothing due", async () => {
        const response = await call(`Bearer ${SECRET}`);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: SUMMARY });
    });
});

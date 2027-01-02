import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    env: {} as Record<string, string | undefined>,
    acquire: vi.fn(),
    run: vi.fn(),
}));

vi.mock("@/env", () => ({ env: mocks.env }));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: () => true }));
vi.mock("@/(shared)/lib/launch-notice-delivery", () => ({
    runLaunchNotice: (...args: unknown[]) => mocks.run(...args),
}));
vi.mock("@/(shared)/repositories/waitlist-launch-notice.repository", () => ({
    waitlistLaunchNoticeRepository: {
        acquire: (...args: unknown[]) => mocks.acquire(...args),
    },
}));

const { GET } = await import(
    "@/app/(routes)/cron/waitlist-launch-notice/route"
);

const SECRET = "cron-secret-for-tests";

const call = async (authorization?: string) => {
    const response = await GET(
        new Request("http://localhost:3002/cron/waitlist-launch-notice", {
            headers: authorization ? { authorization } : {},
        })
    );
    return { status: response.status, body: await response.json() };
};

beforeEach(() => {
    vi.resetAllMocks();
    Object.assign(mocks.env, {
        CRON_SECRET: SECRET,
        NEXT_PUBLIC_WEB_URL: "https://web.example.com",
        NEXT_PUBLIC_APP_URL: "https://app.example.com",
    });
});

describe("GET /cron/waitlist-launch-notice", () => {
    it("answers 503 without a secret configured", async () => {
        mocks.env.CRON_SECRET = "";

        await expect(call()).resolves.toEqual({
            status: 503,
            body: { error: { code: "CRON_NOT_CONFIGURED" } },
        });
    });

    it("answers 401 to the wrong secret", async () => {
        await expect(call("Bearer nope")).resolves.toEqual({
            status: 401,
            body: { error: { code: "CRON_UNAUTHORIZED" } },
        });
        expect(mocks.acquire).not.toHaveBeenCalled();
    });

    it("does nothing without a send under way", async () => {
        mocks.acquire.mockResolvedValue(null);

        await expect(call(`Bearer ${SECRET}`)).resolves.toEqual({
            status: 200,
            body: { data: { active: false } },
        });
        expect(mocks.run).not.toHaveBeenCalled();
    });

    it("leases nothing when a send could not go out", async () => {
        mocks.env.NEXT_PUBLIC_WEB_URL = "";

        await call(`Bearer ${SECRET}`);

        expect(mocks.acquire).not.toHaveBeenCalled();
    });

    it("runs the batch and answers its summary", async () => {
        mocks.acquire.mockResolvedValue({ leaseId: "l" });
        mocks.run.mockResolvedValue({ sent: 2, failed: 0, pausedBy: null });

        await expect(call(`Bearer ${SECRET}`)).resolves.toEqual({
            status: 200,
            body: {
                data: { active: true, sent: 2, failed: 0, pausedBy: null },
            },
        });
    });
});

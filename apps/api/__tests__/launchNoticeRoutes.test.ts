/** biome-ignore-all lint/style/noMagicNumbers: statuses and counts are the inputs and expectations under test. */

import { UserRoleLevel } from "@repo/auth/types";
import { AuditAction, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    env: {} as Record<string, string | undefined>,
    emailEnabled: vi.fn(),
    sendEmail: vi.fn(),
    renderEmail: vi.fn(),
    actor: vi.fn(),
    profile: vi.fn(),
    summary: vi.fn(),
    handled: vi.fn(),
    purgeEntries: vi.fn(),
    purgeJobs: vi.fn(),
    find: vi.fn(),
    start: vi.fn(),
    startDeletion: vi.fn(),
    finishDeletion: vi.fn(),
    audit: vi.fn(),
    runNotice: vi.fn(),
    after: vi.fn(),
}));

vi.mock("@/env", () => ({ env: mocks.env }));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("@repo/email", () => ({
    isEmailEnabled: () => mocks.emailEnabled(),
    sendEmail: (...args: unknown[]) => mocks.sendEmail(...args),
    renderEmail: (...args: unknown[]) => mocks.renderEmail(...args),
}));
vi.mock("@repo/email/enabled", () => ({
    isEmailEnabled: () => mocks.emailEnabled(),
}));
vi.mock("@repo/email/templates/waitlist-launch", () => ({
    waitlistLaunchEmail: { id: "waitlist-launch" },
}));
vi.mock("@repo/email/templates/waitlist-confirmation", () => ({
    waitlistConfirmationEmail: { id: "waitlist-confirmation" },
}));
vi.mock("@/(shared)/lib/email-delivery-issues", () => ({
    readEmailDeliveryIssues: vi.fn(),
}));
vi.mock("@/(shared)/lib/launch-notice-delivery", async (original) => ({
    ...(await original<
        typeof import("@/(shared)/lib/launch-notice-delivery")
    >()),
    runLaunchNotice: (...args: unknown[]) => mocks.runNotice(...args),
}));
vi.mock("@/(shared)/lib/jobs/queue", () => ({ jobQueue: {} }));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: (...args: unknown[]) => mocks.audit(...args),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => mocks.actor(...args),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) => mocks.profile(...args),
        findById: (...args: unknown[]) => mocks.profile(...args),
        touchLastAccess: vi.fn(),
    },
}));
vi.mock("@/(shared)/repositories/job.repository", () => ({
    jobRepository: {
        purgeByType: (...args: unknown[]) => mocks.purgeJobs(...args),
    },
}));
vi.mock("@/(shared)/repositories/waitlist-entry.repository", () => ({
    waitlistEntryRepository: {
        summary: () => mocks.summary(),
        countLaunchNoticeHandled: () => mocks.handled(),
        purgeEntries: () => mocks.purgeEntries(),
    },
}));
vi.mock("@/(shared)/repositories/waitlist-launch-notice.repository", () => ({
    waitlistLaunchNoticeRepository: {
        find: () => mocks.find(),
        start: (...args: unknown[]) => mocks.start(...args),
        startDeletion: (...args: unknown[]) => mocks.startDeletion(...args),
        finishDeletion: (...args: unknown[]) => mocks.finishDeletion(...args),
    },
}));

const { POST: start } = await import(
    "@/app/(routes)/waitlist/launch-notice/route"
);
const { GET: preview } = await import(
    "@/app/(routes)/waitlist/launch-notice/preview/route"
);
const { POST: sendTest } = await import(
    "@/app/(routes)/waitlist/launch-notice/test/route"
);
const { DELETE: deleteAll } = await import("@/app/(routes)/waitlist/route");

const ADMIN = {
    uid: "admin-1",
    email: "admin@example.com",
};

function request(
    method: string,
    path = "/waitlist",
    body?: unknown,
    headers: Record<string, string> = {}
): NextRequest {
    return {
        method,
        url: `http://localhost:3002${path}`,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: ADMIN.uid,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: ADMIN.uid,
            ...headers,
        }),
        text: async () => JSON.stringify(body ?? {}),
        json: async () => body,
    } as unknown as NextRequest;
}

const answer = async (response: Response) => ({
    status: response.status,
    body: response.status === 204 ? null : await response.json(),
});
const refusal = (status: number, code: string) => ({
    status,
    body: { error: { code } },
});

const writes = [
    ["start", () => start(request("POST"))],
    ["test", () => sendTest(request("POST", "/waitlist", { locale: "en" }))],
    ["delete", () => deleteAll(request("DELETE"))],
] as const;

beforeEach(() => {
    vi.resetAllMocks();
    Object.assign(mocks.env, {
        NEXT_PUBLIC_WEB_URL: "https://web.example.com",
        NEXT_PUBLIC_APP_URL: "https://app.example.com",
        CRON_SECRET: "secret",
    });
    mocks.emailEnabled.mockReturnValue(true);
    mocks.actor.mockResolvedValue(ADMIN);
    mocks.profile.mockResolvedValue({
        id: "p1",
        reference_id: ADMIN.uid,
        type: UserType.ADMIN,
    });
    mocks.summary.mockResolvedValue({ total: 3, last7Days: 0 });
    mocks.handled.mockResolvedValue(0);
    mocks.find.mockResolvedValue(null);
    mocks.start.mockResolvedValue({ leaseId: "l", cursor: null });
    mocks.startDeletion.mockResolvedValue(true);
    mocks.sendEmail.mockResolvedValue({ sent: true, id: "1" });
    mocks.renderEmail.mockResolvedValue({ subject: "s", html: "<p/>" });
});

describe("authorization", () => {
    it.each(writes)("refuses %s without a credential", async (_name, call) => {
        mocks.actor.mockResolvedValue(null);

        await expect(answer(await call())).resolves.toEqual(
            refusal(401, "AUTH_INVALID_TOKEN")
        );
    });

    it.each(writes)("refuses %s to a common user", async (_name, call) => {
        mocks.profile.mockResolvedValue({
            id: "p2",
            reference_id: ADMIN.uid,
            type: UserType.COMMON,
        });

        await expect(answer(await call())).resolves.toEqual(
            refusal(403, "ADMIN_FORBIDDEN")
        );
        expect(mocks.start).not.toHaveBeenCalled();
        expect(mocks.purgeEntries).not.toHaveBeenCalled();
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    const acting = {
        [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
        [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: "common-1",
    };

    it.each([
        ["start", () => start(request("POST", "/waitlist", {}, acting))],
        [
            "test",
            () =>
                sendTest(
                    request("POST", "/waitlist", { locale: "en" }, acting)
                ),
        ],
        ["delete", () => deleteAll(request("DELETE", "/waitlist", {}, acting))],
    ])("refuses %s while acting as another user", async (_name, call) => {
        mocks.profile.mockImplementation(async (id: string) => ({
            id,
            reference_id: id,
            type: id === ADMIN.uid ? UserType.ADMIN : UserType.COMMON,
        }));

        await expect(answer(await call())).resolves.toEqual(
            refusal(403, "AUTH_REQUEST_IMPERSONATION_READ_ONLY")
        );
        expect(mocks.start).not.toHaveBeenCalled();
        expect(mocks.startDeletion).not.toHaveBeenCalled();
        expect(mocks.purgeEntries).not.toHaveBeenCalled();
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    it.each([
        [401, "AUTH_INVALID_TOKEN", () => mocks.actor.mockResolvedValue(null)],
        [
            403,
            "ADMIN_FORBIDDEN",
            () =>
                mocks.profile.mockResolvedValue({
                    id: "p2",
                    reference_id: ADMIN.uid,
                    type: UserType.COMMON,
                }),
        ],
    ])("answers %s %s to the preview", async (status, code, arrange) => {
        arrange();

        await expect(
            answer(
                await preview(
                    request("GET", "/waitlist/launch-notice/preview?locale=en")
                )
            )
        ).resolves.toEqual(refusal(status, code));
        expect(mocks.renderEmail).not.toHaveBeenCalled();
    });
});

describe("POST /waitlist/launch-notice", () => {
    it("starts once, records it and sends after answering", async () => {
        await expect(answer(await start(request("POST")))).resolves.toEqual({
            status: 200,
            body: { data: { started: true } },
        });
        expect(mocks.audit).toHaveBeenCalledTimes(1);
        expect(mocks.audit.mock.calls[0]?.[0]).toMatchObject({
            action: AuditAction.WAITLIST_LAUNCH_NOTICE_START,
            targetUserId: null,
            targetLabel: null,
        });
        expect(mocks.after).toHaveBeenCalledTimes(1);
    });

    it.each([
        [
            "EMAIL_NOT_CONFIGURED",
            503,
            () => mocks.emailEnabled.mockReturnValue(false),
        ],
        [
            "WAITLIST_LAUNCH_NOTICE_UNAVAILABLE",
            503,
            () => {
                mocks.env.CRON_SECRET = "";
            },
        ],
        [
            "WAITLIST_EMPTY",
            409,
            () => mocks.summary.mockResolvedValue({ total: 0 }),
        ],
        [
            "WAITLIST_LAUNCH_NOTICE_STARTED",
            409,
            () => mocks.start.mockResolvedValue(null),
        ],
    ])("answers %s", async (code, status, arrange) => {
        arrange();

        await expect(answer(await start(request("POST")))).resolves.toEqual(
            refusal(status, code)
        );
        expect(mocks.after).not.toHaveBeenCalled();
        expect(mocks.audit).not.toHaveBeenCalled();
    });
});

describe("GET /waitlist/launch-notice/preview", () => {
    const call = (locale: string) =>
        preview(
            request("GET", `/waitlist/launch-notice/preview?locale=${locale}`)
        );

    it("renders the email in the asked language", async () => {
        await expect(answer(await call("en"))).resolves.toEqual({
            status: 200,
            body: { data: { subject: "s", html: "<p/>" } },
        });
        expect(mocks.renderEmail.mock.calls[0]?.[0]).toMatchObject({
            locale: "en",
            data: { signUpUrl: "https://app.example.com/en/sign-up" },
        });
    });

    it("refuses an unknown language", async () => {
        await expect(answer(await call("fr"))).resolves.toEqual(
            refusal(400, "VALIDATION_FAILED")
        );
    });

    it("answers unavailable without the link addresses", async () => {
        mocks.env.NEXT_PUBLIC_WEB_URL = "";

        await expect(answer(await call("en"))).resolves.toEqual(
            refusal(503, "WAITLIST_LAUNCH_NOTICE_UNAVAILABLE")
        );
    });
});

describe("POST /waitlist/launch-notice/test", () => {
    const call = (body: unknown) =>
        sendTest(request("POST", "/waitlist/launch-notice/test", body));

    it("sends only to the caller, whatever the body says", async () => {
        await call({ locale: "es", to: "someone@example.com" });

        expect(mocks.sendEmail).toHaveBeenCalledTimes(1);
        expect(mocks.sendEmail.mock.calls[0]?.[0]).toMatchObject({
            to: ADMIN.email,
            locale: "es",
        });
        expect(mocks.audit).not.toHaveBeenCalled();
    });

    it("answers EMAIL_SEND_FAILED when the provider refuses", async () => {
        mocks.sendEmail.mockResolvedValue({
            sent: false,
            reason: "provider-error",
        });

        await expect(answer(await call({ locale: "en" }))).resolves.toEqual(
            refusal(503, "EMAIL_SEND_FAILED")
        );
    });
});

describe("DELETE /waitlist", () => {
    const call = () => deleteAll(request("DELETE"));
    const sending = {
        phase: "sending",
        sent: 1,
        failed: 0,
        leaseUntil: null,
        lastRunAt: null,
        pausedBy: null,
        deletedAt: null,
    };

    it("removes entries and confirmation jobs, and records it", async () => {
        await expect(answer(await call())).resolves.toEqual({
            status: 204,
            body: null,
        });
        expect(mocks.purgeEntries).toHaveBeenCalledTimes(1);
        expect(mocks.purgeJobs).toHaveBeenCalledWith("waitlistConfirmation");
        expect(mocks.finishDeletion).toHaveBeenCalledTimes(1);
        expect(mocks.audit.mock.calls[0]?.[0]).toMatchObject({
            action: AuditAction.WAITLIST_DELETE,
        });
    });

    it("refuses while someone is still owed the notice", async () => {
        mocks.find.mockResolvedValue(sending);
        mocks.handled.mockResolvedValue(1);

        await expect(answer(await call())).resolves.toEqual(
            refusal(409, "WAITLIST_LAUNCH_NOTICE_IN_PROGRESS")
        );
        expect(mocks.startDeletion).not.toHaveBeenCalled();
        expect(mocks.purgeEntries).not.toHaveBeenCalled();
    });

    it("refuses while a run holds the lease", async () => {
        mocks.startDeletion.mockResolvedValue(false);

        await expect(answer(await call())).resolves.toEqual(
            refusal(409, "WAITLIST_LAUNCH_NOTICE_IN_PROGRESS")
        );
        expect(mocks.purgeEntries).not.toHaveBeenCalled();
    });

    it("answers incomplete and leaves the removal open", async () => {
        mocks.purgeEntries.mockRejectedValue(new Error("boom"));

        await expect(answer(await call())).resolves.toEqual(
            refusal(503, "WAITLIST_DELETE_INCOMPLETE")
        );
        expect(mocks.finishDeletion).not.toHaveBeenCalled();
    });
});

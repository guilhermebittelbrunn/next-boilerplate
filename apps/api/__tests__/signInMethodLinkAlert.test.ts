import { AuditAction, type AuditEventDTO } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { afterMock, listPageMock, deliverMock, isEmailEnabledMock } = vi.hoisted(
    () => ({
        afterMock: vi.fn(),
        listPageMock: vi.fn(),
        deliverMock: vi.fn(),
        isEmailEnabledMock: vi.fn(),
    })
);

vi.mock("next/server", () => ({ after: afterMock }));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: isEmailEnabledMock }));
vi.mock("@/(shared)/repositories/audit-event.repository", () => ({
    auditEventRepository: { listPage: listPageMock },
}));
vi.mock("@/(shared)/lib/security-alerts", () => ({
    deliverSecurityAlert: deliverMock,
}));

const { isRepeatedLink, scheduleSignInMethodLinkedAlert } = await import(
    "@/(shared)/lib/sign-in-method-link-alert"
);

const event = (
    requestId: string,
    action = AuditAction.ACCOUNT_SIGN_IN_METHOD_LINK,
    provider = "google.com"
) => ({ requestId, action, changedFields: [provider] }) as AuditEventDTO;

const UNLINK = AuditAction.ACCOUNT_SIGN_IN_METHOD_UNLINK;

async function confirm(requestId: string | null) {
    scheduleSignInMethodLinkedAlert({
        uid: "uid-1",
        to: "owner@example.com",
        name: "Owner",
        profile: { id: "p1" } as never,
        providerId: "google.com",
        requestId,
    });
    await afterMock.mock.calls[0]?.[0]();
}

beforeEach(() => {
    vi.clearAllMocks();
    isEmailEnabledMock.mockReturnValue(true);
});

describe("isRepeatedLink", () => {
    it.each([
        ["the first confirmation", [event("own")], false],
        ["a repeat", [event("own"), event("before")], true],
        [
            "a link after an unlink",
            [event("own"), event("b", UNLINK), event("a")],
            false,
        ],
        [
            "another provider in between",
            [event("own"), event("b", UNLINK, "github.com"), event("a")],
            true,
        ],
        ["its own event missing", [event("other"), event("before")], false],
    ])("judges %s", (_case, events, expected) => {
        expect(isRepeatedLink(events, "google.com", "own")).toBe(expected);
    });

    it("lets only the oldest of two parallel confirmations through", () => {
        const trail = [event("second"), event("first")];

        expect(isRepeatedLink(trail, "google.com", "first")).toBe(false);
        expect(isRepeatedLink(trail, "google.com", "second")).toBe(true);
    });
});

describe("scheduleSignInMethodLinkedAlert", () => {
    it("sends for a new link", async () => {
        listPageMock.mockResolvedValue({ items: [event("own")] });

        await confirm("own");

        expect(listPageMock).toHaveBeenCalledWith(
            { userId: "p1" },
            { limit: 50, cursorId: null }
        );
        expect(deliverMock).toHaveBeenCalledWith(
            expect.objectContaining({
                event: {
                    kind: "signInMethodLinked",
                    providerId: "google.com",
                },
            })
        );
    });

    it("stays quiet for a repeated one", async () => {
        listPageMock.mockResolvedValue({
            items: [event("own"), event("before")],
        });

        await confirm("own");

        expect(deliverMock).not.toHaveBeenCalled();
    });

    it("sends when the trail cannot be read", async () => {
        listPageMock.mockRejectedValue(new Error("no index"));

        await confirm("own");

        expect(deliverMock).toHaveBeenCalledTimes(1);
    });

    it("schedules nothing with email off", () => {
        isEmailEnabledMock.mockReturnValue(false);

        scheduleSignInMethodLinkedAlert({
            uid: "uid-1",
            to: "owner@example.com",
            name: null,
            profile: { id: "p1" } as never,
            providerId: "google.com",
            requestId: "own",
        });

        expect(afterMock).not.toHaveBeenCalled();
    });
});

import { type UserDTO, UserType } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { sources, emptyRepository } = vi.hoisted(() => ({
    sources: [] as { key: string; source: Record<string, unknown> }[],
    /** Every method resolves to an empty page unless the test says otherwise. */
    emptyRepository: (methods: Record<string, unknown> = {}) =>
        new Proxy(methods, {
            get: (target, name: string) =>
                target[name] ??
                (() => Promise.resolve({ items: [], truncated: false })),
        }),
}));

vi.mock("@/(shared)/repositories/email-delivery-issue.repository", () => ({
    emailDeliveryIssueRepository: emptyRepository(),
}));
vi.mock("@/(shared)/lib/organization-records", () => ({
    registeredRecordSources: () => sources,
}));
vi.mock("@/(shared)/lib/storage", () => ({
    isStorageConfigured: () => false,
}));
vi.mock("@/(shared)/lib/billing", () => ({
    cancelSubscriptionForErasure: vi.fn(),
}));
vi.mock("@/(shared)/lib/user-merge", () => ({
    getMergedUserByFirestoreDocId: () => Promise.resolve({ id: "person" }),
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ deleteUser: vi.fn() }),
    revokeUserSessions: vi.fn(),
}));
vi.mock("@repo/payments", () => ({ getStripe: () => null }));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent: vi.fn() }));
vi.mock("@/(shared)/repositories/organization.repository", () => ({
    organizationRepository: emptyRepository({
        listOwnedBy: () =>
            Promise.resolve([{ id: "home" }, { id: "handed-over" }]),
    }),
}));
vi.mock("@/(shared)/repositories/ai-usage.repository", () => ({
    aiUsageRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/audit-event.repository", () => ({
    auditEventRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/email-unsubscribe-token.repository", () => ({
    emailUnsubscribeTokenRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/email-verification-code.repository", () => ({
    emailVerificationCodeRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/entity.repository", () => ({
    entityRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/feedback.repository", () => ({
    feedbackRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/job.repository", () => ({
    jobRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/notification.repository", () => ({
    notificationRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/organization-invitation.repository", () => ({
    organizationInvitationRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/user-invitation.repository", () => ({
    userInvitationRepository: { purgeByEmail: vi.fn().mockResolvedValue(0) },
}));
vi.mock("@/(shared)/repositories/organization-member.repository", () => ({
    organizationMemberRepository: emptyRepository({
        findByUserId: () => Promise.resolve(null),
    }),
}));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/(shared)/lib/withdrawals", () => ({
    completeWithdrawal: vi.fn(),
}));
vi.mock("@/(shared)/repositories/withdrawal.repository", () => ({
    withdrawalRepository: {
        listByUserId: () => Promise.resolve({ items: [], truncated: false }),
        listOpenByUserId: () => Promise.resolve([]),
        purgeAllByUserId: () => Promise.resolve(0),
    },
}));

vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: emptyRepository(),
}));
vi.mock("@/(shared)/repositories/auth-email-send.repository", () => ({
    authEmailSendRepository: emptyRepository(),
}));

vi.mock("@/(shared)/repositories/user-second-factor.repository", () => ({
    userSecondFactorRepository: emptyRepository(),
}));

import { runAccountErasure } from "@/(shared)/lib/account-erasure";
import {
    buildAccountDataExport,
    EXPORT_MAX_RECORDS,
} from "@/(shared)/lib/account-export";

const profile = {
    id: "person",
    reference_id: "uid",
    type: UserType.COMMON,
} as UserDTO;

const erase = (subject: UserDTO = profile) =>
    runAccountErasure({
        profile: subject,
        uid: "uid",
        email: null,
        accountEmail: "person@example.com",
        requestId: null,
    });

const purge = vi.fn();
const findAll = vi.fn();

beforeEach(() => {
    purge.mockReset().mockResolvedValue(2);
    findAll
        .mockReset()
        .mockResolvedValue({ items: [{ id: "one" }], truncated: true });
    sources.splice(0, sources.length, {
        key: "products",
        source: { purgeByOrganization: purge, findAllByUserId: findAll },
    });
});

describe("account erasure of registered records", () => {
    it("purges each owned organization and no other", async () => {
        const report = await erase();

        expect(purge.mock.calls).toEqual([["home"], ["handed-over"]]);
        expect(report).toContainEqual({
            step: "products",
            status: "done",
            count: 4,
        });
    });

    it("keeps going after a source fails", async () => {
        sources.unshift({
            key: "broken",
            source: {
                purgeByOrganization: () => Promise.reject(new Error("boom")),
            },
        });

        const report = await erase();

        expect(report).toContainEqual({
            step: "broken",
            status: "failed",
            reason: "Error",
        });
        expect(purge).toHaveBeenCalledTimes(2);
    });

    it("skips the step when billing refuses", async () => {
        const report = await erase({
            ...profile,
            subscription: { subscriptionId: "sub", status: "active" },
        } as UserDTO);

        expect(purge).not.toHaveBeenCalled();
        expect(report).toContainEqual({
            step: "products",
            status: "skipped",
            reason: "billing-failed",
        });
    });
});

describe("account export of registered records", () => {
    it("carries the collection and propagates truncation", async () => {
        const file = await buildAccountDataExport(profile);

        expect(findAll).toHaveBeenCalledWith("person", EXPORT_MAX_RECORDS);
        expect(file.records).toEqual({
            entities: [],
            products: [{ id: "one" }],
            truncated: true,
        });
    });
});

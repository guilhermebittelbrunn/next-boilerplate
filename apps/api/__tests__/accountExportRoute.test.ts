import { UserRoleLevel } from "@repo/auth/types";
import type { AccountDataExportDTO } from "@repo/sdk/src/types";
import { AuditAction, AuditTargetType, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    mergedUserMock,
    findAllByUserIdMock,
    findAllByInvolvedUserIdMock,
    isStorageConfiguredMock,
    listObjectPathsMock,
    recordAuditEventMock,
    findAllSessionsByUidMock,
    findAllNotificationsMock,
    findAllFeedbackMock,
    findMembershipMock,
    listPurchasesMock,
    getCreditBalanceMock,
    listCreditEntriesMock,
} = vi.hoisted(() => ({
    listPurchasesMock: vi.fn(),
    getCreditBalanceMock: vi.fn(),
    listCreditEntriesMock: vi.fn(),
    findMembershipMock: vi.fn(),
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    mergedUserMock: vi.fn(),
    findAllByUserIdMock: vi.fn(),
    findAllByInvolvedUserIdMock: vi.fn(),
    isStorageConfiguredMock: vi.fn(),
    listObjectPathsMock: vi.fn(),
    recordAuditEventMock: vi.fn(),
    findAllSessionsByUidMock: vi.fn(),
    findAllNotificationsMock: vi.fn(),
    findAllFeedbackMock: vi.fn(),
}));

const { issueOfMock } = vi.hoisted(() => ({ issueOfMock: vi.fn() }));

vi.mock("@/(shared)/lib/email-delivery-issues", () => ({
    readEmailDeliveryIssues: () =>
        Promise.resolve({ issueOf: () => issueOfMock() }),
}));

vi.mock("@/(shared)/lib/organization-records", () => ({
    registeredRecordSources: () => [],
}));

vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        touchLastAccess: vi.fn(),
    },
}));

vi.mock("@/(shared)/lib/user-merge", () => ({
    getMergedUserByFirestoreDocId: (...args: unknown[]) =>
        mergedUserMock(...args),
}));

vi.mock("@/(shared)/repositories/entity.repository", () => ({
    entityRepository: {
        findAllByUserId: (...args: unknown[]) => findAllByUserIdMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/audit-event.repository", () => ({
    auditEventRepository: {
        findAllByInvolvedUserId: (...args: unknown[]) =>
            findAllByInvolvedUserIdMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: {
        findAllByUid: (...args: unknown[]) => findAllSessionsByUidMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/feedback.repository", () => ({
    feedbackRepository: {
        findAllByUserId: (...args: unknown[]) => findAllFeedbackMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/notification.repository", () => ({
    notificationRepository: {
        findAllByUserId: (...args: unknown[]) =>
            findAllNotificationsMock(...args),
    },
}));

const { listWithdrawalsMock } = vi.hoisted(() => ({
    listWithdrawalsMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/(shared)/repositories/withdrawal.repository", () => ({
    withdrawalRepository: {
        listByUserId: (...args: unknown[]) => listWithdrawalsMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: {
        listByUserId: (...args: unknown[]) => listPurchasesMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: {
        getBalance: (...args: unknown[]) => getCreditBalanceMock(...args),
        listByUserId: (...args: unknown[]) => listCreditEntriesMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/organization-member.repository", () => ({
    organizationMemberRepository: {
        findByUserId: (...args: unknown[]) => findMembershipMock(...args),
    },
}));

vi.mock("@/(shared)/lib/storage", () => ({
    isStorageConfigured: () => isStorageConfiguredMock(),
    isStorageObjectPath: () => true,
    signReadUrl: vi.fn(),
    ownerPrefix: (ownerId: string) => `uploads/${ownerId}/`,
    listObjectPaths: (...args: unknown[]) => listObjectPathsMock(...args),
}));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: (...args: unknown[]) => recordAuditEventMock(...args),
    recordImpersonationSession: vi.fn(),
}));

const { GET: exportData } = await import("@/app/(routes)/account/export/route");
const { EXPORT_MAX_RECORDS } = await import("@/(shared)/lib/account-export");

const OWNER_UID = "common-9";
const OWNER_EMAIL = "owner@example.com";
const ADMIN_UID = "admin-1";
const OWNER_PROFILE = {
    id: "profile-1",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};
const ADMIN_PROFILE = {
    id: "admin-profile",
    reference_id: ADMIN_UID,
    type: UserType.ADMIN,
};

function mergedAccount(overrides: Record<string, unknown> = {}) {
    return {
        id: "profile-1",
        uid: OWNER_UID,
        type: UserType.COMMON,
        reference_id: OWNER_UID,
        email: OWNER_EMAIL,
        displayName: "Owner",
        phone: "+55 51 99999-0000",
        avatar: "uploads/profile-1/a1b2.jpg",
        preferences: { theme: "dark", locale: "en" },
        lastAccessAt: "2026-09-23T19:58:00.000Z",
        createdAt: "2026-05-02T10:00:00.000Z",
        ...overrides,
    };
}

function auditRow(overrides: Record<string, unknown> = {}) {
    return {
        id: "evt-1",
        action: AuditAction.ACCOUNT_PASSWORD_CHANGE,
        actorUserId: "profile-1",
        actorUid: OWNER_UID,
        actorLabel: OWNER_EMAIL,
        onBehalfOfUserId: null,
        targetType: AuditTargetType.ACCOUNT,
        targetUserId: "profile-1",
        targetLabel: OWNER_EMAIL,
        changedFields: [],
        involvedUserIds: ["profile-1"],
        requestId: "req-7",
        windowEndsAt: null,
        createdAt: "2026-09-20T12:00:00.000Z",
        updatedAt: "2026-09-20T12:00:00.000Z",
        deletedAt: null,
        ...overrides,
    };
}

function request(headers?: Record<string, string>) {
    return {
        method: "GET",
        url: "http://localhost:3002/account/export",
        headers: new Headers(
            headers ?? {
                [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
                [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
                [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
                [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
            }
        ),
    } as unknown as NextRequest;
}

function impersonatedRequest() {
    return request({
        [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
        [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
        [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
        [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
    });
}

async function payloadOf(response: Response): Promise<AccountDataExportDTO> {
    const body = (await response.json()) as { data: AccountDataExportDTO };
    return body.data;
}

async function codeOf(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

beforeEach(() => {
    listWithdrawalsMock.mockResolvedValue({ items: [], truncated: false });
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        mergedUserMock,
        findAllByUserIdMock,
        findAllByInvolvedUserIdMock,
        isStorageConfiguredMock,
        listObjectPathsMock,
        recordAuditEventMock,
        findAllSessionsByUidMock,
        findAllNotificationsMock,
        findMembershipMock,
        listPurchasesMock,
        getCreditBalanceMock,
        listCreditEntriesMock,
    ]) {
        mock.mockReset();
    }
    listPurchasesMock.mockResolvedValue({ items: [], truncated: false });
    getCreditBalanceMock.mockResolvedValue(0);
    listCreditEntriesMock.mockResolvedValue({ items: [], truncated: false });
    findMembershipMock.mockResolvedValue(null);
    resolveApiActorMock.mockResolvedValue({
        uid: OWNER_UID,
        email: OWNER_EMAIL,
    });
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(uid === ADMIN_UID ? ADMIN_PROFILE : OWNER_PROFILE)
    );
    mergedUserMock.mockResolvedValue(mergedAccount());
    findAllByUserIdMock.mockResolvedValue({ items: [], truncated: false });
    findAllByInvolvedUserIdMock.mockResolvedValue({
        items: [],
        truncated: false,
    });
    isStorageConfiguredMock.mockReturnValue(false);
    recordAuditEventMock.mockResolvedValue(undefined);
    findAllSessionsByUidMock.mockResolvedValue({ items: [], truncated: false });
    findAllNotificationsMock.mockResolvedValue({ items: [], truncated: false });
    findAllFeedbackMock.mockResolvedValue({ items: [], truncated: false });
});

describe("GET /account/export sign-up origin", () => {
    it("carries the origin stored on the profile", async () => {
        mergedUserMock.mockResolvedValue(
            mergedAccount({ signupOrigin: { source: "ads" } })
        );

        const { account } = await payloadOf(await exportData(request()));

        expect(account).toMatchObject({ signupOrigin: { source: "ads" } });
    });
});

describe("GET /account/export", () => {
    it("entrega o perfil do titular, com o último acesso dentro", async () => {
        const response = await exportData(request());
        const payload = await payloadOf(response);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(payload.subject).toEqual({
            profileId: "profile-1",
            uid: OWNER_UID,
        });
        expect(payload.account.email).toBe(OWNER_EMAIL);
        expect(payload.account.lastAccessAt).toBe("2026-09-23T19:58:00.000Z");
        expect(payload.format).toEqual({
            name: "account-data-export",
            version: 1,
        });
    });

    it("leva a situação de entrega só quando há marca", async () => {
        const issue = { reason: "bounced", reportedAt: "2026-12-28" };
        issueOfMock.mockReturnValue(issue);
        const marked = await payloadOf(await exportData(request()));
        issueOfMock.mockReturnValue(undefined);
        const clean = await payloadOf(await exportData(request()));

        expect(marked.emailDeliveryIssue).toEqual(issue);
        expect(clean).not.toHaveProperty("emailDeliveryIssue");
    });

    it("leva o estado da assinatura e o cliente Stripe do titular", async () => {
        const subscription = {
            subscriptionId: "sub_qa",
            status: "active",
            priceId: "price_pro",
            productId: "prod_pro",
            unitAmount: 2900,
            currency: "brl",
            interval: "month",
            intervalCount: 1,
            currentPeriodEnd: "2026-10-24T12:00:00.000Z",
            cancelAtPeriodEnd: false,
            lastEventAt: "2026-09-24T12:00:00.000Z",
        };
        mergedUserMock.mockResolvedValue(
            mergedAccount({ stripeCustomerId: "cus_qa", subscription })
        );

        const payload = await payloadOf(await exportData(request()));

        expect(payload.account.stripeCustomerId).toBe("cus_qa");
        expect(payload.account.subscription).toEqual(subscription);
    });

    it("escreve null na assinatura e no cliente de quem nunca assinou", async () => {
        const payload = await payloadOf(await exportData(request()));

        expect(payload.account.stripeCustomerId).toBeNull();
        expect(payload.account.subscription).toBeNull();
        expect("subscription" in payload.account).toBe(true);
    });

    it("leva os recursos do plano gravados no perfil", async () => {
        const entitlements = {
            features: ["advanced-reports"],
            lastEventAt: "2026-09-24T12:00:00.000Z",
        };
        mergedUserMock.mockResolvedValue(mergedAccount({ entitlements }));

        const payload = await payloadOf(await exportData(request()));

        expect(payload.account.entitlements).toEqual(entitlements);
    });

    it("escreve null nos recursos de quem nunca recebeu um, e deixa o planAccess fora", async () => {
        const payload = await payloadOf(await exportData(request()));

        expect(payload.account.entitlements).toBeNull();
        expect("entitlements" in payload.account).toBe(true);
        expect("planAccess" in payload.account).toBe(false);
    });

    it("leva o pagamento assíncrono gravado no perfil", async () => {
        const checkoutPayment = {
            sessionId: "cs_qa",
            mode: "subscription",
            status: "pending",
            subscriptionId: "sub_qa",
            expiresAt: "2026-10-01T12:00:00.000Z",
            lastEventAt: "2026-09-24T12:00:00.000Z",
        };
        mergedUserMock.mockResolvedValue(mergedAccount({ checkoutPayment }));

        const payload = await payloadOf(await exportData(request()));

        expect(payload.account.checkoutPayment).toEqual(checkoutPayment);
    });

    it("escreve null no pagamento assíncrono de quem nunca teve um", async () => {
        const payload = await payloadOf(await exportData(request()));

        expect(payload.account.checkoutPayment).toBeNull();
        expect("checkoutPayment" in payload.account).toBe(true);
    });

    it("deixa a URL assinada do avatar fora do arquivo", async () => {
        mergedUserMock.mockResolvedValue(
            mergedAccount({ avatarUrl: "https://signed.example/a1b2.jpg" })
        );

        const payload = await payloadOf(await exportData(request()));

        expect(payload.account.avatar).toBe("uploads/profile-1/a1b2.jpg");
        expect(JSON.stringify(payload)).not.toContain("signed.example");
        expect("avatarUrl" in payload.account).toBe(false);
    });

    it("leva as entidades do titular, inclusive a soft-deletada", async () => {
        findAllByUserIdMock.mockResolvedValue({
            items: [
                { id: "e1", name: "Alfa", deletedAt: null },
                { id: "e2", name: "Beta", deletedAt: "2026-09-01T00:00:00Z" },
            ],
            truncated: false,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(payload.records.entities).toHaveLength(2);
        expect(findAllByUserIdMock).toHaveBeenCalledWith(
            "profile-1",
            EXPORT_MAX_RECORDS
        );
    });

    it("leva a organização atual e o papel, sem o que é interno ao vínculo", async () => {
        findMembershipMock.mockResolvedValue({
            id: "profile-1",
            organizationId: "org-1",
            userId: "profile-1",
            role: "member",
            joinedAt: "2026-10-01T00:00:00.000Z",
            legacyClaimPending: false,
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:00.000Z",
            deletedAt: null,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(findMembershipMock).toHaveBeenCalledWith("profile-1");
        expect(payload.membership).toEqual({
            organizationId: "org-1",
            role: "member",
            joinedAt: "2026-10-01T00:00:00.000Z",
        });
    });

    it("escreve null no vínculo de quem ainda não tem organização", async () => {
        const payload = await payloadOf(await exportData(request()));

        expect(payload.membership).toBeNull();
    });

    it("avisa que truncou em vez de devolver metade em silêncio", async () => {
        findAllByUserIdMock.mockResolvedValue({
            items: [{ id: "e1" }],
            truncated: true,
        });
        findAllByInvolvedUserIdMock.mockResolvedValue({
            items: [auditRow()],
            truncated: true,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(payload.records.truncated).toBe(true);
        expect(payload.auditEvents.truncated).toBe(true);
    });

    it("entrega o evento de trilha sem o e-mail do operador que agiu", async () => {
        findAllByInvolvedUserIdMock.mockResolvedValue({
            items: [
                auditRow({
                    action: AuditAction.USER_UPDATE,
                    actorUserId: "admin-profile",
                    actorLabel: "admin@example.com",
                    involvedUserIds: ["admin-profile", "profile-1"],
                }),
            ],
            truncated: false,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(payload.auditEvents.items[0]).toEqual({
            action: AuditAction.USER_UPDATE,
            actorRole: "operator",
            createdAt: "2026-09-20T12:00:00.000Z",
            requestId: "req-7",
        });
        expect(JSON.stringify(payload)).not.toContain("admin@example.com");
    });

    it("marca como self o evento que o próprio titular produziu", async () => {
        findAllByInvolvedUserIdMock.mockResolvedValue({
            items: [auditRow()],
            truncated: false,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(payload.auditEvents.items[0].actorRole).toBe("self");
    });

    it("lista os objetos do titular quando há bucket configurado", async () => {
        isStorageConfiguredMock.mockReturnValue(true);
        listObjectPathsMock.mockResolvedValue(["uploads/profile-1/a1b2.jpg"]);

        const payload = await payloadOf(await exportData(request()));

        expect(listObjectPathsMock).toHaveBeenCalledWith("uploads/profile-1/");
        expect(payload.storageObjects).toEqual([
            { path: "uploads/profile-1/a1b2.jpg" },
        ]);
    });

    it("degrada a lista de objetos para vazia sem bucket, sem falhar o export", async () => {
        const payload = await payloadOf(await exportData(request()));

        expect(payload.storageObjects).toEqual([]);
        expect(listObjectPathsMock).not.toHaveBeenCalled();
    });

    it("perde a seção de objetos, e só ela, quando a listagem do bucket falha", async () => {
        isStorageConfiguredMock.mockReturnValue(true);
        listObjectPathsMock.mockRejectedValue(new Error("bucket unreachable"));

        const response = await exportData(request());
        const payload = await payloadOf(response);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(payload.storageObjects).toEqual([]);
        expect(payload.subject).toEqual({
            profileId: "profile-1",
            uid: OWNER_UID,
        });
        expect(recordAuditEventMock).toHaveBeenCalledTimes(1);
    });

    it("recusa o export quando um admin está personificando", async () => {
        resolveApiActorMock.mockResolvedValue({
            uid: ADMIN_UID,
            email: "admin@example.com",
        });

        const response = await exportData(impersonatedRequest());

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe(
            "ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN"
        );
        expect(mergedUserMock).not.toHaveBeenCalled();
        expect(recordAuditEventMock).not.toHaveBeenCalled();
    });

    it("leva as sessões do titular, encerradas inclusive, sem o uid nem o id interno", async () => {
        findAllSessionsByUidMock.mockResolvedValue({
            items: [
                {
                    id: `${OWNER_UID}_1790500000`,
                    uid: OWNER_UID,
                    sessionKey: "1790500000",
                    signedInAt: "2026-09-27T09:06:40.000Z",
                    lastSeenAt: "2026-09-29T11:45:00.000Z",
                    browser: "Safari",
                    os: "iOS",
                    deviceType: "mobile",
                    revokedAt: "2026-09-30T08:00:00.000Z",
                    revokedReason: "revoked",
                    othersRevokedBefore: null,
                    createdAt: "2026-09-27T09:06:40.000Z",
                    updatedAt: "2026-09-30T08:00:00.000Z",
                    deletedAt: null,
                },
            ],
            truncated: false,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(findAllSessionsByUidMock).toHaveBeenCalledWith(
            OWNER_UID,
            EXPORT_MAX_RECORDS
        );
        expect(payload.sessions).toEqual({
            items: [
                {
                    id: "1790500000",
                    browser: "Safari",
                    os: "iOS",
                    deviceType: "mobile",
                    signedInAt: "2026-09-27T09:06:40.000Z",
                    lastSeenAt: "2026-09-29T11:45:00.000Z",
                    revokedAt: "2026-09-30T08:00:00.000Z",
                },
            ],
            truncated: false,
        });
    });

    it("leva as notificações do titular, lidas ou não, com o aviso de corte", async () => {
        const notification = {
            id: "welcome_profile-1",
            userId: "profile-1",
            type: "welcome",
            params: {},
            readAt: null,
            expiresAt: "2027-01-18T12:00:00.000Z",
            createdAt: "2026-10-20T12:00:00.000Z",
            updatedAt: "2026-10-20T12:00:00.000Z",
            deletedAt: null,
        };
        findAllNotificationsMock.mockResolvedValue({
            items: [notification],
            truncated: true,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(findAllNotificationsMock).toHaveBeenCalledWith(
            "profile-1",
            EXPORT_MAX_RECORDS
        );
        expect(payload.notifications).toEqual({
            items: [notification],
            truncated: true,
        });
    });

    it("leva o feedback enviado pelo titular, com o aviso de corte", async () => {
        const sent = {
            id: "f1",
            userId: "profile-1",
            type: "problem",
            message: "broken",
            page: "/entities",
        };
        findAllFeedbackMock.mockResolvedValue({
            items: [sent],
            truncated: true,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(findAllFeedbackMock).toHaveBeenCalledWith(
            "profile-1",
            EXPORT_MAX_RECORDS
        );
        expect(payload.feedback).toEqual({ items: [sent], truncated: true });
    });

    it("registra a exportação na trilha", async () => {
        await exportData(request());

        expect(recordAuditEventMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: AuditAction.ACCOUNT_DATA_EXPORT,
                actorUserId: "profile-1",
                targetUserId: "profile-1",
            })
        );
    });

    it("responde com código traduzível, não com stack trace, quando a montagem falha", async () => {
        mergedUserMock.mockRejectedValue(new Error("firestore down"));

        const response = await exportData(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(await codeOf(response)).toBe("ACCOUNT_EXPORT_FAILED");
        expect(recordAuditEventMock).not.toHaveBeenCalled();
    });

    it("recusa quem não apresenta credencial", async () => {
        resolveApiActorMock.mockResolvedValue(null);

        const response = await exportData(request());

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(await codeOf(response)).toBe("AUTH_INVALID_TOKEN");
    });
});

describe("GET /account/export — admin sem personificação", () => {
    it("continua recusando o admin na própria conta", async () => {
        resolveApiActorMock.mockResolvedValue({
            uid: ADMIN_UID,
            email: "admin@example.com",
        });

        const response = await exportData(
            request({
                [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
                [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
                [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.ADMIN,
                [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: ADMIN_UID,
            })
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe("COMMON_PANEL_FORBIDDEN");
        expect(mergedUserMock).not.toHaveBeenCalled();
    });
});

describe("GET /account/export — compras avulsas", () => {
    const purchase = {
        id: "cs_1",
        priceId: "price_life",
        productId: "prod_life",
        productName: "Lifetime",
        amountTotal: 29_900,
        currency: "brl",
        status: "paid",
        createdAt: "2026-11-29T10:00:00.000Z",
        paidAt: "2026-11-29T10:00:00.000Z",
        refundedAt: null,
    };

    it("sem compra, o arquivo tem exatamente as seções de antes", async () => {
        const payload = await payloadOf(await exportData(request()));

        expect(Object.keys(payload).sort()).toEqual(
            [
                "account",
                "auditEvents",
                "feedback",
                "format",
                "generatedAt",
                "membership",
                "notifications",
                "records",
                "sessions",
                "storageObjects",
                "subject",
            ].sort()
        );
        expect(payload.account).not.toHaveProperty("purchaseAccess");
    });

    it("leva as compras do titular e o resumo do acesso comprado", async () => {
        const purchaseAccess = {
            features: ["reports"],
            productIds: ["prod_life"],
            updatedAt: "2026-11-29T10:00:00.000Z",
        };
        mergedUserMock.mockResolvedValue(mergedAccount({ purchaseAccess }));
        listPurchasesMock.mockResolvedValue({
            items: [purchase],
            truncated: false,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(listPurchasesMock).toHaveBeenCalledWith(
            "profile-1",
            EXPORT_MAX_RECORDS
        );
        expect(payload.purchases).toEqual({
            items: [purchase],
            truncated: false,
        });
        expect(payload.account.purchaseAccess).toEqual(purchaseAccess);
    });

    it("leva saldo e extrato de créditos de quem já movimentou créditos", async () => {
        const entry = {
            id: "purchase_cs_1",
            kind: "purchase",
            amount: 100,
            balanceAfter: 100,
            reason: null,
            purchaseId: "cs_1",
            createdAt: "2026-12-17T10:00:00.000Z",
        };
        getCreditBalanceMock.mockResolvedValue(CREDIT_BALANCE);
        listCreditEntriesMock.mockResolvedValue({
            items: [entry],
            truncated: false,
        });

        const payload = await payloadOf(await exportData(request()));

        expect(listCreditEntriesMock).toHaveBeenCalledWith(
            "profile-1",
            EXPORT_MAX_RECORDS
        );
        expect(payload.credits).toEqual({
            balance: CREDIT_BALANCE,
            entries: { items: [entry], truncated: false },
        });
    });
});

const CREDIT_BALANCE = 100;

describe("GET /account/export — conta que não confirmou o e-mail", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("entrega o arquivo mesmo com o envio de e-mail ligado", async () => {
        vi.stubEnv("RESEND_FROM", "qa@example.com");
        vi.stubEnv("RESEND_TOKEN", "re_placeholder");
        resolveApiActorMock.mockResolvedValue({
            uid: OWNER_UID,
            email: OWNER_EMAIL,
            emailVerified: false,
        });

        const response = await exportData(request());
        const payload = await payloadOf(response);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(payload.subject).toEqual({
            profileId: "profile-1",
            uid: OWNER_UID,
        });
    });
});

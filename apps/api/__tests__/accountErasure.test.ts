import { UserType } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    isStorageConfiguredMock,
    deleteObjectsByPrefixMock,
    purgeEntitiesByOrganizationMock,
    purgeUnscopedEntitiesMock,
    listOwnedByMock,
    purgeOrganizationMock,
    findMembershipMock,
    removeMembershipMock,
    purgeMembershipsMock,
    purgeInvitationsByOrganizationMock,
    purgeInvitationsByEmailMock,
    clearInviterEmailMock,
    anonymizeUserLabelsMock,
    purgeSessionsMock,
    purgeNotificationsMock,
    purgeFeedbackMock,
    purgeProfileMock,
    revokeUserSessionsMock,
    deleteUserMock,
    logEventMock,
    getStripeMock,
    cancelSubscriptionMock,
    purgeVerificationCodeMock,
    purgeSecondFactorMock,
    purgeEmailSendMock,
    purgePurchasesMock,
    purgeCreditsMock,
    purgeUnsubscribeTokensMock,
    purgeAiUsageMock,
} = vi.hoisted(() => ({
    purgeAiUsageMock: vi.fn(),
    purgeUnsubscribeTokensMock: vi.fn(),
    purgePurchasesMock: vi.fn(),
    purgeCreditsMock: vi.fn(),
    isStorageConfiguredMock: vi.fn(),
    deleteObjectsByPrefixMock: vi.fn(),
    purgeEntitiesByOrganizationMock: vi.fn(),
    purgeUnscopedEntitiesMock: vi.fn(),
    listOwnedByMock: vi.fn(),
    purgeOrganizationMock: vi.fn(),
    findMembershipMock: vi.fn(),
    removeMembershipMock: vi.fn(),
    purgeMembershipsMock: vi.fn(),
    purgeInvitationsByOrganizationMock: vi.fn(),
    purgeInvitationsByEmailMock: vi.fn(),
    clearInviterEmailMock: vi.fn(),
    anonymizeUserLabelsMock: vi.fn(),
    purgeSessionsMock: vi.fn(),
    purgeNotificationsMock: vi.fn(),
    purgeFeedbackMock: vi.fn(),
    purgeProfileMock: vi.fn(),
    revokeUserSessionsMock: vi.fn(),
    deleteUserMock: vi.fn(),
    logEventMock: vi.fn(),
    getStripeMock: vi.fn(),
    cancelSubscriptionMock: vi.fn(),
    purgeVerificationCodeMock: vi.fn(),
    purgeSecondFactorMock: vi.fn(),
    purgeEmailSendMock: vi.fn(),
}));

/** Records the order the orchestrator touched each collaborator in. */
const calls: string[] = [];

vi.mock("@/(shared)/lib/organization-records", () => ({
    registeredRecordSources: () => [],
}));

vi.mock("@/(shared)/lib/storage", () => ({
    isStorageConfigured: () => isStorageConfiguredMock(),
    ownerPrefix: (ownerId: string) => `uploads/${ownerId}/`,
    organizationOwnerSegment: (organizationId: string) =>
        `org-${organizationId}`,
    deleteObjectsByPrefix: (...args: unknown[]) => {
        calls.push("storage");
        return deleteObjectsByPrefixMock(...args);
    },
}));

vi.mock("@/(shared)/repositories/entity.repository", () => ({
    entityRepository: {
        purgeByOrganization: (...args: unknown[]) => {
            calls.push("entities");
            return purgeEntitiesByOrganizationMock(...args);
        },
        purgeUnscopedByUserId: (...args: unknown[]) => {
            calls.push("unscopedEntities");
            return purgeUnscopedEntitiesMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/organization.repository", () => ({
    organizationRepository: {
        listOwnedBy: (...args: unknown[]) => listOwnedByMock(...args),
        purgeById: (...args: unknown[]) => {
            calls.push("organization");
            return purgeOrganizationMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/organization-member.repository", () => ({
    organizationMemberRepository: {
        findByUserId: (...args: unknown[]) => findMembershipMock(...args),
        remove: (...args: unknown[]) => {
            calls.push("membership");
            return removeMembershipMock(...args);
        },
        purgeByOrganization: (...args: unknown[]) => {
            calls.push("memberships");
            return purgeMembershipsMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/user-invitation.repository", () => ({
    userInvitationRepository: { purgeByEmail: vi.fn().mockResolvedValue(0) },
}));

vi.mock("@/(shared)/repositories/organization-invitation.repository", () => ({
    organizationInvitationRepository: {
        purgeByOrganization: (...args: unknown[]) => {
            calls.push("invitations");
            return purgeInvitationsByOrganizationMock(...args);
        },
        clearInviterEmail: (...args: unknown[]) => {
            calls.push("inviterEmail");
            return clearInviterEmailMock(...args);
        },
        purgeByEmail: (...args: unknown[]) => {
            calls.push("invitationsToSubject");
            return purgeInvitationsByEmailMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/audit-event.repository", () => ({
    auditEventRepository: {
        anonymizeUserLabels: (...args: unknown[]) => {
            calls.push("auditTrail");
            return anonymizeUserLabelsMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: {
        purgeAllByUid: (...args: unknown[]) => {
            calls.push("sessions");
            return purgeSessionsMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/email-verification-code.repository", () => ({
    emailVerificationCodeRepository: {
        purgeByUid: (...args: unknown[]) => {
            calls.push("verificationCode");
            return purgeVerificationCodeMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/user-second-factor.repository", () => ({
    userSecondFactorRepository: {
        purgeByUid: (...args: unknown[]) => {
            calls.push("secondFactor");
            return purgeSecondFactorMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/auth-email-send.repository", () => ({
    authEmailSendRepository: {
        purgeByUid: (...args: unknown[]) => {
            calls.push("emailSend");
            return purgeEmailSendMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/feedback.repository", () => ({
    feedbackRepository: {
        purgeAllByUserId: (userId: string) => {
            calls.push("feedback");
            return purgeFeedbackMock(userId);
        },
    },
}));

vi.mock("@/(shared)/repositories/notification.repository", () => ({
    notificationRepository: {
        purgeAllByUserId: (...args: unknown[]) => {
            calls.push("notifications");
            return purgeNotificationsMock(...args);
        },
    },
}));

const { listOpenWithdrawalsMock, completeWithdrawalMock } = vi.hoisted(() => ({
    listOpenWithdrawalsMock: vi.fn(),
    completeWithdrawalMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/withdrawals", () => ({
    completeWithdrawal: (...args: unknown[]) => completeWithdrawalMock(...args),
}));

vi.mock("@/(shared)/repositories/withdrawal.repository", () => ({
    withdrawalRepository: {
        listOpenByUserId: (...args: unknown[]) =>
            listOpenWithdrawalsMock(...args),
        purgeAllByUserId: () => Promise.resolve(0),
    },
}));

vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: {
        purgeAllByUserId: (...args: unknown[]) => {
            calls.push("purchases");
            return purgePurchasesMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: {
        purgeAllByUserId: (...args: unknown[]) => {
            calls.push("credits");
            return purgeCreditsMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/job.repository", () => ({
    jobRepository: {
        purgeBySubject: (subjectId: string) => {
            calls.push(`jobs:${subjectId}`);
            return Promise.resolve(0);
        },
    },
}));

vi.mock("@/(shared)/repositories/email-unsubscribe-token.repository", () => ({
    emailUnsubscribeTokenRepository: {
        purgeByUserId: (...args: unknown[]) => {
            calls.push("unsubscribeTokens");
            return purgeUnsubscribeTokensMock(...args);
        },
    },
}));

const { purgeDeliveryIssueMock } = vi.hoisted(() => ({
    purgeDeliveryIssueMock: vi.fn(),
}));

vi.mock("@/(shared)/repositories/email-delivery-issue.repository", () => ({
    emailDeliveryIssueRepository: {
        purgeByEmail: (...args: unknown[]) => purgeDeliveryIssueMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/ai-usage.repository", () => ({
    aiUsageRepository: {
        purgeByUserId: (...args: unknown[]) => {
            calls.push("aiUsage");
            return purgeAiUsageMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        purgeProfile: (...args: unknown[]) => {
            calls.push("profile");
            return purgeProfileMock(...args);
        },
    },
}));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        deleteUser: (...args: unknown[]) => {
            calls.push("authAccount");
            return deleteUserMock(...args);
        },
    }),
    revokeUserSessions: (...args: unknown[]) => {
        calls.push("revokeSessions");
        return revokeUserSessionsMock(...args);
    },
}));

vi.mock("@repo/payments", () => ({
    getStripe: () => getStripeMock(),
    isPaymentsConfigured: () => true,
}));

vi.mock("@/env", () => ({
    env: { NEXT_PUBLIC_APP_URL: "http://localhost:3000" },
}));

vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { runAccountErasure } = await import("@/(shared)/lib/account-erasure");

const PROFILE = {
    id: "profile-1",
    type: UserType.COMMON,
    reference_id: "uid-1",
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
};

const INPUT = {
    profile: PROFILE,
    uid: "uid-1",
    email: "Owner@Example.com",
    accountEmail: "Owner@Example.com",
    requestId: "req-1",
};

function inputWithSubscription(status: string) {
    return {
        ...INPUT,
        profile: {
            ...PROFILE,
            stripeCustomerId: "cus_qa",
            subscription: {
                subscriptionId: "sub_qa",
                status,
                priceId: "price_pro",
                productId: "prod_pro",
                unitAmount: 2900,
                currency: "brl",
                interval: "month" as const,
                intervalCount: 1,
                currentPeriodEnd: null,
                cancelAtPeriodEnd: false,
                lastEventAt: new Date(),
            },
        },
    } as typeof INPUT;
}

const PURGED_ENTITIES = 2;
const PURGED_UNSCOPED_ENTITIES = 1;
const PURGED_MEMBERSHIPS = 1;
const PURGED_INVITATIONS = 2;
const PURGED_INVITATIONS_TO_SUBJECT = 1;
const HOME = { id: "org-home", ownerUserId: "profile-1" };
const HANDED = { id: "org-handed", ownerUserId: "profile-1" };
/** The personal prefix plus one per owned organization. */
const PREFIXES_OF_TWO_ORGANIZATIONS = 3;
const ANONYMIZED_EVENTS = 3;
const PURGED_OBJECTS = 4;
const PURGED_SESSIONS = 5;
const PURGED_NOTIFICATIONS = 6;
const PURGED_PURCHASES = 2;
const PURGED_CREDIT_ENTRIES = 7;

function statusOf(
    report: Awaited<ReturnType<typeof runAccountErasure>>,
    step: string
) {
    return report.find((result) => result.step === step);
}

beforeEach(() => {
    listOpenWithdrawalsMock.mockReset().mockResolvedValue([]);
    completeWithdrawalMock.mockReset().mockResolvedValue(undefined);
    calls.length = 0;
    for (const mock of [
        isStorageConfiguredMock,
        deleteObjectsByPrefixMock,
        purgeEntitiesByOrganizationMock,
        purgeUnscopedEntitiesMock,
        listOwnedByMock,
        purgeOrganizationMock,
        findMembershipMock,
        removeMembershipMock,
        purgeMembershipsMock,
        purgeInvitationsByOrganizationMock,
        purgeInvitationsByEmailMock,
        clearInviterEmailMock,
        anonymizeUserLabelsMock,
        purgeSessionsMock,
        purgeNotificationsMock,
        purgeFeedbackMock,
        purgePurchasesMock,
        purgeCreditsMock,
        purgeProfileMock,
        revokeUserSessionsMock,
        deleteUserMock,
        logEventMock,
        getStripeMock,
        cancelSubscriptionMock,
    ]) {
        mock.mockReset();
    }
    getStripeMock.mockReturnValue({
        subscriptions: {
            cancel: (...args: unknown[]) => {
                calls.push("billing");
                return cancelSubscriptionMock(...args);
            },
        },
    });
    cancelSubscriptionMock.mockResolvedValue({ status: "canceled" });
    isStorageConfiguredMock.mockReturnValue(false);
    purgeEntitiesByOrganizationMock.mockResolvedValue(PURGED_ENTITIES);
    purgeUnscopedEntitiesMock.mockResolvedValue(PURGED_UNSCOPED_ENTITIES);
    listOwnedByMock.mockResolvedValue([HOME]);
    findMembershipMock.mockResolvedValue({
        organizationId: HOME.id,
        role: "owner",
    });
    purgeMembershipsMock.mockResolvedValue(PURGED_MEMBERSHIPS);
    purgeInvitationsByOrganizationMock.mockResolvedValue(PURGED_INVITATIONS);
    purgeInvitationsByEmailMock.mockResolvedValue(
        PURGED_INVITATIONS_TO_SUBJECT
    );
    purgeOrganizationMock.mockResolvedValue(undefined);
    removeMembershipMock.mockResolvedValue("removed");
    anonymizeUserLabelsMock.mockResolvedValue(ANONYMIZED_EVENTS);
    purgeSessionsMock.mockResolvedValue(PURGED_SESSIONS);
    purgeNotificationsMock.mockResolvedValue(PURGED_NOTIFICATIONS);
    purgeFeedbackMock.mockResolvedValue(0);
    purgePurchasesMock.mockResolvedValue(PURGED_PURCHASES);
    purgeCreditsMock.mockResolvedValue(PURGED_CREDIT_ENTRIES);
    purgeProfileMock.mockResolvedValue(undefined);
    revokeUserSessionsMock.mockResolvedValue(undefined);
    deleteUserMock.mockResolvedValue(undefined);
});

describe("runAccountErasure", () => {
    it("tranca a porta por último: a conta de Auth some depois do dado", async () => {
        await runAccountErasure(INPUT);

        expect(calls).toEqual([
            "entities",
            "unscopedEntities",
            "invitationsToSubject",
            "memberships",
            "invitations",
            "organization",
            "inviterEmail",
            "auditTrail",
            "sessions",
            "notifications",
            "feedback",
            "purchases",
            "credits",
            "unsubscribeTokens",
            "profile",
            "jobs:uid-1",
            "aiUsage",
            "verificationCode",
            "secondFactor",
            "emailSend",
            "revokeSessions",
            "authAccount",
        ]);
    });

    it("limpa o e-mail do titular dos convites que ele enviou", async () => {
        await runAccountErasure(INPUT);

        expect(clearInviterEmailMock).toHaveBeenCalledWith("profile-1");
    });

    it("apaga os links de descadastro do titular pelo id do perfil, junto do perfil", async () => {
        const report = await runAccountErasure(INPUT);

        expect(purgeUnsubscribeTokensMock).toHaveBeenCalledWith("profile-1");
        expect(purgeAiUsageMock).toHaveBeenCalledWith("profile-1");
        expect(statusOf(report, "profile")?.status).toBe("done");
    });

    it("apaga a situação de entrega do e-mail da conta, mesmo sem endereço confirmado", async () => {
        purgeDeliveryIssueMock.mockClear();

        await runAccountErasure({ ...INPUT, email: null });

        expect(purgeDeliveryIssueMock).toHaveBeenCalledWith(INPUT.accountEmail);
    });

    it("apaga o desafio do código de confirmação pelo uid, junto da conta de Auth", async () => {
        const report = await runAccountErasure(INPUT);

        expect(purgeVerificationCodeMock).toHaveBeenCalledWith("uid-1");
        expect(statusOf(report, "authAccount")?.status).not.toBe("failed");
    });

    it("apaga os contadores de e-mail de acesso pelo uid, junto da conta de Auth", async () => {
        const report = await runAccountErasure(INPUT);

        expect(purgeEmailSendMock).toHaveBeenCalledWith("uid-1");
        expect(statusOf(report, "authAccount")?.status).not.toBe("failed");
    });

    it("apaga o segundo fator da conta pelo uid, junto da conta de Auth", async () => {
        const report = await runAccountErasure(INPUT);

        expect(purgeSecondFactorMock).toHaveBeenCalledWith("uid-1");
        expect(statusOf(report, "authAccount")?.status).not.toBe("failed");
    });

    it("relata um passo por alvo, sempre na mesma ordem, com a cobrança primeiro", async () => {
        const report = await runAccountErasure(INPUT);

        expect(report.map((result) => result.step)).toEqual([
            "billing",
            "storage",
            "entities",
            "organization",
            "auditTrail",
            "sessions",
            "notifications",
            "feedback",
            "purchases",
            "credits",
            "profile",
            "authAccount",
        ]);
    });

    it("apaga as sessões do titular pelo uid, encerradas inclusive, antes do perfil", async () => {
        const report = await runAccountErasure(INPUT);

        expect(purgeSessionsMock).toHaveBeenCalledWith("uid-1");
        expect(statusOf(report, "sessions")).toEqual({
            step: "sessions",
            status: "done",
            count: PURGED_SESSIONS,
        });
    });

    it("apaga as notificações do titular pelo id do perfil, num passo próprio", async () => {
        const report = await runAccountErasure(INPUT);

        expect(purgeNotificationsMock).toHaveBeenCalledWith("profile-1");
        expect(statusOf(report, "notifications")).toEqual({
            step: "notifications",
            status: "done",
            count: PURGED_NOTIFICATIONS,
        });
    });

    it("apaga as compras avulsas do titular pelo id do perfil, sem chamar a Stripe", async () => {
        const report = await runAccountErasure(INPUT);

        expect(purgePurchasesMock).toHaveBeenCalledWith("profile-1");
        expect(statusOf(report, "purchases")).toEqual({
            step: "purchases",
            status: "done",
            count: PURGED_PURCHASES,
        });
    });

    it("apaga saldo e extrato de créditos do titular pelo id do perfil, depois das compras", async () => {
        const report = await runAccountErasure(INPUT);

        expect(purgeCreditsMock).toHaveBeenCalledWith("profile-1");
        expect(statusOf(report, "credits")).toEqual({
            step: "credits",
            status: "done",
            count: PURGED_CREDIT_ENTRIES,
        });
    });

    it("segue para o perfil quando o expurgo das compras falha", async () => {
        purgePurchasesMock.mockRejectedValue(new TypeError("firestore down"));

        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "purchases")).toEqual({
            step: "purchases",
            status: "failed",
            reason: "TypeError",
        });
        expect(purgeProfileMock).toHaveBeenCalledWith("profile-1");
    });

    it("segue para o perfil e a conta de Auth quando o expurgo das notificações falha", async () => {
        purgeNotificationsMock.mockRejectedValue(
            new TypeError("firestore down")
        );

        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "notifications")).toEqual({
            step: "notifications",
            status: "failed",
            reason: "TypeError",
        });
        expect(purgeProfileMock).toHaveBeenCalledWith("profile-1");
        expect(deleteUserMock).toHaveBeenCalledWith("uid-1");
    });

    it("já apagou o perfil quando o expurgo do contador de IA falha", async () => {
        purgeAiUsageMock.mockRejectedValue(new TypeError("firestore down"));

        await runAccountErasure(INPUT);

        expect(purgeAiUsageMock).toHaveBeenCalledWith("profile-1");
        expect(purgeProfileMock).toHaveBeenCalledWith("profile-1");
    });

    it("pula o expurgo de arquivos e diz por quê quando não há bucket", async () => {
        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "storage")).toEqual({
            step: "storage",
            status: "skipped",
            reason: "storage-not-configured",
        });
        expect(deleteObjectsByPrefixMock).not.toHaveBeenCalled();
    });

    it("varre o bucket pelo prefixo do titular e pelo da organização de casa", async () => {
        isStorageConfiguredMock.mockReturnValue(true);
        deleteObjectsByPrefixMock.mockResolvedValue(PURGED_OBJECTS);

        const report = await runAccountErasure(INPUT);

        expect(deleteObjectsByPrefixMock).toHaveBeenCalledWith(
            "uploads/profile-1/"
        );
        expect(deleteObjectsByPrefixMock).toHaveBeenCalledWith(
            "uploads/org-org-home/"
        );
        expect(statusOf(report, "storage")).toEqual({
            step: "storage",
            status: "done",
            count: PURGED_OBJECTS * 2,
        });
    });

    it("leva a organização de casa inteira: registros, vínculos e o documento", async () => {
        const report = await runAccountErasure(INPUT);

        expect(purgeEntitiesByOrganizationMock).toHaveBeenCalledWith(HOME.id);
        expect(purgeUnscopedEntitiesMock).toHaveBeenCalledWith("profile-1");
        expect(purgeMembershipsMock).toHaveBeenCalledWith(HOME.id);
        expect(purgeOrganizationMock).toHaveBeenCalledWith(HOME.id);
        expect(removeMembershipMock).not.toHaveBeenCalled();
        expect(statusOf(report, "entities")).toEqual({
            step: "entities",
            status: "done",
            count: PURGED_ENTITIES + PURGED_UNSCOPED_ENTITIES,
        });
        expect(statusOf(report, "organization")).toEqual({
            step: "organization",
            status: "done",
            count:
                PURGED_INVITATIONS_TO_SUBJECT +
                PURGED_MEMBERSHIPS +
                PURGED_INVITATIONS +
                1,
        });
    });

    it("apaga os convites da organização de casa e os endereçados ao titular", async () => {
        await runAccountErasure(INPUT);

        expect(purgeInvitationsByOrganizationMock).toHaveBeenCalledWith(
            HOME.id
        );
        expect(purgeInvitationsByEmailMock).toHaveBeenCalledWith(
            "owner@example.com"
        );
    });

    it("não varre convites por endereço quando a conta não tem e-mail", async () => {
        await runAccountErasure({ ...INPUT, email: null });

        expect(purgeInvitationsByEmailMock).not.toHaveBeenCalled();
    });

    /** What a member created in someone else's organization is that organization's data. */
    it("de um membro, tira só o vínculo e deixa os registros na organização de outro", async () => {
        findMembershipMock.mockResolvedValue({
            organizationId: "org-someone-else",
            role: "member",
        });
        isStorageConfiguredMock.mockReturnValue(true);
        deleteObjectsByPrefixMock.mockResolvedValue(0);

        await runAccountErasure(INPUT);

        expect(removeMembershipMock).toHaveBeenCalledWith(
            "profile-1",
            "org-someone-else"
        );
        expect(purgeEntitiesByOrganizationMock).not.toHaveBeenCalledWith(
            "org-someone-else"
        );
        expect(purgeMembershipsMock).not.toHaveBeenCalledWith(
            "org-someone-else"
        );
        expect(deleteObjectsByPrefixMock).not.toHaveBeenCalledWith(
            "uploads/org-org-someone-else/"
        );
    });

    it("sem organização de casa, apaga só o que não foi carimbado", async () => {
        listOwnedByMock.mockResolvedValue([]);
        findMembershipMock.mockResolvedValue(null);

        const report = await runAccountErasure({ ...INPUT, email: null });

        expect(purgeEntitiesByOrganizationMock).not.toHaveBeenCalled();
        expect(purgeOrganizationMock).not.toHaveBeenCalled();
        expect(purgeUnscopedEntitiesMock).toHaveBeenCalledWith("profile-1");
        expect(statusOf(report, "organization")).toEqual({
            step: "organization",
            status: "done",
            count: 0,
        });
    });

    it("de quem é dono de duas organizações, leva as duas inteiras", async () => {
        listOwnedByMock.mockResolvedValue([HOME, HANDED]);
        findMembershipMock.mockResolvedValue({
            organizationId: HANDED.id,
            role: "owner",
        });
        isStorageConfiguredMock.mockReturnValue(true);
        deleteObjectsByPrefixMock.mockResolvedValue(PURGED_OBJECTS);

        const report = await runAccountErasure(INPUT);

        for (const organization of [HOME, HANDED]) {
            expect(purgeEntitiesByOrganizationMock).toHaveBeenCalledWith(
                organization.id
            );
            expect(purgeMembershipsMock).toHaveBeenCalledWith(organization.id);
            expect(purgeInvitationsByOrganizationMock).toHaveBeenCalledWith(
                organization.id
            );
            expect(purgeOrganizationMock).toHaveBeenCalledWith(organization.id);
            expect(deleteObjectsByPrefixMock).toHaveBeenCalledWith(
                `uploads/org-${organization.id}/`
            );
        }
        expect(removeMembershipMock).not.toHaveBeenCalled();
        expect(statusOf(report, "storage")).toEqual({
            step: "storage",
            status: "done",
            count: PURGED_OBJECTS * PREFIXES_OF_TWO_ORGANIZATIONS,
        });
        expect(statusOf(report, "entities")).toEqual({
            step: "entities",
            status: "done",
            count: PURGED_ENTITIES * 2 + PURGED_UNSCOPED_ENTITIES,
        });
        expect(statusOf(report, "organization")).toEqual({
            step: "organization",
            status: "done",
            count:
                PURGED_INVITATIONS_TO_SUBJECT +
                (PURGED_MEMBERSHIPS + PURGED_INVITATIONS + 1) * 2,
        });
    });

    /** Whoever handed their team over owns nothing: only their own membership goes. */
    it("de um antigo dono que não é dono de nada, tira só o vínculo e deixa a equipe intacta", async () => {
        listOwnedByMock.mockResolvedValue([]);
        findMembershipMock.mockResolvedValue({
            organizationId: "org-team",
            role: "member",
        });

        const report = await runAccountErasure(INPUT);

        expect(removeMembershipMock).toHaveBeenCalledWith(
            "profile-1",
            "org-team"
        );
        expect(purgeEntitiesByOrganizationMock).not.toHaveBeenCalled();
        expect(purgeMembershipsMock).not.toHaveBeenCalled();
        expect(purgeInvitationsByOrganizationMock).not.toHaveBeenCalled();
        expect(purgeOrganizationMock).not.toHaveBeenCalled();
        expect(statusOf(report, "organization")).toEqual({
            step: "organization",
            status: "done",
            count: PURGED_INVITATIONS_TO_SUBJECT + 1,
        });
    });

    it("não conta o vínculo quando ele já tinha saído ou virado dono no meio", async () => {
        listOwnedByMock.mockResolvedValue([]);
        findMembershipMock.mockResolvedValue({
            organizationId: "org-team",
            role: "member",
        });
        removeMembershipMock.mockResolvedValue("owner");

        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "organization")).toEqual({
            step: "organization",
            status: "done",
            count: PURGED_INVITATIONS_TO_SUBJECT,
        });
    });

    it("segue apagando o que é da pessoa quando a organização de casa não pode ser lida", async () => {
        listOwnedByMock.mockRejectedValue(new TypeError("firestore down"));

        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "entities")?.status).toBe("failed");
        expect(statusOf(report, "organization")?.status).toBe("failed");
        expect(purgeProfileMock).toHaveBeenCalledWith("profile-1");
        expect(deleteUserMock).toHaveBeenCalledWith("uid-1");
    });

    it("pula a cobrança e diz por quê quando não há assinatura viva", async () => {
        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "billing")).toEqual({
            step: "billing",
            status: "skipped",
            reason: "no-subscription",
        });
        expect(cancelSubscriptionMock).not.toHaveBeenCalled();
    });

    it("pula a cobrança de uma assinatura já cancelada", async () => {
        const report = await runAccountErasure(
            inputWithSubscription("canceled")
        );

        expect(statusOf(report, "billing")?.status).toBe("skipped");
        expect(cancelSubscriptionMock).not.toHaveBeenCalled();
    });

    it("cancela a assinatura viva antes de apagar qualquer dado", async () => {
        const report = await runAccountErasure(
            inputWithSubscription("past_due")
        );

        expect(cancelSubscriptionMock).toHaveBeenCalledWith("sub_qa", {
            cancellation_details: { comment: "account_closed_by_product" },
        });
        expect(statusOf(report, "billing")).toEqual({
            step: "billing",
            status: "done",
        });
        expect(calls[0]).toBe("billing");
        expect(calls).toContain("authAccount");
    });

    it("cancela a assinatura incomplete, que o boleto compensado ativaria sem perfil", async () => {
        const report = await runAccountErasure(
            inputWithSubscription("incomplete")
        );

        expect(cancelSubscriptionMock).toHaveBeenCalledWith("sub_qa", {
            cancellation_details: { comment: "account_closed_by_product" },
        });
        expect(statusOf(report, "billing")?.status).toBe("done");
        expect(calls[0]).toBe("billing");
    });

    it("conta como feita a assinatura que a Stripe já não tem", async () => {
        cancelSubscriptionMock.mockRejectedValue(
            Object.assign(new Error("No such subscription"), {
                code: "resource_missing",
            })
        );

        const report = await runAccountErasure(inputWithSubscription("active"));

        expect(statusOf(report, "billing")?.status).toBe("done");
        expect(deleteUserMock).toHaveBeenCalledWith("uid-1");
    });

    it("para o expurgo inteiro quando o cancelamento falha: nada é apagado", async () => {
        class StripeConnectionError extends Error {
            constructor() {
                super("network down, owner@example.com");
                this.name = "StripeConnectionError";
            }
        }
        cancelSubscriptionMock.mockRejectedValue(new StripeConnectionError());

        const report = await runAccountErasure(inputWithSubscription("active"));

        expect(statusOf(report, "billing")).toEqual({
            step: "billing",
            status: "failed",
            reason: "StripeConnectionError",
        });
        expect(calls).toEqual(["billing"]);
        expect(purgeProfileMock).not.toHaveBeenCalled();
        expect(deleteUserMock).not.toHaveBeenCalled();
        for (const step of report.slice(1)) {
            expect(step).toMatchObject({
                status: "skipped",
                reason: "billing-failed",
            });
        }
        expect(JSON.stringify(logEventMock.mock.calls)).not.toContain(
            "owner@example.com"
        );
    });

    it("recusa apagar quem tem assinatura viva com a Stripe desligada", async () => {
        getStripeMock.mockReturnValue(null);

        const report = await runAccountErasure(inputWithSubscription("active"));

        expect(statusOf(report, "billing")).toEqual({
            step: "billing",
            status: "failed",
            reason: "billing-not-configured",
        });
        expect(calls).toEqual([]);
        expect(deleteUserMock).not.toHaveBeenCalled();
    });

    it("segue apagando depois de um passo que falhou", async () => {
        purgeEntitiesByOrganizationMock.mockRejectedValue(
            new TypeError("firestore down")
        );

        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "entities")).toEqual({
            step: "entities",
            status: "failed",
            reason: "TypeError",
        });
        expect(purgeProfileMock).toHaveBeenCalledWith("profile-1");
        expect(deleteUserMock).toHaveBeenCalledWith("uid-1");
    });

    it("não leva a mensagem do erro para o log, só o nome", async () => {
        purgeProfileMock.mockRejectedValue(
            new Error("user/profile-1 carries owner@example.com")
        );

        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "profile")).toEqual({
            step: "profile",
            status: "failed",
            reason: "Error",
        });
        const logged = JSON.stringify(logEventMock.mock.calls);
        expect(logged).not.toContain("owner@example.com");
        expect(logged).toContain("req-1");
    });

    it("reporta a falha do passo de Auth em vez de dá-lo por feito", async () => {
        deleteUserMock.mockRejectedValue(new Error("auth is down"));

        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "authAccount")?.status).toBe("failed");
    });

    it("conta o que cada passo apagou", async () => {
        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "entities")).toEqual({
            step: "entities",
            status: "done",
            count: PURGED_ENTITIES + PURGED_UNSCOPED_ENTITIES,
        });
        expect(statusOf(report, "auditTrail")).toEqual({
            step: "auditTrail",
            status: "done",
            count: ANONYMIZED_EVENTS,
        });
    });
});

describe("runAccountErasure with a refund still owed", () => {
    const owed = { id: "pi_1", targetId: "sub_qa" };

    it("stops before erasing anything when it cannot be completed", async () => {
        listOpenWithdrawalsMock.mockResolvedValue([owed]);

        const report = await runAccountErasure(INPUT);

        expect(statusOf(report, "billing")).toMatchObject({
            status: "failed",
            reason: "withdrawal-pending",
        });
        expect(calls).not.toContain("purchases");
    });

    it("completes it and leaves that subscription alone", async () => {
        listOpenWithdrawalsMock
            .mockResolvedValueOnce([owed])
            .mockResolvedValue([]);

        const report = await runAccountErasure(inputWithSubscription("active"));

        expect(completeWithdrawalMock).toHaveBeenCalledWith("pi_1", "req-1");
        expect(statusOf(report, "billing")).toMatchObject({ status: "done" });
        expect(cancelSubscriptionMock).not.toHaveBeenCalled();
    });
});

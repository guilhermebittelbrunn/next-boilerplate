import { getDictionaryForLocale } from "@repo/internationalization/client";
import { locales } from "@repo/internationalization/utils";
import { NOTIFICATION_TYPES } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    describeNotification,
    notificationExternalHref,
    notificationHref,
    notificationLevel,
    notificationPresentation,
} from "@/shared/lib/notifications";

const copyFor = (locale: string) =>
    getDictionaryForLocale(locale).dictionary.apps.app.shared.notifications;

const formatFor = (locale: string) => ({
    locale,
    formatDateTime: (iso: string) => `em ${iso}`,
});

describe("describeNotification", () => {
    it.each(locales)(
        "resolve título e corpo de cada tipo do core em %s",
        (locale) => {
            const copy = copyFor(locale);

            for (const type of NOTIFICATION_TYPES) {
                const { title, body } = describeNotification(
                    copy,
                    {
                        type,
                        params: {},
                    },
                    formatFor("en")
                );
                expect(title).toBe(copy.types[type].title);
                expect(body).toBe(
                    copy.types[type].body
                        .replace("{name}", copy.unknownActor)
                        .replace("{amount}", copy.unknownAmount)
                        .replace("{deadline}", copy.noDeadline)
                );
                expect(body).not.toContain("{");
                expect(title.length).toBeGreaterThan(0);
            }
        }
    );

    it("tem no dicionário exatamente os tipos que o contrato declara", () => {
        for (const locale of locales) {
            expect(Object.keys(copyFor(locale).types).sort()).toEqual(
                [...NOTIFICATION_TYPES].sort()
            );
        }
    });

    it("muda o texto da mesma notificação quando muda o idioma", () => {
        const notification = { type: "welcome", params: {} };

        const titles = locales.map(
            (locale) =>
                describeNotification(
                    copyFor(locale),
                    notification,
                    formatFor(locale)
                ).title
        );

        expect(new Set(titles).size).toBe(locales.length);
    });

    it("cai no texto genérico para um tipo que este build não conhece", () => {
        const copy = copyFor("en");

        expect(
            describeNotification(
                copy,
                {
                    type: "legacyTypeRemoved",
                    params: {},
                },
                formatFor("en")
            )
        ).toEqual(copy.fallback);
    });

    it("não confunde uma chave herdada de Object com um tipo", () => {
        const copy = copyFor("en");

        expect(
            describeNotification(
                copy,
                { type: "constructor", params: {} },
                formatFor("en")
            )
        ).toEqual(copy.fallback);
    });

    it("interpola {param} com os parâmetros e deixa intacto o que falta", () => {
        const copy = {
            ...copyFor("en"),
            types: {
                ...copyFor("en").types,
                welcome: {
                    title: "Hi {name}",
                    body: "{count} seats, {missing}",
                },
            },
        };

        expect(
            describeNotification(
                copy,
                {
                    type: "welcome",
                    params: { name: "Ana", count: 3 },
                },
                formatFor("en")
            )
        ).toEqual({ title: "Hi Ana", body: "3 seats, {missing}" });
    });
});

describe("describeNotification com quem agiu", () => {
    const organizationTypes = [
        "organizationMemberJoined",
        "organizationOwnershipReceived",
        "organizationMemberLeft",
        "organizationAdminGranted",
        "organizationAdminRevoked",
    ] as const;

    it.each(locales)("abre o corpo com o nome resolvido em %s", (locale) => {
        const copy = copyFor(locale);

        for (const type of organizationTypes) {
            const { body } = describeNotification(
                copy,
                {
                    type,
                    params: { actorUserId: "member-profile" },
                    actorName: "Ana Souza",
                },
                formatFor("en")
            );
            expect(body.startsWith("Ana Souza ")).toBe(true);
            expect(body).not.toContain("member-profile");
        }
    });

    it.each([
        ["pt-br", "Um membro"],
        ["en", "A member"],
        ["es", "Un miembro"],
    ])(
        "troca o nome ausente pelo rótulo genérico em %s",
        (locale, unknownActor) => {
            const copy = copyFor(locale);

            for (const type of organizationTypes) {
                const { body } = describeNotification(
                    copy,
                    {
                        type,
                        params: { actorUserId: "member-profile" },
                        actorName: null,
                    },
                    formatFor("en")
                );
                expect(body.startsWith(`${unknownActor} `)).toBe(true);
            }
        }
    );

    it("não nomeia ninguém no aviso de remoção", () => {
        const copy = copyFor("pt-br");

        expect(
            describeNotification(
                copy,
                {
                    type: "organizationMemberRemoved",
                    params: {},
                    actorName: "Ana Souza",
                },
                formatFor("en")
            ).body
        ).toBe(copy.types.organizationMemberRemoved.body);
    });
});

describe("notificationHref", () => {
    it("leva os avisos de assinatura para a aba de cobrança no idioma atual", () => {
        for (const type of [
            "subscriptionPaymentPending",
            "subscriptionCanceled",
            "subscriptionReactivated",
            "checkoutPaymentConfirmed",
            "checkoutPaymentFailed",
        ]) {
            expect(notificationHref("es", { type, params: {} })).toBe(
                "/es/account?tab=billing"
            );
        }
    });

    it("leva os avisos da organização para a página da organização", () => {
        for (const type of [
            "organizationMemberJoined",
            "organizationMemberRemoved",
            "organizationOwnershipReceived",
            "organizationMemberLeft",
            "organizationAdminGranted",
            "organizationAdminRevoked",
        ]) {
            expect(notificationHref("pt-br", { type, params: {} })).toBe(
                "/pt-br/organization"
            );
        }
    });

    it("não dá destino às boas-vindas nem a um tipo desconhecido", () => {
        expect(
            notificationHref("pt-br", { type: "welcome", params: {} })
        ).toBeNull();
        expect(
            notificationHref("pt-br", { type: "legacyTypeRemoved", params: {} })
        ).toBeNull();
    });
});

describe("notificationLevel", () => {
    it("deriva o nível do tipo e trata o desconhecido como informativo", () => {
        expect(notificationLevel("subscriptionPaymentPending")).toBe("warning");
        expect(notificationLevel("subscriptionCanceled")).toBe("error");
        expect(notificationLevel("checkoutPaymentConfirmed")).toBe("info");
        expect(notificationLevel("checkoutPaymentFailed")).toBe("error");
        expect(notificationLevel("organizationMemberRemoved")).toBe("warning");
        expect(notificationLevel("organizationMemberJoined")).toBe("info");
        expect(notificationLevel("organizationOwnershipReceived")).toBe("info");
        expect(notificationLevel("organizationMemberLeft")).toBe("info");
        expect(notificationLevel("organizationAdminGranted")).toBe("info");
        expect(notificationLevel("organizationAdminRevoked")).toBe("warning");
        expect(notificationLevel("legacyTypeRemoved")).toBe("info");
    });

    it("registra apresentação para todo tipo do contrato", () => {
        expect(Object.keys(notificationPresentation).sort()).toEqual(
            [...NOTIFICATION_TYPES].sort()
        );
    });
});

describe("avisos de uso", () => {
    it.each(["planLimitNear", "creditBalanceLow"])(
        "%s é um aviso de atenção que abre a cobrança",
        (type) => {
            expect(notificationLevel(type)).toBe("warning");
            expect(notificationHref("en", { type, params: {} })).toBe(
                "/en/account?tab=billing"
            );
        }
    );
});

describe("avisos de disputa", () => {
    const types = ["paymentDisputeOpened", "paymentInquiryOpened"] as const;
    const respondBy = "2027-01-09T00:00:00.000Z";
    const params = {
        amount: 29_900,
        currency: "brl",
        respondBy,
        paymentId: "pi_1",
        livemode: true,
    };

    it.each([
        ["pt-br", "R$ 299,00"],
        ["en", "R$299.00"],
        ["es", "299,00 BRL"],
    ])("formata valor e prazo em %s", (locale, amount) => {
        for (const type of types) {
            const { body } = describeNotification(
                copyFor(locale),
                { type, params },
                formatFor(locale)
            );

            expect(body.replaceAll("\u00a0", " ")).toContain(amount);
            expect(body).toContain(`em ${respondBy}`);
        }
    });

    it("sem prazo, com data inválida ou moeda inválida, o texto continua legível", () => {
        const copy = copyFor("en");
        const { body } = describeNotification(
            copy,
            {
                type: "paymentDisputeOpened",
                params: {
                    amount: 100,
                    currency: "???",
                    respondBy: "depois",
                },
            },
            formatFor("en")
        );

        expect(body).toContain(copy.unknownAmount);
        expect(body).toContain(copy.noDeadline);
        expect(body).not.toContain("{");
    });

    it("separa disputa de consulta pelo nível e aponta para a Stripe", () => {
        expect(notificationLevel("paymentDisputeOpened")).toBe("error");
        expect(notificationLevel("paymentInquiryOpened")).toBe("warning");
        for (const type of types) {
            expect(notificationHref("en", { type, params })).toBeNull();
            expect(notificationExternalHref({ type, params })).toBe(
                "https://dashboard.stripe.com/payments/pi_1"
            );
        }
        expect(
            notificationExternalHref({ type: "welcome", params })
        ).toBeNull();
    });
});

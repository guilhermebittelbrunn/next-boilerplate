import { notificationsTranslations } from "./notifications";
import { unsavedChangesTranslations } from "./unsavedChanges";

export const appSharedTranslations = {
    "pt-br": {
        profileDropdown: {
            myAccount: "Minha conta",
            helpAndContact: "Ajuda e contato",
            triggerLabel: "Abrir menu do perfil",
            signOut: "Sair",
        },
        planGate: {
            subscriptionRequired: {
                title: "Disponível para assinantes",
                description: "Assine um plano para usar este recurso.",
            },
            featureRequired: {
                title: "Fora do seu plano",
                description:
                    "O seu plano atual não inclui este recurso. Veja os planos que incluem.",
            },
            viewPlans: "Ver planos",
        },
        notifications: notificationsTranslations["pt-br"],
        unsavedChanges: unsavedChangesTranslations["pt-br"],
    },
    en: {
        profileDropdown: {
            myAccount: "My account",
            helpAndContact: "Help and contact",
            triggerLabel: "Open profile menu",
            signOut: "Sign out",
        },
        planGate: {
            subscriptionRequired: {
                title: "Available to subscribers",
                description: "Subscribe to a plan to use this feature.",
            },
            featureRequired: {
                title: "Not in your plan",
                description:
                    "Your current plan does not include this feature. See the plans that do.",
            },
            viewPlans: "View plans",
        },
        notifications: notificationsTranslations.en,
        unsavedChanges: unsavedChangesTranslations.en,
    },
    es: {
        profileDropdown: {
            myAccount: "Mi cuenta",
            helpAndContact: "Ayuda y contacto",
            triggerLabel: "Abrir menú del perfil",
            signOut: "Salir",
        },
        planGate: {
            subscriptionRequired: {
                title: "Disponible para suscriptores",
                description: "Suscríbete a un plan para usar esta función.",
            },
            featureRequired: {
                title: "Fuera de tu plan",
                description:
                    "Tu plan actual no incluye esta función. Mira los planes que la incluyen.",
            },
            viewPlans: "Ver planes",
        },
        notifications: notificationsTranslations.es,
        unsavedChanges: unsavedChangesTranslations.es,
    },
};

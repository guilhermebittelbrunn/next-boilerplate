import { announcementTranslations } from "./announcement";
import { editConflictTranslations } from "./editConflict";
import { emailDeliveryTranslations } from "./emailDelivery";
import { feedbackTranslations } from "./feedback";
import { notificationsTranslations } from "./notifications";
import { siteLinkTranslations } from "./siteLink";
import { topNavigationTranslations } from "./topNavigation";
import { unsavedChangesTranslations } from "./unsavedChanges";
import { userPickerTranslations } from "./userPicker";

export const appSharedTranslations = {
    "pt-br": {
        profileDropdown: {
            myAccount: "Minha conta",
            helpAndContact: "Ajuda e contato",
            triggerLabel: "Abrir menu do perfil",
            signOut: "Sair",
            sendFeedback: "Enviar feedback",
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
            limitReached: {
                title: "Limite do plano atingido",
                description:
                    "Você chegou ao máximo que o seu plano permite. Mude de plano para criar mais.",
            },
            viewPlans: "Ver planos",
            nearLimit: {
                title: "Perto do limite do plano",
                remaining: {
                    one: "Falta 1 item para chegar ao máximo do seu plano.",
                    other: "Faltam {count} itens para chegar ao máximo do seu plano.",
                },
            },
        },
        feedback: feedbackTranslations["pt-br"],
        notifications: notificationsTranslations["pt-br"],
        unsavedChanges: unsavedChangesTranslations["pt-br"],
        topNavigation: topNavigationTranslations["pt-br"],
        siteLink: siteLinkTranslations["pt-br"],
        announcement: announcementTranslations["pt-br"],
        editConflict: editConflictTranslations["pt-br"],
        emailDelivery: emailDeliveryTranslations["pt-br"],
        userPicker: userPickerTranslations["pt-br"],
    },
    en: {
        profileDropdown: {
            myAccount: "My account",
            helpAndContact: "Help and contact",
            triggerLabel: "Open profile menu",
            signOut: "Sign out",
            sendFeedback: "Send feedback",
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
            limitReached: {
                title: "Plan limit reached",
                description:
                    "You've reached the most your plan allows. Change plans to create more.",
            },
            viewPlans: "View plans",
            nearLimit: {
                title: "Close to your plan limit",
                remaining: {
                    one: "1 item left before you reach your plan's maximum.",
                    other: "{count} items left before you reach your plan's maximum.",
                },
            },
        },
        feedback: feedbackTranslations.en,
        notifications: notificationsTranslations.en,
        unsavedChanges: unsavedChangesTranslations.en,
        topNavigation: topNavigationTranslations.en,
        siteLink: siteLinkTranslations.en,
        announcement: announcementTranslations.en,
        editConflict: editConflictTranslations.en,
        emailDelivery: emailDeliveryTranslations.en,
        userPicker: userPickerTranslations.en,
    },
    es: {
        profileDropdown: {
            myAccount: "Mi cuenta",
            helpAndContact: "Ayuda y contacto",
            triggerLabel: "Abrir menú del perfil",
            signOut: "Salir",
            sendFeedback: "Enviar comentarios",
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
            limitReached: {
                title: "Límite del plan alcanzado",
                description:
                    "Llegaste al máximo que permite tu plan. Cambia de plan para crear más.",
            },
            viewPlans: "Ver planes",
            nearLimit: {
                title: "Cerca del límite de tu plan",
                remaining: {
                    one: "Falta 1 elemento para llegar al máximo de tu plan.",
                    other: "Faltan {count} elementos para llegar al máximo de tu plan.",
                },
            },
        },
        feedback: feedbackTranslations.es,
        notifications: notificationsTranslations.es,
        unsavedChanges: unsavedChangesTranslations.es,
        topNavigation: topNavigationTranslations.es,
        siteLink: siteLinkTranslations.es,
        announcement: announcementTranslations.es,
        editConflict: editConflictTranslations.es,
        emailDelivery: emailDeliveryTranslations.es,
        userPicker: userPickerTranslations.es,
    },
};

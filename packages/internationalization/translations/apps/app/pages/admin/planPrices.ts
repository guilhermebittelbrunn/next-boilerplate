export const adminPlanPricesPageTranslations = {
    "pt-br": {
        list: {
            description:
                "Valor cobrado em cada plano. A mudança vale para novas assinaturas.",
            columns: {
                plan: "Plano",
                amount: "Valor",
                currency: "Moeda",
                interval: "Intervalo",
                actions: "Ações",
            },
            intervals: {
                day: { one: "Por dia", other: "A cada {count} dias" },
                week: { one: "Por semana", other: "A cada {count} semanas" },
                month: { one: "Por mês", other: "A cada {count} meses" },
                year: { one: "Por ano", other: "A cada {count} anos" },
            },
            emptyValue: "—",
            change: "Alterar preço",
            changeLabel: "Alterar preço: {plan}",
            finish: "Concluir troca",
            finishLabel: "Concluir troca: {plan}",
            incomplete: "Troca incompleta",
            empty: {
                title: "Nenhum plano à venda",
                description:
                    "Crie um produto com preço recorrente na Stripe e ele aparece aqui.",
            },
            disabled: {
                title: "Cobrança desligada",
                description:
                    "Este ambiente não está vendendo planos. Confira as chaves da Stripe na API.",
            },
            locks: {
                regional_catalog:
                    "O catálogo por moeda está ligado. Altere estes preços no Dashboard da Stripe.",
                multi_currency:
                    "Preço em mais de uma moeda. Altere no Dashboard da Stripe.",
                unsupported_billing:
                    "Preço por faixa, por uso ou de valor livre. Altere no Dashboard da Stripe.",
            },
            portalTitle: "Confira o portal do cliente",
            portalManual:
                "O preço mudou, mas o portal do cliente pode continuar oferecendo o antigo. Confira em Settings → Billing → Customer portal, na Stripe.",
            updated: "Preço alterado.",
        },
        dialog: {
            title: "Alterar o preço de {plan}",
            finishTitle: "Concluir a troca de {plan}",
            current: "Valor atual: {price}",
            amountLabel: "Novo valor ({currency})",
            change: "De {from} para {to}",
            explanation:
                "Quem já assina continua pagando o valor atual. O valor novo vale para novas assinaturas.",
            finishExplanation:
                "O valor novo já está à venda. Falta arquivar o preço antigo.",
            delayNotice:
                "A página de preços pode levar até uma hora para mostrar o valor novo.",
            cancel: "Cancelar",
            confirm: "Alterar preço",
            finishConfirm: "Concluir troca",
            validation: {
                required: "Informe o novo valor.",
                invalid:
                    "Use um valor aceito nesta moeda, com vírgula nos centavos (ex.: 49,90).",
                unchanged: "Informe um valor diferente do atual.",
            },
        },
    },
    en: {
        list: {
            description:
                "What each plan charges. A change applies to new subscriptions.",
            columns: {
                plan: "Plan",
                amount: "Amount",
                currency: "Currency",
                interval: "Interval",
                actions: "Actions",
            },
            intervals: {
                day: { one: "Daily", other: "Every {count} days" },
                week: { one: "Weekly", other: "Every {count} weeks" },
                month: { one: "Monthly", other: "Every {count} months" },
                year: { one: "Yearly", other: "Every {count} years" },
            },
            emptyValue: "—",
            change: "Change price",
            changeLabel: "Change price: {plan}",
            finish: "Finish change",
            finishLabel: "Finish change: {plan}",
            incomplete: "Change incomplete",
            empty: {
                title: "No plans on sale",
                description:
                    "Create a product with a recurring price in Stripe and it will show up here.",
            },
            disabled: {
                title: "Billing is off",
                description:
                    "This environment is not selling plans. Check the Stripe keys in the API.",
            },
            locks: {
                regional_catalog:
                    "The per-currency catalog is on. Change these prices in the Stripe Dashboard.",
                multi_currency:
                    "Price in more than one currency. Change it in the Stripe Dashboard.",
                unsupported_billing:
                    "Tiered, usage-based or customer-chosen price. Change it in the Stripe Dashboard.",
            },
            portalTitle: "Check the customer portal",
            portalManual:
                "The price changed, but the customer portal may still offer the old one. Check Settings → Billing → Customer portal in Stripe.",
            updated: "Price changed.",
        },
        dialog: {
            title: "Change the price of {plan}",
            finishTitle: "Finish the change of {plan}",
            current: "Current amount: {price}",
            amountLabel: "New amount ({currency})",
            change: "From {from} to {to}",
            explanation:
                "Current subscribers keep paying the current amount. The new amount applies to new subscriptions.",
            finishExplanation:
                "The new amount is already on sale. The old price still has to be archived.",
            delayNotice:
                "The pricing page can take up to an hour to show the new amount.",
            cancel: "Cancel",
            confirm: "Change price",
            finishConfirm: "Finish change",
            validation: {
                required: "Enter the new amount.",
                invalid:
                    "Use an amount this currency accepts, with a dot for cents (e.g. 49.90).",
                unchanged: "Enter an amount different from the current one.",
            },
        },
    },
    es: {
        list: {
            description:
                "Lo que cobra cada plan. El cambio vale para suscripciones nuevas.",
            columns: {
                plan: "Plan",
                amount: "Importe",
                currency: "Moneda",
                interval: "Intervalo",
                actions: "Acciones",
            },
            intervals: {
                day: { one: "Por día", other: "Cada {count} días" },
                week: { one: "Por semana", other: "Cada {count} semanas" },
                month: { one: "Por mes", other: "Cada {count} meses" },
                year: { one: "Por año", other: "Cada {count} años" },
            },
            emptyValue: "—",
            change: "Cambiar precio",
            changeLabel: "Cambiar precio: {plan}",
            finish: "Completar cambio",
            finishLabel: "Completar cambio: {plan}",
            incomplete: "Cambio incompleto",
            empty: {
                title: "No hay planes a la venta",
                description:
                    "Crea un producto con un precio recurrente en Stripe y aparecerá aquí.",
            },
            disabled: {
                title: "Cobro desactivado",
                description:
                    "Este entorno no está vendiendo planes. Revisa las claves de Stripe en la API.",
            },
            locks: {
                regional_catalog:
                    "El catálogo por moneda está activado. Cambia estos precios en el Dashboard de Stripe.",
                multi_currency:
                    "Precio en más de una moneda. Cámbialo en el Dashboard de Stripe.",
                unsupported_billing:
                    "Precio por tramos, por uso o de importe libre. Cámbialo en el Dashboard de Stripe.",
            },
            portalTitle: "Revisa el portal del cliente",
            portalManual:
                "El precio cambió, pero el portal del cliente puede seguir ofreciendo el anterior. Revisa Settings → Billing → Customer portal en Stripe.",
            updated: "Precio cambiado.",
        },
        dialog: {
            title: "Cambiar el precio de {plan}",
            finishTitle: "Completar el cambio de {plan}",
            current: "Importe actual: {price}",
            amountLabel: "Nuevo importe ({currency})",
            change: "De {from} a {to}",
            explanation:
                "Quien ya está suscrito sigue pagando el importe actual. El nuevo vale para suscripciones nuevas.",
            finishExplanation:
                "El nuevo importe ya está a la venta. Falta archivar el precio anterior.",
            delayNotice:
                "La página de precios puede tardar hasta una hora en mostrar el nuevo importe.",
            cancel: "Cancelar",
            confirm: "Cambiar precio",
            finishConfirm: "Completar cambio",
            validation: {
                required: "Escribe el nuevo importe.",
                invalid:
                    "Usa un importe que esta moneda acepte, con coma en los céntimos (ej.: 49,90).",
                unchanged: "Escribe un importe distinto del actual.",
            },
        },
    },
};

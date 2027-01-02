export const adminBackgroundJobsPageTranslations = {
    "pt-br": {
        list: {
            description:
                "Tarefas que esgotaram as tentativas. Corrija a causa e tente de novo.",
            empty: "Nenhuma tarefa falhou nos últimos 30 dias.",
            emptyValue: "—",
            columns: {
                type: "Tarefa",
                failedAt: "Falhou em",
                error: "Erro",
                attempts: "Tentativas",
                actions: "Ações",
            },
            typeLabels: {
                welcomeEmail: "E-mail de boas-vindas",
                purchaseWithdrawal: "Reembolso de desistência",
                waitlistConfirmation: "Confirmação da lista de espera",
            },
            errorLabels: {
                PROVIDER_ERROR: "O provedor de e-mail recusou o envio.",
                EMAIL_NOT_CONFIGURED: "O envio de e-mail não está configurado.",
                LINK_NOT_CONFIGURED: "O endereço do site não está configurado.",
                INVALID_RECIPIENT: "O endereço do destinatário é inválido.",
                LEASE_EXPIRED: "A execução foi interrompida antes de terminar.",
                UNKNOWN_TYPE: "Esta versão não reconhece o tipo da tarefa.",
                UNEXPECTED: "Erro inesperado durante a execução.",
            },
            retry: "Tentar de novo",
            retryLabel: "Tentar de novo: {type}, falhou em {date}",
            retried:
                "A tarefa voltou para a fila. Se falhar de novo, ela reaparece aqui.",
        },
    },
    en: {
        list: {
            description:
                "Jobs that ran out of attempts. Fix the cause, then try again.",
            empty: "No jobs have failed in the last 30 days.",
            emptyValue: "—",
            columns: {
                type: "Job",
                failedAt: "Failed at",
                error: "Error",
                attempts: "Attempts",
                actions: "Actions",
            },
            typeLabels: {
                welcomeEmail: "Welcome email",
                purchaseWithdrawal: "Withdrawal refund",
                waitlistConfirmation: "Waitlist confirmation",
            },
            errorLabels: {
                PROVIDER_ERROR: "The email provider refused the send.",
                EMAIL_NOT_CONFIGURED: "Email delivery is not configured.",
                LINK_NOT_CONFIGURED: "The website address is not configured.",
                INVALID_RECIPIENT: "The recipient address is invalid.",
                LEASE_EXPIRED: "The run stopped before it finished.",
                UNKNOWN_TYPE: "This version does not recognise the job type.",
                UNEXPECTED: "Unexpected error while running.",
            },
            retry: "Try again",
            retryLabel: "Try again: {type}, failed at {date}",
            retried:
                "The job is back in the queue. If it fails again, it will show up here.",
        },
    },
    es: {
        list: {
            description:
                "Tareas que agotaron los intentos. Corrige la causa e inténtalo de nuevo.",
            empty: "Ninguna tarea falló en los últimos 30 días.",
            emptyValue: "—",
            columns: {
                type: "Tarea",
                failedAt: "Falló el",
                error: "Error",
                attempts: "Intentos",
                actions: "Acciones",
            },
            typeLabels: {
                welcomeEmail: "Correo de bienvenida",
                purchaseWithdrawal: "Reembolso por desistimiento",
                waitlistConfirmation: "Confirmación de la lista de espera",
            },
            errorLabels: {
                PROVIDER_ERROR: "El proveedor de correo rechazó el envío.",
                EMAIL_NOT_CONFIGURED: "El envío de correo no está configurado.",
                LINK_NOT_CONFIGURED:
                    "La dirección del sitio no está configurada.",
                INVALID_RECIPIENT:
                    "La dirección del destinatario no es válida.",
                LEASE_EXPIRED: "La ejecución se interrumpió antes de terminar.",
                UNKNOWN_TYPE: "Esta versión no reconoce el tipo de tarea.",
                UNEXPECTED: "Error inesperado durante la ejecución.",
            },
            retry: "Reintentar",
            retryLabel: "Reintentar: {type}, falló el {date}",
            retried:
                "La tarea volvió a la cola. Si falla otra vez, aparecerá aquí.",
        },
    },
};

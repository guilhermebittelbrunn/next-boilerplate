export const adminAnnouncementsPageTranslations = {
    "pt-br": {
        list: {
            description:
                "Mensagens com prazo que aparecem no topo do painel de todas as pessoas.",
            empty: "Nenhum aviso publicado.",
            create: "Criar aviso",
            searchPlaceholder: "Buscar pelo texto",
            columns: {
                message: "Texto",
                level: "Nível",
                status: "Situação",
                startsAt: "Início",
                endsAt: "Fim",
                actions: "Ações",
            },
            end: {
                action: "Encerrar",
                confirmTitle: "Encerrar aviso",
                confirmDescription:
                    "O aviso sai do ar e não pode ser reaberto. Para publicar de novo, crie outro.",
            },
        },
        level: {
            info: "Informação",
            warning: "Atenção",
        },
        status: {
            scheduled: "Agendado",
            active: "No ar",
            ended: "Encerrado",
        },
        form: {
            fields: {
                level: "Nível",
                messages: {
                    "pt-br": "Texto em português",
                    en: "Texto em inglês",
                    es: "Texto em espanhol",
                },
                link: "Link (opcional)",
                startDate: "Data de início",
                startTime: "Hora de início",
                endDate: "Data de fim",
                endTime: "Hora de fim",
            },
            hints: {
                fallback:
                    "Se ficar vazio, quem usa este idioma lê o texto do idioma padrão.",
                timeZone: "Datas e horas no fuso {timeZone}.",
                link: "Um endereço https:// ou um caminho do produto, como /account.",
            },
            errors: {
                messageRequired: "Escreva o texto no idioma padrão.",
                messageMax: "Use no máximo 200 caracteres.",
                linkInvalid:
                    "Use um endereço https:// ou um caminho que comece com /.",
                dateRequired: "Informe a data.",
                timeRequired: "Informe a hora.",
                endBeforeStart: "O fim precisa ser depois do início.",
                endInPast: "O fim precisa ser no futuro.",
            },
            endedNotice:
                "Este aviso está encerrado e não pode mais ser alterado.",
            save: "Salvar",
        },
        toasts: {
            created: "Aviso publicado.",
            updated: "Aviso atualizado.",
            ended: "Aviso encerrado.",
        },
        messages: {
            loadError: "Não foi possível carregar o aviso.",
            listLoadError: "Não foi possível carregar os avisos.",
        },
    },
    en: {
        list: {
            description:
                "Time-limited messages shown at the top of everyone's dashboard.",
            empty: "No announcements yet.",
            create: "Create announcement",
            searchPlaceholder: "Search by text",
            columns: {
                message: "Text",
                level: "Level",
                status: "Status",
                startsAt: "Starts",
                endsAt: "Ends",
                actions: "Actions",
            },
            end: {
                action: "End",
                confirmTitle: "End announcement",
                confirmDescription:
                    "The announcement goes off air and cannot be reopened. To publish again, create a new one.",
            },
        },
        level: {
            info: "Information",
            warning: "Attention",
        },
        status: {
            scheduled: "Scheduled",
            active: "Live",
            ended: "Ended",
        },
        form: {
            fields: {
                level: "Level",
                messages: {
                    "pt-br": "Text in Portuguese",
                    en: "Text in English",
                    es: "Text in Spanish",
                },
                link: "Link (optional)",
                startDate: "Start date",
                startTime: "Start time",
                endDate: "End date",
                endTime: "End time",
            },
            hints: {
                fallback:
                    "If left empty, readers in this language get the text in the default language.",
                timeZone: "Dates and times in the {timeZone} time zone.",
                link: "An https:// address or a path inside the product, such as /account.",
            },
            errors: {
                messageRequired: "Write the text in the default language.",
                messageMax: "Use at most 200 characters.",
                linkInvalid:
                    "Use an https:// address or a path starting with /.",
                dateRequired: "Enter the date.",
                timeRequired: "Enter the time.",
                endBeforeStart: "The end must be after the start.",
                endInPast: "The end must be in the future.",
            },
            endedNotice:
                "This announcement has ended and can no longer be changed.",
            save: "Save",
        },
        toasts: {
            created: "Announcement published.",
            updated: "Announcement updated.",
            ended: "Announcement ended.",
        },
        messages: {
            loadError: "Could not load the announcement.",
            listLoadError: "Could not load the announcements.",
        },
    },
    es: {
        list: {
            description:
                "Mensajes con plazo que aparecen en la parte superior del panel de todas las personas.",
            empty: "Todavía no hay avisos.",
            create: "Crear aviso",
            searchPlaceholder: "Buscar por texto",
            columns: {
                message: "Texto",
                level: "Nivel",
                status: "Estado",
                startsAt: "Inicio",
                endsAt: "Fin",
                actions: "Acciones",
            },
            end: {
                action: "Finalizar",
                confirmTitle: "Finalizar aviso",
                confirmDescription:
                    "El aviso deja de mostrarse y no se puede reabrir. Para publicarlo de nuevo, crea otro.",
            },
        },
        level: {
            info: "Información",
            warning: "Atención",
        },
        status: {
            scheduled: "Programado",
            active: "Activo",
            ended: "Finalizado",
        },
        form: {
            fields: {
                level: "Nivel",
                messages: {
                    "pt-br": "Texto en portugués",
                    en: "Texto en inglés",
                    es: "Texto en español",
                },
                link: "Enlace (opcional)",
                startDate: "Fecha de inicio",
                startTime: "Hora de inicio",
                endDate: "Fecha de fin",
                endTime: "Hora de fin",
            },
            hints: {
                fallback:
                    "Si queda vacío, quien usa este idioma lee el texto del idioma predeterminado.",
                timeZone: "Fechas y horas en la zona horaria {timeZone}.",
                link: "Una dirección https:// o una ruta del producto, como /account.",
            },
            errors: {
                messageRequired:
                    "Escribe el texto en el idioma predeterminado.",
                messageMax: "Usa como máximo 200 caracteres.",
                linkInvalid:
                    "Usa una dirección https:// o una ruta que empiece con /.",
                dateRequired: "Indica la fecha.",
                timeRequired: "Indica la hora.",
                endBeforeStart: "El fin debe ser posterior al inicio.",
                endInPast: "El fin debe estar en el futuro.",
            },
            endedNotice: "Este aviso ha finalizado y ya no se puede modificar.",
            save: "Guardar",
        },
        toasts: {
            created: "Aviso publicado.",
            updated: "Aviso actualizado.",
            ended: "Aviso finalizado.",
        },
        messages: {
            loadError: "No se pudo cargar el aviso.",
            listLoadError: "No se pudieron cargar los avisos.",
        },
    },
};

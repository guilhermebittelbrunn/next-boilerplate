export const adminHomePageTranslations = {
    "pt-br": {
        greeting: "Olá",
        subtitle: "Um resumo da base de usuários.",
        metrics: {
            total: {
                label: "Usuários",
                hint: "Perfis cadastrados na plataforma.",
            },
            admins: {
                label: "Administradores",
                hint: "Perfis com acesso ao painel admin.",
            },
            common: {
                label: "Usuários comuns",
                hint: "Perfis que operam o painel comum.",
            },
        },
        signupOrigins: {
            title: "Origem dos cadastros",
            description:
                "Campanha do link ou site de onde a pessoa veio. O dado é informado pelo navegador e serve para comparar canais.",
            period: { label: "Período", option: "Últimos {days} dias" },
            columns: {
                origin: "Origem",
                signUps: "Cadastros",
                waitlist: "Lista de espera",
            },
            unknown: "Sem origem identificada",
            others: "Outras origens ({count})",
            empty: "Nenhum cadastro nos últimos {days} dias.",
            hint: "Para identificar um canal, acrescente ?utm_source=nome ao link que você divulga.",
            truncated:
                "A contagem usa os 2.000 registros mais recentes de cada coluna.",
        },
        waitlist: {
            title: "Lista de espera",
            description:
                "Quem pediu o aviso de lançamento na landing. Exporte a lista para enviar o aviso.",
            closedNotice:
                "A lista está fechada para novas inscrições. Quem já entrou continua aqui até sair ou até a lista ser apagada.",
            metrics: {
                total: {
                    label: "Inscritos",
                    hint: "E-mails na lista agora. Quem saiu pelo link não conta.",
                },
                last7Days: {
                    label: "Últimos 7 dias",
                    hint: "Inscrições feitas nos últimos 7 dias.",
                },
            },
            export: {
                button: "Exportar CSV",
                columns: {
                    email: "E-mail",
                    locale: "Idioma",
                    source: "Origem",
                    createdAt: "Data de inscrição",
                },
            },
        },
        activity: {
            title: "Atividade",
            description: "Quem acessou o painel e há quanto tempo.",
            metrics: {
                active: {
                    label: "Ativos",
                    hint: "Acessaram nos últimos {days} dias. O registro tem precisão de {minutes} minutos.",
                },
                inactive: {
                    label: "Inativos",
                    hint: "Sem acesso há mais de {days} dias. Não inclui quem nunca acessou.",
                },
            },
            chart: {
                title: "Último acesso por faixa",
                description:
                    "Dias desde o último acesso. Cada perfil aparece em uma faixa só, a do acesso mais recente dele.",
            },
            buckets: {
                last7Days: "0-7d",
                from8To30Days: "8-30d",
                from31To90Days: "31-90d",
                over90Days: "+90d",
                never: "Nunca",
            },
            neverNotice:
                "{count} perfis ainda não têm registro de acesso. O registro de cada pessoa começa no próximo acesso dela.",
            neverNoticeOne:
                "1 perfil ainda não tem registro de acesso. O registro começa no próximo acesso dessa pessoa.",
        },
        billing: {
            title: "Cobrança",
            description:
                "Assinaturas e pagamentos registrados pelo webhook da Stripe.",
            empty: {
                title: "Nenhuma assinatura ainda",
                description:
                    "Quando a primeira assinatura for paga, as contratações, os planos, o valor recebido e os cancelamentos aparecem aqui. Os números contam a partir do momento em que o webhook passou a receber o evento invoice.paid; vendas anteriores não entram.",
            },
            missingInvoiceEvent:
                "Há assinaturas vigentes, mas nenhuma fatura paga foi registrada. Confira se o evento invoice.paid está cadastrado no endpoint do webhook da Stripe.",
            conversion: {
                title: "Conversão em {month}",
                description:
                    "Cadastros do mês contra novas assinaturas, em UTC. O denominador é cadastro, não visita: visitas e o funil completo ficam no Google Analytics.",
                signUps: "Cadastros",
                newSubscriptions: "Novas assinaturas",
                newSubscriptionsNote:
                    "Novas assinaturas contam a primeira fatura paga; o início de um teste grátis também conta.",
                oneTimePurchases: "Compras avulsas",
                rate: "Conversão",
                rateEmpty: "Sem cadastro no mês.",
                previous: "Em {month}: {value}",
            },
            revenue: {
                title: "Recebido em {month}",
                criteria:
                    "Faturas pagas no mês, fechado em UTC. Não desconta reembolsos e não substitui a contabilidade.",
                trackingSince: "Contando desde {date}.",
                multiCurrency:
                    "Valores em moedas diferentes aparecem separados, sem conversão.",
                none: "Nenhuma fatura paga neste mês.",
            },
            plans: {
                title: "Planos mais vendidos",
                description:
                    "Assinaturas vigentes por plano, incluindo as com pagamento pendente.",
                empty: "Nenhuma assinatura vigente.",
                other: "Resto",
                unnamed: "Plano sem nome",
                interval: {
                    day: "diário",
                    week: "semanal",
                    month: "mensal",
                    year: "anual",
                },
                everyInterval: "a cada {count} {unit}",
                intervalUnits: {
                    day: "dias",
                    week: "semanas",
                    month: "meses",
                    year: "anos",
                },
            },
            activations: {
                title: "Contratações recentes",
                description:
                    "Pela data da primeira cobrança paga. Datas em UTC.",
                empty: "Nenhuma contratação registrada ainda.",
                removedUser: "Usuário removido",
            },
            cancellations: {
                title: "Cancelamentos nos últimos {days} dias",
                description:
                    "Pela data do pedido. Quem desiste do cancelamento antes do fim do período sai da conta.",
                requestedTitle: "Pediram para sair",
                otherCausesTitle: "Outros encerramentos",
                reasons: {
                    too_expensive: "Muito caro",
                    missing_features: "Faltam recursos",
                    switched_service: "Trocou por outro serviço",
                    unused: "Não usa mais",
                    customer_service: "Atendimento ruim",
                    too_complex: "Difícil de usar",
                    low_quality: "Qualidade abaixo do esperado",
                    other: "Outro",
                    not_informed: "Não informado",
                },
                causes: {
                    payment_failed: "Falha no pagamento",
                    payment_disputed: "Cobrança contestada",
                    withdrawal: "Desistência no prazo legal",
                    account_closed: "Conta excluída ou arquivada",
                },
                commentNote:
                    "Se a pessoa deixou um comentário, ele fica na página da assinatura, no painel da Stripe.",
                empty: "Nenhum cancelamento registrado neste período. Os próximos chegam pelo webhook da Stripe; os anteriores a esta contagem não entram. Para receber o motivo, deixe ligada a pergunta de cancelamento no portal do cliente da Stripe.",
            },
        },
    },
    en: {
        greeting: "Hello",
        subtitle: "A summary of the user base.",
        metrics: {
            total: {
                label: "Users",
                hint: "Profiles registered on the platform.",
            },
            admins: {
                label: "Admins",
                hint: "Profiles with access to the admin panel.",
            },
            common: {
                label: "Common users",
                hint: "Profiles that operate the common panel.",
            },
        },
        signupOrigins: {
            title: "Sign-up sources",
            description:
                "The link's campaign or the site the person came from. It is reported by the browser and is meant for comparing channels.",
            period: { label: "Period", option: "Last {days} days" },
            columns: {
                origin: "Source",
                signUps: "Sign-ups",
                waitlist: "Waitlist",
            },
            unknown: "No identified source",
            others: "Other sources ({count})",
            empty: "No sign-ups in the last {days} days.",
            hint: "To identify a channel, add ?utm_source=name to the link you share.",
            truncated:
                "The count uses the 2,000 most recent records in each column.",
        },
        waitlist: {
            title: "Waitlist",
            description:
                "People who asked for the launch notice on the landing. Export the list to send the notice.",
            closedNotice:
                "The list is closed to new sign-ups. Whoever joined stays here until they leave or the list is deleted.",
            metrics: {
                total: {
                    label: "Sign-ups",
                    hint: "Emails on the list right now. People who left through the link are not counted.",
                },
                last7Days: {
                    label: "Last 7 days",
                    hint: "Sign-ups made in the last 7 days.",
                },
            },
            export: {
                button: "Export CSV",
                columns: {
                    email: "Email",
                    locale: "Language",
                    source: "Source",
                    createdAt: "Signed up at",
                },
            },
        },
        activity: {
            title: "Activity",
            description: "Who signed in to the panel, and how long ago.",
            metrics: {
                active: {
                    label: "Active",
                    hint: "Signed in over the last {days} days. The record is accurate to {minutes} minutes.",
                },
                inactive: {
                    label: "Inactive",
                    hint: "No sign-in for more than {days} days. Leaves out anyone who never signed in.",
                },
            },
            chart: {
                title: "Last sign-in by range",
                description:
                    "Days since the last sign-in. Each profile shows up in a single range, the one of its most recent sign-in.",
            },
            buckets: {
                last7Days: "0-7d",
                from8To30Days: "8-30d",
                from31To90Days: "31-90d",
                over90Days: "+90d",
                never: "Never",
            },
            neverNotice:
                "{count} profiles have no sign-in record yet. Each person's record starts on their next sign-in.",
            neverNoticeOne:
                "1 profile has no sign-in record yet. The record starts on that person's next sign-in.",
        },
        billing: {
            title: "Billing",
            description:
                "Subscriptions and payments recorded by the Stripe webhook.",
            empty: {
                title: "No subscriptions yet",
                description:
                    "Once the first subscription is paid, new subscriptions, plans, the amount received and cancellations show up here. The numbers count from the moment the webhook started receiving the invoice.paid event; earlier sales are not included.",
            },
            missingInvoiceEvent:
                "There are live subscriptions, but no paid invoice has been recorded. Check that the invoice.paid event is registered on the Stripe webhook endpoint.",
            conversion: {
                title: "Conversion in {month}",
                description:
                    "Sign-ups this month against new subscriptions, in UTC. The denominator is sign-ups, not visits: visits and the full funnel live in Google Analytics.",
                signUps: "Sign-ups",
                newSubscriptions: "New subscriptions",
                newSubscriptionsNote:
                    "New subscriptions count the first paid invoice; a free trial start counts too.",
                oneTimePurchases: "One-off purchases",
                rate: "Conversion",
                rateEmpty: "No sign-ups this month.",
                previous: "In {month}: {value}",
            },
            revenue: {
                title: "Received in {month}",
                criteria:
                    "Invoices paid in the month, closed in UTC. Refunds are not deducted, and this does not replace your accounting.",
                trackingSince: "Counting since {date}.",
                multiCurrency:
                    "Amounts in different currencies are shown separately, without conversion.",
                none: "No invoice paid this month.",
            },
            plans: {
                title: "Top plans",
                description:
                    "Live subscriptions per plan, including those with a pending payment.",
                empty: "No live subscriptions.",
                other: "Other",
                unnamed: "Unnamed plan",
                interval: {
                    day: "daily",
                    week: "weekly",
                    month: "monthly",
                    year: "yearly",
                },
                everyInterval: "every {count} {unit}",
                intervalUnits: {
                    day: "days",
                    week: "weeks",
                    month: "months",
                    year: "years",
                },
            },
            activations: {
                title: "Recent subscriptions",
                description:
                    "By the date of the first paid invoice. Dates in UTC.",
                empty: "No subscriptions recorded yet.",
                removedUser: "Removed user",
            },
            cancellations: {
                title: "Cancellations in the last {days} days",
                description:
                    "By request date. Anyone who changes their mind before the period ends is not counted.",
                requestedTitle: "Asked to leave",
                otherCausesTitle: "Ended for other causes",
                reasons: {
                    too_expensive: "Too expensive",
                    missing_features: "Missing features",
                    switched_service: "Switched to another service",
                    unused: "No longer uses it",
                    customer_service: "Poor customer service",
                    too_complex: "Too hard to use",
                    low_quality: "Lower quality than expected",
                    other: "Other",
                    not_informed: "Not given",
                },
                causes: {
                    payment_failed: "Payment failed",
                    payment_disputed: "Disputed charge",
                    withdrawal: "Withdrawal within the legal period",
                    account_closed: "Account deleted or archived",
                },
                commentNote:
                    "If someone left a comment, it is on the subscription page in the Stripe Dashboard.",
                empty: "No cancellations recorded in this period. New ones arrive through the Stripe webhook; earlier ones are not included. To receive the reason, keep the cancellation question on in the Stripe customer portal.",
            },
        },
    },
    es: {
        greeting: "Hola",
        subtitle: "Un resumen de la base de usuarios.",
        metrics: {
            total: {
                label: "Usuarios",
                hint: "Perfiles registrados en la plataforma.",
            },
            admins: {
                label: "Administradores",
                hint: "Perfiles con acceso al panel de administración.",
            },
            common: {
                label: "Usuarios comunes",
                hint: "Perfiles que operan el panel común.",
            },
        },
        signupOrigins: {
            title: "Origen de los registros",
            description:
                "La campaña del enlace o el sitio de donde vino la persona. Lo informa el navegador y sirve para comparar canales.",
            period: { label: "Período", option: "Últimos {days} días" },
            columns: {
                origin: "Origen",
                signUps: "Registros",
                waitlist: "Lista de espera",
            },
            unknown: "Sin origen identificado",
            others: "Otros orígenes ({count})",
            empty: "Ningún registro en los últimos {days} días.",
            hint: "Para identificar un canal, agrega ?utm_source=nombre al enlace que compartes.",
            truncated:
                "El conteo usa los 2.000 registros más recientes de cada columna.",
        },
        waitlist: {
            title: "Lista de espera",
            description:
                "Quienes pidieron el aviso de lanzamiento en la landing. Exporta la lista para enviar el aviso.",
            closedNotice:
                "La lista está cerrada a nuevas inscripciones. Quien ya se unió sigue aquí hasta que salga o se borre la lista.",
            metrics: {
                total: {
                    label: "Inscritos",
                    hint: "Correos en la lista ahora. Quien salió por el enlace no cuenta.",
                },
                last7Days: {
                    label: "Últimos 7 días",
                    hint: "Inscripciones hechas en los últimos 7 días.",
                },
            },
            export: {
                button: "Exportar CSV",
                columns: {
                    email: "Correo electrónico",
                    locale: "Idioma",
                    source: "Origen",
                    createdAt: "Fecha de inscripción",
                },
            },
        },
        activity: {
            title: "Actividad",
            description: "Quién accedió al panel y hace cuánto tiempo.",
            metrics: {
                active: {
                    label: "Activos",
                    hint: "Accedieron en los últimos {days} días. El registro tiene una precisión de {minutes} minutos.",
                },
                inactive: {
                    label: "Inactivos",
                    hint: "Sin acceso desde hace más de {days} días. No incluye a quienes nunca accedieron.",
                },
            },
            chart: {
                title: "Último acceso por franja",
                description:
                    "Días desde el último acceso. Cada perfil aparece en una sola franja, la de su acceso más reciente.",
            },
            buckets: {
                last7Days: "0-7d",
                from8To30Days: "8-30d",
                from31To90Days: "31-90d",
                over90Days: "+90d",
                never: "Nunca",
            },
            neverNotice:
                "{count} perfiles todavía no tienen registro de acceso. El registro de cada persona empieza en su próximo acceso.",
            neverNoticeOne:
                "1 perfil todavía no tiene registro de acceso. El registro empieza en el próximo acceso de esa persona.",
        },
        billing: {
            title: "Cobros",
            description:
                "Suscripciones y pagos registrados por el webhook de Stripe.",
            empty: {
                title: "Todavía no hay suscripciones",
                description:
                    "Cuando se pague la primera suscripción, las contrataciones, los planes, el importe recibido y las cancelaciones aparecerán aquí. Los números cuentan desde el momento en que el webhook empezó a recibir el evento invoice.paid; las ventas anteriores no se incluyen.",
            },
            missingInvoiceEvent:
                "Hay suscripciones vigentes, pero no se ha registrado ninguna factura pagada. Comprueba que el evento invoice.paid esté registrado en el endpoint del webhook de Stripe.",
            conversion: {
                title: "Conversión en {month}",
                description:
                    "Registros del mes frente a nuevas suscripciones, en UTC. El denominador es el registro, no la visita: las visitas y el embudo completo están en Google Analytics.",
                signUps: "Registros",
                newSubscriptions: "Nuevas suscripciones",
                newSubscriptionsNote:
                    "Las nuevas suscripciones cuentan la primera factura pagada; el inicio de una prueba gratuita también cuenta.",
                oneTimePurchases: "Compras únicas",
                rate: "Conversión",
                rateEmpty: "Sin registros este mes.",
                previous: "En {month}: {value}",
            },
            revenue: {
                title: "Recibido en {month}",
                criteria:
                    "Facturas pagadas en el mes, cerrado en UTC. No descuenta reembolsos y no sustituye a la contabilidad.",
                trackingSince: "Contando desde {date}.",
                multiCurrency:
                    "Los importes en monedas distintas aparecen por separado, sin conversión.",
                none: "Ninguna factura pagada este mes.",
            },
            plans: {
                title: "Planes más vendidos",
                description:
                    "Suscripciones vigentes por plan, incluidas las que tienen un pago pendiente.",
                empty: "Ninguna suscripción vigente.",
                other: "Otros",
                unnamed: "Plan sin nombre",
                interval: {
                    day: "diario",
                    week: "semanal",
                    month: "mensual",
                    year: "anual",
                },
                everyInterval: "cada {count} {unit}",
                intervalUnits: {
                    day: "días",
                    week: "semanas",
                    month: "meses",
                    year: "años",
                },
            },
            activations: {
                title: "Contrataciones recientes",
                description:
                    "Por la fecha del primer cobro pagado. Fechas en UTC.",
                empty: "Todavía no hay contrataciones registradas.",
                removedUser: "Usuario eliminado",
            },
            cancellations: {
                title: "Cancelaciones en los últimos {days} días",
                description:
                    "Por fecha de solicitud. Quien se arrepiente antes de que termine el período no se cuenta.",
                requestedTitle: "Pidieron irse",
                otherCausesTitle: "Otros cierres",
                reasons: {
                    too_expensive: "Demasiado caro",
                    missing_features: "Faltan funciones",
                    switched_service: "Cambió a otro servicio",
                    unused: "Ya no lo usa",
                    customer_service: "Mala atención",
                    too_complex: "Difícil de usar",
                    low_quality: "Calidad inferior a la esperada",
                    other: "Otro",
                    not_informed: "No informado",
                },
                causes: {
                    payment_failed: "Pago fallido",
                    payment_disputed: "Cargo disputado",
                    withdrawal: "Desistimiento dentro del plazo legal",
                    account_closed: "Cuenta eliminada o archivada",
                },
                commentNote:
                    "Si la persona dejó un comentario, está en la página de la suscripción, en el panel de Stripe.",
                empty: "Ninguna cancelación registrada en este período. Las próximas llegan por el webhook de Stripe; las anteriores a este conteo no se incluyen. Para recibir el motivo, mantén activada la pregunta de cancelación en el portal del cliente de Stripe.",
            },
        },
    },
};

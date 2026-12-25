export const commonPlaygroundPageTranslations = {
    "pt-br": {
        description:
            "Vitrine do sistema de interface: tokens, shell do painel e componentes do design system, cada um nos estados que importam.",
        reset: "Reiniciar playground",
        nav: {
            label: "Seções do playground",
            foundation: "Fundação",
            panelShell: "Shell do painel",
            designSystem: "Design system",
            integrations: "Integrações",
        },
        tokens: {
            description:
                "Cores, elevação e raio vêm de packages/design-system/styles/globals.css. Componente usa o token, nunca o valor.",
            elevation: "Elevação",
            radius: "Raio",
            radiusField: "rounded-md · campo e botão",
            radiusCard: "rounded-xl · cartão",
            radiusPill: "rounded-full · badge e avatar",
        },
        typography: {
            title: "Tipografia",
            description:
                "Geist Sans em tudo; Geist Mono com tabular-nums onde os números se comparam.",
            pageTitle: "Título da página (h1)",
            sectionTitle: "Título de seção (h2)",
            blockTitle: "Título de bloco (h3)",
            body: "Corpo de texto em 14 px, com no máximo 65 caracteres por linha para a leitura não cansar.",
            support: "Texto de apoio em muted-foreground.",
            alignedNumbers: "Números alinhados",
            monthlyPlan: "Plano mensal",
            yearlyPlan: "Plano anual",
            records: "Registros",
        },
        pageHeader: {
            description:
                "Cabeçalho de toda tela interna: um h1, a descrição opcional e as ações à direita.",
            action: "Novo registro",
            sampleDescription: "Descrição curta do que a tela faz.",
            sampleTitle: "Título da tela",
        },
        settingsSection: {
            description:
                "Bloco de configuração: região nomeada pelo título, ações por último, tom destrutivo para o que não se desfaz.",
            personalTitle: "Dados pessoais",
            personalDescription: "Nome e telefone que a equipe vê.",
            displayName: "Nome de exibição",
            phone: "Telefone",
            deleteTitle: "Excluir conta",
            deleteDescription:
                "Apaga o perfil e o acesso. Não há como desfazer.",
        },
        navbar: {
            description: "Barra superior com os controles do painel.",
        },
        panelNavbarControls: {
            description:
                "Troca de ambiente e personificação conforme o contexto do painel.",
        },
        languageSwitcher: {
            description: "Variantes da troca de idioma.",
            iconOnly: "Só ícone",
            noLabel: "Sem rótulo",
        },
        profileDropdown: {
            description: "Menu de perfil do usuário autenticado.",
        },
        pageBreadcrumb: {
            description: "Breadcrumb com e sem ação lateral.",
            sampleTitle: "Exemplo de breadcrumb",
            action: "Ação",
            simpleTitle: "Breadcrumb simples",
        },
        scrollToTop: {
            description:
                "Botão flutuante para voltar ao topo; aparece depois de rolar a página.",
            goToEnd: "Ir para o fim",
            goToTop: "Ir para o topo",
        },
        formContainer: {
            description:
                "Grade de campos: uma coluna no celular, duas a partir de md. Rótulo acima, erro abaixo.",
            firstName: "Nome",
            lastName: "Sobrenome",
            email: "E-mail",
            emailError: "Informe um e-mail válido.",
        },
        loadErrorState: {
            description: "Falha de carga: o que falhou e como tentar de novo.",
            message:
                "Não foi possível carregar os dados. Tente novamente em instantes.",
        },
        metricStrip: {
            description:
                "Quatro ou mais indicadores: 2 colunas no celular, 4 a partir de lg.",
            metric: "Métrica {number}",
            longHint: "Valor longo para testar a largura da célula",
        },
        footer: {
            description:
                "Ações de formulário. Fixo no rodapé por padrão; aqui com sticky={false} para caber na vitrine.",
            withBackAndLoading: "Com voltar e carregando",
            withoutBack: "Sem voltar",
            save: "Salvar alterações",
            continue: "Continuar",
        },
        pageFormFooter: {
            description: "Rodapé próprio de formulário com enviar e cancelar.",
            cancel: "Cancelar",
            submit: "Enviar",
        },
        container: {
            description: "Container principal nos estados de carga e erro.",
            loading: "Carregando",
            loadError: "Erro de carga",
            loadErrorMessage: "Falha ao carregar o recurso.",
        },
        button: {
            description:
                "Um primário por tela; o resto recua para secondary, outline ou ghost.",
            variants: "Variantes",
            sizes: "Tamanhos",
            states: "Estados",
            primary: "Primário",
            secondary: "Secundário",
            outline: "Contorno",
            ghost: "Fantasma",
            destructive: "Destrutivo",
            withIcon: "Com ícone",
            saving: "Salvando…",
            settings: "Configurações",
        },
        badge: {
            description:
                "Badge tonal com texto: a cor nunca é o único sinal do estado.",
            brandAndNeutral: "Marca e neutros",
            count: "Contagem",
            active: "Ativo",
            pending: "Pendente",
            blocked: "Bloqueado",
            archived: "Arquivado",
        },
        card: {
            description:
                "Branco sobre o fundo, com anel fino e sombra difusa. Dentro dele, agrupe por espaço e divide-y.",
            currentPlan: "Plano atual",
            samplePlan: "Plano de exemplo",
            perMonth: "/mês",
            renewsOn: "Renova em {date}",
            manage: "Gerenciar assinatura",
            listTitle: "Lista dentro do cartão",
            listDescription:
                "Linhas separadas por divide-y, sem outro cartão dentro.",
            password: "Senha",
            linked: "Vinculado",
            notLinked: "Não vinculado",
        },
        fields: {
            title: "Campos",
            description:
                "Rótulo acima do campo, erro abaixo, gap-2 dentro do bloco.",
            email: "E-mail",
            disabledField: "Campo desabilitado",
            message: "Mensagem",
            inviteEmail: "E-mail para convite",
            send: "Enviar",
            search: "Buscar",
            searchPlaceholder: "Buscar…",
            acceptTerms: "Aceito os termos",
            checkedDisabled: "Marcado e desabilitado",
            notifications: "Notificações",
            small: "Pequeno",
            plan: "Plano",
            starter: "Inicial",
        },
        table: {
            description:
                "HTML semântico: nome em font-medium, secundário em muted, status em Badge tonal, número alinhado à direita.",
            member: "Membro",
            status: "Situação",
            records: "Registros",
            sampleName: "Pessoa de exemplo {letter}",
            longName:
                "Pessoa de exemplo C com um nome bem mais comprido que o normal",
            empty: "Vazio",
            emptyText: "Nenhum membro ainda. Convide a primeira pessoa.",
        },
        feedback: {
            description:
                "Toast via useAlert (Sonner), alerta em linha, progresso, esqueleto e estado vazio.",
            saved: "Alterações salvas.",
            success: "Sucesso",
            inviteResent: "Convite reenviado.",
            info: "Informação",
            inviteExpires: "O convite expira amanhã.",
            warning: "Atenção",
            saveFailed: "Não foi possível salvar. Tente de novo.",
            error: "Erro",
            paymentReviewTitle: "Pagamento em análise",
            paymentReviewDescription:
                "A assinatura aparece aqui assim que o pagamento for confirmado.",
            paymentDeclinedTitle: "Pagamento recusado",
            paymentDeclinedDescription:
                "Atualize o cartão para manter a assinatura.",
            uploadProgress: "Envio em {percent}",
            skeletonAndSpinner: "Skeleton e Spinner",
            emptyTitle: "Nenhum registro",
            emptyDescription: "Crie o primeiro registro para vê-lo aqui.",
            emptyAction: "Criar registro",
        },
        overlays: {
            title: "Sobreposições",
            description: "Menus e dicas nascem do gatilho.",
            hover: "Passe o mouse",
            tooltip: "Conteúdo da dica",
            approve: "Aprovar",
        },
        disclosure: {
            title: "Abas e expansão",
            description: "Abas, acordeão e conteúdo recolhível.",
            overview: "Visão geral",
            details: "Detalhes",
            billing: "Cobrança",
            overviewContent: "Conteúdo da visão geral.",
            detailsContent: "Conteúdo dos detalhes.",
            billingContent: "Conteúdo da cobrança.",
            whatIsIt: "O que é isto?",
            whatIsItAnswer: "Um acordeão de exemplo.",
            customizable: "Dá para personalizar?",
            customizableAnswer: "Sim, cada item é independente.",
            showMore: "Mostrar mais",
            collapsibleContent: "Conteúdo recolhível de exemplo.",
        },
        misc: {
            title: "Outros",
            description:
                "Atalho de teclado, avatar, grupo de botões e alternância.",
            previous: "Anterior",
            page: "Página {number}",
            next: "Próxima",
            bold: "Negrito",
            italic: "Itálico",
        },
        ai: {
            title: "Geração com IA",
            description:
                "Envia um texto à API e mostra a resposta conforme ela chega.",
            promptLabel: "Seu texto",
            promptPlaceholder: "Explique o que é um webhook em duas frases.",
            promptHint:
                "O texto é enviado a um provedor de IA. Não inclua dados pessoais.",
            promptRequired: "Escreva um texto antes de gerar.",
            promptTooLong: "Use no máximo {max} caracteres.",
            generate: "Gerar resposta",
            stop: "Parar geração",
            responseLabel: "Resposta",
            empty: "A resposta aparece aqui.",
            readOnly:
                "Você está vendo a conta de outra pessoa, então não é possível gerar.",
            buyCredits: "Comprar créditos",
            errorTitle: "Não foi possível concluir",
            status: {
                generating: "Gerando…",
                done: "Resposta concluída.",
                truncated: "Resposta cortada no limite de tamanho.",
                stopped: "Geração interrompida por você.",
            },
        },
        catalog: {
            title: "Catálogo",
            description: "Exports de packages/design-system/components/ui.",
        },
        featureFlag: {
            title: "Recurso de exemplo",
            description:
                "Esta seção só aparece quando a chave de exemplo está ligada para a sua conta. A API confere a mesma chave.",
            action: "Chamar a rota protegida",
            success: "A API respondeu: o recurso está disponível.",
        },
        variants: {
            default: "Padrão",
            disabled: "Desabilitado",
            small: "Pequeno",
        },
    },
    en: {
        description:
            "Showcase of the interface system: tokens, the panel shell and the design system components, each in the states that matter.",
        reset: "Reset playground",
        nav: {
            label: "Playground sections",
            foundation: "Foundation",
            panelShell: "Panel shell",
            designSystem: "Design system",
            integrations: "Integrations",
        },
        tokens: {
            description:
                "Colours, elevation and radius come from packages/design-system/styles/globals.css. Components use the token, never the value.",
            elevation: "Elevation",
            radius: "Radius",
            radiusField: "rounded-md · field and button",
            radiusCard: "rounded-xl · card",
            radiusPill: "rounded-full · badge and avatar",
        },
        typography: {
            title: "Typography",
            description:
                "Geist Sans everywhere; Geist Mono with tabular-nums where numbers are compared.",
            pageTitle: "Page title (h1)",
            sectionTitle: "Section title (h2)",
            blockTitle: "Block title (h3)",
            body: "Body text at 14 px, with at most 65 characters per line so reading does not tire.",
            support: "Supporting text in muted-foreground.",
            alignedNumbers: "Aligned numbers",
            monthlyPlan: "Monthly plan",
            yearlyPlan: "Yearly plan",
            records: "Records",
        },
        pageHeader: {
            description:
                "Header of every inner screen: one h1, the optional description and the actions on the right.",
            action: "New record",
            sampleDescription: "Short description of what the screen does.",
            sampleTitle: "Screen title",
        },
        settingsSection: {
            description:
                "Settings block: a region named by its title, actions last, a destructive tone for what cannot be undone.",
            personalTitle: "Personal details",
            personalDescription: "Name and phone the team sees.",
            displayName: "Display name",
            phone: "Phone",
            deleteTitle: "Delete account",
            deleteDescription:
                "Erases the profile and the access. It cannot be undone.",
        },
        navbar: {
            description: "Top bar with the panel controls.",
        },
        panelNavbarControls: {
            description:
                "Environment switch and impersonation, depending on the panel context.",
        },
        languageSwitcher: {
            description: "Variants of the language switch.",
            iconOnly: "Icon only",
            noLabel: "No label",
        },
        profileDropdown: {
            description: "Profile menu of the signed-in user.",
        },
        pageBreadcrumb: {
            description: "Breadcrumb with and without a side action.",
            sampleTitle: "Breadcrumb example",
            action: "Action",
            simpleTitle: "Simple breadcrumb",
        },
        scrollToTop: {
            description:
                "Floating button back to the top; it shows up after scrolling the page.",
            goToEnd: "Go to the end",
            goToTop: "Go to the top",
        },
        formContainer: {
            description:
                "Field grid: one column on phones, two from md up. Label above, error below.",
            firstName: "First name",
            lastName: "Last name",
            email: "Email",
            emailError: "Enter a valid email.",
        },
        loadErrorState: {
            description: "Load failure: what failed and how to try again.",
            message: "Could not load the data. Try again in a moment.",
        },
        metricStrip: {
            description:
                "Four or more indicators: 2 columns on phones, 4 from lg up.",
            metric: "Metric {number}",
            longHint: "Long value to test the cell width",
        },
        footer: {
            description:
                "Form actions. Fixed to the bottom by default; here with sticky={false} to fit the showcase.",
            withBackAndLoading: "With back and loading",
            withoutBack: "Without back",
            save: "Save changes",
            continue: "Continue",
        },
        pageFormFooter: {
            description: "Form footer of its own with submit and cancel.",
            cancel: "Cancel",
            submit: "Submit",
        },
        container: {
            description: "Main container in the loading and error states.",
            loading: "Loading",
            loadError: "Load error",
            loadErrorMessage: "Could not load the resource.",
        },
        button: {
            description:
                "One primary per screen; the rest steps back to secondary, outline or ghost.",
            variants: "Variants",
            sizes: "Sizes",
            states: "States",
            primary: "Primary",
            secondary: "Secondary",
            outline: "Outline",
            ghost: "Ghost",
            destructive: "Destructive",
            withIcon: "With icon",
            saving: "Saving…",
            settings: "Settings",
        },
        badge: {
            description:
                "Tonal badge with text: colour is never the only signal of the state.",
            brandAndNeutral: "Brand and neutrals",
            count: "Count",
            active: "Active",
            pending: "Pending",
            blocked: "Blocked",
            archived: "Archived",
        },
        card: {
            description:
                "White on the background, with a thin ring and a soft shadow. Inside it, group by space and divide-y.",
            currentPlan: "Current plan",
            samplePlan: "Sample plan",
            perMonth: "/month",
            renewsOn: "Renews on {date}",
            manage: "Manage subscription",
            listTitle: "List inside the card",
            listDescription:
                "Rows separated by divide-y, with no other card inside.",
            password: "Password",
            linked: "Linked",
            notLinked: "Not linked",
        },
        fields: {
            title: "Fields",
            description:
                "Label above the field, error below, gap-2 inside the block.",
            email: "Email",
            disabledField: "Disabled field",
            message: "Message",
            inviteEmail: "Email for the invitation",
            send: "Send",
            search: "Search",
            searchPlaceholder: "Search…",
            acceptTerms: "I accept the terms",
            checkedDisabled: "Checked and disabled",
            notifications: "Notifications",
            small: "Small",
            plan: "Plan",
            starter: "Starter",
        },
        table: {
            description:
                "Semantic HTML: name in font-medium, secondary in muted, status in a tonal Badge, numbers aligned right.",
            member: "Member",
            status: "Status",
            records: "Records",
            sampleName: "Sample person {letter}",
            longName: "Sample person C with a name much longer than usual",
            empty: "Empty",
            emptyText: "No members yet. Invite the first person.",
        },
        feedback: {
            description:
                "Toast through useAlert (Sonner), inline alert, progress, skeleton and empty state.",
            saved: "Changes saved.",
            success: "Success",
            inviteResent: "Invitation sent again.",
            info: "Information",
            inviteExpires: "The invitation expires tomorrow.",
            warning: "Warning",
            saveFailed: "Could not save. Try again.",
            error: "Error",
            paymentReviewTitle: "Payment under review",
            paymentReviewDescription:
                "The subscription shows up here as soon as the payment is confirmed.",
            paymentDeclinedTitle: "Payment declined",
            paymentDeclinedDescription:
                "Update the card to keep the subscription.",
            uploadProgress: "Upload at {percent}",
            skeletonAndSpinner: "Skeleton and Spinner",
            emptyTitle: "No records",
            emptyDescription: "Create the first record to see it here.",
            emptyAction: "Create record",
        },
        overlays: {
            title: "Overlays",
            description: "Menus and hints grow from their trigger.",
            hover: "Hover me",
            tooltip: "Hint content",
            approve: "Approve",
        },
        disclosure: {
            title: "Tabs and disclosure",
            description: "Tabs, accordion and collapsible content.",
            overview: "Overview",
            details: "Details",
            billing: "Billing",
            overviewContent: "Overview content.",
            detailsContent: "Details content.",
            billingContent: "Billing content.",
            whatIsIt: "What is this?",
            whatIsItAnswer: "A sample accordion.",
            customizable: "Can it be customised?",
            customizableAnswer: "Yes, each item is independent.",
            showMore: "Show more",
            collapsibleContent: "Sample collapsible content.",
        },
        misc: {
            title: "Other",
            description: "Keyboard shortcut, avatar, button group and toggle.",
            previous: "Previous",
            page: "Page {number}",
            next: "Next",
            bold: "Bold",
            italic: "Italic",
        },
        ai: {
            title: "AI generation",
            description:
                "Sends a text to the API and shows the response as it arrives.",
            promptLabel: "Your text",
            promptPlaceholder: "Explain what a webhook is in two sentences.",
            promptHint:
                "The text is sent to an AI provider. Leave out personal data.",
            promptRequired: "Write something before generating.",
            promptTooLong: "Use at most {max} characters.",
            generate: "Generate response",
            stop: "Stop generating",
            responseLabel: "Response",
            empty: "The response appears here.",
            readOnly:
                "You are viewing someone else's account, so you cannot generate.",
            buyCredits: "Buy credits",
            errorTitle: "Could not finish",
            status: {
                generating: "Generating…",
                done: "Response complete.",
                truncated: "Response cut off at the length limit.",
                stopped: "You stopped the generation.",
            },
        },
        catalog: {
            title: "Catalog",
            description: "Exports of packages/design-system/components/ui.",
        },
        featureFlag: {
            title: "Example feature",
            description:
                "This section only shows when the example flag is on for your account. The API checks the same flag.",
            action: "Call the protected route",
            success: "The API answered: the feature is available.",
        },
        variants: {
            default: "Default",
            disabled: "Disabled",
            small: "Small",
        },
    },
    es: {
        description:
            "Vitrina del sistema de interfaz: tokens, el shell del panel y los componentes del design system, cada uno en los estados que importan.",
        reset: "Reiniciar playground",
        nav: {
            label: "Secciones del playground",
            foundation: "Base",
            panelShell: "Shell del panel",
            designSystem: "Design system",
            integrations: "Integraciones",
        },
        tokens: {
            description:
                "Colores, elevación y radio vienen de packages/design-system/styles/globals.css. El componente usa el token, nunca el valor.",
            elevation: "Elevación",
            radius: "Radio",
            radiusField: "rounded-md · campo y botón",
            radiusCard: "rounded-xl · tarjeta",
            radiusPill: "rounded-full · badge y avatar",
        },
        typography: {
            title: "Tipografía",
            description:
                "Geist Sans en todo; Geist Mono con tabular-nums donde los números se comparan.",
            pageTitle: "Título de la página (h1)",
            sectionTitle: "Título de sección (h2)",
            blockTitle: "Título de bloque (h3)",
            body: "Cuerpo de texto en 14 px, con un máximo de 65 caracteres por línea para que la lectura no canse.",
            support: "Texto de apoyo en muted-foreground.",
            alignedNumbers: "Números alineados",
            monthlyPlan: "Plan mensual",
            yearlyPlan: "Plan anual",
            records: "Registros",
        },
        pageHeader: {
            description:
                "Encabezado de toda pantalla interna: un h1, la descripción opcional y las acciones a la derecha.",
            action: "Nuevo registro",
            sampleDescription: "Descripción corta de lo que hace la pantalla.",
            sampleTitle: "Título de la pantalla",
        },
        settingsSection: {
            description:
                "Bloque de configuración: región nombrada por el título, acciones al final, tono destructivo para lo que no se deshace.",
            personalTitle: "Datos personales",
            personalDescription: "Nombre y teléfono que ve el equipo.",
            displayName: "Nombre visible",
            phone: "Teléfono",
            deleteTitle: "Eliminar cuenta",
            deleteDescription:
                "Borra el perfil y el acceso. No se puede deshacer.",
        },
        navbar: {
            description: "Barra superior con los controles del panel.",
        },
        panelNavbarControls: {
            description:
                "Cambio de entorno y suplantación según el contexto del panel.",
        },
        languageSwitcher: {
            description: "Variantes del cambio de idioma.",
            iconOnly: "Solo ícono",
            noLabel: "Sin etiqueta",
        },
        profileDropdown: {
            description: "Menú de perfil del usuario autenticado.",
        },
        pageBreadcrumb: {
            description: "Breadcrumb con y sin acción lateral.",
            sampleTitle: "Ejemplo de breadcrumb",
            action: "Acción",
            simpleTitle: "Breadcrumb simple",
        },
        scrollToTop: {
            description:
                "Botón flotante para volver arriba; aparece después de desplazar la página.",
            goToEnd: "Ir al final",
            goToTop: "Ir arriba",
        },
        formContainer: {
            description:
                "Cuadrícula de campos: una columna en el móvil, dos desde md. Etiqueta arriba, error abajo.",
            firstName: "Nombre",
            lastName: "Apellido",
            email: "Correo electrónico",
            emailError: "Ingresa un correo electrónico válido.",
        },
        loadErrorState: {
            description:
                "Fallo de carga: qué falló y cómo intentarlo de nuevo.",
            message:
                "No se pudieron cargar los datos. Inténtalo de nuevo en unos instantes.",
        },
        metricStrip: {
            description:
                "Cuatro o más indicadores: 2 columnas en el móvil, 4 desde lg.",
            metric: "Métrica {number}",
            longHint: "Valor largo para probar el ancho de la celda",
        },
        footer: {
            description:
                "Acciones de formulario. Fijo abajo por defecto; aquí con sticky={false} para caber en la vitrina.",
            withBackAndLoading: "Con volver y cargando",
            withoutBack: "Sin volver",
            save: "Guardar cambios",
            continue: "Continuar",
        },
        pageFormFooter: {
            description: "Pie propio de formulario con enviar y cancelar.",
            cancel: "Cancelar",
            submit: "Enviar",
        },
        container: {
            description:
                "Contenedor principal en los estados de carga y error.",
            loading: "Cargando",
            loadError: "Error de carga",
            loadErrorMessage: "No se pudo cargar el recurso.",
        },
        button: {
            description:
                "Un primario por pantalla; el resto pasa a secondary, outline o ghost.",
            variants: "Variantes",
            sizes: "Tamaños",
            states: "Estados",
            primary: "Primario",
            secondary: "Secundario",
            outline: "Contorno",
            ghost: "Fantasma",
            destructive: "Destructivo",
            withIcon: "Con ícono",
            saving: "Guardando…",
            settings: "Configuración",
        },
        badge: {
            description:
                "Badge tonal con texto: el color nunca es la única señal del estado.",
            brandAndNeutral: "Marca y neutros",
            count: "Conteo",
            active: "Activo",
            pending: "Pendiente",
            blocked: "Bloqueado",
            archived: "Archivado",
        },
        card: {
            description:
                "Blanco sobre el fondo, con anillo fino y sombra difusa. Dentro, agrupa por espacio y divide-y.",
            currentPlan: "Plan actual",
            samplePlan: "Plan de ejemplo",
            perMonth: "/mes",
            renewsOn: "Se renueva el {date}",
            manage: "Gestionar suscripción",
            listTitle: "Lista dentro de la tarjeta",
            listDescription:
                "Filas separadas por divide-y, sin otra tarjeta dentro.",
            password: "Contraseña",
            linked: "Vinculado",
            notLinked: "No vinculado",
        },
        fields: {
            title: "Campos",
            description:
                "Etiqueta arriba del campo, error abajo, gap-2 dentro del bloque.",
            email: "Correo electrónico",
            disabledField: "Campo deshabilitado",
            message: "Mensaje",
            inviteEmail: "Correo electrónico para la invitación",
            send: "Enviar",
            search: "Buscar",
            searchPlaceholder: "Buscar…",
            acceptTerms: "Acepto los términos",
            checkedDisabled: "Marcado y deshabilitado",
            notifications: "Notificaciones",
            small: "Pequeño",
            plan: "Plan",
            starter: "Inicial",
        },
        table: {
            description:
                "HTML semántico: nombre en font-medium, secundario en muted, estado en Badge tonal, número alineado a la derecha.",
            member: "Miembro",
            status: "Estado",
            records: "Registros",
            sampleName: "Persona de ejemplo {letter}",
            longName:
                "Persona de ejemplo C con un nombre mucho más largo de lo normal",
            empty: "Vacío",
            emptyText: "Todavía no hay miembros. Invita a la primera persona.",
        },
        feedback: {
            description:
                "Toast con useAlert (Sonner), alerta en línea, progreso, esqueleto y estado vacío.",
            saved: "Cambios guardados.",
            success: "Éxito",
            inviteResent: "Invitación reenviada.",
            info: "Información",
            inviteExpires: "La invitación vence mañana.",
            warning: "Atención",
            saveFailed: "No se pudo guardar. Inténtalo de nuevo.",
            error: "Error",
            paymentReviewTitle: "Pago en revisión",
            paymentReviewDescription:
                "La suscripción aparece aquí en cuanto se confirme el pago.",
            paymentDeclinedTitle: "Pago rechazado",
            paymentDeclinedDescription:
                "Actualiza la tarjeta para mantener la suscripción.",
            uploadProgress: "Envío al {percent}",
            skeletonAndSpinner: "Skeleton y Spinner",
            emptyTitle: "Ningún registro",
            emptyDescription: "Crea el primer registro para verlo aquí.",
            emptyAction: "Crear registro",
        },
        overlays: {
            title: "Superposiciones",
            description: "Los menús y las pistas nacen del disparador.",
            hover: "Pasa el mouse",
            tooltip: "Contenido de la pista",
            approve: "Aprobar",
        },
        disclosure: {
            title: "Pestañas y expansión",
            description: "Pestañas, acordeón y contenido plegable.",
            overview: "Resumen",
            details: "Detalles",
            billing: "Cobro",
            overviewContent: "Contenido del resumen.",
            detailsContent: "Contenido de los detalles.",
            billingContent: "Contenido del cobro.",
            whatIsIt: "¿Qué es esto?",
            whatIsItAnswer: "Un acordeón de ejemplo.",
            customizable: "¿Se puede personalizar?",
            customizableAnswer: "Sí, cada elemento es independiente.",
            showMore: "Mostrar más",
            collapsibleContent: "Contenido plegable de ejemplo.",
        },
        misc: {
            title: "Otros",
            description:
                "Atajo de teclado, avatar, grupo de botones y alternancia.",
            previous: "Anterior",
            page: "Página {number}",
            next: "Siguiente",
            bold: "Negrita",
            italic: "Cursiva",
        },
        ai: {
            title: "Generación con IA",
            description:
                "Envía un texto a la API y muestra la respuesta a medida que llega.",
            promptLabel: "Tu texto",
            promptPlaceholder: "Explica qué es un webhook en dos frases.",
            promptHint:
                "El texto se envía a un proveedor de IA. No incluyas datos personales.",
            promptRequired: "Escribe un texto antes de generar.",
            promptTooLong: "Usa como máximo {max} caracteres.",
            generate: "Generar respuesta",
            stop: "Detener generación",
            responseLabel: "Respuesta",
            empty: "La respuesta aparece aquí.",
            readOnly:
                "Estás viendo la cuenta de otra persona, así que no puedes generar.",
            buyCredits: "Comprar créditos",
            errorTitle: "No se pudo completar",
            status: {
                generating: "Generando…",
                done: "Respuesta completa.",
                truncated: "Respuesta cortada en el límite de tamaño.",
                stopped: "Detuviste la generación.",
            },
        },
        catalog: {
            title: "Catálogo",
            description: "Exports de packages/design-system/components/ui.",
        },
        featureFlag: {
            title: "Función de ejemplo",
            description:
                "Esta sección solo aparece cuando el control de ejemplo está activo para tu cuenta. La API comprueba el mismo control.",
            action: "Llamar a la ruta protegida",
            success: "La API respondió: la función está disponible.",
        },
        variants: {
            default: "Predeterminado",
            disabled: "Deshabilitado",
            small: "Pequeño",
        },
    },
};

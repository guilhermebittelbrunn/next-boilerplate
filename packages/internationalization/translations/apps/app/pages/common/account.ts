export const commonAccountPageTranslations = {
    "pt-br": {
        title: "Minha conta",
        subtitle: "Gerencie seus dados, sua senha e suas preferências.",
        tabs: {
            profile: "Perfil",
            security: "Segurança",
            preferences: "Preferências",
            billing: "Cobrança",
            privacy: "Privacidade",
        },
        sectionNav: {
            label: "Seções da conta",
        },
        sections: {
            profile: "Seus dados de exibição e o e-mail da conta.",
            security: "Como você entra na conta e onde ela está aberta agora.",
            preferences: "Como o painel aparece para você.",
            billing: "Escolha um plano ou gerencie a sua assinatura.",
            privacy:
                "Baixe uma cópia dos seus dados ou apague a sua conta. As duas ações valem só para a sua conta.",
        },
        profile: {
            details: {
                title: "Dados pessoais",
                description: "Nome, telefone e foto que a equipe vê.",
            },
            emailDescription:
                "Endereço usado para entrar e para receber os avisos da conta.",
            displayName: "Nome de exibição",
            displayNamePlaceholder: "Como você quer ser chamado",
            phone: "Telefone",
            phonePlaceholder: "+55 51 99999-0000",
            email: "E-mail",
            emailChange: {
                action: "Trocar e-mail",
                unsupported:
                    "Esta conta entra com {provider} e não tem senha. Defina uma senha na aba Segurança para trocar o e-mail.",
                dialogTitle: "Trocar o e-mail da conta",
                dialogDescription:
                    "Enviamos um link para o novo endereço. O e-mail só muda quando você abrir esse link; até lá, você continua entrando com o atual. O endereço atual recebe um aviso.",
                newEmail: "Novo e-mail",
                newEmailPlaceholder: "voce@exemplo.com",
                currentPassword: "Senha atual",
                confirm: "Enviar link",
                cancel: "Cancelar",
                validation: {
                    emailRequired: "Informe o novo e-mail.",
                    emailInvalid: "Informe um e-mail válido.",
                    emailMax: "O e-mail pode ter no máximo 320 caracteres.",
                    emailSameAsCurrent: "O novo e-mail é igual ao atual.",
                    passwordRequired: "Informe a senha.",
                    passwordMin: "A senha deve ter ao menos 6 caracteres.",
                },
            },
            avatar: "Foto de perfil (URL)",
            avatarPlaceholder: "https://exemplo.com/foto.jpg",
            avatarHint:
                "Informe a URL pública da imagem. Com o storage configurado, o envio de arquivo aparece aqui.",
            save: "Salvar",
            avatarUpload: {
                label: "Foto de perfil",
                choose: "Escolher imagem",
                replace: "Trocar imagem",
                remove: "Remover imagem",
                uploading: "Enviando…",
                hint: "JPG, PNG ou WebP, até 4 MB.",
                alt: "Pré-visualização da foto de perfil",
                errors: {
                    tooLarge: "A imagem excede 4 MB.",
                    typeNotAllowed:
                        "Formato não aceito. Escolha JPG, PNG ou WebP.",
                    failed: "Não foi possível enviar a imagem. Tente de novo.",
                },
            },
            validation: {
                displayNameRequired: "Informe o nome de exibição.",
                displayNameMax: "O nome pode ter no máximo 120 caracteres.",
                phoneInvalid:
                    "Informe um telefone válido (dígitos, espaços, +, - e parênteses).",
                avatarReference: "Informe uma URL de imagem válida.",
            },
        },
        security: {
            passwordTitle: "Senha",
            description:
                "Ao trocar a senha, todas as sessões são encerradas e você precisa entrar de novo.",
            currentPassword: "Senha atual",
            newPassword: "Nova senha",
            confirmPassword: "Confirmar nova senha",
            save: "Alterar senha",
            signOutEverywhere: "Sair de todos os dispositivos",
            signOutEverywhereDescription:
                "Encerra todas as sessões desta conta, inclusive a atual.",
            signOutEverywhereConfirm:
                "Tem certeza que deseja encerrar todas as sessões?",
            signOutEverywhereAction: "Encerrar sessões",
            signInMethods: {
                title: "Métodos de login",
                description:
                    "Formas de entrar nesta conta. Mantenha pelo menos uma.",
                methods: {
                    password: "E-mail e senha",
                    google: "Google",
                    github: "GitHub",
                    microsoft: "Microsoft",
                },
                linked: "Vinculado",
                notLinked: "Não vinculado",
                linkProvider: "Vincular conta {provider}",
                unlink: "Desvincular",
                unlinkAriaLabel: "Desvincular {method}",
                lastMethodHint:
                    "É o único método de login da conta e não pode ser removido.",
                unlinkDialog: {
                    title: "Desvincular {method}?",
                    passwordWarning:
                        "E-mail e senha deixam de abrir esta conta, e todas as sessões são encerradas, inclusive esta. Até você definir uma senha de novo, não dá para trocar o e-mail, e a exclusão da conta passa pelo canal de privacidade.",
                    googleWarning:
                        "Entrar com o Google depois disso pode não abrir esta conta. Para usá-lo de novo, vincule por esta tela.",
                    otherWarning:
                        "Entrar com este método depois disso pode não abrir esta conta. Para usá-lo de novo, vincule-o outra vez.",
                    confirm: "Desvincular",
                    cancel: "Cancelar",
                },
            },
            setPassword: {
                title: "Definir senha",
                description:
                    "Esta conta entra só com {provider}. Defina uma senha para entrar também com e-mail e senha. {provider} vai pedir confirmação, e todas as sessões serão encerradas.",
                newPassword: "Nova senha",
                confirmPassword: "Confirmar nova senha",
                save: "Confirmar com {provider} e definir senha",
            },
            sessions: {
                title: "Sessões ativas",
                description:
                    "Navegadores em que a sua conta está conectada. O último uso é atualizado a cada 15 minutos.",
                columns: {
                    device: "Dispositivo",
                    signedInAt: "Entrou em",
                    lastSeenAt: "Último uso",
                    actions: "Ações",
                },
                current: "Esta sessão",
                unknownDevice: "Dispositivo desconhecido",
                deviceTypes: {
                    desktop: "Computador",
                    mobile: "Celular",
                    tablet: "Tablet",
                },
                revoke: "Encerrar",
                revokeAriaLabel: "Encerrar a sessão em {device}",
                revokeOthers: "Encerrar as outras sessões",
                revokeOthersDescription:
                    "Mantém esta sessão e encerra as demais.",
                revokeOthersConfirm:
                    "Tem certeza que deseja encerrar todas as outras sessões?",
                revokeOthersAction: "Encerrar outras",
                empty: "Nenhuma sessão ativa.",
            },
            activity: {
                title: "Atividade da conta",
                description:
                    "O que aconteceu na sua conta, do mais recente ao mais antigo.",
                columns: {
                    event: "O que aconteceu",
                    createdAt: "Quando",
                },
                empty: "Nenhuma atividade registrada ainda.",
                actions: {
                    "impersonation.session":
                        "Um administrador acessou sua conta para dar suporte",
                    "user.update": "Seu perfil foi alterado",
                    "user.delete": "Sua conta foi excluída",
                    "account.sessions.revoke": "Você encerrou todas as sessões",
                    "account.session.revoke": "Você encerrou uma sessão",
                    "account.sessions.revokeOthers":
                        "Você encerrou as outras sessões",
                    "account.password.change": "Você trocou sua senha",
                    "account.password.set": "Você definiu uma senha",
                    "account.signInMethod.link":
                        "Você vinculou um método de login",
                    "account.signInMethod.unlink":
                        "Você removeu um método de login",
                    "account.secondFactor.enable":
                        "Você ativou a verificação em duas etapas",
                    "account.secondFactor.disable":
                        "Você desativou a verificação em duas etapas",
                    "account.secondFactor.recoveryRegenerate":
                        "Você gerou novos códigos de recuperação",
                    "account.secondFactor.recoveryUsed":
                        "Você entrou com um código de recuperação",
                    "account.email.change": "Você trocou o e-mail da conta",
                    "job.retry": "Você repetiu uma tarefa em segundo plano",
                    "account.data.export":
                        "Você baixou uma cópia dos seus dados",
                    "account.delete": "Você excluiu a conta",
                    "organization.ownership.transfer":
                        "Você transferiu a propriedade da equipe",
                    "organization.admin.grant":
                        "Você tornou alguém administrador da organização",
                    "organization.admin.revoke":
                        "Você tornou um administrador da organização membro comum",
                    "organization.invitation.send":
                        "Você convidou alguém para a equipe",
                    "user.invitation.send": "Você convidou um usuário",
                    "user.invitation.accept":
                        "Você aceitou o convite e criou a conta",
                    "organization.invitation.accept":
                        "Você aceitou o convite para a equipe",
                    "organization.member.remove":
                        "Você removeu um membro da equipe",
                    "organization.member.leave": "Você saiu da equipe",
                    "user.create": "Sua conta foi criada",
                    "account.signUp": "Você criou a conta",
                    "account.email.verify": "Você confirmou o e-mail",
                    "account.onboarding.complete":
                        "Você concluiu a configuração inicial",
                    "subscription.activate": "Sua assinatura foi ativada",
                    "subscription.plan.change": "Seu plano mudou",
                    "subscription.cancellation.schedule":
                        "O cancelamento da assinatura foi agendado",
                    "subscription.end": "Sua assinatura terminou",
                    "featureFlag.update": "Chave de recurso alterada",
                    "announcement.create": "Você publicou um aviso",
                    "announcement.update": "Você alterou um aviso",
                    "announcement.end": "Você encerrou um aviso",
                    "waitlist.launchNotice.start":
                        "Você iniciou o envio do aviso de lançamento",
                    "waitlist.delete": "Você apagou a lista de espera",
                    "plan.price.update": "Você alterou o preço de um plano",
                },
                byOthers: {
                    "impersonation.session":
                        "Um administrador acessou sua conta para dar suporte",
                    "user.update": "Um administrador alterou seu perfil",
                    "user.create": "Um administrador criou sua conta",
                    "organization.member.remove": "Você foi removido da equipe",
                    "organization.ownership.transfer":
                        "A propriedade da equipe foi transferida para você",
                    "organization.admin.grant":
                        "Você virou administrador da organização",
                    "organization.admin.revoke":
                        "Você deixou de ser administrador da organização",
                },
                byOthersFallback: "Outra pessoa fez uma alteração na sua conta",
                unknownAction: "Houve uma alteração na sua conta",
            },
            secondFactor: {
                title: "Verificação em duas etapas",
                description:
                    "Além da senha, peça um código do app autenticador do seu celular sempre que alguém entrar na conta.",
                enabledAt: "Ativada em {date}",
                recentSignIn: {
                    description:
                        "Para ligar, desligar ou trocar os códigos, entre de novo na conta. Depois você volta para esta aba e tem 5 minutos para concluir.",
                    action: "Entrar de novo",
                },
                recoveryRemaining: "Códigos de recuperação restantes: {count}",
                recoveryLow:
                    "Restam poucos códigos de recuperação. Gere novos antes que acabem.",
                enable: "Ativar",
                disable: "Desativar",
                regenerate: "Gerar novos códigos",
                loadError:
                    "Não foi possível carregar a verificação em duas etapas.",
                retry: "Tentar de novo",
                cancel: "Cancelar",
                setup: {
                    title: "Ativar a verificação em duas etapas",
                    stepSecret: {
                        description:
                            "Adicione uma conta no seu app autenticador (Google Authenticator, 1Password, Authy…) com a chave abaixo, ou abra o link no celular.",
                        keyLabel: "Chave de configuração",
                        copy: "Copiar chave",
                        copied: "Chave copiada.",
                        openApp: "Abrir no app autenticador",
                        next: "Continuar",
                    },
                    stepCode: {
                        description:
                            "Digite o código de 6 dígitos que o app mostra agora. Ao confirmar, as outras sessões desta conta são encerradas.",
                        codeLabel: "Código do app",
                        confirm: "Confirmar",
                    },
                    stepRecovery: {
                        title: "Guarde seus códigos de recuperação",
                        description:
                            "Se perder o celular, cada código abaixo permite entrar uma vez. Eles não aparecem de novo.",
                        listLabel: "Códigos de recuperação",
                        copy: "Copiar códigos",
                        copied: "Códigos copiados.",
                        download: "Baixar .txt",
                        acknowledge: "Guardei os códigos em lugar seguro",
                        done: "Concluir",
                    },
                    expired:
                        "A ativação expirou. Comece de novo para gerar outra chave.",
                },
                disableDialog: {
                    title: "Desativar a verificação em duas etapas?",
                    description:
                        "A conta volta a pedir só o primeiro método de login. Confirme com um código do app ou um código de recuperação.",
                    codeLabel: "Código do app ou de recuperação",
                    confirm: "Desativar",
                },
                regenerateDialog: {
                    title: "Gerar novos códigos de recuperação?",
                    description:
                        "Os códigos atuais deixam de funcionar. Confirme com um código do app.",
                    codeLabel: "Código do app",
                    confirm: "Gerar",
                },
                toasts: {
                    enabled: "Verificação em duas etapas ativada.",
                    disabled: "Verificação em duas etapas desativada.",
                    regenerated: "Novos códigos de recuperação gerados.",
                },
                validation: {
                    codeLength: "Digite os 6 dígitos do código.",
                    codeRequired: "Digite um código.",
                },
            },
            cancel: "Cancelar",
            validation: {
                required: "Informe a senha.",
                min: "A senha deve ter ao menos 6 caracteres.",
                newPasswordMin: "A nova senha deve ter ao menos 8 caracteres.",
                mismatch: "As senhas não coincidem.",
            },
        },
        preferences: {
            title: "Preferências",
            description:
                "Tema e idioma acompanham a sua conta em qualquer dispositivo.",
            theme: "Tema",
            themeOptions: {
                light: "Claro",
                dark: "Escuro",
                system: "Sistema",
            },
            language: "Idioma",
            reengagementEmails: "E-mails de retorno",
            reengagementEmailsHint:
                "Um lembrete por e-mail quando você passa um tempo sem entrar.",
            save: "Salvar preferências",
        },
        billing: {
            emptyTitle: "Cobrança em breve",
            emptyDescription:
                "Planos, assinatura e faturas aparecerão aqui quando a cobrança for ativada.",
            plansTitle: "Planos",
            noPlans: "Nenhum plano disponível no momento.",
            loadError: "Não foi possível carregar os planos.",
            subscribe: "Assinar",
            chosenPlan: "Plano escolhido",
            manage: "Gerenciar assinatura",
            currentPlan: "Plano atual",
            unknownPlan: "Plano contratado",
            pricePerInterval: "{price} / {interval}",
            pricePerIntervals: "{price} a cada {count} {interval}",
            interval: {
                day: { one: "dia", other: "dias" },
                week: { one: "semana", other: "semanas" },
                month: { one: "mês", other: "meses" },
                year: { one: "ano", other: "anos" },
            },
            status: {
                active: "Ativa",
                trialing: "Em teste",
                past_due: "Pagamento pendente",
                unpaid: "Não paga",
                paused: "Pausada",
                incomplete: "Incompleta",
                incomplete_expired: "Expirada",
                canceled: "Cancelada",
            },
            renewsOn: "Renova em {date}",
            endsOn: "Termina em {date}",
            trialEndsOn: "Teste grátis até {date}",
            pastDueHint:
                "O último pagamento não foi aprovado. Atualize o cartão para manter a assinatura.",
            checkoutPending:
                "Confirmando o pagamento. A assinatura aparece aqui em instantes.",
            checkoutConfirmed: "Assinatura ativa.",
            checkoutCanceled:
                "Pagamento cancelado. Nenhuma cobrança foi feita.",
            checkoutPaymentPending:
                "Pedido recebido. A assinatura começa quando o pagamento for compensado.",
            pendingPaymentTitle: "Pagamento pendente",
            pendingPaymentBadge: "Aguardando",
            pendingPaymentDescription:
                "A cobrança foi enviada para o seu e-mail e o pagamento ainda está sendo confirmado. O prazo depende do método escolhido; o acesso é liberado assim que o pagamento for confirmado.",
            pendingPaymentAction: "Ver faturas",
            paymentPendingHint:
                "O último pagamento ainda está sendo compensado.",
            paymentFailed:
                "O pagamento não foi concluído e nada foi cobrado. Escolha um plano para tentar de novo.",
            withdrawals: {
                action: "Desistir da compra",
                actionLabel: "Desistir da compra: {name}",
                availableUntil: "Você pode desistir até {date}.",
                planAvailableUntil:
                    "Até {date}, você pode desistir e receber {amount} de volta.",
                checkError:
                    "Não foi possível verificar o prazo de desistência da assinatura.",
                loadError: "Não foi possível carregar as desistências.",
                requested: "Pedido de desistência recebido.",
                dialog: {
                    title: "Desistir de {name}?",
                    refund: "Você recebe {amount} de volta, pela mesma forma de pagamento.",
                    losesPurchase:
                        "O acesso ao que a compra liberou termina agora.",
                    losesCredits:
                        "Os créditos do pacote ({count}) saem do seu saldo agora.",
                    losesSubscription:
                        "A assinatura e o acesso aos recursos do plano terminam agora. Não haverá nova cobrança.",
                    laterCharges:
                        "Só a primeira cobrança é devolvida. Para as outras, fale com o suporte.",
                    confirm: "Confirmar desistência",
                    cancel: "Manter a compra",
                },
                spent: {
                    title: "Este pacote já foi usado",
                    description:
                        "Seu saldo é menor que os créditos do pacote, então o reembolso não é automático. Fale com o suporte para pedir uma análise.",
                    close: "Fechar",
                },
                support: "Falar com o suporte",
                section: {
                    title: "Desistências",
                    requestedOn: "Pedido em {date}",
                    retry: "Tentar de novo",
                    retryLabel: "Tentar de novo o reembolso: {name}",
                },
                status: {
                    requested: "Pedido recebido",
                    pending: "Reembolso em andamento",
                    requires_action: "Faltam seus dados",
                    succeeded: "Reembolsada",
                    failed: "Reembolso falhou",
                    canceled: "Reembolso cancelado",
                },
                hints: {
                    requested:
                        "Seu pedido está registrado, mas o reembolso ainda não foi enviado.",
                    pending: "O reembolso está sendo processado.",
                    requires_action:
                        "Confira seu e-mail: a Stripe pediu os dados bancários para devolver o valor.",
                    succeeded:
                        "O valor foi devolvido. O banco pode levar alguns dias para mostrar.",
                    failed: "O valor não foi devolvido. Fale com o suporte para receber de outra forma.",
                    canceled:
                        "O reembolso foi cancelado e o valor não foi devolvido. Fale com o suporte.",
                },
            },
            purchases: {
                title: "Compras avulsas",
                oneTimeLabel: "Pagamento único",
                buy: "Comprar",
                owned: "Comprado",
                historyTitle: "Suas compras",
                catalogLoadError:
                    "Não foi possível carregar os produtos à venda.",
                historyLoadError: "Não foi possível carregar as suas compras.",
                columns: {
                    product: "Produto",
                    amount: "Valor",
                    date: "Data",
                    status: "Situação",
                },
                status: {
                    pending: "Aguardando",
                    paid: "Paga",
                    failed: "Não concluída",
                    refunded: "Estornada",
                },
                notice: {
                    success:
                        "Recebemos a sua compra. O acesso é liberado assim que o pagamento for confirmado.",
                    canceled: "A compra foi cancelada e nada foi cobrado.",
                },
            },
            credits: {
                title: "Créditos",
                balanceLabel: "Saldo de créditos",
                negativeHint:
                    "Seu saldo ficou negativo por causa de um estorno. Compre um pacote para voltar a usar.",
                lowHint:
                    "Seu saldo está baixo. Compre um pacote para não ficar sem créditos.",
                packCreditsOne: "1 crédito",
                packCredits: "{count} créditos",
                buyPack: "Comprar créditos",
                historyTitle: "Extrato",
                historyEmpty: "Nenhuma movimentação ainda.",
                historyLoadError: "Não foi possível carregar o extrato.",
                balanceLoadError: "Não foi possível carregar o saldo.",
                columns: {
                    date: "Data",
                    description: "Descrição",
                    amount: "Créditos",
                    balanceAfter: "Saldo",
                },
                kinds: {
                    purchase: "Compra de pacote",
                    debit: "Uso",
                    reversal: "Devolução de uso",
                    refund: "Estorno de pacote",
                },
                reasons: {
                    entityCreate: "Criação de registro",
                    entityImport: "Importação de registros",
                    aiGeneration: "Geração com IA",
                },
            },
        },
        privacy: {
            deadline:
                "Pedidos enviados pelo canal de privacidade são respondidos em até 15 dias.",
            policyLink: "Ver a política de privacidade",
            export: {
                title: "Baixar meus dados",
                description:
                    "Gera um arquivo com o seu perfil, os seus registros e o histórico de ações da sua conta.",
                action: "Baixar meus dados",
                filenameHint:
                    "O download vem em JSON, um formato que outros sistemas conseguem ler.",
            },
            delete: {
                title: "Excluir minha conta",
                description:
                    "Apaga o seu perfil, os seus registros e o seu acesso. Não há como desfazer.",
                action: "Excluir minha conta",
                dialogTitle: "Excluir a sua conta?",
                dialogDescription:
                    "Os seus dados serão apagados e você perde o acesso na hora. Confirme com a sua senha.",
                currentPassword: "Senha atual",
                confirm: "Excluir para sempre",
                cancel: "Cancelar",
                unsupportedTitle: "Exclusão pelo canal de privacidade",
                unsupportedDescription:
                    "A sua conta entra com {provider} e não tem senha para confirmar a exclusão. Defina uma senha na aba Segurança ou peça a exclusão pelo canal de privacidade da política.",
                validation: {
                    required: "Informe a senha.",
                    min: "A senha deve ter ao menos 6 caracteres.",
                },
            },
        },
        messages: {
            profileUpdated: "Perfil atualizado.",
            passwordChanged: "Senha alterada. Entre novamente para continuar.",
            emailChangeRequested:
                "Link enviado para o novo e-mail. A troca acontece quando você abrir o link.",
            preferencesUpdated: "Preferências atualizadas.",
            sessionsRevoked: "Todas as sessões foram encerradas.",
            sessionRevoked: "Sessão encerrada.",
            otherSessionsRevoked: "As outras sessões foram encerradas.",
            dataExported: "Os seus dados foram baixados.",
            accountDeleted: "A sua conta foi excluída.",
            loadError: "Não foi possível carregar a sua conta.",
            passwordSet: "Senha definida. Entre de novo para continuar.",
            signInMethodLinked: "Conta {provider} vinculada.",
            signInMethodUnlinked: "Método de login removido.",
            passwordUnlinked: "Senha removida. Entre de novo para continuar.",
            passwordUnlinkedSessionsNotRevoked:
                'Senha removida, mas não conseguimos encerrar as outras sessões desta conta. Use "Sair de todos os dispositivos" nesta página para encerrá-las.',
        },
    },
    en: {
        title: "My account",
        subtitle: "Manage your details, your password and your preferences.",
        tabs: {
            profile: "Profile",
            security: "Security",
            preferences: "Preferences",
            billing: "Billing",
            privacy: "Privacy",
        },
        sectionNav: {
            label: "Account sections",
        },
        sections: {
            profile: "Your display details and the account email.",
            security:
                "How you sign in and where your account is signed in right now.",
            preferences: "How the panel looks for you.",
            billing: "Pick a plan or manage your subscription.",
            privacy:
                "Download a copy of your data or delete your account. Both actions apply to your account only.",
        },
        profile: {
            details: {
                title: "Personal details",
                description: "The name, phone and photo your team sees.",
            },
            emailDescription:
                "The address you sign in with and where account notices go.",
            displayName: "Display name",
            displayNamePlaceholder: "How you want to be called",
            phone: "Phone",
            phonePlaceholder: "+1 555 000-0000",
            email: "E-mail",
            emailChange: {
                action: "Change email",
                unsupported:
                    "This account signs in with {provider} and has no password. Set a password in the Security tab to change the email.",
                dialogTitle: "Change the account email",
                dialogDescription:
                    "We send a link to the new address. The email only changes when you open that link; until then, you keep signing in with the current one. The current address gets a notice.",
                newEmail: "New email",
                newEmailPlaceholder: "you@example.com",
                currentPassword: "Current password",
                confirm: "Send link",
                cancel: "Cancel",
                validation: {
                    emailRequired: "Enter the new email.",
                    emailInvalid: "Enter a valid email.",
                    emailMax: "The email can have at most 320 characters.",
                    emailSameAsCurrent:
                        "The new email is the same as the current one.",
                    passwordRequired: "Enter the password.",
                    passwordMin:
                        "The password must have at least 6 characters.",
                },
            },
            avatar: "Profile picture (URL)",
            avatarPlaceholder: "https://example.com/photo.jpg",
            avatarHint:
                "Provide the public image URL. With storage configured, file upload shows up here.",
            save: "Save",
            avatarUpload: {
                label: "Profile picture",
                choose: "Choose image",
                replace: "Replace image",
                remove: "Remove image",
                uploading: "Uploading…",
                hint: "JPG, PNG or WebP, up to 4 MB.",
                alt: "Profile picture preview",
                errors: {
                    tooLarge: "The image exceeds 4 MB.",
                    typeNotAllowed:
                        "Unsupported format. Choose JPG, PNG or WebP.",
                    failed: "The image could not be uploaded. Try again.",
                },
            },
            validation: {
                displayNameRequired: "Enter your display name.",
                displayNameMax: "The name can have at most 120 characters.",
                phoneInvalid:
                    "Enter a valid phone number (digits, spaces, +, - and parentheses).",
                avatarReference: "Enter a valid image URL.",
            },
        },
        security: {
            passwordTitle: "Password",
            description:
                "Changing your password ends every session, so you will need to sign in again.",
            currentPassword: "Current password",
            newPassword: "New password",
            confirmPassword: "Confirm new password",
            save: "Change password",
            signOutEverywhere: "Sign out everywhere",
            signOutEverywhereDescription:
                "Ends every session of this account, including this one.",
            signOutEverywhereConfirm:
                "Are you sure you want to end every session?",
            signOutEverywhereAction: "End sessions",
            signInMethods: {
                title: "Sign-in methods",
                description:
                    "Ways to sign in to this account. Keep at least one.",
                methods: {
                    password: "Email and password",
                    google: "Google",
                    github: "GitHub",
                    microsoft: "Microsoft",
                },
                linked: "Linked",
                notLinked: "Not linked",
                linkProvider: "Link {provider} account",
                unlink: "Unlink",
                unlinkAriaLabel: "Unlink {method}",
                lastMethodHint:
                    "This is the account's only sign-in method and cannot be removed.",
                unlinkDialog: {
                    title: "Unlink {method}?",
                    passwordWarning:
                        "Email and password will no longer open this account, and every session will be ended, this one included. Until you set a password again, the email cannot be changed and deleting the account goes through the privacy channel.",
                    googleWarning:
                        "Signing in with Google afterwards may not open this account. To use it again, link it from this screen.",
                    otherWarning:
                        "Signing in with this method afterwards may not open this account. To use it again, link it once more.",
                    confirm: "Unlink",
                    cancel: "Cancel",
                },
            },
            setPassword: {
                title: "Set a password",
                description:
                    "This account signs in only with {provider}. Set a password to also sign in with email and password. {provider} will ask you to confirm, and every session will be ended.",
                newPassword: "New password",
                confirmPassword: "Confirm new password",
                save: "Confirm with {provider} and set password",
            },
            sessions: {
                title: "Active sessions",
                description:
                    "Browsers where your account is signed in. Last use is updated every 15 minutes.",
                columns: {
                    device: "Device",
                    signedInAt: "Signed in",
                    lastSeenAt: "Last used",
                    actions: "Actions",
                },
                current: "This session",
                unknownDevice: "Unknown device",
                deviceTypes: {
                    desktop: "Computer",
                    mobile: "Phone",
                    tablet: "Tablet",
                },
                revoke: "End",
                revokeAriaLabel: "End the session on {device}",
                revokeOthers: "End other sessions",
                revokeOthersDescription:
                    "Keeps this session and ends the rest.",
                revokeOthersConfirm:
                    "Are you sure you want to end every other session?",
                revokeOthersAction: "End others",
                empty: "No active sessions.",
            },
            activity: {
                title: "Account activity",
                description: "What happened on your account, newest first.",
                columns: {
                    event: "What happened",
                    createdAt: "When",
                },
                empty: "No activity recorded yet.",
                actions: {
                    "impersonation.session":
                        "An administrator accessed your account to provide support",
                    "user.update": "Your profile was changed",
                    "user.delete": "Your account was deleted",
                    "account.sessions.revoke": "You ended every session",
                    "account.session.revoke": "You ended a session",
                    "account.sessions.revokeOthers":
                        "You ended the other sessions",
                    "account.password.change": "You changed your password",
                    "account.password.set": "You set a password",
                    "account.signInMethod.link": "You linked a sign-in method",
                    "account.signInMethod.unlink":
                        "You removed a sign-in method",
                    "account.secondFactor.enable":
                        "You turned on two-step verification",
                    "account.secondFactor.disable":
                        "You turned off two-step verification",
                    "account.secondFactor.recoveryRegenerate":
                        "You generated new recovery codes",
                    "account.secondFactor.recoveryUsed":
                        "You signed in with a recovery code",
                    "account.email.change": "You changed the account email",
                    "job.retry": "You retried a background job",
                    "account.data.export": "You downloaded a copy of your data",
                    "account.delete": "You deleted the account",
                    "organization.ownership.transfer":
                        "You transferred ownership of the team",
                    "organization.admin.grant":
                        "You made someone an organization admin",
                    "organization.admin.revoke":
                        "You made an organization admin a regular member",
                    "organization.invitation.send":
                        "You invited someone to the team",
                    "user.invitation.send": "You invited a user",
                    "user.invitation.accept":
                        "You accepted the invitation and created the account",
                    "organization.invitation.accept":
                        "You accepted the team invitation",
                    "organization.member.remove": "You removed a team member",
                    "organization.member.leave": "You left the team",
                    "user.create": "Your account was created",
                    "account.signUp": "You created the account",
                    "account.email.verify": "You confirmed your email",
                    "account.onboarding.complete":
                        "You finished the initial setup",
                    "subscription.activate": "Your subscription was activated",
                    "subscription.plan.change": "Your plan changed",
                    "subscription.cancellation.schedule":
                        "Your subscription cancellation was scheduled",
                    "subscription.end": "Your subscription ended",
                    "featureFlag.update": "Feature flag changed",
                    "announcement.create": "You published an announcement",
                    "announcement.update": "You changed an announcement",
                    "announcement.end": "You ended an announcement",
                    "waitlist.launchNotice.start":
                        "You started sending the launch notice",
                    "waitlist.delete": "You deleted the waitlist",
                    "plan.price.update": "You changed a plan price",
                },
                byOthers: {
                    "impersonation.session":
                        "An administrator accessed your account to provide support",
                    "user.update": "An administrator changed your profile",
                    "user.create": "An administrator created your account",
                    "organization.member.remove":
                        "You were removed from the team",
                    "organization.ownership.transfer":
                        "Ownership of the team was transferred to you",
                    "organization.admin.grant":
                        "You became an organization admin",
                    "organization.admin.revoke":
                        "You are no longer an organization admin",
                },
                byOthersFallback: "Someone else made a change to your account",
                unknownAction: "There was a change to your account",
            },
            secondFactor: {
                title: "Two-step verification",
                description:
                    "On top of the password, ask for a code from the authenticator app on your phone every time someone signs in.",
                enabledAt: "Turned on {date}",
                recentSignIn: {
                    description:
                        "To turn this on or off, or to replace the codes, sign in again. You come back to this tab and have 5 minutes to finish.",
                    action: "Sign in again",
                },
                recoveryRemaining: "Recovery codes left: {count}",
                recoveryLow:
                    "Only a few recovery codes are left. Generate new ones before they run out.",
                enable: "Turn on",
                disable: "Turn off",
                regenerate: "Generate new codes",
                loadError: "Two-step verification could not be loaded.",
                retry: "Try again",
                cancel: "Cancel",
                setup: {
                    title: "Turn on two-step verification",
                    stepSecret: {
                        description:
                            "Add an account in your authenticator app (Google Authenticator, 1Password, Authy…) with the key below, or open the link on your phone.",
                        keyLabel: "Setup key",
                        copy: "Copy key",
                        copied: "Key copied.",
                        openApp: "Open in authenticator app",
                        next: "Continue",
                    },
                    stepCode: {
                        description:
                            "Enter the 6-digit code the app shows now. Confirming ends this account's other sessions.",
                        codeLabel: "App code",
                        confirm: "Confirm",
                    },
                    stepRecovery: {
                        title: "Save your recovery codes",
                        description:
                            "If you lose your phone, each code below signs you in once. They will not be shown again.",
                        listLabel: "Recovery codes",
                        copy: "Copy codes",
                        copied: "Codes copied.",
                        download: "Download .txt",
                        acknowledge: "I saved the codes somewhere safe",
                        done: "Done",
                    },
                    expired: "Setup expired. Start again to get a new key.",
                },
                disableDialog: {
                    title: "Turn off two-step verification?",
                    description:
                        "The account goes back to asking only for the first sign-in method. Confirm with an app code or a recovery code.",
                    codeLabel: "App or recovery code",
                    confirm: "Turn off",
                },
                regenerateDialog: {
                    title: "Generate new recovery codes?",
                    description:
                        "The current codes stop working. Confirm with an app code.",
                    codeLabel: "App code",
                    confirm: "Generate",
                },
                toasts: {
                    enabled: "Two-step verification turned on.",
                    disabled: "Two-step verification turned off.",
                    regenerated: "New recovery codes generated.",
                },
                validation: {
                    codeLength: "Enter all 6 digits of the code.",
                    codeRequired: "Enter a code.",
                },
            },
            cancel: "Cancel",
            validation: {
                required: "Enter the password.",
                min: "The password must have at least 6 characters.",
                newPasswordMin:
                    "The new password must have at least 8 characters.",
                mismatch: "The passwords do not match.",
            },
        },
        preferences: {
            title: "Preferences",
            description:
                "Theme and language follow your account on any device.",
            theme: "Theme",
            themeOptions: {
                light: "Light",
                dark: "Dark",
                system: "System",
            },
            language: "Language",
            reengagementEmails: "Re-engagement emails",
            reengagementEmailsHint:
                "An email reminder when you haven't signed in for a while.",
            save: "Save preferences",
        },
        billing: {
            emptyTitle: "Billing coming soon",
            emptyDescription:
                "Plans, subscription and invoices will show up here once billing is enabled.",
            plansTitle: "Plans",
            noPlans: "No plans available right now.",
            loadError: "We couldn't load the plans.",
            subscribe: "Subscribe",
            chosenPlan: "Selected plan",
            manage: "Manage subscription",
            currentPlan: "Current plan",
            unknownPlan: "Subscribed plan",
            pricePerInterval: "{price} / {interval}",
            pricePerIntervals: "{price} every {count} {interval}",
            interval: {
                day: { one: "day", other: "days" },
                week: { one: "week", other: "weeks" },
                month: { one: "month", other: "months" },
                year: { one: "year", other: "years" },
            },
            status: {
                active: "Active",
                trialing: "Trial",
                past_due: "Payment due",
                unpaid: "Unpaid",
                paused: "Paused",
                incomplete: "Incomplete",
                incomplete_expired: "Expired",
                canceled: "Canceled",
            },
            renewsOn: "Renews on {date}",
            endsOn: "Ends on {date}",
            trialEndsOn: "Free trial until {date}",
            pastDueHint:
                "Your last payment was declined. Update your card to keep the subscription.",
            checkoutPending:
                "Confirming your payment. Your subscription will show up here in a moment.",
            checkoutConfirmed: "Subscription active.",
            checkoutCanceled: "Payment canceled. You were not charged.",
            checkoutPaymentPending:
                "Order received. Your subscription starts once the payment clears.",
            pendingPaymentTitle: "Payment pending",
            pendingPaymentBadge: "Waiting",
            pendingPaymentDescription:
                "The payment details were sent to your email and the payment is still being confirmed. How long it takes depends on the method you chose; access starts as soon as the payment is confirmed.",
            pendingPaymentAction: "View invoices",
            paymentPendingHint: "Your last payment is still clearing.",
            paymentFailed:
                "The payment did not go through and you were not charged. Choose a plan to try again.",
            withdrawals: {
                action: "Withdraw from purchase",
                actionLabel: "Withdraw from purchase: {name}",
                availableUntil: "You can withdraw until {date}.",
                planAvailableUntil:
                    "Until {date}, you can withdraw and get {amount} back.",
                checkError:
                    "We couldn't check the withdrawal period of your subscription.",
                loadError: "We couldn't load your withdrawals.",
                requested: "Withdrawal request received.",
                dialog: {
                    title: "Withdraw from {name}?",
                    refund: "You get {amount} back through the same payment method.",
                    losesPurchase:
                        "Access to what this purchase unlocked ends now.",
                    losesCredits:
                        "The credits in this pack ({count}) leave your balance now.",
                    losesSubscription:
                        "Your subscription and access to the plan's features end now. You won't be charged again.",
                    laterCharges:
                        "Only the first charge is refunded. Contact support about the others.",
                    confirm: "Confirm withdrawal",
                    cancel: "Keep purchase",
                },
                spent: {
                    title: "This pack has been used",
                    description:
                        "Your balance is lower than the credits in this pack, so the refund isn't automatic. Contact support to have it reviewed.",
                    close: "Close",
                },
                support: "Contact support",
                section: {
                    title: "Withdrawals",
                    requestedOn: "Requested on {date}",
                    retry: "Try again",
                    retryLabel: "Try the refund again: {name}",
                },
                status: {
                    requested: "Request received",
                    pending: "Refund in progress",
                    requires_action: "Details needed",
                    succeeded: "Refunded",
                    failed: "Refund failed",
                    canceled: "Refund canceled",
                },
                hints: {
                    requested:
                        "Your request is on record, but the refund hasn't been sent yet.",
                    pending: "The refund is being processed.",
                    requires_action:
                        "Check your email: Stripe asked for the bank details needed to return the money.",
                    succeeded:
                        "The money was returned. Your bank may take a few days to show it.",
                    failed: "The money was not returned. Contact support to receive it another way.",
                    canceled:
                        "The refund was canceled and the money was not returned. Contact support.",
                },
            },
            purchases: {
                title: "One-time purchases",
                oneTimeLabel: "One-time payment",
                buy: "Buy",
                owned: "Purchased",
                historyTitle: "Your purchases",
                catalogLoadError: "We couldn't load the products on sale.",
                historyLoadError: "We couldn't load your purchases.",
                columns: {
                    product: "Product",
                    amount: "Amount",
                    date: "Date",
                    status: "Status",
                },
                status: {
                    pending: "Pending",
                    paid: "Paid",
                    failed: "Not completed",
                    refunded: "Refunded",
                },
                notice: {
                    success:
                        "We received your purchase. Access is granted as soon as the payment is confirmed.",
                    canceled:
                        "The purchase was canceled and you were not charged.",
                },
            },
            credits: {
                title: "Credits",
                balanceLabel: "Credit balance",
                negativeHint:
                    "Your balance went negative because of a refund. Buy a pack to keep going.",
                lowHint:
                    "Your balance is low. Buy a pack so you don't run out of credits.",
                packCreditsOne: "1 credit",
                packCredits: "{count} credits",
                buyPack: "Buy credits",
                historyTitle: "Statement",
                historyEmpty: "No activity yet.",
                historyLoadError: "We couldn't load your statement.",
                balanceLoadError: "We couldn't load your balance.",
                columns: {
                    date: "Date",
                    description: "Description",
                    amount: "Credits",
                    balanceAfter: "Balance",
                },
                kinds: {
                    purchase: "Pack purchase",
                    debit: "Usage",
                    reversal: "Usage returned",
                    refund: "Pack refund",
                },
                reasons: {
                    entityCreate: "Record created",
                    entityImport: "Records imported",
                    aiGeneration: "AI generation",
                },
            },
        },
        privacy: {
            deadline:
                "Requests sent through the privacy channel are answered within 15 days.",
            policyLink: "Read the privacy policy",
            export: {
                title: "Download my data",
                description:
                    "Builds a file with your profile, your records and the history of actions on your account.",
                action: "Download my data",
                filenameHint:
                    "The download comes as JSON, a format other systems can read.",
            },
            delete: {
                title: "Delete my account",
                description:
                    "Erases your profile, your records and your access. This cannot be undone.",
                action: "Delete my account",
                dialogTitle: "Delete your account?",
                dialogDescription:
                    "Your data will be erased and you lose access right away. Confirm with your password.",
                currentPassword: "Current password",
                confirm: "Delete forever",
                cancel: "Cancel",
                unsupportedTitle: "Deletion through the privacy channel",
                unsupportedDescription:
                    "Your account signs in with {provider} and has no password to confirm the deletion. Set a password in the Security tab, or ask for the deletion through the privacy channel in the policy.",
                validation: {
                    required: "Enter the password.",
                    min: "The password must have at least 6 characters.",
                },
            },
        },
        messages: {
            profileUpdated: "Profile updated.",
            passwordChanged: "Password changed. Sign in again to continue.",
            emailChangeRequested:
                "Link sent to the new email. The change happens when you open the link.",
            preferencesUpdated: "Preferences updated.",
            sessionsRevoked: "Every session has been ended.",
            sessionRevoked: "Session ended.",
            otherSessionsRevoked: "The other sessions have been ended.",
            dataExported: "Your data has been downloaded.",
            accountDeleted: "Your account has been deleted.",
            loadError: "Your account could not be loaded.",
            passwordSet: "Password set. Sign in again to continue.",
            signInMethodLinked: "{provider} account linked.",
            signInMethodUnlinked: "Sign-in method removed.",
            passwordUnlinked: "Password removed. Sign in again to continue.",
            passwordUnlinkedSessionsNotRevoked:
                'Password removed, but we could not end the other sessions of this account. Use "Sign out everywhere" on this page to end them.',
        },
    },
    es: {
        title: "Mi cuenta",
        subtitle: "Gestiona tus datos, tu contraseña y tus preferencias.",
        tabs: {
            profile: "Perfil",
            security: "Seguridad",
            preferences: "Preferencias",
            billing: "Facturación",
            privacy: "Privacidad",
        },
        sectionNav: {
            label: "Secciones de la cuenta",
        },
        sections: {
            profile: "Tus datos de perfil y el correo de la cuenta.",
            security:
                "Cómo inicias sesión y dónde está abierta tu cuenta ahora.",
            preferences: "Cómo se ve el panel para ti.",
            billing: "Elige un plan o gestiona tu suscripción.",
            privacy:
                "Descarga una copia de tus datos o elimina tu cuenta. Ambas acciones se aplican solo a tu cuenta.",
        },
        profile: {
            details: {
                title: "Datos personales",
                description:
                    "El nombre, el teléfono y la foto que ve tu equipo.",
            },
            emailDescription:
                "La dirección con la que inicias sesión y donde llegan los avisos de la cuenta.",
            displayName: "Nombre visible",
            displayNamePlaceholder: "Cómo quieres que te llamen",
            phone: "Teléfono",
            phonePlaceholder: "+34 600 000 000",
            email: "Correo electrónico",
            emailChange: {
                action: "Cambiar correo",
                unsupported:
                    "Esta cuenta entra con {provider} y no tiene contraseña. Define una contraseña en la pestaña Seguridad para cambiar el correo.",
                dialogTitle: "Cambiar el correo de la cuenta",
                dialogDescription:
                    "Enviamos un enlace a la nueva dirección. El correo solo cambia cuando abras ese enlace; hasta entonces, sigues entrando con el actual. La dirección actual recibe un aviso.",
                newEmail: "Nuevo correo",
                newEmailPlaceholder: "tu@ejemplo.com",
                currentPassword: "Contraseña actual",
                confirm: "Enviar enlace",
                cancel: "Cancelar",
                validation: {
                    emailRequired: "Indica el nuevo correo.",
                    emailInvalid: "Indica un correo válido.",
                    emailMax:
                        "El correo puede tener como máximo 320 caracteres.",
                    emailSameAsCurrent: "El nuevo correo es igual al actual.",
                    passwordRequired: "Indica la contraseña.",
                    passwordMin:
                        "La contraseña debe tener al menos 6 caracteres.",
                },
            },
            avatar: "Foto de perfil (URL)",
            avatarPlaceholder: "https://ejemplo.com/foto.jpg",
            avatarHint:
                "Indica la URL pública de la imagen. Con el storage configurado, la subida de archivo aparece aquí.",
            save: "Guardar",
            avatarUpload: {
                label: "Foto de perfil",
                choose: "Elegir imagen",
                replace: "Cambiar imagen",
                remove: "Quitar imagen",
                uploading: "Subiendo…",
                hint: "JPG, PNG o WebP, hasta 4 MB.",
                alt: "Vista previa de la foto de perfil",
                errors: {
                    tooLarge: "La imagen supera los 4 MB.",
                    typeNotAllowed:
                        "Formato no admitido. Elige JPG, PNG o WebP.",
                    failed: "No se pudo subir la imagen. Inténtalo de nuevo.",
                },
            },
            validation: {
                displayNameRequired: "Indica el nombre visible.",
                displayNameMax:
                    "El nombre puede tener como máximo 120 caracteres.",
                phoneInvalid:
                    "Indica un teléfono válido (dígitos, espacios, +, - y paréntesis).",
                avatarReference: "Indica una URL de imagen válida.",
            },
        },
        security: {
            passwordTitle: "Contraseña",
            description:
                "Al cambiar la contraseña se cierran todas las sesiones y deberás entrar de nuevo.",
            currentPassword: "Contraseña actual",
            newPassword: "Nueva contraseña",
            confirmPassword: "Confirmar nueva contraseña",
            save: "Cambiar contraseña",
            signOutEverywhere: "Cerrar sesión en todos los dispositivos",
            signOutEverywhereDescription:
                "Cierra todas las sesiones de esta cuenta, incluida la actual.",
            signOutEverywhereConfirm:
                "¿Seguro que quieres cerrar todas las sesiones?",
            signOutEverywhereAction: "Cerrar sesiones",
            signInMethods: {
                title: "Métodos de inicio de sesión",
                description:
                    "Formas de entrar en esta cuenta. Mantén al menos una.",
                methods: {
                    password: "Correo y contraseña",
                    google: "Google",
                    github: "GitHub",
                    microsoft: "Microsoft",
                },
                linked: "Vinculado",
                notLinked: "No vinculado",
                linkProvider: "Vincular cuenta de {provider}",
                unlink: "Desvincular",
                unlinkAriaLabel: "Desvincular {method}",
                lastMethodHint:
                    "Es el único método de inicio de sesión de la cuenta y no se puede quitar.",
                unlinkDialog: {
                    title: "¿Desvincular {method}?",
                    passwordWarning:
                        "El correo y la contraseña dejarán de abrir esta cuenta y se cerrarán todas las sesiones, incluida esta. Hasta que definas una contraseña de nuevo, no podrás cambiar el correo y la eliminación de la cuenta pasará por el canal de privacidad.",
                    googleWarning:
                        "Entrar con Google después de esto puede no abrir esta cuenta. Para volver a usarlo, vincúlalo desde esta pantalla.",
                    otherWarning:
                        "Entrar con este método después de esto puede no abrir esta cuenta. Para volver a usarlo, vincúlalo otra vez.",
                    confirm: "Desvincular",
                    cancel: "Cancelar",
                },
            },
            setPassword: {
                title: "Definir contraseña",
                description:
                    "Esta cuenta entra solo con {provider}. Define una contraseña para entrar también con correo y contraseña. {provider} pedirá confirmación y se cerrarán todas las sesiones.",
                newPassword: "Nueva contraseña",
                confirmPassword: "Confirmar nueva contraseña",
                save: "Confirmar con {provider} y definir contraseña",
            },
            sessions: {
                title: "Sesiones activas",
                description:
                    "Navegadores en los que tu cuenta tiene la sesión iniciada. El último uso se actualiza cada 15 minutos.",
                columns: {
                    device: "Dispositivo",
                    signedInAt: "Inició sesión",
                    lastSeenAt: "Último uso",
                    actions: "Acciones",
                },
                current: "Esta sesión",
                unknownDevice: "Dispositivo desconocido",
                deviceTypes: {
                    desktop: "Computadora",
                    mobile: "Celular",
                    tablet: "Tableta",
                },
                revoke: "Cerrar",
                revokeAriaLabel: "Cerrar la sesión en {device}",
                revokeOthers: "Cerrar las otras sesiones",
                revokeOthersDescription:
                    "Mantiene esta sesión y cierra las demás.",
                revokeOthersConfirm:
                    "¿Seguro que quieres cerrar todas las otras sesiones?",
                revokeOthersAction: "Cerrar otras",
                empty: "No hay sesiones activas.",
            },
            activity: {
                title: "Actividad de la cuenta",
                description:
                    "Lo que pasó en tu cuenta, de lo más reciente a lo más antiguo.",
                columns: {
                    event: "Qué pasó",
                    createdAt: "Cuándo",
                },
                empty: "Todavía no hay actividad registrada.",
                actions: {
                    "impersonation.session":
                        "Un administrador accedió a tu cuenta para darte soporte",
                    "user.update": "Tu perfil fue modificado",
                    "user.delete": "Tu cuenta fue eliminada",
                    "account.sessions.revoke": "Cerraste todas las sesiones",
                    "account.session.revoke": "Cerraste una sesión",
                    "account.sessions.revokeOthers":
                        "Cerraste las otras sesiones",
                    "account.password.change": "Cambiaste tu contraseña",
                    "account.password.set": "Definiste una contraseña",
                    "account.signInMethod.link":
                        "Vinculaste un método de inicio de sesión",
                    "account.signInMethod.unlink":
                        "Quitaste un método de inicio de sesión",
                    "account.secondFactor.enable":
                        "Activaste la verificación en dos pasos",
                    "account.secondFactor.disable":
                        "Desactivaste la verificación en dos pasos",
                    "account.secondFactor.recoveryRegenerate":
                        "Generaste nuevos códigos de recuperación",
                    "account.secondFactor.recoveryUsed":
                        "Iniciaste sesión con un código de recuperación",
                    "account.email.change": "Cambiaste el correo de la cuenta",
                    "job.retry": "Reintentaste una tarea en segundo plano",
                    "account.data.export": "Descargaste una copia de tus datos",
                    "account.delete": "Eliminaste la cuenta",
                    "organization.ownership.transfer":
                        "Transferiste la propiedad del equipo",
                    "organization.admin.grant":
                        "Hiciste a alguien administrador de la organización",
                    "organization.admin.revoke":
                        "Hiciste miembro común a un administrador de la organización",
                    "organization.invitation.send":
                        "Invitaste a alguien al equipo",
                    "user.invitation.send": "Invitaste a un usuario",
                    "user.invitation.accept":
                        "Aceptaste la invitación y creaste la cuenta",
                    "organization.invitation.accept":
                        "Aceptaste la invitación al equipo",
                    "organization.member.remove":
                        "Quitaste a un miembro del equipo",
                    "organization.member.leave": "Saliste del equipo",
                    "user.create": "Tu cuenta fue creada",
                    "account.signUp": "Creaste la cuenta",
                    "account.email.verify": "Confirmaste tu correo",
                    "account.onboarding.complete":
                        "Terminaste la configuración inicial",
                    "subscription.activate": "Tu suscripción fue activada",
                    "subscription.plan.change": "Tu plan cambió",
                    "subscription.cancellation.schedule":
                        "Se programó la cancelación de tu suscripción",
                    "subscription.end": "Tu suscripción terminó",
                    "featureFlag.update": "Control de función modificado",
                    "announcement.create": "Publicaste un aviso",
                    "announcement.update": "Modificaste un aviso",
                    "announcement.end": "Finalizaste un aviso",
                    "waitlist.launchNotice.start":
                        "Iniciaste el envío del aviso de lanzamiento",
                    "waitlist.delete": "Borraste la lista de espera",
                    "plan.price.update": "Cambiaste el precio de un plan",
                },
                byOthers: {
                    "impersonation.session":
                        "Un administrador accedió a tu cuenta para darte soporte",
                    "user.update": "Un administrador modificó tu perfil",
                    "user.create": "Un administrador creó tu cuenta",
                    "organization.member.remove": "Te quitaron del equipo",
                    "organization.ownership.transfer":
                        "Te transfirieron la propiedad del equipo",
                    "organization.admin.grant":
                        "Te hicieron administrador de la organización",
                    "organization.admin.revoke":
                        "Dejaste de ser administrador de la organización",
                },
                byOthersFallback: "Otra persona hizo un cambio en tu cuenta",
                unknownAction: "Hubo un cambio en tu cuenta",
            },
            secondFactor: {
                title: "Verificación en dos pasos",
                description:
                    "Además de la contraseña, pide un código de la app de autenticación de tu teléfono cada vez que alguien inicie sesión.",
                enabledAt: "Activada el {date}",
                recentSignIn: {
                    description:
                        "Para activar, desactivar o cambiar los códigos, vuelve a iniciar sesión. Regresarás a esta pestaña y tendrás 5 minutos para terminar.",
                    action: "Iniciar sesión de nuevo",
                },
                recoveryRemaining: "Códigos de recuperación restantes: {count}",
                recoveryLow:
                    "Quedan pocos códigos de recuperación. Genera nuevos antes de que se acaben.",
                enable: "Activar",
                disable: "Desactivar",
                regenerate: "Generar códigos nuevos",
                loadError: "No se pudo cargar la verificación en dos pasos.",
                retry: "Intentar de nuevo",
                cancel: "Cancelar",
                setup: {
                    title: "Activar la verificación en dos pasos",
                    stepSecret: {
                        description:
                            "Agrega una cuenta en tu app de autenticación (Google Authenticator, 1Password, Authy…) con la clave de abajo, o abre el enlace en el teléfono.",
                        keyLabel: "Clave de configuración",
                        copy: "Copiar clave",
                        copied: "Clave copiada.",
                        openApp: "Abrir en la app de autenticación",
                        next: "Continuar",
                    },
                    stepCode: {
                        description:
                            "Escribe el código de 6 dígitos que muestra la app ahora. Al confirmar, se cierran las otras sesiones de esta cuenta.",
                        codeLabel: "Código de la app",
                        confirm: "Confirmar",
                    },
                    stepRecovery: {
                        title: "Guarda tus códigos de recuperación",
                        description:
                            "Si pierdes el teléfono, cada código de abajo te deja entrar una vez. No se vuelven a mostrar.",
                        listLabel: "Códigos de recuperación",
                        copy: "Copiar códigos",
                        copied: "Códigos copiados.",
                        download: "Descargar .txt",
                        acknowledge: "Guardé los códigos en un lugar seguro",
                        done: "Terminar",
                    },
                    expired:
                        "La activación expiró. Empieza de nuevo para generar otra clave.",
                },
                disableDialog: {
                    title: "¿Desactivar la verificación en dos pasos?",
                    description:
                        "La cuenta vuelve a pedir solo el primer método de inicio de sesión. Confirma con un código de la app o un código de recuperación.",
                    codeLabel: "Código de la app o de recuperación",
                    confirm: "Desactivar",
                },
                regenerateDialog: {
                    title: "¿Generar códigos de recuperación nuevos?",
                    description:
                        "Los códigos actuales dejan de funcionar. Confirma con un código de la app.",
                    codeLabel: "Código de la app",
                    confirm: "Generar",
                },
                toasts: {
                    enabled: "Verificación en dos pasos activada.",
                    disabled: "Verificación en dos pasos desactivada.",
                    regenerated: "Códigos de recuperación nuevos generados.",
                },
                validation: {
                    codeLength: "Escribe los 6 dígitos del código.",
                    codeRequired: "Escribe un código.",
                },
            },
            cancel: "Cancelar",
            validation: {
                required: "Indica la contraseña.",
                min: "La contraseña debe tener al menos 6 caracteres.",
                newPasswordMin:
                    "La nueva contraseña debe tener al menos 8 caracteres.",
                mismatch: "Las contraseñas no coinciden.",
            },
        },
        preferences: {
            title: "Preferencias",
            description:
                "El tema y el idioma acompañan a tu cuenta en cualquier dispositivo.",
            theme: "Tema",
            themeOptions: {
                light: "Claro",
                dark: "Oscuro",
                system: "Sistema",
            },
            language: "Idioma",
            reengagementEmails: "Correos de regreso",
            reengagementEmailsHint:
                "Un recordatorio por correo cuando pasas un tiempo sin entrar.",
            save: "Guardar preferencias",
        },
        billing: {
            emptyTitle: "Facturación próximamente",
            emptyDescription:
                "Planes, suscripción y facturas aparecerán aquí cuando se active la facturación.",
            plansTitle: "Planes",
            noPlans: "No hay planes disponibles por ahora.",
            loadError: "No pudimos cargar los planes.",
            subscribe: "Suscribirse",
            chosenPlan: "Plan elegido",
            manage: "Gestionar suscripción",
            currentPlan: "Plan actual",
            unknownPlan: "Plan contratado",
            pricePerInterval: "{price} / {interval}",
            pricePerIntervals: "{price} cada {count} {interval}",
            interval: {
                day: { one: "día", other: "días" },
                week: { one: "semana", other: "semanas" },
                month: { one: "mes", other: "meses" },
                year: { one: "año", other: "años" },
            },
            status: {
                active: "Activa",
                trialing: "En prueba",
                past_due: "Pago pendiente",
                unpaid: "Impaga",
                paused: "Pausada",
                incomplete: "Incompleta",
                incomplete_expired: "Vencida",
                canceled: "Cancelada",
            },
            renewsOn: "Se renueva el {date}",
            endsOn: "Termina el {date}",
            trialEndsOn: "Prueba gratis hasta el {date}",
            pastDueHint:
                "Tu último pago fue rechazado. Actualiza la tarjeta para mantener la suscripción.",
            checkoutPending:
                "Confirmando el pago. La suscripción aparecerá aquí en unos instantes.",
            checkoutConfirmed: "Suscripción activa.",
            checkoutCanceled: "Pago cancelado. No se realizó ningún cobro.",
            checkoutPaymentPending:
                "Pedido recibido. La suscripción empieza cuando se acredite el pago.",
            pendingPaymentTitle: "Pago pendiente",
            pendingPaymentBadge: "En espera",
            pendingPaymentDescription:
                "Los datos del cobro se enviaron a tu correo y el pago todavía se está confirmando. El plazo depende del método elegido; el acceso se habilita en cuanto se confirme el pago.",
            pendingPaymentAction: "Ver facturas",
            paymentPendingHint: "Tu último pago todavía se está acreditando.",
            paymentFailed:
                "El pago no se completó y no se realizó ningún cobro. Elige un plan para intentarlo de nuevo.",
            withdrawals: {
                action: "Desistir de la compra",
                actionLabel: "Desistir de la compra: {name}",
                availableUntil: "Puedes desistir hasta el {date}.",
                planAvailableUntil:
                    "Hasta el {date}, puedes desistir y recuperar {amount}.",
                checkError:
                    "No pudimos comprobar el plazo para desistir de la suscripción.",
                loadError: "No pudimos cargar tus desistimientos.",
                requested: "Recibimos tu solicitud de desistimiento.",
                dialog: {
                    title: "¿Desistir de {name}?",
                    refund: "Recuperas {amount} por el mismo medio de pago.",
                    losesPurchase:
                        "El acceso a lo que habilitó la compra termina ahora.",
                    losesCredits:
                        "Los créditos del paquete ({count}) salen de tu saldo ahora.",
                    losesSubscription:
                        "La suscripción y el acceso a las funciones del plan terminan ahora. No habrá más cobros.",
                    laterCharges:
                        "Solo se devuelve el primer cobro. Para los demás, contacta con soporte.",
                    confirm: "Confirmar desistimiento",
                    cancel: "Mantener la compra",
                },
                spent: {
                    title: "Este paquete ya se usó",
                    description:
                        "Tu saldo es menor que los créditos del paquete, así que el reembolso no es automático. Contacta con soporte para que lo revisen.",
                    close: "Cerrar",
                },
                support: "Contactar con soporte",
                section: {
                    title: "Desistimientos",
                    requestedOn: "Solicitado el {date}",
                    retry: "Intentar de nuevo",
                    retryLabel: "Intentar de nuevo el reembolso: {name}",
                },
                status: {
                    requested: "Solicitud recibida",
                    pending: "Reembolso en curso",
                    requires_action: "Faltan tus datos",
                    succeeded: "Reembolsada",
                    failed: "El reembolso falló",
                    canceled: "Reembolso cancelado",
                },
                hints: {
                    requested:
                        "Tu solicitud está registrada, pero el reembolso aún no se envió.",
                    pending: "El reembolso se está procesando.",
                    requires_action:
                        "Revisa tu correo: Stripe te pidió los datos bancarios para devolver el importe.",
                    succeeded:
                        "El importe fue devuelto. El banco puede tardar unos días en mostrarlo.",
                    failed: "El importe no fue devuelto. Contacta con soporte para recibirlo de otra forma.",
                    canceled:
                        "El reembolso se canceló y el importe no fue devuelto. Contacta con soporte.",
                },
            },
            purchases: {
                title: "Compras únicas",
                oneTimeLabel: "Pago único",
                buy: "Comprar",
                owned: "Comprado",
                historyTitle: "Tus compras",
                catalogLoadError: "No pudimos cargar los productos a la venta.",
                historyLoadError: "No pudimos cargar tus compras.",
                columns: {
                    product: "Producto",
                    amount: "Importe",
                    date: "Fecha",
                    status: "Estado",
                },
                status: {
                    pending: "Pendiente",
                    paid: "Pagada",
                    failed: "No completada",
                    refunded: "Reembolsada",
                },
                notice: {
                    success:
                        "Recibimos tu compra. El acceso se habilita en cuanto se confirme el pago.",
                    canceled:
                        "La compra se canceló y no se realizó ningún cobro.",
                },
            },
            credits: {
                title: "Créditos",
                balanceLabel: "Saldo de créditos",
                negativeHint:
                    "Tu saldo quedó negativo por un reembolso. Compra un paquete para volver a usarlo.",
                lowHint:
                    "Tu saldo está bajo. Compra un paquete para no quedarte sin créditos.",
                packCreditsOne: "1 crédito",
                packCredits: "{count} créditos",
                buyPack: "Comprar créditos",
                historyTitle: "Movimientos",
                historyEmpty: "Todavía no hay movimientos.",
                historyLoadError: "No pudimos cargar tus movimientos.",
                balanceLoadError: "No pudimos cargar tu saldo.",
                columns: {
                    date: "Fecha",
                    description: "Descripción",
                    amount: "Créditos",
                    balanceAfter: "Saldo",
                },
                kinds: {
                    purchase: "Compra de paquete",
                    debit: "Uso",
                    reversal: "Uso devuelto",
                    refund: "Reembolso de paquete",
                },
                reasons: {
                    entityCreate: "Registro creado",
                    entityImport: "Importación de registros",
                    aiGeneration: "Generación con IA",
                },
            },
        },
        privacy: {
            deadline:
                "Las solicitudes enviadas por el canal de privacidad se responden en un plazo de 15 días.",
            policyLink: "Ver la política de privacidad",
            export: {
                title: "Descargar mis datos",
                description:
                    "Genera un archivo con tu perfil, tus registros y el historial de acciones de tu cuenta.",
                action: "Descargar mis datos",
                filenameHint:
                    "La descarga llega en JSON, un formato que otros sistemas pueden leer.",
            },
            delete: {
                title: "Eliminar mi cuenta",
                description:
                    "Borra tu perfil, tus registros y tu acceso. No se puede deshacer.",
                action: "Eliminar mi cuenta",
                dialogTitle: "¿Eliminar tu cuenta?",
                dialogDescription:
                    "Tus datos se borrarán y perderás el acceso de inmediato. Confirma con tu contraseña.",
                currentPassword: "Contraseña actual",
                confirm: "Eliminar para siempre",
                cancel: "Cancelar",
                unsupportedTitle: "Eliminación por el canal de privacidad",
                unsupportedDescription:
                    "Tu cuenta entra con {provider} y no tiene contraseña para confirmar la eliminación. Define una contraseña en la pestaña Seguridad o solicítala por el canal de privacidad de la política.",
                validation: {
                    required: "Indica la contraseña.",
                    min: "La contraseña debe tener al menos 6 caracteres.",
                },
            },
        },
        messages: {
            profileUpdated: "Perfil actualizado.",
            passwordChanged:
                "Contraseña cambiada. Vuelve a entrar para continuar.",
            emailChangeRequested:
                "Enlace enviado al nuevo correo. El cambio ocurre cuando abras el enlace.",
            preferencesUpdated: "Preferencias actualizadas.",
            sessionsRevoked: "Se cerraron todas las sesiones.",
            sessionRevoked: "Sesión cerrada.",
            otherSessionsRevoked: "Se cerraron las otras sesiones.",
            dataExported: "Tus datos se han descargado.",
            accountDeleted: "Tu cuenta se ha eliminado.",
            loadError: "No se pudo cargar tu cuenta.",
            passwordSet: "Contraseña definida. Vuelve a entrar para continuar.",
            signInMethodLinked: "Cuenta de {provider} vinculada.",
            signInMethodUnlinked: "Método de inicio de sesión quitado.",
            passwordUnlinked:
                "Contraseña quitada. Vuelve a entrar para continuar.",
            passwordUnlinkedSessionsNotRevoked:
                'Contraseña quitada, pero no pudimos cerrar las otras sesiones de esta cuenta. Usa "Cerrar sesión en todos los dispositivos" en esta página para cerrarlas.',
        },
    },
};

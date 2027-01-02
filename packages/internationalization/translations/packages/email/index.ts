export const emailTranslations = {
    "pt-br": {
        layout: {
            signature: "Equipe {brand}",
            footerNote:
                "Você recebeu este e-mail porque tem uma conta em {brand}.",
            fallbackUrlLabel:
                "Se o botão não funcionar, copie e cole este endereço no navegador:",
            supportNote: "Dúvidas? Escreva para {supportEmail}.",
        },
        welcome: {
            subject: "Boas-vindas a {brand}",
            preview: "Sua conta em {brand} está pronta",
            title: "Olá, {name}!",
            body: "Sua conta foi criada e já está pronta para uso. A partir de agora você pode entrar no painel e começar a configurar o que precisa.",
            cta: "Acessar o painel",
        },
        actionLink: {
            inviteeFooterNote:
                "Você recebeu este e-mail porque alguém convidou você para {brand}.",
            ignoreNote:
                "Se você não pediu isso, ignore este e-mail — nada será alterado.",
            actions: {
                confirmAccess: {
                    subject: "Seu acesso a {brand} está pronto",
                    preview: "Confirme seu acesso a {brand}",
                    title: "Olá, {name}! Seu acesso está pronto",
                    body: "Use o botão abaixo para entrar no painel. O link é pessoal e tem prazo de validade.",
                    cta: "Entrar no painel",
                },
                resetPassword: {
                    subject: "Redefinir sua senha em {brand}",
                    preview: "Escolha uma senha nova para {brand}",
                    title: "Pedido de nova senha",
                    body: "Recebemos um pedido para redefinir a senha da sua conta. Use o botão abaixo para escolher uma senha nova. O link é pessoal e tem prazo de validade.",
                    cta: "Escolher senha nova",
                },
                verifyEmail: {
                    subject: "Confirme seu e-mail em {brand}",
                    preview: "Confirme seu endereço de e-mail em {brand}",
                    title: "Confirme seu e-mail",
                    body: "Falta um passo: confirme que este endereço é seu para garantir o acesso à conta e o recebimento de avisos importantes. O link é pessoal e tem prazo de validade.",
                    cta: "Confirmar meu e-mail",
                },
                changeEmail: {
                    subject: "Confirme seu novo e-mail em {brand}",
                    preview: "Confirme a troca de e-mail em {brand}",
                    title: "Confirme seu novo e-mail",
                    body: "Recebemos um pedido para usar este endereço na sua conta. O e-mail da conta só muda quando você usar o botão abaixo. O link é pessoal e tem prazo de validade.",
                    cta: "Confirmar novo e-mail",
                },
                userInvitation: {
                    subject: "Você foi convidado para {brand}",
                    preview: "Crie sua senha para entrar em {brand}",
                    title: "{name} convidou você para {brand}",
                    body: "Use o botão abaixo para escolher sua senha e entrar. O convite vale por 7 dias e só pode ser usado uma vez.",
                    cta: "Criar minha senha",
                },
                organizationInvitation: {
                    subject: "Você foi convidado para uma equipe em {brand}",
                    preview:
                        "Aceite o convite para entrar na equipe em {brand}",
                    title: "{name} convidou você para a equipe",
                    body: "Use o botão abaixo para ver o convite e entrar na equipe. Se ainda não tem conta, crie uma com este mesmo e-mail. O convite vale por 7 dias e só pode ser usado uma vez.",
                    cta: "Ver convite",
                },
            },
        },
        emailChangeNotice: {
            subject: "Pedido de troca de e-mail em {brand}",
            preview:
                "Alguém pediu para trocar o e-mail da sua conta em {brand}",
            title: "Olá, {name}",
            body: "Recebemos um pedido para trocar o e-mail da sua conta para {newEmail}. Nada muda até alguém abrir o link enviado a esse endereço.",
            advice: "Se não foi você, troque sua senha agora e fale com o suporte.",
        },
        withdrawalConfirmation: {
            subject: "Recebemos sua desistência em {brand}",
            preview: "Seu pedido de desistência em {brand} foi registrado",
            title: "Olá, {name}",
            bodyPurchase:
                "Recebemos seu pedido para desistir de {product}. O acesso ao que a compra liberou terminou.",
            bodySubscription:
                "Recebemos seu pedido para desistir de {product}. A assinatura será encerrada e não haverá nova cobrança.",
            unnamedProduct: "sua assinatura",
            amount: "Valor a devolver: {amount}",
            requestedAt: "Pedido registrado em {when} (UTC)",
            refundNote:
                "O dinheiro volta pela mesma forma de pagamento. Se você pagou com boleto, a Stripe pode pedir seus dados bancários por e-mail.",
            cta: "Acompanhar o reembolso",
        },
        securityAlert: {
            title: "Olá, {name}",
            occurredAt: "Quando: {when} (UTC)",
            advice: "Se foi você, não precisa fazer nada. Se não foi, revise os acessos da conta e troque sua senha agora.",
            cta: "Revisar a segurança da conta",
            lostAccess: "Não consegue entrar?",
            resetPassword: "Redefina sua senha",
            methods: {
                password: "Senha",
                google: "Google",
                github: "GitHub",
                microsoft: "Microsoft",
            },
            events: {
                passwordChanged: {
                    subject: "Sua senha em {brand} foi trocada",
                    preview: "A senha da sua conta em {brand} foi trocada",
                    body: "A senha da sua conta foi trocada.",
                },
                passwordSet: {
                    subject: "Uma senha foi definida na sua conta em {brand}",
                    preview:
                        "Sua conta em {brand} agora aceita entrar com senha",
                    body: "Uma senha foi definida na sua conta. A partir de agora ela também aceita entrar com e-mail e senha.",
                },
                passwordReset: {
                    subject: "Sua senha em {brand} foi redefinida",
                    preview: "A senha da sua conta em {brand} foi redefinida",
                    body: "A senha da sua conta foi redefinida por um link enviado a este e-mail.",
                },
                signInMethodLinked: {
                    subject: "Um método de login foi adicionado em {brand}",
                    preview: "Sua conta em {brand} ganhou um método de login",
                    body: "O método de login {method} foi adicionado à sua conta.",
                },
                signInMethodUnlinked: {
                    subject: "Um método de login foi removido em {brand}",
                    preview: "Sua conta em {brand} perdeu um método de login",
                    body: "O método de login {method} foi removido da sua conta.",
                },
                secondFactorEnabled: {
                    subject: "Verificação em duas etapas ativada em {brand}",
                    preview:
                        "A verificação em duas etapas da sua conta em {brand} foi ativada",
                    body: "A verificação em duas etapas foi ativada. A partir de agora, entrar na conta também pede um código.",
                },
                secondFactorDisabled: {
                    subject: "Verificação em duas etapas desativada em {brand}",
                    preview:
                        "A verificação em duas etapas da sua conta em {brand} foi desativada",
                    body: "A verificação em duas etapas foi desativada. A conta volta a pedir só o primeiro passo do login.",
                },
                recoveryCodeUsed: {
                    subject: "Um código de recuperação foi usado em {brand}",
                    preview:
                        "Alguém entrou na sua conta em {brand} com um código de recuperação",
                    body: "Um código de recuperação foi usado para entrar na sua conta. Esse código não vale mais.",
                },
                newDevice: {
                    subject: "Novo acesso à sua conta em {brand}",
                    preview:
                        "Sua conta em {brand} foi acessada de um navegador novo",
                    body: "Sua conta foi acessada pelo {browser} no {os}, uma combinação que ainda não tinha aparecido nela.",
                    bodyWithoutOs:
                        "Sua conta foi acessada pelo {browser}, que ainda não tinha aparecido nela.",
                },
            },
        },
        verificationCode: {
            subject: "Seu código de confirmação em {brand}",
            preview: "Use este código para confirmar seu e-mail em {brand}",
            title: "Olá, {name}",
            body: "Digite o código abaixo na tela de confirmação para terminar o cadastro.",
            expiry: "O código vale por {minutes} minutos.",
            ignoreNote:
                "Se você não criou uma conta, ignore este e-mail — nada será alterado.",
        },
        waitlistConfirmation: {
            subject: "Você está na lista de espera de {brand}",
            preview: "Avisamos por e-mail quando {brand} abrir",
            title: "Você está na lista",
            body: "Guardamos seu e-mail para avisar quando {brand} abrir. Não mandamos mais nada até lá.",
            leaveNote:
                "Mudou de ideia? Use o botão abaixo para sair da lista. Seu e-mail é apagado na hora.",
            cta: "Sair da lista",
            footerNote:
                "Você recebeu este e-mail porque entrou na lista de espera de {brand}.",
        },
        waitlistLaunch: {
            subject: "{brand} abriu",
            preview: "Já dá para criar sua conta",
            title: "{brand} abriu",
            body: "Você pediu para saber quando {brand} abrisse. Já dá para criar sua conta.",
            cta: "Criar conta",
            leaveNote: "Este é o único aviso que mandamos para a lista.",
            leaveLink: "Sair da lista e apagar meu e-mail",
            footerNote:
                "Você recebeu este e-mail porque entrou na lista de espera de {brand}.",
        },
        reengagement: {
            subject: "Sentimos sua falta em {brand}",
            preview: "Sua conta em {brand} continua aqui",
            title: "Olá, {name}",
            body: "Faz um tempo que você não entra em {brand}. Sua conta e seus dados continuam do jeito que você deixou.",
            cta: "Voltar para {brand}",
            unsubscribeNote: "Não quer mais receber lembretes como este?",
            unsubscribeLink: "Parar de receber",
            footerNote:
                "Você recebeu este e-mail porque tem uma conta em {brand} e não entra há algum tempo.",
        },
        weeklyDigest: {
            subject: "{brand}: resumo da semana",
            preview: "{brand} de {period}",
            title: "Resumo da semana",
            columns: {
                current: "Na semana",
                previous: "Semana anterior",
            },
            metrics: {
                signUps: "Cadastros",
                newSubscriptions: "Novas assinaturas",
                oneTimePurchases: "Compras avulsas",
                revenue: "Receita de assinaturas",
                waitlistEntries: "Entradas na lista de espera",
            },
            cta: "Abrir o painel do admin",
            utcNote: "A semana fecha em UTC, de segunda 00:00 a segunda 00:00.",
            revenueNote:
                "A receita soma as faturas pagas, sem impostos. Não desconta reembolsos nem inclui compras avulsas.",
            footerNote:
                "Você recebeu este e-mail porque este endereço está na lista do resumo semanal de {brand}. Para deixar de receber, fale com quem administra o produto.",
        },
        contact: {
            subject: "Nova mensagem do formulário de contato",
            preview: "Nova mensagem de {name}",
            title: "Nova mensagem de {name}",
            intro: "{name} ({email}) enviou uma mensagem:",
            messageLabel: "Mensagem",
            footerNote:
                "Você recebeu este e-mail porque este é o endereço de contato de {brand}.",
            feedback: {
                subject: "Novo feedback do painel",
                intro: "{name} enviou um feedback de dentro do painel:",
                typeLabel: "Tipo",
                pageLabel: "Página",
                types: {
                    suggestion: "Sugestão",
                    problem: "Problema",
                    other: "Outro",
                },
                footerNote:
                    "Você recebeu este e-mail porque este é o endereço de suporte de {brand}.",
            },
        },
    },
    en: {
        layout: {
            signature: "The {brand} team",
            footerNote:
                "You received this email because you have an account at {brand}.",
            fallbackUrlLabel:
                "If the button does not work, copy and paste this address into your browser:",
            supportNote: "Questions? Write to {supportEmail}.",
        },
        welcome: {
            subject: "Welcome to {brand}",
            preview: "Your {brand} account is ready",
            title: "Hi, {name}!",
            body: "Your account has been created and is ready to use. You can sign in to the dashboard and start setting things up.",
            cta: "Go to the dashboard",
        },
        actionLink: {
            inviteeFooterNote:
                "You received this email because someone invited you to {brand}.",
            ignoreNote:
                "If you did not ask for this, ignore this email — nothing will change.",
            actions: {
                confirmAccess: {
                    subject: "Your {brand} access is ready",
                    preview: "Confirm your access to {brand}",
                    title: "Hi, {name}! Your access is ready",
                    body: "Use the button below to sign in to the dashboard. This link is personal and expires.",
                    cta: "Sign in to the dashboard",
                },
                resetPassword: {
                    subject: "Reset your {brand} password",
                    preview: "Choose a new password for {brand}",
                    title: "New password requested",
                    body: "We received a request to reset the password of your account. Use the button below to choose a new one. This link is personal and expires.",
                    cta: "Choose a new password",
                },
                verifyEmail: {
                    subject: "Confirm your email at {brand}",
                    preview: "Confirm your email address at {brand}",
                    title: "Confirm your email",
                    body: "One step left: confirm that this address is yours to keep access to your account and to receive important notices. This link is personal and expires.",
                    cta: "Confirm my email",
                },
                changeEmail: {
                    subject: "Confirm your new email at {brand}",
                    preview: "Confirm the email change at {brand}",
                    title: "Confirm your new email",
                    body: "We received a request to use this address for your account. The account email only changes when you use the button below. This link is personal and expires.",
                    cta: "Confirm new email",
                },
                userInvitation: {
                    subject: "You have been invited to {brand}",
                    preview: "Create your password to sign in to {brand}",
                    title: "{name} invited you to {brand}",
                    body: "Use the button below to choose your password and sign in. The invitation is valid for 7 days and can only be used once.",
                    cta: "Create my password",
                },
                organizationInvitation: {
                    subject: "You have been invited to a team at {brand}",
                    preview:
                        "Accept the invitation to join the team at {brand}",
                    title: "{name} invited you to their team",
                    body: "Use the button below to see the invitation and join the team. If you do not have an account yet, create one with this same email. The invitation is valid for 7 days and can only be used once.",
                    cta: "View invitation",
                },
            },
        },
        emailChangeNotice: {
            subject: "Email change requested at {brand}",
            preview:
                "Someone asked to change the email of your {brand} account",
            title: "Hi, {name}",
            body: "We received a request to change the email of your account to {newEmail}. Nothing changes until someone opens the link sent to that address.",
            advice: "If this was not you, change your password now and contact support.",
        },
        withdrawalConfirmation: {
            subject: "We received your withdrawal at {brand}",
            preview: "Your withdrawal request at {brand} is on record",
            title: "Hi, {name}",
            bodyPurchase:
                "We received your request to withdraw from {product}. Access to what the purchase unlocked has ended.",
            bodySubscription:
                "We received your request to withdraw from {product}. The subscription will end and you won't be charged again.",
            unnamedProduct: "your subscription",
            amount: "Amount to be returned: {amount}",
            requestedAt: "Request recorded on {when} (UTC)",
            refundNote:
                "The money goes back through the same payment method. For some methods, Stripe may ask for your bank details by email.",
            cta: "Follow the refund",
        },
        securityAlert: {
            title: "Hi, {name}",
            occurredAt: "When: {when} (UTC)",
            advice: "If this was you, there is nothing to do. If it was not, review the access to your account and change your password now.",
            cta: "Review account security",
            lostAccess: "Can't sign in?",
            resetPassword: "Reset your password",
            methods: {
                password: "Password",
                google: "Google",
                github: "GitHub",
                microsoft: "Microsoft",
            },
            events: {
                passwordChanged: {
                    subject: "Your {brand} password was changed",
                    preview: "The password of your {brand} account was changed",
                    body: "The password of your account was changed.",
                },
                passwordSet: {
                    subject: "A password was set on your {brand} account",
                    preview: "Your {brand} account now accepts a password",
                    body: "A password was set on your account. From now on you can also sign in with your email and password.",
                },
                passwordReset: {
                    subject: "Your {brand} password was reset",
                    preview: "The password of your {brand} account was reset",
                    body: "The password of your account was reset through a link sent to this email address.",
                },
                signInMethodLinked: {
                    subject: "A sign-in method was added at {brand}",
                    preview: "Your {brand} account has a new sign-in method",
                    body: "The {method} sign-in method was added to your account.",
                },
                signInMethodUnlinked: {
                    subject: "A sign-in method was removed at {brand}",
                    preview: "Your {brand} account lost a sign-in method",
                    body: "The {method} sign-in method was removed from your account.",
                },
                secondFactorEnabled: {
                    subject: "Two-step verification turned on at {brand}",
                    preview:
                        "Two-step verification was turned on for your {brand} account",
                    body: "Two-step verification was turned on. From now on, signing in also asks for a code.",
                },
                secondFactorDisabled: {
                    subject: "Two-step verification turned off at {brand}",
                    preview:
                        "Two-step verification was turned off for your {brand} account",
                    body: "Two-step verification was turned off. Your account asks only for the first sign-in step again.",
                },
                recoveryCodeUsed: {
                    subject: "A recovery code was used at {brand}",
                    preview:
                        "Someone signed in to your {brand} account with a recovery code",
                    body: "A recovery code was used to sign in to your account. That code no longer works.",
                },
                newDevice: {
                    subject: "New sign-in to your {brand} account",
                    preview:
                        "Your {brand} account was accessed from a new browser",
                    body: "Your account was accessed with {browser} on {os}, a combination it had not seen before.",
                    bodyWithoutOs:
                        "Your account was accessed with {browser}, which it had not seen before.",
                },
            },
        },
        verificationCode: {
            subject: "Your confirmation code for {brand}",
            preview: "Use this code to confirm your email at {brand}",
            title: "Hi, {name}",
            body: "Enter the code below on the confirmation screen to finish signing up.",
            expiry: "The code is valid for {minutes} minutes.",
            ignoreNote:
                "If you did not create an account, ignore this email — nothing will change.",
        },
        waitlistConfirmation: {
            subject: "You're on the {brand} waitlist",
            preview: "We'll email you when {brand} opens",
            title: "You're on the list",
            body: "We saved your email to let you know when {brand} opens. We won't send anything else until then.",
            leaveNote:
                "Changed your mind? Use the button below to leave the list. Your email is deleted right away.",
            cta: "Leave the list",
            footerNote:
                "You received this email because you joined the {brand} waitlist.",
        },
        waitlistLaunch: {
            subject: "{brand} is open",
            preview: "You can create your account now",
            title: "{brand} is open",
            body: "You asked to know when {brand} opened. You can create your account now.",
            cta: "Create account",
            leaveNote: "This is the only notice we send to the list.",
            leaveLink: "Leave the list and delete my email",
            footerNote:
                "You received this email because you joined the {brand} waitlist.",
        },
        reengagement: {
            subject: "We miss you at {brand}",
            preview: "Your {brand} account is still here",
            title: "Hi, {name}",
            body: "It's been a while since you signed in to {brand}. Your account and your data are just as you left them.",
            cta: "Back to {brand}",
            unsubscribeNote: "Rather not get reminders like this one?",
            unsubscribeLink: "Stop receiving them",
            footerNote:
                "You received this email because you have a {brand} account and have not signed in for a while.",
        },
        weeklyDigest: {
            subject: "{brand}: weekly summary",
            preview: "{brand}, {period}",
            title: "Weekly summary",
            columns: {
                current: "This week",
                previous: "Week before",
            },
            metrics: {
                signUps: "Sign-ups",
                newSubscriptions: "New subscriptions",
                oneTimePurchases: "One-off purchases",
                revenue: "Subscription revenue",
                waitlistEntries: "Waitlist sign-ups",
            },
            cta: "Open the admin panel",
            utcNote: "Weeks close in UTC, from Monday 00:00 to Monday 00:00.",
            revenueNote:
                "Revenue adds up paid invoices, excluding tax. Refunds are not deducted, and one-off purchases are left out.",
            footerNote:
                "You received this email because this address is on the {brand} weekly summary list. To stop receiving it, contact whoever runs the product.",
        },
        contact: {
            subject: "New message from the contact form",
            preview: "New message from {name}",
            title: "New message from {name}",
            intro: "{name} ({email}) has sent you a message:",
            messageLabel: "Message",
            footerNote:
                "You received this email because this is the contact address for {brand}.",
            feedback: {
                subject: "New feedback from the panel",
                intro: "{name} sent feedback from inside the panel:",
                typeLabel: "Type",
                pageLabel: "Page",
                types: {
                    suggestion: "Suggestion",
                    problem: "Problem",
                    other: "Other",
                },
                footerNote:
                    "You received this email because this is the support address for {brand}.",
            },
        },
    },
    es: {
        layout: {
            signature: "El equipo de {brand}",
            footerNote:
                "Recibiste este correo porque tienes una cuenta en {brand}.",
            fallbackUrlLabel:
                "Si el botón no funciona, copia y pega esta dirección en tu navegador:",
            supportNote: "¿Dudas? Escríbenos a {supportEmail}.",
        },
        welcome: {
            subject: "Bienvenido a {brand}",
            preview: "Tu cuenta en {brand} está lista",
            title: "¡Hola, {name}!",
            body: "Tu cuenta fue creada y ya está lista para usar. Puedes entrar al panel y empezar a configurar lo que necesites.",
            cta: "Ir al panel",
        },
        actionLink: {
            inviteeFooterNote:
                "Recibiste este correo porque alguien te invitó a {brand}.",
            ignoreNote:
                "Si no solicitaste esto, ignora este correo — no se cambiará nada.",
            actions: {
                confirmAccess: {
                    subject: "Tu acceso a {brand} está listo",
                    preview: "Confirma tu acceso a {brand}",
                    title: "¡Hola, {name}! Tu acceso está listo",
                    body: "Usa el botón de abajo para entrar al panel. El enlace es personal y tiene fecha de vencimiento.",
                    cta: "Entrar al panel",
                },
                resetPassword: {
                    subject: "Restablecer tu contraseña en {brand}",
                    preview: "Elige una contraseña nueva para {brand}",
                    title: "Solicitud de contraseña nueva",
                    body: "Recibimos una solicitud para restablecer la contraseña de tu cuenta. Usa el botón de abajo para elegir una contraseña nueva. El enlace es personal y tiene fecha de vencimiento.",
                    cta: "Elegir contraseña nueva",
                },
                verifyEmail: {
                    subject: "Confirma tu correo en {brand}",
                    preview: "Confirma tu dirección de correo en {brand}",
                    title: "Confirma tu correo",
                    body: "Falta un paso: confirma que esta dirección es tuya para mantener el acceso a tu cuenta y recibir avisos importantes. El enlace es personal y tiene fecha de vencimiento.",
                    cta: "Confirmar mi correo",
                },
                changeEmail: {
                    subject: "Confirma tu nuevo correo en {brand}",
                    preview: "Confirma el cambio de correo en {brand}",
                    title: "Confirma tu nuevo correo",
                    body: "Recibimos una solicitud para usar esta dirección en tu cuenta. El correo de la cuenta solo cambia cuando uses el botón de abajo. El enlace es personal y tiene fecha de vencimiento.",
                    cta: "Confirmar nuevo correo",
                },
                userInvitation: {
                    subject: "Te invitaron a {brand}",
                    preview: "Crea tu contraseña para entrar en {brand}",
                    title: "{name} te invitó a {brand}",
                    body: "Usa el botón de abajo para elegir tu contraseña y entrar. La invitación es válida por 7 días y solo se puede usar una vez.",
                    cta: "Crear mi contraseña",
                },
                organizationInvitation: {
                    subject: "Te invitaron a un equipo en {brand}",
                    preview:
                        "Acepta la invitación para unirte al equipo en {brand}",
                    title: "{name} te invitó a su equipo",
                    body: "Usa el botón de abajo para ver la invitación y unirte al equipo. Si todavía no tienes cuenta, créala con este mismo correo. La invitación es válida por 7 días y solo se puede usar una vez.",
                    cta: "Ver invitación",
                },
            },
        },
        emailChangeNotice: {
            subject: "Solicitud de cambio de correo en {brand}",
            preview: "Alguien pidió cambiar el correo de tu cuenta en {brand}",
            title: "Hola, {name}",
            body: "Recibimos una solicitud para cambiar el correo de tu cuenta a {newEmail}. Nada cambia hasta que alguien abra el enlace enviado a esa dirección.",
            advice: "Si no fuiste tú, cambia tu contraseña ahora y contacta con soporte.",
        },
        withdrawalConfirmation: {
            subject: "Recibimos tu desistimiento en {brand}",
            preview:
                "Tu solicitud de desistimiento en {brand} quedó registrada",
            title: "Hola, {name}",
            bodyPurchase:
                "Recibimos tu solicitud para desistir de {product}. El acceso a lo que habilitó la compra terminó.",
            bodySubscription:
                "Recibimos tu solicitud para desistir de {product}. La suscripción terminará y no habrá más cobros.",
            unnamedProduct: "tu suscripción",
            amount: "Importe a devolver: {amount}",
            requestedAt: "Solicitud registrada el {when} (UTC)",
            refundNote:
                "El dinero vuelve por el mismo medio de pago. Para algunos medios, Stripe puede pedirte los datos bancarios por correo.",
            cta: "Seguir el reembolso",
        },
        securityAlert: {
            title: "Hola, {name}",
            occurredAt: "Cuándo: {when} (UTC)",
            advice: "Si fuiste tú, no tienes que hacer nada. Si no fuiste tú, revisa los accesos de la cuenta y cambia tu contraseña ahora.",
            cta: "Revisar la seguridad de la cuenta",
            lostAccess: "¿No puedes entrar?",
            resetPassword: "Restablece tu contraseña",
            methods: {
                password: "Contraseña",
                google: "Google",
                github: "GitHub",
                microsoft: "Microsoft",
            },
            events: {
                passwordChanged: {
                    subject: "Tu contraseña en {brand} fue cambiada",
                    preview:
                        "La contraseña de tu cuenta en {brand} fue cambiada",
                    body: "La contraseña de tu cuenta fue cambiada.",
                },
                passwordSet: {
                    subject:
                        "Se definió una contraseña en tu cuenta de {brand}",
                    preview:
                        "Tu cuenta en {brand} ahora permite entrar con contraseña",
                    body: "Se definió una contraseña en tu cuenta. A partir de ahora también puedes entrar con correo y contraseña.",
                },
                passwordReset: {
                    subject: "Tu contraseña en {brand} fue restablecida",
                    preview:
                        "La contraseña de tu cuenta en {brand} fue restablecida",
                    body: "La contraseña de tu cuenta fue restablecida con un enlace enviado a este correo.",
                },
                signInMethodLinked: {
                    subject: "Se agregó un método de acceso en {brand}",
                    preview:
                        "Tu cuenta en {brand} tiene un nuevo método de acceso",
                    body: "Se agregó el método de acceso {method} a tu cuenta.",
                },
                signInMethodUnlinked: {
                    subject: "Se quitó un método de acceso en {brand}",
                    preview: "Tu cuenta en {brand} perdió un método de acceso",
                    body: "Se quitó el método de acceso {method} de tu cuenta.",
                },
                secondFactorEnabled: {
                    subject: "Verificación en dos pasos activada en {brand}",
                    preview:
                        "Se activó la verificación en dos pasos de tu cuenta en {brand}",
                    body: "Se activó la verificación en dos pasos. A partir de ahora, entrar en la cuenta también pide un código.",
                },
                secondFactorDisabled: {
                    subject: "Verificación en dos pasos desactivada en {brand}",
                    preview:
                        "Se desactivó la verificación en dos pasos de tu cuenta en {brand}",
                    body: "Se desactivó la verificación en dos pasos. La cuenta vuelve a pedir solo el primer paso del acceso.",
                },
                recoveryCodeUsed: {
                    subject: "Se usó un código de recuperación en {brand}",
                    preview:
                        "Alguien entró en tu cuenta de {brand} con un código de recuperación",
                    body: "Se usó un código de recuperación para entrar en tu cuenta. Ese código ya no sirve.",
                },
                newDevice: {
                    subject: "Nuevo acceso a tu cuenta en {brand}",
                    preview:
                        "Se entró en tu cuenta de {brand} desde un navegador nuevo",
                    body: "Se entró en tu cuenta con {browser} en {os}, una combinación que no había aparecido antes en ella.",
                    bodyWithoutOs:
                        "Se entró en tu cuenta con {browser}, que no había aparecido antes en ella.",
                },
            },
        },
        verificationCode: {
            subject: "Tu código de confirmación en {brand}",
            preview: "Usa este código para confirmar tu correo en {brand}",
            title: "Hola, {name}",
            body: "Escribe el código de abajo en la pantalla de confirmación para terminar el registro.",
            expiry: "El código es válido por {minutes} minutos.",
            ignoreNote:
                "Si no creaste una cuenta, ignora este correo — no se cambiará nada.",
        },
        waitlistConfirmation: {
            subject: "Estás en la lista de espera de {brand}",
            preview: "Te avisaremos por correo cuando {brand} abra",
            title: "Estás en la lista",
            body: "Guardamos tu correo para avisarte cuando {brand} abra. No enviaremos nada más hasta entonces.",
            leaveNote:
                "¿Cambiaste de idea? Usa el botón de abajo para salir de la lista. Tu correo se borra en el acto.",
            cta: "Salir de la lista",
            footerNote:
                "Recibiste este correo porque te uniste a la lista de espera de {brand}.",
        },
        waitlistLaunch: {
            subject: "{brand} ya abrió",
            preview: "Ya puedes crear tu cuenta",
            title: "{brand} ya abrió",
            body: "Pediste saber cuándo abriría {brand}. Ya puedes crear tu cuenta.",
            cta: "Crear cuenta",
            leaveNote: "Este es el único aviso que enviamos a la lista.",
            leaveLink: "Salir de la lista y borrar mi correo",
            footerNote:
                "Recibiste este correo porque te uniste a la lista de espera de {brand}.",
        },
        reengagement: {
            subject: "Te extrañamos en {brand}",
            preview: "Tu cuenta en {brand} sigue aquí",
            title: "Hola, {name}",
            body: "Hace tiempo que no entras en {brand}. Tu cuenta y tus datos siguen tal como los dejaste.",
            cta: "Volver a {brand}",
            unsubscribeNote: "¿No quieres recibir más recordatorios como este?",
            unsubscribeLink: "Dejar de recibirlos",
            footerNote:
                "Recibiste este correo porque tienes una cuenta en {brand} y no entras desde hace un tiempo.",
        },
        weeklyDigest: {
            subject: "{brand}: resumen de la semana",
            preview: "{brand}, {period}",
            title: "Resumen de la semana",
            columns: {
                current: "En la semana",
                previous: "Semana anterior",
            },
            metrics: {
                signUps: "Registros",
                newSubscriptions: "Nuevas suscripciones",
                oneTimePurchases: "Compras únicas",
                revenue: "Ingresos por suscripciones",
                waitlistEntries: "Altas en la lista de espera",
            },
            cta: "Abrir el panel de administración",
            utcNote: "La semana cierra en UTC, de lunes 00:00 a lunes 00:00.",
            revenueNote:
                "Los ingresos suman las facturas pagadas, sin impuestos. No descuentan reembolsos ni incluyen compras únicas.",
            footerNote:
                "Recibiste este correo porque esta dirección está en la lista del resumen semanal de {brand}. Para dejar de recibirlo, habla con quien administra el producto.",
        },
        contact: {
            subject: "Nuevo mensaje del formulario de contacto",
            preview: "Nuevo mensaje de {name}",
            title: "Nuevo mensaje de {name}",
            intro: "{name} ({email}) te envió un mensaje:",
            messageLabel: "Mensaje",
            footerNote:
                "Recibiste este correo porque esta es la dirección de contacto de {brand}.",
            feedback: {
                subject: "Nuevo comentario desde el panel",
                intro: "{name} envió un comentario desde el panel:",
                typeLabel: "Tipo",
                pageLabel: "Página",
                types: {
                    suggestion: "Sugerencia",
                    problem: "Problema",
                    other: "Otro",
                },
                footerNote:
                    "Recibiste este correo porque esta es la dirección de soporte de {brand}.",
            },
        },
    },
};

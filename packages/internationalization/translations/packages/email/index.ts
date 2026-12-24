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

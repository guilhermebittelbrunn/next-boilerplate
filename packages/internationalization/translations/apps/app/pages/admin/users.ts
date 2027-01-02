export const adminUsersPageTranslations = {
    "pt-br": {
        list: {
            searchPlaceholder: "Buscar por nome ou e-mail completo",
            searchHint:
                "Parte do nome ou do e-mail busca só entre as pessoas já carregadas. O e-mail completo encontra qualquer pessoa.",
            emptyPage:
                "Ninguém para mostrar nesta página. Carregue mais para continuar.",
            statusToggle: "Usuário ativo: {name}",
            selfStatusLocked: "Você não pode desativar a sua própria conta.",
            refresh: "Atualizar",
            empty: "Nenhum usuário encontrado.",
            viewAccount: "Ver conta",
            missingName: "Não informado",
            columns: {
                photo: "Foto",
                name: "Nome",
                email: "E-mail",
                type: "Tipo",
                status: "Ativo",
                lastAccess: "Último acesso",
                actions: "Ações",
            },
            lastAccess: {
                never: "Nunca acessou",
                approximate:
                    "Valor aproximado, vindo do provedor de autenticação",
            },
            emailDeliveryIssue: {
                bounced: "E-mail devolvido",
                complained: "Marcou como spam",
                suppressed: "Envio suspenso",
            },
            typeLabels: {
                admin: "Administrador",
                common: "Usuário",
            },
            statusLabels: {
                active: "Ativo",
                disabled: "Desativado",
            },
            invitation: {
                pending: "Convite pendente",
                expired: "Convite vencido",
                validUntil: "Vale até {date}",
                resend: "Reenviar convite",
                cancel: "Cancelar convite",
                cancelConfirmTitle: "Cancelar este convite?",
                cancelConfirmDescription:
                    "O link enviado para {email} deixa de funcionar na hora.",
            },
            archive: {
                action: "Arquivar",
                confirmTitle: "Arquivar usuário",
                confirmDescription:
                    "O usuário sai da listagem e perde o acesso, mas o cadastro é preservado e o e-mail continua ocupado. Se houver assinatura ativa, ela é cancelada na hora.",
            },
        },
        overview: {
            account: {
                title: "Conta",
                status: "Situação",
                signInMethods: "Formas de entrar",
                noSignInMethods: "Nenhuma",
                createdAt: "Cadastro",
            },
            billing: {
                title: "Cobrança",
                subscription: "Assinatura",
                noSubscription: "Sem assinatura",
                paymentPending: "Há um pagamento aguardando compensação.",
                purchases: "Compras",
                purchasesTruncated:
                    "Esta pessoa tem mais de {count} compras. A lista abaixo está incompleta.",
                openStripe: "Abrir na Stripe",
            },
            organization: {
                title: "Equipe",
                teamOf: "Equipe de {name}",
                role: "Papel",
                joinedAt: "Entrou em",
                ownerUnavailable: "Conta indisponível",
            },
            events: {
                title: "Eventos recentes",
                viewAll: "Ver na auditoria",
            },
        },
        form: {
            email: "E-mail",
            password: "Senha",
            confirmPassword: "Confirmar senha",
            displayName: "Nome de exibição",
            type: "Tipo de usuário",
            typeSelfLocked:
                "Você não pode tirar o seu próprio acesso de administrador.",
            save: "Salvar",
            cancel: "Cancelar",
            back: "Voltar",
            invite: {
                hint: "A pessoa recebe um link por e-mail e escolhe a própria senha. O link vale 7 dias.",
                submit: "Enviar convite",
            },
            validation: {
                emailInvalid: "Informe um e-mail válido.",
                passwordMin: "A senha deve ter pelo menos 8 caracteres.",
                passwordMismatch: "As senhas não coincidem.",
            },
        },
        messages: {
            created: "Usuário criado com sucesso.",
            updated: "Usuário atualizado com sucesso.",
            deleted: "Usuário arquivado com sucesso.",
            loadError: "Não foi possível carregar o usuário.",
            invited: "Convite enviado.",
            inviteResent: "Convite reenviado.",
            inviteCanceled: "Convite cancelado.",
            inviteDeliveryFailed:
                "O convite foi criado, mas o e-mail não saiu. Reenvie pela lista em um minuto.",
            invitationsLoadError: "Não foi possível carregar os convites.",
        },
    },
    en: {
        list: {
            searchPlaceholder: "Search by name or full email",
            searchHint:
                "Part of a name or email only searches the people already loaded. A full email finds anyone.",
            emptyPage: "No one to show on this page. Load more to continue.",
            statusToggle: "User active: {name}",
            selfStatusLocked: "You can't disable your own account.",
            refresh: "Refresh",
            empty: "No users found.",
            viewAccount: "View account",
            missingName: "Not provided",
            columns: {
                photo: "Photo",
                name: "Name",
                email: "Email",
                type: "Type",
                status: "Active",
                lastAccess: "Last access",
                actions: "Actions",
            },
            lastAccess: {
                never: "Never accessed",
                approximate:
                    "Approximate value, from the authentication provider",
            },
            emailDeliveryIssue: {
                bounced: "Email bounced",
                complained: "Marked as spam",
                suppressed: "Sending suspended",
            },
            typeLabels: {
                admin: "Administrator",
                common: "User",
            },
            statusLabels: {
                active: "Active",
                disabled: "Disabled",
            },
            invitation: {
                pending: "Invitation pending",
                expired: "Invitation expired",
                validUntil: "Valid until {date}",
                resend: "Resend invitation",
                cancel: "Cancel invitation",
                cancelConfirmTitle: "Cancel this invitation?",
                cancelConfirmDescription:
                    "The link sent to {email} stops working right away.",
            },
            archive: {
                action: "Archive",
                confirmTitle: "Archive user",
                confirmDescription:
                    "The user leaves the listing and loses access, but the record is kept and the email stays taken. If there is an active subscription, it is canceled right away.",
            },
        },
        overview: {
            account: {
                title: "Account",
                status: "Status",
                signInMethods: "Sign-in methods",
                noSignInMethods: "None",
                createdAt: "Signed up",
            },
            billing: {
                title: "Billing",
                subscription: "Subscription",
                noSubscription: "No subscription",
                paymentPending: "A payment is waiting to clear.",
                purchases: "Purchases",
                purchasesTruncated:
                    "This person has more than {count} purchases. The list below is incomplete.",
                openStripe: "Open in Stripe",
            },
            organization: {
                title: "Team",
                teamOf: "{name}'s team",
                role: "Role",
                joinedAt: "Joined",
                ownerUnavailable: "Account unavailable",
            },
            events: {
                title: "Recent events",
                viewAll: "View in audit trail",
            },
        },
        form: {
            email: "Email",
            password: "Password",
            confirmPassword: "Confirm password",
            displayName: "Display name",
            type: "User type",
            typeSelfLocked: "You can't remove your own admin access.",
            save: "Save",
            cancel: "Cancel",
            back: "Back",
            invite: {
                hint: "The person gets a link by email and chooses their own password. The link is valid for 7 days.",
                submit: "Send invitation",
            },
            validation: {
                emailInvalid: "Enter a valid email address.",
                passwordMin: "Password must be at least 8 characters.",
                passwordMismatch: "Passwords do not match.",
            },
        },
        messages: {
            created: "User created successfully.",
            updated: "User updated successfully.",
            deleted: "User archived successfully.",
            loadError: "Could not load the user.",
            invited: "Invitation sent.",
            inviteResent: "Invitation sent again.",
            inviteCanceled: "Invitation canceled.",
            inviteDeliveryFailed:
                "The invitation was created, but the email did not go out. Resend it from the list in a minute.",
            invitationsLoadError: "Could not load the invitations.",
        },
    },
    es: {
        list: {
            searchPlaceholder: "Buscar por nombre o correo completo",
            searchHint:
                "Una parte del nombre o del correo busca solo entre las personas ya cargadas. El correo completo encuentra a cualquier persona.",
            emptyPage:
                "No hay nadie que mostrar en esta página. Carga más para continuar.",
            statusToggle: "Usuario activo: {name}",
            selfStatusLocked: "No puedes desactivar tu propia cuenta.",
            refresh: "Actualizar",
            empty: "No se encontraron usuarios.",
            viewAccount: "Ver cuenta",
            missingName: "No informado",
            columns: {
                photo: "Foto",
                name: "Nombre",
                email: "Correo",
                type: "Tipo",
                status: "Activo",
                lastAccess: "Último acceso",
                actions: "Acciones",
            },
            lastAccess: {
                never: "Nunca accedió",
                approximate: "Valor aproximado, del proveedor de autenticación",
            },
            emailDeliveryIssue: {
                bounced: "Correo devuelto",
                complained: "Marcó como spam",
                suppressed: "Envío suspendido",
            },
            typeLabels: {
                admin: "Administrador",
                common: "Usuario",
            },
            statusLabels: {
                active: "Activo",
                disabled: "Desactivado",
            },
            invitation: {
                pending: "Invitación pendiente",
                expired: "Invitación vencida",
                validUntil: "Válida hasta {date}",
                resend: "Reenviar invitación",
                cancel: "Cancelar invitación",
                cancelConfirmTitle: "¿Cancelar esta invitación?",
                cancelConfirmDescription:
                    "El enlace enviado a {email} deja de funcionar de inmediato.",
            },
            archive: {
                action: "Archivar",
                confirmTitle: "Archivar usuario",
                confirmDescription:
                    "El usuario sale del listado y pierde el acceso, pero el registro se conserva y el correo sigue ocupado. Si hay una suscripción activa, se cancela de inmediato.",
            },
        },
        overview: {
            account: {
                title: "Cuenta",
                status: "Estado",
                signInMethods: "Formas de acceso",
                noSignInMethods: "Ninguna",
                createdAt: "Registro",
            },
            billing: {
                title: "Facturación",
                subscription: "Suscripción",
                noSubscription: "Sin suscripción",
                paymentPending: "Hay un pago pendiente de acreditación.",
                purchases: "Compras",
                purchasesTruncated:
                    "Esta persona tiene más de {count} compras. La lista de abajo está incompleta.",
                openStripe: "Abrir en Stripe",
            },
            organization: {
                title: "Equipo",
                teamOf: "Equipo de {name}",
                role: "Rol",
                joinedAt: "Se unió el",
                ownerUnavailable: "Cuenta no disponible",
            },
            events: {
                title: "Eventos recientes",
                viewAll: "Ver en la auditoría",
            },
        },
        form: {
            email: "Correo",
            password: "Contraseña",
            confirmPassword: "Confirmar contraseña",
            displayName: "Nombre para mostrar",
            type: "Tipo de usuario",
            typeSelfLocked:
                "No puedes quitar tu propio acceso de administrador.",
            save: "Guardar",
            cancel: "Cancelar",
            back: "Volver",
            invite: {
                hint: "La persona recibe un enlace por correo y elige su propia contraseña. El enlace es válido por 7 días.",
                submit: "Enviar invitación",
            },
            validation: {
                emailInvalid: "Introduce un correo válido.",
                passwordMin: "La contraseña debe tener al menos 8 caracteres.",
                passwordMismatch: "Las contraseñas no coinciden.",
            },
        },
        messages: {
            created: "Usuario creado correctamente.",
            updated: "Usuario actualizado correctamente.",
            deleted: "Usuario archivado correctamente.",
            loadError: "No se pudo cargar el usuario.",
            invited: "Invitación enviada.",
            inviteResent: "Invitación reenviada.",
            inviteCanceled: "Invitación cancelada.",
            inviteDeliveryFailed:
                "La invitación se creó, pero el correo no salió. Reenvíala desde la lista en un minuto.",
            invitationsLoadError: "No se pudieron cargar las invitaciones.",
        },
    },
};

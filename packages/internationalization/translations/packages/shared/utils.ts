export const sharedUtilsTranslations = {
    "pt-br": {
        error: {
            unexpected: "Um erro inesperado aconteceu",
            requestIdLabel: "Código do erro",
        },
        apiErrors: {
            AUTH_MISSING_BEARER: "Token de autenticação ausente.",
            AUTH_INVALID_TOKEN: "Sessão inválida ou expirada.",
            AUTH_INVALID_CREDENTIALS: "E-mail ou senha incorretos.",
            ADMIN_FORBIDDEN: "Você não tem permissão para esta ação.",
            AUTH_REQUEST_USER_ID_MISMATCH: "Contexto da requisição inválido.",
            AUTH_REQUEST_USER_ROLE_MISMATCH: "Contexto da requisição inválido.",
            AUTH_REQUEST_PANEL_FORBIDDEN:
                "Painel não permitido para este usuário.",
            AUTH_REQUEST_IMPERSONATION_FORBIDDEN:
                "Não é possível atuar como outro usuário.",
            AUTH_REQUEST_ADMIN_TARGET_INVALID:
                "Contexto da requisição inválido.",
            AUTH_REQUEST_IMPERSONATION_REQUIRED:
                "Selecione um usuário para este painel.",
            AUTH_REQUEST_IMPERSONATION_TARGET_INVALID:
                "Esta conta não está mais disponível. Volte para Administração e escolha outra pessoa.",
            AUTH_REQUEST_IMPERSONATION_READ_ONLY:
                "Somente leitura: você está atuando como outro usuário.",
            AUTH_MISSING_TOKEN: "Token de autenticação ausente.",
            AUTH_FORBIDDEN_ORIGIN: "Origem da requisição não permitida.",
            AUTH_NO_SESSION: "Nenhuma sessão ativa.",
            AUTH_SESSION_EXPIRED:
                "Sua sessão atingiu o tempo máximo. Entre novamente.",
            USERS_NOT_FOUND: "Usuário não encontrado.",
            USERS_DELETE_BILLING_FAILED:
                "Não foi possível cancelar a assinatura deste usuário, então ele não foi arquivado. Tente de novo em instantes.",
            USERS_DELETE_AUTH_FAILED:
                "Não foi possível bloquear o acesso deste usuário, então ele não foi arquivado. Tente de novo em instantes.",
            USERS_SESSIONS_NOT_REVOKED:
                "O usuário foi desativado, mas não conseguimos encerrar as sessões abertas dele. Enquanto a conta continuar desativada, ele não consegue entrar.",
            USERS_DELETE_ORGANIZATION_HAS_MEMBERS:
                "Este usuário é dono de uma equipe que ainda tem membros, então ele não foi arquivado. Antes, ele precisa transferir a propriedade a um dos membros, ou os membros precisam sair ou ser removidos.",
            USERS_SELF_LOCKOUT_FORBIDDEN:
                "Você não pode desativar, arquivar nem tirar o acesso de administrador da sua própria conta.",
            ACCOUNT_NOTHING_TO_UPDATE: "Nada para atualizar.",
            ACCOUNT_AVATAR_INVALID:
                "A imagem informada não pode ser usada como foto de perfil.",
            ACCOUNT_CURRENT_PASSWORD_INVALID: "A senha atual está incorreta.",
            ACCOUNT_PASSWORD_UNSUPPORTED:
                "Esta conta não usa senha. Entre pelo provedor de acesso original.",
            ACCOUNT_PASSWORD_ALREADY_SET:
                "Esta conta já tem senha. Use a troca de senha.",
            ACCOUNT_REAUTH_INVALID:
                "Não conseguimos confirmar a sua conta Google. Tente de novo.",
            ACCOUNT_SIGN_IN_METHOD_NOT_FOUND:
                "Este método de login não está vinculado à conta.",
            ACCOUNT_SIGN_IN_METHOD_LAST:
                "Não é possível remover o único método de login da conta.",
            ACCOUNT_UPDATE_FAILED:
                "Não foi possível salvar a sua conta. Tente de novo.",
            ACCOUNT_SESSIONS_REVOKE_FAILED:
                "Não foi possível encerrar as sessões. Tente de novo.",
            AUTH_SESSIONS_NOT_REVOKED:
                'A alteração foi salva, mas não conseguimos encerrar as outras sessões desta conta. Entre de novo e use "Sair de todos os dispositivos" em Segurança.',
            AUTH_SECOND_FACTOR_REQUIRED:
                "Confirme o código da verificação em duas etapas para continuar.",
            AUTH_SECOND_FACTOR_INVALID_CODE:
                "Código inválido ou já usado. Confira e tente de novo.",
            AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS:
                "Muitas tentativas erradas. Entre novamente para tentar outra vez.",
            AUTH_SECOND_FACTOR_UNAVAILABLE:
                "A verificação em duas etapas não está disponível.",
            ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED:
                "A verificação em duas etapas já está ativada.",
            ACCOUNT_SECOND_FACTOR_NOT_ENABLED:
                "A verificação em duas etapas não está ativada.",
            ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED:
                "A ativação expirou. Comece de novo para gerar outra chave.",
            ACCOUNT_RECENT_SIGN_IN_REQUIRED:
                "Por segurança, entre de novo na conta e repita a ação nos próximos 5 minutos.",
            AUTH_SESSION_REVOKED:
                "Esta sessão foi encerrada. Entre novamente para continuar.",
            ACCOUNT_SESSION_NOT_FOUND:
                "Sessão não encontrada. Atualize a lista e tente de novo.",
            ACCOUNT_SESSION_IS_CURRENT:
                "Esta é a sessão que você está usando. Para encerrá-la, use Sair.",
            ACCOUNT_SESSION_UNIDENTIFIED:
                "Não foi possível identificar esta sessão. Entre novamente e tente de novo.",
            ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN:
                "Não é possível exportar os dados enquanto você atua como outro usuário.",
            ENTITY_EXPORT_IMPERSONATION_FORBIDDEN:
                "Não é possível exportar a listagem enquanto você atua como outro usuário.",
            ACCOUNT_EXPORT_FAILED:
                "Não foi possível gerar o arquivo com os seus dados. Tente de novo.",
            ACCOUNT_DELETION_CONFIRMATION_INVALID:
                "Informe a sua senha atual para confirmar a exclusão.",
            ACCOUNT_DELETION_REAUTH_UNSUPPORTED:
                "Esta conta não tem senha para confirmar a exclusão. Use o canal de privacidade.",
            ACCOUNT_DELETION_FAILED:
                "Não foi possível concluir a exclusão da conta. Tente de novo.",
            ACCOUNT_DELETION_BILLING_FAILED:
                "Não conseguimos cancelar a sua assinatura, então a conta não foi excluída. Tente de novo em instantes.",
            ACCOUNT_DELETION_ORGANIZATION_HAS_MEMBERS:
                "A sua equipe ainda tem membros. Transfira a propriedade a um deles ou remova-os antes de excluir a conta.",
            ORGANIZATION_FORBIDDEN: "Só o dono da equipe pode fazer isso.",
            PAYMENTS_NOT_CONFIGURED:
                "A cobrança não está disponível neste ambiente.",
            PAYMENTS_PLAN_NOT_FOUND: "Este plano não está mais disponível.",
            PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE:
                "Você já tem uma assinatura ativa. Use Gerenciar assinatura para trocar de plano.",
            PAYMENTS_CHECKOUT_PAYMENT_PENDING:
                "Há um pagamento aguardando compensação. Espere a confirmação antes de assinar ou comprar de novo.",
            PAYMENTS_CHECKOUT_SESSION_NOT_FOUND:
                "Não encontramos esta sessão de pagamento na sua conta.",
            PAYMENTS_PRODUCT_NOT_FOUND: "Este produto não está mais à venda.",
            PAYMENTS_PURCHASE_ALREADY_OWNED: "Você já comprou este produto.",
            PAYMENTS_CUSTOMER_NOT_FOUND:
                "Não há assinatura para gerenciar nesta conta.",
            PAYMENTS_WITHDRAWAL_NOT_FOUND:
                "Não encontramos esta compra na sua conta.",
            PAYMENTS_WITHDRAWAL_EXPIRED:
                "O prazo para desistir desta compra terminou.",
            PAYMENTS_WITHDRAWAL_CREDITS_SPENT:
                "Os créditos deste pacote já foram usados. Fale com o suporte para pedir uma análise.",
            PAYMENTS_WITHDRAWAL_UNAVAILABLE:
                "Esta compra não aceita desistência automática. Fale com o suporte.",
            PAYMENTS_PROVIDER_UNAVAILABLE:
                "O serviço de pagamento não respondeu. Tente de novo em instantes.",
            PAYMENTS_PLAN_PRICE_AMOUNT_INVALID:
                "Informe um valor diferente do atual e aceito para esta moeda.",
            PAYMENTS_PLAN_PRICE_NOT_EDITABLE:
                "Este preço não pode ser alterado aqui. Use o Dashboard da Stripe.",
            PAYMENTS_PLAN_PRICE_CHANGED:
                "Este preço já foi alterado. A lista foi atualizada.",
            PAYMENTS_PLAN_PRICE_INCOMPLETE:
                "O valor novo já está à venda, mas o antigo não foi arquivado. Conclua a troca na lista.",
            PAYMENTS_PROVIDER_PERMISSION_DENIED:
                "A chave da Stripe foi recusada ou não tem permissão para esta ação. Confira as permissões de preços e produtos.",
            EMAIL_WEBHOOK_HANDLER_FAILED:
                "Não foi possível processar o evento de e-mail.",
            PAYMENTS_WEBHOOK_HANDLER_FAILED:
                "Não foi possível processar o evento de pagamento.",
            PLAN_SUBSCRIPTION_REQUIRED: "Esta ação exige uma assinatura ativa.",
            PLAN_FEATURE_REQUIRED: "O seu plano não inclui este recurso.",
            PLAN_LIMIT_REACHED:
                "Você atingiu o limite do seu plano. Mude de plano para continuar.",
            AI_NOT_CONFIGURED: "A geração com IA não está disponível.",
            AI_PROVIDER_FAILED:
                "Não foi possível gerar a resposta agora. Tente de novo em instantes.",
            AI_DAILY_LIMIT_REACHED:
                "Você atingiu o limite de gerações de hoje. Tente de novo amanhã.",
            AI_RESPONSE_INTERRUPTED:
                "A resposta foi interrompida antes do fim. O texto recebido continua na tela.",
            CREDITS_INSUFFICIENT:
                "Você não tem créditos suficientes. Compre um pacote na aba Cobrança da sua conta.",
            ONBOARDING_STEP_NOT_SKIPPABLE: "Este passo não pode ser pulado.",
            ONBOARDING_STEP_OUT_OF_ORDER:
                "Seu progresso mudou em outra aba. Atualizamos para o passo certo.",
            ONBOARDING_UPDATE_FAILED:
                "Não foi possível salvar seu progresso. Tente de novo.",
            USERS_NOTHING_TO_UPDATE: "Nenhum dado para atualizar.",
            VALIDATION_FAILED: "Dados inválidos.",
            RECORD_CHANGED:
                "Este registro foi alterado depois que você o abriu. Atualize a página e tente de novo.",
            BULK_LIMIT_EXCEEDED:
                "Registros demais para uma ação só. Selecione menos e tente de novo.",
            USERS_AUTH_EMAIL_ALREADY_IN_USE: "Este e-mail já está em uso.",
            USERS_AUTH_WEAK_PASSWORD: "Senha muito fraca.",
            AUTH_PASSWORD_TOO_SHORT:
                "A senha deve ter pelo menos 8 caracteres.",
            AUTH_PASSWORD_COMPROMISED:
                "Essa senha é muito comum ou já apareceu em vazamentos de dados. Escolha outra.",
            USERS_AUTH_INVALID_EMAIL: "E-mail inválido.",
            USERS_AUTH_RATE_LIMITED:
                "Muitas tentativas. Tente novamente em instantes.",
            USERS_AUTH_SIGN_UP_FAILED: "Não foi possível criar o usuário.",
            USER_INVITATION_REQUIRED:
                "Este produto envia convites por e-mail. Cadastre a pessoa pelo convite, sem senha.",
            USER_INVITATION_RECENTLY_SENT:
                "Este convite acabou de ser enviado. Espere um minuto para reenviar.",
            USER_INVITATION_NOT_FOUND: "Convite não encontrado.",
            USER_INVITATION_INVALID:
                "Este convite não vale mais. Peça um novo a quem convidou você.",
            USER_INVITATION_FAILED:
                "Não foi possível concluir o convite agora. Tente novamente.",
            USERS_PROFILE_CREATE_FAILED:
                "Não foi possível salvar o perfil do usuário.",
            COMMON_PANEL_FORBIDDEN:
                "Esta ação não está disponível para o seu perfil.",
            ANNOUNCEMENT_NOT_FOUND: "Aviso não encontrado.",
            ANNOUNCEMENT_ENDED:
                "Este aviso já foi encerrado e não pode mais ser alterado.",
            ANNOUNCEMENT_WINDOW_INVALID:
                "O fim precisa ser depois do início e no futuro.",
            ENTITY_NOT_FOUND: "Entidade não encontrada.",
            ROUTE_NOT_FOUND: "Este endereço não existe na API.",
            FEATURE_DISABLED:
                "Este recurso não está disponível para a sua conta.",
            FEATURE_FLAG_NOT_FOUND: "Esta chave de recurso não existe mais.",
            FEATURE_FLAG_ACCOUNT_INVALID:
                "Uma das contas escolhidas não existe mais. Atualize a página e tente de novo.",
            METHOD_NOT_ALLOWED: "Este endereço da API não aceita esse método.",
            ENTITY_CREATE_FAILED:
                "Não foi possível concluir o cadastro da entidade.",
            AUTH_RATE_LIMITED:
                "Muitas tentativas em pouco tempo. Aguarde um instante e tente de novo.",
            EMAIL_NOT_CONFIGURED:
                "O envio de e-mails não está configurado. Fale com o suporte.",
            EMAIL_SEND_FAILED:
                "Não foi possível enviar o e-mail agora. Tente de novo em instantes.",
            CONTACT_UNAVAILABLE:
                "O canal de contato não está disponível no momento.",
            WAITLIST_EMPTY: "Não há ninguém na lista de espera.",
            WAITLIST_LAUNCH_NOTICE_STARTED: "O envio do aviso já começou.",
            WAITLIST_LAUNCH_NOTICE_UNAVAILABLE:
                "O envio do aviso não está configurado neste ambiente.",
            WAITLIST_LAUNCH_NOTICE_IN_PROGRESS:
                "O aviso ainda está sendo enviado. Espere terminar para apagar a lista.",
            WAITLIST_DELETE_INCOMPLETE:
                "Parte da lista não foi apagada. Tente de novo.",
            WAITLIST_UNAVAILABLE:
                "A lista de espera não está aberta no momento.",
            CRON_NOT_CONFIGURED:
                "A tarefa agendada não está configurada neste ambiente.",
            CRON_UNAUTHORIZED: "Chamada da tarefa agendada sem autorização.",
            REENGAGEMENT_UNAVAILABLE:
                "Os e-mails de retorno não estão ligados neste ambiente.",
            WEEKLY_DIGEST_UNAVAILABLE:
                "O resumo semanal não está configurado neste ambiente.",
            EMAIL_UNSUBSCRIBE_LINK_INVALID:
                "Este link de descadastro não vale mais. Desligue os lembretes nas preferências da conta.",
            AUTH_OOB_CODE_INVALID: "Este link não é válido. Peça um novo.",
            AUTH_OOB_CODE_EXPIRED: "Este link expirou. Peça um novo.",
            AUTH_EMAIL_LINK_DISABLED: "Entrar por link não está disponível.",
            AUTH_SIGN_IN_PROVIDER_DISABLED:
                "Entrar por este provedor não está disponível.",
            AUTH_PASSWORD_RESET_FAILED:
                "Não foi possível redefinir a senha. Peça um novo link.",
            AUTH_EMAIL_VERIFICATION_FAILED:
                "Não foi possível confirmar o e-mail. Peça um novo link.",
            AUTH_EMAIL_VERIFICATION_REQUIRED:
                "Confirme seu e-mail com o código enviado para continuar.",
            AUTH_EMAIL_VERIFICATION_SEND_LIMIT:
                "Ainda não dá para pedir outro link de confirmação. Tente de novo mais tarde.",
            EMAIL_VERIFICATION_CODE_INVALID:
                "Código incorreto. Confira os 6 dígitos e tente de novo.",
            EMAIL_VERIFICATION_CODE_EXPIRED:
                "Este código não vale mais. Peça um código novo.",
            EMAIL_VERIFICATION_CODE_LOCKED:
                "Tentativas demais com este código. Peça um código novo.",
            EMAIL_VERIFICATION_CODE_RECENTLY_SENT:
                "Acabamos de enviar um código. Espere um minuto para pedir outro.",
            EMAIL_VERIFICATION_CODE_SEND_LIMIT:
                "Você pediu códigos demais. Espere para pedir outro.",
            EMAIL_VERIFICATION_CODE_CONFIRM_FAILED:
                "Não foi possível confirmar o e-mail agora. Digite o mesmo código de novo em instantes.",
            AUTH_EMAIL_CHANGE_FAILED:
                "Não foi possível trocar o e-mail. Peça a troca de novo.",
            ACCOUNT_EMAIL_UNCHANGED: "O novo e-mail é igual ao atual.",
            ACCOUNT_EMAIL_CHANGE_REAUTH_UNSUPPORTED:
                "Esta conta não tem senha para confirmar a troca de e-mail.",
            API_NOT_CONFIGURED: "O painel não está disponível neste ambiente.",
            STORAGE_NOT_CONFIGURED:
                "O envio de arquivos não está configurado. Fale com o suporte.",
            ATTACHMENT_TYPE_NOT_ALLOWED:
                "O conteúdo do arquivo não corresponde a um formato aceito.",
            ATTACHMENT_TOO_LARGE: "O arquivo passa do tamanho máximo.",
            ATTACHMENT_NOT_FOUND: "Este anexo não está mais disponível.",
            ATTACHMENT_INVALID:
                "Um dos anexos expirou. Remova-o e envie de novo.",
            ATTACHMENT_LIMIT_REACHED: "O registro atingiu o limite de anexos.",
            ATTACHMENT_UPLOAD_FAILED:
                "Não foi possível guardar o arquivo agora. Tente de novo em instantes.",
            UPLOAD_FILE_MISSING: "Nenhum arquivo foi enviado.",
            UPLOAD_FILE_TOO_LARGE: "O arquivo excede o tamanho máximo de 4 MB.",
            UPLOAD_FILE_TYPE_NOT_ALLOWED:
                "Formato não aceito. Envie JPG, PNG ou WebP.",
            UPLOAD_FAILED:
                "Não foi possível enviar o arquivo agora. Tente de novo em instantes.",
            ENTITY_PHOTO_INVALID: "Imagem inválida para esta entidade.",
            HEALTH_DEPENDENCY_UNAVAILABLE:
                "O serviço está indisponível no momento.",
            JOB_NOT_FOUND: "Esta tarefa não existe mais.",
            JOB_NOT_RETRYABLE: "Esta tarefa já voltou para a fila.",
            PAGINATION_CURSOR_INVALID:
                "A navegação expirou. Recarregue a lista.",
            PAGINATION_INDEX_MISSING:
                "A listagem está indisponível no momento. Tente de novo em instantes.",
            SUMMARY_INDEX_MISSING:
                "O resumo está indisponível no momento. Tente de novo em instantes.",
            NOTIFICATION_NOT_FOUND: "Notificação não encontrada.",
            FEEDBACK_UNAVAILABLE: "O envio de feedback não está disponível.",
            FEEDBACK_LIMIT_REACHED:
                "Você chegou ao limite de envios de hoje. Tente de novo amanhã.",
            FEEDBACK_NOT_FOUND: "Feedback não encontrado.",
            NOTIFICATIONS_INDEX_MISSING:
                "As notificações estão indisponíveis no momento. Tente de novo em instantes.",
            ORGANIZATION_MEMBERS_DISABLED:
                "Equipes não estão disponíveis neste ambiente.",
            ORGANIZATION_MEMBER_NOT_FOUND:
                "Esta pessoa não faz parte da equipe.",
            ORGANIZATION_OWNERSHIP_TARGET_SELF: "Você já é o dono da equipe.",
            ORGANIZATION_OWNERSHIP_TARGET_ARCHIVED:
                "Esta conta foi desativada e não pode receber a propriedade da equipe.",
            ORGANIZATION_OWNER_CANNOT_LEAVE:
                "O dono não pode sair nem ser removido da equipe. Antes, ele precisa transferir a propriedade a outro membro.",
            ORGANIZATION_ADMIN_REQUIRED:
                "Só o dono da equipe ou um administrador da organização pode fazer isso.",
            ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN:
                "Só o dono da equipe pode remover um administrador da organização.",
            ORGANIZATION_ROLE_TARGET_OWNER:
                "O papel do dono só muda quando ele transfere a propriedade da equipe.",
            ORGANIZATION_ROLE_TARGET_ARCHIVED:
                "Esta conta foi desativada e não pode ser administradora da organização.",
            ORGANIZATION_INVITATION_NOT_FOUND: "Convite não encontrado.",
            ORGANIZATION_INVITATION_ALREADY_MEMBER:
                "Esta pessoa já faz parte da equipe.",
            ORGANIZATION_INVITATION_LIMIT_REACHED:
                "A equipe chegou ao limite de convites pendentes. Revogue algum antes de convidar outra pessoa.",
            ORGANIZATION_INVITATION_RECENTLY_SENT:
                "Um convite acabou de ser enviado para este e-mail. Aguarde um minuto para reenviar.",
            ORGANIZATION_INVITATION_INVALID:
                "Este convite não vale mais. Peça um novo a quem convidou você.",
            ORGANIZATION_INVITATION_EXPIRED:
                "Este convite expirou. Peça um novo a quem convidou você.",
            ORGANIZATION_INVITATION_EMAIL_MISMATCH:
                "Este convite foi enviado para outro e-mail. Entre com a conta desse e-mail para aceitar.",
            ORGANIZATION_INVITATION_OWNER_HAS_MEMBERS:
                "Você é dono de uma equipe com membros. Transfira a propriedade a um deles ou remova-os antes de entrar em outra equipe.",
            ORGANIZATION_INVITATION_FAILED:
                "Não foi possível enviar o convite agora. Tente de novo em instantes.",
        },
    },
    en: {
        error: {
            unexpected: "An unexpected error occurred",
            requestIdLabel: "Error code",
        },
        apiErrors: {
            AUTH_MISSING_BEARER: "Missing authentication token.",
            AUTH_INVALID_TOKEN: "Invalid or expired session.",
            AUTH_INVALID_CREDENTIALS: "Incorrect email or password.",
            ADMIN_FORBIDDEN: "You do not have permission for this action.",
            AUTH_REQUEST_USER_ID_MISMATCH: "Invalid request context.",
            AUTH_REQUEST_USER_ROLE_MISMATCH: "Invalid request context.",
            AUTH_REQUEST_PANEL_FORBIDDEN:
                "This panel is not allowed for your account.",
            AUTH_REQUEST_IMPERSONATION_FORBIDDEN:
                "You cannot act as another user.",
            AUTH_REQUEST_ADMIN_TARGET_INVALID: "Invalid request context.",
            AUTH_REQUEST_IMPERSONATION_REQUIRED:
                "Select a user for this panel.",
            AUTH_REQUEST_IMPERSONATION_TARGET_INVALID:
                "This account is no longer available. Go back to Administration and choose someone else.",
            AUTH_REQUEST_IMPERSONATION_READ_ONLY:
                "Read-only: you are acting as another user.",
            AUTH_MISSING_TOKEN: "Missing authentication token.",
            AUTH_FORBIDDEN_ORIGIN: "Request origin not allowed.",
            AUTH_NO_SESSION: "No active session.",
            AUTH_SESSION_EXPIRED:
                "Your session reached its maximum lifetime. Sign in again.",
            USERS_NOT_FOUND: "User not found.",
            USERS_DELETE_BILLING_FAILED:
                "We couldn't cancel this user's subscription, so they were not archived. Try again in a moment.",
            USERS_DELETE_AUTH_FAILED:
                "We couldn't block this user's access, so they were not archived. Try again in a moment.",
            USERS_SESSIONS_NOT_REVOKED:
                "The user was disabled, but we couldn't end their open sessions. While the account stays disabled, they can't sign in.",
            USERS_DELETE_ORGANIZATION_HAS_MEMBERS:
                "This user owns a team that still has members, so they were not archived. First they must hand ownership to one of the members, or the members must leave or be removed.",
            USERS_SELF_LOCKOUT_FORBIDDEN:
                "You can't disable, archive or remove admin access from your own account.",
            ACCOUNT_NOTHING_TO_UPDATE: "Nothing to update.",
            ACCOUNT_AVATAR_INVALID:
                "That image cannot be used as your profile picture.",
            ACCOUNT_CURRENT_PASSWORD_INVALID: "The current password is wrong.",
            ACCOUNT_PASSWORD_UNSUPPORTED:
                "This account does not use a password. Sign in with your original provider.",
            ACCOUNT_PASSWORD_ALREADY_SET:
                "This account already has a password. Use the password change instead.",
            ACCOUNT_REAUTH_INVALID:
                "We could not confirm your Google account. Try again.",
            ACCOUNT_SIGN_IN_METHOD_NOT_FOUND:
                "This sign-in method is not linked to the account.",
            ACCOUNT_SIGN_IN_METHOD_LAST:
                "The account's only sign-in method cannot be removed.",
            ACCOUNT_UPDATE_FAILED:
                "Your account could not be saved. Try again.",
            ACCOUNT_SESSIONS_REVOKE_FAILED:
                "The sessions could not be ended. Try again.",
            AUTH_SESSIONS_NOT_REVOKED:
                'Your change was saved, but we could not end the other sessions of this account. Sign in again and use "Sign out everywhere" under Security.',
            AUTH_SECOND_FACTOR_REQUIRED:
                "Enter your two-step verification code to continue.",
            AUTH_SECOND_FACTOR_INVALID_CODE:
                "Invalid or already used code. Check it and try again.",
            AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS:
                "Too many wrong attempts. Sign in again to try once more.",
            AUTH_SECOND_FACTOR_UNAVAILABLE:
                "Two-step verification is not available.",
            ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED:
                "Two-step verification is already on.",
            ACCOUNT_SECOND_FACTOR_NOT_ENABLED:
                "Two-step verification is not on.",
            ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED:
                "Setup expired. Start again to get a new key.",
            ACCOUNT_RECENT_SIGN_IN_REQUIRED:
                "For your security, sign in again and repeat this within the next 5 minutes.",
            AUTH_SESSION_REVOKED:
                "This session was ended. Sign in again to continue.",
            ACCOUNT_SESSION_NOT_FOUND:
                "Session not found. Refresh the list and try again.",
            ACCOUNT_SESSION_IS_CURRENT:
                "This is the session you are using. Use Sign out to end it.",
            ACCOUNT_SESSION_UNIDENTIFIED:
                "This session could not be identified. Sign in again and retry.",
            ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN:
                "Data cannot be exported while you are acting as another user.",
            ENTITY_EXPORT_IMPERSONATION_FORBIDDEN:
                "The list cannot be exported while you are acting as another user.",
            ACCOUNT_EXPORT_FAILED:
                "Your data file could not be generated. Try again.",
            ACCOUNT_DELETION_CONFIRMATION_INVALID:
                "Enter your current password to confirm the deletion.",
            ACCOUNT_DELETION_REAUTH_UNSUPPORTED:
                "This account has no password to confirm the deletion. Use the privacy channel.",
            ACCOUNT_DELETION_FAILED:
                "The account deletion could not be completed. Try again.",
            ACCOUNT_DELETION_BILLING_FAILED:
                "We couldn't cancel your subscription, so the account was not deleted. Try again in a moment.",
            ACCOUNT_DELETION_ORGANIZATION_HAS_MEMBERS:
                "Your team still has members. Hand ownership to one of them or remove them before deleting your account.",
            ORGANIZATION_FORBIDDEN: "Only the team owner can do this.",
            PAYMENTS_NOT_CONFIGURED:
                "Billing is not available in this environment.",
            PAYMENTS_PLAN_NOT_FOUND: "This plan is no longer available.",
            PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE:
                "You already have an active subscription. Use Manage subscription to change plans.",
            PAYMENTS_CHECKOUT_PAYMENT_PENDING:
                "A payment is still clearing. Wait for it to be confirmed before subscribing or buying again.",
            PAYMENTS_CHECKOUT_SESSION_NOT_FOUND:
                "We couldn't find this checkout session in your account.",
            PAYMENTS_PRODUCT_NOT_FOUND: "This product is no longer for sale.",
            PAYMENTS_PURCHASE_ALREADY_OWNED: "You already bought this product.",
            PAYMENTS_CUSTOMER_NOT_FOUND:
                "There is no subscription to manage on this account.",
            PAYMENTS_WITHDRAWAL_NOT_FOUND:
                "We couldn't find this purchase in your account.",
            PAYMENTS_WITHDRAWAL_EXPIRED:
                "The period to withdraw from this purchase has ended.",
            PAYMENTS_WITHDRAWAL_CREDITS_SPENT:
                "The credits in this pack have been used. Contact support to have it reviewed.",
            PAYMENTS_WITHDRAWAL_UNAVAILABLE:
                "This purchase can't be withdrawn automatically. Contact support.",
            PAYMENTS_PROVIDER_UNAVAILABLE:
                "The payment service did not respond. Try again in a moment.",
            PAYMENTS_PLAN_PRICE_AMOUNT_INVALID:
                "Enter an amount different from the current one and accepted for this currency.",
            PAYMENTS_PLAN_PRICE_NOT_EDITABLE:
                "This price cannot be changed here. Use the Stripe Dashboard.",
            PAYMENTS_PLAN_PRICE_CHANGED:
                "This price was already changed. The list has been updated.",
            PAYMENTS_PLAN_PRICE_INCOMPLETE:
                "The new amount is on sale, but the old price was not archived. Finish the change from the list.",
            PAYMENTS_PROVIDER_PERMISSION_DENIED:
                "The Stripe key was refused or lacks permission for this action. Check the price and product permissions.",
            EMAIL_WEBHOOK_HANDLER_FAILED:
                "The email event could not be processed.",
            PAYMENTS_WEBHOOK_HANDLER_FAILED:
                "The payment event could not be processed.",
            PLAN_SUBSCRIPTION_REQUIRED:
                "This action requires an active subscription.",
            PLAN_FEATURE_REQUIRED: "Your plan does not include this feature.",
            PLAN_LIMIT_REACHED:
                "You've reached your plan's limit. Change plans to keep going.",
            AI_NOT_CONFIGURED: "AI generation is not available.",
            AI_PROVIDER_FAILED:
                "We could not generate a response right now. Try again in a moment.",
            AI_DAILY_LIMIT_REACHED:
                "You have reached today's generation limit. Try again tomorrow.",
            AI_RESPONSE_INTERRUPTED:
                "The response was cut off before it finished. The text received so far is still on screen.",
            CREDITS_INSUFFICIENT:
                "You don't have enough credits. Buy a pack in the Billing tab of your account.",
            ONBOARDING_STEP_NOT_SKIPPABLE: "This step cannot be skipped.",
            ONBOARDING_STEP_OUT_OF_ORDER:
                "Your progress changed in another tab. We moved you to the right step.",
            ONBOARDING_UPDATE_FAILED:
                "Your progress could not be saved. Try again.",
            USERS_NOTHING_TO_UPDATE: "Nothing to update.",
            VALIDATION_FAILED: "Invalid data.",
            RECORD_CHANGED:
                "This record was changed after you opened it. Refresh the page and try again.",
            BULK_LIMIT_EXCEEDED:
                "Too many records for a single action. Select fewer and try again.",
            USERS_AUTH_EMAIL_ALREADY_IN_USE: "This email is already in use.",
            USERS_AUTH_WEAK_PASSWORD: "Password is too weak.",
            AUTH_PASSWORD_TOO_SHORT:
                "The password must have at least 8 characters.",
            AUTH_PASSWORD_COMPROMISED:
                "This password is too common or has appeared in a data breach. Choose another one.",
            USERS_AUTH_INVALID_EMAIL: "Invalid email.",
            USERS_AUTH_RATE_LIMITED: "Too many attempts. Try again shortly.",
            USERS_AUTH_SIGN_UP_FAILED: "Could not create the user.",
            USER_INVITATION_REQUIRED:
                "This product sends invitations by email. Add the person through an invitation, without a password.",
            USER_INVITATION_RECENTLY_SENT:
                "This invitation was just sent. Wait a minute before sending it again.",
            USER_INVITATION_NOT_FOUND: "Invitation not found.",
            USER_INVITATION_INVALID:
                "This invitation is no longer valid. Ask whoever invited you for a new one.",
            USER_INVITATION_FAILED:
                "Could not complete the invitation right now. Try again.",
            USERS_PROFILE_CREATE_FAILED: "Could not save the user profile.",
            COMMON_PANEL_FORBIDDEN:
                "This action is not available for your account.",
            ANNOUNCEMENT_NOT_FOUND: "Announcement not found.",
            ANNOUNCEMENT_ENDED:
                "This announcement has already ended and can no longer be changed.",
            ANNOUNCEMENT_WINDOW_INVALID:
                "The end must be after the start and in the future.",
            ENTITY_NOT_FOUND: "Entity not found.",
            ROUTE_NOT_FOUND: "This API route does not exist.",
            FEATURE_DISABLED: "This feature is not available for your account.",
            FEATURE_FLAG_NOT_FOUND: "This feature flag no longer exists.",
            FEATURE_FLAG_ACCOUNT_INVALID:
                "One of the chosen accounts no longer exists. Refresh the page and try again.",
            METHOD_NOT_ALLOWED: "This API route does not accept that method.",
            ENTITY_CREATE_FAILED: "Could not finish creating the entity.",
            AUTH_RATE_LIMITED:
                "Too many attempts in a short time. Wait a moment and try again.",
            EMAIL_NOT_CONFIGURED:
                "Email delivery is not configured. Contact support.",
            EMAIL_SEND_FAILED:
                "The email could not be sent right now. Try again shortly.",
            CONTACT_UNAVAILABLE:
                "The contact channel is not available right now.",
            WAITLIST_EMPTY: "There is no one on the waitlist.",
            WAITLIST_LAUNCH_NOTICE_STARTED:
                "The launch notice is already being sent.",
            WAITLIST_LAUNCH_NOTICE_UNAVAILABLE:
                "The launch notice is not configured in this environment.",
            WAITLIST_LAUNCH_NOTICE_IN_PROGRESS:
                "The notice is still being sent. Wait until it finishes to delete the list.",
            WAITLIST_DELETE_INCOMPLETE:
                "Part of the list was not deleted. Try again.",
            WAITLIST_UNAVAILABLE: "The waitlist is not open right now.",
            CRON_NOT_CONFIGURED:
                "The scheduled job is not configured in this environment.",
            CRON_UNAUTHORIZED: "Scheduled job call without authorization.",
            REENGAGEMENT_UNAVAILABLE:
                "Re-engagement emails are not turned on in this environment.",
            WEEKLY_DIGEST_UNAVAILABLE:
                "The weekly summary is not configured in this environment.",
            EMAIL_UNSUBSCRIBE_LINK_INVALID:
                "This unsubscribe link no longer works. Turn the reminders off in your account preferences.",
            AUTH_OOB_CODE_INVALID: "This link is not valid. Request a new one.",
            AUTH_OOB_CODE_EXPIRED: "This link has expired. Request a new one.",
            AUTH_EMAIL_LINK_DISABLED: "Sign-in by email link is not available.",
            AUTH_SIGN_IN_PROVIDER_DISABLED:
                "Sign-in with this provider is not available.",
            AUTH_PASSWORD_RESET_FAILED:
                "Could not reset the password. Request a new link.",
            AUTH_EMAIL_VERIFICATION_FAILED:
                "Could not confirm the email. Request a new link.",
            AUTH_EMAIL_VERIFICATION_REQUIRED:
                "Confirm your email with the code we sent to continue.",
            AUTH_EMAIL_VERIFICATION_SEND_LIMIT:
                "You can't request another confirmation link yet. Try again later.",
            EMAIL_VERIFICATION_CODE_INVALID:
                "Wrong code. Check the 6 digits and try again.",
            EMAIL_VERIFICATION_CODE_EXPIRED:
                "This code is no longer valid. Request a new code.",
            EMAIL_VERIFICATION_CODE_LOCKED:
                "Too many attempts with this code. Request a new code.",
            EMAIL_VERIFICATION_CODE_RECENTLY_SENT:
                "We just sent a code. Wait a minute before asking for another.",
            EMAIL_VERIFICATION_CODE_SEND_LIMIT:
                "You asked for too many codes. Wait before asking for another.",
            EMAIL_VERIFICATION_CODE_CONFIRM_FAILED:
                "Could not confirm the email right now. Enter the same code again in a moment.",
            AUTH_EMAIL_CHANGE_FAILED:
                "Could not change the email. Request the change again.",
            ACCOUNT_EMAIL_UNCHANGED:
                "The new email is the same as the current one.",
            ACCOUNT_EMAIL_CHANGE_REAUTH_UNSUPPORTED:
                "This account has no password to confirm the email change.",
            API_NOT_CONFIGURED:
                "The dashboard is not available in this environment.",
            STORAGE_NOT_CONFIGURED:
                "File uploads are not configured. Contact support.",
            ATTACHMENT_TYPE_NOT_ALLOWED:
                "The file content does not match an accepted format.",
            ATTACHMENT_TOO_LARGE: "The file is over the maximum size.",
            ATTACHMENT_NOT_FOUND: "This attachment is no longer available.",
            ATTACHMENT_INVALID:
                "One of the attachments expired. Remove it and upload it again.",
            ATTACHMENT_LIMIT_REACHED:
                "The record reached its attachment limit.",
            ATTACHMENT_UPLOAD_FAILED:
                "The file could not be stored right now. Try again shortly.",
            UPLOAD_FILE_MISSING: "No file was sent.",
            UPLOAD_FILE_TOO_LARGE: "The file exceeds the 4 MB limit.",
            UPLOAD_FILE_TYPE_NOT_ALLOWED:
                "Format not accepted. Send JPG, PNG or WebP.",
            UPLOAD_FAILED:
                "Could not upload the file right now. Try again shortly.",
            ENTITY_PHOTO_INVALID: "Invalid image for this record.",
            HEALTH_DEPENDENCY_UNAVAILABLE:
                "The service is unavailable right now.",
            JOB_NOT_FOUND: "This job no longer exists.",
            JOB_NOT_RETRYABLE: "This job is already back in the queue.",
            PAGINATION_CURSOR_INVALID:
                "This page reference expired. Reload the list.",
            PAGINATION_INDEX_MISSING:
                "The listing is unavailable right now. Try again shortly.",
            SUMMARY_INDEX_MISSING:
                "The summary is unavailable right now. Try again shortly.",
            NOTIFICATION_NOT_FOUND: "Notification not found.",
            FEEDBACK_UNAVAILABLE: "Sending feedback is not available.",
            FEEDBACK_LIMIT_REACHED:
                "You reached today's limit. Try again tomorrow.",
            FEEDBACK_NOT_FOUND: "Feedback not found.",
            NOTIFICATIONS_INDEX_MISSING:
                "Notifications are unavailable right now. Try again shortly.",
            ORGANIZATION_MEMBERS_DISABLED:
                "Teams are not available in this environment.",
            ORGANIZATION_MEMBER_NOT_FOUND:
                "This person is not part of the team.",
            ORGANIZATION_OWNERSHIP_TARGET_SELF: "You already own the team.",
            ORGANIZATION_OWNERSHIP_TARGET_ARCHIVED:
                "This account was deactivated and cannot receive team ownership.",
            ORGANIZATION_OWNER_CANNOT_LEAVE:
                "The owner cannot leave or be removed from the team. They must hand ownership to another member first.",
            ORGANIZATION_ADMIN_REQUIRED:
                "Only the team owner or an organization admin can do this.",
            ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN:
                "Only the team owner can remove an organization admin.",
            ORGANIZATION_ROLE_TARGET_OWNER:
                "The owner's role only changes when they transfer team ownership.",
            ORGANIZATION_ROLE_TARGET_ARCHIVED:
                "This account was deactivated and cannot be an organization admin.",
            ORGANIZATION_INVITATION_NOT_FOUND: "Invitation not found.",
            ORGANIZATION_INVITATION_ALREADY_MEMBER:
                "This person is already part of the team.",
            ORGANIZATION_INVITATION_LIMIT_REACHED:
                "The team reached the limit of pending invitations. Revoke one before inviting someone else.",
            ORGANIZATION_INVITATION_RECENTLY_SENT:
                "An invitation was just sent to this email. Wait a minute to resend it.",
            ORGANIZATION_INVITATION_INVALID:
                "This invitation is no longer valid. Ask whoever invited you for a new one.",
            ORGANIZATION_INVITATION_EXPIRED:
                "This invitation has expired. Ask whoever invited you for a new one.",
            ORGANIZATION_INVITATION_EMAIL_MISMATCH:
                "This invitation was sent to another email. Sign in with that account to accept it.",
            ORGANIZATION_INVITATION_OWNER_HAS_MEMBERS:
                "You own a team that has members. Hand ownership to one of them or remove them before joining another team.",
            ORGANIZATION_INVITATION_FAILED:
                "We couldn't send the invitation right now. Try again in a moment.",
        },
    },
    es: {
        error: {
            unexpected: "Ocurrió un error inesperado",
            requestIdLabel: "Código del error",
        },
        apiErrors: {
            AUTH_MISSING_BEARER: "Falta el token de autenticación.",
            AUTH_INVALID_TOKEN: "Sesión inválida o expirada.",
            AUTH_INVALID_CREDENTIALS:
                "Correo electrónico o contraseña incorrectos.",
            ADMIN_FORBIDDEN: "No tienes permiso para esta acción.",
            AUTH_REQUEST_USER_ID_MISMATCH: "Contexto de solicitud no válido.",
            AUTH_REQUEST_USER_ROLE_MISMATCH: "Contexto de solicitud no válido.",
            AUTH_REQUEST_PANEL_FORBIDDEN:
                "Este panel no está permitido para tu cuenta.",
            AUTH_REQUEST_IMPERSONATION_FORBIDDEN:
                "No puedes actuar como otro usuario.",
            AUTH_REQUEST_ADMIN_TARGET_INVALID:
                "Contexto de solicitud no válido.",
            AUTH_REQUEST_IMPERSONATION_REQUIRED:
                "Selecciona un usuario para este panel.",
            AUTH_REQUEST_IMPERSONATION_TARGET_INVALID:
                "Esta cuenta ya no está disponible. Vuelve a Administración y elige a otra persona.",
            AUTH_REQUEST_IMPERSONATION_READ_ONLY:
                "Solo lectura: estás actuando como otro usuario.",
            AUTH_MISSING_TOKEN: "Falta el token de autenticación.",
            AUTH_FORBIDDEN_ORIGIN: "Origen de la solicitud no permitido.",
            AUTH_NO_SESSION: "No hay sesión activa.",
            AUTH_SESSION_EXPIRED:
                "Tu sesión alcanzó el tiempo máximo. Inicia sesión de nuevo.",
            USERS_NOT_FOUND: "Usuario no encontrado.",
            USERS_DELETE_BILLING_FAILED:
                "No pudimos cancelar la suscripción de este usuario, así que no se archivó. Inténtalo de nuevo en unos instantes.",
            USERS_DELETE_AUTH_FAILED:
                "No pudimos bloquear el acceso de este usuario, así que no se archivó. Inténtalo de nuevo en unos instantes.",
            USERS_SESSIONS_NOT_REVOKED:
                "El usuario fue desactivado, pero no pudimos cerrar sus sesiones abiertas. Mientras la cuenta siga desactivada, no puede iniciar sesión.",
            USERS_DELETE_ORGANIZATION_HAS_MEMBERS:
                "Este usuario es dueño de un equipo que todavía tiene miembros, así que no se archivó. Antes, debe transferir la propiedad a uno de los miembros, o los miembros deben salir o ser quitados del equipo.",
            USERS_SELF_LOCKOUT_FORBIDDEN:
                "No puedes desactivar, archivar ni quitar el acceso de administrador de tu propia cuenta.",
            ACCOUNT_NOTHING_TO_UPDATE: "Nada para actualizar.",
            ACCOUNT_AVATAR_INVALID:
                "Esa imagen no se puede usar como foto de perfil.",
            ACCOUNT_CURRENT_PASSWORD_INVALID:
                "La contraseña actual es incorrecta.",
            ACCOUNT_PASSWORD_UNSUPPORTED:
                "Esta cuenta no usa contraseña. Entra con tu proveedor de acceso original.",
            ACCOUNT_PASSWORD_ALREADY_SET:
                "Esta cuenta ya tiene contraseña. Usa el cambio de contraseña.",
            ACCOUNT_REAUTH_INVALID:
                "No pudimos confirmar tu cuenta de Google. Inténtalo de nuevo.",
            ACCOUNT_SIGN_IN_METHOD_NOT_FOUND:
                "Este método de inicio de sesión no está vinculado a la cuenta.",
            ACCOUNT_SIGN_IN_METHOD_LAST:
                "No se puede quitar el único método de inicio de sesión de la cuenta.",
            ACCOUNT_UPDATE_FAILED:
                "No se pudo guardar tu cuenta. Inténtalo de nuevo.",
            ACCOUNT_SESSIONS_REVOKE_FAILED:
                "No se pudieron cerrar las sesiones. Inténtalo de nuevo.",
            AUTH_SESSIONS_NOT_REVOKED:
                'El cambio se guardó, pero no pudimos cerrar las otras sesiones de esta cuenta. Vuelve a entrar y usa "Cerrar sesión en todos los dispositivos" en Seguridad.',
            AUTH_SECOND_FACTOR_REQUIRED:
                "Confirma el código de verificación en dos pasos para continuar.",
            AUTH_SECOND_FACTOR_INVALID_CODE:
                "Código inválido o ya usado. Revísalo e inténtalo de nuevo.",
            AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS:
                "Demasiados intentos fallidos. Inicia sesión de nuevo para volver a intentarlo.",
            AUTH_SECOND_FACTOR_UNAVAILABLE:
                "La verificación en dos pasos no está disponible.",
            ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED:
                "La verificación en dos pasos ya está activada.",
            ACCOUNT_SECOND_FACTOR_NOT_ENABLED:
                "La verificación en dos pasos no está activada.",
            ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED:
                "La activación expiró. Empieza de nuevo para generar otra clave.",
            ACCOUNT_RECENT_SIGN_IN_REQUIRED:
                "Por seguridad, vuelve a iniciar sesión y repite la acción en los próximos 5 minutos.",
            AUTH_SESSION_REVOKED:
                "Esta sesión fue cerrada. Inicia sesión de nuevo para continuar.",
            ACCOUNT_SESSION_NOT_FOUND:
                "Sesión no encontrada. Actualiza la lista e inténtalo de nuevo.",
            ACCOUNT_SESSION_IS_CURRENT:
                "Esta es la sesión que estás usando. Para cerrarla, usa Salir.",
            ACCOUNT_SESSION_UNIDENTIFIED:
                "No se pudo identificar esta sesión. Inicia sesión de nuevo e inténtalo otra vez.",
            ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN:
                "No se pueden exportar los datos mientras actúas como otro usuario.",
            ENTITY_EXPORT_IMPERSONATION_FORBIDDEN:
                "No se puede exportar la lista mientras actúas como otro usuario.",
            ACCOUNT_EXPORT_FAILED:
                "No se pudo generar el archivo con tus datos. Inténtalo de nuevo.",
            ACCOUNT_DELETION_CONFIRMATION_INVALID:
                "Indica tu contraseña actual para confirmar la eliminación.",
            ACCOUNT_DELETION_REAUTH_UNSUPPORTED:
                "Esta cuenta no tiene contraseña para confirmar la eliminación. Usa el canal de privacidad.",
            ACCOUNT_DELETION_FAILED:
                "No se pudo completar la eliminación de la cuenta. Inténtalo de nuevo.",
            ACCOUNT_DELETION_BILLING_FAILED:
                "No pudimos cancelar tu suscripción, así que la cuenta no se eliminó. Inténtalo de nuevo en unos instantes.",
            ACCOUNT_DELETION_ORGANIZATION_HAS_MEMBERS:
                "Tu equipo todavía tiene miembros. Transfiere la propiedad a uno de ellos o quítalos antes de eliminar tu cuenta.",
            ORGANIZATION_FORBIDDEN:
                "Solo el dueño del equipo puede hacer esto.",
            PAYMENTS_NOT_CONFIGURED:
                "La facturación no está disponible en este entorno.",
            PAYMENTS_PLAN_NOT_FOUND: "Este plan ya no está disponible.",
            PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE:
                "Ya tienes una suscripción activa. Usa Gestionar suscripción para cambiar de plan.",
            PAYMENTS_CHECKOUT_PAYMENT_PENDING:
                "Hay un pago pendiente de acreditación. Espera la confirmación antes de suscribirte o comprar de nuevo.",
            PAYMENTS_CHECKOUT_SESSION_NOT_FOUND:
                "No encontramos esta sesión de pago en tu cuenta.",
            PAYMENTS_PRODUCT_NOT_FOUND: "Este producto ya no está a la venta.",
            PAYMENTS_PURCHASE_ALREADY_OWNED: "Ya compraste este producto.",
            PAYMENTS_CUSTOMER_NOT_FOUND:
                "No hay ninguna suscripción que gestionar en esta cuenta.",
            PAYMENTS_WITHDRAWAL_NOT_FOUND:
                "No encontramos esta compra en tu cuenta.",
            PAYMENTS_WITHDRAWAL_EXPIRED:
                "El plazo para desistir de esta compra terminó.",
            PAYMENTS_WITHDRAWAL_CREDITS_SPENT:
                "Los créditos de este paquete ya se usaron. Contacta con soporte para que lo revisen.",
            PAYMENTS_WITHDRAWAL_UNAVAILABLE:
                "Esta compra no admite el desistimiento automático. Contacta con soporte.",
            PAYMENTS_PROVIDER_UNAVAILABLE:
                "El servicio de pago no respondió. Inténtalo de nuevo en unos instantes.",
            PAYMENTS_PLAN_PRICE_AMOUNT_INVALID:
                "Escribe un importe distinto del actual y aceptado por esta moneda.",
            PAYMENTS_PLAN_PRICE_NOT_EDITABLE:
                "Este precio no se puede cambiar aquí. Usa el Dashboard de Stripe.",
            PAYMENTS_PLAN_PRICE_CHANGED:
                "Este precio ya se cambió. La lista se actualizó.",
            PAYMENTS_PLAN_PRICE_INCOMPLETE:
                "El nuevo importe ya está a la venta, pero el anterior no se archivó. Completa el cambio desde la lista.",
            PAYMENTS_PROVIDER_PERMISSION_DENIED:
                "La clave de Stripe fue rechazada o no tiene permiso para esta acción. Revisa los permisos de precios y productos.",
            EMAIL_WEBHOOK_HANDLER_FAILED:
                "No se pudo procesar el evento de correo.",
            PAYMENTS_WEBHOOK_HANDLER_FAILED:
                "No se pudo procesar el evento de pago.",
            PLAN_SUBSCRIPTION_REQUIRED:
                "Esta acción requiere una suscripción activa.",
            PLAN_FEATURE_REQUIRED: "Tu plan no incluye esta función.",
            PLAN_LIMIT_REACHED:
                "Alcanzaste el límite de tu plan. Cambia de plan para continuar.",
            AI_NOT_CONFIGURED: "La generación con IA no está disponible.",
            AI_PROVIDER_FAILED:
                "No pudimos generar la respuesta ahora. Inténtalo de nuevo en unos instantes.",
            AI_DAILY_LIMIT_REACHED:
                "Alcanzaste el límite de generaciones de hoy. Inténtalo de nuevo mañana.",
            AI_RESPONSE_INTERRUPTED:
                "La respuesta se interrumpió antes de terminar. El texto recibido sigue en pantalla.",
            CREDITS_INSUFFICIENT:
                "No tienes créditos suficientes. Compra un paquete en la pestaña Facturación de tu cuenta.",
            ONBOARDING_STEP_NOT_SKIPPABLE: "Este paso no se puede omitir.",
            ONBOARDING_STEP_OUT_OF_ORDER:
                "Tu progreso cambió en otra pestaña. Te llevamos al paso correcto.",
            ONBOARDING_UPDATE_FAILED:
                "No se pudo guardar tu progreso. Inténtalo de nuevo.",
            USERS_NOTHING_TO_UPDATE: "No hay datos para actualizar.",
            VALIDATION_FAILED: "Datos no válidos.",
            RECORD_CHANGED:
                "Este registro se modificó después de que lo abriste. Actualiza la página e inténtalo de nuevo.",
            BULK_LIMIT_EXCEEDED:
                "Demasiados registros para una sola acción. Selecciona menos e inténtalo de nuevo.",
            USERS_AUTH_EMAIL_ALREADY_IN_USE: "Este correo ya está en uso.",
            USERS_AUTH_WEAK_PASSWORD: "La contraseña es demasiado débil.",
            AUTH_PASSWORD_TOO_SHORT:
                "La contraseña debe tener al menos 8 caracteres.",
            AUTH_PASSWORD_COMPROMISED:
                "Esta contraseña es muy común o ya apareció en una filtración de datos. Elige otra.",
            USERS_AUTH_INVALID_EMAIL: "Correo no válido.",
            USERS_AUTH_RATE_LIMITED:
                "Demasiados intentos. Inténtalo de nuevo en unos momentos.",
            USERS_AUTH_SIGN_UP_FAILED: "No se pudo crear el usuario.",
            USER_INVITATION_REQUIRED:
                "Este producto envía invitaciones por correo. Registra a la persona con una invitación, sin contraseña.",
            USER_INVITATION_RECENTLY_SENT:
                "Esta invitación se acaba de enviar. Espera un minuto para reenviarla.",
            USER_INVITATION_NOT_FOUND: "Invitación no encontrada.",
            USER_INVITATION_INVALID:
                "Esta invitación ya no es válida. Pide una nueva a quien te invitó.",
            USER_INVITATION_FAILED:
                "No se pudo completar la invitación ahora. Inténtalo de nuevo.",
            USERS_PROFILE_CREATE_FAILED:
                "No se pudo guardar el perfil del usuario.",
            COMMON_PANEL_FORBIDDEN:
                "Esta acción no está disponible para tu cuenta.",
            ANNOUNCEMENT_NOT_FOUND: "Aviso no encontrado.",
            ANNOUNCEMENT_ENDED:
                "Este aviso ya finalizó y no se puede modificar.",
            ANNOUNCEMENT_WINDOW_INVALID:
                "El fin debe ser posterior al inicio y estar en el futuro.",
            ENTITY_NOT_FOUND: "Entidad no encontrada.",
            ROUTE_NOT_FOUND: "Esta ruta de la API no existe.",
            FEATURE_DISABLED: "Esta función no está disponible para tu cuenta.",
            FEATURE_FLAG_NOT_FOUND: "Este control de función ya no existe.",
            FEATURE_FLAG_ACCOUNT_INVALID:
                "Una de las cuentas elegidas ya no existe. Actualiza la página e inténtalo de nuevo.",
            METHOD_NOT_ALLOWED: "Esta ruta de la API no acepta ese método.",
            ENTITY_CREATE_FAILED:
                "No se pudo completar el registro de la entidad.",
            AUTH_RATE_LIMITED:
                "Demasiados intentos en poco tiempo. Espere un momento e inténtelo de nuevo.",
            EMAIL_NOT_CONFIGURED:
                "El envío de correos no está configurado. Contacta al soporte.",
            EMAIL_SEND_FAILED:
                "No se pudo enviar el correo ahora. Inténtalo de nuevo en unos momentos.",
            CONTACT_UNAVAILABLE:
                "El canal de contacto no está disponible en este momento.",
            WAITLIST_EMPTY: "No hay nadie en la lista de espera.",
            WAITLIST_LAUNCH_NOTICE_STARTED: "El envío del aviso ya comenzó.",
            WAITLIST_LAUNCH_NOTICE_UNAVAILABLE:
                "El envío del aviso no está configurado en este entorno.",
            WAITLIST_LAUNCH_NOTICE_IN_PROGRESS:
                "El aviso todavía se está enviando. Espera a que termine para borrar la lista.",
            WAITLIST_DELETE_INCOMPLETE:
                "Parte de la lista no se borró. Inténtalo de nuevo.",
            WAITLIST_UNAVAILABLE:
                "La lista de espera no está abierta en este momento.",
            CRON_NOT_CONFIGURED:
                "La tarea programada no está configurada en este entorno.",
            CRON_UNAUTHORIZED:
                "Llamada a la tarea programada sin autorización.",
            REENGAGEMENT_UNAVAILABLE:
                "Los correos de regreso no están activados en este entorno.",
            WEEKLY_DIGEST_UNAVAILABLE:
                "El resumen semanal no está configurado en este entorno.",
            EMAIL_UNSUBSCRIBE_LINK_INVALID:
                "Este enlace de baja ya no sirve. Desactiva los recordatorios en las preferencias de la cuenta.",
            AUTH_OOB_CODE_INVALID:
                "Este enlace no es válido. Solicita uno nuevo.",
            AUTH_OOB_CODE_EXPIRED:
                "Este enlace ha caducado. Solicita uno nuevo.",
            AUTH_EMAIL_LINK_DISABLED:
                "El acceso por enlace no está disponible.",
            AUTH_SIGN_IN_PROVIDER_DISABLED:
                "Entrar con este proveedor no está disponible.",
            AUTH_PASSWORD_RESET_FAILED:
                "No se pudo restablecer la contraseña. Solicita un enlace nuevo.",
            AUTH_EMAIL_VERIFICATION_FAILED:
                "No se pudo confirmar el correo. Solicita un enlace nuevo.",
            AUTH_EMAIL_VERIFICATION_REQUIRED:
                "Confirma tu correo con el código que enviamos para continuar.",
            AUTH_EMAIL_VERIFICATION_SEND_LIMIT:
                "Todavía no puedes pedir otro enlace de confirmación. Inténtalo de nuevo más tarde.",
            EMAIL_VERIFICATION_CODE_INVALID:
                "Código incorrecto. Revisa los 6 dígitos e inténtalo de nuevo.",
            EMAIL_VERIFICATION_CODE_EXPIRED:
                "Este código ya no es válido. Solicita un código nuevo.",
            EMAIL_VERIFICATION_CODE_LOCKED:
                "Demasiados intentos con este código. Solicita un código nuevo.",
            EMAIL_VERIFICATION_CODE_RECENTLY_SENT:
                "Acabamos de enviar un código. Espera un minuto para pedir otro.",
            EMAIL_VERIFICATION_CODE_SEND_LIMIT:
                "Pediste demasiados códigos. Espera para pedir otro.",
            EMAIL_VERIFICATION_CODE_CONFIRM_FAILED:
                "No se pudo confirmar el correo ahora. Escribe el mismo código de nuevo en un momento.",
            AUTH_EMAIL_CHANGE_FAILED:
                "No se pudo cambiar el correo. Solicita el cambio de nuevo.",
            ACCOUNT_EMAIL_UNCHANGED: "El nuevo correo es igual al actual.",
            ACCOUNT_EMAIL_CHANGE_REAUTH_UNSUPPORTED:
                "Esta cuenta no tiene contraseña para confirmar el cambio de correo.",
            API_NOT_CONFIGURED: "El panel no está disponible en este entorno.",
            STORAGE_NOT_CONFIGURED:
                "La subida de archivos no está configurada. Contacta al soporte.",
            ATTACHMENT_TYPE_NOT_ALLOWED:
                "El contenido del archivo no corresponde a un formato admitido.",
            ATTACHMENT_TOO_LARGE: "El archivo supera el tamaño máximo.",
            ATTACHMENT_NOT_FOUND: "Este adjunto ya no está disponible.",
            ATTACHMENT_INVALID:
                "Uno de los adjuntos caducó. Quítalo y envíalo de nuevo.",
            ATTACHMENT_LIMIT_REACHED:
                "El registro alcanzó el límite de adjuntos.",
            ATTACHMENT_UPLOAD_FAILED:
                "No se pudo guardar el archivo ahora. Inténtalo de nuevo en unos instantes.",
            UPLOAD_FILE_MISSING: "No se envió ningún archivo.",
            UPLOAD_FILE_TOO_LARGE: "El archivo supera el límite de 4 MB.",
            UPLOAD_FILE_TYPE_NOT_ALLOWED:
                "Formato no aceptado. Envía JPG, PNG o WebP.",
            UPLOAD_FAILED:
                "No se pudo subir el archivo ahora. Inténtalo en unos instantes.",
            ENTITY_PHOTO_INVALID: "Imagen no válida para este registro.",
            HEALTH_DEPENDENCY_UNAVAILABLE:
                "El servicio no está disponible en este momento.",
            JOB_NOT_FOUND: "Esta tarea ya no existe.",
            JOB_NOT_RETRYABLE: "Esta tarea ya volvió a la cola.",
            PAGINATION_CURSOR_INVALID:
                "La navegación expiró. Vuelve a cargar la lista.",
            PAGINATION_INDEX_MISSING:
                "El listado no está disponible ahora. Inténtalo de nuevo en unos instantes.",
            SUMMARY_INDEX_MISSING:
                "El resumen no está disponible ahora. Inténtalo de nuevo en unos instantes.",
            NOTIFICATION_NOT_FOUND: "Notificación no encontrada.",
            FEEDBACK_UNAVAILABLE: "El envío de comentarios no está disponible.",
            FEEDBACK_LIMIT_REACHED:
                "Llegaste al límite de envíos de hoy. Inténtalo de nuevo mañana.",
            FEEDBACK_NOT_FOUND: "Comentario no encontrado.",
            NOTIFICATIONS_INDEX_MISSING:
                "Las notificaciones no están disponibles ahora. Inténtalo de nuevo en unos instantes.",
            ORGANIZATION_MEMBERS_DISABLED:
                "Los equipos no están disponibles en este entorno.",
            ORGANIZATION_MEMBER_NOT_FOUND:
                "Esta persona no forma parte del equipo.",
            ORGANIZATION_OWNERSHIP_TARGET_SELF: "Ya eres el dueño del equipo.",
            ORGANIZATION_OWNERSHIP_TARGET_ARCHIVED:
                "Esta cuenta fue desactivada y no puede recibir la propiedad del equipo.",
            ORGANIZATION_OWNER_CANNOT_LEAVE:
                "El dueño no puede salir ni ser quitado del equipo. Antes debe transferir la propiedad a otro miembro.",
            ORGANIZATION_ADMIN_REQUIRED:
                "Solo el dueño del equipo o un administrador de la organización puede hacer esto.",
            ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN:
                "Solo el dueño del equipo puede quitar a un administrador de la organización.",
            ORGANIZATION_ROLE_TARGET_OWNER:
                "El rol del dueño solo cambia cuando transfiere la propiedad del equipo.",
            ORGANIZATION_ROLE_TARGET_ARCHIVED:
                "Esta cuenta fue desactivada y no puede ser administradora de la organización.",
            ORGANIZATION_INVITATION_NOT_FOUND: "Invitación no encontrada.",
            ORGANIZATION_INVITATION_ALREADY_MEMBER:
                "Esta persona ya forma parte del equipo.",
            ORGANIZATION_INVITATION_LIMIT_REACHED:
                "El equipo llegó al límite de invitaciones pendientes. Revoca alguna antes de invitar a otra persona.",
            ORGANIZATION_INVITATION_RECENTLY_SENT:
                "Se acaba de enviar una invitación a este correo. Espera un minuto para reenviarla.",
            ORGANIZATION_INVITATION_INVALID:
                "Esta invitación ya no es válida. Pide una nueva a quien te invitó.",
            ORGANIZATION_INVITATION_EXPIRED:
                "Esta invitación venció. Pide una nueva a quien te invitó.",
            ORGANIZATION_INVITATION_EMAIL_MISMATCH:
                "Esta invitación se envió a otro correo. Inicia sesión con esa cuenta para aceptarla.",
            ORGANIZATION_INVITATION_OWNER_HAS_MEMBERS:
                "Eres dueño de un equipo con miembros. Transfiere la propiedad a uno de ellos o quítalos antes de unirte a otro equipo.",
            ORGANIZATION_INVITATION_FAILED:
                "No pudimos enviar la invitación ahora. Inténtalo de nuevo en unos instantes.",
        },
    },
};

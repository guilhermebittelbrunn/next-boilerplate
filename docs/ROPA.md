# Registro das operações de tratamento de dados pessoais

> **Modelo, não parecer jurídico.** Este documento vem preenchido com o que o boilerplate faz e marca com
> `[FORK]` o que só o produto pode preencher. Revise com quem responde juridicamente pelo produto antes de
> usar como registro oficial.
>
> Fontes coletadas em 2026-09-30. Base na nota
> [`compliance-trust-baseline`](../specs/reference/research/compliance-trust-baseline.md), a revalidar depois de
> 2027-08-21. Prazo legal e lista de provedor mudam; confira antes de confiar num número daqui.

## Por que existe e como preencher

- A LGPD, art. 37, obriga controlador e operador a manter registro das operações que realizam,
  "especialmente quando baseado no legítimo interesse". A Res. CD/ANPD 2/2022, art. 9º, deixa o agente de
  pequeno porte cumprir isso de forma simplificada, sem isentá-lo. Quem faz tratamento de alto risco (art.
  4º) deixa de ser pequeno porte para esse fim (art. 3º).
- Na União Europeia, o GDPR art. 30(5) dispensa quem tem menos de 250 pessoas só quando o tratamento é
  ocasional, e o de um SaaS não é.
- Os blocos abaixo seguem o
  [modelo oficial da ANPD para agentes de pequeno porte](https://www.gov.br/anpd/pt-br/documentos-e-publicacoes/modelo_de_ropa_para_atpp.pdf),
  lido no próprio PDF em 2026-09-30. As instruções do modelo pedem um registro por processo, a marcação só
  dos **tipos** de dado (nunca números de CPF, RG ou a descrição do nome), a hipótese legal pelos arts. 7º
  e 11 da LGPD, e reservam Observações para encarregado, operadores e transferência internacional.

Cada registro abaixo descreve o que o boilerplate faz como ele vem. As hipóteses legais são sugestão e estão
marcadas `[FORK] confirmar`: escolher a base legal é decisão de quem responde pelo tratamento. Os provedores
citados em Compartilhamento estão, com região e contrato, em [`SUBPROCESSORS.md`](SUBPROCESSORS.md).

O registro é também uma resposta pronta: a ANPD pode pedi-lo durante a apuração de um incidente (Res.
15/2024, art. 8º; ver [`INCIDENT-RESPONSE.md`](INCIDENT-RESPONSE.md)).

## Informações de contato

| Campo | Valor |
|---|---|
| Organização | `[FORK]` |
| CNPJ | `[FORK]` |
| Endereço | `[FORK]` |
| Principal atividade | `[FORK]` |
| Gestor responsável | `[FORK]` |
| E-mail | `[FORK]` |
| Telefone | `[FORK]` |
| Data do registro | `[FORK]` |

## Registros

### 1. Cadastro e autenticação

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral. `[FORK]` marcar crianças e adolescentes ou idosos se o produto os atende. |
| Dados pessoais | Nome, e-mail, telefone. Outros: senha (o Firebase guarda só o hash), foto de perfil, preferência de tema e idioma, estado do onboarding, uid do Firebase, IP e user agent vistos pelo Firebase no login, origem do cadastro quando identificada (campanha do link, ou só o domínio do site de onde a pessoa veio; dado informado pelo navegador). Com a verificação em duas etapas ligada (`AUTH_SECOND_FACTOR_KEY`), a coleção `userSecondFactor` guarda um documento por uid: o segredo do app autenticador cifrado (o ativo e, durante a configuração, o pendente, com a data de início), a data em que o fator foi ligado, o último passo aceito (`lastUsedStep`), os 10 códigos de recuperação como HMAC-SHA256 com a data de uso de cada um e a data em que foram gerados, as tentativas erradas somadas (`failedAttempts`, `lastFailedAt`), criação e atualização. Nem o segredo nem os códigos de recuperação ficam legíveis no documento. |
| Compartilhamento | Google (Firebase Authentication e Cloud Firestore, incluindo `userSecondFactor`). Com Storage ligado, Google (Cloud Storage) para a foto. Com o login por GitHub ou Microsoft ligado, o provedor escolhido pela pessoa autentica a conta e entrega e-mail, nome e id ao Firebase ([`SUBPROCESSORS.md`](SUBPROCESSORS.md), linhas 11 e 12). Have I Been Pwned: recebe os 5 primeiros caracteres do hash de cada senha nova, salvo com `PWNED_PASSWORDS_ENABLED="false"` (linha 14). |
| Medidas de segurança | `firestore.rules` nega todo acesso direto de cliente, e só a API lê a base, com service account. Senha nova com no mínimo 8 caracteres e recusada se for comum ou já tiver vazado. Limite de requisições no login, no cadastro e na redefinição de senha, se `ARCJET_KEY` estiver definida (`apps/api/proxy.ts`, `STRICT_RATE_LIMITED_PATHS`). O segredo do segundo fator é cifrado com AES-256-GCM usando o uid como dado autenticado, os códigos de recuperação ficam como HMAC-SHA256, e só a service account da API lê `userSecondFactor` ([`SECURITY.md`](SECURITY.md), "Verificação em duas etapas"). `[FORK]` acrescentar as medidas próprias. |
| Período de armazenamento | Até a exclusão da conta, que é imediata e sem janela de arrependimento ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), "Declaração: até onde a exclusão de conta alcança"). O Google remove a conta do Authentication dos backups dele em até 180 dias e guarda o IP de login por algumas semanas ([privacidade do Firebase](https://firebase.google.com/support/privacy)). Com o backup do Firestore ligado, o perfil apagado continua nos backups até o fim da retenção deles, de até 14 semanas ([`BACKUP.md`](BACKUP.md)). O documento de `userSecondFactor` é apagado quando a pessoa desliga o fator e quando a conta é excluída, por ela mesma ou pelo admin. Uma configuração iniciada e nunca concluída mantém o segredo pendente cifrado até a pessoa recomeçar a configuração, que troca o segredo, ligar o fator ou excluir a conta. `[FORK]` prazo para conta inativa, se houver. |
| Processo, finalidade e hipótese legal | Processo: cadastro de usuários. Finalidade: dar acesso ao produto e, com a verificação em duas etapas, proteger o acesso à conta. Hipótese sugerida: execução de contrato (art. 7º, V). `[FORK]` confirmar. |
| Observações | Onde está no código: `apps/api/app/(routes)/auth/sign-up/route.ts`, `packages/sdk/src/types/user/user.ts`, `apps/api/(shared)/validation/account.schema.ts`, `apps/api/(shared)/repositories/user-second-factor.repository.ts`, `apps/api/app/(routes)/account/second-factor/`. Atendimento ao titular: exportação em `/account/export` e exclusão em `/account/deletion`. Canal do titular: `NEXT_PUBLIC_PRIVACY_CONTACT` (vazio, o canal é o formulário de `/contact`). Transferência: Firebase Authentication processa só nos Estados Unidos. `[FORK]` encarregado (publicado na política por `NEXT_PUBLIC_DPO_NAME` e `NEXT_PUBLIC_DPO_CONTACT`). |

Convite do admin (com a Resend configurada): o admin informa e-mail, nome opcional e tipo de conta, e o documento de
`userInvitation` guarda esses três dados, o hash do token, a validade de 7 dias e o último envio. A pessoa convidada
ainda não tem conta. A Resend entrega o e-mail, que leva o endereço convidado e o de quem convidou. Aceitar ou cancelar
apaga o documento na hora; o convite vencido sai pela política de TTL, e a exclusão de uma conta apaga o convite
pendente para o mesmo e-mail.

### 2. Sessão e registro de acesso

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral. |
| Dados pessoais | Outros: cookie de sessão, data do último acesso (`lastAccessAt`), IP, data e hora da requisição nos logs da plataforma de deploy. Para cada sessão (coleção `session`): navegador, sistema, tipo de aparelho, instante do login e do último uso (com precisão de 15 minutos) e, se encerrada, quando e por quê. O user agent bruto e o IP não são gravados. Com a Resend configurada, a sessão também guarda se a verificação de dispositivo é devida e quando foi feita (`newDeviceCheckRequired`, `newDeviceCheckedAt`), para comparar navegador e sistema com os das outras sessões da conta e avisar o titular de um acesso novo. |
| Compartilhamento | Google (Firebase Authentication emite e confere o cookie). Vercel, se o deploy é nela (logs de requisição). |
| Medidas de segurança | Cookie de sessão `httpOnly` conferido com revogação; o titular vê as sessões ativas na área de conta e encerra uma, todas as outras ou todas. A API recusa a credencial de uma sessão encerrada. |
| Período de armazenamento | Cookie de sessão: 5 dias por padrão (`SESSION_COOKIE_MAX_AGE_DAYS`, até 14), com teto absoluto de 30 dias desde o login (`SESSION_ABSOLUTE_MAX_AGE_DAYS`, até 90), em `packages/auth/session.ts:23-29`. Registros da coleção `session`: até a exclusão da conta, encerrados inclusive, que entram na exportação e são apagados num passo próprio da exclusão (`sessions`). Registro de acesso: 6 meses para provedor de aplicação constituído como pessoa jurídica com fins econômicos (Marco Civil, art. 15); o prazo real é o da retenção de log da plataforma ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §11). `[FORK]` confirmar a retenção configurada. |
| Processo, finalidade e hipótese legal | Processo: manter a sessão e guardar o registro de acesso. Finalidade: autenticar as requisições e cumprir a guarda do registro de acesso. Hipóteses sugeridas: execução de contrato (art. 7º, V) para a sessão; cumprimento de obrigação legal (art. 7º, II) para o registro de acesso do Marco Civil. `[FORK]` confirmar. |
| Observações | Onde está no código: `packages/auth/session.ts`, `packages/auth/server.ts:315-328`, `packages/sdk/src/types/user/user.ts` (`lastAccessAt`), `apps/api/(shared)/repositories/session.repository.ts`, `apps/api/(shared)/lib/user-agent.ts`. O log estruturado da API não grava IP (`apps/api/proxy.ts`, `logBlocked`); o IP que existe está no log de requisição da plataforma. O relato de violação da CSP (`apps/api/app/(routes)/csp-reports/route.ts`) vira uma linha com diretiva, origem barrada e página sem query, com os identificadores do caminho mascarados, e sem IP. O erro de tela (`apps/api/app/(routes)/client-errors/route.ts`) vira uma linha com app, página mascarada do mesmo jeito e tipo do erro, também sem IP, com ou sem coletor na API. |

### 3. Cobrança de assinatura (opcional)

Existe só com `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` definidas.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral (clientes pagantes). |
| Dados pessoais | E-mail. Outros: id de cliente na Stripe, estado da assinatura, recursos liberados pelo plano (`entitlements`), estado do último pagamento que confirma depois, como Boleto ou Pix (`checkoutPayment`: id da sessão, status e datas), compras avulsas (`purchase`: produto, valor, moeda, situação e datas; `purchaseAccess`: recursos e produtos comprados), saldo e extrato de créditos de uso (`creditBalance`: saldo e a marca do aviso de saldo baixo; `creditEntry`: tipo, quantidade, saldo depois, motivo, compra de origem e data), desistências (`purchaseWithdrawal`: o que foi devolvido, valor, datas e situação do reembolso; apagadas com a conta), faturas pagas (ids da Stripe, valor, imposto, moeda e datas), eventos de pagamento, cancelamentos (`subscriptionCancellation`: causa, motivo escolhido no portal, plano e datas, sob o hash SHA-256 do id da assinatura; o comentário livre não é guardado). Com o Stripe Tax ligado (`BILLING_AUTOMATIC_TAX_ENABLED="true"`), endereço de cobrança, nome da empresa e ID fiscal, coletados no Checkout e guardados só no cliente da Stripe; o titular os corrige no Customer Portal. O cartão é digitado no Checkout hospedado pela Stripe e não passa pelo servidor do fork. |
| Compartilhamento | Stripe. Google (Cloud Firestore) para `stripeCustomerId`, assinatura, `entitlements`, `checkoutPayment`, `purchase`, `purchaseAccess`, `creditBalance`, `creditEntry`, `purchaseWithdrawal`, `paidInvoice`, `paymentEvent`, `subscriptionActivation` e `subscriptionCancellation`. |
| Medidas de segurança | Webhook com verificação de assinatura; cartão só no Checkout da Stripe. |
| Período de armazenamento | `paymentEvent`: 30 dias (ver [Prazos de retenção declarados](#prazos-de-retenção-declarados)). `paidInvoice`, `subscriptionActivation` e `subscriptionCancellation` sobrevivem à exclusão da conta, sem perfil, nome ou e-mail. O hash de `subscriptionCancellation` é pseudonimização, não anonimização: quem tem acesso ao banco e aos ids da Stripe (que `subscriptionActivation` guarda) consegue casar os dois. O cliente na Stripe continua lá depois da exclusão. `[FORK]` prazo de guarda fiscal e decisão sobre apagar o cliente na Stripe. |
| Processo, finalidade e hipótese legal | Processo: cobrança recorrente e compra avulsa. Finalidade: cobrar o plano contratado e o produto comprado. Hipótese sugerida: execução de contrato (art. 7º, V). `[FORK]` confirmar, e avaliar obrigação legal (art. 7º, II) para a guarda fiscal. |
| Observações | Onde está no código: `packages/payments/index.ts`, `apps/api/app/(routes)/webhooks/payments/route.ts`, `apps/api/(shared)/lib/payment-event-recovery.ts`, `packages/sdk/src/types/user/user.ts` (`stripeCustomerId`, `subscription`, `entitlements`, `checkoutPayment`, `purchaseAccess`), `apps/api/(shared)/repositories/purchase.repository.ts`, `apps/api/(shared)/repositories/credit.repository.ts`, `apps/api/(shared)/repositories/subscription-cancellation.repository.ts`. Transferência: Stripe, LLC nos Estados Unidos; mecanismo em [`SUBPROCESSORS.md`](SUBPROCESSORS.md). |

### 4. E-mail transacional (opcional)

Existe só com `RESEND_TOKEN` e `RESEND_FROM` definidas.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral. Com o resumo semanal ligado, também as pessoas listadas em `WEEKLY_DIGEST_RECIPIENTS`. |
| Dados pessoais | E-mail. Outros: idioma do e-mail, link de ação (verificação, redefinição de senha, troca de e-mail, link de acesso) e código de confirmação de 6 dígitos no corpo do e-mail de confirmação do cadastro. Na coleção `emailVerificationCode`, um documento por uid: hash SHA-256 do endereço normalizado (`addressHash`), hash SHA-256 do código com salt aleatório e o salt (`codeHash`, `codeSalt`), tentativas erradas (`failedAttempts`), validade do código (`expiresAt`), último envio (`lastSentAt`), início e contagem da janela de uma hora (`sendWindowStartedAt`, `sendsInWindow`) e da janela de 24 horas (`dailyWindowStartedAt`, `sendsInDailyWindow`), criação e atualização. Nem o endereço nem o código ficam legíveis no documento; o código em texto puro só existe no e-mail. Nos avisos de segurança da conta, o corpo leva também o nome de exibição, o que mudou (inclusive o método de login), o horário e, no acesso novo, o navegador e o sistema. Resumo semanal: o endereço do destinatário fica na variável de ambiente; a coleção `weeklyDigest` guarda, por destinatário, o hash SHA-256 do endereço como id, a última semana enviada, a data do envio, o fim da reserva de envio e a atualização. O corpo leva só totais do produto, sem dado de cliente. Situação de entrega, só com `RESEND_WEBHOOK_SECRET` definida: a coleção `emailDeliveryIssue` guarda, por endereço com devolução permanente, supressão ou reclamação de spam, o hash SHA-256 do endereço como id, o motivo, a data do evento e até 20 ids de mensagens que falharam. O endereço não é gravado; o hash é tratado como dado pessoal, porque pode ser testado contra uma lista de endereços. Na coleção `authEmailSend`, um documento por conta e tipo de link (redefinição de senha, link de acesso, verificação), com o uid e o tipo no id: último envio (`lastSentAt`), início e contagem da janela de uma hora e da janela de 24 horas, criação e atualização. O documento não guarda endereço. |
| Compartilhamento | Resend. Google (Cloud Firestore) para `emailVerificationCode`, `authEmailSend`, `weeklyDigest` e `emailDeliveryIssue`. O Resend devolve ao produto os eventos de entrega, guardados em `emailDeliveryIssue`. |
| Medidas de segurança | Os links de ação são códigos do Firebase conferidos pela API antes de aplicar, salvo o link de acesso, que o navegador entrega direto ao Firebase para concluir o login; o aviso de troca de e-mail vai ao endereço antigo antes de o link ir ao novo. Com `ARCJET_KEY`, o pedido de redefinição, o reenvio de verificação e o pedido de link de acesso têm limite de requisições (`apps/api/proxy.ts`, `STRICT_RATE_LIMITED_PATHS`). O código de confirmação vale 10 minutos, aceita 5 tentativas erradas e respeita 60 segundos entre envios, 5 envios por hora e 20 em 24 horas. Esses limites são decididos em transação no próprio documento e valem sem `ARCJET_KEY`. Só a service account da API lê a coleção, e o código não sai em resposta nem em log ([`SECURITY.md`](SECURITY.md), "Código de confirmação do cadastro"). Os links de redefinição, de acesso e de verificação têm os mesmos 60 segundos, 5 por hora e 20 em 24 horas por conta e tipo, contados em `authEmailSend`, também sem `ARCJET_KEY` ([`SECURITY.md`](SECURITY.md), "Links de acesso por e-mail"). |
| Período de armazenamento | O core não guarda o e-mail enviado. Na Resend, não informado nas páginas lidas. `[FORK]` conferir no painel da Resend. O documento de `emailVerificationCode` é apagado quando a pessoa confirma o endereço, pelo código ou pelo link de verificação, e quando a conta é excluída, por ela mesma ou pelo admin. Não há TTL: a conta que nunca confirma mantém o documento até a exclusão. Os documentos de `authEmailSend` são apagados quando a conta é excluída, por ela mesma ou pelo admin, e não têm TTL. Ficam dois resíduos, com uid e contagens: um pedido público que já tinha achado a conta quando ela se excluiu pode gravar o contador depois da limpeza, e a conta excluída pelo admin continua no Firebase Authentication, desativada, então um novo pedido para o endereço envia o link e cria outro contador. O documento de `weeklyDigest` fica até ser apagado à mão; tirar o endereço da variável não o apaga. O documento de `emailDeliveryIssue` sai 365 dias depois da última gravação (ver [Prazos de retenção declarados](#prazos-de-retenção-declarados)) e quando a pessoa exclui a conta que usa aquele e-mail, confirmado ou não. Arquivar a conta pela área admin não apaga o documento, e quem troca de e-mail deixa o do endereço antigo até o prazo. A exportação de `/account/export` leva o motivo e a data. |
| Processo, finalidade e hipótese legal | Processo: e-mails de conta. Finalidade: verificar endereço (pelo link ou pelo código de confirmação do cadastro), recuperar acesso, confirmar troca de e-mail, entrar sem senha. Hipótese sugerida: execução de contrato (art. 7º, V). `[FORK]` confirmar. Resumo semanal: acompanhar os números do produto; `[FORK]` escolher e registrar a hipótese. |
| Observações | Onde está no código: `packages/email/index.ts`, `apps/api/app/(routes)/auth/password/reset-request/route.ts`, `apps/api/app/(routes)/auth/email-verification/send/route.ts`, `apps/api/app/(routes)/auth/email-verification/confirm/route.ts`, `apps/api/app/(routes)/account/email/route.ts`, `apps/api/app/(routes)/auth/sign-in/email-link/request/route.ts`, `apps/api/app/(routes)/auth/email-verification/code/route.ts`, `apps/api/app/(routes)/auth/email-verification/code/confirm/route.ts`, `apps/api/(shared)/repositories/email-verification-code.repository.ts`, `apps/api/(shared)/repositories/auth-email-send.repository.ts`, `apps/api/app/(routes)/cron/weekly-digest/route.ts`, `apps/api/(shared)/lib/weekly-digest-delivery.ts`, `apps/api/(shared)/repositories/weekly-digest.repository.ts`, `apps/api/app/(routes)/webhooks/email/route.ts`, `apps/api/(shared)/repositories/email-delivery-issue.repository.ts`. Transferência: dados da conta Resend nos Estados Unidos. |

### 5. Formulário de contato da landing

Envia só com `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, `RESEND_TOKEN` e `RESEND_FROM` definidas na API. Sem
`NEXT_PUBLIC_APP_SUPPORT_EMAIL` no build da `web`, a landing mostra o canal como indisponível; sem a caixa ou sem a
Resend na API, a API responde `503 CONTACT_UNAVAILABLE`.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral (visitantes da landing e usuários do painel que abrem "Ajuda e contato"). |
| Dados pessoais | Nome, e-mail. Outros: mensagem em texto livre, que pode conter qualquer coisa que o visitante escreva. |
| Compartilhamento | Resend, que entrega a mensagem na caixa de `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, com o e-mail do visitante no "responder para". |
| Medidas de segurança | Nenhuma cópia no Firestore. Validação de tamanho e formato na API, e o destino é fixo no servidor: quem chama não escolhe para quem o e-mail vai. `POST /contact` está na lista de rate limit do proxy da API (20 requisições por minuto por IP), que só vale com `ARCJET_KEY`. A rota não registra nome, e-mail nem mensagem em log. Para quem chega logado pelo painel, o e-mail é preenchido pela sessão compartilhada entre os apps, nunca pela URL. |
| Período de armazenamento | O core não guarda. A mensagem fica na caixa de entrada do fork. `[FORK]` prazo de guarda da caixa. |
| Processo, finalidade e hipótese legal | Processo: atendimento a contato. Finalidade: responder a quem escreveu. Hipótese sugerida: procedimento preliminar a contrato a pedido do titular (art. 7º, V) ou legítimo interesse (art. 7º, IX). `[FORK]` confirmar. |
| Observações | Onde está no código: `apps/api/app/(routes)/contact/route.ts` (envio), `apps/api/(shared)/validation/contact.schema.ts` (validação) e `apps/web/app/[locale]/contact/components/contact-form-client.tsx` (formulário). Sem `NEXT_PUBLIC_PRIVACY_CONTACT`, este formulário é também o canal do titular. |

### 6. Medição de audiência com consentimento (opcional)

Existe só com deploy na Vercel (Web Analytics) ou `NEXT_PUBLIC_GA_MEASUREMENT_ID` (Google Analytics), e em
qualquer caso só depois de o visitante aceitar analytics no banner.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral (visitantes e usuários). |
| Dados pessoais | Outros: eventos de navegação, URL, referrer, país e cidade, navegador e sistema, identificadores de cookie e IP (Google Analytics), cookie de consentimento `bp:cookie-consent`. |
| Compartilhamento | Vercel (Web Analytics), Google (Google Analytics 4). |
| Medidas de segurança | Nenhuma tag de medição carrega antes da escolha; o Consent Mode sai com os sinais de anúncio negados. |
| Período de armazenamento | Cookie de consentimento: 180 dias (`packages/analytics/consent.ts:10`). Sessão do Web Analytics descartada em 24 horas ([privacidade do Web Analytics](https://vercel.com/docs/analytics/privacy-policy)). Google Analytics: `[FORK]` retenção configurada na propriedade. |
| Processo, finalidade e hipótese legal | Processo: medição de audiência. Finalidade: entender o uso do produto. Hipótese sugerida: consentimento (art. 7º, I). `[FORK]` confirmar. |
| Observações | Onde está no código: `packages/analytics/consent.ts:103-108`, `packages/analytics/provider.tsx:103-111`. A retirada do consentimento fica no botão de preferências de cookie. |

### 7. Trilha de auditoria

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral e operadores do painel admin. |
| Dados pessoais | Outros: id de perfil e uid de quem agiu e de quem foi alvo, rótulo (e-mail ou nome) no momento do evento, nomes dos campos alterados (nunca os valores), `requestId`, data e hora, nível do evento (sensível ou informativo) e, nos informativos, a data de vencimento. |
| Compartilhamento | Google (Cloud Firestore, coleção `auditEvent`). |
| Medidas de segurança | O admin lê a trilha inteira (`GET /audit-events`); o titular lê só os eventos em que aparece (`GET /account/activity`, bloco "Atividade da conta" da aba Segurança), reduzidos a ação, data e papel de quem agiu (`self` ou `operator`), sem rótulo, uid nem id de documento de terceiros. Nenhuma rota edita nem apaga evento, e o nível vem da ação, definido no servidor. A TTL do Firestore apaga só os eventos informativos vencidos. Na exclusão da conta, os rótulos pessoais do titular são apagados e os ids ficam. |
| Período de armazenamento | Eventos informativos: 365 dias a partir do registro (ver [Prazos de retenção declarados](#prazos-de-retenção-declarados)). O prazo é a constante `AUDIT_INFO_RETENTION_DAYS`. Eventos sensíveis: não decidido. Não há prazo legal para trilha de auditoria de negócio no Brasil (§1.3 do mesmo documento). `[FORK]` confirmar o prazo dos informativos e decidir prazo e expurgo dos sensíveis. |
| Processo, finalidade e hipótese legal | Processo: registro de ações sensíveis (personificação, criação, edição e exclusão de usuário pelo admin, revogação de sessão, troca de senha e e-mail, exportação e exclusão de conta, e publicação, alteração e encerramento de aviso do painel) e, com membros ligados, das ações de equipe (transferência de propriedade, convite enviado, convite aceito, membro removido e saída da equipe). O evento de convite enviado não guarda o e-mail do convidado. Também registra, com nível informativo, o ciclo de vida da conta: cadastro, e-mail confirmado, onboarding concluído e, com cobrança ligada, assinatura ativada, plano alterado, cancelamento agendado e assinatura encerrada. Finalidade: responsabilização e investigação de incidente; para os eventos informativos, histórico da conta para suporte e atendimento. Hipótese sugerida: legítimo interesse (art. 7º, IX), que é justamente o caso em que o art. 37 mais exige o registro. `[FORK]` confirmar. |
| Observações | Onde está no código: `packages/sdk/src/types/audit/audit.ts` (ações e níveis), `apps/api/(shared)/lib/audit-level.ts` (nível e vencimento de cada ação), `apps/api/(shared)/repositories/audit-event.repository.ts` (`anonymizeUserLabels`, rótulos apagados por papel). Na exclusão da conta, os eventos informativos do titular perdem os rótulos junto dos sensíveis. Os avisos do painel (coleção `announcement`) guardam, de dado pessoal, só o id do perfil do admin que publicou; o documento fica depois da exclusão da conta, como um id sem perfil. |

### 8. Proteção contra abuso (opcional)

Existe só com `ARCJET_KEY` definida e com o prefixo `ajkey_`. Um valor sem o prefixo desliga o limite na API.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral (qualquer pessoa que faz requisição). |
| Dados pessoais | Outros: IP e cabeçalhos da requisição. |
| Compartilhamento | Arcjet. |
| Medidas de segurança | O log de bloqueio da API não grava endereço, cabeçalho nem corpo (`apps/api/proxy.ts`, `logBlocked`). |
| Período de armazenamento | 30 dias na Arcjet, e dado agregado por mais tempo ([privacidade da Arcjet](https://docs.arcjet.com/privacy)). |
| Processo, finalidade e hipótese legal | Processo: limite de requisições e bloqueio de bot. Finalidade: segurança do serviço. Hipótese sugerida: legítimo interesse (art. 7º, IX). `[FORK]` confirmar. |
| Observações | Onde está no código: `packages/security/index.ts:37-47`, `packages/security/index.ts:80`. Transferência: várias regiões sem garantia; DPA da Arcjet não encontrado ([`SUBPROCESSORS.md`](SUBPROCESSORS.md)). |

### 9. Arquivos enviados (opcional)

Existe só com o bucket configurado (`FIREBASE_STORAGE_BUCKET`).

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral. |
| Dados pessoais | Outros: imagens enviadas (avatar e foto de `entity`), que podem mostrar o rosto do titular ou de terceiros. Documentos anexados a um registro de `entity` (PDF e imagem), com nome original, tipo e tamanho. O conteúdo é livre e pode trazer dado pessoal sensível. `[FORK]` confirmar a hipótese legal antes de aceitar documento de cliente. |
| Compartilhamento | Google (Cloud Storage for Firebase). |
| Medidas de segurança | `storage.rules` nega acesso direto de cliente; leitura só por URL assinada e expirável, depois de conferir a posse. |
| Período de armazenamento | O avatar fica sob `uploads/<profileId>/` até a exclusão da conta, que varre esse prefixo. A foto de `entity` pertence à organização e fica sob `uploads/org-<organizationId>/`: sai quando o dono exclui a conta (cada organização de que ele é dono é apagada com tudo dela). Fotos de `entity` enviadas antes de existirem organizações continuam no prefixo pessoal de quem enviou e saem na exclusão dessa pessoa. `[FORK]` confirmar. Anexos ficam em `uploads/org-<organizationId>/attachments/` até alguém removê-los e salvar, ou até a exclusão da conta do dono; excluir o registro não os apaga. Envio abandonado (`.pending`) expira em um dia se o fork aplicar `storage.lifecycle.json`. Com soft delete ligado no bucket, o objeto apagado segue restaurável pelo período configurado. |
| Processo, finalidade e hipótese legal | Processo: guarda de arquivos do usuário. Finalidade: exibir as imagens e guardar, para download, os documentos anexados ao registro. Hipótese sugerida: execução de contrato (art. 7º, V). `[FORK]` confirmar. |
| Observações | Onde está no código: `apps/api/(shared)/lib/storage.ts` (`buildObjectPath`, `ownerPrefix`, `organizationOwnerSegment`), `apps/api/app/(routes)/files/route.ts` (`?scope=organization`), [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §6. |

### 10. Notificações no painel

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral (usuários do painel comum). |
| Dados pessoais | Outros: id do perfil dono, tipo do aviso, parâmetros do aviso, quando foi criado, quando foi lido e quando expira (coleção `notification`). O texto não é gravado: a app o monta no idioma de quem lê. No core, boas-vindas, avisos de cobrança e de uso e remoção da equipe não têm parâmetros. Os outros cinco avisos da organização (entrada e saída de membro, propriedade recebida, papel de administrador dado e retirado) guardam o id do perfil de quem agiu (`actorUserId`); o nome é lido do Firebase Auth quando o aviso é listado e não é gravado. Se essa pessoa excluir a conta, o id passa a apontar para um perfil que não existe mais. |
| Compartilhamento | Google (Cloud Firestore, coleção `notification`). |
| Medidas de segurança | `firestore.rules` nega acesso direto de cliente. A API só lista, conta e marca as notificações do próprio perfil, e devolve 404 para o id de outro dono. Sob personificação o admin vê os avisos do usuário, mas não consegue marcá-los como lidos. Nenhuma rota cria notificação: só o servidor emite. |
| Período de armazenamento | 90 dias a partir da criação, lida ou não (ver [Prazos de retenção declarados](#prazos-de-retenção-declarados)). A exclusão da conta apaga antes, num passo próprio (`notifications`). Com o backup do Firestore ligado, também nos backups até o fim da retenção deles ([`BACKUP.md`](BACKUP.md)). `[FORK]` confirmar o prazo. |
| Processo, finalidade e hipótese legal | Processo: avisos sobre a conta dentro do produto. Finalidade: informar o titular de mudanças na conta e na assinatura. Hipótese sugerida: execução de contrato (art. 7º, V). `[FORK]` confirmar, e revisar se o fork criar tipos com parâmetros pessoais. |
| Observações | Onde está no código: `packages/sdk/src/types/notification/notification.ts`, `apps/api/(shared)/lib/notifications.ts`, `apps/api/(shared)/repositories/notification.repository.ts`, `apps/api/app/(routes)/notifications/`. Atendimento ao titular: as notificações entram na exportação de `/account/export`. |

### 11. Organizações e membros

Toda conta comum pertence a uma organização. Num fork B2C ela tem um membro só, o próprio titular, e não aparece na
interface.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral (usuários do painel comum). |
| Dados pessoais | Outros: id do perfil do dono atual da organização (`organization.ownerUserId`, que muda quando o dono transfere a propriedade a um membro); para cada membro, o id do perfil, a organização, o papel (`owner`/`admin`/`member`), a data de entrada e, para quem já recebeu o aviso de limite perto, o limite e a data do último aviso (`organizationMember`). Com membros ligados (`NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED`), cada convite guarda o e-mail convidado, o e-mail de quem convidou, o id do perfil dele, o hash do token, a validade, o último envio e, depois do aceite, o id do perfil de quem aceitou (`organizationInvitation`). O convidado pode ainda não ter conta: é um titular cujo único dado no produto é o endereço. | Com o webhook de e-mail configurado, o convite guarda também o id que o Resend deu à mensagem (`emailMessageId`), usado para dizer ao dono se aquele convite não foi entregue.
| Compartilhamento | Google (Cloud Firestore, coleções `organization`, `organizationMember` e `organizationInvitation`). Resend, para o e-mail do convite, que leva o endereço convidado e o de quem convidou. |
| Medidas de segurança | `firestore.rules` nega acesso direto de cliente. A API resolve a organização do sujeito no guard (`requireOrganizationApi`) e responde 404 para registro de outra organização. Sob personificação, o admin vê a organização do usuário e não grava nada nela, salvo o que o primeiro acesso do próprio usuário gravaria: a organização de quem ainda não tinha uma e o carimbo `organizationId` nos registros de `entity` criados antes das organizações. |
| Período de armazenamento | Até a exclusão da conta. Na exclusão, sai o vínculo do titular; cada organização de que ele é dono (a de casa e as recebidas por transferência) sai inteira (registros de `entity` de qualquer autor, fotos, vínculos, convites e o documento), e saem também os convites enviados ao e-mail dele por qualquer organização. Nos convites que ele enviou por uma organização alheia, o e-mail dele é apagado e o convite continua válido. Um convite revogado é apagado na hora. Um convite vencido ou aceito sai 7 dias depois do último envio (ver [Prazos de retenção declarados](#prazos-de-retenção-declarados)), ou antes, se for revogado ou apagado com a organização. O dono que ainda tem membros não exclui a conta (`409 ACCOUNT_DELETION_ORGANIZATION_HAS_MEMBERS`) até transferir a propriedade a um deles ou removê-los. Quem transferiu a propriedade não é mais dono da equipe, e a exclusão da conta dele tira só o vínculo. O id de uma organização apagada pode ficar na lista de contas de uma chave de recurso (`featureFlag`) até o próximo salvamento dela; o documento não guarda dado pessoal. Os registros que o titular criou na organização de outra pessoa ficam com essa organização, e o `userId` deles passa a apontar para um perfil que não existe mais. `[FORK]` confirmar. |
| Processo, finalidade e hipótese legal | Processo: agrupar os dados de negócio por organização. Finalidade: permitir que mais de uma pessoa trabalhe nos mesmos registros. Hipótese sugerida: execução de contrato (art. 7º, V). `[FORK]` confirmar. |
| Observações | Onde está no código: `apps/api/(shared)/lib/organization-membership.ts`, `apps/api/(shared)/repositories/organization.repository.ts`, `apps/api/(shared)/repositories/organization-member.repository.ts`, `apps/api/app/(guards)/organization.ts`. Atendimento ao titular: a exportação de `/account/export` traz o vínculo atual (`membership`) e os registros de `entity` que o titular criou, em qualquer organização; registros de outros autores não entram, porque são dados da organização. |

### 12. Coletor de erro (opcional)

Existe só com `SENTRY_DSN` definida e válida. Sem ela, o erro fica só no log da plataforma (registro 2).

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral (quem fez a requisição que falhou ou estava na tela que quebrou). |
| Dados pessoais | Outros: método e caminho da requisição sem query string, que pode levar o id do registro pedido, inclusive de um perfil; `x-request-id`; tipo do erro e frames do stack; nome do app. Na falha do webhook de pagamento, o tipo do evento da Stripe; na do webhook de e-mail, só o `x-request-id`. Na recuperação de eventos, a quantidade e os tipos recuperados ou com falha, ou o tipo do erro da lista. Na tela que quebra no navegador: nome do app (`app` ou `web`), caminho da página sem query e com os identificadores mascarados, tipo do erro e frames do stack. A mensagem do erro, cabeçalhos, corpo, cookie e a identidade de quem fez a requisição não saem. |
| Compartilhamento | O coletor escolhido pelo fork (Sentry ou compatível, como o GlitchTip). |
| Medidas de segurança | Envio por HTTP com tempo limite de 2 segundos, sem SDK do provedor. Um DSN inválido desliga o envio e a API avisa no boot sem repetir o valor. O navegador não conhece o DSN: manda o relato à API, que limpa os campos e limita os envios por instância. |
| Período de armazenamento | O da conta no coletor. `[FORK]` conferir no painel do provedor. |
| Processo, finalidade e hipótese legal | Processo: monitoramento de erro. Finalidade: avisar quem opera o produto de falha no servidor ou na tela. Hipótese sugerida: legítimo interesse (art. 7º, IX). `[FORK]` confirmar. |
| Observações | Onde está no código: `packages/shared/utils/helpers/errorCollector.ts`, `packages/shared/utils/helpers/requestErrorReporter.ts`, `packages/shared/utils/helpers/clientErrorReport.ts`, `apps/api/app/(routes)/client-errors/route.ts`, `apps/api/(shared)/lib/client-error.ts`, `apps/api/app/(routes)/webhooks/payments/route.ts`, `apps/api/app/(routes)/webhooks/email/route.ts`, `apps/api/app/(routes)/cron/payment-events/route.ts`, `apps/api/(shared)/lib/payment-event-recovery.ts`. Transferência: depende da região do projeto no coletor ([`SUBPROCESSORS.md`](SUBPROCESSORS.md), linha 10). |

### 13. Lista de espera da landing (opcional)

Existe só com `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` na `apps/api` e na `apps/web`. Desligada, a landing não
mostra o formulário e `POST /waitlist` responde `503 WAITLIST_UNAVAILABLE`; a saída pelo link continua aceita.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Visitantes da landing que pedem o aviso de lançamento. |
| Dados pessoais | E-mail. Outros: idioma da página, origem (`home` ou `pricing`), campanha do link ou domínio do site de onde a pessoa veio, quando identificados, versão do texto de consentimento aceito e data da inscrição. |
| Compartilhamento | Resend, que entrega o e-mail de confirmação e o aviso de lançamento, os dois com link de saída. O admin do fork envia o aviso pelo painel ou exporta a lista em CSV (e-mail, idioma, origem, data e situação do aviso) para usar outra ferramenta. |
| Medidas de segurança | Coleção `waitlistEntry`, fechada ao cliente pela negação padrão das rules; só a API escreve e lê. O id do documento é o hash do e-mail, então a mesma pessoa não vira duas linhas, e a resposta é igual para e-mail novo e repetido. O token de saída é guardado só como hash. `POST /waitlist` e `POST /waitlist/leave` estão no rate limit estrito do proxy (vale com `ARCJET_KEY`), e o formulário tem um campo-isca contra robôs. A rota não registra e-mail nem token em log, e o evento `generate_lead` sai sem dado pessoal. O CSV neutraliza célula que começaria uma fórmula. O envio da confirmação é registrado na coleção `job`, também fechada ao cliente, com o id da entrada (o hash do e-mail) e sem e-mail nem token. Cada tentativa de envio gera um token novo, e só os hashes ficam guardados. O aviso de lançamento marca em cada inscrição a situação do envio (`launchNotice`: situação, motivo e data). A coleção `waitlistLaunchNotice`, também fechada ao cliente, guarda um documento com fase, datas e contadores, sem dado pessoal. O envio e a remoção da lista entram na trilha de auditoria sem e-mail nem id de inscrito. |
| Período de armazenamento | Até a pessoa sair pelo link do e-mail, quando o documento é apagado na hora, ou até o lançamento ou a desistência do produto, quando a regra é mandar o aviso e apagar a coleção inteira pelo painel (procedimento em [`FORKING.md`](FORKING.md), "Ligar a lista de espera"). A remoção apaga também os documentos de `job` de confirmação, e a data fica na trilha de auditoria (evento `waitlist.delete`, que não expira). `[FORK]` registrar a data quando a coleção for apagada por fora do painel. Os documentos de `job` da entrada são apagados junto na saída pelo link; com `CRON_SECRET` configurado, concluídos duram 7 dias e falhos, 30. Sem ele, ficam até a saída ou até uma TTL em `job.expiresAt`. |
| Processo, finalidade e hipótese legal | Processo: lista de espera de lançamento. Finalidade: avisar por e-mail quando o produto abrir. Hipótese: consentimento (art. 7º, I), dado pela caixa desmarcada por padrão; a prova é o par `consentVersion` + `createdAt` do documento (art. 8º, § 2º) e a revogação é o link de saída (art. 8º, § 5º). |
| Observações | Onde está no código: `apps/api/app/(routes)/waitlist/` (inscrição, saída, resumo, exportação, aviso de lançamento e remoção), `apps/api/(shared)/lib/launch-notice-delivery.ts`, `apps/api/(shared)/repositories/waitlist-launch-notice.repository.ts`, `apps/api/app/(routes)/cron/waitlist-launch-notice/`, `apps/api/(shared)/repositories/waitlist-entry.repository.ts`, `apps/api/(shared)/lib/waitlist.ts`, `apps/api/(shared)/lib/waitlist-confirmation.ts`, `apps/api/(shared)/repositories/job.repository.ts`, `apps/web/app/[locale]/components/waitlist/` (formulário) e `apps/web/app/[locale]/waitlist/leave/` (saída). Transferência: dados da conta Resend nos Estados Unidos. `[FORK]` citar a lista na política de privacidade. |

### 14. E-mails de ciclo de vida: boas-vindas e retorno a inativos

O boas-vindas sai quando a Resend está configurada. O retorno existe só com `REENGAGEMENT_EMAILS_ENABLED="true"`
e `CRON_SECRET` na `apps/api`; desligado, nenhum lembrete sai, e o link de descadastro de um e-mail antigo continua
aceito.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Pessoas com conta criada por elas mesmas (boas-vindas). Pessoas com conta confirmada, ativa e sem entrar há mais que o limite configurado (retorno). Conta de admin nunca recebe. |
| Dados pessoais | E-mail, nome de exibição e idioma das preferências ou, enquanto a pessoa não escolhe um, o idioma da tela em que a conta foi criada (`lifecycleEmails.locale`). Para o retorno: data do último acesso, data do último lembrete (`lifecycleEmails.reengagementSentAt`) e a opção `preferences.reengagementEmails`. Por envio, um documento com o hash do token de descadastro e o id do perfil. |
| Compartilhamento | Resend, que entrega os dois e-mails. |
| Medidas de segurança | O token de descadastro tem 256 bits e só o hash fica guardado, na coleção `emailUnsubscribeToken`, fechada ao cliente pela negação padrão das rules. `POST /email-preferences/unsubscribe` está no rate limit estrito do proxy (vale com `ARCJET_KEY`). A rota do job só roda com o segredo do agendador, comparado em tempo constante, e o log guarda apenas contadores, sem e-mail. O envio do boas-vindas é registrado na coleção `job`, fechada ao cliente, só com o uid; o admin vê tipo, horário, código do erro e número de tentativas das tarefas falhas, sem saber de quem são. |
| Período de armazenamento | Os documentos de token e os campos do perfil duram enquanto a conta existe; a exclusão de conta apaga os dois. Com `CRON_SECRET` configurado, os documentos de `job` duram 7 dias quando concluídos e 30 quando falhos; sem ele, ficam até uma TTL em `job.expiresAt`. A exclusão de conta apaga os do titular nos dois casos. |
| Processo, finalidade e hipótese legal | Processo: e-mails de ciclo de vida da conta. Finalidade: dar boas-vindas a quem acabou de entrar e lembrar quem sumiu de que a conta continua lá. Hipótese: `[FORK]` escolher e registrar. Legítimo interesse (art. 7º, IX), com teste de balanceamento registrado, combina com o padrão do código, em que quem nunca mexeu na opção conta como inscrito. Consentimento (art. 7º, I) exige trocar esse padrão (ver [`FORKING.md`](FORKING.md), "Ligar o e-mail de retorno a inativos"). Revogação ou oposição, nos dois casos: o link de descadastro, que funciona sem login, e o switch da aba de preferências (art. 8º, § 5º; art. 18, § 2º). |
| Observações | Onde está no código: `apps/api/(shared)/lib/lifecycle-emails.ts`, `apps/api/(shared)/lib/lifecycle-email-delivery.ts`, `apps/api/(shared)/lib/welcome-email.ts`, `apps/api/(shared)/repositories/job.repository.ts`, `apps/api/app/(routes)/cron/reengagement/`, `apps/api/app/(routes)/email-preferences/unsubscribe/`, `apps/api/(shared)/repositories/email-unsubscribe-token.repository.ts` e `apps/web/app/[locale]/email-preferences/unsubscribe/`. Transferência: dados da conta Resend nos Estados Unidos. |

### 15. Geração com IA (opcional)

Existe só com `AI_API_KEY` e `AI_MODEL` definidas na API.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Titulares em geral (usuários do painel comum). |
| Dados pessoais | Outros: o texto livre digitado, que pode conter qualquer coisa que a pessoa escreva, e a contagem de gerações do dia (coleção `aiUsage`, com o id do perfil). |
| Compartilhamento | O provedor de IA configurado, que recebe o texto. Google (Cloud Firestore) para `aiUsage`. |
| Medidas de segurança | A chave fica só na API. O texto e a resposta não são gravados nem vão para log. Sessão exigida, teto diário por pessoa e rota na lista de rate limit. A tela pede para não incluir dado pessoal. |
| Período de armazenamento | O core não guarda o texto. No provedor, `[FORK]` conferir a política do escolhido. `aiUsage` sai na exclusão da conta e não entra na exportação. |
| Processo, finalidade e hipótese legal | Processo: geração de texto a pedido do titular. Finalidade: responder ao pedido e limitar o gasto. Hipótese sugerida: execução de contrato (art. 7º, V). `[FORK]` confirmar. |
| Observações | Onde está no código: `apps/api/app/(routes)/ai/generations/route.ts`, `apps/api/(shared)/lib/ai-provider.ts`, `apps/api/(shared)/repositories/ai-usage.repository.ts`. Transferência: depende do provedor ([`SUBPROCESSORS.md`](SUBPROCESSORS.md)). |

### 16. Feedback enviado pelo painel

Vem ligado. O fork desliga em `isFeedbackEnabled()` (ver [`FORKING.md`](FORKING.md), "Desligar o feedback do
painel"); desligar para de receber mensagens e não apaga as já gravadas.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | Usuários do painel comum. |
| Dados pessoais | Coleção `feedback`: id do perfil, tipo, mensagem em texto livre (até 2.000 caracteres), caminho da página sem parâmetros, idioma, situação e datas. Nome e e-mail não são gravados; a tela do admin os lê do Firebase Auth. O texto livre e os ids no caminho podem conter o que a pessoa escrever ou o que o produto puser na URL. |
| Compartilhamento | Google (Cloud Firestore). Com Resend e `NEXT_PUBLIC_APP_SUPPORT_EMAIL` configurados, a Resend entrega à caixa de suporte um aviso com nome, e-mail, mensagem e página. |
| Medidas de segurança | `firestore.rules` nega acesso direto de cliente. Só o admin lista e muda a situação. Limite de 10 envios por pessoa por dia, e rate limit estrito no `POST` (com `ARCJET_KEY`). Nenhum log leva mensagem, nome, e-mail ou página. |
| Período de armazenamento | Até a exclusão da conta, que apaga os envios num passo próprio (`feedback`). O arquivamento pelo admin não apaga. A cópia já entregue na caixa de suporte não é alcançada pela exclusão. Com backup ligado, também nos backups até o fim da retenção deles ([`BACKUP.md`](BACKUP.md)). `[FORK]` definir o prazo de guarda; o core não apaga sozinho. |
| Processo, finalidade e hipótese legal | Processo: canal de sugestões e problemas dentro do produto. Finalidade: corrigir defeitos e decidir o que melhorar. Hipótese sugerida: legítimo interesse (art. 7º, IX). `[FORK]` confirmar. |
| Observações | Onde está no código: `apps/api/app/(routes)/feedback/` e `apps/api/(shared)/repositories/feedback.repository.ts`. Atendimento ao titular: os envios entram na exportação de `/account/export`. |

### 17. `[FORK]` Dados do domínio do produto

O recurso `entity` do boilerplate é exemplo e sai quando o fork o substitui pelo domínio real. Ele pertence à
organização (`organizationId`) e guarda quem o criou (`userId`); o registro 11 descreve o que a exclusão faz com ele.
Cada processo novo ganha um registro no mesmo formato.

A importação por planilha permite gravar de uma vez dados de terceiros que a organização já tinha fora do
produto. O arquivo é lido no navegador e não é enviado nem guardado; só as linhas válidas chegam à API. A
exportação entrega a listagem inteira da organização a qualquer membro, e o arquivo baixado fica fora do
alcance da exclusão de conta. `[FORK]` considerar os dois ao preencher a tabela.

| Bloco | Conteúdo |
|---|---|
| Categorias de titulares | `[FORK]` |
| Dados pessoais | `[FORK]` |
| Compartilhamento | `[FORK]` |
| Medidas de segurança | `[FORK]` |
| Período de armazenamento | `[FORK]` |
| Processo, finalidade e hipótese legal | `[FORK]` |
| Observações | `[FORK]` |

A busca por nome de `entity` grava no registro os começos de cada palavra do nome (`searchTerms`), que são
excluídos junto com ele. O termo digitado vai na URL da requisição, então o log de acesso da plataforma pode
guardá-lo. O mesmo vale para o e-mail completo que o admin digita para achar um usuário.

## Prazos de retenção declarados

O Firestore apaga o documento depois da data em `expiresAt`, em geral em até 24 horas. As políticas estão em
`firestore.indexes.json` e valem no projeto depois de publicadas e conferidas ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md)
§1.15), o que exige faturamento ativo. Sem isso, o documento vencido continua guardado e o prazo abaixo não é cumprido.

Mudou um prazo? Altere a constante e esta tabela juntas, porque um teste compara as duas, e corrija o número também no
registro correspondente acima, que o teste não lê.

| Coleção | Campo | Prazo | Onde está no código |
|---------|-------|-------|---------------------|
| `auditEvent` | `expiresAt` | 365 dias | `AUDIT_INFO_RETENTION_DAYS` em `apps/api/(shared)/lib/audit-level.ts` |
| `emailDeliveryIssue` | `expiresAt` | 365 dias | `RETENTION_DAYS` em `apps/api/(shared)/repositories/email-delivery-issue.repository.ts` |
| `notification` | `expiresAt` | 90 dias | `NOTIFICATION_RETENTION_DAYS` em `apps/api/(shared)/lib/notifications.ts` |
| `organizationInvitation` | `expiresAt` | 7 dias | `INVITATION_TTL_DAYS` em `apps/api/(shared)/lib/invitation.ts` |
| `userInvitation` | `expiresAt` | 7 dias | `INVITATION_TTL_DAYS` em `apps/api/(shared)/lib/invitation.ts` |
| `paymentEvent` | `expiresAt` | 30 dias | `PAYMENT_EVENT_RETENTION_DAYS` em `apps/api/(shared)/repositories/payment-event.repository.ts` |

Em `auditEvent`, só os eventos informativos têm a data; os sensíveis não vencem. `emailVerificationCode` também grava
`expiresAt`, mas não tem política: o documento guarda os limites de envio.

## Medidas que valem para todos os registros

Preencha uma vez e cite nos registros:

- Backup do Firestore: `[FORK]` ligado no Blaze com agendamento, ou operação sem backup registrada aqui com a
  data da decisão. As duas saídas e o que cada uma implica estão em [`BACKUP.md`](BACKUP.md).
- Frequência do teste de restauração: `[FORK]` (ver [`BACKUP.md`](BACKUP.md)).
- Retenção do log de acesso na plataforma: `[FORK]`.
- Quem tem acesso ao console do Firebase, da Vercel, da Stripe, da Resend, da Arcjet e do coletor de erro: `[FORK]`.

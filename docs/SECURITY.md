# Segurança

Modelo de segurança do boilerplate e como mantê-lo. Leia junto com [`docs/ARCHITECTURE.md`](ARCHITECTURE.md). Regra de ouro transversal: **autorização é sempre repetida no servidor** — UI oculta nunca é a única proteção.

## Autenticação

- **Provider**: Firebase. No cliente (`@repo/auth/client`), o usuário faz sign-in (e-mail/senha, Google ou link de acesso por e-mail) e obtém um **ID token**, sincronizado num cookie de sessão. O cadastro por e-mail e senha não sai do navegador direto para o Firebase: as duas front-ends chamam `POST /auth/sign-up` na `apps/api`, que valida o corpo com Zod, cria a conta pelo Admin SDK (`createUser`) e grava o perfil. Em seguida o front entra com `signIn`, como no login.
- **Política de senha**: mínimo de 8 e máximo de 1024 caracteres para toda senha **definida** (cadastro, redefinição por link, troca na área de conta, definição da primeira senha na área de conta, criação pelo admin, aceite do convite), sem regra de composição e sem aparar espaços. Quem confere uma senha que já existe (login, senha atual na troca e na exclusão de conta) segue aceitando 6, porque contas antigas podem ter senha de 6 ou 7. As três constantes vivem em `packages/shared/utils/helpers/passwordPolicy.ts`; a API responde `400 AUTH_PASSWORD_TOO_SHORT` para senha nova curta. Contornar o produto e chamar `identitytoolkit.googleapis.com/v1/accounts:signUp` com a chave web pública ainda cria conta com 6 ou 7 caracteres; fechar esse caminho exige Identity Platform (ver `docs/PRE-PRODUCTION.md`, "Declaração — o que a política de senha não alcança").
- **Senhas recusadas**: toda senha definida pela API passa por duas checagens depois da validação e antes de qualquer gravação (`refuseCompromisedPassword`, `apps/api/(shared)/lib/compromised-password.ts`). A primeira é uma lista local de 3.921 senhas comuns com 8 ou mais caracteres, comparada sem diferenciar maiúsculas e sem rede. A segunda é a consulta ao [Pwned Passwords](https://haveibeenpwned.com/API/v3): sai só o prefixo de 5 caracteres do SHA-1, com `Add-Padding`, sem cache e com limite de 2 s. Se o serviço demorar, falhar ou responder fora de 2xx, a senha passa e a API registra `[auth] pwned-password-lookup-failed`, sem senha nem hash. `PWNED_PASSWORDS_ENABLED="false"` desliga a consulta (a lista continua valendo), e o emulador de Auth a pula. A recusa responde `400 AUTH_PASSWORD_COMPROMISED`, que as telas mostram no campo de senha, e não consome o link de redefinição nem o convite. O login e a confirmação da senha atual não conferem nada, então contas antigas com senha comum continuam entrando.
- **No servidor** (`@repo/auth/server`), o Firebase **Admin SDK** verifica o token (`verifyIdToken`) a partir do cookie `access-token` ou do header `Authorization: Bearer`. Falhas benignas (token expirado/ inválido) viram "sem sessão", não erro 500.
- **Identity Toolkit REST** (`FIREBASE_WEB_API_KEY`) é usado no servidor para o login (inclusive a conferência da senha atual na troca de senha, na troca de e-mail e na exclusão de conta), a redefinição de senha por link, a confirmação de e-mail, a confirmação da troca de e-mail e a criação de usuário pelo admin (`POST /users`, só sem e-mail configurado; com ele, a conta nasce pelo Admin SDK no aceite do convite).
- **`POST /auth/sign-in`** (login pela API, sem consumidor nas front-ends do repo) valida o corpo com Zod e responde `400 VALIDATION_FAILED` para corpo ausente, JSON inválido, e-mail inválido ou senha com menos de 6 caracteres, sem chamar o Identity Toolkit. Toda recusa do provedor (senha errada, conta inexistente, conta desativada) vira o mesmo `400 AUTH_INVALID_CREDENTIALS`, que não diz se o e-mail existe nem ecoa a mensagem do provedor; o limite do provedor vira `429 USERS_AUTH_RATE_LIMITED`. `404 USERS_NOT_FOUND` só aparece depois de uma senha aceita, quando a conta sumiu do Auth entre o login e a leitura do perfil.
- **Login social (Google, GitHub, Microsoft)**: o navegador abre o popup do provedor pelo Firebase (`signInWithProvider`, `packages/auth/client.ts`) e manda à API o **ID token do Firebase** que o popup produziu, em `POST /auth/sign-in/provider`. A API verifica o token com o Admin SDK por `getIdTokenSession` (`packages/auth/server.ts`), que também recusa conta desativada e token anterior à revogação de sessões, e lê dois claims assinados pelo Firebase: `firebase.sign_in_provider` precisa ser um provedor social (`password`, `custom`, `emailLink`, `anonymous` e qualquer outro são recusados com `400 AUTH_INVALID_TOKEN`) e estar ligado na configuração; `auth_time` precisa ter no máximo 300 segundos, para que um ID token antigo de uma sessão existente não passe por login novo. O corpo não carrega o provedor, então o cliente não tem como declarar outro. O Google está sempre ligado; GitHub e Microsoft só com `GITHUB_SIGN_IN_ENABLED="true"` e `MICROSOFT_SIGN_IN_ENABLED="true"` na `apps/api` (`apps/api/(shared)/lib/social-sign-in.ts`). Desligado responde `404 AUTH_SIGN_IN_PROVIDER_DISABLED`, que só depende da configuração e não revela nada da conta. A recusa vem depois do popup, que já criou a conta no Firebase Auth, e só vale para esta rota: a rota de sessão da app (`sessionPOST`, `packages/auth/session-routes.ts`) e os guards não conferem o provedor, então o ID token de um provedor desligado na variável e ligado no console abre sessão e ganha perfil no primeiro `GET /auth/me`. O bloqueio de verdade é não ligar o provedor no console do Firebase (`docs/FORKING.md` §4, passo 3). `GET /auth/sign-in/provider` lista os ligados para as telas. A rota não emite sessão própria: a sessão é o mesmo ID token, gravado no cookie pela rota de sessão da app.
- **Quem pode criar conta** (`SIGNUP_ACCESS_MODE`, só na `apps/api`): `open` (padrão, também quando vazia), `invite` ou `closed`; qualquer outro valor vale como `closed` e registra `[auth] sign-up is CLOSED` na subida. A regra (`signupRefusalFor`, `apps/api/(shared)/lib/signup-access.ts`) roda em dois pontos: no `POST /auth/sign-up`, antes da consulta de senha vazada e do `createUser`, e na criação automática de perfil, depois de procurar o perfil ativo e o arquivado. Quem já tem perfil não é consultado, e a criação de usuário pelo admin e o aceite do convite dele não passam por ela. A recusa é `403 AUTH_SIGN_UP_CLOSED` ou `403 AUTH_SIGN_UP_INVITE_REQUIRED`; `GET /auth/me` mantém `401 AUTH_INVALID_TOKEN` e `GET /users/:id` responde `404 USERS_NOT_FOUND`. Em `invite` basta o e-mail ter um convite aberto, sem token e sem e-mail confirmado, e a conta nasce comum. O login social recusado apaga a conta que o popup criou quando ela só tem provedor social, foi criada há no máximo 300 segundos e não tem perfil ativo nem arquivado numa segunda leitura; nos outros casos a conta fica e só aquela sessão é encerrada (`apps/api/(shared)/lib/refused-signup.ts`). As outras recusas desta regra (`GET /auth/me`, `POST /auth/sign-in` e `GET /users/:id`) nunca apagam conta. Um pedido paralelo pode gravar em `session` depois do expurgo da conta apagada, então a API confere no Firebase, depois de gravar, se a conta ainda existe, e apaga os documentos do uid quando não existe (`apps/api/(shared)/lib/refused-signup-sessions.ts`). A conferência custa um `getUser` no primeiro contato e no logout de conta social criada há no máximo 300 segundos; se ela falhar, a API registra `[auth] refused-signup-session-failed` e o documento pode sobrar. Na landing, o login de uma conta nova espera a resposta da API por até 15 segundos e, sem resposta, é desfeito.
- **Login por link de acesso**: opcional. Fica ligado com `EMAIL_LINK_SIGN_IN_ENABLED="true"` (só esse valor, sem diferenciar maiúsculas), a Resend configurada e `NEXT_PUBLIC_APP_URL` definida (`isEmailLinkSignInAvailable` em `apps/api/(shared)/lib/email-link-sign-in.ts`, que usa o `canSendAuthActionLink`). Só a `apps/app` oferece a opção; a landing não. `GET /auth/sign-in/email-link` diz à tela se a opção aparece. `POST /auth/sign-in/email-link/request` responde `{ data: { requested: true } }` para qualquer endereço válido e só depois da resposta (`after`) procura a conta, gera o link no Firebase e manda o e-mail, para que nem o corpo nem o tempo da resposta digam se a conta existe. O link só sai para conta com senha e e-mail confirmado (`canSignInByLink`, `apps/api/(shared)/lib/auth-action-links.ts`), porque concluir o login por link apaga a senha de uma conta cujo e-mail nunca foi confirmado e acrescenta um provedor de senha sem senha a uma conta só Google. A recusa vai ao log como `[auth-action-link] refused kind=sign-in code=not-eligible`, sem o endereço. Com a variável desligada o pedido responde `404 AUTH_EMAIL_LINK_DISABLED`; sem Resend ou sem `NEXT_PUBLIC_APP_URL`, `503 EMAIL_NOT_CONFIGURED`. Quem conclui o login é o navegador (`signInWithEmailLinkCode`, `packages/auth/client.ts`), e o pedido está na lista estrita de rate limit. Operação em `docs/PRE-PRODUCTION.md`, item 15.
- **Verificação em duas etapas (TOTP)**: opcional, ligada por `AUTH_SECOND_FACTOR_KEY` na `apps/api` (32 bytes em base64; vazia ou malformada deixa tudo como antes). O código é RFC 6238 implementado na API com `node:crypto` (`apps/api/(shared)/lib/totp.ts`): HMAC-SHA1, 6 dígitos, passo de 30 s, aceita um passo de cada lado, compara em tempo constante e recusa um passo igual ou anterior ao último aceito (`lastUsedStep`), então o mesmo código não abre duas sessões. O segredo fica em `userSecondFactor/<uid>` cifrado com AES-256-GCM, IV aleatório e o uid como dado autenticado; os 10 códigos de recuperação ficam como HMAC-SHA256 com subchave derivada da mesma chave, e cada um vale uma vez, gasto dentro de uma transação. Quando a conta tem o fator ligado, a sessão nova é gravada como pendente no registro de sessão e `resolveApiActor` devolve `null` para ela, então todo guard (`requireCommonPanelApi`, `requireOwnAccountApi`, `requireAdminApi`), `/auth/me` e o resto recusam com `401 AUTH_INVALID_TOKEN`; `GET /auth/session` responde `401 AUTH_SECOND_FACTOR_REQUIRED`, e por isso `sessionPOST` não grava o cookie. Uma leitura do fator que falha conta como pendente. `POST /auth/second-factor/verify` é a única rota que aceita a sessão pendente; na 5.ª resposta errada a sessão é encerrada (`401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS`), e a rota está na lista estrita de rate limit. A conta também conta as falhas somadas de todas as sessões (`failedAttempts` em `userSecondFactor`, zerado no acerto): a partir da 10.ª, cada tentativa nova espera 15 minutos, depois 30, dobrando até 24 horas, e é recusada com o mesmo `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS` sem o código ser lido. A espera vale só para o código do app: o código de recuperação (50 bits, uso único) passa mesmo durante ela, não alimenta o contador e, ao passar, zera a espera, então quem tem só a senha não consegue manter o dono do lado de fora. Trocar ou redefinir a senha também zera a espera. Ligar, desligar e regenerar os códigos exigem uma sessão aberta há no máximo 5 minutos (`400 ACCOUNT_RECENT_SIGN_IN_REQUIRED`); a tela manda entrar de novo, porque reautenticar no navegador abriria uma sessão nova, que a API seguraria no desafio. Ligar o fator encerra as outras sessões; se isso falhar, os códigos de recuperação são entregues mesmo assim e a API registra `[auth] session-revoke-failed`. Nenhum log nem resposta carrega o segredo ou os códigos, exceto a resposta que os mostra pela primeira vez. Resta um risco, descrito em `docs/PRE-PRODUCTION.md`, item 21: o ID token do primeiro fator ainda serve à REST do Identity Toolkit para trocar a senha ou apagar o registro de login.
- **Métodos de login**: a aba Segurança da conta lista os provedores do `providerData`. Definir a primeira senha numa conta sem senha (`POST /account/password/set`) exige um ID token Firebase emitido nos últimos 5 minutos por login com um provedor social já vinculado à conta: a API confere `uid`, `firebase.sign_in_provider` contra os provedores sociais do `providerData` (`socialProviderIdsOf`) e `auth_time` (`apps/api/(shared)/lib/recent-social-sign-in.ts`). Uma conta só GitHub prova pelo GitHub; o token do Google nessa conta é recusado. O token da sessão cunhado pelo bootstrap do cookie tem provedor `custom` e é recusado com `400 ACCOUNT_REAUTH_INVALID`, então a idade da sessão não serve de prova. Definida a senha, todas as sessões da conta são encerradas; se o Firebase recusar a revogação, a senha fica gravada e a rota responde `500 AUTH_SESSIONS_NOT_REVOKED`, como a troca (`POST /account/password`) e a redefinição (`POST /auth/password/reset`). Vincular o Google acontece no navegador (`linkWithPopup`), onde o Firebase confere a posse da conta Google; a API só grava o evento quando o provedor já aparece na conta (`POST /account/sign-in-methods/linked`). Desvincular roda no servidor (`DELETE /account/sign-in-methods/:id`) e recusa o último método com `409 ACCOUNT_SIGN_IN_METHOD_LAST`. Desvincular a senha faz o Firebase apagar o e-mail e o `emailVerified` da conta (medido no emulador de Auth), e a rota devolve os dois na mesma requisição. Depois da devolução a rota encerra todas as sessões da conta (`revokeUserSessionsOrThrow`), e a tela sai da conta. Se o Firebase recusar a revogação com a devolução bem-sucedida, a senha continua desvinculada, o evento da trilha já está gravado e a rota responde `500 AUTH_SESSIONS_NOT_REVOKED`; a tela não sai da conta, recarrega os métodos e mostra a mensagem que manda usar "Sair de todos os dispositivos". Se o próprio Firebase revoga os refresh tokens ao receber o e-mail de volta não foi medido, e a rota não conta com isso. Se a devolução falhar, a rota tenta de novo uma vez. Se falhar outra vez, tenta encerrar as sessões mesmo assim, responde `500 ACCOUNT_UPDATE_FAILED` (com ou sem falha da revogação, que nesse caso só aparece no log `[auth] session-revoke-failed`) e registra `[account] password-unlink-email-restore-failed` com o `uid` e o `requestId`, sem o endereço. O endereço a devolver fica no `targetLabel` do evento `account.signInMethod.unlink` da trilha, gravado antes da devolução com o mesmo `requestId`; se essa gravação falhou, a linha `[audit] write-failed` com o mesmo `requestId` avisa. Desvincular o Google não encerra sessão. O vínculo feito direto pelo SDK do Firebase, fora do produto, não passa pela API (ver `docs/PRE-PRODUCTION.md`, "Declaração — o que o vínculo de métodos de login não alcança").
- **Troca de e-mail**: `POST /account/email` pede a senha atual e só manda um link ao endereço novo depois que a Resend aceitou o aviso ao endereço antigo. Nada muda na conta até o link ser aberto. `POST /auth/email-change/confirm` é pública, porque o link pode ser aberto noutro aparelho: ela confere que o código é do tipo `VERIFY_AND_CHANGE_EMAIL` antes de aplicá-lo, e só então encerra todas as sessões da conta (`revokeUserSessionsOrThrow`) e grava `account.email.change` na trilha. Se a revogação falhar, o evento é gravado do mesmo jeito (o endereço já mudou) e a rota responde `500 AUTH_SESSIONS_NOT_REVOKED`; a tela de confirmação mostra o título de sucesso com essa mensagem, que diz que a alteração foi salva e manda usar "Sair de todos os dispositivos". `POST /auth/email-verification/confirm` faz a conferência inversa e só aplica código `VERIFY_EMAIL`; sem isso, um link de troca aberto sem o parâmetro `mode` mudaria o e-mail por ela, sem revogação nem evento. Quem tem o link consegue aplicar o código direto no Identity Toolkit com a chave web pública; nesse caso o e-mail muda, mas a revogação explícita e o evento de auditoria não acontecem.
- **Avisos por e-mail**: com a Resend configurada, o titular recebe um e-mail quando a senha é trocada, definida ou redefinida, quando um método de login é vinculado ou desvinculado, quando o segundo fator é ligado ou desligado, quando um código de recuperação é usado no login e quando a conta é acessada por um par navegador + sistema que ainda não apareceu nela. O envio roda depois da resposta (`apps/api/(shared)/lib/security-alerts.ts`), então a falha do provedor não muda a operação. O e-mail traz o horário em UTC, um link para a aba Segurança e outro para recuperar a senha, sem token, IP ou localização. No dispositivo novo (`new-device-alert.ts`), cada sessão é avaliada uma vez: o primeiro acesso da conta não avisa, sessão com segundo fator pendente não torna o par conhecido, navegador não reconhecido não avisa e conta sem perfil ou com e-mail nunca confirmado não recebe. Repetir a confirmação do mesmo vínculo não repete o e-mail. **Limites:** o que se faz direto pelo SDK do Firebase no cliente, o vínculo que o Firebase cria sozinho no primeiro login social e a remoção do segundo fator pelo console não geram aviso; um invasor com o mesmo navegador e sistema do titular também não.

## Autorização (guards da API)

São **115** arquivos de rota em `apps/api/app/(routes)/`. **Oitenta e duas** exportam o handler embrulhado num
guard, que roda **antes** da lógica; **trinta e três** exportam handler nu, e a tabela abaixo diz o motivo de cada um
(medido em 2027-01-01 com `find "apps/api/app/(routes)" -name route.ts` e
`grep -LE "require(CommonPanel|OwnAccount|Admin|Plan|Organization|AccountDataRights)Api"`):

| grupo | quantas | por que não tem guard |
|-------|---------|------------------------|
| `/auth/*` — `me`, `session`, `sign-in`, `sign-in/provider`, `sign-in/email-link`, `sign-in/email-link/request`, `sign-up`, `password/reset`, `password/reset-request`, `email-verification/send`, `email-verification/confirm`, `email-verification/code`, `email-verification/code/confirm`, `email-change/confirm`, `second-factor/verify` | 15 | é a superfície **anterior à sessão**: um guard que exige sessão recusaria justamente quem vem criar uma. `/auth/me`, `/auth/session` e as duas rotas do código de confirmação são a exceção dentro da exceção: resolvem a credencial por dentro (`resolveApiActor`, `auth/me/route.ts:13`; `resolveApiCredential`, `auth/session/route.ts:13`; `resolveVerificationCodeActor`, `apps/api/(shared)/lib/email-verification-code-actor.ts`). `/auth/second-factor/verify` também resolve por dentro (`resolveApiCredential`), porque quem chama é justamente a sessão pendente que todo guard recusa; ela só libera a sessão que a credencial nomeia. As do código não podem passar pelo guard do painel comum, que recusa justamente a conta que ainda precisa confirmar. Sem credencial ativa, ou com conta que não existe mais no Auth, `/auth/me` responde `401 AUTH_INVALID_TOKEN`, o mesmo código dos guards |
| `/client-errors` | 1 | a tela que quebrou no navegador pode não ter sessão. A rota não lê nem grava dado do produto: registra no log e repassa ao coletor, com teto por instância. Ver [Erros do navegador](#erros-do-navegador) |
| `/csp-reports` | 1 | o navegador envia o relato de violação da CSP sem credencial. A rota não lê nem grava dado do produto, só escreve no log, com teto de linhas. Ver [Relatos de violação](#relatos-de-violação) |
| `/health`, `/health/ready` | 2 | sondas de plataforma, precisam responder sem credencial |
| `/webhooks/payments` | 1 | autentica pela assinatura da Stripe (`constructEvent`), não por sessão. Header `stripe-signature` ausente ou assinatura que não confere responde `400 VALIDATION_FAILED` |
| `/webhooks/email` | 1 | autentica pela assinatura do Resend (`resend.webhooks.verify`), não por sessão. Assinatura ausente, errada ou com mais de 5 minutos responde `400 VALIDATION_FAILED`; sem `RESEND_WEBHOOK_SECRET`, `503 EMAIL_NOT_CONFIGURED` |
| `/payments/catalog` | 1 | a landing mostra os planos a visitantes que ainda não têm conta. Só lê o catálogo da Stripe; sem cobrança configurada responde `{ enabled: false, plans: [] }` |
| `/contact` | 1 | o formulário de contato da landing recebe quem ainda não tem conta. O destino é fixo no servidor (a caixa de `NEXT_PUBLIC_APP_SUPPORT_EMAIL`), então quem chama não escolhe para quem o e-mail vai; o corpo é validado com Zod e a rota está na lista de rate limit. Sem caixa ou sem Resend responde `503 CONTACT_UNAVAILABLE` antes de ler o corpo |
| `/invitations/preview` | 1 | o convidado abre o link do convite antes de entrar, muitas vezes antes de ter conta. O token (32 bytes aleatórios) vai no corpo, não na URL da API, e é procurado pelo hash: o Firestore nunca guarda o token. A resposta mostra só o e-mail convidado, o e-mail de quem convidou e a validade, o que o próprio e-mail do convite já carregava. Com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` diferente de `"true"` responde `404 ORGANIZATION_MEMBERS_DISABLED` antes de ler qualquer coisa. Está na lista de rate limit |
| `/users/invitations/preview`, `/users/invitations/accept` | 2 | a pessoa convidada pelo admin ainda não tem conta; o token (32 bytes aleatórios, procurado pelo hash) é a única credencial. Todo link sem valor recebe a mesma resposta, e as duas rotas estão na lista estrita |
| `/waitlist`, `/waitlist/leave` | 2 | a lista de espera recebe quem ainda não tem conta. O corpo é validado com Zod |
| `/email-preferences/unsubscribe` | 1 | o link de descadastro é aberto sem sessão; quem autoriza é o token do link |
| `/cron/reengagement`, `/cron/jobs` | 2 | chamadas pelo agendador, autenticadas por segredo (`CRON_SECRET`), não por sessão |
| `/cron/weekly-digest` | 1 | também autenticada por `CRON_SECRET`. A exceção é o fork sem `WEEKLY_DIGEST_RECIPIENTS` e sem o segredo: responde `200 { enabled: false }` a qualquer um, sem ler o banco nem enviar nada |
| `/cron/payment-events` | 1 | também autenticada por `CRON_SECRET`. A exceção é o fork sem as duas chaves Stripe, ou com a chave de teste bloqueada em produção, e sem o segredo: responde `200 { enabled: false }` a qualquer um, sem ler o banco nem chamar a Stripe |

As **oitenta e duas** rotas de negócio restantes (`account/*` ×19, `entities/*` ×11, `attachments/*` ×2, `files`,
`users/*` ×8, `audit-events`, `ai/generations`, `jobs/*` ×2, `payments/*` ×12, `notifications/*` ×4, `organization/*` ×8, `invitations/accept`, `feedback` ×2, `waitlist/*` ×2,
`announcements/*` ×4 e `feature-flags/*` ×4) passam por um dos seis guards (o `files` e o `feedback` usam dois). O
`POST /feedback` usa o `requireCommonPanelApi` e aceita 10 envios por pessoa por dia (`429
FEEDBACK_LIMIT_REACHED`, vale sem `ARCJET_KEY`); `GET /feedback` e `PUT /feedback/:id` usam o `requireAdminApi`. As de chave de recurso são `GET /feature-flags`
e `PUT /feature-flags/:key`, só de admin, e `GET /feature-flags/decisions` e `GET /feature-flags/example`, da conta. A
segunda ainda passa por `whenFeatureEnabled` e responde `403 FEATURE_DISABLED` quando a chave está desligada:

- `requireCommonPanelApi` — exige um usuário comum válido; resolve `ctx.subjectProfile` (titular **ou** usuário personificado).
- `requireOwnAccountApi` — para a conta da própria pessoa (`apps/api/app/(guards)/common-panel.ts`): aceita o sujeito comum, como o `requireCommonPanelApi`, ou o próprio admin sem personificação. Usado por `GET`/`PUT /account`, `POST /account/password`, `POST /account/password/set`, pelas cinco rotas do segundo fator (`account/second-factor`, `/setup`, `/enable`, `/disable` e `/recovery-codes`) e pelo upload pessoal de `POST /files`. Detalhe em `docs/AUTH-PANEL.md`, §3, item "Conta da própria pessoa".
- `requireAccountDataRightsApi` — o `requireCommonPanelApi` sem a recusa por e-mail não confirmado (`apps/api/app/(guards)/common-panel.ts`). Usado só por `GET /account/export` e `POST /account/deletion`: exportar e excluir a conta são direitos do titular, e quem digitou o endereço errado nunca recebe o código de confirmação. O resto do guard comum continua valendo, e as duas rotas mantêm a própria recusa à personificação: a exportação responde `403 ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` e a exclusão `403 AUTH_REQUEST_IMPERSONATION_FORBIDDEN` quando o sujeito não é o ator.
- `requireOrganizationApi` — composto sobre o `requireCommonPanelApi` (`apps/api/app/(guards)/organization.ts`); depois dele, aplica o gate de plano quando a rota pede e resolve a organização do sujeito em `ctx.organization` (`organizationId` e o papel `owner`/`admin`/`member`, sem olhar o `UserType`). Com `role: "owner"`, recusa quem não é o dono com `403 ORGANIZATION_FORBIDDEN`; com `role: "admin"`, deixa passar o dono e o administrador e recusa o membro com `403 ORGANIZATION_ADMIN_REQUIRED`. Usado por `entities`, `files`, `organization/*` ×8 e as duas rotas de chave de recurso da conta; o `POST /entities` passa o requisito de plano. As rotas de `organization/*` e `invitations/*` ficam embrulhadas por `whenOrganizationMembersEnabled` (`apps/api/(shared)/lib/organization-members.ts`), que responde `404 ORGANIZATION_MEMBERS_DISABLED` antes de autenticar quando a chave da fase B está desligada. `invitations/accept` passa pelo `requireCommonPanelApi` e compara o e-mail da conta com o do convite numa transação.
- `requirePlanApi` — composto sobre o `requireCommonPanelApi` (`apps/api/app/(guards)/plan.ts`); depois dele, recusa quem não tem o plano exigido. Nenhuma rota usa hoje; o `requireOrganizationApi` aplica a mesma checagem (`refusePlanRequirement`).
- `requireAdminApi` — exige perfil admin.
  - `PUT` e `DELETE /users/:id` recusam com `403 USERS_SELF_LOCKOUT_FORBIDDEN` desativar, rebaixar (`type` diferente de `ADMIN`) ou arquivar a própria conta, comparando o `reference_id` do perfil alvo com o uid de quem chama (`apps/api/app/(routes)/users/[id]/route.ts:50-52`, `:138-140`, `:197-199`). Nenhum admin tira o próprio acesso pelo painel, mas isso não garante que sobre um admin ativo: dois admins que desativam um ao outro em pedidos simultâneos passam pelo guard antes de qualquer gravação. O console do Firebase e o Firestore direto continuam fora desse alcance.
  - `DELETE /users/:id` recusa com `409 USERS_DELETE_ORGANIZATION_HAS_MEMBERS` o dono de uma organização que ainda tem outros membros (`apps/api/app/(routes)/users/[id]/route.ts:201-206`), pela mesma regra da exclusão pelo titular (`ownsOrganizationWithMembers`, `apps/api/(shared)/lib/organization-membership.ts:102-132`), que olha todas as organizações de que a pessoa é dona. Membro com perfil arquivado ou inexistente não conta: essa conta está desativada e o core não a restaura. Arquivar o dono deixaria os membros numa organização que ninguém gerencia; a saída é ele transferir a propriedade a um membro (`POST /organization/members/:id/ownership`) ou remover os membros antes. Organização cujo dono foi arquivado mesmo assim (por exemplo, numa corrida entre o arquivamento e a transferência) recusa a prévia e o aceite de convite com `400 ORGANIZATION_INVITATION_INVALID`. A recusa vem antes de qualquer efeito: Stripe, Auth, soft delete e trilha de auditoria. O bloqueio (`PUT` com `disabled: true`) não tem essa recusa, porque é a ferramenta de contenção de uma conta comprometida.

Os guards:
1. Validam o Bearer token (Firebase Admin).
2. Resolvem o perfil Firestore do **ator** (`userRepository.findByReferenceId(uid)`).
3. Resolvem o **subject** e validam o contexto de impersonação em `resolveAuthRequestContext` — os headers `x-role` / `requestUserId` enviados pelo SDK **não são confiados cegamente**: são validados server-side (papel, posse, permissão de painel).
4. Checam o **escopo** do recurso: o da organização pelo repositório (`entityRepository.findInOrganization(id, ctx.organization.organizationId)` → 404), o da pessoa por `row.userId !== ctx.subjectProfile.id` → 404.

> Ao criar rotas, repita a checagem mesmo que o front já restrinja a navegação. Ver [`apps/api/CLAUDE.md`](../apps/api/CLAUDE.md) e a skill `/new-api-route`.

## Firestore: acesso por service account, rules em deny-all

**Postura vigente**: a `apps/api` acessa o Firestore pelo **Admin SDK** — `getFirestoreAdmin()` de `@repo/auth/server`, resolvido em `apps/api/(shared)/infra/database.ts` e injetado no `BaseRepository`. Como serviço confiável, a API **ignora** as security rules; então [`firestore.rules`](../firestore.rules) pode **negar todo acesso direto de cliente** (`allow read, write: if false`) sem afetar a API.

> ✅ **ESTADO ATUAL: as rules estão publicadas e em vigor** no projeto de referência
> (`next-boilerplate-576d0`). Medido em **2026-09-11** — a leitura direta via REST com a chave pública
> devolve **403 `PERMISSION_DENIED`** (ver [Verificar que o furo está fechado](#verificar-que-o-furo-está-fechado)) — e
> reconferido em **2026-09-14** lendo as rules publicadas direto do projeto, que batem com o arquivo
> versionado.
>
> ⚠️ **Versões anteriores deste documento afirmavam o oposto** ("NÃO estão publicadas", "200 com dados
> reais") e mandavam tratar isso como a pendência #1 de segurança. **Era falso.** Não republique rules
> "para corrigir a falha": não há falha, e a ordem errada de publicação/rollback é o que de fato reexpõe a
> base (ver o aviso abaixo).
>
> ⛔ **Um fork não herda isso.** Outro projeto Firebase = outras rules, e lá nada foi publicado. Para um
> fork, o `deploy` abaixo é obrigatório e a base nasce aberta até ele rodar.

Consequências:

- Nenhum cliente (browser) toca o Firestore: o front fala só com a API via `@repo/sdk`. A chave pública do projeto deixa de ser um caminho de leitura dos dados.
- A API **não sobe** sem `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL` e `FIREBASE_ADMIN_PRIVATE_KEY`: `apps/api/instrumentation.ts` resolve a instância no boot e o processo morre com mensagem clara se faltar alguma. Não existe modo degradado — credencial ausente é erro de configuração, não estado de negócio.
- `packages/auth/keys.ts` trata a service account como **tudo ou nada**: um conjunto parcial é erro de env (antes passava e só explodia no primeiro request).

### Publicar rules e índices

Com uma identidade configurada, o job `firebase-deploy` do CI publica a cada merge na `main`
([`docs/FORKING.md`](FORKING.md#publicar-regras-e-índices-pelo-ci)). À mão:

```bash
npx -y firebase-tools@latest login                                          # uma vez por máquina
npx -y firebase-tools@latest deploy --only firestore:rules --dry-run        # valida a sintaxe
npx -y firebase-tools@latest deploy --only firestore:rules
npx -y firebase-tools@latest deploy --only firestore:indexes                # apaga o que já venceu: leia antes PRE-PRODUCTION.md §1.15
npx -y firebase-tools@latest deploy --only storage                          # só com Storage ativado
```

As rules vão primeiro, num comando só delas: junto com os índices, um erro na fase de índices deixa as regras novas enviadas e inativas.

O projeto alvo vem do [`.firebaserc`](../.firebaserc) versionado. **Um fork publica com `--project <id-do-fork>`** — ver [`docs/SETUP.md`](SETUP.md).

⛔ **Ordem e rollback**: publique as rules **depois** de a API estar rodando no Admin SDK; o inverso deixa a API sem acesso. E o rollback correto é **reverter o código da API primeiro** — republicar rules permissivas sem reverter reexpõe a base inteira, o que não é rollback.

Com o job ligado, reverter um arquivo de regras na `main` já republica a versão antiga. A `main` também publica as
regras antes de a `production` publicar a API. As regras `deny-all` não dependem da API, mas um fork que libere
coleção ao cliente precisa pensar nessa ordem.

### Verificar que o furo está fechado

Com as rules publicadas, uma leitura direta com a chave pública do projeto deve ser **negada**:

```bash
curl -s -o /dev/null -w '%{http_code}\n' \
  "https://firestore.googleapis.com/v1/projects/<projectId>/databases/(default)/documents/entity?key=<NEXT_PUBLIC_FIREBASE_API_KEY>"
```

Esperado **403** (`PERMISSION_DENIED`). Com rules permissivas o mesmo comando devolve **200 com os dados**, e
essa é a medida da vulnerabilidade. Não salve o corpo da resposta: ele contém dados reais.

O status sozinho não basta: a restrição da chave também responde 403, com motivo `API_KEY_...`, e isso não
prova nada sobre as rules. A recusa das rules traz a mensagem `Missing or insufficient permissions.`. A
[conferência do produto no ar](delivery/README.md#conferência-do-produto-no-ar) separa os dois casos.

### Auditar as rules
- **Firebase MCP** (já conectado): use a skill `firebase:firebase-security-rules-auditor` para avaliar a robustez das rules — especialmente útil **se** adotar o modelo alternativo (regras por dono) comentado em `firestore.rules`. Para `allow ... if false` o resultado é trivialmente "máximo de restrição".
- CLI: `npx -y firebase-tools@latest deploy --only firestore:rules --dry-run` para validar sintaxe.

## Cloud Storage: bucket privado, envio e leitura por URL assinada

Mesma postura do Firestore — **a API é a única autoridade** — com uma diferença que engana: aqui são
**duas** camadas de acesso, e publicar as rules fecha só uma.

- Há dois caminhos de envio. A **foto e o avatar** atravessam a API; os **anexos de documento** vão do
  navegador direto ao bucket (descritos logo abaixo).
- A foto e o avatar sobem por `POST /files`, sob guard de painel comum, que valida **tipo real** (magic
  bytes) e tamanho. O caminho do objeto é derivado no servidor: dono (o perfil, ou `org-<organizationId>` com
  `?scope=organization`) + UUID + extensão do tipo sniffado —
  nada que o cliente envia entra no path.
- A imagem é gravada **sem metadados** (`apps/api/(shared)/lib/image-metadata.ts`). Saem EXIF (com GPS,
  modelo da câmera e número de série), XMP, IPTC, comentários, blocos de texto e o que vier depois do fim da
  imagem. Ficam o perfil de cor (ICC) e, no JPEG, a orientação, regravada num EXIF mínimo que só tem essa
  tag. No WebP a orientação se perde. A remoção copia os blocos da imagem sem decodificar pixel, por lista de
  permissão: bloco desconhecido sai. Arquivo cuja estrutura ela não consegue percorrer recebe
  `415 UPLOAD_FILE_TYPE_NOT_ALLOWED`. Objetos gravados antes dessa regra continuam com o EXIF original.
- Foto de entidade e avatar aceitam só um objeto do bucket do próprio dono (ou da organização, na foto) ou
  uma URL `https://lh3.googleusercontent.com/...`, o único host externo que o `img-src` da CSP do painel
  deixa aparecer (`EXTERNAL_IMAGE_HOSTS` em `apps/api/(shared)/lib/entity-photo.ts`, espelho de
  `apps/app/proxy.ts`). URL `http`, com porta, com credencial ou de outro host recebe `400
  ENTITY_PHOTO_INVALID` ou `400 ACCOUNT_AVATAR_INVALID`. O valor que já está gravado e volta sem mudança
  continua aceito, para que um registro antigo com URL externa siga salvável. Nenhum código do servidor busca
  essas URLs. Fork com CDN próprio edita a constante e a CSP juntas.
- A leitura sai por **URL assinada V4, expirável (15 min)**, emitida só depois do check de posse do
  recurso. O documento no Firestore guarda o **caminho**, nunca uma URL assinada.
  A exceção é o emulador de Storage (`FIREBASE_STORAGE_EMULATOR_HOST` preenchido): ali a URL é o caminho do
  objeto no emulador, `http://127.0.0.1:9199/<bucket>/<objeto>`, sem assinatura, porque o emulador não
  confere assinatura e assinar exigiria uma chave que o projeto `demo-` não tem. O ramo de produção não muda.
- **Anexos: autorização, envio e conferência.** `POST /attachments` (membro da organização, sem
  personificação) devolve uma **POST policy V4** que fixa o caminho, o `Content-Type` e o tamanho de 1 byte até
  o teto, por 15 minutos. O navegador envia ao bucket sem o token da sessão, e `POST /attachments/<id>/confirm`
  lê o que chegou antes de qualquer link existir: tamanho, assinatura do arquivo igual ao tipo declarado e, em
  imagem, a mesma remoção de metadados da foto. O que não passa é apagado. PDF é conferido pelos 5 primeiros
  bytes (`%PDF-`) e copiado sem passar pela função.
- **Três estados do objeto.** `…/attachments/<id>.raw.pending` é o único caminho em que o navegador escreve
  (e continua escrevendo até a policy vencer). `<id>.checked.pending` é a cópia conferida, escrita só pela
  API. `<id>` sem sufixo é o definitivo, criado quando o registro é salvo. O que termina em `.pending` expira
  pela regra de [`storage.lifecycle.json`](../storage.lifecycle.json), que cada fork precisa aplicar.
- **Download.** `GET /entities/<id>/attachments/<anexo>` só assina id que está no registro da organização, com
  `response-content-disposition: attachment`: o arquivo é baixado, não aberto no domínio do Google.
- ⚠️ **Não há antivírus.** A conferência garante o formato, não o conteúdo: um PDF malicioso passa. Fork que
  receba arquivo de terceiros desconhecidos precisa de um antivírus antes de entregar o download.
- Tipos, tamanho e quantidade ficam em `packages/shared/utils/helpers/attachmentPolicy.ts`.
- [`storage.rules`](../storage.rules) é `deny-all` e governa `firebasestorage.googleapis.com`. Quem fecha
  `storage.googleapis.com` — de onde saem as URLs assinadas — é a **ausência de IAM público**.

⛔ **Nunca** conceda `allUsers`/`allAuthenticatedUsers` no bucket, nem use `makePublic()`,
`predefinedAcl: "publicRead"` ou `getDownloadURL()` — o último gera URL permanente e pública, o oposto do
desenho. Verificação: `curl -o /dev/null -w '%{http_code}' https://storage.googleapis.com/<bucket>/<objeto>`
→ **403**.

Ativação, permissões e custo (exige plano **Blaze**): [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §6. Sem
configurar, a capacidade fica desligada e `POST /files` e `POST /attachments` respondem
`STORAGE_NOT_CONFIGURED` (503).

## Borda HTTP: cabeçalhos, CSP, CORS e limite de requisições

Os três controles vivem no `proxy.ts` de cada app e na política genérica de `@repo/security`
(`middleware.ts` monta as opções, `applySecurityHeaders` as aplica na resposta que o proxy já construiu).

### Cabeçalhos de segurança + CSP

| App | Política | Observação |
|-----|----------|------------|
| `apps/app` | `Content-Security-Policy` **bloqueante** | Maior superfície: analytics, avatar do Google, popup de login |
| `apps/api` | `Content-Security-Policy` **bloqueante**, `default-src 'none'` | Responde JSON; o único HTML é a página de erro do Next |
| `apps/web` | `Content-Security-Policy-Report-Only`; bloqueante com `CSP_ENFORCEMENT_ENABLED="true"` | Observa até o fork conhecer as origens da landing. Quando virar a chave: [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 10 |

Os três apps mandam também `Permissions-Policy: accelerometer=(), camera=(), geolocation=(), gyroscope=(),
magnetometer=(), microphone=(), payment=(), usb=()`, que desliga no navegador APIs que nenhum deles usa. O
nosecone não tem essa opção, então `applySecurityHeaders` põe o cabeçalho à mão, com o valor da constante
`PERMISSIONS_POLICY` de `packages/security/middleware.ts`. Na landing, com a CSP só relatando, o
`Permissions-Policy` continua valendo. Um fork que precise de uma dessas APIs edita a constante e libera só a
origem necessária, sem tirar o cabeçalho: o botão Payment Request da Stripe, por exemplo, pede
`payment=(self "https://js.stripe.com")`.

Páginas e respostas da API saem com `Referrer-Policy: no-referrer`. Resposta de redirect do proxy (com `Location`)
sai sem esse cabeçalho, porque o navegador aplica a política do redirect à requisição seguinte, e o `no-referrer`
apagaria o site de onde a pessoa veio, que a origem do cadastro lê em `document.referrer`. Isso não expõe código de
redefinição de senha nem de convite: a URL do redirect nunca vira referrer, só a página de onde a pessoa saiu, e a
página de destino continua com `no-referrer`.

As rotas de sessão das front-ends (`/api/auth/session`, `/api/auth/session/refresh` e
`/api/auth/custom-token`, em `apps/app` e `apps/web`) passam pelo proxy e saem com a mesma política das
páginas. O proxy responde cedo nesses caminhos: aplica os cabeçalhos e não resolve idioma, não grava o
cookie `x-locale`, não confere sessão e não consulta o Arcjet.

O painel e a API mandam `X-Robots-Tag: noindex` em toda resposta que passa pelo proxy, inclusive redirect
para o login, `/api/auth/*`, recusa de origem, 429 e preflight. Quem liga é a opção `noIndex` de
`applySecurityHeaders`, passada só em `apps/app/proxy.ts` e `apps/api/proxy.ts`; o padrão é não mandar. A
landing não recebe o cabeçalho de propósito, porque nela ele tira o site inteiro da busca, e o teste
`apps/web/__tests__/securityHeaders.test.ts` afirma essa ausência. Login e cadastro da landing saem do índice
por `<meta name="robots" content="noindex, follow">` e não por `Disallow` no `robots.txt`: o rastreador precisa
ler a página para ver o `noindex`. Nas previews da Vercel, qualquer `noindex` da landing vem da plataforma e
não deste código; confira com `curl -sI <URL da preview>`.

Três defaults do nosecone são **deliberadamente afrouxados** nos front-ends, porque derrubam o login:

- `Cross-Origin-Opener-Policy` vai para `same-origin-allow-popups` — `same-origin` corta `window.opener` e o popup do Google nunca devolve a credencial (falha silenciosa: o popup fecha e nada acontece).
- `Cross-Origin-Embedder-Policy` fica **desligado** — `require-corp` exigiria CORP no avatar servido pelo Google.
- `frame-src` lista `https://<NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN>` — o resolver do popup monta um iframe oculto ali.

⚠️ **`script-src` ainda usa `'unsafe-inline'`.** O script anti-flash do `next-themes`, o bootstrap de hidratação do App Router e o `gtag` são inline **sem nonce**, e fiar nonce nos três é tarefa própria. O valor desta política vem das demais diretivas (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'` e as allowlists de `connect-src`/`img-src`/`frame-src`); o bloqueio de XSS por `script-src` é parcial até lá. `style-src 'unsafe-inline'` é irremovível nesta stack (`next-themes`, o posicionamento dos menus do Radix e o `sonner` escrevem `style` inline).

> **Ao introduzir um terceiro, acrescente-o à CSP do app** — é o custo herdado. Ex.: levar o checkout da Stripe ao browser exige `script-src https://js.stripe.com`, `frame-src https://js.stripe.com https://hooks.stripe.com` e `connect-src https://api.stripe.com`.

### Relatos de violação

Com `NEXT_PUBLIC_API_URL` preenchida, `apps/app` e `apps/web` anunciam `<API>/csp-reports` como destino, pelos dois
mecanismos: `report-uri`, o antigo, e `report-to` com o cabeçalho `Reporting-Endpoints`. Sem a variável, os cabeçalhos
não levam destino. A API não anuncia destino na política dela. Os dois proxies buscam as origens da analítica no mesmo
lugar, `packages/analytics/policy-sources.ts`.

A rota aceita `{ "csp-report": … }` e o formato da Reporting API, um objeto ou um lote de até 100 itens, e responde 204
sem corpo. Num lote, o item que não é relato de CSP é ignorado. Fora de lote, JSON que não é relato recebe 400. Corpo
acima de 100 KiB recebe 413.

Vão ao log a diretiva, a origem barrada, a página e a disposição. Ficam de fora IP, `referrer`, trecho de código, user
agent, query e fragmento. Na página, todo segmento de caminho que não é palavra minúscula nem número curto vira `*`, o
que cobre ids, tokens e e-mails. Um slug com nome de pessoa passa por essa máscara, e o IP continua no log de requisição
da plataforma, como em qualquer rota.

São descartados os relatos de extensão de navegador, os de diretiva que não existe e os de página fora de `CORS_ORIGIN`.
Cada combinação de disposição, diretiva, origem barrada e app gera uma linha a cada 10 minutos, até 50 linhas por janela
em cada instância. As recusas do proxy nesta rota (origem e limite) também são limitadas a uma linha por motivo a cada 10
minutos. Esses tetos são contadores em memória que limitam o volume de log e não limitam requisições.

⚠️ O relato é falsificável. Ele serve de pista, e uma origem só entra na política depois de conferida.

### Erros do navegador

Quando uma tela de erro aparece na `apps/app` ou na `apps/web`, o navegador manda `POST /client-errors`, e a API repassa
ao coletor. O front só envia se o build dele viu uma `SENTRY_DSN` válida, e o DSN não vai para o bundle: só um booleano.
Erro com `digest` não é enviado, porque o servidor já o registrou.

Vão o app, o caminho da página, o tipo do erro e os frames do stack. A mensagem do erro não sai do navegador. A API corta
query e fragmento, troca por `*` todo segmento do caminho que não parece palavra, guarda de cada frame só o trecho a
partir de `/_next/static/`, omite nome de função fora do formato esperado e troca tipo fora dele por `Error`. Um segmento só com até 24 letras
minúsculas passa pela máscara. Usuário, sessão, IP, user agent e cabeçalhos não vão para o coletor; o SDK anexa o bearer
quando há sessão, e a rota não o lê.

A rota responde `204` com ou sem coletor. O corpo tem teto de 32 KiB e 50 frames. Cada instância envia uma vez a mesma
falha a cada 10 minutos e no máximo 20 falhas distintas na janela; passando disso, grava `client-failed-limit` e descarta.
A falha é a mesma quando app, página, tipo e frame mais interno coincidem, então um componente compartilhado que quebra em
20 páginas ocupa a janela inteira.
Esse teto vale sem `ARCJET_KEY` e limita eventos e linhas de log, não chamadas à função.

⚠️ O relato é falsificável: quem chama escolhe o app (`app` ou `web`), a página e o tipo. Ele serve de pista.
Vinte relatos inventados também ocupam a janela e escondem falhas reais daquela instância por até 10 minutos. A linha
`client-failed-limit` é o sinal dos dois casos.

### CORS (allowlist, sem coringa)

`CORS_ORIGIN` é uma **lista separada por vírgula** e é **obrigatória em produção** — a exigência é aplicada no boot (`apps/api/instrumentation.ts`), não no env tipado, para que o build não passe a exigir valor de produção em qualquer ambiente. Em produção, sem a lista (ausente, vazia ou só com vírgulas), o processo imprime `[boot] CORS_ORIGIN is required in production…` e sai com código 1 (`apps/api/instrumentation-node.ts`). A credencial do Firestore ausente segue o mesmo caminho. Fora de produção o erro só é lançado. Decisão por requisição:

| Situação | Resposta |
|----------|----------|
| Sem header `Origin` em leitura (`GET`/`HEAD`/`OPTIONS`), ou em escrita sem o cookie `access-token`, com `Authorization` ou com `Sec-Fetch-Site: same-origin` (servidor→servidor, prefetch RSC, webhook da Stripe) | Passa, **sem** cabeçalho de CORS |
| `POST`/`PUT`/`PATCH`/`DELETE` sem `Origin`, com o cookie `access-token`, sem `Authorization` e sem `Sec-Fetch-Site: same-origin` | `403 { "error": { "code": "AUTH_FORBIDDEN_ORIGIN" } }` + `Vary: Origin`, antes do limite de requisições e do guard; o log registra `reason=missing-origin` (`isUnprovenCookieWrite`, `apps/api/(shared)/lib/cookie-write-origin.ts:12`) |
| `Origin` na allowlist | Ecoa aquela origem + `Vary: Origin` |
| `Origin` fora da allowlist | `403 { "error": { "code": "AUTH_FORBIDDEN_ORIGIN" } }`; preflight recebe `204` **sem** `Access-Control-Allow-Origin` |
| Só em `/csp-reports`: `POST` com `Origin: null`, ou sem `Origin` e com o cookie de sessão | Passa, **sem** cabeçalho de CORS. Os front-ends mandam `Referrer-Policy: no-referrer`, com o qual o navegador pode enviar `null`, e a rota ignora a sessão |

A segunda linha fecha o CSRF pelo cookie: o navegador anexa o cookie de sessão sozinho, mas não consegue pôr `Authorization` numa requisição montada por outro site. O SDK e o servidor dos front-ends mandam bearer, então nenhum chamador do core cai nessa recusa. Cliente que não é navegador e usa o cookie de sessão precisa mandar bearer ou `Origin`.

Refletir a origem **após** conferir a allowlist é a implementação canônica de multi-origem (o cabeçalho não aceita lista); o anti-padrão é refletir incondicionalmente.

### Limite de requisições

`checkRateLimit()` (Arcjet, `slidingWindow` de 60 s) roda no proxy da API com dois orçamentos, e uma requisição gasta no máximo um deles (`rateLimitBudgetFor`, em `apps/api/proxy.ts`):

| Requisição | Orçamento | Chave | Limite |
|------------|-----------|-------|--------|
| Caminho da lista estrita (e método, quando a lista restringe) | `strict` | IP | 20 / 60 s |
| `POST`, `PUT`, `PATCH` ou `DELETE` em qualquer outro caminho | `standard` | IP + sujeito | 60 / 60 s |
| `GET`, `HEAD` e `OPTIONS` fora da lista estrita | nenhum | — | — |
| `/webhooks/payments` | nenhum | — | — |
| `/webhooks/email` | nenhum | — | — |

A **lista estrita** tem **37 caminhos**, casados por igualdade exata (`STRICT_RATE_LIMITED_PATHS`, `apps/api/proxy.ts`): `/auth/sign-in`, `/auth/sign-up`, `/auth/sign-in/provider`, `/auth/sign-in/email-link/request`, `/auth/password/reset-request`, `/auth/password/reset`, `/auth/email-verification/send`, `/auth/email-verification/confirm`, `/auth/email-change/confirm`, `/auth/email-verification/code`, `/auth/email-verification/code/confirm`, `/files`, `/attachments`, `/account/export`, `/account/deletion`, `/account/email`, `/account/password`, `/account/password/set`, `/auth/second-factor/verify`, `/account/second-factor/enable`, `/account/second-factor/disable`, `/account/second-factor/recovery-codes`, `/contact`, `/waitlist`, `/waitlist/leave`, `/email-preferences/unsubscribe`, `/feedback`, `/organization/invitations`, `/invitations/preview`, `/invitations/accept`, `/users/invitations`, `/users/invitations/preview`, `/users/invitations/accept`, `/payments/checkout`, `/payments/portal`, `/payments/withdrawals` e `/ai/generations`. Cada um gasta cota do Identity Toolkit, manda e-mail, grava no bucket, abre sessão na Stripe por conta do fork ou recebe um código de segundo fator, que é superfície de adivinhação. O `/waitlist` e o `/email-preferences/unsubscribe` são públicos (e-mail e consumo de token), e o `/ai/generations` chama um modelo pago. Em `/organization/invitations` só o `POST` conta, porque cada um manda um e-mail e a tabela de convites do dono lê o mesmo caminho por `GET` depois de cada convite e de cada revogação (`STRICT_RATE_LIMITED_METHODS`, `apps/api/proxy.ts`). Em `/users/invitations` também só o `POST` conta. Em `/auth/email-verification/code` também só o `POST` conta: a tela de confirmação lê o estado do código por `GET` toda vez que abre. Em `/auth/sign-up` também só o `POST` conta: o `GET` informa o modo de cadastro e é chamado pelos servidores dos front-ends. Em `/auth/sign-in/provider` também só o `POST` conta: o `GET` diz às telas de login quais provedores estão ligados. O mesmo vale para `/payments/withdrawals`, para `/waitlist`, para `/feedback` e para `/ai/generations`, cujo `GET` roda ao abrir o `playground`. A geração com IA tem ainda um teto diário por pessoa (`AI_DAILY_LIMIT`, 50 por padrão), gravado em `aiUsage` e decidido em transação, que vale sem `ARCJET_KEY` e sem Stripe. O `/contact` é público e cada envio aceito manda um e-mail para a caixa de suporte do fork; quem chama é o navegador do visitante, então o IP contado é o dele.

**Código de confirmação do cadastro.** Com a Resend configurada, a conta comum que ainda não confirmou o e-mail recebe `403 AUTH_EMAIL_VERIFICATION_REQUIRED` em toda rota do `requireCommonPanelApi` (e, por composição, do `requireOwnAccountApi` e do `requireOrganizationApi`). A exceção é exportar e excluir a própria conta, que usam o `requireAccountDataRightsApi` e passam sem a confirmação, porque um endereço digitado errado nunca recebe o código. O guard lê o `emailVerified` do registro do Firebase buscado a cada requisição, não o claim do token, então a confirmação vale na requisição seguinte, sem renovar o token. Admin e admin personificando não são recusados. O código tem 6 dígitos e fica no Firestore (`emailVerificationCode/{uid}`) só como SHA-256 com salt aleatório, preso ao hash do endereço para o qual foi enviado. Os limites moram no próprio documento e valem sem `ARCJET_KEY`: 10 minutos de validade, 5 tentativas erradas por código, 60 segundos entre envios, 5 envios por hora e 20 envios em 24 horas, tudo decidido em transação. As duas janelas são fixas e abrem no primeiro envio delas. Isso dá no máximo 25 palpites por janela de uma hora e 100 por janela de 24 horas num espaço de um milhão. Como as janelas são fixas, a virada de cada uma deixa passar quase o dobro em sequência: 9 envios em menos de 10 minutos na virada da janela por hora e 39 em pouco mais de 7 horas na virada da diária, com o teto por hora segurando o ritmo. Depois disso a conta espera a nova janela diária vencer. Os dois tetos respondem o mesmo `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT`, com `Retry-After` até o fim da janela cheia que mais demora a fechar. Com o banco vazado, 6 dígitos caem por força bruta em pouco tempo; o que protege é a validade curta e o fato de só a service account ler a coleção. As três rotas (`GET`/`POST /auth/email-verification/code` e `POST /auth/email-verification/code/confirm`) resolvem o ator real, nunca o personificado, e nenhuma recebe endereço no corpo. O código não sai em resposta nem em log.

**Links de acesso por e-mail.** Redefinição de senha, link de acesso e reenvio da verificação por link têm, cada um, 60 segundos entre envios, 5 envios por hora e 20 em 24 horas por conta. O contador fica em `authEmailSend/<uid>_<tipo>`, é decidido em transação antes de o link ser gerado, vale sem `ARCJET_KEY` e não guarda endereço. Esgotar um tipo não afeta os outros nem o código de 6 dígitos. Nas duas rotas públicas a contagem roda depois da resposta, que é a mesma com ou sem envio; endereço sem conta, e conta não elegível para o link de acesso, não criam documento. No reenvio autenticado a recusa é `429 AUTH_EMAIL_VERIFICATION_SEND_LIMIT` com `Retry-After`. Se o link não sai ou o provedor recusa o e-mail, os 60 segundos são liberados e o envio continua contando nos dois tetos. Se o contador não puder ser gravado, nada é enviado. Cada corte registra `[auth-action-link] capped` com o tipo e o motivo, sem endereço nem uid. As janelas são fixas, com a mesma virada descrita no parágrafo anterior. O teto é por conta, então um terceiro que conheça o endereço consegue gastar os 20 envios de redefinição do dia e deixar a pessoa sem link novo até a janela vencer. Sem `ARCJET_KEY` também não há limite por IP: um script ainda alcança muitas contas, até o teto de cada uma.

O **orçamento padrão** casa por método, não por caminho: uma rota mutável nova nasce limitada sem ninguém mexer no proxy, e o vizinho de um caminho estrito (`/auth/sign-in/apple`, `/contact/x`) cai nele. A chave soma o IP e o **sujeito**, um hash SHA-256 truncado do `sub` do JWT que chega em `Authorization: Bearer` (`apps/api/(shared)/lib/rate-limit-subject.ts`). Sem bearer, ou com um bearer que não é JWT, o sujeito é `"anonymous"` e a chave fica só o IP. O token é decodificado **sem verificação**: um `sub` forjado só compra um balde novo para uma requisição que o guard recusa em seguida, e por isso o valor nunca serve para autorizar. O hash existe porque o valor vai para o Arcjet, e um identificador estável de conta não tem por que sair daqui. Somar o sujeito ao IP evita que um escritório atrás de um NAT divida um orçamento só. Personificando, o sujeito é o admin, porque o bearer é dele.

Em `/csp-reports` o sujeito é sempre `csp-report`, para uma página com muitas violações não gastar o balde `anonymous`
das outras escritas do mesmo IP. `/client-errors` faz o mesmo com o sujeito `client-error`: uma tela quebrada não
pode gastar o orçamento do login.

Estouro, nos dois orçamentos, devolve `429 AUTH_RATE_LIMITED` + `Retry-After`. Ficam fora dos dois `/auth/me` (autenticada, hot path, e `GET`), `/webhooks/payments` (a Stripe faz retry agressivo de poucos endereços; um 429 nosso viraria evento perdido), `/webhooks/email` (pelo mesmo motivo, com o Resend), `/health`, `/health/ready` e `/payments/catalog`. Esta última é pública, mas quem a chama é o servidor da landing em nome de cada visitante, de um endereço só: um orçamento por IP pararia a página de preços na 21ª visita do minuto. O cache de uma hora da rota já mantém a Stripe fora do caminho da requisição, e o pior caso de abuso é custo de invocação da função, como no `/health`.

Para mudar o comportamento, o fork edita as listas em `apps/api/proxy.ts`: endpoint que confere segredo, manda e-mail ou custa dinheiro entra na lista estrita; endpoint chamado por um provedor que faz retry entra em `RATE_LIMIT_EXEMPT_PATHS`. O número do orçamento padrão é `STANDARD_RATE_LIMIT_MAX` em `packages/security/index.ts:22`. Uma importação em lote pelo painel bateria nos 60 por minuto; o core não tem nenhuma. As ações em lote de `entity` (`POST /entities/bulk/*`) contam como uma requisição e gravam até 100 documentos (`ENTITY_BULK_MAX_IDS`), então uma pessoa consegue 6.000 escritas por minuto dentro da própria organização.

`/auth/session` fica fora da lista estrita de propósito. Quem chama é o servidor dos front-ends, antes de gravar o cookie de sessão, no logout e no proxy da `apps/app`, e chama com o IP do servidor: um limite só por IP contaria todos os usuários juntos e derrubaria o login de todo mundo de uma vez. O `GET` não conta em orçamento nenhum. O `DELETE` (logout) é método mutável e cai no orçamento padrão: o servidor encaminha o cookie de sessão como bearer (`createSessionAuthority`, `packages/sdk/src/client/sessionAuthority.ts`), e esse cookie é um JWT com o `uid` no `sub`, então cada pessoa gasta o próprio balde mesmo saindo do IP do servidor. As rotas de sessão de `/account` passam pelo guard do painel comum e só leem ou escrevem documentos do próprio titular.

⚠️ **O limite só alcança a `apps/api`.** `POST /api/auth/session/refresh` (`packages/auth/session-routes.ts:125`), reexportado pela `apps/app` e pela `apps/web`, regrava o cookie de sessão e vive nos front-ends, fora deste proxy, sem limite de requisições. A barreira dele é `isSameOriginRequest` (`packages/auth/session.ts:79-90`), que exige `Origin` do próprio host ou, sem `Origin`, `Sec-Fetch-Site: same-origin`; o resto recebe `403 AUTH_FORBIDDEN_ORIGIN`. A mesma checagem vale para `POST /api/auth/session`, `POST /api/auth/custom-token` e `DELETE /api/auth/session`. Antes de renovar, a rota exige um ID token de até 4096 caracteres, confere a sessão atual no Firebase Admin e pergunta à API se ela não foi encerrada noutro aparelho.

- **Sem `ARCJET_KEY` o limite é um no-op explícito**, nos dois orçamentos: nada é contado, nenhuma chamada de rede é feita, e a API avisa **uma vez, no boot** que as rotas mutáveis aceitam requisições sem limite. Nenhum limite de requisições usa contador em memória, porque em serverless ele não limita nada. Os contadores em memória que existem, o de `/csp-reports` e o das recusas do proxy, limitam só linhas de log. A exceção é o de `/client-errors`, que também limita os envios ao coletor, por instância, sem limitar requisições.
- **Chave sem o prefixo `ajkey_` conta como ausente na API.** O pacote lê a chave a cada chamada com `readArcjetKey()` (`packages/security/keys.ts:23-26`), que não lança: o limite vira no-op e as requisições seguem. O boot registra `console.error` dizendo que a chave não começa com `ajkey_`, sem imprimir o valor (`apps/api/instrumentation.ts:31-46`). Em `apps/app` e `apps/web` a mesma chave faz o build falhar, porque o `env.ts` das duas estende o schema estrito de `keys()` (`packages/security/keys.ts:35-41`); na Vercel, o deploy anterior continua no ar.
- **Shield do Arcjet em observação.** Os dois orçamentos levam também a regra `shield` em `DRY_RUN`
  (`API_SHIELD_MODE`, `packages/security/index.ts:28`): o Arcjet registra no painel as requisições com
  padrão de ataque e nenhuma resposta muda. Um falso positivo aqui recusaria uma escrita legítima, então o
  fork observa uma semana de tráfego real antes de trocar a constante para `LIVE`
  ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 8). Em `LIVE`, a recusa sai como `429 AUTH_RATE_LIMITED`,
  pelo mesmo caminho de "recusado" que já existe. O shield só avalia o que passa por `checkRateLimit`
  (escritas e a lista estrita), não os `GET` comuns.
- ⚠️ **Isto não protege o formulário de login.** O login por e-mail/senha das duas front-ends vai do browser direto para `identitytoolkit.googleapis.com` e **nunca toca a `apps/api`**; quem limita esse caminho é a proteção nativa do Firebase (`USERS_AUTH_RATE_LIMITED`). O limite aqui cobre a **superfície da API**.
- ⚠️ **O cadastro depende deste limite.** O formulário de cadastro chama `/auth/sign-up`, e a rota cria a conta pelo Admin SDK, que não passa pelo limite do Firebase para criação de conta pelo cliente (100 contas por hora por IP, `firebase.google.com/docs/auth/limits`). Sem `ARCJET_KEY`, nada limita a criação de contas em massa por essa rota.
- Bloqueio é registrado pelo helper de log compartilhado, numa linha só (`logBlocked`, em `apps/api/proxy.ts`, saindo como `[security] blocked reason=… path=… method=… requestId=…`), **sem IP, e-mail, body ou token** — IP é dado pessoal sob LGPD. A assinatura do helper não aceita objeto (`packages/shared/utils/helpers/log.ts:23`), então não há como passar o erro inteiro por descuido.

### Tamanho do corpo

O `parseRequestJson` (`apps/api/(shared)/lib/parse-request-json.ts`) lê o corpo de todas as rotas que recebem JSON (56 handlers, contados em 2027-01-01) e recusa acima de **100 KiB** (teto padrão) com `413 VALIDATION_FAILED`, antes do `JSON.parse` e do Zod. Um `content-length` declarado acima do teto é recusado sem ler o corpo. Sem o header, ou com um valor menor que o real, o helper soma os bytes enquanto lê e para de ler ao passar do teto, soltando o stream sem cancelá-lo: no corpo que o Next monta sobre o `Readable` do Node, o cancelamento deixa um `unhandledRejection` (`AbortError`) no log a cada recusa. O maior corpo legítimo sob o teto padrão é o da criação de entidade: cerca de 74 KB no pior caso, com todo caractere escapado como `\uXXXX`.

A resposta 413 sai com `connection: close`. O helper não lê o resto do corpo, e sem esse header o Node mantém o socket aberto esperando por ele até o `requestTimeout` (300 s por padrão). Medido em `next start` no dia 2026-10-20, com 50 envios simultâneos de 5 MiB para `/auth/sign-in`: sem o header, 40 das 50 conexões com corpo em `chunked` continuavam ESTABLISHED 2 s e 60 s depois; com ele, nenhuma ficou aberta aos 60 s, em três rajadas. Com `content-length` declarado, com ou sem `Expect: 100-continue`, o `curl` encerra a conexão por conta própria ao receber o 413, e nenhuma ficou aberta antes nem depois da mudança.

Fechar a conexão tem um custo para o cliente que ainda está enviando quando o 413 chega. O `fetch` do Node 22 mandando 5 MiB pelo localhost recebeu o 413 em 230 de 240 tentativas. Nas outras 10 (8 com `content-length`, 2 em `chunked`; 9 delas em lotes de 30 envios simultâneos), a escrita falhou com `ECONNRESET` ou `EPIPE` e o cliente não viu o 413 nem o `error.code`. Sem o header, as 120 tentativas de controle receberam o 413. Através de um proxy local que atrasa cada sentido em 25 ms ou 100 ms, as 40 tentativas receberam o 413, mas esse proxy não reproduz como uma rede real entrega o `RST`. Na Vercel nada disso foi medido. Corpo acima de 100 KiB não é uso legítimo, então um erro de socket nesse caso é aceitável. O 400 de JSON inválido mantém a conexão, porque nele o corpo foi lido inteiro.

`POST /entities/import` passa um teto próprio de **1 MiB** ao helper, para um pedaço de até 100 linhas com descrições longas caber numa requisição. A rota usa o orçamento de rate limit padrão (60 por minuto), o que permite até 6.000 documentos gravados por minuto por pessoa, contra 60 pela criação manual. O `ENTITY_FREE_LIMIT` contém o plano gratuito. Fork sem teto de registros deve pesar isso contra a cota de escrita do Firestore.

Três rotas leem o corpo por fora do helper: `/webhooks/payments` e `/webhooks/email`, que precisam dos bytes crus para conferir a assinatura da Stripe e do Resend (o de e-mail com teto de 256 KiB), e `/files`, que tem teto próprio de 4 MiB (`file.schema.ts`). O `/files` usa o mesmo leitor com contagem (`apps/api/(shared)/lib/read-capped-body.ts`) com teto de 4 MiB mais 64 KiB de envelope multipart: sem `content-length`, para de ler ao passar do teto e responde `413 UPLOAD_FILE_TOO_LARGE` com `connection: close`, como o `parseRequestJson`.

O teto limita o que o handler acumula e parseia, e não o que a plataforma recebe. Na Vercel, corpo acima de 4,5 MB é recusado antes do handler, sem `error.code`. No `next start`, a presença do `proxy.ts` faz o Next guardar em memória até 10 MiB de qualquer corpo (`experimental.proxyClientMaxBodySize`, pela leitura do código do Next 16.0.0) e truncar o resto. Uma rota nova que leia o corpo sem o helper fica sem teto.

## Pagamentos (Stripe)

- O webhook (`apps/api/app/(routes)/webhooks/payments/route.ts`) **verifica a assinatura** (`stripe.webhooks.constructEvent` com `STRIPE_WEBHOOK_SECRET`) — mantenha isso; nunca processe o corpo sem verificar a assinatura.
- O webhook só confia no evento assinado: o perfil vem do `customer` ou do `client_reference_id`/`metadata.profileId` que chegam **dentro** do evento verificado. Reentrega é deduplicada por `event.id` (coleção `paymentEvent`) e evento fora de ordem não sobrescreve estado mais novo. A resposta de sucesso é só `{ "ok": true }`, sem o evento: uma fatura traz e-mail e endereço do cliente. Detalhes em [`docs/PAYMENTS.md`](PAYMENTS.md).
- Checkout e portal usam sempre o perfil do guard (`ctx.subjectProfile`), nunca um id do corpo, e são recusados durante personificação (403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`).
- Nunca exponha `STRIPE_SECRET_KEY` no cliente; criação de checkout/portal é **server-side** (na API).

## Segredos e configuração

- Não commite `.env`/`.env.local`. As vars reais estão em [`docs/SETUP.md`](SETUP.md).
- ~~**Higiene pendente**: limpar `apps/api/.env.example`.~~ **Feito.** Conferido em 2026-09-17: o arquivo não contém nenhuma chave herdada do upstream (Clerk, `DATABASE_URL`, BetterStack, Svix, Knock, Liveblocks, BaseHub), só as variáveis realmente usadas.
- `@repo/security` (Arcjet + nosecone) fornece rate limiting e secure headers — habilite `ARCJET_KEY` em produção e defina `CORS_ORIGIN` **antes** do primeiro deploy da API.

## Checklist ao revisar mudanças sensíveis

- [ ] Rota nova tem guard (`requireCommonPanelApi`/`requireOrganizationApi`/`requireAdminApi`) e checa posse ou escopo da organização.
- [ ] Nenhum header de auth do cliente é confiado sem validação server-side.
- [ ] Erros expõem só `error.code` (sem stack trace/PII).
- [ ] Acesso a dados via API; cliente não toca Firestore direto.
- [ ] Webhooks verificam assinatura.
- [ ] Segredos só no servidor; nada de `NEXT_PUBLIC_*` para chave secreta.
- [ ] Domínio de terceiro novo (script, iframe, imagem, endpoint) foi acrescentado à CSP do app que o carrega.
- [ ] Arquivo é servido por URL assinada e expirável; bucket sem IAM público e sem `getDownloadURL()`.

> Para uma varredura automatizada das mudanças pendentes, use a skill global `/security-review`.

# Decidir quem pode criar conta

- Spec: [`specs/features/signup-access-mode.md`](../../../../specs/features/signup-access-mode.md) (lida inteira; o corte não muda aqui)
- Branch: `feat/signup-access-mode`, com a `main` já incorporada em `c61520f7`
- Projetos: `sdk`, `shared`, `api`, `auth`, `app`, `web`, `internationalization`, mais `scripts/` e `docs/`
- Nada foi executado nesta etapa. O que se diz do código vem de leitura; o que depende de execução está na §7.3.

| Sigla | Caminho |
|-------|---------|
| `LIB` | `apps/api/(shared)/lib` |
| `REPO` | `apps/api/(shared)/repositories` |
| `ROTAS` | `apps/api/app/(routes)` |
| `PUB` | `apps/app/app/[locale]/(unauthenticated)` |
| `WEB` | `apps/web/app/[locale]` |
| `I18N` | `packages/internationalization/translations` |

# Etapa 1: análise

## 1. Contexto e corte

O cadastro é aberto em todo fork. A lista de espera tira o "Criar conta" dos chamados da landing, mas `/sign-up`
continua funcionando (`docs/FORKING.md:1161`). Este trabalho dá ao fork uma variável com três modos, e a API aplica a
escolha em todo caminho que transforma alguém em usuário por conta própria.

| Item | Corte da spec |
|------|---------------|
| M1 | Um modo por fork: aberto (padrão), só com convite, fechado |
| M2 | No modo com convite, cria conta quem tem convite válido para aquele e-mail |
| M3 | Vale para e-mail e senha e para os provedores sociais |
| M4 | Recusa no login social não deixa conta no Firebase nem perfil no banco |
| M5 | A página de cadastro explica o modo e oferece a lista de espera, se ligada |
| M6 | Quem já tem conta entra em qualquer modo; o admin continua criando usuário |

**O que mudou desde a spec.** O convite do admin foi entregue (`userInvitation`). A spec diz que ele "passa a valer aqui"
quando existir, então M2 aceita os dois convites: o de organização e o do admin.

**Fora:** liberar por domínio, aprovar pedido de acesso, trocar o modo pelo painel sem deploy, restringir quem convida.

Vale nos dois modos de produto (`subscription` e `simple`) e nos dois layouts (`split` e `single`). Não há dependência de
plano nem coleção ou campo novo no Firestore.

## 2. Quem cria conta hoje e quem passa pela trava

| Caminho | Onde o perfil nasce | Passa pela trava? |
|---------|---------------------|-------------------|
| Formulário de cadastro (app e web) | `ROTAS/auth/sign-up/route.ts:74` (`createUser`) e `:99` (perfil) | sim, na própria rota |
| Login social na app | `ROTAS/auth/sign-in/provider/route.ts:67` → `LIB/user-merge.ts:99` | sim, em `findOrCreateProfile` |
| Login social na web | o mesmo, chamado por `onNewAccount` (`WEB/clientLayout.tsx:40-51`) | sim, idem |
| `GET /auth/me` de conta sem perfil | `ROTAS/auth/me/route.ts:20` → `LIB/user-merge.ts:99` | sim, idem |
| `POST /auth/sign-in` (sem consumidor nas telas) | `ROTAS/auth/sign-in/route.ts:46` → idem | sim, idem |
| `GET /users/:id` do admin com um uid sem perfil | `ROTAS/users/[id]/route.ts:107` → idem | sim, idem |
| Conta criada direto no Firebase com a chave pública | não cria perfil; no primeiro acesso cai em `GET /auth/me` | sim, no primeiro acesso |
| Admin cria com senha (sem e-mail configurado) | `ROTAS/users/route.ts:96` e `:108` (`userRepository.create`) | não |
| Aceite do convite do admin | `LIB/accept-user-invitation.ts:52-124` (`userRepository.create`) | não |
| Login por link de e-mail | só atende conta existente com senha e e-mail confirmado (`LIB/auth-action-links.ts:77-101`) | não se aplica |
| Seed do emulador, `create-dev-admin.mjs` | scripts que gravam direto (conteúdo não aberto nesta etapa) | não |

Os guards dos painéis procuram o perfil e nunca criam um. Conta sem perfil não acessa nada.

**Onde a regra mora:** `LIB/signup-access.ts`, chamada em dois pontos: `POST /auth/sign-up` e `findOrCreateProfile`. Em
`findOrCreateProfile` ela entra depois da busca do perfil (`:84-88`) e da checagem do arquivado (`:90-97`), e antes de
`createDefaultUserProfile` (`:99`). Quem já tem perfil não paga leitura extra, e a conta arquivada continua recebendo a
resposta de hoje.

## 3. Regra do convite

Vale como convidado o e-mail normalizado (`normalizeInvitationEmail`, `LIB/invitation.ts:21`) que tenha um destes:

- convite do admin aberto em `userInvitation`;
- convite de organização aberto, com membros ligados (`isOrganizationMembersEnabled`, `LIB/organization-members.ts:5`) e a
  organização ativa (`isOrganizationActive`, `LIB/organization-invitation.ts:49-65`). É a mesma definição de convite válido
  de `ROTAS/invitations/preview/route.ts:32-42`.

"Aberto" é `isInvitationOpen` (`LIB/invitation.ts:40-49`): não aceito, não removido, dentro do prazo. Convite cancelado é
apagado nas duas coleções.

- **Consulta.** Nenhum dos dois repositórios busca por e-mail. Entram métodos novos com igualdade em `email`, a mesma
  consulta que `purgeByEmail` já faz (`REPO/organization-invitation.repository.ts:380`, `REPO/user-invitation.repository.ts:136`).
  Prazo e estado são filtrados em memória. O índice de campo único automático atende; `firestore.indexes.json` não muda.
- **Cadastrar não consome o convite.** O de organização é aceito em `/invite`, como hoje. O do admin fica aberto até vencer.
- **O papel é sempre comum.** Quem recebeu convite de admin e se cadastra por `/sign-up` vira usuário comum, e o convite
  passa a responder que o e-mail já existe. Já é assim com o cadastro aberto.
- **Token não é exigido** (a spec aceita o e-mail digitado). E-mail não confirmado também passa: sem o código de
  confirmação a conta não entra no painel comum (`requiresEmailCodeVerification`, `apps/api/app/(guards)/common-panel.ts:93-109`), e convite só é
  enviado com a Resend ligada, que é o que liga essa confirmação. Vale igual para a conta criada com a chave pública e
  para provedor social com e-mail não verificado.
- **Conta sem e-mail** é recusada no modo com convite.

## 4. Recusa no login social: apagar sem errar o alvo

O popup cria a conta no Firebase antes de a API opinar. Só `POST /auth/sign-in/provider` apaga, porque só ali se sabe que
o login é social e recente (`auth_time` de até 300 s, `route.ts:63`). `GET /auth/me`, `POST /auth/sign-in` e
`GET /users/:id` recusam e não apagam nada.

Apaga quando **todas** valem:

1. a regra recusou, e portanto não há perfil ativo nem arquivado;
2. a conta tem provedor social e não tem senha (`socialProviderIdsOf` e `hasPasswordProvider`, `LIB/auth-providers.ts:20-29`).
   Protege a conta que o cadastro, o admin ou o aceite de convite acabou de criar e cujo perfil ainda está sendo gravado;
3. `metadata.creationTime` tem no máximo `RECENT_SIGN_IN_MAX_AGE_SECONDS` (300 s). Data ausente ou ilegível conta como velha;
4. uma segunda leitura, logo antes de apagar, confirma que não há perfil ativo nem arquivado.

| Situação | O que acontece |
|----------|----------------|
| Erro de leitura no Firestore | a exceção sobe, a resposta é 500, nada é apagado |
| Segunda leitura acha perfil (outra requisição o criou) | não apaga nem encerra sessão; responde a recusa, e a tentativa seguinte entra |
| Duas recusas em paralelo | a segunda recebe `auth/user-not-found` do Firebase e conta como apagada |
| `deleteUser` falha | registra `[auth] refused-signup-cleanup-failed`, sem e-mail nem uid, encerra a sessão e responde a recusa. Nova tentativa em até 300 s apaga; depois disso a conta fica no Firebase, sem perfil e sem acesso |
| Conta antiga sem perfil | nunca é apagada. Se a pessoa for convidada depois, ela entra com essa conta |

Resta uma janela de uma ida ao Firebase entre a segunda leitura e o `deleteUser`. Para apagar errado, o convite teria de
chegar e outra requisição teria de criar o perfil dentro dela. Aceito.

**Sessão.** O observador do cliente troca o ID token por cookie em paralelo (`packages/auth/provider.tsx:414-448`), então
pode haver cookie quando a recusa sai:

- **Conta apagada:** o cookie morre sozinho. O proxy valida com `getUserFromSessionCookie`, que confere a revogação e busca
  o usuário (`apps/app/proxy.ts:272`, `packages/auth/server.ts:315-341`). Os documentos `session` do uid são apagados com
  `purgeAllByUid` (`REPO/session.repository.ts:313`), porque a coleção não tem TTL.
- **Conta que permanece:** o cookie continua válido para o Firebase. O proxy mandaria a pessoa de `/sign-in` para a home, o
  layout recusaria (`apps/app/lib/server/authSession.ts:32-38`) e ela voltaria para `/sign-in`, em laço. O laço só para se a
  API responder `AUTH_SESSION_REVOKED` (`proxy.ts:219-228`, `:289-290`). Por isso a recusa encerra aquela sessão com
  `sessionRepository.revoke(uid, chave, "signed-out", agora)`.

A conta não é desativada, porque a pessoa pode ser convidada depois. Segundo fator não interfere: conta sem perfil não tem.

## 5. Respostas

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `AUTH_SIGN_UP_CLOSED` | 403 | modo fechado, conta nova |
| `AUTH_SIGN_UP_INVITE_REQUIRED` | 403 | modo com convite, e-mail sem convite aberto |

- Nunca 401: o SDK encerra a sessão em todo 401 (comentário em `ROTAS/auth/sign-in/provider/route.ts:37`).
- `GET /auth/me` é a exceção e mantém `401 AUTH_INVALID_TOKEN`, a resposta de hoje para conta sem perfil utilizável.
- `GET /users/:id` responde `404 USERS_NOT_FOUND`. Sem tratamento, o erro novo viraria 500.
- As telas traduzem o código por `apiErrors` e `FormattedError`, que já tratam o cadastro e o login social na app e na web.

**Ordem em `POST /auth/sign-up`:** corpo → trava → senha vazada → `createUser`. No modo fechado a resposta é igual para
qualquer e-mail e não gasta a consulta ao Pwned Passwords. No modo com convite ela revela se um e-mail foi convidado, o que a
spec aceita; o limite por IP da rota (`apps/api/proxy.ts:113`) só existe com `ARCJET_KEY`. Um e-mail não convidado que já
tem conta recebe "só por convite", sem revelar a conta, e por isso a mensagem também manda entrar.

## 6. Leitura pública do modo

`GET /auth/sign-up` devolve `{ "data": { "mode": "invite", "waitlist": true } }`, no molde de
`GET /auth/sign-in/provider` (`route.ts:18`, `:27`): sem guard e com `force-dynamic`. `waitlist` é `isWaitlistEnabled()`
(`LIB/waitlist.ts:16`), porque a app não enxerga a chave do pré-lançamento, que é só da `api` e da `web`.

- **Quem lê:** o Server Component de `/sign-up`, nos dois front-ends. O HTML já chega no estado certo, sem formulário que
  aparece e some, e não há CORS por ser servidor com servidor.
- **Limite por IP:** `/auth/sign-up` conta qualquer método na lista estrita (`apps/api/proxy.ts:151-161`). Sem a entrada
  `["/auth/sign-up", ["POST"]]`, todos os visitantes dividiriam 20 leituras por minuto, porque a chamada sai do IP do
  servidor do front.
- **Cache:** nenhum. O modo muda com deploy da API, e a página é pouco visitada.
- **Falha, demora (3 s) ou API sem URL:** a página mostra o formulário de sempre e registra `[auth] sign-up-access-unavailable`.
  A API continua recusando no envio.
- **Efeito na landing:** `WEB/sign-up` deixa de ser estática. Já é `indexable: false` (`page.tsx:21`). Home, header e
  preços não mudam.

## 7. Telas

Superfície de operação: a pessoa precisa saber se pode criar conta e para onde ir. Segue o cartão de autenticação que já
existe, com os tokens de [`docs/DESIGN.md`](../../../DESIGN.md), sem acento novo e sem animação além do hover e do press dos
botões. Nenhuma referência externa foi consultada (ThinkUI e Uizze pulados) e nenhuma skill de design foi acionada: são
variações de um cartão pronto.

| Modo | `/sign-up` na app e na web | Elemento que vence |
|------|----------------------------|--------------------|
| aberto | como hoje | formulário |
| convite | o mesmo formulário, com a descrição trocada pela explicação do convite. Com lista ligada, uma linha no rodapé: "Ainda não tem convite? Entrar na lista de espera" | formulário |
| fechado | cartão sem formulário nem botões sociais: título, explicação, "Entrar na minha conta" e, com lista ligada, "Entrar na lista de espera" como botão secundário | botão de entrar |

- **Carregando:** nenhum estado novo; o HTML chega pronto.
- **Erro:** recusa no envio vira o toast de erro de sempre. A web também mostra o texto no formulário (`sign-up-form-client.tsx:83`).
- **Acessibilidade:** um `h1` por cartão, ícone com `aria-hidden` (o `AuthCard` já faz), links de verdade e texto comum no DOM.
- **`redirect`:** na app, o link de entrar do estado fechado usa `withRedirectQuery` (`apps/app/shared/lib/authRedirectLink.ts:4`).
- **Componentes novos** (passam pela `hallmark` no `/develop`, escopo de componente): `SignUpClosed.tsx` na app e
  `sign-up-closed.tsx` na web.

### 7.1 Lista de espera

Não há segundo formulário. O link leva ao que já existe na landing, na âncora `#waitlist`:

- **app:** `siteHomeUrl(locale)` + `#waitlist` (`apps/app/shared/lib/siteHomeUrl.ts:5`): caminho relativo em `single`, URL
  completa em `split`. Sem `NEXT_PUBLIC_WEB_URL` em `split` a função devolve `null`, e a oferta não aparece. Use `<a>`, não
  `Link`: o destino é outra zona ou outro domínio.
- **web:** `waitlistHref(locale)` (`apps/web/shared/lib/prelaunch.ts:9`), só quando a API diz `waitlist: true` e
  `isPrelaunchMode()` também, senão a âncora não existe na página.

Ligar a lista não fecha o cadastro, e fechar o cadastro não liga a lista.

### 7.2 Chamados, planos e convites

- **Header, hero, CTA, botões de plano e "Criar conta" do login ficam como estão.** Levam a `/sign-up`, que explica o modo e
  preserva o `redirect`. Esconder o botão de plano impediria a compra por quem já tem conta.
- **`/invite` (organização)** no modo com convite funciona sem mudança: o botão "Criar conta" leva a `/sign-up` com
  `redirect` de volta (`PUB/invite/components/InvitationAcceptance.tsx:126-130`), e o e-mail convidado passa na trava. No
  modo fechado, quem não tem conta cai no cartão "Cadastro fechado"; quem tem entra e aceita.
- **`/invite/account` (admin)** funciona nos três modos, inclusive no fechado.

### 7.3 Verificar no `/test`

Auditar com `/impeccable audit`: `/sign-up` da app e da web, nos modos convite e fechado.

| Estado | Como produzir (emuladores, `SIGNUP_ACCESS_MODE` na `apps/api`, reiniciando a API) |
|--------|----------------------------------------------------------------------------------|
| aberto / convite / fechado | vazia, `invite`, `closed` |
| valor inválido | `invit`: conferir o erro na subida e a tela fechada |
| lista ligada | `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` na `api` e na `web` |
| e-mail convidado | gravar no emulador do Firestore um documento em `userInvitation`, ou em `organizationInvitation` (com membros ligados e uma organização do seed). Sem Resend a tela não emite convite |
| login social | página de provedor falso do emulador de Auth |
| API fora do ar | derrubar a `api` e abrir `/sign-up` |

Claro e escuro, 390 px e 1440 px, três idiomas. A leitura do código não prova:

1. a conta recusada some do emulador de Auth, e a coleção `session` fica sem documento dela;
2. aparece **um** toast na recusa social, e não também "sua sessão expirou", já que o observador troca o token em paralelo;
3. com uma conta antiga sem perfil (criada direto no emulador de Auth), `/sign-in` não entra em laço com a home;
4. na web, depois da recusa do Google, o formulário volta habilitado e a página não navega;
5. com a API derrubada, `/sign-up` responde em até 3 s e mostra o formulário.

## 8. Testes

Unitários. Nada exige emulador: a consulta por igualdade em `email` já roda em produção no `purgeByEmail`, e nenhuma rule
nem índice muda.

| Arquivo | Prova |
|---------|-------|
| novo `apps/api/__tests__/signupAccessMode.test.ts` | vazio e ausente são aberto; maiúscula e espaço aceitos; valor desconhecido vira fechado e inválido |
| novo `apps/api/__tests__/signupAccess.test.ts` | aberto não lê o Firestore; convite do admin aceito; convite de organização aceito só com membros ligados e organização ativa; vencido, aceito, outro e-mail e e-mail nulo recusados; e-mail normalizado |
| novo `apps/api/__tests__/refusedSignup.test.ts` | cada condição da §4 que impede apagar; conta inexistente conta como apagada; falha do `deleteUser` encerra a sessão; erro de leitura não apaga |
| novo `apps/api/__tests__/signUpAccessRoute.test.ts` | `GET` nos três modos, com e sem lista; `POST` recusado não consulta senha vazada nem chama `createUser` |
| novo `apps/api/__tests__/proxySignUpBudget.test.ts` | `POST` conta no limite estrito, `GET` não conta (molde: `proxyWaitlistBudget.test.ts`) |
| `userMergeArchivedProfile.test.ts` | arquivado vence a trava; recusado não cria perfil; perfil existente nem consulta a trava |
| `authSignInProviderRoute`, `authSignInRoute`, `authMeRoute` | 403 com o código; 401 no `me` com a sessão encerrada |
| `mergedUserPayload.test.ts` (já cobre `GET /users/:id` e `GET /auth/me`) | no `GET /users/:id`, recusa vira 404 |
| `instrumentation.test.ts` | valor inválido avisa uma vez, sem ecoar o valor, e a API sobe |
| `apps/app`: `signUpAccess.test.ts`, `signUpPageAccess.test.tsx` | falha na leitura vira aberto; cada modo desenha o seu estado, com e sem lista; `redirect` no link |
| `apps/web`: `signUpPageAvailability.test.tsx` e um teste novo do estado fechado | idem; a página passa a ser `async` |
| `apps/web`: teste do provider com `onNewAccount` recusado | desloga, mostra o erro traduzido, `mutateAsync` rejeita; outra falha segue ignorada |
| `apps/app`: `socialSignInApi.test.ts` | recusa não conta como cadastro; outra falha conta, como hoje |
| `scripts/env-doctor/__tests__` | valor inválido é erro; recurso novo na lista |

**Testes que vão quebrar e por quê:**

- `apps/api/(shared)/infra/database.ts` abre o Firestore no import. `user-merge.ts` e a rota de cadastro passam a importar
  `signup-access.ts`, que importa repositórios; suítes que só simulam `user.repository` falham ao carregar. Acrescente
  `vi.mock("@/(shared)/lib/signup-access", …)` devolvendo `null` em `signUpProfile`, `authSignUpVerificationCode`,
  `signUpPwnedLookupDown`, `signupOriginWrite`, `userMergeArchivedProfile`, `welcomeEmailLocale`, `welcomeNotification`,
  `googleSignInProfile` e `mergedUserPayload`.
- Pelo mesmo motivo, `authSignInProviderRoute`, `googleSignInProfile`, `welcomeEmailLocale`, `authMeRoute` e `mergedUserPayload` precisam simular
  `@/(shared)/lib/refused-signup`.
- `socialSignInApi.test.ts:266` exige que o aviso de conta nova saia antes da chamada à API; a ordem inverte (§10.5).
- `scripts/env-doctor/__tests__/features.test.mjs:6`: `FEATURE_COUNT` de 23 para 24.

**E2E:** nenhum teste novo. A suíte sobe uma pilha só, com ambiente fixo, e `signUp.spec.ts` já cobre o modo aberto. Cobrir
os outros pediria uma segunda API. `buildStackEnv` esvazia toda variável do `.env` local (`apps/e2e/support/stackEnv.ts:139-144`),
então um `SIGNUP_ACCESS_MODE` na máquina do dev não afeta a suíte.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Sem a variável, nada muda**
  Com `SIGNUP_ACCESS_MODE` vazia ou ausente, o cadastro por e-mail e o login social criam conta e perfil como antes. A tela
  de cadastro da app e a da web ficam iguais, com botões sociais e link para entrar. Nenhuma leitura de convite é feita.

- [ ] **Modo fechado recusa o formulário**
  Com `closed`, `POST /auth/sign-up` responde `403 AUTH_SIGN_UP_CLOSED` para qualquer e-mail, convidado ou não, com conta ou
  não. Nenhuma conta aparece no Firebase Auth, nenhum perfil em `user` e nenhum e-mail de código sai. A senha não é consultada.

- [ ] **Modo fechado recusa o login social sem deixar rastro**
  Uma conta Google nova, usada no login ou no cadastro da app ou da web, recebe o toast traduzido de `AUTH_SIGN_UP_CLOSED`. A
  conta criada pelo popup some do Firebase Auth, não há perfil e não há documento dela em `session`. A tela continua
  utilizável, sem navegar e sem um segundo aviso de sessão expirada.

- [ ] **Modo com convite aceita o convidado**
  Com `invite`, o e-mail que tem convite de organização aberto (membros ligados) cria conta com senha ou com provedor social.
  O mesmo vale para o e-mail com convite do admin aberto. Maiúsculas e espaços em volta do e-mail não mudam o resultado, e a
  conta nasce como usuário comum.

- [ ] **Modo com convite recusa os outros**
  Um e-mail sem convite, com convite vencido, cancelado ou já aceito recebe `403 AUTH_SIGN_UP_INVITE_REQUIRED`. Convite de
  organização não vale com membros desligados nem quando a organização perdeu o dono. No login social, a limpeza é a mesma do
  modo fechado.

- [ ] **Quem já tem conta entra em qualquer modo**
  Com `invite` e com `closed`, uma conta com perfil entra por senha, por link de e-mail (se ligado) e por provedor social. O
  convite não é consultado. Uma conta arquivada continua recebendo a recusa de hoje (`USERS_NOT_FOUND`) e não é apagada.

- [ ] **Conta antiga sem perfil não é apagada nem entra em laço**
  Uma conta criada no Firebase fora do produto, com mais de 5 minutos ou com senha, não ganha perfil nos modos restritos e
  continua existindo no Firebase. A sessão é encerrada, a pessoa termina na tela de login com o formulário utilizável e a
  página não alterna com a home. Se for convidada depois, entra com essa mesma conta.

- [ ] **Admin continua criando usuário**
  Com `closed`, o admin convida ou, sem e-mail configurado, cria com senha, e a pessoa entra. O link `/invite/account` aceita
  a definição de senha e leva ao painel. Abrir pelo painel um uid sem perfil responde `404 USERS_NOT_FOUND`, nunca 500.

- [ ] **A página de cadastro explica o modo**
  Em `invite`, o formulário aparece com a explicação de que é preciso usar o e-mail convidado. Em `closed`, não há formulário
  nem botão social no HTML, só a explicação e o botão de entrar, que na app preserva o `redirect`. O estado certo já vem no
  primeiro HTML, sem formulário que pisca, nos três idiomas.

- [ ] **Lista de espera oferecida quando está ligada**
  Com a lista ligada, os modos `invite` e `closed` mostram o link, que abre a home da landing na posição do formulário. Com a
  lista desligada o link não existe. Na app em `split` sem `NEXT_PUBLIC_WEB_URL`, também não aparece. Com modo aberto e lista
  ligada, o cadastro continua aberto.

- [ ] **Convite de organização e planos seguem funcionando**
  Em `invite`, a pessoa abre o link do convite, escolhe criar conta, se cadastra com o e-mail convidado e volta para aceitar.
  Em `closed`, quem não tem conta vê a explicação de cadastro fechado. O botão de plano da landing leva a `/sign-up`, e quem
  já tem conta chega à cobrança depois de entrar.

- [ ] **Valor inválido fecha o cadastro e avisa**
  Com um valor desconhecido, a API sobe, registra um erro que nomeia `SIGNUP_ACCESS_MODE` e os valores aceitos, sem imprimir o
  que foi digitado, e se comporta como `closed`. Login, admin e convite do admin continuam funcionando. O `env:doctor` aponta
  a variável como erro.

- [ ] **Falha na leitura do modo não derruba a página**
  Com a API fora do ar, lenta ou sem URL, `/sign-up` mostra o formulário (na web sem URL, o aviso de indisponível que já
  existe). Se o modo for restrito e a API voltar, o envio é recusado com a mensagem certa. A leitura não consome o limite por
  IP do cadastro.

# Etapa 2: blueprint

## 10. Código

### 10.1 SDK e `shared`

`packages/sdk/src/actions/auth/action.ts`:

```ts
/** Who may create an account on their own. Existing accounts sign in under any of them. */
export type SignUpAccessMode = "open" | "invite" | "closed";

export type SignUpAccess = { mode: SignUpAccessMode; waitlist: boolean };

// GET /auth/sign-up; timeout de 3000 ms, como sessionStanding()
async signUpAccess(): Promise<SignUpAccess>
```

`packages/shared/utils/helpers/signUpRefusal.ts`, no molde de `isPasswordCompromised` (`passwordRefusal.ts`):
`isSignUpRefused(error: unknown): boolean`, verdadeiro para os dois códigos da §5.

### 10.2 API: arquivos novos em `LIB`

Quatro arquivos porque cada um tem um limite de import: a subida e o `env:doctor` não podem carregar o Firestore, e as
rotas precisam da classe de erro sem trazer repositório.

```ts
// signup-access-mode.ts: puro, sem env nem firebase (como second-factor-key-format.ts)
const MODES = ["open", "invite", "closed"] as const;

export function readSignupAccessMode(raw: string | undefined): {
    mode: SignUpAccessMode;
    valid: boolean;
} {
    const value = raw?.trim().toLowerCase();
    if (!value) {
        return { mode: "open", valid: true };
    }
    const mode = MODES.find((known) => known === value);
    return mode ? { mode, valid: true } : { mode: "closed", valid: false };
}
```

```ts
// signup-refused-error.ts
export type SignupRefusalCode =
    | "AUTH_SIGN_UP_CLOSED"
    | "AUTH_SIGN_UP_INVITE_REQUIRED";

export class SignupRefusedError extends Error {
    readonly code: SignupRefusalCode;
}
```

```ts
// signup-access.ts
export const signupAccessMode = () =>
    readSignupAccessMode(env.SIGNUP_ACCESS_MODE).mode;

export async function signupRefusalFor(
    email: string | null | undefined
): Promise<SignupRefusalCode | null> {
    const mode = signupAccessMode();
    if (mode === "open") return null;
    if (mode === "closed") return "AUTH_SIGN_UP_CLOSED";
    return email && (await isInvited(email))
        ? null
        : "AUTH_SIGN_UP_INVITE_REQUIRED";
}
// isInvited: convite do admin primeiro; depois, com membros ligados, os de organização,
// aceitando se alguma organização estiver ativa (§3)
```

```ts
// refused-signup.ts: usado só depois de uma recusa
type FirebaseSession = { user: UserRecord; decoded: DecodedIdToken };

/** Login social: apaga a conta recém-criada ou, se ela fica, encerra a sessão. */
export async function discardRefusedSignup(session: FirebaseSession): Promise<void>

/** GET /auth/me: a conta fica, a sessão acaba. */
export async function endRefusedSession(uid: string, sessionKey: string | null): Promise<void>
```

`discardRefusedSignup`: se não for recém-criada (condições 2 e 3 da §4), `endRefusedSession`. Senão, relê
`findByReferenceId` e `hasArchivedProfile` (já existem, `REPO/user.repository.ts:55`, `:74`); achou perfil, retorna sem
fazer nada. Não achou, `deleteUser`; sucesso ou `auth/user-not-found` leva a `purgeAllByUid`; outro erro leva ao log e a
`endRefusedSession`. A chave sai de `sessionKeyFromClaims(session.decoded)` (`LIB/session-key.ts:13`). Falha ao gravar ou
apagar `session` é registrada e não muda a resposta.

### 10.3 API: arquivos alterados

```diff
 // LIB/user-merge.ts
-    const profile = await findOrCreateProfile(uid, options);
+    const profile = await findOrCreateProfile(userRecord, options);
 // em findOrCreateProfile, depois do bloco hasArchivedProfile
+    const refusal = await signupRefusalFor(userRecord.email);
+    if (refusal) {
+        throw new SignupRefusedError(refusal);
+    }
     return createDefaultUserProfile(
```

A chamada continua fora do `try` que envolve `getUser` (`:36-40`), para a recusa não virar `null`.

```diff
 // ROTAS/auth/sign-up/route.ts
+export const dynamic = "force-dynamic";
+
+export function GET() {
+    return Response.json({
+        data: { mode: signupAccessMode(), waitlist: isWaitlistEnabled() },
+    });
+}
 // no POST, entre o parse e refuseCompromisedPassword
+    const refusalCode = await signupRefusalFor(parsed.value.email);
+    if (refusalCode) {
+        return Response.json(
+            { error: { code: refusalCode } },
+            { status: HTTP_STATUS.FORBIDDEN }
+        );
+    }
```

| Arquivo | Ao receber `SignupRefusedError` (outro erro é relançado) |
|---------|---------------------------------------------------------|
| `ROTAS/auth/sign-in/provider/route.ts:67` | `await discardRefusedSignup(session)`, 403 com o código |
| `ROTAS/auth/sign-in/route.ts:46` | 403 com o código |
| `ROTAS/auth/me/route.ts:20` | `await endRefusedSession(actor.uid, await resolveRequestSessionKey(req))`, 401 de sempre |
| `ROTAS/users/[id]/route.ts:107` | segue para o 404 que já existe |

- `REPO/user-invitation.repository.ts`: `hasOpenByEmail(email, now): Promise<boolean>`.
- `REPO/organization-invitation.repository.ts`: `listOpenByEmail(email, now): Promise<OrganizationInvitationRecord[]>`.
- `apps/api/proxy.ts:152`: `["/auth/sign-up", ["POST"]]` e uma frase no comentário `:60-63`.
- `apps/api/instrumentation.ts`: `reportInvalidSignupAccessMode()`, no molde de `warnOnMalformedSecondFactorKey` (`:85-96`),
  chamada em `prepareServer`. Texto: `[auth] sign-up is CLOSED (SIGNUP_ACCESS_MODE is set but is not open, invite or closed).`

### 10.4 Variável

`SIGNUP_ACCESS_MODE`, só na `apps/api`. Valores `open`, `invite` e `closed`; vazia é `open`.

| Arquivo | Mudança |
|---------|---------|
| `apps/api/env.ts` | `z.string().optional()` e `process.env.SIGNUP_ACCESS_MODE \|\| undefined`. Sem `z.enum`, que derrubaria o build por erro de digitação |
| `apps/api/.env.example` | bloco comentado junto de `PWNED_PASSWORDS_ENABLED` (`:86`), com `""` |
| `scripts/env-doctor/rules.mjs:241-262` | nome na lista das variáveis só da API. `rules.test.mjs` falha sem isso |
| `scripts/env-doctor/codebase.mjs` | carregar `signup-access-mode.ts` |
| `scripts/env-doctor/diagnose.mjs:76` | entrada em `ignoredByRepo`: "use open, invite ou closed" |
| `scripts/env-doctor/features.mjs` | recurso "Cadastro restrito": desligado em `open`; em `invite`, incompleto sem `RESEND_TOKEN`, `RESEND_FROM` e `NEXT_PUBLIC_APP_URL`, porque sem elas ninguém convida; valor inválido, incompleto |
| `scripts/vercel-provision/variables.mjs:24-55` e `.env.example:79-87` | nome na lista de legíveis (não é segredo) e no modelo |

`turbo.json` não muda. O `pnpm kickoff` não pergunta sobre cadastro e fica fora.

### 10.5 `packages/auth` e app

`packages/auth/provider.tsx:564-579`: hoje `reportNewAccount` ignora qualquer falha. Passa a guardar o erro; se
`isSignUpRefused(erro)`, faz `setAccessToken(null)` e `logout()` e relança. No TanStack Query instalado (5.90.20), uma
exceção em `onSuccess` leva ao `onError` da mutação (`query-core/src/mutation.ts:246-296`), que já mostra o toast traduzido
(`:616-621`). `mutateAsync` rejeita, e a landing não conta o cadastro nem navega (`sign-up-form-client.tsx:126-135`). Demais
falhas e o limite de 3 s ficam iguais; atualize o comentário da prop (`:230-233`).

`apps/app/shared/lib/socialSignInApi.ts:49-53`: o evento de conta nova sai antes da troca com a API e contaria recusas. Mova
para logo depois da resposta da API e antes do `POST /api/auth/session`; se a API falhar por motivo que não seja
`isSignUpRefused`, avise também, como hoje. O comentário do trecho muda junto.

```
apps/app/lib/server/signUpAccess.ts                    novo: lê o modo; falha → { mode: "open", waitlist: false } + logEvent
PUB/sign-up/page.tsx                                   decide entre SignUpClosed e SignUpFormClient
PUB/sign-up/components/SignUpClosed.tsx                novo, Server Component: AuthCard, AuthActionLink e <a>
PUB/sign-up/components/SignUpFormClient.tsx            props inviteOnly e waitlistHref
```

`getServerApiClient` não serve: devolve `null` sem cookie (`apps/app/lib/server/apiServerClient.ts:20-22`). Crie um `Client`
próprio, com `project: "app"` e `context: "common"`.

### 10.6 Web

```
apps/web/shared/lib/signUpAccess.ts                    novo, no molde de planCatalog.ts:37-56
WEB/sign-up/page.tsx                                   async, force-dynamic; fechado → SignUpClosed
WEB/sign-up/components/sign-up-closed.tsx              novo, Server Component, mesmo cartão do formulário
WEB/sign-up/components/sign-up-form.tsx, …-client.tsx  props inviteOnly e waitlistHref
```

`force-dynamic` impede que o build chame a API e congele o modo na página.

### 10.7 Textos

`I18N/packages/shared/utils.ts`, em `apiErrors`, junto de `AUTH_SIGN_IN_PROVIDER_DISABLED` (`:214`, `:520`, `:841`):

| Código | pt-br | en | es |
|--------|-------|----|----|
| `AUTH_SIGN_UP_CLOSED` | O cadastro está fechado no momento. Se você já tem conta, entre com ela. | Sign-up is closed right now. If you already have an account, sign in with it. | El registro está cerrado por ahora. Si ya tienes una cuenta, inicia sesión con ella. |
| `AUTH_SIGN_UP_INVITE_REQUIRED` | O cadastro é só por convite. Use o e-mail que recebeu o convite ou, se já tem conta, entre com ela. | Sign-up is by invitation only. Use the email address that was invited or, if you already have an account, sign in with it. | El registro es solo por invitación. Usa el correo que recibió la invitación o, si ya tienes una cuenta, inicia sesión con ella. |

`I18N/apps/app/pages/signUp/index.ts` e `I18N/apps/web/pages/signUp/index.ts`, no objeto novo `access`:

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `inviteDescription` | O cadastro é só por convite. Use o e-mail que recebeu o convite. | Sign-up is by invitation only. Use the email address that was invited. | El registro es solo por invitación. Usa el correo que recibió la invitación. |
| `noInvitation` | Ainda não tem convite? | No invitation yet? | ¿Aún no tienes invitación? |
| `joinWaitlist` | Entrar na lista de espera | Join the waitlist | Unirme a la lista de espera |
| `closedTitle` | Cadastro fechado | Sign-up is closed | Registro cerrado |
| `closedDescription` | No momento não estamos criando contas novas. Se você já tem uma, é só entrar. | We are not creating new accounts right now. If you already have one, just sign in. | Por ahora no estamos creando cuentas nuevas. Si ya tienes una, solo inicia sesión. |
| `closedSignIn` | Entrar na minha conta | Sign in to my account | Entrar en mi cuenta |

### 10.8 Documentação

- **`docs/FORKING.md`**: linha na tabela "Produto" (`:1006`), subseção "Restringir quem cria conta" depois de "Ligar a lista de
  espera" (`:1155`) e ajuste da frase de `:1161`. O roteiro diz: a lista não fecha o cadastro, use as duas juntas no
  pré-lançamento; no modo com convite todo dono de organização pode trazer gente; com membros desligados só o admin convida;
  sem Resend ninguém convida; para abrir, esvazie a variável e refaça o deploy da API.
- **`docs/SECURITY.md`**: regra, ordem e critério de exclusão em "Autenticação"; `:317`, só o `POST` de `/auth/sign-up` conta.
- **`docs/PRE-PRODUCTION.md`**: item 32, "Cadastro restrito, só se o fork liga", e declaração do que a chave pública ainda
  permite: a conta nasce no Firebase, sem perfil e sem acesso. Desligar o cadastro pelo cliente exige o upgrade para Identity
  Platform (já descrito em `:1947-1953`) e só combina com o modo fechado. ⚠️ Não verificado: se essa opção também bloqueia o
  primeiro login social do convidado e o `identitySignUp` que o admin usa sem e-mail (`ROTAS/users/route.ts:96`). Escreva
  como hipótese a testar.
- **`docs/AUTH-SSO.md`**: uma frase sobre a sessão encerrada na recusa, perto de `:72`.

## 11. Ordem de commits

1. `feat(sdk): read the sign-up access mode`
2. `feat(shared): detect a refused sign-up`
3. `feat(api): add the sign-up access mode variable` (modo, `env.ts`, `.env.example`, aviso na subida)
4. `chore: classify SIGNUP_ACCESS_MODE in the env tooling` (`scripts/`)
5. `feat(api): look up open invitations by email`
6. `feat(api): enforce the sign-up access mode` (regra, erro, `user-merge`, rotas, limpeza)
7. `feat(api): expose the sign-up access mode` (`GET` e `proxy.ts`)
8. `feat(internationalization): add the sign-up access texts`. Vem antes dos front-ends, que não compilam sem as chaves
9. `feat(auth): surface a refused sign-up to the landing`
10. `feat(app): show the sign-up access mode`
11. `fix(app): stop counting refused social sign-ups`
12. `feat(web): show the sign-up access mode`
13. `docs: document the sign-up access mode`
14. `docs(features): signup-access-mode`

Os testes acompanham o commit do que cobrem.

## 12. Infraestrutura

- `SIGNUP_ACCESS_MODE` no projeto da `api` na Vercel, só no fork que quer restringir, seguido de deploy.
- Modo com convite: Resend e `NEXT_PUBLIC_APP_URL` na `api`, sem os quais nenhum convite sai.
- `ARCJET_KEY` na `api`, para limitar a varredura de e-mails convidados.
- Opcional, no modo fechado: desligar o cadastro pelo cliente no Firebase, com Identity Platform (§10.8).

## 13. Decisões

| # | Decisão | Alternativa descartada | Regra | Produto ou visível |
|---|---------|------------------------|-------|--------------------|
| 1 | Valor inválido fecha o cadastro, avisa na subida, e a API segue | Não subir em produção: derrubaria clientes ativos por erro de digitação. Tratar como aberto: exporia o beta | repo_pattern | sim |
| 2 | Variável `SIGNUP_ACCESS_MODE`, só na API, vazia = aberto | Cópia `NEXT_PUBLIC_*` nos fronts, que poderia divergir | repo_pattern | não |
| 3 | Convite do admin também vale no modo com convite | Só o de organização | spec | sim |
| 4 | Convite de organização exige membros ligados e organização ativa | Aceitar qualquer documento aberto | repo_pattern | não |
| 5 | Basta o e-mail, sem token e sem e-mail confirmado; conta criada pela chave pública segue a mesma regra | Exigir o token ou `emailVerified` | spec | sim |
| 6 | Só a rota de login social apaga conta | Apagar também em `/auth/me`: mais risco, e a corrida trocaria a mensagem de recusa por outra | least_impact | não |
| 7 | "Acabou de nascer" = só provedor social, criada há até 300 s, sem perfil em duas leituras | Confiar no `isNewUser` do cliente | least_impact | não |
| 8 | Conta recusada que fica não é desativada; só a sessão acaba | Desativar, como no arquivamento, o que impediria convidá-la depois | least_impact | não |
| 9 | Dois códigos com 403; `/auth/me` continua 401 | Um código só; ou 401, que encerra a sessão no SDK | repo_pattern | sim |
| 10 | Trava antes da senha vazada e de "e-mail já existe" | Checar depois, gastando consulta externa e revelando contas | least_impact | não |
| 11 | Modo lido no servidor do front; falha mostra o formulário | Consulta no navegador, que faria a tela piscar; ou mostrar fechado quando a API cai | least_impact | sim |
| 12 | `/sign-up` da web deixa de ser estática | Revalidação por tempo, com a página desatualizada depois do deploy | least_impact | não |
| 13 | No modo com convite o formulário fica, com a explicação | Esconder o formulário de quem não veio do link | spec | sim |
| 14 | Lista de espera por link para o formulário da landing | Segundo formulário dentro do cadastro | least_impact | sim |
| 15 | Header, botões de plano e "Criar conta" do login não mudam | Esconder nos modos restritos, o que impediria a compra por quem já tem conta | least_impact | sim |
| 16 | Convidado de organização sem conta, no modo fechado, vê "Cadastro fechado" | Deixar o convite furar o modo fechado | spec | sim |
| 17 | Recusa não conta como cadastro na medição | Manter o evento antes da resposta da API | least_impact | não |
| 18 | Conta antiga sem perfil, com senha, termina no login com a mensagem genérica de sessão encerrada | Mensagem própria, que exigiria mudar o contrato de sessão nos dois fronts | least_impact | sim |
| 19 | Sem E2E novo | Segunda pilha só para os modos restritos | policy | não |

Referências não lidas: as duas páginas públicas citadas na spec (Clerk e Supabase) não foram reabertas. A documentação do
Firebase sobre desligar o cadastro pelo cliente não pôde ser consultada nesta sessão.

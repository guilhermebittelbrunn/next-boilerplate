---
id: social-sign-in-providers
title: Login com GitHub e Microsoft, ligados por configuração
status: done
value: médio
effort: M
audience: produto
area: [apps/app, apps/api, packages/auth, packages/sdk, packages/internationalization]
mode: ambos
depends_on: [linked-sign-in-methods]
contends_on: [packages/auth/client.ts, apps/api/(shared)/lib/firebase-identity-toolkit.ts, "apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx", "apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx"]
feature: social-sign-in-providers
updated: 2026-11-28
---

# Login com GitHub e Microsoft, ligados por configuração

> **Resumo**
> - **O quê:** login com GitHub e Microsoft, cada um ligado por configuração, ao lado do Google.
> - **Por quê:** MVP para desenvolvedores espera GitHub; MVP vendido a empresas espera conta Microsoft.
> - **Status:** `done` em 2026-11-28, fechada na branch `feat/cycle-remaining-specs` e mergeada em `main` pela PR #82 (`ce3f847`, 2026-11-29). Estava `deferred` desde 2026-10-16 e saiu do adiamento por pedido direto do usuário na rodada de 2026-11-28 · valor médio · esforço M · produto
> - **Próximo passo:** nenhum na spec. Antes de ligar GitHub ou Microsoft num fork, siga o item 20 do [`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md) e confira em projeto real o caso do e-mail já usado por outro método. A conferência está no fim deste arquivo

> **`deferred` em 2026-10-16 — motivo.** Depende de [`linked-sign-in-methods`](../../features/linked-sign-in-methods/spec.md), aprovada
> no mesmo dia e ainda não entregue, e nenhum fork pediu GitHub ou Microsoft. Volta para a fila quando a dependência
> for entregue e um fork pedir o provedor.
>
> **Atualização de 2026-10-19 (`/spec --sync`, pós-PR #48):** a dependência foi entregue e arquivada em
> [`docs/features/linked-sign-in-methods/spec.md`](../../features/linked-sign-in-methods/spec.md). Metade do
> motivo do adiamento caiu; a outra metade (nenhum fork pediu GitHub ou Microsoft) continua. O status segue
> `deferred` até você decidir. Duas coisas da entrega encurtam o corte desta spec: o `DELETE
> /account/sign-in-methods/[id]` aceita qualquer provedor que a conta liste (`[id]/route.ts:64-70`; era `:36-42` até
> a PR #51, que acrescentou a nova tentativa de devolução do e-mail), e a lista da
> aba Segurança já mostra um provedor desconhecido com o id cru (`AccountSignInMethodsPanel.tsx:84-90`). Falta o
> botão de vincular, que hoje só existe para o Google (`:202-215`; as duas âncoras eram `:85-91` e `:210-223` até a
> PR #62, que pôs o painel num `SettingsSection`).

## Problema

O único login social do core é o Google. Um MVP para desenvolvedores perde gente que espera "Entrar com GitHub"; um
MVP vendido a empresas perde quem usa conta Microsoft no trabalho. Hoje, acrescentar um provedor significa abrir o
fluxo do Google e duplicá-lo do cliente até a API, e o fork bate no problema que o Google sozinho não mostra: a
mesma pessoa chegando por dois provedores com o mesmo e-mail.

## O que já existe no repo

- `packages/auth/client.ts:234-238` (era `:171-176` até a PR #81, `:169-174` até a PR #73, `:152-157` até a PR #56, que acrescentou `signInWithEmailLinkCode` acima, e
  `:150-155` até a PR #48) — `signInWithGoogle` abre o popup com `GoogleAuthProvider`; não há outro provedor no
  repositório (grep por `GithubAuthProvider`, `OAuthProvider` e `microsoft` vazio fora de testes, reconferido em
  2026-10-22). Desde a PR #48, `linkGoogle` e `reauthenticateWithGoogle` (`:187`, `:195`; eram `:170`, `:178` até a
  PR #56) também usam só o Google.
- `packages/auth/provider.tsx:444`, `:451`, `:454-457` (eram `:399`, `:406` e `:409-412` até a PR #81, e `:371`, `:378` e `:381-384` até a PR #74) — desde a PR #56 o `AuthProvider` tem três mutations de login
  (senha, Google e link por e-mail), todas terminando no mesmo `onAuthSuccess` (`:353-365`). As âncoras são as de
  `main` desde a PR #60 (eram `:376`, `:383`, `:386-389` e `:353-370`). Um provedor novo entra como a quarta, no
  mesmo molde.
- `apps/app/shared/lib/googleSignInApi.ts:27-96` (era `:27-97` até a PR #74, `:23-84` até a PR #73, que acrescentou o aviso de conta nova, `:22-83` até a PR #64, `:21-79` até a PR #60, que traduziu o erro da sessão, e `:17-36` até a PR #50, que separou a troca pela sessão da API e desloga o popup quando a API recusa) — o fluxo da app: popup do Google, ID token do Google, ação
  `authApi.signInWithGoogle` do SDK, sessão devolvida pela API.
- `apps/api/(shared)/lib/firebase-identity-toolkit.ts:200-215` — a API conclui o login no Identity Toolkit com
  `providerId=google.com` fixo.
- `apps/api/app/(routes)/auth/sign-in/google/route.ts:17-65` (era `:16-64` até a PR #64, `:10-40` até a PR #51 e `:9-30` até a PR #50) —
  desde a PR #51 a rota valida o corpo com `parseRequestJson` e `parseGoogleSignIn` (`:18-26`, era `:17-25` até a PR #64; o schema é
  `googleSignInSchema`, `(shared)/validation/auth.schema.ts:47-53`, era `:45-51` até a PR #81 e `:40-46` até a PR #56, com `requestUri`
  restrito a `http` e `https`) e
  responde a recusa do provedor com `{ error: { code } }`, `400 AUTH_INVALID_CREDENTIALS` ou
  `429 USERS_AUTH_RATE_LIMITED` (`:33-45`). Antes ela lia o corpo sem validação e devolvia a mensagem crua do
  provedor em 401. A parte "a rota do Google entra no mesmo contrato" do impacto na `apps/api` já está paga; falta
  generalizar a rota para outros provedores.
- `apps/app/.../sign-in/components/SignInForm.tsx:154-165` (era `:157-167` até a PR #81, `:197-207` até a PR #74, `:189-199` até a PR #73, `:188-198` até a PR #60, que acrescentou o `noValidate`; remedida em 2026-10-22: a PR #56 acrescentou duas linhas
  acima, e a âncora anterior, `:187-197`, já estava uma linha adiantada) e `sign-up/components/SignUpFormClient.tsx` —
  um botão do Google em cada tela. Desde a PR #56 o login também tem o link "Receber link de acesso por e-mail"
  (`:166-174`, remedida em 2026-11-28 depois da PR #81, que tirou a escrita do `Authorization`; era `:178-187` desde 2026-11-24, depois da PR #74; a âncora anterior, `:210-219`, já apontava para o link de senha esquecida, oito linhas acima do bloco certo), condicionado à disponibilidade que a API informa.
- `apps/api/proxy.ts:79-103` — `/auth/sign-in/google` está no orçamento estrito de rate limit (`:82`; era `:74-96` e `:77` até a PR #81, que pôs as duas rotas do código de confirmação na lista; era `:70-92` e `:73` até a PR #74; era `:60-78` e `:63` até a PR #64, que criou o orçamento padrão; a lista era `:55-70`, com a rota em
  `:58`, até a PR #57, que acrescentou um parágrafo de comentário acima e três rotas de convite ao fim, `:53-67` até a PR #56,
  que acrescentou `/auth/sign-in/email-link/request`, `:49-62` até a PR #49 e `:45-58` até a PR #47).
- `docs/FORKING.md:227` (era `:196` até a PR #75, `:195` até a PR #71, `:193` até a PR #65 e `:175` até a PR #63) — o roteiro do fork descreve "e-mail/senha e Google".
- **Lacuna:** não há forma de ligar outro provedor sem escrever um fluxo novo inteiro.

## Evidência de mercado

- Nota: [`research/saas-starter-feature-benchmark.md`](../../../specs/reference/research/saas-starter-feature-benchmark.md), adendo de
  2026-10-16, seção "Provedores sociais além do Google".
- Prevalência: **5 de 10** starters oferecem pelo menos um provedor além do Google (Makerkit, Supastarter, Open
  SaaS, Saas UI e o starter arquivado da Vercel, este só com GitHub). ShipFast tem só o Google; Nextacular, só
  e-mail.
- Provedor: o Firebase oferece GitHub e Microsoft no plano gratuito. O emulador só aceita `signInWithCredential`
  para provedores com ID token JWT (Google, Apple e outros); o GitHub devolve access token, que o emulador não
  aceita por esse caminho.
- Fontes: <https://makerkit.dev/nextjs-saas-starter-kit> · <https://supastarter.dev/docs/nextjs/authentication/overview> ·
  <https://wasp.sh/docs/auth/overview> · <https://firebase.google.com/docs/emulator-suite/connect_auth> (lidas em
  2026-10-16).

## Proposta — corte de MVP

- [x] O fork liga GitHub e Microsoft, cada um por configuração própria. Provedor ligado ganha botão no login e no
      cadastro da app, com texto nos três idiomas; provedor desligado não tem botão e a API recusa o login por ele.
- [x] Entrar por um provedor cria a conta, com perfil e onboarding, ou entra na existente, com a mesma sessão dos
      outros métodos.
- [x] Se o e-mail já pertence a uma conta de outro método, a tela explica com código traduzido e orienta a entrar
      pelo método existente e vincular o provedor na aba Segurança. Nenhuma conta duplicada nasce desse caso.
- [x] A lista de métodos de login de [`linked-sign-in-methods`](../../features/linked-sign-in-methods/spec.md) mostra os provedores
      novos e permite vinculá-los e desvinculá-los.
- [x] O fluxo do Google passa a ser um caso do mesmo mecanismo, sem mudar o que o usuário vê.

### Fora do corte

- **Apple**: exige inscrição no programa de desenvolvedor da Apple, com custo não confirmado nesta rodada; entra
  quando um fork pedir.
- **Facebook e X**: devolvem access token, que o emulador não aceita por credencial; sem prova automatizada.
- **SAML e OIDC empresarial**: a lacuna "SSO enterprise · SCIM" segue descartada.
- **Botões na landing**: o login da `apps/web` tem achados abertos (não redireciona depois de entrar); fica para
  depois deles. *(Nota de 2026-10-22: o redirecionamento foi corrigido pela PR #55, `web-auth-forms`. Seguem abertos
  na landing o link de "esqueci a senha" e os dois `AuthProvider` aninhados, que dobram o `POST /api/auth/session`
  de cada login social; o segundo pesa para quem acrescentar botões ali.)*

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | A ação de login social passa a nomear o provedor. |
| `apps/api` | A conclusão no Identity Toolkit aceita os provedores ligados, com validação na borda e `error.code`; a rota do Google entra no mesmo contrato. |
| `apps/app` | Botões por provedor ligado no login e no cadastro. |
| `apps/web` | N/A no corte. |
| `packages/*` | `auth`: provedores no cliente. i18n: nomes de botão e `apiErrors` nos três idiomas. |
| Infra/env | Uma configuração por provedor; o app OAuth de cada provedor é registrado pelo fork no GitHub e no Azure e cadastrado no console do Firebase, passo novo do `docs/FORKING.md`. |

## Riscos e trade-offs

- **Prova automatizada.** Pelo que a doc do emulador diz, o caminho atual (token do provedor enviado à API) não
  funciona com o access token do GitHub sob o emulador. O `/analyze` precisa escolher um caminho que o `/test`
  consiga provar, ou declarar o 🔒.
- **Mesmo e-mail, provedores diferentes.** Com "uma conta por e-mail" no Firebase, o segundo provedor falha com
  `account-exists-with-different-credential`; sem essa opção, nascem duas contas. A spec depende de
  `linked-sign-in-methods` por isso.
- **E-mail não verificado.** Se o provedor devolver o e-mail como não verificado, o perfil precisa respeitar o
  `emailVerified` que vier, e o banner de e-mail não verificado continua valendo. Como cada provedor trata isso não
  foi conferido nesta rodada.
- **Passo manual por fork.** Cada provedor ligado é um app OAuth a registrar e manter (segredo, URL de retorno).
  Desligado por padrão, o fork que não usa não paga nada.

## Sinais de pronto

- Com o GitHub ligado e o emulador, um usuário novo entra pelo GitHub, passa pelo onboarding e chega ao painel
  (ou o critério fica 🔒 com o motivo, se o emulador não cobrir o caminho escolhido).
- Um usuário do seed com senha tenta o GitHub com o mesmo e-mail e recebe a orientação traduzida, sem conta nova.
- Com os provedores desligados, as telas de login e cadastro ficam como hoje.
- O login pelo Google continua funcionando sem mudança visível.

## Perguntas em aberto

- Quais provedores entram no corte? — **recomendação:** GitHub e Microsoft, que cobrem o público de desenvolvedor e
  o corporativo sem custo de conta.

## Conferência da entrega

Conferida em 2026-11-28 no working tree da branch `feat/cycle-remaining-specs`, depois do `/test`. PR: #82, mergeada em `main` em 2026-11-29 (`ce3f847`), conferida pelo `/spec --sync` do mesmo dia. Os seis checks da PR passaram; a execução de CI no SHA de merge reprovou no `verify` por um erro não tratado do Vitest atribuído a `apps/app/__tests__/secondFactorChallenge.test.tsx` (1614 de 1614 testes passaram), registrado como achado no `specs/reference/AUDIT.md`. Artefatos da feature: [`analyze/plan.md`](analyze/plan.md), [`develop/handoff.md`](develop/handoff.md),
[`review/review.md`](review/review.md), [`test/criterios-aceite.md`](test/criterios-aceite.md) e
[`test/report.md`](test/report.md).

Esta spec estava `deferred` e saiu do adiamento por pedido direto do usuário na rodada de 2026-11-28, que mandou
levar todas as specs restantes pelo pipeline. Nenhum fork pediu GitHub ou Microsoft até aqui; a entrega fica
desligada por padrão.

### Corte de MVP

| Item | Situação | Evidência |
|------|----------|-----------|
| GitHub e Microsoft ligados por configuração própria; botão só para provedor ligado, nos três idiomas; a API recusa o provedor desligado | implementado | `apps/api/env.ts:33-34`, `:63-65` (`GITHUB_SIGN_IN_ENABLED`, `MICROSOFT_SIGN_IN_ENABLED`); `apps/api/(shared)/lib/social-sign-in.ts:10-24` (só `"true"` liga, Google sempre ligado); `GET` de disponibilidade em `apps/api/app/(routes)/auth/sign-in/provider/route.ts:22-24` e recusa `404 AUTH_SIGN_IN_PROVIDER_DISABLED` em `:51-56`; `apps/app/shared/hooks/useSignInProviders.ts:16`, `:31`; `apps/app/app/[locale]/(unauthenticated)/components/SocialSignInButtons.tsx:37-53`, usado em `sign-in/components/SignInForm.tsx:158` e `sign-up/components/SignUpFormClient.tsx:177`; textos em `packages/internationalization/translations/apps/app/pages/signIn/index.ts:22-23` (e o mesmo em `signUp/index.ts`), `apiErrors` em `translations/packages/shared/utils.ts:133`, `:334`, `:546` |
| Entrar por um provedor cria a conta (perfil e onboarding) ou entra na existente, com a mesma sessão | implementado | `packages/auth/client.ts:240-253` (`createFederatedProvider` e `signInWithProvider`); `apps/app/shared/lib/socialSignInApi.ts:27-64` (popup, ID token do Firebase, `authApi.signInWithProvider`, sessão); `packages/sdk/src/actions/auth/action.ts:146-167`; rota em `provider/route.ts:34-68`, no orçamento estrito de rate limit (`apps/api/proxy.ts:82`, `:109`) |
| E-mail de outra conta: código traduzido, orientação para entrar pelo método existente e vincular na aba Segurança, sem conta duplicada | implementado, com prova parcial | `auth/account-exists-with-different-credential` traduzido em `packages/internationalization/translations/packages/auth/index.ts:33-34`, `:78`, `:126`, exibido pelo `handleClientError` do `onError` em `SignInForm.tsx:63-64`; "uma conta por e-mail" no console é passo do `docs/PRE-PRODUCTION.md:852-882` (item 20). No emulador o caso não reproduz pela UI; pela REST o emulador responde `needConfirmation: true` e nenhuma conta duplicada nasceu (🔒) |
| A aba Segurança mostra os provedores novos e permite vincular e desvincular | implementado | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSignInMethodsPanel.tsx:47`, `:54-57` (provedores ligados entram na lista), `:208` (vincular); `packages/auth/client.ts:272-273` (`linkProvider`) |
| O Google passa a ser um caso do mesmo mecanismo, sem mudança visível | implementado | `packages/auth/client.ts:255` (`signInWithGoogle` delega a `signInWithProvider`); o `/test` mediu `POST /auth/sign-in/provider` 200 no login do Google e nenhuma chamada a `/auth/sign-in/google` |

### Resultado do `/test`

15 critérios aprovados, 0 reprovados e 4 não verificados (🔒): o caso de e-mail já usado por outro método pela UI, que
o emulador não reproduz; o CSP nos domínios reais; o login com apps OAuth reais do GitHub e do Azure; e uma falha
intermitente de `api#test` que não se repetiu em três rodadas com `--force`. O claim `sign_in_provider` com
`github.com` e `microsoft.com` foi medido no emulador, com resposta 200 da rota. `pnpm test` da raiz passou com as 15
tasks.

A entrega fecha em modo degradado: com as duas variáveis vazias, o login e o cadastro mostram só o Google, como
antes. Ligar um provedor exige a variável na `apps/api` e o provedor ligado no console do Firebase.

### Decisões e deriva

- **Prova que a API recebe.** A spec dizia que a conclusão no Identity Toolkit passaria a aceitar os provedores
  ligados. O `/analyze` trocou o caminho: a app envia o ID token do Firebase que o popup já produziu, e a API lê os
  claims `firebase.sign_in_provider` e `auth_time` assinados pelo Firebase. O `signInWithIdp` saiu da API. É deriva
  em que a spec estava errada: ela mesma deixava a escolha para o `/analyze`, e o caminho antigo não funcionava com o
  access token do GitHub no emulador.
- **Rota trocada.** `POST /auth/sign-in/google` foi removida e substituída por `POST /auth/sign-in/provider` (com
  `GET` para a disponibilidade). Um fork que chame a rota antiga direto precisa trocar para a nova.
- **A variável não é barreira de acesso.** Com o GitHub desligado na `apps/api`, o botão some e esta rota recusa o
  login, mas um token do GitHub ainda abre sessão por `POST /api/auth/session` se o provedor estiver ligado no
  console. O `/test` mediu isso (200 com cookie). O bloqueio real é desligar o provedor no console do Firebase, e a
  documentação do repo diz isso. Diante do item "a API recusa o login por ele", é deriva em que a implementação
  ficou mais estreita que a spec; fica registrado para quem ligar um provedor e quiser desligá-lo depois.
- **Capacidade extra.** Definir senha passou a aceitar a reautenticação por qualquer provedor social vinculado
  (`apps/api/app/(routes)/account/password/set/route.ts:63-66`, `apps/api/(shared)/lib/recent-social-sign-in.ts`), e
  os textos que diziam "Google" ganharam `{provider}`. Sem isso, uma conta criada só pelo GitHub não conseguia definir
  senha.
- **Fora do corte, como a spec pedia.** O Google não ganhou chave para desligar; a Microsoft aceita contas pessoais e
  de trabalho, sem tenant fixo; a landing continua só com o Google.

### Pendências de infra

Item 20 do [`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), "Login com GitHub e Microsoft — só se o fork liga": app
OAuth no GitHub e no Azure (o segredo do Azure expira), provedor ligado no console do Firebase, "uma conta por
e-mail" mantida e a variável na `apps/api` de cada ambiente. Na primeira validação em projeto real, confira o caso do
e-mail já usado por outro método: o emulador aplica a regra de provedor confiável a qualquer IdP e não mostra o
`account-exists-with-different-credential` que o Firebase real deve devolver.

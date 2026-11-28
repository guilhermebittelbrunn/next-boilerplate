# Plano: higiene da sessão no login (`auth-session-hygiene`)

Tarefa direta, sem spec. Junta os itens 5, 6 e 7 da fila autônoma de `specs/reference/AUDIT.md` (`:415-417`):

| # | slug de origem | achado de origem | tam. |
|---|----------------|------------------|------|
| 1 | `auth-header-after-refused-session` | 🟢 de [Achados da PR #74](../../../../specs/reference/AUDIT.md#-achados-da-pr-74-2026-11-24) (`AUDIT.md:2017`) | P |
| 2 | `session-post-dedupe` | 🟢 de [Achados da tarefa `web-auth-forms`](../../../../specs/reference/AUDIT.md#-achados-da-tarefa-web-auth-forms-pr-55) (`AUDIT.md:1623`) | M |
| 3 | `remove-unused-merged-user-from-id-token` | 🟢 da auditoria pós-PR #50 (`AUDIT.md:1497`) | P |

Os três mexem no login e nenhum muda contrato, rota, Firestore ou cópia. Saem juntos porque o `/test` mede os dois
primeiros no mesmo roteiro (login com sessão aceita e com sessão recusada) e o terceiro custa um commit.

Antes de planejar o item 2, li os artefatos de `docs/features/app-auth-refused-session-reload-loop/`. Eles mostram que
a contagem do backlog está desatualizada: o `/test` da rodada 2 mediu **dois** `POST /api/auth/session` por login na
app, não três (`test/report.md:282-303`). O terceiro era o do `useSignedInRedirect`, que a PR #74 parou de disparar
durante um login (`apps/app/shared/hooks/useSignedInRedirect.ts:44`).

---

## Etapa 1: análise

### 1. Contexto

**Resumo.** Depois de uma sessão recusada o `apiClient` fica com o `Authorization` de quem não entrou; um login grava o
cookie de sessão duas vezes; e uma função da API sem chamador segue mantida com teste próprio.

**Objetivos.**

1. Nenhum `Authorization` sobra no `apiClient` quando a sessão é recusada, na app e na landing.
2. Um `POST /api/auth/session` por login nos fluxos que passam pelas mutações do `AuthProvider`: senha, link por e-mail,
   cadastro por senha (app e landing) e Google da landing. Sem quebrar a renovação de sessão, o laço de sessão recusada
   já corrigido, a impersonação nem o SSO entre apps.
3. `getMergedUserFromIdToken` sai do código e do teste, e o `getMergedUserByUid` mantém a cobertura que tem hoje.

**Fora de escopo** (cada um registrado em "Perguntas em aberto" ou em "Achados para o backlog"):

- O Google da **app**, que continua com dois `POST`: um do helper `signInWithGoogleViaApi` com o token emitido pela API
  (`apps/app/shared/lib/googleSignInApi.ts:84-90`) e outro do observador do provider com o token do cliente. Os tokens
  são diferentes e o helper não passa pelo provider. Ver Q2.
- A visita com sessão Firebase persistida e sem cookie na tela de login da app (caso F4 do laço): o provider e o
  `useSignedInRedirect` gravam cada um (`useSignedInRedirect.ts:10-18`). Não é login, e juntar os dois exigiria expor a
  gravação no contexto do provider. Ver Q5.
- Os formulários de cadastro (`SignUpFormClient.tsx:93-96` na app, `sign-up-form-client.tsx:40-51` na landing) também
  escrevem o `Authorization` depois do login, mas precisam dele para pedir o e-mail de verificação logo em seguida.
  Ver Q1.
- `postLoginNavigation.ts:66` e `googleSignInApi.ts:96` escrevem o header na app fora do `AuthRequestPanelProvider`.
  Os dois só rodam depois de o cookie ser aceito e antes de uma carga completa, que recria o `apiClient`. Não é o
  defeito desta tarefa.

**Corte de MVP.** As três correções no menor raio: o item 1 apaga duas escritas e muda um efeito; o item 2 muda uma
função dentro do provider, sem mexer no contrato `AuthContextType`; o item 3 apaga código.

**Apps impactados.** `packages/auth` (provider), `apps/app` (formulário de login), `apps/web` (formulário de login e
`clientLayout.tsx`), `apps/api` (lib e teste). Sem `packages/sdk`, sem `packages/internationalization`.

**Área do painel.** Telas não autenticadas (login). Sem guard novo.

**Modo de produto.** Indiferente: o login é o mesmo em `subscription` e `simple`.

**Assinatura/plano.** Não depende.

**Env, dependência, serviço.** Nenhum.

**Genérico ou específico.** Genérico. O provider é pacote de integração (`auth`), que a regra mestra permite.

### 1.1 Fontes

- `specs/reference/AUDIT.md:415-417` (a fila), `:1497`, `:1623`, `:2017`.
- `docs/features/app-auth-refused-session-reload-loop/` inteiro: `analyze/plan.md`, `develop/handoff.md`,
  `review/review.md` (rodada 2, `:140-170`) e `test/report.md` (instrumento em `:88-106`, medições em `:269-303`).
- `apps/app/CLAUDE.md`, seção "Autenticação / admin / contexto de painel": o `AuthRequestPanelProvider` é o único dono
  dos headers de auth do `apiClient`.

Nenhuma referência ficou sem leitura.

### 1.2 Item 1: o `Authorization` depois da sessão recusada

**Confirmado no código.**

- App, `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx:86-92`: `handleSuccessSignIn` lê o
  token da credencial e chama `apiClient.setAuthorizationHeader`. É passado como `onSuccess` do `mutate` (`:118-123`).
- Landing, `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx:52-58`, o mesmo, no `mutate` da senha
  (`:96-99`) e no do Google (`:150-159`).

**Por que o header fica.** O `onSuccess` do `mutate` roda depois do `onSuccess` da mutação. O da mutação é
`onAuthSuccess` (`packages/auth/provider.tsx:377-393`), que retorna cedo quando `establishSession` falha
(`:379-384`) e já deslogou o Firebase (`:372`). A mutação terminou em sucesso (o `signIn` do Firebase resolveu), então o
callback do formulário roda e grava o token de quem acabou de sair.

**App.** O `AuthRequestPanelProvider` só mexe no `Authorization` no efeito de `apps/app/shared/providers/AuthRequestPanelContext.tsx:136-153`.
Na tela de login o servidor não tem sessão (`actorUid === null`) e o efeito remove o header (`:137-141`) cada vez que o
`accessToken` muda. A escrita do formulário vem **depois** da última mudança de `accessToken` (o `setAccessToken(null)`
de `provider.tsx:369`) e fica. A escrita também contraria a regra de dono único do `apps/app/CLAUDE.md`.

No caminho feliz da app a escrita não serve para nada: o provider navega por carga completa
(`postLoginNavigation="full-page"`, `provider.tsx:388-390`), o que recria o `apiClient`, e o destino é resolvido por
`applyAccountPreferences`, que escreve o próprio header antes do `GET /auth/me` (`apps/app/shared/lib/postLoginNavigation.ts:66`).
Correção: apagar `handleSuccessSignIn`, o segundo argumento do `mutate` e os imports `UserCredential` (`:19`) e
`apiClient` (`:29`), que ficam sem uso.

**Landing.** Apagar a escrita do formulário não basta. `apps/web/app/[locale]/clientLayout.tsx:14-22` também grava o
header quando `user` aparece e nunca o remove. No login recusado o Firebase entra antes da recusa, o `user` aparece por
um instante e o `ClientLayout` grava o token; depois o provider desloga, `user` volta a `null` e o header fica.

Correção na raiz: o `ClientLayout` passa a seguir o `accessToken` do provider, que é `null` sempre que a sessão foi
recusada (`provider.tsx:306`, `:369`) ou encerrada (`:266`). Com token, grava; sem token, remove. O formulário deixa de
escrever. No caminho feliz da landing o `accessToken` é o token aceito, então o header continua presente nas chamadas
seguintes (o login da landing navega por `router.push`, sem recriar o `apiClient`).

Efeito colateral bom, que o `/test` não precisa provar: hoje o efeito depende de `user`, e o Firebase reusa o mesmo
objeto `User` quando o token renova, então o header da landing não acompanha a renovação de hora em hora. O
`accessToken` muda a cada renovação (`provider.tsx:296`).

O botão "Sair" da landing segue removendo o header por conta própria
(`apps/web/app/[locale]/components/header/index.tsx:131`). Fica redundante e inofensivo; mudança mínima, não mexo.

### 1.3 Item 2: os `POST /api/auth/session` duplicados

**Quem grava hoje, por fluxo.** Medido pelo `/test` de `app-auth-refused-session-reload-loop`, rodada 2
(`test/report.md:282-303`), e conferido no código:

| fluxo | gravações | quem |
|-------|-----------|------|
| app, senha | 2 | `onAuthSuccess` → `establishSession` (`provider.tsx:366`) e o observador → `applySignedInUser` com a renovação respondendo `AUTH_NO_SESSION` (`:297-299`) |
| app, link por e-mail | 2 | os mesmos dois |
| app, cadastro por senha | 2 | os mesmos dois (o cadastro chama `signIn.mutate`, `SignUpFormClient.tsx:109`) |
| app, Google | 2 | o helper (`googleSignInApi.ts:84-90`) e o observador |
| landing, senha | 2 | `onAuthSuccess` e o observador |
| landing, Google | 2 | `onAuthSuccess` e o observador (a landing usa a mutação do provider) |

O `useSignedInRedirect` não grava durante um login: ele para quando há mutação em andamento (`useSignedInRedirect.ts:44`).

**A corrida.** O Firebase avisa o observador quando o login resolve. O observador pede a renovação
(`POST /api/auth/session/refresh`), que responde `401 AUTH_NO_SESSION` porque o cookie ainda não existe
(`packages/auth/session-routes.ts:140-142`), e então grava (`provider.tsx:298-299`). Em paralelo, `onAuthSuccess`
grava pelo seu lado (`:366`). Os dois usam o mesmo ID token: `credential.user` e o `User` do observador são o mesmo
objeto, e `getIdToken()` devolve o token em cache.

O relatório também mediu o efeito colateral dessa corrida: quando só uma das duas gravações falha, a pessoa fica no
formulário com o alerta `notEstablished` e um cookie válido (`test/report.md:308-310`). O `/review` aceitou isso.

**Alternativas avaliadas.**

| alternativa | resolve | risco |
|-------------|---------|-------|
| (a) **Uma gravação por ID token dentro do provider**: as duas chamadas compartilham a mesma promessa quando o token é o mesmo | senha, link, cadastro e Google da landing, sem depender de quem chega primeiro | pequeno; fica restrito a `syncSessionCookie` e aos pontos que zeram o registro |
| (b) O observador não grava enquanto houver mutação no `QueryClient`, a convenção do `useSignedInRedirect` | todos os fluxos, inclusive o Google da app | qualquer mutação alheia em andamento (no painel, durante uma renovação) suprime a recuperação de cookie perdido; e a renovação que volta depois de a mutação terminar ainda grava de novo |
| (c) Tirar a gravação do observador | todos | quebra a recuperação de quem tem usuário Firebase e não tem cookie, que hoje passa por `applySignedInUser` (`:298-299`) e que o `sessionExpiredSignOut.test.tsx` cobre |
| (d) Tirar a gravação de `onAuthSuccess` | todos os do provider | `onAuthSuccess` passa a navegar sem saber se o cookie existe, e o laço de sessão recusada volta |

**Adotada: (a).** É a menor mudança que dá o resultado de forma determinística para os fluxos do provider, e ainda
desfaz o estado "alerta com cookie válido": as duas chamadas passam a ver o mesmo resultado. O Google da app fica com
dois `POST` (Q2). Não foi preciso reduzir o escopo além disso.

**Desenho.** Um `useRef` guarda `{ idToken, written }`, a promessa da gravação em andamento ou concluída com sucesso
para aquele token.

- Pedido de gravação com o mesmo token do registro: devolve a promessa guardada, sem novo `fetch`.
- Token diferente: grava e substitui o registro.
- Falha: o registro é apagado (só se ainda for o dela), então uma nova tentativa grava de novo. Quem já estava
  esperando recebe o mesmo erro.
- O registro é apagado também no `DELETE` da saída (`syncSessionCookie(null)`) e quando o observador recebe
  `null` (usuário saiu, inclusive por outra aba).

**O que não muda.** `refreshSessionCookie` (`:227-256`) e a renovação em si; o tratamento de `expired`/`revoked`
(`:300-301`, `:310-316`); o `sessionEndHandledRef`; a navegação pós-login; o bootstrap por custom token; o
`useSignedInRedirect`; o contrato `AuthContextType`.

**Verificação dos fluxos que o pedido manda preservar.**

| fluxo | efeito da mudança |
|-------|-------------------|
| Renovação (`session-refresh`) | nenhum. A renovação não passa pela gravação; só o ramo `no-session` passa, e com token novo (renovado) grava normalmente |
| Link por e-mail | 1 gravação; mesmo caminho da senha (`signInWithEmailLinkMutation`, `:409-412`) |
| Google da landing | 1 gravação |
| Google da app | inalterado (2) |
| Cadastro | 1 gravação |
| Impersonação | nenhum. Os headers `x-*` e o token são do `AuthRequestPanelProvider`; a gravação do cookie acontece só no login |
| Laço de sessão recusada | as duas chamadas recebem a mesma recusa. `onAuthSuccess` desloga e alerta `notEstablished` como hoje; o observador zera o `accessToken` e, para `expired`/`revoked`, chama `handleSessionEnded`, que já é idempotente (`:261-264`). A tela tem uma carga só, como mediu o `/test` do laço |
| SSO entre apps | nenhum. A adoção por custom token encontra o cookie e a renovação responde `refreshed: false`, sem gravar |
| Saída noutra aba | o observador recebe `null`, o registro é apagado; o próximo login grava |

**Risco residual, aceito.** Se o cookie sumir no mesmo documento, com o mesmo ID token ainda válido, e o observador
disparar de novo com esse token, o provider não regrava. Na prática o observador só dispara de novo com token novo
(renovação, que troca o token) ou com mudança de usuário. Recarregar a página recria o provider e o registro. Q6.

### 1.4 Item 3: `getMergedUserFromIdToken` sem chamador

`git grep -n getMergedUserFromIdToken` acha a definição (`apps/api/(shared)/lib/user-merge.ts:34-50`), o teste
(`apps/api/__tests__/userMergeArchivedProfile.test.ts:65`, `:217-226`) e menções em artefatos antigos de
`docs/features/` e no `specs/`. Nenhum chamador de produção. O `GET /auth/me` usa `getMergedUserByUid`
(`apps/api/__tests__/authMeRoute.test.ts:79`).

O único caso de teste da função ("perfil arquivado → `null`, sem `create`, conta desativada") tem gêmeo para
`getMergedUserByUid` em `userMergeArchivedProfile.test.ts:131-140`. A lógica comum vive em `findOrCreateProfile`
(`user-merge.ts:57-73`), que continua coberta pelos seis casos do `describe` de `getMergedUserByUid`. Não se perde
cobertura.

Sai junto: o import `getCurrentUser` (`user-merge.ts:1`), que só a função usa, e o `getCurrentUserMock` do teste
(`:6`, `:17`, `:46`, `:100`, `:113`). `getCurrentUser` continua exportado por `@repo/auth/server`; não mexo no pacote.

As menções em `docs/features/` são histórico e ficam como estão. A linha do `AUDIT.md` e a do `BACKLOG.md` são do
`/spec --sync`.

### 2. Dados (Firestore)

N/A. Nenhuma coleção, campo ou consulta muda.

### 3. Contrato `@repo/sdk`

N/A. `setAuthorizationHeader` e `removeHeader` (`packages/sdk/src/client/base.ts:112-118`) já existem e não mudam.

### 4. API

Só a remoção do item 3. Nenhuma rota, guard, schema, repositório ou `error.code` novo. Sem entrada nova em `apiErrors`.

### 5. Front-end

- Rotas: nenhuma nova. Telas tocadas: `/[locale]/sign-in` da app e da landing; o `ClientLayout` da landing envolve todas
  as páginas dela (`apps/web/app/[locale]/layout.tsx:55`).
- Prefetch, `queryKeys`, hooks de dados, tabela: N/A.
- Formulários: o comportamento do envio não muda; só o callback depois do sucesso sai.
- Estados: os que já existem (enviando, recusado com alerta, sucesso com alerta e navegação).

### 5.4 i18n

N/A. Nenhuma string nova; o alerta da recusa já é `packages.auth.provider.session.notEstablished`.

### 6. Autorização e segurança

- O item 1 é de segurança leve: o `apiClient` deixa de mandar credencial de quem não tem sessão. O token gravado era
  válido no Firebase, mas a pessoa foi deslogada no cliente; chamadas seguintes do mesmo documento (esqueci a senha,
  contato) iam autenticadas como ela.
- Na app, o item 1 devolve a regra de dono único do `Authorization` ao `AuthRequestPanelProvider` na tela de login.
- O item 2 não muda o que o servidor aceita: a rota continua exigindo mesma origem e token válido
  (`session-routes.ts:92-117`).
- Impersonação: sem efeito (ver a tabela da §1.3).

### 7. Testes (Vitest)

Todos no nível de componente com mocks, que é o mais barato que prova cada contrato. Nenhum exige emulador: o objeto
não é infra.

| id | arquivo | nível | prova |
|----|---------|-------|-------|
| T1 | `apps/app/__tests__/authProviderSessionWriteOnce.test.tsx` (novo) | componente, jsdom, `AuthProvider` real, `@repo/auth/client` mockado guardando os ouvintes (padrão de `postLoginFullPageNavigation.test.tsx:31-43`) | login por senha em que o `signIn` aciona o observador antes de resolver e a renovação responde `AUTH_NO_SESSION`: **um** `fetch` para `${origin}/api/auth/session` com `POST` e a navegação acontece |
| T2 | mesmo arquivo | idem | a renovação responde **depois** de `onAuthSuccess` terminar (promessa controlada): continua um `POST` |
| T3 | mesmo arquivo | idem | a gravação recusada (`401 AUTH_INVALID_TOKEN`): um `POST`, um `errorAlert` com `notEstablished`, `logout` chamado, nenhuma navegação; uma segunda tentativa com o mesmo token **grava de novo** (o registro foi apagado na falha) |
| T4 | mesmo arquivo | idem | link por e-mail (`signInWithEmailLink.mutateAsync`) e Google (`signInWithGoogle.mutateAsync`): um `POST` cada |
| T5 | mesmo arquivo | idem | sair (`signOut.mutateAsync`) e entrar de novo com o mesmo token grava de novo |
| T6 | mesmo arquivo | idem | o observador entrega um token **diferente** depois do login, com a renovação respondendo `AUTH_NO_SESSION`: grava de novo (o registro é por token) |
| T7 | `apps/app/__tests__/signInFormAuthHeader.test.tsx` (novo) | componente, `useAuth` e `@/shared/lib/client` mockados (padrão de `signInEnterResubmit.test.tsx`) | o envio chama `signIn.mutate` só com os valores, sem `onSuccess`; e, simulando o sucesso da mutação, `setAuthorizationHeader` não é chamado |
| T8 | `apps/web/__tests__/clientLayoutAuthHeader.test.tsx` (novo, `// @vitest-environment jsdom` na primeira linha, como `headerMobileMenu.test.tsx`) | componente, `useAuth` e `apiClient` mockados | com `accessToken` presente grava `Bearer <token>`; ao virar `null`, remove; trocar de token regrava |
| T9 | `apps/web/__tests__/signInFormRedirect.test.tsx` (caso novo) | componente | o `mutate` da senha recebe só os valores; o `onSuccess` do Google só registra o evento de cadastro e não chama `setAuthorizationHeader` |
| T10 | `apps/api/__tests__/userMergeArchivedProfile.test.ts` | unitário | o `describe` de `getMergedUserFromIdToken` sai; os seis casos de `getMergedUserByUid` seguem verdes |

Suítes existentes que precisam continuar verdes sem mudar asserção, porque exercitam o provider:
`sessionExpiredSignOut.test.tsx` (conta `POST` de sessão em `:93-96`, `:283`), `authProviderSessionNotEstablished.test.tsx`,
`postLoginFullPageNavigation.test.tsx`, `authProviderLanguageSwitch.test.tsx`, `useSignedInRedirect.test.tsx`,
`authHeaderOwnership.test.tsx`. Se alguma precisar mudar asserção, é sinal de regressão até prova em contrário.

Comandos: `pnpm --filter app test`, `pnpm --filter web test`, `pnpm --filter api test`, e `pnpm test` na raiz (gate do
build).

### 8. O que o `/test` vai percorrer

**Ambiente.** O mesmo do `/test` do laço (`test/report.md:266-271`): `app` e `web` em `next build` + `next start` com o
ambiente do emulador de `apps/e2e/support/stackEnv.ts`, `api` em `next dev`, emulador com o seed. Conta de QA:
`user@example.com` do seed, sem criar conta nova, salvo nos casos de cadastro e Google (use
`qa-auth-session-hygiene@example.com` e `qa-auth-session-hygiene-google@example.com` e liste no relatório para
limpeza).

**Instrumento para contar `POST`.** Contar no nível da rede, não pelo embrulho de `fetch`: `page.on("request")` (ou o
registro de rede do `agent-browser`) filtrando método `POST` e caminho exatamente `/api/auth/session` no origin da
própria tela. Para as recusas, o init script do laço (`test/report.md:95-98`) que faz o `fetch` do
`POST /api/auth/session` devolver `401 AUTH_INVALID_TOKEN` ou `403 AUTH_FORBIDDEN_ORIGIN`.

**Instrumento para o header.** O `apiClient` é um singleton de módulo e não é lido de fora. O que se observa é o header
da próxima chamada que ele faz no **mesmo documento**:

- app: depois da recusa, seguir o link "Esqueci a senha" (navegação client-side, `SignInForm.tsx:141-149`) e enviar um
  e-mail; ler os headers da requisição `requestPasswordReset` que chega à `api`.
- landing: depois da recusa, ir a `/contato` pelo menu (client-side) e enviar o formulário; ler os headers da
  requisição de `apiClient.contact.send` (`contact-form-client.tsx:61`). A resposta não importa (sem provedor de
  e-mail pode ser 503); importa o header da requisição.
- caminho feliz da landing: o mesmo envio do contato depois de um login aceito **tem** `Authorization: Bearer ...`
  (prova que o `ClientLayout` ainda grava).

**Linha de base.** Não remedir `main`: a contagem anterior está em `test/report.md:282-298` do laço (2 por login em
todos os fluxos da tabela da §1.3). Remedir exigiria outro checkout, e o stash é compartilhado entre worktrees.

**Fluxos e resultado esperado.**

| fluxo | esperado |
|-------|----------|
| F1 app, senha, aceita | 1 `POST /api/auth/session`; painel por carga completa |
| F2 app, link por e-mail (código do emulador), aceita | 1 `POST`; painel por carga completa |
| F3 app, cadastro por senha, aceita | 1 `POST`; onboarding |
| F4 app, Google (popup do emulador), aceita | 2 `POST` (fora de escopo, registrar o número) |
| F5 landing, senha, aceita | 1 `POST`; `/pt-br` da landing; contato enviado depois leva `Authorization` |
| F6 landing, Google (popup do emulador), aceita | 1 `POST` |
| F7 app, senha, recusada | 1 `POST` recusado; 1 alerta `notEstablished`; 1 carga; formulário; requisição de "esqueci a senha" **sem** `Authorization` |
| F8 landing, senha, recusada | 1 `POST` recusado; 1 alerta; formulário; requisição do contato **sem** `Authorization` |
| F9 app, recusa e depois nova tentativa aceita (init script recusa só o 1º) | a segunda tentativa grava 1 vez e chega ao painel |
| F10 renovação | não precisa de navegador: T6 e `sessionExpiredSignOut.test.tsx` cobrem. Registrar como coberto por teste |

**Idioma, tema e viewport.** O diff não muda layout, cópia nem estilo. Uma passada em pt-br, tema claro, desktop
basta; o alerta da recusa nos três idiomas já foi medido pelo laço (`test/report.md:101-103`). Gate de 6 perguntas do
`DESIGN.md`: N/A (sem superfície visual nova).

**E2E.** Rodar `pnpm e2e` (ou só `signIn.spec.ts`, `signUp.spec.ts` e `crossAppSignOut.spec.ts`) como rede de regressão
do login e da saída entre apps.

**O que não dá para observar sem infra externa.** Nada. Tudo roda no emulador.

### 9. Critérios de aceite (rascunho para o `/test`)

- Login por senha na app e na landing, link por e-mail e cadastro por senha na app: exatamente um
  `POST /api/auth/session` por login, contado na rede.
- Google da landing: um `POST`. Google da app: dois, registrado como fora de escopo.
- Sessão recusada na app e na landing: nenhuma requisição posterior do `apiClient` no mesmo documento leva
  `Authorization`; um alerta; uma carga.
- Nova tentativa depois de uma recusa grava de novo e entra.
- A landing logada continua mandando `Authorization` nas chamadas do `apiClient`.
- `getMergedUserFromIdToken` não existe mais (`git grep` vazio em `apps/`); `pnpm --filter api test` verde.
- Suítes existentes do provider verdes sem mudar asserção.

O `/test` escreve a versão final no formato §9.1.

---

## Etapa 2: blueprint técnico

### 10.1 Contrato, rota, persistência, i18n, env

N/A em todos. Nenhuma env nova; nada a configurar nos forks.

### 10.2 Pseudo-diffs

**`packages/auth/provider.tsx`**

```ts
// nível de módulo, junto de readErrorCode
async function postSessionCookie(idToken: string): Promise<void> {
    const base = typeof window !== "undefined" ? window.location.origin : "";
    const res = await fetch(`${base}/api/auth/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        credentials: "include",
    });
    if (!res.ok) {
        throw new SessionCookieRejectedError(await readErrorCode(res), res.status);
    }
}

// dentro do AuthProvider
const sessionWriteRef = useRef<{ idToken: string; written: Promise<void> } | null>(null);

const syncSessionCookie = useCallback(async (idToken: string | null) => {
    if (idToken) {
        const current = sessionWriteRef.current;
        if (current?.idToken === idToken) {
            return current.written;
        }
        // O observador do token e o login que acabou de terminar pedem o cookie para o mesmo
        // token: uma requisição só dá a um login uma gravação e o mesmo resultado aos dois.
        const written = postSessionCookie(idToken).catch((error: unknown) => {
            if (sessionWriteRef.current?.written === written) {
                sessionWriteRef.current = null;
            }
            throw error;
        });
        sessionWriteRef.current = { idToken, written };
        return written;
    }
    sessionWriteRef.current = null;
    const base = typeof window !== "undefined" ? window.location.origin : "";
    await fetch(`${base}/api/auth/session`, { method: "DELETE", credentials: "include" });
}, []);

// no observador (useEffect de subscribeToIdTokenState), ramo sem usuário
const run = async () => {
    if (u) { ...igual... }
+   sessionWriteRef.current = null;
    const adopting = await adoptSharedSession();
    ...
};
```

`applySignedInUser`, `establishSession`, `onAuthSuccess` e as mutações não mudam: já chamam `syncSessionCookie`.
O comentário de duas linhas fica porque a corrida não é óbvia lendo o código; o resto não leva comentário.

**`apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx`**

```diff
-import type { UserCredential } from "firebase/auth";
-import { apiClient } from "@/shared/lib/client";
 ...
-    const handleSuccessSignIn = async (credentials: UserCredential) => {
-        const accessToken = await credentials.user.getIdToken();
-
-        if (accessToken) {
-            apiClient.setAuthorizationHeader(accessToken);
-        }
-    };
 ...
-                    onSubmit={form.handleSubmit((data) =>
-                        signIn.mutate(
-                            { ...data },
-                            { onSuccess: handleSuccessSignIn }
-                        )
-                    )}
+                    onSubmit={form.handleSubmit((data) => signIn.mutate({ ...data }))}
```

**`apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx`**

```diff
-import type { UserCredential } from "firebase/auth";
-import { apiClient } from "@/shared/lib/client";
 ...
-    const handleSuccessSignIn = async (credentials: UserCredential) => { ... };
 ...
                             signInStartedHereRef.current = true;
-                            signIn.mutate(
-                                { ...data },
-                                { onSuccess: handleSuccessSignIn }
-                            );
+                            signIn.mutate({ ...data });
 ...
                         signInWithGoogle.mutate(undefined, {
                             onSuccess: (credential) => {
                                 if (isNewAccount(credential)) {
                                     trackEvent(ANALYTICS_EVENT.signUp, { method: "google" });
                                 }
-                                return handleSuccessSignIn(credential);
                             },
                         });
```

**`apps/web/app/[locale]/clientLayout.tsx`**

```diff
 export default function ClientLayout({ children }: ClientLayoutProps) {
-    const { user } = useAuth();
+    const { accessToken } = useAuth();

     useEffect(() => {
-        (async () => {
-            const token = await user?.getIdToken();
-
-            if (token) {
-                apiClient.setAuthorizationHeader(token);
-            }
-        })();
-    }, [user]);
+        if (accessToken) {
+            apiClient.setAuthorizationHeader(accessToken);
+            return;
+        }
+        apiClient.removeHeader("Authorization");
+    }, [accessToken]);
```

O cadastro da landing escreve o header e chama a API no mesmo tique (`sign-up-form-client.tsx:48-51`); o axios lê os
defaults na hora da chamada, então uma remoção posterior pelo `ClientLayout` não afeta essa requisição.

**`apps/api/(shared)/lib/user-merge.ts`**

```diff
-import { getAuthInstance, getCurrentUser } from "@repo/auth/server";
+import { getAuthInstance } from "@repo/auth/server";
 ...
-export async function getMergedUserFromIdToken(
-    idToken: string | null
-): Promise<Record<string, unknown> | null> { ... }
```

**`apps/api/__tests__/userMergeArchivedProfile.test.ts`**

```diff
-    getCurrentUserMock,            // :6, :17, :100, e o mockResolvedValue de :113
-    getCurrentUser: (...args) => getCurrentUserMock(...args),   // :46
-const { getMergedUserByUid, getMergedUserFromIdToken } = await import(
+const { getMergedUserByUid } = await import(
 ...
-describe("getMergedUserFromIdToken never recreates an archived profile", () => { ... });   // :217-226
```

### 10.3 Árvore de arquivos

```
packages/auth/provider.tsx                                            (editar)
apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx   (editar)
apps/app/__tests__/authProviderSessionWriteOnce.test.tsx               (novo: T1 a T6)
apps/app/__tests__/signInFormAuthHeader.test.tsx                       (novo: T7)
apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx       (editar)
apps/web/app/[locale]/clientLayout.tsx                                 (editar)
apps/web/__tests__/clientLayoutAuthHeader.test.tsx                     (novo: T8)
apps/web/__tests__/signInFormRedirect.test.tsx                         (editar: T9)
apps/api/(shared)/lib/user-merge.ts                                    (editar)
apps/api/__tests__/userMergeArchivedProfile.test.ts                    (editar: T10)
```

Os testes do provider ficam em `apps/app/__tests__` porque `packages/auth` não tem suíte jsdom; é o precedente de
`authProviderSessionNotEstablished.test.tsx` e `sessionExpiredSignOut.test.tsx`.

`contends_on`: os dez arquivos acima. Nenhum tem mudança não commitada de outra tarefa desta rodada (conferido com
`git status` em 2026-11-28 07:15).

### 10.4 Ordem de implementação e de commit

1. `refactor(api): remove unused getMergedUserFromIdToken` (`user-merge.ts` + teste).
2. `fix(auth): write the session cookie once per ID token` (`provider.tsx`).
3. `test(app): cover a single session cookie write per sign-in` (T1 a T6). Fica separado do 2 pela regra de um commit
   por pacote; o `/review` pode juntar os dois se preferir o teste no commit da funcionalidade.
4. `fix(app): stop the sign-in form from writing the Authorization header` (`SignInForm.tsx` + T7).
5. `fix(web): keep the Authorization header in step with the session` (`clientLayout.tsx`, `sign-in-form-client.tsx`,
   T8, T9).
6. `docs(features): auth-session-hygiene` (último).

Sem i18n, sem SDK.

### 10.5 Pré-requisitos de infra

Nenhum externo. O `/test` precisa do que já precisa para o login: JDK 21 e o emulador do Firebase locais
(`pnpm emulators` com o seed), e o browser do Playwright para o `pnpm e2e`. Nada vai para `docs/PRE-PRODUCTION.md`.

---

## Perguntas em aberto

Cada uma já tem decisão adotada pela escada do `/cycle`; ficam aqui para revisão.

**Q1. Os formulários de cadastro também escrevem o `Authorization` depois do login. Entram?**
Opções: (a) fora, registrar; (b) só pedir o e-mail de verificação quando a sessão foi aceita, o que exige o formulário
saber o resultado de `onAuthSuccess`. **Adotada: (a).** O header é usado na chamada seguinte, a conta acabou de ser
criada (recusa de sessão ali é rede ou 5xx), e (b) muda o contrato do provider. Vira achado no backlog.

**Q2. O Google da app continua com dois `POST`. Vale corrigir aqui?**
Opções: (a) fora, registrar; (b) o observador não grava com mutação em andamento (alternativa (b) da §1.3); (c) o
helper `signInWithGoogleViaApi` deixa de gravar e espera o provider. **Adotada: (a).** (b) tem o risco descrito na
§1.3 e (c) mexe no fluxo que o laço acabou de estabilizar, com carga completa e recusa. Os tokens são diferentes, então a
dedupe por token não alcança esse caso.

**Q3. Estratégia da dedupe.**
Opções: as quatro da §1.3. **Adotada: (a), uma gravação por ID token no provider.** É determinística e não depende de
qual chamada chega primeiro.

**Q4. A landing precisa mexer no `ClientLayout` para o item 1 valer?**
Opções: (a) sim, seguir o `accessToken`; (b) só tirar a escrita do formulário. **Adotada: (a).** Com (b) o header
continua sobrando depois da recusa, gravado pelo `ClientLayout` no instante em que o Firebase entrou.

**Q5. A visita com sessão persistida e sem cookie na tela de login da app grava duas vezes (provider e
`useSignedInRedirect`).**
Opções: (a) fora, registrar; (b) expor a gravação do provider no contexto e o hook usar ela. **Adotada: (a).** Não é
login, e (b) muda o `AuthContextType`.

**Q6. Guardar a gravação bem-sucedida por token, e não só a que está em andamento.**
Opções: (a) guardar até mudar o token, sair ou falhar; (b) só em andamento. **Adotada: (a).** Com (b) a renovação que
responde depois de `onAuthSuccess` terminar grava de novo e a contagem fica dependente de tempo. O risco de (a) está na
§1.3 e não tem gatilho prático.

## Achados para o backlog

- 🟢 Os formulários de cadastro escrevem o `Authorization` mesmo quando a sessão foi recusada
  (`SignUpFormClient.tsx:93-96`, `sign-up-form-client.tsx:40-51`). P.
- 🟢 O Google da app grava a sessão duas vezes, com tokens diferentes (`googleSignInApi.ts:84-90` e o observador). P a M.
- 🟢 Sessão Firebase persistida sem cookie na tela de login da app: duas gravações (`useSignedInRedirect.ts:10-18` e o
  observador). P.
- A contagem da linha de `AUDIT.md:1623` ("três na app") está desatualizada desde a PR #74: eram dois. O `/spec --sync`
  corrige junto com o fechamento.

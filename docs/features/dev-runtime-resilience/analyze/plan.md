# Plano: dev-runtime-resilience

Tarefa direta, sem spec. Junta dois itens da segunda leva de `specs/BACKLOG.md` (`BACKLOG.md:70` e o candidato
`verify-email-strict-mode-pending` de `specs/reference/AUDIT.md:528-535`), com o achado de origem do item A em
`AUDIT.md:2362` e `docs/features/small-runtime-fixes/test/report.md:175-179` e `:243-248`, e o do item B em
`docs/features/signup-email-verification/test/report.md:160-175` e na volta 3 de
`docs/features/auth-session-hygiene/review/review.md:271-338`. Branch: definida pelo `/review`. Infra: nenhuma.

| item | o quê | onde | tamanho |
|------|-------|------|---------|
| A | Sem `NEXT_PUBLIC_FIREBASE_*`, a landing (e a app) cai na tela de erro em build de produção | `packages/auth/client.ts` + chave em `translations/packages/auth/index.ts` | P |
| B | `/verify-email` fica em "Confirmando…" no `next dev` | `apps/app/.../verify-email/` | P |

Os dois não disputam arquivo e viram commits separados.

**Arquivos de outras tarefas que este plano não toca** (alterados no working tree por `auth-session-hygiene`,
`signup-email-verification` e vizinhas): `packages/auth/provider.tsx`, `apps/web/app/[locale]/clientLayout.tsx`,
`apps/web/env.ts`, `apps/web/package.json`, `apps/web/app/[locale]/(home)/page.tsx`,
`apps/app/shared/hooks/useEmailVerification.ts`, `packages/design-system/components/ui/table.tsx`, os arquivos de
`confirm-email/` e `packages/internationalization/translations/packages/shared/utils.ts`. Todos os arquivos que este
plano edita estão limpos hoje (`git status --short` não lista nenhum deles), então nenhum commit precisa de
`git add -p`.

---

## Etapa 1: análise

### 1. Contexto, objetivo e corte

#### A. Sem as variáveis do Firebase, a página termina no error boundary

**Onde o erro nasce.** `getFirebaseApp()` (`packages/auth/client.ts:90-120`) lê as quatro variáveis obrigatórias
(`client.ts:43-48`). Se falta alguma, tem três saídas: emulador configurado usa `EMULATOR_CONFIG` (`:105-107`);
`NODE_ENV === "development"` avisa e usa `MOCK_CONFIG` (`:109-115`); qualquer outro ambiente lança
`Missing Firebase client configuration…` (`:117-119`). Em `next build && next start` o `NODE_ENV` é `production`,
então cai no `throw`.

**Quem chama na carga.** O `DesignSystemProvider` monta o `AuthProvider` em toda página da landing e da app
(`packages/design-system/index.tsx:46-55`, usado em `apps/web/app/[locale]/layout.tsx:43`). O primeiro efeito do
provider assina o observador de token (`packages/auth/provider.tsx:378-399`), e `subscribeToIdTokenState`
(`client.ts:238-243`) chama `getAuthClient()` (`:122-137`) de forma síncrona. O erro sai, portanto, de dentro de um
`useEffect`. O React 19 entrega erro de efeito ao error boundary mais próximo, e na landing esse boundary é o
`apps/web/app/global-error.tsx`, que mostra "Ops, algo deu errado" (`translations/apps/web/pages/error/index.ts:3`).
O `firebaseApp` não é gravado quando o `throw` acontece, então cada carga lança de novo.

**Por que "só às vezes" (hipótese, a medir).** Pela leitura, o efeito lança em toda carga, e o relatório confirma o
erro no console em todas elas (`small-runtime-fixes/test/report.md:176-177`). O que variou foi o **elemento de LCP**
que o Lighthouse registrou, e não o estado final da página: o HTML do servidor pinta o hero antes da hidratação, e
o LCP só troca de candidato quando aparece um elemento maior. O `h1` do cartão de erro (`text-xl`,
`global-error.tsx:34`) só vira LCP quando a tela de erro pinta antes do parágrafo do hero, o que bate com as duas
rodadas de carga mais alta (load 20,76 na rodada 1 de `48c4995`, `report.md:141`). Se a hipótese estiver certa, a
página termina na tela de erro em quase toda carga de build sem as variáveis, e a tabela do Lighthouse subestimou o
defeito. O `/test` mede isso lendo o DOM depois da carga, não o elemento de LCP (seção 8).

**`next dev`.** Em desenvolvimento o caminho é o `MOCK_CONFIG` (`client.ts:109-115`), que não lança. A landing em
`next dev` sem as variáveis já sobe sem tela de erro; o `/test` confirma que isso continua assim.

**A app.** `apps/app/env.ts:18-27` também trata as `NEXT_PUBLIC_FIREBASE_*` como opcionais, e a app monta o mesmo
`DesignSystemProvider`. O defeito é o mesmo e o ponto de correção também (`client.ts`), então a app entra no
escopo sem custo extra. Sem Firebase a app não tem login útil; o objetivo é ela subir com a tela de login e
responder ao envio com mensagem traduzida, não ficar operável.

**Objetivo.** Sem configuração do cliente fora do desenvolvimento:

1. a página carrega e fica de pé, sem error boundary, na landing e na app;
2. o `AuthProvider` termina com `user = null` e `loading = false`, então o header da landing mostra os CTAs de
   visitante (`apps/web/app/[locale]/components/header/index.tsx:210-212`);
3. a tentativa de login (senha, Google) falha com uma mensagem traduzida nos 3 idiomas, em vez de lançar ou de
   mostrar o texto técnico em inglês (hoje `FormattedError` devolveria `error.message` cru,
   `packages/shared/utils/helpers/formattedError.ts:47-49`);
4. o console registra um `console.warn` com as variáveis que faltam, uma vez por carga, e nenhum `console.error` do
   Firebase (o `errors-in-console` do Lighthouse conta `console.error`, não `warn`).

**Corte de MVP.** Só `packages/auth/client.ts` muda de comportamento. O ponto de montagem da landing, o
`provider.tsx` e o header ficam como estão. Esconder os CTAs de login quando o Firebase não está configurado fica
de fora (pergunta P1).

**Fora de escopo**

- O caminho de desenvolvimento com `MOCK_CONFIG` (pergunta P2).
- O `POST /api/auth/custom-token` 401 que todo visitante anônimo dispara na carga
  (`provider.tsx:231-252`, rota em `packages/auth/session-routes.ts:198-215`). Acontece com ou sem Firebase
  configurado e o Chrome o registra como falha de recurso. É anterior a esta tarefa; se o `/test` vir que ele pesa
  no `errors-in-console`, vira achado de backlog.
- Recusar o build quando falta a configuração do cliente. `apps/web/env.ts` é de outra tarefa, e o
  `.env.example` publica as variáveis vazias de propósito.
- O código comentado em `client.ts:139-142`: dívida adjacente, não desta tarefa.

#### B. `/verify-email` preso em "Confirmando…" no `next dev`

**Mecanismo (lido no código e já reproduzido pelo revisor).** `ConfirmEmailChangeResult`
(`apps/app/app/[locale]/(unauthenticated)/verify-email/components/ConfirmEmailChangeResult.tsx:30-41`) e
`VerifyEmailResult` (`.../VerifyEmailResult.tsx:19-30`) chamam `mutate(oobCode)` dentro de um `useEffect`, com
`submittedRef` para gastar o código uma vez só, e decidem a tela por `isSuccess`/`isError` da mutation
(`ConfirmEmailChangeResult.tsx:68-116`, `VerifyEmailResult.tsx:51-77`).

No React Query 5.90.20, o `useMutation` assina o `MutationObserver` por `useSyncExternalStore`. O
`MutationObserver.mutate` põe o observador dentro da mutation nova (`@tanstack/query-core/src/mutationObserver.ts:128-142`);
o `onUnsubscribe` o tira de lá quando não sobra ouvinte (`:96-100`); e não existe `onSubscribe` que o devolva. No
StrictMode do `next dev`, o React monta os efeitos, desmonta e monta de novo na mesma fibra. A sequência fica:
assina, `mutate` (observador entra), desassina (observador sai), assina de novo, e o `submittedRef` impede o segundo
`mutate`. A mutation termina sem notificar ninguém e a tela fica no estado inicial. A tabela da volta 3
(`auth-session-hygiene/review/review.md:306-317`) mostra a tela presa em todas as combinações com StrictMode e o
cartão certo em todas sem ele, com `confirm` e `logout` chamados uma vez em todos os casos. O `next dev` liga o
StrictMode porque nem `apps/app/next.config.ts` nem `packages/next-config` definem `reactStrictMode`
(`review.md:294-296`; `grep reactStrictMode` em `apps/` e `packages/` não acha nada).

**Busca por outras ocorrências.** `git grep` por arquivos com `mutate(`/`mutateAsync(` e `useEffect` em `apps/` e
`packages/`, mais os arquivos não rastreados:

| arquivo | `mutate` dentro de efeito? | afetado? |
|---------|-----------------------------|----------|
| `verify-email/components/ConfirmEmailChangeResult.tsx:35-41` | sim, na montagem | **sim** |
| `verify-email/components/VerifyEmailResult.tsx:24-30` | sim, na montagem | **sim** |
| `sign-in/email-link/components/EmailLinkCompletion.tsx:94-104` | sim, mas só depois de `setRemembered` (`:87-89`) | não: o `mutate` roda num render posterior ao duplo efeito do StrictMode, e o observador é o do `AuthProvider` (`provider.tsx:454-457`), montado antes. O teste `apps/app/__tests__/emailLinkCompletion.test.tsx:128` já roda em StrictMode |
| `admin/.../users/(pages)/edit/[id]/page.tsx:56-64`, `AccountPreferencesForm.tsx:64-71`, `AccountProfileForm.tsx:59-67`, `EditEntityClient.tsx:64-76` | não: o efeito só faz `form.reset`; `mutate` é no submit | não |
| `apps/web/.../header/index.tsx:101`, `contact-form-client.tsx:50-54`, `sign-in-form-client.tsx`, `sign-up-form-client.tsx` | não: `mutate` em evento | não |
| `confirm-email/(components)/ConfirmEmailClient.tsx:111-117` (não rastreado, outra tarefa) | não: `mutate` no clique | não |

São duas ocorrências, na mesma pasta, com o mesmo código. Não chega ao limiar de 3 da `cycle-policy` §3 para
corrigir num componente compartilhado do repo, mas copiar a mesma correção duas vezes seria duplicar estado e
efeito idênticos. A decisão é um hook pequeno, colocado em `verify-email/(hooks)/`, usado pelos dois componentes
(pergunta P4).

**Objetivo.** Os dois links mostram o cartão de sucesso ou de erro em `next dev` e em `next start`, e o código
continua sendo gasto uma vez só por montagem. O StrictMode continua ligado.

**Correção.** Ler o resultado da promessa de `mutateAsync` e guardá-lo em estado local. A promessa resolve mesmo
com o observador desligado (`mutationObserver.ts:142` devolve `this.#currentMutation.execute(variables)`), e o
`setState` chega à mesma fibra depois da remontagem do StrictMode. As opções da mutation definidas no hook
(`useEmailVerification.ts:8-38`, só `mutationFn`) continuam valendo, porque o `logout()` e o `reloadCurrentUser()`
estão dentro da `mutationFn`, não em callbacks do observador.

**Fora de escopo:** desligar o StrictMode; mexer em `useEmailVerification.ts` (de outra tarefa); trocar a versão do
React Query; explicar por que o `/test` de `account-email-change` viu o cartão em `next dev` com `next@16.0.0`
(`review.md:326-328`; com a correção, a resposta deixa de importar para o produto).

### 1.1 Apps e modo de produto

| | A | B |
|-|---|---|
| apps | `packages/auth` (landing e app herdam), `packages/internationalization` | `apps/app` |
| área do painel | N/A (telas públicas e de login) | `(unauthenticated)` |
| `subscription` × `simple` | igual nos dois | igual nos dois |
| assinatura/plano | N/A | N/A |
| env nova | nenhuma | nenhuma |
| genérico × específico | genérico: `@repo/auth` é pacote de integração | específico da app |

### 1.2 Fontes

Todas lidas: `specs/BACKLOG.md:66-70`, `specs/reference/AUDIT.md:528-535` e `:2362`,
`small-runtime-fixes/test/report.md`, `signup-email-verification/test/report.md:160-175`,
`auth-session-hygiene/review/review.md:271-338`. Nenhuma referência externa.

### 2. Dados (Firestore)

N/A.

### 3. Contrato `@repo/sdk`

N/A. O contrato que muda é o de `@repo/auth/client`, descrito na Etapa 2:

- `isAuthClientConfigured(): boolean` (nova);
- `AuthClientNotConfiguredError` (nova, `code = "auth/client-not-configured"`);
- `subscribeToIdTokenState` e `subscribeToAuthState` deixam de lançar sem configuração e notificam `null`;
- `getAuthClient` e as ações que dependem dele (`signIn`, `signInWithGoogle`, `signInWithEmailLinkCode`,
  `loginWithCustomToken`, `logout`, `getIdToken`, `reloadCurrentUser`, `linkGoogle`, `reauthenticateWithGoogle`)
  continuam lançando, agora com o erro tipado.

Quem consome: `packages/auth/provider.tsx:3-10`, `apps/app/shared/lib/googleSignInApi.ts:3`,
`apps/app/shared/hooks/useEmailVerification.ts:3`, `useSignedInRedirect.ts:3`, `useEmailVerificationCode.ts:1`,
`useSignInMethodMutations.tsx:1` e os dois formulários da landing (`isNewAccount`). Nenhum quebra: a assinatura das
funções não muda e quem já tratava erro das ações continua recebendo um `Error`.

### 4. API

N/A. Nenhuma rota muda. O erro novo é do cliente e não passa por `apiErrors`.

### 5. Front-end

**A.** Nenhum componente muda. O comportamento novo aparece por três caminhos que já existem:

- `AuthProvider` recebe `null` do observador, roda `adoptSharedSession` (`provider.tsx:361-376`), que faz o
  `POST /api/auth/custom-token`; sem cookie a rota responde 401 e o provider chega a `loading = false`
  (`:390-395`). Com cookie compartilhado de outra origem, `loginWithCustomToken` lança o erro tipado dentro do
  `try` de `bootstrapFromSessionCookie` (`:235-251`) e o resultado também é `false`.
- Login por senha e Google: o `throw` acontece dentro da `mutationFn`, o React Query o transforma em erro da
  mutation, e o `onError` (`provider.tsx:442-451`) chama `errorAlert(handleClientError(new FormattedError(...)))`.
  `FormattedError.firebaseAuthMessage` (`formattedError.ts:154-167`) acha o `code` no dicionário
  `packages.auth.provider.firebase.error` e devolve a frase traduzida.
- App, Google (`googleSignInApi.ts`) e ações da conta: mesmo caminho do `FormattedError`, alcançado só por clique.

**B.** Dois componentes passam a ler o resultado do hook novo. Markup, textos e estados visuais não mudam.

| estado | antes (`next dev`) | depois |
|--------|--------------------|--------|
| sem `oobCode` | cartão de link inválido | igual |
| enquanto a chamada corre | `AuthPending` "Confirmando…" | igual |
| chamada resolvida | **preso** em "Confirmando…" | cartão de sucesso |
| chamada rejeitada | **preso** em "Confirmando…" | cartão de erro; `AUTH_SESSIONS_NOT_REVOKED` mantém o cartão de aviso (`ConfirmEmailChangeResult.tsx:70-89`) |

### 5.4 i18n

Uma chave nova, nos 3 idiomas, em `packages/internationalization/translations/packages/auth/index.ts`, dentro de
`provider.firebase.error` (`:13-38` em pt-br, e os blocos `en` e `es` do mesmo arquivo). O arquivo está limpo no
working tree. Nenhuma chave em `apiErrors`, então `translations/packages/shared/utils.ts` fica intocado.

### 6. Autorização e segurança

- Nada muda na API, nos guards nem no cookie de sessão. O modo degradado não autentica ninguém: sem cliente, nenhum
  token é emitido.
- O aviso no console lista os **nomes** das variáveis que faltam, nunca valores (todas são públicas de qualquer
  jeito).
- Em produção com configuração real, o caminho não muda: `isAuthClientConfigured()` é verdadeiro e tudo segue para
  `onIdTokenChanged` como hoje.
- Risco aceito: um deploy esquecido sem as variáveis deixa de quebrar a página e passa a mostrar login que recusa
  com mensagem. A falha fica menos barulhenta; o `console.warn` e a mensagem traduzida continuam apontando a causa
  (pergunta P3).
- Impersonação: N/A.

### 7. Testes

| teste | nível | arquivo | prova |
|-------|-------|---------|-------|
| `isAuthClientConfigured` na matriz completo / emulador / desenvolvimento / produção sem variáveis / teste sem variáveis | unidade, `node` | `packages/auth/__tests__/firebaseClient.test.ts` (existente, limpo) | a decisão de ambiente |
| `subscribeToIdTokenState` sem configuração fora de desenvolvimento: não lança, não chama `initializeApp` nem `onIdTokenChanged`, notifica `null` depois de uma microtarefa, e o `unsubscribe` chamado antes cancela a notificação | unidade, `node` | mesmo arquivo | o fim do `throw` dentro do efeito, que é a causa da tela de erro |
| Duas assinaturas sem configuração geram um `console.warn` só, com os nomes das variáveis | unidade | mesmo arquivo | o aviso não vira ruído |
| `signIn` sem configuração lança `AuthClientNotConfiguredError` com `code` `auth/client-not-configured`; o teste existente "lança pedindo as variáveis NEXT_PUBLIC_FIREBASE_*" (`firebaseClient.test.ts:172-185`) ganha a asserção do tipo | unidade | mesmo arquivo | o contrato do erro |
| `new FormattedError(new AuthClientNotConfiguredError(), locale).message` é a frase do dicionário em pt-br, en e es | unidade | `packages/auth/__tests__/clientNotConfiguredMessage.test.ts` (novo) | o caminho até a mensagem traduzida, sem texto técnico |
| `AuthProvider` real com `@repo/auth/client` real (só `firebase/app` e `firebase/auth` mockados, sem variáveis; o `NODE_ENV=test` do Vitest já cai no ramo sem configuração) dentro de um error boundary: os filhos renderizam, o boundary não aparece, `useAuth().loading` chega a `false`; `fetch` do `custom-token` responde 401 | componente, jsdom | `apps/app/__tests__/authProviderWithoutFirebaseConfig.test.tsx` (novo) | o sintoma de verdade: um erro em efeito chegando ao boundary. O teste de unidade prova que `subscribe` não lança; este prova que o provider inteiro fica de pé. Os testes atuais do provider mockam `@repo/auth/client` inteiro (`authProviderSessionWriteOnce.test.tsx:35-48`) e não pegariam a regressão |
| `ConfirmEmailChangeResult` e `VerifyEmailResult` com o `useEmailVerification` real, `apiClient.authApi.confirmEmailChange`/`confirmEmailVerification` e `@repo/auth/client` (`logout`, `reloadCurrentUser`) mockados, dentro de `<StrictMode>` e `QueryClientProvider`: resolvido mostra o cartão de sucesso; rejeitado mostra o de erro; `AUTH_SESSIONS_NOT_REVOKED` mostra o aviso; a API é chamada uma vez por montagem | componente, jsdom | `apps/app/__tests__/verifyEmailPage.test.tsx` (existente, limpo) | o defeito do item B. O mock atual do hook (`verifyEmailPage.test.tsx:16-28`) entrega `isSuccess` pronto e nunca passaria pelo observador; os casos de componente trocam esse mock pelos de nível mais baixo. Os quatro testes do roteamento da página (`:89-120`) ficam como estão |

O `/develop` registra no handoff o **vermelho antes da correção** dos testes do item B em StrictMode (presos em
"Confirmando") e do teste do provider (boundary aparece), para provar que os testes distinguem os dois estados.
Nenhum teste precisa de emulador ou app de pé.

### 8. O que o `/test` vai percorrer

Uma passada só, com os dois itens. Contas de QA identificáveis: `qa-dev-runtime-resilience-<n>@example.com`.

**A1. Landing sem as variáveis, em build.** Num checkout sem `apps/web/.env.local` (ou com as
`NEXT_PUBLIC_FIREBASE_*` e o `*_AUTH_EMULATOR_HOST` vazios), `pnpm --filter web build && pnpm --filter web start`
numa porta livre.

- Instrumento: para cada carga, `agent-browser` abre a URL, espera a rede parar e mais 3 s, e lê
  `document.querySelector('h1')?.textContent` e as mensagens do console. **Não** usar o elemento de LCP como prova
  de estado final (ver hipótese na seção 1.A).
- 10 cargas de `/pt-br` e 3 de cada uma de `/en`, `/es`, `/pt-br/pricing`, `/pt-br/sign-in`. Esperado: nenhuma
  termina em "Ops, algo deu errado"; nenhuma registra `Missing Firebase client configuration` como erro; cada uma
  registra no máximo um `warn` com os nomes das variáveis; o header mostra os CTAs de visitante.
- **Controle negativo**, obrigatório para o instrumento valer: o mesmo procedimento em `48c4995` num
  `git worktree add` à parte (nunca `git stash`). Esperado: tela de erro na maioria das cargas, se a hipótese da
  seção 1.A estiver certa. Se o controle não mostrar a tela de erro, o instrumento não distingue os estados e o
  item volta para análise.
- `pnpm lighthouse --port <porta>` com 5 rodadas da home: `errors-in-console` sem entrada do Firebase e elemento de
  LCP nunca igual ao `h1` do cartão de erro. Registrar se o 401 do `custom-token` aparece no
  `errors-in-console`, sem reprovar por ele (fora de escopo).

**A2. Login degradado.** No mesmo build, enviar o formulário de `/pt-br/sign-in` e clicar em "Entrar com Google".
Esperado: toast com a frase de `auth/client-not-configured`, a página continua na tela de login, nenhuma
requisição ao `identitytoolkit`. Repetir o envio em `/en/sign-in` e `/es/sign-in` para conferir o idioma do toast.
Uma volta em dark e uma em 390 px na tela de login com o toast aberto bastam: nenhum markup mudou.

**A3. Landing sem as variáveis em `next dev`.** `pnpm --filter web dev` com o mesmo env vazio, 5 cargas de
`/pt-br`. Esperado: igual a hoje (caminho `MOCK_CONFIG`), sem tela de erro.

**A4. App sem as variáveis, em build.** `pnpm --filter app build && pnpm --filter app start` sem as
`NEXT_PUBLIC_FIREBASE_*`. Esperado: `/pt-br/sign-in` abre sem tela de erro em 3 cargas, e o envio do formulário
mostra o toast traduzido. Se o build da app exigir outra variável que o ambiente de QA não tem, o item vira 🔒 com o
nome da variável, e não reprovação.

**A5. Regressão com Firebase.** Com o emulador (`.env.example` copiado, que liga o emulador de propósito), o login
da landing e da app continua funcionando. O job `e2e` do CI também cobre esse caminho.

**B1. Links de verificação e de troca em `next dev`.** Pilha local com emulador (`pnpm dev`). Receita do
`signup-email-verification/test/report.md:162-166`:

- troca: conta com senha pede a troca em `/pt-br/account`; o link `verifyAndChangeEmail` sai de
  `http://127.0.0.1:9099/emulator/v1/projects/demo-next-boilerplate/oobCodes` e é aberto como
  `/pt-br/verify-email?mode=verifyAndChangeEmail&oobCode=…`. Esperado: cartão "E-mail alterado" em até 5 s, um
  `POST /auth/email-change/confirm` só;
- verificação: conta nova não verificada, link `VERIFY_EMAIL` do mesmo endpoint, aberto como
  `/pt-br/verify-email?oobCode=…`. Esperado: cartão de sucesso, um `POST` de confirmação só;
- código já gasto: reabrir o mesmo link de verificação. Esperado: cartão de erro, não "Confirmando…";
- sem `oobCode`: cartão de link inválido.

**B2. Os mesmos links em `next start`.** `pnpm --filter app build && pnpm --filter app start` contra a mesma
pilha, com links novos. Esperado: os mesmos cartões. Este é o caminho de produção; em `main` ele já funcionava
(`AUDIT.md:531-533`), então serve de prova de não regressão.

**B3. Idiomas e tema.** O cartão de sucesso da troca em `/en` e `/es`, uma vez em dark e uma em 390 px. Os
componentes não mudam de markup; a passada confere que nada se perdeu na troca da fonte de estado.

**Não observável sem infra externa:** nada. Firebase real não é necessário; o emulador cobre os dois itens.

### 9. Critérios de aceite

O `/test` gera `test/criterios-aceite.md` no formato §9.1 a partir das seções 1, 5 e 8. Casos que não podem
faltar: build sem variáveis em N cargas com controle negativo; login degradado nos 3 idiomas; `next dev` sem
variáveis; app em build sem variáveis; regressão com emulador; os quatro estados de `/verify-email` em `next dev` e
`next start`; código gasto uma vez só por montagem, inclusive em `next dev`.

---

## Etapa 2: blueprint técnico

### 10.1 `packages/auth/client.ts`

Pseudo-diff. Mantém o `MOCK_CONFIG` de desenvolvimento e a mensagem atual do erro (o teste existente casa a regex
`NEXT_PUBLIC_FIREBASE_\* environment variables`).

```ts
// novo, perto de ENV_NAME_BY_REQUIRED_CONFIG_KEY
export const AUTH_CLIENT_NOT_CONFIGURED_CODE = "auth/client-not-configured";

/** Carries a Firebase-style `code`, so `FormattedError` answers with the translated copy. */
export class AuthClientNotConfiguredError extends Error {
    readonly code = AUTH_CLIENT_NOT_CONFIGURED_CODE;

    constructor() {
        super(
            "Missing Firebase client configuration. Please set NEXT_PUBLIC_FIREBASE_* environment variables."
        );
        this.name = "AuthClientNotConfiguredError";
    }
}

export const isAuthClientConfigured = (): boolean =>
    listMissingEnvNames(readClientConfig()).length === 0 ||
    Boolean(authEmulatorOrigin()) ||
    process.env.NODE_ENV === "development";

let notConfiguredWarned = false;

const warnNotConfiguredOnce = () => {
    if (notConfiguredWarned) {
        return;
    }
    notConfiguredWarned = true;
    console.warn(
        `Firebase client not configured, sign-in is unavailable. Missing: ${listMissingEnvNames(readClientConfig()).join(", ")}`
    );
};

// Firebase delivers the first auth state asynchronously; doing the same keeps subscribers on one code path.
const notifySignedOut = (callback: (user: User | null) => void) => {
    let subscribed = true;
    queueMicrotask(() => {
        if (subscribed) {
            callback(null);
        }
    });
    return () => {
        subscribed = false;
    };
};
```

```diff
 const getFirebaseApp = () => {
     ...
-    throw new Error(
-        "Missing Firebase client configuration. Please set NEXT_PUBLIC_FIREBASE_* environment variables."
-    );
+    throw new AuthClientNotConfiguredError();
 };

 export const subscribeToAuthState = (callback: (user: User | null) => void) => {
+    if (!isAuthClientConfigured()) {
+        warnNotConfiguredOnce();
+        return notifySignedOut(callback);
+    }
     const auth = getAuthClient();
     return onAuthStateChanged(auth, callback);
 };

 export const subscribeToIdTokenState = (
     callback: (user: User | null) => void
 ) => {
+    if (!isAuthClientConfigured()) {
+        warnNotConfiguredOnce();
+        return notifySignedOut(callback);
+    }
     const auth = getAuthClient();
     return onIdTokenChanged(auth, callback);
 };
```

Pontos de atenção:

- `isAuthClientConfigured` repete a ordem de decisão de `getFirebaseApp` (`client.ts:95-115`). Se o
  `/develop` preferir, `getFirebaseApp` pode passar a usar a função para decidir entre lançar e seguir; o que não
  pode é as duas divergirem. O teste de matriz cobre os dois.
- O comentário de `notifySignedOut` é a única exceção à regra de não comentar: explica por que a notificação é
  assíncrona. Se o nome da função bastar, o `/develop` tira o comentário.
- `getIdToken` (`client.ts:248-256`) sem usuário já devolve `null`, mas só depois de `getAuthClient()`. Não há
  chamador fora do pacote (`git grep` não acha), então fica como está.

### 10.2 `packages/internationalization/translations/packages/auth/index.ts`

```diff
 // pt-br, provider.firebase.error
+                    "auth/client-not-configured":
+                        "O login não está disponível neste ambiente.",
 // en
+                    "auth/client-not-configured":
+                        "Sign-in is not available in this environment.",
 // es
+                    "auth/client-not-configured":
+                        "El inicio de sesión no está disponible en este entorno.",
```

O teste de paridade (`packages/internationalization/__tests__/parity.test.ts`) cobre os 3 idiomas. Usar a skill
`/i18n-sync`.

### 10.3 `apps/app/app/[locale]/(unauthenticated)/verify-email/(hooks)/useActionCodeOutcome.ts` (novo)

```ts
"use client";

import { useEffect, useRef, useState } from "react";

export type ActionCodeOutcome =
    | { status: "pending" }
    | { status: "success" }
    | { status: "error"; error: unknown };

export function useActionCodeOutcome(
    oobCode: string | null,
    spend: (oobCode: string) => Promise<unknown>
): ActionCodeOutcome {
    const [outcome, setOutcome] = useState<ActionCodeOutcome>({
        status: "pending",
    });
    const spentRef = useRef(false);

    // The action code is single use, so it is spent at most once per mount even though React
    // runs effects twice in development. The result comes from the promise: that double run
    // detaches the mutation observer, which would leave the screen waiting forever.
    useEffect(() => {
        if (!oobCode || spentRef.current) {
            return;
        }
        spentRef.current = true;
        spend(oobCode).then(
            () => setOutcome({ status: "success" }),
            (error: unknown) => setOutcome({ status: "error", error })
        );
    }, [oobCode, spend]);

    return outcome;
}
```

`spend` recebe `confirmXMutation.mutateAsync`, que é `observer.mutate` com `bind` no construtor
(`mutationObserver.ts:60-63`): referência estável, então o efeito não roda de novo por troca de identidade.

### 10.4 Os dois componentes

```diff
 // ConfirmEmailChangeResult.tsx
-import { useEffect, useRef } from "react";
+import { useActionCodeOutcome } from "../(hooks)/useActionCodeOutcome";
 ...
-    const submittedRef = useRef(false);
-    const { mutate } = confirmEmailChangeMutation;
-
-    // The action code is single use, ...
-    useEffect(() => { ... mutate(oobCode); }, [oobCode, mutate]);
+    const outcome = useActionCodeOutcome(
+        oobCode,
+        confirmEmailChangeMutation.mutateAsync
+    );
 ...
-    if (confirmEmailChangeMutation.isError) {
-        if (apiErrorCodeOf(confirmEmailChangeMutation.error) === "AUTH_SESSIONS_NOT_REVOKED") {
+    if (outcome.status === "error") {
+        if (apiErrorCodeOf(outcome.error) === "AUTH_SESSIONS_NOT_REVOKED") {
             ...
-                        new FormattedError(confirmEmailChangeMutation.error, locale)
+                        new FormattedError(outcome.error, locale)
 ...
-    if (confirmEmailChangeMutation.isSuccess) {
+    if (outcome.status === "success") {
```

`VerifyEmailResult.tsx` recebe a mesma troca com `confirmVerificationMutation.mutateAsync`, sem o ramo de
`AUTH_SESSIONS_NOT_REVOKED`. A guarda `!oobCode` e o cartão de link inválido ficam como estão.

### 10.5 Árvore de arquivos

```
packages/auth/
  client.ts                                          (editado)
  __tests__/firebaseClient.test.ts                   (editado)
  __tests__/clientNotConfiguredMessage.test.ts       (novo)
packages/internationalization/translations/packages/auth/index.ts   (editado)
apps/app/
  app/[locale]/(unauthenticated)/verify-email/
    (hooks)/useActionCodeOutcome.ts                  (novo)
    components/ConfirmEmailChangeResult.tsx          (editado)
    components/VerifyEmailResult.tsx                 (editado)
  __tests__/verifyEmailPage.test.tsx                 (editado)
  __tests__/authProviderWithoutFirebaseConfig.test.tsx   (novo)
```

Nenhum arquivo da lista aparece no `git status` de hoje.

### 10.6 Ordem de implementação e de commit

A ordem padrão (SDK → API → app → i18n) é por dependência. Aqui a chave de i18n é dependência do teste do pacote
`auth`, então vai primeiro.

1. `feat(internationalization): add copy for sign-in without a Firebase client`
   - `packages/internationalization/translations/packages/auth/index.ts`
2. `fix(auth): keep pages up when the Firebase client is not configured`
   - `packages/auth/client.ts`, `packages/auth/__tests__/firebaseClient.test.ts`,
     `packages/auth/__tests__/clientNotConfiguredMessage.test.ts`
3. `test(app): cover AuthProvider without Firebase client configuration`
   - `apps/app/__tests__/authProviderWithoutFirebaseConfig.test.tsx`
4. `fix(app): read email action results from the promise so dev StrictMode cannot strand them`
   - `verify-email/(hooks)/useActionCodeOutcome.ts`, os dois componentes, `apps/app/__tests__/verifyEmailPage.test.tsx`
5. `docs(features): dev-runtime-resilience`

Antes do primeiro commit, `git diff --cached --stat` tem de sair vazio. O working tree carrega cinco outras
tarefas; nenhum arquivo deste plano é compartilhado com elas.

### 10.7 Env e config

Nenhuma variável nova. Nenhuma entrada em `docs/PRE-PRODUCTION.md`. O comportamento sem
`NEXT_PUBLIC_FIREBASE_*` passa a ser: página de pé, login recusado com mensagem, `warn` no console.

### 10.8 Gates

`pnpm --filter @repo/auth test`, `pnpm --filter app test`, `pnpm --filter @repo/internationalization test`,
`typecheck` dos três, `pnpm check`. A landing não tem teste novo; `pnpm --filter web test` só precisa continuar
verde.

---

## Perguntas em aberto

Nenhuma bloqueia o `/develop`. Cada uma traz a decisão adotada pela escada da `cycle-policy`.

**P1. Sem Firebase, a landing esconde os CTAs de login ou os mantém e recusa no envio?**
Opções: (a) manter os CTAs e recusar com toast traduzido; (b) esconder "Entrar"/"Criar conta" quando
`isAuthClientConfigured()` é falso. Adotada: (a). É o menor raio: não toca o header nem o `provider.tsx` (este é de
outra tarefa), e a policy pede que a página suba, não que o login suma. (b) cabe numa tarefa futura se algum fork
quiser lançar a landing antes do Firebase.

**P2. O desenvolvimento continua com o app de fachada (`MOCK_CONFIG`) ou passa a usar o mesmo modo degradado?**
Hoje, em `next dev` sem variáveis, o login vai à rede com a chave `mock` e volta com um código do Firebase que o
dicionário não conhece, então o toast mostra o texto cru. Opções: (a) manter; (b) unificar com o caminho novo e
apagar `MOCK_CONFIG`. Adotada: (a), mudança mínima e um teste existente fixa esse contrato
(`firebaseClient.test.ts:151-169`). (b) deixaria dev e produção iguais; vale como achado de backlog.

**P3. Um deploy de produção sem as variáveis deve falhar alto (build recusado) em vez de degradar?**
Opções: (a) degradar, como neste plano; (b) exigir as variáveis no `env.ts` da landing e da app. Adotada: (a). O
`.env.example` publica as variáveis vazias como forma de recusar a feature (`cycle-policy` §3), e o `apps/web/env.ts`
é de outra tarefa. O aviso no console e a mensagem traduzida continuam apontando a causa.

**P4. Hook colocado em `verify-email/(hooks)/` ou a correção repetida nos dois componentes?**
Adotada: hook colocado. São duas ocorrências na mesma pasta com o mesmo código, abaixo do limiar de 3 da policy
para um componente compartilhado, mas repetir estado e efeito idênticos duas vezes convida as cópias a divergir. Não
vai para `apps/app/shared/hooks/`: não há terceiro caso.

**P5. O teste de integração do `AuthProvider` sem configuração vale o custo?**
Adotada: sim, um arquivo jsdom. Os testes atuais do provider mockam `@repo/auth/client` inteiro e não pegariam a
volta do `throw` no efeito. Se o mock de `firebase/auth` com o `next/navigation` duplicado do pacote `auth`
(`authProviderSessionWriteOnce.test.tsx:58-69`) ficar instável, o `/develop` registra no handoff e fica só com o
teste de unidade.

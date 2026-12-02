# Plano: indicação do último método de login usado

- **Spec:** [`spec.md`](../spec.md)
- **Triagem:** resolvida por pedido direto do usuário em 2026-12-02, sem passar por `approved` (mesmo
  precedente de `international-billing`). Spec movida para `in-progress` com `feature: last-used-sign-in-method`.
- **Rodada:** `/cycle` autônomo, branch `fix/cycle-backlog-2026-12-02` (não criada nem trocada aqui).

---

# Etapa 1: análise

## 1. Contexto

**Resumo.** Depois de entrar por qualquer método, o navegador guarda qual foi; na volta à tela de login, o
botão daquele método mostra o selo "Usado da última vez".

**Objetivo.** Quem volta depois de semanas acerta o botão de primeira, em vez de tentar a senha que não tem
ou criar uma segunda conta pelo provedor errado.

**Corte de MVP (da spec, sem reabrir):**

1. Depois de entrar por qualquer método, o navegador guarda qual foi.
2. Na volta à tela de login, o método guardado aparece com o selo, nos três idiomas e com texto acessível.
3. O selo aparece só no login, não no cadastro.
4. Sair da conta não apaga a indicação; limpar os dados do navegador apaga.

**Fora de escopo (da spec):** guardar o método no perfil, no servidor; reordenar os botões.

**Fora de escopo (desta análise):** selo nas telas de vínculo de método da conta, no convite e no desafio de
segundo fator; mudar o domínio do cookie em produção (ver "Perguntas em aberto", item 2).

### Apps impactados

| Onde | Impacto |
|------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `packages/auth` | módulo novo `lastSignInMethod.ts` (nome do cookie, tipo, leitura e escrita) + gravação em 3 mutações do `AuthProvider` |
| `apps/app` | gravação no login social; selo no `SignInForm`; leitura do cookie no `sign-in/page.tsx` |
| `apps/web` | selo no formulário de login da landing; leitura do cookie no `sign-in/page.tsx` |
| `packages/internationalization` | 1 chave do selo; o nome do cookie entra na seção de cookies da política de privacidade (3 idiomas) |
| `docs/PRE-PRODUCTION.md` | linha nova na tabela de cookies e a contagem passa de sete para oito |

A landing tem login próprio, com senha e Google (`apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx:80-152`),
e o cabeçalho dela aponta para ele (`apps/web/app/[locale]/components/header/index.tsx:245`). A spec pede o
mesmo selo nesse caso, então ele entra.

- **Área do painel:** nenhuma; são telas não autenticadas.
- **Modo de produto:** o comportamento é o mesmo em `subscription` e `simple`. No `simple` o login comum
  acontece na `apps/web`, e é por isso que a landing precisa do selo também.
- **Assinatura/plano:** não depende.
- **Dependências externas e env:** nenhuma.
- **Genérico × específico:** genérico. O cookie e o tipo ficam em `@repo/auth`, que é pacote de integração
  e é o único lugar que as duas apps importam em comum.

### 1.1 Fontes

Spec e as duas fontes que ela cita (changelog do Clerk de 2025-09-12 e plugin `last-login-method` do Better
Auth). Sem ClickUp, wiki, Figma ou print. Referências não lidas: nenhuma.

## 2. Dados (Firestore)

N/A. Nada vai para o banco; a spec deixa o perfil no servidor fora do corte.

## 3. Contrato `@repo/sdk`

N/A.

## 4. API

N/A. Nenhuma rota nova, nenhum `error.code` novo.

## 5. Front-end

### 5.1 Decisão 1: onde guardar (cookie × `localStorage`)

**Adotado: cookie de primeira parte `bp:last-sign-in-method`, escrito no navegador, sem `Domain`, 180 dias,
`SameSite=Lax`, `Secure` em HTTPS.** Valor é um de cinco tokens fixos; nenhum dado pessoal.

Por quê:

- **A spec recomenda cookie** (seção "Perguntas em aberto"), para landing e app lerem o mesmo valor.
- **Em `localhost` o cookie já é compartilhado entre as portas** 3000 e 3001 (`packages/auth/session.ts:58-69`
  documenta isso para o `access-token`). Com `localStorage`, que é por origem, a landing e a app nunca veriam
  o que a outra gravou.
- **O servidor lê o cookie.** As duas páginas de login são Server Components
  (`apps/app/app/[locale]/(unauthenticated)/sign-in/page.tsx:21-27`, `apps/web/app/[locale]/sign-in/page.tsx:16-18`),
  então o valor chega como prop no primeiro render. Isso importa na landing: o formulário dela renderiza no
  servidor mesmo com a sessão carregando (`sign-in-form-client.tsx:64-66` só esconde quando há usuário), e
  ler `localStorage` no render causaria divergência de hidratação; ler depois do mount faria o selo aparecer
  atrasado.
- **"Sair não apaga" já vale.** O logout só chama `DELETE /api/auth/session`, que limpa o `access-token`
  (`packages/auth/provider.tsx:247-253`, `532-543`). Nenhum código do repo apaga cookies em lote:
  `removeCookie` só aparece em testes (`grep removeCookie`).
- **Helper existente:** `setCookie`/`getCookie` de `@repo/shared/utils/helpers/cookies.ts:24-64`, o mesmo que
  `x-theme` usa (`apps/app/shared/lib/themePreference.ts:3,33`). TTL de 180 dias segue o de preferência
  (`themePreference.ts:5`) e o de consentimento (`packages/analytics/consent.ts:10`).

**Classificação no inventário de cookies: preferência.** Segue o precedente de `x-theme`, `x-locale` e
`sidebar_state` (`docs/PRE-PRODUCTION.md:600-602`), que lembram escolhas de interface e são gravados sem
passar pelo banner. O banner só controla medição (`packages/analytics/consent.ts:15-17`, a decisão tem
apenas `analytics`). Consequência obrigatória: o nome entra na seção "Cookies que usamos" da política de
privacidade nos três idiomas (`packages/internationalization/translations/apps/web/pages/legal/index.ts:53,113,173`)
e na lista `COOKIE_NAMES` de `packages/internationalization/__tests__/legalSections.test.ts:11-19`, que
falha se um nome sumir de algum idioma.

**Domínio.** Sem `Domain`, o cookie é do host. Em `localhost` e em deploy com landing e app no mesmo host,
as duas apps compartilham. Com `site.com` e `app.site.com`, cada front-end lembra só os logins feitos nele.
Mandar o cookie para o domínio pai exigiria levar `SESSION_COOKIE_DOMAIN` (variável de servidor,
`packages/auth/session.ts:61`) até o cliente, como `resolveConsentBootstrap` faz para o consentimento
(`packages/analytics/server.ts:27`), passando por `DesignSystemProvider` e `AuthProvider`. Fica fora pelo
menor raio de impacto e vira o item 2 das perguntas.

### 5.2 Decisão 2: onde gravar o método

Todas as entradas do repo, enumeradas com `grep` (`signIn.mutate`, `signInWithGoogle.`, `signInWithEmailLink`,
`signInWithProviderViaApi(`):

| Caminho | Tela | Passa por |
|---------|------|-----------|
| Senha | login da app | `useAuth().signIn` (`SignInForm.tsx:121-123`) |
| Senha | cadastro da app (entra logo depois de criar) | `useAuth().signIn` (`SignUpFormClient.tsx:104`) |
| Google/GitHub/Microsoft | login e cadastro da app | `signInWithProviderViaApi` (`apps/app/shared/lib/socialSignInApi.ts:39-62`) |
| Link por e-mail (retorno do link) | `sign-in/email-link` | `useAuth().signInWithEmailLink` (`EmailLinkCompletion.tsx:41,66-81`) |
| Senha e Google | login e cadastro da landing | `useAuth().signIn` / `signInWithGoogle` (`sign-in-form-client.tsx:86,137`; `sign-up-form-client.tsx:56,103`) |

**Adotado: gravar em dois lugares só.**

1. **`packages/auth/provider.tsx`, no `onSuccess` das três mutações** (`513-530`): `signIn` → `"password"`,
   `signInWithGoogle` → `"google.com"`, `signInWithEmailLink` → `"emailLink"`. Grava antes de chamar
   `onAuthSuccess`. Cobre senha e link na app, senha e Google na landing, login e cadastro.
2. **`apps/app/shared/lib/socialSignInApi.ts`, logo depois de `signInWithProvider(providerId)` resolver**
   (linha 44), ao lado do `onAccountCreated`. Cobre os três provedores sociais da app, no login e no cadastro.

Por que não nos componentes: seriam sete chamadas espalhadas em duas apps, e a próxima tela de entrada
esqueceria a oitava. Por que não com o callback por chamada (`mutate(x, { onSuccess })`): o React Query v5
descarta esse callback quando o componente desmonta antes de a mutação terminar, e a landing navega com
`router.push` (`provider.tsx:478-482`). O `onSuccess` do hook roda sempre e roda antes da navegação.

**Momento da gravação: quando o Firebase aceita o primeiro fator.** Isso inclui:

- **Conta com segundo fator:** grava antes do desafio. Senha e link: `onAuthSuccess` desvia para o desafio
  (`provider.tsx:491-494`) depois que o `onSuccess` já gravou. Social: grava antes de `exchangeForApiSession`,
  que lança `SecondFactorRequiredError` (`socialSignInApi.ts:100-103`). O desafio (`SecondFactorChallenge.tsx`)
  não precisa mudar: ele não sabe qual foi o primeiro fator e não precisa saber.
- **Sessão recusada depois do primeiro fator** (`establishSession` em `failed`, `provider.tsx:447-459`, ou a
  API recusando o login social): grava mesmo assim.

O selo responde "qual botão reconhece você", e o primeiro fator aceito já provou isso. Esperar a sessão
completa exigiria passar o método até `completeSecondFactor` (`provider.tsx:503-511`) por estado entre
páginas, e quem desistir do desafio perderia a dica que mais precisa. Alternativa registrada no item 3 das
perguntas.

Erro de credencial, popup fechado (`isPopupDismissed`, `signInMethods.ts:85-89`) e
`auth/account-exists-with-different-credential` não gravam: a mutação falha e o `onSuccess` não roda.

**Valores gravados e `analyticsMethodOf`.** Não reusar. `analyticsMethodOf` (`signInMethods.ts:71-78`) mapeia
só os provedores sociais para nomes curtos de analytics (`"github"`), mora em `apps/app` (a landing e
`packages/auth` não alcançam) e não tem valor para senha nem link. O selo precisa casar com a chave dos botões,
que já é `SocialProviderId` (`SocialSignInButtons.tsx:15,39`). Os tokens são o vocabulário do Firebase:
`"password"` (igual a `PASSWORD_PROVIDER_ID`, `signInMethods.ts:8`), `"emailLink"` e os três ids de
`packages/auth/providers.ts:1-3`.

### 5.3 Rotas e renderização

Sem rota nova. As duas páginas de login leem o cookie no servidor com `cookies()` de `next/headers` e passam
`lastSignInMethod` como prop. As duas já são dinâmicas: a da app lê `searchParams`
(`sign-in/page.tsx:21-22`) e a da landing resolve o dicionário por cabeçalho em `generateMetadata`.

O cadastro não recebe a prop, o que cumpre o critério 3 sem condição nenhuma.

### 5.4 Selo: componente, posição, a11y

- **Componente:** `Badge` do design system, variante `default` (`packages/design-system/components/ui/badge.tsx:11-12`,
  `bg-primary/10 text-primary`). É o mesmo uso do selo "Esta sessão" em
  `AccountSessionsPanel.tsx:67-69`. Um acento só, tokens, nenhuma cor nova (`docs/DESIGN.md:57,79`).
- **Onde:**
  - provedor social: dentro do botão daquele provedor (`SocialSignInButtons`, prop nova `lastUsed`);
  - senha: dentro do botão "Entrar" do formulário (`SignInForm.tsx:152-160` na app; `sign-in-form-client.tsx:110-117` na landing);
  - link por e-mail: dentro do `AuthActionLink` (`SignInForm.tsx:182-188`).
- **Posição:** o botão é `whitespace-nowrap` e centraliza ícone e rótulo (`button.tsx:8,85`). Selo em linha
  ao lado de "Continuar com Microsoft" estoura a largura do cartão em 320 px. Recomendação: selo absoluto
  sobre a borda superior direita do botão (botão com `relative`), com fundo sólido de superfície sob o tom
  do `Badge` para a borda do botão não atravessar o texto. O rótulo continua centrado e os outros botões não
  se mexem. O desenvolvedor pode escolher outra posição desde que cumpra os critérios de layout da §8.
- **Texto acessível:** o selo é texto dentro do botão, então entra no nome acessível ("Continuar com GitHub
  Usado da última vez"). Colocar `{" "}` antes do selo para o nome não colar as palavras. Sem `aria-hidden`,
  sem ícone só de cor.
- **Estado carregando:** o `Button` com `loading` esconde o conteúdo com `opacity-0` (`button.tsx:75-81`); o
  selo some junto durante o envio. Aceitável.
- **Método desligado:** se o método gravado não está disponível (provedor desligado, link por e-mail sem
  configuração), o botão não renderiza (`SocialSignInButtons.tsx:37`, `SignInForm.tsx:181`) e o selo não
  aparece em lugar nenhum. A landing só tem senha e Google; `github.com` gravado na app não mostra selo lá.
- **Valor inválido no cookie:** o parse aceita só os cinco tokens; qualquer outra coisa vira `null`.

### 5.5 Componentes por app

- `apps/app`: componente `LastUsedBadge` em `apps/app/app/[locale]/(unauthenticated)/components/`, usado pelo
  `SignInForm` e pelo `SocialSignInButtons`. `AuthActionLink` ganha `relative` na classe.
- `apps/web`: `LastUsedBadge` próprio em `apps/web/app/[locale]/sign-in/components/`. São cerca de dez linhas
  repetidas entre as duas apps; não vale um componente no design system para um uso por app.

### 5.6 i18n

Uma chave em `packages.auth`, que as duas apps já leem (`provider.tsx:331`, `SignInForm.tsx:75`):

| chave | pt-br | en | es |
|-------|-------|----|----|
| `packages.auth.lastUsedSignInMethod` | Usado da última vez | Last used | Usado por última vez |

Mais o nome `bp:last-sign-in-method` na seção "Cookies que usamos" da política (3 idiomas), com a finalidade:
lembrar a forma de entrada usada por último, sem guardar o e-mail.

## 6. Autorização e segurança

- Nenhuma rota nova; nada muda na API.
- **Valor não confiável:** o cookie é escrito pelo navegador. O servidor só aceita os cinco tokens
  (`parseLastSignInMethod`) e o valor nunca vai para HTML fora do selo, que é texto do dicionário.
- **Computador compartilhado:** o selo revela o método de quem entrou antes, nunca o e-mail. A spec aceita o
  risco, como o Clerk faz por padrão.
- **Impersonação:** N/A. A impersonação do admin não passa pela tela de login.
- **Exclusão de conta:** o cookie sobrevive à exclusão, como `x-theme`. Ele não identifica a pessoa.
- **ROPA:** sem mudança. O token não é dado pessoal e não se liga a uma conta; a política de privacidade
  declara o cookie.

## 7. Testes

Todos unitários. Nenhum precisa de emulador: o objeto é gravar e ler um cookie e renderizar um selo.

| # | Arquivo | Nível | Prova |
|---|---------|-------|-------|
| T1 | `packages/auth/__tests__/lastSignInMethod.test.ts` (novo, ambiente `node`) | função pura | `parseLastSignInMethod` aceita os 5 tokens e devolve `null` para vazio, `undefined`, valor desconhecido e caixa diferente |
| T2 | `apps/app/__tests__/lastSignInMethodCookie.test.ts` (novo, jsdom) | helper | `rememberLastSignInMethod` grava `bp:last-sign-in-method` legível por `getCookie`; gravação nova sobrescreve |
| T3 | `apps/app/__tests__/authProviderLastSignInMethod.test.tsx` (novo; harness de `authProviderSecondFactor.test.tsx`) | provider | senha aceita grava `password`; link grava `emailLink`; conta com segundo fator grava antes do desafio; credencial recusada não grava; `signOut` não apaga |
| T4 | `apps/app/__tests__/socialSignInApi.test.ts` (estender) | lib | popup aceito grava o `providerId`; popup fechado não grava; `SecondFactorRequiredError` grava |
| T5 | `apps/app/__tests__/signInLastUsedBadge.test.tsx` (novo) | componente | `lastSignInMethod="github.com"`: o botão do GitHub tem nome acessível com "Last used" e nenhum outro tem; `password` marca o "Sign in"; `emailLink` marca o link; `null` não mostra selo |
| T6 | `apps/web/__tests__/signInLastUsedBadge.test.tsx` (novo) | componente | `google.com` marca o botão do Google; `password` marca o envio; `github.com` não mostra selo |
| T7 | `packages/internationalization/__tests__/legalSections.test.ts` (estender) | dicionário | `bp:last-sign-in-method` presente nos 3 idiomas da política |
| T8 | `parity.test.ts` (existente) | dicionário | a chave nova existe nos 3 idiomas |

Os testes existentes de `SignInForm`, `SocialSignInButtons` e do formulário da landing continuam passando sem
a prop (ela é opcional).

## 8. O que o `/test` percorre no browser

Uma passada, com emulador. Contas de QA identificáveis (`qa-last-used@example.com`), listadas no relatório
para limpeza.

| Fluxo | Como produzir | Esperado |
|-------|---------------|----------|
| F1 Senha | criar conta com senha na app, sair, abrir `/pt-br/sign-in` | selo no botão "Entrar"; nenhum outro botão marcado |
| F2 Sair não apaga | depois do F1, conferir que `bp:last-sign-in-method` continua lá e recarregar | selo continua |
| F3 Link por e-mail | pedir o link, abrir o código do emulador, entrar, sair | selo no botão do link |
| F4 Social | se o emulador tiver um provedor habilitado, entrar pelo popup falso do emulador; se não, 🔒 | selo no botão daquele provedor |
| F4b Renderização social (modo degradado do F4) | gravar `bp:last-sign-in-method=github.com` pelo console e recarregar | selo no GitHub, se ele estiver habilitado; nada se não estiver |
| F5 Cadastro | com cookie gravado, abrir `/pt-br/sign-up` | nenhum selo |
| F6 Landing | depois do F1, abrir `http://localhost:3001/pt-br/sign-in` | selo no botão de envio da landing (cookie compartilhado entre portas) |
| F7 Limpar dados | apagar o cookie e recarregar | nenhum selo |
| F8 Valor inválido | gravar `bp:last-sign-in-method=xyz` | nenhum selo, sem erro no console |

- **Temas e viewports:** light, dark e 375 px no login da app e da landing, com o selo no botão mais longo
  ("Continuar com Microsoft" ou o equivalente em es). Sem estouro horizontal, rótulo centrado, contraste do
  selo legível nos dois temas.
- **Idiomas:** pt-br, en, es; o texto do selo bate com a tabela da §5.6.
- **Leitor de tela:** o nome acessível do botão marcado inclui o texto do selo, separado por espaço
  (árvore de acessibilidade do `agent-browser`).
- **Provedores sociais reais:** 🔒 sem credencial; o F4b cobre a renderização, o T4 cobre a gravação.

## 9. Critérios de aceite (rascunho; o `/test` escreve no formato §9.1)

1. Entrar com senha, sair e voltar ao login da app mostra o selo no "Entrar".
2. Entrar pelo link por e-mail grava `emailLink` e marca o botão do link.
3. Entrar com um provedor social grava o id do provedor e marca o botão dele.
4. Conta com segundo fator: o método fica gravado mesmo antes de responder o desafio.
5. O cadastro nunca mostra selo.
6. Sair não apaga o cookie; apagar o cookie remove o selo.
7. O nome acessível do botão marcado inclui "Usado da última vez" / "Last used" / "Usado por última vez".
8. Valor desconhecido no cookie não mostra selo.
9. A política de privacidade lista `bp:last-sign-in-method` nos três idiomas.
10. A landing mostra o selo para senha e Google.

---

# Etapa 2: blueprint técnico

## 10.1 Módulo compartilhado: `packages/auth/lastSignInMethod.ts` (novo)

Sem `"use client"` e sem importar `firebase`: a página do servidor importa o parse.

```ts
import { setCookie } from "@repo/shared/utils/helpers/cookies";
import { SOCIAL_PROVIDER_IDS, type SocialProviderId } from "./providers";

export const LAST_SIGN_IN_METHOD_COOKIE = "bp:last-sign-in-method";

export const PASSWORD_SIGN_IN_METHOD = "password";
export const EMAIL_LINK_SIGN_IN_METHOD = "emailLink";

export type SignInMethod =
    | typeof PASSWORD_SIGN_IN_METHOD
    | typeof EMAIL_LINK_SIGN_IN_METHOD
    | SocialProviderId;

const SIGN_IN_METHODS: readonly string[] = [
    PASSWORD_SIGN_IN_METHOD,
    EMAIL_LINK_SIGN_IN_METHOD,
    ...SOCIAL_PROVIDER_IDS,
];

const LAST_SIGN_IN_METHOD_TTL_SECONDS = 180 * 24 * 60 * 60;

export function parseLastSignInMethod(raw: string | null | undefined): SignInMethod | null {
    return raw && SIGN_IN_METHODS.includes(raw) ? (raw as SignInMethod) : null;
}

export function rememberLastSignInMethod(method: SignInMethod): void {
    setCookie(LAST_SIGN_IN_METHOD_COOKIE, method, LAST_SIGN_IN_METHOD_TTL_SECONDS);
}
```

Exportar em `packages/auth/package.json`: `"./last-sign-in-method": "./lastSignInMethod.ts"`.

`setCookie` já sai cedo sem `window` (`cookies.ts:30-32`) e decide `Secure` pela página (`cookies.ts:34`).

## 10.2 Gravação no provider: `packages/auth/provider.tsx`

```diff
+import {
+    EMAIL_LINK_SIGN_IN_METHOD,
+    PASSWORD_SIGN_IN_METHOD,
+    rememberLastSignInMethod,
+    type SignInMethod,
+} from "./lastSignInMethod";
+import { GOOGLE_PROVIDER_ID } from "./providers";
 ...
-    const onAuthSuccess = async (credential: UserCredential) => {
+    const onAuthSuccess = async (credential: UserCredential) => {
         const session = await establishSession(credential);
 ...
+    const onSignedInWith =
+        (method: SignInMethod) => (credential: UserCredential) => {
+            rememberLastSignInMethod(method);
+            return onAuthSuccess(credential);
+        };
+
     const signInMutation = useMutation({
         mutationFn: signIn,
         onError: ...,
-        onSuccess: onAuthSuccess,
+        onSuccess: onSignedInWith(PASSWORD_SIGN_IN_METHOD),
     });
     const signInWithGoogleMutation = useMutation({
 ...
-        onSuccess: onAuthSuccess,
+        onSuccess: onSignedInWith(GOOGLE_PROVIDER_ID),
     });
     const signInWithEmailLinkMutation = useMutation({
         mutationFn: signInWithEmailLinkCode,
-        onSuccess: onAuthSuccess,
+        onSuccess: onSignedInWith(EMAIL_LINK_SIGN_IN_METHOD),
     });
```

Se valer um comentário, uma linha sobre o porquê (grava no primeiro fator, antes do segundo fator e da
navegação). Sem citar plano nem etapa.

## 10.3 Gravação social na app: `apps/app/shared/lib/socialSignInApi.ts`

```diff
+import { rememberLastSignInMethod } from "@repo/auth/last-sign-in-method";
 ...
     const result = await signInWithProvider(providerId);
+    rememberLastSignInMethod(providerId);
 
     // Reported here and not after the API exchange: ...
     if (isNewAccount(result)) {
```

## 10.4 Leitura no servidor

`apps/app/app/[locale]/(unauthenticated)/sign-in/page.tsx`:

```diff
+import {
+    LAST_SIGN_IN_METHOD_COOKIE,
+    parseLastSignInMethod,
+} from "@repo/auth/last-sign-in-method";
+import { cookies } from "next/headers";
 ...
 export default async function SignIn({ searchParams }: SignInProps) {
     const { redirect } = await searchParams;
+    const cookieStore = await cookies();
+    const lastSignInMethod = parseLastSignInMethod(
+        cookieStore.get(LAST_SIGN_IN_METHOD_COOKIE)?.value
+    );
 
     return (
-        <SignInForm redirect={typeof redirect === "string" ? redirect : null} />
+        <SignInForm
+            lastSignInMethod={lastSignInMethod}
+            redirect={typeof redirect === "string" ? redirect : null}
+        />
     );
 }
```

`apps/web/app/[locale]/sign-in/page.tsx` e `components/sign-in-form.tsx`: a página fica `async`, lê do
mesmo jeito e passa `lastSignInMethod` por `SignInForm` até `SignInFormClient`.

## 10.5 Selo na app

Árvore:

```
apps/app/app/[locale]/(unauthenticated)/
  components/
    LastUsedBadge.tsx          novo
    SocialSignInButtons.tsx    prop lastUsed
    AuthActionLink.tsx         "relative" na classe
  sign-in/
    page.tsx                   lê o cookie
    components/SignInForm.tsx  prop lastSignInMethod
```

`LastUsedBadge.tsx` (esboço; a posição final segue a §5.4):

```tsx
import { Badge } from "@repo/design-system/components/ui/badge";
import { getDictionary } from "@repo/internationalization/client";

export function LastUsedBadge() {
    const { dictionary } = getDictionary();
    return (
        <>
            {" "}
            <span className="absolute -top-2.5 right-3 rounded-full bg-card">
                <Badge>{dictionary.packages.auth.lastUsedSignInMethod}</Badge>
            </span>
        </>
    );
}
```

`SocialSignInButtons.tsx`:

```diff
 type SocialSignInButtonsProps = {
     ...
+    readonly lastUsed?: SignInMethod | null;
 };
 ...
         <Button
-            className="w-full"
+            className="relative w-full"
 ...
             <ProviderIcon providerId={providerId} />
             {labels[providerId]}
+            {lastUsed === providerId ? <LastUsedBadge /> : null}
         </Button>
```

`SignInForm.tsx`:

```diff
 type SignInFormProps = {
     redirect?: string | null;
+    lastSignInMethod?: SignInMethod | null;
 };
 ...
-                    <Button className="mt-2 w-full" ...>
+                    <Button className="relative mt-2 w-full" ...>
                         {signInCopy.form.submit}
+                        {lastSignInMethod === PASSWORD_SIGN_IN_METHOD ? <LastUsedBadge /> : null}
                     </Button>
 ...
                 <SocialSignInButtons
+                    lastUsed={lastSignInMethod}
 ...
                     <AuthActionLink ...>
                         <MailIcon aria-hidden className="size-4" />
                         {signInCopy.emailLink}
+                        {lastSignInMethod === EMAIL_LINK_SIGN_IN_METHOD ? <LastUsedBadge /> : null}
                     </AuthActionLink>
```

`SignUpFormClient.tsx` não muda.

## 10.6 Selo na landing

`apps/web/app/[locale]/sign-in/components/LastUsedBadge.tsx` igual ao da app. Em
`sign-in-form-client.tsx`: prop `lastSignInMethod`, `relative` no botão de envio e no do Google, selo quando
o valor é `password` ou `google.com`. `sign-up-form-client.tsx` não muda (tem hunks de outro pacote desta
rodada no working tree; não tocar).

## 10.7 i18n

`packages/internationalization/translations/packages/auth/index.ts`, no nível de `provider` em cada idioma
(linhas 2, 49, 96):

```diff
 "pt-br": {
+    lastUsedSignInMethod: "Usado da última vez",
     provider: { ... },
 en: {
+    lastUsedSignInMethod: "Last used",
 es: {
+    lastUsedSignInMethod: "Usado por última vez",
```

`translations/apps/web/pages/legal/index.ts:53,113,173`: incluir o cookie na frase dos cookies de
preferência, por exemplo (pt-br) "bp:last-sign-in-method lembra a forma de entrada que você usou por último,
sem guardar o e-mail;". Versões en/es equivalentes. `legalSections.test.ts`: `"bp:last-sign-in-method"` em
`COOKIE_NAMES`.

## 10.8 Documentação

`docs/PRE-PRODUCTION.md:591-603`: linha nova
`| bp:last-sign-in-method | packages/auth/lastSignInMethod.ts | preferência |` e a contagem de "sete gravados
pelo próprio repositório" passa a oito. Contar no código antes de escrever, como o próprio documento pede.

## 10.9 Ordem de implementação e commits

Sem SDK e sem API.

1. `feat(auth): remember the last used sign-in method in a cookie`: `lastSignInMethod.ts`, export no
   `package.json`, gravação no `provider.tsx`, T1.
2. `feat(app): record social sign-in method`: `socialSignInApi.ts` + T2, T3, T4. (T3 testa o provider, mas
   mora em `apps/app` porque é lá que o harness jsdom existe.)
3. `feat(app): show last used badge on sign-in`: `page.tsx`, `SignInForm`, `SocialSignInButtons`,
   `AuthActionLink`, `LastUsedBadge` + T5.
4. `feat(web): show last used badge on sign-in`: página, formulário, `LastUsedBadge` + T6.
5. `feat(internationalization): last used badge copy and cookie disclosure`: chave + política + T7.
6. `docs: list last sign-in method cookie`: `PRE-PRODUCTION.md`.
7. `docs(features): last-used-sign-in-method` por último.

## 10.10 Env e infra

Nenhuma variável nova, nenhum pré-requisito de infra e nada para `docs/PRE-PRODUCTION.md` além da linha do
inventário. O item 2 das perguntas só vira pendência de infra se for adotado.

---

# Perguntas em aberto

1. **Cookie ou `localStorage`?**
   - Opções: (a) cookie de primeira parte; (b) `localStorage`.
   - **Adotado: (a).** A spec recomenda. O servidor lê no primeiro render, sem divergência de hidratação, e
     landing e app compartilham o valor em `localhost` e no mesmo host. Custo: o nome entra na política de
     privacidade e no inventário como cookie de preferência.

2. **Compartilhar entre `site.com` e `app.site.com` em produção?**
   - Opções: (a) cookie do host, sem `Domain` (cada front-end lembra os próprios logins quando estão em
     subdomínios diferentes); (b) gravar com `SESSION_COOKIE_DOMAIN`, levando o valor do servidor até o
     `AuthProvider` pelo `DesignSystemProvider`, como o consentimento já faz.
   - **Adotado: (a).** Menor raio: (b) mexe em `@repo/design-system` e na assinatura do `AuthProvider`. A
     perda só aparece com subdomínios distintos e não quebra nada; o selo só deixa de aparecer na outra
     app. Fica como evolução se algum fork pedir.

3. **Quando gravar: primeiro fator aceito ou sessão completa?**
   - Opções: (a) assim que o Firebase aceita a credencial, antes do segundo fator e mesmo se a sessão for
     recusada; (b) só depois do cookie de sessão gravado, levando o método até `completeSecondFactor`.
   - **Adotado: (a).** O selo diz qual botão reconhece a pessoa, e o primeiro fator já provou isso. (b) pede
     estado entre a tela de login e a do desafio, e quem desistir do desafio fica sem a dica.

4. **Gravar também no cadastro?**
   - Opções: (a) sim, todo cadastro que entra na conta grava; (b) só o login grava.
   - **Adotado: (a).** O problema da spec é quem "entrou com GitHub no primeiro dia", e o primeiro dia é o
     cadastro. O corte proíbe o selo no cadastro, não a gravação. Sai de graça porque o cadastro passa pelas
     mesmas funções.

5. **Selo na landing?**
   - **Adotado: sim**, para senha e Google, os dois métodos que a landing oferece. A spec pede o selo se a
     landing tiver login próprio, e ela tem.

6. **Reusar `analyticsMethodOf`?**
   - **Adotado: não.** Ele só cobre provedores sociais, mora em `apps/app` e usa nomes que não casam com as
     chaves dos botões. Os tokens gravados são os ids do Firebase (`password`, `emailLink`, `google.com`,
     `github.com`, `microsoft.com`).

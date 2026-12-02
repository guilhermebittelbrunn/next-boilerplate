# Plano: api-url-missing-handling

Tarefa direta, sem spec. Junta duas linhas da fila autônoma de `specs/reference/AUDIT.md`:

- a 3, `app-api-url-client-loop` (`AUDIT.md:918`), que é o C3 reprovado no `/test` de `small-runtime-fixes-2`
  (`docs/features/small-runtime-fixes-2/test/criterios-aceite.md:39`, `test/report.md:121-155`);
- a 8, `web-api-url-required` (`AUDIT.md:923`).

Fica fora, por decisão do usuário: a E25 (laço entre painel e login com a URL configurada e a API fora do ar,
`AUDIT.md:1216`).

Pré-requisito de infra: nenhum. Nenhuma env nova, nenhum serviço, nenhuma dependência.

## Etapa 1: análise

### 1. Contexto, objetivo e corte

**Problema 1 (app).** Com `NEXT_PUBLIC_API_URL` vazia e um usuário do Firebase ainda em memória no navegador, a
tela de login entra em laço: o `useSignedInRedirect` grava o cookie por `POST /api/auth/session`
(`apps/app/shared/hooks/useSignedInRedirect.ts:35`) e navega para o painel (`:89`); o layout autenticado não
consegue confirmar a sessão sem a API e devolve para o login, onde o hook roda de novo. O `/test` mediu mais de
60 voltas em 12 s (`report.md:132-137`). O proxy já não participa: sem a URL ele não manda para casa quem abre
uma rota pública (`apps/app/proxy.ts:271-279`, `canConfirmSession`).

O mesmo cenário tem um segundo caminho, que o `/test` não mediu mas que se lê no código: o login pelo próprio
formulário. O provider grava o cookie pela mesma rota (`packages/auth/provider.tsx:141-154`), mostra "Login
realizado!" e navega em página cheia (`provider.tsx:468-479`); o layout devolve ao login e só então o hook (com a
correção) desloga. Não é laço, mas a pessoa vê um sucesso seguido do formulário de novo.

**Problema 2 (landing).** O cliente da landing passa `process.env.NEXT_PUBLIC_API_URL as string` ao SDK
(`apps/web/shared/lib/client.ts:4`). Sem a variável o axios resolve o caminho contra a própria origem e a
chamada bate na landing (o mesmo defeito que `small-runtime-fixes-2` corrigiu na app, `plan.md:51-52` daquela
feature). Na landing, a variável é opcional (`apps/web/env.ts:16`) e o `.env.example` a publica vazia
(`apps/web/.env.example:49`). Os dois formulários que chamam a API pelo `apiClient` são o cadastro
(`sign-up-form-client.tsx:47`, `authApi.signUp`) e o contato (`contact-form-client.tsx:61`, `contact.send`). O
catálogo de planos já se protege (`apps/web/shared/lib/planCatalog.ts:40`).

**Objetivo.**

1. App: sem a URL, a tela de login e a de cadastro não navegam sozinhas; a pessoa vê o formulário. O login pelo
   formulário termina com um aviso, sem navegar.
2. Landing: sem a URL, o cliente recusa a chamada como o da app, e cadastro e contato mostram o canal como
   indisponível, sem chamar a própria origem.
3. Com a URL, nada muda nas duas apps.

**Corte de MVP.**

- App: o hook sai antes de gravar o cookie quando não há URL (desloga o cliente do Firebase, como o ramo
  `failed` já faz em `useSignedInRedirect.ts:79-81`), e a rota `POST /api/auth/session` da app recusa gravar o
  cookie sem a URL. A recusa na rota é a correção na raiz: a app não emite uma sessão que não tem como
  confirmar, o mesmo critério que o proxy usa. Ela cobre o hook, o login pelo formulário e o login social de
  uma vez.
- Landing: o cliente ganha o mesmo interceptor da app; as páginas de contato e de cadastro recebem
  `available` calculado no servidor, no molde que o contato já usa (`contact/page.tsx:17`).

**Fora do escopo.**

- E25 (API fora do ar com a URL configurada).
- Login da landing: não usa o `apiClient` (`sign-in-form-client.tsx` só chama o provider) e grava a sessão pela
  rota da própria landing, que sem a URL trata a sessão como `unknown` e segue
  (`packages/sdk/src/client/sessionAuthority.ts:67-70`). Não tem laço: o efeito de `:58-62` manda para a home
  da landing, que é pública. Fica como está.
- Botão "Google" do cadastro da landing: não passa pelo `apiClient`; continua visível.
- Copy específica para o toast do login da app sem a URL: o provider ignora o código da recusa e mostra
  `session.notEstablished` (`provider.tsx:493-500`). Trocar isso pede mexer em `packages/auth` (pergunta 2).
- Tornar `NEXT_PUBLIC_API_URL` obrigatória no `env.ts` de qualquer app (a política pede modo degradado e build
  sem a env, `.claude/cycle-policy.md` §3).
- Extrair o interceptor para o `@repo/sdk`: são dois call sites; a política só manda subir para o componente
  compartilhado a partir de três (pergunta 3).

### 1.1 Fontes

- `specs/reference/AUDIT.md:918`, `:923` e `:931-935` (escopo, critério e a recomendação para a landing).
- `docs/features/small-runtime-fixes-2/test/report.md:121-155` (medição do laço, causa e correção sugerida) e
  `test/criterios-aceite.md:39-46` (texto do C3).
- `.claude/cycle-policy.md` §3 (string vazia é ausência, modo degradado testado).

Referências não lidas: nenhuma.

### 1.2 Apps, área e modo de produto

| item | resposta |
|------|----------|
| apps | `apps/app` (hook, rota de sessão, helper), `apps/web` (cliente, env, contato, cadastro), `packages/internationalization` (copy nova do cadastro e um `apiErrors`), `docs/SETUP.md` (uma linha) |
| área do painel | nenhuma; são as telas públicas de login e cadastro da app |
| modo de produto | igual em `subscription` e `simple`: o hook e a rota não leem o modo. No `simple` a landing é onde o usuário comum opera, então o cadastro indisponível pesa mais lá |
| assinatura | não depende |
| genérico × específico | genérico, mas fica em `apps/*` (é configuração de cada app) |

### 2. Dados (Firestore)

N/A.

### 3. Contrato `@repo/sdk`

N/A. Nenhum DTO ou action muda. O `Client` continua recebendo a URL como hoje.

### 4. API

`apps/api`: N/A. A rota que muda é um route handler da própria app (`apps/app/app/api/auth/session/route.ts`),
que hoje delega tudo a `sessionPOST` (`:10-12`).

| rota | método | condição | resposta |
|------|--------|----------|----------|
| `apps/app` `/api/auth/session` | `POST` | `NEXT_PUBLIC_API_URL` ausente ou vazia | `503` `{ error: { code: "API_NOT_CONFIGURED" } }`, sem chamar `sessionPOST` |
| idem | `POST` | com a URL | inalterado |
| idem | `DELETE` | qualquer | inalterado (sair continua funcionando sem a API) |

O nome segue a família `*_NOT_CONFIGURED` do catálogo (`PAYMENTS_NOT_CONFIGURED`, `EMAIL_NOT_CONFIGURED`,
`STORAGE_NOT_CONFIGURED`, `packages/internationalization/translations/packages/shared/utils.ts:101`, `:146`,
`:180`). O status `503` existe em `HTTP_STATUS.SERVICE_UNAVAILABLE` (`packages/shared/utils/helpers/httpStatus.ts:15`).
O código ganha entrada em `apiErrors` nos três idiomas (`docs/review-checklist.md:82`), mesmo que hoje o provider
mostre `notEstablished` no lugar dele.

A rota `/api/auth/session/refresh` fica como está: ela desliza um cookie que já existe, e o hook deslogando o
cliente já tira o caminho que navega.

### 5. Front

**App.**

| arquivo | mudança |
|---------|---------|
| `apps/app/shared/lib/apiUrl.ts` (novo) | `configuredApiUrl()` lê `process.env.NEXT_PUBLIC_API_URL \|\| ""` na hora da chamada. Lido na chamada para o teste poder trocar a env com `vi.stubEnv` sem `resetModules`; no bundle o Next substitui o valor no build do mesmo jeito |
| `apps/app/shared/lib/client.ts:8` | `const apiUrl = configuredApiUrl();` (o resto do arquivo fica igual) |
| `apps/app/shared/hooks/useSignedInRedirect.ts:70` | antes de `establishSession`, `if (!configuredApiUrl()) { await logout().catch(() => null); return; }` |
| `apps/app/app/api/auth/session/route.ts:10` | o `POST` recusa com `503` `API_NOT_CONFIGURED` sem a URL |

Por que deslogar e não só sair do efeito: com `user` presente, o `SignInForm` mostra o `FullScreenLoader` e não o
formulário (`SignInForm.tsx:97-99`). Ficar parado com o loader seria trocar o laço por uma tela travada.

O que acontece depois do `logout()`: ele só desliga o Firebase no cliente (`packages/auth/client.ts:275-278`) e o
cookie compartilhado fica, de propósito (`provider.tsx:403`, "Never clear the shared cookie here"). O provider só
adota a sessão do cookie uma vez por carga de página (`bootstrapAttemptedRef`, `provider.tsx:395-400`). Então,
num reload, a sequência esperada é: um `POST /api/auth/custom-token`, o usuário volta em memória, o hook desloga,
o formulário aparece. Uma ida por carga, sem navegação. Isso é o que o `/test` mede.

**Landing.**

| arquivo | mudança |
|---------|---------|
| `apps/web/shared/lib/apiUrl.ts` (novo) | `configuredApiUrl()`, igual ao da app |
| `apps/web/shared/lib/client.ts` | espelha `apps/app/shared/lib/client.ts`: lê `configuredApiUrl()` e, sem URL, registra um interceptor que lança `AxiosError` `ERR_API_URL_NOT_CONFIGURED` e escreve no console uma vez a mensagem que nomeia a variável e `apps/web/.env.local` |
| `apps/web/package.json` | declarar `axios` com a mesma faixa da app (`apps/app/package.json:26`, `^1.21.1`); a landing hoje não declara. Atualizar o lock só com a ligação do importer e conferir `pnpm install --frozen-lockfile`, como `small-runtime-fixes-2` fez na app |
| `apps/web/env.ts:29` | `NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL \|\| undefined`, como `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_DOCS_URL` em `:31-32` |
| `apps/web/app/[locale]/contact/page.tsx:17` | `available={getBrand().supportEmail !== null && Boolean(configuredApiUrl())}` |
| `apps/web/app/[locale]/sign-up/page.tsx:17` | `<SignUpForm available={Boolean(configuredApiUrl())} />` |
| `apps/web/app/[locale]/sign-up/components/sign-up-form.tsx` | repassa `available` |
| `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx` | prop `readonly available: boolean` (obrigatória, no molde de `ContactFormClient`, `contact-form-client.tsx:29-31`). Com `false`, o bloco `<Form>` e o divisor "ou continue com" dão lugar a um aviso com título e descrição (mesma marcação do aviso do contato, `contact-form-client.tsx:79-89`); o botão Google e o link "Já tem conta?" ficam |

O contato reaproveita a copy que já tem (`contact.hero.unavailable`, "Canal de contato indisponível / No momento
não é possível enviar mensagens por este formulário"). Ela serve para os dois motivos.

Estados: o aviso de indisponível é estático; carregando e erro seguem como hoje. Sem lista, sem tabela.

### 6. i18n

Chaves novas, nos três idiomas:

```
apps.web.pages.signUp.unavailable.title
apps.web.pages.signUp.unavailable.description
packages.shared.utils.apiErrors.API_NOT_CONFIGURED   (o caminho real é o de translations/packages/shared/utils.ts)
```

| chave | pt-br | en | es |
|-------|-------|----|----|
| `signUp.unavailable.title` | Cadastro por e-mail indisponível | Email sign-up unavailable | Registro por correo no disponible |
| `signUp.unavailable.description` | No momento não é possível criar uma conta com e-mail e senha. Tente novamente mais tarde. | You can't create an account with email and password right now. Please try again later. | En este momento no es posible crear una cuenta con correo y contraseña. Inténtalo de nuevo más tarde. |
| `apiErrors.API_NOT_CONFIGURED` | O painel não está disponível neste ambiente. | The dashboard is not available in this environment. | El panel no está disponible en este entorno. |

Arquivos: `packages/internationalization/translations/apps/web/pages/signUp/index.ts` e
`packages/internationalization/translations/packages/shared/utils.ts`. Rodar `/i18n-sync` para a paridade.

### 7. Autorização e segurança

- A recusa da rota é no servidor (regra de ouro 4); o hook é a parte do cliente que evita a ida à rede.
- Nenhum cookie novo, nenhuma sessão nova. Sem a URL, a app deixa de emitir o cookie em vez de emitir um que não
  confirma.
- Impersonação: N/A (não há painel acessível sem a API).
- A mensagem do console nomeia a variável, sem valor nem segredo.

### 8. Testes

Todos unitários, no nível mais barato. Nenhum exige emulador.

| arquivo | nível | o que prova |
|---------|-------|-------------|
| `apps/app/__tests__/useSignedInRedirect.test.tsx` (caso novo) | hook, `vi.stubEnv("NEXT_PUBLIC_API_URL", "")` e também `undefined` | com usuário em memória e sem a URL: `fetch` não é chamado, `logout` é chamado uma vez, `window.location.replace` não é chamado. Os casos existentes passam a fazer `vi.stubEnv` com uma URL no `beforeEach` |
| `apps/app/__tests__/authSessionRouteApiUrl.test.ts` (novo) | rota, `vi.mock("@repo/auth/session-routes")` e `vi.mock("@/lib/server/sessionAuthority")` | sem a URL (vazia e ausente): `POST` responde `503` com `error.code === "API_NOT_CONFIGURED"` e `sessionPOST` não é chamado; com a URL: delega a `sessionPOST`; `DELETE` delega nos dois casos |
| `apps/web/__tests__/apiClientUrl.test.ts` (novo) | módulo, copia `apps/app/__tests__/apiClientUrl.test.ts` | sem a variável e com `""`: a chamada rejeita com `ERR_API_URL_NOT_CONFIGURED`, o adapter falso não é chamado, `console.error` uma vez; com a URL: `baseURL` é a URL e o adapter é chamado |
| `apps/web/__tests__/contactPageAvailability.test.tsx` (ajuste) | página | os casos atuais passam a stubar a URL; caso novo: inbox válida e URL vazia ou ausente dá `available === false` |
| `apps/web/__tests__/signUpPageAvailability.test.tsx` (novo) | página, no molde do de contato | `available` é `true` com a URL e `false` com `""` e sem ela |
| `apps/web/__tests__/signUpFormUnavailable.test.tsx` (novo) | componente | com `available={false}`: o aviso aparece com o texto do dicionário, não há campo de e-mail nem botão de enviar, o botão Google continua; `apiClient.authApi.signUp` não é chamado |
| testes de cadastro existentes da landing (`signUpAnalytics`, `signUpFormApi`, `signUpFormSubmitLock`, `signUpFormValidation`, `signUpVerificationCode`) | ajuste mecânico | passam `available` nas 9 renderizações (`grep -n "<SignUpFormClient" apps/web/__tests__`) |
| `packages/internationalization/__tests__/parity.test.ts` | já existe | cobre as chaves novas |

### 8.1 O que o `/test` percorre

Fluxos no navegador, com o emulador e a `api` no ar:

1. **C3 de `small-runtime-fixes-2`, repetido.** Subir `app` com a URL, entrar com a conta comum do seed, parar a
   `app`, subir de novo com `NEXT_PUBLIC_API_URL=""`, abrir `/pt-br` no mesmo navegador. Esperado: um 307 para
   `/pt-br/sign-in`, o formulário aparece e a aba de rede fica parada por 10 s (nenhum `GET /pt-br` repetido). Um
   reload faz no máximo um `POST /api/auth/custom-token` e nenhuma navegação.
2. **Login pelo formulário sem a URL.** Na mesma `app`, enviar o formulário: `POST /api/auth/session` responde
   `503` `API_NOT_CONFIGURED`, aparece o toast `session.notEstablished` traduzido, a URL não muda.
3. **Com a URL**: abrir `/pt-br/sign-in` logado leva a `/pt-br` (o C3 do lado "com a variável").
4. **Landing sem a URL** (`apps/web` com `NEXT_PUBLIC_API_URL=""`): `/pt-br/contact` mostra "Canal de contato
   indisponível" mesmo com `NEXT_PUBLIC_APP_SUPPORT_EMAIL` válido; `/pt-br/sign-up` mostra o aviso novo no lugar
   do formulário de e-mail, com o botão Google e o link de login. Nenhuma requisição XHR para a origem da landing
   além das rotas `/api/auth/*` dela.
5. **Landing com a URL**: contato e cadastro mostram o formulário como hoje.
6. **Build**: `pnpm --filter web build` e `pnpm --filter app build` com a variável vazia passam.

Cobertura visual: o aviso novo do cadastro e o do contato em pt-br, en e es; claro e escuro; 390 px e desktop. As
telas da app (passos 1 a 3) bastam em pt-br, claro, desktop, mais o toast do passo 2 nos três idiomas.

### 9. Critérios de aceite

- **A1.** Sem `NEXT_PUBLIC_API_URL` (vazia ou ausente), com usuário do Firebase em memória, a tela de login da app
  mostra o formulário e não navega sozinha; o reload não navega.
- **A2.** Sem a URL, o login pelo formulário da app termina com o aviso `session.notEstablished` e sem
  navegação; `POST /api/auth/session` responde `503` `API_NOT_CONFIGURED`.
- **A3.** Com a URL, o login e o redirecionamento de quem já está logado funcionam como hoje; `pnpm e2e` passa.
- **W1.** Sem a URL, o `apiClient` da landing recusa toda chamada com `ERR_API_URL_NOT_CONFIGURED`, sem sair
  para a rede, e escreve no console uma vez a mensagem que nomeia a variável.
- **W2.** Sem a URL, contato e cadastro por e-mail da landing aparecem como indisponíveis nos três idiomas, em
  claro, escuro e celular.
- **W3.** Com a URL, contato e cadastro funcionam como hoje.
- **B1.** `pnpm --filter app build` e `pnpm --filter web build` passam com a variável vazia.

## Etapa 2: blueprint

### 10.1 `apps/app/shared/lib/apiUrl.ts` (novo) e `apps/web/shared/lib/apiUrl.ts` (novo)

```ts
export function configuredApiUrl(): string {
    return process.env.NEXT_PUBLIC_API_URL || "";
}
```

### 10.2 `apps/app/shared/lib/client.ts`

```diff
+import { configuredApiUrl } from "@/shared/lib/apiUrl";
 ...
-const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";
+const apiUrl = configuredApiUrl();
```

### 10.3 `apps/app/shared/hooks/useSignedInRedirect.ts`

```diff
+import { configuredApiUrl } from "@/shared/lib/apiUrl";
 ...
         (async () => {
+            if (!configuredApiUrl()) {
+                await logout().catch(() => null);
+                return;
+            }
             const session = await establishSession(user);
```

O JSDoc do hook (`:50-56`) ganha uma frase: sem a URL da API o painel não confirma nenhuma sessão, então o
cliente é deslogado e o formulário aparece. Sem comentário novo no corpo.

### 10.4 `apps/app/app/api/auth/session/route.ts`

```ts
import { sessionDELETE, sessionPOST } from "@repo/auth/session-routes";
import { HTTP_STATUS } from "@repo/shared/utils";
import { sessionAuthority } from "@/lib/server/sessionAuthority";
import { configuredApiUrl } from "@/shared/lib/apiUrl";

export function POST(request: Request) {
    // Without the API the panel layouts cannot confirm any session, so minting one would
    // only send the browser back and forth between the panel and sign-in.
    if (!configuredApiUrl()) {
        return Response.json(
            { error: { code: "API_NOT_CONFIGURED" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }
    return sessionPOST(request, sessionAuthority);
}
```

Conferir que `HTTP_STATUS` sai de `@repo/shared/utils` (o SDK importa assim em
`packages/sdk/src/client/sessionAuthority.ts:6`) e que `apps/app/package.json` já declara `@repo/shared`.

Resposta sem a URL:

```json
HTTP/1.1 503
{ "error": { "code": "API_NOT_CONFIGURED" } }
```

| `error.code` | status | quando |
|--------------|--------|--------|
| `API_NOT_CONFIGURED` | 503 | `POST /api/auth/session` da app sem `NEXT_PUBLIC_API_URL` |

### 10.5 `apps/web/shared/lib/client.ts`

```ts
import { Client } from "@repo/sdk/src/client/index";
import { AxiosError } from "axios";
import { configuredApiUrl } from "@/shared/lib/apiUrl";

const API_URL_NOT_CONFIGURED_CODE = "ERR_API_URL_NOT_CONFIGURED";
const API_URL_NOT_CONFIGURED_MESSAGE =
    "NEXT_PUBLIC_API_URL is not set, so the landing cannot reach the API. Set it in apps/web/.env.local.";

const apiUrl = configuredApiUrl();

export const apiClient = new Client({ url: apiUrl, project: "web", context: "common" });

// Without a base URL axios resolves the path against the page itself, so the call would hit
// the landing's own server and come back as HTML or a 404 instead of failing.
if (!apiUrl) {
    let reported = false;
    apiClient.restClient.interceptors.request.use(() => {
        if (!reported) {
            reported = true;
            console.error(API_URL_NOT_CONFIGURED_MESSAGE);
        }
        throw new AxiosError(API_URL_NOT_CONFIGURED_MESSAGE, API_URL_NOT_CONFIGURED_CODE);
    });
}
```

### 10.6 `apps/web/env.ts`

```diff
-        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
+        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || undefined,
```

O schema `z.string().optional()` de `:16` fica. `planCatalog.ts:40` e `proxy.ts:38` já tratam `undefined`.

### 10.7 Páginas e formulário da landing

```diff
 // contact/page.tsx
-    return <ContactForm available={getBrand().supportEmail !== null} />;
+    return (
+        <ContactForm
+            available={getBrand().supportEmail !== null && Boolean(configuredApiUrl())}
+        />
+    );

 // sign-up/page.tsx
-    return <SignUpForm />;
+    return <SignUpForm available={Boolean(configuredApiUrl())} />;

 // sign-up/components/sign-up-form.tsx
-export const SignUpForm = () => <SignUpFormClient />;
+export const SignUpForm = ({ available }: { readonly available: boolean }) => (
+    <SignUpFormClient available={available} />
+);
```

No `sign-up-form-client.tsx`, com `available === false`, renderizar no lugar do `<Form>` e do divisor:

```tsx
<div className="flex flex-col gap-2">
    <h2 className="font-semibold text-lg tracking-tight">
        {dictionary.apps.web.pages.signUp.unavailable.title}
    </h2>
    <p className="text-muted-foreground text-sm">
        {dictionary.apps.web.pages.signUp.unavailable.description}
    </p>
</div>
```

O `useMutation` e o `useForm` continuam sendo chamados sempre (regra dos hooks); só a marcação muda.

### 10.8 `docs/SETUP.md:69`

Completar a linha de `NEXT_PUBLIC_API_URL`: sem ela, a app não deixa entrar no painel (o login mostra o
formulário) e a landing mostra cadastro por e-mail e contato como indisponíveis.

### 10.9 Ordem de implementação e commits

Sem SDK nem `apps/api`. Ordem:

1. `fix(app): stop the sign-in redirect loop without NEXT_PUBLIC_API_URL` (helper `apiUrl.ts`, `client.ts`,
   hook, rota de sessão, os dois testes da app).
2. `fix(web): refuse API calls when NEXT_PUBLIC_API_URL is missing` (helper, `client.ts`, `env.ts`,
   `package.json` e lock, teste do cliente).
3. `fix(web): show contact and email sign-up as unavailable without the API` (páginas, formulário, testes de
   página e componente, ajuste dos testes de cadastro).
4. `feat(internationalization): add sign-up unavailable copy and API_NOT_CONFIGURED` (as três chaves nos três
   idiomas).
5. `docs: note what the apps do without NEXT_PUBLIC_API_URL` (`docs/SETUP.md`).
6. `docs(features): api-url-missing-handling`.

O commit 3 depende das chaves do 4 para o typecheck; se o revisor preferir cada commit compilando sozinho, o 4
vem antes do 3.

Env nova: nenhuma.

## Perguntas em aberto

1. **Onde cortar o laço da app: no hook, na rota de sessão ou nos dois?**
   Opções: (a) só o hook; (b) só a rota `POST /api/auth/session` da app; (c) os dois.
   Adotada: (c). A rota é a correção na raiz e cobre também o login pelo formulário e o social, que com (a) só
   mostrariam "Login realizado!" e voltariam ao formulário depois de uma navegação. O hook evita a ida à rede e
   é onde o critério da fila pede o teste.
2. **Texto do aviso no login da app sem a URL.**
   Opções: (a) aceitar o `session.notEstablished` genérico ("Sua sessão não pôde ser iniciada. Tente entrar de
   novo."); (b) fazer o provider de `packages/auth` mapear `API_NOT_CONFIGURED` para uma copy própria.
   Adotada: (a). (b) mexe no pacote de auth compartilhado pelas duas apps por um cenário de configuração de dev.
   O código já vai com entrada em `apiErrors`, então (b) fica barato se você quiser depois.
3. **Interceptor repetido na app e na landing.**
   Opções: (a) duplicar nos dois `client.ts`; (b) subir para o `@repo/sdk` (por exemplo uma opção no `Client`).
   Adotada: (a). São dois call sites, e a política só manda subir a partir de três (`cycle-policy` §3). Fica
   registrado como candidato se um terceiro cliente aparecer.
4. **Botão Google no cadastro da landing sem a URL.**
   Opções: (a) manter; (b) esconder junto com o formulário.
   Adotada: (a). Ele não passa pelo `apiClient`, e a recomendação da auditoria fala dos formulários que
   dependem da API. Se você quer a tela inteira indisponível, é uma linha a mais.

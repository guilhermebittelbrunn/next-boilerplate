# Plano: 404 localizado na raiz da landing e três ajustes de higiene

Tarefa direta, sem spec. Fecha as linhas 4 a 7 da fila autônoma de `specs/reference/AUDIT.md`
(`AUDIT.md:919-922`). As quatro partes são independentes e pequenas; só a parte A muda algo visível.

| Parte | Linha da fila | O que muda | Apps |
|-------|---------------|-----------|------|
| A | `web-root-not-found-localized` | `/favicon.ico` e `/api` na landing respondem o 404 localizado em vez do 404 em inglês do Next | `apps/web` |
| B | `sidebar-trigger-selector-shared` | o seletor do gatilho do menu lateral vira constante exportada pelo design system | `packages/design-system`, `apps/app` |
| C | `shared-formatted-error-package-import` | `formattedError.ts` importa as traduções pelo nome do pacote | `packages/shared` |
| D | `auth-panel-doc-data-rights-guard` | `docs/AUTH-PANEL.md` passa a citar o `requireAccountDataRightsApi` e as duas rotas que o usam | `docs` |

## 1. Contexto, objetivo e corte

### A. 404 da landing para caminho sem idioma

Hoje um caminho cujo primeiro segmento não é idioma (`/zzz`) é redirecionado pelo proxy para
`/{idioma padrão}/zzz` (`apps/web/proxy.ts:104-115`) e cai no `[...rest]` (`app/[locale]/[...rest]/page.tsx`),
que chama `notFound()` e mostra o `not-found.tsx` localizado. Dois caminhos escapam dessa regra:

- `/favicon.ico`: o `matcher` exclui o arquivo (`proxy.ts:61`), então o proxy nem roda. O pedido chega a
  `app/[locale]` com `locale = "favicon.ico"`, o layout recusa o segmento com `ensureSupportedLocale`
  (`app/[locale]/layout.tsx:28`, `shared/lib/localeSegment.ts:9-14`) e, como não há layout nem `not-found`
  acima de `[locale]` (`apps/web/app/` só tem `[locale]`, `api`, `global-error.tsx`, `robots.ts`, `route.ts`,
  `sitemap.ts`), o Next responde a página 404 padrão, em inglês e sem `lang`.
- `/api`: `isApiPath` aceita o caminho exato (`proxy.ts:64-66`), o proxy deixa passar sem idioma (`:94-98`) e
  o pedido segue o mesmo caminho do `/favicon.ico`.

O `/test` de `small-runtime-fixes-2` mediu isso no navegador (`docs/features/small-runtime-fixes-2/test/report.md:71-76`, `:99-101`).

Não existe arquivo `favicon.ico` na landing (`apps/web/public` só tem `showcase/`; os ícones são
`app/[locale]/icon.png` e `apple-icon.png`, servidos em `/-/icon.png` com `<link rel="icon">`), então a exclusão
do `matcher` não protege nenhum arquivo de verdade.

**Objetivo**: `GET /favicon.ico` e `GET /api` respondem 404, na mesma URL e sem redirecionamento, com a página
`not-found` localizada no idioma padrão, dentro do layout da landing (header, footer e `<html lang>`).

**Decisão adotada: reescrita no proxy para `/{idioma padrão}{caminho}`.** O proxy passa a rodar em
`/favicon.ico` e, para esses dois caminhos, devolve `NextResponse.rewrite` para `/pt-br/favicon.ico` e
`/pt-br/api` (com o idioma vindo de `getDefaultLocale()`), com o header `LOCALE_REQUEST_HEADER` preenchido, como
já faz para página localizada (`proxy.ts:131-133`). O `[...rest]` chama `notFound()` e o `not-found.tsx` atual
renderiza a página. A URL continua a mesma, então o status é 404 sem 307, que é o que o E2E já exige
(`apps/e2e/tests/landing.spec.ts:69-79`, com `maxRedirects: 0`).

Alternativas descartadas:

- `global-not-found.tsx` com `experimental.globalNotFound` (o Next 16.4.6 ainda o põe atrás da flag,
  `next/dist/server/config-schema.js:510`, padrão `false`). A Q7 de `delivery-product-quality`
  (`docs/features/delivery-product-quality/analyze/plan.md:780-783`) já recusou a opção por ser experimental e
  exigir repetir estilos e tema fora do layout, como o `global-error.tsx` faz. Nada mudou desde então.
- Redirecionar os dois caminhos como os demais (`/favicon.ico` → `/pt-br/favicon.ico`): quebra o E2E acima, que
  pede 404 sem redirecionamento, e troca a URL que o visitante pediu.
- Servir um `favicon.ico` de verdade: o critério da fila aceita, mas resolve só um dos dois caminhos, traz um
  binário de marca que cada fork teria de trocar e o `/api` continuaria sem solução. Fica em "Perguntas em
  aberto".

**Fora de escopo**: o corpo vazio do 404 antes da hidratação (`<html id="__next_error__">`), que vale para todo
404 de rota dinâmica da landing e foi aceito pelo usuário como a E16 (`specs/reference/AUDIT.md:1207`). O
`/favicon.ico` e o `/api` passam a ter exatamente o comportamento do `/pt-br/zzz`, nem mais nem menos.

### B. Seletor do gatilho do menu lateral

`'[data-sidebar="trigger"]'` aparece escrito em `packages/design-system/components/ui/sidebar.tsx:226` (o
`onCloseAutoFocus` da folha móvel) e de novo como `SIDEBAR_TRIGGER` em
`apps/app/shared/providers/UnsavedChangesProvider.tsx:35`, usado em `:76`. Se o atributo mudar no design
system, o provider passa a não achar o gatilho e o foco depois do diálogo de alterações não salvas vai para o
`<body>` sem nenhum teste de tipo acusar.

**Objetivo**: `export const SIDEBAR_TRIGGER_SELECTOR = '[data-sidebar="trigger"]'` em `sidebar.tsx`, no mesmo
estilo do `SIDEBAR_COOKIE_NAME` já exportado (`sidebar.tsx:29`). O `onCloseAutoFocus` e o provider passam a
usá-la, e a constante local `SIDEBAR_TRIGGER` some.

**Fora de escopo**: o atributo JSX `data-sidebar="trigger"` em `sidebar.tsx:298` continua literal, como todos os
outros `data-sidebar="..."` do componente shadcn. Trocar só esse por uma constante destoaria do arquivo e
dificultaria o `pnpm bump-ui`.

### C. Import de pacote em `formattedError.ts`

O arquivo está em `packages/shared/utils/helpers/formattedError.ts` (a fila cita `utils/formattedError.ts`, o
caminho real tem `helpers/`). A linha 3 faz
`import { globalTranslations } from "../../../internationalization/translations/global"`, atravessando a
fronteira do pacote. Já está tudo pronto para o import por nome:

- `@repo/shared` declara `"@repo/internationalization": "workspace:*"` (`packages/shared/package.json:15`);
- `@repo/internationalization` exporta `"./translations/global": "./translations/global.ts"`
  (`packages/internationalization/package.json:11`);
- o link do workspace existe (`packages/shared/node_modules/@repo/internationalization`);
- a linha 1 do mesmo arquivo já usa `@repo/internationalization/utils`, e `packages/email/copy.ts` usa
  `@repo/internationalization/translations/global`.

**Objetivo**: trocar a linha 3 por `import { globalTranslations } from "@repo/internationalization/translations/global";`.
Nenhuma outra mudança.

### D. `docs/AUTH-PANEL.md` e o guard de direitos do titular

O guard existe em `apps/api/app/(guards)/common-panel.ts:217-229`: é o `guardSubject(acceptsCommonSubject, …)`
do painel comum com `requireConfirmedEmail: false`, que pula a recusa
`403 AUTH_EMAIL_VERIFICATION_REQUIRED` (`common-panel.ts:93-109`). Usam o guard só
`GET /account/export` (`apps/api/app/(routes)/account/export/route.ts:9`) e `POST /account/deletion`
(`apps/api/app/(routes)/account/deletion/route.ts:21`). As duas rotas mantêm a própria recusa:
`403 ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` quando `isImpersonating` (`export/route.ts:12-14`) e
`403 AUTH_REQUEST_IMPERSONATION_FORBIDDEN` quando o sujeito não é o ator (`deletion/route.ts:25-28`).
`docs/SECURITY.md:40` e `:217` e `apps/api/CLAUDE.md:12` já descrevem isso.

No `AUTH-PANEL.md` faltam três pontos:

1. o diagrama da §3 (`AUTH-PANEL.md:44`) lista três guards e omite o `requireAccountDataRightsApi`;
2. o item "Conta da própria pessoa" (`:55-64`) diz que o `requireCommonPanelApi` recusa o admin sem
   personificação em "export, deleção", mas essas duas rotas usam o guard novo (a recusa ao admin continua,
   porque o guard novo usa o mesmo `acceptsCommonSubject`);
3. a tabela da §7 (`:215-227`) não tem o `AUTH_EMAIL_VERIFICATION_REQUIRED`, que é justamente o que o guard
   novo deixa de exigir. O código tem copy em `apiErrors` (`translations/packages/shared/utils.ts`).

**Objetivo**: o documento cita o guard, as duas rotas, a exceção do e-mail não confirmado e a recusa à
personificação de cada rota. A §9 ganha `commonPanelEmailVerification.test.ts`, que é o teste que cobre o guard
(`apps/api/__tests__/commonPanelEmailVerification.test.ts`).

### Apps, painel e modo

`apps/web` (A), `packages/design-system` e `apps/app` (B), `packages/shared` (C), `docs` (D). Nenhuma parte
depende de assinatura, plano ou modo de produto, nem toca área admin.

## 2. Dados (Firestore)

N/A.

## 3. Contrato `@repo/sdk`

N/A.

## 4. API

N/A. A parte D descreve a API sem mudá-la.

## 5. Front

- **A**: só `apps/web/proxy.ts`. Nenhuma rota, componente ou copy nova: o `not-found.tsx` de `[locale]` e as
  chaves `apps.web.pages.notFound` nos três idiomas já existem (`app/[locale]/not-found.tsx:11-12`).
- **B**: `sidebar.tsx` e `UnsavedChangesProvider.tsx`. Sem mudança visível.

## 6. i18n

N/A. Nenhuma chave nova; a parte A reaproveita `apps.web.pages.notFound`.

## 7. Autorização e segurança

- **A**: os dois caminhos reescritos não passam pelo Arcjet, como já acontece com `/api/*` e os ícones de
  `/-/` (`proxy.ts:94-98`). Uma resposta 404 estática não precisa de proteção contra bot, e rodar o Arcjet em
  cada pedido de `/favicon.ico` gastaria cota à toa. Os cabeçalhos de segurança continuam em toda resposta
  (`applySecurityHeaders`). `/api/*` com barra continua igual: passa direto para as rotas de
  `app/api/auth/*`. O cookie `x-locale` **não** é gravado na reescrita, para um pedido automático de
  `/favicon.ico` não trocar o idioma escolhido pelo visitante.
- **B, C, D**: nada muda em autorização. Impersonação: N/A.

## 8. Testes

Todos no nível unitário, sem emulador nem app de pé.

| Parte | Arquivo | Nível | O que prova |
|-------|---------|-------|-------------|
| A | `apps/web/__tests__/proxyLocale.test.ts`, `describe("web proxy matcher")` | unitário (regex do `matcher`) | `/favicon.ico` sai do `it.each("still skips %s")` e passa a casar; `/_next/static/...`, `/_next/image`, `/robots.txt`, `/sitemap.xml` continuam pulados |
| A | `apps/web/__tests__/proxyLocale.test.ts`, `describe` novo `"web proxy root not found"` | unitário (proxy com `next/headers` e `@repo/security` mockados, como no arquivo) | para `/favicon.ico` e `/api`: resposta sem `location` (não é redirect), header `x-middleware-rewrite` terminando em `/pt-br/favicon.ico` e `/pt-br/api`, `x-middleware-request-<LOCALE_REQUEST_HEADER>` igual a `pt-br`, `cookieSetMock` não chamado; `/api/auth/session` continua sem reescrita e sem locale |
| A | `apps/web/__tests__/proxyBotProtection.test.ts` | unitário | um caso: `/favicon.ico` com `ARCJET_KEY` definida não chama `secureMock` |
| B | `apps/app/__tests__/unsavedDialogFocusOpener.test.tsx`, `sidebarMobileCloseOnNavigate.test.tsx` | jsdom, já existem | seguem verdes sem alteração; são o critério da fila |
| B | `apps/app/__tests__/adminAccountNavigation.test.tsx`, `focusNotObscuredScrollPadding.test.tsx` | já existem | mocam `@repo/design-system/components/ui/sidebar` com fábrica parcial (`:27-30` e `:22-24`). O provider só lê a constante dentro de `resolveReturnFocusTarget`, então os testes devem seguir verdes; se o Vitest acusar `No "SIDEBAR_TRIGGER_SELECTOR" export is defined on the mock`, acrescente a constante às duas fábricas. Não afrouxe o teste |
| C | nenhum teste novo | `typecheck` + `test` de `@repo/shared`, `app`, `web` e `api` | o import resolve pelo `exports` do pacote; o comportamento de `FormattedError` não muda |
| D | nenhum | `grep -c AccountDataRights docs/AUTH-PANEL.md` maior que 0 | critério da fila |

O E2E `landing.spec.ts:69-79` já cobre o status 404 sem redirecionamento e continua passando sem mudança.

## 9. O que o `/test` percorre

Só a parte A tem algo para ver no navegador. Build de produção da landing (`pnpm --filter web build &&
pnpm --filter web start`), que é onde o `small-runtime-fixes-2` mediu:

1. `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' http://localhost:3001/favicon.ico` e o mesmo para
   `/api`: `404` e `redirect_url` vazio. `/pt-br`, `/en`, `/es` continuam 200; `/zzz` continua 307 para
   `/pt-br/zzz`; `/api/auth/session` mantém o comportamento atual.
2. No `agent-browser`, abrir `/favicon.ico` e `/api`: o `h1` é o título de `apps.web.pages.notFound` em pt-br, o
   link "voltar ao início" leva a `/pt-br`, o `<title>` é o da página 404 e `document.documentElement.lang` é
   `pt-br`. Light e dark, 1280 px e 390 px.
3. Com o cookie `x-locale=en` gravado antes (visitando `/en`), abrir `/favicon.ico`: a página continua em pt-br
   (idioma padrão, decisão da fila) e o cookie continua `en` depois do pedido.
4. `pnpm lighthouse` sem 404 novo no console da home.
5. Para B: rodar a suíte da `app`; não há passada no navegador. Se quiser conferir, no `/pt-br/entities/new`
   com o menu móvel a 390 px, fechar a folha do menu devolve o foco ao gatilho.

## Etapa 2. Blueprint

### A. `apps/web/proxy.ts`

```diff
 export const config = {
     matcher: [
-        "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|showcase/).*)",
+        "/((?!_next/static|_next/image|robots.txt|sitemap.xml|showcase/).*)",
     ],
 };

+// Both reach `[locale]` as if they were a language, and the root layout lives there, so
+// without a locale prefix Next answers its own English 404. Rewriting keeps the URL and the
+// 404 status while the localized not-found page renders inside the landing layout.
+const ROOT_NOT_FOUND_PATHS = new Set(["/favicon.ico", "/api"]);
+
 function isApiPath(pathname: string): boolean {
-    return pathname === "/api" || pathname.startsWith("/api/");
+    return pathname.startsWith("/api/");
 }
@@
 export default async function proxy(request: NextRequest) {
     const { pathname } = request.nextUrl;
+    if (ROOT_NOT_FOUND_PATHS.has(pathname)) {
+        return applySecurityHeaders(rewriteToDefaultLocale(request), securityOptions, {
+            reportOnly: REPORT_ONLY,
+        });
+    }
     if (isApiPath(pathname) || isStaticMetadataPath(pathname)) {
@@
+function rewriteToDefaultLocale(request: NextRequest) {
+    const defaultLocale = getDefaultLocale();
+    const requestHeaders = new Headers(request.headers);
+    requestHeaders.set(LOCALE_REQUEST_HEADER, defaultLocale);
+    return NextResponse.rewrite(
+        new URL(`/${defaultLocale}${request.nextUrl.pathname}`, request.url),
+        { request: { headers: requestHeaders } }
+    );
+}
```

O comentário acima de `ROOT_NOT_FOUND_PATHS` é uma das exceções da regra de comentários (comportamento do
Next que o código não deixa claro). O desenvolvedor pode encurtá-lo, sem citar este plano.

Conferir no `develop` que `applySecurityHeaders` aceita a resposta de `rewrite` como aceita a de `next()`
(`@repo/security/middleware`); se ela recriar a resposta, os headers `x-middleware-rewrite` e
`x-middleware-request-*` têm de sobreviver, e o teste unitário da parte A pega isso.

### B. `packages/design-system/components/ui/sidebar.tsx` e o provider

```diff
 export const SIDEBAR_COOKIE_NAME = "sidebar_state"
+export const SIDEBAR_TRIGGER_SELECTOR = '[data-sidebar="trigger"]'
@@
             document
-              .querySelector<HTMLElement>('[data-sidebar="trigger"]')
+              .querySelector<HTMLElement>(SIDEBAR_TRIGGER_SELECTOR)
               ?.focus()
```

```diff
 // apps/app/shared/providers/UnsavedChangesProvider.tsx
+import { SIDEBAR_TRIGGER_SELECTOR } from "@repo/design-system/components/ui/sidebar";
@@
-const SIDEBAR_TRIGGER = '[data-sidebar="trigger"]';
@@
-    return document.querySelector<HTMLElement>(SIDEBAR_TRIGGER);
+    return document.querySelector<HTMLElement>(SIDEBAR_TRIGGER_SELECTOR);
```

O `sidebar.tsx` já é `"use client"` e o provider também, então o import não muda a fronteira de servidor.

### C. `packages/shared/utils/helpers/formattedError.ts`

```diff
-import { globalTranslations } from "../../../internationalization/translations/global";
+import { globalTranslations } from "@repo/internationalization/translations/global";
```

Rodar `pnpm fix` depois: o Biome pode reordenar os imports.

### D. `docs/AUTH-PANEL.md`

```diff
-              └── guard da API       requireAdminApi / requireCommonPanelApi / requireOwnAccountApi
+              └── guard da API       requireAdminApi / requireCommonPanelApi / requireOwnAccountApi
+                                     / requireAccountDataRightsApi
```

Novo item na §3, logo depois de "Conta da própria pessoa", com este conteúdo (texto final fica com o
desenvolvedor, passado pelo `humanizer`):

- **Exportar e excluir a conta: `requireAccountDataRightsApi`.** É o `requireCommonPanelApi` sem a recusa
  `403 AUTH_EMAIL_VERIFICATION_REQUIRED` (`apps/api/app/(guards)/common-panel.ts`). Só `GET /account/export` e
  `POST /account/deletion` usam: são direitos do titular, e quem digitou o endereço errado nunca recebe o
  código. O resto do guard comum vale igual, inclusive a recusa ao admin sem personificação. A exportação
  responde `403 ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` sob personificação, e a exclusão
  `403 AUTH_REQUEST_IMPERSONATION_FORBIDDEN` quando o sujeito não é o ator.

No item "Conta da própria pessoa", tirar "export, deleção" da lista de rotas do `requireCommonPanelApi` e
apontar para o item novo.

Na §7, uma linha nova:

```diff
+| `AUTH_EMAIL_VERIFICATION_REQUIRED` | 403 | conta comum sem e-mail confirmado, com a Resend configurada, em rota do `requireCommonPanelApi` (e dos guards compostos sobre ele); não vale para `requireAccountDataRightsApi` |
```

Na §9, acrescentar `commonPanelEmailVerification.test.ts` à lista de testes da API.

### Ordem de implementação e commits

Um commit por pacote/app, nesta ordem (o `revisor-codigo` confirma):

1. `refactor(design-system)`: exporta `SIDEBAR_TRIGGER_SELECTOR` e usa no `onCloseAutoFocus`.
2. `refactor(app)`: `UnsavedChangesProvider` importa a constante (e as fábricas de mock, se precisarem).
3. `refactor(shared)`: import por nome do pacote em `formattedError.ts`.
4. `fix(web)`: reescrita de `/favicon.ico` e `/api` para o 404 localizado, com os testes do proxy.
5. `docs`: `AUTH-PANEL.md`.
6. `docs(features): web-not-found-and-hygiene`.

### Env nova

Nenhuma. Infra: nenhuma.

## Perguntas em aberto

1. **Idioma do 404 na raiz.** Adotado: idioma padrão (`getDefaultLocale()`), como pede a fila. Alternativa:
   usar o cookie `x-locale` do visitante, com fallback para o padrão (`resolveLocale` já existe em
   `@repo/internationalization/utils`). Custa uma leitura de cookie e um teste a mais. Recomendação: manter o
   padrão; quem pede `/favicon.ico` quase sempre é robô ou o próprio navegador.
2. **`favicon.ico` de verdade.** Adotado: não servir arquivo; o caminho dá o 404 localizado. Alternativa:
   copiar um `app/favicon.ico` (a `app` tem um em `apps/app/app/favicon.ico`), o que tira o 404 do log de
   quem pede o ícone por convenção. Recomendação: deixar para o fork, que troca a marca de qualquer jeito.
3. **Atributo `data-sidebar="trigger"` no JSX.** Adotado: continua literal em `sidebar.tsx:298`, como os outros
   `data-sidebar`. Alternativa: derivar atributo e seletor de uma constante só (`SIDEBAR_TRIGGER = "trigger"`).
   Recomendação: manter literal; o seletor exportado já tira a duplicação entre pacotes, que era o defeito.

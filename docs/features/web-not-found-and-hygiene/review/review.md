# Revisão: 404 da landing e higiene

## Branch

`fix/cycle-backlog-2026-12-02`, reutilizada. É a branch da rodada do `/cycle` que já carrega os pacotes
`account-erasure-purge-followups` e `api-url-missing-handling`; a instrução da rodada foi mantê-la. O nome
passou no regex de `.claude/agents/revisor-codigo.md` (forma sem `project`, aceita para diff que toca mais
de um app).

## Sobreposição com os outros pacotes

Nenhuma. Os sete arquivos deste pacote (`apps/web/proxy.ts`, os dois testes do proxy, `sidebar.tsx`,
`UnsavedChangesProvider.tsx`, `formattedError.ts`, `docs/AUTH-PANEL.md`) não aparecem nos artefatos dos
outros dois pacotes, e o `git diff` de cada um só traz hunks desta tarefa. Nenhum hunk precisa ser separado.

## Revisão: proxy da landing, seletor do menu lateral, import do shared, AUTH-PANEL

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `apps/web/proxy.ts:107-118`: o comentário "Route handlers and static metadata files need no locale…"
  ficou acima do `if` novo de `ROOT_NOT_FOUND_PATHS`, descrevendo o bloco errado. **Corrigido**: o
  comentário desceu para cima do `if (isApiPath(...) || isStaticMetadataPath(...))`, que é o que ele
  descreve. Sem mudança de comportamento.

### ✅ OK

- **Nenhuma rota `/api/*` mudou de comportamento.** `isApiPath` (`apps/web/proxy.ts:70-72`) continua
  aceitando todo `/api/...`, então as três rotas reais da web (`app/api/auth/custom-token`,
  `app/api/auth/session`, `app/api/auth/session/refresh`) seguem recebendo `NextResponse.next()` com os
  headers de segurança e sem Arcjet, como antes. O único caminho que saiu de `isApiPath` foi o `/api`
  exato, e não existe `app/api/route.ts`: antes ele caía no 404 sem idioma do Next, agora cai no 404
  localizado.
- **O Arcjet não perdeu cobertura.** `/favicon.ico` estava fora do `matcher` e nunca passava pelo proxy;
  `/api` exato já era pulado por `isApiPath`. Os dois continuam sem checagem de bot, agora por
  `ROOT_NOT_FOUND_PATHS` (`apps/web/proxy.ts:66`). Os testes `proxyBotProtection.test.ts:98-107` cobrem os
  dois caminhos.
- **O `matcher` só soltou `favicon.ico`.** Os demais excluídos (`_next/static`, `_next/image`,
  `robots.txt`, `sitemap.xml`, `showcase/`) seguem iguais, e `proxyLocale.test.ts:183-195` confere isso.
  Efeito colateral aceitável: caminhos que começavam por `favicon.ico` (ex.: `/favicon.icoX`) também
  entram no proxy agora e recebem o redirect para `/pt-br/...`, como qualquer caminho sem idioma.
- **Reescrita sem cookie e com header sobrescrito.** `rewriteToDefaultLocale` (`apps/web/proxy.ts:127-136`)
  usa `set`, não `append`, no `LOCALE_REQUEST_HEADER`, e não grava `x-locale`. Os testes
  `proxyLocale.test.ts:199-237` cobrem a reescrita, o cookie intacto e o header vindo do navegador.
- **`applySecurityHeaders` preserva a reescrita.** Conferido em `packages/security/middleware.ts`: só faz
  `response.headers.set` na instância recebida.
- **Seletor do menu lateral.** `SIDEBAR_TRIGGER_SELECTOR` exportado em `sidebar.tsx:30` e já reexportado
  pelo `export * from './sidebar'` de `components/ui/index.ts`. Os dois módulos são `"use client"`; o único
  consumidor fora do pacote é o `UnsavedChangesProvider.tsx:36,76`. A fixture de
  `unsavedChangesGuard.test.tsx` usa o atributo literal, que não mudou.
- **Import do shared.** `formattedError.ts:1` usa `@repo/internationalization/translations/global`, que
  existe no `exports` do pacote, e `@repo/internationalization` já é dependência de `@repo/shared`.
- **AUTH-PANEL confere com o código.** `requireAccountDataRightsApi` está em
  `apps/api/app/(guards)/common-panel.ts:222-229` com `requireConfirmedEmail: false`; só
  `account/export/route.ts:9` e `account/deletion/route.ts:21` o usam; a recusa
  `ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` (`export/route.ts:12-15`) e a
  `AUTH_REQUEST_IMPERSONATION_FORBIDDEN` (`deletion/route.ts:24-28`) estão como o doc descreve;
  `AUTH_EMAIL_VERIFICATION_REQUIRED` sai só sem personificação (`common-panel.ts:93-108`); o teste
  `commonPanelEmailVerification.test.ts` existe.
- Sem string de UI nova, sem chave de i18n, sem contrato de SDK ou API alterado.

### 👁 Verificar no `/test`

1. **404 localizado no build de produção** (afirmação de maior risco: o smoke do develop rodou em
   `next dev`). Repro: `pnpm --filter web build && pnpm --filter web start`, depois `curl -sI` em
   `/favicon.ico` e `/api` → 404 sem `location`; no `agent-browser`, `h1` com o título pt-br, link
   "Voltar para o início" para `/pt-br`, `document.documentElement.lang === "pt-br"`, header e footer da
   landing. Light e dark, 1280 px e 390 px.
2. **Rotas `/api/auth/*` intactas no build.** Repro: `curl -si -X GET /api/auth/session` → 405 (só aceita
   POST/DELETE), sem `x-middleware-rewrite`; `POST /api/auth/session` sem corpo responde o mesmo erro de
   antes da mudança.
3. **Cookie de idioma preservado.** Repro: visitar `/en`, depois pedir `/favicon.ico` com o mesmo jar →
   sem `Set-Cookie`, `x-locale` continua `en`; recarregar `/` leva a `/en`.
4. **Console da home sem 404 novo.** Repro: `pnpm lighthouse` ou o console do `agent-browser` na home; o
   navegador pede `/favicon.ico` sozinho e agora recebe HTML 404 em vez do 404 cru do Next. Conferir que
   isso não vira erro novo no relatório.
5. **Foco devolvido ao gatilho do menu móvel** ao fechar a folha (parte B). Hoje só há cobertura jsdom
   (`unsavedDialogFocusOpener`, `sidebarMobileCloseOnNavigate`). Repro: app a 390 px, abrir o menu,
   fechar com Esc → foco no botão do menu.

## Correções aplicadas

| Arquivo | O que mudou |
|---------|-------------|
| `apps/web/proxy.ts:107-118` | Comentário dos route handlers movido para cima do `if` que ele descreve. |

## Raio de impacto

- `SIDEBAR_TRIGGER_SELECTOR` é export novo do design system, aditivo. Consumidor: `apps/app` (provider).
- `apps/web/proxy.ts` afeta só a landing. Nenhum outro app importa o proxy.
- `formattedError.ts` é usado por app, web e api; a troca é só do caminho de import, mesmo módulo. O
  typecheck dos workspaces afetados passou.

## Lacunas de teste

- HTML renderizado da reescrita: **continua aberta** (o handoff já listava). Nenhum teste automatizado
  confere a página 404 servida em `/favicon.ico` e `/api`; o E2E `landing.spec.ts:69-79` cobre só o status.
  Fica com o item 1 da lista acima.
- Nenhuma lacuna nova.

## Decisões em aberto

Nenhuma.

## Gates

| Gate | Comando | Resultado |
|------|---------|-----------|
| Lint | `pnpm check` | 1348 arquivos, nenhuma correção |
| Typecheck | `pnpm turbo run typecheck --filter=web --filter=app --filter=@repo/shared --filter=@repo/design-system` | 4/4 |
| Paridade de i18n | não rodou | o diff não toca `@repo/internationalization` |
| Testes | não rodou | etapa do `/test`; o handoff mediu 38 testes do proxy passando |

## Plano de commits

Na ordem, um bloco por vez:

1. `refactor(design-system): export the sidebar trigger selector`
   - `packages/design-system/components/ui/sidebar.tsx`
2. `refactor(app): reuse the sidebar trigger selector in the unsaved changes guard`
   - `apps/app/shared/providers/UnsavedChangesProvider.tsx`
3. `fix(shared): import global translations by package name`
   - `packages/shared/utils/helpers/formattedError.ts`
4. `fix(web): serve the localized 404 on /favicon.ico and /api`
   - `apps/web/proxy.ts`
   - `apps/web/__tests__/proxyLocale.test.ts`
   - `apps/web/__tests__/proxyBotProtection.test.ts`
5. `docs: document the account data rights guard in AUTH-PANEL`
   - `docs/AUTH-PANEL.md`
6. `docs(features): web-not-found-and-hygiene`
   - `docs/features/web-not-found-and-hygiene/`

A pasta `docs/features/web-not-found-and-hygiene/` foi varrida: sem senha, token ou e-mail de pessoa.

Título de PR sugerido (se este pacote sair sozinho): `fix(web): localized 404 at the landing root and hygiene`.

### Commits realizados

(preenchido pelo orquestrador)

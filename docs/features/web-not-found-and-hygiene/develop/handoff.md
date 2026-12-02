# Handoff do develop: 404 da landing e higiene

O plano foi seguido nas quatro partes. Não houve desvio de comportamento; as diferenças estão listadas em
"Desvios" e são de redação ou de ferramenta.

## Blueprint → arquivos

| Parte | Arquivos |
|-------|----------|
| A. 404 localizado em `/favicon.ico` e `/api` | `apps/web/proxy.ts`, `apps/web/__tests__/proxyLocale.test.ts`, `apps/web/__tests__/proxyBotProtection.test.ts` |
| B. Seletor do gatilho do menu lateral | `packages/design-system/components/ui/sidebar.tsx`, `apps/app/shared/providers/UnsavedChangesProvider.tsx` |
| C. Import por nome de pacote | `packages/shared/utils/helpers/formattedError.ts` |
| D. Guard de direitos do titular no doc | `docs/AUTH-PANEL.md` |

### A. `apps/web/proxy.ts`

- O `matcher` deixou de excluir `favicon.ico`.
- `ROOT_NOT_FOUND_PATHS = new Set(["/favicon.ico", "/api"])`. Esses dois caminhos são tratados antes de
  qualquer outra regra: `rewriteToDefaultLocale` devolve `NextResponse.rewrite` para
  `/{getDefaultLocale()}{caminho}`, com `LOCALE_REQUEST_HEADER` sobrescrito no pedido, sem gravar o cookie
  `x-locale` e sem passar pelo Arcjet. A resposta passa por `applySecurityHeaders`.
- `isApiPath` agora aceita só `/api/...`; o `/api` exato saiu dali e foi para o conjunto acima.

**Ponto que o plano mandou conferir.** `applySecurityHeaders` (`packages/security/middleware.ts:165-185`)
não recria a resposta: faz `response.headers.set(...)` na própria instância e a devolve. Os headers
`x-middleware-rewrite` e `x-middleware-request-*` do `rewrite` sobrevivem. Instrumento: o teste novo
`web proxy root not found` lê os dois headers e o `x-content-type-options` na resposta final do proxy, e
passa.

### B. Seletor do menu lateral

`export const SIDEBAR_TRIGGER_SELECTOR = '[data-sidebar="trigger"]'` ao lado do `SIDEBAR_COOKIE_NAME`; o
`onCloseAutoFocus` da folha móvel e o `resolveReturnFocusTarget` do provider usam a constante. A constante
local `SIDEBAR_TRIGGER` saiu. O atributo JSX `data-sidebar="trigger"` continua literal, como o plano decidiu.
As fábricas de mock de `adminAccountNavigation.test.tsx` e `focusNotObscuredScrollPadding.test.tsx` não
precisaram mudar: a suíte da `app` passou sem tocar nelas.

### C. `formattedError.ts`

Linha do import trocada para `@repo/internationalization/translations/global`. O Biome reordenou os imports
(ele passou a ser o primeiro).

### D. `docs/AUTH-PANEL.md`

- Diagrama da §3 cita `requireAccountDataRightsApi`.
- No item "Conta da própria pessoa", "export, deleção" saiu da lista do `requireCommonPanelApi`, com
  remissão ao item novo.
- Item novo "Exportar e excluir a conta": o guard, as duas rotas, o motivo (endereço digitado errado nunca
  recebe o código), o que continua valendo do guard comum e a recusa de cada rota
  (`ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` e `AUTH_REQUEST_IMPERSONATION_FORBIDDEN`).
- §7 ganhou `AUTH_EMAIL_VERIFICATION_REQUIRED`.
- A lista de testes no fim da §9 ganhou `commonPanelEmailVerification.test.ts`.

Conferido no código antes de escrever: `common-panel.ts:93-109` (recusa só sem personificação),
`email-verification-code.ts:38-49` (só com envio de e-mail habilitado, só conta comum com endereço), as duas
rotas e o teste, que exercita `requireOwnAccountApi` e `requireAccountDataRightsApi`.
`grep -c AccountDataRights docs/AUTH-PANEL.md` → `4`.

## Contrato

Nenhum DTO nem action do SDK mudou. Export novo de pacote: `SIDEBAR_TRIGGER_SELECTOR` em
`@repo/design-system/components/ui/sidebar`; único consumidor fora do pacote é o `UnsavedChangesProvider`.

## Códigos de erro novos

Nenhum. `AUTH_EMAIL_VERIFICATION_REQUIRED` já existe e já tem copy em `apiErrors`; só entrou na tabela do doc.

## Desvios

- **Linha da §7 do doc.** O plano escreveu "em rota do `requireCommonPanelApi` (e dos guards compostos sobre
  ele)". O texto final nomeia o `requireOwnAccountApi`, que é o outro guard que exige o e-mail confirmado
  (`guardSubject` com a opção padrão), e acrescenta "sem personificação", que é a condição real do código.
- **`pnpm fix` não rodou.** O working tree tem mudanças de outros pacotes; o Biome rodou com `--write` só nos
  arquivos desta tarefa. `sidebar.tsx` fica fora do Biome (o `check` não o contou entre os arquivos
  verificados), como já acontecia.
- **Testes do proxy.** Além do que o plano pedia, há um caso para `/api/` (com barra), que continua indo
  direto às rotas sem reescrita, e um para o header de idioma enviado pelo navegador, que é sobrescrito na
  reescrita.

## Decisões em aberto

Nenhuma nova. As três perguntas do plano (idioma do 404 na raiz, servir um `favicon.ico` de verdade,
atributo JSX literal) ficaram com a recomendação.

## Validação

| Gate | Comando | Resultado |
|------|---------|-----------|
| Lint | `pnpm check` | 1348 arquivos, nenhuma correção |
| Typecheck | `pnpm turbo run typecheck --filter=web --filter=app --filter=api --filter=@repo/shared --filter=@repo/design-system` | 5/5 |
| Testes | `pnpm turbo run test --filter=web --filter=app --filter=api --filter=@repo/shared --filter=@repo/design-system` | 13/13 tasks; web 386, app 1733, api 2595, shared 125 testes |
| Testes do proxy | `pnpm --filter web exec vitest run __tests__/proxyLocale.test.ts __tests__/proxyBotProtection.test.ts` | 38 passam |
| Os testes novos pegam a regressão | mesmo comando com `ROOT_NOT_FOUND_PATHS` esvaziado | 4 falham; arquivo restaurado depois |
| i18n | sem chave nova; `@repo/internationalization` test passou dentro do turbo | 7 arquivos |

Smoke com `curl` contra `next dev -p 3001` da web (porta livre antes; processo derrubado pelo PID no fim):

| Pedido | Status | Redirect |
|--------|--------|----------|
| `/favicon.ico` | 404 | nenhum |
| `/api` | 404 | nenhum |
| `/zzz` | 307 | `/pt-br/zzz` |
| `/pt-br/zzz` | 404 | nenhum |
| `/pt-br`, `/en`, `/es` | 200 | nenhum |
| `/api/auth/session` (GET) | 405 | nenhum (o mesmo de antes: a rota só aceita POST/DELETE) |
| `/-/icon.png` | 200 | nenhum |

- O HTML de `/favicon.ico` e de `/api` contém "Página não encontrada" duas vezes e "Page not found" zero
  vezes, a mesma contagem do `/pt-br/zzz` (`grep -o ... | wc -l`). O payload traz `"lang":"pt-br"`.
- Com o cookie `x-locale=en` gravado por uma visita a `/en`, o pedido a `/favicon.ico` não trouxe
  `Set-Cookie` e o cookie continuou `en` no jar do `curl`.
- A resposta de `/favicon.ico` traz `content-security-policy-report-only` e `x-content-type-options`.

## A verificar no `/test`

- Página renderizada em `/favicon.ico` e `/api`, no build de produção (`pnpm --filter web build && pnpm
  --filter web start`): `h1` com o título pt-br, link "Voltar para o início" indo para `/pt-br`, `<title>`
  da página 404, `document.documentElement.lang === "pt-br"`, header e footer da landing. Light e dark,
  1280 px e 390 px. O `curl` só viu o HTML antes da hidratação (`<html id="__next_error__">`, a E16 aceita).
- Os status da tabela acima no build de produção; o smoke foi em `next dev`.
- `pnpm lighthouse` sem 404 novo no console da home.
- Parte B: devolução de foco ao gatilho ao fechar a folha do menu móvel. Coberta pelos testes jsdom
  existentes (`unsavedDialogFocusOpener`, `sidebarMobileCloseOnNavigate`), sem passada em navegador.

## Gate de design (`docs/DESIGN.md` §5)

Não há tela nova nem reformulada. A parte A passa a mostrar a página `not-found` que já existe em mais dois
caminhos; o gate dela fica com o `/test`, nos itens acima.

## Lacunas de teste conhecidas

- Nenhum teste automatizado cobre o HTML renderizado da reescrita; o E2E `landing.spec.ts:69-79` cobre só o
  status 404 sem redirect.

# Revisão: higiene de documentação e manifestos

Escopo: `docs/SECURITY.md`, `apps/api/CLAUDE.md`, `packages/shared/package.json`,
`packages/auth/package.json`, `apps/web/package.json`, `pnpm-lock.yaml`, `apps/app/env.ts`,
`apps/app/.env.example`, `apps/app/__tests__/appEnvEmail.test.ts`, `docs/FORKING.md` e
`.claude/skills/spec-audit/SKILL.md`. O resto do working tree é de outras tarefas da mesma rodada.

## Branch

`fix/cycle-backlog-2026-12-01`, reutilizada (criada na revisão de `email-code-followups` a partir de
`e0932a1`). Regex do `/review`: `branch OK`.

## Revisão: docs-and-manifest-hygiene

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `apps/app/__tests__/appEnvEmail.test.ts:15`: o `afterEach` chamava `vi.restoreAllMocks()` sem nenhum
  mock ou spy no arquivo. Corrigido: ficou só o `vi.unstubAllEnvs()`.

### ✅ OK

- Contagens do `SECURITY.md` remedidas nesta revisão, com os comandos do próprio documento:
  - 69 arquivos `route.ts`; 48 com guard; 21 sem guard.
  - As 21 sem guard batem com a tabela: 15 em `auth/*`, `health` e `health/ready`, `webhooks/payments`,
    `payments/catalog`, `contact`, `invitations/preview`.
  - Rotas com guard por pasta: `account` 19, `entities` 4, `files` 1, `users` 4, `audit-events` 1,
    `payments` 7, `notifications` 4, `organization` 7, `invitations` 1. Soma 48, igual ao texto.
  - Uso por guard: `requireCommonPanelApi` 20, `requireOwnAccountApi` 9, `requireOrganizationApi` 12
    (`entities` 4, `files` 1, `organization` 7), `requireAdminApi` 6, `requirePlanApi` 0,
    `requireAccountDataRightsApi` 2 (`account/export` e `account/deletion`). O parêntese "o `files` usa
    dois" está certo: `files/route.ts:57` e `:61`.
  - Os 9 do `requireOwnAccountApi` são as rotas listadas no texto: `account`, `account/password`,
    `account/password/set`, as cinco de `account/second-factor` e `files`.
  - Os códigos citados para a personificação existem: `ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN`
    (`account/export/route.ts:14`) e `AUTH_REQUEST_IMPERSONATION_FORBIDDEN`
    (`account/deletion/route.ts:27`).
- Manifestos:
  - `@repo/shared` importa `axios` e `@repo/internationalization/utils` em
    `utils/helpers/formattedError.ts:1-2`; a faixa `^1.21.1` é a mesma do `packages/sdk/package.json:10`.
  - Não há ciclo: `@repo/internationalization` não depende de `@repo/shared`, nem no manifesto nem no
    código.
  - `packages/auth/client-ui.tsx` não existe, e nenhum import de `@repo/auth/client-ui` aparece fora de
    `docs/features`.
  - A `web` importa `@repo/auth/client` e `@repo/auth/provider` (`sign-up-form-client.tsx:6-7`,
    `contact-form-client.tsx:6`).
- Lock: `git diff --numstat pnpm-lock.yaml` dá `9 0`, só nos importers de `apps/web` e `packages/shared`. A
  seção de pacotes tem 2472 entradas antes e depois, e `axios` resolve para o `1.21.1` que já estava lá.
  Nenhum pacote novo entrou.
- Env da app: nenhum arquivo de `apps/app` fora de `__tests__` lê `RESEND_*` ou importa `@repo/email`, e o
  `package.json` da app não declara `@repo/email`. O teste novo usa `// @vitest-environment node`, como
  `nextConfigImages.test.ts`, pelo motivo que o handoff descreve.
- `FORKING.md`: o destino do contato é `supportInbox()` (`contact/route.ts:15`, `to: inbox` na `:33`), e
  não o `RESEND_FROM`. A âncora `#31-marca` corresponde a `### 3.1 Marca` (`FORKING.md:199`) e já é usada
  na `:533`. Nenhum outro documento fora de `docs/features` diz que a app valida `RESEND_*`.
- `apps/api/CLAUDE.md` e `.claude/skills/spec-audit/SKILL.md`: o texto bate com o código e com o §4.2 da
  skill. A coluna nova do relatório (`CHANGELOG`) e o passo 9 não se contradizem com os limites da skill.

### 👁 Verificar no `/test`

1. Build da app sem nenhuma `RESEND_*` no ambiente. O handoff buildou só com `RESEND_FROM` ausente e
   `RESEND_TOKEN` malformado. Repro: `env -u RESEND_FROM -u RESEND_TOKEN pnpm --filter app build`, sem
   `.env` local de e-mail.
2. `pnpm install --frozen-lockfile` sai com 0 sobre o lock da branch. A revisão conferiu o diff do lock,
   mas não rodou o install.
3. Rodar de novo `apps/app/__tests__/appEnvEmail.test.ts`: a revisão tirou o `vi.restoreAllMocks()` e não
   executou o arquivo.
4. O link `[seção 3.1](#31-marca)` em `FORKING.md:405` abre a seção certa no GitHub renderizado.

## Lacunas de teste

Nenhuma nova. Os itens de prosa e manifesto (guard no `SECURITY.md`, export do `auth`, skill) são medidos
por grep e pelo `--frozen-lockfile`, não por Vitest; o handoff já dizia isso e continua valendo.

## Correções aplicadas

- `apps/app/__tests__/appEnvEmail.test.ts`: tirado o `vi.restoreAllMocks()` do `afterEach`.

## Decisões em aberto

Nenhuma. As perguntas 2, 3 e 4 do plano continuam fora, como o plano decidiu.

### Decisão: lock em commit único

O lock vai num commit só, com os dois manifestos que mexem nele (`packages/shared` e `apps/web`). Separar
exigiria `git add -p` no `pnpm-lock.yaml`. E, se os manifestos fossem separados, o commit intermediário
ficaria com um lock que não bate com os manifestos e o `--frozen-lockfile` falharia naquele ponto do
histórico. A mensagem do commit leva o motivo. A remoção do export do `@repo/auth` não toca no lock e fica
em commit próprio.

## Gates estáticos

| comando | resultado |
|---------|-----------|
| `pnpm check` | 1341 arquivos, sem correção nem erro |
| `pnpm turbo run typecheck --filter=app --filter=web --filter=@repo/shared --filter=@repo/auth` | 4/4 tasks ok |
| paridade de i18n | não rodada: nenhuma chave mudou; último resultado 7 arquivos / 67 testes |
| varredura de segredo em `docs/features/docs-and-manifest-hygiene/` | nada encontrado |

## Plano de commits

1. `chore(auth): drop export of missing client-ui file`
   - `packages/auth/package.json`
2. `chore: declare workspace dependencies used by shared and web`
   - `packages/shared/package.json`
   - `apps/web/package.json`
   - `pnpm-lock.yaml`

   Corpo da mensagem: "Shared and web in one commit because pnpm-lock.yaml carries both importers;
   splitting it would need a partial add and leave an intermediate commit whose lockfile does not match
   its manifests."
3. `fix(app): stop validating email provider keys in the app env`
   - `apps/app/env.ts`
   - `apps/app/.env.example`
   - `apps/app/__tests__/appEnvEmail.test.ts`
4. `docs: document account data rights guard and recount guarded routes`
   - `docs/SECURITY.md`
   - `apps/api/CLAUDE.md`
5. `docs: point contact form docs to the support inbox`
   - `docs/FORKING.md`
6. `docs(claude): write changelog line when sync archives a spec`
   - `.claude/skills/spec-audit/SKILL.md`
7. `docs(features): docs-and-manifest-hygiene`
   - `docs/features/docs-and-manifest-hygiene/`

Na ordem da branch, os commits 1 a 3 entram junto com os commits de código das outras tarefas (pacotes
antes dos apps), e os commits 4 a 6 junto com os outros `docs`. O `docs(features)` fica no fim.

### Atualização depois da revisão de `small-runtime-fixes-2`

O `apps/app/package.json` também passou a mexer no lock (importer de `apps/app`, `axios`). O commit 2
acima vira `chore: declare dependencies used by shared, web and app`, com os três manifestos e o lock. A
ordem final está no plano consolidado em `docs/features/small-runtime-fixes-2/review/review.md`.

### Commits realizados

(preenchido pelo orquestrador)

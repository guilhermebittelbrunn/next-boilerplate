# Handoff: higiene de documentação e manifestos

Implementação de `analyze/plan.md`. Nenhum contrato, rota, tela ou chave de i18n mudou.

## Blueprint → arquivos

| item | arquivos |
|------|----------|
| 1. guard de direitos do titular e recontagem | `docs/SECURITY.md`, `apps/api/CLAUDE.md` |
| 2. manifestos | `packages/shared/package.json`, `packages/auth/package.json`, `apps/web/package.json`, `pnpm-lock.yaml` |
| 3. env de e-mail da app e docs do contato | `apps/app/env.ts`, `apps/app/.env.example`, `apps/app/__tests__/appEnvEmail.test.ts` (novo), `docs/FORKING.md` |
| 4. `--sync` escreve no CHANGELOG | `.claude/skills/spec-audit/SKILL.md` |

## Contrato

Nenhum DTO nem action do SDK mudou. O raio de impacto dos manifestos:

- `@repo/shared` passa a declarar `axios` (`^1.21.1`, mesma faixa do `packages/sdk`) e `@repo/internationalization` (`workspace:*`). Quem consome `@repo/shared` não muda nada.
- `@repo/auth` deixa de exportar `./client-ui`, que apontava para um arquivo inexistente. Nenhum import de `@repo/auth/client-ui` existe no repo (grep em `apps`, `packages`, `docs` fora de `docs/features` e `.claude`: zero).
- A `web` declara `@repo/auth` (`workspace:*`), que já importava.

## Códigos de erro novos

Nenhum.

## Desvios e correções do plano

1. **O `pnpm install` completo gera churn no lock; o lock final saiu de `pnpm install --lockfile-only`.** O primeiro `pnpm install` reescreveu 163 linhas: além das 9 esperadas, re-resolveu snapshots de peer do `@radix-ui/*` (`@types/react-dom@19.0.4(@types/react@19.0.10)` virou `(@types/react@19.2.2)`) e removeu `hasown@2.0.2`. Isolei a causa restaurando o lock original: só `shared` com `--lockfile-only` dá 6 linhas, só `web` dá 3, os dois juntos dão 9, e o lock original sem nenhuma mudança de manifesto dá 0. O churn vem do install completo, não dos manifestos. O lock gravado tem só as 9 linhas dos dois importers (`git diff --numstat pnpm-lock.yaml` → `9 0`), e `pnpm install --frozen-lockfile` sai com 0 sobre ele. Nenhum pacote novo na seção `packages:`.
2. **O teste da app precisa de `// @vitest-environment node`.** A `apps/app` roda Vitest em `jsdom`. Nesse ambiente o `@t3-oss/env-nextjs` acha que está no navegador, pula a validação das chaves de servidor e lança "Attempted to access a server-side environment variable on the client" quando o `return` de uma função async lê `env.then`. O teste copiado da `web` (que roda em `node`) falhou 3/3 por isso. Com o pragma, que o `apps/app/__tests__/nextConfigImages.test.ts` já usa, a validação de servidor roda como em produção. Também troquei `return (await import("@/env")).env` por desestruturação.
3. **O grep do critério "A app não valida mais env de e-mail" acha 4 linhas, todas no teste novo** (`appEnvEmail.test.ts:27,28,31,32`), que o próprio plano manda criar. Fora de `__tests__`, o grep volta vazio. O critério precisa excluir `__tests__`.
4. **`SECURITY.md`: a frase dos guards diz "um dos seis guards (o `files` usa dois)".** O parêntese explica por que a soma de usos (20 + 9 + 12 + 6 + 0 + 2 = 49) passa de 48 rotas.

As contagens do plano (69/48/21, `account/*` ×19, `entities` ×4, `payments/*` ×7, usos por guard) foram remedidas neste checkout depois das mudanças das outras features e continuam iguais.

## Decisões em aberto

Nenhuma nova. As perguntas 2, 3 e 4 do plano (import relativo no `formattedError.ts:3`, `docs/AUTH-PANEL.md:44` e `:60`, `CHANGELOG.md:26-27`) ficaram como o plano decidiu: fora.

## Validação

| o quê | comando | resultado |
|-------|---------|-----------|
| contagem de rotas | `find "apps/api/app/(routes)" -name route.ts \| wc -l` | 69 |
| rotas sem guard | `... \| xargs grep -LE "require(CommonPanel\|OwnAccount\|Admin\|Plan\|Organization\|AccountDataRights)Api" \| wc -l` | 21, os mesmos da tabela |
| uso por guard | `grep -rlE "require<X>Api(\(\|<)" --include=route.ts` | CommonPanel 20, OwnAccount 9, Organization 12, Admin 6, Plan 0, AccountDataRights 2 |
| rotas com guard por pasta | `grep -l` com o padrão novo | account 19, entities 4, files 1, users 4, audit-events 1, payments 7, notifications 4, organization 7, invitations 1 (48) |
| lock | `pnpm install --frozen-lockfile; echo $?` | 0 |
| typecheck e testes | `pnpm turbo run typecheck test --filter=@repo/shared --filter=@repo/auth --filter=web --filter=app` | 14/14 tasks, exit 0; os 4 typecheck rodaram sem cache. `app` 190 arquivos / 1718 testes, `web` 39 / 355, `@repo/shared` 8 / 125, `@repo/auth` 17 / 245 |
| teste novo | `pnpm exec vitest run __tests__/appEnvEmail.test.ts` (em `apps/app`) | 3/3 com a mudança; 3/3 falham com o `env.ts` de `HEAD` |
| env do e2e | `pnpm exec vitest run __tests__/stackEnv.test.ts` (em `apps/e2e`) | 9/9 |
| build da app | `env -u RESEND_FROM RESEND_TOKEN="not-a-resend-token" pnpm build` (em `apps/app`, sem `.env` local) | exit 0, 23 s |
| lint | `pnpm check` | exit 0, 1341 arquivos |
| contato no FORKING | `grep -n "RESEND_FROM" docs/FORKING.md` | 403, 405, 410, 411, 543; nenhuma chama o `RESEND_FROM` de destino |

i18n: nada mudou, o teste de paridade (`@repo/internationalization`, 67 testes) passou como dependência do turbo.

## A verificar no `/test`

- Build da app com `RESEND_*` totalmente ausente. Rodei só com `RESEND_FROM` ausente e `RESEND_TOKEN` malformado; o caso ausente está coberto pelo teste unitário, não por build. Repro: `env -u RESEND_FROM -u RESEND_TOKEN pnpm --filter app build`.
- Âncora `#31-marca` no `FORKING.md:405`: o cabeçalho é `### 3.1 Marca` e a mesma âncora já é usada em `:532`, mas não abri o link renderizado.

## Lacunas de teste conhecidas

Os itens 1, 2 (parte do `auth`) e 4 são prosa ou manifesto. O instrumento é o grep e o `--frozen-lockfile`, não teste Vitest.

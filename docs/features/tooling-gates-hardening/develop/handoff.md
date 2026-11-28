# Handoff do `/develop`: endurecimento de gates e tooling

Os cinco itens do plano estão no working tree, sem desvio de decisão. Não há SDK, API, i18n nem tela: o gate
de 6 perguntas do `docs/DESIGN.md` é `N/A`, e o `/test` não precisa subir app nem abrir browser.

## Blueprint → arquivos

| item | arquivos |
|------|----------|
| 1. `shared-typecheck-gate` | `packages/shared/tsconfig.json` (novo, no molde do `@repo/sdk`), `packages/shared/package.json` (script `typecheck` e devDependencies `@repo/typescript-config`, `@types/node ^24.9.1`, `typescript ^5.9.3`), `turbo.json` (tarefa `transit` com `dependsOn: ["^transit"]`; `typecheck.dependsOn: ["transit"]`) |
| 2. `pin-radix-ui` | `packages/design-system/package.json` (`"radix-ui": "^1.8.1"`) |
| 3. `ci-runner-pin` | `.github/workflows/ci.yml` (seis `runs-on: ubuntu-26.04`) |
| 4. `web-drop-email-env` | `apps/web/env.ts` (sai `@repo/email/keys` do `extends`), `apps/web/.env.example` (saem `RESEND_FROM`/`RESEND_TOKEN`), `apps/web/package.json` (sai `@repo/email`), `apps/web/__tests__/webEnvEmail.test.ts` (novo), `docs/FORKING.md` (passo 2 da seção 7.1 e a linha `RESEND_*` da tabela de env) |
| 5. `founder-dir-gitignore` | `.gitignore` (`/founder/` no bloco das skills, logo depois de `brag-output*/`), `docs/AI-WORKFLOW.md` (parágrafo do Founder Skill) |
| lockfile | `pnpm-lock.yaml`, três hunks em `importers` |

Os outros arquivos modificados em `apps/web` (`localeSegment.test.ts`, `signInFormRedirect.test.tsx`,
`signUpAnalytics.test.tsx`, `(home)/page.tsx`, `clientLayout.tsx`, `sign-in-form-client.tsx`,
`clientLayoutAuthHeader.test.tsx`) são de outras tarefas da rodada. Não mexi neles.

## Contrato

Nenhum DTO, action ou rota mudou. O objeto `env` da web perde `RESEND_FROM` e `RESEND_TOKEN`; `git grep -n
"@repo/email\|RESEND\|resend" -- apps/web` sai vazio (exit 1), então nenhum consumidor na web lia as duas.

## Códigos de erro novos

Nenhum.

## Lockfile

`git diff --stat pnpm-lock.yaml`: 10 inserções, 4 remoções. Rodei `pnpm install` depois de cada `package.json` e
comparei com uma cópia do arquivo anterior, então cada hunk tem dono:

| hunk | importer | mudança |
|------|----------|---------|
| `@@ -310,9 +310,6 @@` | `apps/web` | sai `'@repo/email': workspace:*` |
| `@@ -527,7 +524,7 @@` | `packages/design-system` | `specifier: latest` → `specifier: ^1.8.1`, `version` igual |
| `@@ -820,9 +817,18 @@` | `packages/shared` | entram `@repo/typescript-config`, `@types/node 24.9.1`, `typescript 5.9.3` |

Nenhuma linha de `packages:` ou `snapshots:` mudou (`git diff pnpm-lock.yaml | grep -E "^ (packages|snapshots):"`
vazio). `pnpm install --frozen-lockfile` passa (exit 0). O `radix-ui` instalado continua em `1.8.1` (`node -p
"require('./packages/design-system/node_modules/radix-ui/package.json').version"`).

Para o `/review`: os três hunks estão separados por centenas de linhas, então `git add -p pnpm-lock.yaml` consegue
pôr cada um no commit do seu pacote, como a seção 12.3 do plano propõe.

## Desvios

- O teste `webEnvEmail.test.ts` tem três casos (`it.each`: ausente, vazio e malformado) em vez de um só com valor
  malformado. Os três reprovavam antes da mudança: o malformado com `Invalid environment variables` (`must start
  with "re_"`), e o ausente e o vazio porque o `createEnv` expunha as chaves com valor `undefined`, então `"RESEND_TOKEN"
  in env` era `true`. Depois da mudança, os três passam.
- Nenhuma decisão do plano foi alterada.

## Decisões em aberto

As cinco perguntas do plano já trazem a opção adotada, e o código segue cada uma. Nada novo surgiu na implementação.

## Validação (o que medi e com quê)

| afirmação | instrumento | resultado |
|-----------|-------------|-----------|
| `@repo/shared` passa no typecheck sem correção | `pnpm --filter @repo/shared typecheck` | exit 0 |
| erro de tipo em `@repo/shared` reprova o gate | sonda `packages/shared/utils/zzNegProbe.ts` com `export const broken: number = "x";` + `pnpm turbo run typecheck --filter=@repo/shared` | `TS2322` em `utils/zzNegProbe.ts(1,14)`, `Failed: @repo/shared#typecheck`. Sonda apagada; `git status --short packages/shared` mostra só `package.json` e `tsconfig.json` |
| mudar `@repo/shared` invalida o cache de quem importa, sem serializar | sonda inofensiva `zzHashProbe.ts` + `pnpm turbo run typecheck --dry=json` antes e depois, comparando `hash` | `app`, `web`, `api`, `@repo/sdk` e `@repo/shared#typecheck` mudam; `@repo/payments#typecheck` não. Cada `typecheck` depende só do próprio `#transit`; nenhum `typecheck` depende de outro (contagem 0). Sonda apagada |
| gate inteiro de typecheck | `pnpm turbo run typecheck` (com cache) | 15/15 verdes, 7 do cache, 20,4 s; `@repo/shared#typecheck` entre eles (cache miss) |
| lint | `pnpm check` | `Checked 1189 files`, `No fixes applied` |
| testes dos workspaces afetados | `pnpm turbo run test --filter=@repo/shared --filter=web --filter=@repo/design-system` | 9/9 tarefas verdes (inclui as dependências `^test`). `@repo/shared` 6 arquivos / 78 testes (os mesmos 78 de antes do `tsconfig.json`), `@repo/design-system` 14 / 238, `web` 38 / 346 |
| o teste novo separa o antes do depois | `npx vitest run __tests__/webEnvEmail.test.ts` em `apps/web`, antes da mudança no `env.ts` | 3 reprovados antes; verdes depois, dentro dos 346 da web |
| a landing builda com `RESEND_*` malformado | `RESEND_TOKEN="not-a-resend-token" RESEND_FROM="not an address" pnpm --filter web build` | exit 0, `Compiled successfully`, 13 páginas geradas |
| `/founder/` ignorado só na raiz | `mkdir -p founder && touch founder/idea.md`; `git status --short founder`; `git check-ignore -v founder/idea.md`; o mesmo em `packages/x/founder/a` | raiz: status vazio, `check-ignore` aponta `.gitignore:310:/founder/`. Aninhado: `check-ignore` exit 1 e `?? packages/x/`. As duas pastas foram removidas |
| CI | `grep -n "runs-on" .github/workflows/ci.yml` | seis linhas `ubuntu-26.04` (21, 57, 99, 120, 146, 204); `grep -c ubuntu-latest` → 0 |
| nenhuma sonda ficou | `git status --short \| grep -E "zz\|founder\|packages/x"` | vazio |
| nenhum outro doc diz que a web lê `RESEND_*` | `git grep -n "RESEND" -- docs README.md ':!docs/features' \| grep -iE "web\|landing"` | só `docs/FORKING.md:349`, sobre o destino do formulário de contato (achado da seção 11 do plano, fora do corte) |

Paridade de i18n: não se aplica, nenhuma chave mudou. `test:emulator` não roda contra este diff.

## A verificar no `/test`

- **Imagem do CI.** Só o primeiro CI da PR prova o item 3: o "Set up job" dos seis jobs (`verify`, `secrets`,
  `audit`, `changes`, `e2e`, `coverage`) tem de mostrar `Image: ubuntu-26.04`. Sem push, o critério fica 🔒.
- **Build da web antes da mudança.** Não medi que o build reprovava com `RESEND_TOKEN` malformado antes desta
  tarefa; medi só o teste unitário reprovando. Se o `/test` quiser o contraste no build, repro: `git stash push -m
  <tag> -- apps/web/env.ts` (ou checkout de `main` em outro worktree) e o mesmo comando de build.
- **Linha completa do CI.** Rodei typecheck e o `test` dos workspaces afetados, não `pnpm turbo run lint typecheck
  test` no repo inteiro. O `/test` roda a linha (com cache) e cita o número.

## Lacunas de teste conhecidas

- Os itens 1, 2, 3 e 5 não têm teste Vitest; a prova deles é a tabela acima, que o `/test` pode repetir.
- O limite do transit continua: mudar `@repo/internationalization` não invalida `@repo/shared#typecheck`, porque o
  pacote não declara essa dependência (achado da seção 11 do plano, fora do corte).

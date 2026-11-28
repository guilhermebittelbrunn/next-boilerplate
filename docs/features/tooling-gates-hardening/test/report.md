# Relatório de QA: endurecimento de gates e tooling

Branch `guilhermebittelbrunn/claude-feat-cycle-backlog`, não protegida. O working tree carrega outras tarefas da
rodada sem commit; esta etapa mediu só os arquivos desta tarefa e não editou código.

Resultado: sete critérios aprovados e um 🔒 (imagem do CI, que só a PR prova). Nenhum defeito encontrado.

## Sem browser

O diff não tem superfície de runtime visível: são `package.json`, `tsconfig.json`, `turbo.json`, `ci.yml`,
`.gitignore`, o `env.ts` da landing (que só deixa de validar duas chaves que nenhuma tela lia) e dois documentos.
Nenhum app subiu, o `agent-browser` não foi aberto e não há screenshot. O gate de 6 perguntas do `docs/DESIGN.md` não
se aplica.

## Verificar no `/test`

| # | item do `review.md` | veredito | medição |
|---|---------------------|----------|---------|
| 1 | Imagem do CI | 🔒 não verificável sem PR | `grep -n runs-on` mostra seis `ubuntu-26.04` (linhas 21, 57, 99, 120, 146, 204) e nenhum `ubuntu-latest` no repo. A metade "mesma imagem de hoje" foi confirmada: na execução `46132144324` (2026-11-28, branch do Dependabot, `ci.yml` ainda com seis `ubuntu-latest`), o log "Set up job" de `secrets`, `changes`, `verify`, `audit`, `coverage` e `e2e` mostra `Image: ubuntu-26.04`, `Version: 20261122.9.1`. O rótulo fixo ser aceito pelo GitHub só aparece no primeiro CI da PR |
| 2 | Build da web com `RESEND_*` malformado | confirmado, com o "antes" medido | Worktree de `48c4995`: exit 1, `Invalid environment variables`, `RESEND_TOKEN` com `must start with "re_"` e `RESEND_FROM` com `invalid_format`. O mesmo worktree com só os arquivos desta tarefa: exit 0, `Compiled successfully`, 13/13 páginas. Working tree completo: exit 0, 13/13 páginas |
| 3 | Suíte de `@repo/shared` com o tsconfig novo | confirmado | 6 arquivos, 78 testes, verdes. Em `48c4995`, sem o tsconfig: os mesmos 6 e 78 |
| 4 | Sonda negativa do typecheck | confirmado | `utils/zzNegProbe.ts(1,14): error TS2322: Type 'string' is not assignable to type 'number'`, `Failed: @repo/shared#typecheck`, exit 2. Sonda apagada; `git status --short packages/shared` mostra só `package.json` e `tsconfig.json` |
| 5 | Invalidação do cache | confirmado | Três `--dry=json` seguidos: antes, com `zzHashProbe.ts`, depois de apagar. Mudam `app`, `web`, `api`, `@repo/sdk`, `@repo/shared`, `@repo/auth`, `@repo/analytics` e `@repo/design-system`; ficam iguais `@repo/payments`, `@repo/email`, `@repo/internationalization`, `@repo/next-config`, `@repo/security`, `@repo/seo`, `@repo/typescript-config`, `e2e` e `email`. Os 17 hashes voltam ao valor inicial depois de apagar a sonda, então a edição paralela de outra tarefa não contaminou a comparação |
| 6 | Lockfile consistente | confirmado | `pnpm install --frozen-lockfile` no working tree: `Lockfile is up to date, resolution step is skipped`, `Already up to date`, exit 0. Repetido num worktree limpo de `48c4995` com só os arquivos desta tarefa: exit 0 |
| 7 | Suítes da web e do design system | confirmado | `web` 38 arquivos / 346 testes (o `webEnvEmail.test.ts` com 3), `@repo/design-system` 14 / 238 |

Os números do handoff (78, 38/346, 14/238, 15 typecheck, três hunks) bateram todos.

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm --filter @repo/shared test` | 6 arquivos, 78 testes, verde |
| `pnpm turbo run test --filter=web --filter=@repo/design-system` | 9/9 tarefas (inclui as dependências `^test`), do cache. `web` 38/346, `@repo/design-system` 14/238 |
| `pnpm turbo run typecheck test` | 29/29 tarefas verdes, 15 delas do cache, 4 min 16 s. Typecheck: 15 tarefas com comando. Testes: `api` 138/1992, `app` 161/1438, `web` 38/346, `@repo/auth` 16/219, `@repo/design-system` 14/238, `@repo/email` 8/209, `@repo/shared` 6/78, `@repo/internationalization` 7/67, `@repo/security` 3/65, `e2e` 4/41, `@repo/analytics` 3/41, `@repo/next-config` 2/39, `@repo/payments` 3/19, `@repo/sdk` 4/15 |
| `pnpm check` | `Checked 1189 files`, `No fixes applied`, exit 0 (segunda medição) |
| `pnpm exec vitest run __tests__/webEnvEmail.test.ts` (worktree) | Com o `env.ts` desta tarefa: 3/3 verdes. Com o `env.ts` de `48c4995`: 3/3 reprovados (`expected true to be false` e `Invalid environment variables`) |
| `pnpm turbo run typecheck --dry=json` | 17 nós `transit`, todos sem comando; `app#typecheck` depende só de `app#transit`; zero `typecheck` dependendo de outro `typecheck`. `pnpm turbo run lint test build --dry=json`: zero dependências em `#transit` ou `#typecheck` |

A primeira tentativa de `pnpm turbo run lint typecheck test` falhou só no `//#lint`, com dois erros em arquivos da
tarefa `auth-session-hygiene`, que estava em edição na mesma hora: `apps/app/__tests__/authProviderSessionWriteOnce.test.tsx:400`
(`useAwait`) e `packages/auth/provider.tsx:319` (`noExcessiveCognitiveComplexity`). Nenhum dos dois é arquivo desta
tarefa. Rodei `typecheck test` à parte (verde) e repeti `pnpm check` depois, já verde.

Paridade de i18n: não se aplica, nenhuma chave mudou. `test:emulator` não rodou: o diff não toca rules, storage nem a
suíte da API contra emulador, e a definição da tarefa no `turbo.json` não mudou. Nenhum `--force`: não houve motivo
para desconfiar do cache.

## Decisões de custo de teste

| módulo tocado | decisão |
|---------------|---------|
| `apps/web/env.ts` | O unitário `webEnvEmail.test.ts` (faixa barata) prova a regra e separa antes e depois. O build foi medido uma vez como verificação herdada, sem virar teste |
| `packages/shared` (tsconfig, script) | Sem teste novo. A prova é o gate de typecheck e a sonda negativa |
| `turbo.json` | Sem teste novo. A prova é o `--dry=json` com sonda |
| `packages/design-system/package.json`, `ci.yml`, `.gitignore`, docs | Configuração sem comportamento de runtime. A suíte existente do design system e as medições acima bastam |

Nenhum teste da faixa cara foi criado. Nenhum arquivo de teste foi criado ou editado nesta etapa.

## Lacunas

| lacuna herdada | veredito |
|----------------|----------|
| Itens 1, 2, 3 e 5 sem teste Vitest | continua aberta, de propósito: são configuração. Itens 1, 2 e 5 foram medidos aqui; o 3 fica 🔒 até a PR |
| Mudar `@repo/internationalization` não invalida `@repo/shared#typecheck` | continua aberta, fora de escopo (primeiro achado da seção 11 do plano). O dry-run é coerente com isso: a sonda em shared não muda o hash de `@repo/internationalization`, e shared não declara a dependência inversa |
| Build da web antes da mudança não medido no `/develop` | fechada: o build em `48c4995` reprova com exit 1 |
| Linha completa do CI não rodada no `/develop` | fechada: `typecheck test` 29/29 e `pnpm check` verde, em duas medições por causa da edição paralela |

## Cross-check

Só a landing muda comportamento (env). `apps/app` e `apps/api` continuam estendendo `@repo/email/keys` e validam
`RESEND_*` como antes. Tema, idioma, responsivo e perfis de usuário não se aplicam. O CI dos seis jobs fica para a PR.

## Ambiente e limpeza

Nenhum servidor subiu; as portas 3000, 3001, 3002, 3003, 9099 e 8080 estavam livres antes e continuaram assim. O
build da web no working tree sobrescreveu `apps/web/.next`, que já existia e é ignorado pelo git.

Criado e removido:

- worktree `--detach` de `48c4995` no scratchpad da sessão, com `pnpm install --frozen-lockfile` próprio. Removido com
  `git worktree remove --force` e `git worktree prune`; `git worktree list` mostra só os cinco worktrees que já
  existiam;
- sondas `packages/shared/utils/zzNegProbe.ts` e `zzHashProbe.ts`, pastas `founder/` e `packages/x/founder/`. Todas
  apagadas; `git status --short | grep -E "zz|founder|packages/x"` sai vazio.

Nenhum dado de dev foi criado ou apagado, nenhuma conta de QA foi usada e nenhuma credencial entrou neste arquivo.

# Revisão: endurecimento de gates e tooling

Revisão por leitura do diff da tarefa e dos gates estáticos com cache. Nenhum app foi subido, nenhum build
rodou e nenhuma suíte de teste foi executada aqui; o que depende disso está em "Verificar no `/test`".

## Branch

| campo | valor |
|-------|-------|
| atual | `guilhermebittelbrunn/claude-feat-cycle-backlog`, sem upstream e sem commit à frente de `origin/main` |
| regex do padrão | atual: inválida. Proposta: válida |
| proposta | `chore/tooling-gates-hardening`, a criar a partir da branch atual quando o usuário aprovar |
| por que sem `project` | o diff cruza `apps/web`, `packages/shared`, `packages/design-system`, `turbo.json`, `.gitignore` e o workflow do CI; a regra manda omitir o prefixo quando há mais de um app/pacote |

A branch não foi criada nem renomeada nesta etapa: a rodada do `/cycle` não cria branch, e o working tree
carrega outras quatro tarefas sem commit. A criação fica para a aprovação.

## Achados

| severidade | `arquivo:linha` | problema | ação |
|------------|-----------------|----------|------|
| ✅ | `turbo.json:11-16` | `transit` + `typecheck.dependsOn: ["transit"]` é exatamente o exemplo da página "Configuring tasks" do Turborepo, seção sobre tarefas dependentes em paralelo. O dry-run (turbo `2.5.8`) mostra 17 nós `transit`, todos sem comando; cada `typecheck` depende só do próprio `#transit`; zero `typecheck` dependendo de outro `typecheck` | nenhuma |
| ✅ | `turbo.json` | `lint`, `test` e `build` não dependem de `transit` nem de `typecheck` no grafo de `turbo run typecheck lint test build --dry=json`. O CI não persiste `.turbo` nem usa cache remoto (`ci.yml` só faz cache de pnpm, emuladores e Playwright), então roda tudo a frio como antes | nenhuma |
| ✅ | `packages/shared/tsconfig.json` | Molde do `@repo/sdk`. `include: ["**/*.ts"]` pega `utils/` e `__tests__/` (24 `.ts` versionados; o pacote não tem `.tsx`). Fica de fora só `vitest.config.mts`, igual aos outros pacotes com o mesmo glob. `skipLibCheck` vem do `base.json` compartilhado e o `exclude` é só `node_modules`, o padrão dos outros dez | nenhuma |
| ✅ | `apps/web/env.ts:1-7` | `git grep "RESEND\|@repo/email\|resend" -- apps/web turbo.json` vazio. `turbo.json` não tem `globalEnv`/`env` com `RESEND_*` (`envMode: loose`); `apps/web/vercel.json` só tem `ignoreCommand` com `skip-ci.js`, que lê a mensagem do commit. Nenhum pacote do qual a web depende importa `@repo/email`. O dry-run confirma que `web#build` deixou de esperar `@repo/email#build` | nenhuma |
| ✅ | `.github/workflows/ci.yml:21,57,99,120,146,204` | Seis `ubuntu-26.04`, nenhum `ubuntu-latest` no repo. A seção 2.3 do plano cita a evidência (log "Set up job" das 38 execuções de 2026-11-10 a 2026-11-28, run `46131866694` em `48c4995`). Aceito pela evidência; a prova em runner real é o primeiro CI da PR | nenhuma |
| ✅ | `pnpm-lock.yaml` | Três hunks, todos em `importers` (`apps/web` em `@@ -310`, `packages/design-system` em `@@ -527`, `packages/shared` em `@@ -820`). Nenhuma linha de `packages:` ou `snapshots:`. As entradas `typescript@5.9.3`, `'@types/node@24.9.1'` e `radix-ui@1.8.1` já existiam em `packages:` | nenhuma |
| ✅ | `.gitignore:308-310` | `git check-ignore -v --no-index founder/idea.md` aponta `.gitignore:310:/founder/`; `packages/x/founder/a` e `apps/web/founder/a` não são ignorados. Medido sem criar arquivo | nenhuma |
| ✅ | `docs/FORKING.md:350`, `:487`; `docs/AI-WORKFLOW.md:150-152` | Texto bate com o código. `git grep` em `docs/` não acha outro lugar que diga que a landing lê `RESEND_*`, nem menção a `ubuntu-latest` ou a `radix-ui` em `latest` | nenhuma |
| ✅ | `apps/web/__tests__/webEnvEmail.test.ts` | Mesmo `loadEnv` do `webEnvArcjet.test.ts`, imports explícitos de `vitest`, sem comentário. O caso malformado separa antes e depois (antes, `keys()` de `packages/email/keys.ts` recusa `re_` ausente) | nenhuma |
| 🟢 | `apps/web/.env.example:1-2` | O cabeçalho `# Server` agora fica colado ao comentário do `ARCJET_KEY`. Lê bem do jeito que está | nenhuma |

Sem achado 🔴 ou 🟡. Nenhuma correção aplicada.

A revisão genérica de bugs foi feita lendo o diff, sem rodar `/code-review`: a skill pegaria o working tree
inteiro, com as outras quatro tarefas da rodada, e o diff desta tarefa é configuração, com um único teste
novo.

## Correções aplicadas

Nenhuma.

## Raio de impacto

- `turbo.json`: muda o hash de todo `typecheck` (passa a incluir os `transit` das dependências declaradas).
  No local, o primeiro `pnpm turbo run typecheck` depois do merge roda sem cache. No CI, nada muda.
- `@repo/shared`: ganha `typecheck`, que entra no `verify` do CI (15 tarefas com script, antes 14).
- `apps/web`: o objeto `env` perde `RESEND_FROM` e `RESEND_TOKEN`; ninguém na web lia as duas.
  `RESEND_*` que sobrar no projeto da landing na Vercel passa a ser ignorada.
- `packages/design-system`: só o especificador; versão instalada igual.
- E2E: `buildStackEnv` (`apps/e2e`) deixa de herdar `RESEND_FROM=""` do `.env.example` da web; se um dev
  tiver `RESEND_*` no `apps/web/.env` local, a stack o zera como faz com qualquer chave que só o arquivo
  local define. Sem efeito, porque a web não lê mais.

## Verificar no `/test`

1. Imagem do CI. Repro: no primeiro CI da PR, abrir "Set up job" de `verify`, `secrets`, `audit`,
   `changes`, `e2e` e `coverage` e conferir `Image: ubuntu-26.04` nos seis, todos verdes. Até lá, 🔒.
2. Build da web com `RESEND_*` malformado. Repro:
   `RESEND_TOKEN="not-a-resend-token" RESEND_FROM="not an address" pnpm --filter web build`, esperado exit 0.
   Atenção: o build escreve em `apps/web/.next`; não rode com um `pnpm dev` da web de pé (o QA de
   `auth-session-hygiene` pode estar usando). O contraste "antes" é opcional, já que o teste unitário
   reprovava antes da mudança; se for medir, use `git worktree add` a partir de `main`, nunca
   `git stash` (a pilha de stash é compartilhada entre worktrees).
3. Suíte de `@repo/shared` com o `tsconfig.json` novo. Repro: `pnpm --filter @repo/shared test`, esperado
   6 arquivos e 78 testes, o número do handoff. O Vitest passa a achar esse tsconfig antes do da raiz.
4. Sonda negativa do typecheck. Repro: criar `packages/shared/utils/zzNegProbe.ts` com
   `export const broken: number = "x";`, rodar `pnpm turbo run typecheck --filter=@repo/shared`, esperar
   `TS2322`, apagar a sonda e conferir `git status --short packages/shared`.
5. Invalidação do cache. A forma do grafo foi confirmada aqui pelo dry-run; a mudança de hash não. Repro:
   sonda inofensiva em `packages/shared/utils/` e `--dry=json` antes e depois; mudam `app`, `web`, `api` e
   `@repo/sdk#typecheck`, não muda `@repo/payments#typecheck`.
6. Lockfile consistente. Repro: `pnpm install --frozen-lockfile` (é o que o `verify` roda em `ci.yml:44`).
   Como mexe em `node_modules`, faça quando nenhum app estiver de pé; o CI da PR repete de qualquer forma.
7. Suítes `web` e `@repo/design-system`: `pnpm turbo run test --filter=web --filter=@repo/design-system`,
   esperado 38/346 na web (com o teste novo) e 14/238 no design system.

## Lacunas de teste

| lacuna (handoff) | veredito |
|------------------|----------|
| Itens 1, 2, 3 e 5 sem teste Vitest | continua aberta, de propósito: são configuração. A prova é a lista acima. O item 5 foi confirmado aqui com `git check-ignore --no-index` |
| Mudar `@repo/internationalization` não invalida `@repo/shared#typecheck` (dependência não declarada) | continua aberta, fora de escopo. É o primeiro achado da seção 11 do plano |

Nenhuma lacuna nova.

## Decisões em aberto

1. Nome da branch: `chore/tooling-gates-hardening`, a partir da branch atual. Recomendação: criar só na
   hora de commitar, porque o working tree tem outras quatro tarefas. Se a rodada for para uma branch
   única, ela não passa no regex como está (`guilhermebittelbrunn/claude-feat-cycle-backlog`) e precisa de
   outro nome antes do primeiro commit.
2. As cinco perguntas do plano seguem com a opção adotada. A revisão não achou motivo para mudar nenhuma.

## Gates estáticos

| gate | resultado |
|------|-----------|
| `pnpm check` | `Checked 1189 files`, `No fixes applied`, exit 0 |
| `pnpm turbo run typecheck` (com cache) | 15/15 verdes, 15 do cache, 183 ms; inclui `@repo/shared#typecheck` |
| paridade de i18n | não se aplica, nenhuma chave mudou |
| varredura de segredo em `docs/features/tooling-gates-hardening/` | nenhuma senha, token, chave ou e-mail |

## Plano de commits

Antes do primeiro: `git diff --cached --stat` vazio. Antes de cada `git add`, conferir `git diff <arquivo>`:
se outra tarefa da rodada tiver mexido no mesmo arquivo, usar `git add -p` e levar só o hunk desta. Depois
de cada commit, `git show --stat --oneline HEAD` contra a lista.

O lockfile tem três hunks com o contexto padrão, nesta ordem: 1 `apps/web`, 2 `packages/design-system`,
3 `packages/shared`. Separação sem modo interativo:

- commit 1: `printf 'n\nn\ny\n' | git add -p pnpm-lock.yaml`
- commit 3: `printf 'n\ny\n' | git add -p pnpm-lock.yaml`
- commit 4: `git add pnpm-lock.yaml` (só sobra o hunk da web)

Em cada um, `git diff --cached pnpm-lock.yaml` tem de mostrar só o importer daquele commit.

| # | mensagem | arquivos |
|---|----------|----------|
| 1 | `chore(shared): add a typecheck task` | `packages/shared/package.json`, `packages/shared/tsconfig.json`, hunk `packages/shared` do `pnpm-lock.yaml` |
| 2 | `chore: invalidate the typecheck cache when an internal dependency changes` | `turbo.json` |
| 3 | `chore(design-system): pin radix-ui to the resolved version` | `packages/design-system/package.json`, hunk `packages/design-system` do `pnpm-lock.yaml` |
| 4 | `chore(web): stop reading the email provider keys` | `apps/web/env.ts`, `apps/web/.env.example`, `apps/web/package.json`, `apps/web/__tests__/webEnvEmail.test.ts`, hunk `apps/web` do `pnpm-lock.yaml` |
| 5 | `docs: drop the landing from the apps that validate the Resend keys` | `docs/FORKING.md` |
| 6 | `ci: pin the runner image to ubuntu-26.04` | `.github/workflows/ci.yml` |
| 7 | `chore: ignore the founder skills output` | `.gitignore`, `docs/AI-WORKFLOW.md` |
| 8 | `docs(features): tooling-gates-hardening` | `docs/features/tooling-gates-hardening/` |

Em relação ao plano do `/analyze`, `docs/AI-WORKFLOW.md` foi junto do `.gitignore` (é o mesmo assunto) e
`docs/FORKING.md` virou commit próprio logo depois do da web.

Título de PR sugerido: `chore: harden typecheck, CI image and web env gates`.

Commits realizados: (preenchido pelo orquestrador)

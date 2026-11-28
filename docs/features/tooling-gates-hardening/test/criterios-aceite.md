# Critérios de Aceite (Checklist)

Endurecimento de gates e tooling: typecheck do `@repo/shared`, `transit` no `turbo.json`, `radix-ui` fixado, imagem do
CI, landing sem `RESEND_*` e `/founder/` no `.gitignore`. Marcado `[x]` o que foi medido e passou; `[ ]` o que não
pôde ser medido nesta etapa. O número e o meio de cada item estão em [`report.md`](report.md).

- [x] **`@repo/shared` tem typecheck próprio que reprova erro de tipo** ✅
  `packages/shared/package.json` tem o script `typecheck` igual ao dos outros pacotes, e o `tsconfig.json` novo segue o
  molde do `@repo/sdk`. `pnpm turbo run typecheck` lista 15 tarefas com comando, `@repo/shared#typecheck` entre elas, e
  todas passam no código atual sem correção de tipo. A sonda `packages/shared/utils/zzNegProbe.ts` com
  `export const broken: number = "x";` faz o comando reprovar com `TS2322` em `utils/zzNegProbe.ts(1,14)` e exit 2. A
  sonda precisa de nome sem ponto inicial, senão o glob a ignora e o teste dá falso verde. A suíte do pacote segue com
  6 arquivos e 78 testes, o mesmo número medido em `48c4995`.

- [x] **Mudar `@repo/shared` invalida o cache do typecheck de quem depende dele, sem serializar o grafo** ✅
  `turbo.json` tem `transit: { dependsOn: ["^transit"] }` e `typecheck.dependsOn: ["transit"]`. Um arquivo novo em
  `packages/shared/utils/` muda o hash de `app#typecheck`, `web#typecheck`, `api#typecheck` e `@repo/sdk#typecheck` no
  `--dry=json` e deixa igual o de `@repo/payments#typecheck`, que não importa shared. Apagada a sonda, os 17 hashes
  voltam ao valor inicial. No mesmo dry-run, nenhuma tarefa `typecheck` tem outra `typecheck` em `dependencies`, e
  `lint`, `test` e `build` não dependem de `transit`. Limite aceito: mudança em `@repo/internationalization` ainda não
  invalida `@repo/shared#typecheck`, porque o pacote não declara essa dependência (achado separado).

- [x] **`radix-ui` deixa de usar `latest` e continua em `1.8.1`** ✅
  `packages/design-system/package.json` declara `"radix-ui": "^1.8.1"`. No `pnpm-lock.yaml`, o importer
  `packages/design-system` muda só a linha `specifier`, e a versão instalada lida em `node_modules` é `1.8.1`. Qualquer
  mudança em `packages:` ou `snapshots:` ligada a `@radix-ui/*` reprovaria o item, porque significaria atualização de
  dependência; não há nenhuma. A suíte do design system passa com 14 arquivos e 238 testes.

- [ ] **Os seis jobs do CI rodam numa imagem fixa, a mesma de hoje** 🔒
  Os seis `runs-on` de `.github/workflows/ci.yml` dizem `ubuntu-26.04` e nenhum arquivo do repo diz `ubuntu-latest`. A
  parte "a mesma de hoje" foi medida: na execução `46132144324` (2026-11-28, ainda com `ubuntu-latest`), o "Set up job"
  dos seis jobs mostra `Image: ubuntu-26.04`. A parte que falta é o rótulo fixo ser aceito pelo GitHub: só o primeiro
  CI da PR prova, com `Image: ubuntu-26.04` em `verify`, `secrets`, `audit`, `changes`, `e2e` e `coverage` e os seis
  verdes. Sem push, o critério fica não verificado em vez de aprovado.

- [x] **A landing não lê nem valida mais `RESEND_*`** ✅
  `apps/web/env.ts` não importa `@repo/email/keys`, `apps/web/package.json` não depende de `@repo/email` e
  `apps/web/.env.example` não publica `RESEND_FROM`/`RESEND_TOKEN`; `git grep` dessas três referências em `apps/web`
  sai vazio. Com `RESEND_TOKEN="not-a-resend-token"` e `RESEND_FROM="not an address"`, o build da web em `48c4995`
  reprova com `Invalid environment variables` (`must start with "re_"`) e exit 1; com os arquivos desta tarefa, o mesmo
  build termina com exit 0 e 13 páginas geradas. Ausente, vazio ou malformado dão o mesmo resultado no teste novo, que
  reprova os três casos contra o `env.ts` antigo. `apps/app/env.ts` e `apps/api/env.ts` continuam estendendo
  `@repo/email/keys`.

- [x] **Documentação de env reflete que só a `app` valida `RESEND_*` além da API** ✅
  `docs/FORKING.md:350` e a linha `RESEND_*` da tabela de env deixam de citar a `web`. `git grep "RESEND"` em `docs/` e
  no `README.md` não acha outro texto que diga que a landing lê essas variáveis. Sobra só `docs/FORKING.md:349`, sobre o
  destino do formulário de contato, que é achado fora do corte.

- [x] **`founder/` na raiz é ignorado, e só na raiz** ✅
  `.gitignore:310` tem `/founder/`. Um `founder/idea.md` criado na raiz não aparece no `git status`, e
  `git check-ignore -v` aponta essa linha. `packages/x/founder/a` aparece como `??` e não é ignorado; `apps/web/founder/a`
  também não. `docs/AI-WORKFLOW.md` diz que a pasta é ignorada por padrão e que o fork remove a linha para versionar o
  material.

- [x] **O lockfile muda só nos três importers esperados e o install congelado passa** ✅
  `git diff pnpm-lock.yaml` tem 10 inserções e 4 remoções, todas entre as linhas 11 e 834, a seção `importers`
  (`packages:` começa na 835): `apps/web` perde `@repo/email`, `packages/design-system` troca o `specifier` do
  `radix-ui` e `packages/shared` ganha as três devDependencies. `pnpm install --frozen-lockfile` passa no working tree
  (`Lockfile is up to date`, exit 0) e também num worktree limpo de `48c4995` com só os arquivos desta tarefa aplicados.

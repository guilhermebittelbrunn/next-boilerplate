# Handoff do `/develop`: versão do core, changelog próprio e roteiro de atualização dos forks

Rodada autônoma do `/cycle`. Nenhum app nem pacote mudou: só arquivos da raiz, documentação e ferramental
do pipeline em `.claude/`. Sem commit, sem branch, sem tag, sem push. O índice ficou vazio
(`git diff --cached --stat` sem saída, conferido depois da última edição).

## Blueprint → arquivos

| item do plano | arquivo | o que mudou |
|---------------|---------|-------------|
| 10.1 | `package.json` | `"version": "5.2.3"`, `bin` e `files` saem; entram `"private": true` (entre `name` e `version`) e `"version": "1.0.0"` |
| 10.1 | `.autorc` | apagado com `rm` |
| 10.2 | `docs/NEXT-FORGE-CHANGELOG.md` | novo (untracked). Conteúdo integral do `CHANGELOG.md` antigo com um cabeçalho de 7 linhas no topo |
| 10.3 | `CHANGELOG.md` | reescrito: changelog do core, `## [Não lançado]` vazio, `## [1.0.0] - 2026-11-30` com 53 specs em 8 grupos, `### Removido` e `### O que o fork precisa fazer` |
| 10.4 | `.claude/skills/spec-audit/SKILL.md` | §4.2: parágrafo de escopo cita o `CHANGELOG.md`; passo 6 novo (entrada no changelog); relato vira passo 7 e lista o `CHANGELOG.md` no commit `docs(specs): close <id>`; duas linhas de "Limites" |
| 10.4 | `.claude/commands/spec.md` | tabela de modos (linha do `--close`) e Passo 2.1, item 5 |
| 10.4 | `.claude/commands/cycle.md` | Passo 5.1, lista do que o fechamento faz |
| 10.4 (desvio) | `.claude/agents/estrategista-produto.md` | §3.1 Fechamento: "acrescente a linha dela no `CHANGELOG.md` da raiz" |
| 10.4 | `docs/TASK-PIPELINE.md` | parágrafo do ciclo fechado e linha `/spec` da tabela de comandos |
| 10.4 | `docs/AI-WORKFLOW.md` | "Fechar a spec na branch da feature" |
| 10.4 | `specs/README.md` | item 4 do ciclo de vida, uma linha nova |
| 10.5 | `docs/FORKING.md` | §1 subseção "Atualizar a partir do core", tabela de resíduos, nota abaixo da tabela, mapa da §12 |
| 10.5 | `docs/SETUP.md` | lista de resíduos da raiz sem `.autorc` e `CHANGELOG.md` |

### Hunks desta tarefa no `docs/FORKING.md`

O arquivo já tinha dois hunks de `organization-event-notifications` (`@@ -572,2 +612,3 @@` e
`@@ -588 +629,5 @@`, seção "Avisar o usuário: um tipo de notificação novo"). Não mexi neles. Os desta
tarefa, pela saída de `git diff -U0 docs/FORKING.md`:

```
@@ -88,2 +88,40 @@   linha solta "Para trazer uma melhoria do core..." → subseção "### Atualizar a partir do core"
@@ -98 +136 @@       linha `package.json` da tabela de resíduos (sem bin/files, "Não mude o `version`")
@@ -100,2 +137,0 @@  linhas `.autorc` e `CHANGELOG.md` removidas da tabela
@@ -104,0 +141,4 @@  nota nova abaixo da tabela: o `CHANGELOG.md` é do core; histórico em NEXT-FORGE-CHANGELOG.md
@@ -626 +671 @@      §12: `tsup.config.ts`, `.autorc`, `CHANGELOG.md` → só `tsup.config.ts` ("Resíduo do projeto de origem")
```

Para separar no commit, o `/review` usa `git add -p docs/FORKING.md` e aceita só esses cinco.

## Contrato

Nenhum DTO, action ou rota. Nenhum código de erro novo, nenhuma chave de i18n.

## Desvios do plano

1. **`mv` em vez de `git mv`** (restrição da rodada). O índice continua vazio. O `git status` mostra
   `M CHANGELOG.md` e `?? docs/NEXT-FORGE-CHANGELOG.md`; o rename não aparece como tal até alguém dar
   `git add` nos dois.
2. **`.claude/agents/estrategista-produto.md` também mudou.** O plano listava a skill e os dois comandos,
   mas quem executa o `--close` é esse agent, e a §3.1 dele mandava editar "só as linhas dela no
   `BACKLOG.md`". Sem a mudança, a instrução do agent contradiria o passo 6 novo da skill.
3. **Passo 6 da skill ganhou duas linhas que o plano não escreveu**: a forma exata da checagem de
   duplicata (o `id` aparece como ``[`<id>`]``) e "se a linha não puder ser escrita, o fechamento segue e
   o motivo entra no relato". A segunda estava no texto do plano (§10.4, primeira frase), mas não dentro
   do passo.
4. **O parágrafo "Escopo" do §4.2 também mudou.** Ele dizia que a única edição fora da spec e do
   `BACKLOG.md` era trocar links. Deixado como estava, contradiria o passo 6.
5. **Roteiro do fork, passo 1:** acrescentei uma frase para o fork anterior à 1.0.0. O primeiro merge pode
   conflitar no topo do `package.json`, porque o fork que seguiu a tabela de resíduos antiga trocou o `name`
   e apagou `bin`/`files`, e o core apaga as mesmas linhas e insere `"private": true` no meio. A frase diz
   como resolver (fica o `name` do fork, entram o `"private": true` e o `version` do core). É hipótese de
   leitura do diff, não medida; ver "A verificar no `/test`".
6. **"O que o fork precisa fazer" da 1.0.0 cita também o Cloud Storage (§6)** entre os serviços opt-in. O
   plano listava §12, §15, §16, §20 e §21; o §6 do `PRE-PRODUCTION.md` também é "só se o fork usa".
7. **Seção `### Removido` na 1.0.0** com o `.autorc` e o `bin`/`files`. Não estava no esqueleto do plano,
   mas é o tipo de mudança que o fork precisa ver no changelog.
8. **Números de linha do plano desatualizados no `package.json`**: o `name` está na linha 8 e o `version`
   estava na 9 por causa do bloco `"//"` no topo. Sem efeito na edição.

## Conferências feitas (com o instrumento)

- Versão: `node -p "require('./package.json').version + ' ' + require('./package.json').private"` →
  `1.0.0 true`.
- Lockfile intacto: `shasum` do `pnpm-lock.yaml` antes, `pnpm install --frozen-lockfile --offline` →
  `Done in 1s`, `shasum -c` → `pnpm-lock.yaml: OK`.
- Nada depende de `bin`, `files` ou `.autorc`: `grep -rn` por `\.autorc|dist/index\.js|"bin"|auto shipit|npx auto`
  em `*.json`, `*.yml`, `*.yaml`, `*.ts`, `*.mjs`, `*.js`, `*.sh` (fora de `node_modules`/`.git`) só
  achou o próprio `package.json`. `grep -rln 'autorc|CHANGELOG'` no repo só achou docs e specs, nenhum
  script, workflow ou `turbo.json`. O `tsup.config.ts` continua apontando para `scripts/index.ts`, que não
  existe (P4, fora do escopo).
- Histórico do next-forge preservado: `git show HEAD:CHANGELOG.md | diff - <(tail -n +8 docs/NEXT-FORGE-CHANGELOG.md)`
  → sem diferença. Arquivo novo com 4.880 linhas (4.873 originais mais 7 de cabeçalho).
- Contagem do changelog: `grep -c '^- .*(\[`' CHANGELOG.md` → `53`. Os ids do changelog, extraídos com
  `grep -o`, batem com a lista do plano (`diff` vazio). Nenhum id repetido (`uniq -d` vazio).
- Cada spec citada existe: os 52 `docs/features/*/spec.md` têm `status: done` (laço sobre o frontmatter),
  e todo link `docs/features/<id>/spec.md` do changelog existe no disco (laço com `[ -e ]`, nenhum
  `MISSING`). A 53ª, `core-versioning-fork-updates`, aponta para a pasta `docs/features/core-versioning-fork-updates/`,
  que existe; o `spec.md` só nasce no `/spec --close`.
- Os 52 ids de "Entregues" no `specs/BACKLOG.md` (extraídos da tabela com `awk`) são os mesmos 52 de
  `docs/features/*/spec.md` (`diff` vazio).
- Títulos das linhas: tirados do `title:` do frontmatter de cada `spec.md` por script, sem as aspas do
  YAML.
- Seções do `PRE-PRODUCTION.md` citadas no changelog conferidas por `grep -n '^##'`: §1 `:19`, §1.2 `:85`,
  §1.4 `:147`, §1.12 `:392`, §6 `:488`, §12 `:633`, §15 `:867`, §16 `:901`, §20 `:947`, §21 `:982`. Os
  scripts `backfill-instants` e `backfill-audit-levels` existem em `apps/api/package.json:14-15`. A §8 do
  `FORKING.md` é "Referência das variáveis de ambiente" (`:442` antes da edição).
- Âncoras do `AUDIT.md` usadas no changelog existem: `## Entregues` (`:1005`) e
  `## Tarefas diretas entregues (sem spec)` (`:542`).
- Idempotência do fechamento desta spec: `[`core-versioning-fork-updates`]` já está no `CHANGELOG.md`, então
  o passo 6 novo, aplicado no `/spec --close` desta spec, não escreve nada (leitura da regra; ver abaixo).

## Validação

- `pnpm check` → `Checked 1333 files in 772ms. No fixes applied.`
- Typecheck e testes: não rodados. Nenhum `.ts`, `.tsx` nem teste mudou; vale o número da etapa anterior.
- Paridade de i18n: N/A, nenhuma chave mudou.
- Índice: `git diff --cached --stat` sem saída.

## A verificar no `/test`

- **F1, merge sem conflito no `package.json`.** Clone descartável no scratchpad, commit "core 1.0.0" com
  o working tree, branch `fork` com `name` trocado, core sobe para `1.1.0`, merge da tag. Esperado: sem
  conflito, `version` vira `1.1.0`, `name` fica. Caso de controle com `name` e `version` adjacentes.
- **F2, fork anterior à 1.0.0.** Branch do commit pai (versão `5.2.3`) que seguiu a tabela de resíduos
  antiga (trocou `name`, apagou `bin`/`files`): medir se o primeiro merge conflita no topo do
  `package.json` (desvio 5) e se `git merge-base HEAD upstream/main` devolve o ponto certo.
- **Roteiro palavra por palavra:** `git tag -l 'v*' --sort=-v:refname | head -1` e
  `git diff v<partida> v<nova> -- CHANGELOG.md` no clone.
- **F4, fechamento:** ler o §4.2 novo e simular um fechamento hipotético (linha no formato definido,
  subtítulo criado se faltar, sem duplicar quando o id já está). No `/spec --close` real desta spec,
  conferir que o `CHANGELOG.md` não ganha linha.
- **Render do markdown:** âncora `#atualizar-a-partir-do-core` do `FORKING.md` e as do `AUDIT.md` no
  GitHub; o ``[`<id>`]`` com crase dupla na skill.

## Decisões em aberto

As P1 a P8 do plano seguem como foram adotadas. Nada novo bloqueou.

## Lacunas de teste conhecidas

Nenhum teste Vitest, por decisão do plano (P5): não há código executável novo, e travar `version` contra
o cabeçalho do changelog criaria um gate no `pnpm test`.

## Passo manual (seu, depois do merge)

`git tag -a v1.0.0 <sha-do-merge> -m "v1.0.0"` e `git push origin v1.0.0`, com o SHA do merge em `main`.

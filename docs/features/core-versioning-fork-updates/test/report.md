# Relatório do `/test`: versão do core, changelog próprio e roteiro de atualização dos forks

Rodada autônoma do `/cycle`, em 2026-11-30, na branch `guilhermebittelbrunn/claude-cycle-sequential-specs`
(não protegida; o nome reprova no regex, como o `review.md` já registrou). Placar: 15 critérios aprovados,
0 reprovados, 1 não verificado (render no GitHub). Nenhum defeito bloqueante; quatro observações 🟢 no fim.

## Sem browser, sem app

O diff mexe em `package.json` da raiz, `.autorc`, changelogs, `docs/`, `specs/` e `.claude/`. Não há rota,
tela, hook nem pacote executável novo, então não subi app, API nem `agent-browser`, e não há pasta
`test/e2e/`. A prova do roteiro é um fork simulado em clones descartáveis no scratchpad da sessão.

## Ambiente da simulação

- Clone `core`: `git clone --no-local` do repositório, `git remote remove origin`, checkout do `HEAD`
  real (`554d832`, `version` `5.2.3`), working tree atual copiado por cima com `rsync` a partir de
  `git ls-files -co --exclude-standard`, commit "core 1.0.0" e tag anotada local `v1.0.0`. O `git status`
  do clone antes do commit listava os mesmos arquivos que o do repositório real (`.autorc` apagado
  incluído). Depois, commit "core 1.1.0" (`version` `1.1.0`, versão cortada no `CHANGELOG.md` com uma spec
  hipotética, uma linha a mais no `docs/GLOSSARY.md`) e tag `v1.1.0`.
- Forks `forkA` (pós-1.0.0) e `forkB` (pré-1.0.0): clones do `core` com o remote renomeado para
  `upstream`, que aponta para o diretório local do `core`. Nenhum deles alcança o GitHub.
- Repositório `ctl`: `git init` isolado para o caso de controle do `package.json`.
- Todos os clones foram apagados no fim. No repositório real, `git diff --cached --stat` saiu vazio e
  `git tag -l 'v*'` não listou nada.

## Verificar no `/test` (lista do `review.md`)

1. **F1, merge sem conflito no `package.json` depois da 1.0.0: confirmado.** No `forkA`, com `name`
   `meu-produto`, `git merge v1.1.0` deu "Auto-merging package.json / Merge made by the 'ort' strategy",
   três arquivos, nenhum conflito. Resultado: `name` `meu-produto`, `private` `true`, `version` `1.1.0`.
   Controle no `ctl`, com `name` e `version` adjacentes (sem a linha `private`): o mesmo par de mudanças
   deu `CONFLICT (content): Merge conflict in package.json`. A linha `"private": true` é o que evita o
   conflito.
2. **F2, fork anterior à 1.0.0: confirmado.** O `forkB` partiu de `554d832` e seguiu a tabela antiga:
   `name` trocado, `bin`/`files` apagados, `CHANGELOG.md` apagado (`git rm`), `.autorc` reescrito.
   `git merge-base HEAD upstream/main` devolveu `554d8327d885…`, o commit pai do "core 1.0.0". O merge de
   `v1.1.0` (e também o de `v1.0.0`) conflitou em exatamente três arquivos: `.autorc` (UD, modify/delete),
   `CHANGELOG.md` (DU, delete/modify) e `package.json` (UU, um hunk só: `name`+`version` do fork contra
   `name`+`private`+`version` do core). Com a resolução do passo 1 do roteiro, `git checkout v1.1.0 --
   CHANGELOG.md` e `git rm .autorc` saíram com código 0, o topo do `package.json` ficou com o `name` do
   fork e o `private`/`version` do core, e `git commit --no-edit` concluiu o merge. Estado final:
   `meu-produto true 1.1.0`, sem `bin` nem `files`, `.autorc` ausente, `CHANGELOG.md` idêntico ao da tag
   (`cmp` sem diferença). Variante medida a mais: fork antigo que só trocou o `name` também conflita no
   `package.json`, o que o roteiro já avisa com "pode conflitar".
3. **Roteiro palavra por palavra: confirmado.** No `forkA`: `git fetch upstream --tags` trouxe `v1.1.0`;
   `node -p "require('./package.json').version"` deu `1.0.0`; `git tag -l 'v*' --sort=-v:refname | head -1`
   deu `v1.1.0`. Os três comandos do passo 2 rodaram: o diff do `CHANGELOG.md` mostrou só a seção
   `## [1.1.0]` nova, o `git log` mostrou `core 1.1.0` e o `--stat` três arquivos. No `forkB`, os mesmos
   comandos com o SHA do merge-base no lugar de `v<partida>` rodaram. O passo 3 criou
   `chore/core-update-1-1-0`. Contra o regex do `revisor-codigo`: `chore/core-update-1-1-0` e
   `chore/core-update-2-0-0` passam; `chore/core-v1.1.0` reprova. `pnpm install` e os gates do passo 3 não
   rodaram dentro do fork simulado; o `pnpm install` foi medido no clone do core (seção Gates).
4. **F4, fechamento: confirmado.** Simulei o passo 6 do §4.2 com um script descartável que segue o texto da
   skill (checagem do `name`, checagem de ``[`<id>`]``, subtítulo por tipo criado se faltar, linha no
   formato). Com "Não lançado" vazio, o passo criou `### Adicionado` e a linha
   ``- Funcionalidade alfa do QA ([`qa-alpha`](docs/features/qa-alpha/spec.md))``. Repetir com o mesmo
   `id` não escreveu nada; um `id` já cortado em `1.1.0` e o próprio `core-versioning-fork-updates` (em
   `1.0.0`) também não. Paralelo, três cenários a partir da mesma base:
   - mesmo tipo, "Não lançado" vazio: o segundo merge conflitou; o git deixou `### Adicionado` fora dos
     marcadores e só as duas linhas dentro. Mantendo as duas, ficou um subtítulo e duas linhas;
   - mesmo tipo, subtítulo já com uma linha: conflito igual, mesma resolução, três linhas sob um subtítulo;
   - tipos diferentes (Adicionado e Corrigido), subtítulo Adicionado já existente: o merge entrou sem
     conflito, com os dois subtítulos.
5. **Passo 6 no fork: confirmado.** No `forkA` e no `forkB`, com `name` `meu-produto`, o passo foi pulado
   com o relato "repositório é fork; CHANGELOG.md é do core", e `git diff --quiet CHANGELOG.md` saiu 0 no
   `forkA`. Controle no `core`, com `name` `next-forge`: a linha entrou (item 4).
6. **Render no GitHub: parcial, 🔒.** Pela regra de slug, `### Atualizar a partir do core`
   (`FORKING.md:88`) vira `#atualizar-a-partir-do-core`, `## Entregues` (`AUDIT.md:1005`) vira
   `#entregues` e `## Tarefas diretas entregues (sem spec)` (`AUDIT.md:542`) vira
   `#tarefas-diretas-entregues-sem-spec`. Cada título aparece uma vez no arquivo. O ``[`<id>`]`` com
   crase dupla renderiza como código contendo `` [`<id>`] `` pela especificação do CommonMark. Não abri a
   página renderizada; fica para a PR.

## Medições extras

- Contagem e links do changelog: 53 linhas de entrega (`grep -c`), nenhum `id` repetido. `comm` entre os
  ids do `CHANGELOG.md` e os diretórios de `docs/features/*/spec.md` mostra só
  `core-versioning-fork-updates` sobrando, como esperado até o `/spec --close`. Todos os links relativos
  do arquivo existem no disco.
- Histórico do next-forge: `git show HEAD:CHANGELOG.md | diff -q - <(tail -n +9 docs/NEXT-FORGE-CHANGELOG.md)`
  sem diferença; o arquivo tem 4.881 linhas.
- `"private": true` de fato bloqueia publicação: um `package.json` mínimo com o `name`, o `private` e o
  `version` da raiz, publicado contra um registro em porta fechada (`127.0.0.1:9`), parou em
  `npm error code EPRIVATE` antes de tentar a rede. O `--dry-run` do npm e do pnpm não serve como prova:
  os dois listam `+ next-forge@1.0.0` mesmo com o pacote privado, porque pulam essa checagem.

## Gates

| comando | onde | resultado |
|---------|------|-----------|
| `pnpm check` | repo real, com cache | `Checked 1333 files in 715ms. No fixes applied.` |
| `pnpm test` (raiz, `JAVA_HOME` no openjdk@21) | repo real, com cache, sem `--force` | 15/15 tarefas, 12 do cache; `api:test` e `app:test` com cache miss pelo diff de outras features; `api:test:emulator` sempre fora do cache |
| `pnpm install --frozen-lockfile --offline --ignore-scripts` | clone `core` na `v1.0.0` | `Done in 11.4s`; `shasum -c` do `pnpm-lock.yaml`: OK; lockfile do clone igual ao do repo (`cmp`) |

Testes por workspace no `pnpm test`: api 2.565, app 1.684, web 355, design-system 252, auth 245, email
234, shared 125, internationalization 67, security 65, analytics 41, next-config 39, sdk 35, payments 19,
api:test:emulator 348. Total 6.074, nenhuma falha. O `--ignore-scripts` no install do clone evitou rodar
hooks de pós-instalação fora do repositório; o objeto da medição era o lockfile.

O `test:emulator` sobe e derruba os próprios emuladores. Conferi as portas 8080, 9099, 9199, 4000, 4001,
4400 e 4500 antes e depois: todas livres. Não subi nenhum servidor e não reutilizei nenhum do usuário.

Typecheck e paridade de i18n não rodaram: nenhum `.ts`, `.tsx` nem chave de tradução mudou nesta feature.

## Decisões de custo de teste

Nenhum teste novo. Não há código executável no diff; um teste comparando `version` com o cabeçalho do
`CHANGELOG.md` seria um gate novo no `pnpm test`, que a spec descarta (P5 do plano). A simulação em clone é
a prova e não fica no repositório.

## Observações (não bloqueiam)

- 🟢 **"A segunda PR conflita" é mais forte que o medido.** `.claude/commands/cycle.md:237-238` diz que a
  segunda PR "conflita no `CHANGELOG.md`", e o passo 6 da skill diz "a segunda PR conflita aqui". Com
  tipos diferentes e o primeiro subtítulo já existente, o merge entrou sem conflito. A resolução escrita
  continua certa quando há conflito. Repro: item 4 acima, terceiro cenário.
- 🟢 **No fork anterior à 1.0.0, o diff do passo 2 é longo.** `git diff <merge-base> v1.1.0 --
  CHANGELOG.md` imprimiu 5.015 linhas, quase todas a remoção do histórico do next-forge; as entregas são
  67 linhas `+- `. Para o primeiro merge, `git show v<nova>:CHANGELOG.md` lê melhor. Melhoria de texto
  opcional no `FORKING.md`.
- 🟢 **A checagem de fork depende do `name` literal `next-forge`.** Um fork que não trocou o `name` (a
  tabela de resíduos manda trocar, mas nada obriga) vai escrever no `CHANGELOG.md` do core; e se o core um
  dia renomear o pacote raiz, o passo 6 passa a pular sem aviso. Repro: rodar o passo 6 num fork com
  `name` `next-forge`.
- 🟢 **`## [Não lançado]` aparece três vezes no `CHANGELOG.md`.** Duas são menções em prosa ("Como cortar
  uma versão" e o parágrafo sobre o `/spec --close`). Quem localizar o ponto de inserção pela string sem
  âncora de linha pode cair no lugar errado; uma edição por `old_string` exata falha por ambiguidade e
  força mais contexto, então o risco é baixo.

## Lacunas herdadas

- "Nenhum teste Vitest, por decisão do plano (P5)" (handoff e review): **fora de escopo**, pelo mesmo
  motivo da seção de custo.
- "Render do markdown no GitHub" (handoff e review): **continua aberta**, só a leitura de slug foi feita.
- Achado do `review.md` sobre o `--sync` não chamar o passo 6 ao arquivar spec (`SKILL.md:123`):
  **fora de escopo** do `/test`; segue como achado de backlog.
- "No `/spec --close` real desta spec, conferir que o `CHANGELOG.md` não ganha linha" (handoff): **fechada
  por simulação**; o `id` já está no arquivo e o passo 6 simulado não escreveu. A conferência no
  fechamento real é do `/spec --close`.

## Estado de dev alterado

Nenhum. Nada no Firebase, nenhuma conta criada, nenhuma tag nem commit no repositório real. Os clones do
scratchpad foram apagados.

## Segredos

Varri a pasta `docs/features/core-versioning-fork-updates/` por senha, token, chave e e-mail antes de
fechar a etapa. Nada encontrado.

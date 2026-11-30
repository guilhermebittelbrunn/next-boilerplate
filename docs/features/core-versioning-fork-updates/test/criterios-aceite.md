# Critérios de Aceite (Checklist)

Status medido no `/test` de 2026-11-30. O diff não tem superfície de runtime, então a medição foi feita num
fork simulado em clones descartáveis do repositório, com o working tree commitado como "core 1.0.0" e a tag
local `v1.0.0`. O meio de cada medição está entre parênteses; o detalhe fica em `test/report.md`.

- [x] **A raiz é um pacote privado na versão 1.0.0** (leitura do JSON + npm)
  O `package.json` da raiz diz `"version": "1.0.0"` e `"private": true`, com `private` entre `name` e
  `version`, e não tem mais `bin` nem `files`. Um pacote com esses três campos (`name`, `private`,
  `version`) é recusado pelo `npm publish` com `EPRIVATE` antes de qualquer acesso à rede.

- [x] **O lockfile não muda** (clone)
  `pnpm install --frozen-lockfile --offline --ignore-scripts` no clone termina sem erro e o `shasum` do
  `pnpm-lock.yaml` continua igual ao de antes. O lockfile do clone é byte a byte o do repositório real.

- [x] **O `.autorc` some e nada dependia dele** (leitura)
  O arquivo não existe no working tree. A busca do `/review` por consumidores de `.autorc`, `bin`,
  `dist/index.js` e `auto shipit` não achou nenhum, e a suíte inteira passa sem ele.

- [x] **O changelog do core lista as 53 specs entregues** (script)
  O `CHANGELOG.md` tem 53 linhas de entrega, sem `id` repetido. Os ids batem um a um com os 52
  `docs/features/*/spec.md` mais esta feature, e todo link relativo do arquivo aponta para algo que existe
  no disco.

- [x] **"O que o fork precisa fazer" da 1.0.0 cita backfills, índices e o conflito do changelog** (leitura)
  A seção traz `pnpm --filter api backfill-instants` (§1.4), `pnpm --filter api backfill-audit-levels`
  (§1.12), a publicação de regras e índices (§1) e a resolução do conflito no `CHANGELOG.md` para fork que
  o apagou.

- [x] **O histórico do next-forge fica preservado** (diff)
  `docs/NEXT-FORGE-CHANGELOG.md` tem 4.881 linhas: as 4.873 do `CHANGELOG.md` antigo mais 8 de cabeçalho.
  `git show HEAD:CHANGELOG.md` comparado com `tail -n +9` do arquivo novo não tem diferença.

- [x] **Fork depois da 1.0.0 atualiza sem conflito no `package.json`** (fork simulado, F1)
  Um fork que trocou o `name` para `meu-produto` faz `git merge v1.1.0` sem conflito. O `version` vira
  `1.1.0` e o `name` continua `meu-produto`. No controle, sem a linha `"private": true` entre `name` e
  `version`, o mesmo merge conflita no `package.json`; a linha é o que separa os dois hunks.

- [x] **O roteiro do `FORKING.md` funciona palavra por palavra** (fork simulado)
  `git fetch upstream --tags` traz as tags, o `node -p` devolve a versão de partida e
  `git tag -l 'v*' --sort=-v:refname | head -1` devolve `v1.1.0`. Os três comandos do passo 2 rodam, e o
  merge do passo 3 sai numa branch `chore/core-update-1-1-0`, que passa no regex de branch do repo
  (`chore/core-v1.1.0`, o nome antigo, reprova).

- [x] **Fork anterior à 1.0.0 conclui o primeiro merge com a resolução escrita** (fork simulado, F2)
  Um fork que partiu do commit com `version` `5.2.3` e seguiu a tabela de resíduos antiga (trocou o `name`,
  apagou `bin`/`files`, apagou o `CHANGELOG.md`, reescreveu o `.autorc`) tem como `git merge-base HEAD
  upstream/main` exatamente aquele commit. O merge conflita em três arquivos: `.autorc` (modify/delete),
  `CHANGELOG.md` (delete/modify) e o topo do `package.json`. Seguindo o passo 1 (`git checkout v<nova> --
  CHANGELOG.md`, `git rm .autorc`, `name` do fork com `private` e `version` do core), o merge fecha, o
  `CHANGELOG.md` fica igual ao do core e o `package.json` fica `meu-produto`, `private`, `1.1.0`, sem
  `bin`/`files`.

- [x] **O fechamento acrescenta a linha da spec em "Não lançado"** (simulação do passo 6)
  Seguindo o §4.2 do `spec-audit`, uma spec hipotética entra como
  ``- <title> ([`<id>`](docs/features/<slug>/spec.md))`` sob `### Adicionado`, que é criado quando falta.
  Não sobe versão nem cria tag.

- [x] **O fechamento é idempotente** (simulação do passo 6)
  Repetir o passo com o mesmo `id` não escreve nada. Um `id` que já entrou numa versão cortada (`1.0.0` ou
  `1.1.0`) também não ganha linha nova, inclusive o desta feature.

- [x] **Dois fechamentos em paralelo se resolvem mantendo as duas linhas** (simulação com branches)
  Duas branches que fecham specs do mesmo tipo a partir da mesma base conflitam no segundo merge, tanto com
  "Não lançado" vazio quanto com o subtítulo já existente. O git deixa o subtítulo fora do conflito e só as
  duas linhas dentro; manter as duas resolve, sem subtítulo duplicado. Com tipos diferentes (Adicionado e
  Corrigido) o merge entra sem conflito.

- [x] **No fork, o fechamento não escreve no changelog** (simulação do passo 6)
  Com `name` igual a `meu-produto`, o passo é pulado, o relato diz que o repositório é fork e
  `git diff --quiet CHANGELOG.md` confirma o arquivo intacto. No controle, com `name` igual a `next-forge`,
  a linha entra.

- [x] **Âncoras citadas existem e são únicas** (leitura do slug)
  `### Atualizar a partir do core` (`FORKING.md:88`) gera `#atualizar-a-partir-do-core`; `## Entregues`
  (`AUDIT.md:1005`) e `## Tarefas diretas entregues (sem spec)` (`AUDIT.md:542`) geram `#entregues` e
  `#tarefas-diretas-entregues-sem-spec`. Cada título aparece uma vez.

- [ ] **Render no GitHub** (🔒 não verificado)
  As âncoras e o ``[`<id>`]`` da skill foram conferidos pela regra de slug do GitHub, sem abrir a página
  renderizada. A conferência visual fica para a PR.

- [x] **Nada quebra na suíte** (gates)
  `pnpm check` limpo e `pnpm test` da raiz verde com cache: 15 tarefas, 6.074 testes, nenhuma falha.

# Revisão: versão do core, changelog próprio e roteiro de atualização dos forks

Rodada autônoma do `/cycle`. O diff não tem superfície de runtime: `package.json` da raiz, `.autorc`
apagado, changelogs, `docs/FORKING.md`, `docs/SETUP.md`, pipeline em `.claude/` e três guias. A revisão foi
de verdade da documentação: cada afirmação barata de medir foi medida.

## Branch

- Atual: `guilhermebittelbrunn/claude-cycle-sequential-specs`. O regex de `.claude/rules/git-commits.md`
  devolve **inválida** (prefixo `guilhermebittelbrunn/` não é projeto, e `claude-cycle-sequential-specs`
  não tem `type`).
- Não renomeei nem criei branch: a rodada proíbe, e o working tree carrega mais quatro features fechadas e
  a auditoria do backlog.
- Nome proposto para esta feature: `chore/core-versioning-fork-updates` (passa no regex; vários projetos
  no diff, então sem prefixo). Se a rodada inteira for numa branch só, o nome sai de quem decidir o
  conjunto, mas tem de passar no mesmo regex. Decisão do `/review`, a partir da branch atual.

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `docs/FORKING.md:101-107` | Fork anterior à 1.0.0 que seguiu a tabela de resíduos antiga apagou ou reescreveu o `CHANGELOG.md` (a tabela mandava "Apagar ou recomeçar"). O primeiro merge conflita nele (modify/delete ou conteúdo), e o roteiro só avisava do `package.json`. O mesmo vale para `.autorc` reescrito. | Corrigido: o passo 1 diz como resolver (`git checkout v<nova> -- CHANGELOG.md`, `git rm .autorc`). |
| 🟡 | `CHANGELOG.md:141-142` | "O que o fork precisa fazer" da 1.0.0 não citava o conflito do `CHANGELOG.md`. | Corrigido: linha nova com a resolução. |
| 🟡 | `docs/FORKING.md:121` | `git switch -c chore/core-v<nova>` gera `chore/core-v1.1.0`. O ponto reprova no regex de branch que o fork herda em `git-commits.md`, e o `revisor-codigo` do fork pararia nele. | Corrigido: `chore/core-update-<nova-com-hifens>`, exemplo `chore/core-update-1-1-0` (passa no regex). |
| 🟡 | `.claude/cycle-policy.md:155-159`, `.claude/commands/cycle.md:236-239` | Afirmação velha: "o fechamento edita só as linhas daquela spec no `BACKLOG.md`". Agora ele também acrescenta no `CHANGELOG.md`, e duas PRs paralelas acrescentam no mesmo ponto de "Não lançado", então a segunda conflita sempre. | Corrigido nos dois arquivos, com a resolução (manter as duas linhas). |
| 🟡 | `.claude/skills/spec-audit/SKILL.md:224-225` | O passo 6 não dizia o que fazer no conflito previsível entre branches paralelas, e o parágrafo "Escopo" vende o fechamento como livre de briga por arquivo. | Corrigido: bullet novo no passo 6. |
| 🟡 | `docs/FORKING.md:163` com `.claude/skills/spec-audit/SKILL.md:212` | No fork, o ciclo de IA "funciona igual", então o `/spec --close` do fork vai gravar as entregas do produto no `CHANGELOG.md` da raiz, que o `FORKING.md:143` manda manter sem editar. Cada merge do core passa a conflitar em "Não lançado". | Corrigido por decisão do orquestrador: o passo 6 (`SKILL.md:213-214`) só escreve quando o `name` do `package.json` da raiz é `next-forge`; no fork, pula e registra no relato. O parágrafo "Escopo" (`:188`) e "Limites" (`:346`) dizem "só no core", e o `FORKING.md:167-168` explica a diferença ao fork. Agent e comandos delegam ao §4.2, então não mudaram. |
| 🟡 | `.claude/skills/spec-audit/SKILL.md:123` (§4.1) | O `--sync` também arquiva spec entregue que ninguém fechou, e esse caminho não escreve no changelog. A entrega some do registro. | Não corrigido, por decisão do orquestrador. Achado de backlog: `.claude/skills/spec-audit/SKILL.md:123` (§4.1) deveria chamar o passo 6 do §4.2 para cada spec que o `--sync` arquivar. Tarefa direta pequena. |
| 🟢 | `docs/NEXT-FORGE-CHANGELOG.md:3-5` | "gerado pelo auto-it da Vercel": a ferramenta é o `auto` (pacotes `@auto-it`), rodado no repositório da Vercel. | Corrigido. O cabeçalho passou de 7 para 8 linhas; `git show HEAD:CHANGELOG.md` contra `tail -n +9` continua idêntico. |
| 🟢 | `CHANGELOG.md:116` | A linha desta spec aponta para a pasta `docs/features/core-versioning-fork-updates/`, não para `spec.md`. Resolve hoje e depois do fechamento; o passo 6 não a reescreve porque o `id` já está lá. | Sem ação. O `/spec --close` pode trocar para `spec.md` junto com os links que corrige. |
| 🟢 | `docs/FORKING.md:99` | `git tag -l 'v*'` lista também tags `v*` que o próprio fork tiver criado. O roteiro manda versionar o produto no `package.json` de uma app, então o risco é baixo. | Sem ação. |

Nada bloqueante.

### ✅ Conferido por medição

- 53 linhas de entrega no `CHANGELOG.md` (`grep -c`). As 52 com link para `docs/features/<id>/spec.md`
  existem e têm `status: done`; a 53ª aponta para a pasta desta feature, que existe.
- Título de cada linha igual ao `title:` do frontmatter da spec (laço de comparação, zero diferença).
- Seções do `PRE-PRODUCTION.md` citadas existem: §1 `:19`, §1.2 `:85`, §1.4 `:147`, §1.12 `:392`, §6 `:488`,
  §12 `:633`, §15 `:867`, §16 `:901`, §20 `:947`, §21 `:982`. Scripts `backfill-instants` e
  `backfill-audit-levels` em `apps/api/package.json:14-15`.
- Âncoras: `## Entregues` (`AUDIT.md:1005`, único) e `## Tarefas diretas entregues (sem spec)`
  (`AUDIT.md:542`); `### Atualizar a partir do core` (`FORKING.md:88`); §8 do `FORKING.md` é "Referência
  das variáveis de ambiente" (`:484`).
- `package.json` sem `bin`/`files`: nenhum consumidor em CI, turbo, scripts ou código (`grep` por
  `dist/index.js`, `.autorc`, `auto shipit`, `"bin"`, `publish`, `npm_package_version`). O
  `tsup.config.ts` continua órfão, fora de escopo.
- Afirmações velhas de escopo do fechamento: `grep` em `.claude/`, `docs/`, `specs/README.md`. Além das
  duas corrigidas acima, o resto já cita o `CHANGELOG.md`.
- `.autorc` e `CHANGELOG.md` não aparecem mais como resíduo em `SETUP.md` nem no mapa da §12 do `FORKING.md`.
- Pasta `docs/features/core-versioning-fork-updates/` sem credencial (varredura por senha, token, chave e
  e-mail).

## Correções aplicadas

- `docs/FORKING.md`: passo 1 do roteiro ganha a resolução de `CHANGELOG.md` e `.autorc` no primeiro merge;
  passo 3 troca o nome de branch por um que passa no padrão.
- `CHANGELOG.md`: linha nova em "O que o fork precisa fazer" da 1.0.0 sobre o conflito no `CHANGELOG.md`.
- `docs/NEXT-FORGE-CHANGELOG.md`: cabeçalho corrige a origem da ferramenta.
- `.claude/cycle-policy.md` §7 e `.claude/commands/cycle.md` (Passo 5.1): o fechamento também escreve no
  `CHANGELOG.md`, e o conflito entre PRs paralelas se resolve mantendo as duas linhas.
- `.claude/skills/spec-audit/SKILL.md` §4.2, passo 6: bullet sobre o conflito entre branches paralelas e
  condição "só no core" (`name` da raiz igual a `next-forge`), repetida no "Escopo" e nos "Limites".
- `docs/FORKING.md` "Backlog e histórico do core": no fork, o `/spec --close` não escreve no
  `CHANGELOG.md`.

## Raio de impacto

Nenhum contrato de código: sem DTO, action, rota, `error.code` nem chave de i18n. Quem consome o que mudou:

- O fork, que passa a ler `version` e `CHANGELOG.md` e a seguir o roteiro novo.
- `estrategista-produto` e `/spec --close`, que ganham o passo 6. Também o `/cycle`, que aciona o
  fechamento.
- `pnpm` na raiz: `"private": true` só bloqueia `pnpm publish` do pacote raiz, que ninguém faz.

## Verificar no `/test`

Clone descartável no scratchpad, com o working tree commitado como "core 1.0.0" e tag `v1.0.0`.

1. **F1, merge sem conflito no `package.json` depois da 1.0.0.** Branch `fork` troca `name`; o core sobe
   `version` para `1.1.0`, tag `v1.1.0`; `git merge v1.1.0` no fork. Esperado: sem conflito, `version`
   `1.1.0`, `name` do fork. Controle: mesmo teste sem a linha `"private": true`, para medir se linhas
   adjacentes conflitam.
2. **F2, fork anterior à 1.0.0.** Branch a partir do commit pai (`version` `5.2.3`) que segue a tabela
   antiga: troca `name`, apaga `bin`/`files`, **apaga o `CHANGELOG.md`** e reescreve o `.autorc`. Medir:
   quais arquivos conflitam no `git merge v1.0.0`; se a resolução escrita no passo 1 (`git checkout v1.0.0
   -- CHANGELOG.md`, `git rm .autorc`, topo do `package.json`) deixa o merge concluível; se
   `git merge-base HEAD upstream/main` devolve o commit pai.
3. **Roteiro palavra por palavra:** `git fetch upstream --tags`, o `git tag -l ... | head -1`, os três
   comandos do passo 2 com `v<partida>` = SHA do merge-base, e o nome de branch do passo 3 contra o regex.
4. **F4, fechamento:** simular o passo 6 numa spec hipotética (linha no formato, subtítulo criado se faltar,
   nada escrito quando o `id` já está). Duas branches que fecham em paralelo: medir que o segundo merge
   conflita em "Não lançado" e que manter as duas linhas resolve.
5. **Passo 6 no fork:** no clone, troque o `name` do `package.json` da raiz e simule o fechamento de uma
   spec hipotética seguindo o §4.2. Esperado: o `CHANGELOG.md` não muda (`git diff --quiet CHANGELOG.md`)
   e o relato diz que o passo foi pulado por ser fork. Controle: com `name` igual a `next-forge`, a linha
   entra em "Não lançado".
6. **Render no GitHub** (se der sem rede, por leitura do slug): âncoras `#atualizar-a-partir-do-core`,
   `#entregues`, `#tarefas-diretas-entregues-sem-spec`; o ``[`<id>`]`` da skill.

## Lacunas de teste

- Handoff: "nenhum teste Vitest, por decisão do plano (P5)". **Fora de escopo**: não há código executável
  novo, e a prova do roteiro é o fork simulado acima. Continua sem teste automatizado de propósito.

## Decisões em aberto

1. **Branch inválida** (ver "Branch"): renomear ou criar `chore/core-versioning-fork-updates` a partir da
   atual antes do primeiro commit. Continua sem criar nesta rodada.

As outras duas decisões foram tomadas pelo orquestrador: o passo 6 ficou restrito ao core (aplicado) e o
caminho do `--sync` virou achado de backlog (tabela de achados).

## Gates

- `pnpm check` com cache, depois das correções: `Checked 1333 files. No fixes applied.`
- Typecheck e testes: não rodados. Nenhum `.ts`, `.tsx` ou teste mudou; vale o número do handoff.
- Paridade de i18n: não se aplica.
- Índice: `git diff --cached --stat` vazio.

## Plano de commits

Vem **depois** dos commits das outras quatro features e da auditoria. O `docs/FORKING.md` é compartilhado
com `organization-event-notifications` (hunks `@@ -572` e `@@ -588`): se aquela feature commitar antes com
`git add -p`, aqui sobra só o resto do arquivo; se não, este commit usa `git add -p docs/FORKING.md` e
aceita só os hunks `@@ -88`, `@@ -98`, `@@ -100`, `@@ -104`, `@@ -125` e `@@ -626`.

1. `chore: make the root package private and start the core at 1.0.0`
   - `package.json`, `.autorc` (deleção)
2. `docs: add the core changelog and the fork update guide`
   - `CHANGELOG.md`, `docs/NEXT-FORGE-CHANGELOG.md`, `docs/FORKING.md` (só os hunks desta feature),
     `docs/SETUP.md`
3. `feat(claude): append the spec changelog entry on /spec --close`
   - `.claude/skills/spec-audit/SKILL.md`, `.claude/agents/estrategista-produto.md`,
     `.claude/commands/spec.md`, `.claude/commands/cycle.md`, `.claude/cycle-policy.md`
   - `feat` e não `chore`: é comportamento novo do pipeline, e o histórico do repo usa `feat(claude)` para
     isso.
4. `docs: mention the changelog entry in the pipeline guides`
   - `docs/TASK-PIPELINE.md`, `docs/AI-WORKFLOW.md`
   - Separado do 3: são guias em `docs/`, e o histórico usa `docs:` sem escopo para eles.
5. `docs(specs): mention the changelog entry in the spec lifecycle`
   - `specs/README.md`
6. `docs(specs): close core-versioning-fork-updates` (placeholder do `/spec --close`)
   - rename `specs/features/core-versioning-fork-updates.md` para
     `docs/features/core-versioning-fork-updates/spec.md` (leva a edição de frontmatter já no working tree),
     linhas desta spec no `specs/BACKLOG.md`, links corrigidos. Nenhuma linha nova no `CHANGELOG.md`: o
     `id` já está lá.
7. `docs(features): core-versioning-fork-updates` (último)
   - `docs/features/core-versioning-fork-updates/` inteira

Título de PR sugerido: `chore: core versioning, changelog and fork update guide`.

Commits realizados: _(o orquestrador preenche)_

Depois do último commit aprovado, o `/review` pergunta se pode dar `git push -u origin <branch>`. A tag
`v1.0.0` continua manual, depois do merge.

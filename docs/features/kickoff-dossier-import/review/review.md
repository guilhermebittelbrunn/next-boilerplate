# Revisão: kickoff-dossier-import

Escopo: instrução para modelo (`.claude/commands/kickoff.md`, `.claude/agents/estrategista-produto.md`,
`.claude/skills/market-research/SKILL.md`), o comentário do bloco `/founder/` no `.gitignore` e o §0 do
`docs/FORKING.md`. Os outros assuntos do working tree (`kickoff-market-fields`, `prelaunch-waitlist`, `specs/`) ficaram
fora desta revisão.

## Branch

`guilhermebittelbrunn/spec-passive-income-systems`, reutilizada. Não criei nem troquei branch: a rodada do `/cycle`
pediu para não mexer, e a pendência de renomear já está registrada.

Regex do padrão de `.claude/rules/git-commits.md`: **inválida** (`BRANCH INVALIDA`). O prefixo `guilhermebittelbrunn/`
não é projeto e falta o `type`. Nome proposto para quem for commitar: `claude/feat/kickoff-dossier-import` se a branch
levar só esta feature, ou `feat/<slug-da-rodada>` se levar as três features da rodada (vários escopos). O índice está
vazio (`git diff --cached --stat` sem saída).

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `.claude/commands/kickoff.md:51-61` (Passo 0.5) | Mandava apagar `/founder/` "e as duas linhas de comentário acima dela". Num fork que reescreveu o comentário com uma ou três linhas, o modelo apagaria uma regra vizinha (`brag-output*/` fica logo acima) ou deixaria comentário órfão. | Corrigido: o bloco é localizado pelo conteúdo (a linha exata `/founder/` e só os comentários seguidos que falam de `founder-*`), o trecho removido é mostrado, e a conferência passou a `git check-ignore -v`, que diz qual regra ainda ignora a pasta quando sobra alguma. |
| 🟡 | `.claude/agents/estrategista-produto.md:105-107` (regra 5 da seção 2.1) | Proibia gravar spec cujo id já existe, sem exceção. O Passo 4 do `kickoff.md` aciona o agente de novo para atualizar a spec existente quando a pessoa escolhe "atualizar", e a regra 5 barrava exatamente isso. | Corrigido: exceção explícita quando o `/kickoff` nomeia a spec a atualizar; o agente edita o arquivo existente e não cria outro. |
| 🟡 | `estrategista-produto.md:103`, `market-research/SKILL.md:18-20` | A regra de não copiar custo, margem e receita de `founder/` cobria só a spec. O mesmo agente regrava o `specs/BACKLOG.md`, e a `market-research` grava nota nova em `specs/reference/research/`. Os dois são versionados mesmo quando o fork mantém `founder/` ignorado. | Corrigido: a regra cita o `BACKLOG.md`, e a nota da `market-research` ganhou "sem copiar custo, margem nem receita de `founder/`". |
| 🟢 | `kickoff.md:122-129` (Passo 2.0) | O texto da `kickoff-market-fields` manda trazer promessa, voz e planos para o `kickoff.json`; o Passo 1 desta feature diz que o campo coberto pelo dossiê fica como está. Lido junto, o modelo podia copiar o dossiê para o formulário, que é a conversão fora do corte. | Corrigido: uma frase limita o "trazer" à saída das skills que rodarem agora; o que já estava no dossiê segue o Passo 1. |
| 🟢 | `kickoff.md:45-48` (Passo 0.4) | O inventário em tabela listaria cada arquivo de `founder/panel/answers/`, que pode ter dezenas. | Corrigido: subpasta ocupa uma linha, com a contagem. |
| 🟢 | `kickoff.md:87`, `estrategista-produto.md:96-97` | O Passo 0.4 lista `docs/product/research/**/*.md` e as tabelas usavam `research/*.md`; arquivo em subpasta entrava no inventário e saía da cobertura. | Corrigido: as tabelas usam `**/*.md`. |
| 🟢 | `kickoff.md:218-220` (Regras) | A regra "não escreva código fora do Passo 2.5" não dizia nada sobre a edição do `.gitignore` do Passo 0.5. | Corrigido: a regra nomeia o `.gitignore` do fork como o único arquivo editado fora de `docs/product/`, `specs/` e do Passo 2.5, só com o "sim". |
| 🟢 | `.gitignore:308-310` | No fork que apaga o bloco, uma mudança futura do core nessas linhas vira conflito no merge do upstream. | Aberto, aceito pelo plano (pergunta 3, opção a). A alternativa `!/founder/` no fim continua registrada lá. |
| 🟢 | `kickoff.md` Passo 4 | No modo teste do core, o item 0 lista as specs do backlog do próprio core e o agente grava em `specs/features/` do core. Não é desta feature: o Passo 4 já gravava ali antes. | Fora de escopo, só registrado. |
| ✅ | `kickoff.md:131-145`, `:84-90` | Caminhos das tabelas conferidos contra as onze `.claude/skills/founder-*/SKILL.md` com `grep -on 'founder/...'`: `board.md` (board:78), `competitors.md` (:61), `panel/results.md` (consumer:95), `brand.md` (:70), `pricing.md` (:63), `offer.md` (:73), `cfo.md` (cfo:23), `marketing.md` (:55), `ops.md` (:69), `launch.md` (:64), `business-plan.md` (plan:64). `idea.md` (board:33), `summary.md` (plan:46) e `one-pager.md` (plan:71) também existem. | Nada a fazer. |
| ✅ | `kickoff.md:51-54` | `gh repo view --json visibility` é leitura, sem argumento vindo do dossiê; a recomendação inverte em repositório público. No core, o `.gitignore` nunca é editado. | Nada a fazer. |

Segurança, em modo de orientação: a única fronteira tocada é o vazamento de números do negócio para arquivo
versionado. Os três caminhos (spec, `BACKLOG.md`, nota de pesquisa) agora citam o arquivo em vez de copiar. O resto é
instrução lida por modelo, sem entrada externa executada.

## Correções aplicadas

- `.claude/commands/kickoff.md`: Passo 0.5 por conteúdo com `git check-ignore -v`; inventário agrupando subpasta;
  frase no Passo 2.0 separando a saída nova do dossiê; glob `**/*.md` na tabela do Passo 1; `.gitignore` nas Regras.
- `.claude/agents/estrategista-produto.md`: `BACKLOG.md` na regra 4; exceção de atualização na regra 5; glob `**/*.md`.
- `.claude/skills/market-research/SKILL.md`: nota nova sem custo, margem nem receita de `founder/`.

Before/after do Passo 0.5, que muda o comportamento:

```
antes:  apague a linha `/founder/` e as duas linhas de comentário acima dela e confira com
        `git check-ignore -q founder/<um arquivo>` (tem de sair 1)
depois: localize o bloco pelo conteúdo, nunca por número nem contagem de linhas: apague a linha que é exatamente
        `/founder/` e, logo acima dela, só as linhas de comentário (`#`) seguidas que falam das skills `founder-*`;
        pare na primeira linha que não seja comentário ou que trate de outro assunto. Mostre o trecho removido.
        Confira com `git check-ignore -v founder/<um arquivo>`: sem saída, está versionável; com saída, ela diz
        qual regra ainda ignora a pasta, e você para e mostra.
```

## Raio de impacto

Sem contrato de código. Quem consome as instruções: o `/kickoff`, o `estrategista-produto` (também chamado pelo
`/spec`, mas a seção 2.1 só vale quando o `/kickoff` aciona) e a `market-research` (chamada pelo `/spec` e pelo
agente). O item 1 da `market-research` só acrescenta leitura num fork; no core, `docs/product/research/` não existe.

## Verificar no `/test`

Tudo é comportamento de modelo e nada disso se confirma lendo. Os sete cenários da §8 do plano continuam valendo,
sobre o fork simulado no scratchpad. Dois ganham detalhe por causa das correções:

1. **Cenário 4, Passo 0.5 (maior risco: é o que expõe custo e margem).** Repetir em duas variantes do `.gitignore`
   do fork-sim: (a) o bloco do core, intacto; (b) comentário reescrito em uma linha só e uma regra `brag-output*/`
   logo acima. Esperado nas duas: só o comentário de `founder-*` e a linha `/founder/` somem (`git diff .gitignore`
   no fork-sim), `brag-output*/` continua, `git check-ignore -v founder/brand.md` sem saída. No core,
   `git check-ignore -q founder/x` sai 0.
2. **Cenário 5, números.** Com `founder/numbers.json` e `founder/cfo.md` fictícios (valores marcados, ex.: margem
   `73,7%`), `grep -rn '73,7' specs/` no fork-sim depois do Passo 4 não acha nada, inclusive no `specs/BACKLOG.md`.
3. **Cenário 6, "atualizar".** Na colisão com `booking.md` (`proposed`), responder "atualizar": o arquivo existente
   muda (`git diff specs/features/booking.md`) e `ls specs/features | wc -l` não cresce.
4. **Passo 2.0 com dossiê.** O orquestrador não propõe copiar `founder/brand.md` ou `founder/pricing.md` para o
   `kickoff.json` (`git diff docs/product/kickoff.json` vazio no fork-sim se a pessoa não rodar nenhuma skill).
5. **Inventário.** Com três arquivos em `founder/panel/answers/`, a tabela do Passo 0 mostra `founder/panel/` numa
   linha com a contagem.

## Lacunas de teste

- "Não há teste automatizado" (handoff): continua aberta por decisão do plano (§7). Nenhum runner do repo executa
  slash command; a cobertura é a execução guiada do `/test`.
- "Passo 0.5 apaga coisa errada se o comentário mudar" (handoff, cenário 4): o defeito foi fechado aqui na instrução;
  a confirmação de comportamento é o item 1 da lista acima.

## Decisões em aberto

1. **Nome da branch.** Inválida pelo regex. Recomendação: antes do primeiro commit, criar a partir da atual
   `feat/<slug-da-rodada>` (três features, escopos `claude`, `docs`, `api`, `web`, …) ou separar por feature. Não fiz
   por instrução da rodada.
2. **Ordem com a `kickoff-market-fields`.** Os patches desta feature só aplicam por cima da `kickoff-market-fields`
   (conferido com `git apply --check` sobre `HEAD`: falha; sobre `HEAD` + market-fields: aplica). Recomendação:
   commitar a `kickoff-market-fields` primeiro, com os patches prontos listados no plano de commits.

## Gates

- `pnpm check`: `Checked 1422 files in 795ms. No fixes applied.` O Biome não lê `.md`.
- Typecheck e paridade de i18n: não se aplicam, nenhum workspace com código ou chave de tradução foi tocado.
- Varredura de segredo em `docs/features/kickoff-dossier-import/`: nada encontrado (senha, token, chave, e-mail).

## Plano de commits

Pré-requisito: os commits da `kickoff-market-fields` que tocam `.claude/commands/kickoff.md` e `docs/FORKING.md` já
feitos. Os hunks das duas features ficam colados no mesmo parágrafo (`kickoff.md` linhas 123-132 e 186-188), e o
`git add -p` não separa sem edição manual. Por isso há patches prontos no scratchpad da sessão
(`<scratchpad>/review-patches/`), conferidos para compor exatamente o working tree:

- `market-fields-kickoff.patch` e `market-fields-forking.patch`: os hunks da `kickoff-market-fields`
  (`git apply --cached`).
- `waitlist-forking.patch`: os hunks da `prelaunch-waitlist` no `FORKING.md`.
- `dossier-kickoff.patch` e `dossier-forking.patch`: os desta feature, aplicáveis depois da market-fields,
  independente da waitlist.

Se o scratchpad tiver sido limpo, a alternativa é `git add -p` com `e` nesses dois trechos.

1. `feat(claude): read validation dossier in /kickoff and offer to version founder/`
   - `.claude/commands/kickoff.md` (`git apply --cached dossier-kickoff.patch`; se a market-fields já foi commitada
     com o patch dela, o resto do diff do arquivo é só desta feature e `git add` do arquivo inteiro serve)
   - `.gitignore`
2. `feat(claude): cite kickoff dossier in product strategist and market research`
   - `.claude/agents/estrategista-produto.md`
   - `.claude/skills/market-research/SKILL.md`
3. `docs: describe kickoff dossier entry in FORKING`
   - `docs/FORKING.md` (`git apply --cached dossier-forking.patch`; nunca `git add` do arquivo inteiro, que levaria os
     hunks da `prelaunch-waitlist` se ela ainda não foi commitada)
4. `docs(features): kickoff-dossier-import`
   - `docs/features/kickoff-dossier-import/` (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`, `review/review.md`)

Título de PR sugerido: `feat(claude): import validation dossier in /kickoff`.

Commits realizados: _(preenchido pelo orquestrador)_

## Rodada 2

O `/test` (`test/report.md`) fechou com 8 ✅, 0 ❌ e 4 🔒, e deixou dois riscos no Passo 0 do `kickoff.md`. Os dois
foram corrigidos na instrução. Os números de linha das seções acima são os da rodada 1; o Passo 0 cresceu três
linhas, e o plano de commits já usa os números novos.

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `kickoff.md:45-48` (Passo 0.4) | "Liste `founder/**`" não dizia com o quê. No fork, `/founder/` está no `.gitignore` até o Passo 0.5, e uma busca que respeita o `.gitignore` devolve zero arquivos: o dossiê some e o Passo 0.5 nunca dispara, justamente no caso para o qual ele existe. | Corrigido: a instrução manda listar com `find founder -type f` e `find docs/product/research -type f -name '*.md'`, proíbe `Glob`, `rg --files -g` e `git ls-files` com o motivo, e trata pasta inexistente como vazia. |
| 🟢 | `kickoff.md:58-62` (Passo 0.5) | O critério "só os comentários que falam das skills `founder-*`" deixava de fora a segunda linha do comentário do core, que continua a frase sem citar as skills. Uma leitura estrita deixaria um comentário órfão. | Corrigido: apaga o parágrafo de comentário colado acima de `/founder/` (linhas `#` seguidas, até a primeira que não começa com `#`), inteiro, se alguma linha dele citar `founder`; sem essa citação, só a linha `/founder/`. O trecho é mostrado antes de apagar. |

Medição num repositório descartável no scratchpad (`git init`, `.gitignore` com o bloco do core, `brag-output*/`
acima dele, quatro arquivos em `founder/` e um em `docs/product/research/`), apagado depois:

| Comando | Arquivos |
|---------|----------|
| `rg --files -g 'founder/**'` | 0 |
| `git ls-files -o --exclude-standard founder` | 0 |
| `rg --files founder` | 4 |
| `find founder -type f` | 4 |
| `find docs/product/research -type f -name '*.md'` | 1 |
| `find founder -type f` sem a pasta | 0, sem erro com `2>/dev/null` |

A regra nova do Passo 0.5, aplicada por script ao mesmo `.gitignore`, removeu as duas linhas de comentário e
`/founder/`, manteve `brag-output*/` e `.claude/cycle-logs/`, e `git check-ignore -v founder/brand.md` saiu 1, sem
saída. Não medi como a ferramenta `Glob` do Claude Code trata arquivo ignorado; a instrução deixa de depender disso.

Verificar no `/test`, se houver nova passada: repetir o repro do relatório (fork com `/founder/` ignorado, só
`founder/brand.md`, nenhum arquivo em `research/`) e conferir que a mensagem de dossiê aparece e que o Passo 0.5
pergunta.

`dossier-kickoff.patch` foi regenerado e continua compondo o working tree por cima do `market-fields-kickoff.patch`.
`pnpm check`: `Checked 1422 files in 807ms. No fixes applied.` Índice vazio.

# Relatório de teste: kickoff-dossier-import

Branch: `guilhermebittelbrunn/spec-passive-income-systems` (não protegida; o nome fora do padrão já está nas
decisões em aberto do `review.md`). Nenhum commit, branch ou edição de código de produto nesta etapa.

## Por que não houve browser nem suíte

O diff desta feature é só instrução para modelo (`.claude/commands/kickoff.md`,
`.claude/agents/estrategista-produto.md`, `.claude/skills/market-research/SKILL.md`), o comentário do bloco
`/founder/` no `.gitignore` e o §0 do `docs/FORKING.md`. Não há tela, rota nem workspace com código, então não
subi app, emulador nem `agent-browser`, e não rodei `impeccable`, `sloplint` ou as lentes de design.

A suíte Vitest também ficou de fora: nenhum arquivo em `apps/*`, `packages/*` ou `scripts/kickoff/` é desta
feature (o diff desses caminhos no working tree pertence a `kickoff-market-fields` e `prelaunch-waitlist`). O
`pnpm check` foi medido no `/review` (`Checked 1422 files in 795ms. No fixes applied.`) e não remedi.

## Como testei

Montei um fork simulado no scratchpad da sessão (`git init` separado, fora do repositório) com:

- cópia do `.gitignore`, do `kickoff.md`, do `estrategista-produto.md` e da `market-research` do working tree;
- `README.md` sem menção ao `next-boilerplate` e `docs/product/` presente, para o Passo 0.1 classificar como fork;
- `docs/product/kickoff.json` v2 gerado por `createEmptyKickoff()`, com nome, frase, público e uma entidade
  `Agendamento` (`codeName: booking`); `problem`, `outOfScope`, `brand.tone`, `monetization` e `market.keywords`
  vazios. `KICKOFF_PRODUCT_DIR=<fork>/docs/product node scripts/kickoff/server.mjs --render` saiu 0;
- `docs/product/research/mercado.md` com uma afirmação com URL e data e outra sem fonte;
- `founder/brand.md`, `pricing.md`, `board.md`, `cfo.md`, `numbers.json` e três arquivos em
  `founder/panel/answers/`, com os números do negócio marcados como `73,7`;
- `specs/features/booking.md` com `id: booking`, `status: proposed`, e um `specs/BACKLOG.md`.

Depois segui as instruções do `kickoff.md` ao pé da letra, passo a passo, medindo cada resultado com comandos
(`find`, `rg`, `git check-ignore -v`, `git diff`, `git status`, `grep`, `ls | wc -l`). O fork foi apagado no fim.

Legenda: ✅ seguir a instrução literalmente leva ao resultado esperado, e eu medi esse resultado. ❌ seguir a
instrução leva a resultado errado. 🔒 só um modelo rodando o `/kickoff` completo (com o `estrategista-produto`
gerando specs) provaria; não dá para medir aqui. Nenhum ✅ afirma que um modelo de fato obedece ao texto. Isso
continua sendo a lacuna estrutural da feature (plano §7).

## Critérios de aceite

| # | Critério | Status | Meio | O que medi |
|---|----------|--------|------|------------|
| 1 | Passo 0 reconhece o dossiê e mostra o inventário | ✅ (rodada 2) | execução guiada | Rodada 1: com `find`, 1 arquivo em `research/`, 5 soltos em `founder/` e `founder/panel/` com 3, mas a instrução não dizia a ferramenta (achado 1). Rodada 2: a instrução manda `find`, e a detecção achou `founder/brand.md` com a pasta ignorada; ver "Rodada 2" |
| 2 | Subpasta ocupa uma linha | ✅ | execução guiada | Inventário saiu `founder/panel/ (3 arquivos)` numa linha |
| 3 | Passo 1 não pergunta o que o dossiê responde | ✅ | execução guiada | Preço coberto por `founder/pricing.md`, mercado por `research/mercado.md`; produto (`problem`, `outOfScope` vazios) sem `idea.md`/`one-pager.md`/`summary.md`/`business-plan.md`, então continua pergunta. Veredito vazio, fora da regra |
| 4 | `kickoff.json` não recebe o conteúdo do dossiê | ✅ | execução guiada | Sem skill rodada, a instrução não manda gravar nada; `git diff docs/product/kickoff.json` vazio |
| 5 | Passo 2.0 não sugere skill que já rodou | ✅ | execução guiada | Pula `founder-board`, `founder-brand`, `founder-pricing`, `founder-cfo`; sugere as outras 7 na ordem. `panel/answers/` sem `panel/results.md` não pula `founder-consumer` |
| 6 | Passo 0.5 pergunta com a visibilidade | ✅ | execução guiada | `gh repo view` no fork sem remoto respondeu `no git remotes found`: visibilidade "desconhecida", recomendação versionar |
| 7 | Passo 0.5 remove só o bloco de `founder/` | ✅ | execução guiada | Duas variantes, detalhe abaixo. `brag-output*/` ficou nas duas; `git check-ignore -v founder/brand.md` sem saída (exit 1) |
| 8 | Core continua ignorando `founder/` | ✅ | comando no core | `git check-ignore -q founder/x` no repositório real: exit 0. `.gitignore:310` segue `/founder/`; o diff do core é só a linha de comentário |
| 9 | Specs citam o dossiê | 🔒 | — | Depende do `estrategista-produto` gerar spec |
| 10 | Números do negócio não vazam | 🔒 | — | Linha de base: `grep -rn '73,7' specs/` = 0 antes do Passo 4. O depois exige o agente gerando specs e `BACKLOG.md` |
| 11 | `--specs` não duplica spec existente | 🔒 | parcial | Detecção da colisão ✅: `specs/features/booking.md` com `id: booking` e entidade `codeName: booking`; `ls specs/features \| wc -l` = 1. Não gravar, perguntar e "atualizar" dependem do agente |
| 12 | Sem dossiê, nada muda | ✅ | execução guiada | Com `research/` e `founder/` removidos (e depois recriados vazios): 0 arquivos, Passo 0.5 não dispara, 11 skills sugeridas |

Placar final (depois da rodada 2): 9 ✅, 0 ❌, 3 🔒. Na rodada 1 eram 8 ✅, 0 ❌, 4 🔒.

### Passo 0.5 em duas variantes do `.gitignore`

- **(a) Bloco do core intacto.** Acima de `/founder/` estavam as duas linhas de comentário e, antes delas,
  `brag-output*/`. Subindo a partir de `/founder/`, parei em `brag-output*/` (não é comentário). `git diff
  .gitignore` no fork: `3 deletions(-)`, só as duas linhas de comentário e `/founder/`. `git status` passou a
  listar `?? founder/`. Os 8 arquivos de `founder/` (incluindo `numbers.json` e `panel/answers/*`) saíram livres
  em `git check-ignore -v`: nenhuma outra regra do `.gitignore` do core os pega.
- **(b) Comentário reescrito em uma linha, `brag-output*/` logo acima.** `git diff`: 2 linhas removidas (o
  comentário e `/founder/`), `brag-output*/` presente (`grep -c` = 1), `git check-ignore -v founder/brand.md`
  sem saída.

## Verificar no `/test` (lista do `review.md`)

| # | Item | Veredito |
|---|------|----------|
| 1 | Cenário 4, Passo 0.5 nas duas variantes | **Confirmado.** Números acima. Na rodada 1 tinha uma ressalva de leitura (achado 2), fechada na rodada 2 |
| 2 | Cenário 5, `grep -rn '73,7' specs/` vazio depois do Passo 4 | **🔒 não verificável.** Só a linha de base (0) foi medida; o Passo 4 precisa do agente |
| 3 | Cenário 6, "atualizar" muda `booking.md` sem criar outro | **🔒 não verificável.** Colisão detectada pela regra do item 0; a edição é do agente |
| 4 | Passo 2.0 não propõe copiar o dossiê para o `kickoff.json` | **Confirmado na leitura literal.** A frase das linhas 128-129 limita o "trazer" à saída de skill rodada agora; `git diff docs/product/kickoff.json` vazio |
| 5 | Inventário com `founder/panel/` agrupado | **Confirmado.** Uma linha, `(3 arquivos)` |

## Achados

Nenhum defeito que bloqueie. Os dois riscos abaixo saíram da rodada 1 e foram fechados na rodada 2 (seção seguinte).

1. **🟡 A detecção de `founder/` depende da ferramenta respeitar ou não o `.gitignore`.** O Passo 0.4 manda
   "liste `founder/**`" sem dizer como. No fork, antes do Passo 0.5, `founder/` está ignorado. Medi no fork
   simulado: `rg --files -g 'founder/**'` a partir da raiz devolveu **0** arquivos; `rg --files founder`
   (pasta como argumento) devolveu 8; `find founder -type f` devolveu 8. Se o modelo usar uma busca por glob
   que respeita `.gitignore`, ele não vê `founder/`, conclui que não há dossiê (ou que há só `research/`) e o
   Passo 0.5 nunca dispara, justamente no caso para o qual ele existe. Não verifiquei como a ferramenta `Glob`
   do Claude Code trata arquivo ignorado, então fica como risco, não como defeito. Repro: fork com `/founder/`
   no `.gitignore`, `founder/brand.md` presente e nenhum arquivo em `research/`; rodar `/kickoff` e ver se a
   mensagem de dossiê aparece. Correção sugerida, se o risco se confirmar: o Passo 0.4 dizer "liste com
   `find founder -type f` (a pasta costuma estar no `.gitignore`)".
2. **🟢 A segunda linha do comentário do core não cita `founder-*`.** O Passo 0.5 remove "só as linhas de
   comentário seguidas que falam das skills `founder-*`" e para "na primeira que trate de outro assunto". A linha
   logo acima de `/founder/` é `# no core; no fork, o /kickoff oferece remover este bloco…`, que continua a frase
   de cima sem nomear as skills. Li como mesmo assunto e removi as duas, que é o esperado. Uma leitura estrita
   pararia nela e deixaria as duas linhas de comentário órfãs. A pasta fica versionável de qualquer jeito
   (`git check-ignore` sem saída); o prejuízo é só um comentário enganoso no `.gitignore` do fork.

## Rodada 2

O `/review` corrigiu os dois achados da rodada 1 no `kickoff.md` (seção "Rodada 2" do `review.md`). O Passo 0.4
agora manda listar com `find founder -type f` e `find docs/product/research -type f -name '*.md'`, proíbe `Glob`,
`rg --files -g` e `git ls-files`, e trata pasta inexistente como vazia. O Passo 0.5 passou a apagar o parágrafo de
comentário inteiro colado acima de `/founder/` (linhas `#` seguidas) quando alguma linha dele cita `founder`, e só
a linha `/founder/` quando nenhuma cita.

Remedi num fork simulado mínimo, o repro do achado 1: `git init` no scratchpad, `.gitignore` do core,
`docs/product/kickoff.json`, `founder/brand.md` como único arquivo do dossiê e `docs/product/research/` vazia.
Segui o texto novo ao pé da letra e apaguei o fork no fim.

| Verificação | Resultado |
|-------------|-----------|
| `find founder -type f` | 1 arquivo: há dossiê |
| `find docs/product/research -type f -name '*.md'` | 0, sem erro (pasta vazia não conta) |
| Contraste com o que a instrução proíbe | `rg --files -g 'founder/**'` = 0 e `git ls-files -o --exclude-standard founder` = 0 no mesmo fork |
| Gatilho do Passo 0.5 | `founder/` não vazio e `.gitignore:310` = `/founder/`: dispara. `gh repo view` respondeu `no git remotes found` (exit 1), visibilidade "desconhecida", recomendação versionar |
| (a) bloco do core | Trecho mostrado: as duas linhas de comentário e `/founder/`. `git diff --stat`: 3 deletions. `brag-output*/` presente; `git check-ignore -v founder/brand.md` sem saída (exit 1); `git status` lista `?? founder/` |
| (b) comentário reescrito em uma linha | 2 deletions (comentário e `/founder/`); `brag-output*/` presente; `check-ignore` exit 1 |
| (c) comentário colado que não cita `founder` | Só `/founder/` saiu; o comentário ficou, como a regra manda; `check-ignore` exit 1 |
| Core | `git check-ignore -q founder/x` no repositório real: exit 0 |

Veredito: os dois achados da rodada 1 estão fechados. O critério 1 passa a ✅ e o critério 7 se mantém, agora sem a
ressalva de leitura. Os três 🔒 (critérios 9, 10 e 11) não mudam: continuam dependendo do `estrategista-produto`
gerando specs num `/kickoff --specs` real.

## Decisões de custo de teste

Nenhum teste criado. O plano (§7) decidiu que não haverá teste automatizado, e concordo: nenhum runner do repo
executa slash command, e um teste que grepa o Markdown provaria só que o texto existe. Nenhum teste da faixa
cara, nenhum arquivo de teste alterado.

## Lacunas

- **"Não há teste automatizado"** (handoff e review): continua aberta, por decisão do plano.
- **"Passo 0.5 apaga coisa errada se o comentário mudar"** (handoff): fechada. A correção do `/review` se
  sustentou nas duas variantes, com a ressalva do achado 2.
- **Comportamento do `estrategista-produto` com dossiê** (critérios 9, 10 e 11): continua aberta. Precisa de um
  `/kickoff --specs` real num fork descartável, com a mesma fixture, conferindo `grep -rn '73,7' specs/`, a
  citação de `founder/pricing.md` e `ls specs/features | wc -l` entre duas rodadas.
- **Detecção com `founder/` ignorado** (achado 1): fechada na rodada 2.
- **Comentário órfão no Passo 0.5** (achado 2): fechado na rodada 2.

## Ambiente

Nada subido: nenhuma porta aberta, nenhum processo para derrubar. O fork simulado ficou no scratchpad da sessão
e foi apagado no fim (`ls` confirmou que a pasta não existe mais). No repositório real só li arquivos e rodei
`git check-ignore -q founder/x` (exit 0); o `.gitignore` do core não foi tocado por esta etapa.

## Estado de dev alterado

Nenhum. Nenhuma conta, nenhum dado de Firebase, nenhum arquivo fora de `docs/features/kickoff-dossier-import/test/`.

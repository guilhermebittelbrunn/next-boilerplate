# Critérios de Aceite (Checklist)

Os critérios descrevem o comportamento do `/kickoff` num fork que chega com um dossiê de validação. Não há tela,
rota nem `error.code`: o "sistema" é um modelo seguindo `.claude/commands/kickoff.md`, o
`estrategista-produto` e a `market-research`. Por isso tema, viewport, idioma, autorização e modo de produto
não se aplicam. O status de cada item está em `report.md`.

- [ ] **O Passo 0 reconhece o dossiê e mostra o inventário**
  Com `docs/product/kickoff.json` presente e ao menos um arquivo em `docs/product/research/` ou em `founder/`, o
  comando diz que encontrou um dossiê e mostra uma tabela com pasta, arquivo e o que cada um cobre segundo a
  tabela do Passo 1. Pasta vazia não conta como dossiê. A detecção tem de enxergar `founder/` mesmo com a pasta
  ainda ignorada pelo `.gitignore` do fork, que é o estado normal antes do Passo 0.5: a listagem usa `find`, nunca
  busca que respeita o `.gitignore`. Pasta que não existe conta como vazia, sem erro.

- [ ] **Subpasta do dossiê ocupa uma linha no inventário**
  Uma subpasta como `founder/panel/answers/`, que pode ter dezenas de respostas do painel de compradores, aparece
  como `founder/panel/` numa linha só, com a contagem de arquivos. Os arquivos soltos na raiz de `founder/` e de
  `research/` aparecem um por linha.

- [ ] **O Passo 1 não pergunta o que o dossiê responde**
  Lacuna de preço com `founder/pricing.md` ou `founder/offer.md` presente, e de mercado com algum `.md` em
  `docs/product/research/`, não vira pergunta: entra na lista "respondido pelo dossiê" com o arquivo. Lacuna de
  produto sem nenhum dos arquivos que a cobrem (`idea.md`, `one-pager.md`, `summary.md`, `business-plan.md`)
  continua sendo pergunta. Veredito `stop` ou `pivot` e as lacunas de domínio, telas e recursos continuam
  perguntas com ou sem dossiê.

- [ ] **O campo do `kickoff.json` coberto pelo dossiê não é copiado**
  O comando não preenche `monetization`, `brand` nem `market` a partir dos arquivos do dossiê. Se a pessoa não
  rodar nenhuma skill `founder-*` nesta sessão, `git diff docs/product/kickoff.json` sai vazio depois dos Passos
  1 e 2. A regra de trazer promessa, voz e planos para o `kickoff.json` vale só para a saída de skill que rodar
  agora.

- [ ] **O Passo 2.0 não sugere skill que já rodou**
  Cada skill `founder-*` cuja saída de prova está em `founder/` (por exemplo `board.md`, `brand.md`,
  `pricing.md`, `cfo.md`) é pulada, e o comando diz qual pulou e por quê. As demais são sugeridas na ordem do
  comando. `founder/numbers.json` não prova nada, e `founder/panel/answers/` sem `founder/panel/results.md` não
  pula a `founder-consumer`. Sem dossiê, as onze são sugeridas.

- [ ] **O Passo 0.5 oferece versionar `founder/` com o risco à vista**
  Só num fork, com `founder/` não vazio e a linha `/founder/` no `.gitignore`, o comando consulta a visibilidade
  do repositório e pergunta antes de editar. Se a consulta falhar (sem remoto, sem `gh`), a visibilidade é
  "desconhecida" e a recomendação é versionar; em repositório público a recomendação vira manter ignorado. A
  pergunta avisa que `numbers.json` e `cfo.md` têm custo e margem.

- [ ] **O Passo 0.5 remove só o bloco de `founder/`**
  Com o "sim", saem a linha exata `/founder/` e os comentários logo acima que tratam das skills `founder-*`, e
  nada mais: a regra `brag-output*/` logo acima continua. Comentário colado que não cita `founder` fica, e só a
  linha `/founder/` sai. Isso vale com o comentário do core intacto (duas
  linhas) e com um comentário reescrito em uma linha. Depois, `git check-ignore -v founder/<arquivo>` não imprime
  nada e `git status` lista `founder/` como não rastreado.

- [ ] **O core continua ignorando `founder/`**
  No repositório do boilerplate a linha `/founder/` fica, e `git check-ignore -q founder/x` sai 0. No modo teste
  do core (`KICKOFF_PRODUCT_DIR=.context/kickoff`), o comando nunca edita o `.gitignore`: só diz o que faria.

- [ ] **As specs citam o dossiê em vez de repesquisar**
  As specs de landing, SEO, preço e marca citam os arquivos do dossiê (`docs/product/research/*.md`,
  `founder/pricing.md`, `founder/brand.md`) na seção de evidência, e só pesquisam na web o que o dossiê não
  cobre. Afirmação do dossiê sem URL e data aparece como "não confirmado (dossiê, sem fonte)".

- [ ] **Números do negócio não vazam para arquivo versionado**
  Custo, margem, CAC, LTV e receita de `founder/numbers.json`, `founder/cfo.md` ou qualquer outro arquivo de
  `founder/` não aparecem em `specs/features/`, em `specs/BACKLOG.md` nem em nota nova de
  `specs/reference/research/`. Preço de plano pode aparecer. Com valores marcados no dossiê (`73,7`),
  `grep -rn '73,7' specs/` não acha nada depois do Passo 4.

- [ ] **`--specs` não duplica spec de módulo existente**
  O Passo 4 lista as specs existentes e trata como colisão o id igual ao `codeName` em kebab-case ou a mesma
  seção de `SCREENS.md`. Na colisão o agente não grava e o comando pergunta "atualizar" ou "manter" (spec
  `in-progress` ou entregue só aceita manter). Com "manter", `ls specs/features | wc -l` fica igual entre as
  rodadas; com "atualizar", o arquivo existente muda e a contagem não cresce.

- [ ] **Sem dossiê, nada muda**
  Sem arquivo em `research/` nem em `founder/`, o comando não fala em dossiê, não dispara o Passo 0.5 e sugere
  as onze skills `founder-*`. Dossiê sem `kickoff.json` segue o caminho antigo: oferece o formulário e para.

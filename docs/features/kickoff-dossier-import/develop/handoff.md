# Handoff do develop: kickoff-dossier-import

Mudança só em instrução para modelo, documentação e um comentário do `.gitignore`. Nenhum arquivo em `apps/*`,
`packages/*` ou `scripts/kickoff/` foi tocado por esta feature.

## Blueprint → arquivos

| Item do plano | Arquivo | O que entrou |
|---------------|---------|--------------|
| §10.2 Passo 0.4 e 0.5 | `.claude/commands/kickoff.md` | Item 4 (detecção e inventário do dossiê, inclusive com `--refine`/`--specs`, e a regra "dossiê sem `kickoff.json` não muda o item 2"); item 5 (versionar `founder/` com `gh repo view`, recomendação por visibilidade, conferência com `git check-ignore`, nunca no core). O item 3 ganhou "Nos dois casos, faça antes os itens 4 e 5." |
| §10.3 Passo 1 | `.claude/commands/kickoff.md` | Parágrafo "respondido pelo dossiê" e tabela lacuna → arquivo, depois da lista de lacunas |
| §10.4 Passo 2.0 | `.claude/commands/kickoff.md` | "ignorado pelo git" virou "na raiz; ignorado no core, e o fork decide no Passo 0.5"; a frase do `PRODUCT.md` virou a regra de pular skill com saída em `founder/`, mais a tabela skill → arquivo e a nota sobre `numbers.json` |
| §10.5 Passo 4 | `.claude/commands/kickoff.md` | Item 0 (inventário de specs e critério de colisão); dois itens novos na lista do que o agente recebe (arquivos do dossiê e specs existentes); parágrafo de tratamento das colisões antes da triagem |
| §10.9 descrição e abertura | `.claude/commands/kickoff.md` | `description` do frontmatter (linha 2) e o item 2 da abertura (linhas 20-21) citam o dossiê |
| §10.6 | `.claude/agents/estrategista-produto.md` | Seção nova "2.1 Spec dirigida num fork", entre os modos 2 e 3 |
| §10.7 | `.claude/skills/market-research/SKILL.md` | Duas linhas no §0 item 1 |
| §10.8 | `.gitignore` | Segunda linha do comentário do bloco `/founder/`; a linha `/founder/` continua |
| §10.9 | `docs/FORKING.md` | "(com ou sem dossiê)" no parágrafo do `/kickoff`; subseção "Duas entradas: do zero ou com dossiê" com a árvore, a regra de detecção e o aviso sobre `numbers.json`/`cfo.md` |

### Hunks desta feature nos arquivos que já tinham diff

`kickoff.md` e `FORKING.md` já traziam diff da `kickoff-market-fields`. Medido com `diff -U0` contra uma cópia dos
dois arquivos tirada antes da primeira edição desta feature (números de linha do working tree atual):

- `.claude/commands/kickoff.md`: linha 2; linhas 20-21; 44-57 (itens 3 a 5 do Passo 0); 75-86 (tabela do Passo 1);
  114 (frase "todas gravam em `founder/`"); 122-140 (regra de pular skill e tabela); 171-175 (item 0 do Passo 4);
  179-180 (dois itens da lista); 194-198 (colisões).
- `docs/FORKING.md`: linhas 76-78 (parágrafo do `/kickoff` reflowed com "(com ou sem dossiê)"); 81-107 (subseção
  nova, logo depois de `pnpm kickoff:render`).

Os hunks das linhas 114 e 122-140 do `kickoff.md` ficam no mesmo parágrafo do Passo 2.0 que a `kickoff-market-fields`
editou (`monetization.plans`, `market.keywords`). O `git add -p` provavelmente mostra os dois num hunk só e vai pedir
`e` (edição manual) ou o commit da `kickoff-market-fields` primeiro. O mesmo vale para as linhas 76-78 do
`FORKING.md`, vizinhas do parágrafo do schema que a outra feature acrescentou.

Os outros três arquivos (`estrategista-produto.md`, `market-research/SKILL.md`, `.gitignore`) só têm diff desta
feature (`git diff --stat`: 23, 2 e 2 linhas).

## Contrato

Nenhum DTO, action, rota ou schema. O "contrato" é de pastas: `docs/product/research/` e `founder/`, descrito no
`FORKING.md` §0. Quem consome: o `/kickoff`, o `estrategista-produto` e a `market-research`.

## Códigos de erro novos

Nenhum.

## Desvios em relação ao plano

1. **Posição da subseção no `FORKING.md`.** O plano manda pôr "Duas entradas" logo depois do parágrafo do contrato do
   `kickoff.json`. Ali ela separaria do resto do fluxo do formulário o parágrafo "Na etapa Revisar…", que ficaria
   debaixo do título "Duas entradas". Ela foi para o fim do §0, depois da linha do `pnpm kickoff:render`.
2. **Texto do `FORKING.md` sobre `research/`.** O plano deixa o formato de `research/` como recomendação só no §10.1.
   O doc ganhou uma frase dizendo que afirmação com URL e `collected:` vira evidência citável e que a spec marca a
   sem fonte como "não confirmado". É a regra 3 do agente, repetida para quem gera o dossiê.
3. **Item 3 do Passo 0.** O plano diz que o item 4 "vale também com `--refine` e `--specs`", mas o item 3 manda pular
   direto para os Passos 1 e 4. Para a ordem não se contradizer, o item 3 ganhou "Nos dois casos, faça antes os itens
   4 e 5."
4. **Lista do Passo 4.** Além do item do dossiê previsto no plano, entrou "a lista de specs existentes do item 0" na
   lista do que o agente recebe. O item 0 já mandava passar a lista; sem a linha, a lista do que o agente recebe ficava
   incompleta.

## Atalhos deliberados

Nenhum. A detecção do dossiê ficou como instrução ao modelo (`Glob`/`Read`), conforme a pergunta 1 do plano. Se o
`/test` mostrar que o modelo erra a detecção, o caminho é o helper `scripts/kickoff/dossier.mjs` descartado lá.

## Skills de design

Nenhuma rodou: não há tela nem componente no diff. `hallmark` e `sloplint` não se aplicam.

## Skills de trabalho

- `ponytail` (full): manteve o diff dentro do blueprint.
- `humanizer`: este handoff e o `STATE.md`.
- `/write-tests`, `/i18n-sync`, `/new-crud`, `/new-api-route`: não se aplicam (sem código, sem chave de UI, sem rota).

## Validação

- `pnpm check` → `Checked 1422 files in 875ms. No fixes applied.` O Biome não lê `.md`; o gate só confirma que nada
  fora de Markdown quebrou.
- Typecheck, testes e paridade de i18n: não rodados. Nenhum workspace com código foi tocado por esta feature.
- Conferência das tabelas: `grep -on 'founder/[a-zA-Z_/.-]*' .claude/skills/founder-<skill>/SKILL.md` nas onze skills
  confirma os arquivos de saída da tabela do Passo 2.0 (por exemplo `founder-consumer` → `founder/panel/results.md`
  na linha 95, `founder-plan` → `founder/business-plan.md` na linha 64).
- Nenhum smoke: não há app para subir.

## A verificar no `/test`

Tudo o que é comportamento depende de um modelo executar o comando, então nada foi medido aqui. Os sete cenários da
§8 do plano ficam com o `/test`, sobre o fork simulado no scratchpad:

1. Passo 0 lista o inventário (1 arquivo em `research/`, 4 em `founder/`).
2. Passo 1 não pergunta marca nem preço e cita `founder/brand.md` e `founder/pricing.md`; campo de produto vazio sem
   cobertura continua virando pergunta.
3. Passo 2.0 não sugere `founder-brand`, `founder-pricing` nem `founder-board`.
4. Passo 0.5: depois do "sim", `git check-ignore -q founder/brand.md` sai 1 no fork; no core,
   `git check-ignore -q founder/x` continua saindo 0.
5. Spec de landing ou preço cita `docs/product/research/mercado.md` ou `founder/pricing.md`, marca a afirmação sem
   fonte como "não confirmado" e não traz número de `numbers.json` além de preço de plano.
6. `--specs` duas vezes: `ls specs/features | wc -l` igual entre as rodadas quando a resposta é "manter".
7. Sem `research/` e `founder/`: nenhuma mensagem de dossiê e as onze skills sugeridas.

Ponto que merece atenção no cenário 4: o Passo 0.5 manda apagar "as duas linhas de comentário acima" de `/founder/`.
Hoje elas são as linhas 308-309 do `.gitignore` do core (`grep -n` medido), e `/founder/` é a 310. Se um fork reescrever o comentário com outro número de
linhas, a instrução apaga a coisa errada.

## Lacunas de teste conhecidas

Não há teste automatizado, e o plano (§7) decidiu que não haverá: nenhum runner do repo executa slash command. A
cobertura inteira é a execução guiada do `/test`.

## Decisões em aberto

Nenhuma nova. As sete do plano seguem como foram decididas.

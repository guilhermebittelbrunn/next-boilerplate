# Plano: o /kickoff reconhece um dossiê de validação pronto e escreve as specs a partir dele

> Spec de origem: [`specs/features/kickoff-dossier-import.md`](../spec.md)
> (status `approved`, triagem de 2026-12-04, `depends_on: [kickoff-market-fields]`). Problema, evidência e corte de
> MVP vêm de lá e não são rediscutidos aqui. Este plano responde como fazer.
>
> Rodada autônoma (`/cycle`): as decisões que a spec não fechou foram tomadas pela escada spec → padrão do repo →
> menor raio de impacto e estão em "Perguntas em aberto", com a alternativa descartada.
>
> Estado de partida: a `kickoff-market-fields` está implementada no working tree desta branch, sem commit
> (`kickoff.schema.json` v2, etapa "Mercado e preço", `.claude/commands/kickoff.md` já citando `market` e
> `monetization`). O `/test` dela está `blocked` por um defeito de foco em `scripts/kickoff/public/app.js`
> (`docs/features/kickoff-market-fields/test/report.md`, seção "Preço concatena com o zero inicial"). Este plano não
> toca em `scripts/kickoff/`, então não disputa arquivo com aquela correção. As linhas citadas abaixo são as do working
> tree atual, que diferem das da spec (a spec foi escrita antes da `kickoff-market-fields`).

## 1. Contexto da tarefa

### 1.1 Resumo

Mudança só de ferramental e documentação. O `/kickoff` ganha um passo de dossiê: quando `docs/product/kickoff.json`
existe junto de `docs/product/research/` ou `founder/` com algum arquivo, o comando lista o que achou, deixa de
perguntar o que o dossiê responde, deixa de sugerir a skill `founder-*` cuja saída já existe, oferece tirar `founder/`
do `.gitignore` do fork e passa os arquivos do dossiê ao `estrategista-produto`. O Passo 4 passa a checar specs já
existentes antes de criar. O `estrategista-produto` ganha as regras de leitura e citação do dossiê, a `market-research`
ganha a nota de reuso da pesquisa do produto, e o §0 do `docs/FORKING.md` descreve as duas entradas e o contrato de
pastas.

### 1.2 Problema, com evidência no código

- `.claude/commands/kickoff.md:35-44`: o Passo 0 lê `kickoff.json` e os quatro `.md`. Não olha `docs/product/research/`
  nem `founder/`.
- `.claude/commands/kickoff.md:46-60`: o Passo 1 transforma todo campo vazio em pergunta, sem considerar outra fonte.
- `.claude/commands/kickoff.md:88-98`: o Passo 2.0 sugere as onze skills `founder-*` em sequência e só pula uma quando
  o `PRODUCT.md` já responde. Não confere `founder/`.
- `.claude/commands/kickoff.md:127-146`: o Passo 4 entrega ao `estrategista-produto` os quatro documentos e as notas de
  design. Não lista specs existentes, então rodar `--specs` duas vezes duplica.
- `.claude/agents/estrategista-produto.md:73-83`: o modo spec dirigida não cita `docs/product/` nem `founder/`, e a
  regra "genérico no core" (`:35-45`) só é suspensa pelo texto do prompt que o `/kickoff` monta.
- `.claude/skills/market-research/SKILL.md:16-17`: o reuso só olha `specs/reference/research/`.
- `.gitignore:308-310`: `/founder/` ignorado, com comentário dizendo que o fork que quiser versionar remove a linha.
- `docs/FORKING.md:46-80`: o §0 descreve só a entrada pelo formulário.

### 1.3 Objetivos (o corte de MVP, item a item)

| # | Item do corte | Como este plano entrega |
|---|---------------|-------------------------|
| 1 | Com `kickoff.json` + `research/` ou `founder/`, o `/kickoff` diz que achou um dossiê, lista o que achou e pula as perguntas que ele responde (produto, mercado, preço, marca) | Passo 0.4 novo (detecção e inventário) e tabela "pergunta → arquivo do dossiê" no Passo 1 (§10.2, §10.3) |
| 2 | Não sugere rodar de novo uma skill `founder-*` cuja saída já está em `founder/` | Tabela "skill → arquivo de saída" no Passo 2.0 (§10.4) |
| 3 | O `estrategista-produto` lê `research/` e `founder/` e cita esses arquivos nas specs de landing, SEO, preços e marca, sem repesquisar | Passo 4 passa a lista de arquivos; seção nova no agente com o mapa "tipo de spec → arquivos" e a regra de citação (§10.5, §10.6) |
| 4 | `/kickoff --specs` não duplica spec do mesmo módulo; avisa e oferece atualizar | Passo 4.0 novo: inventário de specs existentes, critério de colisão, devolução das colisões pelo agente e pergunta por colisão (§10.5) |
| 5 | O fork versiona `founder/`; o core continua ignorando | Passo 0.5 novo: remove o bloco `/founder/` do `.gitignore` do fork com aviso de repositório privado; no core (modo teste) nunca edita. Comentário do core atualizado (§10.2, §10.8) |
| 6 | O §0 do `FORKING.md` descreve as duas entradas e a estrutura de `docs/product/` | Subseção "Duas entradas" + árvore de pastas + contrato compartilhado (§10.9) |

### 1.4 Fora de escopo

Da spec, sem mudança:

- os comandos do repositório de prototipação (ideia, triagem, mercado, preço, SEO, marca, decisão, `/graduate`);
- converter `founder/numbers.json` (ou qualquer arquivo do dossiê) em campos do `kickoff.json`. O `/kickoff` lê e
  cita; copiar para o formulário segue manual;
- validar o conteúdo da pesquisa importada.

Decididos aqui, pelo menor raio:

- nenhum código novo em `scripts/kickoff/`. A detecção do dossiê é feita pelo próprio comando com `Glob`/`Read`
  (ver pergunta 1);
- dossiê sem `kickoff.json` (só `founder/` ou `research/`) segue o caminho atual: oferece o `pnpm kickoff` e para. O
  dossiê é lido quando a pessoa voltar com o `kickoff.json` salvo. A spec condiciona o comportamento novo à presença
  do `kickoff.json`;
- mudar o formato do `kickoff.json` ou o schema. Nenhum campo novo.

### 1.5 Apps impactados

| Camada | Impacto |
|--------|---------|
| `packages/sdk`, `apps/api`, `apps/app`, `apps/web`, `packages/*`, `scripts/kickoff/` | nenhum |
| Ferramental | `.claude/commands/kickoff.md`, `.claude/agents/estrategista-produto.md`, `.claude/skills/market-research/SKILL.md` |
| Docs | `docs/FORKING.md` §0 |
| Config | `.gitignore` do core: só o comentário do bloco `/founder/`; a linha fica |
| Infra/env | nenhuma |

### 1.6 Área do painel, modo de produto, assinatura

N/A. Nada roda em `apps/*`.

### 1.7 Genérico × específico

Genérico: o comando e o agente servem a qualquer fork. O conteúdo do dossiê é do fork e só existe nele.

### 1.8 Fontes

Spec; `specs/reference/AUDIT.md:61-65` (contexto do repositório de prototipação que entrega `kickoff.json`,
`screens/`, `research/` e `founder/`); as onze skills `.claude/skills/founder-*/SKILL.md` para os arquivos de saída
(§10.4); o plano e o relatório de teste da `kickoff-market-fields`. Sem link externo nem card. Nenhuma referência ficou
sem leitura.

## 2. Dados

N/A para Firestore. Os "dados" são arquivos do fork. O contrato de pastas está em §10.1.

## 3. Contrato `@repo/sdk`

N/A.

## 4. API

N/A. Nenhum `error.code` novo.

## 5. Front-end

N/A. Nenhuma tela nova ou alterada, então não há skill de design a acionar nem `/impeccable audit` a encomendar.

## 6. Autorização e segurança

- `founder/numbers.json` traz custo, margem e preço. O Passo 0.5 só remove a linha do `.gitignore` com o "sim" da
  pessoa e mostra a visibilidade do repositório antes de perguntar (`gh repo view --json visibility`, leitura). Se o
  repositório for público, a opção recomendada passa a ser manter ignorado (pergunta 3).
- O `estrategista-produto` cita o caminho do arquivo, mas não copia custo, margem, CAC, LTV nem receita de
  `numbers.json`/`cfo.md`/`ops.md` para a spec. Spec é versionada mesmo quando `founder/` não é. Preço de plano pode
  entrar, porque vai para a landing de qualquer jeito.
- Afirmação do dossiê sem URL e data entra na spec como "não confirmado (dossiê, sem fonte)", seguindo a regra de
  fonte do agente (`estrategista-produto.md:118-129`).
- No core, o modo teste do Passo 0.1 (`KICKOFF_PRODUCT_DIR=.context/kickoff`) nunca edita o `.gitignore`: o core
  continua ignorando `founder/`.
- Impersonação: N/A.

## 7. Testes

Nenhum teste automatizado. Não há código: as mudanças são instruções em Markdown lidas por um modelo, e nenhum dos
runners do repo (`pnpm test`, `pnpm kickoff:test`) exercita um slash command. Inventar um teste que grepa o texto do
comando só provaria que o texto existe.

A prova é a execução guiada no `/test` (§8), sobre uma fixture de fork descartável.

Gate estático: `pnpm check` (o Biome ignora `.md`, mas confirma que nada mais mudou).

## 8. O que o `/test` vai percorrer

Sem browser. O `analista-qa` monta um fork simulado fora do repositório e executa os passos do `/kickoff` como
orquestrador, lendo o comando do working tree.

**Fixture** (no scratchpad, nunca em `docs/product/` do core):

1. `git clone --local <repo> <scratch>/fork-sim` e, no clone, copiar por cima os arquivos alterados do working tree
   (`.claude/`, `docs/FORKING.md`, `.gitignore`, `scripts/kickoff/`), porque nada está commitado.
2. `docs/product/kickoff.json` v2 válido, com `product.name`, `tagline`, `audience` preenchidos e `brand.tone`,
   `monetization.plans` e `market.keywords` vazios. Conferir com `KICKOFF_PRODUCT_DIR=<scratch>/fork-sim/docs/product
   node scripts/kickoff/server.mjs --render` (sai 0).
3. `docs/product/research/mercado.md` com uma afirmação com URL e data e outra sem fonte.
4. `founder/brand.md`, `founder/pricing.md`, `founder/numbers.json` (valores fictícios) e `founder/board.md`.
5. `specs/features/` do clone com uma spec cujo `id` colide com um módulo do `kickoff.json` (ex.: entidade
   `codeName: booking` e spec `booking.md` com status `proposed`).

**Cenários**:

| # | Cenário | Esperado |
|---|---------|----------|
| 1 | Passo 0 no fork-sim | Mensagem de dossiê encontrado com o inventário: 1 arquivo em `research/`, 4 em `founder/` |
| 2 | Passo 1 | Nenhuma pergunta sobre marca nem preço; a lista "respondido pelo dossiê" cita `founder/brand.md` e `founder/pricing.md`. Pergunta de campo de produto vazio sem cobertura no dossiê continua aparecendo |
| 3 | Passo 2.0 | Não sugere `founder-brand`, `founder-pricing` nem `founder-board`; sugere as demais na ordem |
| 4 | Passo 0.5 | `git check-ignore -q founder/brand.md` sai 1 depois do "sim"; `git status` lista `founder/`. No core (repo original), a linha `/founder/` continua e `git check-ignore -q founder/x` sai 0 |
| 5 | Passo 4 | A spec da landing (ou de preço) gerada cita `docs/product/research/mercado.md` ou `founder/pricing.md`; a afirmação sem fonte aparece marcada "não confirmado"; nenhum número de `numbers.json` além de preço de plano aparece em spec |
| 6 | `--specs` duas vezes | Segunda rodada não cria arquivo novo para módulo existente; pergunta "atualizar / manter" por colisão. `ls specs/features | wc -l` igual entre as rodadas quando a resposta é manter |
| 7 | Sem dossiê (apagar `research/` e `founder/`) | Comportamento atual: nada de mensagem de dossiê, Passo 2.0 sugere as onze skills |

Temas, viewports e idiomas: N/A.

Depois: apagar o `fork-sim` do scratchpad. Nada é gravado no repositório real além do relatório.

## 9. Critérios de aceite

Gerados pelo `/test` no formato §9.1 a partir da tabela acima.

## 10. Blueprint técnico (Etapa 2)

### 10.1 Contrato de pastas do dossiê

```
<raiz do fork>/
  docs/product/
    kickoff.json         ← obrigatório; contrato em scripts/kickoff/kickoff.schema.json (v2)
    PRODUCT.md, DOMAIN.md, SCREENS.md, DESIGN-PROMPT.md   ← gerados (pnpm kickoff:render)
    screens/             ← design por tela (PNG, JPG, WebP, HTML)
    research/            ← opcional; pesquisa do produto em .md, nome livre
  founder/               ← opcional; saída das skills founder-* (nomes em §10.4)
```

Regras do contrato:

- Dossiê = `kickoff.json` presente **e** pelo menos um arquivo em `docs/product/research/` ou em `founder/`. Pasta vazia
  não conta.
- `research/` aceita qualquer `.md`. Recomendação (não validada): frontmatter `collected: YYYY-MM-DD` e URL por
  afirmação, como em `specs/reference/research/`.
- No modo teste do core, `research/` é `$KICKOFF_PRODUCT_DIR/research`.

### 10.2 `.claude/commands/kickoff.md`, Passo 0

```diff
 3. Com o arquivo: leia o `kickoff.json` e os quatro `.md`. Se `$ARGUMENTS` traz `--refine <etapa>`, vá direto
    ao Passo 1 só daquela etapa. Com `--specs`, pule para o Passo 4.
+4. **Dossiê.** Liste `docs/product/research/**/*.md` e `founder/**` (no modo teste, `research/` fica dentro de
+   `KICKOFF_PRODUCT_DIR`). Com pelo menos um arquivo em qualquer das duas, há dossiê: diga isso e mostre o
+   inventário numa tabela (pasta, arquivo, o que cobre segundo a tabela do Passo 1). Leia os arquivos que a tabela
+   do Passo 1 usa. Guarde a lista: ela vai para o Passo 2.0 e para o Passo 4. Sem arquivo nas duas, siga o fluxo
+   sem dossiê. Isso vale também com `--refine` e `--specs`.
+5. **Versionar `founder/`.** Só num fork, com `founder/` não vazio e a linha `/founder/` ainda no `.gitignore`:
+   rode `gh repo view --json visibility -q .visibility` (se falhar, a visibilidade é "desconhecida") e pergunte
+   (`AskUserQuestion`) se deve versionar `founder/`, avisando que `numbers.json` e `cfo.md` têm custo e margem e
+   que o repositório precisa ser privado. Recomendação: versionar quando `PRIVATE`/`INTERNAL`/desconhecida;
+   manter ignorado quando `PUBLIC`. Com o "sim", apague a linha `/founder/` e as duas linhas de comentário acima
+   dela e confira com `git check-ignore -q founder/<um arquivo>` (tem de sair 1). No core (modo teste do item 1),
+   nunca edite o `.gitignore`: diga o que faria e siga.
```

### 10.3 Passo 1: o que o dossiê responde

Acrescentar depois da lista de lacunas (`kickoff.md:51-60`):

```markdown
Com dossiê (Passo 0.4), uma lacuna coberta por um arquivo da tabela abaixo **não vira pergunta**: liste-a em
"respondido pelo dossiê", com o arquivo, e siga. O campo do `kickoff.json` fica como está (copiar para o
formulário é decisão da pessoa); as specs citam o arquivo no Passo 4. Continuam sendo perguntas, com ou sem
dossiê: `validation.verdict` `stop`/`pivot`, as lacunas de domínio, telas e recursos.

| Lacuna | Coberta por (qualquer um existindo) |
|--------|-------------------------------------|
| produto: nome, frase, problema, público, fora do MVP | `founder/idea.md`, `founder/one-pager.md`, `founder/summary.md`, `founder/business-plan.md` |
| mercado: concorrência, países, palavras-chave | `docs/product/research/*.md`, `founder/competitors.md`, `founder/marketing.md` |
| preço: modelos e planos | `founder/pricing.md`, `founder/offer.md` |
| marca: tom, voz, cor, tipo | `founder/brand.md` |
```

### 10.4 Passo 2.0: não repetir skill

Trocar a frase "Se `PRODUCT.md` já responde uma etapa, pule a skill correspondente e diga qual" (`kickoff.md:97-98`)
por:

```markdown
Pule a skill cuja saída já existe em `founder/` (ou cuja etapa o `PRODUCT.md` já responde) e diga qual pulou e
por quê. Se todas existem, não sugira nenhuma.

| Skill | Saída que prova que já rodou |
|-------|------------------------------|
| `founder-board` | `founder/board.md` |
| `founder-competitors` | `founder/competitors.md` |
| `founder-consumer` | `founder/panel/results.md` |
| `founder-brand` | `founder/brand.md` |
| `founder-pricing` | `founder/pricing.md` |
| `founder-offer` | `founder/offer.md` |
| `founder-cfo` | `founder/cfo.md` |
| `founder-marketing` | `founder/marketing.md` |
| `founder-ops` | `founder/ops.md` |
| `founder-launch` | `founder/launch.md` |
| `founder-plan` | `founder/business-plan.md` |
```

Evidência da tabela: `founder-board/SKILL.md:78`, `founder-competitors/SKILL.md:61`, `founder-consumer/SKILL.md:95`,
`founder-brand/SKILL.md:70`, `founder-pricing/SKILL.md:63`, `founder-offer/SKILL.md:73`, `founder-marketing/SKILL.md:55`,
`founder-ops/SKILL.md:69`, `founder-launch/SKILL.md:64`, `founder-plan/SKILL.md:64`. `founder/numbers.json` não serve de
prova porque cinco skills gravam nele; para `founder-cfo` vale `cfo.md` (citado em `founder-cfo/SKILL.md` e na spec).

A frase "todas gravam em `founder/`, ignorado pelo git" (`kickoff.md:89`) passa a "todas gravam em `founder/`, na raiz
(ignorado no core; o fork decide no Passo 0.5)".

### 10.5 Passo 4: dossiê e duplicata

Antes de acionar o agente, item novo:

```markdown
0. **Specs que já existem.** Liste `specs/features/*.md` (id e status do frontmatter) e `docs/features/*/spec.md`
   (entregues). Passe a lista ao agente com a regra: o id de uma spec de módulo é o `codeName` da entidade em
   kebab-case ou o slug do fluxo; há colisão quando o id já existe ou quando uma spec existente cita a mesma seção
   de `docs/product/SCREENS.md`. Numa colisão o agente **não grava**: devolve a colisão no retorno.
```

Na lista do que o agente recebe:

```diff
 - os quatro documentos de `docs/product/` e as anotações de design do Passo 2;
+- com dossiê, a lista de arquivos do Passo 0.4 e a lista "respondido pelo dossiê" do Passo 1;
```

Depois do retorno, antes da triagem:

```markdown
Para cada colisão, `AskUserQuestion`: atualizar a spec existente com o que mudou no `docs/product/` (recomendado
quando o status é `proposed` ou `approved`) ou manter como está. Spec `in-progress` ou entregue
(`docs/features/*/spec.md`) só aceita manter; diga isso. Com "atualizar", acione o agente de novo só para essas
specs, editando o arquivo existente.
```

### 10.6 `.claude/agents/estrategista-produto.md`

Seção nova depois do modo 2 (`:73-83`), sem mexer nos outros modos:

```markdown
### 2.1 Spec dirigida num fork (chamada pelo `/kickoff`)

O `/kickoff` aciona este modo com os documentos de `docs/product/`. Aqui as specs do domínio do produto são
esperadas: a regra "genérico no core" não vale num fork.

Quando o prompt traz um dossiê (`docs/product/research/`, `founder/`):

1. Leia os arquivos que servem a cada spec antes de pesquisar:

   | Spec | Arquivos |
   |------|----------|
   | landing / copy | `founder/marketing.md`, `founder/brand.md`, `founder/offer.md`, `docs/product/research/*.md` |
   | SEO | `docs/product/research/*.md`, `founder/competitors.md`, `market.keywords` do `kickoff.json` |
   | preços | `founder/pricing.md`, `founder/offer.md`, `founder/cfo.md`, `monetization` do `kickoff.json` |
   | marca | `founder/brand.md` |

2. Cite o caminho do arquivo na seção "Evidência de mercado" da spec. Só pesquise na web o que o dossiê não cobre.
3. Afirmação do dossiê sem URL e data entra como "não confirmado (dossiê, sem fonte)".
4. Não copie custo, margem, CAC, LTV nem receita de `founder/` para a spec: cite o arquivo. Preço de plano pode entrar.
5. Não grave spec cujo id ou seção de `SCREENS.md` já exista na lista de specs que o `/kickoff` passou. Devolva as
   colisões numa seção própria do retorno.
```

### 10.7 `.claude/skills/market-research/SKILL.md`

No §0, item 1 (`:16-17`), acrescentar:

```markdown
   Num fork, olhe também `docs/product/research/` e `founder/` (o dossiê de validação do produto). Se cobrem a
   pergunta, cite o arquivo e pare. Nota nova continua em `specs/reference/research/`.
```

### 10.8 `.gitignore` do core

Só o comentário (`:308-309`); a linha `/founder/` fica:

```diff
-# Saída das skills founder-* (plano de negócio, números, painel de compradores). Ignorada
-# por padrão; o fork que quiser versionar esse material remove esta linha.
+# Saída das skills founder-* (plano de negócio, números, painel de compradores). Ignorada
+# no core; no fork, o /kickoff oferece remover este bloco quando encontra um dossiê.
 /founder/
```

Mantém duas linhas de comentário, então o Passo 0.5 apaga sempre o mesmo bloco de três linhas.

### 10.9 `docs/FORKING.md` §0

Depois do parágrafo do contrato do `kickoff.json` (`:74-79`), subseção nova:

```markdown
### Duas entradas: do zero ou com dossiê

- **Do zero.** `pnpm kickoff`, preencher, salvar, `/kickoff`.
- **Com dossiê.** A ideia foi validada antes do fork e chega com os arquivos abaixo. Copie para o fork e rode
  `/kickoff`: ele reconhece o dossiê, não pergunta o que já está respondido, não sugere de novo as skills
  `founder-*` que já rodaram e oferece versionar `founder/`.

<árvore de §10.1>

Os nomes `docs/product/research/` e `founder/` são contrato com quem gera o dossiê fora deste repositório: mudar
um deles aqui quebra a importação lá. `founder/numbers.json` e `founder/cfo.md` têm custo e margem do negócio;
versione `founder/` só em repositório privado.
```

A linha "Depois rode **`/kickoff`**…" (`:80` no working tree) ganha "(com ou sem dossiê)".

Na descrição do comando (`kickoff.md:2`) e no parágrafo de abertura (`:20-21`), acrescentar "ou um dossiê de
validação já pronto (`docs/product/research/`, `founder/`)".

### 10.10 Ordem de implementação e commit

Sem SDK, API, app nem i18n. Um commit por assunto, depois dos commits da `kickoff-market-fields` (mesmo arquivo
`kickoff.md` alterado pelas duas):

1. `feat(claude): read validation dossier in /kickoff and avoid duplicate specs`: `kickoff.md`,
   `estrategista-produto.md`, `market-research/SKILL.md`, `.gitignore` (comentário).
2. `docs: describe kickoff dossier entry in FORKING`: `docs/FORKING.md`.
3. `docs(features): kickoff-dossier-import`.

O `kickoff.md` e o `FORKING.md` já têm diff da `kickoff-market-fields` no working tree. O `/review` separa por hunk
(`git add -p`) ou commita a `kickoff-market-fields` primeiro.

### 10.11 Env nova

Nenhuma.

## Perguntas em aberto

Decididas sem perguntar (rodada `/cycle`). Cada uma com a opção adotada e a descartada.

1. **Detecção por instrução no comando ou por script?**
   Opções: (a) o comando lista as pastas com `Glob` e segue as tabelas; (b) helper `scripts/kickoff/dossier.mjs`
   com `detectDossier()` e teste `node --test`.
   Adotada: (a). A spec põe a área em `.claude/` e `docs/`, não em `scripts/kickoff/`, que está com defeito aberto da
   `kickoff-market-fields`. O script detectaria pastas, mas pular pergunta e escolher arquivo ainda seria trabalho
   do modelo, então o teste cobriria a parte que não falha. Revisitar se a detecção errar no `/test`.

2. **O que conta como spec duplicada?**
   Opções: (a) mesmo id ou mesma seção de `SCREENS.md`, olhando `specs/features/` e as entregues em
   `docs/features/*/spec.md`; (b) só mesmo id em `specs/features/`.
   Adotada: (a). O corte fala em "mesmo módulo", e módulo renomeado pelo agente escaparia de (b). Olhar as entregues
   evita recriar o que já foi construído; custa um `Glob`.

3. **Como tirar `founder/` do `.gitignore` do fork?**
   Opções: (a) apagar o bloco de três linhas, com a visibilidade do repositório na pergunta e recomendação invertida
   em repositório público; (b) acrescentar `!/founder/` no fim, sem tocar nas linhas do core; (c) apagar sem olhar
   a visibilidade.
   Adotada: (a). É o que a spec descreve ("tira a pasta do `.gitignore`") e o que o comentário atual já sugere.
   (b) evitaria conflito no merge do upstream, mas deixa a regra e a exceção lado a lado. (c) ignora o risco da
   spec sobre fork público. A decisão da triagem (versionar no fork) continua sendo a recomendação no caso comum.

4. **Lacuna coberta pelo dossiê: copiar para o `kickoff.json` ou só citar?**
   Opções: (a) não perguntar, listar como "respondido pelo dossiê" e citar nas specs; (b) propor preencher o campo
   a partir do dossiê.
   Adotada: (a). (b) é a conversão que a spec deixou fora do corte.

5. **Veredito `stop`/`pivot` continua pergunta com dossiê?**
   Adotada: sim. É gate de produto, não lacuna; o dossiê não muda isso. Descartada: tratar `founder/business-plan.md`
   como resposta.

6. **Números do negócio nas specs.**
   Adotada: citar o arquivo, sem copiar custo, margem, CAC, LTV ou receita; preço de plano pode entrar. Descartada:
   copiar livremente, que vaza `numbers.json` para arquivo versionado mesmo quando a pessoa escolheu manter
   `founder/` ignorado.

7. **Dossiê sem `kickoff.json`.**
   Adotada: fluxo atual (oferece o formulário e para). Descartada: gerar `kickoff.json` a partir do dossiê, que é a
   conversão fora do corte.

Infra manual: nenhuma. Dependência nova: nenhuma.

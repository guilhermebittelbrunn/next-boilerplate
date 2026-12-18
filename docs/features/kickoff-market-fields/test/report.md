# Relatório de QA: mercado e monetização no kickoff.json

Rodada do `/cycle`, em 2026-12-16. Branch: `guilhermebittelbrunn/spec-passive-income-systems` (não protegida;
o nome fora do padrão já está como pendência no `review/review.md`). Não criei branch nem commitei.

**Resultado da rodada 3: aprovado.** Nome "Basic", Tab e `19` grava `unitAmount: 1900` no rascunho e no disco,
e os cenários de foco da rodada 2 continuam passando. Uma afirmação da revisão caiu sem virar defeito: o Tab para
a textarea do Papel não seleciona o texto, mas faz o mesmo que o Tab nativo. O clique no preço logo depois de
renomear o plano seleciona o valor inteiro, o que ficou como sugestão. Detalhes na seção "Rodada 3", no fim.

A rodada 2 tinha ficado bloqueada com `19` gravando R$ 190,00, e a rodada 1 com o foco perdido. As duas estão
registradas abaixo, como foram medidas.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm kickoff:test` (antes dos testes novos) | 36 testes, 36 passam. Remede o número do handoff depois das correções da revisão |
| `pnpm kickoff:test` (com os testes novos) | 39 testes, 39 passam, 0 falham |
| `npx biome check --write` nos dois arquivos de teste | 1 arquivo formatado, sem erro |
| `pnpm test` (raiz) | Falhou só em `api#test:emulator`: um emulador de Firestore de outro processo já ocupava a porta 8080, sem o de Storage, e a suíte se recusa a rodar com só um dos dois de pé. Não derrubei o processo porque não fui eu que subi |
| `pnpm turbo run test` (raiz, sem o `test:emulator`) | 14 de 14 tarefas passam, 13 vindas do cache. O `app` rodou de novo (201 arquivos de teste passam) porque a primeira tentativa foi abortada no meio |

O diff não toca `apps/*` nem `packages/*`, e o `pnpm kickoff:test` fica fora do `pnpm test` e do CI, como a spec
definiu. O cache do turbo é coerente com isso; não usei `--force`. Typecheck e paridade de i18n não se aplicam:
`scripts/kickoff` é JavaScript fora dos workspaces e o diff não toca `@repo/internationalization`.

### Testes criados

Todos na faixa barata (`node --test`, sem processo externo):

- `scripts/kickoff/__tests__/documents.test.mjs`
  - "turns monetization models and plans that are not arrays into empty lists": `models` como string e `plans`
    como objeto viram `[]`, e `buildProductDoc` não lança.
  - "falls back to two decimals and a raw price when the currency is malformed": `currencyDigits("R$")` devolve
    2, `currencyDigits("CLP")` devolve 0 e `formatPrice` com `"R$"` devolve `4990 R$`.
- `scripts/kickoff/__tests__/validate.test.mjs`
  - "refuses keys inherited from the object prototype in a closed block": `market.toString` e
    `monetization.constructor` geram issue com o caminho.

### Decisões de custo de teste

- Nenhum teste da faixa cara. O `server.test.mjs` já sobe o servidor e cobre 400 `INVALID_KICKOFF`, 400
  `INVALID_JSON` e o `--render` com saída 1; não acrescentei cenário ali.
- `validate.mjs` e `documents.mjs`: as lacunas eram de lógica pura e couberam em unitário.
- `public/app.js`: sem teste automatizado. O comportamento foi medido na passada de browser abaixo.

## Critérios de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Etapa "Mercado e preço" coleta e salva os campos novos | ✅ | e2e + disco |
| Digitação contínua entre os campos de um plano | ❌ | e2e |
| `PRODUCT.md` com a seção nova e `DESIGN-PROMPT.md` com os idiomas | ✅ | e2e (aba Revisar) + disco + unit |
| Arquivo v1 abre sem perder dado | ✅ | e2e + disco + unit |
| Cobrança em texto livre só com texto | ✅ | e2e + unit |
| Idioma padrão travado | ✅ | e2e |
| Arquivo inválido recusado com o caminho, sem gravar | ✅ | e2e + `shasum` + `--render` + rota |
| Duplo clique em Salvar com erro não duplica o painel | ✅ | e2e |
| Painel de issues some depois de gravação válida | ✅ | e2e |
| Moeda malformada não derruba a etapa | ✅ | e2e + unit novo |
| `models`/`plans` que não são array viram lista vazia | ✅ | e2e + unit novo |
| Moeda de zero casas | ✅ | e2e + disco + unit |
| Listas digitadas linha a linha | ✅ | e2e |
| Valores-limite do contrato | ✅ | unit (inclui o teste novo de chave do protótipo) |
| Tema claro, escuro e celular | ✅ | e2e |

Placar: 14 ✅, 1 ❌, 0 🔒.

## Defeito

### ❌ Foco perdido depois de editar o nome de um plano

`scripts/kickoff/public/app.js`, `handleChange` (linha 1291) e `rerenderKeepingFocus` (linha 1277).

O `change` de qualquer campo cujo `data-path` termina em `.name` re-renderiza o formulário inteiro num
`setTimeout`, e depois devolve o foco só a um elemento com `data-path`. Na etapa nova, o nome do plano
(`monetization.plans.N.name`) cai nessa regra, e os campos seguintes usam `data-money-path` (preço) e
`data-list-path` (o que libera). O foco vai para o campo certo, o formulário é trocado por baixo e o foco acaba no
`<body>`.

Repro medido:

1. `KICKOFF_PRODUCT_DIR=<dir temporário> pnpm kickoff`, abrir a etapa "Mercado e preço", clicar em "+ Plano".
2. Digitar um nome no campo Nome e apertar Tab. O foco passa pelo Preço e termina no `BODY` (eventos registrados:
   `change` do nome, `focusin` e logo `focusout` do preço).
3. Ou: editar o nome e clicar em "O que libera", digitar "Agenda". O foco está no `BODY` e o plano fica com
   `includes: []`.

Impacto: no caminho natural de preencher um plano (nome, Tab, preço), as teclas do preço não entram e nada avisa.
A pessoa precisa clicar de novo no campo.

Correção sugerida, uma das duas:

- não re-renderizar no `change` de `monetization.plans.N.name`, já que nenhum select lista planos (o cabeçalho
  do item pode ser atualizado no `renderPreview` ou ficar desatualizado até a próxima renderização); ou
- em `rerenderKeepingFocus`, guardar o atributo que identifica o campo (`data-path`, `data-money-path` ou
  `data-list-path`) e restaurar o foco por ele.

Volta para o `/review`.

## Verificar no `/test` (lista do `review.md`)

1. **Moeda malformada (`"R$"`)**: confirmado. A etapa abriu com os cinco painéis, o input de preço com
   `step="0.01"` e valor `150`, a pré-visualização mostrou `Pro · 15000 R$ por mês`, e Salvar listou
   `monetization.plans.0.currency: valor fora da lista: "R$"`. O select de moeda exibe `BRL` enquanto o dado é
   `R$`; para corrigir para BRL a pessoa precisa escolher outra moeda antes, porque escolher a opção já exibida
   não dispara evento.
2. **`models` como string**: confirmado. Os cinco checkboxes desmarcados, a pré-visualização em "Nenhum". O
   salvamento seguinte gravou `"models": []`.
3. **Recusa com `shasum` intacto**: confirmado. Hash `f62f6375…` antes e depois de dois cliques em Salvar.
   `node scripts/kickoff/server.mjs --render` com o mesmo `KICKOFF_PRODUCT_DIR` saiu com código 1 e imprimiu o
   caminho, sem mudar o hash.
4. **Idioma padrão travado**: confirmado. Com o padrão trocado para `en`, `pt-br` ficou desmarcável e `en`
   marcado e desabilitado. Ao desmarcar `pt-br`, sobrou só a textarea de palavras-chave em inglês, o select
   passou a listar só `en`, e as três palavras de `pt-br` continuaram no rascunho.
5. **Painel some depois de gravação válida**: confirmado. Status "Salvo às 23:10: 5 arquivos", nenhum
   `[role=alert]` na tela.
6. **Moeda de 0 casas**: confirmado. Trocar BRL por CLP deixou o input com `step="1"` e valor `4990`, e a
   pré-visualização passou de `R$ 49,90` para `CLP 4.990`. Digitado 15000, o disco gravou `unitAmount: 15000`
   e o `PRODUCT.md` mostrou `CLP 15.000`. A reinterpretação é visível na pré-visualização ao lado; não vejo
   confusão a ponto de mudar o atalho.
7. **Digitação em lista**: confirmado. Linha em branco no meio continuou na textarea durante a digitação, e o
   dado guardou `["Agenda ilimitada","Lembretes"]`. `br, pt` virou `["BR","PT"]` no disco.
8. **Fluxo A completo**: confirmado no disco e na aba Revisar, com o desvio do defeito acima (precisei clicar de
   novo nos campos do plano). `PRODUCT.md` com a tabela de planos `Pro | R$ 49,90 | por mês` e
   `100 créditos | R$ 19,90 | pagamento único`, palavras-chave dos dois idiomas e
   `Veredito: **seguir** em 2026-12-04.`. Temas e 390 px na seção de evidências.

## Evidências e2e

Servidor do kickoff na porta 3010 com `KICKOFF_PRODUCT_DIR` apontando para um diretório temporário da sessão.
Nada foi gravado em `docs/product/`. Viewport 1280×900 e 390×844.

- **Etapa Produto**: sem o campo "Como cobra" e sem o seletor de idioma padrão.
- **Etapa vazia**: "Nenhum plano ainda." no painel e na pré-visualização; idioma `Português` marcado e
  desabilitado com a dica "O idioma padrão fica sempre marcado."
- **Fluxo A**: `credits` + `subscription`, `pt-br` + `en`, três palavras-chave em cada, plano Pro a 49,90/mês e
  pacote "100 créditos" a 19,90 `one_time`, veredito "seguir" em 2026-12-04. Status "Salvo às 23:08: 5
  arquivos". O disco gravou `version: 2` e os blocos com os valores acima.
- **Fluxo B (v1)**: arquivo sem `version`, `pricing: "US$ 19/mês por unidade"`, `defaultLocale: "es"`. A etapa
  mostrou o campo com o rótulo "Cobrança (texto livre, formato antigo)" e a dica "Passe para os planos acima e
  apague este texto.", e `es` travado. Ao salvar: `version: 2`, `launchLocales: ["es"]`, `pricing` e
  `competitors` intactos. Apagado o texto, o campo sumiu nas duas etapas.
- **Fluxo C (inválido)**: ver itens 1 e 3 acima.
- **Tema**: claro e escuro sem texto sumindo. Cores computadas: dica (`small`) `oklch(0.708 0 0)` sobre
  `oklch(0.2 0 0)` no escuro, cerca de 7:1; `oklch(0.5 0 0)` sobre branco no claro, cerca de 6:1. O botão
  "Remover" (`oklch(0.577 0.245 27.3)`) fica perto de 4,2:1 no escuro e 4,3:1 no claro, abaixo de 4,5:1 para texto
  pequeno. Os valores são estimativas a partir do L do OKLCH, e o estilo do botão já existia antes do diff.
- **390 px**: `scrollWidth` 375 com janela de 390, nenhum elemento do formulário passando da borda. Planos em uma
  coluna, preço com 283 px de largura. A aba Pré-visualização mostra planos, modelos, mercado e veredito.

Prints em `docs/features/kickoff-market-fields/test/e2e/` (`01-mercado-vazio-dark.png` a
`08-painel-issues-dark.png`). O `.gitignore` descarta a pasta; o texto acima é a evidência.

### Gate de design (DESIGN.md)

O elemento que vence a etapa é a lista de planos, e a pré-visualização a repete no topo. Estados vazio,
preenchido e erro de gravação existem e foram vistos. Não há animação nova.

`/impeccable audit` não rodou: a tela é ferramenta de desenvolvimento fora de `apps/*`, sem componente novo, e a
rodada pediu uma passada só de browser. As medições acima cobrem contraste, 390 px e estados.

### Sugestões de design (sem bloquear)

- Inputs do formulário com fonte de 14 px: no iOS, o foco num input abaixo de 16 px dá zoom na página. O estilo
  já existia.
- Checkbox de idioma com 13×13 px. Ele fica dentro de um `<label>`, então a área de toque real é a linha do rótulo.
- Botão "Remover" com contraste perto de 4,2:1 (ver acima).

## Outras observações (já existiam antes do diff, fora do escopo)

- **Primeiro clique numa etapa engolido.** Depois de editar um campo `.name` (inclusive `product.name`), o
  primeiro clique numa aba de etapa às vezes não troca a etapa: a re-renderização do `change` troca os botões da
  navegação entre o `mousedown` e o `mouseup`. O segundo clique funciona. Vale olhar junto com o defeito acima,
  porque a causa é a mesma.
- **Cabeçalho diz "Salva em docs/product/"** mesmo com `KICKOFF_PRODUCT_DIR` apontando para outro diretório. O
  log do terminal faz o mesmo.
- O aviso "Rascunho restaurado" continua na tela depois de um salvamento bem-sucedido, até a próxima
  renderização da etapa.

## Lacunas de teste

| Lacuna (origem) | Veredito |
|-----------------|----------|
| `currencyDigits` com moeda malformada (review) | Fechada aqui, em `documents.test.mjs` |
| `normalizeKickoff` com `models`/`plans` que não são array (review) | Fechada aqui, em `documents.test.mjs` |
| Validador recusando chave herdada do protótipo em bloco fechado (review) | Fechada aqui, em `validate.test.mjs` |
| `public/app.js` sem teste automatizado (handoff e review) | Continua aberta. A etapa foi coberta pela passada de browser; o defeito de foco mostra o custo dessa lacuna |
| `pnpm kickoff:test` fora do CI (handoff e review) | Fora de escopo, por decisão da spec |
| Tema, 390 px, Fluxo A, troca de idioma padrão, painel sumindo, CLP, linha em branco (handoff) | Fechadas nesta passada |

## Ambiente do e2e

- Subi o servidor do kickoff na porta 3010 (estava livre), em background, e matei pelo PID no fim. `lsof -ti
  tcp:3010` saiu vazio depois.
- Sessão do `agent-browser` fechada.
- Não subi app, api, web nem emulador. A porta 8080 já tinha um emulador de Firestore de outro processo; não mexi
  nele.

## Estado de dev alterado

Nenhum. O `kickoff.json` e os documentos gerados ficaram num diretório temporário da sessão, fora do repo.
Nenhuma conta criada, nenhum dado em Firebase.

## Rodada 2

O revisor trocou a restauração do foco em `scripts/kickoff/public/app.js`: `focusSelector` (linha 1282) monta o
seletor a partir de `data-path`, `data-money-path`, `data-list-path` ou `data-choice-path` (com o `value`, no
caso dos checkboxes), e `rerenderKeepingFocus` (linha 1297) usa esse seletor.

### Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm kickoff:test` | 39 testes, 39 passam, 0 falham |

O `pnpm test` da raiz não rodou de novo: a correção fica em `scripts/kickoff/public/app.js`, que nenhum
workspace importa, e o resultado da rodada 1 continua valendo.

### Remedição

Servidor do kickoff na 3010 (livre), diretório temporário da sessão, sessão nova do `agent-browser` com
`localStorage` limpo, viewport 1280×900.

| # | Cenário | Medido | Status |
|---|---------|--------|--------|
| 1 | "+ Plano", nome "Pro", Tab | `activeElement` é o input com `data-money-path="monetization.plans.0.unitAmount"`. Digitado `49.90`, o rascunho gravou `unitAmount: 4990` | ✅ |
| 2 | Editar o nome, clicar em "O que libera", digitar "Agenda", Salvar | Foco na textarea `monetization.plans.0.includes`. Status "Salvo às 23:14: 5 arquivos"; no disco, `name: "Pro Mensal"` e `includes: ["Agenda"]` | ✅ |
| 3a | Trocar a moeda de BRL para EUR e apertar Tab | Depois da re-renderização o foco continua no select de moeda (`EUR`); o Tab vai para o select de Cobrança. O input de preço passou a `data-currency="EUR"` | ✅ |
| 3b | Marcar "Inglês" e apertar Tab | Foco no checkbox `en` (marcado) depois da re-renderização; o Tab vai para o checkbox `es` | ✅ |
| 4 | Renomear entidade e tela, apertar Tab | Entidade: foco em `entities.0.role`, texto digitado entrou. Tela: foco em `screens.0.route`, `/agenda` entrou | ✅ |
| 5 | Preço depois do Tab: a digitação substitui o valor? | Não. Ver o defeito abaixo | ❌ |

Na troca de moeda, o comando `select` do `agent-browser` deixou o foco fora do select antes da re-renderização,
coisa que um usuário não faz. Medi de novo focando o select e disparando `input` e `change`, como o navegador
faz quando a pessoa escolhe uma opção. O resultado da tabela é dessa segunda medição.

### ❌ Preço concatena com o zero inicial depois de renomear o plano

Num Tab comum, o navegador seleciona o conteúdo do campo de destino e o que a pessoa digita substitui o valor.
O `focus()` chamado por `rerenderKeepingFocus` não seleciona nada: o cursor fica no início. Como o preço de um
plano novo começa em `0`, a digitação entra antes dele.

Repro medido:

1. Etapa "Mercado e preço", "+ Plano".
2. Digitar "Basic" no Nome, apertar Tab, digitar `19`.
3. O campo mostra `190` e o rascunho grava `unitAmount: 19000` (R$ 190,00).

Controle, no mesmo plano: clicar no Nome sem alterar nada, apertar Tab e digitar `7` deixa o campo com `7`, porque
sem re-renderização o Tab nativo seleciona o conteúdo.

O valor errado aparece no campo e na pré-visualização, então dá para perceber. Mas o caminho que produz o erro é
o mais comum para criar um plano (nome, Tab, preço), e quem digita sem olhar grava um preço dez vezes maior. Nos
campos de texto (`data-path`) o mesmo cursor no início já existia antes do diff. Ele só pesa quando o campo de
destino tem conteúdo, e o preço sempre tem.

Correção sugerida: em `rerenderKeepingFocus`, depois do `focus()`, chamar `select()` quando o elemento for o
input de preço (ou qualquer `input` que o foco alcançou por Tab), imitando o Tab nativo. Para textarea e input de
texto, a alternativa é guardar `selectionStart`/`selectionEnd` antes de re-renderizar e restaurar depois. Volta
para o `/review`.

### Ambiente da rodada 2

Subi o servidor do kickoff na 3010 e matei pelo PID no fim; `lsof -ti tcp:3010` saiu vazio. Sessão do
`agent-browser` fechada. Nada gravado em `docs/product/`, nenhuma conta criada.

## Rodada 3

Rodada do `/cycle` em 2026-12-17, branch `feat/app-layout-single-domain` (não protegida). Não criei branch nem
commitei. O revisor acrescentou `caretToRestore` em `scripts/kickoff/documents.mjs` e passou a copiar a seleção
do campo focado antes de `renderForm()` em `rerenderKeepingFocus` (`scripts/kickoff/public/app.js`). O commit da
rodada 3 ainda não existe: o `review` está `in-progress` no `STATE.md`, aguardando aprovação do plano de commits.

### Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm kickoff:test` | 44 testes, 44 passam, 0 falham (11 suítes). Bate com o número do `review.md` |
| `pnpm check` | 1512 arquivos, sem erro, nenhuma correção aplicada. Bate com o `review.md` |

Não criei teste. O bloco `caretToRestore` do `documents.test.mjs` já cobre a decisão de seleção (os cinco casos
que o `review.md` descreve), e a fiação no DOM só roda no navegador, então ela foi medida na passada abaixo. O
`pnpm test` da raiz não rodou: o diff fica em `scripts/kickoff`, que nenhum workspace importa.

### Como medi

Servidor do kickoff na 3010 (porta livre) com `KICKOFF_PRODUCT_DIR` apontando para um diretório temporário da
sessão, fora do repo. Sessão isolada do `agent-browser`, viewport 1280×900, digitação com teclas reais
(`keyboard type`, `press Tab`/`Enter`) e cliques com `mouse down`/`mouse up` em coordenadas. Para provar que a
reconstrução aconteceu, marquei o elemento antes da ação (`__marker`) e conferi depois que o elemento focado era
outro. O valor gravado foi lido do rascunho em `localStorage` (`kickoff:draft`) e, no fim, do `kickoff.json`
salvo no diretório temporário.

### Verificar no `/test` (lista da rodada 3 do `review.md`)

| # | Item | Medido | Veredito |
|---|------|--------|----------|
| 1 | Repro: "+ Plano", "Basic" no Nome, Tab, `19` | Depois do Tab o foco fica em `monetization.plans.0.unitAmount`, com `0` no campo. Digitado `19`, o campo mostra `19` e o rascunho grava `{"name":"Basic","unitAmount":1900}`. Num segundo plano, "Pro", Tab e `49.9` deram `4990`, com o elemento do preço trocado pela reconstrução. Num terceiro, "Basic", Tab, `19` e Cmd+S: status "Salvo às 20:57: 5 arquivos" e o `kickoff.json` no disco com `"unitAmount":1900` | ✅ confirmado |
| 2 | Controle: clicar no Nome sem alterar, Tab, `7` | Sem reconstrução (o preço continua o mesmo elemento), o campo fica com `7` e o rascunho com `unitAmount: 700` | ✅ confirmado |
| 3 | Regressão dos cenários 1 a 4 da rodada 2 | Ver a tabela seguinte. Os quatro passam | ✅ confirmado |
| 4 | Tab para um Papel preenchido depois de renomear a entidade deixa o texto selecionado | Derrubado para a entidade, sem defeito. O Papel (`entities.0.role`) é uma textarea, e o Chrome não seleciona o conteúdo de textarea no Tab. Medi o controle e a reconstrução na mesma textarea: sem renomear, o Tab deixou o cursor em 0..0 numa textarea ainda não focada e em 21..21 numa em que eu tinha digitado. Renomeando, deu exatamente o mesmo, 0..0 e 21..21. Digitar "Comprador" depois do Tab gravou `"CompradorQuem compra o servicoX"`, o mesmo que o Tab nativo faria. Na tela, a afirmação vale: a Rota (`screens.0.route`) é input de texto, o Tab nativo seleciona 0..7 e, depois de renomear a tela, a seleção continua 0..7; digitar `/semana` substituiu `/agenda` | ✅ comportamento igual ao Tab nativo; a afirmação sobre a entidade foi derrubada |
| 5 | Enter no meio do nome de uma entidade mantém o cursor | Cursor na posição 3 de "Cliente VIP2", digitado `X` (cursor em 4), Enter. O formulário reconstruiu (elemento novo) e o cursor ficou em 4..4. Digitado `Y`, o valor virou "CliXYente VIP2" | ✅ confirmado |
| 6 | Clique no preço depois de editar o nome seleciona o valor inteiro | Confirmado. Com o preço em `1234`, o controle sem renomear põe o cursor onde o clique cai: clique perto do início e `5` deu `15234`; clique no fim e `5` deu `12345`. Depois de acrescentar uma letra ao nome, o mesmo clique, no início ou no fim, seleciona `1234` inteiro (a seleção aparece destacada no campo) e `5` grava `unitAmount: 500` | 🟢 sugestão, não bloqueia (abaixo) |
| 7 | Clique no meio de "O que libera" depois de editar o nome | Textarea com três linhas. Controle sem renomear: clique no meio da segunda linha deixou o cursor em 33..33. Depois de renomear o plano para "Basic Plus", o mesmo clique deixou o cursor em 33..33 no elemento novo, e `X` entrou em "Relatórios mXensais por cliente". Também arrastei para selecionar (mouse down, move, up) com e sem renomear: a seleção deu 25..48 nos dois casos | ✅ confirmado |

### Regressão dos cenários da rodada 2

| Cenário | Medido | Status |
|---------|--------|--------|
| 1. Foco no preço depois de renomear o plano | Item 1 acima: foco em `monetization.plans.0.unitAmount` | ✅ |
| 2. Renomear e clicar em "O que libera" | Item 7 acima: foco na textarea `monetization.plans.0.includes`, digitação entrou no ponto do clique e foi para o disco (`includes` com as três linhas) | ✅ |
| 3a. Trocar a moeda e apertar Tab | Select focado, `EUR` escolhido com `input` e `change` (como na rodada 2). O select foi reconstruído e continuou focado com `EUR`; o Tab foi para o select de Cobrança (`monetization.plans.0.interval`). O preço passou a `data-currency="EUR"` | ✅ |
| 3b. Marcar "Inglês" e apertar Tab | Checkbox `en` focado e marcado com Espaço. Reconstruído, o foco ficou no `en` marcado; o Tab foi para o `es`. Rascunho com `launchLocales: ["pt-br","en"]` | ✅ |
| 4. Renomear entidade e tela, Tab | Entidade: foco em `entities.0.role`. Tela: foco em `screens.0.route`. Item 4 acima | ✅ |

### 🟢 Sugestão: clique no preço depois de renomear seleciona tudo

Quem renomeia um plano e clica no preço para corrigir um dígito perde o ponto do clique: o valor inteiro fica
selecionado e o primeiro dígito digitado substitui tudo. Medido: `1234` com clique no fim e `5` digitado grava
R$ 5,00, quando sem renomear gravaria R$ 12.345,00.

Não classifiquei como defeito por três motivos medidos ou lidos no código. A seleção aparece destacada no campo
antes de a pessoa digitar. O valor errado aparece no campo e na pré-visualização. E o caminho comum (plano novo,
preço `0`) fica melhor com a seleção, porque substituir o `0` é o que a pessoa quer. O cenário que sai prejudicado
exige renomear e, em seguida, editar um preço já preenchido pelo meio, sem passar por outro campo.

Se quiserem resolver, o `click` traz a posição do ponteiro: dá para guardar que o foco chegou por mouse (um
`pointerdown` anterior ao `change`) e não chamar `select()` nesse caso. Isso cabe ao `/review` decidir.

### Outra observação

O servidor imprime "salva em docs/product/" mesmo com `KICKOFF_PRODUCT_DIR` definido (`server.mjs:296` usa a
constante, não o diretório resolvido). Os arquivos foram para o diretório temporário, como o código manda; só a
mensagem está errada. Fora do diff desta rodada.

### Critérios de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Etapa "Mercado e preço" coleta e salva os campos novos | ✅ | e2e + disco (rodada 1, mais o plano "Basic" salvo nesta rodada) |
| Digitação contínua entre os campos de um plano | ✅ | e2e |
| Preço digitado depois de renomear o plano substitui o valor do campo | ✅ | e2e + disco |
| Cursor e seleção preservados quando o formulário se reconstrói | ✅ | e2e + unit (`caretToRestore`) |
| Clique em "O que libera" depois de renomear põe o cursor no ponto do clique | ✅ | e2e |
| Demais 13 critérios da rodada 1 | ✅ | sem mudança de código que os afete; medidos na rodada 1 |

Placar dos critérios: 18 ✅, 0 ❌, 0 🔒. Placar da lista "Verificar no `/test`": 6 ✅ e 1 🟢 sugestão; o item 4
teve a afirmação derrubada para a textarea, com o comportamento igual ao nativo.

### Fora desta passada

Tema claro e escuro, 390 px e o `impeccable audit` não rodaram de novo: a rodada 3 mexe só na seleção depois da
reconstrução, sem CSS nem markup novo, e esses pontos foram medidos na rodada 1. Os três idiomas não se aplicam,
porque o kickoff é só pt-br.

### Lacunas

| Lacuna | Veredito |
|--------|----------|
| `public/app.js` sem teste automatizado (handoff e review) | Continua aberta para a fiação no DOM. A decisão de seleção tem unitário, e a fiação foi medida aqui |
| `pnpm kickoff:test` fora do CI | Fora de escopo, por decisão da spec |
| Clique no preço depois de renomear (achado 🟢 da revisão) | Medida e registrada como sugestão |

### Ambiente da rodada 3

- Subi o servidor do kickoff na 3010 (estava livre) e matei pelo PID no fim. `lsof -ti tcp:3010` saiu vazio
  depois.
- Sessão `kmf3` do `agent-browser` fechada; `agent-browser session list` responde "No active sessions".
- Não subi app, api, web nem emulador. O emulador de Firestore na 8080 é de outro processo e continuou de pé.
- Screenshots em `test/e2e/` (`r3-01-basic-tab-19.png`, `r3-06-price-click-selected.png`,
  `r3-07-includes-click.png`), descartados pelo `.gitignore`. A prova é o texto acima.

### Estado de dev alterado

Nenhum. O `kickoff.json` e os documentos gerados ficaram no diretório temporário da sessão. `docs/product/` não
existia antes e continua sem existir; `git status --short docs/product` sai vazio. Nenhuma conta criada, nenhum
dado em Firebase.

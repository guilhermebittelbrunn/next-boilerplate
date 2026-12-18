# Revisão: mercado e monetização no kickoff.json

Rodada do `/cycle`. Escopo revisado: `scripts/kickoff/` (schema, validador, `documents.mjs`, `server.mjs`,
`public/app.js` e os três arquivos de teste), `.claude/commands/kickoff.md`, `docs/FORKING.md` e `README.md`.
As mudanças em `specs/` que estão no mesmo working tree são da triagem do backlog e ficaram fora desta revisão.

## Branch

- Atual (rodada 3): `feat/app-layout-single-domain`, reutilizada. O usuário escolheu esta branch para a rodada,
  porque a próxima spec (`kickoff-app-layout-decision`) altera o mesmo `scripts/kickoff/public/app.js`. Ela tem upstream (`origin/feat/app-layout-single-domain`).
- Regex do padrão `<project>/<type>/<title>`: **passou** (`branch OK: feat/app-layout-single-domain`). Sem
  `project`, a forma que a regra aceita para mudança que cruza vários escopos.
- Histórico: as rodadas 1 e 2 foram revisadas na branch `guilhermebittelbrunn/spec-passive-income-systems`, que
  não passava no regex. A pendência de renomeá-la para `feat/passive-income-systems` ficou obsoleta: o código das
  duas rodadas entrou em `main` pela PR #96 (`39ea92bb`) com o nome que tinha.

## Achados

| Sev. | Arquivo:linha | Problema | Ação |
|------|---------------|----------|------|
| 🟡 | `scripts/kickoff/documents.mjs:46` | `currencyDigits` chamava `Intl.NumberFormat` sem proteção. O handoff diz que moeda malformada não quebra a pré-visualização, mas isso só valia para o `formatPrice`. O `priceInput` (`public/app.js:223`) e o ramo `data-money-path` do `handleInput` chamam `currencyDigits` direto, e uma moeda como `"R$"` vinda de arquivo editado à mão derrubava a etapa "Mercado e preço" inteira, sem como corrigir pelo formulário. | Corrigido: `currencyDigits` devolve 2 casas quando o `Intl` lança. O comentário que explicava o `try` do `formatPrice` passou para cá. |
| 🟡 | `scripts/kickoff/documents.mjs:721` | `normalizeKickoff` espalhava `source.monetization` sem conferir os arrays. Com `models` ou `plans` diferente de array num arquivo editado à mão, `buildProductDoc` (`modelsLine`), `buildMarketSection`, `renderMarketForm` e `previewMarket` lançavam no `.map`/`.includes`, e o `GET` devolve o arquivo sem validar. | Corrigido: `models` e `plans` passam por `arrayOr`, como `roles`, `entities` e `screens` já faziam. Um valor que não é array vira `[]` ao abrir; a escolha está nas decisões em aberto. |
| 🟡 | `scripts/kickoff/validate.mjs:70` e `:79` | `checkObject` usava `key in value` e `properties[key]`. Chave herdada do protótipo (`toString`, `constructor`, `hasOwnProperty`) passava por `additionalProperties: false`, porque `properties["toString"]` é a função de `Object.prototype`. Conferido com um `node -e`: `market.toString = "x"` não gerava issue antes e gera `campo desconhecido` agora. | Corrigido: as duas checagens usam `Object.hasOwn`. |
| 🟢 | `scripts/kickoff/public/app.js:267` | O rótulo do campo de palavras-chave interpolava o idioma cru quando ele não está em `LOCALE_LABELS` (só acontece com arquivo editado à mão). | Corrigido: `escapeHtml(locale)`. |
| 🟢 | `scripts/kickoff/public/app.js:1003` | Uma falha de gravação que não é `INVALID_KICKOFF` mantém na tela a lista de issues da tentativa anterior. | Sem correção. Só aparece se uma gravação falhar por validação e a seguinte por outro motivo. |
| 🟢 | `scripts/kickoff/server.mjs:199` | O corpo `null` passa por `parseJson` e grava um kickoff vazio. O comportamento já existia antes do diff e a rota exige mesma origem. | Sem correção, fora do escopo. |
| ✅ | `scripts/kickoff/documents.mjs` (`normalizeKickoff`) | `Math.max` na versão impede o rebaixamento silencioso: um arquivo da versão 3 cai no `const: 2` do schema e é recusado. A migração de `launchLocales` lê só o que veio no arquivo, como o handoff descreve (desvio 2). | |
| ✅ | `scripts/kickoff/server.mjs` | `saveKickoff` valida antes de gravar qualquer arquivo. `INVALID_JSON` e `INVALID_KICKOFF` respondem 400 com `error.code`, e o `--render` sai com código 1 sem gravar. Nenhuma dependência nova. | |
| ✅ | `.claude/commands/kickoff.md`, `docs/FORKING.md`, `README.md` | Sete etapas nos três lugares. O schema é citado como contrato, e `unitAmount` aparece na menor unidade da moeda. | |

Nada bloqueante. A ferramenta roda só em `127.0.0.1` e não toca `apps/*`, `packages/*`, SDK nem i18n, então
a revisão de segurança ficou na fronteira do servidor local: a checagem de mesma origem continua antes da
gravação, e o validador não executa nada vindo do arquivo além das regex do próprio schema.

## Correções aplicadas

- `scripts/kickoff/documents.mjs`: `currencyDigits` com `try/catch` e fallback `DEFAULT_CURRENCY_DIGITS = 2`;
  `monetization.models` e `monetization.plans` normalizados com `arrayOr`.
- `scripts/kickoff/validate.mjs`: `Object.hasOwn` em `required` e em `properties`.
- `scripts/kickoff/public/app.js`: `escapeHtml` no rótulo de idioma desconhecido.

## Raio de impacto

- `KICKOFF_VERSION` passou de 1 para 2. Quem lê o `kickoff.json` é o servidor, o `kickoff:render` e o
  comando `/kickoff`. Arquivo v1 é migrado ao abrir. Ferramenta externa que grave v1 direto em disco passa a
  ter o arquivo migrado no próximo salvamento, e uma que grave v3 é recusada.
- `product.pricing` saiu da etapa Produto. O campo continua no schema e aparece em "Mercado e preço" só
  quando tem texto.
- Nenhum consumidor em `apps/*` ou `packages/*`: `rg kickoff` fora de `scripts/`, `docs/` e `.claude/` não
  encontra uso.

## Verificar no `/test`

1. **Arquivo editado à mão com moeda malformada.** Grave `"currency": "R$"` num plano, abra a etapa "Mercado
   e preço" e confira que o formulário renderiza, que o preço aparece como `4990 R$` na pré-visualização e que
   Salvar mostra `monetization.plans.0.currency` no painel de issues. Isso mede a correção do `currencyDigits`.
2. **`monetization.models` como string.** Grave `"models": "subscription"`, abra o formulário e confira que a
   etapa abre com nenhum modelo marcado em vez de quebrar.
3. **Recusa com o `shasum` intacto** (afirmação do handoff, medida só pelo `/develop`): moeda `XYZ`, Salvar
   duas vezes, `kickoff.json` com o mesmo hash, e `pnpm kickoff:render` com exit 1 e o caminho no stderr.
4. **Idioma padrão travado** (desvio 1): trocar o padrão no select, confirmar que o antigo fica desmarcável e o
   novo travado, e que o campo de palavras-chave do idioma desmarcado some.
5. **Painel de issues some** depois de uma gravação válida (o código zera `saveIssues` em `app.js:1008`).
6. **Moeda de 0 casas**: plano em CLP, input com `step="1"`, digitar 4990 e conferir `unitAmount: 4990` no
   disco. Trocar a moeda de BRL para CLP com preço já digitado reinterpreta o valor (atalho do handoff);
   registrar se isso confunde.
7. **Digitação em lista**: palavras-chave e `includes` com Enter no fim e linha em branco no meio; países com
   `br, pt` virando `["BR","PT"]` no disco.
8. **Fluxo A completo** e o `PRODUCT.md` na aba Revisar e no disco, em tema claro, escuro e 390 px.

## Lacunas de teste

- `public/app.js` sem teste automatizado: **continua aberta**, como no handoff. A etapa nova depende da passada
  do `/test`.
- `pnpm kickoff:test` fora do CI: **fora de escopo**, a spec definiu assim.
- Novas, abertas: nenhum teste cobre `currencyDigits` com moeda malformada, `normalizeKickoff` com
  `monetization.models`/`plans` que não são array, nem o validador recusando chave herdada do protótipo
  (`toString`) num bloco fechado. As três cabem em `documents.test.mjs` e `validate.test.mjs`.

## Decisões em aberto

1. **Nome da branch.** Obsoleta: o código entrou em `main` pela PR #96, e a rodada 3 roda em `feat/app-layout-single-domain`.
2. **`monetization.models`/`plans` que não são array viram `[]` ao abrir.** A alternativa seria manter o valor
   para o validador recusar, mas aí o formulário quebra antes de a pessoa conseguir corrigir. Segui o padrão
   que `roles`, `entities` e `screens` já usavam. Recomendação: manter.
3. **Escopo do commit.** `scripts/kickoff` não é app nem pacote, e os commits anteriores da ferramenta usaram
   `feat:` sem escopo (`02b2fe42`, `4a436254`). Segui esse precedente. `feat(kickoff)` não está na lista de
   projetos da regra.

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm check` | 1388 arquivos, sem erro, nenhuma correção aplicada (depois das correções desta revisão) |
| `node --check scripts/kickoff/public/app.js` | ok |
| Typecheck | não se aplica: `scripts/kickoff` é JavaScript fora dos workspaces |
| Paridade de i18n | não se aplica: o diff não toca `@repo/internationalization` |
| `pnpm kickoff:test` | não rodado aqui, é do `/test`. O handoff mediu 36/36 antes das correções desta revisão, então o número precisa ser remedido |

## Rodada 2: foco perdido depois de renomear um plano

O `/test` reprovou um critério (`test/report.md`, "Foco perdido depois de editar o nome de um plano"): editar o
nome de um plano e passar para Preço ou "O que libera" deixava o foco no `<body>`, e o que a pessoa digitava em
seguida não chegava ao estado (`includes: []`).

**Causa.** `handleChange` reconstrói o formulário no `change` de qualquer `data-path` terminado em `.name` e de
qualquer campo com `data-rerender`. Depois disso, `rerenderKeepingFocus` devolvia o foco só a elementos com
`data-path`. A etapa nova trouxe três tipos de campo com outro atributo (`data-money-path` no preço,
`data-list-path` em "O que libera", palavras-chave e países, `data-choice-path` nos idiomas e modelos), e o foco
deles se perdia em qualquer reconstrução, não só depois do nome do plano. Trocar a moeda (`data-rerender`) e
apertar Tab, ou marcar um idioma e apertar Tab para o próximo, caía no mesmo defeito.

**Correção escolhida.** A raiz é a restauração do foco, então a hipótese (b) do QA. A hipótese (a), não
reconstruir no `change` do nome do plano, resolvia só o caso relatado e deixava a moeda e os idiomas quebrados.

- `scripts/kickoff/public/app.js:1282`: `focusSelector` monta o seletor a partir do atributo que o elemento
  focado tiver (`data-path`, `data-money-path`, `data-list-path` ou `data-choice-path`). Para
  `data-choice-path`, que se repete em todos os checkboxes do grupo, o seletor inclui o `value`.
- `rerenderKeepingFocus` (`app.js:1297`) usa esse seletor. O comportamento para `data-path` não mudou.

**Gates da rodada 2**

| Gate | Resultado |
|------|-----------|
| `node --check scripts/kickoff/public/app.js` | ok |
| `pnpm check` | 1388 arquivos, sem erro |
| `pnpm kickoff:test` | 39 testes, 39 passam (inclui as correções da rodada 1) |

Nada disso exercita o DOM: o `app.js` continua sem teste automatizado, e a correção só se mede no navegador.

**Remedir no `/test`**

1. O repro do relatório: `KICKOFF_PRODUCT_DIR=<tmp> pnpm kickoff`, etapa "Mercado e preço", "+ Plano", digitar
   o nome e apertar Tab. O foco tem de ficar no Preço (`document.activeElement.dataset.moneyPath`).
2. Editar o nome e clicar em "O que libera", digitar "Agenda", salvar: `includes: ["Agenda"]` no disco.
3. Trocar a moeda e apertar Tab: o foco fica no select de Cobrança. Marcar um idioma de lançamento e apertar
   Tab: o foco fica no checkbox seguinte, não no primeiro do grupo.
4. Regressão: renomear uma entidade e uma tela continua devolvendo o foco ao campo seguinte.
5. Ao chegar por Tab ao Preço depois da reconstrução, o texto do campo não fica selecionado como num Tab comum,
   porque o `focus()` é programático. Registrar se isso atrapalha a digitação.

## Plano de commits (rodadas 1 e 2)

Executado na PR #96 (`39ea92bb`), num commit só. Fica aqui como registro.

Antes do primeiro: `git diff --cached --stat` vazio. Os arquivos de `specs/` são outro assunto e vão num
commit `docs(specs)` próprio, fora desta lista.

1. `feat: add market, monetization and validation blocks to kickoff.json v2`
   - `scripts/kickoff/documents.mjs`
   - `scripts/kickoff/__tests__/documents.test.mjs`
2. `feat: validate kickoff.json against a published JSON Schema`
   - `scripts/kickoff/kickoff.schema.json`
   - `scripts/kickoff/validate.mjs`
   - `scripts/kickoff/__tests__/validate.test.mjs`
   - `scripts/kickoff/server.mjs`
   - `scripts/kickoff/__tests__/server.test.mjs`
3. `feat: add market and pricing step to the kickoff form`
   - `scripts/kickoff/public/app.js`
4. `chore(claude): read market and monetization in the kickoff command`
   - `.claude/commands/kickoff.md`
5. `docs: describe the kickoff market step and the kickoff.json schema`
   - `README.md`
   - `docs/FORKING.md`
6. `docs(features): kickoff-market-fields`
   - `docs/features/kickoff-market-fields/`

Título de PR sugerido: `feat: kickoff market and monetization fields with a versioned schema`.


## Rodada 3: preço concatenado com o zero inicial

O `/test` da rodada 2 aprovou os quatro cenários de foco e reprovou um quinto (`test/report.md`, "Preço concatena
com o zero inicial depois de renomear o plano"). Num plano novo, digitar "Basic" no Nome, apertar Tab e digitar
`19` deixava `190` no campo e gravava `unitAmount: 19000` (R$ 190,00).

**Causa.** Num Tab comum o navegador seleciona o conteúdo do campo de destino, e o que a pessoa digita substitui o
valor. O `change` do nome reconstrói o formulário, e o `focus()` que `rerenderKeepingFocus` chama no campo novo
não traz essa seleção: o cursor fica no início, antes do `0`. O mesmo acontecia com o cursor de um campo de texto
reconstruído (Enter no nome de uma entidade, por exemplo), que voltava para o início em vez de ficar onde estava.

**Correção.** Copiar a seleção do campo focado antes da reconstrução e aplicá-la no campo novo.

- `scripts/kickoff/documents.mjs:74`: `caretToRestore(field, cameFromAnotherField)`, função pura. Campo com
  `selectionStart` numérico (input de texto, textarea) devolve `{ start, end, direction }`. O input `number` não
  expõe a seleção (`selectionStart` é `null`), então ele recebe `"all"` quando o foco veio de outro campo, que é o
  que o Tab faz, e `null` quando ele mesmo disparou o `change`. Select, checkbox e foco no `<body>` devolvem
  `null`.
- `scripts/kickoff/public/app.js:1298`: `rerenderKeepingFocus(changed)` recebe o `event.target` do `change`, lê
  `caretToRestore(focused, focused !== changed)` antes de `renderForm()` e, depois do `focus()`, chama `select()`
  ou `setSelectionRange(...)`.

A pessoa que está digitando no próprio campo que disparou a reconstrução (Enter num nome) mantém o cursor onde
estava, porque o ramo de texto copia a posição exata e não seleciona nada. O ramo `"all"` só vale para o input
`number`, e o único que existe é o preço, que não dispara reconstrução. Os cenários 1 a 4 da rodada 2 dependem só
do `focusSelector`, que não mudou.

A helper ficou em `documents.mjs` porque é o módulo que o servidor já entrega ao navegador e que o
`node --test` importa. Pôr um arquivo novo em `public/` exigiria outra entrada em `STATIC_FILES` e não teria
teste.

### Achados

| Sev. | Arquivo:linha | Problema | Ação |
|------|---------------|----------|------|
| 🔴 | `scripts/kickoff/public/app.js:1298` | O foco devolvido depois da reconstrução não restaura a seleção. Nome, Tab e `19` no preço de um plano novo grava R$ 190,00. | Corrigido com `caretToRestore` + `select()`/`setSelectionRange`. |
| 🟡 | `scripts/kickoff/public/app.js:1298` | Campo de texto reconstruído perdia a posição do cursor, que voltava ao início. Já acontecia antes do diff da feature. | Corrigido pela mesma mudança (ramo de texto). |
| 🟢 | `scripts/kickoff/public/app.js:1298` | Clicar no preço logo depois de editar o nome agora seleciona o valor inteiro, em vez de pôr o cursor no ponto do clique. O input `number` não deixa ler onde o clique caiu. | Sem correção. Num campo de preço, substituir o valor é mais seguro que concatenar. Fica para o `/test` medir. |
| ✅ | `scripts/kickoff/public/app.js:1283` | `focusSelector` da rodada 2 sem mudança. | |

### Teste

`scripts/kickoff/__tests__/documents.test.mjs`, bloco `caretToRestore`, cinco casos: número vindo de outro
campo seleciona tudo; número que disparou o `change` fica como está; texto em digitação mantém o cursor; seleção
inteira de um Tab em textarea é copiada; select, checkbox e foco vazio não fazem nada.

Conferi que o teste prende o contrato: com o ramo `"all"` trocado por `return null`, o caso "selects a number
field reached from another field, as Tab does" falha. Com a versão final, passa. A fiação no DOM (`select()`,
`setSelectionRange` e a ordem em relação ao `renderForm()`) continua sem teste automatizado; o `app.js` só roda no
navegador.

### Gates da rodada 3

| Gate | Resultado |
|------|-----------|
| `pnpm kickoff:test` | 44 testes, 44 passam (39 anteriores + 5 novos) |
| `pnpm check` | 1512 arquivos, sem erro, nenhuma correção aplicada |
| `node --check scripts/kickoff/public/app.js` | ok |
| Typecheck, paridade de i18n | não se aplicam: JavaScript fora dos workspaces, sem tocar `@repo/internationalization` |

### 👁 Verificar no `/test`

1. **O repro do relatório**: `KICKOFF_PRODUCT_DIR=<tmp> pnpm kickoff`, etapa "Mercado e preço", "+ Plano",
   digitar "Basic" no Nome, Tab, digitar `19`. O campo tem de mostrar `19` e o rascunho gravar `unitAmount: 1900`.
2. **Controle sem reconstrução**: clicar no Nome sem alterar, Tab, digitar `7`. Continua `7`.
3. **Regressão dos cenários 1 a 4 da rodada 2**: foco no preço, em "O que libera", no select de moeda e no
   checkbox seguinte do idioma, e foco em `entities.0.role`/`screens.0.route` depois de renomear.
4. **Mudança visível no cenário 4**: renomear uma entidade e apertar Tab para um Papel já preenchido agora deixa o
   texto do Papel selecionado, como num Tab comum, e o que se digita substitui o valor. Antes o texto entrava na
   frente do conteúdo. Confirmar que é isso.
5. **Cursor no meio da digitação**: no nome de uma entidade, pôr o cursor no meio do texto e apertar Enter. O
   formulário reconstrói e o cursor tem de ficar no mesmo ponto.
6. **Clique no preço depois de editar o nome**: o valor fica todo selecionado (achado 🟢). Registrar se isso
   atrapalha.
7. **"O que libera" com conteúdo**: editar o nome e clicar no meio do texto de "O que libera". O cursor tem de
   ficar onde o clique caiu, sem selecionar tudo. A reconstrução roda entre o `mousedown` e o `mouseup`, então
   vale medir.

### Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| `public/app.js` sem teste automatizado | Continua aberta para a fiação no DOM. A decisão de seleção agora tem teste unitário (`caretToRestore`). |
| `pnpm kickoff:test` fora do CI | Fora de escopo, por decisão da spec. |

### Decisões em aberto

1. **Escopo do commit.** `scripts/kickoff` não é app, pacote nem tooling de IA, e o histórico da pasta não usa
   escopo (`39ea92bb`, `48c4995c`, `b7f9124a`). Recomendação: `fix:` sem escopo, seguindo esse precedente.
   `fix(claude)` não serve: a pasta é ferramenta de produto, não configuração de agent.

### Plano de commits (rodada 3)

Antes do primeiro: `git diff --cached --stat` vazio. As mudanças de `specs/` que já estão no working tree
(`BACKLOG.md`, `reference/AUDIT.md` e quatro arquivos em `specs/features/`) são da auditoria de 2026-12-17 e não
entram nos commits abaixo, a não ser no que o `/spec --close` mover.

1. `fix: keep the field selection when the kickoff form is rebuilt`
   - `scripts/kickoff/documents.mjs`
   - `scripts/kickoff/public/app.js`
   - `scripts/kickoff/__tests__/documents.test.mjs`
2. `docs(specs): close kickoff-market-fields`, gerado pelo `/spec --close` depois de o `/test` aprovar. Arquivos
   esperados: `specs/features/kickoff-market-fields.md` movido para `docs/features/kickoff-market-fields/spec.md`,
   `specs/BACKLOG.md` e `specs/reference/AUDIT.md`.
3. `docs(features): kickoff-market-fields`
   - `docs/features/kickoff-market-fields/`

Título de PR sugerido: `fix: keep the field selection when the kickoff form is rebuilt`.

Commits realizados: _(preenchido pelo orquestrador)_

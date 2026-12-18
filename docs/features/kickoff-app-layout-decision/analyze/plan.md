# Plano: o kickoff decide e registra o modo de uso do fork antes das specs

> Spec de origem: [`specs/features/kickoff-app-layout-decision.md`](../spec.md)
> (vai para `docs/features/kickoff-app-layout-decision/spec.md` no `/spec --close`). Problema, evidência e corte de
> MVP vêm de lá e não são rediscutidos aqui. Este plano responde como fazer.
>
> Rodada autônoma (`/cycle`), sem perguntas ao usuário. As decisões que a spec não fechou seguiram a escada spec →
> padrão do repo → menor raio de impacto e estão em "Perguntas em aberto", cada uma com a opção adotada e a descartada.
>
> O plano parte do working tree atual da branch `feat/app-layout-single-domain`, que já traz a rodada 3 de
> `kickoff-market-fields` (`caretToRestore`, `rerenderKeepingFocus`) e a auditoria em `specs/`. Nada disso é desfeito.

## 1. Contexto da tarefa

### 1.1 Resumo

O `kickoff.json` passa para a versão 3 com um bloco novo, `appLayout` (`value`, `confirmed`, `confirmedAt`). Um arquivo
da versão 2 (ou 1) abre como `split` não confirmado e é gravado na versão 3 sem perder campo. O formulário ganha, no
começo da etapa "Recursos e regras", a escolha "Como o produto roda", com as duas opções e uma linha de consequência em
cada. O campo de cobrança (`product.mode`) passa a se chamar "Cobrança no produto", com "Ligada" e "Desligada".

`documents.mjs` ganha a regra da recomendação (`recommendAppLayout`), pura e testada, e o `PRODUCT.md` abre com o bloco
"Como o produto roda": modo, validação, recomendação com o motivo, cobrança, endereços, deploys e variáveis. O
`SCREENS.md`, o `DESIGN-PROMPT.md` e o formulário rotulam as telas do usuário como "Área do usuário" no `single`.

O `/kickoff` lê a recomendação desse bloco, pergunta o modo por último no Passo 1, grava a confirmação no
`kickoff.json` e não entra no Passo 4 sem ela. O Passo 3 lista `NEXT_PUBLIC_APP_LAYOUT`, o significado de
`NEXT_PUBLIC_APP_URL` no modo e os deploys. Quem confirma é sempre o `/kickoff`. O servidor do formulário preserva a
confirmação que está no disco quando a gravação não muda o modo, para um formulário aberto antes da confirmação não
apagá-la.

### 1.2 Problema, com evidência no código

- `scripts/kickoff/kickoff.schema.json:21-24` descreve `product.mode` como "Decide navegação, não cobrança". O código diz
  o contrário: `packages/next-config/product-mode.ts:1-12` chama o modo de interruptor da cobrança e manda a navegação
  para `NEXT_PUBLIC_APP_LAYOUT` (`packages/next-config/app-layout.ts:1-21`).
- O formulário apresenta o mesmo campo como "Onde o usuário opera", com "No painel" e "Na landing; painel só do admin"
  (`scripts/kickoff/public/app.js:339-347`). O painel "Monetização" repete o erro na descrição: "O modo da etapa
  Recursos decide a navegação, não a cobrança" (`app.js:292`).
- O `/kickoff` herdou a mesma leitura: a lacuna "modo `simple` com tela no painel do usuário"
  (`.claude/commands/kickoff.md:79`) parte da premissa de que `simple` tira o painel do usuário, o que o código não faz.
- Não existe campo para o modo de uso. `createEmptyKickoff` (`documents.mjs:180-226`) não tem nada parecido, e
  `PANELS` (`documents.mjs:166-170`) só conhece "Painel do usuário".
- O `DESIGN-PROMPT.md` manda desenhar o painel do usuário com "barra lateral recolhível à esquerda"
  (`documents.mjs:655-657`), o que é falso no `single`: lá a área comum usa o cabeçalho de site
  (`apps/app/shared/components/ui/TopNavbar.tsx:184`, `docs/FORKING.md:404-407`).
- O Passo 3 do `/kickoff` lista `NEXT_PUBLIC_PRODUCT_MODE` e não lista `NEXT_PUBLIC_APP_LAYOUT`
  (`kickoff.md:171-175`); o Passo 4 não diz ao `estrategista-produto` em que área cada tela mora (`kickoff.md:184-200`).

### 1.3 Objetivos (o corte de MVP da spec, item a item)

| # | Item do corte | Como este plano entrega |
|---|---------------|-------------------------|
| 1 | Escolha "Como o produto roda" no formulário, duas opções com uma linha cada sobre endereços, deploys e onde ficam as telas | Painel novo no topo de `renderFeaturesForm`, dois rádios com `APP_LAYOUTS[x].label` e `.line` (§10.5) |
| 2 | Campo de cobrança renomeado pelo que faz, sem falar em navegação | Select "Cobrança no produto" com `BILLING_MODES`; descrição do schema corrigida; descrição do painel "Monetização" corrigida (§10.1, §10.5) |
| 3 | `kickoff.json` guarda modo e confirmação numa versão nova; v2 abre como `split` não confirmado | `KICKOFF_VERSION = 3`, bloco `appLayout`, `normalizeAppLayout` em `normalizeKickoff` (§10.2) |
| 4 | `PRODUCT.md` abre com "Como o produto roda" | `buildLayoutSection`, chamado antes de "## Ideia"; a linha "Modo do produto" sai da tabela da ideia (§10.3) |
| 5 | `SCREENS.md` rotula as telas do usuário conforme o modo | `panelLabels(appLayout.value)` em `buildScreensDoc`, `buildDesignPrompt` e no formulário (§10.3, §10.5) |
| 6 | `/kickoff` Passo 1 recomenda um modo com o motivo, recomendação como primeira opção | `recommendAppLayout` em `documents.mjs`, impresso no bloco do `PRODUCT.md`; subseção "Modo de uso" no Passo 1 (§10.7) |
| 7 | Sem modo confirmado não há Passo 4; confirmação gravada não é perguntada de novo, salvo troca no formulário | Item 0 do Passo 4 como bloqueio; `resolveAppLayout` no servidor e no formulário (§10.2, §10.4, §10.7) |
| 8 | Passo 3 lista `NEXT_PUBLIC_APP_LAYOUT`, o significado de `NEXT_PUBLIC_APP_URL` e os deploys | Passo 3 copia as linhas do bloco do `PRODUCT.md` (§10.7) |
| 9 | Passo 4 passa o modo ao `estrategista-produto`; as specs dizem em que área cada tela mora | Linha nova na lista do Passo 4 (§10.7) |
| 10 | Schema, `FORKING.md` §0 e testes cobrem a versão nova, a leitura da v2 e o bloco | §7 e §10.8 |

### 1.4 Fora de escopo

Da spec, sem mudança:

- gravar `.env` com o modo escolhido. O `/kickoff` continua só listando a configuração;
- automatizar a troca de modo de um fork com specs em andamento. Vira um parágrafo de orientação no `FORKING.md` §0;
- fazer o `/deliver` conferir o modo.

Decididos aqui, pelo menor raio:

- confirmar o modo pelo próprio formulário. Só o `/kickoff` confirma, porque é ele que mostra as consequências e a
  recomendação (pergunta 3);
- campo de domínio no `kickoff.json`. O bloco usa `example.com`, como o `FORKING.md` §5, e diz para trocar pelo domínio
  do produto (pergunta 6);
- resolver a desatualização geral do formulário aberto contra edições do `/kickoff` em outros campos (entidades
  inferidas, por exemplo). Só a confirmação do modo ganha proteção, porque é o bloqueio do Passo 4 (§6, riscos);
- traduzir o formulário. Continua ferramenta de dev em português (`public/index.html:2`, `lang="pt-BR"`), fora do
  dicionário dos apps, como já decidido em `kickoff-market-fields`;
- a tabela "O que você vai montar" do `FORKING.md` (`:14-24`), que fala em três hosts e não cobre o `single`. É texto de
  `app-layout-single-domain`, fora deste corte; fica registrado para a próxima auditoria;
- pôr `pnpm kickoff:test` no CI.

### 1.5 Apps impactados

| Camada | Impacto |
|--------|---------|
| `packages/sdk`, `apps/api`, `apps/app`, `apps/web`, `packages/*` | nenhum. Os testes leem dois arquivos de `apps/app` e `packages/next-config` como texto, sem importar (§7) |
| `scripts/kickoff/` | `documents.mjs`, `kickoff.schema.json`, `server.mjs`, `public/app.js`, `public/styles.css`, os três arquivos de `__tests__/` |
| Ferramental | `.claude/commands/kickoff.md`: cabeçalho, Passos 0, 1, 3, 4 e 5 |
| Docs | `docs/FORKING.md` §0 (tabela, contrato, dossiê e o parágrafo novo do modo) |
| Infra/env | nenhuma no core; o fork passa a receber `NEXT_PUBLIC_APP_LAYOUT` na lista de configuração |

### 1.6 Área do painel, modo de produto, assinatura

N/A em runtime: nada roda dentro de `apps/*`. O plano mexe na forma como o kickoff descreve dois interruptores que já
existem: `NEXT_PUBLIC_APP_LAYOUT` (`split`/`single`) e `NEXT_PUBLIC_PRODUCT_MODE` (`subscription`/`simple`).

### 1.7 Genérico × específico

Genérico. O formulário e o comando são do core e servem a qualquer fork. Os valores moram em `docs/product/`, que no
core não existe.

### 1.8 Fontes

Spec; `docs/features/app-layout-single-domain/spec.md`, `single-layout-top-navigation/spec.md` e
`landing-session-awareness/spec.md` (dependências, entregues nesta branch); `docs/FORKING.md:367-456` e `:610-631`;
`docs/PRE-PRODUCTION.md:1092-1131` (item 25); `packages/next-config/app-layout.ts`, `product-mode.ts`;
`apps/app/shared/lib/topNavItems.ts:4-31`; `apps/app/app/[locale]/(authenticated)/(common)/routes.tsx:17-83`;
`TopNavbar.tsx:184`; `docs/features/kickoff-market-fields/` (formato v2, `validate.mjs`, padrão de plano);
`specs/reference/AUDIT.md:1305-1312` (ressalva do `contends_on`). Sem card nem link externo. Nenhuma referência ficou
sem leitura.

## 2. Dados

N/A para Firestore. O documento é o `docs/product/kickoff.json`.

### 2.1 Campos novos

| Caminho | Tipo | Default | Por quê |
|---------|------|---------|---------|
| `appLayout` | objeto fechado (`additionalProperties: false`), obrigatório na v3 | ver abaixo | Bloco próprio, como `validation` (`kickoff.schema.json:223-243`): agrupa escolha e confirmação |
| `appLayout.value` | `"split"` \| `"single"` | `"split"` | Vira `NEXT_PUBLIC_APP_LAYOUT`. O default é o mesmo de `DEFAULT_APP_LAYOUT` (`app-layout.ts:15`) |
| `appLayout.confirmed` | `boolean` | `false` | O campo "a pessoa validou" que a spec pede |
| `appLayout.confirmedAt` | `string`, `^(\d{4}-\d{2}-\d{2})?$` | `""` | Data da validação. Mesmo padrão de `validation.decidedAt` |

Regra que o JSON Schema não expressa, garantida pelo `normalizeKickoff`: confirmação sem data não vale. Se `confirmed`
não for `true` ou `confirmedAt` estiver vazio, o bloco sai com `confirmed: false` e `confirmedAt: ""`. Na dúvida, a
confirmação cai e o `/kickoff` pergunta de novo, que é o lado seguro. `value` fora da lista não é corrigido: o validador
recusa com `appLayout.value`.

`product.mode` não muda de nome nem de valores. Só a descrição no schema e os rótulos no formulário e nos documentos.

### 2.2 Dados existentes

- **v2** (`version: 2`, sem `appLayout`): `normalizeKickoff` preenche `appLayout` com o default (`split`, não
  confirmado) e sobe `version` para 3. Todos os outros blocos passam intactos. O arquivo é gravado na v3 no próximo
  salvamento ou `pnpm kickoff:render` (`server.mjs:302-305` normaliza e regrava).
- **v1** (sem `version`): mesma rota, já coberta pela migração da v2 mais o bloco novo.
- **v4 ou maior**: continua recusado. `normalizeKickoff` preserva o número (`documents.mjs:726-728`) e o schema recusa
  em `version`.
- Um gerador externo que produz v2 continua funcionando: o arquivo dele é migrado ao abrir. Para gerar v3, ele valida
  contra o schema novo, que passa a exigir `appLayout`.

## 3. Contrato `@repo/sdk`

N/A. O contrato é o JSON Schema (§10.1).

## 4. "API": o servidor local do kickoff

### 4.1 Rotas

Nenhuma rota nova. Muda o `POST /api/kickoff` (`server.mjs:193-211`, via `saveKickoff`, `:134-151`):

1. lê o `appLayout` que está no disco (arquivo ausente, JSON quebrado ou fora do formato contam como o default);
2. aplica `resolveAppLayout(incoming.appLayout.value, savedAppLayout)`: mesmo `value` que o disco, fica a confirmação
   do disco; `value` diferente, `confirmed: false` e `confirmedAt: ""`;
3. valida e grava como hoje;
4. responde `{ written, appLayout }`, com o bloco que foi gravado, para o formulário sincronizar o estado.

A regra deixa o disco como autoridade da confirmação. O formulário nunca confirma; ele só escolhe o modo. O
`kickoff:render` passa pelo mesmo `saveKickoff` com o próprio disco como entrada, então a confirmação gravada pelo
`/kickoff` sobrevive.

Por que no servidor: o formulário roda em segundo plano durante o `/kickoff` (`kickoff.md:40-42`), e anexar um design
na etapa Telas chama `save()` com o estado em memória (`app.js:1067`). Sem a regra, a pessoa confirma o modo no
`/kickoff`, volta ao formulário para anexar as telas que o Passo 2 pede e apaga a confirmação sem perceber. O mesmo vale
para um rascunho antigo no `localStorage` (`app.js:1023-1035`).

### 4.2 Validação na borda

Como hoje: `validateAgainstSchema` (`validate.mjs:110`) depois do `normalizeKickoff`. `type: "boolean"` já é suportado
(`validate.mjs:4-20`). Nenhuma palavra-chave nova de JSON Schema.

### 4.3 Erros

Nenhum código novo. `appLayout` inválido sai como `400 INVALID_KICKOFF` com `issues[].path` (`appLayout.value`,
`appLayout.confirmed`, `appLayout.confirmedAt`, `appLayout.<chave desconhecida>`), e o `--render` sai com código 1 e o
mesmo caminho no stderr. Ler o disco para a regra do item 1 nunca derruba o POST: erro de leitura vira o default.

## 5. Front-end (o formulário do kickoff)

Não é `apps/app`. Página estática servida pelo `server.mjs`, renderizada por template string em `public/app.js`, estado
em `state.kickoff`, rascunho em `localStorage`.

### 5.1 Etapa "Recursos e regras"

`STEPS` (`app.js:52-56`): o rótulo fica "Recursos e regras"; o hint passa a "Como o produto roda e o que o core entrega
ligado".

`renderFeaturesForm` (`app.js:331-362`) fica com quatro painéis:

1. **Como o produto roda** (novo, primeiro). Descrição: "Define os endereços, os deploys e onde ficam as telas do
   usuário. O `/kickoff` recomenda um modo e pede a sua validação antes de escrever as specs." Dois rádios no estilo
   `.toggle` (`styles.css:327-344`), `name="app-layout"`, `data-layout-choice`, `data-rerender`:
   - **Landing e painel separados** (`split`): "Dois endereços, site e app.; três deploys, cada um com domínio
     próprio; as telas do usuário ficam num painel com barra lateral."
   - **Tudo num endereço só** (`single`): "Um endereço para site e área do usuário; três deploys, a app sem domínio
     público; as telas do usuário ficam sob um cabeçalho de site."

   Abaixo, uma linha de situação em texto, sem depender de cor: "Validação: a validar no `/kickoff`" ou "Validado em
   2026-12-17 no `/kickoff`". Os textos vêm de `APP_LAYOUTS` em `documents.mjs`, o mesmo objeto que o `PRODUCT.md` usa.
2. **Recursos do core** (era "Modo e recursos do core"). O select vira "Cobrança no produto", com
   `["subscription", "Ligada: planos, checkout e aba de cobrança"]` e `["simple", "Desligada: sem planos, checkout nem
   aba de cobrança"]`, vindos de `BILLING_MODES`. Os toggles dos recursos continuam abaixo.
3. **Papéis** e 4. **Regras de negócio**, sem mudança.

O painel "Monetização" (`app.js:291-295`) troca a descrição para "Como o produto cobra. Os modelos são planejamento; o
interruptor que liga a cobrança fica em Recursos e regras."

### 5.2 Troca de modo

Handler novo em `handleInput` (`app.js:1234`): `target.dataset.layoutChoice !== undefined` →
`state.kickoff.appLayout = resolveAppLayout(target.value, state.savedAppLayout)`. `state.savedAppLayout` é o bloco do
disco: preenchido no `load()` e atualizado com o `appLayout` da resposta do `save()`. Assim, trocar e voltar ao modo
confirmado mostra "Validado em …" de novo, igual ao que o servidor vai gravar.

`FOCUS_ATTRIBUTES` (`app.js:1276`) ganha `layoutChoice: "data-layout-choice"`, e `focusSelector` (`:1283`) qualifica
pelo `value`, como já faz com `choicePath`. Sem isso o `rerenderKeepingFocus` devolveria o foco ao primeiro rádio.

### 5.3 Rótulo das telas

- Etapa Telas, select "Onde" (`app.js:481`): opções de `panelLabels(state.kickoff.appLayout.value)`.
- Galeria (`app.js:856`): mesmo helper.
- Wireframe sem design (`app.js:833-843`): `data-layout="${appLayout.value}"`, e uma regra CSS esconde a `.side` de
  `[data-layout="single"][data-panel="app"]`, como já faz com `web` (`styles.css:518-529`). A pré-visualização para de
  mostrar barra lateral numa tela do usuário em `single`.

### 5.4 Pré-visualização da etapa

`previewFeatures` (`app.js:638-660`) ganha, no topo, o cartão "Como o produto roda": modo escolhido, situação da
validação e "Recomendação do kickoff: <modo>. <motivo>" de `recommendAppLayout(state.kickoff)`. A recomendação fica na
pré-visualização, que é refeita a cada tecla (`handleInput` chama `renderPreview`); assim ela acompanha o recurso de
organizações marcado logo abaixo sem refazer o formulário. O cartão "Variáveis a configurar" troca a linha atual
(`:657`) por `NEXT_PUBLIC_APP_LAYOUT=<valor>`, `APP_ZONE_URL` quando `single`, e `NEXT_PUBLIC_PRODUCT_MODE=<valor>`.

### 5.5 Persistência

- `load()` (`app.js:1023-1035`): guarda `state.savedAppLayout = saved.appLayout`. Com rascunho restaurado, aplica
  `resolveAppLayout(state.kickoff.appLayout.value, saved.appLayout)`, para o rascunho não mostrar uma confirmação que o
  disco não tem nem esconder uma que tem.
- `save()` (`app.js:986-1021`): no sucesso, lê `appLayout` da resposta, grava em `state.kickoff.appLayout` e em
  `state.savedAppLayout` e refaz o formulário se a situação mudou.

### 5.6 CSS

`styles.css:271`: `input[type="checkbox"]` vira `input[type="checkbox"], input[type="radio"]` (sem isso o rádio herda
`width: 100%` de `:248-257`). Mais a regra do wireframe de §5.3. Nenhum token novo; foco visível já é global
(`:275-278`).

### 5.7 Direção visual

Propósito da superfície: operar (formulário interno de dev). Elemento que vence na etapa: a escolha "Como o produto
roda", primeiro painel, com as duas consequências lado a lado. Estados: `split` não confirmado (arquivo novo ou v2),
`single` não confirmado, validado, validado com recomendação diferente da escolha. Sem animação nova: a troca de rádio é
instantânea, como o resto do formulário, e a regra "nada anima em ação de teclado" (`docs/DESIGN.md` §4) fica cumprida
sem trabalho. Nenhum componente novo: `.panel`, `.toggle`, `.preview-card`, `.chip` e `.callout` já existem.

Skills de design: não houve rodada de `brainstorming`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`,
`find-animation-opportunities` nem `pick-ui-library`. O motivo é o mesmo de `kickoff-market-fields`: não há tela nem
componente novo, só um painel a mais num formulário que já tem sistema próprio (`styles.css`). Nenhuma tela entra na
lista de `hallmark`. `ask-sonner` não se aplica: o formulário não usa toast. Sem chave de ThinkUI ou Uizze nesta rodada;
o passo de evidência do gate fica registrado como pulado. O `/test` responde o gate de 6 perguntas de `docs/DESIGN.md`
§5 na etapa "Recursos e regras" e roda `/impeccable audit` nela.

## 6. Autorização e segurança

- O servidor escuta só em `127.0.0.1` e recusa escrita de outra origem (`server.mjs:113-119`). Sem mudança.
- O motivo da recomendação cita nomes de entidades e de telas, texto livre do usuário. No markdown passa por `cell()`
  (`documents.mjs:253-254`), que escapa `|` e quebra de linha; no formulário, por `escapeHtml`.
- Ler o disco no POST usa o mesmo caminho fixo de `kickoffFile` (`server.mjs:33`); nenhum caminho vem da requisição.
- Impersonação: N/A.

Riscos:

- **Formulário desatualizado.** A regra de §4.1 protege só a confirmação. Se o `/kickoff` gravar entidades no
  `kickoff.json` com o formulário aberto, um Salvar posterior continua sobrescrevendo essas entidades. É o comportamento
  de hoje e fica fora do corte.
- **A recomendação erra.** É uma aproximação: conta módulos por entidade e pelo primeiro segmento da rota, e não conhece
  as páginas do core que o fork reaproveita. Por isso ela sai com o motivo e quem decide é a pessoa, como a spec prevê.
- **O limite do cabeçalho muda.** Se `TOP_NAV_INLINE_LEAF_LIMIT` mudar, a recomendação fica errada em silêncio. Um teste
  de sincronia lê o valor no `.ts` e falha (§7).

## 7. Testes

Todos `node --test`, rodando com `pnpm kickoff:test` (`package.json:27`). Fora do `pnpm test` e do CI, como antes.

| Arquivo | Caso | Nível |
|---------|------|-------|
| `__tests__/documents.test.mjs` | v2 real (`version: 2`, com `market`, `monetization`, `validation`, `pricing`, entidades e telas, sem `appLayout`) → `version: 3`, `appLayout` `{ split, false, "" }`, e cada bloco antigo `deepEqual` ao de entrada | unit |
| | o caso v1 existente (`:221-229`) passa a esperar `KICKOFF_VERSION`, não `2`; o `describe` muda para "format migrations" | unit |
| | confirmação sem data cai: `{ value: "single", confirmed: true, confirmedAt: "" }` → `confirmed: false`; `confirmed: "sim"` → `false` e `confirmedAt: ""` | unit |
| | `resolveAppLayout`: mesmo valor mantém a confirmação salva; valor diferente zera; salvo não confirmado com mesmo valor continua não confirmado | unit |
| | `recommendAppLayout`: 3 módulos sem organizações → `single`; 4 módulos → `split`; 2 módulos com `features.organizations` → `split`; duas telas da mesma entidade contam um módulo; tela de admin e tela `/dashboard` não contam; tela sem entidade conta pelo primeiro segmento da rota; sem telas, entidades `owner`/`organization` contam e `admin`/`public` não; motivo cita as telas de admin quando há | unit |
| | `PRODUCT.md`: "## Como o produto roda" aparece antes de "## Ideia"; sem confirmação mostra "a validar" e a recomendação; com confirmação mostra "validado em 2026-12-17"; `single` lista `APP_ZONE_URL` e o domínio único em `NEXT_PUBLIC_APP_URL`; `split` lista `app.example.com`; cobrança "ligada"/"desligada"; não há mais "Modo do produto" | unit |
| | `SCREENS.md`: tela `app` sai como "Área do usuário" em `single` e "Painel do usuário" em `split`; tela `admin` sai como "Painel do admin" nos dois; a linha do modo aparece no topo | unit |
| | `DESIGN-PROMPT.md` em `single` descreve o cabeçalho de site da área do usuário e mantém a barra lateral no admin; em `split`, o texto atual | unit |
| | sincronia: `SINGLE_LAYOUT_MAX_USER_MODULES + 1` é igual ao `TOP_NAV_INLINE_LEAF_LIMIT` lido como texto de `apps/app/shared/lib/topNavItems.ts`, e o segmento da home bate com `COMMON_HOME_SEGMENT` de `packages/next-config/app-layout.ts` | unit; é o que impede a recomendação de divergir do cabeçalho real |
| `__tests__/validate.test.mjs` | `appLayout.value: "both"`, `confirmed: "sim"`, `confirmedAt: "17/12/2026"` e uma chave extra saem cada um com o seu caminho | unit |
| | objeto v3 sem `appLayout` → `appLayout: campo obrigatório` | unit |
| | sincronia: `appLayout.value.enum` igual a `Object.keys(APP_LAYOUTS)`; `product.mode.enum` igual a `Object.keys(BILLING_MODES)` | unit |
| | os casos existentes continuam: `createEmptyKickoff` já traz o bloco, e "versão mais nova" usa `KICKOFF_VERSION + 1` | unit |
| `__tests__/server.test.mjs` | com `kickoff.json` no disco em `single` confirmado (escrito direto, como o `/kickoff` faz), um POST com `single` não confirmado mantém a confirmação no disco e na resposta; um POST com `split` grava não confirmado | processo. A suíte já sobe o servidor (`:46-56`); prova a leitura do disco no POST, que o unitário de `resolveAppLayout` não cobre |
| | `--render` com um v2 em `KICKOFF_PRODUCT_DIR` regrava `version: 3` com `split` não confirmado | processo, mesmo padrão do teste de render existente (`:168-190`); prova o "salvo na versão nova" da spec |

Nada de emulador nem app de pé. Gates: `pnpm kickoff:test` e `pnpm check`.

## 8. O que o `/test` vai percorrer

Sem `apps/*` no diff: nada de três idiomas da app nem comum × admin. O formulário é ferramenta em pt-br.

- Subir com `KICKOFF_PRODUCT_DIR=.context/kickoff pnpm kickoff` (nunca gravar em `docs/product/` do core,
  `kickoff.md:37-39`) e dirigir `http://localhost:3010` com `agent-browser`.
- **Fluxo A, arquivo novo.** Etapa "Recursos e regras": `split` marcado e "a validar". Marcar "Tudo num endereço só"; a
  pré-visualização mostra a recomendação e as variáveis com `APP_ZONE_URL`. Cadastrar três telas `app` de entidades
  diferentes: recomendação `single`. Marcar organizações: recomendação `split`, com o motivo. Na etapa Telas, o select
  "Onde" diz "Área do usuário" e o wireframe não tem barra lateral. Salvar; conferir na aba Revisar e no disco o bloco do
  `PRODUCT.md` antes de "## Ideia" e o rótulo no `SCREENS.md`.
- **Fluxo B, v2.** Copiar uma fixture v2 (com planos, palavras-chave, veredito, entidades e telas) para
  `.context/kickoff/kickoff.json`; abrir: `split` e "a validar"; salvar; `diff` do arquivo mostra só `version: 3` e o
  bloco `appLayout`.
- **Fluxo C, confirmação.** Com o formulário aberto, editar `kickoff.json` à mão como o `/kickoff` faria
  (`single`, `confirmed: true`, data) e rodar `pnpm kickoff:render`: o `PRODUCT.md` diz "validado em". Sem recarregar a
  página, anexar um design numa tela (dispara o Salvar): o disco mantém a confirmação, e o formulário passa a mostrar
  "Validado em …". Trocar para `split` e salvar: a confirmação cai. Voltar para `single` antes de salvar: mostra
  "Validado em …" de novo.
- **Fluxo D, cobrança.** O select diz "Cobrança no produto", com "Ligada"/"Desligada"; o painel "Monetização" não fala
  mais em navegação; o `PRODUCT.md` diz "Cobrança no produto: ligada (`subscription`)".
- **Erro.** `appLayout.value: "both"` no arquivo: `kickoff:render` sai com 1 e cita `appLayout.value`; salvar pelo
  formulário mostra o painel de `issues` com o mesmo caminho.
- **Teclado.** Setas trocam o rádio, o foco fica no rádio marcado depois do re-render, `:focus-visible` aparece.
- **Tema e tamanho.** Claro e escuro (`theme-toggle`) e 390 px (alternância formulário/pré-visualização) na etapa
  "Recursos e regras" e na galeria de telas. Gate de 6 perguntas do `docs/DESIGN.md` e `/impeccable audit` na etapa.
- **`/kickoff`** (prosa de comando, sem sessão interativa no `/test`): conferido por leitura contra §10.7. Marcar 👁:
  bloqueio do Passo 4, recomendação como primeira opção, confirmação gravada não perguntada de novo, Passo 3 com as três
  informações. Se o `analista-qa` quiser exercitar, usa o modo teste do `/kickoff` com `KICKOFF_PRODUCT_DIR`.
- Nada depende de infra externa.

## 9. Critérios de aceite (rascunho para o `/test`)

O `/test` gera a versão final no formato §9.1. Pontos a cobrir: os três sinais de pronto da spec; v2 e v1 abrindo como
`split` não confirmado e gravando v3 sem perder campo; `appLayout` inválido recusado com caminho; confirmação sem data
descartada; confirmação preservada quando o formulário salva com o mesmo modo (inclusive pelo anexo de design e pelo
rascunho restaurado); confirmação desfeita quando o modo muda; recomendação nos limites (3 e 4 módulos, organizações
ligadas, zero telas, só telas de admin); rótulos do `SCREENS.md` e do `DESIGN-PROMPT.md` nos dois modos; cobrança
renomeada sem citar navegação em nenhum lugar (`grep "Decide navegação"` e `grep "Onde o usuário opera"` vazios); duplo
clique em Salvar não duplica nem perde a confirmação; tema claro, escuro e 390 px.

## 10. Blueprint técnico

### 10.1 Contrato: `scripts/kickoff/kickoff.schema.json`

```diff
-  "$id": "urn:next-boilerplate:kickoff:2",
+  "$id": "urn:next-boilerplate:kickoff:3",
-  "required": ["version", "product", "market", "monetization", "validation"],
+  "required": ["version", "product", "market", "monetization", "validation", "appLayout"],
   "version": {
-    "const": 2,
+    "const": 3,
   ...
   "mode": {
     "enum": ["subscription", "simple"],
-    "description": "Vira NEXT_PUBLIC_PRODUCT_MODE. Decide navegação, não cobrança."
+    "description": "Vira NEXT_PUBLIC_PRODUCT_MODE. Liga (subscription) ou desliga (simple) planos, checkout e a aba de cobrança. Não muda navegação nem endereços: isso é appLayout."
   },
   ...
+    "appLayout": {
+      "type": "object",
+      "additionalProperties": false,
+      "required": ["value", "confirmed", "confirmedAt"],
+      "description": "Modo de uso. Arquivo de versão anterior abre como split não confirmado.",
+      "properties": {
+        "value": {
+          "enum": ["split", "single"],
+          "description": "Vira NEXT_PUBLIC_APP_LAYOUT. split: landing e painel em domínios próprios. single: o domínio da landing também serve a área do usuário."
+        },
+        "confirmed": {
+          "type": "boolean",
+          "description": "A pessoa validou o modo no /kickoff. Sem isso o /kickoff não gera as specs. Trocar value desfaz a validação."
+        },
+        "confirmedAt": {
+          "type": "string",
+          "pattern": "^(\\d{4}-\\d{2}-\\d{2})?$",
+          "description": "Data da validação (AAAA-MM-DD); vazia enquanto não validado."
+        }
+      }
+    }
```

O exemplo (`:245-280`) passa a `"version": 3` e ganha
`"appLayout": { "value": "single", "confirmed": true, "confirmedAt": "2026-12-17" }`.

### 10.2 `documents.mjs`: constantes, versão, migração

```js
export const KICKOFF_VERSION = 3;

export const BILLING_MODES = {
    subscription: "ligada: planos, checkout e aba de cobrança",
    simple: "desligada: sem planos, checkout nem aba de cobrança",
};

export const APP_LAYOUTS = {
    split: {
        label: "Landing e painel separados",
        line: "Dois endereços, site e app.; três deploys, cada um com domínio próprio; as telas do usuário ficam num painel com barra lateral.",
        userArea: "Painel do usuário (apps/app)",
        addresses: "`example.com`: landing · `app.example.com`: painel do usuário e admin · `api.example.com`: API",
        deploys: "3 projetos na Vercel (`web`, `app`, `api`), cada um com o seu domínio",
        variables: "`NEXT_PUBLIC_APP_LAYOUT=split` (ou ausente) nos três · `NEXT_PUBLIC_APP_URL=https://app.example.com`, o endereço do painel · `SESSION_COOKIE_DOMAIN=example.com` · `CORS_ORIGIN` com os dois endereços",
        guide: "`docs/FORKING.md` §5, \"Domínios e topologia\"",
    },
    single: {
        label: "Tudo num endereço só",
        line: "Um endereço para site e área do usuário; três deploys, a app sem domínio público; as telas do usuário ficam sob um cabeçalho de site.",
        userArea: "Área do usuário (apps/app)",
        addresses: "`example.com`: landing, área do usuário e admin (`/admin`) · `api.example.com`: API",
        deploys: "3 projetos na Vercel; o domínio público só no da `web`; o da `app` sem domínio público e sem Deployment Protection na produção",
        variables: "`NEXT_PUBLIC_APP_LAYOUT=single` nos três · `APP_ZONE_URL` na `web`, com a URL de produção do projeto da `app` · `NEXT_PUBLIC_APP_URL=https://example.com`, o domínio único, na `api` e na `app` · `CORS_ORIGIN=https://example.com`",
        guide: "`docs/FORKING.md` §5, \"Um domínio só\", e `docs/PRE-PRODUCTION.md`, item 25",
    },
};

export const panelLabels = (layout) => ({
    ...PANELS,
    app: (APP_LAYOUTS[layout] ?? APP_LAYOUTS.split).userArea,
});

// O cabeçalho do modo single mostra quatro links contando o Início (TOP_NAV_INLINE_LEAF_LIMIT);
// a partir daí, os excedentes vão para o menu "Mais".
export const SINGLE_LAYOUT_MAX_USER_MODULES = 3;
const HOME_SEGMENT = "dashboard";
```

O comentário acima é a exceção §2.1 de `code-comments.md` (restrição de outra parte do sistema, autocontida). Se o
`desenvolvedor` preferir, o nome da constante mais o teste de sincronia bastam, e o comentário sai.

`createEmptyKickoff` ganha `appLayout: { value: "split", confirmed: false, confirmedAt: "" }`.

```js
const normalizeAppLayout = (source, empty) => {
    const appLayout = { ...empty, ...source };
    const confirmed = appLayout.confirmed === true && appLayout.confirmedAt !== "";
    return { ...appLayout, confirmed, confirmedAt: confirmed ? appLayout.confirmedAt : "" };
};

export const resolveAppLayout = (value, saved) =>
    value === saved.value ? saved : { value, confirmed: false, confirmedAt: "" };

// em normalizeKickoff, ao lado de validation:
appLayout: normalizeAppLayout(source.appLayout, empty.appLayout),
```

`PANELS` continua exportado e com os mesmos três valores; quem precisa do rótulo dependente do modo chama
`panelLabels`.

Recomendação:

```js
const firstSegment = (route) => slugify(String(route ?? "").split("/").find(Boolean) ?? "");

export const userModules = ({ screens, entities }) => {
    const modules = new Map();
    for (const screen of screens.filter((item) => item.panel === "app")) {
        const entity = entities.find((item) => item.id === screen.entityId);
        const key = entity ? entity.id : firstSegment(screen.route);
        if (key && key !== HOME_SEGMENT) {
            modules.set(key, text(entity?.name ?? screen.name, key));
        }
    }
    for (const entity of entities) {
        const userData = entity.access === "owner" || entity.access === "organization";
        const hasScreen = screens.some((screen) => screen.entityId === entity.id);
        if (userData && !hasScreen) {
            modules.set(entity.id, text(entity.name, entity.id));
        }
    }
    return [...modules.values()];
};

export const recommendAppLayout = (kickoff) => {
    const modules = userModules(kickoff);
    const organizations = Boolean(kickoff.features.organizations);
    const adminScreens = kickoff.screens.filter((screen) => screen.panel === "admin").length;
    const value = !organizations && modules.length <= SINGLE_LAYOUT_MAX_USER_MODULES ? "single" : "split";
    return { value, modules, organizations, adminScreens, reason: layoutReason(...) };
};
```

Motivos (`layoutReason`), em uma frase cada, com a lista de módulos entre parênteses quando houver:

- `single`: "N módulo(s) na área do usuário (A, B), sem organizações: com o Início, todos cabem no cabeçalho de site."
- `split` por organizações: "Organizações ligadas: a Equipe ocupa uma vaga do cabeçalho e o produto tende a crescer;
  a barra lateral do split mostra tudo."
- `split` por módulos: "N módulos na área do usuário (A, B, C, D): no single, a partir do quarto, iriam para o menu
  "Mais"; a barra lateral do split mostra todos."
- Sufixo quando há telas de admin: "As K telas do admin ficam no /admin, com barra lateral, nos dois modos."

O "quarto" sai de `SINGLE_LAYOUT_MAX_USER_MODULES + 1` por extenso num mapa pequeno, ou como número ("a partir do
4º"); escolha do `desenvolvedor`, coberta pelo teste.

### 10.3 `documents.mjs`: documentos

`buildLayoutSection(kickoff)`, chamada em `buildProductDoc` entre o `header` e "## Ideia":

```markdown
## Como o produto roda

| | |
|---|---|
| Modo de uso | Tudo num endereço só (`single`) |
| Validação | _a validar_ no `/kickoff` |
| Recomendação do kickoff | `single`. 2 módulos na área do usuário (Agendamentos, Clientes), sem organizações: com o Início, todos cabem no cabeçalho de site. |
| Cobrança no produto | ligada: planos, checkout e aba de cobrança (`NEXT_PUBLIC_PRODUCT_MODE=subscription`) |
| Endereços previstos | `example.com`: landing, área do usuário e admin (`/admin`) · `api.example.com`: API |
| Deploys | 3 projetos na Vercel; o domínio público só no da `web`; o da `app` sem domínio público e sem Deployment Protection na produção |
| Variáveis | `NEXT_PUBLIC_APP_LAYOUT=single` nos três · `APP_ZONE_URL` na `web` … · `NEXT_PUBLIC_PRODUCT_MODE=subscription` nos três |

Troque `example.com` pelo domínio do produto. Passo a passo: `docs/FORKING.md` §5, "Um domínio só", e
`docs/PRE-PRODUCTION.md`, item 25.
```

Com validação: `| Validação | validado em 2026-12-17 |`. A linha "Recomendação do kickoff" aparece sempre; o `/kickoff`
usa a diferença entre ela e o modo validado para avisar (§10.7). Na tabela da ideia (`documents.mjs:363`), a linha
"Modo do produto" sai. A linha "Cobrança" da ideia (modelos) fica como está.

`buildScreensDoc` (`:565-595`): `const labels = panelLabels(kickoff.appLayout.value)` no lugar de `PANELS`, nas linhas da
tabela e nas seções; e uma linha logo depois do `header`:

```markdown
Modo de uso: tudo num endereço só (`single`), a validar. As telas do usuário ficam na Área do usuário, sob um
cabeçalho de site; as do admin ficam no `/admin`, com barra lateral, nos dois modos.
```

`buildDesignPrompt` (`:604-692`): `panelLabels` na lista de telas (`:621`), e a linha "Painel (app e admin): barra
lateral…" (`:655-657`) depende do modo. Em `split`, fica como está. Em `single`:

```text
- Área do usuário: cabeçalho de site no lugar da barra lateral, com a marca, até quatro links (o Início
  incluído; o resto num menu "Mais"), Configurações como menu, idioma, tema e menu do avatar. O admin (/admin)
  mantém a barra lateral recolhível e o cabeçalho com breadcrumb. O conteúdo começa com o breadcrumb e o
  título da página.
```

O `desenvolvedor` confere o texto contra `TopNavbar.tsx` antes de fechar; se algum item não estiver na barra, ele sai do
texto.

### 10.4 `server.mjs`

```js
const readSavedAppLayout = async () => {
    try {
        return normalizeKickoff(JSON.parse(await readFile(kickoffFile, "utf8"))).appLayout;
    } catch {
        return createEmptyKickoff().appLayout;
    }
};

const saveKickoff = async (input) => {
    const normalized = normalizeKickoff(input);
    const kickoff = {
        ...normalized,
        appLayout: resolveAppLayout(normalized.appLayout.value, await readSavedAppLayout()),
    };
    // validação e gravação como hoje
    return { written: [...], appLayout: kickoff.appLayout };
};
```

`writeKickoff` responde `send(response, STATUS.ok, await saveKickoff(body))`, e `renderFromDisk` (`:302-305`) lê
`.written`. O teste existente "writes kickoff.json and the documents" não olha o corpo, então não quebra.

Ordem: o `resolveAppLayout` roda antes da validação. Um `value` inválido não bate com o disco, sai não confirmado e é
recusado pelo schema. Nada é gravado.

### 10.5 `public/app.js` e `styles.css`

- Import de `APP_LAYOUTS`, `BILLING_MODES`, `panelLabels`, `recommendAppLayout`, `resolveAppLayout`.
- `state.savedAppLayout: createEmptyKickoff().appLayout`.
- `layoutChoice()` (novo helper de render) com os dois `.toggle` de rádio, `data-layout-choice`, `data-rerender`,
  `checked` no valor atual, e a linha de situação.
- `renderFeaturesForm`: painel "Como o produto roda" + painel "Recursos do core" com o select de `BILLING_MODES`.
- `renderMarketForm`: descrição do painel "Monetização" (§5.1).
- `renderScreen` (`:481`), `previewScreens` (`:856`), `screenFrame` (`:833-843`): §5.3.
- `previewFeatures`: cartão "Como o produto roda" e variáveis (§5.4).
- `handleInput`, `FOCUS_ATTRIBUTES`, `focusSelector`: §5.2.
- `load`, `save`: §5.5.
- `styles.css`: rádio com `width: auto` e a regra do wireframe.

### 10.6 Testes

Conforme §7. Fixture v2 nova em `documents.test.mjs` (`v2Kickoff()`), construída a partir de `marketKickoff()` com
`version: 2` e sem `appLayout`. A leitura dos `.ts` no teste de sincronia usa `readFile` e regex
(`/TOP_NAV_INLINE_LEAF_LIMIT = (\d+)/`, `/COMMON_HOME_SEGMENT = "([a-z-]+)"/`), como o `validate.test.mjs` já lê o
schema do disco.

### 10.7 `.claude/commands/kickoff.md`

Cada passo, o que muda:

- **Frontmatter `description`:** acrescenta "valida o modo de uso (`split` ou `single`)" antes de "gera as specs".
- **Cabeçalho (`:14-27`):** a etapa "Recursos e regras" pergunta como o produto roda. Contrato na "versão 3"; arquivos
  das versões 1 e 2 migram ao abrir, e o da 2 entra como `split` não confirmado.
- **Passo 0.3 (`:43-44`):** "Com `--specs`, pule para o Passo 4" passa a "Com `--specs`, faça antes a subseção Modo de
  uso do Passo 1 se `appLayout.confirmed` for `false`, e então siga para o Passo 4."
- **Passo 1, lista de lacunas (`:79`):** sai "modo `simple` com tela no painel do usuário" (premissa errada: `simple`
  só desliga a cobrança). Entra, em recursos: "`product.mode` `simple` com algum modelo pago em
  `monetization.models`" (cobrança desligada e modelo pago ao mesmo tempo).
- **Passo 1, parágrafo do dossiê (`:82-85`):** o modo de uso entra na lista do que continua sendo pergunta, com ou sem
  dossiê.
- **Passo 1, subseção nova "### Modo de uso"**, depois de "Completar o domínio" e antes de "Gravar":
  1. Faça esta pergunta por último no Passo 1, depois de gravar as outras respostas e rodar `pnpm kickoff:render`: a
     contagem de módulos depende das telas, das entidades e do recurso de organizações.
  2. Leia o bloco "Como o produto roda" do `docs/product/PRODUCT.md`. A linha "Recomendação do kickoff" é a regra de
     `recommendAppLayout` (`scripts/kickoff/documents.mjs`): até três módulos na área do usuário e organizações
     desligadas recomenda `single`; o resto, `split`. Não recalcule à mão.
  3. Com `appLayout.confirmed` igual a `true`, não pergunte. Liste "modo de uso: `<valor>`, validado em
     `<confirmedAt>`". Se a recomendação atual for outra, diga isso numa linha com o motivo, sem perguntar.
  4. Sem confirmação, `AskUserQuestion` com duas opções: a recomendada primeiro, com "(recomendado)" e o motivo; a
     outra depois. A descrição de cada opção traz as linhas Endereços, Deploys e onde ficam as telas do usuário do
     `APP_LAYOUTS` correspondente (estão no bloco do `PRODUCT.md` quando o modo é o atual; para o outro, leia o objeto
     em `documents.mjs`).
  5. Com a resposta, grave no `kickoff.json` `appLayout = { "value": "<escolha>", "confirmed": true, "confirmedAt":
     "<date +%F>" }` e rode `pnpm kickoff:render`. Confira que o `PRODUCT.md` diz "validado em".
  6. Se a pessoa não escolher (dispensar a pergunta ou pedir para decidir depois), não grave nada e siga; o Passo 4
     para no item 0.
- **Passo 3 (`:169-175`):** troque `NEXT_PUBLIC_PRODUCT_MODE` por: "`NEXT_PUBLIC_PRODUCT_MODE` (cobrança ligada com
  `subscription`, desligada com `simple`) e, do bloco "Como o produto roda" do `PRODUCT.md`, `NEXT_PUBLIC_APP_LAYOUT`
  com o valor escolhido, o significado de `NEXT_PUBLIC_APP_URL` naquele modo (no `split`, o endereço do painel; no
  `single`, o domínio único, na `api` e na `app`) e os projetos de deploy. No `single`, aponte o
  `docs/PRE-PRODUCTION.md` item 25."
- **Passo 4, item 0 novo, antes do item de specs existentes (que passa a 1):** "Sem `appLayout.confirmed` igual a
  `true` no `kickoff.json`, pare aqui e diga: o modo de uso ainda não foi validado; as specs dependem dele (onde cada
  tela mora, quantos domínios, quais variáveis). Para validar, rode `/kickoff` e responda a pergunta do modo, ou
  `/kickoff --specs`, que faz a pergunta antes de seguir."
- **Passo 4, lista do que vai ao `estrategista-produto`:** linha nova: "o modo de uso validado (`appLayout.value`) e a
  regra de onde cada tela mora: tela `app` no Painel do usuário (barra lateral) em `split` ou na Área do usuário
  (cabeçalho de site, início em `/{locale}/dashboard`) em `single`; tela `admin` no `/admin` nos dois; tela `web` na
  landing. Cada spec diz a área de cada tela. Segmento de rota novo na área do usuário entra em
  `APP_ZONE_LOCALE_SEGMENTS` (`packages/next-config/app-layout.ts`), nos dois modos (`docs/FORKING.md` §5, "Rota nova no
  painel")."
- **Passo 5 (`:210-213`):** "a lista de configuração do Passo 3" passa a "o modo de uso validado e a lista de
  configuração do Passo 3".

### 10.8 `docs/FORKING.md` §0

- Tabela de arquivos (`:59-66`): a linha do `PRODUCT.md` começa por "Como o produto roda (modo de uso, cobrança,
  endereços, deploys, variáveis e validação)"; a do `SCREENS.md` troca "painel" por "área (Painel do usuário no `split`,
  Área do usuário no `single`)".
- Contrato (`:68-72`): "versão atual 3. Arquivos das versões 1 e 2 são migrados ao abrir e gravados na versão atual sem
  perder campo; o da versão 2 entra como `split` não confirmado."
- Dossiê (`:92`): `(v2)` → `(v3)`.
- Parágrafo novo, depois do que descreve o `/kickoff` (`:74-77`):

  > **Modo de uso.** A etapa Recursos e regras pergunta como o produto roda: landing e painel separados (`split`) ou
  > tudo num endereço só (`single`, ver §5). O `/kickoff` recomenda um modo com o motivo (até três módulos na área do
  > usuário e sem organizações, `single`; acima disso, `split`), pede a sua validação e só depois gera as specs. A
  > validação fica no `kickoff.json` e não é perguntada de novo; trocar o modo no formulário a desfaz. Com specs já
  > escritas, trocar o modo não as reescreve: revise à mão a área de cada tela nas specs, os segmentos de rota e a
  > lista de variáveis do Passo 3.

- Checklist resumido (`:31-32`): "da ideia às telas e às specs do MVP" passa a "da ideia ao modo de uso, às telas e às
  specs do MVP".

### 10.9 Spec e backlog

- `specs/features/kickoff-app-layout-decision.md`: `status: in-progress`, `feature: kickoff-app-layout-decision`,
  `updated: 2026-12-17`, linhas "Status" e "Próximo passo" do Resumo, e `contends_on` acrescido de
  `.claude/commands/kickoff.md` e `docs/FORKING.md` (resolve a ressalva de `specs/reference/AUDIT.md:1310-1312`; ver
  pergunta 9). Feito nesta etapa.
- O `CHANGELOG.md` ganha a linha da feature no `/spec --close`, como as anteriores (`CHANGELOG.md:40-43`).

### 10.10 Ordem de implementação e commits

Sem SDK, API, app nem i18n. Ordem por dependência dentro de `scripts/kickoff/`:

1. `feat(kickoff)`: formato v3. Schema, `KICKOFF_VERSION`, `APP_LAYOUTS`, `BILLING_MODES`, `createEmptyKickoff`,
   `normalizeAppLayout`, `resolveAppLayout`, regra no `server.mjs`, testes de migração, validação e servidor.
2. `feat(kickoff)`: recomendação e documentos. `recommendAppLayout`, `buildLayoutSection`, `panelLabels`,
   `buildScreensDoc`, `buildDesignPrompt`, testes de documentos e de sincronia.
3. `feat(kickoff)`: formulário. `public/app.js` e `public/styles.css`.
4. `docs(claude)`: `.claude/commands/kickoff.md`.
5. `docs`: `docs/FORKING.md`.
6. `docs(features)`: `docs/features/kickoff-app-layout-decision/` e a spec, por último.

Os commits pendentes de `kickoff-market-fields` (rodada 3) vêm antes e não se misturam com estes: os dois mexem em
`documents.mjs`, `app.js` e `documents.test.mjs`, então o `revisor-codigo` separa por hunk (`git add -p`) ou commita a
rodada 3 primeiro. O escopo `kickoff` segue a proposta da spec anterior; quem fecha o nome é o `revisor-codigo`.

### 10.11 Env e config

Nenhuma variável nova no core. Nenhuma dependência nova. O fork passa a receber, na lista do Passo 3,
`NEXT_PUBLIC_APP_LAYOUT` (e `APP_ZONE_URL` no `single`), que já existem desde `app-layout-single-domain`.

## Pré-requisitos manuais de infra

Nenhum para entregar esta feature: é ferramental local, sem serviço externo. O que o fork configura depois de escolher
o modo (`NEXT_PUBLIC_APP_LAYOUT`, `APP_ZONE_URL`, Deployment Protection, domínio) já está em `docs/FORKING.md` §5 e no
item 25 do `docs/PRE-PRODUCTION.md`, e o plano só aponta para lá. Nada novo vai para o `PRE-PRODUCTION.md`.

## Perguntas em aberto

Todas decididas nesta rodada pela escada do `/cycle`. Ficam registradas para revisão.

1. **Onde guardar o modo e a confirmação?**
   Opções: (a) bloco novo `appLayout: { value, confirmed, confirmedAt }`; (b) `product.layout` ao lado de
   `product.mode`, com a confirmação solta; (c) guardar o valor confirmado (`confirmedValue`) e derivar o "confirmado".
   Adotada: (a). É o formato que a spec descreve (um campo que diz se validou e a data) e segue o bloco `validation`.
   (c) dispensaria a regra do servidor para "trocar e voltar", mas troca o campo booleano que a spec pede por um
   derivado.

2. **Regra da recomendação.**
   Opções: (a) a da spec, literal: `single` com até três módulos e organizações desligadas; (b) a conta do cabeçalho:
   módulos mais a Equipe até três.
   Adotada: (a), por ser a recomendação da spec. Com organizações ligadas, (b) ainda aceitaria dois módulos em
   `single`; a spec prefere `split` para produto B2B. O número fica numa constante com teste de sincronia contra
   `TOP_NAV_INLINE_LEAF_LIMIT`.

3. **Quem confirma?**
   Opções: (a) só o `/kickoff`; (b) também um botão no formulário.
   Adotada: (a). A spec põe a recomendação, as consequências e a pergunta no `/kickoff`. Um botão no formulário criaria
   um segundo caminho de confirmação sem a recomendação explicada.

4. **Como não perder a confirmação quando o formulário aberto salva?**
   Opções: (a) o servidor mantém a confirmação do disco quando o modo não mudou; (b) o formulário recarrega o arquivo
   antes de salvar; (c) aceitar a perda e deixar o `/kickoff` perguntar de novo.
   Adotada: (a). O fluxo normal produz o problema: o `/kickoff` sobe o formulário em segundo plano e o Passo 2 manda
   anexar designs nele, o que salva o estado em memória. (b) sobrescreveria edições locais não salvas; (c) contraria
   "uma confirmação gravada não é perguntada de novo".

5. **Onde fica o campo de cobrança?**
   Opções: (a) na etapa Recursos e regras, renomeado; (b) no painel Monetização, ao lado dos modelos.
   Adotada: (a), menor raio: o item do corte pede só o nome. (b) ficaria mais perto dos modelos e continua possível
   depois.

6. **Endereços no `PRODUCT.md`.**
   Opções: (a) `example.com` com a instrução de trocar; (b) campo de domínio novo no `kickoff.json`; (c) inventar a
   partir do nome do produto.
   Adotada: (a). (b) aumenta o formato sem estar no corte; (c) inventa um domínio que pode nem estar livre.

7. **`DESIGN-PROMPT.md` e o wireframe do formulário.**
   Opções: (a) os dois acompanham o modo; (b) só o `SCREENS.md`, como o corte lista.
   Adotada: (a). Os dois usam os mesmos rótulos que o `SCREENS.md`, e o prompt em `single` mandaria desenhar uma barra
   lateral que não existe na área do usuário. Custo: um texto condicional e uma regra CSS.

8. **A lacuna "modo `simple` com tela no painel do usuário" do Passo 1.**
   Opções: (a) remover e trocar por "cobrança desligada com modelo pago"; (b) manter.
   Adotada: (a). A premissa é falsa desde `app-layout-single-domain` (`product-mode.ts:7-8`). A troca mantém um aviso
   útil sobre o mesmo campo.

9. **`contends_on` da spec.**
   Opções: (a) acrescentar `.claude/commands/kickoff.md` e `docs/FORKING.md` agora, junto da mudança de status; (b)
   deixar para o `/spec --close`.
   Adotada: (a). A auditoria apontou a falta (`AUDIT.md:1310-1312`), o `docs/FORKING.md` é o mesmo arquivo que
   `firebase-rules-deploy-ci` e `firestore-data-migrations` declaram, e o algoritmo de lotes lê esse campo enquanto a
   spec estiver viva.

10. **Escopo do commit (`kickoff` não é app nem pacote).**
    Adotada: `feat(kickoff)`, como em `kickoff-market-fields`; a decisão é do `revisor-codigo`.

Sem discordância com o corte de MVP da spec.

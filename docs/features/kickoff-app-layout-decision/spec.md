---
id: kickoff-app-layout-decision
title: Kickoff decide e registra o modo de uso do fork antes das specs
status: done
value: alto
effort: M
audience: dx
area: [scripts/kickoff, .claude/commands, docs]
mode: ambos
depends_on: [app-layout-single-domain]
contends_on: [scripts/kickoff/documents.mjs, scripts/kickoff/public/app.js, scripts/kickoff/kickoff.schema.json, .claude/commands/kickoff.md, docs/FORKING.md]
feature: kickoff-app-layout-decision
updated: 2026-12-17
---

# Kickoff decide e registra o modo de uso do fork antes das specs

> **Resumo**
> - **O quê:** o fluxo de criação de um fork (`pnpm kickoff` + `/kickoff`) passa a definir o modo de uso, duas
>   aplicações (`split`) ou domínio único (`single`), e a cobrança. O `/kickoff` recomenda um modo a partir do que o
>   produto descreve, mostra as consequências e só gera as specs do MVP depois que a pessoa confirma.
> - **Por quê:** o modo muda onde cada tela mora, quais deploys existem e quais variáveis configurar. Descobrir isso
>   depois de as specs estarem escritas obriga a refazê-las. Hoje o formulário chama de "onde o usuário opera" um campo
>   que só liga ou desliga a cobrança.
> - **Status:** `done` · valor alto · esforço M · dx. Entregue em 2026-12-17 na branch `feat/app-layout-single-domain`,
>   aguardando merge. Conferência no fim deste arquivo.
> - **Próximo passo:** nenhum nesta spec. O `/spec --sync` depois do merge confirma a PR e o CI.

## Problema

Um fork nasce do kickoff: o formulário descreve produto, domínio e telas, e o `/kickoff` transforma isso em specs. A
decisão entre landing e painel separados ou tudo num domínio só não aparece em nenhum momento desse fluxo, e é ela que
define se as telas do usuário vão para um painel com barra lateral ou para uma área com cabeçalho de site, se o fork
configura um domínio ou dois e quais variáveis entram no `.env`. Sem um ponto explícito de validação, o modo fica
implícito nas specs, e a pessoa só percebe na hora de construir. O campo que existe hoje (`product.mode`) promete
decidir a navegação e na prática só controla a cobrança.

## O que já existe no repo

- `scripts/kickoff/kickoff.schema.json:21-24`: `product.mode` (`subscription` | `simple`), descrito como "Decide
  navegação, não cobrança". O código diz o contrário: `packages/next-config/product-mode.ts:1-12` chama o modo de
  interruptor da cobrança e manda a navegação para `NEXT_PUBLIC_APP_LAYOUT` (`packages/next-config/app-layout.ts:13-25`),
  desde [`app-layout-single-domain`](../app-layout-single-domain/spec.md). A descrição do schema é o que
  o segundo item do corte corrige.
- `docs/FORKING.md` §5, "Um domínio só" (`:397-456`), e `docs/PRE-PRODUCTION.md` §25 (`:1092-1131`): o passo a passo e a
  lista de infra do `single`. São os destinos para onde o Passo 3 aponta.
- `scripts/kickoff/public/app.js:339-347`: o formulário apresenta o campo como "Onde o usuário opera", com as opções
  "No painel" e "Na landing; painel só do admin". A pré-visualização imprime `NEXT_PUBLIC_PRODUCT_MODE` na lista de
  variáveis a configurar (`:656`).
- `scripts/kickoff/documents.mjs:4` (`KICKOFF_VERSION = 2`), `:175` (default `subscription`) e `:350` (linha "Modo do
  produto" no `PRODUCT.md`).
- `scripts/kickoff/documents.mjs:153-157`: `PANELS` rotula cada tela como Landing, Painel do usuário ou Painel do admin.
  Não existe rótulo para a área do usuário no domínio único.
- `.claude/commands/kickoff.md`, Passo 1 (`:66-80`): a lista de lacunas já confere "modo `simple` com tela no painel do
  usuário", mas não pergunta o modo. Passo 3 (`:169-175`): lista as variáveis do fork, sem a flag nova. Passo 4: aciona
  o `estrategista-produto` para escrever as specs, sem dizer em que arranjo as telas vivem.
- `docs/FORKING.md` §0 e `:68-69`: descreve o kickoff e o contrato do `kickoff.json` (versão 2).
- A diferença entre os modos na área do usuário já está no código, desde
  [`single-layout-top-navigation`](../single-layout-top-navigation/spec.md): no `single`, a área comum
  troca a barra lateral por um cabeçalho de site (`apps/app/shared/components/ui/TopNavbar.tsx`) que mostra até quatro
  links contando o Início (`TOP_NAV_INLINE_LEAF_LIMIT`, `apps/app/shared/lib/topNavItems.ts:4`); do quinto em diante,
  os links vão para um menu "Mais". O item Equipe ocupa uma dessas vagas quando organizações estão ligadas
  (`isOrganizationMembersEnabled()`, `(common)/routes.tsx:39`). O `docs/FORKING.md:404-407` já diz que um fork com
  muitas telas na área comum pode preferir o `split`. É o critério concreto para a recomendação do Passo 1.
- **Lacuna:** o fluxo não pergunta o modo de uso, não grava a confirmação e não condiciona as specs a ela.

## Evidência de mercado

- Ferramenta própria do repositório, sem comparação externa. A justificativa é interna: o modo de uso entra no core
  com [`app-layout-single-domain`](../app-layout-single-domain/spec.md), e o usuário pediu em 2026-12-17 que a escolha seja
  validada por ele antes de construir cada fork.

## Proposta — corte de MVP

- [x] O formulário do `pnpm kickoff` tem a escolha "Como o produto roda", com duas opções: "Landing e painel
      separados" (`split`) e "Tudo num endereço só" (`single`). Cada opção mostra, em uma linha, o que muda: endereços,
      deploys e onde ficam as telas do usuário.
- [x] O campo de cobrança passa a se chamar pelo que faz (cobrança ligada ou desligada) e deixa de falar em navegação.
- [x] O `kickoff.json` guarda o modo de uso e a confirmação (data e um campo que diz se a pessoa validou), numa versão
      nova do formato. Um arquivo da versão 2 abre como `split` não confirmado, sem perder nada.
- [x] O `PRODUCT.md` abre com um bloco "Como o produto roda": modo de uso, cobrança, endereços previstos, deploys,
      variáveis e o estado da validação ("a validar" ou "validado em <data>").
- [x] O `SCREENS.md` rotula as telas do usuário conforme o modo: "Painel do usuário" em `split`, "Área do usuário" em
      `single`. As telas do admin continuam no `/admin` nos dois.
- [x] O `/kickoff`, no Passo 1, recomenda um modo com o motivo, a partir do formulário: número de telas do usuário,
      organizações ligadas, quantidade de módulos e telas só de admin. A pergunta mostra a recomendação como primeira
      opção e as consequências das duas.
- [x] Sem o modo confirmado, o `/kickoff` não passa para o Passo 4 e diz o motivo. Uma confirmação gravada não é
      perguntada de novo, a não ser que a pessoa mude o modo no formulário.
- [x] O Passo 3 lista `NEXT_PUBLIC_APP_LAYOUT` com o valor escolhido, o significado de `NEXT_PUBLIC_APP_URL` naquele
      modo e os projetos de deploy que o fork vai precisar.
- [x] O Passo 4 passa o modo ao `estrategista-produto`, e as specs geradas dizem em que área cada tela mora.
- [x] O schema, o `FORKING.md` §0 e os testes do kickoff cobrem a versão nova, a leitura da versão 2 e o bloco do
      `PRODUCT.md`.

### Fora do corte

- Gravar `.env` com o modo escolhido. O `/kickoff` continua só listando a configuração.
- Trocar o modo de um fork que já tem specs em andamento. Fica como orientação no `FORKING.md`, não como automação.
- Alterar o `/deliver` para conferir o modo. Pode entrar quando houver forks em `single` entregues.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | nenhum |
| `apps/web` | nenhum |
| `packages/*` | nenhum |
| Ferramental | formulário, schema, gerador de documentos e testes de `scripts/kickoff/`; Passos 1, 3 e 4 do `/kickoff` |
| Infra/env | nenhuma no core; o fork recebe na lista de configuração a flag `NEXT_PUBLIC_APP_LAYOUT` |

## Riscos e trade-offs

- Mudar o formato do `kickoff.json` de novo exige migração da versão 2, e o arquivo pode vir de outro repositório que
  gera o formato. O campo novo precisa ser opcional na leitura.
- A recomendação automática pode errar. Por isso ela vem acompanhada do motivo, e quem decide é a pessoa.
- A spec [`kickoff-market-fields`](../kickoff-market-fields/spec.md) mexe nos mesmos arquivos do kickoff. As duas não devem
  rodar em paralelo.

## Sinais de pronto

- Um fork novo preenche o formulário, roda o `/kickoff`, recebe a recomendação "domínio único" com o motivo, confirma,
  e o `PRODUCT.md` mostra o bloco "Como o produto roda" com "validado em <data>".
- Sem confirmar, o `/kickoff` para antes das specs e explica por quê.
- Um `kickoff.json` da versão 2 abre como `split` não confirmado e é salvo na versão nova.

## Perguntas em aberto

- Qual o limite de telas do usuário para recomendar `single`? — **recomendação:** até três módulos do usuário, sem
  organizações ligadas; acima disso, `split`. O número é um ponto de partida para revisar com os primeiros forks.
  *Nota de 2026-12-17:* o número bate com o cabeçalho entregue. Com o Início e até três módulos, todos os links
  cabem na barra; com organizações ligadas, a Equipe ocupa a quarta vaga e sobram dois módulos antes do "Mais"
  (`topNavItems.ts:4`, `routes.tsx:39`).

## Conferência da entrega

Conferido em 2026-12-17 pelo `/spec --close`, no working tree da branch `feat/app-layout-single-domain`, a mesma das
outras três specs do modo de uso. Os commits esperam a aprovação do usuário. PR: pendente de merge.

### Corte de MVP, item a item

| # | Item do corte | Evidência no código |
|---|---------------|---------------------|
| 1 | Escolha "Como o produto roda" no formulário, com uma linha por opção | painel em `scripts/kickoff/public/app.js:363-367`, rádios com `role="radiogroup"` e linha de situação em `:342-353`; rótulo e linha de cada modo (endereços, deploys, onde ficam as telas) em `scripts/kickoff/documents.mjs:177-204` |
| 2 | Cobrança chamada pelo que faz | select "Cobrança no produto" em `app.js:372-376`, com as opções de `BILLING_MODES` (`documents.mjs:172-175`); a descrição de `product.mode` em `kickoff.schema.json:28-30` diz que o campo liga ou desliga a cobrança e não muda navegação |
| 3 | `kickoff.json` com modo e confirmação, numa versão nova; v2 abre como `split` não confirmado | `KICKOFF_VERSION = 3` em `documents.mjs:4`; padrão `split` não confirmado em `:271`; `normalizeAppLayout` (`:874-886`) descarta confirmação sem data; a migração preenche o bloco em `:909` e `:919`; schema com `appLayout` obrigatório e fechado em `kickoff.schema.json:13` e `:251-270` |
| 4 | `PRODUCT.md` abre com "Como o produto roda" | `buildLayoutSection` (`documents.mjs:462-484`), com modo, validação, recomendação, telas do usuário, cobrança, endereços, deploys e variáveis; entra antes de "## Ideia" em `:496-497` |
| 5 | `SCREENS.md` rotula as telas do usuário pelo modo | `panelLabels` em `documents.mjs:208-211`; `buildScreensDoc` usa os rótulos e abre com a linha do modo em `:708-734`; admin no `/admin` nos dois modos |
| 6 | `/kickoff` recomenda o modo com o motivo, no Passo 1 | subseção "Modo de uso" em `.claude/commands/kickoff.md:120-138`, com a recomendada como primeira opção; a regra está em `recommendAppLayout` (`documents.mjs:369-381`), que conta módulos da área do usuário, olha organizações e cita as telas de admin no motivo (`:347-367`) |
| 7 | Sem confirmação, o Passo 4 não começa; confirmação gravada não é perguntada de novo | Passo 4, item 0, em `kickoff.md:212-215`; não perguntar de novo em `:128-129`; `--specs` passa pela subseção em `:46-47`; o servidor mantém a confirmação do disco quando a pessoa não troca o modo (`resolveAppLayout`, `documents.mjs:894-897`; `server.mjs:146-171`; cabeçalho `x-kickoff-loaded-layout` em `app.js:1036`) |
| 8 | Passo 3 lista `NEXT_PUBLIC_APP_LAYOUT`, o sentido de `NEXT_PUBLIC_APP_URL` e os deploys | `kickoff.md:204-208`, a partir das linhas de variáveis de cada modo em `documents.mjs:188` e `:201` |
| 9 | Passo 4 passa o modo ao `estrategista-produto` e as specs dizem a área de cada tela | `kickoff.md:226-229` |
| 10 | Schema, `FORKING.md` §0 e testes cobrem a versão nova | `docs/FORKING.md:32`, `:62-64`, `:69-71`, `:83` e `:100`; testes em `scripts/kickoff/__tests__/appLayout.test.mjs:137-343` (migração, `resolveAppLayout`, recomendação nos limites, documentos nos dois modos) e `validate.test.mjs:149-161`; `pnpm kickoff:test` rodou de novo nesta conferência com 68 de 68 |

Corte completo. Sem deriva em relação à spec. Três acréscimos do `/develop`, todos dentro do corte: a linha "Telas do
usuário" no bloco do `PRODUCT.md`, o `DESIGN-PROMPT.md` com o cabeçalho de site no `single` e o cabeçalho
`x-kickoff-loaded-layout`, que impede o formulário aberto de apagar a confirmação gravada pelo `/kickoff`. Nada mudou
em `apps/`, `packages/`, variável de ambiente, regra ou índice. Nada entra no `docs/PRE-PRODUCTION.md`.

### Resultado do `/test`

Uma rodada: 14 critérios ✅, 0 ❌ e 1 🔒, sem defeito. `pnpm kickoff:test` 68 de 68 e `pnpm check` limpo. O formulário
foi percorrido com `agent-browser` em claro, escuro e 390 px, incluindo duas abas, rascunho restaurado, teclado e a
migração de um arquivo v2 completo, cujo `diff` mostrou só a versão e o bloco `appLayout`. `impeccable audit` deu 17
de 20, sem P0 nem P1. Detalhe em [`test/report.md`](test/report.md).

### Pendências sem bloqueio

- 🔒 O `/kickoff --specs` e o bloqueio do Passo 4 foram conferidos pela leitura da prosa e por simulação com
  `pnpm kickoff:render` (gravar a resposta como o item 5 manda e regenerar). O comando inteiro, com um modelo
  respondendo, não rodou.
- 🟢 do review: as variáveis do bloco gerado (`documents.mjs:188` e `:201`) não listam `NEXT_PUBLIC_WEB_URL`, que o
  `single` pede segundo o `docs/FORKING.md`, passo 6 de "Um domínio só", e o item 25 do `docs/PRE-PRODUCTION.md`. A
  linha "Passo a passo" do bloco aponta para os dois documentos.
- 🟢 Um rascunho antigo do `localStorage` com outro modo conta como troca e derruba a confirmação no próximo Salvar
  (`app.js:1082`). O erro vai para o lado seguro: o `/kickoff` pergunta de novo, e nunca fica uma confirmação falsa.
- Fora de escopo: no `server.mjs:146-170`, o POST lê a confirmação do disco e grava o arquivo inteiro depois, sem
  trava. Um `kickoff:render` que caia nesse intervalo perde a confirmação. A janela já existia para qualquer campo.
- P3: o wireframe de tela `app` no `single` só esconde a barra lateral e não desenha o cabeçalho de site.
- P3: com `KICKOFF_PRODUCT_DIR` apontando para outra pasta, o servidor e o `kickoff:render` continuam imprimindo
  "docs/product/". Comportamento anterior à feature.
- `public/app.js` continua sem teste automatizado: `load`, `save`, troca de rádio e rascunho foram percorridos no
  navegador, mas não têm rede de regressão.
- A tabela "O que você vai montar" do `docs/FORKING.md` (`:14-24`) ainda fala em domínio com três hosts e não cobre o
  `single`, que usa dois (landing e API). O `/analyze` apontou e deixou fora do corte; o conserto é uma linha no
  `FORKING.md`.

Branch: `feat/app-layout-single-domain`. PR: pendente de merge.

# Handoff do develop: kickoff decide e registra o modo de uso

O desenvolvimento partiu do working tree da branch `feat/app-layout-single-domain`. Os trechos da rodada 3 de
`kickoff-market-fields` continuam como estavam: `caretToRestore` em `documents.mjs`, `rerenderKeepingFocus(changed)`
em `public/app.js` e o bloco `caretToRestore` em `documents.test.mjs`. Nesses três arquivos, as mudanças desta
feature ficam em hunks separados por linhas sem alteração. O único vizinho é a lista de imports do `app.js`, que o
`git add -p` divide com `s`.

## Desvio que corrige o plano

**Confirmação apagada pelo formulário aberto quando o `/kickoff` escolhe outro modo.** O plano (§4.1) mantinha a
confirmação do disco só quando o formulário salvava o mesmo `value` que o disco tinha. O caso comum é diferente: o
formulário sobe em `split` (o padrão), o `/kickoff` recomenda e grava `single` confirmado, e a pessoa volta ao
formulário para anexar um design, o que dispara o Salvar. Com a regra do plano, esse Salvar gravava `split` não
confirmado por cima da escolha do `/kickoff`, justamente o cenário que a §4.1 dizia proteger.

O que mudou: o formulário manda no cabeçalho `x-kickoff-loaded-layout` o modo que leu do disco (no `load()` ou na
última resposta do `save()`). `resolveAppLayout(value, saved, loadedValue)` devolve o bloco do disco quando o modo
enviado é o do disco ou é o que o formulário carregou, ou seja, quando a pessoa não mexeu na escolha. Qualquer outro
modo é troca e sai não confirmado. Sem o cabeçalho (o `kickoff:render` ou outro cliente), vale a regra do plano. A
resposta do POST traz o `appLayout` gravado, e o formulário adota esse valor e refaz a tela quando ele muda.

## Outros desvios

- Os testes de documentos novos ficaram num arquivo próprio, `__tests__/appLayout.test.mjs`, em vez de
  `documents.test.mjs`. Assim a lista de imports ao lado da linha `caretToRestore,` não muda. Em
  `documents.test.mjs` só mudou o teste v1, que agora espera `createEmptyKickoff().version` (o `describe` passou a
  "format migrations").
- O `PRODUCT.md` ganhou a linha "Telas do usuário" no bloco "Como o produto roda", e o `APP_LAYOUTS` ganhou o campo
  `userScreens`. O Passo 1 do `/kickoff` manda descrever cada opção com endereços, deploys e onde ficam as telas, e
  essa terceira informação não estava no bloco.
- O texto `line` do `split` diz "Site e painel em endereços próprios (example.com e app.example.com)" em vez do
  "Dois endereços, site e app.;" do plano, que tinha um erro de digitação.
- O `DESIGN-PROMPT.md` em `single` foi conferido contra `TopNavbar.tsx`. Lá não existe alternância de tema (ela fica
  em Configurações > Preferências), então o texto lista marca, até 4 links com o Início, menu "Mais",
  Configurações como menu, notificações, idioma, link para o site e menu do avatar. O admin mantém o texto da barra
  lateral.
- O motivo da recomendação com zero módulos tem frase própria ("Nenhum módulo na área do usuário ainda…") no lugar de
  "0 módulos… todos cabem".
- `.preview-card p` entrou na regra `overflow-wrap: anywhere`, para um nome de entidade longo e sem espaço no motivo
  da recomendação não estourar o cartão.
- `validate.mjs` não mudou: o schema novo usa só palavras-chave que ele já suporta.

## Blueprint → arquivos

| Item | Arquivos |
|------|----------|
| §10.1 contrato v3 | `scripts/kickoff/kickoff.schema.json` (`$id` 3, `version` 3, `appLayout` obrigatório e fechado, descrição de `product.mode` corrigida, exemplo v3) |
| §10.2 constantes e migração | `scripts/kickoff/documents.mjs`: `KICKOFF_VERSION = 3`, `BILLING_MODES`, `APP_LAYOUTS`, `panelLabels`, `SINGLE_LAYOUT_MAX_USER_MODULES`, `HOME_SEGMENT`, `normalizeAppLayout`, `resolveAppLayout`, `appLayout` em `createEmptyKickoff` e `normalizeKickoff` |
| §10.2 recomendação | `documents.mjs`: `userModules`, `recommendAppLayout`, `layoutReason`, `layoutValidation` |
| §10.3 documentos | `documents.mjs`: `buildLayoutSection` antes de "## Ideia" (sai "Modo do produto"); `buildScreensDoc` com a linha do modo e `panelLabels`; `buildDesignPrompt` com o shell por modo |
| §10.4 servidor | `scripts/kickoff/server.mjs`: `readSavedAppLayout`, `saveKickoff(input, loadedLayout)` responde `{ written, appLayout }`; `renderFromDisk` lê `.written` |
| §10.5 formulário | `scripts/kickoff/public/app.js`: painel "Como o produto roda" (rádios em `.toggle`, `role="radiogroup"`, linha de situação), "Recursos do core" com o select "Cobrança no produto", descrição do painel "Monetização", hint da etapa, `panelLabels` no select "Onde" e na galeria, `data-layout` no wireframe, cartão "Como o produto roda" e variáveis na pré-visualização, `handleInput`/`FOCUS_ATTRIBUTES` para `layoutChoice`, `load`/`save` com `savedAppLayout` e o cabeçalho |
| §5.6 CSS | `scripts/kickoff/public/styles.css`: rádio com `width: auto`, `.panel > .layout-status`, wireframe sem `.side` em `single`+`app`, `.preview-card p` com quebra de palavra |
| §10.6 testes | `__tests__/appLayout.test.mjs` (novo), `__tests__/validate.test.mjs`, `__tests__/server.test.mjs`, `__tests__/documents.test.mjs` (teste v1) |
| §10.7 comando | `.claude/commands/kickoff.md`: descrição, cabeçalho (v3, etapa Recursos), Passo 0.3 (`--specs`), lacuna `simple` + modelo pago, modo de uso fora da lista do dossiê, subseção "Modo de uso", Passo 3, Passo 4 item 0 e linha ao `estrategista-produto`, Passo 5 |
| §10.8 FORKING | `docs/FORKING.md` §0: checklist, tabela (`PRODUCT.md`, `SCREENS.md`), contrato v3, parágrafo "Modo de uso", dossiê `(v3)` |
| §10.9 spec | já feito no `/analyze`; nada mudou aqui |

## Contrato

- `kickoff.json` v3: bloco `appLayout { value: "split" | "single", confirmed: boolean, confirmedAt: "AAAA-MM-DD" | "" }`,
  obrigatório. Quem consome: o formulário, o `kickoff:render`, o `/kickoff` e qualquer gerador externo de dossiê, que
  passa a validar contra o schema v3.
- `POST /api/kickoff` responde `{ written, appLayout }` (antes `{ written }`) e lê o cabeçalho opcional
  `x-kickoff-loaded-layout`.
- Exports novos de `documents.mjs`: `APP_LAYOUTS`, `BILLING_MODES`, `panelLabels`, `recommendAppLayout`,
  `userModules`, `resolveAppLayout`, `layoutValidation`, `SINGLE_LAYOUT_MAX_USER_MODULES`, `HOME_SEGMENT`. `PANELS`
  continua exportado, com os mesmos valores.

## Códigos de erro novos

Nenhum. `appLayout` inválido sai como `400 INVALID_KICKOFF` com o caminho do campo. Não há i18n: o formulário é
ferramenta de dev em pt-br, fora do dicionário dos apps.

## Atalhos deliberados

- A recomendação conta módulos por entidade e pelo primeiro segmento da rota, e não conhece as páginas do core que o
  fork reaproveita (uma tela `/account/...` cadastrada como `app` conta como módulo, mas Configurações é um grupo no
  cabeçalho). O motivo aparece junto e quem decide é a pessoa. Revisar se os forks começarem a cadastrar telas do
  core no kickoff.
- O rascunho restaurado do `localStorage` com um modo diferente do disco conta como troca feita pela pessoa: não há
  como saber se ele é anterior a uma confirmação do `/kickoff`. O aviso "Rascunho restaurado" oferece descartar.

## Skills de design

- `ponytail` (full): guiou o recorte; nenhum componente novo, só `.panel`, `.toggle`, `.preview-card` existentes.
- `web-design-guidelines`: regras de `references/command.md` aplicadas ao diff. Rádios dentro do `<label>` (um alvo
  só), grupo com `role="radiogroup"` e `aria-label`, foco pelo `:focus-visible` global, sem `transition`. Daí saiu a
  quebra de palavra em `.preview-card p`.
- `break-ui`: revisão manual do pior caso no texto novo (nome de entidade longo no motivo, muitos módulos, zero
  módulos). Daí saíram a frase de zero módulos e a quebra de palavra. Sem renderização: a verificar no `/test`.
- Puladas, com motivo: `hallmark` e `sloplint` (não há tela nem componente novo, e não há `.tsx`); `frontend-design`,
  `ui-ux-pro-max`, `design-taste-frontend-v1`, `anti-ui-slop` (um painel a mais num formulário de dev com sistema
  visual próprio, fora do escopo de `docs/DESIGN.md`, que não cita `scripts/kickoff/public`); `emil-design-eng` e as
  skills de movimento (não há animação no diff; a troca de rádio é instantânea como o resto do formulário);
  `ask-sonner` (o formulário não usa toast); `pick-ui-library` (nenhuma biblioteca nova); `mobile-native` (o
  formulário já tem a alternância de 390 px, sem mudança de layout aqui); `thinkui`/`thinkui-anti-slop` (sem chave; o
  gate de 6 perguntas fica para o `/test`, como o plano prevê).

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm kickoff:test` | `# tests 68 · # pass 68 · # fail 0` (eram 44) |
| `pnpm check` | `Checked 1513 files … No fixes applied.`, sem erro |
| `node --check scripts/kickoff/public/app.js` | `SYNTAX_OK` |
| `grep -rn "Decide navegação\|Onde o usuário opera\|decide a navegação" scripts .claude/commands docs/FORKING.md` | sem saída (exit 1) |
| teste de sincronia em `appLayout.test.mjs` | lê `TOP_NAV_INLINE_LEAF_LIMIT = 4` de `apps/app/shared/lib/topNavItems.ts` e `COMMON_HOME_SEGMENT = "dashboard"` de `packages/next-config/app-layout.ts`; passa dentro do `kickoff:test` |

Smoke local, só para desbloquear. Servidor em `KICKOFF_PRODUCT_DIR=<scratchpad>/kickoff-smoke`, porta 3010 livre
antes (`lsof -ti tcp:3010` → vazio), derrubado pelo PID no fim (`kill 3779`, porta livre depois). Nada foi gravado em
`docs/product/` (`ls docs/product` → não existe). Sem screenshot.

- Arquivo v2 no disco → `GET /api/kickoff` devolveu `version 3` e `{"value":"split","confirmed":false,"confirmedAt":""}`.
- `agent-browser`, etapa Recursos: rádios `split` marcado e `single` não; situação "Validação: a validar no
  /kickoff."; select "Cobrança no produto" com "Ligada…"/"Desligada…"; variáveis com `NEXT_PUBLIC_APP_LAYOUT=split`.
- `kickoff.json` editado à mão para `single` confirmado com o formulário aberto em `split`, depois clique em Salvar:
  disco manteve `{"value":"single","confirmed":true,"confirmedAt":"2026-12-17"}`, formulário passou a `single` com
  "Validado em 2026-12-17 no /kickoff.", `PRODUCT.md` com "| Validação | validado em 2026-12-17 |".
- Seta para cima no rádio: `split` marcado, foco no `split`, "a validar". Seta para baixo: volta a `single` com
  "Validado em…", foco no `single`.
- Etapa Telas em `single`: select "Onde" e galeria com "Área do usuário (apps/app)"; `.side` do wireframe com
  `display: none`.
- Trocar para `split` e salvar: disco com `split` não confirmado.
- `appLayout.value: "both"` + `kickoff:render`: `exit=1`, `appLayout.value: valor fora da lista: "both"`.

## A verificar no `/test`

- **Formulário nos dois modos**, claro, escuro e 390 px: alinhamento do rádio dentro do `.toggle`, a linha de situação,
  o cartão "Como o produto roda" com nome longo de entidade, o wireframe sem barra lateral em `single`. Gate de 6
  perguntas e `/impeccable audit` na etapa.
- **v2 migrado**: copiar uma fixture v2 completa (planos, palavras-chave, veredito, entidades, telas) para
  `KICKOFF_PRODUCT_DIR`, abrir e salvar; `diff` deve mostrar só `version` e o bloco `appLayout`. Fixture incompleta
  também ganha os blocos padrão (`features`, `brand`, `roles`), como já acontecia na v2.
- **Confirmação com o formulário aberto**: repetir o Fluxo C do plano pelo anexo de design (não só pelo botão
  Salvar), incluindo o caso em que o formulário está em `split` e o `/kickoff` grava `single`. Conferir também o
  rascunho restaurado e o duplo clique em Salvar.
- **Documentos gerados**: `PRODUCT.md` com "## Como o produto roda" antes de "## Ideia" nos dois modos, `SCREENS.md`
  com a linha do modo e os rótulos, `DESIGN-PROMPT.md` em `single` descrevendo o cabeçalho de site.
- **`kickoff.md` passo a passo**, por leitura: Passo 0.3 com `--specs`, subseção "Modo de uso" (pergunta por último,
  recomendação primeiro, confirmação gravada não perguntada de novo), Passo 3 com `NEXT_PUBLIC_APP_LAYOUT` e o
  significado de `NEXT_PUBLIC_APP_URL`, Passo 4 item 0 como bloqueio e a linha nova ao `estrategista-produto`.
- **Teclado**: o `:focus-visible` no rádio depois do re-render (o smoke mediu só o foco, não o anel).

## Lacunas de teste conhecidas

- Nenhum teste automatizado exercita o `app.js` (não há jsdom no `kickoff:test`); `load`/`save` com o cabeçalho e a
  troca de rádio só foram vistos no smoke.
- O teste de servidor escreve o disco direto; não há teste de corrida entre um `kickoff:render` e um POST
  simultâneos.

## Decisões em aberto

Nenhuma bloqueante. O cabeçalho `x-kickoff-loaded-layout` é a correção registrada acima; o `revisor-codigo` pode
preferir outro transporte para o modo carregado, mas o comportamento coberto pelos testes de servidor deve ser o
mesmo.

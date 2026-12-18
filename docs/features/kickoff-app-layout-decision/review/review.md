# Revisão: kickoff decide e registra o modo de uso

Revisão por leitura do working tree da branch `feat/app-layout-single-domain` contra `HEAD` (`a42f439`), rodada
autônoma do `/cycle`. O working tree tem três assuntos: esta feature, a rodada 3 de `kickoff-market-fields` (já
aprovada no `/test` dela) e a auditoria do backlog. Esta feature foi revisada pelo checklist; dos outros dois, só
conferi segredo e o plano de commits.

## Branch

`feat/app-layout-single-domain`, reutilizada. É a branch que o usuário escolheu para o modo de uso e as specs que
dependem dele, e o `STATE.md` aponta para ela. Nenhuma branch foi criada. O nome passou no regex de
`.claude/rules/git-commits.md` (`feat/<title>`, a forma sem projeto, porque a branch atravessa vários apps).

## Revisão: kickoff-app-layout-decision

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `.claude/commands/kickoff.md:122-124`: o Passo 0.3 manda o `--specs` fazer a subseção "Modo de uso" antes do
  Passo 4. O item 1 dela pedia o `pnpm kickoff:render` "depois de gravar as outras respostas", e no `--specs` não há
  outras respostas. Um `kickoff.json` da versão 2 com `.md` gerados antes desta feature não tem o bloco "Como o produto
  roda" no `PRODUCT.md`, e o item 2 manda ler a recomendação desse bloco. **Corrigido**: o item 1 agora diz para rodar
  o render também no `--specs`, com o motivo.

### 🟢 Sugestão / nit

- `scripts/kickoff/documents.mjs:187` e `:200`: as variáveis dos dois modos não listam `NEXT_PUBLIC_WEB_URL`. No
  `single`, o `docs/FORKING.md` (passo 6 de "Um domínio só") e o item 25 do `docs/PRE-PRODUCTION.md` pedem
  `NEXT_PUBLIC_WEB_URL` e `NEXT_PUBLIC_APP_URL` no mesmo domínio. A spec pede só `NEXT_PUBLIC_APP_LAYOUT` e o
  significado de `NEXT_PUBLIC_APP_URL`, e a linha "Passo a passo" do bloco aponta para os dois documentos. Não mexi.
- `scripts/kickoff/public/app.js:1082`: um rascunho do `localStorage` com modo diferente do disco entra como troca. Se o
  rascunho é anterior a uma confirmação do `/kickoff`, o próximo Salvar grava o modo do rascunho sem confirmação. O
  erro vai no sentido seguro (o `/kickoff` pergunta de novo, nunca fica uma confirmação falsa) e o handoff já registra
  o atalho.
- `scripts/kickoff/server.mjs:146-170`: o POST lê a confirmação do disco e grava o arquivo inteiro depois, sem trava.
  Um `kickoff:render` do `/kickoff` que caia entre a leitura e a escrita perde a confirmação. A janela é de
  milissegundos e o mesmo vale para qualquer outro campo que o `/kickoff` grave enquanto o formulário salva, porque o
  POST sempre regravou o arquivo inteiro. Fora do escopo.

### ✅ OK

- **Desvio do `x-kickoff-loaded-layout`** (`documents.mjs:894`, `server.mjs:135-160`, `app.js:1036`). Está certo e
  corrige um caso real do plano: formulário aberto em `split`, `/kickoff` grava `single` confirmado, pessoa anexa um
  design e o Salvar apagaria a escolha. Conferi os caminhos lendo o código:
  - o `confirmed` do corpo do POST nunca é usado. `resolveAppLayout` devolve o bloco do disco (normalizado por
    `normalizeAppLayout`, que exige `confirmed === true` e data) ou um bloco não confirmado. Um POST não forja
    confirmação, com ou sem o cabeçalho;
  - quando o disco vence, o valor gravado é o do disco junto com a confirmação dele. Não existe caminho que grave a
    confirmação de um modo num modo diferente;
  - o POST só apaga a confirmação quando o modo enviado difere do disco e do que o formulário carregou, ou seja,
    quando a pessoa trocou o modo. Duas abas: a que trocou vence a que não mexeu, e a que não mexeu adota o disco pela
    resposta;
  - o cabeçalho só tem efeito quando é igual ao modo do corpo. Sem ele (o `kickoff:render`), o render lê e regrava o
    próprio disco e mantém a confirmação, que é o caminho do item 5 do "Modo de uso";
  - fronteira de confiança: o servidor escuta em `127.0.0.1` (`server.mjs:319`) e todo POST passa por
    `isSameOrigin` (`server.mjs:114`), que recusa `Origin` ausente ou de outro site. Um site aberto no navegador não
    chega à rota, e um processo local que forje o `Origin` já pode escrever o `kickoff.json` direto. A revisão de
    segurança em modo orientação, focada no diff, não achou violação de fronteira.
- **Gate do `/kickoff`.** O Passo 4 item 0 (`kickoff.md:212`) para sem `appLayout.confirmed === true` e diz o motivo;
  a subseção "Modo de uso" pergunta por último, com a recomendação primeiro, e não pergunta de novo com confirmação
  gravada; o Passo 3 (`kickoff.md:205`) traz `NEXT_PUBLIC_APP_LAYOUT` e o significado de `NEXT_PUBLIC_APP_URL` por
  modo, e aponta o item 25 no `single`. Os valores de `APP_LAYOUTS` batem com `docs/FORKING.md` §5 ("Um domínio só",
  passos 2 a 7) e com o item 25: `APP_ZONE_URL` só na `web`, `NEXT_PUBLIC_APP_URL=https://example.com` na `api` e na
  `app`, `CORS_ORIGIN` com o domínio único, a `app` sem domínio público e sem Deployment Protection.
- A regra "segmento novo entra em `APP_ZONE_LOCALE_SEGMENTS`, nos dois modos" confere com `FORKING.md` "Rota nova no
  painel": o teste `appZoneContract` falha independentemente do modo.
- O prompt de design em `single` confere com `TopNavbar.tsx`: marca, até 4 links com o Início
  (`TOP_NAV_INLINE_LEAF_LIMIT = 4`), excedentes no "Mais", grupos inline, seletor compacto, notificações, idioma,
  link para o site e avatar, sem alternância de tema. A Equipe das organizações é uma folha em `routes.tsx`, então o
  motivo "ocupa uma vaga do cabeçalho" procede.
- Corte de MVP da spec: os dez itens têm implementação. Divergências registradas no handoff (teste num arquivo
  próprio, linha "Telas do usuário", frase de zero módulos) não mudam o corte.
- Trechos da rodada 3 de `kickoff-market-fields` intactos: `diff` entre a cópia de antes da feature e o working tree
  não toca `caretToRestore`, `rerenderKeepingFocus(changed)` nem o bloco de teste deles. A cópia aplicada sobre `HEAD`,
  sozinha, passa no `kickoff:test` com 44/44.
- Comentários: dois novos (`documents.mjs`, o limite do cabeçalho e o JSDoc de `resolveAppLayout`), ambos com o
  porquê e sem referência ao fluxo. HTML do formulário escapa texto vindo do usuário (`escapeHtml` no motivo da
  recomendação, nas legendas e nos rótulos); o `PRODUCT.md` passa o motivo por `cell`.
- `scripts/kickoff/public` fica fora do contrato de `docs/DESIGN.md` (o contrato cobre `apps/app`, `apps/web` e o
  design system). Mesmo assim: sem `transition`, rádio dentro do `<label>`, `role="radiogroup"` com `aria-label`, foco
  pelo `:focus-visible` global, cor por variável.

### 👁 Verificar no `/test`

- **Confirmação com o formulário aberto, de ponta a ponta.** O caminho está certo na leitura, mas `load`/`save` não têm
  teste automatizado (não há jsdom no `kickoff:test`). Repro: `KICKOFF_PRODUCT_DIR` em pasta temporária, abrir o
  formulário em `split`, gravar `single` confirmado no `kickoff.json` por fora, anexar um design a uma tela (não só o
  botão Salvar) e conferir que o disco manteve `single` confirmado e que o formulário passou a "Validado em…". Depois,
  trocar o rádio para `split`, salvar e conferir `split` não confirmado.
- **Duas abas.** Aba A e aba B abertas em `single` confirmado; B troca para `split` e salva; A salva sem mexer. O disco
  deve ficar em `split` não confirmado e A deve redesenhar em `split`.
- **Rascunho restaurado** com modo diferente do disco: o aviso aparece, "Descartar" volta ao modo do disco com a
  validação.
- **Migração v2 completa**: fixture v2 com planos, palavras-chave, veredito, entidades e telas; abrir, salvar, e o
  `diff` mostra só `version` e o bloco `appLayout`.
- **`/kickoff --specs` com `.md` antigos**: `kickoff.json` v2 e `PRODUCT.md` sem o bloco; o comando roda o render antes
  de perguntar o modo, e o Passo 4 para se a pessoa não escolher.
- **Visual da etapa Recursos e regras** nos dois modos, claro, escuro e 390 px: rádio no `.toggle`, linha de situação,
  cartão "Como o produto roda" com nome de entidade longo e sem espaço, wireframe sem barra lateral em `single`, anel
  de foco no rádio depois do redesenho por teclado. Gate de 6 perguntas e `/impeccable audit` na etapa.
- **Documentos gerados**: `PRODUCT.md` com "## Como o produto roda" antes de "## Ideia"; `SCREENS.md` com a linha do
  modo e "Área do usuário" em `single`; `DESIGN-PROMPT.md` com o cabeçalho de site só em `single`.

## Correções aplicadas

- `.claude/commands/kickoff.md:122-124`: o item 1 do "Modo de uso" manda rodar `pnpm kickoff:render` também no
  `--specs`, porque um `PRODUCT.md` gerado antes da versão 3 não tem o bloco que o item 2 lê.

## Raio de impacto

- Contrato `kickoff.json` v3 (`scripts/kickoff/kickoff.schema.json`): `appLayout` obrigatório. Consumidores: o
  formulário, o `kickoff:render`, o `/kickoff` e qualquer gerador externo de dossiê, que passa a validar contra a v3.
  Arquivo v1 e v2 é migrado na leitura (`normalizeKickoff`).
- `POST /api/kickoff` responde `{ written, appLayout }`. Só o `app.js` deste mesmo diretório consome.
- Exports novos de `documents.mjs` só são importados pelo `app.js`, pelo `server.mjs` e pelos testes. `PANELS` continua
  exportado com os mesmos valores.
- Nenhum app ou pacote do monorepo muda. O teste de sincronia lê `apps/app/shared/lib/topNavItems.ts` e
  `packages/next-config/app-layout.ts`, e quebra se alguém mudar o limite do cabeçalho ou o segmento da home sem
  atualizar o kickoff.

## Lacunas de teste

- `app.js` sem teste automatizado (`load`, `save` com o cabeçalho, troca de rádio): **continua aberta**. Fechar exigiria
  jsdom no `kickoff:test`; os cenários foram para "Verificar no `/test`".
- Corrida entre `kickoff:render` e POST simultâneos: **fora de escopo**. O POST já regravava o arquivo inteiro antes
  desta feature.

## Decisões em aberto

Nenhuma bloqueante. O transporte do modo carregado por cabeçalho fica como está: um campo no corpo teria o mesmo
efeito e mudaria o contrato do `kickoff.json`, que o schema fecha com `additionalProperties: false`.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm kickoff:test` | 68/68, 0 falhas (igual ao handoff) |
| `pnpm check` | `Checked 1513 files … No fixes applied.`, rodado de novo depois da correção |
| cópia da rodada 3 sobre `HEAD`, `node --test scripts/kickoff/__tests__/*.test.mjs` | 44/44 |
| `diff` cópia da rodada 3 × working tree | nenhum hunk em `caretToRestore`, `rerenderKeepingFocus` ou no bloco de teste deles |
| varredura de segredo e e-mail em `docs/features/kickoff-app-layout-decision/`, `docs/features/kickoff-market-fields/`, `specs/` alterados, `CHANGELOG.md`, `kickoff.md`, `FORKING.md` | nenhum segredo; único e-mail é `hi@example.com` em `FORKING.md`, que já existia |

Sem typecheck e sem paridade de i18n: o diff não toca workspace TypeScript nem o dicionário.

## Plano de commits

Os commits acontecem depois do `/test` e do `/spec --close` desta feature, então o plano já considera os arquivos que o
close vai mexer. Antes do primeiro, `git diff --cached --stat` tem de sair vazio.

Arquivos divididos entre assuntos:

- `documents.mjs`, `public/app.js` e `__tests__/documents.test.mjs` (rodada 3 + feature): o commit 1 usa a cópia em
  `<scratchpad>/kmf-r3/scripts/kickoff/`; o working tree volta no commit da feature.
- `CHANGELOG.md` (linha da `kickoff-market-fields` agora, linha desta feature no close): o commit 2 usa a cópia em
  `<scratchpad>/kmf-close/CHANGELOG.md`, gravada nesta revisão com só a linha da `kickoff-market-fields`; o arquivo do
  working tree entra no commit 6.
- `specs/BACKLOG.md` e `specs/reference/AUDIT.md` (close da `kickoff-market-fields`, auditoria e, depois, o close
  desta): entram inteiros no commit 5, como nos pares anteriores da branch, em que o commit de close não toca o
  backlog nem o registro de auditoria.
- `specs/features/kickoff-app-layout-decision.md`: o `/analyze` mudou o status e a auditoria mexeu nele; o close vai
  movê-lo para `docs/features/kickoff-app-layout-decision/spec.md`. A remoção e o arquivo novo entram juntos no
  commit 6, e o estado intermediário não ganha commit próprio.

`<scratchpad>` é `/private/tmp/claude-501/-Users-guilhermebittelbrunn-orca-workspaces-next-boilerplate-tarpon/b827b521-bdc1-43f3-ab8b-fbdc7f95cb11/scratchpad`.

1. `fix(kickoff): keep the price selection after renaming a plan`
   - `scripts/kickoff/documents.mjs`, `scripts/kickoff/public/app.js`, `scripts/kickoff/__tests__/documents.test.mjs`,
     no estado da cópia `kmf-r3`.
2. `docs(specs): close kickoff-market-fields`
   - `CHANGELOG.md` (cópia `kmf-close`), `specs/features/kickoff-market-fields.md` (removido),
     `docs/features/kickoff-market-fields/spec.md` (novo), `docs/features/kickoff-dossier-import/spec.md`.
3. `docs(features): kickoff-market-fields`
   - `docs/features/kickoff-market-fields/STATE.md`, `analyze/plan.md`, `review/review.md`,
     `test/criterios-aceite.md`, `test/report.md`. Antes, marcar `review = done` no `STATE.md` dela (hoje
     `in-progress`, aguardando commit).
4. Feature, três commits:
   - 4a. `feat(kickoff): decide and record how the product runs in kickoff.json v3`: `scripts/kickoff/kickoff.schema.json`,
     `scripts/kickoff/documents.mjs`, `scripts/kickoff/server.mjs`, `scripts/kickoff/public/app.js`,
     `scripts/kickoff/public/styles.css`, `scripts/kickoff/__tests__/appLayout.test.mjs`,
     `scripts/kickoff/__tests__/documents.test.mjs`, `scripts/kickoff/__tests__/server.test.mjs`,
     `scripts/kickoff/__tests__/validate.test.mjs` (todos no estado do working tree).
   - 4b. `feat(claude): ask for the app layout in /kickoff before writing specs`: `.claude/commands/kickoff.md`.
   - 4c. `docs: describe the app layout step of the kickoff in FORKING`: `docs/FORKING.md`.
   - Escopo `kickoff`: `scripts/kickoff` não é app nem pacote, e o histórico do diretório só tem squash de PR
     (`#75`, `#79`, `#96`), sem escopo a seguir. `kickoff` diz onde a mudança mora e filtra no `git log`.
5. `docs(specs): audit the backlog after landing session awareness`
   - `specs/BACKLOG.md`, `specs/reference/AUDIT.md`, `specs/features/admin-user-view-shortcut.md`,
     `specs/features/firestore-data-migrations.md`.
6. `docs(specs): close kickoff-app-layout-decision`
   - `CHANGELOG.md` (working tree), `specs/features/kickoff-app-layout-decision.md` (removido),
     `docs/features/kickoff-app-layout-decision/spec.md` (novo), e os `spec.md` de outras features cujos links o close
     ajustar.
7. `docs(features): kickoff-app-layout-decision`
   - `docs/features/kickoff-app-layout-decision/STATE.md`, `analyze/plan.md`, `develop/handoff.md`,
     `review/review.md`, e os `test/*` que o `/test` gravar.

Título de PR sugerido, se for aberta só com estes commits: `feat(kickoff): decide the app layout before writing specs`.
A branch já leva outras três features e está no remoto; o push e a PR dependem do "sim" do usuário.

### Commits realizados

_(preenchido pelo `/review` depois de commitar)_

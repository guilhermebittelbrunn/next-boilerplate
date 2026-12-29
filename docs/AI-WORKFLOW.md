# Trabalhando com IA neste repo

Este repositório vem integrado com o **Claude Code**. Este guia é o **hub**: o que está configurado e
quando usar cada coisa. O objetivo é que cada fork já nasça com uma base sólida para desenvolvimento
assistido por IA.

> **Vai executar uma tarefa?** O fluxo de trabalho (`/spec → /analyze → /develop → /review → /test`,
> fechando com `/spec --close` na própria branch da feature) está em [`TASK-PIPELINE.md`](TASK-PIPELINE.md).
> Este documento cobre o **ferramental**.

## O que está configurado

| Artefato | Caminho | Para quê |
|----------|---------|----------|
| Memória do projeto | [`CLAUDE.md`](../CLAUDE.md) | Lido automaticamente. Mapa do repo, comandos, regras de ouro e ponteiros. **Curto** de propósito. |
| Convenções completas | [`AGENTS.md`](../AGENTS.md) | Fonte de verdade detalhada (API, app, design system/RHF). |
| Regras por escopo | `apps/*/CLAUDE.md`, `packages/CLAUDE.md` | `CLAUDE.md` aninhados, **auto-carregados** ao trabalhar em cada pasta. |
| Regras globais de conduta | `.claude/rules/*.md` | Sempre em contexto: commits/branches e comentários no código. |
| Pipeline de tarefas | [`TASK-PIPELINE.md`](TASK-PIPELINE.md) | Comandos, subagents, `STATE.md`, gates, épicos. |
| Backlog de funcionalidades | [`specs/`](../specs/README.md) | O que **ainda falta** no core, com evidência de mercado e status auditado contra o código. Entrada do ciclo — a spec entregue **sai daqui** na própria branch da feature (`/spec --close`) e é arquivada em `docs/features/<slug>/spec.md`. |
| Roteiro de análise | [`feature-analysis-guide.md`](feature-analysis-guide.md) | Checklist de tech lead + formato dos critérios de aceite (§9.1). |
| Checklist de revisão | [`review-checklist.md`](review-checklist.md) | **Fonte única** das invariantes que uma revisão cobra. |
| Glossário | [`GLOSSARY.md`](GLOSSARY.md) | Vocabulário do boilerplate (guard, subject, DTO/mapper, slice, modo de produto…). |
| Slash commands | `.claude/commands/*` | `/spec`, `/analyze`, `/develop`, `/review`, `/test`, `/observe`, `/mediate` + `/cycle` (o ciclo inteiro de uma vez) + `/deliver` (etapa de entrega de um fork). |
| Subagents | `.claude/agents/*` | Os motores do pipeline + o `code-reviewer` read-only. |
| Skills do projeto | `.claude/skills/*` | Procedimentos invocáveis com `/`. |
| Harness | `.claude/settings.json` + `.claude/hooks/` | Permissões, auto-format ao editar, bloqueio de commit em branch protegida. |

Documentação de produto/infra: [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`SETUP.md`](SETUP.md) (env) ·
[`SECURITY.md`](SECURITY.md) · [`PAYMENTS.md`](PAYMENTS.md) · [`AUTH-SSO.md`](AUTH-SSO.md).

## Subagents (`.claude/agents/`)

| Agent | Papel |
|-------|-------|
| `estrategista-produto` | Descobre e especifica o que vale construir → `specs/features/<id>.md` + `specs/BACKLOG.md`. Skills: `market-research`, `spec-audit`. |
| `planejador-tarefa` | Analisa e planeja (PO + Tech Lead) → `analyze/plan.md`. Skills: `brainstorming`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`, `thinkui`, `find-animation-opportunities`, `pick-ui-library`, `ask-sonner`; marca o que é tela nova (`hallmark`) e o que o `/test` audita (`impeccable`). |
| `desenvolvedor` | Implementa o slice vertical → `develop/handoff.md`. Skills: `ponytail` (sempre), `new-crud`, `new-api-route`, `i18n-sync`, `write-tests`, `payments-flow`; em UI, todas as skills de design por gatilho (mapa na seção 1 de [`DESIGN.md`](DESIGN.md)) e `vercel-react-best-practices`; na `apps/web`, `copywriting`, `seo-audit`, `ai-seo`. |
| `revisor-codigo` | Revisa e corrige o diff por **leitura** + gates estáticos, **dono da branch**, propõe os commits → `review/review.md`. Não executa o produto. Skills: `/code-review`, `security-audit` (orientação), `/security-review` em auth/pagamento/dados; em UI, `web-design-guidelines`, `vercel-react-best-practices` e o `sloplint` da `hallmark`; com movimento, `review-animations`, `animation-performance`, `remove-animations`; na landing, `seo-audit`, `ai-seo`, `copywriting`. |
| `analista-qa` | Roda/cria testes, critérios de aceite e e2e → `test/`. **Único agent que executa o produto** (app, `agent-browser`, screenshot, suíte). Skills: `write-tests`, `agent-browser`, `impeccable` (`audit`/`critique`), `sloplint` renderizado, `mobile-native`, `animation-performance`, `review-animations`, `break-ui` como lista de casos; na landing, `seo-audit`, `ai-seo`. |
| `observador-tarefa` | Observação final em linguagem de negócio → `observacao.md`. |
| `mediador-pr` | Triagem de comentários de PR → `pr-review/pr-<n>.md`. |
| `code-reviewer` | Revisão **read-only** avulsa ("revise o diff"), sem tocar em arquivos nem em branch. |

`code-reviewer` e `revisor-codigo` aplicam o **mesmo** [`review-checklist.md`](review-checklist.md) — a
diferença é que o primeiro só relata e o segundo corrige, resolve a branch e monta os commits.

## Skills do projeto

Digite `/` no Claude Code para invocar. Cada skill encapsula o passo a passo já alinhado às convenções.

### Criadas para este repo (descoberta)

- **`/market-research`** — pesquisa de mercado **com fontes** para decidir se uma feature merece entrar no
  core: hierarquia de fontes (lei/regulador > doc de provedor > página do produto > blog **nunca**),
  **prevalência** medida sobre um painel declarado ("7 de 11"), ceticismo sobre hype e **custo herdado por
  todo fork**. Grava nota citável em `specs/reference/research/<topico>.md` com `collected`/`revalidate_after`.
- **`/spec-audit`** — reconcilia `specs/` com a realidade do **código** (não com o `status` gravado):
  confere o corte de MVP de cada spec, cruza com `docs/features/*/STATE.md`, aplica transições, detecta
  **deriva** e regressão, e regrava o `BACKLOG.md` (a fila) e o `reference/AUDIT.md` (a evidência). É o motor do `/spec --sync` — o passo que fecha o loop.

### Criadas para este repo (scaffolding)

- **`/new-crud`** — scaffold de um **CRUD vertical completo** (SDK → API → hooks → UI → i18n), seguindo o
  recurso de referência `entity`. Recurso da organização sai do `pnpm crud`. Use para "criar o recurso X de ponta a ponta".
- **`/new-api-route`** — cria uma **rota HTTP** em `apps/api` (validação Zod, guard, repositório+mapper
  Firestore, `error.code` traduzível). Use para endpoints isolados.
- **`/i18n-sync`** — adiciona/valida **chaves de tradução** nos 3 idiomas (pt-br/en/es) + `apiErrors`, com
  teste de paridade determinístico (`pnpm --filter @repo/internationalization test`). Use sempre que criar
  texto de UI ou um código de erro novo.
- **`/payments-flow`** — implementa/estende o **fluxo de assinatura Stripe** (planos, checkout, portal de
  cobrança, webhook). Ver [`PAYMENTS.md`](PAYMENTS.md).
- **`/write-tests`** — escreve **testes Vitest** (schema, mapper, rota da API, hook, componente) no setup do
  repo, com mocks de SDK/Firebase.

`new-crud` compõe `new-api-route` e `i18n-sync` automaticamente nas etapas correspondentes.

### Baixadas da comunidade (orientação)

Instaladas via `npx skills add ...` e **movidas para `.claude/skills/`** para o Claude descobri-las e
auto-acioná-las (a pasta `.agents/skills/` original não é varrida pelo Claude Code):

- **`agent-browser`** — automação de browser (CDP) para navegar, preencher, clicar, **tirar screenshots** e
  testar o app. Base da passada de browser descrita abaixo, e **exclusiva do `analista-qa`**. É um stub de descoberta:
  carregue o uso real com `agent-browser skills get core` (e `... get dogfood` para QA exploratório).
  Requer instalação global: `npm i -g agent-browser && agent-browser install`.
- **`vercel-react-best-practices`** — 70 regras de performance React/Next da Vercel (waterfalls, bundle,
  RSC, re-render). Auto-aciona ao escrever, revisar ou refatorar componentes/data fetching.
- **`frontend-design`** — direção de design visual (paleta, tipografia, layout) para UI distintiva,
  não-templated. Mais útil na `apps/web` e em telas novas.
- **`web-design-guidelines`** — revisão de código de UI contra Web Interface Guidelines (acessibilidade,
  UX). Use em "revise minha UI / cheque acessibilidade". Atualizada para a v1.1.0, que traz as regras
  versionadas em `references/command.md` em vez de buscá-las na rede (procedência na seção de design
  abaixo).
- **`copywriting`** — escrita/melhoria de copy de marketing (hero, headline, CTA, pricing) — `apps/web`.
- **`brainstorming`** — transforma uma ideia em design/spec via diálogo, **antes** de codar. Tem um
  `HARD-GATE`: não implementa nada até apresentar o design e você aprovar. Use ao iniciar features/
  componentes novos.
- **`ui-ux-pro-max`** — base de design UI/UX consultável (estilos, paletas, pares de fonte, guidelines de
  UX, tipos de gráfico) com recomendações por stack. Complementa `frontend-design` (direção) com referência
  estruturada.
- **`seo-audit`** — auditoria de SEO técnico/on-page (meta tags, Core Web Vitals, indexação, queda de
  tráfego). Voltada à `apps/web`.
- **`ai-seo`** — otimização para **AI search** (AEO/GEO/LLMO): ser citado por AI Overviews, ChatGPT,
  Perplexity, Claude, Gemini. Complementa `seo-audit` e `copywriting`.
- **`caveman`** — modo de resposta comprimido, para a **conversa**. Todo agent e todo comando do fluxo usa
  o estilo dela no retorno ao orquestrador e na mensagem ao usuário. Nunca em arquivo — a fronteira está em
  [`writing-skills.md`](../.claude/rules/writing-skills.md). Par dela é a `humanizer` (global), obrigatória
  antes de salvar qualquer prosa do fluxo.
- **`brag-slim`** — transforma o projeto num vídeo de lançamento de uns 20 segundos, com roteiro, telas
  reais, trilha composta pelo próprio modelo e `ffmpeg`. Copiada de
  [latent-spaces/brag](https://github.com/latent-spaces/brag) (MIT, commit `0637943`, 2026-11-15) com o
  `LICENSE` ao lado. É a variante que o `/brag` original usa nos modelos Opus 5.5, Sonnet 5.5 e Fable 5.2; o
  `/brag` completo (Hyperframes e 16 MB de música) fica fora do repositório e pode ser instalado por pessoa
  com `/plugin marketplace add latent-spaces/brag`. Usada na parte 4 da etapa de entrega (`/deliver`), a
  partir das telas de `pnpm --filter e2e showcase`.

### Baixadas da comunidade (design)

Seis fontes, copiadas para `.claude/skills/` com a licença ao lado. Como elas se encaixam numa tela,
em que ordem e o que já foi decidido a partir delas está em [`DESIGN.md`](DESIGN.md); aqui fica só a
procedência. Todas foram lidas antes de entrar no repositório; os scripts Python do Founder Skill só
leem e gravam arquivos locais, sem rede.

| Skill(s) | Origem | Versão copiada | Licença |
|----------|--------|----------------|---------|
| `thinkui`, `thinkui-anti-slop` | [thinkui.xyz](https://thinkui.xyz/.well-known/skills/index.json) (índice de skills do próprio site, conferido pelo SHA-256 publicado) | v1.0.0, baixada em 2026-11-27 | MIT |
| `anti-ui-slop` | [uizze/uizze](https://github.com/uizze/uizze) `skills/anti-ui-slop` | commit `fc401e9` (2026-10-31), v1.3.1 | Apache-2.0 (com `NOTICE` e `MODIFICATIONS.md`) |
| `design-taste-frontend-v1` | [Leonxlnx/taste-skill-classics](https://github.com/Leonxlnx/taste-skill-classics) `skills/taste-skill-v1` | commit `5e08c93` (2026-10-19) | MIT |
| `emil-design-eng`, `animate`, `choreograph`, `review-animations`, `improve-animations`, `find-animation-opportunities`, `remove-animations`, `animation-performance`, `animation-vocabulary`, `break-ui`, `mobile-native`, `ask-sonner`, `pick-ui-library` | [emilkowalski/skills](https://github.com/emilkowalski/skills) | commit `64eb3de` (2026-11-15) | MIT |
| `web-design-guidelines` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/web-design-guidelines` | commit `5a37a63` (2026-11-20), v1.1.0, regras em `references/command.md` | MIT |
| `founder-board`, `founder-competitors`, `founder-consumer`, `founder-pricing`, `founder-offer`, `founder-cfo`, `founder-marketing`, `founder-brand`, `founder-ops`, `founder-launch`, `founder-plan` | [Jakeschincariol/founder-skill](https://github.com/Jakeschincariol/founder-skill) | commit `fd9385b` (2026-10-06) | MIT |

O que ficou de fora, e por quê:

- **Taste Skill 2.5** (`Leonxlnx/taste-skill`): o kit tem 39 MB de fotos, scripts e um gate em Chrome
  pensado para landing feita do zero. Quem for montar uma landing nova instala por pessoa com
  `/plugin marketplace add Leonxlnx/taste-skill`.
- **Sete skills do Emil**: `animate-expo` e `write-swift` são para React Native e Swift, e o boilerplate
  é web. `ask-emil` é um roteador que aponta para o pacote inteiro. `prototype`, `learn-taste`,
  `gestures` e `apple-design` não têm uso nas telas de hoje; quem precisar instala por pessoa com
  `npx skills add emilkowalski/skills`.
- **`ui-design`, `uizze-ui`, `image-to-ui`, `ui-radar`** do Uizze: repetem o roteiro da `anti-ui-slop`
  ou dependem do MCP pago.

`thinkui` e a parte de referências da `anti-ui-slop` consultam MCPs pagos. Sem chave, as duas continuam
valendo pelo roteiro e pelo gate. A conexão é por pessoa (`claude mcp add --scope user …`, ver
[`DESIGN.md`](DESIGN.md#1-as-skills-e-quando-usar-cada-uma)); nenhuma chave entra no repositório.

O Founder Skill grava o que produz numa pasta `founder/` na raiz do projeto, e o `.gitignore` ignora
`/founder/` por padrão: plano de negócio, preço e custos não entram num commit por descuido. Num fork em
que esse material é decisão de produto, remova a linha para versioná-lo junto de `docs/product/`.

Para atualizar uma delas, baixe a versão nova num diretório temporário, leia o diff (principalmente
scripts e hooks), copie por cima da pasta em `.claude/skills/` e atualize a linha da tabela.

### Baixadas da comunidade (pipeline)

Quatro skills que entram em etapas fixas do pipeline. Copiadas para `.claude/skills/` com a licença
ao lado, sem os hooks e plugins que os repositórios de origem também distribuem. Os scripts foram lidos
antes de entrar; a seção de cada uma diz o que eles acessam.

| Skill | Etapa | Origem | Versão copiada | Licença |
|-------|-------|--------|----------------|---------|
| `hallmark` | `/develop`, tela ou componente novo | [Nutlope/hallmark](https://github.com/Nutlope/hallmark) `skills/hallmark` | commit `04977e1` (2026-11-11), v2.0.0 | MIT |
| `ponytail` | `/develop`, sempre | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) `skills/ponytail` | commit `ebd8654` (2026-11-22), v5.3.3 | MIT |
| `impeccable` | `/test`, na passada de browser | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) `.claude/skills/impeccable` | commit `6caf036` (2026-12-02), v4.13.1, motor 0.1.35 | Apache-2.0 (com `NOTICE.md`) |
| `security-audit` | `/review` (orientação) e `/deliver` (completa) | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) `skills/security-audit` | commit `c1c8a8c` (2026-09-14) | MIT |

- **`hallmark`** traz o `sloplint`, que lê `.tsx` sem subir nada (classes Tailwind, `cn`/`cva`). O
  modo `--render`/`--url` abre browser e fica com o `/test`. Os scripts não acessam rede, com duas
  exceções opcionais: `imagegen.mjs` chama a API da Together só com `TOGETHER_API_KEY` definida, e o
  catálogo de fotos aponta para o Wikimedia. Neste repo ela não sorteia tema nem escreve `tokens.css`
  ou carimbo (regras na seção 1 de [`DESIGN.md`](DESIGN.md)). O estado local dela (`/.hallmark/`) é
  ignorado pelo git. Os 5 MB de imagens de tema ficaram porque o passo de sorteio olha para elas.
- **`ponytail`** veio sem os hooks do plugin (o quadro de custo por tarefa e o webhook opcional) e sem
  as sub-skills `-review`, `-audit`, `-debt`, `-gain` e `-help`: a revisão aqui segue o
  [`review-checklist.md`](review-checklist.md), e o registro de atalho vai para o
  `develop/handoff.md`, já que o comentário `shortcut:` que a skill propõe bate de frente com
  [`code-comments.md`](../.claude/rules/code-comments.md).
- **`impeccable`** roda por um lançador que, no primeiro uso, baixa o motor do GitHub Releases do
  projeto para `~/.impeccable/` e confere o SHA-256 contra `scripts/engine-checksums.txt`. No
  pipeline só entram `audit` e `critique`; `init`, `document`, `extract`, `hooks` e `live` gravam
  `PRODUCT.md`, um `DESIGN.md` próprio, hooks ou configuração e ficam fora. `/.impeccable/` é ignorado.
- **`security-audit`**: há dois repositórios com esse nome. Este é o da Cloudflare, genérico e com um
  modo de orientação para revisão focada, que é o que o `/review` usa. O da Netresearch
  (`netresearch/security-audit-skill`) é centrado em PHP/TYPO3 e ficou de fora. Os testes `.test.cjs`
  não vieram; os validadores `validate-*.cjs` sim, porque o modo completo usa.

> Para baixar mais skills da comunidade: rode `npx skills add <repo> --skill <nome>` e **mova a pasta
> resultante de `.agents/skills/<nome>` para `.claude/skills/<nome>`** (é lá que o Claude Code descobre
> skills do projeto).

## Quem executa o produto (uma etapa, não quatro)

**Política** (regra de ouro 11): fluxo que toca front-end (`apps/app`, `apps/web`,
`packages/design-system`) não está pronto sem ser percorrido com `agent-browser` — e isso acontece **uma
vez**, no `/test`, pelo `analista-qa`.

| etapa | executa | evidência que persiste |
|-------|---------|------------------------|
| `/develop` | smoke local, só para se desbloquear | nenhuma |
| `/review` | `pnpm check` · `typecheck` · paridade de i18n | nenhuma |
| `/test` | suíte Vitest **e** passada de browser com `agent-browser`, com o `/impeccable audit` das telas do diff | o **texto** do `test/report.md` |
| CI | lint · typecheck · test · E2E (Playwright) · cobertura | log e artefatos do job |

A suíte E2E do CI (`pnpm e2e`, Playwright, em `apps/e2e`) é outra coisa: rede de regressão dos fluxos
críticos contra o emulador, a cada PR. Ela não julga tema, responsivo nem idioma, então não substitui a
passada com `agent-browser` numa entrega de front-end.

Até 2026-09-18 os quatro agents validavam visualmente. A medição sobre as 17 features entregues derrubou
a prática: a validação visual do `/review` rendeu **4** achados no total e **zero em 13 delas**, enquanto
custava uma terceira passada pelo mesmo fluxo, uma conta de QA a mais por rodada e screenshots que o
`.gitignore` descarta. Os achados graves da revisão vieram de **remedir afirmação do handoff** — com
`curl`, cronômetro, `elementFromPoint`, leitura do documento no Firestore —, não de olhar imagem.

**A desconfiança entre etapas não sumiu, mudou de dono.** Em 15 das 17 features o `develop/handoff.md`
afirmou algo que a etapa seguinte derrubou, e **7 dessas eram afirmações de validação visual**: o
`/develop` tirou print, olhou e concluiu errado. Então:

- o **`/develop`** declara o **instrumento** de cada afirmação (comando, consulta, contagem). Sem
  instrumento, escreve "a verificar no `/test`";
- o **`/review`** derruba por leitura o que conseguir e converte o resto na lista **"Verificar no
  `/test`"**, com repro sugerido;
- o **`/test`** começa por essa lista. Afirmação herdada é **hipótese**: ou o QA mede, ou o critério fica
  🔒 não verificado — nunca ✅.

Operacional da passada de browser, no `/test`:

1. **Cheque a porta antes de subir** (`lsof -ti tcp:3000`): ocupada significa que o ambiente é seu — o
   agent reutiliza e **não derruba**. Livre, ele sobe guardando o PID: `pnpm --filter app dev` (3000) /
   `pnpm --filter web dev` (3001) — e `pnpm --filter api dev` (3002) quando o fluxo carrega dados.
2. Carregue o workflow da skill: `agent-browser skills get core` (e `... get dogfood` para QA
   exploratório/bug hunt).
3. **Uma passada, bem feita**: os fluxos do diff, os 3 idiomas, light/dark/mobile e os cenários dos
   critérios de aceite na mesma execução. Diff sem superfície de runtime (só API, só config, só teste)
   **não sobe nada**.
4. ⚠️ **Rode os comandos do `agent-browser` estritamente em sequência.** Chamadas concorrentes travam o
   daemon e os screenshots passam a sair da aba errada, silenciosamente.
5. **Devolva as portas**: mate os PIDs que o agent abriu, inclusive quando a validação falha ou é
   abortada. ⛔ Nada de `pkill -f node` ou `killall node`, que derrubariam seu editor e os outros
   workspaces. Detalhe na §7 de [`review-checklist.md`](review-checklist.md).
6. **Screenshot é instrumento, não entregável.** O `.gitignore` descarta
   `docs/features/**/screenshots/` e `**/test/e2e/` desde 2026-09-09 — o print serve para o agent olhar
   agora. O que prova comportamento é o **texto** do `report.md`: o valor medido, o rótulo exato, o
   status, o contraste. Hoje 8 dos 17 `review.md` apontam para prints que já não existem.

## Skills globais úteis

- **`/code-review`** — revisão de diff de propósito geral (bugs + simplificação). Usada dentro do
  `/review`.
- **`/security-review`** — revisão de segurança das mudanças pendentes (importante para auth/pagamentos).
- **`/verify`** e **`/run`** — sobem o app e confirmam que uma mudança funciona de verdade.

## Harness (`.claude/settings.json`)

- **Permissões**: allowlist dos comandos rotineiros do repo (`pnpm check/fix/test/dev`, `turbo`,
  `pnpm --filter ...`, `git` read-only, `agent-browser`) para reduzir prompts.
- **Hook de formatação** (`PostToolUse`): a cada `Edit/Write`, o `.claude/hooks/format-edited-file.sh` roda
  `biome check --write` **apenas no arquivo editado**. É não-bloqueante (sempre sai com 0).
  ⚠️ Ele **apaga imports não usados** — ao adicionar um import antes do uso, escreva os dois juntos.
- **Hook de proteção de branch** (`PreToolUse`): o `.claude/hooks/block-protected-branch-write.sh` nega
  `git commit` em `main`/`master`/`production`/`production-backup`, `git push` para uma dessas branches e
  qualquer `git push --force`. É rede de segurança para
  [`.claude/rules/git-commits.md`](../.claude/rules/git-commits.md), não substituto da verificação
  proativa.
- **Typecheck**: não roda por hook (custo alto por edição). Rode
  `pnpm turbo run lint typecheck test test:emulator` antes de concluir — os gates de uma vez, e é o que o CI
  vai rodar de qualquer jeito. Os três primeiros são cacheados; `test:emulator` sobe os emuladores e exige
  JDK 21.
- **Rede de segurança fora da máquina**: o hook de branch e a disciplina de rodar os comandos existem só no
  clone com o ferramental de IA. Quem garante lint/tipos/testes em toda PR é o
  [`ci.yml`](../.github/workflows/ci.yml) — inclusive num fork sem nada disso instalado.
- `.claude/settings.local.json` é pessoal e **não** vai para o git.

> ⚠️ Os dois hooks e todos os comandos `pnpm` dependem de `node_modules` **no workspace atual**. Em
> workspaces do Conductor isso é resolvido pelo `scripts.setup` de
> [`.conductor/settings.toml`](../.conductor/settings.toml) — ver a seção Conductor em
> [`SETUP.md`](SETUP.md). Fora dele, rode `pnpm install` antes de pedir validação a um agent.

## Regras sempre em contexto (`.claude/rules/`)

Estes arquivos são carregados em toda sessão — por isso são curtos:

- [`git-commits.md`](../.claude/rules/git-commits.md) — branch protegida, padrão de branch/commit, um commit
  por app, push só com aprovação.
- [`code-comments.md`](../.claude/rules/code-comments.md) — o padrão é não comentar; e **nunca** referenciar
  o fluxo de agents no código, mesmo `docs/features/` estando versionado (o ponteiro apodrece; o comentário
  tem de ser autossuficiente).
- [`writing-skills.md`](../.claude/rules/writing-skills.md) — `humanizer` no que vira arquivo, `caveman` no
  que fica na conversa, e a fronteira entre os dois: prosa comprimida **nunca** entra em arquivo, código,
  chave de i18n ou mensagem de commit.

## Fluxo recomendado para uma feature

Formal, com rastreio em disco → use o [pipeline](TASK-PIPELINE.md):
`/spec → /analyze → /develop → /review → /test → /spec --close` (+ `/observe`).

### Fechar a spec na branch da feature

O `/spec --close` é a última etapa de toda feature que nasceu de uma spec, e roda **na mesma branch**,
depois do `/test`. Ele confere no código o corte daquela spec, grava a seção "Conferência da entrega" no
arquivo dela, move o arquivo para `docs/features/<slug>/spec.md`, atualiza só as linhas dela no
`specs/BACKLOG.md` e acrescenta a linha dela em "Não lançado" no `CHANGELOG.md` da raiz, que é onde o fork lê
o que chegou do core. O resultado é um commit `docs(specs): close <id>` que entra na PR junto com o código.

Se o arquivamento esperasse o `/spec --sync` do começo da rodada seguinte, a próxima branch nasceria de uma
`main` em que a spec entregue ainda aparece como pendente, e o primeiro trabalho da tarefa nova seria
descobrir o que a anterior fez. Fechando na mesma branch, a PR mergeada já traz o backlog atualizado: a
próxima branch só lê a próxima tarefa da fila.

O `/spec --sync` continua existindo, com outro papel: roda a partir de `main` atualizada, confirma que a PR
de cada spec fechada entrou com CI verde, audita o resto do backlog e arquiva o que alguém esqueceu de
fechar. Se a PR não for mergeada, nada vaza: a `main` continua com a spec em `specs/`.

Autônomo, quando você não vai acompanhar → **`/cycle`** (abaixo).

Informal, para mudanças pequenas:

1. Descreva o recurso. Se for CRUD, peça `/new-crud`.
2. As regras do escopo (`apps/*/CLAUDE.md`, `packages/CLAUDE.md`) carregam automaticamente; aponte o
   recurso de referência `entity`.
3. Ao concluir: `pnpm turbo run lint typecheck test test:emulator` — é o mesmo comando que o CI roda em toda PR
   ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)), cobre lint, tipos, testes e a paridade de
   i18n de uma vez, e é cacheado. (⚠️ `turbo build` depende de `test`, e o `build` **não** está no CI.)
4. **Se tocou front-end**: percorra o fluxo com `agent-browser` (light/dark/mobile, 3 idiomas). No
   pipeline formal isso é do `/test`; numa mudança informal, quem fizer a mudança faz a passada.
5. Passe o agente `code-reviewer` (ou `/code-review`) no diff. Para mudanças sensíveis (auth, pagamentos,
   dados), rode `/security-review`.

## `/cycle` — o ciclo inteiro numa tacada

[`/cycle`](../.claude/commands/cycle.md) roda `/spec --sync`, escolhe a próxima spec do
[`BACKLOG.md`](../specs/BACKLOG.md) e a leva por `/analyze → /develop → /review → /test → /spec --close`
**sem parar para perguntar**. Existe para uma situação específica: **você não vai estar na frente da tela**.

```bash
/cycle                      # audita o backlog e ataca a spec recomendada
/cycle cursor-pagination    # força uma spec específica (vence a recomendação, mas registra a divergência)
/cycle --audit-only         # só o /spec --sync
/cycle --max-rounds 3       # teto do vai-e-volta /test ↔ /review (padrão 2)
```

**O que ele faz com as perguntas.** Onde o `/analyze` ou o `/develop` parariam, ele decide nesta ordem: a
recomendação da **spec** → o **padrão vigente no repo** → a opção de **menor raio de impacto**. Cada decisão
vai para o relatório final **com a alternativa que não foi escolhida** — é isso que permite você desfazer o
que não gostar. Só chegam até você as perguntas de **julgamento humano** (aprovar spec, adotar serviço pago,
mudar prioridade), agrupadas e com resposta recomendada.

**O que ele não faz.** ⛔ **Não commita, não pusha, não abre PR, não cria branch.** Ele deixa o working tree
pronto e apresenta o plano de commits. Rodar o `/cycle` **não é** aprovação de commit
([`git-commits.md`](../.claude/rules/git-commits.md)).

**Onde as pendências ficam.** Tudo que exige ação externa (console de provedor, DNS, cartão, IAM, variável
em produção) é escrito em [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) — com o passo a passo, o que acontece sem
aquilo, e como verificar. O relatório da conversa some quando você fecha a janela; o arquivo não.

### Por que ele é desconfiado de propósito

Três comportamentos do `/cycle` parecem paranoia e são cicatriz de rodada real:

- **Cada etapa reverifica a afirmação de maior risco da anterior.** Um handoff já deu como validado um
  fallback de imagem que na verdade **derrubava a página inteira** — apareceu porque o revisor não aceitou
  o screenshot de terceiro. Vale para 15 das 17 features entregues, e o instrumento é definido por etapa:
  o `/review` derruba o que conseguir **lendo código** e passa o resto para a lista "Verificar no
  `/test`"; o `/test` mede. Quem abre o browser é o QA.
- **Defeito de produção achado no `/test` volta ao `/review`**, não vira nota de rodapé — e a correção que o
  QA sugere é tratada como **hipótese**: o revisor implementa, **mede**, e reverte se não funcionar. Numa
  rodada a correção sugerida não resolvia e a alternativa óbvia era uma regressão de segurança disfarçada.
- **Critério que ninguém consegue verificar sem infra externa fica 🔒 "não verificado"** — nem aprovado
  (seria mentira), nem reprovado (seria alarme falso que some no ruído).

### Limites honestos

- Uma rodada completa é **cara e longa**, e pode esbarrar em limite de sessão. Nada se perde: o estado vive
  no `STATE.md` e nos artefatos de cada etapa. Ao retomar, retome o **subagent pelo `agentId`** em vez de
  abrir outro.
- Ele **não** substitui os comandos individuais. Quem acompanha de perto deve rodar um a um — o feedback
  chega mais cedo e sai mais barato. `/cycle` troca interatividade por autonomia, conscientemente.
- O nome é `/cycle` e não `/loop` de propósito: **`/loop` é um comando embutido** do Claude Code (agenda um
  prompt em intervalo recorrente). São coisas diferentes e o nome ficaria ambíguo — inclusive porque os dois
  se combinam (veja abaixo).

## Rodar várias features em paralelo

O gargalo do desenvolvimento paralelo **não é** agendamento, é escolher specs que não brigam. Duas coisas
governam isso, e elas são diferentes:

| campo | pergunta que responde | exemplo |
|-------|----------------------|---------|
| `depends_on` | "pode ser feito **antes**?" | `account-settings` precisa de `file-upload-storage` entregue |
| `contends_on` | "pode ser feito **ao mesmo tempo**?" | `cursor-pagination` e `audit-log` alteram as duas o `base.repository.ts` |

`depends_on` vazio **não** significa paralelizável. O `/spec --sync` calcula os **lotes paralelos** a partir
do `contends_on` e escreve a tabela no [`AUDIT.md`](../specs/reference/AUDIT.md#lotes-paralelos) — é de lá que você tira o que
rodar junto.

**A regra de processo que evita estrago:** só **um** workspace roda a auditoria (`/cycle --audit-only` ou
`/cycle` normal); todos os outros rodam `/cycle <id> --no-audit`. Senão três agents reescrevem o
`BACKLOG.md` ao mesmo tempo e você acorda com um conflito de 68 KB.

```bash
# workspace A (o que audita)
/cycle
# workspaces B e C
/cycle dashboard-home --no-audit
/cycle cookie-consent --no-audit
```

Lote disjunto em `contends_on` **reduz** conflito, não elimina: duas features ainda podem brigar num arquivo
que nenhuma das duas previu. E o teto prático é **3 specs** — acima disso o custo em tokens e a revisão
humana no dia seguinte deixam de compensar.

## Agendar o ciclo (trabalho noturno)

Configuração declarativa em [`.claude/cycle-schedule.jsonc`](../.claude/cycle-schedule.jsonc): horário,
workspace, comando, modelo e esforço por job. Quem lê o arquivo é
[`scripts/cycle-runner.sh`](../scripts/cycle-runner.sh), que invoca o Claude Code em modo headless
(`claude -p`) dentro do workspace certo.

**Configure nesta ordem** — cada passo só faz sentido se o anterior passou:

```bash
scripts/cycle-runner.sh --selftest            # 1. ambiente + headless (~10 s, modelo barato)
scripts/cycle-runner.sh --list                # 2. o que está configurado
scripts/cycle-runner.sh --dry-run nightly-audit  # 3. workspace, branch e comando, sem executar
scripts/cycle-runner.sh nightly-audit         # 4. uma execução real, você acompanhando
scripts/cycle-runner.sh --install             # 5. só depois que o passo 4 tiver dado certo
scripts/cycle-runner.sh --uninstall           #    desfaz o passo 5
```

O `--selftest` confere as dependências (`claude`, `jq`, `perl`, `caffeinate`, `git`), valida o JSONC,
checa que cada job aponta para um workspace existente fora de branch protegida, e **prova que
`claude -p` resolve um slash command do projeto** — a suposição que sustenta o resto. Job desabilitado
com problema **avisa**, não reprova: os do arquivo de exemplo são template por preencher.

**O que funciona e o que não funciona**, sem ilusão:

- O `/loop` embutido e o `CronCreate` vivem **na sessão**: morrem quando você fecha o Claude Code e só
  disparam com o REPL ocioso. Servem para "daqui a 2h faça X" na mesma sessão — **não** para trabalho
  noturno.
- O que sobrevive a você fechar o terminal é o **launchd** (macOS) chamando o runner. O Mac precisa estar
  **ligado e acordado** — o runner usa `caffeinate` enquanto roda, mas não acorda uma máquina suspensa.
  Agende com a tampa aberta ou com "Prevent sleep" ligado.
- O runner escreve **dentro do workspace do Conductor**, na branch dele. De manhã você abre o Conductor,
  vê o diff e revisa normalmente — é o mesmo fluxo de sempre, só que o trabalho já estava lá.
- ⛔ O runner roda o `/cycle`, que **não commita**. Você acorda com working tree sujo e um plano de commits,
  não com commits que ninguém revisou. É deliberado — e o log confere: uma linha `commits criados` diferente
  de zero vira aviso, porque significa que algo saiu do contrato.
- ⚠️ **`--install` e dias úteis**: o launchd não aceita intervalo no dia da semana, então um cron com
  `1-5` é instalado **sem restrição de dia** (roda todo dia). Para dias úteis de verdade, crie 5 jobs — um
  por `dow`. O `--install` avisa quando encontra intervalo, em vez de instalar em silêncio.
- O runner **recusa rodar em branch protegida**, antes de gastar um token.

Cada execução deixa log em `.claude/cycle-logs/<job>-<data>.log` (gitignored). Comece com **`--dry-run`**,
depois um job só, e só então paralelize.

## Mantendo a base de IA saudável

- **Feche a spec na branch de cada entrega (`/spec --close`) e rode `/spec --sync` depois do merge.** O
  primeiro tira a spec do backlog na mesma PR do código; o segundo confere a `main` inteira contra o código,
  em vez de acreditar no `status` gravado. Backlog que ninguém audita é pior que backlog nenhum, porque
  parece confiável.
- Nota de pesquisa vencida (`revalidate_after`) → revalide **só o que mudou** (preço, versão, prevalência),
  não a nota inteira.
- Atualize o `CLAUDE.md` (regras de ouro / mapa) quando uma convenção mudar — mas mantenha-o **curto**,
  deixando o detalhe em `AGENTS.md` e nos `CLAUDE.md` aninhados.
- Invariante nova que a revisão deve cobrar → entra em [`review-checklist.md`](review-checklist.md)
  (**um** lugar; os dois revisores leem de lá).
- Padrão novo reutilizável → considere transformá-lo em skill (`.claude/skills/<nome>/SKILL.md`).
- Ao herdar este boilerplate num fork: revise os nomes de exemplo (`entity`), os valores neutros do
  dicionário e substitua os exemplos do [`GLOSSARY.md`](GLOSSARY.md) pelo vocabulário do seu produto.

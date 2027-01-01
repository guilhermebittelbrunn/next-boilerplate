# CLAUDE.md

Guia de entrada para o Claude Code neste repositório. **Curto de propósito**: este arquivo é sempre carregado (regras de ouro + mapa). As regras **por escopo** ficam em `CLAUDE.md` aninhados (`apps/api`, `apps/app`, `apps/web`, `packages`), que o Claude carrega automaticamente ao trabalhar naquela árvore. Os padrões detalhados (incl. design system/RHF) vivem em [`AGENTS.md`](AGENTS.md).

## O que é este repo

Monorepo **boilerplate full-stack** (fork customizado do next-forge) feito para gerar **vários forks de MVPs**. A regra mestra: **genérico no pacote, específico no app**. Não coloque domínio de um produto único dentro de `packages/*` (exceto pacotes de integração: `auth`, `email`, `payments`).

**Anti-padrões a evitar** (sempre): URL da API hardcoded fora do SDK/env tipado; texto de UI solto sem passar pelo sistema de traduções; lógica de autorização só no cliente (espelhe na API). Nomes de código em inglês; mudanças mínimas (não refatore fora da tarefa); respeite Biome/Ultracite (`pnpm check`/`pnpm fix`).

Stack: Turborepo + pnpm + Next.js (App Router) · Firebase (Auth + Firestore) · Stripe · Resend · i18n próprio · Biome/Ultracite · Vitest. Tudo escolhido para **começar de graça e escalar** (Vercel/Firebase/free tiers). Visão completa: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Mapa do repositório

| App | Caminho | Porta | Papel |
|-----|---------|-------|-------|
| `app` | `apps/app` | 3000 | Aplicação do usuário: dashboard, cadastro, **área admin** com impersonação. |
| `web` | `apps/web` | 3001 | Landing/CTA: marketing, SEO, performance, captação. |
| `api` | `apps/api` | 3002 | API HTTP (Next no servidor): guards → repositórios Firestore → DTOs. |
| `email` | `apps/email` | 3003 | Preview/dev dos templates de e-mail (React Email). |

| Package | O que é |
|---------|---------|
| `@repo/sdk` | **Fachada** de chamada à API (axios). O front nunca usa `fetch`/axios direto. |
| `@repo/design-system` | UI compartilhada (shadcn), tema, componentes `HookForm*` (RHF). |
| `@repo/internationalization` | Dicionário pt-br/en/es (sem terceiros). |
| `@repo/auth` | Firebase (Admin no server, client SDK), API estilo Clerk. |
| `@repo/payments` | Stripe (checkout, webhooks, planos). |
| `@repo/email` | Templates + envio via Resend. |
| `@repo/shared` | Utils transversais (`HTTP_STATUS`, `FormattedError`, mappers de data, etc.). |
| `@repo/analytics` · `@repo/security` · `@repo/seo` · `@repo/next-config` · `@repo/typescript-config` | Integrações e config compartilhadas. |

O que **ainda falta** no core está catalogado em [`specs/`](specs/README.md) — backlog de funcionalidades com evidência de mercado e status auditado contra o código.

## Comandos essenciais

```bash
pnpm dev            # sobe todos os apps via turbo (3000/3001/3002/3003)
pnpm --filter app dev   # sobe só um app (app | web | api | email)
pnpm check          # lint/format check (Biome fixado no lockfile) — rode antes de finalizar
pnpm unused         # dependência sem uso ou não declarada reprova; arquivo e export sem uso só avisam
pnpm fix            # auto-fix de lint/format
pnpm test           # Vitest em todos os workspaces (turbo)
pnpm test:changed   # só os testes que alcançam o que a branch mudou (docs/TESTING.md)
pnpm build          # build de produção (turbo; depende de test)
pnpm --filter app typecheck   # tsc --noEmit de um workspace
pnpm bump-ui        # re-sincroniza componentes shadcn no design-system
pnpm e2e            # suíte Playwright (apps/e2e): sobe emulador + api/app/web e roda os fluxos críticos
pnpm visual         # compara as seções do playground com as imagens de referência (Docker + JDK 21)
pnpm visual:update  # regrava as referências que mudaram
pnpm coverage       # cobertura Vitest consolidada do repo em coverage/ (sem limiar)
pnpm lighthouse     # Lighthouse mobile do build de produção da landing (medição, não gate)
pnpm crud           # gera um CRUD da organização (SDK, API, painel, i18n, testes)
pnpm crud:check     # gera numa cópia descartável e roda lint, typecheck e test
pnpm run env:doctor # confere as variáveis de ambiente dos três apps (--production, --connection)
pnpm kickoff        # formulário visual do começo de um fork (http://localhost:3010) → docs/product/
pnpm vercel:provision --name=<produto>   # simula os três projetos da Vercel a partir do .env.vercel; --apply envia (docs/FORKING.md §6)
pnpm --silent run production:smoke --help   # confere o produto publicado, de fora (docs/delivery/README.md)
pnpm fork:setup     # no fork: aplica o kickoff.json (nome, .firebaserc, README, .env); recusa no core
pnpm delivery:specs # no fork: cria as cinco specs da etapa de entrega (docs/delivery/README.md)
pnpm test:scripts   # testes de scripts/ (node --test)
pnpm core:status    # no fork: o que chegou no core e o que vai conflitar

pnpm turbo run lint typecheck test test:emulator   # os gates do job verify do CI, na mesma linha
```

`lint`, `typecheck` e `test` são tasks do turbo: cacheadas, paralelas e com `env: []` (herméticas em
relação a variáveis de ambiente). `lint` é task da **raiz** (`//#lint`) porque o Biome varre o repositório
inteiro a partir de um único `biome.jsonc`. Antes do `lint`, o turbo roda o `//#unused` (Knip), também da raiz. `test:emulator` é a exceção: roda a suíte da `apps/api` contra
os emuladores de Firestore e Storage (security rules, upload, expurgo), nunca vem do cache e **exige JDK
21**. `pnpm test` roda `test` e `test:emulator`; `pnpm turbo run test` e o `build` continuam sem Java.
A mesma linha roda os testes de `scripts/` (`//#test:scripts`). **O CI roda exatamente essa linha** — se passa no seu terminal, passa no GitHub Actions.
Nas etapas do fluxo, porém, o padrão é `pnpm test:changed`: a suíte completa fica com o CI, e o porquê está
em [`docs/TESTING.md`](docs/TESTING.md). O pipeline está
em [`.github/workflows/ci.yml`](.github/workflows/ci.yml) e descrito em [`docs/SETUP.md`](docs/SETUP.md). O
`pnpm e2e` fica fora dessa linha de propósito (precisa de JDK 21, browser e servidores de pé) e roda num job
próprio, `e2e`, em toda PR que não é só documentação. A comparação visual (`pnpm visual`) tem o job `visual`, só
em PR que mexe na aparência, e a diferença avisa sem reprovar.

Node `22.12.0` (ver `.nvmrc`), pnpm `10.19.0`. A API roda webhooks da Stripe localmente com `pnpm --filter api dev:with-stripe`.

## Regras de ouro (o essencial — detalhes nas cursor rules)

1. **SDK é a única porta para a API.** No front, chame `apiClient.<recurso>.<ação>()` (de `@/shared/lib/client`), nunca `fetch`/axios cru nem URL hardcoded.
2. **Nada de string de UI solta.** Todo texto visível (labels, placeholders, `aria-label`, toasts, colunas, confirmações) vem do dictionary `@repo/internationalization`. Use a skill [`/i18n-sync`](.claude/skills/i18n-sync/SKILL.md) para manter pt-br/en/es em paridade.
3. **Erros de API por código.** A API responde `{ error: { code: "FOO_BAR" } }`; o app mapeia `code` → texto via `apiErrors` (`translations/packages/shared/utils.ts`) + `FormattedError`/`handleClientError`. Nunca vaze stack trace como copy.
4. **Autorização espelhada na API.** Guards no servidor sempre (`requireCommonPanelApi`/`requireAdminApi`); UI oculta nunca é a única proteção.
5. **Firestore via repositório + mapper.** Estenda `BaseRepository<DTO>` e passe o mapper no `super` (`super(db, "tabela", mapper)`); normalize `Timestamp`→ISO no mapper, não no handler.
6. **Validação na borda da API** com Zod (`parseCreateX`/`parseUpdateX`) + helpers `parseRequestJson`, `omitUndefined`, `resolveIdFromContext`.
7. **Formulários e tabelas** usam os componentes compartilhados: `HookFormInput/Textarea/Select/Switch/DateInput/RadioGroup` e `Table` (com `searchFields`/`onRefresh`) do `@repo/design-system`; `Container`, `FormContainer` e `Footer` de `apps/app/shared/components/ui/`. Prop de erro é `error`, nunca `errorMessage`. Não reinvente primitivos.
8. **Hooks de dados**: listas `useListX` + `fetchXList`; por id `useFindXById` + `findXById` no mesmo arquivo, com `enabled` coerente. Toggle de `enabled` só faz `setQueryData` (sem `invalidateQueries`) e, no sucesso, tira do cache o detalhe inativo (`removeQueries`), que guarda a versão antiga.
9. **Nomes de arquivo (apps/app)**: módulos de feature em camelCase (`userFormFields.tsx`); componente React exportado em PascalCase. Variáveis de dictionary com nome descritivo (nunca `t`/`d`).
10. **Mudanças mínimas + Server Components por padrão.** `"use client"` só com estado/eventos/browser API. Não refatore arquivos fora da tarefa. Rode `pnpm check` antes de concluir.
11. **Quem executa o produto é o QA.** Fluxo que toca UI/layout (`apps/app`, `apps/web`, `packages/design-system`) não está pronto sem ser percorrido com a skill **`agent-browser`** (light + dark + mobile, 3 idiomas) — mas isso acontece **uma vez**, no `/test`, pelo `analista-qa`. O `/develop` faz smoke para se desbloquear; o `/review` lê código e roda os gates estáticos. Nenhum dos dois sobe app, dirige browser ou tira screenshot. O que a revisão não confirma lendo código vira a lista **"Verificar no `/test`"**, e afirmação herdada sem medição própria não conta como aprovada. Divisão e evidência na §7 de [`docs/review-checklist.md`](docs/review-checklist.md). A suíte E2E (`pnpm e2e`, Playwright) roda no CI como rede de regressão dos fluxos críticos e não substitui essa passada: ela confere que o fluxo funciona, não julga tema, responsivo nem layout.
12. **Interface segue o contrato de [`docs/DESIGN.md`](docs/DESIGN.md).** Um acento só (`--primary`), tokens em vez de valor solto, `pressable` em todo clicável, nada de `transition-all` nem animação em ação de teclado, estados vazio/carregando/erro em toda tela com dados, e o gate de 6 perguntas antes de dizer "pronto". Toast só por `useAlert()` (Sonner); antd não faz mais parte do stack.

**Referência viva**: o CRUD de exemplo `entity` cobre o slice inteiro de ponta a ponta — use como template:
- API: `apps/api/app/(routes)/entities/`, `apps/api/(shared)/repositories/entity.repository.ts`, `.../mappers/entity.mapper.ts`, `.../validation/entity.schema.ts`
- SDK: `packages/sdk/src/actions/entity/action.ts`, tipos em `packages/sdk/src/types`
- App: `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/`
- i18n: `packages/internationalization/translations/apps/app/pages/common/entities.ts`

## Onde olhar antes de codar

> As regras por escopo são `CLAUDE.md` aninhados — **carregados automaticamente** quando o Claude trabalha naquela pasta. Você não precisa abrir manualmente; estão listados aqui só para referência.

| Vai mexer em… | Regras (auto-carregadas) |
|---------------|------|
| `apps/app` (rotas, UI, hooks) | [`apps/app/CLAUDE.md`](apps/app/CLAUDE.md) |
| `apps/web` (landing, SEO) | [`apps/web/CLAUDE.md`](apps/web/CLAUDE.md) |
| `apps/api` (rotas, guards, repos) | [`apps/api/CLAUDE.md`](apps/api/CLAUDE.md) |
| `packages/*` | [`packages/CLAUDE.md`](packages/CLAUDE.md) |
| Layout, visual, movimento de qualquer tela | [`docs/DESIGN.md`](docs/DESIGN.md) (contrato de design: tokens, regras de componente, gate antes de "pronto") |
| Design system / formulários RHF | seção "Design system — inputs e formulários" em [`AGENTS.md`](AGENTS.md) |
| Rodar ou escrever testes | [`docs/TESTING.md`](docs/TESTING.md) (o que roda em cada etapa, o roadmap de testes) |
| Revisar um diff | [`docs/review-checklist.md`](docs/review-checklist.md) (fonte única das invariantes) |
| Planejar/analisar uma tarefa | [`docs/feature-analysis-guide.md`](docs/feature-analysis-guide.md) |
| Decidir **o que** construir | [`specs/README.md`](specs/README.md) + [`specs/BACKLOG.md`](specs/BACKLOG.md) (backlog de funcionalidades) |
| Entregar um produto (fork) | [`docs/delivery/README.md`](docs/delivery/README.md) (etapa obrigatória, `/deliver`) + [`docs/templates/README.template.md`](docs/templates/README.template.md) (README de todo fork segue este modelo) |
| Qualquer coisa | este `CLAUDE.md` (sempre carregado) + `.claude/rules/*` |

## Trabalhando com IA neste repo

Hub do ferramental: [`docs/AI-WORKFLOW.md`](docs/AI-WORKFLOW.md).

### Pipeline de tarefas — [`docs/TASK-PIPELINE.md`](docs/TASK-PIPELINE.md)

```
/spec  →  /analyze  →  /develop  →  /review  →  /test  →  /spec --close   (+ opcionais: /observe · /mediate)
descobrir  planejar     implementar   revisar     QA        fecha a spec na mesma branch
   ↑                                                              │
   └────────── merge em main · /spec --sync confirma e audita ────┘

/cycle — a linha inteira numa tacada, sem parar para perguntar (não commita)
```

O ciclo começa no **backlog de funcionalidades** ([`specs/`](specs/README.md)): o `/spec` varre o repo,
confronta com padrões de mercado e escreve as specs; você aprova uma e roda **`/analyze <nome-da-spec>`**
(o nome da spec é o argumento padrão). No fim, ainda na branch da feature, `/spec --close` confere o corte
no código e move a spec para `docs/features/<slug>/spec.md`, então a PR já leva o backlog atualizado; depois
do merge, `/spec --sync` audita o backlog inteiro contra o código — é isso que faz disso um **loop**, e não
uma lista de desejos. Spec responde *o quê/por quê*; o plano do `/analyze`
responde *como*. **`specs/` contém só o que não foi entregue**; o ciclo de vida completo está em
[`specs/README.md`](specs/README.md).

Cada comando roda no loop principal (pergunta antes de decidir) e aciona um subagent
(`estrategista-produto`, `planejador-tarefa`, `desenvolvedor`, `revisor-codigo`, `analista-qa`). O estado da tarefa vive em
`docs/features/<slug>/` (versionado — é o histórico de como a feature foi construída): `STATE.md` é o gate,
e cada etapa deixa um handoff conciso para a seguinte. Gate sequencial com bypass via `--force`.

**`/cycle`** roda a linha inteira sozinho, para quando você **não vai acompanhar**: decide pela recomendação
da spec → padrão do repo → menor raio de impacto, e junta tudo num relatório final com as alternativas que
descartou. Pendências que exigem infra externa vão para [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md).
⛔ Ele **não commita nem cria branch** — rodar o `/cycle` não é aprovação de commit.

**`/kickoff`** é o **começo de um fork**: o formulário do `pnpm kickoff` descreve produto, domínio, telas e
marca (com pré-visualização ao vivo e o prompt de design para o Claude Design) e salva em `docs/product/`; o
comando lê isso, completa as lacunas e gera as specs do MVP, mais as cinco da etapa de entrega
(`pnpm delivery:specs`). Depois o `pnpm fork:setup` aplica o kickoff ao
repositório do produto. Passo a passo em [`docs/FORKING.md`](docs/FORKING.md) §0 e §1.

**`/deliver`** é a **etapa de entrega**, obrigatória antes da entrega final de todo fork: segurança, infra e
hardening, qualidade do produto, documentação e políticas legais, cada parte com a sua especificação em
[`docs/delivery/`](docs/delivery/README.md), e um relatório versionado em `docs/delivery/reports/<data>/`.
Ele audita e registra; não corrige código nem commita. No backlog do fork as cinco partes são as specs
`launch-*`, que passam pelo pipeline e corrigem o que reprovar. O README de todo fork segue
[`docs/templates/README.template.md`](docs/templates/README.template.md), sempre.

Apoio: [`docs/feature-analysis-guide.md`](docs/feature-analysis-guide.md) (roteiro de análise + formato dos
critérios de aceite) · [`docs/review-checklist.md`](docs/review-checklist.md) (**fonte única** do que a
revisão cobra) · [`docs/GLOSSARY.md`](docs/GLOSSARY.md) (vocabulário do boilerplate).

Regras sempre em contexto: [`.claude/rules/git-commits.md`](.claude/rules/git-commits.md) (⛔ nunca commitar
em `main`/`production`; só o `revisor-codigo` cria branch e valida o nome dela; push só com seu "sim"),
[`.claude/rules/code-comments.md`](.claude/rules/code-comments.md) (o padrão é **não** comentar; nunca citar
os artefatos do fluxo no código) e
[`.claude/rules/writing-skills.md`](.claude/rules/writing-skills.md) (`humanizer` no que vira arquivo,
`caveman` no que fica na conversa — e a fronteira entre os dois).

### Skills do projeto (digite `/` para invocar)

- **`/market-research`** — pesquisa de mercado **com fontes** para decidir se uma feature merece entrar no core (prevalência entre starters, exigência de provedor/lei, custo herdado pelos forks); grava nota citável em `specs/reference/research/`.
- **`/spec-audit`** — reconcilia o backlog `specs/` com a realidade do código (fecha o loop; é o motor do `/spec --close` e do `/spec --sync`).
- **`/new-crud`** — scaffold de um CRUD vertical completo (SDK → API → app → i18n), seguindo o padrão `entity`; recurso da organização sai do `pnpm crud`.
- **`/new-api-route`** — cria rota na `apps/api` (validação, guard, repo+mapper, `error.code`).
- **`/i18n-sync`** — adiciona/valida chaves nos 3 idiomas + `apiErrors` (com teste de paridade determinístico).
- **`/payments-flow`** — fluxo de assinatura Stripe (planos, checkout, portal, webhook). Ver [`docs/PAYMENTS.md`](docs/PAYMENTS.md).
- **`/write-tests`** — testes Vitest (schema, mapper, rota, hook, componente) no setup do repo. Sempre no **nível mais barato que prova o comportamento**: teste que exige emulador ou app de pé só quando a infra for o objeto do teste.
- **`caveman`** — modo comprimido para a **conversa** (retorno de subagent, mensagem de comando). Nunca em arquivo, código ou commit; o par dela é a `humanizer` (global), obrigatória antes de salvar prosa. Regra em [`.claude/rules/writing-skills.md`](.claude/rules/writing-skills.md).
- **`agent-browser`** — automação de browser para **validar layouts e fluxos** (QA/dogfooding). Dono exclusivo é o `analista-qa`, no `/test` (ver regra de ouro 11).
- **`brag-slim`** — vídeo de demonstração do produto (20 s, trilha própria, `ffmpeg`), baixado de [latent-spaces/brag](https://github.com/latent-spaces/brag) (MIT). Usado na parte 4 do `/deliver`, a partir das telas de `pnpm --filter e2e showcase` (só emulador). Saída em `brag-output/` (ignorado); entregáveis em `apps/web/public/showcase/`.
- **`vercel-react-best-practices`** — guia de performance React/Next (auto-aciona ao escrever/refatorar componentes, data fetching, bundle).
- **`ponytail`** — modo do `/develop`: a menor mudança que resolve a tarefa inteira, reaproveitando o que o repo já tem. Atalho deliberado vai para o handoff, não para comentário.
- **`hallmark`** — criação de tela ou componente novo no `/develop`, com `docs/DESIGN.md` como sistema travado; o `sloplint` dela confere o `.tsx` sem subir app.
- **`impeccable`** — `audit`/`critique` das telas do diff no `/test`, medidos com `agent-browser`. Só os comandos de leitura.
- **`security-audit`** — revisão de segurança focada no diff, em modo de orientação, no `/review`. A auditoria completa só no `/deliver`, com confirmação.
- **Skills de design** — o mapa de qual usar em cada etapa está na seção 1 de [`docs/DESIGN.md`](docs/DESIGN.md):
  - `anti-ui-slop` (Uizze) — roteiro para desenhar/redesenhar uma tela: propósito, contrato curto, estados, renderizar e olhar.
  - `thinkui` + `thinkui-anti-slop` — evidência de telas reais por MCP (pago, opcional) e o gate final de 6 perguntas.
  - `design-taste-frontend-v1` (Taste Skill) — mostradores de variação/movimento/densidade e a lista de "tells" de IA proibidos. Só por nome (`/design-taste-frontend-v1`).
  - `emil-design-eng`, `animate`, `choreograph`, `review-animations`, `improve-animations`, `find-animation-opportunities`, `remove-animations`, `animation-performance`, `animation-vocabulary`, `break-ui`, `mobile-native`, `ask-sonner`, `pick-ui-library` (Emil Kowalski) — movimento, toque, polimento, pior caso, escolha de lib.
  - `web-design-guidelines` (Vercel) — revisão de código de UI contra as Web Interface Guidelines, com as regras versionadas em `references/command.md`.
  - `founder-*` (11 skills do Founder Skill) — testar a ideia antes de construir: board, concorrentes, painel de compradores, preço, oferta, CFO, marketing, marca, operação, lançamento e plano. Úteis no começo de um fork, junto do `/kickoff`.
- **`frontend-design`** — direção de design visual ao criar/reformular UI. Onde divergir de `docs/DESIGN.md`, o contrato vence.
- **`copywriting`** — copy de marketing (landing/CTA da `apps/web`).
- **`brainstorming`** — explora intenção/requisitos e gera o design **antes** de implementar (gate de aprovação para features/componentes novos).
- **`ui-ux-pro-max`** — base de design UI/UX (estilos, paletas, tipografia, guidelines) para consulta. Onde divergir de `docs/DESIGN.md`, o contrato vence.
- **`seo-audit`** — auditoria de SEO técnico/on-page (útil na `apps/web`).
- **`ai-seo`** — otimização de conteúdo para AI search / citação por LLMs (AEO/GEO), na `apps/web`.
- Agente **`code-reviewer`** — revisão **read-only** avulsa, afinada às convenções deste repo (peça "revise o diff"). Aplica o mesmo checklist do `revisor-codigo`, mas não edita arquivos, não toca na branch e não executa o produto.
- Skills globais úteis: `/code-review`, `/security-review`, `/verify`.

## Pipeline de agentes

```
/spec  →  /analyze  →  /develop  →  /review  →  /test  →  /spec --sync <slug>   (+ /observe · /mediate)
descobrir  planejar     implementar   revisar     QA        fecha a spec na própria branch

/cycle: a linha inteira numa tacada, sem parar para perguntar (não commita)
```

O ciclo começa no backlog de [`specs/`](specs/README.md). Cada comando aciona um subagent
(`estrategista-produto`, `planejador-tarefa`, `desenvolvedor`, `revisor-codigo`, `analista-qa`) e deixa o estado em
`docs/features/<slug>/`. Roteiro completo em [`docs/TASK-PIPELINE.md`](docs/TASK-PIPELINE.md). O que a revisão
cobra: [`docs/review-checklist.md`](docs/review-checklist.md).

Regras sempre em contexto:

- [`.claude/rules/git-commits.md`](.claude/rules/git-commits.md): nunca commitar em branch protegida; commit e push
  só com aprovação.
- [`.claude/rules/code-comments.md`](.claude/rules/code-comments.md): o padrão é não comentar; nunca citar os
  artefatos do fluxo no código.
- [`.claude/rules/writing-skills.md`](.claude/rules/writing-skills.md): `humanizer` no que vira arquivo, `caveman`
  no que fica na conversa.
- [`.claude/rules/board-mode.md`](.claude/rules/board-mode.md): o que muda quando um comando recebe
  `--board <card-id>`.

As skills do pipeline ficam em `.claude/skills/`. As de terceiros estão fixadas em `.claude/skills-lock.json`.
Depois de instalar o pipeline, rode `/adapt-pipeline` uma vez para gravar a stack deste repositório nos agents.

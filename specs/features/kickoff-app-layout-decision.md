---
id: kickoff-app-layout-decision
title: Kickoff decide e registra o modo de uso do fork antes das specs
status: proposed
value: alto
effort: M
audience: dx
area: [scripts/kickoff, .claude/commands, docs]
mode: ambos
depends_on: [app-layout-single-domain]
contends_on: [scripts/kickoff/documents.mjs, scripts/kickoff/public/app.js, scripts/kickoff/kickoff.schema.json]
feature: -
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
> - **Status:** `proposed` · valor alto · esforço M · dx
> - **Próximo passo:** aguardando triagem; depois `/analyze kickoff-app-layout-decision`. A dependência
>   (`app-layout-single-domain`) está no código da branch `feat/app-layout-single-domain` e chega a `main` com o merge
>   dela. Continua esperando [`kickoff-market-fields`](kickoff-market-fields.md) fechar, porque as duas mexem nos mesmos
>   arquivos do kickoff.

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
  desde [`app-layout-single-domain`](../../docs/features/app-layout-single-domain/spec.md). A descrição do schema é o que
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
  [`single-layout-top-navigation`](../../docs/features/single-layout-top-navigation/spec.md): no `single`, a área comum
  troca a barra lateral por um cabeçalho de site (`apps/app/shared/components/ui/TopNavbar.tsx`) que mostra até quatro
  links contando o Início (`TOP_NAV_INLINE_LEAF_LIMIT`, `apps/app/shared/lib/topNavItems.ts:4`); do quinto em diante,
  os links vão para um menu "Mais". O item Equipe ocupa uma dessas vagas quando organizações estão ligadas
  (`isOrganizationMembersEnabled()`, `(common)/routes.tsx:39`). O `docs/FORKING.md:404-407` já diz que um fork com
  muitas telas na área comum pode preferir o `split`. É o critério concreto para a recomendação do Passo 1.
- **Lacuna:** o fluxo não pergunta o modo de uso, não grava a confirmação e não condiciona as specs a ela.

## Evidência de mercado

- Ferramenta própria do repositório, sem comparação externa. A justificativa é interna: o modo de uso entra no core
  com [`app-layout-single-domain`](../../docs/features/app-layout-single-domain/spec.md), e o usuário pediu em 2026-12-17 que a escolha seja
  validada por ele antes de construir cada fork.

## Proposta — corte de MVP

- [ ] O formulário do `pnpm kickoff` tem a escolha "Como o produto roda", com duas opções: "Landing e painel
      separados" (`split`) e "Tudo num endereço só" (`single`). Cada opção mostra, em uma linha, o que muda: endereços,
      deploys e onde ficam as telas do usuário.
- [ ] O campo de cobrança passa a se chamar pelo que faz (cobrança ligada ou desligada) e deixa de falar em navegação.
- [ ] O `kickoff.json` guarda o modo de uso e a confirmação (data e um campo que diz se a pessoa validou), numa versão
      nova do formato. Um arquivo da versão 2 abre como `split` não confirmado, sem perder nada.
- [ ] O `PRODUCT.md` abre com um bloco "Como o produto roda": modo de uso, cobrança, endereços previstos, deploys,
      variáveis e o estado da validação ("a validar" ou "validado em <data>").
- [ ] O `SCREENS.md` rotula as telas do usuário conforme o modo: "Painel do usuário" em `split`, "Área do usuário" em
      `single`. As telas do admin continuam no `/admin` nos dois.
- [ ] O `/kickoff`, no Passo 1, recomenda um modo com o motivo, a partir do formulário: número de telas do usuário,
      organizações ligadas, quantidade de módulos e telas só de admin. A pergunta mostra a recomendação como primeira
      opção e as consequências das duas.
- [ ] Sem o modo confirmado, o `/kickoff` não passa para o Passo 4 e diz o motivo. Uma confirmação gravada não é
      perguntada de novo, a não ser que a pessoa mude o modo no formulário.
- [ ] O Passo 3 lista `NEXT_PUBLIC_APP_LAYOUT` com o valor escolhido, o significado de `NEXT_PUBLIC_APP_URL` naquele
      modo e os projetos de deploy que o fork vai precisar.
- [ ] O Passo 4 passa o modo ao `estrategista-produto`, e as specs geradas dizem em que área cada tela mora.
- [ ] O schema, o `FORKING.md` §0 e os testes do kickoff cobrem a versão nova, a leitura da versão 2 e o bloco do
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
- A spec [`kickoff-market-fields`](kickoff-market-fields.md) mexe nos mesmos arquivos do kickoff. As duas não devem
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

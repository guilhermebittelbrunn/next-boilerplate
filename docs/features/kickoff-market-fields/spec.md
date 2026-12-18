---
id: kickoff-market-fields
title: Mercado e monetização no kickoff.json, com o formato versionado como contrato
status: done
value: alto
effort: M
audience: dx
area: [scripts/kickoff, .claude/commands, docs]
mode: ambos
depends_on: []
contends_on: [scripts/kickoff/documents.mjs, scripts/kickoff/public/app.js]
feature: kickoff-market-fields
updated: 2026-12-17
---

# Mercado e monetização no kickoff.json, com o formato versionado como contrato

> **Resumo**
> - **O quê:** o `kickoff.json` passa a guardar países, idiomas de lançamento, modelo de monetização estruturado,
>   planos e preços, palavras-chave por idioma e o veredito da validação; o formulário do `pnpm kickoff` e o
>   `PRODUCT.md` mostram esses campos, e o formato ganha versão nova com leitura do formato antigo.
> - **Por quê:** hoje esses dados só cabem em texto livre (`pricing`, `competitors`) ou não cabem em lugar nenhum, e o
>   `kickoff.json` é o único contrato entre o repositório de prototipação de ideias e o fork.
> - **Status:** `done` · valor alto · esforço M · dx. As rodadas 1 e 2 entraram em `main` pela PR #96 (`39ea92b`); a
>   rodada 3, que corrige a seleção do preço depois de renomear um plano, está na branch `feat/app-layout-single-domain`.
>   O `/test` da rodada 3 passou com 18 critérios aprovados. Conferência no fim deste arquivo.
> - **Próximo passo:** nenhum nesta spec. O `/spec --sync` confirma o merge da branch e o CI.

## Problema

Quem mantém vários forks decide preço, idioma e mercado antes de abrir o fork, numa etapa de validação fora deste
repositório. Quando o fork nasce, essas decisões precisam chegar ao `/kickoff` e ao `estrategista-produto` como dado,
não como parágrafo. Hoje o `kickoff.json` tem um único idioma, nenhum país, nenhuma palavra-chave, nenhum veredito, e o
modelo de cobrança se resume a `mode` (que é modo de navegação, não de cobrança) mais um texto livre de preço. O próprio
`/kickoff` pede para trazer planos e preço ao `kickoff.json`, e não há campo para isso. Sem contrato versionado, qualquer
mudança no formato quebra em silêncio quem gera o arquivo fora daqui.

## O que já existe no repo

- `scripts/kickoff/documents.mjs:4`: `KICKOFF_VERSION = 1`. `normalizeKickoff` (`:531-556`) força a versão atual e só
  migra `entity.description` para `role` (`:547`).
- `scripts/kickoff/documents.mjs:93-132`: `createEmptyKickoff` é a única definição do formato. `product` tem `mode`
  (`subscription`/`simple`), `pricing` (texto livre), `competitors` (texto, um por linha) e um único `defaultLocale`
  (`pt-br`/`en`/`es`). Não existe schema Zod, JSON Schema nem tipo TS.
- `scripts/kickoff/documents.mjs:524-529`: `buildDocuments` regrava `PRODUCT.md`, `DOMAIN.md`, `SCREENS.md` e
  `DESIGN-PROMPT.md` a cada salvamento.
- `scripts/kickoff/__tests__/documents.test.mjs` e `server.test.mjs`: testes `node --test`, fora do `pnpm test` e do CI.
- `.claude/commands/kickoff.md:81-89`: sugere rodar as skills `founder-*` e trazer promessa, voz, planos e preço ao
  `kickoff.json`, sem campo onde guardá-los.
- `packages/next-config/product-mode.ts:12-25`: `mode` decide navegação (painel × landing), não o modelo de cobrança.
  *Nota da auditoria de 2026-12-17:* deixou de valer na branch de `app-layout-single-domain`. O comentário do arquivo
  (`:1-12`) passou a tratar `mode` só como interruptor da cobrança, e a navegação foi para `NEXT_PUBLIC_APP_LAYOUT`. A
  descrição de `product.mode` no `kickoff.schema.json:23` ainda diz o contrário; a correção está no corte de
  [`kickoff-app-layout-decision`](../kickoff-app-layout-decision/spec.md).
- **Lacuna:** campos estruturados de mercado e monetização, e um contrato de formato com versão e migração.

## Evidência de mercado

- Não é tema de prevalência entre starters: o kickoff é ferramenta própria deste repositório. A justificativa é interna:
  o arquivo é o ponto de entrada do fork e vira o insumo das specs.
- Os modelos de monetização que o formato precisa nomear são os que o core cobre ou passa a cobrir: assinatura
  (`billing-subscription`), compra avulsa (`one-time-purchase`), créditos ([`usage-credits`](../../features/usage-credits/spec.md)),
  freemium por limite ([`plan-usage-limits`](../../features/plan-usage-limits/spec.md)) e anúncios (sem suporte no core; ver
  [nota](../../../specs/reference/research/portfolio-validation-and-monetization.md)).
- Os idiomas válidos são os três do dicionário (`pt-br`, `en`, `es`).

## Proposta — corte de MVP

- [x] O formulário do `pnpm kickoff` coleta e salva: países-alvo; idiomas de lançamento (um ou mais dos três, com o
      padrão entre eles); modelo de monetização como escolha múltipla entre assinatura, pagamento único, créditos,
      freemium com limites e anúncios; planos com nome, preço, moeda, intervalo e o que cada um libera; palavras-chave
      por idioma; e o veredito da validação (seguir, pivotar ou parar), com data e uma linha de justificativa.
- [x] O `PRODUCT.md` gerado mostra esses campos numa seção própria, e o `DESIGN-PROMPT.md` passa a citar os idiomas de
      lançamento.
- [x] O formato tem versão nova; um `kickoff.json` da versão 1 abre no formulário sem perder nada, e o texto livre de
      `pricing` e `competitors` continua visível até a pessoa migrar.
- [x] O formato é publicado como contrato legível por outra ferramenta (um schema versionado no repositório), e um
      `kickoff.json` inválido é recusado com mensagem que aponta o campo.
- [x] Os testes do kickoff cobrem a leitura da versão 1, a validação e os documentos novos.

### Fora do corte

- Ler os arquivos de `founder/` ou de `docs/product/research/` para preencher o formulário: é
  [`kickoff-dossier-import`](../../features/kickoff-dossier-import/spec.md).
- Gravar os planos no Dashboard da Stripe a partir do arquivo: a Stripe continua sendo a fonte do catálogo
  (`pricing-page-catalog`).
- Mudar `NEXT_PUBLIC_PRODUCT_MODE` ou as variáveis do fork a partir do arquivo: o `/kickoff` lista, não grava `.env`.
- Pôr os testes do kickoff no CI: decisão separada, já registrada como fora de escopo no `AUDIT.md`.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | nenhum |
| `apps/web` | nenhum |
| `packages/*` | nenhum |
| Ferramental | formulário, gerador de documentos e testes do `scripts/kickoff/`; o `/kickoff` passa a citar os campos novos |
| Infra/env | nenhuma |

## Riscos e trade-offs

- Um contrato publicado prende o formato: mudar campo vira mudança de versão com migração, nos dois repositórios.
- Campos demais no formulário afastam quem só quer descrever o produto. Os campos novos precisam ser opcionais.
- Palavras-chave e países sem uso no fork viram dado morto. O consumidor deles é o `/kickoff --specs` (landing, SEO,
  preços); se a importação não vier, o valor cai.

## Sinais de pronto

- Um fork abre o formulário, escolhe "créditos" e "assinatura", dois idiomas e três palavras-chave por idioma, salva, e
  o `PRODUCT.md` mostra tudo.
- Um `kickoff.json` da versão 1 abre sem erro e é salvo na versão nova.
- Um arquivo com moeda ou idioma inválido é recusado com o nome do campo.

## Decisões

Tomadas pelo usuário na triagem de 2026-12-04.

- **O contrato é um JSON Schema versionado no repositório**, porque o outro lado é um repositório diferente e pode não
  ser TypeScript.
- **O veredito fica no `kickoff.json`**, com valor, data e uma linha de justificativa; o texto longo fica no dossiê.

## Conferência da entrega

Fechada em 2026-12-17 pelo `/spec --close`, na branch `feat/app-layout-single-domain`. O código das rodadas 1 e 2 está
em `main` desde a PR #96 (`39ea92b`). A rodada 3 mexe em `scripts/kickoff/documents.mjs`, `scripts/kickoff/public/app.js`
e no teste do kickoff, e ainda não tem commit. As âncoras abaixo valem para o working tree desta branch.

| item do corte | evidência |
|---------------|-----------|
| O formulário coleta e salva países, idiomas de lançamento, modelos de cobrança, planos, palavras-chave e veredito | etapa "Mercado e preço" em `scripts/kickoff/public/app.js:47-48`; países em `:278`, idiomas em `:279`, modelos em `:259`, planos (nome, preço, moeda, intervalo, o que libera) em `:227-240`, palavras-chave por idioma em `:264-267`, veredito, data e justificativa em `:312-314`; formato vazio em `scripts/kickoff/documents.mjs:219-225`; gravação em `scripts/kickoff/server.mjs:134-145` |
| `PRODUCT.md` com seção própria e `DESIGN-PROMPT.md` com os idiomas de lançamento | `buildMarketSection` em `scripts/kickoff/documents.mjs:290-341`, chamada em `:376`; idiomas no prompt em `:665` |
| Versão nova, com o arquivo da versão 1 aberto sem perda e o texto livre ainda visível | `KICKOFF_VERSION = 2` em `scripts/kickoff/documents.mjs:4`; `normalizeKickoff` em `:718-755` (versão em `:728`, mercado em `:701-716`); `pricing` antigo no `PRODUCT.md` em `:311-313` e no formulário em `app.js:245-247`; `competitors` no `PRODUCT.md` em `documents.mjs:374` e no formulário em `app.js:197` |
| Contrato publicado no repositório, e arquivo inválido recusado com o caminho do campo | `scripts/kickoff/kickoff.schema.json:3` (`$id`) e `:9-10` (`version` fixa em 2); validador sem dependência em `scripts/kickoff/validate.mjs:110`; recusa ao salvar em `server.mjs:136-139` e `:209-211` (`400 INVALID_KICKOFF` com `issues`); `--render` sai com código 1 e lista os campos em `:302-316` |
| Testes cobrem a versão 1, a validação e os documentos novos | `scripts/kickoff/__tests__/documents.test.mjs:222` (versão 1), `:287` (`PRODUCT.md`), `:303` (`DESIGN-PROMPT.md`); `validate.test.mjs:78` e `:89`; `server.test.mjs:169`. `pnpm kickoff:test` rodado neste fechamento: 44 de 44 |

A rodada 3 corrigiu o defeito que bloqueou o `/test` da rodada 2: num plano novo, depois de digitar o nome e apertar
Tab, o preço digitado se juntava ao `0` inicial (`19` gravava R$ 190,00). `caretToRestore`
(`scripts/kickoff/documents.mjs:72-83`) copia a seleção do campo focado e, num campo numérico alcançado a partir de
outro campo, pede a seleção inteira. `rerenderKeepingFocus` (`scripts/kickoff/public/app.js:1298-1311`) aplica isso
depois de redesenhar o formulário. O `caretToRestore` tem teste próprio em `documents.test.mjs:334-381`.

**`/test` da rodada 3:** 18 critérios aprovados, nenhum reprovado, nenhum não verificado
(`docs/features/kickoff-market-fields/test/report.md:349`). Da lista "Verificar no `/test`", 6 itens confirmados e 1
sugestão. `pnpm check` limpo.

**Deriva:** nenhuma no corte. O idioma padrão fica travado na lista de idiomas de lançamento
(`app.js:279`, `documents.mjs:704-706`); o `develop/handoff.md` registrou isso como desvio, e cabe no corte.

**Pendências de infra:** nenhuma. Sem variável nova, sem dependência nova, nada no `docs/PRE-PRODUCTION.md`.

**Registrado sem bloquear:**

- 🟢 Sugestão do `/test`: clicar no preço logo depois de renomear o plano seleciona o valor inteiro, em vez de pôr o
  cursor no ponto do clique. Com `1234` no campo, o clique no fim seguido de `5` grava R$ 5,00. O input `number` não
  expõe a posição do cursor, e no caso comum (plano novo com preço `0`) substituir é o que a pessoa quer. A saída
  sugerida é guardar que o foco chegou por mouse (`pointerdown` antes do `change`) e não selecionar nesse caso.
- Fora do diff: `scripts/kickoff/server.mjs:296` imprime "salva em docs/product/" mesmo com `KICKOFF_PRODUCT_DIR`
  apontando para outro diretório. Os arquivos vão para o diretório certo; só a mensagem usa a constante
  `PRODUCT_DIR` em vez do diretório resolvido.
- `pnpm kickoff:test` continua fora do CI e do `pnpm test`, como a seção "Fora do corte" decidiu. Quem altera
  `scripts/kickoff/` precisa rodar os testes à mão.

PR: pendente de merge.

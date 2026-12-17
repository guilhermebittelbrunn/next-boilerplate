---
id: kickoff-market-fields
title: Mercado e monetização no kickoff.json, com o formato versionado como contrato
status: in-progress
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
> - **Status:** `in-progress` · valor alto · esforço M · dx. O código do corte inteiro entrou em `main` pela PR #96
>   (`39ea92b`), mas o `/test` ficou bloqueado: num plano novo, depois de digitar o nome e apertar Tab, o preço
>   digitado se junta ao `0` inicial (`19` grava R$ 190,00), porque o foco devolvido depois de redesenhar o formulário
>   não seleciona o conteúdo do campo (`scripts/kickoff/public/app.js:1297-1305`).
> - **Próximo passo:** corrigir o foco no `/review` da feature (rodada 3), repetir o `/test` e fechar com
>   `/spec --close`. O estado da feature está em `docs/features/kickoff-market-fields/STATE.md`.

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
  [`kickoff-app-layout-decision`](kickoff-app-layout-decision.md).
- **Lacuna:** campos estruturados de mercado e monetização, e um contrato de formato com versão e migração.

## Evidência de mercado

- Não é tema de prevalência entre starters: o kickoff é ferramenta própria deste repositório. A justificativa é interna:
  o arquivo é o ponto de entrada do fork e vira o insumo das specs.
- Os modelos de monetização que o formato precisa nomear são os que o core cobre ou passa a cobrir: assinatura
  (`billing-subscription`), compra avulsa (`one-time-purchase`), créditos ([`usage-credits`](../../docs/features/usage-credits/spec.md)),
  freemium por limite ([`plan-usage-limits`](../../docs/features/plan-usage-limits/spec.md)) e anúncios (sem suporte no core; ver
  [nota](../reference/research/portfolio-validation-and-monetization.md)).
- Os idiomas válidos são os três do dicionário (`pt-br`, `en`, `es`).

## Proposta — corte de MVP

- [ ] O formulário do `pnpm kickoff` coleta e salva: países-alvo; idiomas de lançamento (um ou mais dos três, com o
      padrão entre eles); modelo de monetização como escolha múltipla entre assinatura, pagamento único, créditos,
      freemium com limites e anúncios; planos com nome, preço, moeda, intervalo e o que cada um libera; palavras-chave
      por idioma; e o veredito da validação (seguir, pivotar ou parar), com data e uma linha de justificativa.
- [ ] O `PRODUCT.md` gerado mostra esses campos numa seção própria, e o `DESIGN-PROMPT.md` passa a citar os idiomas de
      lançamento.
- [ ] O formato tem versão nova; um `kickoff.json` da versão 1 abre no formulário sem perder nada, e o texto livre de
      `pricing` e `competitors` continua visível até a pessoa migrar.
- [ ] O formato é publicado como contrato legível por outra ferramenta (um schema versionado no repositório), e um
      `kickoff.json` inválido é recusado com mensagem que aponta o campo.
- [ ] Os testes do kickoff cobrem a leitura da versão 1, a validação e os documentos novos.

### Fora do corte

- Ler os arquivos de `founder/` ou de `docs/product/research/` para preencher o formulário: é
  [`kickoff-dossier-import`](../../docs/features/kickoff-dossier-import/spec.md).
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

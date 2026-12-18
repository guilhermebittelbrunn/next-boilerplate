---
id: plan-usage-limits
title: Limites numéricos por plano, para freemium com teto e convite ao upgrade
status: done
value: médio
effort: M
audience: produto
area: [packages/sdk, apps/api, apps/app, packages/internationalization, docs]
mode: subscription
depends_on: []
contends_on: [apps/api/(shared)/lib/plan-access.ts, packages/sdk/src/types/payments/plan-access.ts, apps/app/shared/components/ui/PlanGate.tsx]
feature: plan-usage-limits
updated: 2026-12-17
---

# Limites numéricos por plano, para freemium com teto e convite ao upgrade

> **Resumo**
> - **O quê:** cada plano, inclusive o gratuito (sem assinatura), pode ter um teto numérico por recurso, por exemplo
>   "3 registros no gratuito, 100 no Pro"; a API recusa a criação acima do teto com um código próprio e a app mostra o
>   uso e o convite para subir de plano.
> - **Por quê:** o acesso por plano de hoje é sim ou não; freemium, o modelo mais comum de entrada para app pequeno,
>   precisa de "pode usar, até tanto".
> - **Status:** `done` (fechada na branch em 2026-12-17; em `main` pela PR #96, `39ea92b`) · valor médio · esforço M · produto
> - **Próximo passo:** nenhum. O `/spec --sync` de 2026-12-17 confirmou o merge e o CI verde nos seis jobs

## Problema

O `plan-entitlements` resolve "este recurso exige assinatura" e "este recurso exige o plano Pro". Não resolve "o
gratuito cria até 3, o Pro até 100". Sem isso, o fork que quer freemium escolhe entre bloquear tudo (e perder o
usuário que queria experimentar) ou liberar tudo (e não ter motivo para pagar). Cada fork que escrever o próprio teto
vai contar no cliente ou esquecer a corrida entre duas criações simultâneas.

## O que já existe no repo

- `packages/sdk/src/types/payments/plan-access.ts`: `planAccessDenial(access, requirement)` decide por recurso, sem
  número; a exigência é `{ feature?: string }`.
- `apps/api/(shared)/lib/plan-access.ts:26-51`: `toPlanAccess` e `refusePlanAccess` (`403 PLAN_SUBSCRIPTION_REQUIRED` /
  `PLAN_FEATURE_REQUIRED`); a imposição só liga com cobrança configurada.
- `apps/api/app/(guards)/plan.ts:21-45` e `apps/api/app/(guards)/organization.ts:32`: guards que aceitam a exigência.
- `apps/api/(shared)/lib/entity-plan.ts:4-7`: o recurso de referência liga a exigência por variável opcional.
- `apps/app/shared/components/ui/PlanGate.tsx:52-75`: troca o conteúdo pelo convite traduzido e aponta para a aba de
  cobrança.
- `apps/api/(shared)/repositories/base.repository.ts:143`: `countQuery` com agregação `count()` do Firestore, usado só
  em totais de listagem.
- `apps/api/(shared)/repositories/organization-invitation.repository.ts:141-146`: único teto numérico do core (20
  convites abertos), contado dentro de transação e recusado com `409`.
- Os recursos dos planos vêm do Stripe Entitlements e são booleanos; não há mapa local de plano para limite.
- **Lacuna:** teto numérico por plano e por recurso, imposto na API, visível na app.

## Evidência de mercado

- Nota: [`reference/research/saas-starter-feature-benchmark.md`](../../../specs/reference/research/saas-starter-feature-benchmark.md)
  (linha "Metering/limites de uso, créditos": 2 de 10) e
  [`reference/research/portfolio-validation-and-monetization.md`](../../../specs/reference/research/portfolio-validation-and-monetization.md)
- A Makerkit documenta entitlements como receita, ligando variante de plano a recurso e limite, com checagem no banco e
  na aplicação. Nenhum dos 10 starters entrega teto numérico pronto por padrão nas páginas lidas.
- É recurso de prevalência baixa. Entra porque o plano de portfólio cita freemium com limites como modelo de
  monetização a suportar, e o core já tem a peça que falta pela metade (o gate por plano).

## Proposta — corte de MVP

- [ ] O fork declara, num lugar só, o teto de cada recurso limitado para o gratuito e para cada recurso de plano da
      Stripe; recurso sem teto declarado continua ilimitado.
- [ ] A API recusa a criação que passaria do teto com um código de erro próprio, traduzido nos três idiomas, e a
      contagem e a criação não deixam duas requisições simultâneas passarem do teto.
- [ ] O recurso de referência `entity` demonstra o teto ligado por variável opcional; desligado, nada muda.
- [ ] A app mostra o uso atual contra o teto ("2 de 3") onde o recurso é listado e, ao bater o teto, o mesmo convite
      do `PlanGate` para a aba de cobrança.
- [ ] Sem cobrança configurada, o teto não é imposto, como o gate de plano já faz.
- [ ] O `docs/PAYMENTS.md` explica como declarar um teto e como ele convive com o recurso exigido por plano.

### Fora do corte

- Cotas que zeram por período (por mês, por dia): exigem contador por janela; quem precisa de consumo deve olhar
  [`usage-credits`](../usage-credits/spec.md).
- Teto lido de metadata da Stripe: o mapa local é mais simples e testável; ler do Dashboard é iteração seguinte.
- Teto por organização com soma de membros.
- Tela de comparação de planos com os limites: a `/pricing` usa os `marketing_features` da Stripe.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | tipo do teto e do uso, código de erro |
| `apps/api` | checagem do teto na criação, dentro da mesma garantia contra corrida; rota ou campo com o uso atual |
| `apps/app` | indicador de uso e convite ao bater o teto |
| `apps/web` | nenhum |
| `packages/*` | textos nos três idiomas |
| Infra/env | variável opcional da demonstração |

## Riscos e trade-offs

- Contar documentos a cada criação custa uma leitura de agregação; com teto alto e muita criação, um contador
  materializado vira necessário. Para MVP, a contagem basta.
- Rebaixar de plano deixa a pessoa acima do teto. O MVP só impede criar; não apaga nem esconde o que já existe. Isso
  precisa estar escrito para o fork não assumir outro comportamento.
- Dois lugares definindo plano (Stripe para recurso, mapa local para teto) podem divergir. O mapa usa os mesmos
  `lookup_key` dos recursos da Stripe para manter um vocabulário só.

## Sinais de pronto

- No gratuito com teto 3, a quarta criação é recusada com a mensagem traduzida e o convite de upgrade.
- Depois de assinar o plano com teto maior, a mesma criação passa.
- Duas criações simultâneas com uma vaga restante: uma passa, a outra é recusada.

## Decisões

Tomadas pelo usuário na triagem de 2026-12-04.

- **Os tetos ficam num arquivo no código**, versionado e testado, usando os mesmos `lookup_key` dos recursos da Stripe.
  Ler da metadata da Stripe fica para depois.
- **A recusa é `403`**, com código próprio, para o cliente tratar junto dos outros erros de plano.

## Conferência da entrega

Conferida no working tree da branch em 2026-12-17, item por item do corte, contra o código. O
[`test/report.md`](test/report.md) serviu de pista.

| Item do corte | Evidência |
|---------------|-----------|
| O fork declara num lugar só o teto de cada recurso para o gratuito, para qualquer assinatura e por recurso da Stripe; sem teto declarado, ilimitado | `apps/api/(shared)/lib/plan-limits.ts:10-25` (`ResourceLimits` com `free`, `subscribed` e `features` pelos `lookup_key`; `planLimits()`), `:31-57` (vale o teto mais generoso que a pessoa tem; recurso fora do mapa devolve `null`) |
| A API recusa acima do teto com código próprio, nos três idiomas, e duas requisições simultâneas não passam do teto | `packages/sdk/src/types/payments/plan-limit.ts:6` (`PLAN_LIMIT_REACHED`); `apps/api/app/(routes)/entities/route.ts:96-110` (`403`); `apps/api/app/(routes)/entities/[id]/restore/route.ts:19`, `:46`; `apps/api/(shared)/repositories/base.repository.ts:213-230` (`createWithinLimit`: `tx.get(scope.count())` e escrita na mesma transação), `:237-270` (`restoreWithinLimit`); `apps/api/(shared)/repositories/entity.repository.ts:86-107`; textos em `packages/internationalization/translations/packages/shared/utils.ts:120`, `:351`, `:584` |
| O `entity` demonstra o teto por variável opcional; desligado, nada muda | `apps/api/(shared)/lib/entity-plan.ts` (`entityFreeLimit()`: só inteiro a partir de 0 liga, o resto devolve `null`); `apps/api/env.ts:50`, `:97`; `apps/api/.env.example:139` (vazio) |
| A app mostra "2 de 3" na lista e, no teto, o mesmo convite do `PlanGate` | `apps/api/app/(routes)/entities/usage/route.ts:6-7` (`GET /entities/usage` com `requireOrganizationApi`); `packages/sdk/src/actions/entity/action.ts:43-45`; `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityUsage.tsx:10`; `.../entities/(pages)/(home)/EntitiesListClient.tsx:47-57` (uso formatado por `Intl`), `:209-210` (`PlanGateInvite` com `PLAN_LIMIT_REACHED`); `apps/app/shared/components/ui/PlanGate.tsx` (`PlanGateInvite` exportado, com o texto `limitReached`); textos em `translations/apps/app/pages/common/entities.ts:6`, `:91`, `:176` e `translations/apps/app/shared/index.ts:22`, `:49`, `:76` |
| Sem cobrança configurada, o teto não é imposto | `apps/api/(shared)/lib/plan-access.ts:29` (`enforced: isBillingEnabled()`); `plan-limits.ts:35-36` (sem `enforced`, devolve `null`, e a rota cria sem contar) |
| O `docs/PAYMENTS.md` explica como declarar o teto e como ele convive com o recurso exigido | `docs/PAYMENTS.md:490-544` ("Limites por plano": onde declarar, exemplo, regra do teto mais generoso, rebaixamento, custo da contagem e convivência com `PLAN_FEATURE_REQUIRED`); linha da tabela em `:30` |

**Placar do `/test`:** 15 aprovados, nenhum reprovado, 4 não verificáveis:

- assinar pelo checkout real da Stripe e ver a criação liberada (sem chave de teste da Stripe);
- corrida entre duas restaurações: o emulador cobre criar × criar e criar × restaurar, mas restaurar × restaurar não
  tem teste;
- número de 4 dígitos formatado por idioma (a demonstração não tem teto desse tamanho);
- membro assinante numa organização cujo dono está no gratuito (decisão em aberto, abaixo).

Detalhe em [`test/criterios-aceite.md`](test/criterios-aceite.md) e [`test/report.md`](test/report.md).

**Como a cobrança foi ligada no `/test`.** Os fluxos 2, 3 e 6 rodaram com `STRIPE_SECRET_KEY` e
`STRIPE_WEBHOOK_SECRET` preenchidas com placeholders sem validade (`sk_test_…`, `whsec_…`), passadas só como variável
no comando, sem gravar em arquivo. Isso basta porque `isBillingEnabled()` só confere se as chaves existem, e nenhum dos
fluxos medidos chama a Stripe. O que depende da Stripe de verdade (checkout, webhook, portal) continua sem medição.

**Deriva.** Três diferenças:

- Restaurar um registro excluído também conta contra o teto (`restore/route.ts:46`). A spec falava só em criar; a
  implementação fecha o caminho de voltar acima do teto pela lixeira. A spec estava incompleta.
- A contagem é dos registros ativos da organização, e o teto é o do plano de quem cria. Com membros, um membro
  assinante numa organização de dono gratuito cria acima do teto do dono, e o dono passa a ver "5 de 3". Está escrito no
  `PAYMENTS.md` (seção "Limites por plano"), mas não foi decidido nem percorrido. É desvio da implementação para o
  usuário decidir: manter assim ou usar o plano do dono da organização.
- A página `/entities/create` não é bloqueada antes do envio: quem abre a URL direto preenche o formulário e recebe o
  `403` traduzido no aviso. A spec pedia o convite "ao bater o teto", e ele aparece na lista.

**Pendências de infra:** [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), item 12 (Stripe). `ENTITY_FREE_LIMIT`
na `apps/api` é opcional e só liga a demonstração; o fork declara os tetos reais em `planLimits()`. Nenhum índice
nem regra nova do Firestore.

**Branch:** `guilhermebittelbrunn/spec-passive-income-systems`. **PR:** #96, mergeada em 2026-12-17 como `39ea92b`, CI verde nos seis jobs no SHA de merge (`gh run 50060554069`).

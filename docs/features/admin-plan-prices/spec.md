---
id: admin-plan-prices
title: Editar o preço dos planos pelo admin
status: done
value: alto
effort: M
audience: produto
area: [packages/sdk, apps/api, apps/app, packages/internationalization]
mode: subscription
depends_on: []
contends_on: [packages/sdk/src/client/index.ts, "apps/app/app/[locale]/(authenticated)/(admin)/admin/routes.tsx"]
feature: admin-plan-prices
updated: 2027-01-01
---

# Editar o preço dos planos pelo admin

> **Resumo**
> - **O quê:** uma tela "Preços" no admin lista os planos do catálogo da Stripe e deixa mudar o valor de cada um. Por
>   baixo, a API cria um preço novo no mesmo produto, arquiva o antigo e registra o ato na auditoria.
> - **Por quê:** hoje mudar preço exige entrar no Dashboard da Stripe. Quem opera vários produtos pequenos quer
>   ajustar o preço onde já acompanha usuários e acessos.
> - **Status:** `done` · valor alto · esforço M · produto
> - **Próximo passo:** nenhum no código; falta medir a troca numa conta Stripe de teste.

## Problema

O preço é a alavanca mais usada para testar um produto pequeno, e o admin do fork não mexe nele. Para subir ou baixar
um plano, a pessoa precisa de acesso ao Dashboard da Stripe, achar o produto, criar outro preço e desativar o antigo
na mão. Quem esquece de desativar fica com dois preços ativos e com uma página de preços que mostra os dois.

## O que já existe no repo

- `apps/api/(shared)/lib/billing.ts:133-151`: `listPlans` lê os preços recorrentes ativos da Stripe e monta o catálogo.
- `apps/api/(shared)/lib/plan-catalog-cache.ts:6`, `:19` e `:40`: cache de uma hora por processo, com
  `resetPlanCatalogCache()`.
- `packages/payments/index.ts:14-37`: `getStripe()` e `isPaymentsConfigured()`.
- `apps/api/app/(guards)/admin.ts` (`requireAdminApi`) e `apps/api/(shared)/lib/audit-recorder.ts:124`
  (`recordAuditEvent`): guard e trilha de auditoria que a rota nova usa.
- `docs/AUTH-PANEL.md` §5, regra 9: impersonação é somente leitura em qualquer painel, então a edição fica bloqueada
  enquanto o admin atua como outro usuário.
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/routes.tsx`: menu do admin, onde entra o item novo.
- **Lacuna:** nenhuma rota ou tela escreve preço; o catálogo é só leitura.

## Evidência de mercado

- A Stripe não deixa mudar o valor de um preço existente: depois de criado, `currency`, `unit_amount` e `recurring`
  não mudam pela API. O caminho documentado é criar um preço novo e desativar o antigo com `active=false`. Uma
  `lookup_key` passa para o preço novo com `transfer_lookup_key=true`. Assinaturas no preço antigo continuam ativas até
  serem canceladas. Fonte: https://docs.stripe.com/products-prices/manage-prices
- Não há pesquisa de prevalência entre starters. A justificativa é o portfólio de apps pequenos, em que o preço muda
  com frequência durante a validação
  ([`portfolio-validation-and-monetization.md`](../../../specs/reference/research/portfolio-validation-and-monetization.md)).

## Proposta — corte de MVP

- [ ] Com cobrança ligada, o admin tem o item "Preços" no menu, com a lista dos planos: nome, valor, moeda e
      intervalo, lidos do mesmo catálogo que a página de preços usa.
- [ ] O admin muda o valor de um plano e confirma num diálogo que explica: quem já assina continua no valor antigo,
      e o valor novo vale para novas assinaturas.
- [ ] A API cria o preço novo no mesmo produto, com a mesma moeda e o mesmo intervalo, transfere a `lookup_key` se
      houver, desativa o preço antigo e limpa o cache do catálogo do processo.
- [ ] A edição grava um evento de auditoria com o plano, o valor anterior e o novo, assinado pelo admin.
- [ ] Sem Stripe configurada, ou com `NEXT_PUBLIC_PRODUCT_MODE=simple`, o item não aparece e a rota responde com o
      mesmo estado "cobrança desligada" das outras rotas de pagamento.
- [ ] Durante a impersonação a rota recusa a escrita com `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, como as demais.
- [ ] Erro da Stripe chega à tela como código de erro traduzido, nunca como a mensagem crua do provedor.
- [ ] Os textos estão no dicionário nos três idiomas.

### Fora do corte

- Criar ou apagar planos e produtos, e mudar o que cada plano libera. Continua no Dashboard da Stripe.
- Migrar quem já assina para o preço novo. É uma decisão comercial com efeito em cobrança e precisa de spec própria.
- Editar preço de produtos avulsos e pacotes de créditos. O mecanismo é o mesmo e pode vir na iteração seguinte.
- Editar os valores por moeda quando o catálogo regional está ligado (`currency_options`). No MVP a tela mostra esses
  planos sem edição.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | ação nova de editar o preço de um plano, com o DTO de resposta |
| `apps/api` | rota admin de escrita com Zod, guard admin, chamada à Stripe e auditoria |
| `apps/app` | tela "Preços" no admin, com tabela e diálogo de confirmação dos componentes existentes |
| `apps/web` | nenhum; a página de preços mostra o valor novo quando o cache expira ou é limpo |
| `packages/*` | `@repo/internationalization` com textos e códigos de erro novos |
| Infra/env | nenhuma variável nova; a chave da Stripe precisa de permissão de escrita em preços |

## Riscos e trade-offs

- O cache do catálogo é por processo. Na Vercel, outras instâncias continuam mostrando o preço antigo por até uma
  hora. A tela precisa dizer isso, ou o `/analyze` decide invalidar o cache de outra forma.
- Se a criação do preço novo der certo e a desativação do antigo falhar, ficam dois preços ativos. A rota precisa
  tratar essa falha parcial e permitir repetir.
- Chave restrita da Stripe sem permissão de escrita faz a tela falhar só na hora de salvar.

## Sinais de pronto

- O admin muda o valor de um plano, a página de preços da landing mostra o valor novo e o Dashboard da Stripe mostra o
  preço antigo arquivado.
- Uma assinatura que já existia continua no valor antigo.
- A auditoria mostra quem mudou, quando, e os dois valores.

## Perguntas em aberto

- O admin pode editar enquanto o catálogo regional está ligado? — **recomendação:** não no MVP; a tela mostra os
  planos em somente leitura com uma explicação.

## Entrega

Conferida em 2027-01-01, na branch `feat/admin-plan-prices`. PR: pendente de merge.

| Item do corte | Onde está |
|---------------|-----------|
| Item "Preços" e lista de planos | `apps/app/app/[locale]/(authenticated)/(admin)/admin/routes.tsx:30` e `:99`, `apps/api/(shared)/lib/plan-price.ts:148` |
| Diálogo de confirmação | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/prices/(components)/PlanPriceDialog.tsx` |
| Preço novo, `lookup_key`, arquivamento do antigo e cache | `apps/api/(shared)/lib/plan-price.ts:234`, `:369`, `:414` e `:434` |
| Auditoria com plano e os dois valores | `apps/api/app/(routes)/payments/plan-prices/[id]/route.ts:49` |
| Cobrança desligada | `apps/api/app/(routes)/payments/plan-prices/route.ts:9`, `[id]/route.ts:21`, `admin/routes.tsx:30` |
| Impersonação somente leitura | guard `requireAdminApi` em `[id]/route.ts:19`; o `/test` mediu o 403 sem escrita |
| Erro traduzido, sem a mensagem do provedor | `plan-prices/[id]/route.ts:67`, `packages/internationalization/translations/packages/shared/utils.ts` |
| Três idiomas | `packages/internationalization/translations/apps/app/pages/admin/planPrices.ts` |

**Placar do QA:** os critérios passam, os de escrita na Stripe contra um servidor falso; o comportamento na Stripe
real não foi verificado ([relatório](test/report.md)). Ficaram três defeitos pequenos de interface.

**Deriva:** além do corte, a tela conclui uma troca interrompida, a aba de cobrança mostra o plano de quem está num
preço arquivado, o checkout recarrega a lista velha e COP, ISK e UGX passam a usar as casas decimais certas.

**Pendência de infra:** medir a troca na sandbox da Stripe e, com chave restrita, dar escrita em preços, produtos e
portal ([`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md)).


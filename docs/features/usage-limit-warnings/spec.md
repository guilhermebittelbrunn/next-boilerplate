---
id: usage-limit-warnings
title: Aviso antes de bater no limite do plano
status: done
value: médio
effort: P
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: subscription
depends_on: []
contends_on: [packages/sdk/src/types/notification/notification.ts, apps/app/shared/lib/notifications.ts, "apps/api/(shared)/lib/credits.ts", apps/api/env.ts, "apps/api/(shared)/repositories/base.repository.ts"]
feature: usage-limit-warnings
updated: 2026-12-29
---

# Aviso antes de bater no limite do plano

> **Resumo**
> - **O quê:** aviso na tela e no sino quando o uso chega a 80% do limite ou os créditos estão acabando.
> - **Por quê:** a pessoa descobre o limite ao ser barrada no meio do trabalho, que é o pior momento para vender upgrade.
> - **Status:** `done` · valor médio · esforço P · produto
> - **Próximo passo:** abrir a PR

## Problema

O core já conta o uso e barra quem passa do limite do plano. Mas a primeira notícia chega quando a criação é recusada.
Com créditos acontece o mesmo: o saldo cai a zero e a ação seguinte falha. A pessoa para o que estava fazendo, e o fork
perde a chance de oferecer o plano maior antes disso.

## O que já existe no repo

Âncoras conferidas em 2026-12-24, sobre `766163d1`.

- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx:51`: a tela
  só compara `used >= limit`. O convite para mudar de plano (`:209`) aparece junto com o bloqueio do botão (`:186`).
- `apps/app/shared/components/ui/PlanGate.tsx:61-86`: o convite que já leva à aba de cobrança.
- `apps/api/app/(routes)/entities/usage/route.ts:6-18`: uso e limite já saem da API.
- `apps/api/(shared)/repositories/credit.repository.ts:96-122`: o débito devolve o saldo novo.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountCreditsSection.tsx:96-115`: a aba
  de cobrança só comenta o saldo quando ele está negativo.
- `apps/api/(shared)/lib/notifications.ts:20-51`: envio de notificação com chave que impede repetição, e uma variante
  que não derruba quem a chamou.
- `packages/sdk/src/types/notification/notification.ts:1-12`: 10 tipos de notificação, nenhum de uso.
- **Lacuna:** nenhum estado intermediário (`nearLimit`, `lowBalance`: 0 ocorrências). As specs
  [`plan-usage-limits`](../../features/plan-usage-limits/spec.md) e
  [`usage-credits`](../../features/usage-credits/spec.md) não citam o aviso nem como item fora do corte.

## Evidência de mercado

Fontes consultadas em 2026-12-24.

- [Vercel, Spend Management](https://vercel.com/docs/spend-management): avisos em 50%, 75% e 100% do valor definido.
- [Stripe, alertas de uso](https://docs.stripe.com/billing/subscriptions/usage-based/alerts): exigem um medidor da
  Stripe. Os créditos do core ficam no Firestore, então esse alerta não serve aqui.
- São exemplos de provedores, não de starters. Prevalência em starters: não medida.

## Proposta — corte de MVP

- [ ] A partir de 80% do limite, a listagem mostra quanto falta e o caminho para mudar de plano.
- [ ] Ao cruzar os 80%, a pessoa recebe uma notificação no sino. Criar mais itens não repete o aviso.
- [ ] Com saldo abaixo do mínimo configurado, a aba de cobrança e o sino avisam e levam à compra de créditos.
- [ ] Plano sem limite e fork sem créditos configurados não mostram nada.

### Fora do corte

- E-mail de aviso: o sino e a tela bastam para medir se o aviso muda alguma coisa.
- Limiar escolhido pela pessoa, previsão de consumo e recarga automática.
- Mudar de quem é o limite dentro de uma organização. A divergência descrita nos riscos já existe e é outra decisão.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | dois tipos novos de notificação |
| `apps/api` | detecção do cruzamento ao criar ou restaurar item e ao debitar créditos |
| `apps/app` | estado de aviso na listagem de referência e na aba de cobrança; destino das notificações |
| `apps/web` | N/A |
| `packages/*` | textos nos 3 idiomas |
| Infra/env | saldo mínimo de créditos, opcional |

## Riscos e trade-offs

- Quem apaga e cria itens em torno dos 80% pode receber avisos seguidos. A regra de repetição está em "Decisões".
- Em limites pequenos, 80% é quase o próprio limite. Abaixo de 5 itens, o aviso só sairia junto com o bloqueio, então
  nesses planos a pessoa continua vendo só o convite que já existe.
- A contagem é da organização, mas o limite aplicado é o do plano de quem cria
  (`apps/api/app/(routes)/entities/route.ts`, `resolvePlanLimit(ctx.subjectProfile, "entity")`). O aviso vai para quem
  criou o item, que é quem muda esse plano. Membros com planos diferentes cruzam os 80% em momentos diferentes.
- Restaurar um item excluído também conta para o limite e pode cruzar os 80%.
- O débito acontece antes da ação e é devolvido se ela falhar. O aviso de saldo baixo não pode sair por um débito
  devolvido.
- Uma falha ao avisar não pode impedir a criação do item nem o débito.

## Sinais de pronto

- Num plano com limite 10, o oitavo item muda a listagem e gera uma notificação; o nono não gera outra.
- Num plano com limite 3, nenhum aviso aparece antes do convite de limite atingido.
- O débito que leva o saldo para baixo do mínimo gera uma notificação; o débito seguinte não gera outra.
- O aviso leva direto à aba de cobrança.
- Fork no modo `simple` não vê nenhuma diferença.

## Decisões

As duas primeiras eram perguntas em aberto na proposta. Ela foi aceita sem pedido de refinamento, então vale a
recomendação de cada uma. A terceira completa a segunda para os créditos. Todas podem mudar na triagem.

- **Limiar dos créditos:** um número fixo por fork, desligado quando vazio. Créditos não têm teto, então não há
  porcentagem a calcular.
- **Quando o aviso de 80% volta a valer:** depois de o limite mudar ou de o uso cair abaixo de 80%, no máximo uma vez
  por mês.
- **Quando o aviso de saldo baixo volta a valer:** depois de o saldo voltar ao mínimo ou acima dele, o que na prática
  acontece com uma compra.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Conferido em 2026-12-29 na branch `feat/usage-limit-warnings`. PR: pendente de merge. `P/` é
`apps/app/app/[locale]/(authenticated)/(common)/(pages)/`.

| Item do corte | Evidência |
|---------------|-----------|
| Aviso na listagem a partir de 80%, com caminho para mudar de plano | `packages/sdk/src/types/payments/plan-limit.ts:14-18`, `P/entities/(pages)/(home)/EntitiesListClient.tsx:75-76` e `:350` |
| Uma notificação no sino ao cruzar os 80%, sem repetir | `apps/api/(shared)/lib/plan-limit-notice.ts:34-51`, `apps/app/shared/lib/notifications.ts:42` |
| Saldo baixo avisa na aba de cobrança e no sino | `apps/api/(shared)/lib/credits.ts:34-64` e `:94`, `P/account/(components)/AccountCreditsSection.tsx:118-120`, `apps/app/shared/lib/notifications.ts:43` |
| Plano sem limite e fork sem créditos não mostram nada | `packages/sdk/src/types/payments/plan-limit.ts:14-18`, `EntitiesListClient.tsx:76`, `apps/api/(shared)/lib/credits.ts:34` |

- `/test`: 20 critérios aprovados, 2 não verificados (dois membros com planos diferentes; criações em paralelo e duplo
  clique). O `/impeccable audit` e o modo `simple` no navegador não rodaram.
- Deriva: nenhuma.
- Infra: `CREDITS_LOW_BALANCE` na `apps/api`, opcional ([`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md)).

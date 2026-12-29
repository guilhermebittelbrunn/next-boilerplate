# Handoff: motivos de cancelamento na home do admin

`origin/main` entrou antes da implementação. Anexos e blog não mexeram em cobrança, expurgo de conta, tipos de
pagamento nem nas traduções da home do admin, então o plano valeu como estava.

## Blueprint e arquivos

| Item do plano | Arquivos |
|---|---|
| 10.1 SDK | `packages/sdk/src/types/payments/payments.ts` |
| 10.2 agendamento nos dois formatos | `apps/api/(shared)/lib/billing-state.ts` |
| 10.3 lógica pura | `apps/api/(shared)/lib/subscription-cancellation.ts` (novo) |
| 10.4 repositório | `apps/api/(shared)/repositories/subscription-cancellation.repository.ts` (novo) |
| 10.5 ligação no webhook | `apps/api/(shared)/lib/billing-sync.ts` |
| 10.6 marca do cancelamento pelo produto | `apps/api/(shared)/lib/billing.ts` |
| 10.7 resumo | `apps/api/(shared)/lib/billing-summary.ts` |
| 10.8 app | `BillingCancellationsCard.tsx` (novo) e `BillingInsightsSection.tsx`, na pasta `(components)` da home do admin |
| 10.9 i18n | `packages/internationalization/translations/apps/app/pages/admin/home.ts` |
| 10.10 documentação | `docs/PAYMENTS.md`, `docs/ROPA.md`, `docs/SUBPROCESSORS.md`, `docs/PRE-PRODUCTION.md` |

Testes novos: `subscriptionCancellation.test.ts` e `subscriptionCancellationRepository.test.ts` na `apps/api`.
Foram estendidos `billingState`, `billingSync`, `billingSummary`, `paymentsWebhookRoute` e
`billingInsightsSection`. `paymentsCheckoutConfirmRoute` e `paymentsSummaryRoute` ganharam mock e fixture, e
`accountErasure`, `usersAdminDeleteBilling` e `organizationOwnerExitArchivedMember` passaram a esperar o segundo
argumento de `subscriptions.cancel`.

## Contrato

`BillingSummaryDataDTO` ganhou `cancellations` (obrigatório). Quem consome é `GET /payments/summary` e
`BillingInsightsSection`. A action `payments.summary()` não mudou.

Nenhum `error.code` novo, nada em `apiErrors`. Sem env, dependência, índice, regra ou evento de webhook novo.

## Desvios do plano

- `decideCancellationWrite` foi dividida com `mergeCancellation`, porque o Biome recusou a complexidade (16 para um
  máximo de 15). O comportamento é o do plano.
- `StoredCancellation` é derivado de `CancellationRecord` com `Omit`, em vez de repetir os campos.
- O `<h3>` de cada lista usa `text-muted-foreground`, para ficar abaixo do título do cartão.

## Atalhos deliberados

- A consulta de 90 dias lê um documento por cancelamento, sem limite, como a soma das faturas do mês. Se um fork
  tiver milhares por trimestre, vale manter um contador no webhook.
- O skeleton do cartão novo tem altura estimada (`h-72`). Ajustar depois de medir o cartão com dados.

## Componente novo (hallmark, escopo de componente)

Picks: sistema travado em `docs/DESIGN.md`, sem sorteio de tema; `Card` do design system; duas listas com
`divide-y`, no desenho das linhas de `BillingPlansCard`; número em `tabular-nums` formatado por `Intl`; sem cor por
motivo, sem gráfico, sem percentual, sem animação. O preview de oito estados foi dispensado: o cartão não tem
elemento interativo.

`sloplint` estático, sem `--render`:

- `BillingCancellationsCard.tsx --scope component`: 0 FAIL, 0 REFLEX, 0 WARN.
- `BillingInsightsSection.tsx --scope app`: 0 FAIL, 0 REFLEX, 0 WARN.

## Skills de design

| Skill | Resultado |
|---|---|
| `hallmark` | Escopo de componente e o bloco acima. Nada a corrigir no lint. |
| `web-design-guidelines` | Revisão por leitura do cartão: `text-balance` no título, `text-pretty` e `65ch` nos parágrafos, `min-w-0` e quebra no rótulo. Sem achado aberto. |
| `anti-ui-slop` | Lido o `SKILL.md`; os playbooks e a consulta paga à Uizze não foram usados. Não mudou o desenho do plano. |
| `break-ui` | Só por leitura de CSS, sem o alternador de pior caso: rótulo longo quebra, número não encolhe, milhar formatado (coberto no teste). Uma lista só ocupa a metade esquerda em tela larga. |
| `thinkui-anti-slop` | Gate abaixo. Sem chave do ThinkUI, o passo de evidência foi pulado. |
| `emil-design-eng`, `mobile-native` | Puladas: o cartão não tem clique, toque nem hover. |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | Puladas: a direção visual já vinha fechada no plano e no `DESIGN.md`. |
| skills de movimento, `ask-sonner`, `pick-ui-library` | Puladas: sem animação, toast ou biblioteca nova. |

Gate da seção 5 do `DESIGN.md`:

1. Específico: os rótulos são os motivos do portal da Stripe e as causas que o produto gera (conta excluída ou
   arquivada). Instrumento: leitura do dicionário.
2. Evidência: passo pulado, sem chave.
3. Estados: vazio, duas listas e lista única cobertos em `billingInsightsSection.test.tsx`; carregando, erro e
   excesso não foram vistos renderizados.
4. Conteúdo: nenhum número ou nome de exemplo no markup (leitura).
5. Hierarquia: a verificar no `/test`.
6. Limites: nada foi renderizado em navegador.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm --filter api test` | 193 arquivos, 2942 testes, todos passando |
| `pnpm --filter app test` | 225 arquivos, 2025 testes, todos passando |
| `vitest run __tests__/billingInsightsSection.test.tsx`, depois de reescrever o `it.each` | 25 passando |
| `pnpm turbo run typecheck` | 15 de 15 |
| `pnpm check` | 1566 arquivos, sem achado |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `pnpm --filter @repo/sdk test` | 8 arquivos, 45 testes |
| suíte de emulador da `apps/api`, JDK 21, emuladores próprios em portas livres | 20 arquivos, 436 testes, todos passando |

A primeira execução de `pnpm --filter api test:emulator` deu 13 falhas em 436. O script reaproveitou o emulador
que já respondia na porta 8080, aberto por outro worktree, com a máquina em carga 28 a 40. A repetição em
emuladores próprios passou inteira. Aquela primeira execução gravou dados de teste no emulador do outro worktree;
quem estiver usando pode precisar reiniciá-lo.

## A verificar no `/test`

Nada disto foi medido com app de pé.

- Webhook assinado contra o emulador: roteiro da seção 8 do plano, itens 1 a 11. A transação e a consulta por
  faixa do repositório novo só foram exercitadas com Firestore falso. Conferir em especial que `canceledAt: null`
  fica fora da consulta.
- Aba de cobrança do painel comum mostrando "termina em" para `cancel_at` igual ao fim do período.
- `/impeccable audit` na home do admin; pt-br, en e es; claro e escuro; 390 e 1440 px.
- Altura do skeleton contra o cartão com dados, para não haver salto.
- Só outras causas em tela larga: a lista fica na metade esquerda. Conferir se incomoda.
- `GET /payments/summary` com usuário comum responde 403 e o modo `simple` esconde a seção (guard e condição não
  mudaram).

Com conta real da Stripe (não reprova a entrega): o roteiro está em `docs/PRE-PRODUCTION.md`, item 12, passo 2.

## Lacunas de teste

- Nenhum teste de emulador para `subscriptionCancellation` (decisão do plano).
- A corrida descrita no plano (sem perfil nem registro, desistência processada antes do agendamento) não tem teste.

## Pendências

- Infra: ligar a pergunta de motivo no Customer Portal, em sandbox e em live, e rodar o roteiro de sandbox.
- `CHANGELOG.md`, `specs/BACKLOG.md` e a spec ficam para o `/spec --close`.
- Sem bloqueio.

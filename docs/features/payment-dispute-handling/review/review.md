# Revisão: reagir quando o cliente contesta a cobrança no cartão

Nenhum bloqueante. Li o diff inteiro de `origin/main...HEAD` (46 arquivos) e fiz três correções pequenas, só de texto.
O código de produção da API, do SDK e da app não mudou nesta etapa. Nada foi executado além dos gates estáticos e de um
arquivo de teste.

## Branch

`feat/payment-dispute-handling`, reutilizada. O nome vem do board e passou no regex do padrão (forma sem `project`, aceita
quando a mudança cobre vários apps).

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟢 | `packages/internationalization/translations/apps/app/shared/notifications.ts:15,101,187` | Sem valor ou com moeda inválida, o aviso saía "Valor: valor não informado." | corrigido nos 3 idiomas |
| 🟢 | `docs/PAYMENTS.md:608` | Dizia que a reentrega sempre completa o aviso que faltou. Se a disputa for ganha antes da reentrega, o evento antigo é ignorado e o admin que faltou fica sem aviso | documento corrigido |
| 🟢 | `docs/PRE-PRODUCTION.md:290` | Citava só o sino do painel comum como leitor dos índices de `notification` | documento corrigido |
| 🟢 | `apps/api/(shared)/lib/dispute-state.ts:56-64` | Consulta e disputa da mesma disputa no mesmo segundo, entregues fora de ordem: a consulta sobrescreve a disputa e o selo volta a "Paga" até o próximo evento. O acesso não muda | aceito |
| 🟢 | `apps/api/(shared)/repositories/purchase.repository.ts:473-482` | A marca `inquiry` pode sobrescrever `dispute` se as duas entregas correrem juntas. O `dedupeKey` impede o segundo aviso por 90 dias | aceito, já estava no handoff |

## O que foi conferido no código

**Ordem e reentrega**

- O evento mais antigo é ignorado pelo `created`, por disputa (`dispute-state.ts:48-65`). Reentrega idêntica aplica de novo,
  mas a compra cai em "duplicate" ou já é terminal, e `noticedAs` com o `dedupeKey` segura o aviso.
- Estorno antes da disputa: a compra é `refunded`, `grantsAccess` é falso e só a disputa é gravada. Estorno durante:
  `disputed` vai para `refunded` uma vez. Estorno depois da derrota: estado terminal.
- Disputa antes da compra: o `paid` lê `purchaseDispute` na própria transação e entra como `disputed` ou `refunded`.
- Várias disputas: uma perdida basta; senão, uma aberta mantém `disputed`.
- Falha entre gravar a disputa e avisar: 500, evento sem marca, e a nova tentativa avisa quem faltou. Se o evento seguinte
  for `lost`, ele também avisa. O handoff dizia que nenhum status final avisa; isso vale só para vitória e encerramento.

**Créditos.** `creditDeltaOf` só gera débito ao sair de `paid` ou `disputed` para `refunded`, que é terminal. `disputed` e
`paid` trocam entre si sem lançamento. O id `refund_<sessionId>` é criado com `create`, então um segundo débito falharia em
vez de somar. Estorno parcial não mexe na compra; se a disputa do restante for perdida, o pacote inteiro é debitado, como
está documentado.

**Acesso.** O gate lê `user.purchaseAccess`, que só `toPurchaseAccess` escreve, e ela usa `grantsAccess`. Não há outro
consumidor que compare a compra com `paid` para dar acesso. A recusa de recompra lê `productIds` e continua valendo em
disputa. Consulta (`warning_*`) resulta em `paid` e não altera a compra.

**Transação e índices.** Em `applyDispute`, as leituras terminam antes do primeiro `set`. A busca por `paymentIntentId` usa
índice de campo único, e a dos admins é coberta por `user(deletedAt, type)`.

**Dados.** `paidAt` fica com a data do primeiro pagamento. Compra antiga não tem campo obrigatório novo. JPY não é dividido
por 100 (`formatPlanPrice`). `due_by` nulo ou `0` vira "não há".

**Segurança** (`security-audit`, modo de orientação, só leitura). Nenhum achado com vítima e efeito concretos.

- O webhook confere a assinatura antes de tudo.
- O admin lê só os próprios avisos: o dono vem do perfil resolvido no servidor, e marcar o de outro dá 404. Personificando,
  ele lê os da pessoa e qualquer escrita é recusada antes de o guard resolver o sujeito.
- O link externo só sai para `pi_`, `ch_` ou `py_` com caracteres de palavra, com origem fixa e `noopener noreferrer`.
- Log sem id, valor ou dado do comprador. `purchaseDispute` cai na negação padrão das regras.

**Interface** (`web-design-guidelines` em `NotificationItem.tsx` e no layout do admin). Nenhum achado. Rodei o `sloplint`: o
`FAIL` 26a é falso positivo, porque o `focus-visible` está em `TITLE_LINK_CLASSES` (linha 47). A troca de painel faz
`resetQueries()`, então o cache de avisos não passa de um sujeito para o outro.

## Raio de impacto

| Contrato | Consumidores | Situação |
|----------|--------------|----------|
| `PurchaseStatus` com `disputed` | `purchase-state.ts`, `purchase.repository.ts`, `withdrawal-state.ts:91`, `PURCHASE_STATUS_BADGE`, `AccountPurchasesSection`, `UserBillingSection`, dicionário | cobertos; a desistência recusa `disputed` de propósito |
| `NotificationType` com dois tipos | `disputes.ts`, `notificationPresentation`, dicionário | cobertos pelo `Record` e pelo typecheck |
| `describeNotification` com terceiro argumento | `NotificationItem` | atualizado |
| `STRIPE_WEBHOOK_EVENTS` com 17 itens | webhook, recuperação de eventos, `stripe-setup` | cobertos |
| `requireOwnAccountApi` em `/notifications` | painel comum e admin | o guard não mudou, só o comentário |

`apps/web`, `apps/e2e` e `scripts/` não usam o status da compra. O seed grava só `paid` e `refunded`.

O corte da spec está coberto no código. O link abre a página do pagamento, onde a Stripe recebe a resposta à disputa.

## Verificar no `/test`

1. **Derrota de pacote no emulador.** Com `pi_seed_pack_<créditos>`, envie eventos assinados `needs_response`, `lost` e de
   novo o mesmo `lost`. Esperado: selo "Em contestação", depois "Estornada", um único lançamento `refund` no extrato.
2. **Vitória.** `needs_response` e depois `won`. Esperado: "Paga", saldo e extrato iguais aos de antes.
3. **Fora de ordem.** `lost` com `created` maior e depois `needs_response` com `created` menor. Esperado: continua
   "Estornada", sem aviso novo.
4. **Estorno durante a disputa.** `needs_response`, `charge.refunded` total e `lost`. Esperado: um débito só.
5. **Disputa sem compra local.** `payment_intent` desconhecido. Esperado: 200 e aviso ao admin.
6. **Sino no admin.** `/admin` e `/admin/users/[id]`: contagem, lista, marcar uma e todas, 360 px com o seletor de
   personificação na barra, claro e escuro.
7. **Corte de três linhas.** Valor e prazo visíveis em 360 px nos três idiomas; título com ícone quebrando em duas linhas.
8. **Personificação.** Entrar e sair: cada sino mostra só os avisos do sujeito atual, e marcar fica desabilitado.
9. **Desistência e recompra com a compra em disputa.** `POST /payments/withdrawals` responde 409
   `PAYMENTS_WITHDRAWAL_UNAVAILABLE`; comprar de novo responde 409 `PAYMENTS_PURCHASE_ALREADY_OWNED`.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| Desistência com compra `disputed` (do handoff) | aberta; basta uma linha na tabela de `purchaseRefusal` em `withdrawalState.test.ts` |
| `applyDispute`: pacote em disputa que é ganho não gera lançamento | aberta; hoje só a função pura cobre |
| `markRefunded` sobre compra `disputed` com créditos, seguido de `lost` | aberta |
| `applyDispute` sobre compra já `refunded` com créditos | aberta |
| `applyDispute` com `warning_needs_response` sobre compra `paid` | aberta; a fase é coberta só na função pura |
| `listActiveAdminIds` exclui comum e apagado | aberta; só o índice é conferido |

## Decisões

| Decisão | Regra | Produto |
|---------|-------|---------|
| Texto de valor ausente: "não informado" / "not available" / "no informado" | `least_impact` | sim |
| Não tratar consulta e disputa no mesmo segundo: o acesso não muda e o próximo evento corrige | `least_impact` | não |
| Manter `markDisputeNoticed` fora da transação: o `dedupeKey` já impede o segundo aviso | `repo_pattern` | não |

Nenhuma decisão em aberto.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 2197 arquivos, sem erro |
| `pnpm turbo run typecheck` em api, app, sdk, payments e internationalization | 5 de 5 |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |
| `vitest run __tests__/notificationCopy.test.ts` na `apps/app` | 27 testes |

A suíte completa e o emulador não foram rodados aqui. `/code-review` e `/security-review` também não rodaram; a leitura
manual do diff e o `security-audit` ocuparam esse papel.

Procurei segredo, token e e-mail real em `docs/features/payment-dispute-handling/`. Só há ids fictícios e contas
`example.com` do seed.

## Pendências

- Marcar os três `charge.dispute.*` no endpoint de webhook existente.
- Publicar a `apps/app` antes da `apps/api`, ou as duas juntas.
- Sandbox da Stripe: link do pagamento, evento da escalada de consulta e se `prevented` vem com `charge.refunded`. Se não
  vier, a compra fica `paid` com o dinheiro devolvido.

## Plano de commits

1. `fix(internationalization): drop the repeated label from the missing dispute amount`:
   `packages/internationalization/translations/apps/app/shared/notifications.ts`
2. `docs: clarify dispute notice retries and who reads the notification indexes`: `docs/PAYMENTS.md`,
   `docs/PRE-PRODUCTION.md`
3. `docs(features): payment-dispute-handling review`: `docs/features/payment-dispute-handling/review/review.md`,
   `docs/features/payment-dispute-handling/STATE.md`

## Commits realizados

- `8aeb1953` fix(internationalization): drop the repeated label from the missing dispute amount
- `09f0e3de` docs: clarify dispute notice retries and who reads the notification indexes
- Este relatório e o `STATE.md` entram no commit seguinte, `docs(features): payment-dispute-handling review`.

Os três são enviados para `origin/feat/payment-dispute-handling`.

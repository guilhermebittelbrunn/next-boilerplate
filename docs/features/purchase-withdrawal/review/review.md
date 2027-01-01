# Revisão: desistir da compra dentro do prazo legal

**Veredito:** segue para o `/test`. Nenhum achado pede reimplementação. A revisão corrigiu um defeito bloqueante e
três de atenção.

**Branch:** `feat/purchase-withdrawal`, nomeada pelo board e reutilizada. `origin/main` já está contida nela. O nome
passa no regex do padrão (`branch OK`).

**Escopo lido:** `git diff origin/main...HEAD`, 73 arquivos, mais os vizinhos atingidos (`billing-sync`,
`billing-state`, `purchase-state`, `credit.repository`, fila de tarefas, guards e `proxy`). Tudo por leitura; nada foi
executado além dos gates estáticos.

## Achados

| Sev. | Local | Problema | Ação |
|---|---|---|---|
| 🔴 | `apps/api/(shared)/lib/withdrawals.ts:423` | O cancelamento da assinatura falha, o dono reembolsa à mão no Dashboard e o webhook tira a desistência de `requested`. A retomada saía cedo e a assinatura continuava cobrando de quem já tinha sido reembolsado | Corrigido |
| 🟡 | `apps/api/(shared)/lib/withdrawal-state.ts:160` | Um reembolso feito à mão, no valor total, que falhou ou foi cancelado encerrava a desistência como "falhou" antes de o nosso reembolso ser criado. A retomada parava ali | Corrigido |
| 🟡 | `apps/app/.../(components)/AccountBillingPanel.tsx:472` | Um boleto ou Pix de outra compra ainda compensando desabilitava "Desistir da compra" em todas as linhas. O prazo legal corre enquanto isso. O plano pedia só `actionsDisabled` | Corrigido |
| 🟡 | `apps/app/.../(hooks)/useWithdrawalMutation.tsx:33` | Quem assina, volta com `?checkout=success` e desiste na mesma visita ficava com a aba em "confirmando a assinatura" e todas as ações travadas, inclusive "Tentar de novo" | Corrigido |
| 🟡 | `apps/api/(shared)/lib/withdrawals.ts:369` | A chave de idempotência do reembolso é fixa. A Stripe guarda a resposta por 24 h, inclusive um erro 500, e as tentativas da fila acabam em cerca de 15 h | Mantido e documentado em `PAYMENTS.md`; ver decisões |
| 🟡 | `develop/handoff.md` | Faltam as respostas do gate de 6 perguntas de `docs/DESIGN.md`, e as skills de design foram puladas por prazo | Vai para o `/test` |
| 🟢 | `apps/api/(shared)/validation/payments.schema.ts:21` | `cs_a/b` passava na validação, o Firestore lançava erro no `doc()` e a rota respondia 503 em vez de 400 | Corrigido |
| 🟢 | `apps/api/(shared)/repositories/purchase.repository.ts:131` | O comentário dizia que só o webhook escreve a compra | Corrigido |
| 🟢 | `apps/api/(shared)/lib/withdrawals.ts:439` | Dois cliques podem gerar `idempotency_key_in_use`, que dispara o alerta `withdrawal-incomplete` sem haver problema | Registrado |
| 🟢 | `apps/app/.../(hooks)/useWithdrawalMutation.tsx:33` | "Tentar de novo" mostra o toast de sucesso mesmo quando a resposta volta `requested` | Registrado |
| 🟢 | `apps/api/(shared)/lib/account-erasure.ts:321` | Excluir a conta com reembolso `pending` apaga o registro. Se ele falhar depois, o webhook registra `webhook-refund-unmatched` e a falha só aparece na Stripe | Registrado |

## Correções aplicadas

- `withdrawal-state.ts`: `owesCancellation` e `isUnfinished` separam as duas metades do trabalho. `decideRefundWrite`
  ignora o reembolso alheio que falhou, foi cancelado ou devolveu só uma parte, enquanto o nosso não existe.
- `withdrawals.ts`: `completeWithdrawal` cancela se a assinatura ainda deve ser encerrada, e reembolsa só se a
  situação for `requested`. Antes, qualquer situação diferente de `requested` encerrava a função.
- `withdrawal.repository.ts`: `listOpenByUserId` usa `isUnfinished`, então a exclusão de conta também completa um
  cancelamento pendente.
- `payments.schema.ts`: o alvo aceita só letras, dígitos e `_` depois do prefixo.
- `purchase.repository.ts`: comentário da classe.
- `AccountPurchasesSection.tsx` e `AccountBillingPanel.tsx`: prop opcional `withdrawDisabled`, separada de `disabled`.
- `useWithdrawalMutation.tsx`: no sucesso, tira `checkout`, `purchase` e `session_id` da URL antes de atualizar as
  consultas.
- `accountBillingPanel.test.tsx`: as duas asserções exatas de props ganharam `withdrawDisabled: false`. Uma delas é a
  do pagamento pendente.
- `docs/PAYMENTS.md`: reembolso manual em paralelo e espera de 24 h depois de um erro 500.

## O que a leitura confirmou

| Risco | Onde |
|---|---|
| Dono conferido no servidor | Compra: `row.userId` dentro da transação. Assinatura: `subscriptionId` do perfil. Os dois respondem 404 igual ao inexistente |
| Prazo contado do pagamento e recusado na API | `paidAt` da compra e `status_transitions.paid_at` da fatura; `isWithinWindow` nos dois caminhos |
| Um reembolso só | Documento com id do `payment_intent`, criado em transação; `metadata.withdrawalId` procurado antes de criar; chave de idempotência; sem `amount`, a Stripe devolve só o que resta |
| Falha parcial | O documento nasce antes de qualquer escrita na Stripe; o cancelamento vem antes do reembolso; `accessEndedAt` marca onde retomar |
| Falha depois de aceito | `refund.failed` posterior a `succeeded` é aplicado, pelo relógio do evento |
| Eventos repetidos ou fora de ordem | `decideRefundWrite` e `paymentEventRepository`; `charge.refunded` encontra a compra terminal e não estorna créditos de novo |
| Teste grátis | Faturas com `amount_paid` zero são descartadas |
| Crédito gasto | O saldo é lido na mesma transação que o débito escreve |
| Corpo da requisição | Diz só o alvo. Valor, prazo e `payment_intent` vêm do Firestore ou da Stripe |
| Personificação | O guard recusa o `POST` |

A divisão de `applyTransition` e `markRefunded` é equivalente à versão da `main`: mesmas leituras, mesma ordem de
decisão, mesmas escritas.

**Corte de MVP:** os seis itens da spec estão no código. Nada de "Fora do corte" foi implementado.

## Raio de impacto

| Mudança | Consumidores | Situação |
|---|---|---|
| `STRIPE_WEBHOOK_EVENTS` | `dispatch`, scripts de setup | Os três `case` existem; endpoint já criado passa a acusar eventos faltando |
| `JobType` e `BillingCancellationOtherCause` | `jobHandlers`, `/admin/jobs`, cartão de cancelamentos | Cobertos pelo `typecheck` e pelos textos |
| `purchaseRepository` | webhook, volta do checkout | Sem mudança de assinatura |
| `causeOf` e `mergeCancellation` | webhook, exclusão, arquivamento | Os casos de `account_closed` não mudam |
| `cancelBilling` | exclusão de conta | Uma leitura a mais; para antes de apagar se houver pendência |
| `buildAccountDataExport` | exportação LGPD | Bloco opcional |

## Verificar no `/test`

1. **Testes que as correções atingem.** Na `api`: `withdrawals`, `withdrawalState`, `paymentsWithdrawalsRoute` e
   `accountErasure`. No `app`: `accountBillingPanel`, `accountPurchasesSection` e `withdrawalHooks`.
2. **Transações no emulador.** `withdrawalTransactions.emulator.test.ts` nunca rodou, e
   `purchaseTransactions.emulator.test.ts` precisa passar sem edição. Repro: `pnpm --filter api test:emulator`, JDK 21.
3. **Cancelamento que falha e reembolso manual.** Stripe falsa com 500 no `DELETE` da assinatura; `POST` da
   desistência; webhook assinado `refund.updated`, `succeeded`, valor total, sem `metadata`; libere o `DELETE` e rode
   `GET /cron/jobs`. Espera-se a assinatura cancelada e nenhum `POST /v1/refunds`.
4. **Reembolso manual que falhou.** Mesmo início, com `refund.failed` alheio de valor total. A desistência continua
   `requested`, e a retomada cria o reembolso.
5. **Desistir logo depois de assinar.** Abra `?tab=billing&checkout=success&session_id=cs_...` com a assinatura viva e
   desista. A URL perde os parâmetros, o aviso de confirmação não volta e os planos ficam clicáveis.
6. **Pagamento pendente de outra compra.** Com `checkoutPayment.status = "pending"`, "Desistir da compra" fica
   habilitado e "Comprar", não.
7. **Suíte completa do `app`.** O handoff não teve resultado. Confira
   `blocks the actions above the limit but not clearing` sem carga na máquina. O handoff também se contradiz sobre
   `withdrawalHooks`: diz que passou e que não teve resultado próprio.
8. **Interface.** Compra, pacote gasto, assinatura, falha e `failed`, por teclado, em 390 e 1440 px, claro e escuro,
   nos três idiomas, com nome longo. Responda ao gate de 6 perguntas e rode `/impeccable audit`.
9. **Foco.** Cancelar volta ao botão; o sucesso vai para o título "Desistências"; `Esc` não fecha durante o envio. Se o
   botão de origem sumir, o foco vai para o painel, que tem `outline-none`: veja se isso confunde.
10. **E-mail** nos três idiomas, com produto sem nome e moeda sem decimais.

Sem conta da Stripe continuam não verificáveis: dinheiro voltando, ausência real de nova fatura, boleto, Pix,
permissões da chave restrita e a repetição do erro 500 sob a mesma chave.

## Lacunas de teste

| Lacuna | Origem | Veredito |
|---|---|---|
| `acceptWithdrawal` (dono, prazo, corrida, assinatura) | handoff | Aberta |
| `listWithdrawals` (cobrança desligada, `subscriptionCheckFailed`) | handoff | Aberta |
| Foco do diálogo | handoff | Aberta |
| `purgeAllByUserId` das desistências na exclusão | handoff | Aberta |
| Retomada com reembolso feito e cancelamento pendente | revisão | Aberta; é a do defeito bloqueante |
| `decideRefundWrite` com reembolso alheio `failed` e `canceled` | revisão | Aberta |
| Alvo com `/` respondendo 400 | revisão | Aberta |
| Parâmetros do checkout removidos da URL | revisão | Aberta |
| Linha com `disabled` e `withdrawDisabled={false}` | revisão | Aberta |
| `causeOf` com o comentário de desistência | revisão | Aberta |
| `purchaseWithdrawals` preenchido na exportação | revisão | Aberta |

## Decisões tomadas sem consulta

| Decisão | Regra | Tipo |
|---|---|---|
| Manter a chave de idempotência fixa. Trocá-la a cada tentativa recuperaria antes de um erro 500, mas enfraqueceria a garantia de um reembolso só | `least_impact` | técnica |
| A fila encerra a assinatura mesmo quando o reembolso foi feito à mão | `spec` | técnica |
| Pagamento pendente de outra compra não impede desistir | `spec` | técnica |
| Limpar os parâmetros do checkout com `history.replaceState`, como `AccountTabs` já faz | `repo_pattern` | técnica |
| Não mudar o toast de "Tentar de novo" nem o alerta falso do clique duplo | `least_impact` | técnica |

Nenhuma decisão de produto nova. D1 a D19 continuam valendo.

## Gates

| Gate | Resultado |
|---|---|
| `pnpm check` | 1984 arquivos, sem erros |
| `pnpm turbo run typecheck` | 16 de 16 |
| `pnpm --filter @repo/internationalization test` | 108 de 108 |
| `sloplint --scope component` nos 6 `.tsx` | 0 `FAIL`, 2 `REFLEX` em `WithdrawalButton`, dispensados: o `Button` do design system já traz os estados |

## Pendências de infra

As cinco do handoff continuam abertas: eventos `refund.*` no endpoint, permissões da chave restrita,
`BILLING_WITHDRAWAL_DAYS`, `NEXT_PUBLIC_APP_SUPPORT_EMAIL` na `apps/app` com novo build, e `CRON_SECRET` com o
agendamento de `/cron/jobs`. A revisão não acrescentou nenhuma.

## Plano de commits

1. `fix(api): finish withdrawals refunded by hand`: `withdrawal-state.ts`, `withdrawals.ts`,
   `withdrawal.repository.ts`
2. `fix(api): reject malformed withdrawal targets`: `payments.schema.ts`
3. `docs(api): correct who writes purchases`: `purchase.repository.ts`
4. `fix(app): keep withdrawals available around other payments`: `AccountPurchasesSection.tsx`,
   `AccountBillingPanel.tsx`, `accountBillingPanel.test.tsx`
5. `fix(app): forget the checkout return after a withdrawal`: `useWithdrawalMutation.tsx`
6. `docs(payments): describe manual refunds during a withdrawal`: `docs/PAYMENTS.md`
7. `docs(features): purchase-withdrawal`: `review/review.md`, `STATE.md`

**Commits realizados** (enviados para `origin/feat/purchase-withdrawal`, junto com o commit deste arquivo):

- `ae69f58c` fix(api): finish withdrawals refunded by hand
- `332ca768` fix(api): reject malformed withdrawal targets
- `adfe0124` docs(api): correct who writes purchases
- `7c637373` fix(app): keep withdrawals available around other payments
- `be4a1161` fix(app): forget the checkout return after a withdrawal
- `78522661` docs(payments): describe manual refunds during a withdrawal

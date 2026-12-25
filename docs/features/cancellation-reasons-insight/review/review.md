# Revisão: motivos de cancelamento na home do admin

Escopo: `git diff origin/main` na branch da feature, com o merge de `origin/main` em andamento. Revisão por leitura de
código. O produto não foi executado nesta etapa; lint, typecheck e testes Vitest
foram.

## Branch

`feat/cancellation-reasons-insight`, reutilizada, com base em `main`. O nome veio do board e passa no padrão de
`.claude/rules/git-commits.md` (forma sem projeto, porque a entrega toca vários apps).

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🔴 Bloqueante | `apps/api/(shared)/repositories/subscription-cancellation.repository.ts:26` | Quem desistia e depois cancelava de novo nunca voltava à conta. `normalizeFirestoreInstant(null)` devolve 1970, não vazio, então a data nula da desistência era relida como 01/01/1970. O segundo cancelamento herdava essa data e ficava fora da janela de 90 dias. Pelo mesmo motivo, quem desistia e depois excluía a conta era gravado como `requested`. | Corrigido |
| 🟢 Nit | `docs/PAYMENTS.md:25` e `:152` | Faltava vírgula em duas enumerações, e a frase perdia o sentido. | Corrigido |

Depois da correção não resta achado bloqueante, e a feature não precisa ser reimplementada.

## Correções aplicadas

`subscription-cancellation.repository.ts`: `canceledAt` e `lastEventAt` passam a ser lidos com `readFirestoreInstant`, de
`@repo/shared/utils`, que devolve `null` para valor ausente. O helper local `toDate` saiu.

```ts
// antes
const toDate = (value: unknown): Date | null => {
    const iso = normalizeFirestoreInstant(value); // null vira "1970-01-01T00:00:00.000Z"
    return iso ? new Date(iso) : null;
};
// depois
canceledAt: readFirestoreInstant(raw.canceledAt),
```

O plano pedia `normalizeFirestoreInstant` nesse ponto. O teste não acusou porque `decideCancellationWrite` é testada com
`canceledAt: null` já em memória, e o teste do repositório só lê documentos com `Timestamp`.

`docs/PAYMENTS.md`: as duas vírgulas.

## Conferido por leitura

- Evento repetido: `wasProcessed` barra. Se passar, a chave por hash e a transação regravam o mesmo documento.
- Falha na gravação: responde 500 e não marca o evento. Na reentrega, o perfil aceita um evento de mesma data, e o fim da
  assinatura é gravado mesmo com o perfil em `skipped`. Perfil, aviso e auditoria já saíram antes, então o acesso da
  pessoa não depende dessa coleção.
- Ordem: `lastEventAt` recusa evento antigo, e só o encerramento passa fora de ordem. Assinatura encerrada não reabre.
- Motivo que chega depois completa o registro. Evento sem motivo não apaga o anterior.
- Valor desconhecido vira "outro" na leitura, e o valor original fica gravado.
- A consulta filtra por um campo só, sem índice composto. `firestore.indexes.json` não tem exceção para a coleção, e
  `firestore.rules` nega acesso de cliente.
- A volta do checkout não grava cancelamento, então uma falha ali não derruba a confirmação do pagamento.

## Raio de impacto

- `BillingSummaryDataDTO.cancellations` é obrigatório. Consumidores: `GET /payments/summary` e `BillingInsightsSection`.
- `cancelAtPeriodEnd` agora também reconhece `cancel_at` até o fim do período. Isso alcança a aba de cobrança da conta
  ("termina em"), a auditoria (`SUBSCRIPTION_CANCELLATION_SCHEDULE`) e o aviso de reativação. A auditoria e o aviso
  separam `canceled` antes de ler o campo, então o encerramento não gera um falso agendamento.
- `cancelSubscriptionForErasure` envia a marca nos dois usos: exclusão de conta e arquivamento pelo admin.
- O que chegou de `main` no expurgo (fila de jobs e `aiUsage`) roda depois do passo de cobrança e não lê a coleção nova. O
  webhook não enfileira job. O evento de fim que chega com o perfil já apagado grava só o registro por hash.

## Segurança (`security-audit`, modo de orientação)

Nenhuma vulnerabilidade confirmada no diff.

- Webhook: a gravação só acontece depois de `constructEvent` validar a assinatura.
- Resumo: continua atrás de `requireAdminApi` e devolve só contagens.
- Privacidade: o documento não tem id de assinatura, cliente ou perfil, nem o comentário livre. Os logs novos levam só o tipo
  do evento e o `requestId`. O hash é pseudonimização: `subscriptionActivation` guarda o id da assinatura, e quem lê o banco
  consegue casar os dois. `docs/ROPA.md` declara isso.

## Interface (`web-design-guidelines`)

`BillingCancellationsCard.tsx`: nada a corrigir. Listas nomeadas por `aria-labelledby`, número com `Intl.NumberFormat` e
`tabular-nums`, `min-w-0` com quebra no rótulo, estado vazio, tokens do tema e nenhuma animação. Textos nos três idiomas. O
handoff responde o gate de 6 perguntas e deixa a hierarquia visual para o `/test`.

## Corte da spec

Os seis itens do corte têm implementação. O item "quem desiste sai da conta" funcionava, mas o recancelamento depois da
desistência não. O "passo no expurgo" da tabela de impacto não existe, porque o registro não tem vínculo a remover; o plano já
registrava essa divergência.

## Verificar no `/test`

1. Desistir e cancelar de novo, com Firestore real (o defeito corrigido aqui). Enviar `customer.subscription.updated` assinado
   com `cancel_at_period_end: true`, depois outro com `false`, depois outro com `true`, com `created` crescente e o mesmo
   `sub_...`. Depois do segundo, `canceledAt` é `null` e o resumo não conta. Depois do terceiro, `canceledAt` tem a data nova
   e o resumo conta um.
2. Desistir e depois receber `customer.subscription.deleted` com `cancellation_details.comment =
   "account_closed_by_product"` e sem `feedback`. O registro fica com `cause: "account_closed"`.
3. Mesmo `event.id` enviado duas vezes, e o mesmo conteúdo com outro `event.id`. O resumo conta um.
4. `deleted` seguido de um `updated` com `created` menor. O registro continua com `ended: true`.
5. Excluir uma conta com assinatura e enviar o `deleted` depois do expurgo. Existe um documento em
   `subscriptionCancellation`, sem id da Stripe nem do perfil, e nenhum perfil é recriado.
6. Agendamento com `feedback: null` e, depois, um `updated` com `feedback: "too_expensive"`. Um registro só, com o motivo.
7. `feedback` com valor inventado aparece em "Outro".
8. `cancel_at` igual ao `current_period_end` do item: a aba de cobrança mostra "termina em".
9. `GET /payments/summary` com usuário comum responde 403.
10. Home do admin nos três idiomas, claro e escuro, 390 e 1440 px: cartão com duas listas, com uma lista e vazio. Comparar a
    altura do esqueleto (`h-72`) com a do cartão carregado.

Só com conta da Stripe (roteiro em `docs/PRE-PRODUCTION.md`, item 12, passo 2): formato do agendamento no portal, momento em
que o motivo chega, se o `feedback` anterior sobrevive à marca do produto e em que status termina uma assinatura `incomplete`
cancelada na exclusão de conta. Se terminar em `canceled`, quem nunca pagou soma um em "Conta excluída ou arquivada".

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| Repositório relendo documento com `canceledAt: null` e contando o novo cancelamento | Aberta. Cobre o defeito corrigido; cabe em `subscriptionCancellationRepository.test.ts`, com o Firestore falso que já existe |
| Teste de emulador para `subscriptionCancellation` | Aberta por decisão do plano. O item 1 acima exercita a transação e a consulta reais |
| Corrida sem perfil nem registro, com a desistência antes do agendamento | Aberta e aceita. Exige perda de vínculo e inversão de ordem ao mesmo tempo |

## Decisões

| Decisão | Regra | Produto? |
|---|---|---|
| Corrigir a leitura da data nula nesta etapa, contra o que o plano escrevia | `policy` (§3, plano errado se corrige) | não |
| Reutilizar `readFirestoreInstant` em vez de tratar `null` no helper local | `repo_pattern` | não |
| Manter o 500 quando a gravação do cancelamento falha | `repo_pattern` (igual a `recordPaidInvoice`) | não |
| Não criar o teste de regressão aqui e deixá-lo para o `/test` | `repo_pattern` (§7 do checklist) | não |

Nenhuma decisão ficou em aberto.

## Gates

| Gate | Resultado |
|---|---|
| Lint do repositório, depois da correção | passando |
| Typecheck dos 15 workspaces, com o merge de `main` | passando; o da `apps/api` foi repetido depois da correção |
| Testes da `apps/api`, depois da correção | 3078 passando |
| Testes dos outros 13 workspaces, com o merge de `main` | 4051 passando, 2117 deles na `apps/app` |
| `test:emulator` | não executado nesta etapa |

A máquina estava sobrecarregada. Na primeira tentativa, vários processos do Vitest não subiram a tempo; depois, `auth` teve
dois erros desse tipo e o `sdk` travou sem usar CPU. Os dois passaram quando rodados de novo, separados.

## Plano de commits

Primeiro, a conclusão do merge de `origin/main`. Depois:

1. `fix(api): count a cancellation made after a withdrawn one`
   - `apps/api/(shared)/repositories/subscription-cancellation.repository.ts`
2. `docs: fix punctuation in the payments guide`
   - `docs/PAYMENTS.md`
3. `docs(features): cancellation-reasons-insight`
   - `docs/features/cancellation-reasons-insight/STATE.md`
   - `docs/features/cancellation-reasons-insight/review/review.md`

Título de PR sugerido: `feat: show why people cancel on the admin home`.

## Commits realizados

- `a02b68ed` chore: merge main into feat/cancellation-reasons-insight (conflito só em `docs/SUBPROCESSORS.md`; a linha do
  Firestore ficou com `aiUsage` e `subscriptionCancellation`)
- `545c02d0` fix(api): count a cancellation made after a withdrawn one
- `b9ec94db` docs: fix punctuation in the payments guide
- `docs(features): cancellation-reasons-insight`, o commit que inclui este arquivo

O push para `origin/feat/cancellation-reasons-insight` é feito logo depois do último commit.

# Revisão: editar o preço dos planos pelo admin

Escopo: `git diff origin/main...HEAD` (59 arquivos). Nenhum achado bloqueante. Dois defeitos e uma imprecisão
de documentação foram corrigidos e commitados na branch.

## Branch

`feat/admin-plan-prices`, reutilizada. O nome vem do board. Passa no regex do projeto (forma sem `<project>`,
aceita quando a mudança cobre vários apps). Está 13 commits à frente de `origin/main` e nenhum atrás.

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `apps/app/.../prices/(pages)/(home)/PlanPricesClient.tsx:75` | Se a chave cria preço mas não edita produto, a Stripe recusa depois que o valor novo já está à venda. A resposta é `PAYMENTS_PROVIDER_PERMISSION_DENIED`, que não fecha o diálogo nem avisa que há dois preços ativos. O diálogo seguia com o campo de valor e escondia a linha "Troca incompleta". O mesmo valia para falha na releitura (`PAYMENTS_PROVIDER_UNAVAILABLE`) | Corrigido |
| 🟡 | `apps/api/(shared)/lib/plan-price.ts:381` | No `StripeIdempotencyError`, a API respondia `PAYMENTS_PLAN_PRICE_CHANGED` mesmo quando o sucessor tinha o valor pedido. O critério "Clique duplo e repetição" pede sucesso nesse caso | Corrigido |
| 🟢 | `docs/PAYMENTS.md:156` | Dizia que só os passos 4 e 6 deixam a troca incompleta, e sempre com `PAYMENTS_PLAN_PRICE_INCOMPLETE` | Corrigido |
| 🟢 | `apps/api/(shared)/lib/plan-price.ts:276` | A atualização do portal lê a lista inteira e a regrava. Dois admins trocando planos diferentes ao mesmo tempo podem desfazer a troca um do outro no portal, e a resposta diz `updated`. A Stripe não oferece escrita condicional ali. `stripe-setup --apply` conserta | Aceito |
| 🟢 | `apps/api/(shared)/validation/payments.schema.ts:10` | Preço antigo com id `plan_...` aparece na lista com botão e recebe `VALIDATION_FAILED`. O checkout já recusa o mesmo id | Aceito |
| 🟢 | `packages/shared/utils/helpers/formatPlanPrice.ts:38` | O handoff fala em COP, ISK e UGX. Comparando a regra com o `Intl` do Node 22.13, mudam 16 moedas: AFN, ALL, IQD, IRR, ISK, KPW, LAK, LBP, LYD, MMK, RSD, SLL, SOS, SYP, UGX e YER. COP não muda no Node. As 16 apareciam com o valor errado, se a lista de casas da Stripe estiver certa | Registrado |

### Conferido por leitura, sem defeito

- Ordem na Stripe: cria com `transfer_lookup_key`, relê como ativo, audita, limpa o cache, troca o
  `default_price`, atualiza o portal, arquiva e limpa o cache de novo. Arquivar é a última escrita, então o plano
  não fica sem preço ativo.
- Retomada: a API acha o sucessor por `metadata.replaces_price` e repete só os passos que aceitam repetição. O
  evento de auditoria usa o id do preço novo como chave, e por isso sai uma vez.
- Idempotência: a chave é o preço antigo, sem o valor. A→B→A funciona porque a volta parte de B e usa outra
  chave. Se alguém reativa A no Dashboard dentro das 24 h, a resposta repetida traz B arquivado e a releitura
  para com 409.
- Dois admins: o segundo valor cai em sucessor existente ou em `StripeIdempotencyError`, sem terceiro preço.
- Moeda: o formulário monta o inteiro por texto e a API confere com `isChargeableAmount`. As casas vêm da mesma
  função na leitura e na escrita.
- Catálogo regional e preço multimoeda: a API bloqueia antes de criar. Uma troca já começada pode terminar.
- Segurança (`security-audit`, modo de orientação): as duas rotas passam por `requireAdminApi`, a impersonação é
  barrada antes da Stripe, o corpo é `strictObject`, e resposta e log levam só código, tipo e etapa. Nenhum
  achado.

## Correções aplicadas

- `apps/api/(shared)/lib/plan-price.ts`: no `StripeIdempotencyError`, sucessor ativo com o valor pedido segue para
  a conclusão. Com outro valor continua 409; sem sucessor, 503.
- `apps/app/.../prices/(pages)/(home)/PlanPricesClient.tsx`: o diálogo usa a linha atual da lista. Depois de uma
  recusa que deixou a troca pela metade, ele passa para "Concluir troca" quando a lista recarrega.
- `apps/api/__tests__/planPrice.test.ts` e `apps/app/__tests__/planPrices.test.tsx`: um caso novo em cada.
- `docs/PAYMENTS.md`: qual código sai em cada ponto de falha.
- `docs/PRE-PRODUCTION.md`, item 12: medir se uma recusa de valor prende a chave de idempotência.

## Raio de impacto

- `packages/shared`: `formatPlanPrice` e `toMajorUnits` são lidos pela aba de cobrança, home do admin, ficha do
  usuário, landing, e-mails (`weekly-digest`, `withdrawal-confirmation`) e analytics de checkout. BRL, USD, EUR,
  JPY e CLP não mudam.
- `packages/sdk`: só adições. `AuditEventDTO.priceChange` é opcional.
- `AccountBillingPanel`: o nome do plano passa a aceitar o produto; o valor continua vindo do preço contratado.
- Divergência da spec, já decidida no plano: `packages/shared`, a aba de cobrança e o portal entraram no diff sem
  constar do corte. Os oito itens do corte têm código correspondente.

## Interface

`web-design-guidelines`: nenhum achado. `sloplint --scope app` nos arquivos da tela: 2 `FAIL 26a` e 4
`REFLEX 26b`, os mesmos tipos que o handoff dispensou, com razão: foco, pressão e desabilitado vêm do `Button` e
do `Input`. O gate de 6 perguntas está respondido no handoff.

## Verificar no `/test`

Nada abaixo foi medido. Para simular a API, intercepte `**/payments/plan-prices**` no browser.

1. Diálogo depois de recusa: `PUT` com 503 `PAYMENTS_PROVIDER_PERMISSION_DENIED` e o `GET` seguinte com
   `pendingUnitAmount` preenchido. O diálogo deve virar "Concluir troca" e o foco deve continuar dentro dele.
2. Foco ao fechar: depois do sucesso, no botão da linha nova. Depois de um 409 em que a linha some, anotar onde
   para.
3. Clique duplo e Enter repetido com o `PUT` atrasado 2 s: um só `PUT`. Esc nesse intervalo não fecha.
4. `/admin/prices` em claro, escuro, 390 px e 1440 px, nos três idiomas: lista, vazio, desligado, erro, bloqueado
   e troca incompleta. Em 390 px, alcançar o botão da última coluna.
5. Nome de plano com 80 caracteres e valor 99999999 na tabela, no diálogo e na trilha.
6. Item "Preços": aparece quando a conta chega com `planAccess.enforced`, some em `simple` e sem Stripe.
7. `curl` no `GET` e no `PUT`: sem sessão (401), usuário comum (403), impersonação no `PUT` (403), corpo inválido
   (400) e chave fictícia (503 `PAYMENTS_PROVIDER_PERMISSION_DENIED`, sem mensagem da Stripe no corpo nem no log).
8. Trilha com um evento de preço semeado e um evento antigo sem `priceChange`. A atividade da conta mostra só o
   rótulo.
9. Aba de cobrança com `priceId` fora do catálogo e `productId` nele: nome do plano e valor antigo. Checkout com
   404 `PAYMENTS_PLAN_NOT_FOUND`: a lista recarrega.

O comportamento na Stripe de verdade fica como não verificado sem conta de teste.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| Troca incompleta pela tela contra a API real (handoff) | Aberta. A tela e a API têm teste separado |
| Corrida entre dois admins só na Stripe falsa (handoff) | Aberta. Os três ramos da chave de idempotência estão cobertos |
| A→B→A em sequência | Aberta. Cabe em `planPrice.test.ts` |
| `PUT` com preço avulso ou produto arquivado (404) | Aberta |
| `listPlanPrices`: ordenação, produto arquivado fora e falha da Stripe | Aberta |
| Falha de permissão em `default` e `archive` | Aberta. O teste só cobre a etapa `create` |

## Decisões

| Decisão | Regra | Produto |
|---------|-------|---------|
| O diálogo acompanha a lista, sem fechar em toda recusa: fechar apagaria o valor digitado numa falha passageira | `least_impact` | não |
| Mesmo valor com a chave de idempotência ocupada conclui a troca | `spec` (critério do plano) | não |
| Falha ao gravar a auditoria não interrompe a troca; fica no log | `repo_pattern` | não |
| A disputa na atualização do portal fica como está | `least_impact` | não |

Nenhuma decisão em aberto.

## Gates

| Comando | Resultado |
|---------|-----------|
| `typecheck` de `app`, `api`, `web`, `@repo/sdk`, `@repo/shared`, `@repo/internationalization` | sem erro |
| `pnpm check` | 2192 arquivos, sem erro |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |
| `planPrice.test.ts` (só o arquivo) | 36 testes |
| `planPrices.test.tsx` (só o arquivo) | 13 testes |

O workspace `email` não tem script de `typecheck`. A suíte completa não foi rodada.

A varredura de `docs/features/admin-plan-prices/` por credencial e e-mail não achou nada.

## Plano de commits

1. `fix(api): finish a price change when the same amount already won`: `apps/api/(shared)/lib/plan-price.ts`,
   `apps/api/__tests__/planPrice.test.ts`
2. `fix(app): offer to finish a half done price change in the open dialog`:
   `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/prices/(pages)/(home)/PlanPricesClient.tsx`,
   `apps/app/__tests__/planPrices.test.tsx`
3. `docs: describe where a price change can stop`: `docs/PAYMENTS.md`, `docs/PRE-PRODUCTION.md`
4. `docs(features): admin-plan-prices`: `docs/features/admin-plan-prices/review/review.md`,
   `docs/features/admin-plan-prices/STATE.md`

Commits realizados:

- `2b412ab1` fix(api): finish a price change when the same amount already won
- `91681cdb` fix(app): offer to finish a half done price change in the open dialog
- `634e93fb` docs: describe where a price change can stop
- este arquivo e o `STATE.md` entram no commit seguinte, `docs(features): admin-plan-prices`

Os quatro vão para `origin/feat/admin-plan-prices` no push que encerra a revisão.

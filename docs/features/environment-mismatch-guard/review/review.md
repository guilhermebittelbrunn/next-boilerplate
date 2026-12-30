# Revisão: impedir que o preview use a produção, e vice-versa

Diff revisado: `git diff origin/main...HEAD` em `11341c45` (36 arquivos), sem commits atrás de `origin/main`.

**Resultado:** nenhum bloqueante. O código entrega o corte de MVP da spec. As correções foram uma imprecisão nas mensagens da
subida e quatro trechos de documentação.

## Branch

`feat/environment-mismatch-guard`, reutilizada, a partir de `main`. O nome passou no regex (`branch OK`). Quem nomeia é o
board, então nada foi renomeado.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `apps/api/instrumentation.ts:43-54` | Com chave de teste em produção e sem `STRIPE_WEBHOOK_SECRET`, ou no modo `simple`, a subida dizia "Paid features stay locked". Nesses casos `isBillingEnabled()` é `false`, e o que é pago está aberto. O aviso da exceção também dizia que a produção "sells", sem ser verdade ali | Corrigido no texto |
| 🟡 | `docs/FORKING.md:1208` | A conferência "com os três apps no ar" pedia um checkout em modo de teste. Em Production ele agora responde 503 | Corrigido |
| 🟡 | `docs/PRE-PRODUCTION.md:997` | O "Como verificar" do item 12 usa a conta de teste contra a API publicada e promete `{"ok":true}`. No estado bloqueado vem `{"ok":true,"ignored":true}` | Corrigido |
| 🟡 | `docs/delivery/cowork-infra-prompt.md:72` | O prompt que executa a parte 2 da entrega não trazia as três conferências acrescentadas em `02-infra-hardening.md` | Corrigido |
| 🟢 | `docs/PAYMENTS.md:63` | "Mantém o acesso" omitia que a aba deixa de mostrar o plano e o portal, e que uma assinatura de teste nunca vence, porque o evento que a encerraria é ignorado | Corrigido |
| 🟢 | `specs/BACKLOG.md` | A spec não aparece na fila | Sem ação: é do `/spec --close` |

### Fora do escopo, sem correção

- `apps/api/(shared)/lib/billing.ts:415` lê `resource_missing` como cancelamento feito. Com a chave real trocada pela de
  teste, excluir a conta ou arquivar o usuário pode deixar a assinatura real cobrando. Já era assim; está em `PAYMENTS.md`.
- Produção com chave **real** e segredo de webhook de **teste** ainda processa evento de teste. Exige acesso à conta
  Stripe e a troca do segredo. A spec limita a recusa ao estado da chave de teste.
- `env:doctor --production` e `vercel:provision` aceitam chave de teste sem avisar. A subida da API avisa.

## Vender ou exigir plano

Todo uso de `isBillingEnabled`, `getStripe` e `isPaymentsConfigured` foi conferido.

| Lado | Consumidores | Situação |
|---|---|---|
| Vender (`isSellingEnabled`) | `payments/checkout`, `checkout/confirm`, `purchases` (`POST`), `portal`, `plans`, `products`, `catalog` | Certo, nas sete |
| Exigir plano (`isBillingEnabled`) | `plan-access.ts:29`, `credits.ts:20`; por eles, os guards, `plan-limits.ts`, `GET /account`, as rotas de `entities` e a geração por IA | Certo, sem mudança |
| Só leitura (`isBillingEnabled`) | `payments/summary`, `weekly-digest-delivery.ts:29` | Certo: não chamam a Stripe |
| Sem conferência de cobrança | `GET /payments/purchases`, `/payments/credits`, `/payments/credits/entries` | Certo: leem registros da pessoa |
| Stripe direto | Webhook, `account-erasure.ts:221`, `users/[id]/route.ts:85` | O webhook foi coberto; os outros dois só cancelam e seguem como antes |

Não há outra rota que venda ou mude assinatura: a troca de plano e o cancelamento passam pelo portal, que está bloqueado.

Fora da `apps/api`: a `app` decide pelo `enabled` do catálogo (`AccountBillingPanel.tsx:474`) e por `planAccess`; a `web`,
pelo catálogo. O template do gerador de CRUD só usa o lado de exigir plano. `apps/e2e` e os workflows não definem
`VERCEL_ENV`. O SDK não mudou.

## Segurança

Revisão por leitura, com a `security-audit` em modo de orientação. Nenhum achado confirmado.

- **Webhook.** A ordem é chaves presentes, assinatura, `livemode`, deduplicação e handler. O `livemode` só é lido do evento
  já verificado. O evento ignorado não é marcado, então o reenvio pelo Dashboard funciona depois de ligar a exceção.
- **Confirmação da volta.** `checkout/confirm` também para. Sem isso, uma sessão de teste gravaria a assinatura sem passar
  pelo webhook.
- **Mensagens.** Nenhuma traz a chave nem o id do projeto. O evento ignorado registra só o tipo e o id da requisição.
- **Exceção.** Só `"true"` libera, com espaço e maiúscula tolerados. Vazio ou outro valor mantém a venda parada.
- **`VERCEL_ENV` ausente.** Falha aberta de propósito (a spec pede "nada muda"), sem aviso no log. Os roteiros cobram as
  variáveis de sistema.
- **Chave com espaço.** Espaço no começo derruba a validação de `packages/payments/keys.ts`; no fim, a classificação faz
  `trim`. Chave sem `test` nem `live` no prefixo não é classificada.
- **Projeto Firebase.** A leitura segue `packages/auth/keys.ts`. A diferença entre `||` e `??` só aparece com
  `FIREBASE_ADMIN_PROJECT_ID` vazia, caso em que a API já não sobe.

## Afirmações do handoff

| Afirmação | Leitura |
|---|---|
| `isBillingEnabled` mantém a semântica e quatro consumidores não foram tocados | Confirmada |
| O build passa com a configuração errada | Confirmada: `registerInstrumentation` retorna em `phase-production-build` |
| `next dev` encerra em vez de responder 500 | Confirmada no `next@16.4.6`: `render-server.js` espera `server.prepare()`, que chama `register`; o erro chega ao `catch` de `start-server.js:423-427`, que faz `process.exit(1)`. O plano estava errado |
| O isolamento em `vitest.config.mts` protege o build da Vercel | Confirmada para as três variáveis; os casos novos definem a própria chave |
| `vercel:provision` não envia `FIREBASE_PRODUCTION_PROJECT_ID` | Confirmada em `variables.mjs` e `plan.mjs` |
| Números da suíte e mutações | Não refeitos |

## Correções aplicadas

- `apps/api/instrumentation.ts`: texto das duas mensagens. O prefixo, o nível do log e as condições não mudaram.
  - Bloqueado: "Paid features stay locked and test webhook events are ignored" virou "Test webhook events are ignored and
    the plan requirement is unchanged".
  - Exceção: "production sells with a test key and nobody is charged" virou "a test key may sell in production, and nobody
    is charged".
- `docs/PAYMENTS.md`: linha de quem já assinava.
- `docs/FORKING.md`: o que o checkout de teste pede em Production, na seção 11.
- `docs/PRE-PRODUCTION.md`: o mesmo no "Como verificar" do item 12.
- `docs/delivery/cowork-infra-prompt.md`: três conferências no projeto da API.

## Verificar no `/test`

1. **O que é pago continua fechado e nada é vendido** (maior risco). `next start` com `VERCEL_ENV=production`, chave de
   teste inventada e emulador. Medir: um erro `[payments]` no log, `GET /payments/catalog` com `enabled: false`, as quatro
   rotas de escrita com 503 e o recurso protegido com 403 para quem não assina.
2. **Evento de teste não grava.** No mesmo estado, `POST /webhooks/payments` com payload assinado por
   `stripe.webhooks.generateTestHeaderString`: 200 `ignored`, perfil e `paymentEvent` iguais. Repetir com a exceção ligada
   e o mesmo `event.id`: agora processa.
3. **Preview com chave real.** `next build` e `next start` com `VERCEL_ENV=preview`: o build passa, o start sai com código
   1, a linha `[boot]` cita a variável e a chave não aparece no log.
4. **`next dev` recusado encerra.** `VERCEL_ENV=development`, chave real inventada, `npx next dev -p <porta livre>`. Medir
   a mensagem, o código de saída e a porta sem escuta. O critério do plano que fala em 500 em toda rota deve ser trocado.
   `vercel dev` não foi medido.
5. **Projeto Firebase declarado.** `next start` com `VERCEL_ENV=preview` e `FIREBASE_PRODUCTION_PROJECT_ID` igual ao
   projeto em uso (não sobe) e diferente (sobe).
6. **Convite de plano leva a "Cobrança em breve".** No estado do item 1, com `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` na `api`
   e na `app`: pt-br, en e es, tema claro e escuro.
7. **Quem já assina usa o recurso**, com `subscription.status = active` no emulador. A aba mostra "Cobrança em breve", sem
   o plano.
8. **Só a chave secreta de teste em produção.** Sem `STRIPE_WEBHOOK_SECRET` saem duas linhas, `billing is DISABLED` e
   `selling is DISABLED`, e a segunda não pode dizer que o pago está fechado.
9. **Sem `VERCEL_ENV`**, as linhas da subida são as de `origin/main`.

Fora do alcance do ambiente: deploy real na Vercel, evento da sandbox da Stripe e a resposta da Stripe ao cancelar uma
assinatura real com chave de teste.

## Lacunas de teste

| Lacuna | Veredito |
|---|---|
| Exclusão de conta no estado bloqueado (do handoff) | Fora de escopo: o código não mudou e `accountDeletionRoute.test.ts` cobre o caminho |
| Convite de plano na tela (do handoff) | Continua aberta; o item 6 acima mede. Um teste novo não se justifica: nenhuma tela mudou |
| Exceção ligada: as rotas voltam a chamar a Stripe | Aceita: o caso novo mede `isSellingEnabled()`, e os testes de cada rota cobrem a venda ligada |
| Resumo do admin no estado bloqueado | Aberta, risco baixo: trocar `isBillingEnabled` por `isSellingEnabled` em `payments/summary` não derruba teste. Um caso em `paymentsTestKeyInProduction.test.ts` basta |

## Decisões

| Decisão | Regra | De produto? |
|---|---|---|
| Corrigir as mensagens só no texto, sem condicionar ao segredo de webhook nem ao modo do produto | menor impacto | não |
| Orientar o checkout de teste em Production pela exceção temporária, e não pela Preview: o roteiro de entrega liga a proteção de deploy ali, que pode barrar o webhook | padrão do repo | não |
| Não bloquear exclusão de conta nem arquivamento no estado bloqueado, como o plano decidiu | menor impacto | sim |
| Deixar produção com chave real e evento de teste como está | spec | não |

## Gates estáticos

| Gate | Resultado |
|---|---|
| `pnpm check` | Passou: 1966 arquivos, sem erro, depois das correções |
| `pnpm turbo run typecheck --filter=api --filter=@repo/payments` | Passou: 2 de 2 tarefas, depois das correções (`@repo/payments` do cache) |

O diff não toca i18n. Da suíte, só rodou `instrumentation.test.ts`, por causa da mudança nas mensagens.

## Pendências de infra

Todas do fork: habilitar as variáveis de sistema da Vercel no projeto da `api`; declarar `FIREBASE_PRODUCTION_PROJECT_ID` na
Preview; conferir chave real em Production e de teste na Preview, cada uma com o próprio segredo de webhook; deixar
`BILLING_TEST_KEY_IN_PRODUCTION_ENABLED` vazia em Production, salvo demonstração; provar a queda num deploy real de Preview.

## Plano de commits

1. `fix(api): stop claiming paid features are locked at boot`: `apps/api/instrumentation.ts`
2. `docs(payments): explain test checkouts against production`: `docs/PAYMENTS.md`, `docs/FORKING.md`,
   `docs/PRE-PRODUCTION.md`, `docs/delivery/cowork-infra-prompt.md`
3. `docs(features): environment-mismatch-guard`: `docs/features/environment-mismatch-guard/review/review.md`,
   `docs/features/environment-mismatch-guard/STATE.md`

## Commits realizados

- `ac8ac80b` fix(api): stop claiming paid features are locked at boot
- `64bd2113` docs(payments): explain test checkouts against production
- Este arquivo e o `STATE.md` entram no commit seguinte, `docs(features): environment-mismatch-guard`.

Os três vão para `origin/feat/environment-mismatch-guard` no fim da etapa. Depois das correções,
`apps/api/__tests__/instrumentation.test.ts` passou com 33 de 33 casos; o resto da suíte fica para o `/test`.

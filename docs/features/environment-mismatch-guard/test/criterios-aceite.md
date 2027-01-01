# Critérios de Aceite (Checklist)

Status: ✅ aprovado · ❌ reprovado · 🔒 não verificado. Os números de cada medição estão em `report.md`.

- ✅ **Preview com chave real não sobe**
  Com `VERCEL_ENV=preview` e `STRIPE_SECRET_KEY` começando com `sk_live_` ou `rk_live_`, o processo do build de
  produção encerra com código 1 antes de acessar o Firebase. A linha `[boot]` cita `STRIPE_SECRET_KEY` e o ambiente
  preview, sem a chave. `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"` não libera esse caso.

- ✅ **Desenvolvimento declarado pela Vercel recusa a mesma chave**
  Com `VERCEL_ENV=development` e chave real, tanto o `next start` quanto o `next dev` encerram com código 1 e nada
  fica escutando na porta. O plano previa respostas 500 com o processo de pé, e isso não acontece no Next 16.4.6.
  `vercel dev` não foi medido.

- ✅ **Preview que aponta para o Firebase de produção não sobe**
  Com `FIREBASE_PRODUCTION_PROJECT_ID` igual ao projeto em uso, o processo encerra e a mensagem cita as duas
  variáveis, sem mostrar o id. Espaço em volta e diferença de maiúscula não escapam. Com outro projeto, ou com a
  variável vazia, a API sobe.

- ✅ **Duas causas aparecem juntas**
  Preview com chave real e com o projeto de produção encerra uma vez só. A linha `[boot]` traz os dois problemas.

- ✅ **O build não quebra**
  O `next build` da API termina com `VERCEL_ENV=preview` e chave real no ambiente. A recusa só acontece quando o
  servidor sobe.

- ✅ **Produção com chave de teste sobe sem vender**
  Com `VERCEL_ENV=production` e chave de teste, a API sobe e registra um `console.error` com o motivo e o nome da
  variável de exceção. Checkout, compra avulsa, portal e confirmação respondem 503 `PAYMENTS_NOT_CONFIGURED`. Planos,
  produtos e catálogo respondem 200 com `enabled: false`. Nenhuma chamada sai para a Stripe.

- ✅ **O que é pago continua fechado nesse estado**
  `planAccess.enforced` vem `true` em `GET /account`, quem não assina recebe 403 `PLAN_SUBSCRIPTION_REQUIRED` no
  recurso protegido e o assinante sem saldo recebe 402 `CREDITS_INSUFFICIENT` na ação com custo. O limite do gratuito
  aparece em `GET /entities/usage`. A recusa por limite na criação não foi medida no app rodando, porque a exigência
  de recurso barra antes, e fica coberta pelos testes de unidade.

- ✅ **O convite da tela leva a "Cobrança em breve"**
  Em Nova entidade, quem não assina vê o convite com o botão de planos. O botão abre `/account?tab=billing`, que
  mostra o aviso de cobrança em breve, sem plano, checkout ou portal. Conferido em pt-br, en e es, tema claro e
  escuro, em 1280 px e 390 px.

- ✅ **Quem já assinava mantém o acesso**
  Um perfil com assinatura `active` e o recurso no plano continua criando entidade. A aba mostra "Cobrança em breve",
  sem o plano. A assinatura gravada não muda com a subida nem com as leituras.

- ✅ **Evento de teste não libera nada**
  No estado bloqueado, um evento assinado com `livemode: false` responde 200 `{ ok: true, ignored: true }`, inclusive
  no reenvio. Perfil, compras, créditos e `paymentEvent` ficam como estavam. Evento com `livemode: true` é processado
  e assinatura inválida responde 400 `VALIDATION_FAILED`.

- ✅ **A exceção volta a vender e avisa**
  Com `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"`, catálogo, planos, produtos, checkout e portal voltam a falar
  com a Stripe, o mesmo `event.id` antes ignorado passa a ser processado e a subida registra um `console.warn`. Vazia
  ou `"false"`, a venda continua parada. A exceção não tem efeito sobre chave real em preview.

- ✅ **Exclusão de conta não trava**
  No estado bloqueado, `POST /account/deletion` responde 200 e `DELETE /users/[id]` responde 204. Os dois cancelam a
  assinatura de teste antes de concluir.

- ✅ **Sem `VERCEL_ENV`, nada muda**
  Com a variável ausente, chave real com projeto declarado, chave de teste e nenhuma chave sobem com as mesmas linhas
  de log do `instrumentation.ts` de `origin/main`. `pnpm dev`, os testes e o fork sem chaves da Stripe seguem iguais.
  O E2E no emulador (`pnpm e2e`) não rodou nesta passada.

- ✅ **As variáveis novas estão nas listas do repositório**
  `.env.example` da API, `env:doctor` e `vercel:provision` conhecem as duas. O `vercel:provision` envia a exceção e
  não envia `FIREBASE_PRODUCTION_PROJECT_ID`, explicando que ela só protege na Preview.

- 🔒 **A conferência age num deploy real da Vercel**
  Um deploy de Preview com credencial de produção precisa cair ao receber a primeira chamada, com a causa no log. Isso
  depende das variáveis de sistema habilitadas no projeto e de um deploy real. Um evento vindo da sandbox da Stripe e
  o cancelamento de uma assinatura real com chave de teste também não foram medidos.

---

## Roteiro de teste manual

Use o emulador do Firebase e chaves inventadas (`sk_test_fake`, `sk_live_fake`, `whsec_fake`). Faça o build da API uma
vez, com `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE="advanced_entities"` na `api` e na `app`, e suba com `next start`
trocando as variáveis a cada passo.

| # | O que fazer | Resultado esperado |
|---|---|---|
| 1 | Subir com `VERCEL_ENV=preview` e `sk_live_fake` | Sai com código 1; `[boot]` cita `STRIPE_SECRET_KEY` e `preview`; a chave não aparece |
| 2 | `preview`, `sk_test_fake` e `FIREBASE_PRODUCTION_PROJECT_ID` igual ao projeto em uso | Sai com código 1; a mensagem cita as duas variáveis, sem o id |
| 3 | O mesmo com o id de outro projeto | Sobe |
| 4 | `VERCEL_ENV=development` e `sk_live_fake`, com `next dev` | O processo encerra e a porta fica sem escuta |
| 5 | `VERCEL_ENV=production`, `sk_test_fake` e `whsec_fake` | Sobe e registra `[payments] selling is DISABLED` |
| 6 | `GET /payments/catalog` | 200 com `enabled: false` |
| 7 | Entrar com a conta comum do seed e abrir Entidades, depois Novo | Convite "Disponível para assinantes" com o botão "Ver planos" |
| 8 | Clicar em "Ver planos" | Aba Cobrança com "Cobrança em breve" |
| 9 | Enviar a `POST /webhooks/payments` um evento assinado com `livemode: false` | 200 `{ ok: true, ignored: true }`; o perfil não muda |
| 10 | Gravar no perfil uma assinatura `active` e o recurso, e voltar a Nova entidade | O formulário abre e salva |
| 11 | Reiniciar com `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"` | A subida avisa; a aba Cobrança lista os planos |
| 12 | Reiniciar sem `VERCEL_ENV` | Nenhuma linha sobre ambiente ou venda parada |

Sem uma Stripe de mentira, os passos 11 e o catálogo com venda ligada respondem `PAYMENTS_PROVIDER_UNAVAILABLE` com
chave inventada, porque a chamada sai para a Stripe de verdade e é recusada.

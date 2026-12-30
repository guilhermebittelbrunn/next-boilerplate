# Análise e blueprint: impedir que o preview use a produção, e vice-versa

Spec: `environment-mismatch-guard`. Branch: `feat/environment-mismatch-guard`.

**As linhas citadas são de `8b8b0616` (`origin/main`).** A branch saiu de `766163d1`, 26 commits atrás, e a spec
cita as linhas antigas. O `/develop` começa trazendo `origin/main` para a branch.

## O que mudou em relação à spec

| A spec diz | Em `8b8b0616` | Efeito no plano |
|---|---|---|
| A chave só aceita `sk_`, e `rk_` fica fora do corte | `packages/payments/keys.ts:4` aceita `sk_` e `rk_` | A classificação cobre `sk_test_`, `rk_test_`, `sk_live_` e `rk_live_` |
| `isBillingEnabled` decide venda, plano, limite e crédito | Também decide o resumo do admin e o resumo semanal | Os dois entram na tabela da §4.1 |
| Nada distingue chave de teste de real | `apps/api/scripts/stripeSetupPlan.mjs:36-41` já faz isso, só no script | A regra é a mesma; o script não muda (§11, D13) |
| Duas variáveis novas na API | `env-doctor` e `vercel-provision` têm listas fechadas, conferidas por teste | As duas variáveis entram nessas listas (§10.7) |

Nenhuma dessas diferenças muda o corte aprovado.

---

## Etapa 1: análise

### 1. Contexto

#### Objetivo

Quando uma variável é marcada no ambiente errado da Vercel, a API passa a perceber ao subir. Preview com credencial de
produção não sobe. Produção com chave de teste sobe, para de vender e mantém fechado o que é pago.

#### Corte desta rodada

| Item da spec | Onde está no plano |
|---|---|
| Preview ou desenvolvimento da Vercel não sobe com chave real | §4.3, §10.2, §10.3 |
| Produção com chave de teste sobe sem vender e registra erro | §4.1, §10.3, §10.4 |
| O que é pago continua fechado, e evento de teste não libera nada | §4.1, §4.2, §10.5 |
| Id do projeto Firebase de produção declarado; preview que aponta para ele não sobe | §4.4, §10.2 |
| Exceção para demonstrar com chave de teste, com aviso na subida | §10.2, §10.3 |
| Nenhuma mensagem mostra o valor da chave | §6 |
| Sem `VERCEL_ENV`, nada muda | §4.3 |

#### Fora do escopo

O que a spec exclui continua fora: banco por PR, exceção para chave real em preview, produção apontando para Firebase de
teste, Resend e Arcjet, conferência em `app` e `web`, faixa visual. Também ficam fora:

- evento de teste em produção que usa chave **real** (§4.2);
- regra nova no `env:doctor` que acuse chave de teste em `--production`;
- bucket do Storage ou `FIREBASE_WEB_API_KEY` de outro projeto.

### 1.1 Apps impactados, painel e modo de produto

| Onde | O que muda |
|---|---|
| `packages/payments` | Arquivo novo `key-mode.ts`, que diz se a chave é de teste ou real |
| `apps/api` | Avaliação do ambiente, subida, `isSellingEnabled`, sete rotas de pagamento, webhook, `env.ts`, `.env.example` |
| `scripts/env-doctor`, `scripts/vercel-provision` | As duas variáveis nas listas |
| `docs`, `CHANGELOG.md`, skill `payments-flow` | §10.8 |
| `apps/app`, `apps/web`, `packages/sdk`, `packages/internationalization` | Nenhuma mudança |

- **Área do painel:** a comum percebe a venda parada. O admin não muda.
- **Modo de produto:** em `simple` nada se vende, então só valem as recusas de subida e o erro no log.
- **Genérico × específico:** o mecanismo é do core. Os valores das variáveis são do fork.

### 1.2 Fontes

A spec e o código. Não há card, wiki nem print. Referências não lidas: nenhuma.

### 2. Dados (Firestore)

N/A. Nenhuma coleção, campo, índice ou regra muda. A assinatura já gravada continua sendo lida do perfil
(`apps/api/(shared)/lib/plan-access.ts:26-36`), e por isso quem assinava mantém o acesso.

### 3. Contrato `@repo/sdk`

N/A. As rotas usam respostas que já existem: `{ enabled: false }` e `PAYMENTS_NOT_CONFIGURED`.

### 4. API (`apps/api`)

#### 4.1 Vender ou exigir plano

`isBillingEnabled` (`apps/api/(shared)/lib/billing.ts:33-39`) **mantém o nome e a semântica**: a cobrança está
configurada, então o produto exige plano. Uma função nova, `isSellingEnabled`, responde se pode vender.

O motivo é o raio de impacto. Trinta e um arquivos de teste e o template do gerador de CRUD
(`turbo/generators/crud/templates/tests.ts:40`) substituem o módulo `billing` por um objeto que só tem `isBillingEnabled`,
e todos exercitam o lado "exigir plano". Já os testes das rotas de pagamento usam o `billing.ts` verdadeiro. Trocar só as
rotas deixa os 31 como estão.

"Estado bloqueado", daqui em diante, é: `VERCEL_ENV=production`, chave de teste e exceção desligada.

| Consumidor de `isBillingEnabled` | Lado | No estado bloqueado |
|---|---|---|
| `payments/checkout/route.ts:30` | vender | 503 `PAYMENTS_NOT_CONFIGURED` |
| `payments/purchases/route.ts:53` (`POST`) | vender | 503 `PAYMENTS_NOT_CONFIGURED` |
| `payments/portal/route.ts:16` | vender | 503 `PAYMENTS_NOT_CONFIGURED` |
| `payments/checkout/confirm/route.ts:54` | vender | 503. Confirmar uma sessão de teste gravaria a assinatura, o mesmo efeito do webhook |
| `payments/plans/route.ts:22` | vender | 200 `{ enabled: false, plans: [] }`, que leva a aba a "Cobrança em breve" |
| `payments/products/route.ts:19` | vender | 200 `{ enabled: false, products: [] }` |
| `payments/catalog/route.ts:26` | vender | 200 `{ enabled: false, plans: [] }`; a landing mostra "Planos em breve" |
| `payments/summary/route.ts:13` (admin) | continuar | Igual: lê só o Firestore e mostra o que já foi registrado |
| `(shared)/lib/plan-access.ts:29` | exigir plano | `enforced: true` |
| `(shared)/lib/credits.ts:20` | exigir plano | Débito segue |
| `(shared)/lib/weekly-digest-delivery.ts:29` | continuar | Igual: lê só o Firestore |

Os consumidores indiretos passam por `toPlanAccess` ou `creditChargeOf` e não precisam de mudança: `GET /account`
(`account/route.ts:33`), os guards `plan.ts:23` e `organization.ts:51`, `plan-limits.ts:63`, as rotas de `entities`
(criar, importar, restaurar, restaurar em lote e uso) e `ai/generations/route.ts:61`.

`GET /payments/purchases` e `GET /payments/credits` não consultam cobrança nenhuma: leem registros da pessoa e respondem
igual em qualquer estado.

| Uso direto do cliente `stripe`, sem `isBillingEnabled` | No estado bloqueado |
|---|---|
| Webhook (`webhooks/payments/route.ts:263`) | §4.2 |
| Expurgo da conta (`(shared)/lib/account-erasure.ts:210-234`) | Não muda |
| Arquivamento pelo admin (`users/[id]/route.ts:77-99`) | Não muda |
| `portal-configuration.ts`, `plan-catalog-cache.ts` | Não são alcançados: a rota responde antes |
| `plan-label.ts`, `billing-sync.ts` | Só pelo webhook e pela confirmação, já cobertos |

**Exclusão de conta não trava.** Assinatura de teste é cancelada com a chave de teste, como hoje. Se a assinatura gravada
for real, a chave de teste não a enxerga. A Stripe deve responder `resource_missing` (suposição, não medida aqui), e
`cancelSubscriptionForErasure` (`billing.ts:408-422`) trata esse código como cancelamento feito. A conta seria apagada e a
assinatura real **continuaria cobrando**. Isso já acontece hoje e depende de alguém trocar a chave real pela de teste em
produção. O plano não altera o comportamento (§11, D9), mas o documenta em `PAYMENTS.md`.

**Fork sem chaves da Stripe:** `isBillingEnabled` continua `false`, `isSellingEnabled` também, e o webhook responde 503
antes de chegar à conferência nova. Nada muda.

#### 4.2 Webhook

A conferência entra depois da assinatura verificada e antes da deduplicação, entre as linhas 290 e 292 de
`webhooks/payments/route.ts`. Antes disso o `livemode` não é confiável.

No estado bloqueado, evento com `livemode: false` responde **200 `{ "ok": true, "ignored": true }`**, registra
`webhook-test-event-ignored` e não chama handler nem `markProcessed`.

- **Por que 200.** A Stripe reenvia tudo que não é 2xx. Um 503 geraria reenvios de um evento que não vai ser aceito e
  marcaria o endpoint como falho.
- **Por que não marcar como processado.** Quem ligar a exceção depois consegue reenviar o evento pelo Dashboard, e ele é
  aplicado.
- **Por que olhar o `livemode`, e não só o estado.** Se o fork trocou só a chave secreta, o segredo do webhook ainda é o
  da conta real, e chegam renovações e cancelamentos de clientes. Esses eventos têm `livemode: true` e seguem o caminho de
  hoje. O cliente com chave de teste atrapalha pouco: o nome do plano é opcional (`plan-label.ts:47-52`), e a lista longa
  de recursos falha com 500 e é reenviada.
- **Todos os tipos de evento de teste são ignorados**, inclusive cancelamento e estorno. A tabela de impacto da spec diz
  "webhook recusa evento nesse estado".

| Produção na Vercel | `livemode: false` | `livemode: true` |
|---|---|---|
| Chave de teste, exceção desligada | 200 `ignored`, nada gravado | Processa, como hoje |
| Chave de teste, exceção ligada | Processa | Processa |
| Chave real | Processa, como hoje | Processa |

A linha "chave real" com evento de teste exige o segredo do endpoint de teste ao lado da chave real. A spec limita a
recusa ao estado da chave de teste, então isso fica como achado (§15).

#### 4.3 Subida

| `VERCEL_ENV` | Conferência |
|---|---|
| `preview` | Recusa chave real e o projeto declarado como de produção. Vale também para ambiente customizado, que a Vercel reporta como `preview` |
| `development` | A mesma recusa |
| `production` | Chave de teste: `console.error` sem a exceção, `console.warn` com ela |
| ausente, vazio ou outro valor | Nenhuma |

- **Preview** roda um build de produção. `bootOrExit` (`instrumentation-node.ts:8-20`) registra `[boot] <mensagem>` e
  encerra com código 1.
- **`vercel dev`** roda com `NODE_ENV=development`. Ali `bootOrExit` só relança o erro: o processo continua de pé e o
  Next responde 500 em toda rota, segundo o comentário do próprio arquivo. Nenhuma rota chega ao banco ou à Stripe, então
  a recusa funciona. O `/test` confirma (§8).
- **Build.** O Next não chama `register` no `next build`: `registerInstrumentation` retorna quando `NEXT_PHASE` é
  `phase-production-build` (conferido no `next@16.4.6` instalado, `instrumentation-globals.external.js:119`). O deploy
  termina e a queda aparece na primeira chamada, como a spec prevê.
- **Ordem.** A recusa é a primeira linha de `prepareServer`, antes de `CORS_ORIGIN` e de qualquer acesso ao Firebase. O
  aviso da chave de teste fica logo depois de `warnOnHalfConfiguredPayments`.
- **Duas causas juntas** saem na mesma mensagem, para a pessoa não descobrir a segunda no deploy seguinte.

`pnpm dev`, o E2E e o emulador não definem `VERCEL_ENV` (`apps/e2e/support/stackEnv.ts`), então nada roda ali. A exceção é
quem trouxe a variável no `.env.local`: aí o ambiente está declarado, e chave real passa a ser recusada.

#### 4.4 Projeto Firebase em uso

O Admin SDK usa `FIREBASE_ADMIN_PROJECT_ID` e cai para `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
(`packages/auth/keys.ts:46-48`, `packages/auth/server.ts:71-81`). A conferência lê as duas na mesma ordem e compara com
`FIREBASE_PRODUCTION_PROJECT_ID`.

- Os dois lados passam por `trim()` e `toLowerCase()`. O id do Firebase é minúsculo, então só erro de digitação muda.
- Vazio ou só espaços, de qualquer lado, conta como ausente e não gera recusa.
- Não há exceção para emulador. Sem `VERCEL_ENV` a conferência não roda, e o id `demo-` não é de produção.

#### 4.5 Códigos de erro

Nenhum código novo. `PAYMENTS_NOT_CONFIGURED` já tem tradução.

### 5. Front-end

Nenhum arquivo muda. O caminho, conferido por leitura:

1. `planAccess.enforced` continua `true`, e o `PlanGate` mostra o convite com o link `/account?tab=billing`
   (`apps/app/shared/components/ui/PlanGate.tsx:50-88`).
2. A aba recebe `enabled: false` e mostra "Cobrança em breve" (`AccountBillingPanel.tsx:474-476`).
3. Os blocos de compra avulsa e de pacotes de crédito recebem lista vazia (`AccountPurchasesSection.tsx:195`,
   `AccountCreditsSection.tsx:141`).
4. A página de preços da landing recebe lista vazia (`apps/web/shared/lib/planCatalog.ts:48`).

Quem já assina também vê "Cobrança em breve" no lugar do plano, porque a aba decide pelo catálogo antes de olhar a
assinatura. O acesso continua. Já é assim hoje quando a cobrança é desligada.

**i18n:** nenhuma chave nova. As mensagens novas são de log, em inglês, como as outras da subida.

**Direção visual:** N/A. Não há tela nem componente novo, então nenhuma skill de design se aplica.

### 6. Autorização e segurança

- **Mensagens.** Citam o nome da variável, o ambiente e o prefixo esperado. Não repetem a chave.
- **Id do projeto.** Também não aparece. Ele não é segredo (vai ao navegador em `NEXT_PUBLIC_FIREBASE_PROJECT_ID`), mas o
  nome da variável já diz o que trocar, e assim nenhuma mensagem da subida repete valor.
- **Falha fechada.** Exceção com valor diferente de `"true"` não vende.
- **Impersonação:** sem mudança. A checagem de cobrança vem depois do guard, como hoje.
- **Webhook:** a assinatura continua sendo verificada primeiro. Requisição sem assinatura responde 400 em qualquer estado.
- **Chave sem prefixo conhecido** (`sk_` sem `test` nem `live`) não é classificada, e o comportamento fica o de hoje.

### 7. Testes (Vitest)

Todos de unidade ou de rota com mocks. Nenhum pede emulador, porque nenhuma consulta muda.

#### 7.1 Isolamento, antes dos casos

O build da Vercel roda os testes com as variáveis do projeto (`apps/api/vitest.config.mts:16-24`). Com a mudança, um fork
que demonstra em produção com chave de teste veria os testes das rotas de pagamento falharem e o **deploy de produção
parar**. O `test.env` desse arquivo passa a zerar `VERCEL_ENV`, `FIREBASE_PRODUCTION_PROJECT_ID` e
`BILLING_TEST_KEY_IN_PRODUCTION_ENABLED`.

#### 7.2 Casos

| Arquivo | Casos |
|---|---|
| `packages/payments/__tests__/keyMode.test.ts` (novo) | `sk_test_` e `rk_test_` são `test`; `sk_live_` e `rk_live_` são `live`; `sk_x`, `pk_live_x`, vazia e ausente são `null`; espaço em volta não muda |
| `apps/api/__tests__/deploymentEnvironment.test.ts` (novo) | **Recusa:** preview e development com chave real; preview com o projeto declarado; as duas causas na mesma mensagem; id com espaço e maiúscula; id vindo de `NEXT_PUBLIC_FIREBASE_PROJECT_ID`. **Sem recusa:** chave de teste; outro projeto; declaração vazia ou só espaços; `production`; `VERCEL_ENV` ausente, vazio e desconhecido. **Estado da chave:** `blocked` em produção com `sk_test_` e `rk_test_`; `allowed` com `"true"`, `" TRUE "`; `blocked` com `""`, `"1"`, `"false"`; `none` com chave real, sem chave, em preview e sem `VERCEL_ENV`. Nenhuma mensagem contém a chave nem o id |
| `apps/api/__tests__/instrumentation.test.ts` | Preview com chave real encerra em `NODE_ENV=production` e não chama `getFirestoreAdmin`; em `development` rejeita sem `process.exit`; a recusa vem antes da de `CORS_ORIGIN`; produção com chave de teste sobe com um `console.error`; com a exceção, um `console.warn` e nenhum erro; sem `VERCEL_ENV`, nenhuma linha nova; nenhuma linha contém a chave |
| `apps/api/__tests__/paymentsTestKeyInProduction.test.ts` (novo) | Com o `billing.ts` real, no estado bloqueado: as sete rotas de venda respondem o que a §4.1 diz, sem tocar no cliente da Stripe; `toPlanAccess({}).enforced` é `true`; `creditChargeOf(1, "x")` não é `null`. Com a exceção ligada e com chave real, `isSellingEnabled()` é `true`. Sem chaves, as duas funções são `false` |
| `apps/api/__tests__/paymentsWebhookRoute.test.ts` | Evento de teste no estado bloqueado: 200 `ignored`, sem escrita e sem `markProcessed`; `livemode: true` no mesmo estado processa; exceção ligada processa; chave real com evento de teste processa; assinatura inválida no estado bloqueado responde 400 |
| `scripts/vercel-provision/__tests__/variables.test.mjs` | `SENDABLE_COUNT` de 70 para 71 |
| `scripts/vercel-provision/__tests__/plan.test.mjs` | `FIREBASE_PRODUCTION_PROJECT_ID` no arquivo aparece em `ignored` com o motivo da Preview e não vai em `variables` |

`scripts/env-doctor/__tests__/rules.test.mjs` já reprova variável fora das listas e cobre as duas sem caso novo.

Mutações que os testes precisam derrubar: trocar `isSellingEnabled` por `isBillingEnabled` em qualquer uma das sete rotas;
trocar `isBillingEnabled` por `isSellingEnabled` em `plan-access.ts` ou `credits.ts`; tirar o `livemode` da condição do
webhook; mover a recusa para depois do `getFirestoreAdmin()`.

### 8. O que o `/test` vai percorrer

#### Verificar no `/test`

Tudo com emulador e chaves inventadas, definidas só na variável do comando.

| # | O que medir | Como |
|---|---|---|
| 1 | Preview com chave real encerra | `pnpm --filter api build` e `next start` com `VERCEL_ENV=preview`. Conferir código de saída 1, a linha `[boot]` e que a chave não aparece |
| 2 | O `next build` passa nas mesmas condições | O build do item 1, com `VERCEL_ENV=preview` e chave real no ambiente |
| 3 | Desenvolvimento declarado responde 500 em toda rota | `next dev` com `VERCEL_ENV=development` e chave real; `curl /health` |
| 4 | Projeto declarado recusa; outro projeto sobe | `next start` com `VERCEL_ENV=preview` e os dois valores de `FIREBASE_PRODUCTION_PROJECT_ID` |
| 5 | Produção com chave de teste sobe com um erro no log | `next start` com `VERCEL_ENV=production`; `curl /payments/catalog` responde `enabled: false` |
| 6 | Convite de plano leva à aba "Cobrança em breve" | No estado do item 5, com `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` na `api` e na `app` |
| 7 | Quem tem assinatura gravada usa o recurso | Mesmo estado, com um perfil do emulador com `subscription.status = active` |
| 8 | Evento de teste assinado responde `ignored` | `POST /webhooks/payments` com assinatura gerada pelo SDK; conferir que `paymentEvent` não ganhou documento |
| 9 | Sem `VERCEL_ENV`, a subida é a de hoje | Comparar as linhas de log com a base |

**Browser:** só os itens 6 e 7. Nenhuma tela muda, então basta percorrer o caminho uma vez em pt-br, com um print em tema
claro e um em escuro da tela de convite e da aba. Conferir em en e es que a aba mostra o texto traduzido.

**Fora do alcance do ambiente (🔒):** o deploy real na Vercel e um evento da sandbox da Stripe.

### 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Preview com chave real não sobe**
  Com `VERCEL_ENV=preview` e `STRIPE_SECRET_KEY` começando com `sk_live_` ou `rk_live_`, o processo do build de produção
  encerra com código 1 antes de acessar o Firebase. A linha `[boot]` cita `STRIPE_SECRET_KEY` e o ambiente Preview, e não
  contém a chave. Não existe variável que libere esse caso.

- [ ] **Desenvolvimento declarado pela Vercel recusa a mesma chave**
  Com `VERCEL_ENV=development` e chave real, `register` rejeita com a mesma mensagem, citando Development. Fora de um
  build de produção o processo continua de pé, e toda rota responde 500.

- [ ] **Preview que aponta para o Firebase de produção não sobe**
  Com `FIREBASE_PRODUCTION_PROJECT_ID` igual ao projeto em uso, o processo encerra e a mensagem cita as duas variáveis, sem
  mostrar o id. Espaço em volta e diferença de maiúscula não escapam. Com outro projeto, ou com a variável vazia, a API
  sobe.

- [ ] **Duas causas aparecem juntas**
  Preview com chave real e com o projeto de produção encerra uma vez só, e a mensagem traz os dois problemas.

- [ ] **O build não quebra**
  O `next build` da API termina com `VERCEL_ENV=preview` e chave real no ambiente. A recusa só acontece quando o servidor
  sobe.

- [ ] **Produção com chave de teste sobe sem vender**
  Com `VERCEL_ENV=production` e chave `sk_test_` ou `rk_test_`, a API sobe e registra um `console.error` com o motivo e o
  nome da variável de exceção. `POST /payments/checkout`, `/payments/purchases`, `/payments/portal` e
  `/payments/checkout/confirm` respondem 503 `PAYMENTS_NOT_CONFIGURED`. `GET /payments/plans`, `/payments/products` e
  `/payments/catalog` respondem 200 com `enabled: false`. Nenhuma dessas rotas chama a Stripe.

- [ ] **O que é pago continua fechado nesse estado**
  `planAccess.enforced` vem `true` em `GET /account`. Quem não assina recebe 403 com `PLAN_SUBSCRIPTION_REQUIRED` ou
  `PLAN_FEATURE_REQUIRED` no recurso protegido, o limite do gratuito vale e a ação com custo debita crédito. O convite na
  tela leva à aba, que mostra "Cobrança em breve".

- [ ] **Quem já assinava mantém o acesso**
  Um perfil com assinatura viva gravada continua usando o recurso pago. A assinatura não é alterada pela subida nem pelas
  leituras.

- [ ] **Evento de teste não libera nada**
  No estado bloqueado, um evento com assinatura válida e `livemode: false` responde 200 `{ ok: true, ignored: true }`. O
  perfil, as compras, os créditos e `paymentEvent` ficam como estavam. Evento com `livemode: true` é processado, e
  assinatura inválida responde 400 `VALIDATION_FAILED`.

- [ ] **A exceção volta a vender e avisa**
  Com `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"`, checkout, compra avulsa, portal, catálogo e webhook funcionam com
  a chave de teste, e a subida registra um `console.warn`. Vazia ou com outro valor, a venda continua parada. A exceção não
  tem efeito em preview nem com chave real.

- [ ] **Exclusão de conta não trava**
  No estado bloqueado, `POST /account/deletion` e `DELETE /users/[id]` seguem o caminho de hoje: cancelam a assinatura de
  teste e concluem. Não há recusa nova.

- [ ] **Sem `VERCEL_ENV`, nada muda**
  Com a variável ausente ou vazia, qualquer combinação de chave e projeto sobe com as mesmas linhas de log de antes, e as
  rotas de pagamento respondem como antes. `pnpm dev`, os testes, o E2E e o fork sem chaves da Stripe seguem iguais.

- [ ] **As variáveis novas estão nas listas do repositório**
  `.env.example` da API, `env:doctor` e `vercel:provision` conhecem as duas. O `vercel:provision` envia a exceção e não
  envia `FIREBASE_PRODUCTION_PROJECT_ID`, explicando que ela só protege na Preview.

---

## Etapa 2: blueprint técnico

### 10.1 `packages/payments/key-mode.ts` (novo)

Arquivo próprio, como `account-setup.ts`. Os testes das rotas substituem `@repo/payments` por um objeto de dois ou três
exports, e uma função nova no `index.ts` quebraria todos.

```ts
const TEST_KEY = /^(sk|rk)_test_/;
const LIVE_KEY = /^(sk|rk)_live_/;

export type StripeKeyMode = "test" | "live";

/** `null` when there is no key, or when its prefix does not name a mode. */
export function stripeKeyMode(key: string | undefined): StripeKeyMode | null {
    const value = key?.trim() ?? "";
    if (TEST_KEY.test(value)) {
        return "test";
    }
    return LIVE_KEY.test(value) ? "live" : null;
}
```

### 10.2 `apps/api/(shared)/lib/deployment-environment.ts` (novo)

Lê `process.env` por parâmetro com default, sem importar `@/env`: a subida não importa esse módulo, e a subida e as rotas
precisam chegar à mesma resposta. É o padrão de `arcjetKeyState` e `resolveAiBaseUrl`.

```ts
import { stripeKeyMode } from "@repo/payments/key-mode";

type EnvironmentSource = Readonly<Record<string, string | undefined>>;

const projectId = (value: string | undefined): string =>
    value?.trim().toLowerCase() ?? "";

/**
 * Why this deployment must not start, or `null`. A Vercel custom environment also reports
 * itself as "preview". No value is quoted: the key is a secret.
 */
export function environmentRefusal(
    source: EnvironmentSource = process.env
): string | null {
    const environment = source.VERCEL_ENV;
    if (environment !== "preview" && environment !== "development") {
        return null;
    }

    const problems: string[] = [];
    if (stripeKeyMode(source.STRIPE_SECRET_KEY) === "live") {
        problems.push(
            "STRIPE_SECRET_KEY is a live key: use a test key (sk_test_ or rk_test_)"
        );
    }

    const production = projectId(source.FIREBASE_PRODUCTION_PROJECT_ID);
    const current =
        projectId(source.FIREBASE_ADMIN_PROJECT_ID) ||
        projectId(source.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
    if (production && production === current) {
        problems.push(
            "FIREBASE_ADMIN_PROJECT_ID is the project named in FIREBASE_PRODUCTION_PROJECT_ID: use another Firebase project"
        );
    }

    return problems.length > 0
        ? `Production credentials in a Vercel ${environment} deployment. ${problems.join(". ")}. Change it in the ${environment} environment of this project's variables.`
        : null;
}

export type TestKeyInProduction = "none" | "blocked" | "allowed";

/** A test key takes test cards, so in production it would hand out plans nobody paid for. */
export function testKeyInProduction(
    source: EnvironmentSource = process.env
): TestKeyInProduction {
    if (
        source.VERCEL_ENV !== "production" ||
        stripeKeyMode(source.STRIPE_SECRET_KEY) !== "test"
    ) {
        return "none";
    }
    return source.BILLING_TEST_KEY_IN_PRODUCTION_ENABLED?.trim().toLowerCase() ===
        "true"
        ? "allowed"
        : "blocked";
}
```

### 10.3 `apps/api/instrumentation.ts`

```ts
/** Production credentials outside production would let a test charge or erase real people. */
function refuseMismatchedEnvironment(): void {
    const refusal = environmentRefusal();
    if (refusal) {
        throw new Error(refusal);
    }
}

function reportTestKeyInProduction(): void {
    const state = testKeyInProduction();

    if (state === "blocked") {
        console.error(
            '[payments] selling is DISABLED (STRIPE_SECRET_KEY is a test key in production). Paid features stay locked and test webhook events are ignored. Use the live key, or set BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true" for a demo.'
        );
        return;
    }

    if (state === "allowed") {
        console.warn(
            "[payments] BILLING_TEST_KEY_IN_PRODUCTION_ENABLED is on: production sells with a test key and nobody is charged."
        );
    }
}
```

```diff
 async function prepareServer(): Promise<void> {
+    refuseMismatchedEnvironment();
+
     if (
         process.env.NODE_ENV === "production" &&
@@
     warnOnHalfConfiguredPayments();
+    reportTestKeyInProduction();
     warnOnHalfConfiguredAi();
```

### 10.4 `apps/api/(shared)/lib/billing.ts` e as sete rotas

```diff
-/**
- * Selling needs the product in subscription mode, both Stripe keys (without the webhook
- * secret nothing ever reaches the profile) and the app URL the provider sends people back to.
- */
+/**
+ * Whether the product demands a plan: subscription mode, both Stripe keys (without the
+ * webhook secret nothing ever reaches the profile) and the app URL the provider sends
+ * people back to. Whether it may sell right now is `isSellingEnabled`.
+ */
 export function isBillingEnabled(): boolean { /* igual */ }
+
+/** Apart from `isBillingEnabled` so that a halt in sales never opens what is paid. */
+export function isSellingEnabled(): boolean {
+    return isBillingEnabled() && testKeyInProduction() !== "blocked";
+}
```

Em `checkout`, `checkout/confirm`, `purchases`, `portal`, `plans`, `products` e `catalog`:

```diff
-    if (!(stripe && isBillingEnabled())) {
+    if (!(stripe && isSellingEnabled())) {
```

`summary`, `plan-access.ts`, `credits.ts` e `weekly-digest-delivery.ts` não são tocados.

### 10.5 `apps/api/app/(routes)/webhooks/payments/route.ts`

Importa `testKeyInProduction` de `deployment-environment`, não de `billing`: o teste do webhook substitui `billing` por um
objeto que só tem `listActiveEntitlementKeys`.

```diff
         return signatureRejected();
     }

+    // Answered with 200 because Stripe retries anything else, and left unmarked so it can
+    // be resent from the Dashboard once the fork allows test keys.
+    if (!event.livemode && testKeyInProduction() === "blocked") {
+        logEvent("payments", "webhook-test-event-ignored", {
+            eventType: event.type,
+            requestId,
+        });
+        return NextResponse.json({ ok: true, ignored: true });
+    }
+
     try {
         if (await paymentEventRepository.wasProcessed(event.id)) {
```

### 10.6 Resumo das respostas

| Situação | Status | Corpo |
|---|---|---|
| Escrita de venda, estado bloqueado | 503 | `{ "error": { "code": "PAYMENTS_NOT_CONFIGURED" } }` |
| Leitura de planos ou catálogo, estado bloqueado | 200 | `{ "data": { "enabled": false, "plans": [] } }` |
| Leitura de produtos, estado bloqueado | 200 | `{ "data": { "enabled": false, "products": [] } }` |
| Webhook, evento de teste, estado bloqueado | 200 | `{ "ok": true, "ignored": true }` |

### 10.7 Variáveis

| Variável | Onde declarar na Vercel | Valor | Vazia |
|---|---|---|---|
| `FIREBASE_PRODUCTION_PROJECT_ID` | API, em **Preview** (e Development, se usar) | id do projeto de produção | Projeto não é conferido |
| `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED` | API, em **Production** | `"true"` | Produção não vende com chave de teste |

- **`apps/api/env.ts`:** as duas como `z.string().optional()`, com `process.env.X || undefined` no `runtimeEnv`, e um
  comentário curto em inglês como as vizinhas.
- **`apps/api/.env.example`:** as duas vazias. `FIREBASE_PRODUCTION_PROJECT_ID` fica depois da service account;
  a exceção, depois das chaves da Stripe.
- **`apps/api/vitest.config.mts`:** §7.1.
- **`scripts/env-doctor/rules.mjs`:** as duas na lista só da `api`, a que começa em `STRIPE_SECRET_KEY` (linha 239).
- **`scripts/vercel-provision/variables.mjs`:** a exceção entra em `READABLE`. `FIREBASE_PRODUCTION_PROJECT_ID` entra em
  `SET_ELSEWHERE`, porque o comando só escreve em Production (`plan.mjs`, `target: ["production"]`), onde ela não protege.
- **`scripts/vercel-provision/plan.mjs`, `ignoredReason`:** antes da checagem de `isNeverSent`, devolver
  `"só protege na Preview; preencha no painel da Vercel"` para esse nome.
- **`scripts/vercel-provision/.env.example`:** só a exceção, no bloco de cobrança.
- **`turbo.json`:** sem mudança. As duas são lidas em execução e não entram no build, e `envMode` é `loose`.

### 10.8 Documentação

| Arquivo | Mudança |
|---|---|
| `docs/PAYMENTS.md` | Depois da tabela "Cobrança ligada" (linhas 34-46), a seção "Chave de teste em produção": o que para, o que continua, a exceção e o webhook. Na linha 52, a frase "O webhook depende só das duas chaves" ganha a ressalva. Na linha 548, `enforced` continua sendo `isBillingEnabled()`, e a venda é `isSellingEnabled()`. Em "Exclusão e exportação de conta" (714), o aviso da assinatura real que continua cobrando quando a chave foi trocada pela de teste |
| `docs/FORKING.md` | Tabela da §8: uma linha em Firebase e uma ao lado das chaves da Stripe. §6: valores separados para Preview, `FIREBASE_PRODUCTION_PROJECT_ID` marcada na Preview e as variáveis de sistema da Vercel habilitadas. §7.2: chave de teste em produção não vende |
| `docs/PRE-PRODUCTION.md` | Item 12, linha 887: trocar "ou as de teste" pelo que acontece com cada chave em Production e em Preview, e dois itens de checklist (variáveis de sistema da Vercel e id do projeto de produção na Preview) |
| `docs/delivery/02-infra-hardening.md` | Item 2.1: a API recusa subir na Preview com chave real. A conferência manual passa a cobrar as variáveis de sistema, `FIREBASE_PRODUCTION_PROJECT_ID` na Preview e a exceção vazia em produção |
| `CHANGELOG.md` | Em "O que o fork precisa fazer", texto abaixo. A linha em "Adicionado" é do `/spec --close` |
| `.claude/skills/payments-flow/SKILL.md` | Linhas 39 e 101: rota que vende usa `isSellingEnabled()`; o que exige plano usa `isBillingEnabled()` |

Texto do `CHANGELOG.md`:

```markdown
- `environment-mismatch-guard`: ⚠️ **muda o comportamento de quem publica na Vercel.** Produção com chave de teste da
  Stripe para de vender: checkout, compra avulsa e portal respondem `PAYMENTS_NOT_CONFIGURED`, e o que é pago continua
  fechado. Para demonstrar com chave de teste, defina `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"` na `apps/api`.
  Preview, ambiente customizado ou `vercel dev` com chave real não sobe mais: troque a chave antes de atualizar.
  Opcional: `FIREBASE_PRODUCTION_PROJECT_ID` no ambiente Preview da `apps/api` recusa o preview que aponta para o banco de
  produção. Ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 12.
```

### 10.9 Ordem de implementação e commits

Antes de tudo, trazer `origin/main` para a branch.

1. `feat(payments): tell test and live secret keys apart` — `key-mode.ts` e o teste.
2. `feat(api): refuse to boot a preview with production credentials` — `deployment-environment.ts`, `instrumentation.ts`,
   `env.ts`, `.env.example`, `vitest.config.mts`, `scripts/env-doctor/rules.mjs`, `scripts/vercel-provision/*` e os testes
   deles. Os scripts vão juntos porque os testes deles reprovam variável que não conhecem.
3. `feat(api): stop selling with a test key in production` — `billing.ts`, as sete rotas e o teste.
4. `feat(api): ignore test webhook events while selling is halted` — webhook e o teste.
5. `docs(payments): document the environment checks` — os quatro documentos e o `CHANGELOG.md`.
6. `docs(claude): point sales routes at isSellingEnabled` — skill `payments-flow`.
7. `docs(features): environment-mismatch-guard` — artefatos, por último.

Gates: `pnpm check`, `pnpm --filter api typecheck`, `pnpm --filter @repo/payments typecheck` e
`pnpm turbo run lint typecheck test`.

## 11. Decisões tomadas

Rodada sem ninguém para responder. A escada é `policy`, `spec`, `repo_pattern`, `least_impact`.

| # | Decisão | Regra | Alternativa descartada | Tipo |
|---|---|---|---|---|
| D1 | `isBillingEnabled` mantém a semântica; a nova é `isSellingEnabled` | `least_impact` | Renomear a antiga para algo como `isPlanEnforced`: mexe em 31 testes e no gerador de CRUD | técnica |
| D2 | Planos, produtos, catálogo público e confirmação da volta param junto com a venda | `spec` | Mostrar preços sem poder comprar: a spec quer a aba "Cobrança em breve", e confirmar uma sessão de teste liberaria o plano | produto |
| D3 | Resumo do admin e resumo semanal continuam | `least_impact` | Esconder: apagaria da tela receita e assinaturas já registradas | produto |
| D4 | Evento de teste responde 200 `ignored` e não é marcado como processado | `spec` | 503: a Stripe reenviaria algo que não vai ser aceito e marcaria o endpoint como falho | técnica |
| D5 | A recusa olha o estado bloqueado **e** `livemode: false`; evento real segue | `least_impact` | Recusar todo evento no estado: perderia renovação e cancelamento reais de quem trocou só a chave | técnica |
| D6 | Produção com chave real e evento de teste fica como hoje | `spec` | Recusar sempre `livemode: false` em produção: passa do corte, que fala só do estado da chave de teste | técnica |
| D7 | Nomes: `FIREBASE_PRODUCTION_PROJECT_ID` e `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED` | `repo_pattern` | `ALLOW_TEST_BILLING`: não diz onde vale e foge de `BILLING_*_ENABLED` | técnica |
| D8 | A exceção aceita `"true"` com espaço ou maiúscula; o resto é desligado | `repo_pattern` | Comparação exata, como em duas variáveis de cobrança: a maioria dos interruptores da API normaliza | técnica |
| D9 | Exclusão de conta e arquivamento não mudam no estado bloqueado | `least_impact` | Recusar a exclusão se houver assinatura viva: travaria o direito do titular por erro de configuração do fork | produto |
| D10 | O id do projeto não aparece na mensagem | `spec` | Mostrar: não é segredo, mas os nomes das variáveis bastam | técnica |
| D11 | A recusa vem antes de `CORS_ORIGIN`, e as duas causas saem juntas | `least_impact` | Depois dos avisos: a pessoa veria primeiro um problema menor | técnica |
| D12 | O `vercel:provision` não envia `FIREBASE_PRODUCTION_PROJECT_ID` e diz por quê | `least_impact` | Enviar para Production: daria impressão de proteção onde ela não atua | técnica |
| D13 | `stripeSetupPlan.mjs` mantém as próprias expressões | `policy` (mudança mínima) | Importar o módulo novo: refatora um script fora da tarefa por duas linhas iguais | técnica |
| D14 | A avaliação lê `process.env`, com as variáveis declaradas em `env.ts` | `repo_pattern` | Ler de `@/env`: em desenvolvimento ele descarta o que é herdado, e a subida não o importa | técnica |
| D15 | A exceção só avisa quando tem efeito (produção com chave de teste) | `least_impact` | Avisar sempre que estiver ligada: geraria aviso sobre algo que não muda nada | técnica |
| D16 | Chave sem `test` nem `live` no prefixo não é classificada | `least_impact` | Tratar como real: recusaria configuração que hoje sobe, sem evidência | técnica |

## 12. Riscos

- **Fork que demonstra em produção com chave de teste** perde o checkout ao atualizar. O destaque no `CHANGELOG.md` e o
  erro na subida dizem qual variável ligar. Eventos de teste recebidos nesse intervalo precisam ser reenviados pelo
  Dashboard.
- **Assinaturas de teste já gravadas em produção** continuam valendo, porque a spec mantém quem já assinava, e o evento que
  as cancelaria é ignorado.
- **Chave real trocada pela de teste em produção:** o cancelamento da exclusão de conta não alcança a assinatura real
  (§4.1). Fica documentado.
- **Projeto sem as variáveis de sistema da Vercel:** `VERCEL_ENV` não existe, a conferência não roda e não avisa.
- **`VERCEL_ENV` no `.env.local`:** liga a recusa no `pnpm dev`. É o comportamento pedido para desenvolvimento declarado.

## 13. Pendências de infra

Todas do fork. Nenhuma bloqueia o `/develop`.

1. Na Vercel, habilitar as variáveis de sistema no projeto da API.
2. Declarar `FIREBASE_PRODUCTION_PROJECT_ID` no ambiente Preview do projeto da API.
3. Conferir que Production usa chave real e Preview usa chave de teste, cada uma com o segredo de webhook da própria conta.
4. Só para demonstração: `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"` em Production.
5. Provar num deploy real de Preview que a função cai com a mensagem no log.

## 14. Perguntas em aberto

Nenhuma que trave a implementação.

## 15. Achados fora do escopo

- **Produção com chave real aceita evento de teste** se o `STRIPE_WEBHOOK_SECRET` for o do endpoint de teste. Uma
  assinatura de teste criada por alguém do time liberaria o plano.
- **`cancelSubscriptionForErasure` lê `resource_missing` como sucesso** (`billing.ts:417`). Se a Stripe der esse código para
  uma assinatura do outro modo, a conta é apagada e a cobrança real continua. Vale medir na sandbox.
- **O `env:doctor --production` não acusa chave de teste da Stripe.** Seria uma regra pequena, com o mesmo `key-mode.ts`.

# Plano: contas de exemplo com assinatura, créditos e equipe (`emulator-seed-scenarios`)

Spec de origem: `specs/features/emulator-seed-scenarios.md`, aprovada no board. O problema, a evidência de mercado, o
corte de MVP e o "Fora do corte" vêm dela e não são rediscutidos aqui. Este plano trata do como.

Rodada autônoma. As decisões que a spec não tomou seguem a escada política do ciclo → spec → padrão do repo → menor
impacto e estão em [Decisões tomadas](#decisões-tomadas).

As referências `arquivo:linha` foram conferidas no commit `e750dfa4`. Nenhum teste, build ou servidor rodou durante a
análise. O que depende de execução está em [Medir no `/develop`](#medir-no-develop) e
[Verificar no `/test`](#verificar-no-test).

---

# Etapa 1: análise

## 1. Contexto

**Resumo.** O `pnpm seed` passa a criar sete contas além das três atuais: assinatura ativa, em atraso, em teste,
cancelada, uma com créditos e compras, e um par dono e membro da mesma organização, com um convite pendente. O seed
grava também as faturas, contratações, nomes de plano e o cancelamento que o resumo de cobrança do admin lê. O
`SETUP.md` ensina a ligar cobrança e equipe com chaves fictícias, e a suíte E2E passa a rodar com a cobrança ligada.

**Item do corte e onde ele é entregue:**

| Item do corte | Entrega |
|---------------|---------|
| Contas ativa, em atraso, em teste e cancelada | `apps/api/scripts/seedScenarios.mjs` (dados) e `seed-emulator.mjs` (Auth e gravação) |
| Saldo, extrato, compra paga e reembolsada | `creditBalance`, `creditEntry` e `purchase` da conta `credits@example.com` |
| Dono, membro e convite pendente | `organization`, `organizationMember`, `organizationInvitation` |
| Resumo do admin coerente | `paidInvoice`, `subscriptionActivation`, `planLabel`, `subscriptionCancellation` |
| `SETUP.md` ensina a ligar e diz o que fica vazio | subseção nova em "Emulador do Firebase" |
| Comando e `SETUP.md` com a mesma tabela | saída de `seed-emulator.mjs` e tabela em `docs/SETUP.md:546` |
| Ao menos um teste E2E com estado de cobrança | `apps/e2e/tests/billingScenarios.spec.ts` |

**Fora de escopo:** checkout, portal e webhook reais; catálogo falso; cartão para assinatura cancelada; coluna de
assinatura na lista de usuários; volume; dados de domínio de fork.

**Apps impactados:** `apps/api` (só `scripts/` e testes), `apps/e2e` e `docs/`. `apps/app`, `apps/web`, `packages/*` e
o contrato do SDK não mudam.

**Modo de produto:** as contas existem nos dois modos. Em `simple` a aba de cobrança e a seção do admin ficam
escondidas (`packages/next-config/product-mode.ts`, `BillingInsightsSection.tsx:49`), e o comando avisa.

### 1.1 O que a spec tem de desatualizado

| Na spec | Hoje |
|---------|------|
| `billing.ts:28-34` (cobrança ligada) | `apps/api/(shared)/lib/billing.ts:33-39` |
| `seed-emulator.mjs:15-29` (contas) | `seed-emulator.mjs:20-34` |
| `seed-emulator.mjs:143-151` (perfil) | `seed-emulator.mjs:147-156` |
| `seed-emulator.mjs:10-13` (trava) | `seed-emulator.mjs:11-18` |
| `docs/SETUP.md:471-479` (tabela) | `docs/SETUP.md:546-554` |
| Resumo do admin: faturas, contratações e nomes de plano | Lê também cancelamentos dos últimos 90 dias, por motivo (`billing-summary.ts:158-179`), e a conversão do mês atual e do anterior (`:175-176`) |
| "a API tenta falar com a Stripe ao abrir a aba" | Vale para `GET /payments/plans` e `GET /payments/products`, chamados pelo navegador. Saldo, extrato e compras vêm do Firestore |
| Ligar a cobrança faz limites e débitos valerem | Só com valores declarados: `ENTITY_FREE_LIMIT`, `ENTITY_CREDIT_COST`, `AI_CREDIT_COST` e `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` estão vazios no `.env.example` da API |

## 2. Dados (Firestore)

O seed grava com `firebase-admin`, sem passar pelos repositórios. Datas são `Date` (viram `Timestamp`). Um campo
marcado como `null` precisa existir: os filtros por `deletedAt == null` não encontram documento sem o campo
(`base.repository.ts`, `findAll`).

### 2.1 Forma de cada documento

A assinatura mora dentro do perfil. Não há coleção de assinaturas.

| Coleção / id | Campos | Fonte |
|--------------|--------|-------|
| `user/{id automático}` | base atual: `reference_id`, `type`, `createdAt`, `updatedAt`, `deletedAt: null`. Novos por cenário: `stripeCustomerId: string`, `subscription` (abaixo), `purchaseAccess: { features: [], productIds: [], updatedAt }` | `seed-emulator.mjs:148-156`; `purchase.repository.ts:158-161` |
| `user.subscription` | `subscriptionId`, `status`, `priceId`, `productId`, `unitAmount` (centavos), `currency` (minúscula), `interval`, `intervalCount`, `currentPeriodEnd: Date \| null`, `trialEnd: Date \| null`, `cancelAtPeriodEnd: boolean`, `lastEventAt: Date` | `billing-state.ts:92-109`; tipo em `packages/sdk/src/types/payments/payments.ts:30-46` |
| `organization/seed_team` | `ownerUserId`, `createdAt`, `updatedAt`, `deletedAt: null` | `organization.repository.ts:48-57` |
| `organizationMember/{profileId}` | `organizationId`, `userId`, `role: "owner" \| "member"`, `joinedAt`, `legacyClaimPending: false`, `createdAt`, `updatedAt`, `deletedAt: null` | `organization-member.repository.ts:76-89` |
| `organizationInvitation/{sha256("<orgId>:<email minúsculo>")}` | `organizationId`, `email`, `role: "member"`, `tokenHash` (sha256 hex), `invitedByUserId`, `inviterEmail`, `expiresAt`, `lastSentAt`, `acceptedAt: null`, `acceptedByUserId: null`, `createdAt`, `updatedAt`, `deletedAt: null` | `organization-invitation.repository.ts:149-165`; id e hash em `lib/organization-invitation.ts:27-40` |
| `creditBalance/{profileId}` | `userId`, `balance`, `updatedAt` | `credit.repository.ts:73-81` |
| `creditEntry/{id}` | `userId`, `kind`, `amount` (com sinal), `balanceAfter`, `reason: string \| null`, `purchaseId: string \| null`, `reversedAt: null`, `createdAt`. Sem `updatedAt` nem `deletedAt` | `credit.repository.ts:82-91` |
| `purchase/{checkoutSessionId}` | `userId`, `paymentIntentId`, `priceId`, `productId`, `productName`, `features: []`, `credits: number \| null`, `amountTotal`, `currency`, `status`, `createdAt`, `paidAt`, `refundedAt: Date \| null`, `lastEventAt`. Sem `deletedAt` | `purchase.repository.ts:50-69` |
| `paidInvoice/{invoiceId}` | `amountPaid`, `taxAmount`, `currency`, `paidAt`, `billingReason`, `subscriptionId`, `priceId`, `recordedAt` | `paid-invoice.repository.ts:49-58` |
| `subscriptionActivation/{subscriptionId}` | `customerId`, `priceId`, `activatedAt`, `recordedAt` | `subscription-activation.repository.ts:34-39` |
| `planLabel/{priceId}` | `name`, `productId`, `interval`, `intervalCount`, `resolvedAt` | `plan-label.repository.ts:74-80` |
| `subscriptionCancellation/{sha256(subscriptionId)}` | `cause`, `feedback: string \| null`, `priceId`, `canceledAt: Date`, `ended: boolean`, `lastEventAt`, `recordedAt` | `subscription-cancellation.repository.ts:13-14,60-63`; tipos em `lib/subscription-cancellation.ts:17-29` |

Detalhes que mudam o resultado na tela:

- O id do lançamento de compra é `purchase_<sessionId>` e o do estorno, `refund_<sessionId>`
  (`purchase.repository.ts:172`). Repetir esse id evita crédito duplicado se alguém reenviar o evento.
- Pacote de créditos fica fora de `purchaseAccess.productIds` (`purchase-state.ts:144-179`), então a lista é vazia
  mesmo com um pacote pago.
- `reason` só tem texto para `entityCreate`, `entityImport` e `aiGeneration` (`account.ts:436-440` no dictionary).
- O cancelamento semeado leva `cause: "requested"`, `feedback: "too_expensive"` e `ended: true`. O motivo só entra na
  lista do admin quando a causa é `requested`; as outras vão para `otherCauses` (`subscription-cancellation.ts:173-179`).
- `paidAt` permanece depois do estorno e conta no funil (`purchase.repository.ts:85-93`).
- Conta sem `entitlements` é lida como sem recursos (`plan-access.ts:16-24`). O campo só importa se o fork preencher
  `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE`, então o seed não o grava.

### 2.2 Contas

As três atuais ficam como estão: e-mail, tipo, entidades e notificações. As novas usam a mesma senha pública do seed.

| Conta | Demonstra | Perfil criado em | Estado |
|-------|-----------|------------------|--------|
| `billing-active@example.com` | assinatura ativa | mês anterior | Pro, `active`, renova em 30 dias a partir da última fatura |
| `billing-past-due@example.com` | pagamento em atraso | mês anterior | Starter, `past_due`, período aberto por mais 25 dias |
| `billing-trial@example.com` | período de teste | mês atual | Pro, `trialing`, teste termina em 10 dias |
| `billing-canceled@example.com` | assinatura encerrada | mês anterior | Starter, `canceled`, motivo `too_expensive` |
| `credits@example.com` | créditos e compras | mês anterior | saldo 85, pacote de 100 pago, pacote de 50 reembolsado, sem assinatura |
| `team-owner@example.com` | dono de equipe | agora | dono de `seed_team` |
| `team-member@example.com` | membro de equipe | agora | membro de `seed_team` |

`invited@example.com` recebe o convite pendente e não tem conta.

**Planos.** Os nomes imitam nomes de produto da Stripe, que são dado e não texto de UI.

| `priceId` | `productId` | Nome | Valor |
|-----------|-------------|------|-------|
| `price_seed_starter` | `prod_seed_starter` | Starter | 2900 `brl` por mês |
| `price_seed_pro` | `prod_seed_pro` | Pro | 7900 `brl` por mês |

**Ids.** `cus_seed_*`, `sub_seed_*`, `in_seed_*`, `cs_seed_*` e `pi_seed_*`, com o apelido da situação. O id do perfil
continua automático, então o de `organizationMember` e o de `creditBalance` mudam a cada execução, como o perfil muda
hoje. "Os mesmos dados" da spec quer dizer mesmo conteúdo e mesma quantidade.

**Extrato de `credits@example.com`**, do mais antigo ao mais novo:

| Lançamento | `kind` | `amount` | `balanceAfter` | `reason` | Quando |
|------------|--------|----------|----------------|----------|--------|
| `purchase_cs_seed_pack_50` | `purchase` | +50 | 50 | `null` | mês anterior |
| `refund_cs_seed_pack_50` | `refund` | -50 | 0 | `null` | mês anterior, depois da compra |
| `purchase_cs_seed_pack_100` | `purchase` | +100 | 100 | `null` | mês atual |
| `seed_debit_create` | `debit` | -5 | 95 | `entityCreate` | mês atual |
| `seed_debit_import` | `debit` | -10 | 85 | `entityImport` | mês atual |

### 2.3 Datas

Toda data deriva de um único `now`, lido uma vez. O resumo fecha o mês em UTC (`billing-summary.ts:36-43`), então
"há cinco dias" cairia no mês anterior num seed do dia 2, e a receita do mês sumiria. Duas funções resolvem:

- `currentMonth(share)`: ponto entre `max(início do mês UTC, now - 20 dias)` e `now`, com `share` de 0 a 1. Mantém a
  ordem dos lançamentos mesmo no dia 1. À meia-noite UTC em ponto do dia 1 o intervalo tem tamanho zero e as datas
  empatam; o teste desse instante confere o mês e que nenhuma data volta no tempo, não a ordem estrita.
- `previousMonth(days)`: início do mês UTC menos `days`, com `days` de 1 a 28, que cai sempre no mês anterior.

| Conta | `currentPeriodEnd` | `trialEnd` | `lastEventAt` |
|-------|--------------------|------------|---------------|
| ativa | data da fatura do mês atual + 30 dias | `null` | data dessa fatura |
| em atraso | `now` + 25 dias | `null` | `currentMonth(0.5)` |
| em teste | `now` + 10 dias | igual | data da contratação |
| cancelada | igual a `canceledAt`, em `currentMonth(0.5)` | `null` | `canceledAt` |

`cancelAtPeriodEnd` é `false` nas quatro. O convite usa 7 dias, o mesmo prazo da API
(`lib/organization-invitation.ts:14`).

### 2.4 O que o resumo do admin mostra depois do seed

Faturas: `in_seed_active_1` (7900, `subscription_create`, mês anterior), `in_seed_active_2` (7900,
`subscription_cycle`, mês atual), `in_seed_past_due_1` (2900, `subscription_create`, mês anterior),
`in_seed_canceled_1` (2900, `subscription_create`, mês anterior) e `in_seed_trial_1` (0, `subscription_create`, mês
atual). A fatura de valor zero existe porque o webhook grava toda fatura paga e registra a contratação na
`subscription_create` (`webhooks/payments/route.ts:79-99`).

| Cartão | Valor esperado |
|--------|----------------|
| Recebido no mês | R$ 79,00 |
| Conversão no mês | 6 cadastros (3 atuais, 1 em teste, 2 de equipe), 1 assinatura, 1 compra avulsa |
| Mês anterior | 4 cadastros, 3 assinaturas, 1 compra avulsa |
| Planos | Pro 2, Starter 1. A cancelada não conta; a em atraso conta (`payments.ts:20-26`) |
| Contratações recentes | 4 linhas com e-mail |
| Cancelamentos em 90 dias | "Muito caro" 1 |

Os dois meses batem com as contas criadas: quem assinou no mês anterior também se cadastrou nele.

### 2.5 Convite pendente

A API guarda só o sha256 do token (`lib/organization-invitation.ts:26-28`). O dono vê o convite pela consulta
`listPendingByOrganization` (`organization-invitation.repository.ts:176-191`), que filtra por `acceptedAt` e
`deletedAt` nulos; o estado pendente ou expirado sai de `expiresAt`.

O convite semeado **aparece para o dono e pode ser cancelado, mas não pode ser aceito**: o seed usa o hash de bytes
aleatórios que descarta. Reenviar também não funciona no ambiente padrão, porque a API recusa com
`EMAIL_NOT_CONFIGURED` quando o Resend não está configurado (`organization/invitations/route.ts:55-60`). O aceite
continua coberto por `apps/e2e/tests/organizationOwnership.spec.ts`, que gera o próprio token.

### 2.6 Consultas, índices e migração

Nenhuma consulta nova, nenhum índice novo, nenhuma migração. O `wipe()` já apaga o Firestore e o Auth emulados inteiros
(`seed-emulator.mjs:118-133`), então as coleções novas entram na limpeza sem mudança.

## 3. Contrato (`@repo/sdk`)

N/A.

## 4. API (`apps/api`)

Nenhuma rota, guard, schema, repositório ou `error.code` novo. Mudam só `apps/api/scripts/` e `apps/api/__tests__/`.

## 5. Front-end

N/A em código. O que cada conta mostra na aba `/account?tab=billing`, com a cobrança ligada e o catálogo fora do ar:

| Conta | Tela |
|-------|------|
| ativa, em atraso, em teste | cartão do plano atual com selo, preço e data; nome genérico "Plano contratado", porque o nome vem do catálogo (`AccountBillingPanel.tsx:152-154`); na em atraso, o aviso de pagamento (`:199-203`) |
| cancelada | "Não foi possível carregar os planos." (`:305-310`) |
| créditos | saldo e extrato (`AccountCreditsSection.tsx:161-223`); compras paga e estornada (`AccountPurchasesSection.tsx:219-257`) |

A aba espera a resposta do catálogo antes de mostrar o cartão (`AccountBillingPanel.tsx:470-472`), e o React Query
repete a chamada uma vez (`QueryProvider.tsx:22`).

i18n: nenhuma chave nova. A saída do script é em inglês, como hoje.

## 6. Autorização e segurança

- **Trava contra projeto real.** `refuseSeedReason` roda antes de `initializeApp` (`seed-emulator.mjs:11-18`) e fica
  como está. O módulo novo recebe o `db` pronto, não inicializa Firebase e não tem efeito ao ser importado.
- **Chaves fictícias.** `sk_test_emulator_only` e `whsec_emulator_only` só aparecem em `docs/SETUP.md` e em
  `apps/e2e/support/stackEnv.ts`. O `.env.example` continua vazio. O schema aceita os dois
  (`packages/payments/keys.ts:4,15-16`).
- **Gitleaks.** O job varre os commits da PR (`.github/workflows/ci.yml:75-94`). Rodei o `gitleaks` local, com o
  `.gitleaks.toml` do repo, sobre um texto com os dois valores em formato `.env` e em objeto TypeScript: nenhum achado.
  Isso não cobre o diff final.
- **Exclusão de conta.** Com a chave fictícia, excluir uma conta com assinatura cancelável chama a Stripe
  (`lib/account-erasure.ts:207-233`, `users/[id]/route.ts:85-91,214-221`) e deve falhar sem apagar nada. O `SETUP.md`
  avisa.
- **Impersonação.** Sem mudança. O seletor do admin escolhe a primeira conta comum da lista
  (`PanelNavbarControls.tsx:120-124`), que segue a ordem do id automático (`user.repository.ts:351-362`). Já era
  imprevisível entre `user@` e `user2@`; agora pode cair em qualquer uma das nove comuns.

## 7. Testes

| Arquivo | Nível | O que prova |
|---------|-------|-------------|
| `apps/api/__tests__/seedScenarios.test.ts` (novo) | unitário puro | extrato soma o saldo e cada `balanceAfter` confere; datas no dia 1, no dia 31 e na virada do ano; ids sem repetição; avisos de `simple`, cobrança e equipe desligadas |
| `apps/api/__tests__/seedScenarios.emulator.test.ts` (novo) | emulador de Firestore | o formato gravado é lido pelos repositórios reais. O unitário não prova isso: depende de `Timestamp`, dos filtros por `null` e das consultas do resumo |
| `apps/e2e/__tests__/stackEnv.test.ts` (editar) | unitário | cobrança ligada só na `api`, por cima do valor vazio do `.env.example`, e a chave do `.env` local não vence |
| `apps/e2e/tests/billingScenarios.spec.ts` (novo) | E2E | cliente em atraso vê o aviso; admin vê o resumo preenchido |

### 7.1 Por que o teste do emulador não roda o script

- A suíte `test:emulator` sobe só Firestore e Storage (`emulator-tests.mjs:95-102`) e esvazia
  `FIREBASE_AUTH_EMULATOR_HOST` (`vitest.emulator.config.mts:32`). O seed precisa do Auth e recusaria.
- Ela reaproveita emuladores já de pé (`emulator-tests.mjs:91-93`). Um `wipe()` ali apagaria o banco de quem está
  desenvolvendo e os dados dos outros arquivos de teste, que limpam só o que criaram
  (`vitest.emulator.config.mts:15-16`).
- O script chama `main()` ao ser importado (`seed-emulator.mjs:243`).

A saída é separar a montagem dos documentos, que é pura, da gravação. O teste usa um prefixo de id próprio e `now` em
março de 2099, grava, lê pelos repositórios e apaga exatamente os documentos da lista. O mês distante isola receita,
funil, contratações recentes e cancelamentos de qualquer dado que já esteja no emulador. A contagem de planos vigentes
não tem janela de data, então a asserção procura pelo `priceId` com prefixo.

`identifyByStripeCustomerIds` chama `getAuthInstance().getUsers()` (`user.repository.ts:540`). O teste substitui só essa
função, mantendo o resto de `@repo/auth/server` real, como `accountErasureStorage.emulator.test.ts:69` já faz.

### 7.2 E2E: cobrança ligada na suíte inteira, sem Stripe no caminho

O Playwright sobe um `api`, um `app` e um `web` por execução, com ambiente fixo (`playwright.config.ts:24-28,68-115`).
Consequências de ligar a cobrança na `api`:

| Ponto | Efeito com os valores do `.env.example` |
|-------|------------------------------------------|
| Limite por plano e débito de crédito | nenhum: o débito exige custo declarado (`credits.ts:14-21`), e os limites leem variáveis vazias |
| Acesso por plano | `enforced` vira `true` (`plan-access.ts:29`), mas nenhuma rota exige recurso com a variável vazia |
| Home do admin | ganha a seção de cobrança; os specs conferem só título e tabela (`panelSwitch.spec.ts:16-27`, `a11yDark.spec.ts:92-107`). As duas checagens de acessibilidade passam a cobri-la |
| Aba de cobrança em `accountSettings.spec.ts:69-81` | passa a pedir o catálogo, que tentaria a Stripe |
| Landing | `loadPlanCatalog` só é usado em `/pricing` (`apps/web/app/[locale]/pricing/page.tsx:42`), que nenhum spec abre |
| Exclusão de conta | nenhum spec exclui conta com assinatura |

As únicas chamadas à Stripe na suíte sairiam de `useListPlans` e `useListOneTimeProducts`, usados só nos componentes da
aba. O cliente da Stripe tem 80 s de timeout e duas repetições por padrão, o que estouraria os 30 s do `expect` numa
rede que descarta pacotes. Por isso o teste responde essas duas rotas no navegador, com o mesmo 503
`PAYMENTS_PROVIDER_UNAVAILABLE` que a API daria (`payments/plans/route.ts:44-49`). O Playwright 1.63 preenche os
cabeçalhos de CORS e responde o preflight quando a rota é interceptada (`playwright-core/lib/coreBundle.js:13743-13748`
e `:36224-36238`).

O showcase usa a mesma configuração, então a captura da home do admin ganha a seção de cobrança. Os arquivos já
versionados não mudam sozinhos.

## 8. O que o `/test` vai percorrer

Com emulador, seed e as variáveis do `SETUP.md` preenchidas:

1. Aba de cobrança das quatro contas de assinatura e de `credits@example.com`.
2. `/admin` como `admin@example.com`, conferindo a tabela da seção 2.4.
3. `/organization` como dono (dois membros, um convite pendente) e como membro (sem convites, com "sair").
4. Variáveis vazias: a aba mostra "Cobrança em breve" e a home do admin não tem a seção.
5. `NEXT_PUBLIC_PRODUCT_MODE="simple"`: aba escondida e aviso no comando.

Claro, escuro e 390 px, nos três idiomas. Nenhuma tela é nova, então a passada serve para ver os dados, não para
redesenhar. Defeito visual que aparecer em tela existente vira achado, a não ser que o diff o cause.

**Skills de design:** não se aplicam. Não há UI nova nem alterada.

---

# Etapa 2: blueprint técnico

## 9. Arquivos

```
apps/api/scripts/seedScenarios.mjs                    novo   dados, montagem pura, gravação, avisos
apps/api/scripts/seed-emulator.mjs                    edita  contas novas, chamada e saída
apps/api/__tests__/seedScenarios.test.ts              novo
apps/api/__tests__/seedScenarios.emulator.test.ts     novo
apps/e2e/support/stackEnv.ts                          edita  bloco de cobrança
apps/e2e/support/seedAccounts.ts                      edita  conta em atraso
apps/e2e/support/paymentsCatalog.ts                   novo   catálogo indisponível
apps/e2e/__tests__/stackEnv.test.ts                   edita
apps/e2e/tests/billingScenarios.spec.ts               novo
apps/e2e/tests/accountSettings.spec.ts                edita  uma linha no teste da aba
docs/SETUP.md, docs/PAYMENTS.md                       edita
README.md, docs/templates/README.template.md          edita
```

## 10. `seedScenarios.mjs`

```js
export const SCENARIO_ACCOUNTS = [
    { key: "active", email: "billing-active@example.com", type: "common", shows: "active subscription" },
    { key: "pastDue", email: "billing-past-due@example.com", type: "common", shows: "past-due payment notice" },
    { key: "trial", email: "billing-trial@example.com", type: "common", shows: "free trial" },
    { key: "canceled", email: "billing-canceled@example.com", type: "common", shows: "ended subscription, back to the plan list" },
    { key: "credits", email: "credits@example.com", type: "common", shows: "credit balance, one paid and one refunded purchase" },
    { key: "teamOwner", email: "team-owner@example.com", type: "common", shows: "team owner with a member and a pending invitation" },
    { key: "teamMember", email: "team-member@example.com", type: "common", shows: "team member" },
];

/**
 * @param {{ now: Date, profileIds: Record<string, string>, idPrefix?: string }} input
 * @returns {{ collection: string, id: string, data: Record<string, unknown> }[]}
 */
export function buildScenarioDocuments({ now, profileIds, idPrefix = "seed" }) {}

/** Grava com merge: o perfil já existe e só recebe os campos do cenário. */
export async function writeScenarioDocuments(db, documents) {
    const batch = db.batch();
    for (const { collection, id, data } of documents) {
        batch.set(db.collection(collection).doc(id), data, { merge: true });
    }
    await batch.commit();
}

/** @returns {string[]} */
export function seedNotices(env = process.env) {}
```

- `idPrefix` entra em todo id fictício (`price_${idPrefix}_pro`, `sub_${idPrefix}_active`), no id da organização e nos
  lançamentos de débito.
- São cerca de 30 documentos, dentro do teto de 500 escritas por batch.
- O módulo calcula os dois sha256 com `node:crypto`. Ele não pode importar `invitationDocumentId`, que é TypeScript com
  alias `@/`. O teste do emulador compara o id gravado com o da função real.
- Comentário só onde a regra não é óbvia: o motivo de prender as datas ao mês UTC, e o motivo da fatura de valor zero.

## 11. `seed-emulator.mjs`

```diff
-const EMAIL_COLUMN_WIDTH = 20;
+const EMAIL_COLUMN_WIDTH = 30;

 const ACCOUNTS = [
-    { email: "admin@example.com", type: "admin" },
-    { email: "user@example.com", type: "common" },
-    { email: "user2@example.com", type: "common" },
+    { email: "admin@example.com", type: "admin", shows: "admin area and billing summary" },
+    { email: "user@example.com", type: "common", shows: "4 entities, 25 notifications" },
+    { email: "user2@example.com", type: "common", shows: "2 entities of another owner, no notifications" },
+    ...SCENARIO_ACCOUNTS,
 ];
```

No laço de `main()`, guardar `profileIds[account.key]` quando houver `key`. Depois dele:

```js
await writeScenarioDocuments(
    db,
    buildScenarioDocuments({ now: new Date(), profileIds })
);
```

A contagem de entidades e notificações continua saindo de `entities.length` e `notifications.length` para as três
contas atuais, para o texto não envelhecer. Nas novas aparece `shows`. Saída:

```
Seeded the emulated project "demo-next-boilerplate". Every account uses the password demo1234.

  admin@example.com              admin   admin area and billing summary
  user@example.com               common  4 entities, 25 notifications
  user2@example.com              common  2 entities of another owner, no notifications
  billing-active@example.com     common  active subscription
  billing-past-due@example.com   common  past-due payment notice
  billing-trial@example.com      common  free trial
  billing-canceled@example.com   common  ended subscription, back to the plan list
  credits@example.com            common  credit balance, one paid and one refunded purchase
  team-owner@example.com         common  team owner with a member and a pending invitation
  team-member@example.com        common  team member

Billing is off in apps/api/.env, so the billing accounts look like any other. See "Ligar cobrança e equipe" in docs/SETUP.md.
Team members are off in apps/api/.env, so the team page is hidden. See the same section.

This state lives only in the emulators and is rebuilt from scratch every run.
```

Regras de `seedNotices`:

| Condição | Aviso |
|----------|-------|
| `NEXT_PUBLIC_PRODUCT_MODE === "simple"` | o modo `simple` esconde a cobrança, com ou sem chaves. Substitui o aviso de cobrança desligada |
| falta `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` ou `NEXT_PUBLIC_APP_URL` | cobrança desligada |
| `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED !== "true"` | equipe desligada |

O comando lê só o ambiente da API (`apps/api/package.json:18`), então não detecta valor diferente em `apps/app/.env`. O
`SETUP.md` diz para preencher nos dois.

## 12. Teste contra o emulador

Um `beforeAll` grava os perfis base com id `emu-seed-<situação>-<RUN_ID>` e os documentos do cenário com
`idPrefix: "emu-<RUN_ID>"`. O `afterAll` apaga a lista. Verificações:

- `userRepository.findById` devolve cada `subscription` com status, `trialEnd` e `currentPeriodEnd` legíveis.
- `buildBillingSummary(now)` devolve `revenue.byCurrency` igual a `[{ currency: "brl", amountPaid: 7900, invoiceCount: 2 }]`,
  1 e 3 assinaturas novas, 1 e 1 compras, quatro contratações com nome de plano e e-mail, Pro 2, Starter 1 e
  `requested: [{ reason: "too_expensive", count: 1 }]`.
- `creditRepository.getBalance` é 85, e a lista de compras traz `paid` e `refunded`.
- `organizationMemberRepository.listByOrganization` devolve dono e membro; `listPendingByOrganization` devolve um
  convite, com id igual a `invitationDocumentId(orgId, email)`.

`invoiceCount` é 2 porque a fatura zerada do teste entra na contagem. `@/env` é substituído por um objeto simples, como
em `reengagementCandidates.emulator.test.ts:7`.

## 13. E2E

`stackEnv.ts`:

```ts
// Billing is on so the seeded accounts show their state. The keys only satisfy the
// format check: no request signed with them can succeed.
const BILLING_BLOCK = {
    STRIPE_SECRET_KEY: "sk_test_emulator_only",
    STRIPE_WEBHOOK_SECRET: "whsec_emulator_only",
};

const SWITCHES: Record<StackApp, Record<string, string>> = {
    api: { ...MEMBERS_BLOCK, ...BILLING_BLOCK },
    app: MEMBERS_BLOCK,
    web: {},
};
```

`featureSwitches(app)` passa a devolver `SWITCHES[app]`, ou some se ficar redundante.

`paymentsCatalog.ts`:

```ts
import type { Page } from "@playwright/test";
import { API_URL } from "./urls";

const UNAVAILABLE = {
    status: 503,
    json: { error: { code: "PAYMENTS_PROVIDER_UNAVAILABLE" } },
};

/** The catalog is the only part of the billing tab that needs the provider. */
export const withoutPaymentsCatalog = async (page: Page) => {
    for (const path of ["plans", "products"]) {
        await page.route(`${API_URL}/payments/${path}*`, (route) =>
            route.fulfill(UNAVAILABLE)
        );
    }
};
```

`API_URL` existe em `apps/e2e/support/urls.ts:19`. O `/develop` confere se o `*` cobre a query `?locale=`.

`billingScenarios.spec.ts`, dois testes:

1. **Cliente em atraso.** `withoutPaymentsCatalog(page)`, `signInThroughForm(page, SEED_ACCOUNTS.pastDue)`, abre
   `/${LOCALE}/account?tab=billing` e vê `billing.unknownPlan`, `billing.status.past_due` e `billing.pastDueHint`,
   todos do dictionary. Termina com `expectAccessible`.
2. **Admin.** Com `AUTH_STATE.admin`, abre `/${LOCALE}/admin`, vê a seção `billing.title`, os nomes "Pro" e "Starter" em
   "Planos mais vendidos" e não vê `billing.revenue.none`.

O teste da aba em `accountSettings.spec.ts:69` ganha `await withoutPaymentsCatalog(page)` antes do `goto`. As asserções
dele não mudam.

`seedAccounts.ts` ganha só `pastDue`, a única conta nova que um teste usa.

## 14. Documentação

`docs/SETUP.md`:

- **"Estado que o `pnpm seed` cria" (546).** Tabela com as dez contas, na mesma ordem do comando, dizendo o que cada uma
  demonstra. Uma frase sobre `invited@example.com`: o convite aparece e pode ser cancelado, não aceito.
- **Subseção nova "Ligar cobrança e equipe com as contas do seed"**, logo depois:

  ```bash
  # apps/api/.env
  STRIPE_SECRET_KEY="sk_test_emulator_only"
  STRIPE_WEBHOOK_SECRET="whsec_emulator_only"
  NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"

  # apps/app/.env
  NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"
  ```

  O texto diz para reiniciar o `pnpm dev`; que os valores não são segredo e servem só para o emulador; para nunca os pôr
  em `.env.example`, preview ou produção. Traz a tabela do que continua vazio ou falha: planos e pacotes à venda, nome
  do plano no cartão, checkout, portal, webhook, `/pricing` da landing, exclusão de conta com assinatura vigente.
  Avisa que `pnpm run env:doctor --connection` vai recusar a chave e que o modo `simple` esconde a cobrança.
- **"Por que a suíte ignora o seu `.env`" (410).** Uma frase: a suíte liga equipe e cobrança com valores fictícios, e
  nenhum teste pode depender da Stripe.

`docs/PAYMENTS.md`, "Teste local" (845): um item apontando para a subseção nova.

`README.md:286-290` e `docs/templates/README.template.md:180-183`: manter as contas atuais na tabela e acrescentar uma
linha dizendo que há contas por situação de cobrança e equipe, com link para o `SETUP.md`.

**Outros lugares conferidos:** `scripts/env-doctor` aceita os valores pelo formato e só recusa em `--connection`
(`connection.mjs:147-181`); gerador de CRUD, `fork-setup`, `/kickoff` e `brag-slim` não citam as contas do seed.

`CHANGELOG`, `specs/` e `BACKLOG` ficam para o fechamento da spec.

## 15. Env

Nenhuma variável nova e nenhuma mudança em `.env.example`.

| Variável | App | Formato exigido hoje |
|----------|-----|----------------------|
| `STRIPE_SECRET_KEY` | api | começa com `sk_` ou `rk_`; vazio é ausência |
| `STRIPE_WEBHOOK_SECRET` | api | começa com `whsec_`; vazio é ausência |
| `NEXT_PUBLIC_APP_URL` | api | já preenchida em `apps/api/.env.example:123` |
| `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` | api e app | `"true"` |

A `web` não precisa de nada. A `app` não lê as chaves da Stripe.

## 16. Ordem e commits

1. `feat(api): seed billing, credits and team scenarios`: `seedScenarios.mjs`, `seed-emulator.mjs` e os dois testes.
2. `test(e2e): cover seeded billing accounts`: `stackEnv`, `seedAccounts`, `paymentsCatalog`, os specs e o teste do
   `stackEnv`.
3. `docs: document the seeded scenarios`: `SETUP`, `PAYMENTS`, `README` e template.
4. `docs(features): emulator-seed-scenarios`.

Se o primeiro passar de tamanho confortável, separar módulo com teste unitário e ligação no script com teste do
emulador.

## 17. Riscos

- **Aba lenta com chave fictícia.** Com internet a Stripe deve recusar a chave na hora; sem internet, o SDK repete antes
  de desistir. O tempo até o cartão aparecer não foi medido.
- **Checagem de acessibilidade mais ampla.** A seção de cobrança do admin e a tela da conta em atraso entram na suíte
  pela primeira vez. Se alguma violação aparecer, o defeito já existia: corrigir na raiz ou registrar, sem afrouxar a
  checagem.
- **Conta impersonada sem entidades.** O `panelSwitch.spec.ts` pode cair numa conta nova, com lista vazia. As asserções
  valem para as duas situações, mas a checagem de acessibilidade passa a ver, às vezes, o estado vazio. Seria um teste
  intermitente se esse estado tiver violação, e o CI reprova teste intermitente (`playwright.config.ts:35-36`).
- **Dois sha256 repetidos no script.** Coberto pelo teste do emulador no convite. No cancelamento o id não é lido por
  nenhuma consulta do resumo.

---

# Critérios de Aceite (Checklist)

Os marcados com `[/test]` só se provam com o produto rodando.

- [ ] **O seed cria dez contas e mantém as três atuais iguais**
  `pnpm seed` com o emulador de pé termina com código 0 e lista dez contas com a mesma senha. `admin@`, `user@` e
  `user2@` continuam com o mesmo tipo, as mesmas entidades (0, 4 e 2) e as mesmas notificações (0, 25 e 0), e
  `user2@example.com` segue sem organização gravada pelo seed.

- [ ] **Rodar duas vezes não duplica nada** `[/test]`
  Depois de duas execuções seguidas, cada coleção tem a mesma quantidade de documentos que depois da primeira. Os e-mails
  e o conteúdo se repetem; os ids automáticos de perfil podem mudar, como já mudavam.

- [ ] **A trava contra projeto real continua valendo**
  Sem os hosts do emulador, com só um deles, ou com project id que não começa com `demo-`, o comando recusa antes de
  inicializar o Firebase e nada é gravado. Importar `seedScenarios.mjs` não conecta nem escreve.

- [ ] **Cliente em atraso vê o aviso sem conta na Stripe** `[/test]`
  Com as chaves fictícias do `SETUP.md`, `billing-past-due@example.com` abre `/account?tab=billing` e vê o selo
  "Pagamento pendente", o preço, a data e o aviso para atualizar o cartão. O nome do plano sai como "Plano contratado",
  porque o catálogo não responde. Vale nos três idiomas, claro, escuro e 390 px.

- [ ] **Conta em teste e conta ativa mostram a data certa** `[/test]`
  `billing-trial@example.com` mostra "Em teste" e "Teste grátis até", com data dez dias à frente do seed.
  `billing-active@example.com` mostra "Ativa" e "Renova em", com data futura. Nenhuma das duas mostra o aviso de atraso.

- [ ] **Conta cancelada volta para a lista de planos** `[/test]`
  `billing-canceled@example.com` não tem cartão de plano atual. Com o catálogo fora do ar, a tela mostra "Não foi
  possível carregar os planos.", que é o comportamento de hoje.

- [ ] **Créditos e compras batem entre si** `[/test]`
  `credits@example.com` mostra saldo 85 e cinco lançamentos do mais novo para o mais antigo, com o saldo de cada linha
  igual ao da linha anterior mais o valor. O histórico de compras tem uma linha "Paga" e uma "Estornada". A soma dos
  lançamentos é provada também no teste unitário.

- [ ] **Dono e membro veem a mesma equipe** `[/test]`
  Com a equipe ligada nos dois apps, `team-owner@example.com` vê duas pessoas e o convite pendente de
  `invited@example.com`, com vencimento sete dias depois do seed. `team-member@example.com` vê as duas pessoas e não vê
  convites. Reenviar sem Resend responde 503 `EMAIL_NOT_CONFIGURED`.

- [ ] **O resumo do admin mostra os números da seção 2.4** `[/test]`
  Logo depois do seed, `/admin` mostra R$ 79,00 recebidos, Pro 2 e Starter 1, quatro contratações com e-mail, um
  cancelamento "Muito caro" e a conversão dos dois meses. Se o seed rodar perto da virada do mês UTC e a tela abrir
  depois dela, os números do mês mudam; basta rodar o seed de novo.

- [ ] **O mês do seed nunca fica vazio**
  Com `now` no dia 1, no dia 31 e em 1º de janeiro, a fatura do mês atual e as contratações caem no mês esperado, e nenhum
  lançamento do extrato fica antes do anterior. O teste unitário cobre esses instantes, incluindo meia-noite UTC em
  ponto, quando as datas do mês empatam.

- [ ] **Cobrança desligada continua igual** `[/test]`
  Com as chaves vazias, que é o padrão do `.env.example`, a aba mostra o texto de cobrança em breve, inclusive para as
  contas novas. `GET /payments/summary` responde `{ enabled: false }`, a home do admin não tem a seção, e o comando
  avisa que a cobrança está desligada.

- [ ] **O comando avisa sobre `simple`, cobrança e equipe**
  Em `simple` sai um aviso só sobre cobrança, dizendo que o modo a esconde mesmo com chaves. Com uma das duas chaves
  vazia sai o aviso de cobrança desligada. Com tudo ligado, nenhum aviso aparece.

- [ ] **O formato semeado é lido pelos repositórios reais**
  `seedScenarios.emulator.test.ts` grava, lê pelos repositórios e pelo resumo, e apaga o que criou. Passa com emulador
  próprio e com um `pnpm emulators` de pé já populado, sem apagar os dados existentes.

- [ ] **A suíte E2E passa com a cobrança ligada e sem falar com a Stripe** `[/test]`
  `pnpm e2e` termina verde com as contas novas, incluindo os dois testes novos. Durante a execução nenhum processo abre
  conexão com `api.stripe.com`. Os testes que já existiam mantêm as mesmas asserções.

- [ ] **Permissões não mudam** `[/test]`
  Uma conta nova comum recebe 403 em `GET /payments/summary`, e pedido sem login recebe 401. O admin impersonando
  `billing-past-due@example.com` vê a aba em modo leitura, com "Gerenciar assinatura" desabilitado.

- [ ] **O `.env.example` continua vazio e o Gitleaks passa**
  Os três `.env.example` não aparecem no diff. O job `secrets` não aponta os valores fictícios nem precisa de exceção
  nova no `.gitleaks.toml`.

- [ ] **Só o `SETUP.md` basta** `[/test]`
  Seguindo a seção do emulador num clone sem `.env`, a pessoa chega à tela do cliente em atraso. A tabela do
  `SETUP.md` tem as mesmas contas que o comando imprime e diz o que continua vazio.

---

## Decisões tomadas

| # | Decisão | Regra | Alternativa descartada | Tipo |
|---|---------|-------|------------------------|------|
| 1 | Sete contas novas, uma situação por conta, com e-mails que dizem a situação | spec | Juntar créditos e equipe nas contas de assinatura: menos contas, mas cada tela mostraria duas coisas | produto |
| 2 | Contas no `pnpm seed` padrão | spec | Comando separado | produto |
| 3 | Planos fictícios "Starter" e "Pro" em `brl`, nome igual nos três idiomas | menor impacto | Nome traduzido: nome de plano é dado da Stripe | produto |
| 4 | Convite visível e cancelável, sem link de aceite | menor impacto | Token fixo e link impresso: daria para aceitar, mas a spec pede só o convite pendente e o E2E já cobre o aceite | produto |
| 5 | Perfis de quem assinou no mês anterior têm `createdAt` nesse mês | menor impacto | Tudo com data de agora: três assinaturas e nenhum cadastro no mês anterior | produto |
| 6 | Cobrança ligada na `api` da suíte E2E inteira, catálogo interceptado no navegador | menor impacto | Segunda stack só para o teste novo: outras três portas e dois `next dev` na mesma pasta, o que não foi verificado | técnica |
| 7 | Não alterar o cliente da Stripe | política (mudança mínima) | Variável de host em `packages/payments/client.ts`: mexe em código de produção e permitiria mandar uma chave real a outro servidor | técnica |
| 8 | Dados num módulo puro, script só com trava, limpeza, Auth e saída | padrão do repo (`emulatorTarget.mjs`) | Testar rodando o script: exige Auth e apaga o emulador de quem desenvolve | técnica |
| 9 | Gravação direta, sem repositórios | padrão do repo | Usar os repositórios TypeScript no script: exigiria compilar ou trocar o runtime do seed | técnica |
| 10 | Valores fictícios só no `SETUP.md` e no `stackEnv.ts` | spec | Padrão no `.env.example`: um fork publicaria com a cobrança ligada e quebrada | técnica |
| 11 | Dois testes E2E, cliente em atraso e resumo do admin | menor impacto | Um por conta: a suíte é lenta e o formato já é provado no emulador | técnica |
| 12 | Não gravar `entitlements` | menor impacto | Lista vazia: mesmo resultado, um campo a mais para manter | técnica |

## Medir no `/develop`

- O padrão de `page.route` com a query `?locale=`.
- `pnpm seed` duas vezes, comparando a contagem por coleção.
- `test:emulator` com emulador próprio e com `pnpm emulators` já populado.
- Gitleaks sobre o diff preparado (`gitleaks git --redact --no-banner --pre-commit --staged .`).

## Verificar no `/test`

- Suíte E2E inteira verde e nenhuma conexão com `api.stripe.com` durante a execução.
- Acessibilidade da home do admin com a seção de cobrança, claro e escuro, e do estado vazio de entidades sob
  impersonação.
- Tempo até o cartão do plano aparecer com a chave fictícia, com internet e sem. Se passar de poucos segundos, registrar
  o número no `SETUP.md`.
- Excluir uma conta com assinatura vigente usando a chave fictícia: a exclusão deve falhar e a conta deve ficar intacta.
- Leitura da lista de usuários do admin com dez contas.

## Referências não lidas

- Documentação do Makerkit sobre dados de exemplo, citada na spec. Não a abri: ela sustenta a evidência de mercado, que
  já foi decidida na triagem.

## Perguntas em aberto

Nenhuma bloqueia o `/develop`.

# Relatório de QA: créditos por uso (`usage-credits`)

Rodada autônoma (`/cycle`), última spec da rodada: o gate de testes da raiz vale para todo o working tree. Branch
`guilhermebittelbrunn/spec-passive-income-systems` (não protegida; o nome fora do padrão segue como decisão em
aberto do `/review`). Nada commitado, nenhuma branch criada.

**Resultado: `done` depois da rodada 2.** Na rodada 1 a suíte passou e dois critérios de UI reprovaram: a aba de
cobrança abria uma segunda sessão de checkout com cliques em seções diferentes, e a seção de créditos sumia quando o
catálogo de planos falhava. O `/review` corrigiu os dois, e a rodada 2 (seção no fim deste relatório) mediu as
correções no app rodando. Restam só os itens 🔒 que dependem de uma conta Stripe de teste.

## Cobertura

### Testes criados

| Arquivo | O que prova | Resultado |
|---------|-------------|-----------|
| `apps/api/__tests__/credits.test.ts` (estendido, +6) | `creditChargeOf` não cobra custo 0, −5, 2,5, `NaN` e infinito; `chargeCredits` com devolução que falha relança o erro original da ação e registra `payments credit-reversal-failed` com o `entryId`; devolução bem-sucedida não loga | 14/14 |
| `apps/app/__tests__/creditHooks.test.tsx` (novo, 6) | `useFindCreditBalance` grava em `payments.credits()`, não consulta antes de `sdkAuthorized`, expõe erro; `useListCreditEntries` pede a primeira página com `CREDIT_ENTRIES_PAGE_SIZE` e cursor `null`, leva `nextCursor`, junta as páginas na ordem e devolve lista vazia no erro | 6/6 |

As duas correções do `/review` em `lib/credits.ts` agora têm teste que reprovaria o código anterior: o
`amount ? …` antigo cobraria −5, e o `catch` antigo deixaria escapar o erro da devolução.

### Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run test` (raiz, sem `--force`) | 14 tarefas, 3 do cache, todas passaram em 1 min 36 s. `api` 184 arquivos/2835 testes, `app` 207/1880, `web` 50/457, `@repo/internationalization` 8/74, `@repo/design-system` 309, `@repo/auth` 266, `@repo/email` 260, `@repo/shared` 128, `@repo/security` 65, `@repo/analytics` 58, `e2e` 41, `@repo/next-config` 39, `@repo/sdk` 35, `@repo/payments` 19 |
| Suíte de emulador completa (`*.emulator.test.ts`, Firestore + Storage) | 19 arquivos, 413 testes, todos passaram, incluindo `creditTransactions` (5), `purchaseTransactions` (7), `entityPlanLimit` (4), `firestoreRules` (321) e `storageRules` (20) |
| `pnpm --filter app typecheck`, `pnpm --filter api typecheck` | 0 erros |
| `biome check` nos dois arquivos de teste | limpo depois de extrair as constantes que o `noMagicNumbers` pediu |
| Paridade de i18n | 74/74, dentro do `turbo run test` |

`pnpm test` da raiz é `turbo test test:emulator`. A porta 8080 está com um emulador do Firestore de outro checkout
(PID 29249, sem o Storage ao lado), e o script `emulator-tests.mjs` recusa rodar com só um dos dois emuladores de
pé. Por isso rodei as duas metades separadas: `turbo run test` e a suíte de emulador contra emuladores próprios em
portas alternativas (Firestore 8188, Auth 9188, Storage 9288), com `firebase.json` e config do Vitest temporários no
scratchpad, apagados no fim. O PID 29249 não foi tocado.

Os números de `api` e `app` subiram 6 cada em relação ao handoff (2829 → 2835, 1874 → 1880), exatamente os testes
desta etapa. `app` tem 207 arquivos contra 206 do handoff por causa do arquivo novo.

## Verificar no `/test`

| # | Item do `review.md` | Veredito | Medida |
|---|---------------------|----------|--------|
| 1 | Débito concorrente | ✅ confirmado | Saldo 5 gravado no emulador, dois `curl` em paralelo: um 201, um 402 `CREDITS_INSUFFICIENT`, saldo 0, um `debit`. Rajada extra com saldo 10 e seis `curl`: dois 201, quatro 402, saldo 0 |
| 2 | Teto do plano com saldo | ✅ confirmado | `ENTITY_FREE_LIMIT=0`, saldo 10: 403 `PLAN_LIMIT_REACHED`, saldo 10, extrato com `debit −5 → 5` seguido de `reversal +5 → 10` |
| 3 | Saldo 0 com teto atingido | ✅ confirmado (402) | 402 `CREDITS_INSUFFICIENT`. O toast diz "Compre um pacote na aba Cobrança"; para quem também está no teto, comprar não desbloqueia. Mantida a decisão 3 do `/review`, registrada como sugestão |
| 4 | Crédito idempotente com `stripe events resend` | 🔒 não verificado | Sem conta Stripe. A corrida no repositório está coberta pelo `purchaseTransactions.emulator.test.ts`, que passou |
| 5 | Saldo negativo em vermelho, três idiomas | ✅ confirmado | Lançamentos gravados no emulador (compra +100, sete usos, uma devolução, estorno −100). "−30" em vermelho com o aviso em pt-br, en e es. Contraste do número e do aviso: 6,10:1 no claro, 6,70:1 no escuro |
| 6 | Compra repetida do mesmo pacote | parcial: rótulo ✅, API 🔒 | O cartão do pacote mostra "Comprar créditos" com o extrato contendo uma compra. A recusa 409 da API só por teste de rota, porque a sessão real não abre sem Stripe |
| 7 | Duplo checkout | ❌ derrubado na rodada 1; ✅ na rodada 2 | Com o catálogo servido por um proxy local, clicar em "Comprar créditos" e 300 ms depois em "Comprar" (compra avulsa) gerou dois `POST /payments/purchases` (intervalo de 308 ms). No instante do segundo clique os botões de pacote estavam desabilitados e o de compra avulsa, não |
| 8 | Modo degradado | ✅ confirmado | Sem Stripe e sem `ENTITY_CREDIT_COST`: aba com "Cobrança em breve", `GET /payments/credits` 200 `{ balance: 0 }`, extrato vazio, `POST /entities` 201 sem lançamento |
| 9 | Personificação | ✅ confirmado | Admin personificando user2: saldo −30 e extrato do sujeito; "Comprar créditos" (2) e "Comprar" desabilitados, "Salvar" da criação desabilitado. `POST /entities` e `POST /payments/purchases` com os headers de personificação: 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, saldo continuou −30 |
| 10 | Exportação e exclusão | ✅ confirmado | `GET /account/export` de user2: bloco `credits` com `balance: -30` e `entries.items` com 10 itens, `truncated: false`. `POST /account/deletion` 200; depois, 0 `creditEntry` e nenhum `creditBalance` para o perfil |
| 11 | Extrato de quatro colunas em 390 px, claro e escuro | ✅ confirmado | Tabela de 504 px em contêiner de 358 px com `overflow-x: auto`; `scrollWidth` do documento 390 = viewport. Ver sugestão de design sobre as colunas numéricas fora da tela |

Ponto 🟢 do review sobre ação que devolve `null` com devolução falhando: fica como leitura, sem repro barato.

## Critérios de aceite, item a item

| Critério | Status | Meio |
|----------|--------|------|
| Débito atômico ao criar `entity` | ✅ | rota (curl) + `entitiesRouteCredits.test.ts` |
| Débitos simultâneos nunca negativos | ✅ | curl em paralelo + emulador |
| Teto com saldo devolve o débito | ✅ | curl + `entityPlanLimit.emulator.test.ts` |
| Custo inválido não cobra | ✅ | unitário novo |
| Falha na ação e na devolução preserva o erro | ✅ | unitário novo |
| Crédito do pacote soma uma vez | 🔒 | só emulador; fluxo Stripe real não percorrido |
| Estorno total deixa saldo negativo | 🔒 | emulador para o repositório; estorno real não percorrido |
| Saldo negativo em vermelho com aviso | ✅ | e2e (agent-browser), 3 idiomas, 2 temas |
| Pacote pode ser comprado de novo | 🔒 | rótulo medido no e2e; recusa da API só por teste de rota |
| Um clique de compra por vez | ✅ (rodada 2; ❌ na rodada 1) | e2e: um único `POST`, botões travados, recusa destrava |
| Seção só aparece para quem usa créditos | ✅ | e2e + `accountCreditsSection.test.tsx` |
| Estados de erro do saldo e do extrato | ✅ | e2e com falha injetada pelo proxy; "Tentar de novo" recupera |
| Saldo visível quando o catálogo falha | ✅ (rodada 2; ❌ na rodada 1) | e2e com `/payments/plans` em 503 |
| Modo degradado | ✅ | e2e + curl |
| Toast traduzido de `CREDITS_INSUFFICIENT` | ✅ | e2e nos 3 idiomas |
| Personificação só lê | ✅ | e2e + curl |
| Exportação e exclusão | ✅ | curl + leitura direta do emulador |
| Layout em claro, escuro e 390 px | ✅ | e2e |
| Hooks de saldo e extrato | ✅ | hook novo |

## Defeitos da rodada 1 (corrigidos na rodada 2)

### 1. Segunda sessão de checkout com dois cliques em seções diferentes (❌, 🟡)

Repro: aba de cobrança com um pacote e um produto avulso à venda; clicar em "Comprar créditos" e, antes da
navegação para a Stripe, em "Comprar" da compra avulsa. Resultado: dois `POST /payments/purchases`, 308 ms de
intervalo. Esperado: um. `AccountCreditsSection` e `AccountPurchasesSection` chamam `usePaymentsMutations()` cada
uma, então o `isPending` de uma não trava a outra. O mesmo vale entre essas duas e a lista de planos, que usa a
`checkoutMutation` do painel.

Correção sugerida (a do próprio handoff): subir o estado de redirecionamento para o `AccountBillingPanel` e passar
um `disabled` único às três seções, ou fazer as seções compartilharem a mesma instância de `purchaseMutation`. O
impacto real é uma sessão de checkout aberta e não paga, que a Stripe expira; não há cobrança dupla.

### 2. Saldo some quando o catálogo da Stripe falha (❌, 🟡)

Repro: cobrança ligada com uma chave da Stripe que falha (aqui, placeholder), pessoa com lançamentos de crédito.
A aba mostra "Planos / Não foi possível carregar os planos." e nada da seção de créditos. `PurchasesSlot` recebe
`billingEnabled={catalog?.enabled === true}`, que vira `false` quando `useListPlans` dá erro. Do lado do servidor,
`isBillingEnabled()` só olha configuração, então o débito segue ativo e a pessoa recebe o 402 sem conseguir ver o
saldo. Correção sugerida: montar a seção de créditos também quando `isError`, já que saldo e extrato não dependem
da Stripe (`GET /payments/credits` responde sem o provedor).

## Sugestões de design (sem bloqueio)

- **P2, 390 px:** as colunas "Créditos" e "Saldo", que carregam a informação principal da linha, ficam fora da tela
  e só aparecem rolando a tabela. A página não quebra. Alternativa: em telas estreitas, juntar data e descrição numa
  coluna ou mostrar o valor com sinal ao lado da descrição.
- **P3, alvo de toque:** botões de 36 px de altura em 390 px ("Comprar créditos", "Atualizar"), abaixo dos 44 px
  recomendados e acima dos 24 px do WCAG 2.5.8. É o tamanho padrão do `Button` do design system, não desta seção.
- **P3, copy do 402 com teto atingido:** a mensagem manda comprar créditos para quem também está no teto do plano.

## Impeccable

`impeccable context` não rodou (o comando foi chamado com `timeout`, que não existe no macOS); li o
`docs/DESIGN.md` e o código direto. `impeccable detect` nos dois `.tsx` rodou em modo regex e não achou nada; as
regras que precisam de página renderizada (contraste, texto pequeno) foram medidas com o agent-browser, porque o
detector não entra numa rota autenticada.

| Dimensão | Nota | Achado |
|----------|------|--------|
| Acessibilidade | 3 | Contraste medido de 5,27:1 a 7,81:1 em todos os textos da seção, nos dois temas; `aria-live` no saldo; anel de foco de 3 px por Tab. Alvo de toque de 36 px |
| Performance | 4 | Nenhuma animação; nenhuma imagem; listas paginadas de 20 |
| Tema | 4 | Só tokens (`text-destructive`, `text-muted-foreground`); dark mede contraste maior que o light |
| Responsivo | 3 | Sem overflow de página em 390 px; colunas numéricas atrás da rolagem horizontal |
| Integridade | 3 | Reusa `BillingProductCard`, `Table`, `LoadErrorState`; o defeito 2 acima é de composição do painel |
| **Total** | **17/20** | Bom |

Nenhum P0/P1. `sloplint --scope component` repete o do handoff (1 FAIL 26a, 2 REFLEX 26b) e a dispensa vale: o anel
de foco existe no `Button` do design system e foi medido renderizado (`box-shadow` de 3 px em `:focus-visible`). O
modo renderizado do `sloplint` (`--url`) não rodou, pela mesma razão do detector: a rota exige sessão.

Hierarquia (pergunta 5 do gate): o saldo vence a seção, 36 px em `font-semibold`, acima dos cartões. Com saldo
negativo, o aviso em vermelho logo abaixo é o segundo elemento lido. Nenhuma animação na seção, então
`prefers-reduced-motion` não se aplica.

## Decisões de custo de teste

| Módulo tocado | Decisão |
|---------------|---------|
| `lib/credits.ts` | Unitário com `vi.mock` do repositório e do `logEvent`; o que muda é o ramo de controle, não a transação |
| `useFindCreditBalance`, `useListCreditEntries` | Hook com `QueryClientProvider` e SDK mockado; nada de infra |
| `credit.repository.ts`, `purchase.repository.ts` | Sem teste novo: a corrida e a idempotência já estão nos testes de emulador do `/develop`, que rodaram aqui (413/413) |
| Rotas de crédito e `entities` | Sem teste novo: `paymentsCreditsRoute.test.ts` e `entitiesRouteCredits.test.ts` já cobrem 402, 403, escopo no sujeito e modo degradado |
| `AccountCreditsSection` | Sem teste novo; os dois defeitos acima pedem mudança de produção primeiro |

Nenhum teste novo na faixa cara.

## Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| Hooks `useFindCreditBalance`/`useListCreditEntries` sem teste | **fechada aqui** (`creditHooks.test.tsx`) |
| `creditChargeOf` com custo 0/negativo/fracionado e devolução que falha | **fechada aqui** (`credits.test.ts`) |
| `accountBillingPanel.test.tsx` não prova o mesmo `disabled` nas seções | **fechada** pelo `/review` na rodada 2; o `/test` rodou a suíte do app com o teste novo |
| `purchaseRepository.test.ts` sem lançamento de crédito | **continua aberta**, coberta pelo emulador (passou) |
| Suíte de emulador completa com Storage não rodada no `/develop` | **fechada aqui** (19 arquivos, 413 testes) |
| Fluxos com Stripe real (compra, reenvio, estorno) | **continua aberta**, depende de conta Stripe de teste |

## Ambiente do e2e

Todas as portas estavam livres, exceto a 8080 (emulador alheio, PID 29249, reaproveitado por ninguém e não tocado).
Subi e derrubei por PID:

- emuladores Auth, Firestore e Storage em 9188/8188/9288 (hub 4488, logging 4489, websocket 9151), projeto
  `demo-next-boilerplate`, com o seed padrão;
- `api` em 3002, três vezes: sem Stripe e sem custo (modo degradado); com
  `STRIPE_SECRET_KEY=sk_test_qa_placeholder`, `STRIPE_WEBHOOK_SECRET=whsec_qa_placeholder`, `ENTITY_CREDIT_COST=5`;
  e o mesmo com `ENTITY_FREE_LIMIT=0`. As chaves são placeholders para ligar `isBillingEnabled()`; qualquer chamada
  real à Stripe falha (catálogo respondeu 503 `PAYMENTS_PROVIDER_UNAVAILABLE`);
- `app` em 3000, primeiro apontando para a API e depois para um proxy local em 3012;
- proxy em 3012 (scratchpad) que serve `/payments/plans` e `/payments/products` com um catálogo fixo (pacotes de 100 e
  de 1 crédito, um produto avulso), responde a `POST /payments/purchases` depois de 1,5 s, injeta 500 nos
  endpoints de crédito quando pedido e repassa o resto à API. Os cartões de pacote e a contagem de cliques do item
  7 vêm desse proxy, não da Stripe.

Google Analytics e Tag Manager bloqueados no browser. No fim, 3000, 3002, 3012, 8188, 9188, 9288, 4488, 4489 e 9151
sem processo escutando; 8080 continua com o PID 29249. Scripts temporários de seed criados em
`apps/api/scripts/.qa-*.tmp.mjs` foram apagados logo após cada uso.

Prints em `test/e2e/` (descartados pelo `.gitignore`, servem de apoio): `01-degradado-sem-saldo`,
`02-billing-on-user1`, `03-creditos-desktop-dark`, `04-toast-402-ptbr`, `05-negativo-light`, `06-negativo-dark`,
`07-negativo-dark-390`, `08-saldo-erro`, `09-personificacao`, `10-extrato-vazio`.

## Dados de QA e estado de dev

Só o emulador local foi usado, sem projeto Firebase real e sem conta nova em `PRE-PRODUCTION.md`. Contas do seed do
emulador: `user@example.com`, `user2@example.com` e `admin@example.com` (senha do seed documentada em
`docs/SETUP.md`, válida só no emulador). Registros e lançamentos criados com prefixo `qa-credits-*`. A conta
`user2@example.com` foi excluída pelo teste de exclusão. Todo esse estado morreu com o emulador.

## Rodada 2

O `/review` corrigiu os dois defeitos: a compra ganhou `mutationKey: ["payments", "purchase"]` e o hook
`useIsPurchaseRedirecting()`, somado ao `actionsDisabled` do `AccountBillingPanel`; e `PurchasesSlot` monta as seções
de créditos e de compras também quando `/payments/plans` falha. Medi com o mesmo ambiente da rodada 1: emuladores
nas portas alternativas, seed padrão, `api` com as chaves placeholder da Stripe e `ENTITY_CREDIT_COST=5` só na env do
comando, `app` apontando para o proxy de catálogo fixo na 3012 (agora com um plano, para o botão "Assinar"), Google
Analytics e Tag Manager bloqueados. `user@example.com` com saldo 15 gravado no emulador (compra +20, uso −5).

| Repro | Resultado | Medida |
|-------|-----------|--------|
| (a) "Comprar créditos" e, 300 ms depois, "Comprar" e "Assinar" | ✅ | Um único `POST /payments/purchases` no log do proxy, nenhum `POST /payments/checkout`. Aos 300 ms e aos 1200 ms (antes da resposta, que o proxy atrasa 1,5 s), "Assinar", os dois "Comprar créditos" e "Comprar" estavam desabilitados. Depois da resposta, a página navegou para a URL devolvida |
| (b) Compra recusada | ✅ | Proxy respondendo 404 `PAYMENTS_PRODUCT_NOT_FOUND` ao `POST`: botões desabilitados durante a requisição, toast "Este produto não está mais à venda." e os quatro botões habilitados de novo 1,6 s depois do clique, sem navegação |
| (c) `/payments/plans` em 503 com saldo 15 | ✅ | "Planos / Não foi possível carregar os planos." seguido da seção "Créditos" com saldo 15, os dois pacotes e o extrato com as duas linhas, e "Compras avulsas" abaixo. Contraste do saldo 17,0:1 no claro e 17,4:1 no escuro; cabeçalho da tabela 5,27:1 e 6,50:1; sem rolagem horizontal na página |

Testes: `pnpm --filter app test` com 207 arquivos e 1885 testes, todos passaram (1880 na rodada 1 mais os 5 que o
`/review` acrescentou em `accountBillingPanel.test.tsx` e `usePaymentsMutations.test.tsx`). A rodada 2 só mexeu em
`apps/app`, então não remedi api, emulador nem os outros workspaces.

Não medido em runtime nesta rodada: o placeholder com a cobrança desligada depois da mudança em `PurchasesSlot`. Ele
está coberto pelo teste novo do painel ("com a cobrança desligada nenhuma das duas monta") e foi medido no app na
rodada 1, antes da mudança.

Ambiente: subi e derrubei por PID emuladores (8188/9188/9288, hub 4488, logging 4489, websocket 9151), `api` 3002,
`app` 3000 e proxy 3012; todas sem processo escutando no fim. A 8080 continua com o emulador de outro checkout
(PID 29249), não tocado. Config temporária do emulador apagada do scratchpad. Prints de apoio em `test/e2e/`:
`r2-01-planos-erro-light`, `r2-02-planos-erro-dark`.

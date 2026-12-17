# Relatório de QA: `conversion-funnel-metrics`

Rodada autônoma do `/cycle`, em 2026-12-17. Branch `guilhermebittelbrunn/spec-passive-income-systems` (não protegida;
o nome fora do padrão segue como decisão em aberto do `review.md`). Nada foi commitado.

Legenda: ✅ verificado · ❌ falhou · 🔒 não verificável nesta máquina.

## Resultado

Nenhum defeito de produção. Dois achados de layout de baixa severidade confirmados com medida (alinhamento de 8 px e
esqueleto mais baixo que o cartão), para o `/review` decidir. A parte de eventos (GA4 + Stripe) segue 🔒 no e2e porque não
há chave Stripe de teste local; o comportamento está coberto por teste de hook, componente e rota.

Rodada 2: as três correções de layout do revisor foram remedidas e passaram (seção "Rodada 2"). Sobra uma sugestão P3:
em pt-br e en a 390 px, a reserva de duas linhas de rótulo deixa uma faixa vazia de uns 20 px em cada célula.

## Cobertura de testes

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter app exec vitest run __tests__/useConfirmCheckoutSession.test.tsx` | 17 passaram (eram 14; 3 novos) |
| `pnpm turbo run test` | 14 de 14 tasks; 13 do cache. app 1859, api 2684, web 451, analytics 58, shared 128, sdk 35, i18n 74, design-system 309, auth 266, email 247, payments 19, security 65, next-config 39, e2e 41. Zero falhas |
| `pnpm --filter @repo/internationalization test` | 74 passaram (paridade pt-br/en/es, dentro do turbo acima) |
| `pnpm --filter app typecheck` | sem erro |
| `pnpm exec biome check apps/app/__tests__/useConfirmCheckoutSession.test.tsx` | sem achado |
| `pnpm test` (raiz) | `test` 14/14 verde; `api#test:emulator` recusou com "The Firestore and Storage emulators must be either both running or both stopped" |
| suíte de emulador da `api` em portas alternativas (Firestore 8180, Storage 9299) | 17 arquivos, 368 testes, todos passaram |

A recusa do `test:emulator` no `pnpm test` vem do ambiente, não do código: um Firestore emulator órfão de outro checkout
(PID 29249, `.agent-board-runner`) ocupa a porta 8080 sem o Storage ao lado, e o script recusa meio ambiente de pé. O
processo não é desta rodada e não foi derrubado. Para medir a suíte rodei os emuladores com um `firebase.json` temporário
no scratchpad (auth 9098, Firestore 8180, Storage 9299, hub 4410, logging 4510, websocket 9151) e um `vitest` config
temporário que só troca `FIRESTORE_EMULATOR_HOST` e `FIREBASE_STORAGE_EMULATOR_HOST`. Os dois arquivos foram apagados no
fim. No terminal do usuário, com a 8080 livre, o `pnpm test` deve passar inteiro.

### Testes criados

`apps/app/__tests__/useConfirmCheckoutSession.test.tsx` ganhou o mock de `useAnalyticsMeasuring` controlável por teste e
três casos:

- teste grátis com a medição ligada grava o marcador sem enviar `purchase`;
- Boleto ou Pix pendente com a medição ligada grava o marcador sem enviar `purchase`;
- teste grátis com a medição desligada não grava o marcador.

Isso fecha a lacuna aberta pela correção do `/review`. Antes da correção, o primeiro caso falharia: o marcador só era
gravado depois de um `purchase` enviado.

## Decisões de custo de teste

| Rota/módulo tocado | Decisão |
|--------------------|---------|
| `useConfirmCheckoutSession` | Hook com `QueryClientProvider`; três casos novos. Nada de infra envolvido. |
| `GET /payments/summary` e `billing-summary.ts` | Já cobertos por rota mockada (`paymentsSummaryRoute.test.ts`: 401, 403, `enabled: false`, 503 de índice, sem Stripe) e unit (`billingSummary.test.ts`: intervalos UTC, virada de ano, bissexto). Não criei teste de emulador: as três contagens são `where` de campo único com `count()`, mesmo formato do `paidInvoiceRepository.listPaidBetween`. Em vez disso medi a consulta real contra o emulador na passada de browser (seção abaixo), sem deixar teste caro na suíte. |
| `count…Between` dos três repositórios | `funnelCountRepositories.test.ts` confere a consulta montada. A execução real ficou provada no e2e. |
| `POST /payments/checkout/confirm` | Coberto por `paymentsCheckoutConfirmRoute.test.ts` (campos novos, `priceId` da metadata na compra avulsa, sem `profileId`, 404 igual para sessão alheia, personificação recusada). |
| `begin_checkout` | Coberto por `usePaymentsMutations.test.tsx`. |
| `ConversionFunnelCard`, `MetricStrip`, `BillingInsightsSection` | Coberto por `billingInsightsSection.test.tsx`; layout medido no browser. |

## Verificar no `/test` (lista do `review.md`)

| # | Item | Veredito |
|---|------|----------|
| 1 | Recarga da volta com teste grátis não chama a Stripe de novo | 🔒 no e2e: a confirmação consulta a Stripe antes de responder, e sem chave de teste ela não responde. Coberto por teste de hook novo (marcador gravado com medição ligada, não gravado com ela desligada). |
| 2 | `purchase` uma vez só, assinatura e compra avulsa | 🔒 no e2e (precisa de checkout real). Coberto por `useConfirmCheckoutSession.test.tsx` (envio único, valor 49,9 BRL, marcador, StrictMode, re-render). |
| 3 | Consentimento recusado: nenhum evento, nenhuma chave | 🔒 no e2e. Coberto por `useConfirmCheckoutSession.test.tsx` e `analyticsEvents.test.tsx`. Não subi gtag real: o app rodou com `NEXT_PUBLIC_GA_MEASUREMENT_ID` vazio, então nenhuma requisição foi ao Google. |
| 4 | Webhook antes da volta | 🔒: exige `stripe listen` com conta de teste. |
| 5 | Contagens batendo com o emulador nos dois meses | ✅ Medido. Ver "Evidências". |
| 6 | Cartão em claro/escuro, 390/1440, 3 idiomas, 6 dígitos, alinhamento, esqueleto | ✅ Renderização nos quatro cenários e nos três idiomas. Alinhamento: confirmado o desvio de 8 px. Esqueleto: confirmada a diferença de altura, mas ela só aparece quando o prefetch do servidor falha. Detalhe abaixo. |
| 7 | Leitor de tela no "—" | Parcial. A árvore de acessibilidade do Chrome expõe `term "Conversão"`, `definition` com `StaticText "—"` e, logo depois, `definition` com "Sem cadastro no mês. Em novembro de 2026: 25%". Não há `aria-label` no traço. A leitura em voz (VoiceOver/NVDA) fica 🔒: a pontuação lida depende do leitor e da verbosidade configurada. A frase seguinte explica o vazio de qualquer forma. |

## Status por critério de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Contagens batem com o Firestore nos dois meses | ✅ | e2e contra emulador + contagem direta no emulador |
| Conversão = assinaturas / cadastros, uma casa | ✅ | e2e (40%, 25%, 33,3%) + `billingInsights.test.ts` |
| Zero cadastros mostra "—" e explica | ✅ | e2e + `billingInsightsSection.test.tsx` |
| Mês anterior nos três idiomas | ✅ | e2e (pt-br, en, es) + `billingSummary.test.ts` (virada de ano, bissexto) |
| Resumo restrito ao admin, sem Stripe | ✅ | rota (`paymentsSummaryRoute.test.ts`) |
| Cobrança desligada some com a seção | ✅ | e2e (API sem chaves Stripe: seção ausente, console sem erro) + rota (modo `simple`, sem URL do app) |
| Sem venda, cartão acima do `Empty` | ✅ | componente (`billingInsightsSection.test.tsx`); não reproduzido no e2e |
| Índice ausente degrada para 503 | ✅ | rota |
| `begin_checkout` antes de ir para a Stripe | ✅ unit / 🔒 e2e | `usePaymentsMutations.test.tsx` |
| `purchase` uma vez por sessão | ✅ unit / 🔒 e2e | `useConfirmCheckoutSession.test.tsx` |
| Teste grátis e pendente sem `purchase`, com marcador | ✅ unit / 🔒 e2e | hook (3 casos novos desta rodada) |
| Consentimento recusado | ✅ unit / 🔒 e2e | hook + `analyticsEvents.test.tsx` |
| Personificando, nada sai | ✅ unit / 🔒 e2e | `accountBillingPanel.test.tsx`, `accountPurchasesSection.test.tsx`, rota de confirmação |
| Confirmação só para a dona | ✅ | rota |
| Nenhum dado pessoal nos eventos | ✅ | `checkoutAnalytics.test.ts`, hook, rota |
| Cartão legível nos temas e tamanhos | ✅ | e2e (medidas abaixo) |
| Alinhamento e estabilidade do cartão | ✅ na rodada 2 (❌ de baixa severidade na rodada 1) | e2e, ver "Rodada 2" |

## Evidências e2e

Ambiente: emulador local (projeto `demo-next-boilerplate`), seed padrão (`admin@example.com`, `user@example.com`,
`user2@example.com`, senha publicada no `docs/SETUP.md`, só emulador) mais documentos `qa-funnel-*` gravados direto no
Firestore emulado. A API subiu com `STRIPE_SECRET_KEY=sk_test_qa_placeholder` e `STRIPE_WEBHOOK_SECRET=whsec_qa_placeholder`,
valores falsos que só satisfazem o prefixo para ligar `isBillingEnabled()`. Nenhuma chamada à Stripe foi feita.

Dados semeados para as contagens:

| Coleção | Dezembro/2026 | Novembro/2026 | Fora dos dois meses |
|---------|---------------|---------------|---------------------|
| `user` (`createdAt`) | 3 do seed + `qa-funnel-dec-boundary` (`2026-12-01T00:00:00.000Z`) + `qa-funnel-dec-2` | 4, incluindo `qa-funnel-nov-boundary` (`2026-11-30T23:59:59.999Z`) | `qa-funnel-oct` |
| `subscriptionActivation` (`activatedAt`) | 2 | 1 (`2026-11-30T23:59:59.999Z`) | 1 em `2027-01-01T00:00:00.000Z` |
| `purchase` (`paidAt`) | 1 paga + 1 com `paidAt: null` | 3 | nenhuma |

Contagem direta no emulador (`where` + `count()`): dezembro 5 / 2 / 1, novembro 4 / 1 / 3.

O que o cartão mostrou, em pt-BR: "Conversão em dezembro de 2026", Cadastros **5** (Em novembro de 2026: 4), Novas
assinaturas **2** (1), Compras avulsas **1** (3), Conversão **40%** (Em novembro de 2026: 25%). As bordas de mês caíram do
lado certo e a compra pendente ficou de fora.

Escrita real de cadastro: cadastrei `qa-funnel-signup@example.com` pela tela `/pt-br/sign-up` (foi para
`/pt-br/onboarding`). O admin passou a mostrar Cadastros **6** e Conversão **33,3%**. Isso prova que o caminho real de
criação de perfil grava `createdAt` num formato que a consulta encontra.

Zero cadastros: movi os seis perfis de dezembro para outubro. O cartão mostrou Cadastros **0**, Novas assinaturas **2**,
Conversão `—` e a dica "Sem cadastro no mês. Em novembro de 2026: 25%".

Idiomas (mesmos dados):

- en: "Conversion in December 2026", "Sign-ups", "New subscriptions", "One-off purchases", "Conversion 40%", "In November
  2026: 25%".
- es: "Conversión en diciembre de 2026", "Registros", "Nuevas suscripciones", "Compras únicas", "Conversión 40 %", "En
  noviembre de 2026: 25 %".

Cobrança desligada: reiniciei a API sem as chaves Stripe. A home do admin mostrou só "Atividade" e "Último acesso por
faixa", sem a seção "Cobrança", sem esqueleto preso e sem erro no console.

Medidas de layout:

| Medida | 1440 px | 390 px |
|--------|---------|--------|
| Altura do cartão | 278 px | 479 px (pt-br); 515 px no pior caso em es |
| Colunas da faixa | 4 | 2 × 2 |
| Rolagem horizontal do documento | não (`scrollWidth` 1425 com barra de rolagem) | não (375) |
| Transbordo do cartão | 0 | 0 |
| x do título / x do rótulo "Cadastros" / x da nota | 313 / 305 / 313 | 40 / 32 / 40 |

Contraste do texto secundário (dica, rótulo, descrição e nota usam a mesma cor), medido no browser contra o fundo do
cartão: 7,32:1 no escuro (fundo `rgb(20,22,27)`) e 6,02:1 no claro (fundo branco). Passa AA para 12 px e 14 px.

Pior caso (`break-ui`, em es, 390 px, escuro): como o resumo vem no prefetch do servidor, a interceptação de rede do
browser não alcança a resposta. Troquei o texto direto no DOM renderizado: título "Conversión en septiembre de 2026",
valores "987.654", "123.456", "345.678", "12,5 %" e dicas "En agosto de 2026: 876.543". Nenhum valor transbordou a célula,
o cartão não ganhou rolagem e o título coube numa linha. "Nuevas suscripciones" quebra em duas linhas, o que desce o número
dessa célula cerca de 20 px em relação ao vizinho "Registros".

Prints de apoio em `test/e2e/` (descartados pelo `.gitignore`): `01-card-dark-1440-ptbr.png`,
`02-card-light-1440-ptbr.png`, `03-card-light-390-ptbr.png`, `04-card-dark-390-ptbr.png`,
`05-card-dark-390-es-6digitos.png`, `06-card-zero-cadastros.png`. Nenhum tem dado de pessoa real.

## Achados

1. **Rótulo da faixa 8 px à esquerda do título** (🟢, confirmado). O `CardHeader` usa `px-6` (24 px) e as células do
   `MetricStrip` usam `px-4` (16 px); a nota de rodapé volta a `px-6`. Medido: título e nota em x=313, rótulo em x=305 em
   1440 px; 40 contra 32 em 390 px. Correção sugerida ao `/review`: alinhar o padding da faixa ao do cabeçalho dentro do
   cartão, ou o do cabeçalho e da nota à faixa.
2. **Esqueleto mais baixo que o cartão** (🟢, confirmado com ressalva). O `Skeleton` do cartão tem `h-28` (112 px); o
   cartão real mede 278 px em 1440 e 479 a 515 px em 390. A ressalva: a home faz `prefetchQuery` do resumo no servidor, e a
   página chega hidratada. Num carregamento completo e numa navegação no cliente (de `/pt-br/admin/users` para
   `/pt-br/admin`), um `MutationObserver` não registrou o esqueleto nenhuma vez. O pulo só acontece quando o prefetch falha
   e o cliente busca de novo. Correção sugerida: subir o esqueleto para algo perto de 280 px no desktop, ou aceitar como
   está, já que é caminho degradado.
3. **Números desalinhados quando um rótulo quebra** (P3, sugestão). Em es a 390 px, "Nuevas suscripciones" ocupa duas
   linhas e o valor dessa célula desce em relação ao vizinho. Padrão do `MetricStrip` compartilhado, não do diff.

## Impeccable (`/impeccable audit` do `ConversionFunnelCard`)

O launcher rodou. O projeto não tem `PRODUCT.md`; a skill usou `docs/DESIGN.md` como contrato. O detector
(`impeccable detect --json` em `ConversionFunnelCard.tsx`, `BillingInsightsSection.tsx` e `MetricStrip.tsx`) devolveu lista
vazia.

| Dimensão | Nota | Base |
|----------|------|------|
| Acessibilidade | 3 | `dl`/`dt`/`dd` semânticos, contraste 6,02 e 7,32:1, nada focável no cartão. Ponto aberto: `—` sem alternativa textual (a dica seguinte cobre). |
| Performance | 4 | Sem animação, sem imagem, números com `Intl.NumberFormat`. |
| Tema | 4 | Só tokens (`border-border`, `text-muted-foreground`); claro e escuro medidos. |
| Responsivo | 3 | 2 × 2 em 390 sem rolagem; pior caso de 6 dígitos cabe. Desalinhamento de 8 px e quebra do rótulo em es. |
| Integridade | 4 | Reaproveita `Card` e `MetricStrip`; um acento só; detector limpo. |
| **Total** | **18/20** | Excelente |

P0/P1: nenhum. P2: nenhum. P3: os achados 1, 2 e 3 acima.

Sugestões de design: alinhar o padding interno do cartão (achado 1); considerar `aria-label` ou texto `sr-only` no `—` com
o mesmo texto de `rateEmpty`, se a equipe quiser que o leitor de tela não leia "travessão".

`sloplint` em modo renderizado (`--url http://localhost:3000/pt-br/admin`): "clean, 0 FAIL, 0 REFLEX, 0 WARN", mas o nível
de render não rodou ("no puppeteer-core found"). O contraste e o transbordo foram medidos à parte com o `agent-browser`.

Lentes não aplicadas: `review-animations` e `animation-performance` (o diff não anima); `seo-audit` e `ai-seo` (sem
mudança na `apps/web`); `mobile-native` não achou alvo de toque novo (o cartão não tem controle). As telas da conta
(`AccountBillingPanel`, `AccountPurchasesSection`) mudaram só a condição da confirmação, sem markup novo, e não foram
auditadas visualmente.

## Ambiente do e2e

| Serviço | Porta | Situação |
|---------|-------|----------|
| Firestore emulator órfão de outro checkout | 8080 | Já estava de pé (PID 29249). Não reutilizei e não derrubei. |
| Emuladores desta rodada (auth, Firestore, Storage) | 9098, 8180, 9299 (hub 4410, logging 4510, websocket 9151) | Subi com config temporária; derrubei. |
| `api` | 3002 | Subi (duas vezes: com e sem as chaves placeholder); derrubei. |
| `app` | 3000 | Subi; derrubei. |

Depois do teardown, `lsof` nas portas 3000, 3002, 9098, 8180, 9299, 4410, 4510 e 9151 saiu vazio. A 8080 continua com o
órfão, como estava. O `firebase.json` e o `vitest` config temporários do scratchpad foram apagados, e os scripts de seed
temporários que gravei em `apps/api` também.

Nenhuma conta foi criada em projeto Firebase real. As contas `qa-funnel-*` e `qa-funnel-signup@example.com` existiram só no
emulador e morreram com ele; nada a acrescentar ao `docs/PRE-PRODUCTION.md`. A senha do cadastro de QA foi gerada na hora e
não foi gravada.

## Lacunas

| Lacuna | Origem | Veredito |
|--------|--------|----------|
| Sessão sem compra marcada com medição ligada e não marcada com ela desligada | `review.md` | Fechada: três casos novos no teste do hook. |
| Contagens sem teste de emulador | `handoff.md` | Fora de escopo como teste na suíte, pela decisão do plano. Nesta rodada a consulta real foi exercida contra o emulador no e2e, com bordas de mês e escrita real de cadastro. |
| Chegada do `begin_checkout` com a navegação logo em seguida | `handoff.md`, `review.md` | Continua aberta: só mensurável no DebugView de uma propriedade GA4 real (`PRE-PRODUCTION.md`, item 19). |
| `window.gtag` presente na volta logo após o aceite do banner | `handoff.md` | Continua aberta (🔒): exige id do GA real e checkout. Não carreguei gtag para não mandar tráfego ao Google. |
| Eventos e confirmação ponta a ponta | plano §8, itens 6 a 8 | Continua aberta (🔒): sem chave Stripe de teste local. Roteiro manual em `criterios-aceite.md`. |
| Leitura em voz do `—` | `review.md` | Continua aberta para leitor de tela real; árvore de acessibilidade conferida. |

## Rodada 2

O revisor passou o `CardHeader` e a nota do cartão para `px-4`, trocou o esqueleto para `h-124` (abaixo de `lg`) e
`lg:h-70`, e reservou duas linhas de rótulo na faixa abaixo de `lg` (`max-lg:[&_dt]:min-h-10`). Remedi com o mesmo setup:
emuladores em portas alternativas, seed padrão mais os documentos `qa-funnel-*` da rodada 1, chaves Stripe placeholder só
no ambiente do comando da API, `NEXT_PUBLIC_GA_MEASUREMENT_ID` vazio (sem gtag). Os números do cartão continuaram 5 / 2 /
1 / 40% contra 4 / 1 / 3 / 25%.

### Alinhamento

| Viewport | x do título | x do rótulo da primeira célula | x do texto da nota |
|----------|-------------|-------------------------------|--------------------|
| 1440 px (pt-br, en, es; claro e escuro) | 305 | 305 | 305 |
| 390 px (pt-br, en, es; claro e escuro) | 32 | 32 | 32 |

O desvio de 8 px da rodada 1 sumiu. ✅

### Esqueleto contra cartão

O prefetch do servidor deixa a página chegar com os dados, então forcei o caminho sem dados no próprio browser: pausei o
processo da API com `SIGSTOP`, chamei `resetQueries` na chave `["payments","summary"]` do `QueryClient` da página (achado
pela fibra do React) e medi o esqueleto enquanto a requisição esperava. Depois retomei a API com `SIGCONT` e medi o cartão
que chegou.

| Viewport | Esqueleto do cartão | Cartão real | Diferença |
|----------|---------------------|-------------|-----------|
| 1440 px | 280 px | 278 px (pt-br, en e es) | 2 px |
| 390 px | 496 px | 519 px (pt-br e es), 487 px (en) | 23 px a menos em pt-br/es, 9 px a mais em en |

O pulo caiu de 166 px (desktop) e até 403 px (celular) para no máximo 23 px. ✅

### Números na mesma linha da faixa (390 px)

Com a reserva de duas linhas, todos os rótulos ocupam 40 px abaixo de `lg`. Topo dos números:

| Idioma | Primeira linha ("Cadastros"/"Registros"/"Sign-ups" e vizinho) | Segunda linha |
|--------|----------------------------------------------------------------|---------------|
| es | 1594 e 1594 ("Registros" e "Nuevas suscripciones") | 1743 e 1743 |
| pt-br | 1546 e 1546 | 1695 e 1695 |
| en | 1562 e 1562 | 1695 e 1695 |

Em es os dois números agora começam na mesma y. ✅ Em pt-br e en todos os rótulos cabem numa linha, e a reserva deixa uma
faixa vazia de uns 20 px entre o rótulo e o número em cada célula. Não quebra nada, mas é visível no print e cresce o
cartão de 479 px para 519 px em pt-br. Fica como sugestão P3: a reserva poderia valer só quando algum rótulo quebra, ou o
custo fica aceito como está.

A 1440 px nada mudou: cartão de 278 px nos três idiomas, em claro e escuro, rótulos com 20 px e números alinhados em
y=1183. Contraste do texto secundário no claro continua 6,02:1. Sem rolagem horizontal em nenhum dos tamanhos.

Prints de apoio (descartados pelo `.gitignore`): `r2-390-dark-pt-br.png`, `r2-390-dark-en.png`, `r2-390-dark-es.png`,
`r2-390-light-es.png`, `r2-skeleton-390-pt-br.png`, `r2-skeleton-1440-pt-br.png`.

### Ambiente da rodada 2

Subi de novo os emuladores (9098, 8180, 9299, hub 4410, logging 4510, websocket 9151), a API (3002) e o app (3000). Ao
fim, derrubei os três grupos de processo; `lsof` nessas portas saiu vazio. A 8080 continua com o órfão PID 29249, que não
toquei. O `firebase.json` temporário foi apagado de novo, assim como o script de seed temporário em `apps/api`. Nenhuma
conta fora do emulador.

## Cross-check

- `apps/app` admin: medido. `apps/web`: fora do diff.
- Comum × admin × personificação: guards e personificação cobertos por teste de rota e componente; o cartão só existe no
  admin.
- `subscription` × `simple`: `simple` coberto por teste de rota; e2e mediu a cobrança desligada por falta de chave.
- Claro × escuro, 390 × 1440, pt-br × en × es: medidos.

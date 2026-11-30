# Relatório de QA: período de teste e código promocional no checkout

Rodada autônoma do `/cycle`, 2026-11-29, branch `feat/checkout-trial-promotion-codes`. Nenhum commit, nenhuma
branch criada. Critérios completos em `test/criterios-aceite.md`.

Resultado: 10 critérios ✅, nenhum ❌, 3 🔒 (sandbox da Stripe). Nenhum defeito de produção encontrado.

## Estado do gate anterior

O `STATE.md` ainda marca `review` como `in-progress`, e o plano de commits do `review.md` não foi executado
(nenhum commit da feature sobre `53e2732`). Não é um gate esquecido com commits já feitos: a revisão parou
esperando a aprovação dos commits, que nesta rodada autônoma fica para o usuário. Marquei `test` sem mexer na
linha do `review`.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run test typecheck --filter=api --filter=app --filter=@repo/internationalization --filter=@repo/sdk --filter=web` | `Tasks: 18 successful, 18 total` (cache do turbo, mesmo código que o `/develop` mediu). api 2491, app 1633, web 355, sdk 35, internationalization 67 (inclui paridade pt-br/en/es e `apiErrors`) |
| `pnpm exec vitest run __tests__/paymentsCheckoutRoute.test.ts -t "período de teste\|código promocional"` (api) | `18 passed`, 42 skipped pelo filtro |
| `pnpm exec vitest run __tests__/billingPromotionCodesEnv.test.ts` (api, arquivo novo) | `4 passed` |
| `pnpm test` (raiz, com JDK 21 no `PATH`) | `Tasks: 15 successful, 15 total`, 12 do cache. api 2495 (2491 + 4 novos), `api:test:emulator` 342, app 1633, web 355, e2e 41, pacotes todos verdes |
| `pnpm --filter api typecheck` | saída limpa, com o arquivo novo |
| `pnpm check` | `Checked 1311 files in 616ms. No fixes applied.` |

Não usei `--force`: nada indicava cache sujo, e o arquivo novo invalidou a task da api, que rodou de verdade.

### Teste criado

`apps/api/__tests__/billingPromotionCodesEnv.test.ts`, faixa barata (sem emulador). Carrega o `@/env` real com
`process.env` controlado, como o `entityPlanEnv.test.ts` já faz, e prova que:

- `BILLING_PROMOTION_CODES_ENABLED=""` vira `undefined` no ambiente tipado;
- `isPromotionCodesEnabled()` fica `false` com a variável vazia e com ela ausente;
- fica `true` só com `"true"`.

O repositório de usuário é substituído por um objeto vazio, porque importar `billing.ts` inicializaria o Firebase
Admin com uma chave falsa.

### Decisões de custo de teste

| Módulo tocado | Teste novo? | O que cobre |
|---------------|-------------|-------------|
| `payments/checkout/route.ts`, `billing.ts` (`isTrialEligible`, sessão) | não | `paymentsCheckoutRoute.test.ts` já cobre os 10 cenários do plano com mock de `subscriptions.list` e `checkout.sessions.create`, incluindo a falha em 503 |
| `env.ts` | sim, unitário | a conversão de `""` em `undefined` não tinha teste, porque o teste de rota substitui `@/env` |
| `billing-state.ts` (`trialDaysOf`, `trialEnd`) | não | `billingState.test.ts` cobre os limites 1 e 730 e os valores inválidos |
| `user.mapper.ts` | não | `userMapper.test.ts` cobre `Timestamp` para `Date` e o campo ausente; a ida até o ISO foi medida no e2e |
| `AccountBillingPanel.tsx` | não | `accountBillingPanel.test.tsx` cobre os quatro casos da linha; a renderização real foi medida no e2e |
| compra avulsa | não | `paymentsPurchasesRoute.test.ts` prova que o código promocional não chega lá |

Nenhum teste da faixa cara: o objeto desta feature não é consulta Firestore, regra de segurança nem contrato do
`BaseRepository`. O campo novo passa pelo mesmo `withInstants` de `currentPeriodEnd`.

## Verificar no `/test` (lista do `review.md`)

1. **Linha do card nas três variantes: confirmado.** Snapshot gravado no emulador com `trialEnd` em 13/12/2026 e
   `currentPeriodEnd` em 20/12/2026, para separar as duas datas.
   - `trialing`, sem cancelamento: "Teste grátis até 13 de dezembro de 2026"; en "Free trial until December 13,
     2026"; es "Prueba gratis hasta el 13 de diciembre de 2026".
   - `trialing` com `cancelAtPeriodEnd: true`: "Termina em 20 de dezembro de 2026".
   - `trialing` sem `trialEnd`: "Renova em 20 de dezembro de 2026".
   - Caso extra, `active` com `trialEnd` antigo: "Renova em 20 de dezembro de 2026", badge "Ativa".
   - Espanhol a 390 px, em light e dark: a linha ocupa 310 px de largura e 20 px de altura, ou seja, uma linha só.
     A página não tem overflow horizontal.
2. **`trialEnd` chega ISO: confirmado.** `GET /account` com o token do emulador devolveu
   `"trialEnd": "2026-12-13T15:00:00.000Z"` ao lado de `"currentPeriodEnd": "2026-12-20T15:00:00.000Z"`, a partir
   de `Timestamp` gravado pelo Admin SDK.
3. **Caminho sem Stripe: confirmado.** Com `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` vazias,
   `GET /payments/plans` respondeu `200 {"enabled":false,"plans":[]}`, `POST /payments/checkout` respondeu
   `503 {"error":{"code":"PAYMENTS_NOT_CONFIGURED"}}`, e a aba mostrou "Cobrança em breve" / "Planos, assinatura e
   faturas aparecerão aqui quando a cobrança for ativada.", sem o card, mesmo com a assinatura `trialing`
   gravada. Sem token, o checkout respondeu `401 AUTH_INVALID_TOKEN`.
4. **Blocos de elegibilidade e código promocional: confirmado.** 18 testes passam nos dois blocos.
5. **Sandbox: 🔒 não verificável.** Sem credencial da Stripe nesta rodada. F3, F4, F5, o teto de 730 e o
   comportamento de Boleto e Pix seguem no roteiro manual de `criterios-aceite.md`.

## Evidências e2e

Para o card renderizar, a API precisa de cobrança ligada. Subi a API com chaves Stripe falsas
(`sk_test_` inválida): o catálogo responde `503 PAYMENTS_PROVIDER_UNAVAILABLE`, e a aba mostra o card com o nome
"Plano contratado" (o rótulo de plano desconhecido) e o preço do snapshot. É o caminho que o componente já prevê
para catálogo indisponível, e não interfere na linha medida.

| Tela | O que vi |
|------|----------|
| pt-br, light, 1280 px | Badge "Em teste" (texto `lab(41 -35 18)` sobre fundo verde a 10%), preço "R$ 49,90 / mês", linha "Teste grátis até 13 de dezembro de 2026" em `lab(41.9 …)` sobre branco, a mesma cor do subtítulo da aba |
| pt-br, dark | Linha em `lab(67.5 …)` sobre o card `lab(7.2 …)`, cor idêntica à do subtítulo; badge `lab(71.6 -42 19)` |
| en, dark | "Free trial until December 13, 2026", badge "Trial", preço "R$49.90 / month" |
| es, dark e light a 390 px | "Prueba gratis hasta el 13 de diciembre de 2026" numa linha; badge "En prueba"; seletor de seção vira um select "Facturación" |
| variantes | "Termina em 20 de dezembro de 2026" e "Renova em 20 de dezembro de 2026", como descrito acima |
| sem Stripe | placeholder "Cobrança em breve", sem card |

Gate do `DESIGN.md`, só para o card "Plano atual": o elemento que vence a tela é o preço (`text-2xl` semibold); a
linha nova é texto secundário em `muted-foreground` e não compete com ele. A mudança não acrescenta nada
clicável, então foco, press e hover são os do botão "Gerenciar assinatura", que não mudou. Nenhuma animação
nova, nada a conferir em `prefers-reduced-motion`. Estados vazio, carregando e erro são os da aba, sem mudança.

Observação fora do escopo: em espanhol o preço sai "49,90 BRL / mes", com o código da moeda em vez do símbolo.
É o formato do `Intl` para BRL em `es`, anterior a esta feature.

Screenshots em `test/e2e/` (`01-trial-ptbr-dark.png` a `07-no-stripe-placeholder-ptbr-light.png`). O
`.gitignore` descarta a pasta; a prova é o texto acima.

## Ambiente do e2e

As portas 3000 e 3002 estavam ocupadas por servidores de outro checkout (`agent-board/zander`), que não roda o
código desta branch. Não reutilizei nem derrubei esses processos. Subi a pilha em portas próprias, com o ambiente
montado a partir dos `.env.example`, como o `apps/e2e/support/stackEnv.ts` faz:

- emuladores (`pnpm emulators`, JDK 21 via `JAVA_HOME`): auth 9099, Firestore 8080, Storage 9199, UI 4001;
- API em 3102 (`next dev -p 3102`), primeiro com chaves Stripe falsas, depois reiniciada com as chaves vazias;
- app em 3100, com `NEXT_PUBLIC_API_URL=http://localhost:3102`.

Derrubei tudo por PID (os servidores `next-server` filhos e o processo do `firebase-tools` com SIGINT, que leva
o Java junto). No fim, 3100, 3101, 3102, 8080, 9099, 9199, 4001, 4400, 4500 e 9151 estavam sem ninguém
escutando. A sessão `qa-trial` do `agent-browser` foi fechada. O script de seed e o gerador de ambiente ficaram
fora do repositório, numa pasta temporária da sessão.

## Dados de QA

- `qa-trial@example.com`, conta só no emulador, com o perfil e o snapshot de assinatura gravados pelo script de
  seed. Sumiu com o processo do emulador; não há nada a limpar em projeto real.
- Nenhuma conta criada em projeto Firebase real e nenhuma chamada à Stripe com chave válida.

## Lacunas

| Lacuna herdada | Veredito |
|----------------|----------|
| `""` virando `undefined` em `env.ts` para a variável nova | fechada aqui, com `billingPromotionCodesEnv.test.ts` |
| Comportamento real da Stripe com `trial_period_days` e `allow_promotion_codes` (F3, F4, F5, teto de 730, Boleto e Pix) | continua aberta, depende da sandbox |
| Fatura de valor 0 contada como contratação no resumo do admin | fora de escopo; o webhook não mudou e o `PAYMENTS.md` documenta o efeito |
| Serialização do `trialEnd` até a aba sem teste ponta a ponta (handoff) | fechada aqui pela medição do `GET /account` e da aba |

## Estado de dev alterado

Nenhum. Tudo rodou contra o emulador do projeto demo. Os únicos arquivos novos no working tree são o teste
`apps/api/__tests__/billingPromotionCodesEnv.test.ts` e os artefatos em `docs/features/checkout-trial-promotion-codes/test/`.

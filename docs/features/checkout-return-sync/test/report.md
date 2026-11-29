# Relatório de QA: confirmar a assinatura na volta do checkout

Rodada autônoma do `/cycle`, 2026-11-29. Branch `feat/checkout-return-sync` (não protegida). Nada
commitado nesta etapa.

**Veredito: `test = done`.** A primeira rodada achou um defeito de produção: em parte dos carregamentos, o
`POST /payments/checkout/confirm` saía sem o header `Authorization`, recebia `401 AUTH_INVALID_TOKEN` e não
era repetido. O `/review` corrigiu (`useConfirmCheckoutSession` passou a esperar `sdkAuthorized`) e o
reteste (seção "Reteste depois da correção") mediu 46 carregamentos: 28 chamadas de confirmação, todas
com o token, nenhuma 401, e 0 chamadas nos 18 em que não devia haver nenhuma. Nenhum ❌
restante; o que depende da Stripe continua 🔒.

Não há chaves da Stripe nesta máquina (nenhum `.env` em `apps/api` nem em `apps/app`, só os
`.env.example`) e a `stripe` CLI não está instalada. Por isso F1 a F3 e tudo que depende de sessão real
ficam 🔒.

## Defeito de produção (corrigido)

Registro da primeira rodada. A correção e o reteste estão na seção seguinte.

**A confirmação disparava antes de o SDK ter o token e o id fica marcado como já confirmado.**

- Onde: `account/(hooks)/useConfirmCheckoutSession.tsx` e quem liga o hook (`useCheckoutReturn` em
  `AccountBillingPanel.tsx` e `AccountPurchasesSection.tsx`).
- Causa: a página `/account` faz prefetch de `queryKeys.account.me()` no servidor e hidrata o cache. No
  primeiro render do cliente, `account` já existe, então `accountLoaded` é verdadeiro e o hook dispara a
  mutation no efeito. O bearer só chega depois, de forma assíncrona: o `AuthRequestPanelProvider` aplica
  os headers `x-*` na hora, mas o `Authorization` depende do `accessToken` do `useAuth()`, e
  `sdkAuthorized` existe para avisar quando é seguro chamar a API. As queries usam `useAuthorizedQuery`,
  que espera `sdkAuthorized`; a mutation da confirmação não espera. Como o `useRef` grava o id antes do
  envio, a chamada recusada nunca é refeita naquele carregamento.
- Medido: 11 carregamentos de `/pt-br/account?tab=billing&checkout=success&session_id=cs_…` com a conta de
  QA. Em 3 deles o `POST` voltou 401. Inspecionei os headers de um desses 3 no browser: `x-user-id`,
  `x-request-user-id`, `x-role` e `x-user-timezone` presentes, `Authorization` ausente, corpo
  `{"error":{"code":"AUTH_INVALID_TOKEN"}}`. Nos outros 8, o `POST` saiu autenticado (503 no modo
  degradado). Os `GET /account` do cliente vieram todos depois do `POST` e com 200.
- Efeito: a volta da Stripe é sempre um carregamento completo de página, o mesmo caminho medido. Quando a
  corrida acontece, a feature não faz nada e o plano volta a depender do webhook, que é o problema que a
  spec resolve. Não aparece erro para a pessoa (sem toast, sem redirecionamento), então o defeito passa
  despercebido.
- Repro: emulador + seed, `pnpm --filter api dev` e `pnpm --filter app dev` sem `.env` local, entrar com
  uma conta comum e recarregar a URL acima algumas vezes com o network aberto. Procurar `POST
  /payments/checkout/confirm` com 401.
- Correção sugerida: incluir `sdkAuthorized` (`usePanelState((state) => state.sdkAuthorized)`) na condição
  de `enabled`, de preferência dentro do próprio `useConfirmCheckoutSession`, para que as duas telas
  herdem. Teste sugerido no `useConfirmCheckoutSession.test.tsx` ou no `accountBillingPanel.test.tsx`:
  com a conta hidratada e `sdkAuthorized` falso, a ação não é chamada; quando vira verdadeiro, é chamada
  uma vez.

Não corrigi: é código de produção e voltou para o `/review`.

## Reteste depois da correção

O `/review` mudou `useConfirmCheckoutSession.tsx`: o hook lê `usePanelState((state) => state.sdkAuthorized)`
e o efeito só dispara com `enabled && sdkAuthorized && sessionId`, o mesmo padrão do `useAuthorizedQuery`. O
`AuthRequestPanelProvider` aplica o `Authorization` no `apiClient` antes de ligar `sdkAuthorized`, então a
primeira chamada que o hook libera já sai com o token.

Ambiente novo (emulador zerado, seed, conta de QA recriada pelo cadastro). Para cada carregamento, li no
browser a lista de `POST /payments/checkout/confirm` e, de cada um, o status, a presença do header
`Authorization` e o corpo da resposta.

| Cenário | Cargas | Resultado |
|---------|--------|-----------|
| Aba, `?tab=billing&checkout=success&session_id=cs_…`, modo degradado | 12 | 12 × exatamente 1 `POST`, todos com `Authorization`, todos `503 PAYMENTS_NOT_CONFIGURED`. 0 com 401 |
| Aba com catálogo simulado ligado, mesma URL | 4 | 4 × 1 `POST` autenticado, 503. A aba mostra "Confirmando o pagamento. A assinatura aparece aqui em instantes." e o botão "Assinar" desabilitado. 0 toasts |
| Compras, `?tab=billing&purchase=success&session_id=cs_…`, catálogo e produto avulso simulados, compra fora da lista | 12 | 12 × exatamente 1 `POST` autenticado, 503. 0 com 401 |
| Compras, mesma URL, compra já na lista (`id` igual ao `session_id`) | 4 | 0 `POST` |
| Compras em modo degradado (seção não monta) | 3 | 0 `POST` |
| Regressão: assinatura `active` gravada no perfil, recarga com `checkout=success` | 5 | 0 `POST` |
| Regressão: admin personificando a conta de QA, `checkout=success` | 4 | 0 `POST` |
| Regressão: admin personificando, `purchase=success` (degradado, seção não monta) | 2 | 0 `POST` |

Como simulei o catálogo: sem chaves da Stripe, a seção de compras não monta, e o `network route` do
`agent-browser` não intercepta essas chamadas. Registrei um init script no browser que responde, sem rede,
aos `GET /payments/plans` e `GET /payments/products` com um plano e um produto de QA, e ao
`GET /payments/purchases` com a compra só quando o `session_id` começa com `cs_owned`. O `POST` de
confirmação e os outros `GET` foram à API real. A lista de compras continua passando pelo
`useAuthorizedQuery` com o tempo real de render; o que a simulação encurta é só a latência da resposta.

Sobre a dúvida do `/review` no item 12 (se a lista entra como carregando no mesmo render em que o token
chega): nas 4 cargas com a compra já gravada não houve `POST`, e nas 12 com a compra ausente houve
exatamente um. Se a lista não entrasse como carregando naquele render, o caso "compra já gravada" teria
disparado ao menos uma chamada.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run test typecheck --filter=api --filter=app --filter=@repo/sdk --filter=@repo/internationalization` | 16 tasks `successful` (14 do cache). `app`: 178 arquivos, 1628 testes |
| `pnpm turbo run test --filter=api --filter=@repo/sdk --filter=@repo/internationalization` | `api` 162 arquivos / 2452 testes; `@repo/sdk` 6 / 35; `@repo/internationalization` 7 / 67 (paridade incluída). Tudo do cache, que vale porque o `/review` não mexeu na `api` |
| `npx vitest run __tests__/paymentsCheckoutConfirmRoute.test.ts` (api, depois dos 2 casos novos) | 29 testes passando (eram 27) |
| `npx biome check apps/api/__tests__/paymentsCheckoutConfirmRoute.test.ts` | sem erro |
| `pnpm turbo run typecheck --filter=api` (depois da edição) | 1 task `successful` |
| `pnpm test` (raiz, com JDK 21 para o `test:emulator`) | `EXIT=0`, 15 tasks `successful`, 11 do cache. `api` 2454, `app` 1628, `web` 355, `api:test:emulator` 15 arquivos / 342 testes, pacotes todos verdes |
| Reteste: `pnpm turbo run test typecheck --filter=app` (depois da correção) | `app` 178 arquivos, 1629 testes (1 a mais, o do `sdkAuthorized`); typecheck do cache |
| Reteste: `pnpm test` (raiz, JDK 21) | `EXIT=0`, 15 tasks `successful`, 14 do cache. `api` 2454, `app` 1629, `web` 355, `api:test:emulator` 342 |

Não usei `--force`. O `secondFactorChallenge.test.tsx` passou nas duas rodadas da `app`, e não houve
`Timeout starting forks runner`.

### Testes criados

Dois casos em `apps/api/__tests__/paymentsCheckoutConfirmRoute.test.ts`, no nível de rota com guard real e
repositório mockado:

- `recusa quem não apresenta credencial antes de chamar a Stripe`: o plano listava o 401 em §6, mas a
  suíte não tinha o caso.
- `sessão inexistente e sessão de outra pessoa devolvem o mesmo corpo`: os testes existentes comparavam só
  status e `error.code`; este compara o corpo inteiro, que é o que garante que a resposta não revela se o id
  existe.

### Decisões de custo de teste

- Nenhum teste da faixa cara criado. A corrida webhook × confirmação depende da serialização de transação
  do Firestore, que o repo já assume para `applySubscriptionState`; o que a feature mudou foi qual valor a
  transação devolve, e `userRepositoryBilling.test.ts` e `billingSync.test.ts` provam isso. Um teste de
  emulador provaria o Firestore, não a feature.
- `billing-sync.ts`, `user.repository.ts`, webhook e `billing.ts`: a cobertura existente (`billingSync`,
  `userRepositoryBilling`, `paymentsWebhookRoute`, `paymentsCheckoutRoute`) cobre cada critério de API.
  Não acrescentei nada.
- Hook e componentes da `app`: `useConfirmCheckoutSession.test.tsx`, `accountBillingPanel.test.tsx` e
  `accountPurchasesSection.test.tsx` cobrem chamada única, StrictMode, personificação e assinatura viva.
  Nenhum deles cobre o token ausente, porque o mock do `apiClient` ignora headers; daí o teste sugerido
  junto da correção.

## Critérios de aceite com status

| # | Critério | Status | Meio |
|---|----------|--------|------|
| 1 | Volta do checkout leva o id da sessão | ✅ | rota (`paymentsCheckoutRoute.test.ts`, asserções de `success_url` e `cancel_url`) |
| 2 | Confirmação grava a assinatura sem webhook | ✅ por mock / 🔒 contra a Stripe | unit (`billingSync.test.ts`) |
| 3 | Não sobrescreve o que o webhook gravou | ✅ por mock | unit (`billingSync`, `userRepositoryBilling`) |
| 4 | Uma ativação na trilha com webhook e confirmação juntos | ✅ por mock / 🔒 serialização real | unit (`previous` lido na transação) |
| 5 | Webhook sem mudança de comportamento | ✅ | rota (`paymentsWebhookRoute.test.ts` verde) |
| 6 | Sessão de outra pessoa recusada sem revelar existência | ✅ por teste / 🔒 contra a API de pé | rota (caso novo compara o corpo). Ao vivo, o 503 do modo degradado vem antes da checagem de dono |
| 7 | Corpo inválido não chega à Stripe | ✅ | rota (`it.each` dos limites, 255 aceito, não-JSON 400) |
| 8 | Sessão aberta ou expirada não grava | ✅ | rota |
| 9 | Pagamento em processamento continua pendente | ✅ por mock / 🔒 card na UI | unit |
| 10 | Compra avulsa confirmada na volta | ✅ lado do app e mock / 🔒 gravação contra a Stripe | unit + componente; browser com catálogo simulado: chama 1 vez com a compra ausente, 0 com a compra presente |
| 11 | Autorização na borda | ✅ | `curl` contra a API local: sem token 401 `AUTH_INVALID_TOKEN`; admin sem personificar 403 `COMMON_PANEL_FORBIDDEN`; admin personificando 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` |
| 12 | Modo degradado responde por código | ✅ | `curl` 503 `PAYMENTS_NOT_CONFIGURED` (corpo válido e inválido); browser: placeholder, um `POST`, zero toasts; rota para os outros 503 |
| 13 | Personificação não confirma | ✅ | browser: 0 `POST` em 3 + 4 cargas com `checkout=` e 1 + 2 com `purchase=` (as duas rodadas), admin personificando a conta de QA |
| 14 | Uma chamada autenticada por volta, falha silenciosa | ✅ (era ❌) | browser, depois da correção: aba 16 cargas e compras 12 cargas, sempre 1 `POST` com `Authorization`, 0 com 401, 0 toasts; compra já gravada 0 `POST` em 4; plano ativo 0 em 5. Antes da correção: 3 de 11 sem token |
| 15 | Desenvolvimento sem `stripe listen` libera o plano | 🔒 | sem chaves de sandbox nem `stripe` CLI |
| 16 | Interface igual nos temas e idiomas | ✅ placeholder / 🔒 estado "confirmado" | browser: placeholder em pt-br, en, es, dark e mobile; o estado pós-F1 exige sandbox |

## Verificar no `/test` (lista do `review.md`)

1. **Corrida webhook × confirmação.** 🔒 não verificável: exige sandbox e `stripe listen`. A regra está
   provada por mock.
2. **Sem listener, plano ativo na primeira leitura.** 🔒 sem sandbox. O defeito acima faria este item falhar
   em parte das voltas mesmo com sandbox.
3. **Compra avulsa sem listener.** 🔒 sem sandbox.
4. **Recarregar com assinatura já ativa.** Confirmado. Gravei uma assinatura `active` no perfil da conta de
   QA direto no emulador e recarreguei a URL com `session_id` 5 vezes: 0 `POST` de confirmação. Depois
   removi a assinatura.
5. **Uma chamada por volta em dev com StrictMode.** Confirmado: exatamente um `POST` por carregamento em
   11 cargas na primeira rodada e em 28 no reteste, com `next dev`. A autenticação dessa chamada caiu na
   primeira rodada e passou no reteste (critério 14).
6. **Dono da sessão (F4).** 🔒 ao vivo: sem Stripe, a rota responde 503 antes de pedir a sessão, então não
   dá para chegar ao 404 com `curl`. Coberto em rota, agora com o corpo comparado inteiro.
7. **Personificação (F5).** Confirmado nas duas metades: nenhum `POST` no browser e 403
   `AUTH_REQUEST_IMPERSONATION_READ_ONLY` no `curl` com os headers de personificação.
8. **Modo degradado.** Confirmado: aba com "Cobrança em breve" / "Planos, assinatura e faturas aparecerão
   aqui quando a cobrança for ativada.", um `POST` por carga, nenhum toast (`[data-sonner-toast]` = 0),
   nenhum 500. `GET /payments/plans` devolve `{"enabled":false,"plans":[]}`. No reteste, os 12 `POST` da
   aba voltaram 503 autenticados.
9. **Formato real da sessão.** 🔒 sem sandbox.
10. **Temas, viewport e idiomas depois do F1.** 🔒 para o estado "confirmado". O que existe sem sandbox
    (placeholder) renderiza nos 3 idiomas, em dark e em 390 px sem rolagem horizontal.

## Lacunas herdadas

- **Serialização das transações do Firestore entre webhook e confirmação:** continua aberta, de propósito.
  O objeto do teste seria o Firestore; a parte da feature (aviso e trilha saindo do `previous` da
  transação) está coberta por unit. Fechar de verdade exige o F2 com sandbox.
- **Formato real da sessão com `expand: ["subscription"]`:** continua aberta. Só fecha com sandbox (item 9).
- **Aba com a conta carregando:** o `/review` fechou com teste. O caso vizinho (conta hidratada, token
  ainda não) virou o defeito acima, que o `/review` fechou com teste e o reteste fechou no browser.

## Evidências e2e

Screenshots em `docs/features/checkout-return-sync/test/e2e/` (descartados pelo `.gitignore`):
`01-degradado-pt-br.png`, `02-degradado-en.png`, `02-degradado-es.png`, `03-degradado-dark.png`,
`04-degradado-dark-mobile.png`, `05-personificando.png`, `07-aguardando-catalogo-simulado.png`. O texto abaixo é o que vale.

- pt-br: título da aba "Cobrança", subtítulo "Escolha um plano ou gerencie a sua assinatura.", card
  "Cobrança em breve".
- en: "Billing", "Pick a plan or manage your subscription.". es: "Facturación", "Elige un plan o gestiona tu
  suscripción.", card "Facturación próximamente" / "Planes, suscripción y facturas aparecerán aquí cuando
  se active la facturación.".
- Dark: classe `dark` no `<html>`, fundo quase preto, card legível. Mobile 390 × 844: `scrollWidth` 390, as
  abas viram um seletor "Cobrança", card centralizado.
- `?purchase=success&session_id=cs_purchase1` no modo degradado: 0 `POST`, porque a seção de compras não
  monta sem cobrança.
- Pergunta 5 do gate de design: o card "Cobrança em breve" é o que vence a tela. A feature não traz
  componente nem copy novos; o placeholder não tem elemento interativo próprio.
- Primeira rodada: o `network route` não interceptou o catálogo. No reteste, com o init script, a aba
  mostrou o estado "aguardando" (texto acima). O estado "confirmado" depende de a confirmação gravar, o que
  exige sandbox, e segue 🔒.

## Ambiente do e2e

- Portas 3000, 3001, 3002, 3003, 9099, 8080 e 4001 livres no início; nada reutilizado do usuário.
- Subi `pnpm emulators` (com `JAVA_HOME` do `openjdk@21`), rodei o seed, e subi `pnpm dev` da `api` e da
  `app` com as variáveis do `.env.example` de cada uma (sem chave da Stripe, o que dá o modo degradado).
- No fim, matei os três PIDs que guardei (e os filhos). 3000, 3002, 9099, 8080, 4001, 9199 e 9150
  conferidas vazias com `lsof`. Sessões do `agent-browser` fechadas.
- Reteste: portas livres de novo no início; subi o mesmo conjunto (emulador, seed, `api`, `app`), guardei os
  PIDs, matei os três no fim e conferi as mesmas portas vazias. Três sessões do `agent-browser` (conta de
  QA, conta de QA com catálogo simulado, admin), todas fechadas.

## Dados de QA

- Tudo no emulador (projeto `demo-next-boilerplate`), que some quando o processo morre. Nenhuma conta em
  projeto real e nada para o `docs/PRE-PRODUCTION.md`.
- Conta criada pela tela de cadastro: `qa-checkout-return-sync@example.com` (nome "QA Checkout"). A senha
  só existiu no emulador e não está gravada em lugar nenhum.
- Também usei as contas do seed (`user@example.com`, `admin@example.com`, senha documentada em
  `docs/SETUP.md`).
- A assinatura `active` gravada no perfil da conta de QA para o item 4 foi removida depois, nas duas
  rodadas. No reteste o emulador foi zerado e a conta de QA recriada pelo cadastro.

## Pendências

- F1 a F3, itens 1, 2, 3, 9 e 10 da lista: precisam de chaves de teste da Stripe no `.env` da API e da
  `stripe` CLI. Ao rodar o roteiro manual de `test/criterios-aceite.md`, conferir no network que o `POST`
  sai com `Authorization`.

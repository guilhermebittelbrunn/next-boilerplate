# Relatório de QA: impedir que o preview use a produção, e vice-versa

Data: 2026-12-30. Branch: `feat/environment-mismatch-guard`.

**Resultado: aprovado.** Nenhum defeito de código. Os 9 itens do review foram confirmados no app rodando. Uma previsão
do plano caiu (o `next dev` recusado encerra, em vez de responder 500), como o handoff já avisava.

## Testes executados

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test //#test:scripts --continue` | 36 de 36 tarefas (32 do cache na última passada) |
| `pnpm --filter api test` | 247 arquivos, 3544 testes, todos verdes |
| `app` | 264 arquivos, 2266 testes |
| `web` | 65 arquivos, 592 testes |
| `@repo/payments` | 4 arquivos, 30 testes |
| `@repo/internationalization` (paridade) | 13 arquivos, 108 testes |
| `//#test:scripts` | 205 testes |
| `env-doctor` · `vercel-provision` | 48 e 46 testes |
| `pnpm --filter api typecheck` | sem erro |
| `pnpm check` | 1966 arquivos, sem erro |

A suíte da `api` também passou inteira (3543 testes, antes do último caso novo) com `VERCEL_ENV=production`, chave de
teste, exceção ligada e projeto de produção exportados no terminal. É o cenário do build da Vercel de um fork, e o
isolamento em `vitest.config.mts` segurou.

`pnpm test` (com `test:emulator`) não rodou: a porta 8080 estava com o emulador de outro processo. Há JDK 21 na
máquina. A feature não muda consulta, regra nem índice.

Na primeira rodada completa, `apps/web/__tests__/headerSession.test.tsx` falhou em 2 casos com a máquina sobrecarregada
(carga média acima de 100). Passou sozinho (11 de 11) e na rodada seguinte. O diff não toca a `web`, e o handoff já
registrava a mesma instabilidade.

O diff não muda i18n nem `error.code`.

### Testes criados

| Arquivo | Casos | O que prova |
|---|---|---|
| `apps/api/__tests__/paymentsTestKeyInProduction.test.ts` | +5 | O resumo do admin continua ligado com a venda parada; com a exceção, as quatro rotas de escrita passam da conferência de venda |
| `apps/api/__tests__/deploymentEnvironment.test.ts` | +1 | A exceção não libera chave real em preview |

Troquei `isBillingEnabled` por `isSellingEnabled` em `payments/summary` para conferir o caso novo: ele falhou. O arquivo
foi restaurado.

### Decisões de custo de teste

Todos os casos novos são de unidade ou rota com mock. Nenhum precisa de emulador. Subida, webhook, telas e as demais
rotas tocadas já tinham cobertura em `instrumentation.test.ts`, `paymentsWebhookRoute.test.ts`, `keyMode.test.ts` e
nos testes de `vercel-provision`. A passada no app rodando é a evidência de ponta a ponta e não virou teste.

## Verificar no `/test`

| # | Item | Veredito | O que foi medido |
|---|---|---|---|
| 1 | Pago continua fechado e nada é vendido | Confirmado | Um erro `[payments]`; catálogo, planos e produtos com `enabled: false`; quatro escritas com 503 `PAYMENTS_NOT_CONFIGURED`; `POST /entities` sem assinatura com 403 `PLAN_SUBSCRIPTION_REQUIRED`; zero chamadas à Stripe |
| 2 | Evento de teste não grava | Confirmado | 200 `ignored` duas vezes, sem `paymentEvent` e perfil igual; com a exceção, o mesmo `event.id` gravou o recurso e o reenvio veio `duplicate` |
| 3 | Preview com chave real | Confirmado | Build com código 0; start com código 1, linha `[boot]` com a variável, chave ausente do log |
| 4 | `next dev` recusado encerra | Confirmado | Código 1 em cerca de 4 s, porta sem escuta. O critério do plano que falava em 500 caiu. `vercel dev` não foi medido |
| 5 | Projeto Firebase declarado | Confirmado | Igual (também com espaço e maiúsculas): código 1. Diferente ou vazio: sobe |
| 6 | Convite leva a "Cobrança em breve" | Confirmado | 12 combinações de idioma, tema e largura |
| 7 | Quem já assina usa o recurso | Confirmado | Com `status = active` e o recurso em `entitlements`: 201 na API e formulário aberto na tela; aba sem o plano |
| 8 | Só a chave secreta de teste | Confirmado | Saem `billing is DISABLED` e `selling is DISABLED`; a segunda não diz que o pago está fechado |
| 9 | Sem `VERCEL_ENV` | Confirmado | Três combinações no `next dev`, linhas idênticas com o `instrumentation.ts` da branch e o de `origin/main` |

Itens do handoff: todos cobertos pela tabela. Deploy real na Vercel e evento da sandbox da Stripe seguem 🔒.

## Critérios de aceite

| Critério | Status | Meio |
|---|---|---|
| Preview com chave real não sobe | ✅ | app rodando, unidade |
| Desenvolvimento recusa a mesma chave | ✅ | app rodando, unidade |
| Preview com o Firebase de produção não sobe | ✅ | app rodando, unidade |
| Duas causas aparecem juntas | ✅ | app rodando, unidade |
| O build não quebra | ✅ | `next build` |
| Chave de teste em produção sobe sem vender | ✅ | app rodando, rota |
| O pago continua fechado | ✅ | app rodando; recusa por limite só em unidade |
| Convite leva a "Cobrança em breve" | ✅ | tela |
| Quem já assinava mantém o acesso | ✅ | app rodando, tela |
| Evento de teste não libera nada | ✅ | app rodando, rota |
| A exceção volta a vender e avisa | ✅ | app rodando, tela, rota |
| Exclusão de conta não trava | ✅ | app rodando |
| Sem `VERCEL_ENV`, nada muda | ✅ | app rodando; `pnpm e2e` não rodou |
| Variáveis nas listas do repositório | ✅ | `test:scripts`, leitura |
| Deploy real na Vercel | 🔒 | depende de infra do fork |

## O que foi observado na tela

Conta comum do seed do emulador, API em produção com chave de teste.

- Nova entidade: cartão "Disponível para assinantes", "Assine um plano para usar este recurso." e botão "Ver planos"
  (en: "Available to subscribers" e "View plans"; es: "Disponible para suscriptores" e "Ver planes"). O botão é o
  elemento que vence a tela.
- Aba Cobrança: "Cobrança em breve" (en: "Billing coming soon"; es: "Facturación próximamente"), sem botão de checkout
  nem de portal. O título do aviso é o elemento que vence.
- Tema escuro aplicado nas 6 combinações escuras. Em 390 px a largura de rolagem foi 390, sem estouro.
- Com a exceção ligada, a aba lista "Plano QA", "R$ 29,00 / mês" e o botão "Assinar".
- Com assinatura, Nova entidade abre o formulário completo.

Os prints ficam em `test/e2e/`, ignorado pelo git. Doze foram enviados ao board: convite (claro e escuro, desktop e
celular), aba com venda parada (claro e escuro no desktop, en claro e es escuro no celular), assinante (claro e
escuro) e aba com a exceção (claro e escuro).

### Sugestões de design

P3, sem bloquear: com a venda parada, o convite ainda diz "Assine um plano" e leva a uma aba onde não há o que
assinar. A spec aceita esse caminho.

### Não percorrido

- `/impeccable audit` e as outras lentes de design: pulados, porque o diff não toca tela.
- Foco por teclado, press, hover e `prefers-reduced-motion`: nenhuma tela mudou.
- Landing (`apps/web`), home do admin, personificação e modo `simple`: não foram abertos. O catálogo que a landing lê
  respondeu `enabled: false`, e o resumo do admin tem o caso novo.

## Lacunas

| Lacuna herdada | Veredito |
|---|---|
| Exclusão de conta no estado bloqueado | Fechada no app rodando (200 e 204). Sem teste novo: o código não mudou |
| Convite de plano na tela | Fechada pela passada na tela. Teste automatizado fora de escopo: nenhuma tela mudou |
| Exceção ligada: as rotas voltam a vender | Fechada: medida no app e com 4 casos novos |
| Resumo do admin no estado bloqueado | Fechada com 1 caso novo |
| Deploy real na Vercel, sandbox da Stripe, `vercel dev` | Abertas: precisam de infra fora deste ambiente |

## Ambiente

Subi, em portas próprias: emuladores de Auth (19599), Firestore (18580) e Storage (19699) com projeto `demo-emg-qa`;
API com `next start` (3602 e 3610) e `next dev` (3611); `app` com `next dev` (3600); uma Stripe de mentira (12111); uma
sessão própria do `agent-browser`. A Stripe de mentira recebia as chamadas do `next start` e registrava cada uma, o que
permitiu contar zero chamadas no estado bloqueado.

Derrubei tudo o que subi e conferi as portas livres. Não mexi nas portas 3002 e 8080, que eram de outros processos.
Havia também um emulador de Storage alheio (4001 e 9199) no começo; ele já não estava no ar no fim, sem eu ter enviado
sinal a ele. Não reutilizei nada.

Duas coisas fora do roteiro:

- Nas duas medições do item 9 com chave real inventada, o `next dev` rodou sem a Stripe de mentira, e uma chamada de
  cada foi até `api.stripe.com` com a chave falsa, que a recusou.
- Para comparar os logs do item 9, troquei por alguns minutos o `apps/api/instrumentation.ts` pela versão de
  `origin/main` e depois restaurei a da branch.

Estado de dev alterado: nenhum. Os dados ficaram só no emulador, já encerrado, e nenhum `.env` foi criado ou editado.
Ficaram os diretórios `.next` da `api` e da `app` neste worktree; o da `api` foi gerado com valores falsos.

## Pendências de infra (do fork)

- Habilitar as variáveis de sistema da Vercel no projeto da `api`.
- Declarar `FIREBASE_PRODUCTION_PROJECT_ID` no ambiente de Preview.
- Usar chave real em Production e de teste na Preview, cada uma com o próprio segredo de webhook.
- Deixar `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED` vazia em Production, salvo demonstração.
- Provar num deploy real de Preview que a função cai com a mensagem no log.

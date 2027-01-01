# Revisão: contas de exemplo com assinatura, créditos e equipe

Veredito: aprovado, com uma correção de segurança na documentação. Nada precisa ser reimplementado. A revisão leu o diff
`origin/main...HEAD` e rodou só os gates estáticos; nenhum app, teste ou navegador foi executado.

## Branch

`feat/emulator-seed-scenarios`, reutilizada, criada pelo board a partir de `main`. O nome passa no regex do padrão.

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `docs/SETUP.md:593-596` e `apps/e2e/support/stackEnv.ts:40-41` | O texto dizia que as duas chaves fictícias "não assinam nenhuma requisição que dê certo". Vale para a `sk_test_emulator_only`, não para a `whsec_emulator_only`: `webhooks/payments/route.ts` confere a assinatura com ela, e quem conhece o valor publicado assina um evento válido. Num ambiente publicado com essa chave, um `checkout.session.completed` forjado credita qualquer perfil cujo id se conheça. | Corrigido |
| 🟡 | `docs/SETUP.md:605` | A tabela dizia que o webhook falha. Ele aceita evento assinado localmente; o que não acontece é a Stripe enviar algum. | Corrigido |
| 🟢 | `docs/SETUP.md:609-610` | Faltava dizer o que acontece com chaves de teste reais. `ensureStripeCustomer` reaproveita o `cus_seed_*` gravado, então checkout e portal falham nas contas semeadas. | Corrigido |
| 🟢 | `apps/api/scripts/seedScenarios.mjs:5` | `PAYMENT_GRACE_DAYS` sugeria uma carência que o produto não tem. O valor é só a distância até o fim do período. | Renomeado para `PAST_DUE_DAYS_LEFT` |
| 🟢 | `apps/api/scripts/seedScenarios.mjs:29-34,178` | No começo do mês, a renovação da conta ativa cai menos de 30 dias depois da primeira fatura (15 dias, no dia 1). Nenhuma tela mostra as duas datas juntas. | Sem ação |

## O que foi conferido no código

- Trava: `refuseSeedReason` roda antes de `initializeApp`. `seedScenarios.mjs` recebe o `db` pronto e não tem efeito ao
  ser importado, então tudo o que ele grava passa pela mesma trava.
- Chaves: o `.env.example` continua com os dois valores vazios. As fictícias aparecem em `SETUP.md`, `stackEnv.ts`, no
  teste dele e no plano. O `gitleaks` não achou nada no diff.
- Formato: os campos de `user.subscription`, `purchase`, `creditEntry`, `creditBalance`, `paidInvoice`,
  `subscriptionActivation`, `subscriptionCancellation`, `planLabel`, `organization`, `organizationMember` e
  `organizationInvitation` batem com o que cada repositório grava. Os ids do convite e do cancelamento também.
- Créditos: 50 - 50 + 100 - 5 - 10 = 85, igual ao saldo. Os motivos `entityCreate` e `entityImport` têm texto nos três
  idiomas.
- Resumo do admin: receita de R$ 79,00 em duas faturas (a do teste é zerada), Pro 2, Starter 1 e quatro contratações.
  Novas assinaturas: uma no mês atual e três no anterior. Compras: uma em cada mês. Cadastros logo depois do seed: seis
  no mês atual, contando as três contas antigas, e quatro no anterior.
- Datas: o mês é fechado em UTC, como em `billing-summary.ts`. No dia 1 às 00:00 os eventos do mês colapsam no mesmo
  instante e continuam no mês certo.
- Idempotência: o `wipe` apaga tudo antes, e os ids dos cenários são fixos, exceto os derivados do perfil.
- Contas antigas: e-mail, tipo, entidades e notificações de `admin@`, `user@` e `user2@` não mudaram.
- Exclusão de conta: com a chave recusada, `cancelSubscriptionForErasure` lança, e as duas rotas (`account/deletion` e
  `users/[id]`) param antes de apagar. A afirmação do handoff está confirmada por leitura.

## Raio de impacto

SDK, rotas, `error.code` e i18n não mudaram. O efeito fora do seed vem de ligar a cobrança na `api` da suíte E2E:

- Limite de plano, débito de crédito e recurso exigido continuam desligados, porque as variáveis deles saem vazias do
  `.env.example`.
- A Stripe só é chamada por `/payments/plans` e `/payments/products`, na aba de cobrança. As abas inativas não montam.
  Dois testes abrem a aba e os dois interceptam o catálogo. Nenhum spec abre `/pricing`.
- A home do admin ganha a seção de cobrança, o que alcança `panelSwitch`, `a11yDark` e a captura do `showcase`.
- O seletor de painel do admin pode personificar qualquer uma das nove contas comuns, inclusive uma sem entidades.

## Corte de MVP

| Item | Situação |
|------|----------|
| Contas ativa, em atraso, em teste e cancelada | atendido no código |
| Saldo, extrato, compra paga e reembolsada | atendido no código |
| Dono, membro e convite pendente | atendido no código |
| Resumo do admin coerente | atendido no código |
| `SETUP.md` ensina a ligar e diz o que fica vazio | atendido depois da correção acima |
| Comando e `SETUP.md` listam as contas | atendido; o comando descreve `user@` e `user2@` por contagem |
| Teste E2E com conta em estado de cobrança | atendido no código |

A spec não aparece no `specs/BACKLOG.md`. Fica para o fechamento dela.

## Verificar no `/test`

1. Suíte E2E inteira, desktop e `mobile`, com a cobrança ligada. Só dois specs rodaram. Repro: `pnpm e2e`.
2. Nenhuma conexão com `api.stripe.com` durante a suíte. Repro: `lsof -i -nP` no PID da `api`, ou rodar sem internet.
3. Acessibilidade da home do admin com a seção de cobrança (claro e escuro) e da lista vazia de entidades durante a
   personificação. Repro: `panelSwitch` e `a11yDark`, repetindo o seed para variar a conta sorteada.
4. Seguir só o `SETUP.md` num clone sem `.env` e ver o aviso de pagamento como `billing-past-due@example.com`.
5. Aba de cobrança das contas ativa, em teste, cancelada e de créditos: selo, datas, saldo 85, extrato e compras.
6. `/admin` logo depois do seed, contra os números de "O que foi conferido no código" e "Muito caro" 1.
7. `/organization` como dono e como membro, e o cancelamento do convite.
8. Variáveis vazias ("Cobrança em breve", admin sem a seção) e modo `simple` (aba escondida), com os avisos do comando.
9. Tempo até o cartão aparecer com a chave fictícia e o catálogo sem interceptação, com e sem internet.
10. Exclusão da conta ativa com a chave fictícia. Esperado: `503 ACCOUNT_DELETION_BILLING_FAILED` e a conta intacta.
11. Seed executado duas vezes, com a mesma contagem por coleção, e recusado sem os hosts do emulador.

## Lacunas de teste

| Lacuna | Origem | Veredito |
|--------|--------|----------|
| `seed-emulator.mjs` só é coberto pelo `setup` da suíte E2E, que confere que ele termina | handoff | continua aberta; risco baixo, a trava tem teste em `emulatorTarget.test.ts` |
| Sem spec E2E para a aba de créditos e para a equipe com as contas novas | handoff | fora de escopo; o corte pede ao menos um teste com estado de cobrança |
| O teste do emulador lê saldo e compras, mas não o extrato por `listPageByUserId` | revisão | aberta; o nome do teste cita o extrato |
| Nenhum teste compara `BILLING_BLOCK` com os valores do `SETUP.md` | revisão | fora de escopo |

## Pendências do handoff

O handoff não deixou bloqueio nem pendência de infra. O teto de 500 escritas do batch está fora de escopo: são poucas
dezenas. O hash repetido do convite está coberto pelo teste do emulador, e o do cancelamento não é lido por consulta.

## Decisões

| Decisão | Regra | Produto? |
|---------|-------|----------|
| Alertar sobre a `whsec_emulator_only` no `SETUP.md`, sem bloqueio em código. A spec pede padrão vazio e valores documentados como opção local. | spec | não |
| Não alterar o `env:doctor`. Recusar `*_emulator_only` com `--production` seria uma boa tarefa à parte. | menor impacto | não |
| Manter os nomes e preços dos pacotes e a tabela de contas escolhidos no desenvolvimento. | menor impacto | sim |

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm check` | 1966 arquivos, sem erro |
| `pnpm --filter api typecheck` | sem erro |
| `pnpm --filter e2e typecheck` | sem erro |
| Paridade de i18n | não se aplica, nenhuma tradução mudou |

## Plano de commits

1. `refactor(api): rename the past-due seed constant`: `apps/api/scripts/seedScenarios.mjs`
2. `docs(e2e): correct the fake Stripe keys comment`: `apps/e2e/support/stackEnv.ts`
3. `docs: warn that the fake webhook secret is accepted`: `docs/SETUP.md`
4. `docs(features): review emulator-seed-scenarios`: `docs/features/emulator-seed-scenarios/review/review.md`,
   `docs/features/emulator-seed-scenarios/STATE.md`

Commits realizados, enviados para `origin/feat/emulator-seed-scenarios`:

- `60ba6050` refactor(api): rename the past-due seed constant
- `d14c84d0` docs(e2e): correct the fake Stripe keys comment
- `3b590f92` docs: warn that the fake webhook secret is accepted
- Este arquivo e o `STATE.md` entram em seguida, em `docs(features): review emulator-seed-scenarios`.

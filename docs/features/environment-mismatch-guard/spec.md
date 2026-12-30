---
id: environment-mismatch-guard
title: Impedir que o preview use a produção, e vice-versa
status: done
value: médio
effort: P
audience: dx
area: [apps/api, packages/payments, docs]
mode: ambos
depends_on: []
contends_on: [apps/api/instrumentation.ts, apps/api/env.ts, "apps/api/(shared)/lib/billing.ts"]
feature: environment-mismatch-guard
updated: 2026-12-30
---

# Impedir que o preview use a produção, e vice-versa

> **Resumo**
> - **O quê:** ao subir, a API confere se a chave da Stripe e o projeto do Firebase combinam com o ambiente. Preview com
>   credencial de produção não sobe; produção com chave de teste sobe sem vender.
> - **Por quê:** uma variável marcada no ambiente errado faz um teste cobrar cartão de verdade ou mexer em dado de cliente.
> - **Status:** `done` · valor médio · esforço P · dx
> - **Próximo passo:** nenhum; entregue, com o merge pendente

## Problema

Na Vercel, cada variável vale para os ambientes marcados numa caixa de seleção, e é fácil marcar todos. O deploy de
preview de uma PR passa então a usar o banco e a Stripe de produção: quem testa apaga registro de cliente ou cobra um
cartão real.

O erro inverso também passa calado. Em produção com chave de teste, o checkout aceita cartão de teste e libera o plano, e
ninguém recebe nada. O roteiro de entrega pede para conferir o preview, mas só na entrega, e a configuração muda depois.

## O que já existe no repo

Linhas conferidas em `766163d1`.

- `packages/payments/keys.ts:13`: exige só o prefixo `sk_`, comum à chave de teste e à real.
- `docs/delivery/02-infra-hardening.md:32-33`: "a Preview nunca usa chave `live` da Stripe". A conferência é manual.
- `docs/PRE-PRODUCTION.md:759`: o passo de produção aceita `sk_live_…` ou `sk_test_…`, sem dizer o que muda.
- `apps/api/instrumentation.ts:91-108`: na subida, recusa produção sem `CORS_ORIGIN` e avisa sobre chave da Stripe pela
  metade, limite de taxa desligado, segundo fator e coletor de erros malformados. As mensagens não repetem o valor.
- `apps/api/instrumentation-node.ts:8-20`: `bootOrExit` encerra o processo quando a subida falha num build de produção, e
  o preview da Vercel é um deles.
- `packages/next-config/keys.ts:14-16`: declara `VERCEL_ENV` com os valores `development`, `preview` e `production`.
- `apps/api/(shared)/lib/billing.ts:28-34`: `isBillingEnabled` decide se a cobrança está ligada. Com ela desligada, as
  rotas de venda respondem 503 `PAYMENTS_NOT_CONFIGURED` e a aba mostra "Cobrança em breve" (`docs/PAYMENTS.md:36-46`).
- `apps/api/(shared)/lib/plan-access.ts:29`, `plan-limits.ts:35` e `credits.ts:20`: a mesma função decide se o produto
  exige plano, aplica limite e debita crédito. Desligar a cobrança por ela **libera os recursos pagos para todo mundo**.
- `apps/api/app/(routes)/webhooks/payments/route.ts:249-250`: o webhook depende só das duas chaves, não de
  `isBillingEnabled`, e não olha `livemode`, que só aparece nos testes. Um evento de teste ativa plano como um real.
- **Lacuna:** nada compara a credencial com o ambiente, e não há como parar de vender sem abrir o que é pago.

Três specs vizinhas, cada uma na sua branch, resolvem outra parte. `environment-doctor` confere arquivos de ambiente
quando alguém roda o comando, `vercel-fork-provisioning` envia as variáveis de produção e `production-smoke-check` olha o
produto no ar. Esta confere a cada subida, sem depender de alguém lembrar.

## Evidência de mercado

- A Stripe usa chaves separadas para sandbox e produção. O prefixo distingue as duas (`sk_test_` e `sk_live_`), e a
  documentação recomenda sandbox separada para integrações novas.
- A Vercel aplica as variáveis de Preview a toda branch que não é a de produção e indica credenciais próprias quando se
  quer recurso separado. O conteúdo de cada variável fica por conta do time.
- `VERCEL_ENV` existe no build e na execução. Num ambiente customizado, como um staging, ela vale `preview`.
- Prevalência entre starters: não medida. O argumento principal é interno: o roteiro de entrega já exige a separação.
- Fontes, lidas em 2026-12-24: <https://docs.stripe.com/keys> · <https://vercel.com/docs/deployments/environments> ·
  <https://vercel.com/docs/environment-variables> ·
  <https://vercel.com/docs/environment-variables/system-environment-variables>

## Proposta: corte de MVP

- [ ] Em preview ou desenvolvimento declarado pela Vercel, a API não sobe com chave real da Stripe. A mensagem diz qual
      variável trocar e em qual ambiente.
- [ ] Em produção com chave de teste, a API sobe sem vender: checkout, compra avulsa e portal ficam indisponíveis, e a
      subida registra erro com o motivo.
- [ ] Nesse estado, o que é pago continua fechado: exigência de plano, limites e débito de créditos seguem valendo, e
      evento de teste que chega ao webhook não libera nada. Quem já tinha assinatura gravada mantém o acesso.
- [ ] O fork pode declarar o id do projeto Firebase de produção. Com isso, um preview que aponta para ele não sobe.
- [ ] Uma variável de exceção permite vender com chave de teste em produção, para demonstração. A subida avisa que ela está
      ligada.
- [ ] Nenhuma mensagem mostra o valor da chave.
- [ ] Sem `VERCEL_ENV`, nada muda.

### Fora do corte

- Criar banco separado por PR.
- Exceção para chave real em preview: seria um jeito de voltar ao problema.
- Recusar produção apontando para um projeto Firebase de teste. O sintoma aparece logo, porque os usuários somem.
- Conferir as chaves de Resend e Arcjet, que não indicam o ambiente no próprio valor.
- Conferir `app` e `web`. Os dois também recebem credencial do Firebase, mas não a da Stripe, e quem lê e grava no banco é
  a API. Um preview da `app` que aponta para a URL da API de produção continua possível.
- Aceitar chave restrita da Stripe (`rk_`), que a validação de hoje recusa.
- Faixa visual "ambiente de teste" na interface.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum previsto |
| `apps/api` | conferência na subida; separar "pode vender" de "exige plano"; webhook recusa evento nesse estado |
| `apps/app` · `apps/web` | nenhum previsto; as telas já tratam cobrança desligada |
| `packages/payments` | saber se a chave é de teste ou real |
| Infra/env | duas variáveis opcionais na API: projeto de produção e exceção de demonstração |
| `docs` | `PAYMENTS.md`, `FORKING.md`, `PRE-PRODUCTION.md` e item 2.1 da entrega |

## Riscos e trade-offs

- Fork que hoje demonstra com chave de teste em produção perde o checkout depois de atualizar, até ligar a exceção. Vai em
  destaque no `CHANGELOG.md`.
- Com a venda parada e o plano ainda exigido, a tela que pede assinatura leva a uma aba "Cobrança em breve". É melhor que
  abrir o recurso, mas o `/test` precisa percorrer esse caminho.
- Vender e exigir plano hoje saem da mesma função. Separar os dois é a parte delicada: errar para um lado abre o que é
  pago, e para o outro fecha recurso num fork sem Stripe, que deve continuar como está.
- A Vercel só expõe `VERCEL_ENV` se o projeto tiver as variáveis de sistema habilitadas. Sem ela, a conferência não roda e
  não avisa. O roteiro de entrega precisa cobrar essa opção.
- O id do projeto de produção só protege se for declarado também no ambiente de Preview, que é onde a comparação acontece.
- Quem usa um projeto Firebase só para tudo, por ser de graça, não declara o de produção e segue como está. O roteiro
  recomenda separar.
- Um staging feito como ambiente customizado conta como preview e também recusa chave real.
- O preview errado não falha no build: o deploy termina e a API cai ao receber a primeira chamada. A causa fica no log.

## Sinais de pronto

- Preview com chave real encerra na subida, com mensagem que cita a variável e não mostra o valor.
- Preview com o projeto Firebase declarado como produção encerra na subida; com outro projeto, sobe.
- Produção com chave de teste não abre checkout, um recurso pago segue bloqueado para quem não assina, e o log explica o
  motivo.
- Com a exceção ligada, a mesma configuração volta a vender.
- `pnpm dev`, os testes, o E2E no emulador e um fork sem chaves da Stripe seguem iguais.

## Perguntas em aberto

Nenhuma. Produção com chave de teste só para de vender, sem derrubar a API, pela recomendação da proposta: tirar o produto
do ar por causa da cobrança é pior que não vender.

## Conferência da entrega

Conferido no código em 2026-12-30, na branch `feat/environment-mismatch-guard`. PR: pendente de merge.

| Item do corte | Evidência |
|---|---|
| Preview e desenvolvimento não sobem com chave real | `apps/api/(shared)/lib/deployment-environment.ts:12-41`, `apps/api/instrumentation.ts:34` |
| Produção com chave de teste sobe sem vender e registra erro | `apps/api/(shared)/lib/billing.ts:44-45`, `apps/api/instrumentation.ts:41-44` e as sete rotas em `apps/api/app/(routes)/payments/` |
| O pago continua fechado e o evento de teste não libera nada | `apps/api/(shared)/lib/billing.ts:35-41` (`isBillingEnabled` não muda com a venda parada), `apps/api/app/(routes)/webhooks/payments/route.ts:295` |
| Projeto Firebase de produção declarado recusa o preview | `apps/api/(shared)/lib/deployment-environment.ts:12-41` |
| Variável de exceção, com aviso na subida | `apps/api/(shared)/lib/deployment-environment.ts:45`, `apps/api/instrumentation.ts:51`, `apps/api/env.ts:49` |
| Nenhuma mensagem mostra a chave | `apps/api/__tests__/deploymentEnvironment.test.ts` e medição no app rodando |
| Sem `VERCEL_ENV`, nada muda | `apps/api/(shared)/lib/deployment-environment.ts:15-18` e logs iguais aos de `origin/main` |

**`/test`:** 14 critérios aprovados, 1 não verificado (deploy real na Vercel). `test:emulator` e `pnpm e2e` não rodaram.
Detalhe em [`test/report.md`](test/report.md).

**Deriva:** nenhuma.

**Pendências de infra (do fork):** habilitar as variáveis de sistema da Vercel na `api`, declarar
`FIREBASE_PRODUCTION_PROJECT_ID` na Preview, usar chave de teste na Preview e real em Production, e provar a queda num
deploy real de Preview. Ver [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), item 12.

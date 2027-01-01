---
id: emulator-seed-scenarios
title: Contas de exemplo com assinatura, créditos e equipe
status: done
value: médio
effort: M
audience: dx
area: [apps/api, apps/e2e, docs]
mode: ambos
depends_on: []
contends_on: [apps/api/scripts/seed-emulator.mjs, apps/e2e/support/seedAccounts.ts, apps/e2e/support/stackEnv.ts]
feature: emulator-seed-scenarios
updated: 2026-12-29
---

# Contas de exemplo com assinatura, créditos e equipe

> **Resumo**
> - **O quê:** `pnpm seed` cria uma conta para cada situação de cobrança e uma organização com membros.
> - **Por quê:** hoje, para ver a tela de quem está com o pagamento atrasado, é preciso ter conta na Stripe e forçar a
>   falha, ou montar os dados à mão.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** merge da PR

## Problema

O core trata assinatura ativa, em atraso, em teste e cancelada, compras, créditos, limites de plano e equipes. O ambiente
local não mostra quase nada disso: as três contas do seed nascem sem plano, sem créditos e sem equipe. Quem desenvolve
muda uma tela de cobrança sem conseguir vê-la, e o erro aparece depois, na conta de um cliente.

O QA contorna o problema do zero a cada rodada: liga a cobrança com chaves inventadas, assina eventos falsos do webhook
e grava documentos à mão no emulador. Esse preparo fica em pasta temporária e some no fim. Quando não compensa montar, o
item fica como não verificado.

## O que já existe no repo

- `apps/api/scripts/seed-emulator.mjs:15-29`: três contas e três tipos de dado (usuário, entidade e notificação).
- `apps/api/scripts/seed-emulator.mjs:143-151`: o perfil criado só tem o vínculo com a conta, o tipo e as datas.
- `apps/api/scripts/seed-emulator.mjs:10-13`: a trava que recusa rodar fora do emulador. A regra está em
  `apps/api/scripts/emulatorTarget.mjs` (`refuseSeedReason`).
- `apps/e2e/support/seedAccounts.ts:1-10`: os testes de ponta a ponta espelham as contas do seed.
- `apps/e2e/tests/organizationOwnership.spec.ts`: monta a própria equipe a partir de `user2@example.com`, porque o seed
  não tem uma.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountBillingPanel.tsx:438-441`: a
  assinatura vem da conta, não da Stripe, então o cartão do plano atual aparece mesmo quando o catálogo falha.
- `apps/api/app/(routes)/payments/summary/route.ts:7-11`: o resumo de cobrança do admin lê só o que o webhook gravou.
- `docs/SETUP.md:471-479`: a tabela das contas do seed.
- Preparo manual em QA anteriores: `docs/features/billing-subscription/test/report.md:141`,
  `docs/features/admin-billing-insights/test/report.md:160` e `docs/features/usage-credits/test/report.md:172`. Item que
  ficou sem verificação: `docs/features/admin-archive-access-revocation/test/report.md:86`.
- **Lacuna:** nenhuma conta com estado de cobrança. O único teste de ponta a ponta que abre a aba de cobrança confere a
  URL e a aba selecionada (`apps/e2e/tests/accountSettings.spec.ts:69-81`), não o conteúdo.

A spec `stripe-catalog-setup`, em outra branch, cuida do catálogo dentro da Stripe. Esta cuida dos dados locais e não
chama a Stripe.

### O que aparece sem conta na Stripe

A aba de cobrança só abre com a cobrança ligada, e isso exige as duas chaves da Stripe preenchidas e o endereço da app
(`apps/api/(shared)/lib/billing.ts:28-34`). Chaves fictícias no formato certo bastam para ligar. Com elas:

| tela | o que mostra |
|------|--------------|
| Plano atual, em assinatura ativa, em teste ou em atraso | selo, preço, data e o aviso de atraso. O nome do plano sai genérico ("Plano contratado"), porque vem do catálogo |
| Assinatura cancelada e encerrada | a lista de planos com erro de carga; o painel não tem cartão para esse estado |
| Créditos e compras | saldo, extrato e histórico, lidos da API |
| Pacotes e planos à venda | erro ou vazio, porque dependem do catálogo da Stripe |
| Resumo de cobrança do admin | tudo, se o seed gravar também faturas pagas, contratações e nomes de plano |
| Lista de usuários do admin | os perfis, sem coluna de assinatura |

A área de equipe segue outra chave, `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED`, vazia nos `.env.example` da `api` e da
`app`. A suíte de ponta a ponta já a liga (`apps/e2e/support/stackEnv.ts:36-38`).

## Evidência de mercado

- [Makerkit, dados de exemplo do Supamode](https://makerkit.dev/docs/supamode/configuration/mock-data): o gerador cria 10
  usuários com contas, assinaturas e convites pendentes. Lido no resultado da busca em 2026-12-23, sem abrir a página. A
  tentativa de abri-la em 2026-12-24 foi bloqueada pela permissão da sessão.
- Prevalência em starters: não medida. A justificativa principal é interna: telas que o time não consegue ver sem um
  serviço externo ou sem preparo manual.

## Proposta — corte de MVP

- [ ] `pnpm seed` cria contas com assinatura ativa, em atraso, em teste e cancelada.
- [ ] Uma conta tem saldo e extrato de créditos, uma compra paga e uma reembolsada.
- [ ] Uma organização tem dono, membro e convite pendente.
- [ ] O resumo de cobrança do admin mostra receita, contratações e planos coerentes com essas contas.
- [ ] O `SETUP.md` ensina a ligar a cobrança e a equipe no ambiente local sem conta na Stripe, e diz o que continua vazio.
- [ ] O comando termina mostrando cada conta e o que ela demonstra; o `SETUP.md` traz a mesma tabela.
- [ ] Ao menos um teste de ponta a ponta entra com uma conta com estado de cobrança e confere o que a tela mostra.

As contas novas entram no `pnpm seed` padrão, sem comando separado: um segundo comando seria esquecido.

### Fora do corte

- Checkout real, portal e webhook: continuam exigindo conta de teste na Stripe.
- Catálogo falso de planos e pacotes para o ambiente local.
- Tela própria para assinatura cancelada e coluna de assinatura na lista de usuários: são mudanças de produto.
- Volume para teste de carga.
- Dados do domínio de cada fork.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | script de seed e um teste contra o emulador que lê os dados semeados |
| `apps/app` | nenhum |
| `apps/web` | N/A |
| `apps/e2e` | contas novas no espelho do seed, cobrança ligada para o teste novo |
| `packages/*` | nenhum |
| Infra/env | nenhuma variável nova; valores fictícios documentados, só para o emulador |

## Riscos e trade-offs

- **Chave fictícia que vaza para produção.** Se ela for o valor padrão do `.env.example`, um fork pode publicar com a
  cobrança "ligada" e quebrada. O caminho seguro é deixar o padrão vazio e documentar os valores fictícios como opção
  local.
- **Ligar a cobrança muda outros comportamentos.** Limites de plano e débito de crédito passam a valer
  (`apps/api/(shared)/lib/plan-access.ts:29`, `apps/api/(shared)/lib/credits.ts:20`), e a API tenta falar com a Stripe
  ao abrir a aba. O plano técnico precisa decidir se a suíte de ponta a ponta liga a cobrança inteira ou só no teste
  novo, e garantir que ela não dependa de internet.
- **Seed que envelhece.** O script grava documentos direto, sem passar pelos repositórios, então uma mudança de formato
  não o quebra na hora. Um teste que leia as contas semeadas pelos repositórios da API acusa a diferença.
- **Contas atuais.** Os testes existentes usam `user2@example.com` sem equipe. As situações novas ficam em contas novas,
  sem mexer nas três atuais.
- **Datas.** Vencimento, fim do teste e validade do convite precisam ser relativos ao momento do seed, senão a conta "em
  teste" aparece vencida semanas depois.
- **Trava contra projeto real.** Precisa continuar valendo para tudo o que for acrescentado.
- **Fork no modo `simple`.** As contas de cobrança existem, mas a aba continua escondida. O texto final do comando deve
  avisar isso.

## Sinais de pronto

- Com o repositório recém-clonado, sem conta na Stripe e seguindo só o `SETUP.md`, a pessoa entra como cliente em atraso
  e vê o aviso.
- O resumo de cobrança do admin mostra situações variadas logo depois do seed.
- O dono da organização de exemplo vê o membro e o convite pendente sem preparar nada.
- Rodar o seed duas vezes devolve as mesmas contas e os mesmos dados, sem duplicata, como hoje.
- A suíte de ponta a ponta atual continua passando com as contas novas no banco.

## Perguntas em aberto

Nenhuma. A pergunta da proposta (as contas novas entram no `pnpm seed` padrão?) foi resolvida pela recomendação: sim.

## Conferência da entrega

Conferido em 2026-12-29 na branch `feat/emulator-seed-scenarios`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| Contas ativa, em atraso, em teste e cancelada | `apps/api/scripts/seedScenarios.mjs:179-230` |
| Créditos, compra paga e reembolsada | `apps/api/scripts/seedScenarios.mjs:244-272` |
| Organização com dono, membro e convite pendente | `apps/api/scripts/seedScenarios.mjs:343-372` |
| Resumo do admin coerente | `apps/api/scripts/seedScenarios.mjs:124-241` (planos, faturas e cancelamento) |
| `SETUP.md` ensina a ligar e diz o que fica vazio | `docs/SETUP.md:577` |
| Comando e `SETUP.md` listam as contas | `apps/api/scripts/seed-emulator.mjs:238-255`, `docs/SETUP.md:549` |
| Teste de ponta a ponta com estado de cobrança | `apps/e2e/tests/billingScenarios.spec.ts:15` |

`/test`: 9 critérios aprovados e 3 não verificados (revogar o convite, visão do membro, admin sem a seção e modo
`simple` na tela). Suíte E2E 49/49. Nenhuma deriva. Nenhuma pendência de infra.

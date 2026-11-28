# Backlog

A fila do que vamos desenvolver, em uma página. Cada linha aponta para a spec em [`features/`](features/), e toda spec
abre com um bloco **Resumo** (o quê, por quê, status e próximo passo). Como a pasta funciona: [`README.md`](README.md).
A evidência por trás desta fila (conferência de entregas, gates, achados, deriva) está no
[registro de auditoria](reference/AUDIT.md).

**Situação em 2026-11-28:** 0 `approved` · 1 `proposed` · 2 `in-progress` · 2 `deferred` · 40 entregues em `main` e 1
fechada nesta branch, aguardando merge e a sua aprovação. Última auditoria: 2026-11-28, sobre `main` em `48c4995`
(PR #79), com o que a rodada fez depois dela registrado no [`AUDIT.md`](reference/AUDIT.md#entregas-no-working-tree-desta-branch-2026-11-28-aguardando-commit-e-merge).

## Ordem recomendada

Nenhuma spec está `approved`, então a fila de specs está vazia.

[`signup-email-verification`](../docs/features/signup-email-verification/spec.md) foi implementada nesta rodada, na
variante só no cadastro, **sem passar por `approved`**: você pediu para a rodada executar o backlog pela ordem desta
página, e ela era a recomendação. O corte está inteiro no código e a spec foi fechada nesta branch, mas o merge depende
do seu "sim" à variante e ao corte. Se você recusar, os commits dela não entram e a spec volta para a triagem.

Depois do merge, nenhuma spec viva roda sem você: `international-billing` espera a triagem, e as duas em andamento
esperam a sua decisão. O próximo trabalho autônomo é a segunda leva de tarefas diretas abaixo, a começar por liberar a
exportação e a exclusão de conta para quem ainda não confirmou o e-mail, que é direito do titular.

## Aguardando triagem

Specs escritas que ainda precisam do seu "sim" (ou "não") antes de entrar na fila.

| spec | o quê | o que falta decidir |
|------|-------|---------------------|
| [`international-billing`](features/international-billing.md) | Cobrança para outros países, desligada por padrão: formas de pagamento assíncronas (boleto e Pix), o mesmo plano em várias moedas e imposto pela Stripe Tax | a ordem das fatias (recomendado: pagamentos, moedas, impostos) e se a fatia de impostos entra, já que a Stripe Tax não atende empresa no Brasil |

## Em andamento

Começadas, com parte entregue. As duas estão paradas numa decisão sua que já foi registrada e não é mais
reapresentada (E12 e E1 em [Decisões estacionadas](reference/AUDIT.md#decisões-estacionadas-51)).

| spec | entregue | o que trava |
|------|----------|-------------|
| [`account-security-mfa`](features/account-security-mfa.md) | política de senha e sessões ativas (4 de 6 itens) | o segundo fator (E12) |
| [`observability-logging`](features/observability-logging.md) | trilha, ID por requisição e prontidão (5 de 6) | o coletor de erros, que exige conta num provedor (E1) |

## Adiadas

| spec | por quê | volta quando |
|------|---------|--------------|
| [`one-time-purchase`](features/one-time-purchase.md) | mexe em todo o núcleo de cobrança e nenhum fork pediu | um fork precisar cobrar uma vez |
| [`social-sign-in-providers`](features/social-sign-in-providers.md) | nenhum fork pediu GitHub ou Microsoft | um fork pedir um desses provedores |

## Tarefas diretas

Correções pequenas que não precisam de spec, nem de aprovação, nem de infra. A lista completa, com a evidência de cada
uma, está em [Tarefas diretas candidatas](reference/AUDIT.md#tarefas-diretas-candidatas) e nos
[achados desta rodada](reference/AUDIT.md#-achados-da-rodada-de-2026-11-28-no-working-tree-aguardando-merge).

**Primeira leva, entregue nesta branch e pendente de commit e merge.** Os itens 1 a 12 e 14 da fila autônoma saíram em
quatro pastas: [`tooling-gates-hardening`](../docs/features/tooling-gates-hardening/STATE.md) (o `typecheck` do
`packages/shared`, a versão do `radix-ui`, a imagem do CI, a configuração de e-mail da landing e a pasta `founder/`),
[`docs-truth-sweep`](../docs/features/docs-truth-sweep/STATE.md) (as afirmações falsas dos documentos e os links mortos),
[`auth-session-hygiene`](../docs/features/auth-session-hygiene/STATE.md) (o cabeçalho de autorização depois da recusa,
um só `POST` de sessão por login e a função sem chamador) e
[`small-runtime-fixes`](../docs/features/small-runtime-fixes/STATE.md) (o paginador, o `405` das rotas de saúde, o título
do 404 da landing e a medição do LCP). O item 13, o ruído no log quando o cliente fecha a conexão, ficou para junto de
`observability-logging`.

**Segunda leva.** Os itens 3 e 6 já saíram nesta branch, pendentes de commit e merge, em
[`dev-runtime-resilience`](../docs/features/dev-runtime-resilience/STATE.md). Os demais ficam para depois do merge:

1. Liberar a exportação e a exclusão de conta para quem ainda não confirmou o e-mail.
2. Registrar na ROPA a coleção do código de confirmação e o e-mail que o leva.
3. ~~Fazer a landing subir sem as variáveis do Firebase, sem cair na tela de erro.~~ Entregue nesta branch.
4. Pôr um teto diário nos envios do código e juntar num lugar só o prazo de 10 minutos e o intervalo de 60 segundos.
5. Pequenas, P cada: apagar o desafio do código quando o admin exclui a conta; tirar a configuração de e-mail da app,
   que também não envia; declarar as dependências que o `packages/shared` usa; acertar no `FORKING.md` o destino do
   formulário de contato; não renderizar a home no 404 da landing; limpar o último anúncio do paginador.
6. ~~A página de troca de e-mail presa em "Confirmando" no `next dev`.~~ Entregue nesta branch.
7. Pequenas, P cada: o 404 de um ícone que a landing pede num caminho errado; a app sem a URL da API chamando a si
   mesma; o código cru do Firebase no aviso de login em `next dev` sem as variáveis.

## Precisam de decisão

| # | pergunta | recomendação |
|---|----------|--------------|
| — | Aprovar `signup-email-verification` como entregue, na variante só no cadastro e com as outras cinco perguntas da spec respondidas pela recomendação? | sim. O corte está inteiro e testado, e sem e-mail configurado nada muda para o fork |

A D26 (mergear a #68 do Dependabot para destravar o build do preview de e-mail) e a D9 (estorno na compra avulsa)
foram para as decisões estacionadas como E21 e E22, junto de E1, E3, E12 e das demais. Elas não voltam a esta lista até
você mexer nelas: [Decisões estacionadas](reference/AUDIT.md#decisões-estacionadas-51).

## Entregues

<details>
<summary>41 specs entregues e arquivadas junto da feature que as implementou, uma delas aguardando merge</summary>

| id | entregue em | spec arquivada |
|----|-------------|----------------|
| `firestore-admin-access` | 2026-08-31 | [spec](../docs/features/firestore-admin-access/spec.md) |
| `ci-pipeline` | 2026-09-01 | [spec](../docs/features/ci-pipeline/spec.md) |
| `api-hardening` | 2026-09-09 | [spec](../docs/features/api-hardening/spec.md) |
| `transactional-emails` | 2026-09-10 | [spec](../docs/features/transactional-emails/spec.md) |
| `auth-recovery-verification` | 2026-09-11 | [spec](../docs/features/auth-recovery-verification/spec.md) |
| `file-upload-storage` | 2026-09-14 | [spec](../docs/features/file-upload-storage/spec.md) |
| `account-settings` | 2026-09-15 | [spec](../docs/features/account-settings/spec.md) |
| `firebase-emulator-seed` | 2026-09-15 | [spec](../docs/features/firebase-emulator-seed/spec.md) |
| `cookie-consent` | 2026-09-16 | [spec](../docs/features/cookie-consent/spec.md) |
| `cursor-pagination` | 2026-09-16 | [spec](../docs/features/cursor-pagination/spec.md) |
| `audit-log` | 2026-09-17 | [spec](../docs/features/audit-log/spec.md) |
| `dashboard-home` | 2026-09-17 | [spec](../docs/features/dashboard-home/spec.md) |
| `session-refresh` | 2026-09-17 | [spec](../docs/features/session-refresh/spec.md) |
| `user-activity-tracking` | 2026-09-19 | [spec](../docs/features/user-activity-tracking/spec.md) |
| `admin-analytics-dashboard` | 2026-09-23 | [spec](../docs/features/admin-analytics-dashboard/spec.md) |
| `data-rights-lgpd` | 2026-09-23 | [spec](../docs/features/data-rights-lgpd/spec.md) |
| `onboarding-flow` | 2026-09-24 | [spec](../docs/features/onboarding-flow/spec.md) |
| `billing-subscription` | 2026-09-25 | [spec](../docs/features/billing-subscription/spec.md) |
| `admin-billing-insights` | 2026-09-25 | [spec](../docs/features/admin-billing-insights/spec.md) |
| `e2e-testing` | 2026-09-25 | [spec](../docs/features/e2e-testing/spec.md) |
| `brand-config` | 2026-09-28 | [spec](../docs/features/brand-config/spec.md) |
| `storage-emulator-rules-tests` | 2026-09-28 | [spec](../docs/features/storage-emulator-rules-tests/spec.md) |
| `accessibility-conformance` | 2026-09-29 | [spec](../docs/features/accessibility-conformance/spec.md) |
| `account-email-change` | 2026-09-29 | [spec](../docs/features/account-email-change/spec.md) |
| `compliance-docs-kit` | 2026-09-30 | [spec](../docs/features/compliance-docs-kit/spec.md) |
| `plan-entitlements` | 2026-10-04 | [spec](../docs/features/plan-entitlements/spec.md) |
| `pricing-page-catalog` | 2026-10-16 | [spec](../docs/features/pricing-page-catalog/spec.md) |
| `linked-sign-in-methods` | 2026-10-19 | [spec](../docs/features/linked-sign-in-methods/spec.md) |
| `contact-support-channel` | 2026-10-19 | [spec](../docs/features/contact-support-channel/spec.md) |
| `in-app-notifications` | 2026-10-20 | [spec](../docs/features/in-app-notifications/spec.md) |
| `magic-link-sign-in` | 2026-10-22 | [spec](../docs/features/magic-link-sign-in/spec.md) |
| `teams-organizations` | 2026-10-23 | [spec](../docs/features/teams-organizations/spec.md) |
| `organization-ownership-transfer` | 2026-10-28 | [spec](../docs/features/organization-ownership-transfer/spec.md) |
| `app-internal-ux-polish` | 2026-11-19 | [spec](../docs/features/app-internal-ux-polish/spec.md) |
| `delivery-infra-hardening` | 2026-11-23 | [spec](../docs/features/delivery-infra-hardening/spec.md) |
| `delivery-product-quality` | 2026-11-24 | [spec](../docs/features/delivery-product-quality/spec.md) |
| `delivery-security-review` | 2026-11-24 | [spec](../docs/features/delivery-security-review/spec.md) |
| `app-form-layout-centered` | 2026-11-26 | [spec](../docs/features/app-form-layout-centered/spec.md) |
| `admin-own-account` | 2026-11-26 | [spec](../docs/features/admin-own-account/spec.md) |
| `audit-log-levels` | 2026-11-27 | [spec](../docs/features/audit-log-levels/spec.md) |
| `signup-email-verification` | 2026-11-28 (aguardando merge e a sua aprovação) | [spec](../docs/features/signup-email-verification/spec.md) |

O detalhe de cada entrega (itens do corte, PRs, resultado do `/test`, derivas e passos manuais por fork) está em
[Entregues no registro de auditoria](reference/AUDIT.md#entregues).

</details>

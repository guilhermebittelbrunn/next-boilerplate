# Backlog

A fila do que vamos desenvolver, em uma página. Cada linha aponta para a spec em [`features/`](features/), e toda spec
abre com um bloco **Resumo** (o quê, por quê, status e próximo passo). Como a pasta funciona: [`README.md`](README.md).
A evidência por trás desta fila (conferência de entregas, gates, achados, deriva) está no
[registro de auditoria](reference/AUDIT.md).

**Situação em 2026-11-29:** 0 `approved` · 0 `proposed` · 0 `in-progress` · 0 `deferred` · 41 entregues em
`main` e 5 fechadas na branch, aguardando merge. Não sobra spec viva. Última auditoria: 2026-11-28, sobre `main` em `ebd8e54` (PR #81). Detalhe no
[`AUDIT.md`](reference/AUDIT.md#rodada-de-todas-as-specs-2026-11-28).

## Ordem recomendada

Nenhuma spec na fila. Na noite de 2026-11-28 você pediu que a rodada levasse **todas as specs restantes** pelo
pipeline, em sequência e sem parar. Isso decidiu, para a rodada, as duas estacionadas (E1 e E12: implementar o que
faltava em vez de fechar a spec e abrir outra) e tirou `international-billing` da triagem e as duas adiadas do
adiamento. O status de nenhuma delas foi mudado à mão; as cinco passaram pelo pipeline e fecharam pelo
`/spec --close`, nesta ordem: o coletor de erros, o login com GitHub e Microsoft, o segundo fator, a cobrança
internacional e a compra avulsa (ver "Entregues").

O próximo trabalho que roda sem aprovação nem infra é a segunda leva de tarefas diretas, abaixo.

## Aguardando triagem

Nenhuma. [`international-billing`](../docs/features/international-billing/spec.md) saiu da triagem pelo seu pedido
direto nesta rodada, sem passar por `approved`, e fechou na branch (ver "Entregues").

## Em andamento

Nenhuma spec em andamento. `account-security-mfa` fechou nesta rodada (ver "Entregues").

## Adiadas

Nenhuma. [`one-time-purchase`](../docs/features/one-time-purchase/spec.md) saiu do adiamento pelo seu pedido direto
nesta rodada e fechou na branch (ver "Entregues").

## Tarefas diretas

As duas levas da rodada de 2026-11-28 entraram em `main` pela PR #81: `tooling-gates-hardening`, `docs-truth-sweep`,
`auth-session-hygiene`, `small-runtime-fixes` e `dev-runtime-resilience`. O detalhe está em
[Tarefas diretas entregues](reference/AUDIT.md#tarefas-diretas-entregues-sem-spec).

O que sobrou da segunda leva é o próximo trabalho, sem aprovação nem infra:

1. Liberar a exportação e a exclusão de conta para quem ainda não confirmou o e-mail.
2. Registrar na ROPA a coleção do código de confirmação e o e-mail que o leva.
3. Pôr um teto diário nos envios do código e juntar num lugar só o prazo de 10 minutos e o intervalo de 60 segundos.
4. Pequenas, P cada: apagar o desafio do código quando o admin exclui a conta; tirar a configuração de e-mail da app,
   que também não envia; declarar as dependências que o `packages/shared` usa; acertar no `FORKING.md` o destino do
   formulário de contato; não renderizar a home no 404 da landing; limpar o último anúncio do paginador.
5. Pequenas, P cada: o 404 de um ícone que a landing pede num caminho errado; a app sem a URL da API chamando a si
   mesma; o código cru do Firebase no aviso de login em `next dev` sem as variáveis.

O item 1 é direito do titular e é o primeiro da fila. O ruído de log do cliente que fecha a conexão saiu junto com
[`observability-logging`](../docs/features/observability-logging/spec.md), fechada na branch. A lista com a evidência de cada item está nos
[achados da PR #81](reference/AUDIT.md#-achados-da-pr-81-2026-11-28).

## Precisam de decisão

Nenhuma pergunta nova. As decisões estacionadas seguem no
[`AUDIT.md`](reference/AUDIT.md#decisões-estacionadas-51); E1, E12 e E22 ficaram resolvidas nesta rodada pela sua
instrução de levar todas as specs, e a E21 ganhou um fato novo: a #68 do Dependabot está verde nos seis checks.

## Entregues

<details>
<summary>46 specs entregues e arquivadas junto da feature que as implementou (cinco aguardando merge)</summary>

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
| `signup-email-verification` | 2026-11-28 (PR #81) | [spec](../docs/features/signup-email-verification/spec.md) |
| `observability-logging` | 2026-11-28 (aguardando merge) | [spec](../docs/features/observability-logging/spec.md) |
| `social-sign-in-providers` | 2026-11-28 (aguardando merge; saiu do adiamento por pedido direto seu nesta rodada) | [spec](../docs/features/social-sign-in-providers/spec.md) |
| `account-security-mfa` | 2026-11-29 (aguardando merge; a E12 foi resolvida por pedido direto seu nesta rodada: a fatia 3, segundo fator, foi implementada na própria spec) | [spec](../docs/features/account-security-mfa/spec.md) |
| `international-billing` | 2026-11-29 (aguardando merge; a triagem foi resolvida por pedido direto seu nesta rodada, sem passar por `approved`; as três fatias entram desligadas, e o que só a sandbox da Stripe mostra está no `PRE-PRODUCTION.md`) | [spec](../docs/features/international-billing/spec.md) |
| `one-time-purchase` | 2026-11-29 (aguardando merge; saiu do adiamento por pedido direto seu nesta rodada; a E22 foi resolvida pela recomendação: o estorno total retira o acesso; entra em modo degradado, sem efeito até haver preço avulso no Dashboard da Stripe) | [spec](../docs/features/one-time-purchase/spec.md) |

O detalhe de cada entrega (itens do corte, PRs, resultado do `/test`, derivas e passos manuais por fork) está em
[Entregues no registro de auditoria](reference/AUDIT.md#entregues).

</details>

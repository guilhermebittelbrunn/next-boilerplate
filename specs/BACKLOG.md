# Backlog

A fila do que vamos desenvolver, em uma página. Cada linha aponta para a spec em [`features/`](features/), e toda spec
abre com um bloco **Resumo** (o quê, por quê, status e próximo passo). Como a pasta funciona: [`README.md`](README.md).
A evidência por trás desta fila (conferência de entregas, gates, achados, deriva) está no
[registro de auditoria](reference/AUDIT.md).

**Situação em 2026-11-30 (auditoria da tarde, pós-PR #86):** 0 `approved` · 4 `proposed` · 0 `in-progress` · 1
`deferred` · 0 `rejected` · 53 entregues. A PR #86 levou para `main` (`f1e2a8e`) a primeira tarefa direta da fila: quem
ainda não confirmou o e-mail já exporta os dados e exclui a conta. O CI passou nos seis jobs no SHA de merge, e o código
foi conferido em `main`. Nenhuma spec viva tem parte do corte no código. As duas descobertas de 2026-11-29 e o que elas
descartaram estão no [`AUDIT.md`](reference/AUDIT.md#descoberta-de-2026-11-29).

## Ordem recomendada

Só specs `approved`, em ordem de valor contra esforço. A fila está vazia desde a PR #85. A próxima sai da triagem das
`proposed` abaixo; se você aprovar uma só, a recomendação é `client-error-reporting` (P, sem serviço novo, liga ao coletor
que já existe), e depois `firebase-rules-deploy-ci`. O porquê está no
[`AUDIT.md`](reference/AUDIT.md#ordem-recomendada).

## Aguardando triagem

| spec | o quê | audiência | valor · esforço |
|------|-------|-----------|-----------------|
| [`client-error-reporting`](features/client-error-reporting.md) | erros do navegador chegam ao coletor | dx | médio · P |
| [`firebase-rules-deploy-ci`](features/firebase-rules-deploy-ci.md) | o CI publica regras e índices, com federação de identidade ou chave JSON | dx | médio · P |
| [`firestore-data-migrations`](features/firestore-data-migrations.md) | migrações de dados versionadas, simuladas antes de aplicar | dx | médio · M |
| [`last-used-sign-in-method`](features/last-used-sign-in-method.md) | selo "Usado da última vez" no método de login | produto | baixo · P |

## Em andamento

Nenhuma.

## Adiadas

- [`list-column-sorting`](features/list-column-sorting.md): ordenar a listagem inteira pelo cabeçalho da coluna. Esforço
  M (índice por campo e campo normalizado com preenchimento dos documentos). Das duas condições para voltar, uma se
  cumpriu (`undo-delete` entrou em `main`); falta decidir `firestore-data-migrations`, que faria o preenchimento.

## Rejeitadas

Nenhuma. Os quatro temas removidos em 2026-11-29 estão registrados no
[`AUDIT.md`](reference/AUDIT.md#removidas-do-backlog-por-decisão-do-usuário-2026-11-29), para o `/spec` não repropor.

## Tarefas diretas

As duas levas da rodada de 2026-11-28 entraram em `main` pela PR #81: `tooling-gates-hardening`, `docs-truth-sweep`,
`auth-session-hygiene`, `small-runtime-fixes` e `dev-runtime-resilience`. O detalhe está em
[Tarefas diretas entregues](reference/AUDIT.md#tarefas-diretas-entregues-sem-spec).

A primeira da leva de 2026-11-30, liberar a exportação e a exclusão de conta para quem ainda não confirmou o e-mail,
entrou em `main` pela PR #86 (`unverified-account-data-rights`). O que sobrou é o próximo trabalho, sem aprovação nem
infra:

1. Encerrar o temporizador do campo de código no fim de `secondFactorChallenge.test.tsx`. Ele derrubou o CI do merge da
   PR #82 com todos os testes passando; desde então não apareceu, mas a causa segue no arquivo.
2. Registrar na ROPA a coleção do código de confirmação e o e-mail que o leva.
3. Pôr um teto diário nos envios do código e juntar num lugar só o prazo de 10 minutos e o intervalo de 60 segundos.
4. Pequenas, P cada: apagar o desafio do código quando o admin exclui a conta; tirar a configuração de e-mail da app,
   que também não envia; declarar as dependências que o `packages/shared` usa; acertar no `FORKING.md` o destino do
   formulário de contato; não renderizar a home no 404 da landing; limpar o último anúncio do paginador.
5. Pequenas, P cada: o 404 de um ícone que a landing pede num caminho errado; a app sem a URL da API chamando a si
   mesma; o código cru do Firebase no aviso de login em `next dev` sem as variáveis.
6. Pequena, P: o `/spec --sync`, quando arquiva uma spec entregue que ninguém fechou, não escreve a linha dela no
   `CHANGELOG.md`.
7. Pequena, P, nova: o `SECURITY.md` e o `apps/api/CLAUDE.md` não citam o guard que a PR #86 criou para exportar e
   excluir, e a contagem de rotas sem guard que o `SECURITY.md` publica passou a contar duas a mais.

Sem spec aprovada, uma rodada autônoma começa pelo item 1: só teste, sem infra, e evita outro merge com CI vermelho. O
escopo com arquivos e o critério de pronto estão na [Ordem recomendada](reference/AUDIT.md#ordem-recomendada). Os
itens 1 a 6 foram reconferidos em `main` (`f1e2a8e`) e seguem abertos; dos arquivos deles, a PR #86 só mexeu no
`ConfirmEmailClient.tsx`, que o item 3 cita. Os itens 1 a 3 rodam juntos em workspaces separados, e os itens 4 a 6 também
([lotes](reference/AUDIT.md#lotes-das-tarefas-diretas)). A evidência está nos achados das PRs
[#81](reference/AUDIT.md#-achados-da-pr-81-2026-11-28), [#85](reference/AUDIT.md#-achados-da-pr-85-2026-11-30) e
[#86](reference/AUDIT.md#-achados-da-pr-86-2026-11-30).

## Precisam de decisão

1. As quatro `proposed` esperam a sua triagem. Sem nenhuma `approved`, o `/cycle` só roda tarefas diretas.

2. A tag `v1.0.0` ainda não existe: `git tag` e o remoto não têm nenhuma. Crie no commit de merge da PR #85 e publique
   só a tag (`git tag -a v1.0.0 cd94753 -m "v1.0.0"` e `git push origin v1.0.0`). O ciclo não cria tag nem faz push.

3. A PR #86 mudou o comportamento de duas rotas da API e não entrou no `CHANGELOG.md`, porque tarefa direta não entra
   uma a uma. A recomendação é manter a regra: a mudança não remove nada do SDK nem pede passo ao fork. Se você quiser
   esse tipo de mudança no changelog, a regra muda junto com o item 6 das tarefas diretas.

As decisões estacionadas seguem no [`AUDIT.md`](reference/AUDIT.md#decisões-estacionadas-51).

## Entregues

<details>
<summary>53 specs entregues e arquivadas junto da feature que as implementou</summary>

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
| `observability-logging` | 2026-11-28 (PR #82) | [spec](../docs/features/observability-logging/spec.md) |
| `social-sign-in-providers` | 2026-11-28 (PR #82; saiu do adiamento por pedido direto seu nesta rodada) | [spec](../docs/features/social-sign-in-providers/spec.md) |
| `account-security-mfa` | 2026-11-29 (PR #82; a E12 foi resolvida por pedido direto seu nesta rodada: a fatia 3, segundo fator, foi implementada na própria spec) | [spec](../docs/features/account-security-mfa/spec.md) |
| `international-billing` | 2026-11-29 (PR #82; a triagem foi resolvida por pedido direto seu nesta rodada, sem passar por `approved`; as três fatias entram desligadas, e o que só a sandbox da Stripe mostra está no `PRE-PRODUCTION.md`) | [spec](../docs/features/international-billing/spec.md) |
| `one-time-purchase` | 2026-11-29 (PR #82; saiu do adiamento por pedido direto seu nesta rodada; a E22 foi resolvida pela recomendação: o estorno total retira o acesso; entra em modo degradado, sem efeito até haver preço avulso no Dashboard da Stripe) | [spec](../docs/features/one-time-purchase/spec.md) |
| `checkout-return-sync` | 2026-11-29 (PR #83) | [spec](../docs/features/checkout-return-sync/spec.md) |
| `checkout-trial-promotion-codes` | 2026-11-29 (PR #84) | [spec](../docs/features/checkout-trial-promotion-codes/spec.md) |
| `organization-event-notifications` | 2026-11-30 (PR #85) | [spec](../docs/features/organization-event-notifications/spec.md) |
| `undo-delete` | 2026-11-30 (PR #85) | [spec](../docs/features/undo-delete/spec.md) |
| `unsaved-changes-guard` | 2026-11-30 (PR #85) | [spec](../docs/features/unsaved-changes-guard/spec.md) |
| `account-activity-history` | 2026-11-30 (PR #85) | [spec](../docs/features/account-activity-history/spec.md) |
| `core-versioning-fork-updates` | 2026-11-30 (PR #85) | [spec](../docs/features/core-versioning-fork-updates/spec.md) |

O detalhe de cada entrega (itens do corte, PRs, resultado do `/test`, derivas e passos manuais por fork) está em
[Entregues no registro de auditoria](reference/AUDIT.md#entregues).

</details>

---

`approved` 0 · `proposed` 4 · `in-progress` 0 · `deferred` 1 · `rejected` 0 · `superseded` 0 · entregues 53. Última
auditoria: 2026-11-30 (tarde), pós-PR #86, no [registro de auditoria](reference/AUDIT.md).

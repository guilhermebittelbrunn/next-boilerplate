# Backlog

A fila do que vamos desenvolver, em uma página. Cada linha aponta para a spec em [`features/`](features/), e toda spec
abre com um bloco **Resumo** (o quê, por quê, status e próximo passo). Como a pasta funciona: [`README.md`](README.md).
A evidência por trás desta fila (conferência de entregas, gates, achados, deriva) está no
[registro de auditoria](reference/AUDIT.md).

**Situação em 2026-11-29 (auditoria da noite):** 6 `approved` · 4 `proposed` · 0 `in-progress` · 1 `deferred` · 0
`rejected` · 47 entregues (`checkout-return-sync` fechada na branch da feature, aguardando merge). As cinco specs da PR #82 estão em `main` (`ce3f847`) e foram conferidas no código. O CI no SHA
desse merge reprovou num teste instável, não numa asserção; a decisão está em "Precisam de decisão". A primeira
descoberta do dia trouxe 10 specs; você triou as 10 e removeu quatro (cobrança por organização, várias organizações por
pessoa, desafio anti-bot no cadastro e segundo fator obrigatório para admin, que não voltam sem pedido seu). A segunda,
focada no que a pessoa usuária final sente, trouxe 6 specs `produto`, triadas no mesmo dia. O que as duas avaliaram e
descartaram está no [`AUDIT.md`](reference/AUDIT.md#descoberta-de-2026-11-29).

## Ordem recomendada

Só specs `approved`, em ordem de valor contra esforço. A cobrança que veio antes, `checkout-return-sync`, foi
entregue; `checkout-trial-promotion-codes` mexe no mesmo `billing.ts` e na mesma aba, então começa da branch dela depois
do merge. `undo-delete` altera o repositório
base que `list-column-sorting` (adiada) também altera. Quem pode rodar junto está nos
[lotes paralelos](reference/AUDIT.md#lotes-paralelos).

| # | spec | o quê | audiência | valor · esforço | para começar |
|---|------|-------|-----------|-----------------|--------------|
| 1 | [`checkout-trial-promotion-codes`](features/checkout-trial-promotion-codes.md) | dias de teste no metadado do preço e código promocional no checkout | produto | médio · P | `/analyze checkout-trial-promotion-codes` |
| 2 | [`organization-event-notifications`](features/organization-event-notifications.md) | o sino avisa convite aceito, remoção, nova propriedade e saída de membro | produto | médio · P | `/analyze organization-event-notifications` |
| 3 | [`undo-delete`](features/undo-delete.md) | "Desfazer" por 8 s no aviso de exclusão do recurso de referência | produto | médio · P | `/analyze undo-delete` |
| 4 | [`unsaved-changes-guard`](features/unsaved-changes-guard.md) | aviso antes de sair de formulário com alterações | produto | médio · P | `/analyze unsaved-changes-guard` |
| 5 | [`account-activity-history`](features/account-activity-history.md) | a pessoa vê o histórico da própria conta | produto | médio · P | `/analyze account-activity-history` |
| 6 | [`core-versioning-fork-updates`](features/core-versioning-fork-updates.md) | versão `1.0.0`, changelog próprio e roteiro de atualização do fork | dx | alto · M | `/analyze core-versioning-fork-updates` |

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
  M (índice por campo e campo normalizado com preenchimento dos documentos), disputa o repositório base com
  `undo-delete`, e o preenchimento combina com `firestore-data-migrations`.

## Rejeitadas

Nenhuma. Os quatro temas removidos em 2026-11-29 estão registrados no
[`AUDIT.md`](reference/AUDIT.md#removidas-do-backlog-por-decisão-do-usuário-2026-11-29), para o `/spec` não repropor.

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

O item 1 é direito do titular e é o primeiro da fila. Os nove itens foram reconferidos em `main` (`ce3f847`) na
auditoria da noite de 2026-11-29 e seguem abertos, inclusive os que caem em arquivos que a PR #82 mexeu. O ruído de log do cliente que
fecha a conexão saiu com [`observability-logging`](../docs/features/observability-logging/spec.md). A lista com a
evidência de cada item está nos [achados da PR #81](reference/AUDIT.md#-achados-da-pr-81-2026-11-28).

## Precisam de decisão

1. **O CI de `main` está vermelho desde a PR #82.** A execução no SHA de merge reprovou no `verify` com 1614 de 1614
   testes da `apps/app` passando: um temporizador do campo de código continua vivo depois do fim do arquivo
   `secondFactorChallenge.test.tsx` e derruba a tarefa. A PR passou nos seis checks. **Recomendação:** rodar de novo o
   `verify` do merge para ter `main` verde e abrir uma tarefa direta P para encerrar o temporizador no teste. Não
   reabre a spec: a capacidade está em `main`.
2. As quatro `proposed` seguem esperando a sua decisão quando a fila aprovada esvaziar.

As decisões estacionadas seguem no [`AUDIT.md`](reference/AUDIT.md#decisões-estacionadas-51).

## Entregues

<details>
<summary>47 specs entregues e arquivadas junto da feature que as implementou</summary>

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
| `checkout-return-sync` | 2026-11-29 (aguardando merge) | [spec](../docs/features/checkout-return-sync/spec.md) |

O detalhe de cada entrega (itens do corte, PRs, resultado do `/test`, derivas e passos manuais por fork) está em
[Entregues no registro de auditoria](reference/AUDIT.md#entregues).

</details>

---

`approved` 6 · `proposed` 4 · `in-progress` 0 · `deferred` 1 · `rejected` 0 · `superseded` 0 · entregues 47. Última
auditoria: 2026-11-29 (noite), pós-PR #82, no [registro de auditoria](reference/AUDIT.md).

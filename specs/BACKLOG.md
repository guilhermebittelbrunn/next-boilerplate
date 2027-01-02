# Backlog

A fila do que vamos desenvolver, em uma página. Cada linha aponta para a spec em [`features/`](features/), e toda spec
abre com um bloco **Resumo** (o quê, por quê, status e próximo passo). Como a pasta funciona: [`README.md`](README.md).
A evidência por trás desta fila (conferência de entregas, gates, achados, deriva) está no
[registro de auditoria](reference/AUDIT.md).

**Situação em 2026-12-17 (quinta auditoria do dia, na branch `feat/app-layout-single-domain`):** 0 `approved` · 4
`proposed` · 0 `in-progress` · 1 `deferred` · 0 `rejected` · 67 entregues. A `main` não mudou desde a PR #96. Seis
entregas estão fechadas nesta branch e aguardam merge: `app-layout-single-domain`, `single-layout-top-navigation`,
`landing-session-awareness`, a rodada 3 de `kickoff-market-fields`, `kickoff-app-layout-decision` e
`admin-user-view-shortcut`. A branch tem 51 commits, todos no remoto, e ainda não tem PR, então nunca passou pelo CI.

**Spec dirigida de 2026-12-17 (modo de uso):** seis specs entraram em triagem. Elas criam o modo de domínio único
(`NEXT_PUBLIC_APP_LAYOUT`), o caminho de volta à landing com a sessão visível, o atalho de suporte na lista de usuários,
a edição de preços no admin e a decisão do modo no kickoff. O fluxo foi validado pelo usuário num protótipo antes da
escrita, e a forma do domínio único (dois apps no mesmo domínio, por multi-zones) foi escolha dele. As quatro
que tratam do modo de uso foram entregues pelo `/cycle` no mesmo dia, nesta branch, e aguardam merge:
`app-layout-single-domain`, `single-layout-top-navigation`, `landing-session-awareness` e
`kickoff-app-layout-decision`. `admin-user-view-shortcut` foi entregue na mesma branch, no mesmo dia, e também aguarda
merge. `admin-plan-prices` continua proposta e não depende de nada.

## Ordem recomendada

Só specs `approved`, em ordem de valor contra esforço, respeitando `depends_on`. Nenhuma no momento: a fila sai da
triagem abaixo.

O modo de uso está completo nesta branch: [`kickoff-app-layout-decision`](../docs/features/kickoff-app-layout-decision/spec.md),
a última spec do conjunto, foi fechada nela em 2026-12-17. O próximo passo recomendado é abrir a PR (decisão 2 abaixo).

[`admin-user-view-shortcut`](../docs/features/admin-user-view-shortcut/spec.md) também foi fechada nesta branch em
2026-12-17. A próxima candidata é `admin-plan-prices`, que depende da Stripe de teste e mexe no SDK e na API; o lugar
dela é uma branch a partir de `main`, depois do merge. O motivo de cada posição e os lotes estão no
[`AUDIT.md`](reference/AUDIT.md#ordem-recomendada).

## Aguardando triagem

| spec | o quê | audiência | valor · esforço |
|------|-------|-----------|-----------------|
| [`client-error-reporting`](features/client-error-reporting.md) | erros do navegador chegam ao coletor | dx | médio · P |
| [`firebase-rules-deploy-ci`](features/firebase-rules-deploy-ci.md) | o CI publica regras e índices, com federação de identidade ou chave JSON | dx | médio · P |
| [`firestore-data-migrations`](features/firestore-data-migrations.md) | migrações de dados versionadas, simuladas antes de aplicar | dx | médio · M |
| [`admin-plan-prices`](features/admin-plan-prices.md) | admin muda o preço dos planos; a API cria o preço novo na Stripe e arquiva o antigo | produto | alto · M |

## Em andamento

Nenhuma no momento.

## Adiadas

- [`list-column-sorting`](features/list-column-sorting.md): ordenar a listagem inteira pelo cabeçalho da coluna. Esforço
  M (índice por campo e campo normalizado com preenchimento dos documentos). Das duas condições para voltar, uma se
  cumpriu (`undo-delete` entrou em `main`); falta decidir `firestore-data-migrations`, que faria o preenchimento.

## Rejeitadas

Nenhuma. Os quatro temas removidos em 2026-11-29 estão registrados no
[`AUDIT.md`](reference/AUDIT.md#removidas-do-backlog-por-decisão-do-usuário-2026-11-29), para o `/spec` não repropor.

## Tarefas diretas

A fila de 2026-12-02 (itens 1 a 9) entrou em `main` pela PR #89, inteira. O detalhe está em
[Entregas das PRs #89, #90 e #96](reference/AUDIT.md#entregas-das-prs-89-90-e-96-2026-12-02-a-2026-12-17).

O que sobra são as vinte tarefas abertas antes, renumeradas (eram a 10 a 29). Nenhuma foi fechada pelas PRs #90 e #96.
Todas são P, sem aprovação nem infra; as de tela pedem navegador no `/test`.

Achadas pelo `/test` de `last-used-sign-in-method`:

1. No login da app em 320 px, em espanhol, fazer os rótulos longos caberem no botão: "Recibir un enlace de acceso por
   correo" sai do botão e do cartão, e "Continuar con Microsoft" encosta na borda.
2. No cabeçalho da landing em 320 px, em espanhol, afastar o botão "Registrarse" do ícone do menu, em que ele hoje
   encosta.

Deixadas por [`ui-ux-design-review`](../docs/features/ui-ux-design-review/spec.md), com o escopo de cada uma na
[§7.1 do plano](../docs/features/ui-ux-design-review/analyze/plan.md#71-tarefas-diretas-para-o-backlogmd-esforço-p)
e nas sugestões do `/test`:

3. T8, design system: hover e envio iguais entre os campos, `aria-labelledby` no `Select` horizontal, `id` no
   `useAlert`.
4. T9, design system: sombra do botão, véu dos overlays e lista do `Select` em token.
5. T10, design system: `motion-reduce` nos chevrons e no switch, `ease-out` e saída curta nos overlays.
6. T11, primitivos sem consumidor e dependências: rótulos do `combobox` e do `command`, `date-fns` e ícones fora da
   landing.
7. T12, tabelas e listas do painel: links no lugar de `router.push`, filtros da auditoria na URL, e-mail que quebra.
8. T13, shell do painel: "Sair" com estado pendente, iniciais e marca por classe, `theme-color` pelo tema.
9. T14, títulos que quebram: `leading-tight`, `truncate` no badge, `text-balance` na landing.
10. T15, cabeçalho da landing no celular: marca longa, painel mobile com rolagem, `svh` na entrada e no cadastro.
11. T16, formulários e copy da landing: `spellCheck`, rótulos únicos, "Esqueci minha senha" sob o campo.
12. T17, SEO e conteúdo da landing: `x-default` no sitemap, cor das legais em token, preço em Geist Mono.
13. T18, performance fina: Geist Mono sem preload, cache do catálogo de preços, `next/dynamic` no banner de cookies.
14. T19, pequenos: "Buscar…" com reticência de um caractere no `Select`, fallback de iniciais no avatar.
15. Figura do hero com a captura real do produto (`showcase.jpg` com `next/image`), no lugar do `product-preview.tsx`.
16. `ButtonGroupText` com `border-input`, como os botões do grupo: hoje o miolo do grupo some (1,2:1).
17. Anel do campo inválido a 3:1: `ring-destructive/20` e `/40` medem 1,4:1 e 1,96:1.
18. Erro 503 com código desconhecido aparece em inglês ("503 - Service Unavailable") no painel em português.
19. O erro de e-mail já usado no cadastro da landing termina com "(Error code: <uuid>)". O rótulo é traduzido nos três
    idiomas; falta decidir se o identificador deve aparecer.
20. Depois de "Atualizar" no estado de erro, o foco cai no `body`.

As âncoras de cada uma, reconferidas em `39ea92b`, estão nos
[achados da rodada](reference/AUDIT.md#-achados-da-auditoria-de-2026-12-17-pós-pr-96).

Deixada por [`app-layout-single-domain`](../docs/features/app-layout-single-domain/spec.md), fora do corte por decisão
do plano:

21. Fluxo E2E (Playwright) do modo `single`: landing, sign-in, dashboard, entidades e admin no mesmo domínio. A suíte de
    hoje roda só no `split`. Detalhe nos
    [achados da segunda rodada de 2026-12-17](reference/AUDIT.md#-achados-da-auditoria-de-2026-12-17-tarde-na-branch-de-app-layout-single-domain).

Deixadas por [`single-layout-top-navigation`](../docs/features/single-layout-top-navigation/spec.md), na
"Conferência da entrega":

22. No menu recolhido do cabeçalho do `single`, em 390 px, abrir com o foco no primeiro link: hoje ele cai no seletor de
    idioma, o penúltimo item do painel.
23. Dar ao seletor compacto do admin um nome acessível que diga que é o seletor de ambiente; hoje anuncia só o nome da
    pessoa. Vale também para o popover do `split` no celular.

As duas estão nos
[achados da terceira rodada de 2026-12-17](reference/AUDIT.md#-achados-da-auditoria-de-2026-12-17-fim-da-tarde-na-branch-de-app-layout-single-domain).

Deixadas por [`kickoff-app-layout-decision`](../docs/features/kickoff-app-layout-decision/spec.md) e
[`kickoff-market-fields`](../docs/features/kickoff-market-fields/spec.md), na "Conferência da entrega":

24. Na tabela "O que você vai montar" do `docs/FORKING.md`, cobrir o modo `single`, que usa dois endereços (landing e
    API) em vez de três.
25. Incluir `NEXT_PUBLIC_WEB_URL` na lista de variáveis do bloco "Como o produto roda" que o kickoff gera no `single`.
26. Rodar `pnpm kickoff:test` no job `verify` do CI: hoje os 68 testes do kickoff só rodam à mão.
27. Fazer o servidor do kickoff anunciar a pasta real quando `KICKOFF_PRODUCT_DIR` aponta para outro lugar; hoje diz
    sempre `docs/product/`.

As quatro estão nos
[achados da quinta rodada de 2026-12-17](reference/AUDIT.md#-achados-da-auditoria-de-2026-12-17-22h-na-branch-de-app-layout-single-domain),
junto com uma nota sem tarefa: o `app.js` do formulário do kickoff não tem teste automatizado.

## Precisam de decisão

1. Triagem das quatro `proposed`. Recomendação: `admin-plan-prices` numa branch a partir de `main` depois do merge,
   com a Stripe de teste. Das três de 2026-11-29, se aprovar uma, a recomendação continua `client-error-reporting` (P, sem serviço novo), com os dois boundaries por
   segmento da app no corte, também depois do merge: esta branch alterou o `global-error.tsx` da app.
2. Abrir a PR de `feat/app-layout-single-domain`. A branch tem 51 commits e seis entregas (a de
   `admin-user-view-shortcut` ainda sem commit), está no remoto, sem PR, e nunca passou pelo CI. Recomendação: abrir
   a PR agora, antes de outra spec.
3. A rota `GET /api/auth/session` da landing, nova nesta branch, não passa pelo Arcjet, e as duas leituras que ela faz
   na API (`/auth/me` e `/account`) também não contam em nenhum limite de taxa. Quem forja a requisição fora do
   navegador provoca duas chamadas à API por requisição. Hoje o assunto está anotado só na spec entregue, e a parte 1
   do `/deliver` não o cobra. Recomendação: abrir uma tarefa direta para limitar as rotas `/api/*` da landing, ou ao
   menos registrar o risco no roteiro de segurança da entrega. Detalhe na
   [pendência 44](reference/AUDIT.md#pendências-vivas-sem-dono).
Três perguntas que se repetiam saíram desta lista e ficaram registradas, com a recomendação, nas
[decisões estacionadas](reference/AUDIT.md#decisões-estacionadas-51): a tag `v1.0.0`, que ainda não existe (E23); se
tarefa direta entra no `CHANGELOG.md` (E24); e o laço entre painel e login quando a API está fora do ar (E25). Elas não
voltam a esta página até você mexer.

## Entregues

<details>
<summary>70 specs entregues e arquivadas junto da feature que as implementou</summary>

| id | entregue em | spec arquivada |
|----|-------------|----------------|
| `purchase-withdrawal` | 2026-12-29 (aguardando merge) | [spec](../docs/features/purchase-withdrawal/spec.md) |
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
| `last-used-sign-in-method` | 2026-12-02 (PR #89; triagem resolvida por pedido direto seu em 2026-12-02) | [spec](../docs/features/last-used-sign-in-method/spec.md) |
| `ui-ux-design-review` | 2026-12-03 (PR #90) | [spec](../docs/features/ui-ux-design-review/spec.md) |
| `prelaunch-waitlist` | 2026-12-17 (PR #96) | [spec](../docs/features/prelaunch-waitlist/spec.md) |
| `kickoff-dossier-import` | 2026-12-17 (PR #96; depende de `kickoff-market-fields`, fechada em 2026-12-17) | [spec](../docs/features/kickoff-dossier-import/spec.md) |
| `plan-usage-limits` | 2026-12-17 (PR #96) | [spec](../docs/features/plan-usage-limits/spec.md) |
| `conversion-funnel-metrics` | 2026-12-17 (PR #96) | [spec](../docs/features/conversion-funnel-metrics/spec.md) |
| `lifecycle-emails` | 2026-12-17 (PR #96) | [spec](../docs/features/lifecycle-emails/spec.md) |
| `usage-credits` | 2026-12-17 (PR #96) | [spec](../docs/features/usage-credits/spec.md) |
| `app-layout-single-domain` | 2026-12-17 (aguardando merge; triagem resolvida por pedido direto seu em 2026-12-17) | [spec](../docs/features/app-layout-single-domain/spec.md) |
| `single-layout-top-navigation` | 2026-12-17 (aguardando merge; triagem resolvida por pedido direto seu em 2026-12-17) | [spec](../docs/features/single-layout-top-navigation/spec.md) |
| `landing-session-awareness` | 2026-12-17 (aguardando merge; triagem resolvida por pedido direto seu em 2026-12-17) | [spec](../docs/features/landing-session-awareness/spec.md) |
| `kickoff-market-fields` | 2026-12-17 (rodadas 1 e 2 na PR #96; rodada 3 aguardando merge) | [spec](../docs/features/kickoff-market-fields/spec.md) |
| `kickoff-app-layout-decision` | 2026-12-17 (aguardando merge; triagem resolvida por pedido direto seu em 2026-12-17) | [spec](../docs/features/kickoff-app-layout-decision/spec.md) |
| `admin-user-view-shortcut` | 2026-12-17 (aguardando merge; triagem resolvida por pedido direto seu em 2026-12-17) | [spec](../docs/features/admin-user-view-shortcut/spec.md) |
| `document-attachments` | 2026-12-23 (aguardando merge) | [spec](../docs/features/document-attachments/spec.md) |
| `landing-blog-content` | 2026-12-23 (aguardando merge) | [spec](../docs/features/landing-blog-content/spec.md) |
| `ai-provider-toolkit` | 2026-12-23 (aguardando merge) | [spec](../docs/features/ai-provider-toolkit/spec.md) |
| `background-job-queue` | 2026-12-23 (aguardando merge) | [spec](../docs/features/background-job-queue/spec.md) |
| `list-csv-import-export` | 2026-12-23 (aguardando merge) | [spec](../docs/features/list-csv-import-export/spec.md) |
| `security-alert-emails` | 2026-12-23 (aguardando merge) | [spec](../docs/features/security-alert-emails/spec.md) |
| `crud-code-generator` | 2026-12-23 (aguardando merge) | [spec](../docs/features/crud-code-generator/spec.md) |
| `list-bulk-actions` | 2026-12-23 (aguardando merge) | [spec](../docs/features/list-bulk-actions/spec.md) |
| `environment-doctor` | 2026-12-24 (aguardando merge) | [spec](../docs/features/environment-doctor/spec.md) |
| `client-dictionary-splitting` | 2026-12-24 (aguardando merge) | [spec](../docs/features/client-dictionary-splitting/spec.md) |
| `declared-data-retention` | 2026-12-24 (aguardando merge) | [spec](../docs/features/declared-data-retention/spec.md) |
| `brand-apply-command` | 2026-12-24 (aguardando merge) | [spec](../docs/features/brand-apply-command/spec.md) |
| `vercel-fork-provisioning` | 2026-12-24 (aguardando merge) | [spec](../docs/features/vercel-fork-provisioning/spec.md) |
| `production-smoke-check` | 2026-12-24 (aguardando merge) | [spec](../docs/features/production-smoke-check/spec.md) |
| `fork-setup-command` | 2026-12-24 (aguardando merge) | [spec](../docs/features/fork-setup-command/spec.md) |
| `stripe-catalog-setup` | 2026-12-24 (aguardando merge) | [spec](../docs/features/stripe-catalog-setup/spec.md) |
| `core-update-report` | 2026-12-24 (aguardando merge) | [spec](../docs/features/core-update-report/spec.md) |
| `legal-company-details` | 2026-12-24 (aguardando merge) | [spec](../docs/features/legal-company-details/spec.md) |
| `launch-locales` | 2026-12-24 (aguardando merge) | [spec](../docs/features/launch-locales/spec.md) |
| `cancellation-reasons-insight` | 2026-12-25 (aguardando merge) | [spec](../docs/features/cancellation-reasons-insight/spec.md) |
| `admin-weekly-digest` | 2026-12-25 (aguardando merge) | [spec](../docs/features/admin-weekly-digest/spec.md) |
| `emulator-seed-scenarios` | 2026-12-29 (aguardando merge) | [spec](../docs/features/emulator-seed-scenarios/spec.md) |
| `admin-user-overview` | 2026-12-29 (aguardando merge) | [spec](../docs/features/admin-user-overview/spec.md) |

O detalhe de cada entrega (itens do corte, PRs, resultado do `/test`, derivas e passos manuais por fork) está em
[Entregues no registro de auditoria](reference/AUDIT.md#entregues).
| `runtime-feature-flags` | 2026-12-23 (aguardando merge) | [spec](../docs/features/runtime-feature-flags/spec.md) |
| `admin-announcements` | 2026-12-23 (aguardando merge) | [spec](../docs/features/admin-announcements/spec.md) |
| `server-side-list-search` | 2026-12-23 | [spec](../docs/features/server-side-list-search/spec.md) (aguardando merge) |
| `in-app-feedback` | 2026-12-23 (aguardando merge) | [spec](../docs/features/in-app-feedback/spec.md) |
| `payment-event-recovery` | 2026-12-29 | [spec](../docs/features/payment-event-recovery/spec.md) (aguardando merge) |
| `environment-mismatch-guard` | 2026-12-30 (aguardando merge) | [spec](../docs/features/environment-mismatch-guard/spec.md) |
| `usage-limit-warnings` | 2026-12-29 (aguardando merge) | [spec](../docs/features/usage-limit-warnings/spec.md) |
| `signup-attribution` | 2026-12-29 (aguardando merge) | [spec](../docs/features/signup-attribution/spec.md) |
| `auth-email-send-cap` | 2026-12-29 (aguardando merge) | [spec](../docs/features/auth-email-send-cap/spec.md) |
| `organization-admin-role` | 2026-12-30 (aguardando merge) | [spec](../docs/features/organization-admin-role/spec.md) |
| `admin-user-invitation` | 2026-12-30 (aguardando merge) | [spec](../docs/features/admin-user-invitation/spec.md) |
| `compromised-password-check` | 2026-12-30 (aguardando merge) | [spec](../docs/features/compromised-password-check/spec.md) |

</details>

---

`approved` 0 · `proposed` 4 · `in-progress` 0 · `deferred` 1 · `rejected` 0 · `superseded` 0 · entregues 70. Última
auditoria: 2026-12-17 (quinta do dia, na branch `feat/app-layout-single-domain`), no
[registro de auditoria](reference/AUDIT.md).

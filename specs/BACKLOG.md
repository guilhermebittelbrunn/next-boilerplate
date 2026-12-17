# Backlog

A fila do que vamos desenvolver, em uma página. Cada linha aponta para a spec em [`features/`](features/), e toda spec
abre com um bloco **Resumo** (o quê, por quê, status e próximo passo). Como a pasta funciona: [`README.md`](README.md).
A evidência por trás desta fila (conferência de entregas, gates, achados, deriva) está no
[registro de auditoria](reference/AUDIT.md).

**Situação em 2026-12-04 (triagem do portfólio de forks):** 7 `approved` · 3 `proposed` · 0 `in-progress` · 1
`deferred` · 0 `rejected` · 55 entregues. As sete specs escritas hoje para o uso do core como base de um portfólio de
apps pequenos (validar antes de construir, cobrar por uso, medir funil e retenção) foram aprovadas na triagem, com as
decisões gravadas em cada spec. Três temas descartados antes foram reabertos; o motivo está no
[`AUDIT.md`](reference/AUDIT.md#spec-dirigida-de-2026-12-04-portfólio-de-forks). Da auditoria de 2026-12-02, pós-PR #88,
seguem valendo: duas entregas aguardam merge (`ui-ux-design-review` foi fechada na branch em 2026-12-03), o CI passou
nos seis jobs no merge da PR #88, e nenhuma spec viva tem parte do corte no código.

## Ordem recomendada

Só specs `approved`, em ordem de valor contra esforço, respeitando `depends_on`. Nenhuma no momento: as seis
aprovadas na triagem de 2026-12-04 que não estão em andamento (`prelaunch-waitlist`, `kickoff-dossier-import`,
`plan-usage-limits`, `conversion-funnel-metrics`, `lifecycle-emails` e `usage-credits`) foram fechadas na branch em
2026-12-17. A `kickoff-dossier-import` depende da `kickoff-market-fields`, que vai na mesma PR. A próxima vem da
triagem das specs em "Aguardando triagem". A ordem da triagem anterior e os arquivos disputados estão no
[`AUDIT.md`](reference/AUDIT.md#ordem-da-triagem-de-2026-12-04).

## Aguardando triagem

| spec | o quê | audiência | valor · esforço |
|------|-------|-----------|-----------------|
| [`client-error-reporting`](features/client-error-reporting.md) | erros do navegador chegam ao coletor | dx | médio · P |
| [`firebase-rules-deploy-ci`](features/firebase-rules-deploy-ci.md) | o CI publica regras e índices, com federação de identidade ou chave JSON | dx | médio · P |
| [`firestore-data-migrations`](features/firestore-data-migrations.md) | migrações de dados versionadas, simuladas antes de aplicar | dx | médio · M |

## Em andamento

- [`kickoff-market-fields`](features/kickoff-market-fields.md): implementada na branch, com o `/test` bloqueado por um
  defeito no formulário do kickoff (o preço de um plano novo soma o zero inicial depois de renomear o plano). Detalhe em
  [`STATE.md`](../docs/features/kickoff-market-fields/STATE.md).

## Adiadas

- [`list-column-sorting`](features/list-column-sorting.md): ordenar a listagem inteira pelo cabeçalho da coluna. Esforço
  M (índice por campo e campo normalizado com preenchimento dos documentos). Das duas condições para voltar, uma se
  cumpriu (`undo-delete` entrou em `main`); falta decidir `firestore-data-migrations`, que faria o preenchimento.

## Rejeitadas

Nenhuma. Os quatro temas removidos em 2026-11-29 estão registrados no
[`AUDIT.md`](reference/AUDIT.md#removidas-do-backlog-por-decisão-do-usuário-2026-11-29), para o `/spec` não repropor.

## Tarefas diretas

A fila de 2026-12-01 entrou em `main` pela PR #88: treze tarefas inteiras e a 11 pela metade (a app sem a URL da API
falha com erro de configuração, mas quem tem sessão no navegador ainda entra em laço no login). O detalhe está em
[Tarefas diretas entregues](reference/AUDIT.md#tarefas-diretas-entregues-sem-spec).

O que sobra é o próximo trabalho, sem aprovação nem infra, na ordem em que a auditoria recomenda rodar. Todas são P:

1. Apagar o segundo fator quando o admin exclui a conta, como a exclusão pela própria pessoa já faz, e registrar a
   coleção dele na ROPA.
2. Apagar o documento do código de confirmação quando a pessoa confirma pelo link, e corrigir a ROPA, que hoje descreve
   a sobra. Vem depois do item 1, porque os dois mexem na ROPA.
3. Sem a URL da API, impedir que o login com sessão no navegador entre em laço (o que faltou do item 11 anterior).
4. Usar o 404 localizado da landing em `/favicon.ico` e `/api`, que hoje mostram o 404 em inglês do Next.
5. Tirar a duplicação do seletor do gatilho do menu lateral entre o design system e o aviso de alterações.
6. Fazer o `@repo/shared` importar o dicionário pelo nome do pacote, não por caminho relativo.
7. Pôr no `AUTH-PANEL.md` o guard de exportar e excluir a conta, que o `SECURITY.md` já lista.
8. Tratar a URL da API ausente também na landing, mostrando os formulários como indisponíveis.

**Situação no fim do `/cycle` de 2026-12-02:** os itens 1 a 8 foram feitos na branch `fix/cycle-backlog-2026-12-02`,
todos com o `/test` aprovado, e aguardam merge; o `/spec --sync` depois do merge confere cada um em `main`. Ficaram em
três features: 1 e 2 em
[`account-erasure-purge-followups`](../docs/features/account-erasure-purge-followups/STATE.md), 3 e 8 em
[`api-url-missing-handling`](../docs/features/api-url-missing-handling/STATE.md), e 4 a 7 em
[`web-not-found-and-hygiene`](../docs/features/web-not-found-and-hygiene/STATE.md).

Tarefa nova da rodada, P, sem aprovação nem infra:

9. Fazer a raiz da landing respeitar o idioma escolhido antes: hoje `/` sempre leva para `/pt-br/` e regrava o cookie
   de idioma, mesmo depois de a pessoa ter navegado em inglês ou espanhol.

O item 9 também foi feito na mesma branch, em
[`web-root-locale-from-cookie`](../docs/features/web-root-locale-from-cookie/STATE.md), com o `/test` aprovado. A app
recebeu a mesma regra, porque o trecho do proxy é idêntico.

Tarefas novas, achadas pelo `/test` de `last-used-sign-in-method` e anteriores a ela. Cada uma é P, sem aprovação nem
infra, e pede navegador no `/test`:

10. No login da app em 320 px, em espanhol, fazer os rótulos longos caberem no botão: "Recibir un enlace de acceso por
    correo" sai do botão e do cartão, e "Continuar con Microsoft" encosta na borda.
11. No cabeçalho da landing em 320 px, em espanhol, afastar o botão "Registrarse" do ícone do menu, em que ele hoje
    encosta.

Tarefas novas, deixadas por [`ui-ux-design-review`](../docs/features/ui-ux-design-review/spec.md) (aguarda merge).
São os achados baixos do plano, com o escopo de cada uma na
[§7.1 do plano](../docs/features/ui-ux-design-review/analyze/plan.md#71-tarefas-diretas-para-o-backlogmd-esforço-p),
mais as sugestões do `/test`. Todas P, sem aprovação nem infra; as de tela pedem navegador no `/test`:

12. T8, design system: hover e envio iguais entre os campos, `aria-labelledby` no `Select` horizontal, `id` no
    `useAlert`.
13. T9, design system: sombra do botão, véu dos overlays e lista do `Select` em token.
14. T10, design system: `motion-reduce` nos chevrons e no switch, `ease-out` e saída curta nos overlays.
15. T11, primitivos sem consumidor e dependências: rótulos do `combobox` e do `command`, `date-fns` e ícones fora da
    landing.
16. T12, tabelas e listas do painel: links no lugar de `router.push`, filtros da auditoria na URL, e-mail que quebra.
17. T13, shell do painel: "Sair" com estado pendente, iniciais e marca por classe, `theme-color` pelo tema.
18. T14, títulos que quebram: `leading-tight`, `truncate` no badge, `text-balance` na landing.
19. T15, cabeçalho da landing no celular: marca longa, painel mobile com rolagem, `svh` na entrada e no cadastro.
20. T16, formulários e copy da landing: `spellCheck`, rótulos únicos, "Esqueci minha senha" sob o campo.
21. T17, SEO e conteúdo da landing: `x-default` no sitemap, cor das legais em token, preço em Geist Mono.
22. T18, performance fina: Geist Mono sem preload, cache do catálogo de preços, `next/dynamic` no banner de cookies.
23. T19, pequenos: "Buscar…" com reticência de um caractere no `Select`, fallback de iniciais no avatar.
24. Figura do hero com a captura real do produto (`showcase.jpg` com `next/image`), no lugar do `product-preview.tsx`.
25. `ButtonGroupText` com `border-input`, como os botões do grupo: hoje o miolo do grupo some (1,2:1).
26. Anel do campo inválido a 3:1: `ring-destructive/20` e `/40` medem 1,4:1 e 1,96:1.
27. Erro 503 com código desconhecido aparece em inglês ("503 - Service Unavailable") no painel em português.
28. O erro de e-mail já usado no cadastro da landing termina com "(Error code: <uuid>)" sem rótulo traduzido.
29. Depois de "Atualizar" no estado de erro, o foco cai no `body`.

Fora das tarefas 10 em diante, a fila fica vazia até o merge. O escopo com arquivos, o critério de pronto e as
dependências estão na [fila do `AUDIT.md`](reference/AUDIT.md#a-fila-para-uma-rodada-autônoma). A evidência está nos
achados das rodadas de [2026-12-01](reference/AUDIT.md#-achados-da-pr-88-2026-12-01) e
[2026-12-02](reference/AUDIT.md#-achados-da-rodada-fixcycle-backlog-2026-12-02).

## Precisam de decisão

1. As três `proposed` de 2026-11-29 seguem esperando triagem. Se aprovar uma só, a recomendação continua
   `client-error-reporting` (P, sem serviço novo), depois `firebase-rules-deploy-ci`.
2. Spec a escrever: dicionário por idioma e por app no cliente. Hoje o cliente recebe os três idiomas de todos os
   apps; o ganho estimado é de ~45 KB gzip na landing e ~40 KB no painel, e mexe em mais de 130 chamadores. Saiu do
   corte de `ui-ux-design-review` (§7.3 do plano). Recomendação: rodar `/spec` com essa ideia depois do merge.

Três perguntas que se repetiam saíram desta lista e ficaram registradas, com a recomendação, nas
[decisões estacionadas](reference/AUDIT.md#decisões-estacionadas-51): a tag `v1.0.0`, que ainda não existe (E23); se
tarefa direta entra no `CHANGELOG.md` (E24); e o laço entre painel e login quando a API está fora do ar (E25). Elas não
voltam a esta página até você mexer.

## Entregues

<details>
<summary>61 specs entregues e arquivadas junto da feature que as implementou</summary>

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
| `last-used-sign-in-method` | 2026-12-02 (triagem resolvida por pedido direto seu em 2026-12-02; aguarda merge) | [spec](../docs/features/last-used-sign-in-method/spec.md) |
| `ui-ux-design-review` | 2026-12-03 (aguardando merge) | [spec](../docs/features/ui-ux-design-review/spec.md) |
| `prelaunch-waitlist` | 2026-12-17 (aguardando merge) | [spec](../docs/features/prelaunch-waitlist/spec.md) |
| `kickoff-dossier-import` | 2026-12-17 (aguardando merge; depende de `kickoff-market-fields`, na mesma PR) | [spec](../docs/features/kickoff-dossier-import/spec.md) |
| `plan-usage-limits` | 2026-12-17 (aguardando merge) | [spec](../docs/features/plan-usage-limits/spec.md) |
| `conversion-funnel-metrics` | 2026-12-17 (aguardando merge) | [spec](../docs/features/conversion-funnel-metrics/spec.md) |
| `lifecycle-emails` | 2026-12-17 (aguardando merge) | [spec](../docs/features/lifecycle-emails/spec.md) |
| `usage-credits` | 2026-12-17 (aguardando merge) | [spec](../docs/features/usage-credits/spec.md) |

O detalhe de cada entrega (itens do corte, PRs, resultado do `/test`, derivas e passos manuais por fork) está em
[Entregues no registro de auditoria](reference/AUDIT.md#entregues).

</details>

---

`approved` 0 · `proposed` 3 · `in-progress` 1 · `deferred` 1 · `rejected` 0 · `superseded` 0 · entregues 61. Última
auditoria: 2026-12-02, pós-PR #88, no [registro de auditoria](reference/AUDIT.md).

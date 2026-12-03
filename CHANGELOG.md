# Changelog do core

As versões do boilerplate. Cada versão tem uma tag `vX.Y.Z` no Git. O fork lê de qual versão partiu no
`version` do `package.json` da raiz, que ele não edita, e segue o roteiro de atualização em
[`docs/FORKING.md`](docs/FORKING.md#atualizar-a-partir-do-core).

O core derivou do next-forge 5.2.3. O histórico daquele projeto está em
[`docs/NEXT-FORGE-CHANGELOG.md`](docs/NEXT-FORGE-CHANGELOG.md).

## Como a versão sobe

- **Major** (`2.0.0`): o fork precisa mudar código próprio para continuar funcionando. Exemplos: export,
  ação ou campo do `@repo/sdk` removido ou renomeado; rota da API removida; campo de documento renomeado;
  variável de ambiente nova sem a qual a app não sobe.
- **Minor** (`1.1.0`): funcionalidade nova que não quebra o fork, inclusive quando pede passo manual
  (índice, regra, backfill, variável opcional). É o caso normal de uma spec entregue.
- **Patch** (`1.0.1`): correção ou documentação, sem passo manual.

## Como cortar uma versão

1. Numa branch, renomeie `## [Não lançado]` para `## [X.Y.Z] - AAAA-MM-DD`, abra um `## [Não lançado]`
   vazio acima e suba o `version` do `package.json` da raiz.
2. Depois do merge, crie a tag no commit de merge e publique só a tag:
   `git tag -a vX.Y.Z <sha-do-merge> -m "vX.Y.Z"` e `git push origin vX.Y.Z`.

O `/spec --close` acrescenta a linha de cada spec entregue em `## [Não lançado]`. Cortar a versão e criar a
tag é sempre manual.

## [Não lançado]

### Adicionado

- Indicação do último método de login usado ([`last-used-sign-in-method`](docs/features/last-used-sign-in-method/spec.md))

### Corrigido

- Revisão de UI/UX e performance do front-end do core ([`ui-ux-design-review`](docs/features/ui-ux-design-review/spec.md))

### O que o fork precisa fazer

- O `biome.jsonc` passou a proibir, em `apps/**`, o import pelos barrels
  `@repo/design-system/components/ui` e `@repo/design-system/components/form/hookform`: eles levavam
  bibliotecas pesadas para toda rota. Depois do merge, o `pnpm check` reprova cada import desses que o fork
  tiver nas telas próprias. Troque pelo arquivo do componente (por exemplo,
  `@repo/design-system/components/ui/button`). Os testes em `__tests__` continuam liberados.
- O cadastro da landing virou página estática: defina `NEXT_PUBLIC_API_URL` no ambiente do build da `web`,
  senão a página sai com o aviso de cadastro indisponível no lugar do formulário.

## [1.0.0] - 2026-11-30

Primeira versão do core. Reúne as 53 specs entregues até aqui, agrupadas por área. O detalhe de cada uma
(itens do corte, PRs, resultado do `/test`, derivas) está em
[Entregues, no registro de auditoria](specs/reference/AUDIT.md#entregues). Tarefas diretas (correções sem
spec) não aparecem uma a uma; estão em
[Tarefas diretas entregues](specs/reference/AUDIT.md#tarefas-diretas-entregues-sem-spec).

### Adicionado

#### Autenticação e sessão

- Recuperação de senha e verificação de e-mail ([`auth-recovery-verification`](docs/features/auth-recovery-verification/spec.md))
- Renovação deslizante da sessão ([`session-refresh`](docs/features/session-refresh/spec.md))
- Entrar com link enviado por e-mail ([`magic-link-sign-in`](docs/features/magic-link-sign-in/spec.md))
- Métodos de login vinculados à conta ([`linked-sign-in-methods`](docs/features/linked-sign-in-methods/spec.md))
- Confirmação do e-mail por código no cadastro ([`signup-email-verification`](docs/features/signup-email-verification/spec.md))
- Login com GitHub e Microsoft, ligados por configuração ([`social-sign-in-providers`](docs/features/social-sign-in-providers/spec.md))
- MFA, sessões ativas e política de senha ([`account-security-mfa`](docs/features/account-security-mfa/spec.md))

#### Conta

- Área de conta e preferências do usuário ([`account-settings`](docs/features/account-settings/spec.md))
- Troca de e-mail do titular ([`account-email-change`](docs/features/account-email-change/spec.md))
- Área de conta para o admin (perfil, senha e preferências) ([`admin-own-account`](docs/features/admin-own-account/spec.md))
- Direitos do titular: exportar dados e excluir conta ([`data-rights-lgpd`](docs/features/data-rights-lgpd/spec.md))
- Onboarding pós-cadastro ([`onboarding-flow`](docs/features/onboarding-flow/spec.md))
- Último acesso do usuário ([`user-activity-tracking`](docs/features/user-activity-tracking/spec.md))
- Atividade da conta visível para a própria pessoa ([`account-activity-history`](docs/features/account-activity-history/spec.md))

#### Organizações

- Organizações, membros e convites ([`teams-organizations`](docs/features/teams-organizations/spec.md))
- Transferir a propriedade da organização, com a saída do dono e a trilha da equipe ([`organization-ownership-transfer`](docs/features/organization-ownership-transfer/spec.md))
- Notificações dos eventos da organização ([`organization-event-notifications`](docs/features/organization-event-notifications/spec.md))

#### Cobrança

- Assinatura Stripe de ponta a ponta ([`billing-subscription`](docs/features/billing-subscription/spec.md))
- Acesso por plano espelhado na API ([`plan-entitlements`](docs/features/plan-entitlements/spec.md))
- Página de preços a partir do catálogo da Stripe ([`pricing-page-catalog`](docs/features/pricing-page-catalog/spec.md))
- Cobrança internacional opcional (imposto, moeda por região e formas de pagamento) ([`international-billing`](docs/features/international-billing/spec.md))
- Compra avulsa com acesso vitalício ([`one-time-purchase`](docs/features/one-time-purchase/spec.md))
- Confirmar a assinatura na volta do checkout, sem depender só do webhook ([`checkout-return-sync`](docs/features/checkout-return-sync/spec.md))
- Período de teste e código promocional no checkout ([`checkout-trial-promotion-codes`](docs/features/checkout-trial-promotion-codes/spec.md))

#### Painel e admin

- Home do painel com widgets ([`dashboard-home`](docs/features/dashboard-home/spec.md))
- Métricas de atividade na home do admin ([`admin-analytics-dashboard`](docs/features/admin-analytics-dashboard/spec.md))
- Seção de billing na home do admin ([`admin-billing-insights`](docs/features/admin-billing-insights/spec.md))
- Central de notificações no app ([`in-app-notifications`](docs/features/in-app-notifications/spec.md))
- Canal de contato e suporte que entrega a mensagem ([`contact-support-channel`](docs/features/contact-support-channel/spec.md))
- Conta como página de configurações e padrão único de página nas telas internas ([`app-internal-ux-polish`](docs/features/app-internal-ux-polish/spec.md))
- Telas de formulário do painel centralizadas e com altura do conteúdo ([`app-form-layout-centered`](docs/features/app-form-layout-centered/spec.md))
- Desfazer exclusão no recurso de referência ([`undo-delete`](docs/features/undo-delete/spec.md))
- Aviso de alterações não salvas nos formulários ([`unsaved-changes-guard`](docs/features/unsaved-changes-guard/spec.md))

#### Dados e API

- Acesso ao Firestore via Admin SDK e security rules aplicáveis ([`firestore-admin-access`](docs/features/firestore-admin-access/spec.md))
- Endurecimento da borda da API: headers/CSP, rate limit e CORS ([`api-hardening`](docs/features/api-hardening/spec.md))
- Paginação por cursor no BaseRepository e no SDK ([`cursor-pagination`](docs/features/cursor-pagination/spec.md))
- Trilha de auditoria de ações sensíveis ([`audit-log`](docs/features/audit-log/spec.md))
- Níveis na trilha de auditoria (sensível e informativo) ([`audit-log-levels`](docs/features/audit-log-levels/spec.md))
- Upload de arquivos e storage ([`file-upload-storage`](docs/features/file-upload-storage/spec.md))
- E-mails transacionais traduzidos ([`transactional-emails`](docs/features/transactional-emails/spec.md))

#### Qualidade e operação

- Pipeline de CI no GitHub Actions ([`ci-pipeline`](docs/features/ci-pipeline/spec.md))
- Emulador do Firebase, seed e primeiro admin ([`firebase-emulator-seed`](docs/features/firebase-emulator-seed/spec.md))
- Testes E2E e acessibilidade automatizada ([`e2e-testing`](docs/features/e2e-testing/spec.md))
- Emulador de Cloud Storage e testes das security rules ([`storage-emulator-rules-tests`](docs/features/storage-emulator-rules-tests/spec.md))
- Acessibilidade: allowlist do axe zerada e testes no design system ([`accessibility-conformance`](docs/features/accessibility-conformance/spec.md))
- Observabilidade: erros, tracing e logs estruturados ([`observability-logging`](docs/features/observability-logging/spec.md))

#### Fork, marca e entrega

- Marca num lugar só e roteiro de criação de fork ([`brand-config`](docs/features/brand-config/spec.md))
- Consentimento de cookies e Consent Mode ([`cookie-consent`](docs/features/cookie-consent/spec.md))
- Modelos de conformidade: RoPA, incidente, subprocessadores e backup ([`compliance-docs-kit`](docs/features/compliance-docs-kit/spec.md))
- Core aprovado na parte 1 da entrega (validação de segurança) ([`delivery-security-review`](docs/features/delivery-security-review/spec.md))
- Core aprovado na parte 2 da entrega (infra e hardening) ([`delivery-infra-hardening`](docs/features/delivery-infra-hardening/spec.md))
- Core aprovado na parte 3 da entrega (celular, 404, desempenho e SEO) ([`delivery-product-quality`](docs/features/delivery-product-quality/spec.md))
- Versão do core, changelog próprio e roteiro de atualização dos forks ([`core-versioning-fork-updates`](docs/features/core-versioning-fork-updates/spec.md))

### Removido

- `.autorc`, a configuração de release automático do next-forge. Um `auto shipit` rodado por engano
  reescrevia este arquivo e tentava publicar o pacote no npm.
- `bin` e `files` do `package.json` da raiz, que descreviam um CLI inexistente neste repositório. O
  `package.json` da raiz passou a ser `"private": true`.

### O que o fork precisa fazer

Para um fork derivado antes da 1.0.0 (o `package.json` dele diz `5.2.3`):

- Depois do merge, confira o `version` do `package.json` da raiz: deve dizer `1.0.0`. Se o fork tinha
  trocado esse campo, volte ao valor do core.
- Publique as regras e os índices do Firestore: [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md) §1. O
  índice do §1.2 passou a servir também à atividade da conta.
- Em base que já tem dados, rode `pnpm --filter api backfill-instants` (§1.4) e
  `pnpm --filter api backfill-audit-levels` (§1.12).
- Compare as variáveis de ambiente novas (`git diff <partida> v1.0.0 -- '*.env.example'`) com a referência
  em [`docs/FORKING.md`](docs/FORKING.md) §8.
- Serviços opt-in, só se o fork liga: Cloud Storage (§6), Stripe (§12), link por e-mail (§15), membros e
  convites (§16), GitHub e Microsoft (§20), TOTP (§21), todos em `docs/PRE-PRODUCTION.md`.
- Apague o `.autorc` e o `bin`/`files` do `package.json`, se ainda estiverem lá. O merge já os remove
  quando o fork não mexeu neles.
- Se o fork apagou ou reescreveu o `CHANGELOG.md`, como mandava a tabela de resíduos antiga, o merge
  conflita nele. Fique com o do core: `git checkout v1.0.0 -- CHANGELOG.md`.
- Contrato do `@repo/sdk`: a 1.0.0 é a linha de base. Quebras passam a ser listadas a partir da próxima
  versão.

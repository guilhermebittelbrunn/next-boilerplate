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
  (índice, regra, migração de dados, variável opcional). É o caso normal de uma spec entregue.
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

- Avisar a lista de espera que o produto abriu ([`waitlist-launch-announcement`](docs/features/waitlist-launch-announcement/spec.md))
- Editar o preço dos planos pelo admin ([`admin-plan-prices`](docs/features/admin-plan-prices/spec.md))
- Erros do navegador no mesmo coletor dos erros do servidor ([`client-error-reporting`](docs/features/client-error-reporting/spec.md))
- Regras e índices do Firebase publicados pelo CI, opt-in ([`firebase-rules-deploy-ci`](docs/features/firebase-rules-deploy-ci/spec.md))
- Contas de exemplo com assinatura, créditos e equipe ([`emulator-seed-scenarios`](docs/features/emulator-seed-scenarios/spec.md))
- Desistir da compra dentro do prazo legal, com reembolso ([`purchase-withdrawal`](docs/features/purchase-withdrawal/spec.md))
- Ficha do usuário no painel do admin ([`admin-user-overview`](docs/features/admin-user-overview/spec.md))
- Papel de administrador dentro da organização ([`organization-admin-role`](docs/features/organization-admin-role/spec.md))
- Admin convida o usuário em vez de criar a senha dele ([`admin-user-invitation`](docs/features/admin-user-invitation/spec.md))
- Comparação de telas do playground para mudanças no design system ([`design-system-visual-regression`](docs/features/design-system-visual-regression/spec.md))
- `pnpm test:changed` roda só os testes que alcançam o que a branch mudou ([`docs/TESTING.md`](docs/TESTING.md))
- `pnpm delivery:specs` cria no backlog do fork as cinco specs da etapa de entrega ([`docs/delivery/README.md`](docs/delivery/README.md))
- Seleção múltipla e ações em lote nas listagens ([`list-bulk-actions`](docs/features/list-bulk-actions/spec.md))
- Diagnóstico do ambiente por comando ([`environment-doctor`](docs/features/environment-doctor/spec.md))
- Indicação do último método de login usado ([`last-used-sign-in-method`](docs/features/last-used-sign-in-method/spec.md))
- Lista de espera na landing, com consentimento registrado e contagem no admin ([`prelaunch-waitlist`](docs/features/prelaunch-waitlist/spec.md))
- O /kickoff reconhece um dossiê de validação pronto e escreve as specs a partir dele ([`kickoff-dossier-import`](docs/features/kickoff-dossier-import/spec.md))
- Limites numéricos por plano, para freemium com teto e convite ao upgrade ([`plan-usage-limits`](docs/features/plan-usage-limits/spec.md))
- Funil visita, cadastro e pagamento medido no GA4 e resumido no admin ([`conversion-funnel-metrics`](docs/features/conversion-funnel-metrics/spec.md))
- E-mails de boas-vindas e de reengajamento, com descadastro, e os avisos de cobrança da Stripe ligados ([`lifecycle-emails`](docs/features/lifecycle-emails/spec.md))
- Créditos por uso, com compra de pacote, débito atômico na API e extrato ([`usage-credits`](docs/features/usage-credits/spec.md))
- Modo de uso com um domínio só (flag split/single) ([`app-layout-single-domain`](docs/features/app-layout-single-domain/spec.md))
- Área logada com cabeçalho de site no modo single ([`single-layout-top-navigation`](docs/features/single-layout-top-navigation/spec.md))
- Landing que reconhece a sessão e caminho de volta ao site ([`landing-session-awareness`](docs/features/landing-session-awareness/spec.md))
- Mercado e monetização no kickoff.json, com o formato versionado como contrato ([`kickoff-market-fields`](docs/features/kickoff-market-fields/spec.md))
- Kickoff decide e registra o modo de uso do fork antes das specs ([`kickoff-app-layout-decision`](docs/features/kickoff-app-layout-decision/spec.md))
- Atalho "Ver conta" na lista de usuários do admin ([`admin-user-view-shortcut`](docs/features/admin-user-view-shortcut/spec.md))
- Anexos de documentos com envio direto ao bucket ([`document-attachments`](docs/features/document-attachments/spec.md))
- Blog da landing em MDX, com SEO pronto ([`landing-blog-content`](docs/features/landing-blog-content/spec.md))
- Geração de texto por IA pela API, com streaming, teto diário e débito em créditos, opcional ([`ai-provider-toolkit`](docs/features/ai-provider-toolkit/spec.md))
- Tarefas em segundo plano com nova tentativa ([`background-job-queue`](docs/features/background-job-queue/spec.md))
- Importar e exportar listagens em CSV ([`list-csv-import-export`](docs/features/list-csv-import-export/spec.md))
- Chaves de recurso ligadas pelo admin, sem deploy ([`runtime-feature-flags`](docs/features/runtime-feature-flags/spec.md))
- Avisos de segurança da conta por e-mail ([`security-alert-emails`](docs/features/security-alert-emails/spec.md))
- Gerador de CRUD por comando ([`crud-code-generator`](docs/features/crud-code-generator/spec.md))
- Avisos do admin para todos no painel ([`admin-announcements`](docs/features/admin-announcements/spec.md))
- Busca que enxerga a listagem inteira ([`server-side-list-search`](docs/features/server-side-list-search/spec.md))
- Sugestão ou problema enviado de dentro do painel, com lista no admin ([`in-app-feedback`](docs/features/in-app-feedback/spec.md))
- Prazos de retenção que valem de verdade ([`declared-data-retention`](docs/features/declared-data-retention/spec.md))
- Aplicar a marca do kickoff no produto ([`brand-apply-command`](docs/features/brand-apply-command/spec.md))
- Projetos e variáveis da Vercel por comando ([`vercel-fork-provisioning`](docs/features/vercel-fork-provisioning/spec.md))
- Conferência do produto no ar por comando ([`production-smoke-check`](docs/features/production-smoke-check/spec.md))
- Preparar o fork com um comando ([`fork-setup-command`](docs/features/fork-setup-command/spec.md))
- Catálogo da Stripe criado a partir do kickoff ([`stripe-catalog-setup`](docs/features/stripe-catalog-setup/spec.md))
- Relatório de atualização do core para o fork ([`core-update-report`](docs/features/core-update-report/spec.md))
- Dados da empresa nas páginas legais ([`legal-company-details`](docs/features/legal-company-details/spec.md))
- Escolher os idiomas que o produto publica ([`launch-locales`](docs/features/launch-locales/spec.md))
- Por que as pessoas cancelam, no painel do admin ([`cancellation-reasons-insight`](docs/features/cancellation-reasons-insight/spec.md))
- Resumo semanal do produto por e-mail ([`admin-weekly-digest`](docs/features/admin-weekly-digest/spec.md))
- Recuperar eventos de pagamento perdidos ([`payment-event-recovery`](docs/features/payment-event-recovery/spec.md))
- A API recusa credencial de produção em preview e para de vender com chave de teste em produção ([`environment-mismatch-guard`](docs/features/environment-mismatch-guard/spec.md))
- Aviso antes de bater no limite do plano ([`usage-limit-warnings`](docs/features/usage-limit-warnings/spec.md))
- De onde vieram os cadastros ([`signup-attribution`](docs/features/signup-attribution/spec.md))
- Teto de e-mails de acesso por conta ([`auth-email-send-cap`](docs/features/auth-email-send-cap/spec.md))
- Índice que falta no Firestore reprova o teste antes da publicação ([`firestore-index-coverage`](docs/features/firestore-index-coverage/spec.md))
- Relatos de violação da CSP no log da API, e bloqueio da política da landing por variável ([`csp-violation-reports`](docs/features/csp-violation-reports/spec.md))
- Aviso quando outra pessoa já alterou o registro ([`concurrent-edit-protection`](docs/features/concurrent-edit-protection/spec.md))
- Recusa de senha comum ou vazada no cadastro, na redefinição, na troca e na criação pelo admin ([`compromised-password-check`](docs/features/compromised-password-check/spec.md))
- Saber quando o e-mail não chegou ([`email-delivery-status`](docs/features/email-delivery-status/spec.md))
- Dependência sem uso ou não declarada reprova o CI (`pnpm unused`) ([`unused-code-gate`](docs/features/unused-code-gate/spec.md))
- Migrações de dados versionadas para o Firestore ([`firestore-data-migrations`](docs/features/firestore-data-migrations/spec.md))

### Alterado

- Lista de usuários do admin e seletor de personificação por página, com busca por e-mail completo ([`admin-users-pagination`](docs/features/admin-users-pagination/spec.md))
- O `vercel.json` de cada app só libera deploy da branch `production`; PR e merge na `main` não gastam mais a cota
- O `pnpm vercel:provision` define `production` como branch de produção dos projetos que cria

### Corrigido

- Revisão de UI/UX e performance do front-end do core ([`ui-ux-design-review`](docs/features/ui-ux-design-review/spec.md))
- A ficha do usuário mostra a situação do reembolso de quem desistiu da compra, e um convite pendente não esconde mais as ações da lista de usuários

### O que o fork precisa fazer

- `admin-users-pagination`: publique os dois índices de `user` antes do deploy e suba API e app juntos ([`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md) §1.18). Quebra no SDK: `apiClient.user.list` e `GET /users` passam a responder `{ items, nextCursor }`
- `firestore-data-migrations`: depois do deploy, rode `pnpm --filter api migrate`, confira o projeto e as contagens e
  repita com `--apply --project=<id>` ([`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md) §1.4). Os comandos
  `backfill-*` saíram; isto substitui o passo que a 1.0.0 mandava rodar com eles.
- `waitlist-launch-announcement`: opcional, só para quem liga a lista de espera. Defina `CRON_SECRET`, `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` na `api`, configure a Resend e faça um deploy novo para registrar o cron (`docs/PRE-PRODUCTION.md`, item 22).
- `admin-plan-prices`: com chave restrita da Stripe, dar escrita em preços, produtos e portal, e medir a troca na sandbox ([`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md))
- `client-error-reporting`: opcional. Com `SENTRY_DSN` nos três projetos, faça um deploy novo de `app` e `web`, que
  leem a variável no build (`docs/PRE-PRODUCTION.md`, item 11).
- `firebase-rules-deploy-ci`: opcional. Para o CI publicar regras e índices, crie a identidade e as variáveis do
  [`docs/FORKING.md`](docs/FORKING.md#publicar-regras-e-índices-pelo-ci) e proteja a `main`; leia antes
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md) §1.15 e §1.17.
- `purchase-withdrawal`: inscrever os eventos `refund.*` no webhook, ajustar a chave restrita, decidir `BILLING_WITHDRAWAL_DAYS`, definir `NEXT_PUBLIC_APP_SUPPORT_EMAIL` e agendar `/cron/jobs` (`docs/PRE-PRODUCTION.md`)
- `environment-mismatch-guard`: ⚠️ **muda o comportamento de quem publica na Vercel.** Produção com chave de teste da
  Stripe para de vender: checkout, compra avulsa e portal respondem `PAYMENTS_NOT_CONFIGURED`, e o que é pago continua
  fechado. Para demonstrar com chave de teste, defina `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"` na `apps/api`.
  Preview, ambiente customizado ou `vercel dev` com chave real não sobe mais: troque a chave antes de atualizar.
  Opcional: `FIREBASE_PRODUCTION_PROJECT_ID` no ambiente Preview da `apps/api` recusa o preview que aponta para o banco de
  produção. Ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 12.
- `admin-user-invitation`: publique o índice de TTL de `userInvitation` e confira e-mail e `NEXT_PUBLIC_APP_URL` na
  `apps/api`; ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), seção 1.15.
- `firestore-index-coverage`: a suíte da `apps/api` passa a reprovar consulta sem índice declarado, inclusive nos
  repositórios do fork; a falha imprime o bloco para `firestore.indexes.json`. Publique os índices e confira as duas
  exceções num projeto real; ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md) §1.16.
- `csp-violation-reports`: preencha `NEXT_PUBLIC_API_URL` na landing e no painel e inclua as duas origens em
  `CORS_ORIGIN`. `CSP_ENFORCEMENT_ENABLED` é nova e opcional na `web`; ligue só depois de ler os relatos
  (item 10 do [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md)).
- `compromised-password-check`: a consulta ao Pwned Passwords nasce ligada e não pede chave. Confirme os termos do
  serviço e preencha o item 14 de [`docs/SUBPROCESSORS.md`](docs/SUBPROCESSORS.md), ou desligue com
  `PWNED_PASSWORDS_ENABLED="false"` na `apps/api`.
- Deploy só pela branch `production`. Antes de trazer esta versão, crie a branch
  (`git push origin main:production`) e troque a branch de produção dos três projetos na Vercel (Settings →
  Environments → Production → Branch Tracking). Sem isso nada mais vai ao ar; ver
  [`docs/FORKING.md`](docs/FORKING.md#publicar).
- `security-alert-emails`: nenhuma variável nova. Com a Resend configurada, os avisos passam a sair sozinhos.
  Confira o domínio verificado, `NEXT_PUBLIC_APP_URL` na `apps/api` e o índice de `auditEvent` publicado; ver
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), seção 3 sobre o domínio de e-mail.
- `crud-code-generator`: cada recurso criado com `pnpm crud` acrescenta um índice a `firestore.indexes.json`.
  Publique-o antes de usar a listagem; ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md).
- `server-side-list-search`: busca da listagem de `entity` no servidor. Publique os índices do Firestore, suba a API antes do app e
  aplique as migrações de dados (`pnpm --filter api migrate`, e de novo com `--apply --project=<id>`), nesta ordem
  ([`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md) §1.13). A busca de `entity` passa a olhar só o nome,
  pelo começo de cada palavra: deixa de achar pela descrição e pelo meio da palavra.
- `declared-data-retention`: ⚠️ a próxima publicação de índices, feita por qualquer motivo, liga a TTL e apaga em
  massa o que já venceu, sem volta e com cobrança por exclusão. Vale para o passo do `usage-credits` abaixo. Antes,
  leia [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md) §1.13, conte os vencidos e faça backup do que interessa.
  Publique as regras primeiro, num comando separado. Sem faturamento, use
  `pnpm firestore:indexes:free-plan --project <project-id>`.
- `production-smoke-check`: depois de publicar, rode `pnpm --silent run production:smoke` contra os endereços do
  produto; ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 26.
- O `biome.jsonc` passou a proibir, em `apps/**`, o import pelos barrels
  `@repo/design-system/components/ui` e `@repo/design-system/components/form/hookform`: eles levavam
  bibliotecas pesadas para toda rota. Depois do merge, o `pnpm check` reprova cada import desses que o fork
  tiver nas telas próprias. Troque pelo arquivo do componente (por exemplo,
  `@repo/design-system/components/ui/button`). Os testes em `__tests__` continuam liberados.
- O cadastro da landing virou página estática: defina `NEXT_PUBLIC_API_URL` no ambiente do build da `web`,
  senão a página sai com o aviso de cadastro indisponível no lugar do formulário.
- `prelaunch-waitlist`: variável nova e opcional `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` na `apps/api` e na
  `apps/web`. Vazia, nada muda. Para ligar a lista de espera, defina `"true"` nas duas, com Resend,
  `NEXT_PUBLIC_WEB_URL` e `ARCJET_KEY` na `apps/api`; passos em
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 22.
- `plan-usage-limits`: variável nova e opcional `ENTITY_FREE_LIMIT` na `apps/api`. Vazia, nada muda; um inteiro
  a partir de 0 liga o teto do gratuito no `entity` de demonstração, e só com a Stripe configurada. Os tetos reais
  do fork vão em `planLimits()` (`apps/api/(shared)/lib/plan-limits.ts`); ver
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 12.
- `conversion-funnel-metrics`: a app passa a enviar `begin_checkout` e `purchase` ao GA4. Quem usa GA4 marca
  `purchase` como evento principal e confere uma compra de teste no DebugView; ver
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 19.
- `lifecycle-emails`: o `apps/api/vercel.json` passou a agendar `GET /cron/reengagement` uma vez por dia. Sem
  `CRON_SECRET`, a rota responde `503 CRON_NOT_CONFIGURED` e a Vercel registra o cron como falho todo dia; é
  esperado. Quem não quer o cron tira o bloco `crons` do `vercel.json` do fork.
- `lifecycle-emails`: variáveis novas e opcionais na `apps/api`: `CRON_SECRET`, `REENGAGEMENT_EMAILS_ENABLED` e
  `REENGAGEMENT_INACTIVE_DAYS` (padrão 30). Vazias, nenhum e-mail de retorno sai. Para ligar, siga
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 23 (domínio da Resend, índice e base legal na ROPA).
- `lifecycle-emails`: o boas-vindas passa a sair sozinho para quem confirma a conta, sempre que a Resend está
  configurada. Ligue também os e-mails de cobrança da Stripe no Dashboard, com o link para o Customer Portal;
  ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 12.
- `usage-credits`: índice composto novo `creditEntry (userId ASC, createdAt DESC)` em `firestore.indexes.json`.
  Publique com `npx -y firebase-tools@latest deploy --only firestore:indexes`; sem ele, o extrato de créditos
  responde `503 PAGINATION_INDEX_MISSING`. Ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 24.
- `usage-credits`: variável nova e opcional `ENTITY_CREDIT_COST` na `apps/api`. Vazia, criar `entity` não debita
  nada; um inteiro positivo liga o débito de demonstração, e só com a Stripe configurada.
- `usage-credits` (quebra de tipo no SDK): `OneTimeProductDTO` ganhou o campo obrigatório `credits: number | null`.
  Quem só lê o DTO não muda nada; quem monta o objeto à mão (mock de teste, mapper próprio) acrescenta
  `credits: null`, senão o `typecheck` reprova.
- `conversion-funnel-metrics` (quebra de tipo no SDK): `CheckoutConfirmationDTO` ganhou os campos obrigatórios
  `amountTotal`, `currency` e `priceId`, e `BillingSummaryDataDTO` ganhou `conversion`. Quem só lê esses DTOs não muda
  nada; mock ou mapper que monta o objeto à mão reprova no `typecheck` até acrescentar os campos.
- `app-layout-single-domain`: variável nova e opcional `NEXT_PUBLIC_APP_LAYOUT` na `apps/api`, na `apps/app` e na
  `apps/web`, com o mesmo valor nas três. Vazia ou `split`, nada muda. Com `single`, a landing serve também o painel
  no mesmo domínio e a home logada passa a `/{locale}/dashboard`; a `apps/web` passa a exigir `APP_ZONE_URL` (só
  servidor, lida no build) com a URL do deploy da `apps/app`, e os projetos na Vercel pedem os passos de
  [`docs/FORKING.md`](docs/FORKING.md), seção "Um domínio só", e o item 25 do
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md).
- `document-attachments`: quem usa bucket libera o CORS para `POST`, aplica a regra de `storage.lifecycle.json` e faz as provas em bucket real ([`PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 6).
- `ai-provider-toolkit`: variáveis novas e opcionais na `apps/api`: `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`,
  `AI_CREDIT_COST` e `AI_DAILY_LIMIT`. Sem chave e modelo, nada muda. Para ligar, siga
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 26.
- `background-job-queue`: defina `CRON_SECRET` na `apps/api`; sem ele o envio que falha não é repetido. Ver
- `background-job-queue`: índice composto novo `job (status ASC, createdAt DESC)` em `firestore.indexes.json`;
  publique antes de abrir `/admin/jobs`. Mesmo item.
- `in-app-feedback`: índice composto novo `feedback (status ASC, createdAt DESC)` em `firestore.indexes.json`.
  Publique com `npx -y firebase-tools@latest deploy --only firestore:indexes`; sem ele, o filtro por situação em
  `/admin/feedback` não lista. Ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), §1.13.
- `payment-event-recovery`: com a cobrança ligada, definir `CRON_SECRET` na `apps/api` e fazer o deploy para registrar o cron (`docs/PRE-PRODUCTION.md`, item 12)
- `usage-limit-warnings`: variável nova e opcional `CREDITS_LOW_BALANCE` na `apps/api`. Vazia, só o aviso de 80% do limite
  funciona; um número liga o aviso de saldo baixo. Ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md).
- `usage-limit-warnings` (quebra no SDK e nos repositórios): `CreditBalanceDTO` ganhou o campo obrigatório `low`, e
  `createWithinLimit` e `restoreWithinLimit` mudaram de retorno. Mock ou repositório próprio do fork reprova no
  `typecheck` até ser ajustado.
- `email-delivery-status`: opcional. Para ligar, cadastre o endpoint de webhook no Resend, grave
  `RESEND_WEBHOOK_SECRET` na `apps/api` e publique os índices do Firestore; ver
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), seção 3, "Situação de entrega do e-mail".
- `unused-code-gate`: depois de atualizar, rode `pnpm unused` e declare ou remova o que ele apontar nas dependências do fork. Código do fork que monta o `AuthProvider` do `@repo/auth` direto precisa passar os alertas, ou usar o `AuthProviderWithAlerts` do design system

### Alterado

- Enviar ao navegador só o idioma e o app em uso ([`client-dictionary-splitting`](docs/features/client-dictionary-splitting/spec.md))
- `vercel-fork-provisioning`: nada é obrigatório. Quem for usar o `pnpm vercel:provision` segue o item 26 do
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md) para prová-lo numa conta real.
- `fork-setup-command`: os três `.env.example` passam a listar `NEXT_PUBLIC_DEFAULT_LOCALE`, opcional (vazio é pt-br); nada em `docs/PRE-PRODUCTION.md`.
- `stripe-catalog-setup`: fork que cobra pode criar produtos, preços, webhook e portal com
  `pnpm --filter api stripe-setup` (simulação; `--apply` escreve, chave real pede `--allow-live-mode`). O segredo do
  webhook aparece uma vez e vai para `STRIPE_WEBHOOK_SECRET` na `apps/api`. Ver
  [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 12.
- `legal-company-details`: variáveis novas e opcionais na `apps/web`: `NEXT_PUBLIC_COMPANY_*`, `NEXT_PUBLIC_DPO_*`,
  `NEXT_PUBLIC_PRIVACY_UPDATED_AT` e `NEXT_PUBLIC_TERMS_UPDATED_AT`. Vazias, as páginas legais ficam como estavam.
  Preencha no projeto da landing e faça um deploy; ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md).
- `launch-locales`: só se desligar algum idioma, definir `NEXT_PUBLIC_LAUNCH_LOCALES` em `api`, `app` e `web` e publicar os três de novo (item 26 do [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md)).
- `cancellation-reasons-insight`: ligue a pergunta de motivo do cancelamento no Customer Portal da Stripe, em sandbox e
  em live ([`PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), item 12, passo 2). `BillingSummaryDataDTO` ganhou o campo
  obrigatório `cancellations`: mock ou mapper que monta o objeto à mão reprova no `typecheck` até acrescentá-lo.
- `admin-weekly-digest`: só se o fork liga o resumo, preencher `WEEKLY_DIGEST_RECIPIENTS` e `CRON_SECRET` na
  `apps/api` (`docs/PRE-PRODUCTION.md` §30).
- `auth-email-send-cap`: nenhuma variável, índice ou regra nova. Num projeto Firebase real, meça a validade dos
  links de redefinição e de acesso; ver [`docs/PRE-PRODUCTION.md`](docs/PRE-PRODUCTION.md), seção 8.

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

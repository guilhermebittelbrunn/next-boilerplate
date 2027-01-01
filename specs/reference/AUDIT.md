# Registro de auditoria do backlog

Material de trabalho do `/spec --sync` (skill [`spec-audit`](../../.claude/skills/spec-audit/SKILL.md)). Aqui fica
tudo o que a auditoria mede e que não é a fila em si: conferência de entregas, gates, lotes paralelos, decisões
estacionadas, deriva, contradições entre documento e código, achados e pendências. Quem quer saber **o que vem a
seguir** lê o [`BACKLOG.md`](../BACKLOG.md); este arquivo é a evidência por trás dele.

Até 2026-11-24 este conteúdo morava dentro do próprio `specs/BACKLOG.md`. O histórico das rodadas anteriores está em
`git log -- specs/BACKLOG.md`.

> **Última rodada:** 2026-12-17 (22h), **auditoria completa** (`/spec --sync`, passo 1 do `/cycle`), a quinta do dia,
> na branch `feat/app-layout-single-domain`, com o `HEAD` em `3144287` e o working tree limpo no começo da rodada. A
> `origin/main` continua em `39ea92b` (PR #96). A branch tem 51 commits sobre ela, está igual ao remoto e não tem PR. As
> âncoras de código das seções que esta rodada tocou valem para `3144287`.
>
> **O que mudou nesta rodada:**
> 1. **Nenhuma PR entrou em `main`.** Chegaram duas entregas, as duas fechadas pelo `/spec --close` nesta branch: a
>    rodada 3 de `kickoff-market-fields` e `kickoff-app-layout-decision` (`docs/features/<slug>/spec.md`, `status: done`,
>    `PR: pendente de merge`). Sem PR não há merge nem CI a conferir (§3.1), e nenhuma foi reaberta. **Transições de
>    status: 0. Arquivamentos: 0.** Ficam 6 specs vivas (5 `proposed`, 1 `deferred`) e 66 arquivadas. Ver
>    [Contadores](#contadores).
> 2. **Deriva causada pelas entregas:** os 12 arquivos que elas alteraram fora de `docs/features/` e `specs/` foram
>    cruzados com o que as seis specs vivas citam. Três âncoras andaram, pelas 8 linhas que o §0 do `docs/FORKING.md`
>    ganhou e pelas 2 do `CHANGELOG.md`, e foram corrigidas em `firebase-rules-deploy-ci` e `firestore-data-migrations`.
>    Ver [Deriva](#âncoras-relidas-em-2026-12-17-22h-na-branch-de-app-layout-single-domain).
> 3. **Gates sem `--force`:** 30 de 30 tarefas, 29 do cache, em 1,8 s; 550 arquivos e 6687 testes, os mesmos da rodada
>    da noite, porque nada em `apps/` ou `packages/` mudou. `pnpm kickoff:test` deu 68 de 68. O `test:emulator` não
>    rodou: a porta 8080 segue com o emulador de outra sessão. Ver [Gates](#gates-medidos-nesta-auditoria).
> 4. **#1 decidida: `admin-user-view-shortcut`**, nesta branch, com o parecer de que o certo seria abrir a PR antes
>    (D6). Ver [Ordem recomendada](#ordem-recomendada).
> 5. **Lotes:** a vista a partir de `main` passou a 5 elegíveis de 6, com o mesmo lote 1; na branch, as duas specs do
>    kickoff saíram da conta. Ver [Lotes paralelos](#lotes-paralelos).
> 6. **Achados:** dois fechados na branch (o defeito do foco de `kickoff-market-fields` e a contradição do
>    `kickoff.schema.json` sobre `product.mode`) e seis novos: os quatro que o `/spec --close` de
>    `kickoff-app-layout-decision` deixou na conferência sem casa no backlog, os testes do kickoff fora do CI e a frase de
>    aprovação que envelheceu. Ver
>    [achados das 22h](#-achados-da-auditoria-de-2026-12-17-22h-na-branch-de-app-layout-single-domain).
>
> **Rodada da noite de 2026-12-17, resumida:** na mesma branch, com o `HEAD` em `a42f439`. Nenhuma PR em `main`;
> `landing-session-awareness` chegou fechada pelo `/spec --close` e ficou aguardando merge; 0 transições; 2 âncoras
> corrigidas e um fato novo em `admin-user-view-shortcut`; gates sem `--force` verdes (30 de 30, 21 do cache, 8 min 37 s,
> 6687 testes); #1 decidida `kickoff-app-layout-decision`, entregue em seguida, depois da rodada 3 de
> `kickoff-market-fields`; pendência 44 e decisão D7. O texto completo está na versão deste arquivo em `3144287`.
>
> **Rodada do fim da tarde de 2026-12-17, resumida:** na mesma branch, com o `HEAD` em `80c4407`. Nenhuma PR em `main`;
> `single-layout-top-navigation` chegou fechada pelo `/spec --close` e ficou aguardando merge; 0 transições; 3 âncoras
> corrigidas e fatos novos em quatro specs vivas; gates sem `--force` verdes (30 de 30, 18 do cache, 24 s, 6622 testes);
> #1 decidida `landing-session-awareness`, entregue em seguida; tarefas diretas 22 e 23. O texto completo está na versão
> deste arquivo em `a42f439`.
>
> **Rodada da tarde de 2026-12-17, resumida:** na mesma branch, com o `HEAD` em `3262c2b`. Nenhuma PR em `main`;
> `app-layout-single-domain` chegou fechada pelo `/spec --close` e ficou aguardando merge; 0 transições; 7 âncoras
> corrigidas em duas specs vivas; gates sem `--force` verdes (30 de 30, 24 do cache, 15 s, 6571 testes); #1 decidida
> `single-layout-top-navigation`, entregue em seguida; pendência 43 e quatro achados novos. O texto completo está na
> versão deste arquivo em `80c4407`.
>
> **Rodada da manhã de 2026-12-17 (pós-PR #96), resumida:** feita na branch `guilhermebittelbrunn/local-simple-mode`, com
> o `HEAD` igual a `origin/main` em `39ea92b`. Confirmou o merge e o CI verde das PRs #89, #90 e #96 e das oito specs
> arquivadas por elas; `kickoff-market-fields` ficou `in-progress`, com o código em `main` e o `/test` bloqueado; 15
> âncoras corrigidas em dez specs vivas; gates com `--force` verdes (30 de 30 em 2 min 48 s, 6471 testes); lotes
> recalculados com as seis specs novas; dez achados fechados pela PR #89 e três pendências novas (40 a 42). O texto
> completo está na versão deste arquivo em `0aab21e`.
>
> **Rodada de 2026-12-02 (pós-PR #88), resumida:** a PR #88 entrou em `main` (`7e250fa`) com quatro features de tarefa
> direta; o CI de merge passou nos seis jobs (`gh run 46669838191`); 0 transições; nenhuma deriva de referência; gates
> verdes com JDK 21 (30 de 30 tarefas e 348 de 348 no emulador); a fila foi remontada com 8 itens. O texto completo está
> na versão deste arquivo em `39ea92b`.
>
> **Rodada de 2026-12-01 (pós-PR #87), resumida:** a PR #87 entrou em `main` (`e0932a1`) com `second-factor-test-timer`
> e `email-code-daily-cap`; o CI de merge passou nos seis jobs (`gh run 46517766331`); 0 transições; nenhuma deriva de
> referência; gates verdes numa execução só (30 de 30 em 2 min 15 s); a fila foi remontada com 14 itens. O texto completo
> está na versão deste arquivo em `7e250fa`.
>
> **Rodadas anteriores:** 2026-12-17 (noite), na branch de `app-layout-single-domain` (versão em `3144287`); 2026-12-17 (fim da tarde), na mesma branch (versão em `a42f439`); 2026-12-17 (tarde), na mesma branch (versão em `80c4407`); 2026-12-17 (manhã), pós-PR #96 (versão em `0aab21e`); 2026-12-02, pós-PR #88 (versão em `39ea92b`); 2026-12-01, pós-PR #87 (versão em `7e250fa`); 2026-11-30 (tarde), pós-PR #86 (versão em `e0932a1`); 2026-11-30 (meio-dia), pós-PR #85, cujo
> texto completo está na versão deste arquivo em `f1e2a8e`; 2026-11-29 (23h), auditoria completa pós-PR #84, cujo texto está na versão deste arquivo em
> `cd94753`; 2026-11-29 (fim da noite), pós-PR #83 (versão em `554d832`); 2026-11-29 (noite), pós-PR #82 (versão em `53e2732`); 2026-11-28 (noite), pós-PR #81 (versão em
> `ce3f847`); 2026-11-28 (manhã), pós-PR #79 (versão em `ebd8e54`); 2026-11-27, pós-PR #78, feita na branch de design
> (versão em `48c4995`); 2026-11-26, pós-PR #76 (versão em `6943ce9`); 2026-11-25, pós-PR #75 (versão em
> `a13768c`); 2026-11-24, pós-PR #74 (versão em `b7f9124`); 2026-11-23 (noite), pós-PR #73 (versão em `c58f2ef`);
> 2026-11-23 (fim da tarde), pós-PR #72 (versão em `5829ea3`); 2026-11-23 (tarde), pós-PR #71 (versão em `18288c9`);
> 2026-11-23 (manhã), pós-PR #65 (versão em `a391d1c`); 2026-11-23 (madrugada), pós-PR #64 (versão em `afb5b35`);
> 2026-11-19, pós-PR #63 (versão em `388a453`); e mais de cinquenta rodadas desde a semeadura de 2026-08-21. Até
> 2026-11-24 o texto de cada rodada morava em `specs/BACKLOG.md` (`git log -- specs/BACKLOG.md`).

## Spec dirigida de 2026-12-04 (portfólio de forks)

Pedido direto do usuário: o core passa a ser a base de um portfólio de apps pequenos, cada um validado antes de ser
construído, num repositório de prototipação separado que entrega ao fork um `kickoff.json`, `screens/`, `research/` e
`founder/`. Os comandos desse repositório ficaram fora; entrou só o que o core precisa. Pesquisa em
[`research/portfolio-validation-and-monetization.md`](research/portfolio-validation-and-monetization.md). Nenhuma spec
desta rodada tem parte do corte no código; o inventário de cada uma está na seção "O que já existe no repo".

### Descartes reabertos com argumento novo

| tema | descarte anterior | por que reabriu | spec |
|------|-------------------|-----------------|------|
| Waitlist / captura de lead | 2/10, "decisão do fork" | num portfólio, toda ideia valida antes de construir; a lista vira a primeira tarefa de todo fork. Prevalência não mudou | [`prelaunch-waitlist`](../../docs/features/prelaunch-waitlist/spec.md) |
| Metering / limites de uso / créditos | 2/10, fora do corte de `plan-entitlements` | o plano pede créditos e freemium como modelos de primeira classe; `one-time-purchase` entregou checkout e webhook reaproveitáveis | [`usage-credits`](../../docs/features/usage-credits/spec.md), [`plan-usage-limits`](../../docs/features/plan-usage-limits/spec.md) |
| Eventos de produto além de `sign_up` e `generate_lead` | "o funil depende do produto de cada fork" | o evento de pagamento não depende de domínio; só ele entrou | [`conversion-funnel-metrics`](../../docs/features/conversion-funnel-metrics/spec.md) |
| Jobs agendados · preferências de e-mail e descadastro | "infra sem consumidor"; "o core só manda transacional" | o e-mail de retorno a inativos é o consumidor do job e não é transacional | [`lifecycle-emails`](../../docs/features/lifecycle-emails/spec.md) |

### Avaliadas e não especificadas

| tema | por que ficou de fora |
|------|------------------------|
| Pré-venda na landing antes do app | exige checkout sem conta e resgate no cadastro, ou cartão salvo e cobrança adiada (modo `setup`); nenhuma referência do painel entrega. **Decisão do usuário na triagem de 2026-12-04:** fica fora de `prelaunch-waitlist`, o caminho documentado é um Payment Link da Stripe, e vira spec própria só quando um fork medir que a lista de espera não basta |
| Churn, MRR e coortes calculados no admin | a Stripe Billing analytics já calcula, com exportação; `conversion-funnel-metrics` só documenta onde ler |
| E-mails próprios de pagamento falho, fim de trial e cartão vencendo | a Stripe manda configurado no Dashboard; `lifecycle-emails` só manda ligar |
| Base de ajuda / FAQ gerada do produto | a landing já tem FAQ com JSON-LD (`apps/web/app/[locale]/(home)/components/faq.tsx:16-60`), editado pelo dicionário, e o link opcional `NEXT_PUBLIC_DOCS_URL`; conteúdo é trabalho de cada fork, e blog/CMS já está descartado como decisão de fork |
| `INCIDENT-RESPONSE` | já existe em `docs/INCIDENT-RESPONSE.md` |
| Anúncios (AdSense) | servir anúncio no EEE, Reino Unido e Suíça exige CMP certificada pelo Google com TCF, já descartada por arrastar serviço pago; o Consent Mode do core nega os sinais de anúncio (`packages/analytics/consent.ts:80`, `:93-95`). O modo `simple` existe para o fork que quiser pôr a tag |
| Comandos do repositório de prototipação (ideia, triagem, mercado, preço, SEO, marca, decisão, `/graduate`) | fora do escopo do core por decisão do usuário |

### Triagem do usuário (2026-12-04)

As sete specs passaram a `approved`. As decisões estão na seção "Decisões" de cada spec; em resumo: pré-venda fora da
lista de espera (Payment Link da Stripe documentado); contrato do kickoff em JSON Schema versionado; `founder/`
versionado no fork, com aviso de repositório privado; lista de espera sem confirmação dupla obrigatória e ligada por
variável opcional; créditos da pessoa, recusa `402`, saldo negativo no estorno; tetos do freemium em arquivo no código
com os `lookup_key` da Stripe, recusa `403`; reengajamento desligado por padrão, 30 dias, base legal registrada pelo
fork na ROPA. Seguem não confirmados, e nos riscos das specs: se o legítimo interesse serve ao reengajamento e se
crédito pré-pago de uso interno tem exigência da regulação brasileira de pagamentos.

### Ordem da triagem de 2026-12-04

| # | spec | `depends_on` | `contends_on` | com quem disputa |
|---|------|--------------|---------------|------------------|
| 1 | `kickoff-market-fields` | — | `scripts/kickoff/documents.mjs`, `scripts/kickoff/public/app.js` | ninguém |
| 1 | `prelaunch-waitlist` | — | `packages/sdk/src/client/index.ts`, `apps/web/env.ts`, `firestore.indexes.json` | `usage-credits` (barril do SDK) |
| 3 | `kickoff-dossier-import` | `kickoff-market-fields` | `.claude/commands/kickoff.md`, `.claude/agents/estrategista-produto.md`, `.gitignore` | ninguém |
| 4 | `plan-usage-limits` | — | `apps/api/(shared)/lib/plan-access.ts`, `packages/sdk/src/types/payments/plan-access.ts`, `PlanGate.tsx` | ninguém |
| 5 | `conversion-funnel-metrics` | — | `packages/analytics/events.ts`, `apps/api/(shared)/lib/billing-summary.ts` | ninguém |
| 6 | `lifecycle-emails` | — | `apps/api/vercel.json`, `apps/api/env.ts`, `packages/sdk/src/types/user/user.ts` | ninguém |
| 7 | `usage-credits` | — | webhook de pagamentos, `apps/api/(shared)/lib/billing.ts`, `packages/sdk/src/client/index.ts` | `prelaunch-waitlist` (barril do SDK) |

Critério: valor contra esforço, e `depends_on` respeitado. As duas de valor alto vêm primeiro e não disputam arquivo
entre si. `kickoff-dossier-import` só depois de `kickoff-market-fields`, porque lê o formato novo. Entre as médio · M, a
de freemium vem antes porque completa um modelo de monetização que o core já tem pela metade; funil e e-mails não
dependem de nada e podem rodar em paralelo com ela. `usage-credits` fecha a fila por ser G e mexer no checkout e no
webhook; ela e `prelaunch-waitlist` alteram o barril do SDK e não devem rodar ao mesmo tempo.

## Descoberta de 2026-11-29

Rodada de descoberta do `/spec` (sem argumento), na branch `guilhermebittelbrunn/spec-backlog-discovery`, sobre
`ce3f847` (PR #82). Não é auditoria: nenhum status de spec entregue mudou, e a conferência das cinco specs da PR #82 fica
para o próximo `/spec --sync`. Saldo: **10 specs novas, todas `proposed`**, e quatro notas de pesquisa novas em
[`research/`](research/).

**Contadores depois da triagem e da remoção:** `approved` 3 · `proposed` 3 · `in-progress` 0 · `deferred` 0 ·
`rejected` 0 · `superseded` 0 · `done` (arquivadas) 46. Das 10 specs da rodada ficaram 6 (quatro foram removidas, ver
abaixo): por audiência, `produto` 1 · `dx` 4 · `confianca` 1; por esforço, P 4 · M 2; por valor, alto 1 · médio 5.

### Triagem do usuário (2026-11-29)

| spec | decisão | registro |
|------|---------|----------|
| `admin-mfa-enforcement` | removida | aprovada na triagem e depois removida a pedido do usuário, no mesmo dia |
| `checkout-return-sync` | `approved` | sem mudança de corte |
| `checkout-trial-promotion-codes` | `approved` | dias de teste num metadado do preço na Stripe (recomendação adotada) |
| `core-versioning-fork-updates` | `approved` | numeração começa em `1.0.0` com uma entrada-resumo única; o `/spec --close` passa a escrever a entrada do changelog. A mudança no `.claude` fica para o `/develop` da spec |
| `client-error-reporting` | `proposed` | sem mudança |
| `firebase-rules-deploy-ci` | `proposed` | Workload Identity Federation como caminho principal e chave JSON como alternativa (recomendação adotada) |
| `firestore-data-migrations` | `proposed` | sem mudança; o texto deixou de citar `organization-billing` como motivo |
| `organization-billing` | removida | o usuário pediu para remover a tarefa |
| `signup-bot-challenge` | removida | o usuário não quer desafio anti-bot no core |
| `multiple-organizations` | removida | dependia de `organization-billing` |

### Removidas do backlog por decisão do usuário (2026-11-29)

Os quatro arquivos foram apagados antes de qualquer commit, a pedido do usuário. Esta lista faz o papel que um arquivo
`rejected` faria em `features/`: **nenhum `/spec` deve repropor estes temas**, nem com outro nome, sem um pedido novo
do usuário.

- **Cobrança por organização** (plano e assinatura da organização em vez da pessoa): removida em 2026-11-29.
- **Várias organizações por pessoa** (troca de organização, organização com nome): removida em 2026-11-29.
- **Desafio anti-bot no cadastro** (Turnstile, reCAPTCHA ou equivalente no formulário): removido em 2026-11-29.
- **Segundo fator obrigatório para admin** (exigir TOTP ativo para usar o painel admin): removido em 2026-11-29, depois
  de aprovado na triagem.

A pesquisa que sustentava os três segue em
[`research/organization-billing-and-workspaces.md`](research/organization-billing-and-workspaces.md) e
[`research/admin-mfa-and-signup-abuse.md`](research/admin-mfa-and-signup-abuse.md), como registro.

### Inventário que sustenta as specs

| achado do inventário | evidência | spec |
|----------------------|-----------|------|
| O plano é da pessoa, o recurso é da organização | `apps/api/(shared)/lib/billing.ts:203-215`; `apps/api/app/(guards)/organization.ts:51-53` lê `ctx.subjectProfile`; `entity.repository.ts:40-43` filtra por `organizationId` | `organization-billing` (removida) |
| Uma organização por pessoa, sem nome | `organization-membership.ts:72-78` (`findByUserId`); o tipo da organização não tem `name` (`packages/sdk/src/types/organization/`) | `multiple-organizations` (removida) |
| Checkout sem trial nem cupom | `billing.ts:239-245`; `allow_promotion_codes`, `discounts` e `coupon` dão 0 em `apps/api` | [`checkout-trial-promotion-codes`](../../docs/features/checkout-trial-promotion-codes/spec.md) |
| Changelog e versão herdados do next-forge, sem tag | `CHANGELOG.md:1` (v5.2.3, 2025-11-25); `package.json:9`; `git tag` vazio; `docs/FORKING.md:76-89` | [`core-versioning-fork-updates`](../../docs/features/core-versioning-fork-updates/spec.md) |
| Backfills avulsos sem registro de execução | `apps/api/package.json:14-15` | [`firestore-data-migrations`](../features/firestore-data-migrations.md) |
| Regras e índices publicados à mão, sem o Storage | `docs/PRE-PRODUCTION.md:40-44`; um único workflow, `.github/workflows/ci.yml`, sem deploy | [`firebase-rules-deploy-ci`](../features/firebase-rules-deploy-ci.md) |
| O `global-error.tsx` descarta o erro | `apps/app/app/global-error.tsx:20` (só `reset`); coletor só no `onRequestError` (`apps/*/instrumentation.ts`) | [`client-error-reporting`](../features/client-error-reporting.md) |
| Admin sem exigência de segundo fator | `apps/api/app/(guards)/admin.ts:45-47`; `session-tracker.ts:85-97` exige só de quem ativou | `admin-mfa-enforcement` (removida) |
| Cadastro sem desafio anti-bot | limite estrito por IP em `apps/api/proxy.ts:83-110`, inerte sem `ARCJET_KEY` (`packages/security/index.ts:101-103`) | `signup-bot-challenge` (removida) |
| Assinatura gravada só pelo webhook; a volta relê 10 vezes a cada 3 s | `useCheckoutConfirmation.tsx:5-6`; `billing.ts:63-64` sem `session_id`; `subscriptions.retrieve` e `checkout.sessions.retrieve` dão 0 em `apps/api` | [`checkout-return-sync`](../../docs/features/checkout-return-sync/spec.md) |

### Descarte reaberto com argumento novo

A linha "Bloqueio em `past_due` · trial, cupom, reembolso e faturas em UI própria" de
[Lacunas avaliadas](#lacunas-avaliadas-e-não-especificadas) dizia que o Customer Portal cobre trial e cupom. A
documentação da Stripe mostra que o portal não cria trial e só aceita código promocional ao trocar de plano. Trial e
código promocional no checkout viraram [`checkout-trial-promotion-codes`](../../docs/features/checkout-trial-promotion-codes/spec.md);
o bloqueio em `past_due`, o reembolso e as faturas seguem descartados pelo motivo original.

### Lacunas avaliadas nesta rodada e não especificadas

| lacuna | evidência | por que ficou de fora |
|--------|-----------|-----------------------|
| Papel `admin` dentro da organização | `ORGANIZATION_ROLES = ["owner","member"]` | Já registrado no "Fora do corte" de `organization-ownership-transfer` para voltar quando um fork pedir; nenhum argumento novo nesta rodada. |
| Ação do admin para encerrar sessões ou redefinir senha de um usuário | nenhuma rota em `users/[id]/route.ts` | A revogação é a E20, estacionada; a redefinição pelo admin é ASVS 6.4.6, nível 3. |
| Exclusão de conta com prazo de arrependimento | `account-erasure.ts:133-246` apaga na hora | Prevalência não medida, e o prazo segura dado pessoal depois do pedido de exclusão, o que pede decisão jurídica de cada fork. |
| Versão em texto puro dos e-mails | `packages/email/index.ts:118` envia só `react:` | Tarefa direta P, não spec. |
| Detectar o idioma do visitante pelo `Accept-Language` | nenhum negociador em `packages/internationalization` | O proxy da landing já redireciona `/` para o idioma padrão; o ganho é pequeno e cabe numa tarefa direta se um fork pedir. |
| CSP bloqueante na landing | `apps/web/proxy.ts:55` (`REPORT_ONLY = true`) | Decisão documentada no código e no `PRE-PRODUCTION.md` §10; é passo de pré-produção do fork. |
| CodeQL ou outro SAST no CI | só gitleaks e `pnpm audit` em `ci.yml` | O CodeQL em repositório privado depende do GitHub Advanced Security, pago; prevalência entre starters não medida. |
| Comando `doctor` de ambiente | nenhum script em `package.json` | Sem prevalência levantada; o `SETUP.md` e a validação de env já cobrem o principal. |
| Eventos de produto além de `sign_up` e `generate_lead` | `packages/analytics/events.ts:1-4` | Analytics plugado está em 6/10 e já existe; o funil depende do produto de cada fork. **Reaberta em 2026-12-04**, só para o evento de pagamento, como [`conversion-funnel-metrics`](../../docs/features/conversion-funnel-metrics/spec.md). |
| Histórico de segurança visível para a própria pessoa | `audit-events` é só do admin | Prevalência não medida; vizinho dos avisos por e-mail, descartados como ASVS nível 3. **Reaberta na descoberta de produto do mesmo dia** como [`account-activity-history`](../../docs/features/account-activity-history/spec.md), com a prevalência medida (1 de 4). |

### Descoberta de produto de 2026-11-29

Segunda rodada de descoberta do dia, no mesmo `HEAD` (`ce3f847`), a pedido do usuário, com foco no que a pessoa
usuária final de um fork sente. Saldo: **6 specs novas, todas `proposed` e `produto`**, e uma nota de pesquisa nova,
[`research/end-user-experience-gaps.md`](research/end-user-experience-gaps.md). Na mesma passada, o `contends_on` de
[`checkout-return-sync`](../../docs/features/checkout-return-sync/spec.md) ganhou aspas no caminho com `[locale]`, que quebrava a
leitura do frontmatter.

**Contadores depois da triagem:** `approved` 8 · `proposed` 4 · `in-progress` 0 · `deferred` 1 · `rejected` 0 ·
`superseded` 0 · `done` (arquivadas) 46. As 13 specs vivas, por audiência: `produto` 7 · `dx` 4 · `confianca` 2; por
esforço: P 10 · M 3; por valor: alto 2 · médio 10 · baixo 1.

O painel de starters quase não entrega funcionalidade de produto além do que o core já tem (auth, cobrança,
organizações, notificações). As seis specs se apoiam em outra evidência: provedores de autenticação (Clerk, Better
Auth), guias de interface (NN/g, MDN, documentação do Next.js) e uma referência do painel (`nextjs/saas-starter`). A
prevalência de cada uma está escrita na spec e é baixa em todas.

#### Triagem do usuário (2026-11-29)

| spec | decisão | registro |
|------|---------|----------|
| `organization-event-notifications` | `approved` | o nome de quem agiu é buscado pelo id na hora de exibir, com "Um membro" quando não for encontrado; a notificação não grava o nome |
| `undo-delete` | `approved` | o botão "Desfazer" fica 8 s no aviso; o `/test` mede se basta |
| `unsaved-changes-guard` | `approved` | sem mudança de corte |
| `account-activity-history` | `approved` | a personificação por admin aparece no histórico da pessoa, sem identificar o admin |
| `list-column-sorting` | `deferred` | esforço M (índice por campo, campo normalizado e preenchimento dos documentos); disputa `base.repository.ts` com `undo-delete`; o preenchimento combina com `firestore-data-migrations`. Quando voltar, a ordenação ignora maiúsculas e acentos |
| `last-used-sign-in-method` | `proposed` | sem mudança |

A "Ordem recomendada" do [`BACKLOG.md`](../BACKLOG.md) passou a ter as 7 `approved`: as duas de
cobrança em sequência, as quatro de produto aprovadas e `core-versioning-fork-updates`. `admin-mfa-enforcement`, que
abria a fila, foi removida depois a pedido do usuário.

#### Inventário que sustenta as specs

| achado do inventário | evidência | spec |
|----------------------|-----------|------|
| A trilha de eventos da conta existe, indexada por pessoa, e só o admin a lê | `audit-event.repository.ts:137-145`; `firestore.indexes.json:55-61`; `audit-events/route.ts:10` (`requireAdminApi`) | [`account-activity-history`](../../docs/features/account-activity-history/spec.md) |
| O sino só recebe cobrança e boas-vindas; os eventos de organização vão só para a trilha | `notification.ts:1-8`; `invitations/accept/route.ts:72`, `members/[id]/route.ts:67`, `members/[id]/ownership/route.ts:76`, `leave/route.ts:38` | [`organization-event-notifications`](../../docs/features/organization-event-notifications/spec.md) |
| Exclusão lógica no repositório, sem caminho de volta; aviso sem ação | `base.repository.ts:231-233`; `useEntityCrud.tsx:186-201`; `useAlert.ts:7-9` | [`undo-delete`](../../docs/features/undo-delete/spec.md) |
| Nenhum formulário observa alterações antes de navegar | `isDirty`, `beforeunload` e `unsaved`: 0 fora de testes; links do menu em `Sidebar.tsx:110`, `:194` | [`unsaved-changes-guard`](../../docs/features/unsaved-changes-guard/spec.md) |
| Cinco formas de entrar e nenhuma lembrança da última | `SignInForm.tsx:170-187`; `packages/auth/providers.ts:5` | [`last-used-sign-in-method`](../../docs/features/last-used-sign-in-method/spec.md) |
| Ordem fixa por `createdAt`; o `Table` sem ordenação desde a PR #79 | `base.repository.ts:104-105`; `table.tsx:52-62`; `firestore.indexes.json:4-30` | [`list-column-sorting`](../features/list-column-sorting.md) |

#### Reaberturas com argumento novo

- **Histórico de atividade visível para a própria pessoa**, descartado na rodada da manhã por "prevalência não
  medida": medida em 1 de 4 (`nextjs/saas-starter`), baixa, e o custo é quase nulo porque dado, índice e consulta já
  existem.
- **Lixeira e restauração** (2026-10-16): só a janela curta de desfazer, que não pede decisão de produto do fork e
  segue a recomendação da NN/g, virou spec. A lixeira continua descartada.

#### Lacunas avaliadas nesta rodada e não especificadas

| lacuna | evidência | por que ficou de fora |
|--------|-----------|-----------------------|
| Preferências de notificação por categoria e canal · descadastro de e-mail | nenhum campo de preferência de notificação no perfil (`packages/sdk/src/types/user/user.ts:12-15`) | Segue o descarte de 2026-10-16: o core só manda e-mail transacional. O descadastro com um clique do Google vale para remetente de mais de 5.000 mensagens por dia e só para marketing. 0 de 4 starters lidos mencionam preferências. |
| Página completa de notificações | o sino abre um popover com carregar mais (`NotificationsList.tsx:131`) | O popover já pagina e marca como lida; uma página só repete a lista. Tarefa direta se um fork pedir. |
| App instalável (PWA) · modo offline | nenhum manifest nos dois apps | Segue o descarte de 2026-10-16: 0 de 4 starters lidos nesta rodada mencionam. O manifest é tarefa P quando um fork pedir; offline pede biblioteca de service worker. |
| Command palette e atalhos de teclado | `CommandDialog` sem consumidor (`packages/design-system/components/ui/command.tsx:30`) | Segue em 2/10; sem argumento novo. |
| Feedback in-app / NPS | contato só pela landing (`ProfileDropdown.tsx:83-87`) | 1 de 4, e como plugin pago à parte (Makerkit). Segue o descarte; terceirizar é mais barato. |
| Changelog ou "novidades" para o usuário | nenhum | 1 de 4, e na landing (Supastarter). O changelog do core é assunto de [`core-versioning-fork-updates`](../../docs/features/core-versioning-fork-updates/spec.md), que é para quem desenvolve, não para quem usa. O aviso dentro da app segue como extensão de notificações, descartada. |
| Checklist de primeiros passos no dashboard | o dashboard tem métricas e estado vazio (`CommonHomeClient.tsx:134-155`) | Segue o descarte de `onboarding-flow`: os passos dependem do produto. |
| Fuso horário como preferência | detectado no navegador e enviado em `x-user-timezone` (`packages/sdk/src/client/base.ts:49`) | Segue o descarte de 2026-10-16; nada no servidor formata data com fuso hoje. |
| Importar e exportar listagens em CSV · seleção múltipla | nenhuma biblioteca de CSV; o `Table` sem seleção | Segue o descarte de 2026-10-16; sem prevalência. |
| Comentários, favoritos, etiquetas, anexos, link público de compartilhamento | 0 ocorrências | Dependem do domínio de cada produto. |
| Busca global entre recursos | sem busca textual no servidor | Estacionada (E7); exige serviço externo ou índice próprio. |

#### Tarefas diretas vistas no inventário

- A listagem de `entity` vazia mostra o texto da tabela, não o componente `Empty` com chamada para criar o primeiro
  registro, que o dashboard e as notificações já usam (`EntitiesListClient.tsx:191`; `packages/design-system/components/ui/empty.tsx`). P.
- O `welcomeEmail` segue sem chamador (achado já aberto em [Dependências, exports e código morto](#-dependências-exports-e-código-morto)).

## Contadores

Sobre as **6 specs que seguem em `specs/features/`**, recontadas do disco em 2026-12-17 (22h) lendo o frontmatter de
cada arquivo (`grep -h "^status:" specs/features/*.md`). Os 66 `spec.md` arquivados em `docs/features/` têm todos
`status: done` (`grep -L "^status: done"` vazio). Cinco deles foram arquivados nesta branch e ainda estão fora de `main`:
`app-layout-single-domain`, `single-layout-top-navigation`, `landing-session-awareness`, `kickoff-market-fields` (as
rodadas 1 e 2 entraram pela PR #96; a 3, que fechou a spec, está aqui) e `kickoff-app-layout-decision`.

| status | qtd |
|--------|-----|
| `proposed` | 5 |
| `approved` | 0 |
| `in-progress` | 0 |
| `done` (arquivadas) | 66 |
| `deferred` | 1 |
| `rejected` | 0 |
| `superseded` | 0 |

**Por audiência:** `produto` 3 · `dx` 3 · `confianca` 0. **Por esforço:** P 3 · M 3. **Por valor:** alto 1 · médio 5.

**Transições aplicadas nesta auditoria: 0. Arquivamentos: 0.** `kickoff-market-fields` e `kickoff-app-layout-decision`
chegaram arquivadas pelo `/spec --close` desta branch; sem PR, o §3.1 não tem merge a confirmar, e as linhas detalhadas
das cinco em [Entregues](#entregues) ficam para o `--sync` depois do merge. Nas specs vivas, o código não mudou desde a
rodada da noite (`git log a42f439..HEAD -- apps packages` vem vazio), e as buscas pelo corte dão o mesmo resultado em
`3144287`: nenhuma chamada a `prices.create` nem `transfer_lookup_key`; nenhum "Ver conta" nem `viewAccount`; nenhum
`captureException` nos dois `global-error.tsx`; o único workflow é o `ci.yml`, sem passo de publicação; a `apps/api`
segue com os dois scripts de backfill (`apps/api/package.json:14-15`); `aria-sort`, `sortBy` e `sortOrder` dão 0 em
`table.tsx`, no `base.repository.ts` e na ação de `entity` do SDK. As duas entregas do kickoff mexeram em
`scripts/kickoff/`, `.claude/commands/kickoff.md`, `docs/FORKING.md` e `CHANGELOG.md`, e nenhum desses arquivos está no
corte de uma spec viva. **Entrega parcial órfã: nenhuma.**

> **Elegíveis pelo algoritmo, a partir de `main`: 5 de 6.** Fica de fora só `list-column-sorting` (`deferred`). Nesta
> branch, as mesmas cinco.

**Rodada da noite de 2026-12-17, em `a42f439`:** 8 specs vivas (6 `proposed`, 1 `in-progress`, 1 `deferred`), 64
arquivadas, 0 transições, nenhuma entrega parcial órfã. A diferença para esta rodada são as duas specs do kickoff, que
saíram de `specs/` e da contagem de `in-progress` pelo `/spec --close`.

**Rodada do fim da tarde de 2026-12-17, em `80c4407`:** 9 specs vivas (7 `proposed`, 1 `in-progress`, 1 `deferred`), 63
arquivadas, 0 transições, nenhuma entrega parcial órfã. A diferença para a rodada da noite é só `landing-session-awareness`,
que saiu de `specs/` pelo `/spec --close`. **Rodada da tarde, em `3262c2b`:** 10 vivas, 62 arquivadas. **Rodada da
manhã, em `39ea92b`:** 11 vivas, 61 arquivadas.

**Reconferido na tarde de 2026-11-30, em `f1e2a8e`:** os contadores não mudaram. A PR #86 não mexeu em nenhuma spec viva
nem em arquivo do corte de alguma delas: `global-error.tsx:20` da app segue lendo só `reset`; `.github/workflows/` tem só o
`ci.yml`, sem `firebase deploy`; a `apps/api` segue com os dois scripts de backfill (`apps/api/package.json:14-15`);
`lastUsed`, `last-used` e `lastSignInMethod` dão 0 arquivos em `apps/app`, `packages/auth` e
`packages/internationalization`; `aria-sort`, `sortBy` e `sortField` dão 0 em `table.tsx`, no `base.repository.ts` e na
ação de `entity` do SDK. **Transições: 0. Entrega parcial órfã: nenhuma.**

**Reconferido em 2026-12-01, em `e0932a1`:** os contadores não mudaram. A PR #87 não mexeu em nenhum arquivo citado por
uma spec viva. As mesmas buscas dão o mesmo resultado: `apps/app/app/global-error.tsx:20` recebe só `reset`;
`.github/workflows/` tem só o `ci.yml`, sem `firebase deploy`; a `apps/api` segue com os dois scripts de backfill
(`apps/api/package.json:14-15`); `lastUsed`, `last-used` e `lastSignInMethod` dão 0 arquivos em `apps/app`, `packages/auth`
e `packages/internationalization`; `aria-sort`, `sortBy` e `sortField` dão 0 em `table.tsx`, no `base.repository.ts` e na
ação de `entity` do SDK. Os 53 `spec.md` arquivados seguem com `status: done`. **Transições: 0. Entrega parcial órfã:
nenhuma.**

**Reconferido em 2026-12-02, em `7e250fa`:** os contadores não mudaram (`grep -h "^status:" specs/features/*.md`: 4
`proposed`, 1 `deferred`). A PR #88 não mexeu em nenhum arquivo citado por uma spec viva: os caminhos com extensão citados
nas 5 specs foram cruzados com `git diff --name-only e0932a1 7e250fa`, sem nenhuma interseção. As buscas dão o mesmo
resultado: `apps/app/app/global-error.tsx:20` recebe só `reset`; `.github/workflows/` tem só o `ci.yml`, sem
`firebase deploy`; a `apps/api` segue com os dois scripts de backfill (`apps/api/package.json:14-15`); `lastUsed`,
`last-used` e `lastSignInMethod` dão 0 arquivos em `apps/app`, `packages/auth` e `packages/internationalization`;
`aria-sort`, `sortBy` e `sortField` dão 0 em `table.tsx`, no `base.repository.ts` e na ação de `entity` do SDK.
`docs/features/` tem **126** pastas e **53** `spec.md`, todos `done`. **Transições: 0. Arquivamentos: 0. Entrega parcial
órfã: nenhuma.**

## Entregas das PRs #89, #90 e #96 (2026-12-02 a 2026-12-17)

Conferidas em `main` (`39ea92b`) nesta auditoria. As três PRs passaram nos seis jobs na execução de CI do SHA de merge
(`changes`, `secrets`, `audit`, `verify`, `coverage` e `e2e`). As três branches continuam no remoto depois do merge
(E11).

| PR | branch | merge | CI no SHA de merge | o que levou |
|----|--------|-------|--------------------|-------------|
| #89 | `fix/cycle-backlog-2026-12-02` | `179a234`, 2026-12-02 19:12 UTC | `gh run 46949431468`, seis jobs verdes | as tarefas diretas 1 a 9 da fila de 2026-12-02, em quatro features, e a spec `last-used-sign-in-method` |
| #90 | `fix/ui-ux-design-review` | `5413b27`, 2026-12-04 13:39 UTC | `gh run 47345906818`, seis jobs verdes | a spec `ui-ux-design-review` (503 arquivos) |
| #96 | `feat/passive-income-systems` | `39ea92b`, 2026-12-17 13:10 UTC | `gh run 50060554069`, seis jobs verdes | as seis specs do portfólio de forks e o código de `kickoff-market-fields` (285 arquivos) |

### PR #89: tarefas diretas da fila de 2026-12-02

As quatro features são tarefas diretas (`spec: -`), com `analyze`, `develop`, `review` e `test` em `done` e a branch
real gravada no `STATE.md`. Não há spec a fechar nem linha no `CHANGELOG.md` (E24).

| item da fila | feature | evidência em `39ea92b` | veredito |
|--------------|---------|------------------------|----------|
| 1 `admin-delete-purges-second-factor` | `account-erasure-purge-followups` | `userSecondFactorRepository.purgeByUid` no `DELETE` do admin, logo depois do código (`apps/api/app/(routes)/users/[id]/route.ts:250-261`); a falha registra `admin-user-delete-second-factor-purge-failed` e a resposta segue `204`; testes em `apps/api/__tests__/usersAdminArchiveAccess.test.ts:431`, `:439`, `:453`; a coleção na ROPA (`docs/ROPA.md:52-55`) | entregue |
| 2 `email-link-confirm-purges-code` | `account-erasure-purge-followups` | `purgeByUid(uid)` depois de `recordEmailVerified` (`apps/api/app/(routes)/auth/email-verification/confirm/route.ts:100-108`); a falha não muda o `200`; teste em `authEmailVerification.test.ts:488`; `docs/ROPA.md:95` diz "pelo código ou pelo link" | entregue |
| 3 `app-api-url-client-loop` | `api-url-missing-handling` | sem a URL, `useSignedInRedirect` desloga e retorna, sem chamar nada nem navegar (`apps/app/shared/hooks/useSignedInRedirect.ts:73-76`); a rota de sessão responde `503 API_NOT_CONFIGURED` (`apps/app/app/api/auth/session/route.ts:15-17`); teste em `useSignedInRedirect.test.tsx:278-296` | entregue; fecha a metade do item 11 de 2026-12-01 |
| 4 `web-root-not-found-localized` | `web-not-found-and-hygiene` | `ROOT_NOT_FOUND_PATHS` com `/favicon.ico` e `/api` reescritos para o 404 localizado do idioma padrão (`apps/web/proxy.ts:69`, `:110-116`, `:132-140`), e o matcher deixou de excluir `favicon.ico` (`:62`); testes em `proxyLocale.test.ts:243`, `:257-285` | entregue, por rewrite no proxy (decisão do plano) |
| 5 `sidebar-trigger-selector-shared` | `web-not-found-and-hygiene` | `SIDEBAR_TRIGGER_SELECTOR` exportado em `packages/design-system/components/ui/sidebar.tsx:30` e importado por `UnsavedChangesProvider.tsx:13` | entregue |
| 6 `shared-formatted-error-package-import` | `web-not-found-and-hygiene` | o arquivo mudou para `packages/shared/utils/helpers/formattedError.ts`, que importa `@repo/internationalization/translations/global` (`:1`); nenhum caminho relativo para o dicionário sobrou em `packages/shared` | entregue |
| 7 `auth-panel-doc-data-rights-guard` | `web-not-found-and-hygiene` | `docs/AUTH-PANEL.md:45` (diagrama), `:73-80` (o guard, as duas rotas e a exceção do e-mail não confirmado) | entregue |
| 8 `web-api-url-required` | `api-url-missing-handling` | sem a URL, o interceptor da landing recusa com `ERR_API_URL_NOT_CONFIGURED` (`apps/web/shared/lib/client.ts:9-31`); contato e cadastro recebem `available` (`contact/page.tsx:28-29`, `sign-up/page.tsx:26`); teste em `apps/web/__tests__/apiClientUrl.test.ts:57`, `:92` | entregue |
| 9 `web-root-locale-from-cookie` | `web-root-locale-from-cookie` | a raiz lê `x-locale` e grava o cookie com o idioma do destino (`apps/web/proxy.ts:155-160`); a app recebeu a mesma regra (`apps/app/proxy.ts:244-252`); testes em `proxyLocale.test.ts:99`, `:108`, `:130`, `:147`, `:163` e `apps/app/__tests__/proxy.test.ts:151`, `:174` | entregue |

Placar do `/test` em cada `STATE.md`: `account-erasure-purge-followups` 9 de 9; `api-url-missing-handling` 7 de 7, com
`pnpm e2e` 45 de 45; `web-not-found-and-hygiene` 13 de 13; `web-root-locale-from-cookie` 8 de 8.

A spec `last-used-sign-in-method` chegou arquivada pela branch, com linha no `CHANGELOG.md`. O corte está em `main`; onze
âncoras da conferência andaram algumas linhas, listadas em [Deriva](#âncoras-relidas-em-2026-12-17-pós-pr-96).

### PR #90: `ui-ux-design-review`

A spec chegou arquivada pela branch, com linha no `CHANGELOG.md`. As âncoras da "Conferência da entrega" resolvem em
`39ea92b`; três intervalos ficaram uma ou duas linhas curtos (ver Deriva). Os achados baixos do plano e as sugestões do
`/test` viraram as tarefas diretas 12 a 29 da fila anterior, hoje 3 a 20: **nenhuma foi fechada pelas PRs #90 e #96**,
conferido item a item em [Achados da auditoria de 2026-12-17](#-achados-da-auditoria-de-2026-12-17-pós-pr-96).

### PR #96: portfólio de forks

As seis specs chegaram arquivadas pela branch, com linha no `CHANGELOG.md` em `## [Não lançado]` (linhas 34 a 39) e, para
`usage-credits`, a quebra do SDK em "O que o fork precisa fazer" (`credits: null`, linhas 79 a 81). O corte de cada uma
foi conferido em `main`:

| spec | corte | passo manual por fork no `PRE-PRODUCTION.md` | `/test` no `STATE.md` |
|------|-------|----------------------------------------------|----------------------|
| `prelaunch-waitlist` | 7/7: modo de pré-lançamento na landing (`apps/web/shared/lib/prelaunch.ts:6-7`), gravação sem duplicata e com rate limit (`apps/api/app/(routes)/waitlist/route.ts:53-60`), saída pelo link (`waitlist/leave/route.ts:11-23`), contagem e CSV no admin, Payment Link no `docs/FORKING.md:663`, ROPA (`docs/ROPA.md:211-224`) | §22 (`:1025`) | 23 ✅, 0 ❌, 4 não verificáveis |
| `kickoff-dossier-import` | 6/6, só instrução e configuração (`.claude/commands/kickoff.md:45-52`, `:82-92`, `:129-148`; `.claude/agents/estrategista-produto.md:90-107`; `.gitignore:308-310`; `docs/FORKING.md:82-106`) | nenhum | 9 ✅, 0 ❌, 3 🔒 |
| `plan-usage-limits` | 6/6: tetos num arquivo (`apps/api/(shared)/lib/plan-limits.ts:10-63`), recusa `403 PLAN_LIMIT_REACHED` em transação (`base.repository.ts:213-270`, `entities/route.ts:121-125`), aviso "2 de 3" (`EntitiesListClient.tsx:47-57`), sem cobrança nada é aplicado (`plan-access.ts:29`) | §12 (`:635`, `ENTITY_FREE_LIMIT` em `:654-655`) | 15 ✅, 0 ❌, 4 🔒 |
| `conversion-funnel-metrics` | 3/3: `begin_checkout` e `purchase` (`packages/analytics/events.ts:1-6`), cartão do funil no admin (`billing-summary.ts:38-60`, `BillingInsightsSection.tsx:77-106`), `docs/PAYMENTS.md:662` | §19 (`:1355`) | aprovado em duas rodadas, sem ❌ |
| `lifecycle-emails` | 5/5: boas-vindas uma vez (`user.repository.ts:247`, `lifecycle-email-delivery.ts:68`), job diário (`apps/api/vercel.json`, `runReengagementJob`), descadastro e preferência (`email-preferences/unsubscribe/route.ts:29`), segredo do cron (`cron/reengagement/route.ts:25-37`), ROPA (`docs/ROPA.md:226-241`) | §12 (`:642`) e §23 (`:1047`) | rodada 2 sem ❌ |
| `usage-credits` | 6/6: pacote e webhook idempotente (`purchase-state.ts:171-207`, `purchase.repository.ts:107-174`), saldo e extrato (`credit.repository.ts:63`, `:162-192`), débito com `402` (`credits.ts:23-28`), demonstração em `entity` (`entity-plan.ts:18-25`), estorno total (`purchase-state.ts:203-204`), exportação e exclusão (`account-export.ts:175-176`, `account-erasure.ts:247-249`) | §24 (`:1069`, índice de `creditEntry` em `:1080`) | rodada 2 sem ❌ |

Nenhuma regressão. Os seis `STATE.md` trazem `spec:` e `review: done`, mas o campo `branch:` não bate com a PR: três
gravam `guilhermebittelbrunn/spec-passive-income-systems` (nome anterior da branch) e três gravam `-` (E11).

**`kickoff-market-fields` entrou junto, sem fechar.** Os cinco itens do corte estão no código: a etapa "Mercado e preço"
no formulário (`scripts/kickoff/public/app.js:47`, `:229-239`, `:277-283`, `:311-313`), a seção nova do `PRODUCT.md`
(`scripts/kickoff/documents.mjs:302`) e os idiomas no `DESIGN-PROMPT.md` (`:652`), a versão 2 com leitura da 1
(`:4`, `:705-741`), o contrato em `scripts/kickoff/kickoff.schema.json:3`, `:10` com a recusa que nomeia o campo
(`validate.mjs:110`, `server.mjs:311-314`), e os testes (`pnpm kickoff:test`, 39 de 39 nesta auditoria). O `STATE.md`
segue com `test: blocked`: o defeito da rodada 2 do `/test` está em `main` (ver
[Achados da auditoria de 2026-12-17](#-achados-da-auditoria-de-2026-12-17-pós-pr-96)). A spec não tem linha no
`CHANGELOG.md`, como deve ser enquanto não fecha.

## Entregas da PR #88 (2026-12-01)

A PR #88 (`fix/cycle-backlog-2026-12-01` → `main`, título "Cycle backlog 2026 12 01") foi mergeada em 2026-12-01 às
14:39 UTC como `7e250fa`. Os seis checks da PR passaram (`verify`, `secrets`, `audit`, `changes`, `e2e`, `coverage`), e a
execução de CI no SHA de merge (`gh run 46669838191`, evento `push`) também, nos seis jobs. A PR mexeu em 67 arquivos: 33
de código, teste, manifesto e documento, os artefatos das quatro features e a auditoria de 2026-12-01 (`specs/BACKLOG.md` e
este arquivo).

São quatro features de tarefa direta, todas sem spec, que juntam treze itens da fila de 2026-12-01 e metade do item 11.
Não há `/spec --close` nem `spec.md` a arquivar, e o `CHANGELOG.md` não ganhou linha (E24). Os quatro `STATE.md` gravam
`branch: fix/cycle-backlog-2026-12-01`, a branch real, que segue no remoto depois do merge (E11). Três fecharam com
`test: done`; `small-runtime-fixes-2` fechou com `test: blocked` (9 de 10 critérios, C3 reprovado).

O código de cada item foi conferido em `main`:

| item da fila de 2026-12-01 | feature | evidência em `7e250fa` | veredito |
|----------------------------|---------|------------------------|----------|
| 1 `admin-delete-purges-email-code` | `email-code-followups` | `emailVerificationCodeRepository.purgeByUid(profile.reference_id)` no `DELETE` de `apps/api/app/(routes)/users/[id]/route.ts:241-247`, depois do arquivamento e antes da trilha; a falha só registra `admin-user-delete-code-purge-failed` e a resposta segue `204` | entregue |
| 2 `ropa-email-verification-code` | `email-code-followups` | `docs/ROPA.md:92-95`: os campos do documento, com as duas janelas, a Resend e o Firestore no compartilhamento, os limites e a retenção (apagado na confirmação pelo código e na exclusão pelos dois caminhos) | entregue |
| 3 `confirm-email-limit-refresh` | `email-code-followups` | `SEND_REFUSAL_CODES` em `apps/app/app/[locale]/(authenticated)/confirm-email/(hooks)/useEmailVerificationCode.ts:23-26`; o `onError` do envio invalida `codeStatus` nos dois códigos (`:73-78`) | entregue |
| 4 `mobile-sidebar-close-on-navigate` | `app-shell-nav-and-focus` | `closeMobileMenu` em `apps/app/shared/components/ui/Sidebar.tsx:149`, passado como `onItemNavigate` (`:192`); o guard recebe `onProceed` em `UnsavedChangesProvider.tsx` | entregue |
| 5 `unsaved-dialog-focus-fallback` | `app-shell-nav-and-focus` | `handleCloseAutoFocus` em `apps/app/shared/providers/UnsavedChangesProvider.tsx:137`: origem, abridor por `aria-controls` (`:39`, `:52`) ou o gatilho do menu (`SIDEBAR_TRIGGER`, `:35`, `:76`); de quebra, o `Sheet` do design system devolve o foco ao gatilho (`packages/design-system/components/ui/sidebar.tsx:221-226`) | entregue |
| 6 `security-doc-data-rights-guard` | `docs-and-manifest-hygiene` | `docs/SECURITY.md:20-23` com 69 arquivos, 48 com guard e o padrão com `AccountDataRights`; a lista de seis guards com `requireAccountDataRightsApi` (`:40`); a exceção no parágrafo do código (`:217`); `apps/api/CLAUDE.md:12`. Remedido: `find … -name route.ts` dá 69, e o `grep -LE` publicado dá 21 | entregue |
| 7 `package-manifest-hygiene` | `docs-and-manifest-hygiene` | `packages/shared/package.json:15-16` declara `@repo/internationalization` e `axios`; `packages/auth/package.json` sem `./client-ui`; `apps/web/package.json:17` declara `@repo/auth`; o lockfile ganhou 12 linhas | entregue |
| 8 `app-email-env-and-contact-docs` | `docs-and-manifest-hygiene` | `RESEND` e `@repo/email` dão 0 em `apps/app/env.ts` e `apps/app/.env.example`; `docs/FORKING.md:27`, `:403-405`, `:543` e `:653` dizem que o contato entrega em `NEXT_PUBLIC_APP_SUPPORT_EMAIL` | entregue |
| 9 `web-segment-404-skip-home` | `small-runtime-fixes-2` | o `Home` chama `ensureSupportedLocale` (`apps/web/app/[locale]/(home)/page.tsx:32`) | entregue; deixou o 404 em inglês de `/favicon.ico` e `/api` (tarefa 4 da fila nova) |
| 10 `table-paginator-announcement-clear` | `small-runtime-fixes-2` | os dois `setTimeout` com `clearTimeout` que esvaziam a região viva (`packages/design-system/components/ui/table.tsx:186-203`) | entregue |
| 11 `app-api-url-required` | `small-runtime-fixes-2` | sem a variável, o interceptor do `apiClient` recusa toda chamada com `ERR_API_URL_NOT_CONFIGURED` (`apps/app/shared/lib/client.ts:8-31`); o proxy não devolve ao painel quem não tem como confirmar a sessão (`canConfirmSession`, `apps/app/proxy.ts:273`, `:279`) | **parcial**: o laço no navegador logado segue (C3 ❌); o resto é a tarefa 3 da fila nova |
| 12 `firebase-mock-config-error-copy` | `small-runtime-fixes-2` | o `MOCK_CONFIG` saiu; sem configuração, `AuthClientNotConfiguredError` com `auth/client-not-configured` (`packages/auth/client.ts:92-95`, `:122`, `:158`) | entregue |
| 13 `web-icon-404` | `small-runtime-fixes-2` | o proxy da landing deixa passar só os ícones estáticos servidos em `/-/` (`STATIC_METADATA_ICON_PATH`, `apps/web/proxy.ts:69-73`) | entregue |
| 14 `spec-audit-sync-changelog` | `docs-and-manifest-hygiene` | passo 9 do §4.1 em `.claude/skills/spec-audit/SKILL.md:165-170` | entregue; não foi exercido nesta rodada, que não arquivou spec |

Placar do `/test` registrado em cada `STATE.md`: `email-code-followups` 11 de 11; `app-shell-nav-and-focus` 10 de 10;
`docs-and-manifest-hygiene` 13 de 13; `small-runtime-fixes-2` 9 de 10, com `pnpm e2e` 45 de 45.

## Entregas da PR #87 (2026-11-30)

A PR #87 (`feat/email-code-daily-cap` → `main`, título "Email code daily cap") foi mergeada em 2026-11-30 às 21:32 UTC
como `e0932a1`. Os seis checks da PR passaram, e a execução de CI no SHA de merge (`gh run 46517766331`) também, nos seis
jobs (`changes`, `verify`, `audit`, `secrets`, `coverage`, `e2e`). A PR levou 18 arquivos de código, teste e documento, os
doze artefatos de `docs/features/second-factor-test-timer/` e `docs/features/email-code-daily-cap/` e a auditoria da
tarde de 2026-11-30 (`specs/BACKLOG.md` e este arquivo).

As duas são tarefas diretas, sem spec (`spec: -` nos dois `STATE.md`, com `test: done`). Não há `/spec --close`, não há
`spec.md` a arquivar, e o `CHANGELOG.md` não ganhou linha, pela regra do cabeçalho da `1.0.0` (D4). Os dois `STATE.md`
gravam `branch: -`; a branch real foi `feat/email-code-daily-cap`, que segue no remoto depois do merge (E11).

**`second-factor-test-timer`** (item 1 da fila):

| capacidade | evidência em `e0932a1` |
|------------|------------------------|
| espera de 100 ms no fim de todo arquivo da `app` que montou o campo de código | `afterAll` em `apps/app/vitest.setup.ts:14-23`, que só espera quando existe o `<style id="input-otp-style">` (`:11`) |
| teste de guarda da marca que o setup usa | `apps/app/__tests__/inputOtpTeardownMarker.test.tsx` |
| a espera própria de `confirmEmailClient.test.tsx` saiu | o arquivo está no diff da PR; a espera ficou no setup |
| nenhum código de produção alterado | os arquivos da tarefa são o setup e dois testes |

O `/test` aprovou 7 de 7 critérios. Com o setup antigo, 2 de 50 execuções isoladas de `secondFactorChallenge.test.tsx`
reproduziram o `window is not defined` do CI; com a correção, 0 de 70, com load de 36 a 203. O relatório registra a
ressalva estatística (cerca de 6% de chance de o zero ser acaso). O `afterEach` de `secondFactorChallenge.test.tsx:150`
continua chamando só `cleanup`, e isso já não importa: a espera roda no `afterAll` global.

**`email-code-daily-cap`** (item 3 da fila):

| capacidade | evidência em `e0932a1` |
|------------|------------------------|
| teto de 20 envios em 24 horas, na mesma transação do teto por hora | `VERIFICATION_CODE_SENDS_PER_DAY = 20` em `apps/api/(shared)/lib/email-verification-code.ts:17`, janela de `DAILY_SEND_WINDOW_MS` (`:25`), avaliada com a por hora (`:167`, `:172`) |
| campos novos no documento `emailVerificationCode/{uid}` | `dailyWindowStartedAt` e `sendsInDailyWindow` (`email-verification-code.ts:101-102`, `:148`), lidos pelo mapper com padrão para documento antigo |
| o mesmo `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT`, com texto neutro nos três idiomas | `packages/internationalization/translations/packages/shared/utils.ts` |
| prazo de 10 minutos e intervalo de 60 segundos num lugar só | `packages/shared/utils/helpers/emailVerificationCode.ts`, importado pela API (`email-verification-code.ts:9-12`, `email-verification-code-delivery.ts`) e pela tela (`ConfirmEmailClient.tsx:12-13`) |
| "Reenviar em N h" na tela quando a espera passa de uma hora | `ConfirmEmailClient.tsx`, chave `resendInHours` nos três idiomas |
| documentação atualizada | `docs/SECURITY.md:216` e `docs/PRE-PRODUCTION.md:1038-1039` |

O `/test` aprovou 13 de 14 critérios; o 14 (personificação nas rotas do código) ficou sem teste de rota, fora do diff.
Mediu o `429` diário com `Retry-After: 71999`, a gravação do documento antigo, a borda exata das duas janelas e a rajada
de 39 envios em 7 h 03 min na virada da janela diária, que o `docs/SECURITY.md` passou a declarar.

## Entrega da PR #86 (2026-11-30)

A PR #86 (`feat/unverified-account-data-rights` → `main`, título "Unverified account data rights") foi mergeada em
2026-11-30 às 17:53 UTC como `f1e2a8e`. Os seis checks da PR passaram (`gh run 46476796965`), e a execução de CI no SHA de
merge (`gh run 46478387298`) também, nos seis jobs (`changes`, `verify`, `audit`, `secrets`, `coverage`, `e2e`). A PR levou
11 arquivos de código e teste, os sete artefatos de `docs/features/unverified-account-data-rights/` e os arquivos de
`specs/` e `docs/features/*/spec.md` da auditoria do meio-dia.

É a tarefa direta do item 1 da fila, sem spec (`STATE.md` com `spec: -`). Por isso não há `/spec --close`, não há
`spec.md` a arquivar e o `CHANGELOG.md` não ganhou linha: o cabeçalho da `1.0.0` diz que tarefas diretas não aparecem uma
a uma. O código foi conferido em `main`:

| capacidade | evidência em `f1e2a8e` |
|------------|------------------------|
| guard novo, que só desliga a exigência de e-mail confirmado | `requireAccountDataRightsApi` em `apps/api/app/(guards)/common-panel.ts:222`, com `requireConfirmedEmail: false`; o `requireCommonPanelApi` (`:200`) segue recusando com `AUTH_EMAIL_VERIFICATION_REQUIRED` (`:105`) |
| exportar e excluir passam pelo guard novo | `account/export/route.ts:9` e `account/deletion/route.ts:21` |
| a exclusão de conta não confirmada não varre convites endereçados ao e-mail dela | `account/deletion/route.ts:87-93` passa `email: null` ao `runAccountErasure` quando `requiresEmailCodeVerification` é verdadeiro |
| seção recolhida em `/confirm-email` com o painel de privacidade | `ConfirmEmailDataRights.tsx:18`, que monta o `AccountPrivacyPanel` (`:40`); ligada em `confirm-email/page.tsx:73` |
| textos nos três idiomas | `dataRights` em `packages/internationalization/translations/apps/app/pages/emailVerification/index.ts:59`, `:127` e `:195` |

O `/test` aprovou 11 de 12 critérios; o 12 (conta não confirmada sem senha recebe `ACCOUNT_DELETION_REAUTH_UNSUPPORTED`)
ficou só no teste de rota. O 🟡 "Exportar e excluir a conta ficam bloqueados até confirmar o e-mail" dos
[Achados da PR #81](#-achados-da-pr-81-2026-11-28) está **fechado**. O `STATE.md` registra
`branch: feat/unverified-account-data-rights`, fora do padrão `<project>/<type>/<title>`, e a branch segue no remoto
depois do merge (E11).

## Entregas da PR #85 (2026-11-30)

A PR #85 (`feat/cycle-backlog-2026-11-30` → `main`, título "Cycle backlog 2026 11 30") foi mergeada em 2026-11-30 às
14:38 UTC como `cd94753`. Os seis checks da PR passaram (`verify`, `secrets`, `audit`, `changes`, `e2e`, `coverage`), e a
execução de CI no SHA de merge (`gh run 46441304314`) também, nos seis jobs. A PR mexeu em 90 arquivos fora de
`docs/features/` e `specs/`, 63 deles fora de teste (oito são documentos e cinco são do `.claude`).

O código de cada entrega foi conferido em `main` contra a conferência que o `/spec --close` gravou em cada spec:

| spec | evidência em `cd94753` | conferência gravada |
|------|------------------------|---------------------|
| `organization-event-notifications` | `notifyInviter` em `apps/api/app/(routes)/invitations/accept/route.ts:29`, chamado em `:119`; `organizationMemberRemoved` em `organization/members/[id]/route.ts:81`; `organizationOwnershipReceived` em `members/[id]/ownership/route.ts:90`; `notifyOwnerOfLeave` em `organization/leave/route.ts:22`, chamado em `:77`; `withActorNames` em `notifications/route.ts:23` | [spec](../../docs/features/organization-event-notifications/spec.md#conferência-da-entrega); `/test` com 16 ✅ |
| `undo-delete` | `restore` no SDK (`packages/sdk/src/actions/entity/action.ts:74-76`); rota `apps/api/app/(routes)/entities/[id]/restore/route.ts`; `findByIdIncludingDeleted` e `restore` em `base.repository.ts:172` e `:248`; `ACTION_ALERT_DURATION_MS = 8000` em `packages/design-system/hooks/useAlert.ts:14` | [spec](../../docs/features/undo-delete/spec.md#conferência-da-entrega); `/test` com 18 ✅, 0 ❌ e 4 🔒 |
| `unsaved-changes-guard` | `beforeunload` em `apps/app/shared/hooks/useUnsavedChangesGuard.ts:27`; `UnsavedChangesProvider` nos layouts `(common)/layout.tsx:73` e `(admin)/admin/layout.tsx:52`; o hook ligado em `AccountProfileForm.tsx:62` e `entities/(pages)/create/page.tsx:60` | [spec](../../docs/features/unsaved-changes-guard/spec.md#conferência-da-entrega); `/test` com 11 ✅ e 1 🔒 |
| `account-activity-history` | `apps/api/app/(routes)/account/activity/route.ts`, com o escopo pela sessão (`ctx.subjectProfile.id`, `:36`); `GET /account/activity` no SDK (`packages/sdk/src/actions/account/action.ts:188`); `AccountActivityPanel` no fim da aba Segurança (`AccountSecurityForm.tsx:190`) | [spec](../../docs/features/account-activity-history/spec.md#conferência-da-entrega); `/test` com 12 ✅ e 1 🔒 |
| `core-versioning-fork-updates` | `"private": true` e `"version": "1.0.0"` no `package.json:9-10`; `## [Não lançado]` e `## [1.0.0] - 2026-11-30` em `CHANGELOG.md:29` e `:31`, com as 53 specs, cada uma uma vez; `docs/NEXT-FORGE-CHANGELOG.md` existe e o `.autorc` não; roteiro em `docs/FORKING.md:88` ("Atualizar a partir do core"); passo 6 em `.claude/skills/spec-audit/SKILL.md:212` | [spec](../../docs/features/core-versioning-fork-updates/spec.md#conferência-da-entrega); `/test` com 15 ✅ e 1 🔒 |

**Arquivamentos nesta rodada: 0.** As cinco chegaram arquivadas pela branch; esta auditoria trocou o `PR: pendente de
merge` pela PR #85, pelo SHA e pela execução de CI, e atualizou o Resumo de cada uma. `docs/features/` tem **119** pastas
e **53** `spec.md`, todos `done`. Nenhum link para `specs/features/<id>.md` das cinco sobrou em `specs/`, `docs/`,
`CHANGELOG.md` ou `.claude/`, e os links de saída das cinco specs arquivadas resolvem. Os cinco `STATE.md` registram
`branch: -` e `review: done`; a PR saiu de `feat/cycle-backlog-2026-11-30`, fora do padrão `<project>/<type>/<title>`, e a
branch segue no remoto depois do merge (E11). **A tag `v1.0.0` não existe:** `git tag -l 'v*'` e
`git ls-remote --tags origin 'v*'` vêm vazios (D3).

## Entregas da PR #84 (2026-11-29)

A PR #84 (`feat/checkout-trial-promotion-codes` → `main`, título "Checkout trial promotion codes") foi mergeada em
2026-11-30 às 02:10 UTC (23:10 de 2026-11-29 no horário local) como `554d832`. A execução de CI no SHA de merge
(`gh run 46339222211`) passou nos seis jobs (`changes`, `verify`, `audit`, `secrets`, `coverage`, `e2e`). A PR mexeu em 19
arquivos fora de `docs/features/` e `specs/`, 11 deles fora de teste (dois são documentos, `PAYMENTS.md` e
`PRE-PRODUCTION.md`).

O código da entrega foi conferido em `main`, item a item, contra a conferência que o `/spec --close` gravou na spec:

| item do corte | evidência em `554d832` |
|---------------|------------------------|
| dias de teste no metadado do preço; a assinatura nova começa em teste e a aba mostra o fim | `trialDaysOf` em `apps/api/(shared)/lib/billing-state.ts:101`, com o teto `TRIAL_DAYS_MAX = 730`; a rota lê em `apps/api/app/(routes)/payments/checkout/route.ts:75-78`; `subscription_data.trial_period_days` em `billing.ts:296`; `trialEnd` no snapshot (`billing-state.ts:87`), no mapper (`apps/api/(shared)/mappers/user.mapper.ts:132`) e no SDK (`packages/sdk/src/types/payments/payments.ts:42`, `:53`); a aba usa `trialEndsOn` em `AccountBillingPanel.tsx:165`, traduzido nos três idiomas (`account.ts:290`, `:679`, `:1069`) |
| quem já teve assinatura não ganha um segundo teste | `isTrialEligible` em `billing.ts:48`, chamado só quando há dias de teste (`checkout/route.ts:77`) |
| com o código promocional ligado, o checkout mostra o campo | `BILLING_PROMOTION_CODES_ENABLED` em `apps/api/env.ts:46`, `:85-86`; `isPromotionCodesEnabled` em `billing.ts:40`; `allow_promotion_codes: true` só na sessão de assinatura, `billing.ts:304` |
| sem configuração, o checkout se comporta como hoje | o metadado ausente ou inválido não entra na sessão, e a variável vazia esconde o campo; testes de rota citados na conferência da spec |

**Arquivamentos nesta rodada: 0.** A spec chegou arquivada pela branch e está em
[`docs/features/checkout-trial-promotion-codes/spec.md`](../../docs/features/checkout-trial-promotion-codes/spec.md);
esta auditoria trocou o `PR: pendente de merge` pela PR #84 e pelo SHA e atualizou o Resumo. O roteiro da sandbox está no
item 12 do `PRE-PRODUCTION.md` (`:665-666` no checklist e `:818-840` no passo a passo). `docs/features/` tem **114**
pastas e **48** `spec.md`, todos `done`. O `STATE.md` registra `branch: feat/checkout-trial-promotion-codes`, fora do
padrão `<project>/<type>/<title>`, e a branch segue no remoto depois do merge (E11). O mesmo `STATE.md` ficou com
`review: in-progress`, porque o `/test` rodou antes dos commits; a PR foi mergeada, então a linha está desatualizada
(ver [Achados da PR #84](#-achados-da-pr-84-2026-11-29)).

## Entregas da PR #83 (2026-11-29)

A PR #83 (`feat/checkout-return-sync` → `main`, título "Checkout return sync") foi mergeada em 2026-11-29 às 23:44 UTC
como `53e2732`. Os seis checks da PR passaram (`verify`, `secrets`, `audit`, `changes`, `e2e`, `coverage`), e a execução
de CI no SHA de merge (`gh run 46324928246`) também, nos seis jobs. A PR mexeu em 22 arquivos fora de `docs/features/` e
`specs/`, 14 deles fora de teste (dois são documentos, `PAYMENTS.md` e `PRE-PRODUCTION.md`).

O código da entrega foi conferido em `main`, item a item, contra a conferência que o `/spec --close` gravou na spec:

| item do corte | evidência em `53e2732` |
|---------------|------------------------|
| a volta leva o id da sessão, e a API consulta a Stripe e grava | `apps/api/(shared)/lib/billing.ts:69` (`session_id={CHECKOUT_SESSION_ID}` na volta da assinatura); `apps/api/app/(routes)/payments/checkout/confirm/route.ts:37` (`requireCommonPanelApi`), `:59` (`retrieveCheckoutSession`), `:77` (`syncCheckoutSession`); `packages/sdk/src/actions/payments/action.ts:68` (`confirmCheckout`); a aba chama em `AccountBillingPanel.tsx:382` e a seção de compras em `AccountPurchasesSection.tsx:175` |
| webhook e volta usam a mesma gravação | a rota do webhook importa de `@/(shared)/lib/billing-sync` (`webhooks/payments/route.ts:20`) e chama `reconcileSubscription` em `:187`; a função vive em `billing-sync.ts:239` |
| sessão de outro customer é recusada | `billing-sync.ts:338` (`isSessionOwnedBy`); a rota responde `PAYMENTS_CHECKOUT_SESSION_NOT_FOUND` (`confirm/route.ts:71`), traduzido nos três idiomas (`translations/packages/shared/utils.ts:108`, `:333`, `:561`) |
| pagamento em processamento continua pendente | `billing-sync.ts:379-381` (`payment_status === "unpaid"`) |
| em desenvolvimento sem `stripe listen`, o plano libera ao voltar | o caminho não depende do webhook; 🔒 contra a Stripe, como a conferência da spec registra |

**Arquivamentos nesta rodada: 0.** A spec chegou arquivada pela branch e está em
[`docs/features/checkout-return-sync/spec.md`](../../docs/features/checkout-return-sync/spec.md); esta auditoria trocou
o `PR: pendente de merge` pela PR #83 e pelo SHA, e anotou que a ressalva sobre a linha 🔒 do `PRE-PRODUCTION.md` deixou de
valer, porque a mesma PR acrescentou a linha (`docs/PRE-PRODUCTION.md:661-664`). `docs/features/` tem **113** pastas e
**47** `spec.md`, todos `done`. O `STATE.md` registra `branch: feat/checkout-return-sync`, fora do padrão
`<project>/<type>/<title>`, e a branch segue no remoto depois do merge (E11).

## Entregas da PR #82 (2026-11-29)

A PR #82 (`feat/cycle-remaining-specs` → `main`, título "Cycle remaining specs") foi mergeada em 2026-11-29 às 15:42 UTC
como `ce3f847`. Os seis checks da PR passaram (`verify`, `secrets`, `audit`, `changes`, `e2e`, `coverage`). A execução de
CI no SHA de merge (`gh run 46279956471`) passou em cinco jobs e reprovou no `verify`; o detalhe está em
[Achados da PR #82](#-achados-da-pr-82-2026-11-29). A PR mexeu em 234 arquivos fora de `docs/features/` e `specs/`, 141
deles fora de teste.

O código de cada entrega foi conferido em `main` por amostra, além da conferência completa que o `/spec --close` gravou
em cada spec:

| spec | amostra em `ce3f847` | conferência gravada |
|------|----------------------|---------------------|
| `observability-logging` | o coletor lê `SENTRY_DSN` em `packages/shared/utils/helpers/errorCollector.ts:293`; a API avisa DSN malformado em `apps/api/instrumentation.ts:73-75`; a desconexão do cliente vira `[request] aborted` em `packages/shared/utils/helpers/requestErrorReporter.ts:43`, `:76` | [spec](../../docs/features/observability-logging/spec.md#conferência-da-entrega) |
| `social-sign-in-providers` | `GithubAuthProvider` em `packages/auth/client.ts:244`; Microsoft no login e no cadastro da app (`SignInForm.tsx:172`, `SignUpFormClient.tsx:191`) | [spec](../../docs/features/social-sign-in-providers/spec.md#conferência-da-entrega); `/test` com 15 aprovados, 0 reprovados e 4 não verificados |
| `account-security-mfa` | chave do segundo fator em `apps/api/(shared)/lib/second-factor-key.ts:30` e `apps/api/env.ts:37` (opcional); o campo de código usa o `input-otp` (`AccountSecondFactorSetupDialog.tsx:266`) | [spec](../../docs/features/account-security-mfa/spec.md#conferência-da-entrega) |
| `international-billing` | `automatic_tax` em `apps/api/(shared)/lib/billing.ts:45`; `checkout.session.async_payment_succeeded` em `apps/api/app/(routes)/webhooks/payments/route.ts:425`; estado pendente em `apps/api/(shared)/lib/checkout-payment-state.ts:38-56` | [spec](../../docs/features/international-billing/spec.md#conferência-da-entrega) |
| `one-time-purchase` | sessão `mode: "payment"` em `apps/api/(shared)/lib/billing.ts:292`; volta com `session_id` em `:74-78` | [spec](../../docs/features/one-time-purchase/spec.md#conferência-da-entrega) |

**Arquivamentos nesta rodada: 0.** As cinco chegaram arquivadas pela branch. `docs/features/` tem **112** pastas e **46**
`spec.md`, todos `done`. Os cinco `STATE.md` registram `branch: feat/cycle-remaining-specs`, fora do padrão
`<project>/<type>/<title>`, e a branch segue no remoto depois do merge (E11).

## Rodada de todas as specs (2026-11-28)

Na noite de 2026-11-28, depois do merge da PR #81, você pediu que a rodada levasse **todas as specs restantes** pelo
pipeline (`/analyze` → `/develop` → `/review` → `/test` → `/spec --close`), em sequência, na mesma branch e sem parar
para perguntar. A auditoria registra o pedido como fato da rodada e o efeito dele sobre o que estava parado:

| item parado | estado antes | efeito do pedido nesta rodada |
|-------------|--------------|-------------------------------|
| E1 (`observability-logging`) | recomendação: fechar a spec e abrir uma P só do coletor | o coletor é implementado dentro da spec, desligado sem a variável do provedor |
| E12 (`account-security-mfa`) | recomendação: arquivar em 4/6 e abrir spec do segundo fator | a fatia 3 é implementada dentro da spec |
| triagem de `international-billing` | `proposed`, esperando a ordem das fatias e a decisão sobre impostos | entra com a recomendação da spec: fatias 3, 2, 1, mantendo a de impostos |
| adiamento de `social-sign-in-providers` | `deferred` desde 2026-10-16 | entra na rodada |
| adiamento de `one-time-purchase` | `deferred` desde 2026-10-16 | entra na rodada; a E22 (estorno retira o acesso) segue a recomendação, sim |

**O que a auditoria não fez:** não mudou nenhum status. Nenhuma spec foi para `approved`; cada uma muda de status pelo
próprio pipeline e fecha pelo `/spec --close`. É o mesmo padrão da E4 (specs entregues sem passar por `approved`), agora
com o pedido explícito registrado.

### Ordem da rodada

| # | spec | por que nesta posição |
|---|------|------------------------|
| 1 | `observability-logging` | falta um item; o `contends_on` (`requestErrorReporter.ts`) não cruza com nenhuma das outras; junto vai o item 13 da fila antiga, o `[request] failed` do cliente que fecha a conexão (`apps/api/proxy.ts`). Depois dele, os erros das quatro seguintes já chegam ao coletor quando houver um configurado |
| 2 | `social-sign-in-providers` | o desafio do segundo fator tem de cobrir toda entrada de login. Com GitHub e Microsoft entregues antes, a fatia 3 de MFA trata as cinco entradas de uma vez, em vez de voltar ao login social depois. O emulador do Auth simula provedores federados, então o `/test` roda sem conta real |
| 3 | `account-security-mfa` | disputa `packages/auth/client.ts`, `provider.tsx` e o `SignInForm.tsx` com a anterior. É a de maior incerteza de infraestrutura: o TOTP do Firebase exige o Identity Platform, com preço **não confirmado**, e o suporte do emulador a TOTP também **não foi confirmado** nesta rodada. Se travar, não segura as duas primeiras |
| 4 | `international-billing` | G, três fatias. A fatia 3 (pagamento assíncrono) não precisa de chave e cria o tratamento de `checkout.session.async_payment_*` no webhook |
| 5 | `one-time-purchase` | disputa `billing.ts`, `billing-state.ts` e o webhook de pagamentos com a anterior. Vindo depois, o pagamento avulso com Boleto ou Pix reaproveita o tratamento assíncrono em vez de criar um segundo |

**A sua hipótese inicial** era observability → mfa → social → billing → avulsa. A auditoria confirma as pontas e troca
as posições 2 e 3, pelos dois motivos da tabela: o desafio do segundo fator envolve toda entrada de login, e a fatia 3
de MFA é a que tem mais chance de parar em infraestrutura.

**Infra que nenhuma das cinco consegue provar na rodada**, e que vai para o `docs/PRE-PRODUCTION.md` como pendência:
conta num provedor de coletor; apps OAuth no GitHub e no Azure; Identity Platform com MFA ligado; conta Stripe com
Boleto, Pix, moedas e Stripe Tax. Em cada caso o código entra desligado por padrão, com o modo degradado testado.

## Entregas da rodada de 2026-11-28, manhã (PR #79)

Uma PR entrou em `main` depois da auditoria de 2026-11-27. Conferida com `gh pr view 79`, `gh run view` e
`git diff --stat 6943ce9 48c4995`:

| PR | merge | branch | o que levou | execução de merge |
|----|-------|--------|-------------|-------------------|
| #79 | `48c4995`, 2026-11-28 09:44 UTC | `feat/design-system-refresh`, **ainda no remoto** (68 commits) | 349 arquivos, 215 em `apps/` e `packages/`: a saída do antd e do react-toastify, tokens e primitivos novos do design system, o shell do painel, as telas da app e da landing refeitas, 88 arquivos de skills de design em `.claude/`, o `docs/DESIGN.md` novo e mais nove documentos (`docs/AI-WORKFLOW.md`, `docs/FORKING.md`, `docs/GLOSSARY.md`, `docs/SECURITY.md`, `docs/delivery/03-product-quality.md`, `docs/delivery/05-legal-policies.md`, `docs/feature-analysis-guide.md`, `docs/review-checklist.md` e `docs/templates/README.template.md`), quatro pastas novas de `docs/features/` e a auditoria anterior | `gh run 46131866694`, ✅ nos seis jobs (`changes`, `secrets`, `verify`, `audit`, `coverage`, `e2e`). A execução da PR (`gh run 46130946865`, `5c34478`) também ficou verde |

**Spec entregue: nenhuma.** As quatro pastas novas são de pedido direto ou de tarefa direta, com `spec: none` no
`STATE.md` e as etapas `analyze` (ou `skipped`), `develop`, `review` e `test` em `done`:

| pasta | o que é | `/test` |
|-------|---------|---------|
| [`design-system-refresh`](../../docs/features/design-system-refresh/STATE.md) | pedido direto: skills de design, saída do antd e do react-toastify, tokens, primitivos, telas da app e da landing, `docs/DESIGN.md` | `pnpm e2e` 45/45 e `pnpm test` da raiz verdes; LCP da landing com mediana de 4,0 s, sem linha de base (E17) |
| [`design-refresh-followups`](../../docs/features/design-refresh-followups/STATE.md) | tarefa direta: tema do `Toaster` com `forcedTheme`, `catch` no `ActionsMenu`, `pageSize` da `Table` pela prop, menu móvel da landing que fecha com toque fora | sem defeito; app e landing percorridos em 390, 1024 e 1440 px, claro e escuro, três idiomas |
| [`design-refresh-polish`](../../docs/features/design-refresh-polish/STATE.md) | tarefa direta: foco na linha vizinha depois de excluir, `theme-color` nos dois apps, `MetricStrip` de quatro itens ou mais, seletor de tamanho da tabela | volta 2 fechou o ❌ do `MetricStrip`; `pnpm e2e` 45/45; cor da barra do navegador 🔒 sem aparelho |
| [`table-search-feedback`](../../docs/features/table-search-feedback/STATE.md) | tarefa direta: "Nenhum resultado para “termo”." com "Limpar busca", contagem em `role="status"`, foco no `main` depois de seguir um link do menu móvel da landing | 11 critérios ✅; a região muda durante o esqueleto ficou 🔒 no navegador e provada em jsdom |

Conferência no código de `main` das três tarefas de acabamento: o `Toaster` usa `forcedTheme ?? resolvedTheme`
(`packages/design-system/components/ui/sonner.tsx:16-17`); o `confirmDelete` tem `catch`
(`packages/design-system/components/ui/action-menu.tsx:156`) e o foco vai à linha vizinha depois da exclusão
(`:65-86`, `:140`); a `Table` acompanha `pagination.pageSize` (`table.tsx:155-162`) e diz que a busca não achou nada
(`:211-239`, `:295`, `:384-389`, `:429-435`); o menu móvel fecha com toque fora (`apps/web/app/[locale]/components/header/index.tsx:114-125`)
e manda o foco ao `main` ao seguir link interno (`:88-99`); o `MetricStrip` de quatro ou mais itens usa grade de 2 e 4
colunas (`apps/app/shared/components/ui/MetricStrip.tsx:24-27`); os dois apps publicam `theme-color`
(`apps/app/app/layout.tsx:26`, `apps/web/app/[locale]/layout.tsx:24`, a partir de `packages/design-system/lib/themeColor.ts:3`).
O antd e o react-toastify não aparecem em `apps/`, `packages/` nem no `pnpm-lock.yaml`.

A auditoria procurou senha, token, chave e e-mail fora de `@example.com` nas quatro pastas novas e não achou nada.

Pendências de infra: nenhuma nova. A PR não pede variável, serviço nem índice, e não mexeu no `PRE-PRODUCTION.md`.

## Entregas da PR #81 (2026-11-28)

A rodada da manhã do `/cycle` levou seis tarefas por `/analyze`, `/develop`, `/review` e `/test` no working tree e as
deixou sem commit. Elas entraram em `main` pela PR #81, conferida com `gh pr view 81`, `gh run view` e
`git diff --stat 48c4995 ebd8e54`:

| PR | merge | branch | o que levou | execução de merge |
|----|-------|--------|-------------|-------------------|
| #81 | `ebd8e54`, 2026-11-28 23:42 UTC | `feat/cycle-backlog-2026-11-28`, **ainda no remoto** (48 commits) | 181 arquivos, 117 fora de `docs/features/` e `specs/`: a spec e as cinco tarefas diretas, seis documentos (`README.md`, `docs/AI-WORKFLOW.md`, `docs/FORKING.md`, `docs/PRE-PRODUCTION.md`, `docs/ROPA.md`, `docs/SECURITY.md`, `docs/SUBPROCESSORS.md`), duas skills de `.claude/` e a auditoria da manhã | `gh run 46202851809`, ✅ nos seis jobs (`changes`, `audit`, `secrets`, `verify`, `coverage`, `e2e`), todos em `ubuntu-26.04`. A execução da PR (`gh run 46201474266`) também ficou verde |

**Conferência no código de `main`, por amostra das âncoras de cada entrega:** a recusa
`AUTH_EMAIL_VERIFICATION_REQUIRED` no guard comum (`apps/api/app/(guards)/common-panel.ts:90-99`); o desvio do layout
comum (`apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:59-62`); `emailVerified: true` na confirmação
(`auth/email-verification/code/confirm/route.ts:82-83`); `isEmailEnabled()` na regra do código
(`(shared)/lib/email-verification-code.ts:41`); o `typecheck` do `@repo/shared` (`packages/shared/package.json:12`);
`radix-ui` em `^1.8.1` (`packages/design-system/package.json:24`); seis `ubuntu-26.04` em `.github/workflows/ci.yml`;
`/founder/` no `.gitignore` (`:310`); a landing sem `@repo/email` (`apps/web/env.ts` e `package.json`, 0 ocorrências);
`getMergedUserFromIdToken` com 0 chamadas fora de teste; o `405 METHOD_NOT_ALLOWED` pelo helper
(`(shared)/lib/method-not-allowed.ts:15`); `useActionCodeOutcome` em `/verify-email`. A coleção `emailVerificationCode`
fica sob o `allow read, write: if false` de `firestore.rules:32-33`.

O 🔒 de `tooling-gates-hardening` (a imagem do CI, que só se provava na PR) fechou: os seis jobs da execução de merge
registram `Image: ubuntu-26.04`.

**Os `STATE.md` das seis pastas** registram a branch proposta pelo `/review` (`chore/tooling-gates-hardening`,
`docs/docs-truth-sweep`, `fix/auth-session-hygiene`, `fix/small-runtime-fixes`, `fix/dev-runtime-resilience` e
`feat/signup-email-verification`), nenhuma criada; os commits saíram de `feat/cycle-backlog-2026-11-28`, também fora do
padrão `<project>/<type>/<title>`. É registro da época e soma à E11. A auditoria não escreve nos `STATE.md`.

A auditoria procurou senha, token, chave e e-mail fora de `@example.com` nas seis pastas e não achou nada (a busca da
manhã cobriu os mesmos arquivos, que a PR não mudou depois).

| pasta | o que é | itens da [fila autônoma](#a-fila-para-uma-rodada-autônoma) | `/test` |
|-------|---------|-----------------------------------------------------------|---------|
| [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md) | só documentos: login por link e `requireOwnAccountApi` no `SECURITY.md` e no `README.md`, `entitlements` e âncoras no `ROPA.md` e no `SUBPROCESSORS.md`, a frase do `requirePlanApi`, o ambiente real no `write-tests`, o passo 8 do `spec-audit` e os links mortos renderizados de `docs/features/` | 4 | 13 critérios ✅; links mortos renderizados 0, com 10 em bloco de código mantidos de propósito |
| [`tooling-gates-hardening`](../../docs/features/tooling-gates-hardening/STATE.md) | `typecheck` no `@repo/shared` com a tarefa `transit` do turbo, `radix-ui` em `^1.8.1`, CI em `ubuntu-26.04`, a landing sem `RESEND_*`, `/founder/` no `.gitignore` | 1, 2, 3, 8, 10 | 7 de 8 ✅; a imagem do CI fica 🔒 até a primeira execução da PR |
| [`auth-session-hygiene`](../../docs/features/auth-session-hygiene/STATE.md) | os formulários de login sem escrever o `Authorization`, o `ClientLayout` da landing seguindo o `accessToken`, uma gravação de cookie por ID token, `getMergedUserFromIdToken` removida | 5, 6, 7 | volta 2 sem defeito; 1 `POST` por login (o Google da app fica em 2); E2E 16/16; `pnpm test` 15/15 |
| [`small-runtime-fixes`](../../docs/features/small-runtime-fixes/STATE.md) | paginador que fala só ao navegar, `405 METHOD_NOT_ALLOWED` com `Allow` em `/health` e `/health/ready`, um só `<title>` no 404 da landing, LCP medido antes e depois da PR #79 | 9, 11, 12, 14 | os 5 itens da revisão medidos; leitor de tela real 🔒 |
| [`signup-email-verification`](../../docs/features/signup-email-verification/spec.md) | a spec, na variante (a), **sem passar por `approved`** | — | 31 ✅, 2 🔒 (entrega real do e-mail, teclado do celular) |
| [`dev-runtime-resilience`](../../docs/features/dev-runtime-resilience/STATE.md) | a landing e a app sobem sem `NEXT_PUBLIC_FIREBASE_*` fora de dev, sem a tela de erro; `/verify-email` sai do "Confirmando…" no `next dev` | itens 3 e 6 da segunda leva do `BACKLOG.md` | 14 de 14 ✅; controle negativo em `48c4995` com a tela de erro em 22 de 22 cargas, contra o hero em 22 de 22 depois |

O item 13 da fila (`request-aborted-log-noise`) ficou fora: o orquestrador o deixou para o `/analyze` de
`observability-logging`, que mexe no mesmo registro de erro, e é o primeiro da rodada de todas as specs.

**A spec entrou sem aprovação**, e o merge da PR #81 encerrou a pendência. `signup-email-verification` estava `proposed`. Você pediu para a rodada executar o
máximo do backlog pela ordem do `BACKLOG.md`, e o orquestrador implementou a recomendação da spec. O `/spec --close`
conferiu o corte no código (9 de 9), gravou a "Conferência da entrega" e arquivou a spec em
`docs/features/signup-email-verification/spec.md` com `status: done`. A aprovação continua sendo sua: se você recusar,
os commits da feature não entram, e o arquivo volta para `specs/features/` como `proposed`.

O arquivamento foi feito com `mv`, não com `git mv`, para não deixar nada no índice antes do plano de commits
(`git-commits.md`). A seção "Conferência da entrega" da spec arquivada ganhou o número da PR, o SHA e as execuções de CI
nesta auditoria (§3.1).

## Entregas da rodada de 2026-11-27 (PR #78)

Uma PR entrou em `main` depois da auditoria de 2026-11-26. Conferida com `gh pr view 78`, `gh run view` e
`git show --stat 6943ce9`:

| PR | merge | branch | o que levou | execução de merge |
|----|-------|--------|-------------|-------------------|
| #78 | `6943ce9`, 2026-11-27 19:36 UTC | `feat/audit-log-levels`, **ainda no remoto** | 149 arquivos, 86 em `apps/` e `packages/`: a spec, cinco tarefas diretas, o `/spec --close` no fluxo de `.claude/` (comandos, agentes, `cycle-policy`, `git-commits.md` e a skill `spec-audit`), sete documentos (`docs/PRE-PRODUCTION.md`, `docs/ROPA.md`, `docs/review-checklist.md`, `docs/AI-WORKFLOW.md`, `docs/GLOSSARY.md`, `docs/TASK-PIPELINE.md` e o `CLAUDE.md` da raiz), as nove pastas de `docs/features/` e a auditoria anterior | `gh run 46057935539`, ✅ nos seis jobs (`verify`, `audit`, `secrets`, `changes`, `coverage`, `e2e`). A execução da PR (`gh run 46051725384`) também ficou verde |

**Spec entregue: 1**, já arquivada pela branch da feature.

| spec | corte | evidência resumida (lida em `origin/main`) | `/test` |
|------|-------|--------------------------------------------|---------|
| [`audit-log-levels`](../../docs/features/audit-log-levels/spec.md) | 7/7 | enum `AuditLevel` (`packages/sdk/src/types/audit/audit.ts:31-34`); mapa tipado ação → nível (`apps/api/(shared)/lib/audit-level.ts:12-39`), derivado no gravador (`audit-recorder.ts:89`); `user.create` (`users/route.ts:96-105`); cadastro (`user-merge.ts:94-99`), e-mail confirmado, onboarding e as quatro transições de assinatura (`subscription-audit.ts:25-53`, gravadas uma vez por evento da Stripe); filtro por nível (`audit-event.repository.ts:243-245`); dois índices em `firestore.indexes.json:62-77` | 14 ✅, 2 🔒 (eventos de assinatura sem Stripe em modo teste; o 503 sem projeto real) |

A conferência item a item está na própria spec, na seção "Conferência da entrega". Na branch de design, a coluna e o
filtro de nível mudaram de linha (`AuditListClient.tsx:74-84`) sem mudar o comportamento; a spec descreve `main`.

Pendências de infra por fork, já no `docs/PRE-PRODUCTION.md`: publicar os dois índices de `auditEvent` por `level`
(§1.11), rodar o backfill de nível em base com eventos (§1.12) e, no plano Blaze, ligar a TTL de `auditEvent.expiresAt`
(§1.3). As três somam às pendências 1 a 5.

O `contends_on` da spec acertou: declarou três caminhos e tocou os três. A PR mexeu em 86 arquivos de `apps/` e
`packages/`, a maior parte fora da lista, porque levou as cinco tarefas diretas junto.

A auditoria procurou senha, token, chave e e-mail fora de `@example.com` nas seis pastas novas de `docs/features/` (as
cinco da PR e a da branch de design) e não achou nada.

## Entregas da rodada de 2026-11-26 (PR #76)

Uma PR entrou em `main` depois da auditoria de 2026-11-25. Conferida com `gh pr view 76`, `gh pr checks 76` e
`gh run view`:

| PR | merge | branch | o que levou | execução de merge |
|----|-------|--------|-------------|-------------------|
| #76 | `a13768c`, 2026-11-26 16:52 UTC | `feat/admin-account-forms-and-session-revocation`, **ainda no remoto** | 204 arquivos, 104 em `apps/` e `packages/`: as duas specs, as onze tarefas diretas da madrugada, nove documentos (`docs/AUTH-PANEL.md`, `docs/SETUP.md`, `docs/SECURITY.md`, `docs/review-checklist.md` e outros cinco), as treze pastas de `docs/features/` e a auditoria anterior | `gh run 45862770863`, ✅ nos seis jobs (`verify`, `audit`, `secrets`, `changes`, `coverage`, `e2e`). A execução da PR (`gh run 45861591178`) também ficou verde |

**Specs entregues: 2.**

| spec | corte | evidência resumida | `/test` |
|------|-------|--------------------|---------|
| [`app-form-layout-centered`](../../docs/features/app-form-layout-centered/spec.md) | 7/7 | `PAGE_NARROW_CLASS = "mx-auto w-full max-w-4xl"` (`apps/app/shared/components/ui/pageLayout.ts:3`); o `<form>` das quatro telas de criar e editar sem `flex-1` nem `min-h-[50vh]`; blocos da conta sem `flex-1`; três `loading.tsx` estreitos novos; `Container.tsx` e `PageSkeleton.tsx` sem mudança | 10 ✅ em build de produção |
| [`admin-own-account`](../../docs/features/admin-own-account/spec.md) | 5/5 | guard `requireOwnAccountApi` (`apps/api/app/(guards)/common-panel.ts:41-49`, `:156-160`) em `GET`/`PUT /account`, `POST /account/password`, `POST /account/password/set` e no upload pessoal de `POST /files`; tela `/admin/account` com perfil, segurança e preferências; `Navbar accountPath="/admin/account"` | 14 ✅, 1 🔒 (admin só com Google definindo senha) |

A tabela item a item está em cada spec arquivada, na seção "Conferência da entrega". Os dois `STATE.md` já citavam a
spec e registram `review: done`; a etapa `observe` segue `pending` (opcional).

A auditoria procurou senha, token, chave e e-mail fora de `@example.com` nas treze pastas novas de `docs/features/` e
não achou nada.

**O que a PR levou além do corte:** as onze tarefas diretas (seção seguinte), a regra nova do `docs/AUTH-PANEL.md:60`
sobre `requireOwnAccountApi`, a linha correspondente no `docs/review-checklist.md:64` e o `agentRules: false` em
`packages/next-config/index.ts:5`.

## Entregas da rodada de 2026-11-25 (PR #75)

Uma PR entrou em `main` depois da auditoria de 2026-11-24. Conferida com `gh pr view 75` e `gh run view`:

| PR | merge | branch | o que levou | execução de merge |
|----|-------|--------|-------------|-------------------|
| #75 | `b7f9124`, 2026-11-25 14:21 UTC | `guilhermebittelbrunn/spec-sync`, **ainda no remoto** | 107 arquivos: o formulário e o servidor do `pnpm kickoff` (`scripts/kickoff/`, com dois arquivos de teste `node --test`), a reorganização de `specs/` em `features/` e `reference/`, a parte 5 da entrega (políticas legais), ajustes em comandos e skills de `.claude/`, links consertados em 43 artefatos de `docs/features/` e quatro specs novas. Fora de documentação, mudou só `package.json` (três scripts `kickoff*`) e `biome.jsonc` (ignora `docs/product/kickoff.json`) | `gh run 45633106961`, ❌ `e2e`; `changes`, `verify`, `audit`, `secrets` e `coverage` em `success` |

**Nenhuma spec entregue.** O `git diff --stat c58f2ef b7f9124 -- apps packages firestore.rules firestore.indexes.json
turbo.json .github` sai vazio. Isso também quer dizer que toda âncora de código citada neste arquivo e nas specs vivas
que valia em `c58f2ef` vale em `b7f9124`; a releitura desta rodada se concentrou nos documentos que a PR mudou.

**O CI.** O `e2e` reprovou nas duas execuções, a da PR (`gh run 45625331528`, `e1d1852`) e a de merge, com 44 testes
passando e 1 falhando nas duas tentativas de cada execução: `focusNotObscured.spec.ts:188` ("arrow keys keep the
focused genre option clear of the action bar") espera 120 s pelo item "Editar" do menu de ações da lista de entidades e
o item não aparece. O retrato da página (o `error-context.md` do artefato `e2e-evidence`) mostra o botão "Mais ações"
da linha com o foco e nenhum menu aberto. O mesmo teste passou na execução de merge da PR #74. Como a PR #75 não mudou
código de app, a causa não está no diff dela; a hipótese (não medida) é o clique chegar antes da hidratação da lista.
O `secrets` voltou ao verde, mas só porque o Gitleaks examina os commits novos de cada push: o `LEAKY_TOKEN` segue no
teste e não há `.gitleaksignore` (ver [Achados da PR #74](#-achados-da-pr-74-2026-11-24)).

A auditoria procurou senha, token, chave e e-mail fora de `@example.com` nos arquivos novos de `scripts/kickoff/` e
nas quatro specs novas e não achou nada.

## Entregas da rodada de 2026-11-24 (PR #74)

Uma PR entrou em `main` depois da auditoria da noite de 2026-11-23. A execução de merge terminou em `failure`,
conferida com `gh run view`: `changes`, `verify`, `audit`, `e2e` e `coverage` em `success`, e `secrets` em `failure`.

| PR | merge | branch | arquivos fora de `docs/` e `specs/` | execução de merge |
|----|-------|--------|-------------------------------------|-------------------|
| #74 | `c58f2ef`, 2026-11-24 13:57 UTC | `feat/delivery-security-hardening`, **ainda no remoto** | 79, 16 novos e 36 de teste (124 no total, com nove documentos, `apps/app/CLAUDE.md`, os 30 artefatos de cinco features e os cinco arquivos da auditoria anterior) | `gh run 45408797430`, ❌ `secrets` |

A PR juntou cinco pipelines no mesmo working tree, numa rodada do `/cycle`: as fatias 2 e 3 de
`delivery-security-review` e três tarefas diretas. Cada uma tem pasta própria em `docs/features/`, com `analyze`,
`develop`, `review` e `test` em `done` e `observe` pendente (opcional). A tabela de conferência item a item das duas
fatias e as derivas estão na [spec](../../docs/features/delivery-security-review/spec.md). Resumo: **9 de 9 implementados**. Fatia 2: a API
recusa com `403 AUTH_FORBIDDEN_ORIGIN` a escrita que só o cookie autentica e que chega sem `Origin` (o bearer segue
aceito), e as quatro rotas de sessão das front-ends exigem `Origin` do mesmo host ou `Sec-Fetch-Site: same-origin`;
`setCookie` põe `Secure` sozinho em HTTPS, e o `x-locale` ganhou 180 dias; os sete `console.error` de
`packages/auth/server.ts` viraram `logEvent` com código; a API encerra o processo no boot em produção sem
`CORS_ORIGIN`; e as strings que faltavam ganharam `max`. Fatia 3: foto e avatar aceitam só objeto do bucket ou
`https://lh3.googleusercontent.com`; o upload conta os bytes ao ler e remove os metadados de JPEG, PNG e WebP, com
código próprio; o cadastro da landing trava o Google durante o envio; o formulário legado de `@repo/auth` saiu, e
`@repo/email` importa `server-only`. Nenhuma dependência, variável ou código de erro novo. O `/test` fechou a fatia 2
com 11 ✅ e 1 🔒 (o encerramento numa função da Vercel) e a fatia 3 com 10 ✅ e 2 parciais 🔒 (o envio real pela Resend
e a caixa de URL sem Storage).

A auditoria procurou senha, token, chave e e-mail fora de `@example.com` nos artefatos das cinco pastas e não achou
nada.

**O CI da execução de merge.** O `e2e` passou com 45 testes e nenhum instável, o primeiro verde da suíte na `main`
depois do teste instável da PR #73. O `secrets` (13:57 UTC) reprovou com `leaks found: 1`. O passo roda o Gitleaks
com `--redact` e sem relatório, então o log não diz arquivo nem regra; a identificação como a constante `LEAKY_TOKEN`
(`packages/auth/__tests__/serverErrorLogging.test.ts:62`), um JWT fictício que o teste usa para provar que o log não
vaza o token, veio de uma execução local do Gitleaks 8.30.1 na primeira parte desta auditoria e não foi repetida na
retomada (sem rede para baixar o binário). O mesmo job tinha reprovado na execução da PR (`gh run 45389706834`), e a
PR foi mergeada assim mesmo: sem branch protection (E3), nada impede. Como o passo só examina os commits novos de cada
push, o próximo merge não volta a reprovar por esse arquivo, a não ser que mexa na linha. Virou achado e a D22; a
sua resposta, em 2026-11-24, foi arquivar a spec e tratar o falso positivo como tarefa direta.

**O que a PR levou além do corte:** as três tarefas diretas (ver a seção seguinte); a remoção do `AuthProvider`
duplicado da landing, como desvio de uma delas; o pós-login da `apps/app` por carga completa
(`postLoginNavigation="full-page"`), que o `/review` da tarefa do laço aplicou na rodada 2; parágrafos novos ou
corrigidos em nove documentos (`docs/SECURITY.md`, `docs/PRE-PRODUCTION.md`, `docs/delivery/01-security-review.md`,
`docs/AUTH-SSO.md`, `docs/SETUP.md`, `docs/ROPA.md`, `docs/SUBPROCESSORS.md`, `docs/BACKUP.md` e
`docs/INCIDENT-RESPONSE.md`); e duas regras novas no `apps/app/CLAUDE.md` (pós-login por carga completa e o atributo
das barras fixas). O squash também levou a auditoria anterior (este arquivo e quatro specs).

## Tarefas diretas entregues (sem spec)

Correções que vieram de achados deste arquivo, sem spec própria. Ficam registradas aqui porque a pasta
`docs/features/<slug>/` delas não tem `spec.md`.

| feature | PR | achados fechados |
|---------|----|------------------|
| [`i18n-hydration-admin-delete-billing`](../../docs/features/i18n-hydration-admin-delete-billing/STATE.md) | #28, `295c8de`, 2026-09-26 | hidratação do dicionário client em `/en` e `/es`; A2 (arquivamento pelo admin sem cancelar a assinatura) |
| [`disabled-account-revocation`](../../docs/features/disabled-account-revocation/STATE.md) | #35, `1936369`, 2026-09-30 | 🔴 conta desativada pelo admin com o ID token aceito pela API por até 1 hora |
| [`arcjet-key-lazy-validation`](../../docs/features/arcjet-key-lazy-validation/STATE.md) | #36, `e791d3a`, 2026-09-30 | 🔴 `ARCJET_KEY` malformada lida no import de `packages/security`, que fazia a API responder 500 a toda requisição |
| [`admin-self-lockout-guard`](../../docs/features/admin-self-lockout-guard/STATE.md) | #37, `02c31b5`, 2026-10-04 | 🟢 o admin podia desativar, arquivar ou rebaixar a própria conta e perder o painel; D9 |
| [`action-menu-keyboard-delete`](../../docs/features/action-menu-keyboard-delete/STATE.md) | #40, `5f4a8e9`, 2026-10-07 | 🟡 "Excluir" do menu de ações não funcionava pelo teclado (WCAG 2.1.1); 🟡 o gatilho do menu não publicava `aria-haspopup` nem `aria-expanded` |
| [`server-locale-from-url`](../../docs/features/server-locale-from-url/STATE.md) | #41, `0a49a3b`, 2026-10-07 | 🟡 o `getDictionary()` do servidor lia o cookie `x-locale`, não a URL: primeira visita a `/en` e `/es` da web com Server Components em pt-br, e `<html lang>` das duas apps uma navegação atrasado (WCAG 3.1.1) |
| [`antd-theme-seed-colors`](../../docs/features/antd-theme-seed-colors/STATE.md) | #42, `dbcac2a`, 2026-10-07 | 🟡 as cores-semente do antd, passadas como variável CSS, viravam `#000000`: ícone e "Sim" da confirmação de exclusão do `ActionsMenu` a 1,06:1 e anel de foco dos componentes antd a 1,31:1 no tema escuro (WCAG 1.4.11) |
| [`account-deletion-dialog-focus`](../../docs/features/account-deletion-dialog-focus/STATE.md) | #43, `7fb2fe9`, 2026-10-09 | 🟡 o diálogo de exclusão de conta não levava o foco para dentro ao abrir (WCAG 2.4.3); de quebra, a senha digitada e a mensagem de validação voltavam ao reabrir depois de "Cancelar" |
| [`ui-strings-and-password-focus`](../../docs/features/ui-strings-and-password-focus/STATE.md) | #43, `7fb2fe9`, 2026-10-09 | 🟡 strings de UI soltas no design system, nos dois seletores de idioma e no breadcrumb (regra de ouro 2); 🟡 a paginação do antd em inglês nos três idiomas; e, sem linha prévia neste arquivo, o foco perdido depois de uma recusa da API nos dois diálogos de conta e o campo de senha da exclusão sem `autoComplete` nem `required` |
| [`date-input-locale`](../../docs/features/date-input-locale/STATE.md) | #44, `fa7041b`, 2026-10-14 | 🟡 "Pick a date" cravado no `DateInput`; 🟡 a data escolhida, o calendário e o seletor de mês em inglês em qualquer idioma; e, sem linha prévia neste arquivo, a data do formulário de contato da web também em inglês |
| [`date-input-navigation`](../../docs/features/date-input-navigation/STATE.md) | #45, `eb47e80`, 2026-10-14 | 🟡 o calendário abria no mês atual, e o nascimento de `entity` só navegava mês a mês; 🟡 a hidratação da `/contact` com fuso diferente; 🟢 o `initialFocus` obsoleto; 🟢 o caso de teste preso a outubro de 2026; 🟢 o `<Label htmlFor="date">` sem alvo na `/contact` |
| [`form-field-focus-and-names`](../../docs/features/form-field-focus-and-names/STATE.md) | #45, `eb47e80`, 2026-10-14 | 🟡 o campo de senha (e o de texto) desabilitado no envio, com perda de foco; 🟡 o `placeholder` do chamador ignorado; 🟡 o grupo de rádio sem nome; 🟡 o `Button` que encolhia no carregamento; 🟡 o `disabled` antes do spread |
| [`web-header-reflow-and-menu-name`](../../docs/features/web-header-reflow-and-menu-name/STATE.md) | #45, `eb47e80`, 2026-10-14 | 🟡 o botão do menu mobile da web sem nome; 🟡 o header logado rolando de lado a 1024 e 1280 px; 🟡 o header deslogado passando da largura a 1024 px e, em es, a 1280 px |
| [`web-docs-link-and-mobile-menu`](../../docs/features/web-docs-link-and-mobile-menu/STATE.md) | #46, `c8577b7`, 2026-10-16 | 🟡 o link de documentação da web que nunca aparecia, no header nem no footer; 🟢 o menu mobile da web que continuava aberto depois de seguir um link. Tabela de conferência na versão deste arquivo em `dd31a95` |
| [`api-auth-webhook-error-codes`](../../docs/features/api-auth-webhook-error-codes/STATE.md) | #46, `c8577b7`, 2026-10-16 | 🟡 A4 (o webhook respondia 500 para assinatura recusada); 🟡 `/auth/sign-in` sem validação, com 500 e string crua; 🟡 `GET /auth/me` com `{ message }` sem `error.code`. Tabela de conferência na versão deste arquivo em `dd31a95` |
| [`admin-archive-access-revocation`](../../docs/features/admin-archive-access-revocation/STATE.md) | #50, `4b0be90`, 2026-10-19 | 🟡 o usuário arquivado pelo admin entrava de novo com um perfil novo, e a sessão aberta seguia valendo; de quebra, `POST /auth/sign-in/google` deixou de responder 200 com `user: null` e uma sessão válida. Tabela de conferência na versão deste arquivo em `9b37e02` |
| [`google-sign-in-error-contract`](../../docs/features/google-sign-in-error-contract/STATE.md) | #51, `9b37e02`, 2026-10-19 | 🟡 `POST /auth/sign-in/google` lia o corpo sem validação (500 com corpo vazio) e devolvia a mensagem crua do provedor em 401 |
| [`password-unlink-email-restore`](../../docs/features/password-unlink-email-restore/STATE.md) | #51, `9b37e02`, 2026-10-19 | 🟡 se a devolução do e-mail falhasse depois de desvincular a senha, a conta ficava sem e-mail, sem revogação e sem registro do `uid` |
| [`request-body-size-limit`](../../docs/features/request-body-size-limit/STATE.md) | #51, `9b37e02`, 2026-10-19 | 🟢 as rotas públicas liam o corpo inteiro antes de o Zod recusar tamanho; de quebra, a conta das rotas de `/account` fora do rate limit no `docs/SECURITY.md:160` |
| [`api-edge-413-close-and-route-id`](../../docs/features/api-edge-413-close-and-route-id/STATE.md) | #53, `d19e6fd`, 2026-10-21 | 🟡 a conexão que ficava aberta depois do `413` do teto de corpo (PR #51); 🟡 o id com `%2F` que chegava ao `findById` de `entities/[id]` e `users/[id]` (PR #52); de quebra, a omissão do `docs/SECURITY.md` sobre o `413` e três âncoras de documento deslocadas pela PR #52 |
| [`notifications-bell-freshness`](../../docs/features/notifications-bell-freshness/STATE.md) | #53, `d19e6fd`, 2026-10-21 | 🟢 a lista do sino atrás do badge por até 60 s; 🟢 o badge que conservava o número depois de uma falha da contagem; 🟢 o popover encostado na borda a 375 px |
| [`leftover-ui-strings`](../../docs/features/leftover-ui-strings/STATE.md) | #54, `af763bb`, 2026-10-21 | 🟡 o login da landing validava em pt-br nos três idiomas; 🟡 a tela de erro global da app fixa em inglês, com `lang="en"` |
| [`web-global-error`](../../docs/features/web-global-error/STATE.md) | #54, `af763bb`, 2026-10-21 | a parte do `global-error` do 🟡 da `apps/web` sem `not-found`, `error` e `global-error`: a landing mostrava a tela embutida do Next, em inglês e sem botão de tentar de novo |
| [`web-auth-forms`](../../docs/features/web-auth-forms/STATE.md) | #55, `df381f4`, 2026-10-21 | duas das três partes do 🟡 do login e do cadastro da landing (o login que não levava a lugar nenhum e o cadastro sem e-mail de verificação); 🟢 o cartão encostado na borda a 375 px; 🟢 a falta de `noValidate` nos dois formulários |
| [`global-error-theme`](../../docs/features/global-error-theme/STATE.md) | #55, `df381f4`, 2026-10-21 | 🟢 as telas de erro global das duas apps sem estilo e sem tema |
| [`app-sign-up-copy`](../../docs/features/app-sign-up-copy/STATE.md) | #55, `df381f4`, 2026-10-21 | a metade da app do 🟡 da copy do cadastro, com o "¿" do login em es nas duas apps; de quebra, o `<head>` do login e do cadastro da app, que lia a folha da landing |
| [`organization-guardrails`](../../docs/features/organization-guardrails/STATE.md) | #58, `c0c06f2`, 2026-10-27 | 🟡 D10 (o admin arquivava o dono de uma organização com membros); 🟡 D11 (o rate limit dos convites contava a leitura da tabela); 🟢 a falha do Auth na conferência do convidado virava `500` sem código. Tabela de conferência na versão deste arquivo em `277da43` |
| [`organization-archived-member`](../../docs/features/organization-archived-member/STATE.md) | #58, `c0c06f2`, 2026-10-27 | 🟡 um perfil arquivado pelo admin contava como membro e travava a saída do dono |
| [`app-auth-forms`](../../docs/features/app-auth-forms/STATE.md) | #60, `a879fb5`, 2026-10-29 | 🟢 metade do alerta da sessão recusada (a frase traduzida); 🟢 `auth/user-disabled` em en; 🟢 os seis formulários da app sem `noValidate`; 🟢 o `AuthCard` da app a 375 px; de quebra, o "Could not persist session" e o "Failed to fetch" do Google da app |
| [`web-sign-up-copy`](../../docs/features/web-sign-up-copy/STATE.md) | #60, `a879fb5`, 2026-10-29 | 🟡 a copy do cadastro da landing ("Não tem uma conta?" e o subtítulo do login); 🟢 as duas formas de "as senhas não coincidem" em pt-br |
| [`delivery-stage`](../../docs/features/delivery-stage/STATE.md) | #63, `c9b4d9c`, 2026-11-19 | nenhum achado deste arquivo era o alvo; de quebra, o 🟢 do link morto do `FORKING.md` para o CRUD de referência. Entrou com `test: pending` |
| [`e2e-org-ownership-flake-and-web-api-url`](../../docs/features/e2e-org-ownership-flake-and-web-api-url/STATE.md) | #74, `c58f2ef`, 2026-11-24 | 🟡 o E2E instável de `organizationOwnership` no CI (o teste passa a esperar a `GET /organization/invitations` e o botão habilitado antes do axe, `apps/e2e/tests/organizationOwnership.spec.ts:20`, `:187`); 🟢 a pilha do E2E sem `NEXT_PUBLIC_API_URL` na landing (`apps/e2e/support/stackEnv.ts:87`) e, com ele, o 🟢 do logout feito na app que não chegava à landing no E2E (spec novo `crossAppSignOut.spec.ts`); de quebra, metade do 🟢 dos dois `AuthProvider` da landing (o interno saiu, `apps/web/app/[locale]/layout.tsx:39`) |
| [`app-auth-refused-session-reload-loop`](../../docs/features/app-auth-refused-session-reload-loop/STATE.md) | #74, `c58f2ef`, 2026-11-24 | 🟡 o laço de recarga do login e do cadastro da app com a sessão recusada (o provider desloga quando a gravação falha, `packages/auth/provider.tsx:370-372`, e o hook único `useSignedInRedirect` só navega com o cookie gravado, `apps/app/shared/hooks/useSignedInRedirect.ts:35-70`); 🟢 o `signInStartedHereRef` da landing que não voltava a `false` (`sign-in-form-client.tsx:54-58`); de quebra, o pós-login da app por carga completa (`provider.tsx:388-390`) |
| [`app-footer-focus-not-obscured`](../../docs/features/app-footer-focus-not-obscured/STATE.md) | #74, `c58f2ef`, 2026-11-24 | 🟡 o foco escondido pelo rodapé fixo no celular (WCAG 2.2 SC 2.4.11): `scroll-padding` de 80 px no `<html>` enquanto houver barra fixa ou `Navbar` (`apps/app/app/layout.tsx:71`), com o atributo nas três barras e no `Navbar`, teste de componente e E2E `focusNotObscured.spec.ts` |
| [`app-test-suite-stability`](../../docs/features/app-test-suite-stability/STATE.md) | #76, `a13768c`, 2026-11-26 | 🟡 a suíte da `app` que falhava sob carga, **mitigada sem prova de causa**: `afterEach(cleanup)` no `tableLoadMore`, prazo de 10 s nas esperas do `signInEmailLinkEntry` e consultas por rótulo no `auditFiltersDateInput`; a linha de base da tarefa não reproduziu os sintomas originais |
| [`account-avatar-polish`](../../docs/features/account-avatar-polish/STATE.md) | #76, `a13768c`, 2026-11-26 | 🟢 "Escolher imagem" habilitado sob personificação (`AccountProfileForm.tsx:117`, `disabled={isImpersonating}`); 🟢 o `src=""` no console (`ProfileDropdown.tsx:44`, `\|\| null`) |
| [`auth-revocation-failure`](../../docs/features/auth-revocation-failure/STATE.md) | #76, `a13768c`, 2026-11-26 | 🟡 três dos quatro chamadores que engoliam a falha da revogação; a desativação pelo admin responde `USERS_SESSIONS_NOT_REVOKED` (`apps/api/app/(routes)/users/[id]/route.ts:177`), traduzido nos três idiomas. O expurgo segue sem falhar, de propósito |
| [`repo-hygiene-ci`](../../docs/features/repo-hygiene-ci/STATE.md) | #76, `a13768c`, 2026-11-26 | 🟡 D22, o `LEAKY_TOKEN` (`// gitleaks:allow` em `packages/auth/__tests__/serverErrorLogging.test.ts:62`); 🟢 o `AGENTS.md` do `next dev` (`agentRules: false`, `packages/next-config/index.ts:5`); D16, o `ignore` de versão maior do `stripe` (`.github/dependabot.yml:11-13`), com o qual a #69 fechou |
| [`stripe-customer-lookup-mapper`](../../docs/features/stripe-customer-lookup-mapper/STATE.md) | #76, `a13768c`, 2026-11-26 | sem linha prévia: o `userMapper` vai no `super` do repositório (`user.repository.ts:47`) |
| [`focus-e2e-precondition`](../../docs/features/focus-e2e-precondition/STATE.md) | #76, `a13768c`, 2026-11-26 | 🟢 a pré-condição frágil do primeiro caso do E2E de foco, agora sobre todos os controles (`apps/e2e/tests/focusNotObscured.spec.ts:83-86`) |
| [`setup-docs-cleanup`](../../docs/features/setup-docs-cleanup/STATE.md) | #76, `a13768c`, 2026-11-26 | A3, `STRIPE_*` nos `.env.example` da `app` e da `web` (0 ocorrências agora); `docs/SETUP.md:209-210` com `gitleaks git --pre-commit [--staged]` |
| [`base-repository-id-precedence`](../../docs/features/base-repository-id-precedence/STATE.md) | #76, `a13768c`, 2026-11-26 | sem linha prévia: `{ ...raw, id }` no repositório base (`base.repository.ts:72`, `:79`) |
| [`avatar-preview-mobile-shrink`](../../docs/features/avatar-preview-mobile-shrink/STATE.md) | #76, `a13768c`, 2026-11-26 | sem linha prévia: `shrink-0` na prévia do avatar (`packages/design-system/components/ui/image-upload-input.tsx:171`) |
| [`google-signin-copy-i18n`](../../docs/features/google-signin-copy-i18n/STATE.md) | #76, `a13768c`, 2026-11-26 | 🟢 os dois textos fixos em inglês de `googleSignInApi.ts`, que passam pelo dicionário (`apps/app/shared/lib/googleSignInApi.ts:55-59`) |
| [`notification-markread-missing`](../../docs/features/notification-markread-missing/STATE.md) | #76, `a13768c`, 2026-11-26 | 🟢 `markRead` contra documento apagado: o repositório devolve `null` (`notification.repository.ts:69-80`) e a rota responde `404 NOTIFICATION_NOT_FOUND` (`notifications/[id]/read/route.ts:12-13`) |
| o E2E vermelho de `focusNotObscured` (conserto dentro de [`app-form-layout-centered`](../../docs/features/app-form-layout-centered/STATE.md), etapa D0) | #76, `a13768c`, 2026-11-26 | 🟡 o menu de ações que não abria: o clique passa por `toPass` até o menu abrir (`focusNotObscured.spec.ts:218`); o `e2e` passou nas execuções da PR e de merge |
| [`notification-read-race`](../../docs/features/notification-read-race/STATE.md) | #78, `6943ce9`, 2026-11-27 | 🟢 a corrida do `markAllReadByUserId`: o lote que falha com `NOT_FOUND` é relido na passada seguinte (`notification.repository.ts:103-115`); 🟢 o toast "Notificação não encontrada": o sino tira a linha sem aviso quando a API responde `NOTIFICATION_NOT_FOUND` (`apps/app/shared/hooks/useNotificationActions.ts:162`) |
| [`impersonation-and-unlink-copy`](../../docs/features/impersonation-and-unlink-copy/STATE.md) | #78, `6943ce9`, 2026-11-27 | 🟢 a copy de `AUTH_SESSIONS_NOT_REVOKED` no desvincular: o desvínculo da senha mostra um texto próprio que aponta para "Sair de todos os dispositivos" (`account/(hooks)/useSignInMethodMutations.tsx:75-76`); 🟢 o nome do admin no menu do perfil: sob personificação o fallback do Firebase deixa de valer (`ProfileDropdown.tsx:44-47`), e a saudação do início também (`CommonHomeClient.tsx`) |
| [`redirect-double-slash-guard`](../../docs/features/redirect-double-slash-guard/STATE.md) | #78, `6943ce9`, 2026-11-27 | sem linha prévia: o guard de redirect recusa caminho resolvido com `//` (`packages/auth/redirect.ts:43`) |
| [`small-api-web-fixes`](../../docs/features/small-api-web-fixes/STATE.md) | #78, `6943ce9`, 2026-11-27 | quatro candidatas desta lista: o link de "esqueci a senha" no login da landing (`sign-in-form-client.tsx:38-39`, `:169`); o guard de redirect sem a segunda decodificação, com o teste dentro de `packages/auth`; o `RegExp` com escape no E2E (`apps/e2e/support/regExp.ts:1`); o `start` da `web` e da `api` com `-p ${PORT:-3001}` e `-p ${PORT:-3002}` (`apps/web/package.json:7`, `apps/api/package.json:9`) |
| [`test-cleanup-and-todate`](../../docs/features/test-cleanup-and-todate/STATE.md) | #78, `6943ce9`, 2026-11-27 | 🟢 a limpeza global do Testing Library na `app` (`apps/app/vitest.setup.ts`, ligado em `vitest.config.mts:9`); 🟢 os três `toDate()` por duck-typing, trocados por `readFirestoreInstant` (`packages/shared/utils/helpers/normalizeFirestoreInstant.ts:23`, usado em `user.mapper.ts:96`, `organization-invitation.repository.ts:65` e `onboarding.ts:47`) |
| [`design-system-refresh`](../../docs/features/design-system-refresh/STATE.md) | #79, `48c4995`, 2026-11-28 | pedido direto, sem `analyze`; fechou 23 achados ligados ao antd, ao menu de ações, aos tokens e à landing (lista em [Achados da PR #78 e da branch de design](#-achados-da-pr-78-e-da-branch-de-design-2026-11-27)) e a D24 |
| [`design-refresh-followups`](../../docs/features/design-refresh-followups/STATE.md) | #79, `48c4995`, 2026-11-28 | 🟢 o tema do `Toaster` com `forcedTheme` (`sonner.tsx:16-17`); 🟢 o `try/finally` sem `catch` do `ActionsMenu` (`action-menu.tsx:156`); 🟢 o `pageSize` da `Table` que não acompanhava a prop (`table.tsx:155-162`); 🟢 metade do menu móvel da landing (o toque fora, `header/index.tsx:114-125`) |
| [`design-refresh-polish`](../../docs/features/design-refresh-polish/STATE.md) | #79, `48c4995`, 2026-11-28 | 🟢 o `MetricStrip` de quatro itens no layout de três (`MetricStrip.tsx:24-27`); 🟢 nenhum layout com `themeColor` (`apps/app/app/layout.tsx:26`, `apps/web/app/[locale]/layout.tsx:24`); de quebra, o foco no `body` depois de excluir uma linha (`action-menu.tsx:65-86`) e o seletor de tamanho que sumia com `hideOnSinglePage` (`table.tsx:250-258`) |
| [`table-search-feedback`](../../docs/features/table-search-feedback/STATE.md) | #79, `48c4995`, 2026-11-28 | 🟢 a outra metade do menu móvel da landing (o foco no `body` depois de seguir um link, `header/index.tsx:88-99`); de quebra, a busca sem resultado que dizia "Nenhuma entidade cadastrada." com registros fora do filtro (`table.tsx:211-239`) |
| [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md) | #81, `ebd8e54`, 2026-11-28 | item 4 da fila: `SECURITY.md:7` sem o login por link; `entitlements` fora do `ROPA.md` e do `SUBPROCESSORS.md`; âncoras do `ROPA.md` e do `SUBPROCESSORS.md:33`; o `requirePlanApi` do `PRE-PRODUCTION.md`; o `jsdom` do `write-tests`; os links mortos renderizados de `docs/features/` e a âncora morta de `session-refresh/spec.md:20` |
| [`tooling-gates-hardening`](../../docs/features/tooling-gates-hardening/STATE.md) | #81, `ebd8e54`, 2026-11-28 | itens 1, 2, 3, 8 e 10: o `typecheck` do `@repo/shared`, o `radix-ui: latest`, o `ubuntu-latest` do CI (fixado em `ubuntu-26.04`), o `RESEND_*` da landing e a pasta `founder/` |
| [`auth-session-hygiene`](../../docs/features/auth-session-hygiene/STATE.md) | #81, `ebd8e54`, 2026-11-28 | itens 5, 6 e 7: o `Authorization` depois da recusa no login, os `POST` duplicados de sessão e `getMergedUserFromIdToken`; de quebra, a gravação do cookie depois de deslogar |
| [`small-runtime-fixes`](../../docs/features/small-runtime-fixes/STATE.md) | #81, `ebd8e54`, 2026-11-28 | itens 9, 11, 12 e 14: o paginador que disputava com a busca, o `405` sem `error.code` em `/health` e `/health/ready`, o segundo `<title>` do 404 da landing e a medição do LCP para a E17 |
| [`dev-runtime-resilience`](../../docs/features/dev-runtime-resilience/STATE.md) | #81, `ebd8e54`, 2026-11-28 | itens 3 e 6 da segunda leva: o 🟡 da landing sem `NEXT_PUBLIC_FIREBASE_*` e o `verify-email-strict-mode-pending` |
| [`unverified-account-data-rights`](../../docs/features/unverified-account-data-rights/STATE.md) | #86, `f1e2a8e`, 2026-11-30 | item 1 da fila de 2026-11-30: o 🟡 de exportar e excluir a conta bloqueados até confirmar o e-mail (`requireAccountDataRightsApi`, `common-panel.ts:222`; detalhe em [Entrega da PR #86](#entrega-da-pr-86-2026-11-30)) |
| [`second-factor-test-timer`](../../docs/features/second-factor-test-timer/STATE.md) | #87, `e0932a1`, 2026-11-30 | item 1 da fila: o 🟡 do temporizador do `input-otp` que derrubou o `verify` do merge da PR #82 (`afterAll` em `apps/app/vitest.setup.ts:14`; detalhe em [Entregas da PR #87](#entregas-da-pr-87-2026-11-30)) |
| [`email-code-daily-cap`](../../docs/features/email-code-daily-cap/STATE.md) | #87, `e0932a1`, 2026-11-30 | item 3 da fila: o 🟢 do código de confirmação sem teto diário e com prazo e intervalo duplicados (`email-verification-code.ts:17`, `packages/shared/utils/helpers/emailVerificationCode.ts`) |
| [`email-code-followups`](../../docs/features/email-code-followups/STATE.md) | #88, `7e250fa`, 2026-12-01 | itens 1 a 3 da fila de 2026-12-01: o 🟢 da exclusão pelo admin sem apagar o código (`users/[id]/route.ts:241-247`), o 🟡 da ROPA sem `emailVerificationCode` (`docs/ROPA.md:92-95`) e o 🟢 da tela de confirmação com o botão habilitado depois do limite (`useEmailVerificationCode.ts:23-26`, `:73-78`) |
| [`app-shell-nav-and-focus`](../../docs/features/app-shell-nav-and-focus/STATE.md) | #88, `7e250fa`, 2026-12-01 | itens 4 e 5: o 🟢 do `Sheet` do celular que não fechava ao navegar (`Sidebar.tsx:149`) e o 🟢 do foco no `body` depois do "Sair sem salvar?" (`UnsavedChangesProvider.tsx:137`); de quebra, o foco devolvido ao gatilho quando o `Sheet` fecha (`packages/design-system/components/ui/sidebar.tsx:221-226`) |
| [`docs-and-manifest-hygiene`](../../docs/features/docs-and-manifest-hygiene/STATE.md) | #88, `7e250fa`, 2026-12-01 | itens 6, 7, 8 e 14: o guard de direitos do titular no `SECURITY.md` e no `apps/api/CLAUDE.md`; os dois 🟡 de manifesto do `@repo/auth` e o 🟢 do `@repo/shared`; o 🟢 da app que validava `RESEND_*` e o 🟢 do `FORKING.md` com o destino do contato; o 🟢 do `--sync` que não escrevia no `CHANGELOG.md` |
| [`small-runtime-fixes-2`](../../docs/features/small-runtime-fixes-2/STATE.md) | #88, `7e250fa`, 2026-12-01 | itens 9, 10, 12 e 13 e metade do 11: o 404 de segmento que trazia a home, o último anúncio do paginador, o código cru do Firebase sem variáveis, o 404 do ícone da landing e o cliente da app sem a URL da API. Entrou com `test: blocked` (C3 ❌): o laço do login com sessão no navegador virou a tarefa 3 da fila de 2026-12-02 |
| [`account-erasure-purge-followups`](../../docs/features/account-erasure-purge-followups/STATE.md) | #89, `179a234`, 2026-12-02 | itens 1 e 2 da fila de 2026-12-02: o segundo fator apagado no `DELETE` do admin (`users/[id]/route.ts:250-261`) e o código apagado na confirmação pelo link (`auth/email-verification/confirm/route.ts:102-108`), com a ROPA (`docs/ROPA.md:52-55`, `:95`) |
| [`api-url-missing-handling`](../../docs/features/api-url-missing-handling/STATE.md) | #89, `179a234`, 2026-12-02 | itens 3 e 8: o laço do login da app sem a URL da API (`useSignedInRedirect.ts:73-76`), que fecha o C3 de `small-runtime-fixes-2`, e a landing sem a URL (`apps/web/shared/lib/client.ts:9-31`) |
| [`web-not-found-and-hygiene`](../../docs/features/web-not-found-and-hygiene/STATE.md) | #89, `179a234`, 2026-12-02 | itens 4 a 7: o 404 localizado em `/favicon.ico` e `/api` (`apps/web/proxy.ts:69`), o seletor do gatilho do menu num lugar só (`sidebar.tsx:30`), o import do dicionário pelo nome do pacote (`packages/shared/utils/helpers/formattedError.ts:1`) e o guard de direitos do titular no `docs/AUTH-PANEL.md:45`, `:73-80` |
| [`web-root-locale-from-cookie`](../../docs/features/web-root-locale-from-cookie/STATE.md) | #89, `179a234`, 2026-12-02 | item 9: a raiz das duas apps redireciona para o idioma do cookie `x-locale` (`apps/web/proxy.ts:155-160`, `apps/app/proxy.ts:244-252`) |

As tabelas de conferência item a item de cada tarefa direta estão nas versões deste arquivo que o squash da PR
seguinte levou junto (de `02c31b5`, pós-PR #36, a `277da43`, pós-PR #58), e as pastas das features guardam o resto. As
da PR #60 estão na versão deste arquivo em `388a453`, na seção "Entregas desta rodada (PRs #60 a #63)". A PR #61 (o `next` em 16.4.3) não tem
pasta de feature; fechou o 🟡 do `@repo/auth` em `next 15.1.3`.

## Gates medidos nesta auditoria

Executados em 2026-12-17 (22h), neste workspace, na branch `feat/app-layout-single-domain` com o `HEAD` em `3144287`
e o working tree limpo; as edições de `specs/` desta rodada vieram depois, e nenhum gate lê essa pasta. **Sem
`--force`**, por decisão do orquestrador: o cache do turbo só devolve uma tarefa cujas entradas batem com as de agora.
Não copiados do CI nem do `/test` das features.

| execução | comando | resultado |
|----------|---------|-----------|
| 1 | `pnpm turbo run lint typecheck test` | ✅ **30 de 30 tarefas, 29 do cache, 1,8 s** (3 s de relógio, load 6). Só o `lint` rodou de novo (**1513 arquivos**, `No fixes applied`); os `typecheck` e os 14 `test` vieram do cache, verdes, sem `error TS`. O cache é legítimo: `git log a42f439..HEAD -- apps packages` vem vazio, e o turbo não enxerga `scripts/kickoff/` |
| 2 | `pnpm kickoff:test` | ✅ **68 de 68**, em 17 suítes, 0,33 s. Era 39 em `a42f439` e 44 depois da rodada 3 de `kickoff-market-fields`; os outros 24 vêm de `kickoff-app-layout-decision` (`appLayout.test.mjs`, novo, e casos novos em `documents`, `server` e `validate`) |
| 3 | `pnpm turbo run test:emulator` | **não rodou.** A porta 8080 segue com o emulador de Firestore de outra sessão (`lsof`: `java`, PID 29249). A auditoria não derruba processo que não subiu |

**Leitura:** a linha do CI sem o emulador fecha verde no código da branch, mas nesta rodada ela não mediu nada que
mudou: o que mudou está em `scripts/kickoff/`, que só o `pnpm kickoff:test` cobre, e esse comando não está no CI (ver os
[achados das 22h](#-achados-da-auditoria-de-2026-12-17-22h-na-branch-de-app-layout-single-domain)). Faltam o
`test:emulator` e o `pnpm e2e`, que só o CI ou uma máquina livre medem. A branch não tem PR
(`gh pr list --head feat/app-layout-single-domain --state all` vem vazio), então nenhum job rodou nela
(`gh run list --branch feat/app-layout-single-domain` vazio).

| workspace | arquivos | testes | Δ vs. noite de 2026-12-17 (`a42f439`) |
|-----------|---------:|-------:|---------------------------------------|
| `api` | 184 | 2836 | — |
| `app` | 220 | 1993 | — |
| `web` | 55 | 502 | — |
| `@repo/design-system` | 23 | 311 | — |
| `@repo/auth` | 20 | 282 | — |
| `@repo/email` | 8 | 260 | — |
| `@repo/shared` | 8 | 128 | — |
| `@repo/next-config` | 3 | 77 | — |
| `@repo/internationalization` | 8 | 74 | — |
| `@repo/security` | 3 | 65 | — |
| `@repo/analytics` | 4 | 58 | — |
| `e2e` | 4 | 41 | — |
| `@repo/sdk` | 7 | 41 | — |
| `@repo/payments` | 3 | 19 | — |
| **total** | **550** | **6687** | **—** |

Os totais saem do log desta execução (soma das linhas `Test Files` e `Tests` dos 14 workspaces); a divisão por workspace
não mudou porque os 14 `test` vieram do cache com as mesmas entradas.

CI: nada a conferir. `main` não mudou desde o merge da #96 (`gh run 50060554069`, verde nos seis jobs). Branch
protection, PRs do Dependabot e cabeças no remoto não foram remedidos; os números da manhã valem.

### Gates da rodada da noite de 2026-12-17 (`a42f439`)

Sem `--force`: 30 de 30 tarefas, 21 do cache, em 8 min 37 s com load até 82 (`lint` com 1512 arquivos, oito `typecheck`
executados sem erro, os 14 `test` do cache, 550 arquivos e 6687 testes, +8 e +65 sobre o fim da tarde, todos de
`landing-session-awareness`); `test:emulator` sem rodar pela porta 8080; `pnpm kickoff:test` não remedido (39 de 39). A
tabela por workspace está na versão deste arquivo em `3144287`.

### Gates da rodada do fim da tarde de 2026-12-17 (`80c4407`)

Sem `--force`: 30 de 30 tarefas, 18 do cache, em 24 s (`lint` com 1493 arquivos, onze `typecheck` executados sem erro,
os 14 `test` do cache, 542 arquivos e 6622 testes); `test:emulator` sem rodar pela porta 8080. A tabela por workspace
está na versão deste arquivo em `a42f439`.

### Gates da rodada da tarde de 2026-12-17 (`3262c2b`)

Sem `--force`: 30 de 30 tarefas, 24 do cache, em 15 s (`lint` com 1483 arquivos, cinco `typecheck` executados sem
erro, os 14 `test` do cache, 537 arquivos e 6571 testes); `test:emulator` sem rodar pela porta 8080; `pnpm kickoff:test`
39 de 39. A tabela por workspace está na versão deste arquivo em `80c4407`.

### Gates da rodada da manhã de 2026-12-17 (`39ea92b`)

Com `--force`, sem JDK 21 no caminho e sem o emulador (porta 8080 ocupada): a execução 1 fechou 30 de 30 tarefas em
2 min 48 s (`lint` com 1471 arquivos, os 15 `typecheck` sem erro, os 14 `test` verdes, 528 arquivos e 6471 testes), e
`pnpm kickoff:test` fechou 39 de 39. A tabela por workspace está na versão deste arquivo em `0aab21e`.

### Gates da rodada de 2026-12-02 (`7e250fa`)

Com `--force` e JDK 21: a execução 1 fechou 30 de 30 tarefas em 7 min 14 s, com load acima de 50 (`lint` com 1342
arquivos, os 15 `typecheck` sem erro, os 14 `test` verdes, 474 arquivos e 5847 testes), e o `test:emulator` fechou 348 de
348. A tabela por workspace está na versão deste arquivo em `39ea92b`.

### Gates da rodada de 2026-12-01 (`e0932a1`)

Com `--force` e JDK 21: a execução 1 fechou 30 de 30 tarefas em 2 min 15 s (`lint` com 1337 arquivos, os 15 `typecheck`
sem erro, os 14 `test` verdes, 469 arquivos e 5793 testes), e o `test:emulator` fechou 348 de 348. Load de 3 a 41. A
tabela por workspace está na versão deste arquivo em `7e250fa`.

### Gates das rodadas anteriores

A rodada da tarde de 2026-11-30 (`f1e2a8e`) fechou verde, 30 de 30 tarefas em 4 min 30 s e 348 de 348 no emulador, com
load de 50 a 96; o registro está na versão deste arquivo em `7e250fa`. A rodada do meio-dia de 2026-11-30 (`cd94753`) não fechou a linha do CI numa execução só (falhas de `Timeout starting
forks runner` e a suíte do design system travada, com load de 11 a 57); o registro completo está na versão deste arquivo
em `e0932a1`.

## Ordem recomendada

**Atualizado em 2026-12-17 (22h), na branch `feat/app-layout-single-domain`.** Nenhuma spec está `approved`. Há cinco
`proposed`, todas com `depends_on: []`. `kickoff-app-layout-decision`, a #1 da rodada da noite, foi entregue e está
fechada nesta branch, junto com a rodada 3 de `kickoff-market-fields`.

| # | id | valor · esforço | por que nesta posição |
|---|----|-----------------|-----------------------|
| 1 | [`admin-user-view-shortcut`](../../docs/features/admin-user-view-shortcut/spec.md) | médio · P | um app e o dicionário, sem contrato, sem API e sem infra. O destino do atalho no `single` (`commonHomePath`, `apps/app/shared/lib/localePath.ts:22-24`) e a regra 10 do `docs/AUTH-PANEL.md` §5 só existem nesta branch |
| 2 | [`admin-plan-prices`](../features/admin-plan-prices.md) | alto · M | SDK, API, app e dicionário; o caminho principal (criar o preço novo e arquivar o antigo) só se mede com a sandbox da Stripe. Nada no código chama `prices.create` |
| 3 | [`client-error-reporting`](../features/client-error-reporting.md) | médio · P | sem serviço novo; o corte passa pelo `apps/app/app/global-error.tsx`, que esta branch já alterou (`4115627`), e pelos dois boundaries por segmento |
| 4 | [`firebase-rules-deploy-ci`](../features/firebase-rules-deploy-ci.md), [`firestore-data-migrations`](../features/firestore-data-migrations.md) | médio · P/M | a primeira precisa de identidade no Google Cloud e só se prova num run do CI com segredo; a segunda é M, e nenhum fork pediu migração. A ordem entre elas não mudou desde 2026-11-30 |

**#1 decidida: `admin-user-view-shortcut`, nesta branch.** O orquestrador avisou que esta rodada roda aqui, porque o
`/cycle` não cria branch, e que qualquer spec restante entra na PR desta branch. Com as cinco independentes, a escolha
pôs o risco antes do valor:

- É a de menor raio. O corte acrescenta um item ao `ActionsMenu` da lista de usuários (`UsersListClient.tsx:177-204`;
  o componente já aceita `items`, `packages/design-system/components/ui/action-menu.tsx:89-95`) e uma chave ao
  dicionário nos três idiomas. Não toca SDK, API, proxy, sessão nem variável de ambiente. A regra de quem pode ser alvo
  já está na API (`apps/api/(shared)/lib/auth-request-context.ts:71-73`).
- Pertence a esta branch por um motivo técnico: o segundo item do corte abre `/{locale}/dashboard` no `single`, e
  `commonHomePath` só existe aqui. Numa branch a partir de `main`, o `/test` não mede o `single` até o merge, e a regra
  10 (ir ao site encerra a impersonação, `apps/app/shared/hooks/useSiteLink.ts`) só apareceria no rebase.
- O `/test` dela percorre a impersonação que esta branch alterou: o redirecionamento do
  admin que atua como outra pessoa (`(admin)/admin/layout.tsx:47-49`), o seletor compacto do `single` e a saída pelo
  link do site.

**Por que não `admin-plan-prices`, que vale mais.** É M, mexe no contrato do SDK (`packages/sdk/src/client/index.ts`) e
na API, e o que ela promete depende da Stripe. O modo degradado está no corte (sem Stripe ou com
`NEXT_PUBLIC_PRODUCT_MODE=simple`, o item some e a rota responde "cobrança desligada"), e um `/test` sem sandbox mede só
isso. A spec fecharia com 🔒 justamente nos itens que importam (preço criado, preço antigo arquivado, erro da Stripe
traduzido), dentro de uma PR que ainda não passou por CI nenhum. O lugar dela é uma branch a partir de `main` depois do
merge, com a Stripe de teste configurada.

**Parecer: o certo é abrir a PR antes (D6).** A branch soma 51 commits e cinco entregas sem um job de CI. O
`test:emulator`, o `pnpm e2e` e o T12 de `landing-session-awareness` (`apps/e2e/tests/crossAppSignOut.spec.ts`) nunca
rodaram nela, e os 68 testes do kickoff não rodam em CI nenhum. Cada feature a mais aumenta a revisão e o trabalho de
achar a causa se o primeiro run vier vermelho. `admin-user-view-shortcut` é a que menos pesa, mas pesa: traz código em
`apps/app`, que o `pnpm e2e` vai medir pela primeira vez junto com o resto. Se o orquestrador seguir, a condição de
parada é esta: se o `/test` não medir o atalho nos dois modos (`split` e `single`), a spec não fecha nesta rodada.

**Status da #1:** continua `proposed`. Levá-la adiante sem `approved` é triagem por pedido direto do usuário, como nas
entregas anteriores desta branch; o `/analyze` registra isso no `STATE.md` da feature. A pergunta em aberto da spec
(usuário desabilitado mostra "Ver conta"?) tem recomendação, e o `/analyze` confere o que a API aceita: o guard de
`auth-request-context.ts` checa só o tipo do alvo, não se a conta está desabilitada.

**Rodada da noite de 2026-12-17:** a #1 foi `kickoff-app-layout-decision`, a última spec do modo de uso, depois de fechar
`kickoff-market-fields` na mesma branch. As duas foram entregues no mesmo dia.

**Rodada do fim da tarde de 2026-12-17:** a #1 foi `landing-session-awareness`, por já não esperar nada e fechar o fluxo
do protótipo. Entregue no mesmo dia.

**Rodada da tarde de 2026-12-17:** a #1 foi `single-layout-top-navigation`, pelo menor raio (um app, sem contrato) e por
definir onde o "Voltar ao site" do `single` mora. Entregue no mesmo dia.

### Registro da rodada de 2026-12-02

Respeita `depends_on` (lido do frontmatter em 2026-11-30; as 5 vivas têm `depends_on: []`) e a regra do `/spec-audit` §7:
só `approved`, valor alto e esforço baixo primeiro. **Nenhuma spec está `approved`**: as cinco da triagem de 2026-11-29
entraram em `main` pela PR #85. A fila aprovada está vazia.

Para quando você triar as quatro `proposed`, a ordem que a auditoria recomenda é:

| # | id | valor · esforço | por que nesta posição |
|---|----|-----------------|-----------------------|
| 1 | [`client-error-reporting`](../features/client-error-reporting.md) | médio · P | P, sem serviço novo: o coletor existe desde a PR #82 (`packages/shared/utils/helpers/errorCollector.ts`) e fica desligado sem `SENTRY_DSN`, então o modo degradado já está decidido. O `/test` prova o corte inteiro localmente, forçando um erro de renderização |
| 2 | [`firebase-rules-deploy-ci`](../features/firebase-rules-deploy-ci.md) | médio · P | P, mas o efeito principal (o job publicar) só se prova com identidade num projeto real: o `/test` mede o caminho que pula sem configuração, e o resto fica 🔒 no `PRE-PRODUCTION.md` |
| 3 | [`firestore-data-migrations`](../features/firestore-data-migrations.md) | médio · M | M, e é a condição que falta para `list-column-sorting` voltar da fila; disputa o `docs/FORKING.md` com a #2 |
| 4 | [`last-used-sign-in-method`](../../docs/features/last-used-sign-in-method/spec.md) | baixo · P | o único valor baixo |

**Recomendação da auditoria para a #1: `client-error-reporting`.** É a única das quatro que entrega o corte inteiro sem
infra e sem decisão de produto pendente: o coletor, a variável e o modo desligado vieram com `observability-logging`, e
hoje um erro de renderização no navegador não chega a lugar nenhum (`apps/app/app/global-error.tsx:20` lê só `reset`).
Quanto mais telas entrarem sem isso, mais erro de produção passa sem registro. **Segunda opção:
`firebase-rules-deploy-ci`**, também P, que fecha a pendência que esta auditoria repete toda rodada (rules e índices não
medidos no projeto real); fica em segundo porque quase todo o corte termina 🔒 sem credencial de projeto.
**Descartadas para a #1:** `firestore-data-migrations` (M, e o ganho só aparece quando um fork atualiza o core) e
`last-used-sign-in-method` (valor baixo).

**Sem triagem, a rodada autônoma sai das tarefas diretas.** A recomendação de 2026-12-01 para a #1,
`admin-delete-purges-email-code`, entrou em `main` pela PR #88, junto com outras doze tarefas e metade da 11. A fila
remontada nesta rodada está em [A fila para uma rodada autônoma](#a-fila-para-uma-rodada-autônoma); a #1 dela é
**`admin-delete-purges-second-factor`**: P, uma rota da API e uma linha da ROPA, sem infra, e repete para o segundo fator
o que a PR #88 fez com o código de confirmação. **Atualizado no fim do `/cycle` de 2026-12-02:** os oito itens foram feitos na
branch `fix/cycle-backlog-2026-12-02` e aguardam merge; a próxima rodada sem triagem tem só a tarefa 9,
`web-root-locale-from-cookie`, feita na mesma branch (`docs/features/web-root-locale-from-cookie/`); o `/spec --sync` confere depois do merge.

O `/cycle` não aprova spec (`cycle-policy` §1).

### Ordem para rodar em sequência

A sequência que a auditoria anterior montou para a madrugada de 2026-11-30 (`organization-event-notifications`,
`undo-delete`, `unsaved-changes-guard`, `account-activity-history`, `core-versioning-fork-updates`) rodou inteira, nessa
ordem, e entrou em `main` pela PR #85. O par em que a ordem pesava (`undo-delete` antes de `unsaved-changes-guard`) não
colidiu: `unsaved-changes-guard` ligou o aviso pelos formulários e pelo provider, sem reescrever o `useEntityCrud.tsx`
que `undo-delete` tinha mexido. Não há sequência nova a propor, porque não há spec `approved`.

A [fila autônoma](#a-fila-para-uma-rodada-autônoma) e as [candidatas](#tarefas-diretas-candidatas) abaixo são de
tarefas diretas. A fila de 14 itens da rodada de 2026-11-28 está toda em `main`; a sobra, reconferida nesta rodada, está
nos [achados da PR #81](#-achados-da-pr-81-2026-11-28), em [Achados da PR #82](#-achados-da-pr-82-2026-11-29), em
[Achados da PR #83](#-achados-da-pr-83-2026-11-29), em [Achados da PR #84](#-achados-da-pr-84-2026-11-29) e em
[Achados da PR #85](#-achados-da-pr-85-2026-11-30).

**Registro das recomendações anteriores:** a auditoria de 2026-12-01 recomendou a fila de 14 tarefas diretas, com
`admin-delete-purges-email-code` na #1; treze entraram pela PR #88 e a 11 pela metade. A da tarde de 2026-11-30 recomendou a tarefa direta
`second-factor-test-timer`, entregue pela PR #87. A do meio-dia de 2026-11-30 recomendou `unverified-account-data-rights`,
entregue pela PR #86. A das 23h de 2026-11-29 recomendou
`organization-event-notifications` e a sequência das cinco `approved`, todas entregues pela PR #85. A do fim da noite de
2026-11-29 recomendou `checkout-trial-promotion-codes`, entregue pela PR #84. A da noite de 2026-11-29 recomendou
`checkout-return-sync`, que foi entregue pela PR #83. A da noite de 2026-11-28 não recomendou spec (nenhuma estava
`approved`) e levou as cinco restantes pelo pipeline por pedido seu, todas entregues pela PR #82. As anteriores estão nas
versões deste arquivo em `c9b4d9c`, `388a453`, `afb5b35`, `a391d1c`, `18288c9`, `5829ea3`, `c58f2ef`, `b7f9124`,
`a13768c`, `6943ce9`, `48c4995`, `ebd8e54`, `ce3f847`, `53e2732`, `554d832`, `cd94753`, `f1e2a8e`, `e0932a1` e
`7e250fa`.

### A fila para uma rodada autônoma

**Situação em 2026-12-17:** as linhas 1 a 9 da tabela abaixo estão em `main` pela PR #89 (ver
[Entregas das PRs #89, #90 e #96](#entregas-das-prs-89-90-e-96-2026-12-02-a-2026-12-17)). As linhas 10 e 11 seguem abertas
e viraram as tarefas 1 e 2 do `BACKLOG.md`; as âncoras delas andaram com a PR #90 (`header/index.tsx:236-243` para o
cadastro, `:214` e `:219` para o grupo, `:246-266` para o menu; `SocialSignInButtons.tsx:44-58`). As tarefas 3 a 20 do
`BACKLOG.md` vieram de `ui-ux-design-review` e têm as âncoras de `39ea92b` em
[Achados da auditoria de 2026-12-17](#-achados-da-auditoria-de-2026-12-17-pós-pr-96). A tabela abaixo é a de 2026-12-02,
mantida como registro.


Sem spec aprovada, o dia sai das tarefas diretas. A fila abaixo só tem o que roda **sem aprovação, sem infra e sem
branch do Dependabot**, dentro da [`cycle-policy`](../../.claude/cycle-policy.md). Cada linha vira um `/analyze` de
tarefa direta, com o `slug` sugerido. Montada em 2026-12-02 sobre `7e250fa`, com as âncoras reconferidas nesta rodada.
Todas são P. A coluna "UI" diz se o `/test` precisa de navegador (fluxo visível, três idiomas, claro, escuro e celular).

A ordem junta valor e risco: primeiro o que deixa dado pessoal para trás, depois o defeito que o usuário vê, depois
limpeza e documentação. Itens que disputam o mesmo arquivo estão em sequência; a coluna `contends_on` é aproximada, lida
das âncoras.

| ordem | slug sugerido | escopo (arquivo:linha) | critério de pronto | UI | depende de | `contends_on` aproximado |
|-------|---------------|------------------------|--------------------|----|------------|--------------------------|
| 1 | `admin-delete-purges-second-factor` | `apps/api/app/(routes)/users/[id]/route.ts:186` (o `DELETE` apaga o código em `:241-247`, mas não chama `userSecondFactorRepository.purgeByUid`, que a exclusão pela própria pessoa chama em `apps/api/(shared)/lib/account-erasure.ts:246`); `docs/ROPA.md` (0 ocorrências de `userSecondFactor`; coleção em `apps/api/(shared)/repositories/user-second-factor.repository.ts:105`) | o `DELETE` do admin apaga `userSecondFactor/{uid}` no mesmo ponto e com a mesma regra de falha do código (registra e segue `204`); teste de rota cobre a chamada e a falha; a ROPA ganha a coleção com os campos reais do mapper, a base legal e a retenção (apagada ao desligar o segundo fator, se o código fizer isso, e na exclusão pelos dois caminhos) | não | nenhuma | `users/[id]/route.ts` e o teste da rota, `docs/ROPA.md` |
| 2 | `email-link-confirm-purges-code` | `apps/api/app/(routes)/auth/email-verification/confirm/route.ts:96` (registra a verificação e responde, sem `purgeByUid`; a confirmação pelo código apaga em `auth/email-verification/code/confirm/route.ts:96-97`); `docs/ROPA.md:95` (declara que quem confirma pelo link mantém o documento) | a confirmação pelo link apaga `emailVerificationCode/{uid}` depois de registrar a verificação, e a falha não muda a resposta; teste de rota cobre os dois casos; o `ROPA.md:95` passa a dizer que o documento some nas duas confirmações | não | 1 (as duas mexem no `docs/ROPA.md`) | `auth/email-verification/confirm/route.ts`, `docs/ROPA.md` |
| 3 | `app-api-url-client-loop` | `apps/app/shared/hooks/useSignedInRedirect.ts:71-89` (grava o cookie por `/api/auth/session`, `:35`, e navega para o painel em `:89`; sem `NEXT_PUBLIC_API_URL` o layout autenticado devolve ao login e o ciclo recomeça); o proxy já parou de devolver ao painel (`apps/app/proxy.ts:273`, `:279`); medido em `docs/features/small-runtime-fixes-2/test/report.md:97`, `:123-142` | sem a URL, a pessoa com sessão no navegador vê o formulário de login, ou um aviso de configuração, sem navegar sozinha; com a URL, nada muda; teste do hook com a URL vazia prova que nada navega; o `/test` repete o C3 de `small-runtime-fixes-2` | sim (login da app) | nenhuma | `useSignedInRedirect.ts` e o teste do hook; talvez a rota `/api/auth/session` da app |
| 4 | `web-root-not-found-localized` | `/favicon.ico` e `/api` na landing respondem o 404 padrão do Next, em inglês e sem `lang` (`docs/features/small-runtime-fixes-2/test/report.md:71`, `:99-100`); o `apps/web/app/` não tem `not-found.tsx` na raiz, só em `[locale]`; o proxy da landing exclui `favicon.ico` do matcher (`apps/web/proxy.ts:61`) | os dois caminhos respondem 404 com o `not-found` localizado (no idioma padrão) e `<html lang>`, ou um ícone de verdade em `/favicon.ico`, pela decisão do plano; `pnpm lighthouse` sem 404 novo no console | sim (404 da landing) | nenhuma | `apps/web/app/` (raiz), talvez `apps/web/proxy.ts` |
| 5 | `sidebar-trigger-selector-shared` | `[data-sidebar="trigger"]` escrito em `packages/design-system/components/ui/sidebar.tsx:226` e `:298` e repetido em `SIDEBAR_TRIGGER`, `apps/app/shared/providers/UnsavedChangesProvider.tsx:35` | o seletor sai de uma constante exportada pelo design system e é importado pelo provider; os testes de foco de `unsavedDialogFocusOpener.test.tsx` e `sidebarMobileCloseOnNavigate.test.tsx` seguem verdes | não (sem mudança visível) | nenhuma | `sidebar.tsx` do design system, `UnsavedChangesProvider.tsx` |
| 6 | `shared-formatted-error-package-import` | `packages/shared/utils/formattedError.ts:3` importa `../../../internationalization/translations/global` por caminho relativo, embora o pacote declare `@repo/internationalization` (`packages/shared/package.json:15`) e ele exporte `./translations/global` (`packages/internationalization/package.json:11`) | o import usa `@repo/internationalization/translations/global`; `typecheck` e `test` de `@repo/shared`, `app`, `web` e `api` verdes | não | nenhuma | `formattedError.ts` |
| 7 | `auth-panel-doc-data-rights-guard` | `docs/AUTH-PANEL.md:44` (diagrama com três guards) e `:60` (a seção da conta da própria pessoa) não citam `requireAccountDataRightsApi`, que o `SECURITY.md:40` e o `apps/api/CLAUDE.md:12` já listam | o documento cita o guard e as duas rotas que o usam, com a exceção de e-mail não confirmado; `grep -c AccountDataRights docs/AUTH-PANEL.md` maior que 0 | não | nenhuma | `docs/AUTH-PANEL.md` |
| 8 | `web-api-url-required` | `apps/web/shared/lib/client.ts:4` (`process.env.NEXT_PUBLIC_API_URL as string`); na landing a variável é opcional (`apps/web/env.ts:16`), então sem ela o SDK chama a própria origem | sem a variável, o cliente da landing recusa a chamada como o da app (`apps/app/shared/lib/client.ts:8-31`) e os formulários que dependem da API (contato, login e cadastro) mostram o canal como indisponível, sem chamar a própria origem; com ela, nada muda; teste do cliente | sim (formulários da landing) | nenhuma | `apps/web/shared/lib/client.ts`, telas da landing que usam o cliente |
| 9 | `web-root-locale-from-cookie` | `route()` de `apps/web/proxy.ts:140-158` (em `main`, `:116-134`): sem idioma no caminho, redireciona sempre para `/${defaultLocale}` e grava `x-locale` com o padrão (`:157`), sem ler o cookie que a própria função grava em `:161`. Medido no `/test` da rodada de 2026-12-02: depois de `/en`, `GET /` responde `location: /pt-br/` e regrava o cookie. O proxy da app faz o mesmo em `apps/app/proxy.ts:240-251` | na landing, `/` (e qualquer caminho sem idioma) redireciona para o idioma do cookie `x-locale` quando ele é um dos três aceitos, e para o padrão quando não há cookie ou ele é inválido; o cookie só é regravado com o idioma do destino; teste do proxy cobre cookie válido, inválido e ausente. O `/analyze` decide se a app recebe a mesma regra no mesmo passo | não (redirect; medível com `curl`) | a branch `fix/cycle-backlog-2026-12-02` em `main`, porque ela mexe no mesmo `apps/web/proxy.ts` | `apps/web/proxy.ts` e o teste do proxy; talvez `apps/app/proxy.ts` |
| 10 | `app-sign-in-long-labels-320` | no login da app, o `AuthActionLink` do link por e-mail (`apps/app/app/[locale]/(unauthenticated)/components/AuthActionLink.tsx:18-22`) e os botões sociais (`SocialSignInButtons.tsx:44-57`) usam o `Button` com `whitespace-nowrap` (`packages/design-system/components/ui/button.tsx:8`). Medido no `/test` de `last-used-sign-in-method`: em 320 px, `es`, "Recibir un enlace de acceso por correo" (`packages/internationalization/translations/apps/app/pages/signIn/index.ts:136`) sai do botão e do cartão, e "Continuar con Microsoft" encosta na borda | em 320 px, nos três idiomas, todo rótulo de botão do login e do cadastro da app fica dentro do botão e do cartão, quebrando linha ou encurtando o texto, pela decisão do plano; o selo "Usado da última vez" continua sem cobrir o rótulo; nenhuma rolagem horizontal | sim (login e cadastro da app) | nenhuma | `AuthActionLink.tsx`, `SocialSignInButtons.tsx`, talvez as chaves de `signIn` em `es` |
| 11 | `web-header-signup-320` | cabeçalho da landing: o link "Registrarse" (`apps/web/app/[locale]/components/header/index.tsx:249-256`, `buttonVariants({ size: "sm" })`) fica no grupo `ml-auto ... gap-2` (`:205`, `:211`) e o botão do menu vem logo depois, em outro bloco (`:263-283`). Medido no `/test` de `last-used-sign-in-method`: em 320 px, `es`, o botão encosta no ícone do menu | em 320 px, nos três idiomas, o botão de cadastro e o do menu têm espaço entre si e nenhum corta o outro; a marca continua visível; nenhuma rolagem horizontal | sim (cabeçalho da landing) | nenhuma | `apps/web/app/[locale]/components/header/index.tsx` |

**Por que nesta ordem.** O 1 deixa o segredo TOTP e os códigos de recuperação de uma conta excluída pelo admin no
Firestore, e fecha o mesmo molde que a PR #88 aplicou ao código de confirmação. O 2 é o terceiro caminho do mesmo
documento e corrige a ROPA, que hoje descreve a sobra; vem depois do 1 porque os dois editam o `docs/ROPA.md`. O 3 é o 🟡
que reprovou o `/test` da PR #88: a tela de login pisca sem parar para quem roda a app sem a URL da API. O 4 é a
consequência visível do item 9 da fila anterior. Do 5 ao 7 são limpeza de um arquivo cada, sem efeito para o usuário.
O 8 fica por último porque o plano dele precisa decidir o que cada tela da landing faz sem a URL, e a recomendação
padrão (espelhar a app e mostrar o canal como indisponível) é a que a rodada autônoma adota.

**Situação no fim do `/cycle` de 2026-12-02:** os itens 1 a 8 foram desenvolvidos na branch
`fix/cycle-backlog-2026-12-02`, agrupados em três features, todas com `/test` aprovado e **aguardando merge**: 1 e 2 em
[`account-erasure-purge-followups`](../../docs/features/account-erasure-purge-followups/STATE.md) (9 de 9 critérios), 3 e
8 em [`api-url-missing-handling`](../../docs/features/api-url-missing-handling/STATE.md) (7 de 7, com `pnpm e2e` 45 de 45)
e 4 a 7 em [`web-not-found-and-hygiene`](../../docs/features/web-not-found-and-hygiene/STATE.md) (13 de 13). O
`/spec --sync` depois do merge confere cada um em `main`. O item 9 é achado do `/test` desta rodada e é o único aberto da
fila (ver [Achados da rodada de 2026-12-02](#-achados-da-rodada-fixcycle-backlog-2026-12-02)).

**Mudanças em relação à fila de 2026-12-01:** os 14 itens saíram, treze entregues e o 11 pela metade, todos pela PR
#88 (ver [Entregas da PR #88](#entregas-da-pr-88-2026-12-01)). As tarefas 15 a 20 que a rodada de 2026-12-01 abriu
viraram as linhas 3, 1, 2, 4, 5 e 8, nessa ordem; a 16 levou junto a ROPA do segundo fator. Entraram a 6 e a 7, que o
`/analyze` de `docs-and-manifest-hygiene` deixou como achado (perguntas 2 e 3 do plano,
`docs/features/docs-and-manifest-hygiene/analyze/plan.md:513-517`). A tabela da fila de 2026-12-01 está na versão deste
arquivo em `7e250fa`.

**Fora da fila, de propósito:**

| item | por que não entra |
|------|-------------------|
| as PRs #77, #67 e #70 do Dependabot | o trabalho é na branch do Dependabot, e a regra desta rodada exclui |
| o `pnpm --filter email build` quebrado | a saída conhecida é a #68 do Dependabot (E21) |
| o `error.tsx` de segmento da `apps/web` | pede decisão sobre o root layout da landing (achado da PR #54) |
| a marca longa no header a 1024 px | decisão de produto: a marca sai do centro (`header/index.tsx:171`, `whitespace-nowrap`) |
| o laço de redirecionamento da conta arquivada antes da correção | pede uma medição que o `/test` não conseguiu montar |
| a suíte do design system sob carga | reproduzida pela primeira vez em 2026-11-30 (travou 17 min com load acima de 38), mas sem caso mínimo; passou na execução seguinte |
| o anúncio "Nenhum resultado" com o vazio real | o `/review` de `table-search-feedback` recomendou manter, e o `/test` mediu; fica como está |
| o gatilho da seção de direitos em `/confirm-email` sem indicação de que expande (PR #86) | polimento: o texto basta para entender a ação; fica nas candidatas |
| a personificação nas rotas do código de confirmação sem teste de rota (critério 14 do `/test` de `email-code-daily-cap`) | o código resolve o ator real (`resolveVerificationCodeActor`); falta só teste, e a auditoria não abre tarefa de teste sem defeito medido |
| `STATE.md` com `branch: -` ou `review: in-progress` depois do merge | a skill não deixa a auditoria editar o `STATE.md` além do `spec:`; soma à E11 |
| o laço entre painel e login com a URL da API configurada e a API fora do ar | pede decidir o que o proxy faz com a sessão que a API não confirma (E25, antiga D5) |
| `CHANGELOG.md:26-27`, que só cita o `/spec --close` como quem escreve a linha | a frase continua verdadeira; a pergunta 4 do plano de `docs-and-manifest-hygiene` decidiu não mexer |

### Tarefas diretas candidatas

Na ordem em que a auditoria as pegaria quando não houver spec para rodar. As 14 primeiras são a fila acima; esta seção
guarda as demais.

> **Saíram da lista em 2026-11-28, com a PR #79:** o acabamento da branch de design inteiro (o `Toaster` com
> `forcedTheme`, o `try/finally` do `ActionsMenu`, o `pageSize` do `Table`, o toque fora e o foco do menu móvel da
> landing, o `MetricStrip` de quatro itens e o `themeColor`) e a tabela que mostrava "vazio" antes de buscar: os seis
> chamadores passam `loading`, quatro ao `Table` (`AuditListClient.tsx:154`, `AccountSessionsPanel.tsx:134`,
> `OrganizationInvitationsTable.tsx:109`, `OrganizationMembersTable.tsx:144`) e dois ao contêiner da lista
> (`EntitiesListClient.tsx:182`, `UsersListClient.tsx:221`). Ver
> [Tarefas diretas entregues](#tarefas-diretas-entregues-sem-spec) e [Achados da PR #79](#-achados-da-pr-79-2026-11-28).

- **`second-factor-test-timer`, o temporizador do `input-otp` que sobrevivia ao fim de
  `apps/app/__tests__/secondFactorChallenge.test.tsx`**: **fechado em `main` pela PR #87 (`e0932a1`, 2026-11-30)**, com um
  `afterAll` no `apps/app/vitest.setup.ts:14` que espera 100 ms quando o arquivo montou o campo. Ver
  [Entregas da PR #87](#entregas-da-pr-87-2026-11-30).
- **A suíte do design system sob carga**: P a M, 🟡. Travou na execução 2 dos gates de 2026-11-30 (0% de CPU por 17 min, load de 38 a 57) e passou com 252 de 252 na execução 3.
- **`pnpm --filter email build` quebrado** (`'activeAnimations' is not exported from 'motion-dom'` no
  `@react-email/preview-server`): estacionado como E21, que depende da #68 do Dependabot.
- **As PRs vermelhas do Dependabot, uma tarefa direta por PR** (D16): a #77 reprova no `verify` e está em conflito com
  `main` (a `stripe` nova tipa `apiVersion` como `"2025-10-29.clover"` e o código fixa `"2025-09-30.clover"` em
  `packages/payments/index.ts:21`; o grupo também traz o `react-toastify`, que saiu de `main`); a #67 reprova no
  `verify` e no `e2e` e está em conflito; a #70 reprova no `verify`. Trabalho nas branches do Dependabot.
- **Laço de redirecionamento da conta arquivada antes da correção** (`user-merge.ts:62-68`, `apps/app/proxy.ts:271-286`,
  `authSession.ts:32-37`): P a M, e pede uma medição que o `/test` não conseguiu montar.
- **Aparelho encerrado com a tela aberta não sai sozinho** e **sessão expirada que perde a query**
  (`packages/auth/provider.tsx`): M; disputa o `provider.tsx` com o item 6 da fila.
- **Tela de erro global da `apps/api` com texto fixo** (`apps/api/app/global-error.tsx:19-22`): P, valor quase nulo.
- **Nome de marca longo no header a 1024 px**: decisão de produto. A marca segue sem `truncate`
  (`apps/web/app/[locale]/components/header/index.tsx:171`).
- **O primeiro toque perdido no botão da barra lateral no celular**
  (`packages/design-system/components/ui/sidebar.tsx:115-117`): P, pede emulação de toque no `/test`.
- **Da rodada pós-PR #74, 🟢:** o duplo clique no login da app, o `Maximum call stack` do `next dev` e as constantes
  duplicadas. O `Authorization` depois da recusa virou o item 5 da fila; a tabela "vazia" fechou. Ver
  [Achados da PR #74](#-achados-da-pr-74-2026-11-24).
- **Shift+Tab num textarea longo sob a navbar**: só medição. O `textarea.tsx:17-20` chama `scrollIntoView` no foco; o
  E2E põe o cursor no início do campo e não cobre o caso.
- **`verify-email-strict-mode-pending`, a página de troca de e-mail parada em "Confirmando o novo e-mail…" no
  `next dev`** (`apps/app/app/[locale]/(unauthenticated)/verify-email/components/ConfirmEmailChangeResult.tsx`, a
  mutation disparada no `useEffect` com `submittedRef`): P, 🟢. A troca acontece (`POST /auth/email-change/confirm`
  200, endereço novo verificado), mas o cartão "E-mail alterado" nunca aparece em `next dev`. Em `next build &&
  next start` o cartão aparece. Medido pelo `/test` de `signup-email-verification` em 2026-11-28, inclusive em
  `48c4995` (`main`) num worktree à parte, onde também fica preso, então o defeito é anterior àquela rodada. A causa
  provável é o efeito duplo do StrictMode com o React Query 5.90.20, que solta o observador da mutation chamada
  dentro do efeito. **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`dev-runtime-resilience`](../../docs/features/dev-runtime-resilience/STATE.md):** a página lê o
  resultado da promessa de `mutateAsync` (`apps/app/app/[locale]/(unauthenticated)/verify-email/(hooks)/useActionCodeOutcome.ts`);
  o `/test` mediu o cartão em até 3,4 s em `next dev` e em `next start`, com 1 `POST` por link.

As âncoras de código desta lista foram reconferidas em `48c4995`.

**Os demais candidatos não mudaram de motivo desde 2026-10-07 e não são mais reapresentados** (§5.1): o
`CommandDialog` em inglês, o 404 de arquivo inexistente (O1 da PR #41), as âncoras de documento deslocadas, o código
do erro em recusa esperada, o idioma das preferências, o asterisco do `Label`, o foco que sai do botão de enviar e o
`data-day`. O motivo de cada um está na linha do achado, em [Achados](#achados-correções-pontuais-não-specs).

## Lotes paralelos

Recalculado em **2026-12-17 (22h)**, a partir do `contends_on` de cada spec, lido do disco, pelo algoritmo de
[`/spec-audit` §6](../../.claude/skills/spec-audit/SKILL.md): elegíveis → ordem recomendada acima (não há `approved`) →
guloso por disjunção → teto de 3. As 12 entradas das seis specs somam 11 caminhos distintos, e todos existem no disco.

**Vista 1, a partir de `main` (o algoritmo). Elegíveis: 5 de 6.** Fica de fora só `list-column-sorting` (`deferred`).
Nenhuma elegível está `approved`: os lotes valem para depois da triagem.

| lote | specs | o que toca (`contends_on`) | por que não colidem |
|------|-------|----------------------------|---------------------|
| 1 | `admin-user-view-shortcut`, `admin-plan-prices`, `client-error-reporting` | nenhum declarado · `packages/sdk/src/client/index.ts`, `admin/routes.tsx` · os dois `global-error.tsx`, `errorCollector.ts` | lista de usuários · SDK e menu do admin · erro do navegador |
| 2 | `firebase-rules-deploy-ci` | `docs/PRE-PRODUCTION.md`, `docs/FORKING.md` | sozinha |
| 3 | `firestore-data-migrations` | `apps/api/package.json`, `docs/FORKING.md` | sozinha |

**Quem ficou fora do lote 1, nominalmente:** `firebase-rules-deploy-ci` ficou de fora **sem colisão**, barrada só pelo
teto de 3. `firestore-data-migrations` colide com `firebase-rules-deploy-ci` em `docs/FORKING.md`, como desde
2026-11-30, e por isso não divide o lote 2 com ela.

**Vista 2, nesta branch.** As mesmas cinco elegíveis e o mesmo lote 1. As duas specs do kickoff saíram da conta, e com
elas a disputa de `scripts/kickoff/` e do `docs/FORKING.md` que a rodada da noite resolveu pondo as duas em sequência.

**Arranjo sugerido:** este workspace, na branch atual, só com `admin-user-view-shortcut` (a #1). `admin-plan-prices` e
`client-error-reporting` esperam o merge desta branch e saem de `main`: a primeira pela Stripe, a segunda porque o
`apps/app/app/global-error.tsx` que ela declara foi alterado aqui (`4115627`), e uma branch a partir de `main` em
paralelo conflitaria nele.

**Ressalvas desta rodada:** `admin-user-view-shortcut` declara `contends_on: []`, mas o corte mexe em
`UsersListClient.tsx` e no dicionário do admin; `admin-plan-prices` também acrescenta chaves ao dicionário do admin. A
previsão de `kickoff-app-layout-decision` errou para menos, como as anteriores: na entrada, declarava três arquivos de
`scripts/kickoff/`; tocou os três e mais nove fora de `docs/features/` e `specs/` (`server.mjs`, `styles.css`,
`kickoff.md`, `docs/FORKING.md`, `CHANGELOG.md` e quatro arquivos de teste). O `/spec --close` acrescentou o `kickoff.md`
e o `FORKING.md` ao `contends_on` da spec arquivada.

### Lotes das tarefas diretas

O mesmo algoritmo, aplicado à [fila de tarefas diretas](#a-fila-para-uma-rodada-autônoma) com o `contends_on`
aproximado de cada item, lido das âncoras reconferidas em 2026-12-02 (`7e250fa`). Uma tarefa só entra num lote quando o
que ela usa como dependência já está em `main`: a 2 espera a 1. Serve para quem quiser abrir mais de um workspace no
mesmo dia; quem roda em sequência segue a ordem da fila.

| lote | tarefas | por que não colidem |
|------|---------|---------------------|
| A | 1 `admin-delete-purges-second-factor`, 3 `app-api-url-client-loop`, 4 `web-root-not-found-localized` | rota de usuários da API e `docs/ROPA.md` · hook de login da app · raiz da `apps/web/app` |
| B | 2 `email-link-confirm-purges-code`, 5 `sidebar-trigger-selector-shared`, 6 `shared-formatted-error-package-import` | rota de confirmação pelo link e `docs/ROPA.md` · `sidebar.tsx` do design system e provider da app · `formattedError.ts` |
| C | 7 `auth-panel-doc-data-rights-guard`, 8 `web-api-url-required` | `docs/AUTH-PANEL.md` · cliente e telas da landing |

**Quem ficou fora do lote A, nominalmente:** a 2 colide com a 1 no `docs/ROPA.md` e depende dela. A 5 e a 6 ficaram de
fora **sem colisão**, barradas pelo teto de 3. A 7 e a 8 descem para o lote C pelo mesmo teto.

**Cuidados.** A 4 e a 8 tocam a `apps/web` em pontos diferentes (raiz do `app/` contra o cliente e as telas que o usam);
se o plano da 4 acabar no `apps/web/proxy.ts` e o da 8 também, rode em sequência. A 3 e a 5 são da `apps/app`, mas em
arquivos diferentes (hook de login contra o provider do aviso de alterações). A 6 muda um import usado pelas três apps:
o `typecheck` de todas confirma.

**Depois da rodada de 2026-12-02:** os lotes A a C foram feitos numa branch só, em sequência, e aguardam merge. Sobra a
tarefa 9, sozinha; ela parte de uma `main` que já tenha a branch, porque mexe no mesmo `apps/web/proxy.ts` que a tarefa
4 mexeu.

Os lotes da fila de 2026-12-01 (A a E, todas as tarefas em `main` pela PR #88) estão na versão deste arquivo em
`7e250fa`.

**Lotes da fila de 2026-11-28 (históricos, todas as tarefas em `main` pela PR #81):**

| lote | tarefas | por que não colidem |
|------|---------|---------------------|
| A | `shared-typecheck-gate`, `ci-runner-pin`, `docs-truth-sweep` | lockfile e `turbo.json` · `ci.yml` · só documentos |
| B | `pin-radix-ui`, `auth-header-after-refused-session`, `remove-unused-merged-user-from-id-token` | design system e lockfile · login da app e da landing · `apps/api` |
| C | `web-drop-email-env`, `session-post-dedupe`, `table-paginator-live-region` | `apps/web` e lockfile · `packages/auth/provider.tsx` · `table.tsx` |
| D | `founder-dir-gitignore`, `health-405-error-code`, `favicon-404-title` | `.gitignore` · `apps/api` · `apps/web` |
| E | `request-aborted-log-noise`, `landing-lcp-baseline` | `apps/api/proxy.ts` · medição |

**Quem ficou fora do lote A, nominalmente:** `pin-radix-ui` colide com `shared-typecheck-gate` no `pnpm-lock.yaml`;
`web-drop-email-env` também. `auth-header-after-refused-session` ficou de fora **sem colisão**, barrada só pelo teto de 3.
Os lotes B e C separam as três tarefas que tocam o lockfile, e cada uma precisa partir de `main` já com a anterior
mergeada, senão o `pnpm-lock.yaml` conflita.

**A ordem recomendada e os lotes respondem perguntas diferentes.** A ordem diz *o que vale mais a pena fazer*; o lote
diz *o que pode ser feito junto sem uma tarefa pisar na outra*. Se você só vai rodar uma coisa, rode a #1 da fila.

**Lição da PR #79 para o campo:** a branch de design não tinha spec nem `contends_on` e tocou 215 arquivos de `apps/` e
`packages/`. As três tarefas diretas feitas nela depois da auditoria anterior tocaram 11 arquivos fora de teste, sete
deles apontados pela lista de candidatas (`sonner.tsx`, `action-menu.tsx`, `table.tsx`, `header/index.tsx`,
`MetricStrip.tsx` e os dois `layout.tsx` raiz); os outros quatro foram o `themeColor.ts` novo, o
`apps/web/shared/lib/layout.ts`, a tradução da `Table` e a página de playground. **Lições anteriores:** a PR #78 declarou três caminhos e tocou os três, mais 83 de cinco tarefas diretas; a
#76 declarou nove e tocou seis; a #74 acertou os oito declarados; a #73 tocou 32 fora da lista; a #72, 13; a #71, 31;
a #65 acertou os sete declarados e tocou 19 fora da lista; a #64 tocou 67, a #62, 59, e a #57, 131.

### Nota de processo: a auditoria é de um workspace só

**Só um workspace roda a auditoria do backlog** (`/spec --sync --audit-only`); os outros rodam com
`--no-audit`. Sem essa disciplina, 3 agents regravam o `BACKLOG.md` ao mesmo tempo. É também por isso que
`specs/BACKLOG.md` **não** aparece em nenhum `contends_on`: esse conflito se resolve por processo, não por
dado (ver [`README.md`](../README.md#depends_on--contends_on)). As PRs #40 a #74 tocaram este arquivo só para levar a
auditoria anterior ou a spec dirigida, feitas num workspace só.

### A ressalva honesta

**Lote disjunto em `contends_on` reduz conflito; não elimina.** O campo é uma previsão feita lendo o corte de MVP, e o
histórico mostra que ela erra para menos quase sempre: entregas de spec tocaram de 2 a 131 arquivos fora da lista, e
as PRs #38 e #39, que rodaram em paralelo, dividiram seis arquivos sem declarar nenhum. Nenhuma rodada registrou
conflito de merge causado por esses erros.

## Precisam de decisão

| # | questão | recomendação | por quê |
|---|---------|--------------|---------|
| D2 | As cinco `proposed`: as três de 2026-11-29 e as duas que sobraram de 2026-12-17 | `admin-user-view-shortcut` nesta branch, se o `/cycle` seguir nela; `admin-plan-prices` numa branch a partir de `main` depois do merge, com a Stripe de teste; das antigas, se for uma, `client-error-reporting`, com os boundaries por segmento da app no corte, também depois do merge | a fila aprovada está vazia desde a PR #96, e o modo de uso está completo nesta branch. Ver [Ordem recomendada](#ordem-recomendada) |
| D6 | Abrir a PR de `feat/app-layout-single-domain` | abrir agora, antes de outra spec | a branch tem 51 commits e cinco entregas, está no remoto e nunca passou pelo CI; o `test:emulator`, o `pnpm e2e` e o T12 de `landing-session-awareness` só rodam lá, e os 68 testes do kickoff não rodam nem lá |
| D7 | As rotas `/api/*` da landing fora do Arcjet, com o `GET /api/auth/session` novo | tarefa direta no core para limitar essas rotas, ou, no mínimo, uma linha no roteiro de segurança da entrega (`docs/delivery/01-security-review.md`) | a entrega deixou o assunto para o `/deliver`, mas nenhum documento versionado o leva até lá, e a premissa de que o limite da API contém o volume não vale para as duas leituras que a rota faz. Ver [pendência 44](#pendências-vivas-sem-dono) |

D3, D4 e D5 saíram desta tabela em 2026-12-02 e viraram as linhas E23, E24 e E25 de
[Decisões estacionadas](#decisões-estacionadas-51): cada uma apareceu pelo menos duas vezes com a mesma recomendação, e
as três dependem de você (criar e publicar a tag, mudar a regra do changelog, decidir o desenho da sessão com a API fora
do ar). A D2 fica porque é a triagem que decide se a próxima rodada roda spec ou tarefa direta.

Resolvidos sem pergunta em 2026-12-17 (22h), por medição:

- **Se alguma PR entrou em `main` depois da rodada da noite**: não. `git log origin/main` segue em `39ea92b`.
- **Se a branch tem PR ou CI**: não. `gh pr list --head feat/app-layout-single-domain --state all` e
  `gh run list --branch feat/app-layout-single-domain` vêm vazios; a branch está igual ao remoto, em `3144287`.
- **Se `kickoff-market-fields` e `kickoff-app-layout-decision` estão arquivadas certo**: sim. Os dois `spec.md` têm
  `status: done`, `feature:` preenchido, a "Conferência da entrega" e `PR: pendente de merge`
  (`docs/features/kickoff-market-fields/spec.md:165`, `docs/features/kickoff-app-layout-decision/spec.md:190`); os
  dois `STATE.md` têm `spec:`, `branch: feat/app-layout-single-domain` e `test: done`; `specs/features/` não tem cópia;
  as linhas do `CHANGELOG.md` existem em `## [Não lançado]` (`:43-44`). Nenhum link de `specs/` aponta para o caminho
  antigo; o único alvo morto é o marcador `<topico>` do `TEMPLATE.md`.
- **Se as entregas fizeram parte de alguma spec viva**: não. Nenhum arquivo de `apps/` ou `packages/` mudou.
- **Se a porta 8080 continua ocupada**: sim, pelo emulador de outra sessão (PID 29249). A auditoria não o derrubou.

Resolvidos sem pergunta em 2026-12-17 (noite), por medição:

- **Se alguma PR entrou em `main` depois da rodada do fim da tarde**: não. `git log origin/main` segue em `39ea92b`.
- **Se a branch tem PR ou CI**: não. `gh pr list --head feat/app-layout-single-domain --state all` e
  `gh run list --branch feat/app-layout-single-domain` vêm vazios; a branch está igual ao remoto, em `a42f439`.
- **Se `landing-session-awareness` está arquivada certo**: sim. `docs/features/landing-session-awareness/spec.md` tem
  `status: done`, `feature:` preenchido, a "Conferência da entrega" e `PR: pendente de merge` (`:149`, `:219`); o
  `STATE.md` tem `spec: landing-session-awareness`, `branch: feat/app-layout-single-domain` e `test: done`;
  `specs/features/` não tem cópia; a linha do `CHANGELOG.md` existe em `## [Não lançado]` (`:42`). Nenhum link do repo
  aponta para `specs/features/landing-session-awareness.md`; as três menções que sobram são texto corrido em artefatos
  antigos de `docs/features/`.
- **Se a entrega fez parte de alguma spec viva**: não. Nenhum atalho na lista de usuários, nenhuma mudança no
  `packages/sdk/src/client/index.ts`.
- **Se o defeito de `kickoff-market-fields` segue**: seguia em `a42f439` (`scripts/kickoff/public/app.js:1302`).
  **Fechado depois desta rodada, na mesma branch**, pela rodada 3 da feature: `caretToRestore`
  (`scripts/kickoff/documents.mjs:72-83`) e `rerenderKeepingFocus` (`app.js:1298-1311`) selecionam o preço quando o foco
  chega de outro campo. O `/test` passou com 18 critérios aprovados e o `/spec --close` arquivou a spec em
  [`docs/features/kickoff-market-fields/spec.md`](../../docs/features/kickoff-market-fields/spec.md). Falta o commit.
- **Se a porta 8080 continua ocupada**: sim, pelo emulador de outra sessão (PID 29249). A auditoria não o derrubou.

Resolvidos sem pergunta em 2026-12-17 (fim da tarde), por medição:

- **Se alguma PR entrou em `main` depois da rodada da tarde**: não. `git log origin/main` segue em `39ea92b`.
- **Se a branch tem PR ou CI**: não. `gh pr list --head feat/app-layout-single-domain --state all` e
  `gh run list --branch feat/app-layout-single-domain` vêm vazios; a branch está igual ao remoto, em `80c4407`.
- **Se `single-layout-top-navigation` está arquivada certo**: sim. `docs/features/single-layout-top-navigation/spec.md`
  tem `status: done`, `feature:` preenchido, a "Conferência da entrega" e `PR: pendente de merge` (`:113`, `:161`); o
  `STATE.md` tem `spec: single-layout-top-navigation` e `test: done`; `specs/features/` não tem cópia; a linha do
  `CHANGELOG.md` existe em `## [Não lançado]`.
- **Se a entrega fez parte de alguma spec viva**: não. Nenhum link para o site no `TopNavbar`, nenhum atalho na lista de
  usuários.
- **Se o defeito de `kickoff-market-fields` segue**: sim, `scripts/kickoff/public/app.js:1302`.
- **Se a porta 8080 continua ocupada**: sim, pelo emulador de outra sessão (PID 29249). A auditoria não o derrubou.

Resolvidos sem pergunta em 2026-12-17 (tarde), por medição:

- **Se alguma PR entrou em `main` depois da rodada da manhã**: não. `git log origin/main` segue em `39ea92b`.
- **Se a branch `feat/app-layout-single-domain` tem PR**: não. `gh pr list --head feat/app-layout-single-domain
  --state all` vem vazio, e a branch está igual ao remoto.
- **Se a branch passou pelo CI**: não. `gh run list --branch feat/app-layout-single-domain` vem vazio.
- **Se `app-layout-single-domain` está arquivada certo**: sim. `docs/features/app-layout-single-domain/spec.md` tem
  `status: done`, a seção "Conferência da entrega" e `PR: pendente de merge` (`:140`); `specs/features/` não tem cópia.
- **Se as três dependentes têm o que precisam nesta branch**: sim. `NEXT_PUBLIC_APP_LAYOUT` e o contrato das zonas em
  `packages/next-config/app-layout.ts`, `commonHomePath` em `apps/app/shared/lib/localePath.ts:22-24`, `ZoneLink` em
  `apps/web/shared/components/ZoneLink.tsx`.
- **Se o defeito de `kickoff-market-fields` segue**: sim, `scripts/kickoff/public/app.js:1302`.
- **Se a porta 8080 continua ocupada**: sim, pelo `java` de PID 29249. A auditoria não o derrubou.

Resolvidos sem pergunta em 2026-12-17 (manhã), por medição:

- **Se as PRs #89, #90 e #96 foram mergeadas**: sim, `179a234` (2026-12-02), `5413b27` (2026-12-04) e `39ea92b`
  (2026-12-17), pelo `gh pr view`.
- **O CI no SHA de merge**: os seis jobs passaram nas três (`gh run 46949431468`, `47345906818` e `50060554069`).
- **Se as oito specs arquivadas pela branch estão em `main`**: sim, com o corte conferido (ver
  [Entregas das PRs #89, #90 e #96](#entregas-das-prs-89-90-e-96-2026-12-02-a-2026-12-17)).
- **Se havia spec entregue que ninguém fechou**: não. `kickoff-market-fields` tem o código em `main`, mas o `/test`
  bloqueado; não pode ser arquivada.
- **Se as linhas do `CHANGELOG.md` existem**: sim, para as oito.
- **Se a tag `v1.0.0` existe**: não (E23).
- **Se a `main` ganhou proteção**: não. `branches/main/protection` → 404, `rulesets` → `[]`.
- **Estado das PRs do Dependabot**: seis abertas, #68, #70, #91, #93, #94 e #95. A #67 e a #80 saíram da lista.
- **Se as branches das PRs saíram do remoto**: não. As três seguem lá, e o remoto tem 88 cabeças.
- **Se as rules e os índices estão publicados**: não medido. A auditoria não usa credencial de projeto.

Resolvidos sem pergunta em 2026-12-02, por medição:

- **Se a PR #88 foi mergeada**: sim, `7e250fa`, 2026-12-01 14:39 UTC (`gh pr view 88`), a partir de
  `fix/cycle-backlog-2026-12-01`.
- **O CI no SHA de merge**: os seis jobs passaram (`gh run 46669838191`, evento `push`, `changes`, `audit`, `secrets`,
  `verify`, `coverage` e `e2e`); os seis checks da PR também.
- **Se as tarefas da PR #88 estão em `main`**: treze sim e a 11 pela metade (ver
  [Entregas da PR #88](#entregas-da-pr-88-2026-12-01)).
- **Se havia spec a fechar ou arquivar**: não. As quatro features são tarefas diretas (`spec: -` ou `none`), e o
  `CHANGELOG.md` não mudou.
- **Se alguma spec viva tem parte do corte no código**: não (ver [Contadores](#contadores)).
- **Se a tag `v1.0.0` existe**: não. `git tag -l 'v*'` e `git ls-remote --tags origin 'v*'` vêm vazios (E23).
- **Se a `main` ganhou proteção**: não. `branches/main/protection` → 404, `rulesets` → `[]`.
- **Estado das PRs do Dependabot**: as mesmas quatro abertas, #67, #68, #70 e #80.
- **Se a branch da PR #88 saiu do remoto**: não. `fix/cycle-backlog-2026-12-01` segue lá (`df4222b`), e o remoto tem
  83 cabeças.
- **Se as rules e os índices estão publicados**: não medido. A auditoria não usa credencial de projeto.

Resolvidos sem pergunta em 2026-12-01, por medição:

- **Se a PR #87 foi mergeada**: sim, `e0932a1`, 2026-11-30 21:32 UTC (`gh pr list --state merged`).
- **O CI no SHA de merge**: os seis jobs passaram (`gh run 46517766331`); os checks da PR também.
- **Se as features da PR #87 foram fechadas e registradas**: não havia o que fechar. `second-factor-test-timer` e
  `email-code-daily-cap` são tarefas diretas (`spec: -`), com `test: done`; entraram em
  [Tarefas diretas entregues](#tarefas-diretas-entregues-sem-spec). O `CHANGELOG.md` não tem linha delas (D4).
- **Se o código da PR #87 está em `main`**: sim (ver [Entregas da PR #87](#entregas-da-pr-87-2026-11-30)).
- **Se alguma spec viva tem parte do corte no código**: não (ver [Contadores](#contadores)).
- **Se havia spec entregue que ninguém fechou**: não. Nenhum arquivamento, e o `CHANGELOG.md` não mudou.
- **Se a `main` ganhou proteção**: não. `branches/main/protection` → 404, `rulesets` → `[]`.
- **Estado das PRs do Dependabot**: as mesmas quatro abertas, #67, #68, #70 e #80.
- **Se a branch da PR #87 saiu do remoto**: não. `feat/email-code-daily-cap` segue lá, e o remoto tem 82 cabeças.
- **Se as rules e os índices estão publicados**: não medido. A auditoria não usa credencial de projeto.

Os itens resolvidos sem pergunta nas rodadas da tarde e do meio-dia de 2026-11-30 estão nas versões deste arquivo em
`e0932a1` e `f1e2a8e`.

## Decisões estacionadas (§5.1)

Recomendações que apareceram em duas rodadas ou mais com a mesma resposta. Pela
[§5.1 da `cycle-policy`](../../.claude/cycle-policy.md), elas **param de ser reapresentadas** até você mexer.
Cada uma tem dono e endereço. O histórico de cada célula está na versão deste arquivo em `9c793c6`, e o das linhas
que saíram nesta auditoria, na de `c9b4d9c`. **Saíram quatro em 2026-11-19:** a E9 (o deep link das abas da conta),
fechada pela entrega de `app-internal-ux-polish` na PR #62; a E13 (ligar o bloqueio de bot da landing), resolvida pela
sua aprovação de `delivery-infra-hardening`, que traz o item no corte; a E14 (qual spec levar ao `/cycle` sem nenhuma
`approved`), porque três estão `approved`; e a E15 (abrir a PR da pilha `fix/app-auth-forms`), porque a pilha virou a
PR #60. **Nenhuma saiu nas cinco auditorias de 2026-11-23, nem nas de 2026-11-25, 2026-11-27 e 2026-11-28.** Na de 2026-11-28, pós-PR #79, entraram a E21 (a antiga D26) e a E22 (a antiga D9), na segunda aparição sem resposta, e E3, E11 e E17 ganharam a medição da rodada. Na da noite de 2026-11-28, pós-PR #81, nenhuma entrou nem saiu; E1, E12 e E22 ficaram resolvidas para a rodada pelo seu pedido de levar todas as specs, e E3, E11 e E21 ganharam a medição. Na de 2026-11-27, pós-PR #78, entrou a E20 (a antiga D25, na segunda aparição sem resposta), a E17 encolheu com a branch de design, e E3, E4 e E11 ganharam a medição da rodada. Na de 2026-11-25, pós-PR #75, E3 e E11 ganharam a medição da rodada, e as demais foram relidas sem mudança. Na de 2026-11-24, pós-PR #74, entrou a E19 (a antiga D21, na segunda aparição sem resposta), e E3, E11 e E17 ganharam a medição da rodada. Na da noite de 2026-11-23, pós-PR #73, entraram três (E16 a E18, as antigas
D17, D18 e D19, na segunda aparição sem resposta), e E3, E4 e E11 ganharam a medição da rodada.

**Auditoria de 2026-12-17, pós-PR #96:** nenhuma entrou nem saiu. A E10 foi reaberta pelo usuário no mesmo dia: a
navegação passa para a flag de `app-layout-single-domain`, e a linha dela já diz isso. Remedidas: E3 (404 e `[]`; as PRs
#89, #90 e #96 entraram com os seis checks verdes no merge), E11 (as três saíram de `fix/cycle-backlog-2026-12-02`,
`fix/ui-ux-design-review` e `feat/passive-income-systems`, as três sem o segmento de projeto do padrão, e as três seguem no
remoto; dos sete `STATE.md` da #96, três gravam o nome anterior da branch e quatro gravam `-`; `docs/features/` tem 139
pastas, 24 com `review: in-progress`), E21 (a #68 do Dependabot segue aberta, verde e sem rebase desde 2026-11-28;
`apps/email/package.json:22` segue em `react-email` 4.3.2) e E23 (nenhuma tag `v*`, local ou no remoto).

**Auditoria de 2026-12-02, pós-PR #88:** entraram três, todas na segunda aparição ou depois com a mesma recomendação:
a E23 (a antiga D3, a tag `v1.0.0`, quatro rodadas), a E24 (a antiga D4, tarefa direta no changelog, três rodadas) e a
E25 (a antiga D5, o laço com a API fora do ar, duas rodadas). Nenhuma saiu. Remedidas: E3 (404 e `[]`; a PR #88 entrou com
os seis checks verdes, na PR e no merge), E11 (a PR #88 saiu de `fix/cycle-backlog-2026-12-01`, sem o segmento de projeto
do padrão, e a branch continua no remoto; os quatro `STATE.md` registram a branch real) e E21 (a #68 do Dependabot segue
aberta).

**Auditoria de 2026-11-30, pós-PR #85:** nenhuma entrou nem saiu. Remedidas: E3 (404 e `[]`; a PR #85 entrou com os
seis checks verdes, na PR e no merge), E11 (a PR #85 saiu de `feat/cycle-backlog-2026-11-30`, fora do padrão, e a branch
continua no remoto; os cinco `STATE.md` ficaram com `branch: -`, embora o `/review` de cada um registre os commits naquela
branch) e E21 (a #68 do Dependabot segue aberta). A E4 ganhou um caso a favor do gate: as cinco entregas da PR #85
passaram por `approved`.

**Auditoria de 2026-11-29 (23h), pós-PR #84:** nenhuma entrou nem saiu. Remedidas: E3 (404 e `[]`; a PR #84 entrou
com os seis jobs verdes no merge), E11 (a PR #84 saiu de `feat/checkout-trial-promotion-codes`, sem o segmento de
projeto do padrão, e a branch continua no remoto; o `STATE.md` registra a branch real, mas ficou com `review:
in-progress` depois do merge, o caso que a recomendação da E11 descreve) e E21 (a #68 do Dependabot segue aberta).

**Auditoria de 2026-11-29 (fim da noite), pós-PR #83:** nenhuma entrou nem saiu. Remedidas: E3 (404 e `[]`; a PR #83
entrou com os seis checks verdes, na PR e no merge), E11 (a PR #83 saiu de `feat/checkout-return-sync`, sem o segmento
de projeto do padrão, e a branch continua no remoto; o `STATE.md` registra a branch real) e E21 (a #68 do Dependabot
segue aberta). A D1 saiu de "Precisam de decisão" como tarefa direta, não como linha estacionada.

**Auditoria de 2026-11-29 (noite), pós-PR #82:** saíram a E1, a E12 e a E22, resolvidas pelo seu pedido da rodada de
todas as specs e entregues pela PR #82 (`observability-logging` com o coletor, `account-security-mfa` com a fatia 3 e
`one-time-purchase` com o estorno retirando o acesso). As linhas ficam na tabela com a nota, para quem procurar o número.
Remedidas: E3 (404 e `[]` de novo; a PR #82 entrou com os seis checks verdes na PR e o merge reprovou no `verify`), E11
(a PR #82 saiu de `feat/cycle-remaining-specs`, fora do padrão, e a branch continua no remoto) e E21 (a #68 do
Dependabot segue aberta). Nenhuma entrou.

| # | questão | dono | onde mora a decisão | recomendação registrada |
|---|---------|------|---------------------|-------------------------|
| E1 | `observability-logging` fecha como entregue, com o coletor virando spec P própria? (16 rodadas) | você | `docs/PRE-PRODUCTION.md` §11 (o coletor) | fechar e abrir spec P do coletor. A E12 pede a mesma coisa para `account-security-mfa`. **Resolvida para a rodada de 2026-11-28 (noite) pelo seu pedido de levar todas as specs:** o coletor é implementado dentro da spec | **Saiu em 2026-11-29: entregue pela PR #82.**
| E3 | Ligar branch protection na `main` | você, no painel do GitHub | `docs/PRE-PRODUCTION.md` §9 | ligar, exigindo `verify`, `e2e`, `secrets` e `audit` (a lista que o §9 pede desde a PR #65); não há pré-requisito técnico. É o que falta para o item 2 de [`e2e-testing`](../../docs/features/e2e-testing/spec.md). **Remedido em 2026-11-28 (noite), pós-PR #81: 404, `[]`.** A PR #81 entrou com os seis checks verdes, na PR e no merge. **Remedido em 2026-11-28, pós-PR #79: 404, `[]`.** A PR #79 entrou com os seis checks verdes, na PR e no merge. Remedido em 2026-11-27, pós-PR #78: 404, `[]`. A PR #78 entrou com todos os checks verdes, na PR e no merge. Remedido em 2026-11-26, pós-PR #76: 404, `[]`. A PR #76 entrou com todos os checks verdes, na PR e no merge. Remedido em 2026-11-25, pós-PR #75: 404, `[]`. A PR #75 entrou com o `e2e` vermelho na execução dela (`gh run 45625331528`), e a `main` está com as três últimas execuções de merge vermelhas. Remedido em 2026-11-24, pós-PR #74: 404, `[]`. **A PR #74 mostra o custo:** o job `secrets` reprovou na execução da PR (`gh run 45389706834`) e a PR foi mergeada assim mesmo; com a proteção exigindo `secrets`, o merge teria parado ali, e o falso positivo teria sido tratado antes de chegar à `main`. Remedido em 2026-11-23, pós-PR #73: 404, `[]`. A proteção não teria evitado o vermelho do merge da PR #73: o check exigido é o da PR, que passou, e o teste instável falhou só na execução de merge. Com a proteção, o job `secrets` também deixa de correr o risco do "bad revision" depois de um force-push (ver [Achados da PR #65](#-achados-da-pr-65-2026-11-23)) |
| E4 | O gate `approved` não é usado de forma consistente: das 40 specs entregues, quinze passaram por ele (`audit-log-levels`, da PR #78, e as duas da PR #76, `app-form-layout-centered` e `admin-own-account`, inclusive); antes delas, as quatro últimas `app-internal-ux-polish` (PR #62), `delivery-infra-hardening` (PR #65), `delivery-product-quality` (PRs #71 a #73) e `delivery-security-review` (PRs #64 e #74), as duas arquivadas em 2026-11-24. `plan-entitlements`, `in-app-notifications`, `magic-link-sign-in` e `organization-ownership-transfer` entraram no ciclo ainda `proposed`, e `teams-organizations` entrou `deferred` e saiu `done` sem passar por `approved`. Desde 2026-11-10 todas as entregas passaram pelo gate | você | `specs/README.md` (ciclo de vida) | remover `approved` do ciclo de vida ou fazer o `/cycle` recusar spec não aprovada; a auditoria recomenda a primeira |
| E5 | Prazo de retenção da coleção `auditEvent` | você | `docs/PRE-PRODUCTION.md` §1.3 | decidir um prazo padrão sem invocar o art. 15 do Marco Civil |
| E6 | Teto absoluto da sessão ultrapassável por até meia vida de cookie | — | `docs/PRE-PRODUCTION.md`, seção "Declaração — por quanto tempo uma sessão pode ser renovada" | manter o comportamento; o número está escrito onde o fork lê |
| E7 | Busca da tabela enxerga só as páginas carregadas | quem sentir a dor | [Lacunas](#lacunas-avaliadas-e-não-especificadas) | abrir spec quando houver caso de uso |
| E8 | Como medir visitas à `apps/web` | quem pedir | [Lacunas](#lacunas-avaliadas-e-não-especificadas) | o contador próprio é a única saída sem conta nem variável obrigatória |
| E10 | O que o modo `simple` deve fazer (a documentação descreve um redirecionamento que não existe) | você | achado A1 em [Achados](#-achados-abertos-reconferidos-ou-herdados) | **o usuário decidiu ignorar o modo por ora (2026-09-25)**. Reaberto por ele em 2026-12-17: a navegação passa para a flag nova de [`app-layout-single-domain`](../../docs/features/app-layout-single-domain/spec.md), que fecha A1, e `simple` fica só como interruptor da cobrança. **Fechado na branch de [`app-layout-single-domain`](../../docs/features/app-layout-single-domain/spec.md) em 2026-12-17, aguardando merge:** a navegação é `NEXT_PUBLIC_APP_LAYOUT` (`packages/next-config/app-layout.ts:13-25`), e `NEXT_PUBLIC_PRODUCT_MODE` ficou só como cobrança (`product-mode.ts:1-11`, `docs/AUTH-SSO.md:135-136`) |
| E11 | O registro da feature não acompanha o merge, e a branch sai fora do padrão `<project>/<type>/<title>` | você | `.claude/rules/git-commits.md` e `.claude/skills/spec-audit/SKILL.md` §4.1 | **Auditoria de 2026-11-28 (noite), pós-PR #81:** a PR #81 saiu de `feat/cycle-backlog-2026-11-28`, fora do padrão, e a branch **continua no remoto** depois do merge. Os seis `STATE.md` da PR registram a branch que o `/review` propôs para cada tarefa, nenhuma criada. **Auditoria de 2026-11-28, pós-PR #79:** a PR #79 saiu de `feat/design-system-refresh`, sem o segmento de projeto do padrão, e a branch **continua no remoto** depois do merge. Os quatro `STATE.md` da PR registram essa branch e `review: done`; as notas deles ainda dizem que a branch não foi mergeada, o que é registro da época. **Auditoria de 2026-11-27, pós-PR #78:** a PR #78 saiu de `feat/audit-log-levels`, sem o segmento de projeto do padrão, e a branch **continua no remoto** depois do merge. A PR levou o `/spec --close`, que fecha a spec na própria branch e resolve, para as próximas entregas com spec, a metade do registro que dependia do merge. Os seis `STATE.md` da PR registram a branch real e `review: done`. A branch de design desta auditoria, `feat/design-system-refresh`, também está fora do padrão. **Auditoria de 2026-11-26, pós-PR #76:** a PR #76 saiu de `feat/admin-account-forms-and-session-revocation`, criada pelo `/review` (sem o segmento de projeto do padrão, como a da PR #74), e a branch **continua no remoto** depois do merge. Os treze `STATE.md` da PR registram essa branch e `review: done`. Seguem **25** `STATE.md` com `review: in-progress`, agora entre 93 pastas. **Auditoria de 2026-11-25, pós-PR #75:** a PR #75 saiu de `guilhermebittelbrunn/spec-sync`, fora do padrão (sem tipo nem projeto), e a branch **continua no remoto** depois do merge. A PR não tem pasta em `docs/features/`, então não há `STATE.md` a acompanhar. Seguem **25** `STATE.md` com `review: in-progress`, entre 80 pastas. **Auditoria de 2026-11-24, pós-PR #74:** a PR #74 saiu de `feat/delivery-security-hardening`, criada pelo `/review` (a primeira desde a PR #64 que não saiu da branch do Conductor) e validada pelo regex dele, embora não tenha o segmento de projeto do padrão `<project>/<type>/<title>`, que a regra só dispensa para épico. Os cinco `STATE.md` da PR registram a branch real e `review: done`, o que resolve, para esta PR, a metade do registro. A branch **continua no remoto** depois do merge. Seguem **25** `STATE.md` com `review: in-progress`, agora entre 80 pastas. **Auditoria de 2026-11-23, pós-PR #73:** a PR #73 saiu de `guilhermebittelbrunn/cycle-command-v13`, a branch criada pelo Conductor, fora do regex e sem tipo nem projeto. O `/review` propôs `feat/delivery-product-quality-slice-3`, validou o nome e não o criou, porque o Conductor pede autorização para trocar de branch (`review/review.md` da feature); o `STATE.md` ficou com `branch: -` e `review: done`. A branch **continua no remoto** depois do merge, como as das PRs #65, #71 e #72. Seguem **25** `STATE.md` com `review: in-progress` depois do merge, entre 75 pastas. O registro das PRs #57 a #72 está nas versões deste arquivo em `afb5b35`, `a391d1c`, `18288c9` e `5829ea3`. Recomendação: a regra aceitar `fix/<slug>` e `feat/<slug>` para tarefa que cruza vários apps (como já aceita para épico); o `/review`, sob o Conductor, registrar no `STATE.md` a branch real de onde a PR vai sair; e a auditoria, ao confirmar o merge, gravar no `STATE.md` a linha `review` como `done` com o SHA e a branch |
| E12 | O destino da fatia 3 de `account-security-mfa` (segundo fator com códigos de recuperação, itens 5 e 6). Opções: **(a)** arquivar a spec como entregue em 4/6 e abrir uma spec `proposed` só do segundo fator; **(b)** voltar a spec para `proposed`, com as fatias entregues registradas nela; **(c)** manter `in-progress`; **(d)** marcar a fatia 3 como `deferred` dentro da spec | você | a spec [`account-security-mfa`](../../docs/features/account-security-mfa/spec.md) | **(a)**. Com `in-progress` e nenhuma feature ativa, a spec fica fora dos lotes para sempre. A pasta de destino ainda não tem `spec.md` (reconferido em 2026-10-22), então não há colisão. **Resolvida para a rodada de 2026-11-28 (noite) pelo seu pedido de levar todas as specs:** na prática, a opção (c), com a fatia 3 implementada dentro da spec. **Resolvida nesta rodada (2026-11-29):** a fatia 3 foi entregue na branch `feat/cycle-remaining-specs` e a spec fechou pelo `/spec --close`, arquivada em `docs/features/account-security-mfa/spec.md`, aguardando merge | **Saiu em 2026-11-29: entregue pela PR #82.**
| E16 | Aceitar que o 404 da landing dependa de JavaScript (era a D17, apresentada pós-PR #71 e pós-PR #72) | você | a spec [`delivery-product-quality`](../../docs/features/delivery-product-quality/spec.md), deriva da fatia 1 e "Perguntas em aberto" | aceitar. Com idioma válido, o servidor responde 404 com `<html id="__next_error__">` e o corpo vazio, e o cartão traduzido só aparece com JavaScript. O status e o `noindex` estão certos; a opção com `Suspense` transforma o 404 em 200, e a única saída conhecida é o `global-not-found`, experimental no Next 16. Recusando, o trabalho volta como tarefa direta, com um `request.get` no E2E contando o `<h1>` |
| E17 | Abrir a spec da dieta do bundle da landing (era a D18, apresentada pós-PR #72 e pós-PR #73) | você | `/spec` dirigida; o gatilho está no "Fora do corte" de [`delivery-product-quality`](../../docs/features/delivery-product-quality/spec.md) | **Reduzida de novo pela branch `feat/design-system-refresh`, que entrou em `main` pela PR #79 em 2026-11-28:** o antd saiu do repositório, então a dieta perdeu a maior parte do objeto. Sobra o `AuthProvider` que o `DesignSystemProvider` monta em toda página da landing (`packages/design-system/index.tsx:47-55`, usado em `apps/web/app/[locale]/layout.tsx:43`, era `:38` antes da PR #79). O `/test` da branch mediu a home em celular, cinco rodadas, e achou LCP de **4,0 s** na mediana (Performance de 60 a 87), com o parágrafo de apoio do hero como elemento de LCP e TBT alto; `main` não foi medido nas mesmas condições, então não há como dizer se a branch melhorou ou piorou. Recomendação atualizada: não abrir a spec agora; medir `main` e a branch com o mesmo procedimento (`pnpm lighthouse`, cinco rodadas, mediana) depois do merge e só então decidir se o `AuthProvider` da landing vale uma spec. **Com o merge, a medição virou o item 14 da fila autônoma** (`landing-lcp-baseline`): `6943ce9`, antes da PR #79, contra `48c4995`, com o mesmo procedimento. **Medido em 2026-11-28 por `small-runtime-fixes`, no working tree:** 4,01 s contra 3,95 s de mediana, cinco rodadas cada, com as cargas contaminadas pelo erro do Firebase sem `NEXT_PUBLIC_FIREBASE_*`. A PR #79 não mudou o LCP; a decisão de abrir a spec segue sua, agora com o número, e convém repetir a medição depois de corrigir o erro do Firebase na landing. **Repetida em 2026-11-28 por `dev-runtime-resilience`, já sem o erro do Firebase:** mediana de performance 88, LCP de 3,4 a 4,4 s (3,93 s de mediana), load de 4 a 6, elemento de LCP sempre o parágrafo do hero (`docs/features/dev-runtime-resilience/test/report.md:74-85`). O erro não era o que segurava o LCP. **Reduzida antes pela PR #74:** o `AuthProvider` duplicado saiu do layout da landing |
| E18 | As três escolhas da fatia 2 de `delivery-product-quality`: Node 22.19 para o Lighthouse 13, data por rota no sitemap, mediana no `pnpm lighthouse` (era a D19, apresentada pós-PR #72 e agora) | você | a spec [`delivery-product-quality`](../../docs/features/delivery-product-quality/spec.md), "Perguntas em aberto" | (a) Node, só junto de outro motivo; (b) data por rota, não; (c) mediana, sim, no procedimento do `/deliver` (rodar três vezes e citar a mediana), sem mudar o comando |
| E19 | As duas escolhas da fatia 3 de `delivery-product-quality` que o `/analyze` decidiu por padrão: (a) mandar os eventos também ao Vercel Analytics; (b) pôr a área no meio do título do admin (era a D21, apresentada pós-PR #73 e agora) | você | a spec [`delivery-product-quality`](../../docs/features/delivery-product-quality/spec.md), "Perguntas em aberto" | (a) não agora, porque eventos customizados do Vercel Analytics dependem de plano pago, segundo o plano da fatia, e o hook aceita um segundo destino sem mudar os chamadores; (b) não. As duas seguem como entregues se você não mexer |
| E20 | O admin precisa de uma ação para repetir só a revogação de sessões de uma conta desativada? (era a D25, apresentada pós-PR #76 e agora) | você | `docs/features/auth-revocation-failure/` (a tarefa que criou o `USERS_SESSIONS_NOT_REVOKED`) | sim, como tarefa direta pequena no painel de usuários. Hoje, se a revogação falha ao desativar, a API responde `USERS_SESSIONS_NOT_REVOKED` e a saída é reativar e desativar de novo, o que deixa as sessões antigas valendo nesse intervalo |
| E21 | Mergear a #68 do Dependabot (`react-email` 4.3.2 → 6.11.16) para tentar destravar o `pnpm --filter email build`, quebrado pelo `motion-dom` desde a PR #74 (era a D26, apresentada pós-PR #78 e agora) | você | a PR #68 no GitHub; o achado do build em [Achados da PR #74](#-achados-da-pr-74-2026-11-24) | mergear e medir o `pnpm --filter email build` depois. A `cycle-policy` §2 manda atualização de dependência passar por você, e o trabalho é na branch do Dependabot, que o ciclo não toca. **Medido em 2026-11-28:** o build segue quebrado em `main`; a #68 foi rebaseada depois da PR #79 e estava com os checks rodando. **Remedido na noite de 2026-11-28:** a #68 passa nos seis checks e está `MERGEABLE`; o build local está em [Gates](#gates-medidos-nesta-auditoria) |
| E22 | Na compra avulsa, o estorno feito no painel da Stripe retira o acesso? (era a D9, apresentada pós-PR #78 e agora) | você, quando `one-time-purchase` voltar da fila | a spec [`one-time-purchase`](../../docs/features/one-time-purchase/spec.md), "Perguntas em aberto" | sim. Sem isso, o acesso vitalício sobrevive ao dinheiro devolvido. A spec está `deferred` desde 2026-10-16, então a pergunta só volta junto com ela. **A spec entra na rodada de 2026-11-28 (noite) pelo seu pedido, e a recomendação (sim) é a adotada. Resolvida nesta rodada:** o estorno total retira o acesso, e `one-time-purchase` fechou na branch em 2026-11-29 (aguardando merge) | **Saiu em 2026-11-29: entregue pela PR #82.**
| E23 | Criar e publicar a tag `v1.0.0` que `core-versioning-fork-updates` pede (era a D3, apresentada de 2026-11-30 a 2026-12-01) | você | o cabeçalho do `CHANGELOG.md` (`:21-27`) e o roteiro do fork em `docs/FORKING.md:88-129`, que compara versões por tag | criar em `cd94753`, o commit que cortou a `1.0.0`, e publicar só a tag: `git tag -a v1.0.0 cd94753 -m "v1.0.0"` e `git push origin v1.0.0`. O `/cycle` não cria tag nem faz push. **Remedido em 2026-12-02:** `git tag -l 'v*'` e `git ls-remote --tags origin 'v*'` vazios |
| E24 | Tarefa direta que muda comportamento da API entra no `CHANGELOG.md`? (era a D4, apresentada em 2026-11-30 e 2026-12-01) | você | o cabeçalho da `1.0.0` no `CHANGELOG.md` e o §4.1 do `spec-audit` | manter a regra: não entra uma a uma, e [Tarefas diretas entregues](#tarefas-diretas-entregues-sem-spec) é o registro. A PR #88 mudou o `DELETE` do admin (apaga o código de confirmação) e tirou o export `./client-ui` do `@repo/auth`, que apontava para um arquivo inexistente; nada no SDK foi removido nem renomeado, e nenhum passo pede ação do fork |
| E25 | Com `NEXT_PUBLIC_API_URL` configurada e a API fora do ar, a sessão que a API não confirma entra em laço entre o layout autenticado e o proxy (era a D5, apresentada em 2026-12-01) | você | [Achados da PR #88](#-achados-da-pr-88-2026-12-01); `packages/auth/types.ts:47`, `:54` (`unknown` nunca é lido como recusa) | manter a regra de que API fora do ar não desloga ninguém e cortar o laço no layout autenticado, com uma tela de indisponibilidade em vez de mandar para o login. Não medido no `/test` da PR #88; o caso sem a URL é a tarefa direta 3 da fila |

**Uma recomendação repetida é decisão técnica e deveria virar linha de política.** A auditoria não edita `.claude/`,
então ela fica aqui como texto pronto para você colar:

- Em `.claude/cycle-policy.md` §2: *"Spec cujo corte a auditoria contestou em duas rodadas não entra em
  `/analyze` sem um bloco 'Reescopo que o `/analyze` deve aplicar' na própria spec. Se o bloco não existir,
  o `/cycle` escolhe a próxima."* Caso medido: `onboarding-flow` ficou seis rodadas presa pelo corte contestado,
  ganhou o bloco numa rodada e foi entregue na seguinte, 5/5. Reconferido em 2026-11-25: a linha não existe na
  política, que a PR #75 mexeu em quatro linhas.

**Fechada pela PR #75:** a recomendação para o §4.1 do `spec-audit` (reescrever os links de saída e de entrada da spec
movida). A skill ganhou o passo 8, "Conserte os links que o movimento quebrou", com os caminhos novos de
`reference/research/`. O passo ainda não cobre o link de entrada do `analyze/plan.md` da feature: são 27 mortos em
2026-11-26 (eram 18 em 2026-11-25) (ver [Contradições](#contradições-doc--código)).

## Dependências e bloqueios

As seis specs vivas declaram `depends_on: []`. A única que dependia de outra, `kickoff-app-layout-decision`, foi
entregue nesta branch junto com a dependência (`app-layout-single-domain`).

Fora do `depends_on`, três bloqueios por arquivo ou por infra: `firestore-data-migrations` fica fora do lote de
`firebase-rules-deploy-ci` por `docs/FORKING.md`; `client-error-reporting` declara o `apps/app/app/global-error.tsx`, que
esta branch alterou, e por isso não deve sair de `main` em paralelo antes do merge; e `admin-plan-prices` só se mede de
verdade com a Stripe de teste. `list-column-sorting` espera a decisão sobre `firestore-data-migrations`, que faria o
preenchimento do campo normalizado; a triagem de 2026-11-29 registrou isso como condição de volta, não como ordem
lógica, e a auditoria não acrescenta a dependência.

## Todas as specs

Títulos resumidos; o título completo está no frontmatter de cada arquivo. `app-layout-single-domain`,
`single-layout-top-navigation`, `landing-session-awareness`, `kickoff-market-fields` e `kickoff-app-layout-decision`
saíram da tabela com o `/spec --close` de 2026-12-17 e entram em [Entregues](#entregues) quando o merge for confirmado.

| id | título | audiência | valor | esforço | status | depende de |
|----|--------|-----------|-------|---------|--------|------------|
| [`admin-plan-prices`](../features/admin-plan-prices.md) | Preço dos planos editado no admin | produto | alto | M | `proposed` | — |
| [`admin-user-view-shortcut`](../../docs/features/admin-user-view-shortcut/spec.md) | "Ver conta" na lista de usuários | produto | médio | P | `proposed` | — |
| [`client-error-reporting`](../features/client-error-reporting.md) | Erros do navegador no coletor | dx | médio | P | `proposed` | — |
| [`firebase-rules-deploy-ci`](../features/firebase-rules-deploy-ci.md) | Publicar regras e índices pelo CI | dx | médio | P | `proposed` | — |
| [`firestore-data-migrations`](../features/firestore-data-migrations.md) | Migrações de dados versionadas | dx | médio | M | `proposed` | — |
| [`list-column-sorting`](../features/list-column-sorting.md) | Ordenar a listagem pela coluna | produto | médio | M | `deferred` | — |

## Entregues

**`purchase-withdrawal`** (2026-12-29, aguardando merge): conferência em [spec](../../docs/features/purchase-withdrawal/spec.md). `/test` com 21 aprovados e 1 não verificado.

Specs concluídas e **arquivadas** junto da feature que as implementou.

| id | entregue em | spec arquivada |
|----|-------------|----------------|
| `firestore-admin-access` | 2026-08-31 | [`docs/features/firestore-admin-access/spec.md`](../../docs/features/firestore-admin-access/spec.md) — 5/5; **item 4 contestado e reconfirmado** por medição em 2026-09-11 (403) |
| `ci-pipeline` | 2026-09-01 | [`docs/features/ci-pipeline/spec.md`](../../docs/features/ci-pipeline/spec.md) — ⚠️ fechada com 1 item do corte em aberto |
| `api-hardening` | 2026-09-09 | [`docs/features/api-hardening/spec.md`](../../docs/features/api-hardening/spec.md) — 5/5 do corte entregues |
| `transactional-emails` | 2026-09-10 | [`docs/features/transactional-emails/spec.md`](../../docs/features/transactional-emails/spec.md) — 6/6 do corte |
| `auth-recovery-verification` | 2026-09-11 | [`docs/features/auth-recovery-verification/spec.md`](../../docs/features/auth-recovery-verification/spec.md) — 5/5 do corte, conferidos um a um |
| `file-upload-storage` | 2026-09-14 | [`docs/features/file-upload-storage/spec.md`](../../docs/features/file-upload-storage/spec.md) — 5/5 do corte (PR #11, `9154776`). ⚠️ 6 critérios "não verificados" por o Cloud Storage não estar ativado |
| `account-settings` | 2026-09-15 | [`docs/features/account-settings/spec.md`](../../docs/features/account-settings/spec.md) — 6/6 do corte (PR #12, `a4df5ed`). ⚠️ O caminho feliz do **avatar** segue não verificado contra infra real |
| `firebase-emulator-seed` | 2026-09-15 | [`docs/features/firebase-emulator-seed/spec.md`](../../docs/features/firebase-emulator-seed/spec.md) — 5/5 do corte (PR #13, `8107f3f`) |
| `cookie-consent` | 2026-09-16 | [`docs/features/cookie-consent/spec.md`](../../docs/features/cookie-consent/spec.md) — 6/6 do corte (PR #16, `7c8ff7c`). ⚠️ Reabertura da escolha na `apps/app` só existe depois do login |
| `cursor-pagination` | 2026-09-16 | [`docs/features/cursor-pagination/spec.md`](../../docs/features/cursor-pagination/spec.md) — 5/5 do corte (PR #17, `c36e084`). ⚠️ O índice composto novo **precisa ser publicado** |
| `audit-log` | 2026-09-17 | [`docs/features/audit-log/spec.md`](../../docs/features/audit-log/spec.md) — 5/5 do corte (PR #18, `f08a84f`). ⚠️ **Três desvios registrados**; o índice composto de `auditEvent` **precisa ser publicado**. A imutabilidade da trilha ganhou uma exceção nomeada na PR #23 (`anonymizeUserLabels`) |
| `dashboard-home` | 2026-09-17 | [`docs/features/dashboard-home/spec.md`](../../docs/features/dashboard-home/spec.md) — 5/5 do corte (PR #19, `bfc4d8f`). ⚠️ **Três índices compostos** precisam ser publicados |
| `session-refresh` | 2026-09-17 | [`docs/features/session-refresh/spec.md`](../../docs/features/session-refresh/spec.md) — 6/6 do corte (PR #20, `cc93229`). ⚠️ A **revogação ponta a ponta segue 🔒 não verificada** |
| `user-activity-tracking` | 2026-09-19 | [`docs/features/user-activity-tracking/spec.md`](../../docs/features/user-activity-tracking/spec.md) — 5/6 do corte (PR #21, `e656331`). ✅ O item 4 parcial foi pago pela entrega de `data-rights-lgpd` |
| `admin-analytics-dashboard` | 2026-09-23 | [`docs/features/admin-analytics-dashboard/spec.md`](../../docs/features/admin-analytics-dashboard/spec.md) — 5/5 do corte (PR #22, `03498ae`). Gráfico entregue como histograma de recência |
| `data-rights-lgpd` | 2026-09-23 | [`docs/features/data-rights-lgpd/spec.md`](../../docs/features/data-rights-lgpd/spec.md) — **5/5 do corte** (PR #23, `ab11a5b`), item 3 dividido: arquivos sem prova contra bucket real, assinatura transferida para `billing-subscription` e paga pela PR #25. **Quatro derivas registradas** |
| `onboarding-flow` | 2026-09-24 | [`docs/features/onboarding-flow/spec.md`](../../docs/features/onboarding-flow/spec.md) — **5/5 do corte** (PR #24, `d52c4f0`), 20/20 critérios sob o emulador. Deriva no item 3, o deep link que voltava sem a query string: **fechada pela PR #47** (`apps/app/proxy.ts:285`, `:247`). O texto da spec arquivada (`spec.md:246`) descreve a deriva como aberta e não foi editado |
| `billing-subscription` | 2026-09-25 | [`docs/features/billing-subscription/spec.md`](../../docs/features/billing-subscription/spec.md) — **6/6 do corte** (PR #25, `a1f87d0`), mais o passo `billing` do expurgo herdado de `data-rights-lgpd`. 19 ✅ e 5 🔒 no `/test` (só conta Stripe real prova). ⚠️ Catálogo, portal, endpoint de webhook e chaves são passo manual por fork (`PRE-PRODUCTION.md` §12) |
| `admin-billing-insights` | 2026-09-25 | [`docs/features/admin-billing-insights/spec.md`](../../docs/features/admin-billing-insights/spec.md) — **5/5 do corte** (PR #27, `0659ede`). 18 ✅, 4 🔒 e 1 ❌ anterior à entrega (hidratação em `/en` e `/es`). ⚠️ **Duas derivas** contra o bloco de reescopo, sem efeito na tela, aceitas pelo usuário; o endpoint da Stripe de cada fork precisa ganhar `invoice.paid` (`PRE-PRODUCTION.md:542`, âncora remedida em 2026-10-20, pós-PR #52; era `:456`) |
| `e2e-testing` | 2026-09-25 | [`docs/features/e2e-testing/spec.md`](../../docs/features/e2e-testing/spec.md) — **4/5 do corte e 1 parcial** (PR #26, `c71755e`). ⚠️ O item 2 roda em toda PR mas **não bloqueia o merge** até o branch protection ser ligado (E3). O `STATE.md` segue com `test: blocked` pelo D3, corrigido na própria PR; o job `e2e` passou nas quatro execuções seguintes |
| `brand-config` | 2026-09-28 | [`docs/features/brand-config/spec.md`](../../docs/features/brand-config/spec.md) — **5/5 do corte** (PR #30, `e07252a`), 14 ✅, 0 ❌ e 1 🔒 no `/test` (nome não ASCII na Resend). Primeira spec entregue depois de passar por `approved`. ⚠️ Marca, logo e ícones por fork são passo manual (`PRE-PRODUCTION.md` §13) |
| `storage-emulator-rules-tests` | 2026-09-28 | [`docs/features/storage-emulator-rules-tests/spec.md`](../../docs/features/storage-emulator-rules-tests/spec.md) — **5/5 do corte** (PR #31, `2c285de`), 18 ✅, 0 ❌ e 1 🔒 no `/test`; o 🔒 (`verify` no GitHub) passou no merge, com 170 testes contra emulador. Segunda spec entregue depois de passar por `approved`. ⚠️ Deriva no item 5: o `build` não roda os testes contra emulador. Publicar `storage.rules` e ativar o bucket seguem passo manual (`PRE-PRODUCTION.md` §6) |
| `accessibility-conformance` | 2026-09-29 | [`docs/features/accessibility-conformance/spec.md`](../../docs/features/accessibility-conformance/spec.md) — **6/6 do corte** (PR #32, `3e5ec4c`), allowlist do axe vazia e `e2e` 22/22 no merge. Terceira spec entregue depois de passar por `approved`. ⚠️ Duas derivas de letra (título por área, `aria-invalid="false"` sem erro); checkout em carregamento e leitor de tela real seguem 🔒. O diff introduziu e corrigiu antes do merge o "Excluir" ilegível no hover |
| `account-email-change` | 2026-09-29 | [`docs/features/account-email-change/spec.md`](../../docs/features/account-email-change/spec.md) — **5/5 do corte** (PR #33, `f377c84`), 16 ✅, 0 ❌ e 1 🔒 no `/test` (entrega real do aviso pela Resend). Quarta spec entregue depois de passar por `approved`. ⚠️ Quatro derivas sem efeito no comportamento; o diff introduziu e corrigiu antes do merge dois defeitos de foco no diálogo novo. Resend, `FIREBASE_WEB_API_KEY` e o e-mail de suporte são passo manual por fork (`PRE-PRODUCTION.md` §3, §4 e §13) |
| `compliance-docs-kit` | 2026-09-30 | [`docs/features/compliance-docs-kit/spec.md`](../../docs/features/compliance-docs-kit/spec.md) — **6/6 do corte** (PR #34, `c7aa4d9`), 18 ✅, 0 ❌ e 2 🔒 no `/test` (backup no Blaze e conformidade jurídica). Quinta spec entregue depois de passar por `approved`. ⚠️ Cinco derivas sem efeito no conteúdo. Preencher os `[FORK]`, aceitar os DPAs e decidir o backup são passo manual por fork (`PRE-PRODUCTION.md` §14) |
| `plan-entitlements` | 2026-10-04 | [`docs/features/plan-entitlements/spec.md`](../../docs/features/plan-entitlements/spec.md) — **5/5 do corte** (PR #38, `2ed0df2`), 15 ✅, 0 ❌ e 1 🔒 no `/test` (entrega real da Stripe). Entregue sem passar por `approved` (E4). Sem deriva. ⚠️ Recursos cadastrados no Dashboard da Stripe, o sexto evento no endpoint e o custo do Entitlements são passo manual por fork (`PRE-PRODUCTION.md` §12, a partir da `:506`, que era `:456` até a PR #52); a demo em `entity` fica desligada sem `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` |
| `pricing-page-catalog` | 2026-10-16 | [`docs/features/pricing-page-catalog/spec.md`](../../docs/features/pricing-page-catalog/spec.md) — **5/5 do corte** (PR #47, `dd31a95`), 21 ✅, 0 ❌ e 3 🔒 no `/test` (catálogo, chamadas e checkout contra conta Stripe real). Sexta spec entregue depois de passar por `approved`. ⚠️ Quatro derivas sem efeito no que o corte pedia: rota nova `GET /payments/catalog`, cache de uma hora por instância, rota fora do rate limit de propósito, e quem tem sessão volta pelo bounce do proxy. Fechou a deriva do deep link de `onboarding-flow` e um open redirect em `packages/auth/redirect.ts`. Nenhum passo manual novo: o catálogo é o mesmo do `PRE-PRODUCTION.md` §12 |
| `linked-sign-in-methods` | 2026-10-19 | [`docs/features/linked-sign-in-methods/spec.md`](../../docs/features/linked-sign-in-methods/spec.md) — **6/6 do corte** (PR #48, `44b2b04`), 13 ✅, 0 ❌ e 3 🔒 no `/test` (popup real do Google, "User account linking" e `auth/unauthorized-domain` num projeto Firebase real). Sétima spec entregue depois de passar por `approved`. ⚠️ Quatro derivas sem efeito no que o corte pedia: desvincular no servidor, desvincular a senha encerra todas as sessões, definir senha também encerra todas, e `provider.tsx` intacto. Escolher o "User account linking" do projeto e autorizar os domínios do popup são passo manual por fork (`FORKING.md` §4, passos 3 e 4; declaração em `PRE-PRODUCTION.md:1225`, a seção da declaração, remedida em 2026-11-23 pós-PR #73; era `:1178` até a PR #73, `:1153` até a PR #71, `:1112` até a PR #65 e `:1103` até a PR #64) |
| `contact-support-channel` | 2026-10-19 | [`docs/features/contact-support-channel/spec.md`](../../docs/features/contact-support-channel/spec.md) — **5/5 do corte** (PR #49, `4eeb07b`), 16 ✅, 0 ❌ e 4 🔒 no `/test` (entrega real pela Resend, confirmação vista no navegador, `429` com `ARCJET_KEY` e e-mail preenchido num domínio real). Oitava spec entregue depois de passar por `approved`. ⚠️ Quatro derivas sem efeito no que o corte pedia: sem Resend o aviso só aparece no envio, o ROPA já tinha a atividade, o item do menu depende de `NEXT_PUBLIC_WEB_URL` e só aparece no painel comum, e cerca de vinte arquivos fora do `contends_on`. Definir `NEXT_PUBLIC_APP_SUPPORT_EMAIL` na `api` e na `web` é passo manual por fork; sem ela o canal fica indisponível (`PRE-PRODUCTION.md` §13, `:927-930`, remedida em 2026-11-23 pós-PR #65; era `:911-914` até a PR #65 e `:902-905` até a PR #64) |
| `in-app-notifications` | 2026-10-20 | [`docs/features/in-app-notifications/spec.md`](../../docs/features/in-app-notifications/spec.md) — **6/6 do corte** (PR #52, `3a118c6`), 17 ✅, 0 ❌ e 3 🔒 no `/test` (evento real da Stripe, índice ausente num projeto real e a TTL apagando o documento). Entregue sem passar por `approved` (E4). ⚠️ Três derivas sem efeito no que o corte pedia: dois índices compostos em vez de um, boas-vindas só para perfil comum, e contagem com teto de 100 lida a cada 120 s. Publicar os dois índices de `notification` e ligar a TTL em `expiresAt` são passo manual por fork (`PRE-PRODUCTION.md` §1.9, `:253`); medido em 2026-10-20, os índices não estão publicados no projeto de referência |
| `magic-link-sign-in` | 2026-10-22 | [`docs/features/magic-link-sign-in/spec.md`](../../docs/features/magic-link-sign-in/spec.md) — **6/6 do corte** (PR #56, `9c793c6`), 16 ✅, 0 ❌ e 2 🔒 no `/test` (`429` com `ARCJET_KEY` e o provedor de link desligado num projeto real). Entregue sem passar por `approved` (E4). ⚠️ Uma deriva de escopo: o link vai só para conta com senha e e-mail confirmado, e o item 6 ficou atendido por construção. Ligar a variável, ativar "Link de e-mail" no console e autorizar o domínio são passo manual por fork (`PRE-PRODUCTION.md` §15, `:675-707`); desligado por padrão |
| `teams-organizations` | 2026-10-23 | [`docs/features/teams-organizations/spec.md`](../../docs/features/teams-organizations/spec.md) — **5/5 do corte** (PR #57, `61a781e`), 23 ✅, 0 ❌ e 4 🔒 no `/test` (rate limit com `ARCJET_KEY`, entrega real do convite, índices publicados e TTL dos convites). Entrou no ciclo `deferred`, por instrução de foco, e saiu sem passar por `approved` (E4). ⚠️ Item 5 com ressalva: o admin ainda arquiva um dono com membros (D10). Deriva: membros e convites atrás de `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED`, desligada por padrão. Publicar os três índices de `entity` por `organizationId` antes do deploy, a TTL de convites e a variável nas duas apps são passo manual por fork (`PRE-PRODUCTION.md` §1.10 e §16) |
| `organization-ownership-transfer` | 2026-10-28 | [`docs/features/organization-ownership-transfer/spec.md`](../../docs/features/organization-ownership-transfer/spec.md) — **5/5 do corte** (PR #59, `277da43`), 16 ✅, 0 ❌ e 2 🔒 no `/test` (envio do convite e rótulo de convite enviado, sem provedor de e-mail). Entregue sem passar por `approved` (E4). ⚠️ Três derivas escritas na spec: o E2E grava o convite no emulador em vez de ler link, o dono novo fica com duas organizações (a saída e o expurgo leem a lista), e o convite enviado não grava o e-mail do convidado. A rodada 1 do `/test` reprovou "Tornar dono" pelo teclado; o `/review` corrigiu no `ActionsMenu`. Nenhum passo manual novo: valem o `PRE-PRODUCTION.md` §16 e as pendências 13, 24 e 30 |
| `app-internal-ux-polish` | 2026-11-19 | [`docs/features/app-internal-ux-polish/spec.md`](../../docs/features/app-internal-ux-polish/spec.md) — **5/5 do corte** (PR #62, `583194b`), 11 dos 13 itens de "Verificar no `/test`" confirmados, 1 parcial (o aviso de checkout, 🔒 sem Stripe) e 1 derrubado (o foco escondido pelo rodapé fixo, anterior à entrega, que virou achado). Nona spec entregue depois de passar por `approved`. Sem deriva de comportamento; o `contends_on` errou para menos (4 declarados, 59 fora da lista). Nenhum passo manual novo |
| `delivery-infra-hardening` | 2026-11-23 | [`docs/features/delivery-infra-hardening/spec.md`](../../docs/features/delivery-infra-hardening/spec.md) — **7/7 do corte** (PR #65, `afb5b35`), 12 ✅, 0 ❌ e 3 🔒 no `/test`; dois dos três 🔒 (os jobs no runner e o Dependabot cobrindo os workspaces) foram medidos depois do merge, e segue 🔒 a reprovação real de uma PR com segredo ou com dependência vulnerável. Décima spec entregue depois de passar por `approved`. ⚠️ Cinco derivas escritas na spec, entre elas o `audit` em `high` e o Gitleaks só nos commits novos; o `contends_on` acertou os sete arquivos. Restringir as chaves do Firebase, ligar os alertas do Dependabot e passar o Shield da API para `LIVE` são passo manual por fork (`PRE-PRODUCTION.md` §17, §9 e §8) |
| `delivery-product-quality` | 2026-11-24 | [`docs/features/delivery-product-quality/spec.md`](../../docs/features/delivery-product-quality/spec.md) — **9/9 do corte, em três fatias** (PR #71, `a391d1c`; PR #72, `18288c9`; PR #73, `5829ea3`). O `/test` da fatia 1 fechou com 11 ✅, 0 ❌ e 1 🔒 (o validador de Open Graph, que exige a landing publicada); o da fatia 2, com 0 ❌ e 1 🔒 (o `--url` contra uma preview da Vercel); o da fatia 3, com 14 ✅, 0 ❌ e 1 🔒 (os eventos numa propriedade GA4 real). Arquivada por decisão sua (D20) com a execução de merge da PR #73 vermelha por um E2E instável fora do corte, que a PR #74 consertou. ⚠️ Derivas escritas na spec, entre elas o 404 da landing que depende de JavaScript (E16). Fica fora do corte a home da landing abaixo da meta de desempenho da parte 3 (Performance 87 e LCP 3,9 s na mediana), estacionada em E17 |
| `delivery-security-review` | 2026-11-24 | [`docs/features/delivery-security-review/spec.md`](../../docs/features/delivery-security-review/spec.md) — **14/14 do corte, em três fatias** (PR #64, `388a453`, fatia 1; PR #74, `c58f2ef`, fatias 2 e 3). O `/test` da fatia 1 fechou com 15 ✅, 0 ❌ e 1 🔒; o da fatia 2, com 11 ✅ e 1 🔒 (o encerramento numa função da Vercel); o da fatia 3, com 10 ✅ e 2 parciais 🔒 (o envio real pela Resend e a caixa de URL sem Storage). Arquivada por decisão sua (D22) com o job `secrets` vermelho na execução de merge da PR #74, por um JWT fictício de teste; a marcação do falso positivo é tarefa direta. ⚠️ Sete derivas das fatias 2 e 3 escritas na spec; os quatro chamadores que engolem a falha da revogação seguem como achado |
| `app-form-layout-centered` | 2026-11-26 | [`docs/features/app-form-layout-centered/spec.md`](../../docs/features/app-form-layout-centered/spec.md) — **7/7 do corte** (PR #76, `a13768c`). `/test` com 10 ✅ em build de produção. Deriva: `Container.tsx` e `PageSkeleton.tsx`, declarados, não mudaram. Passo manual por fork: nenhum |
| `admin-own-account` | 2026-11-26 | [`docs/features/admin-own-account/spec.md`](../../docs/features/admin-own-account/spec.md) — **5/5 do corte** (PR #76, `a13768c`). `/test` com 14 ✅ e 1 🔒 (admin só com Google definindo senha). Deriva: o guard também cobre `POST /files` (upload pessoal) e `POST /account/password/set`. Passo manual por fork: nenhum |
| `audit-log-levels` | 2026-11-27 | [`docs/features/audit-log-levels/spec.md`](../../docs/features/audit-log-levels/spec.md) — **7/7 do corte** (PR #78, `6943ce9`), fechada na branch da feature pelo `/spec --close` e confirmada nesta auditoria com o CI de merge verde. `/test` com 14 ✅ e 2 🔒 (eventos de assinatura sem Stripe em modo teste; o 503 sem projeto real). Décima quinta spec entregue depois de passar por `approved`. Deriva: três pontos em que a spec estava imprecisa, escritos nela (o titular da confirmação pelo `localId`, a volta de `past_due` sem `subscription.activate`, o onboarding em transação). Passo manual por fork: os dois índices por `level`, o backfill e a TTL (`PRE-PRODUCTION.md` §1.11, §1.12 e §1.3) |
| `signup-email-verification` | 2026-11-28 | [`docs/features/signup-email-verification/spec.md`](../../docs/features/signup-email-verification/spec.md) — 9/9; implementada sem passar por `approved`; PR #81 (`ebd8e54`), CI verde no merge (`gh run 46202851809`); `/test` 31 ✅, 2 🔒 |
| `observability-logging` | 2026-11-28 | [`docs/features/observability-logging/spec.md`](../../docs/features/observability-logging/spec.md) — 6/6 em duas fatias (PR #15 e PR #82); coletor desligado sem `SENTRY_DSN`; PR #82 (`ce3f847`); seis checks verdes na PR, `verify` vermelho no merge por teste instável (D1) |
| `social-sign-in-providers` | 2026-11-28 | [`docs/features/social-sign-in-providers/spec.md`](../../docs/features/social-sign-in-providers/spec.md) — corte completo, `/test` com 15 aprovados, 0 reprovados e 4 não verificados; saiu de `deferred` por pedido seu; PR #82 (`ce3f847`); seis checks verdes na PR, `verify` vermelho no merge por teste instável (D1) |
| `account-security-mfa` | 2026-11-29 | [`docs/features/account-security-mfa/spec.md`](../../docs/features/account-security-mfa/spec.md) — 6/6, itens 1 a 4 nas PRs #12, #29 e #39 e a fatia 3 na PR #82; o segundo fator só vale com `AUTH_SECOND_FACTOR_KEY`; PR #82 (`ce3f847`); seis checks verdes na PR, `verify` vermelho no merge por teste instável (D1) |
| `international-billing` | 2026-11-29 | [`docs/features/international-billing/spec.md`](../../docs/features/international-billing/spec.md) — 17/17, as três fatias desligadas por padrão; sem passar por `approved`; PR #82 (`ce3f847`); seis checks verdes na PR, `verify` vermelho no merge por teste instável (D1) |
| `one-time-purchase` | 2026-11-29 | [`docs/features/one-time-purchase/spec.md`](../../docs/features/one-time-purchase/spec.md) — corte completo em modo degradado; a E22 resolvida pela recomendação; PR #82 (`ce3f847`); seis checks verdes na PR, `verify` vermelho no merge por teste instável (D1) |
| `checkout-return-sync` | 2026-11-29 | [`docs/features/checkout-return-sync/spec.md`](../../docs/features/checkout-return-sync/spec.md) — 5/5, fechada na branch da feature pelo `/spec --close`; PR #83 (`53e2732`), seis checks verdes na PR e no merge (`gh run 46324928246`); `/test` com 16 itens e nenhum ❌, 8 por teste ou medição ao vivo, 7 por teste com a parte contra a Stripe 🔒 e 1 🔒 inteiro (desenvolvimento sem `stripe listen`); roteiro F1 a F3 🔒 no `PRE-PRODUCTION.md:661-664`. Deriva: o sinal de pronto "uma notificação chega ao sino" não vale, porque a primeira ativação não avisa por regra anterior; a spec errou o sinal. Passo manual por fork: nenhum novo |
| `checkout-trial-promotion-codes` | 2026-11-29 | [`docs/features/checkout-trial-promotion-codes/spec.md`](../../docs/features/checkout-trial-promotion-codes/spec.md) — 4/4, fechada na branch da feature pelo `/spec --close`; PR #84 (`554d832`), seis jobs verdes no merge (`gh run 46339222211`); `/test` com 10 ✅, 0 ❌ e 3 🔒 (sandbox da Stripe); teste grátis por metadado do preço e código promocional por `BILLING_PROMOTION_CODES_ENABLED`, os dois desligados sem configuração; passos no item 12 do `PRE-PRODUCTION.md` |
| `organization-event-notifications` | 2026-11-30 | [`docs/features/organization-event-notifications/spec.md`](../../docs/features/organization-event-notifications/spec.md) — 6/6, fechada na branch pelo `/spec --close`; PR #85 (`cd94753`), seis jobs verdes no merge (`gh run 46441304314`); `/test` com 16 ✅ em duas rodadas; o nome de quem agiu é resolvido na leitura, a notificação guarda só o id. Passo manual por fork: nenhum novo |
| `undo-delete` | 2026-11-30 | [`docs/features/undo-delete/spec.md`](../../docs/features/undo-delete/spec.md) — 4/4; PR #85 (`cd94753`); `/test` com 18 ✅, 0 ❌ e 4 🔒 (fora do corte); 8 s medidos. Deriva: restaurar registro ativo responde 200 sem gravar. Passo manual por fork: nenhum |
| `unsaved-changes-guard` | 2026-11-30 | [`docs/features/unsaved-changes-guard/spec.md`](../../docs/features/unsaved-changes-guard/spec.md) — 4/4; PR #85 (`cd94753`); `/test` com 11 ✅ e 1 🔒 (a caixa nativa do `beforeunload`, mecanismo medido). Deriva decidida no plano: a peça ficou em `apps/app`, não no design system; a troca de idioma navega sem aviso. Passo manual por fork: nenhum |
| `account-activity-history` | 2026-11-30 | [`docs/features/account-activity-history/spec.md`](../../docs/features/account-activity-history/spec.md) — 5/5; PR #85 (`cd94753`); `/test` com 12 ✅ e 1 🔒 (503 sem índice num projeto real). Deriva decidida no plano: DTO próprio, sem rótulo nem uid de quem agiu, e o guard do painel comum. Passo manual por fork: o índice `involvedUserIds` + `createdAt`, já listado no `PRE-PRODUCTION.md` §1.2 |
| `core-versioning-fork-updates` | 2026-11-30 | [`docs/features/core-versioning-fork-updates/spec.md`](../../docs/features/core-versioning-fork-updates/spec.md) — 5/5; PR #85 (`cd94753`); `/test` com 15 ✅ e 1 🔒 (render no GitHub). Passo manual: a tag `v1.0.0`, que não existe (D3) |
| `last-used-sign-in-method` | 2026-12-02 | [`docs/features/last-used-sign-in-method/spec.md`](../../docs/features/last-used-sign-in-method/spec.md): corte completo, fechada na branch pelo `/spec --close`; triagem resolvida por pedido direto do usuário, sem passar por `approved`; PR #89 (`179a234`), seis jobs verdes no merge (`gh run 46949431468`); `/test` com 15 ✅ e o login social real 🔒. Passo manual por fork: nenhum novo |
| `ui-ux-design-review` | 2026-12-03 | [`docs/features/ui-ux-design-review/spec.md`](../../docs/features/ui-ux-design-review/spec.md): corte B do plano (18 lotes); PR #90 (`5413b27`), seis jobs verdes no merge (`gh run 47345906818`); `/test` em três partes, com reteste no navegador. Deixou as tarefas diretas 3 a 20 do `BACKLOG.md` e a spec a escrever do dicionário por idioma |
| `prelaunch-waitlist` | 2026-12-17 | [`docs/features/prelaunch-waitlist/spec.md`](../../docs/features/prelaunch-waitlist/spec.md): 7/7; PR #96 (`39ea92b`), seis jobs verdes no merge (`gh run 50060554069`); `/test` com 23 ✅, 0 ❌ e 4 não verificáveis. Passo manual: `PRE-PRODUCTION.md` §22 |
| `kickoff-dossier-import` | 2026-12-17 | [`docs/features/kickoff-dossier-import/spec.md`](../../docs/features/kickoff-dossier-import/spec.md): 6/6, só instrução e configuração; PR #96 (`39ea92b`); `/test` com 9 ✅ e 3 🔒. Depende de `kickoff-market-fields`, que entrou na mesma PR sem fechar. Passo manual: nenhum |
| `plan-usage-limits` | 2026-12-17 | [`docs/features/plan-usage-limits/spec.md`](../../docs/features/plan-usage-limits/spec.md): 6/6; PR #96 (`39ea92b`); `/test` com 15 ✅ e 4 🔒. Passo manual: `ENTITY_FREE_LIMIT` e os `lookup_key`, `PRE-PRODUCTION.md` §12 |
| `conversion-funnel-metrics` | 2026-12-17 | [`docs/features/conversion-funnel-metrics/spec.md`](../../docs/features/conversion-funnel-metrics/spec.md): 3/3; PR #96 (`39ea92b`); `/test` aprovado em duas rodadas. Passo manual: `purchase` como evento principal no GA4, `PRE-PRODUCTION.md` §19 |
| `lifecycle-emails` | 2026-12-17 | [`docs/features/lifecycle-emails/spec.md`](../../docs/features/lifecycle-emails/spec.md): 5/5; PR #96 (`39ea92b`); `/test` rodada 2 sem ❌. Passo manual: `CRON_SECRET` e e-mails da Stripe, `PRE-PRODUCTION.md` §12 e §23 |
| `usage-credits` | 2026-12-17 | [`docs/features/usage-credits/spec.md`](../../docs/features/usage-credits/spec.md): 6/6; PR #96 (`39ea92b`); `/test` rodada 2 sem ❌. Passo manual: metadado do produto, índice de `creditEntry` e termos de uso, `PRE-PRODUCTION.md` §24; quebra no SDK (`credits: null`) no `CHANGELOG.md` |

**Verificado na auditoria de 2026-12-17 (22h), na branch `feat/app-layout-single-domain`:** `docs/features/` tem
**143** pastas e **66** `spec.md` arquivados, todos com `status: done`. Nenhum arquivamento nesta rodada. As cinco specs
arquivadas nesta branch (as três do modo de uso, `kickoff-market-fields` e `kickoff-app-layout-decision`) estão com
`PR: pendente de merge`; a linha detalhada de cada uma nesta tabela fica para o §3.1, depois do merge. As quatro pastas
novas desde a PR #96 são as de `app-layout-single-domain`, `single-layout-top-navigation`, `landing-session-awareness`
e `kickoff-app-layout-decision`. Nenhum link relativo de `specs/` está morto, fora o marcador `<topico>` do
`TEMPLATE.md`.

**Verificado na auditoria de 2026-12-17 (pós-PR #96):** `docs/features/` tem **139** pastas e **61** `spec.md`
arquivados, todos com `status: done`. Nenhum arquivamento nesta rodada: as oito specs das PRs #89, #90 e #96 chegaram
arquivadas pela branch, e esta auditoria trocou o `PR: pendente de merge` de cada uma pelo número, pelo SHA e pela
execução de CI, e tirou o "aguardando merge" do Resumo. As treze pastas novas são as oito das specs, as quatro de tarefa
direta da PR #89 e `kickoff-market-fields`, ainda sem `spec.md`. Nenhum link relativo das onze specs vivas está morto.

**Verificado na auditoria de 2026-11-30 (pós-PR #85):** `docs/features/` tem **119** pastas e **53** `spec.md`
arquivados, todos com `status: done`. Nenhum arquivamento nesta rodada: as cinco specs da PR #85 chegaram arquivadas pela
branch, e esta auditoria trocou o `PR: pendente de merge` de cada uma pelo número, pelo SHA e pela execução de CI. O
verificador de links, um script descartável fora do repositório, sobre `specs/**/*.md` e os cinco `spec.md` novos, acha
um alvo morto, o marcador `<topico>` do `TEMPLATE.md`.

**Verificado na auditoria de 2026-11-29 (23h, pós-PR #84):** `docs/features/` tem **114** pastas e **48** `spec.md`
arquivados, todos com `status: done`. Nenhum arquivamento nesta rodada: `checkout-trial-promotion-codes` chegou arquivada
pela branch, e esta auditoria trocou o `PR: pendente de merge` pelo número e pelo SHA. A pasta nova é a da própria spec.
Nenhum link para `specs/features/checkout-trial-promotion-codes.md` sobrou em `specs/` nem em `docs/`; os textos que
citam o caminho antigo (o cabeçalho do `analyze/plan.md` e o `review/review.md` da feature, e o `review/review.md` de
`checkout-return-sync`) o fazem como texto, não como link.

**Verificado na auditoria de 2026-11-29 (fim da noite, pós-PR #83):** `docs/features/` tem **113** pastas e **47** `spec.md`
arquivados, todos com `status: done`. Nenhum arquivamento nesta rodada: `checkout-return-sync` chegou arquivada pela
branch, e esta auditoria trocou o `PR: pendente de merge` pelo número e pelo SHA. A pasta nova é a da própria spec.
Nenhum link para `specs/features/checkout-return-sync.md` sobrou em `specs/` nem em `docs/`; os únicos textos que citam
o caminho antigo são o cabeçalho do `analyze/plan.md` e o `review/review.md` da feature, como texto e não como link.

**Verificado na auditoria de 2026-11-27 (pós-PR #78, na branch de design):** `docs/features/` tem **100** pastas e
**40** `spec.md` arquivados, todos com `status: done`. Nenhum arquivamento nesta rodada: `audit-log-levels` chegou
arquivada pela branch da feature, e esta auditoria trocou o `PR: pendente de merge` da spec pelo número e pelo SHA. As
seis pastas novas não têm spec: as cinco tarefas diretas da PR #78 e `design-system-refresh`, pedido direto sem spec.
O verificador de links, um script descartável fora do repositório, dá zero links mortos em `specs/` e nos 40 `spec.md`
arquivados, fora o marcador `<topico>` do `TEMPLATE.md`.

**Verificado na auditoria de 2026-11-26 (pós-PR #76):** `docs/features/` tem **93** pastas e **39** `spec.md`
arquivados, todos com `status: done`. Dois arquivamentos nesta rodada, `app-form-layout-centered` e `admin-own-account`,
cada um na pasta da própria feature, sem colisão: nenhuma das duas tinha `spec.md`. As doze pastas novas de tarefa
direta não têm spec e estão em [Tarefas diretas entregues](#tarefas-diretas-entregues-sem-spec). O registro da rodada
anterior segue abaixo.

**Verificado na auditoria de 2026-11-24 (pós-PR #74):** `docs/features/` tem **80** pastas e **37** `spec.md`
arquivados, todos com `status: done`. Dois arquivamentos nesta rodada, depois da D20 e da D22: cada spec foi para a
pasta da fatia 1 dela, e nenhuma das duas pastas tinha `spec.md`. As 43 pastas sem `spec.md` são `account-security-mfa`
e `account-active-sessions` (fatias 1 e 2 da spec `in-progress`), `delivery-security-review-slice-2`,
`delivery-security-review-slice-3`, `delivery-product-quality-slice-2` e `delivery-product-quality-slice-3` (fatias
das duas specs arquivadas; os quatro `STATE.md` trazem o `spec:`, e a spec está na pasta da fatia 1),
`observability-logging` (spec `in-progress`), `auth-panel-context` e `impersonation-read-only` (as duas anteriores à
semeadura) e as trinta e quatro tarefas diretas listadas em
[Tarefas diretas entregues](#tarefas-diretas-entregues-sem-spec). No movimento, os links de saída das duas specs
foram reescritos para o caminho novo (`research/*.md`, `../docs/delivery/`, `account-security-mfa.md` e a spec
arquivada de `delivery-infra-hardening`), e os links de entrada foram corrigidos neste arquivo, em
`docs/features/delivery-infra-hardening/spec.md` e em `docs/delivery/README.md`. Os planos das fatias
(`analyze/plan.md:3` de `delivery-security-review`, `delivery-security-review-slice-2`,
`delivery-security-review-slice-3`, `delivery-product-quality`, `delivery-product-quality-slice-2` e
`delivery-product-quality-slice-3`) ficaram com link morto para `specs/`, porque a auditoria não edita os artefatos
(ver [Contradições doc × código](#contradições-doc--código)).
O verificador de links desta auditoria, um script descartável fora do repositório, sobre `specs/*.md`,
`specs/research/*.md` e os 35 `spec.md` arquivados, acha os mesmos dois alvos mortos das rodadas anteriores: o
placeholder `research/<topico>.md` do `TEMPLATE.md` e a âncora interna da spec de `session-refresh`.

## Contradições doc × código

Nenhum gate lê prosa. Pela [`cycle-policy` §4](../../.claude/cycle-policy.md), afirmação barata de medir num doc é
medida ao passar por ela. Esta tabela guarda só o que segue defasado ou errado; as linhas ✅ das rodadas anteriores
estão na versão deste arquivo em `9c793c6`. Até a rodada pós-PR #56 a auditoria não editava `docs/` (só os `spec.md`
arquivados, para mover a spec entregue e consertar os links que o movimento quebra). Desde a pós-PR #57, a pedido do
`/cycle`, ela corrige nos documentos as afirmações baratas de medir que estão falsas.

A PR #74 alterou nove documentos fora de `docs/features` e `specs`, mais o `apps/app/CLAUDE.md`: `docs/SECURITY.md`,
`docs/PRE-PRODUCTION.md`, `docs/delivery/01-security-review.md`, `docs/AUTH-SSO.md`, `docs/SETUP.md`, `docs/ROPA.md`,
`docs/SUBPROCESSORS.md`, `docs/BACKUP.md` e `docs/INCIDENT-RESPONSE.md`. A auditoria **não releu os nove linha a
linha**; conferiu por leitura, contra o código de `c58f2ef`, as afirmações que tocam o corte das fatias 2 e 3, e elas
batem: a tabela de origem do `docs/SECURITY.md` (`:190-195`) bate com `isUnprovenCookieWrite`
(`apps/api/(shared)/lib/cookie-write-origin.ts:12-20`); o aviso de que o rate limit não alcança a renovação de sessão
(`:220`) bate com `session-routes.ts:125`; o encerramento no boot do `docs/PRE-PRODUCTION.md` (`:383-386`) bate com
`apps/api/instrumentation-node.ts:8-19`; as âncoras novas da tabela de cookies (`bp:*` em `panelState.ts:19-20`, e o
`x-locale` em `apps/app/proxy.ts:250,254` e `apps/web/proxy.ts:122,126`) e as da política de sessão
(`packages/auth/session.ts:28-30`, `:97`, `:138-140`, `:155`) batem com o código. As três linhas que a PR acrescentou ao
`docs/PRE-PRODUCTION.md` em `:383-386` deslocam em +3 toda âncora do documento citada depois dessa linha; as deste
arquivo não foram remedidas uma a uma (ver [Pendências](#pendências-vivas-sem-dono)). A conferência da PR #73 está na
versão deste arquivo em `c58f2ef`, a da PR #72, na de `5829ea3`, e a da PR #71, na de `18288c9`.

A PR #75 alterou 16 documentos fora de `docs/features` e `specs` (mais `CLAUDE.md` e `README.md` na raiz). Nos que já tinham conteúdo (`docs/AUTH-SSO.md`,
`docs/BACKUP.md`, `docs/INCIDENT-RESPONSE.md`, `docs/PRE-PRODUCTION.md`, `docs/ROPA.md`, `docs/SUBPROCESSORS.md`,
`docs/review-checklist.md`, `docs/ARCHITECTURE.md`), a mudança é troca de caminho de `specs/` por linha, sem deslocar
âncora. O `docs/FORKING.md` ganhou o §0 (31 linhas), o que desloca em +31 toda âncora depois da linha 43; as deste
arquivo foram remedidas; o `docs/delivery/03-product-quality.md` cresceu só no fim, sem deslocar a âncora `:116-123` citada nos achados. Conferido por leitura, contra `b7f9124`: o `pnpm kickoff` sobe em `http://localhost:3010`
(`scripts/kickoff/server.mjs:13`) e grava em `docs/product/` por padrão (`:28-30`), como dizem o `CLAUDE.md` e o
`FORKING.md`. A parte 5 da entrega (`docs/delivery/05-legal-policies.md`) não foi relida linha a linha.

A PR #78 mexeu em sete documentos fora de `docs/features` e `specs`. O `docs/PRE-PRODUCTION.md` ganhou 80 linhas (os
§1.11 e §1.12 novos, `:362-411`, e texto nos §1.0 e §1.3), o que desloca em +26 as âncoras entre as antigas `:110` e
`:227`, em +29 as que ficavam entre `:246` e `:332` e em **+80 toda âncora depois da antiga `:332`**. As âncoras deste
arquivo nas linhas que a auditoria editou foram remedidas; as demais citações ao `PRE-PRODUCTION.md` posteriores a
`:332` estão deslocadas em +80. A branch `feat/design-system-refresh` não mexe no `PRE-PRODUCTION.md`; ela criou o
`docs/DESIGN.md` e atualizou `AGENTS.md`, `docs/review-checklist.md:175-176`, `packages/CLAUDE.md:20` e
`apps/app/CLAUDE.md:25` para dizer que o antd e o react-toastify saíram, e a busca por `antd` e `react-toastify` em
`docs/` (fora de `docs/features/`) e nos `CLAUDE.md` só acha essas linhas, que batem com o código da branch.

A PR #79 levou essa branch para `main` e mexeu em dez documentos fora de `docs/features` e `specs`. Os três que este
arquivo cita com âncora foram conferidos pelo diff `6943ce9..48c4995`: o `docs/FORKING.md` trocou as linhas `:191` e
`:200`, sem deslocar nada; o `docs/SECURITY.md` trocou a `:180`, e a `:7` segue igual; o `docs/review-checklist.md`
ganhou 24 linhas depois da `:157`, já contadas na âncora `:175-176` acima, que a auditoria anterior leu na branch. A
busca por `antd` e `react-toastify` em `apps/`, `packages/` e no `pnpm-lock.yaml` dá zero; em `apps/app/CLAUDE.md` e
`packages/CLAUDE.md` as duas palavras só aparecem para dizer que saíram.

| documento | afirma | realidade medida | veredito |
|-----------|--------|------------------|----------|
| `scripts/kickoff/kickoff.schema.json:23` e `scripts/kickoff/public/app.js:343` (medido em 2026-12-17, tarde) | `product.mode` "decide navegação, não cobrança"; o formulário o chama de "Onde o usuário opera" | desde a branch de `app-layout-single-domain`, `packages/next-config/product-mode.ts:1-12` diz que o modo só liga e desliga a cobrança, e a navegação é `NEXT_PUBLIC_APP_LAYOUT` | ✅ **fechado na branch** `feat/app-layout-single-domain`, aguardando merge: `kickoff.schema.json:30` diz que o campo liga ou desliga a cobrança e não muda navegação, e o formulário o chama de "Cobrança no produto" (`app.js:374`). Medido em 2026-12-17 (22h), em `3144287` |
| `docs/PRE-PRODUCTION.md:678-710` (item 15, novo pela PR #56) | só `"true"` liga, sem diferenciar maiúsculas; sem Resend ou sem `NEXT_PUBLIC_APP_URL` a opção some e o pedido responde `503 EMAIL_NOT_CONFIGURED`; a recusa do provedor sai como `[auth-action-link] refused kind=sign-in code=…`; desligar a variável recusa pedidos novos com `404 AUTH_EMAIL_LINK_DISABLED` e deixa os links já enviados concluírem | `email-link-sign-in.ts:4-8`; `request/route.ts:48-60`; `auth-action-links.ts:38-40`, `:102-117`; a conclusão é só no cliente (`client.ts:156-166`, era `:154-164` até a PR #73) | ✅ **honesto**, por leitura |
| `docs/SETUP.md:118-122` (novo pela PR #56) | o código do link aparece em `GET http://127.0.0.1:9099/emulator/v1/projects/demo-next-boilerplate/oobCodes` | o projeto do emulador é `DEMO_PROJECT_ID` (`packages/auth/emulator.ts:16`); o `/test` da PR leu o código por essa rota | ✅ **honesto** |
| `docs/SECURITY.md:7` | os métodos de login são "e-mail/senha ou Google" | o login por link existe desde a PR #56; a regra de quem recebe o link (conta com senha e e-mail confirmado) não aparece | ⚠️ **reduzido de novo pela PR #64**, que reescreveu a seção do rate limit (hoje `:183-218`, depois do parágrafo que a PR #71 acrescentou acima): a rota de disponibilidade do link fica fora porque todo `GET` fora da lista estrita fica (`:191`). Segue o resto da PR #56, na linha `:7`. Reconferido em 2026-11-24, pós-PR #74: a linha `:7` segue igual; as âncoras da seção do rate limit mudaram com a PR #74 e não foram remedidas aqui. **Reconferido em 2026-11-28:** a `:7` segue igual; virou o item 4 da fila autônoma **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** a linha cita o login por link de acesso (`docs/SECURITY.md:7`). |
| `docs/features/delivery-infra-hardening/analyze/plan.md:3`, `app-internal-ux-polish/analyze/plan.md:3`, `organization-ownership-transfer/analyze/plan.md:3`, `teams-organizations/analyze/plan.md:3`, `magic-link-sign-in/analyze/plan.md:3` e os planos de `plan-entitlements`, `pricing-page-catalog`, `linked-sign-in-methods`, `contact-support-channel` e `in-app-notifications` (este também em `review/review.md:6`) | link para `../../../../specs/<id>.md` | as dez specs foram movidas para `../spec.md` | ❌ **onze links mortos**, criados pelos arquivamentos; o de `delivery-infra-hardening`, por este. A auditoria não edita os artefatos; ver o achado **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** os links renderizados de `docs/features/` foram reapontados; o contador da tarefa dá 0. |
| `docs/features/delivery-security-review/analyze/plan.md:3`, `delivery-security-review-slice-2/analyze/plan.md:3`, `delivery-security-review-slice-3/analyze/plan.md:3`, `delivery-product-quality/analyze/plan.md:3`, `delivery-product-quality-slice-2/analyze/plan.md:3` e `delivery-product-quality-slice-3/analyze/plan.md:3` | link para `../../../../specs/delivery-security-review.md` ou `../../../../specs/delivery-product-quality.md` | as duas specs foram arquivadas em 2026-11-24, em `docs/features/delivery-security-review/spec.md` e `docs/features/delivery-product-quality/spec.md` | ❌ **seis links mortos**, criados pelo arquivamento desta rodada. A auditoria não edita os artefatos; os textos em código (sem link) que citam `specs/<id>.md` em `STATE.md`, `review.md` e `criterios-aceite.md` dessas pastas descrevem o caminho da época e ficaram como estavam **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** idem. |
| `docs/features/compliance-docs-kit/analyze/plan.md:397` | link para `../specs/reference/research/compliance-trust-baseline.md` | a PR #75 trocou `specs/research/` por `specs/reference/research/` no texto, mas o prefixo `../` já estava errado: de `analyze/`, a nota fica em `../../../../specs/reference/research/` | ❌ **link morto**, achado em 2026-11-25. Com as duas linhas acima, são **18** links mortos em artefatos de `docs/features/`, contados por script nesta rodada. **Recontados em 2026-11-28: 28**, sem contar os 15 que apontam para `e2e/` e `screenshots/`, pastas ignoradas de propósito. Viraram parte do item 4 da fila autônoma **Reconhecido em 2026-11-28:** esta linha e as de `:638-668` estão dentro de bloco de código e não renderizam; `docs-truth-sweep` as manteve de propósito. Os 28 desta auditoria eram 20 renderizados e 8 em bloco. |
| `docs/features/session-refresh/spec.md:20` (arquivada) | aponta para `#entrega-—-o-que-foi-conferido` | o título `## Entrega — o que foi conferido` (`:170`) publica `#entrega--o-que-foi-conferido` | ❌ **âncora morta**, desde 2026-09-17. Achado novo **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** o link aponta para `#entrega--o-que-foi-conferido`. |
| os `STATE.md` das PRs #37 a #56 | `review: in-progress` depois do merge, branch "proposta" que não subiu, notas citando linhas antigas deste arquivo | 25 dos 66 `STATE.md` com `review: in-progress` (recontados em 2026-10-28); as linhas citadas são de versões que as rodadas seguintes reescreveram | ⚠️ **defasados**, estacionados em E11 |
| `docs/SUBPROCESSORS.md:33` | a coleção `user` é declarada em `user.repository.ts:42` | o `super(db, "user", userMapper)` está em `:48` (remedido em 2026-11-28; era `:46` antes da PR #76) | ⚠️ **deslocada** **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** a âncora diz `user.repository.ts:48`. Sobra a folga de uma linha em `:36` (achado novo). |
| `docs/PRE-PRODUCTION.md:661` (§12; era `:581` até a PR #78) | o gate por status é o `requirePlanApi` com `{}` | nenhuma rota usa o `requirePlanApi`; a criação de `entity` passa por `requireOrganizationApi({ plan })`, com a mesma checagem (`refusePlanRequirement`) | ⚠️ **nome defasado** pela PR #57; o comportamento descrito vale. Achado novo **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** a frase não afirma mais que uma rota usa o `requirePlanApi` (hoje `:675`, deslocada pelos parágrafos de `signup-email-verification`). |
| `docs/PRE-PRODUCTION.md:220`, `:241` | "Quais das sete entradas", "Uma de sete" | 9 entradas declaradas; o texto já registra a medição de 2026-09-23 e o número de hoje | ⚠️ **histórico**, deixado para não mudar a âncora do título |
| `docs/ROPA.md:69` e `:83` | `lastAccessAt` em `user.ts:54-59`; `stripeCustomerId` e assinatura em `user.ts:62-65` | hoje `:55-60` e `:63-66` | ⚠️ **deslocadas** **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** âncoras remedidas. |
| `docs/ROPA.md` e `docs/SUBPROCESSORS.md` (inventário do perfil) | o perfil guarda telefone, avatar, preferências, onboarding, `lastAccessAt`, `stripeCustomerId` e assinatura | o perfil guarda também `entitlements` desde a PR #38 (`packages/sdk/src/types/user/user.ts:67-68`) | ❌ **omissão**. Ver o achado em [compliance-docs-kit](#-achados-da-entrega-compliance-docs-kit-2026-09-30) **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** os dois inventários citam `entitlements` (`docs/ROPA.md:78-79`). |
| `docs/AUTH-SSO.md:105` | o link "Ir para o painel" depende do modo, em `header/index.tsx:38` | a checagem está em `:66`, e o link em `:250-264` | ⚠️ **deslocada**; o parágrafo pertence à nota do modo `simple` (E10) |
| `docs/AUTH-SSO.md:66-71` e a pendência do modo `simple` no `PRE-PRODUCTION.md` | redirecionamento do comum para a web no `simple` | não existe; estacionado (E10) | ⚠️ nota de medição anterior segue no lugar |
| `docs/RESEARCH-tanstack-vs-next.md:40` e `:85` | `LanguageSwitcher.tsx:3`; o webhook usa `headers()` em `route.ts:4,43-44` | `LanguageSwitcher.tsx:1`; import em `webhooks/payments/route.ts:7` e chamada em `:287` | ⚠️ **deslocadas**; o documento é nota de pesquisa e não muda desde a PR #39 |
| `.claude/skills/write-tests/SKILL.md:8` | todo `vitest.config.mts` usa `environment: "jsdom"` | 2 dos 14 configs usam `jsdom`; os outros 12, `node` | ❌ **não descreve o repositório** **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** a skill descreve o ambiente real por workspace (`:3`, `:8`). |
| `docs/features/i18n-hydration-admin-delete-billing/test/report.md:67` | na troca suave de `/en/entities` para `/es/entities`, `lang` "passou a `es`" | o `/test` da PR #41 mediu o contrário no código anterior à correção | ❌ **afirmação não reproduzida**; sem efeito hoje |
| `docs/features/pricing-page-catalog/analyze/plan.md:349` e `develop/handoff.md:113` | o preço em BRL sai "R$ 29,00 / mes" em `es` | o `Intl` formata "29,00 BRL / mes"; o código está certo | ⚠️ **expectativa errada no plano**, já registrada nos artefatos da feature |
| `docs/features/date-input-navigation/analyze/plan.md` §9 e §10 | clicar no rótulo "Data" foca o botão; sob personificação o nascimento fica desabilitado | o clique abre o calendário; a personificação bloqueia só o envio | ⚠️ **texto do plano não descreve o código**; o `/test` corrigiu os critérios |
| `docs/features/onboarding-flow/spec.md:246` e `accessibility-conformance/spec.md:53-54`, `:166` (arquivadas) | a deriva do deep link segue aberta; o `danger` do antd recebe `colorError` em `var(...)` | o deep link fechou na PR #47 (`apps/app/proxy.ts:285`); o `colorError` é hex desde a PR #42 (`antd-app.tsx:136`); na branch `feat/design-system-refresh`, que entrou em `main` pela PR #79, o antd saiu e o `antd-app.tsx` foi apagado | ⚠️ **histórico**: as specs descrevem a data da entrega. Sem regressão |

## Deriva

**Deriva** = o corte foi implementado diferente do especificado, ou o mundo mudou embaixo da spec. Esta tabela guarda
as linhas das specs vivas; as derivas das specs arquivadas estão escritas nelas (as de `app-form-layout-centered` e
`admin-own-account`, na seção "Conferência da entrega" de cada uma) e nas versões anteriores deste arquivo
(a de `app-internal-ux-polish`, em `388a453`; a de `organization-ownership-transfer`, em `c9b4d9c`). As linhas de
`delivery-security-review` e `delivery-product-quality` saíram desta tabela com o arquivamento de 2026-11-24; cada
deriva está escrita na spec arquivada (a [de segurança](../../docs/features/delivery-security-review/spec.md) e a
[de qualidade do produto](../../docs/features/delivery-product-quality/spec.md)).

| id | especificado | implementado | leitura |
|----|--------------|--------------|---------|
| `firebase-rules-deploy-ci` | "a publicação manual é `deploy --only firestore:rules,firestore:indexes`, sem `storage`" | o `docs/PRE-PRODUCTION.md:541-545` tem passo próprio para `deploy --only storage`, e o `docs/delivery/02-infra-hardening.md:102` junta os três alvos | a spec estava errada; corrigida com nota em 2026-12-17. O corte (o CI publicar os três) não muda |

**Deriva de pipeline da PR #74:** uma rodada do `/cycle` levou cinco pipelines no mesmo working tree e na mesma
branch, e o `/review` montou um plano de commits combinado (35 commits na última versão, gravado em
`docs/features/e2e-org-ownership-flake-and-web-api-url/review/review.md` e revisto pelas tarefas seguintes). Duas
tarefas tiveram rodada 2: a fatia 3 (o `/test` mediu o custo de memória do removedor e o `/review` o reescreveu) e o
laço de recarga (o `/test` terminou `blocked` num critério parcial e o `/review` aplicou o pós-login por carga
completa). Na fatia 2, o `/test` fechou antes do `/review` (00:37 e 00:40), e o `report.md` foi gravado pelo
orquestrador porque o harness recusou a escrita no subagent. O CI da PR reprovou no `secrets` e a PR foi mergeada
assim mesmo (D22 e E3). A da PR #73 está na versão deste arquivo em `c58f2ef`.

### Âncoras relidas em 2026-12-17 (22h), na branch de `app-layout-single-domain`

A rodada procurou a deriva que as duas entregas do kickoff podem ter causado. Os caminhos citados pelas seis specs
vivas foram cruzados com os 12 arquivos que elas alteraram fora de `docs/features/` e `specs/`
(`git diff --name-only a42f439 3144287`): nove em `scripts/kickoff/` (cinco de código e quatro de teste),
`.claude/commands/kickoff.md`, `docs/FORKING.md` e `CHANGELOG.md`. Nenhuma spec viva cita arquivo de `scripts/kickoff/`
nem o `kickoff.md`. Duas citam o `FORKING.md` e uma cita o `CHANGELOG.md`; **as três âncoras andaram e foram corrigidas
na própria spec.** O `docs/FORKING.md` segue no `contends_on` de `firebase-rules-deploy-ci` e
`firestore-data-migrations`; com as specs do kickoff entregues, nenhuma outra spec disputa o arquivo nesta branch.

| spec | âncora antiga | âncora nova | por que andou |
|------|---------------|-------------|---------------|
| `firebase-rules-deploy-ci` | `docs/FORKING.md:349-350` | `:357-358` | o §0 ganhou 8 linhas: o parágrafo "Modo de uso" (`:83-88`) e uma linha na descrição do contrato v3 |
| `firestore-data-migrations` | `docs/FORKING.md:121-163` ("Atualizar a partir do core") | `:129-171` | o mesmo |
| `firestore-data-migrations` | `CHANGELOG.md:197-198` | `:199-200` | as linhas de `kickoff-market-fields` e `kickoff-app-layout-decision` entraram em `## [Não lançado]` (`:43-44`), antes dos backfills |

**Fato novo:** nenhum. As entregas não mexeram em código que uma spec viva use. O Resumo de `admin-user-view-shortcut`
mudou só no "Próximo passo", que acompanha a recomendação desta rodada.

**Deriva de desenho:** nenhuma nova. A linha de `kickoff-market-fields` saiu da tabela acima: o defeito do corte foi
corrigido pela rodada 3 (`f26e5ab`) e a spec está arquivada nesta branch.

### Âncoras relidas em 2026-12-17 (noite), na branch de `app-layout-single-domain`

A rodada procurou a deriva que `landing-session-awareness` pode ter causado. Os caminhos citados pelas oito specs vivas
foram cruzados com os 43 arquivos que a entrega alterou fora de `docs/features/` e `specs/`
(`git diff --name-only 80c4407 a42f439`), por nome de arquivo e pelas áreas da entrega (`components/header`,
`proxy.ts`, `pricingCta`, `session-routes`, `packages/auth/types`, `Sidebar`, `ProfileDropdown`,
`AuthRequestPanelContext`, `AUTH-SSO.md`, `SETUP.md`). Cada âncora que caiu num desses arquivos foi aberta em `a42f439`.
**2 estavam erradas e foram corrigidas na própria spec.** As outras resolvem: `admin-plan-prices` cita o
`docs/AUTH-PANEL.md` §5, regra 9, que continua a 9 (a entrega acrescentou a 10 depois dela);
`kickoff-app-layout-decision` cita o `TopNavbar.tsx` e o limite de quatro links (`topNavItems.ts:4`), e o link novo
para o site é um ícone fora da lista de links, sem mudar o limite; nenhuma outra spec viva cita arquivo da entrega. Os
14 caminhos de `contends_on` existem, e a entrega não alterou nenhum deles.

| spec | âncora antiga | âncora nova | por que andou |
|------|---------------|-------------|---------------|
| `firestore-data-migrations` | `CHANGELOG.md:196-197` | `:197-198` | a linha de `landing-session-awareness` entrou em `## [Não lançado]` (`:42`), antes dos backfills |
| `admin-user-view-shortcut` | `TopNavbar.tsx:275` (`PanelNavbarControls compact`) | `:282` | o `import` do `Tooltip`, o do `useSiteLink` e a chamada do hook somaram sete linhas antes dele |

**Fato que a entrega criou**, acrescentado à spec com a origem:

| spec | o que mudou | leitura |
|------|-------------|---------|
| `admin-user-view-shortcut` | o `docs/AUTH-PANEL.md` §5 ganhou a regra 10: ir ao site encerra a impersonação (`apps/app/shared/hooks/useSiteLink.ts`, com `leaveImpersonation` armado para o `pagehide` no `single`) | contexto para o `/analyze`: quem entra pela "Ver conta" e depois vai à landing deixa de atuar como a pessoa. Corte e `contends_on` iguais |

**Specs arquivadas.** A conferência de `landing-session-awareness` diz em `:149` que "os commits esperam a aprovação do
usuário"; os commits da entrega já estão no remoto, em `a42f439`. É a mesma frase velha que a rodada
do fim da tarde achou em `single-layout-top-navigation`, e fica para o §3.1 reescrever quando trocar o
`pendente de merge`.

### Âncoras relidas em 2026-12-17 (fim da tarde), na branch de `app-layout-single-domain`

A rodada procurou a deriva que `single-layout-top-navigation` pode ter causado. Os caminhos citados pelas nove specs
vivas foram cruzados com os 23 arquivos que a entrega alterou fora de `docs/features/` e `specs/`
(`git diff --name-only 3262c2b 80c4407`), e cada âncora que caiu num desses arquivos foi aberta em `80c4407`. As
âncoras das quatro specs que o orquestrador apontou foram relidas uma a uma, mesmo fora desses arquivos. **3 estavam
erradas e foram corrigidas na própria spec.** As outras resolvem: `admin-user-view-shortcut` (`UsersListClient.tsx`,
`action-menu.tsx:89-95`, `auth-request-context.ts:72`, `localePath.ts:22-24`, `(admin)/admin/layout.tsx:47-49`),
`kickoff-app-layout-decision` (`kickoff.schema.json:21-24`, `app.js:339-347` e `:656`, `documents.mjs`, `kickoff.md`,
`FORKING.md:68-69`, `PRE-PRODUCTION.md:1092-1131`), `landing-session-awareness` (`header/index.tsx`, `clientLayout.tsx:28-31`,
`app-layout.ts:59-62`, `pricingCta.ts:63-74`), `client-error-reporting` (`instrumentation.ts:4-5` nas duas apps,
`errorCollector.ts:196` e `:290`, `requestErrorReporter.ts:17-24`, `global-error.tsx:25` e `:24`, `.env.example:26-29`) e
`firebase-rules-deploy-ci` (`FORKING.md:349-350`). Os 17 caminhos de `contends_on` existem.

| spec | âncora antiga | âncora nova | por que andou |
|------|---------------|-------------|---------------|
| `landing-session-awareness` | `docs/AUTH-SSO.md:97-136` ("Arranjo dos apps") | `:97-137` | a linha "Navegação da área comum" entrou na tabela do arranjo |
| `kickoff-app-layout-decision` | `docs/FORKING.md:397-451` ("Um domínio só") | `:397-456` | o parágrafo do cabeçalho de site no `single` (`:404-407`) |
| `firestore-data-migrations` | `CHANGELOG.md:188-189` | `:196-197` | já estava errada na rodada da tarde: `app-layout-single-domain` somou sete linhas antes desse ponto e a conferência daquela rodada não pegou. A linha de `single-layout-top-navigation` somou mais uma |

**Fatos que a entrega criou, ou que a releitura achou**, acrescentados às specs com a origem:

| spec | o que mudou | leitura |
|------|-------------|---------|
| `landing-session-awareness` | a área comum do `single` desenha o `TopNavbar` (marca, links, `PanelNavbarControls compact`, sino, idioma, `ProfileDropdown`, menu recolhido); o lugar do "Voltar ao site" ficou reservado na seção 5.6 do plano da entrega, sem prop pronta, e todo link do `TopNavbar` é `next/link`; o `/admin` segue com a barra lateral nos dois modos; o `ProfileDropdown` já tem um `<a>` para a landing ("Ajuda e contato", `:95-101`), com o destino por modo em `contactPageUrl.ts:8-15` | o mundo mudou embaixo da spec. O corte não muda. O "painel não tem nenhum link para o site" do Resumo estava errado desde a PR #90 e foi corrigido. O `contends_on` ganhou `TopNavbar.tsx` |
| `admin-user-view-shortcut` | no `single`, quem chega pelo atalho vê o cabeçalho de site e o seletor compacto, com a área chamada "Área do usuário"; `setImpersonatedUser` não mudou | contexto para o `/analyze`; corte e `contends_on` iguais |
| `kickoff-app-layout-decision` | o cabeçalho do `single` mostra até quatro links contando o Início, e a Equipe ocupa uma vaga com organizações ligadas; o `FORKING.md:404-407` já orienta o fork com muitas telas a preferir o `split` | a recomendação da pergunta em aberto ("até três módulos, sem organizações") bate com o código; nota acrescentada na pergunta, sem mudar o corte |
| `client-error-reporting` | as páginas da área comum e do admin têm `error.tsx` por segmento desde a PR #90, os dois sem ler o erro, e pegam a quebra de tela antes do `global-error.tsx` | **a spec estava incompleta**, não por causa desta entrega. Como escrito, o corte não fecha o próprio sinal de pronto para uma tela do painel. Fato acrescentado e pergunta nova com recomendação (incluir os dois boundaries); o corte não foi mudado sem decisão |

**Specs arquivadas.** O parágrafo novo do `docs/FORKING.md` (`:404-407`) empurrou cinco linhas tudo o que vem depois.
Três âncoras de conferência andaram e ficam só registradas. As citações a `(common)/layout.tsx` nas conferências antigas
já descreviam versões anteriores do arquivo e não foram recontadas.

| spec arquivada | âncora na conferência | em `80c4407` |
|----------------|-----------------------|--------------|
| `app-layout-single-domain` | `docs/FORKING.md:433-439` (variáveis locais do `single`) | `:438-444` |
| `prelaunch-waitlist` | `docs/FORKING.md:720-742`, `:629` (registradas em `3262c2b`) | `:725-747`, `:634` |
| `lifecycle-emails` | `docs/FORKING.md:470-473` (e-mails de cobrança e Customer Portal) | já não apontava para o trecho; o texto está em `:524-532` |

### Âncoras relidas em 2026-12-17 (tarde), na branch de `app-layout-single-domain`

A rodada procurou a deriva que a entrega pode ter causado. Os caminhos citados pelas dez specs vivas foram cruzados com os 68
arquivos que a branch alterou fora de `docs/features/` e `specs/` (`git diff --name-only origin/main..HEAD`), e cada
âncora que caiu num desses arquivos foi aberta em `3262c2b`. **7 andaram e foram corrigidas na própria spec.** As
outras resolvem: as de `single-layout-top-navigation` (`(common)/layout.tsx:72-78`, `Navbar.tsx:28`,
`PanelNavbarControls.tsx:42-62`), `admin-user-view-shortcut` (`UsersListClient.tsx:177-204` e `:187-202`,
`action-menu.tsx:89-95`, `auth-request-context.ts:72`), `admin-plan-prices` (`billing.ts:133-151`,
`plan-catalog-cache.ts:6`, `:19`, `:40`, `packages/payments/index.ts:14-37`, `audit-recorder.ts:124`),
`kickoff-app-layout-decision` (`kickoff.schema.json:21-24`, `app.js:339-347` e `:656`, `documents.mjs:4`, `:153-157`,
`:175`, `:350`, `kickoff.md:66-80` e `:169-175`, `FORKING.md:68-69`), `firebase-rules-deploy-ci`
(`PRE-PRODUCTION.md:40-44`, `FORKING.md:349-350`) e `firestore-data-migrations` (`FORKING.md:121-163`,
`apps/api/package.json:14-15`). Os 18 caminhos de `contends_on` existem.

| spec | âncora antiga | âncora nova | por que andou |
|------|---------------|-------------|---------------|
| `landing-session-awareness` | `header/index.tsx:68-76` (itens) | `:69-77` | o import do `ZoneLink` somou uma linha no topo |
| `landing-session-awareness` | `header/index.tsx:61-63` (cálculo dos CTAs) | `:62-64` | idem |
| `landing-session-awareness` | `header/index.tsx:226-241` (CTAs) | `:221-242` | idem, e o intervalo passou a cobrir os dois `ZoneLink` inteiros |
| `landing-session-awareness` | `header/index.tsx:301-306` (painel móvel) | `:295-308` | idem, com o `ZoneLink` de entrar inteiro |
| `landing-session-awareness` | `docs/AUTH-SSO.md:116-118` | `apps/web/app/[locale]/clientLayout.tsx:28-31` | a seção "Arranjo dos apps" (`:97-136`) substituiu a tabela do modo `simple`, e a regra "a landing é estática" só sobrou no comentário do `clientLayout` |
| `landing-session-awareness` | `pricingCta.ts:49` | `:63-74` | `resolvePanelHomeHref` ganhou o ramo do `single`, e `resolveSignUpHref` entrou antes dela |
| `client-error-reporting` | `apps/app/app/global-error.tsx:24` | `:25` | o import de `commonHomePath` somou uma linha |

**Fatos que a entrega criou ou desmentiu**, acrescentados às specs com a origem:

| spec | o que mudou | leitura |
|------|-------------|---------|
| `landing-session-awareness` | os links para o painel passam por `ZoneLink`; no `single`, `/api/auth/*` é reescrito para a zona do app, e as duas rotas de sessão só têm `POST` e `DELETE`; `resolvePanelHomeHref` dá `/{locale}/dashboard` no `single` | o mundo mudou embaixo da spec; o corte não muda, e a checagem de sessão no `single` fica mais simples do que a spec supunha |
| `single-layout-top-navigation` | `commonHomePath` resolve o "Início"; `APP_ZONE_LOCALE_SEGMENTS` precisa listar todo segmento novo da área comum | idem; o segundo é restrição nova para o `/analyze` |
| `admin-user-view-shortcut` | o destino condicional ("`/{locale}/dashboard` quando `app-layout-single-domain` estiver entregue") virou fato: `commonHomePath`, e o layout do admin já redireciona para ele durante a personificação | a spec estava escrita para um futuro que chegou; corrigida, com o aviso de que uma branch a partir de `main` ainda não tem esse código |
| `kickoff-app-layout-decision` | `product-mode.ts:1-12` passou a dizer que o modo é só cobrança, e o `kickoff.schema.json:23` segue dizendo "Decide navegação, não cobrança" | contradição doc × código; a correção já está no corte da spec (segundo item). Registrada também nos achados da tarde |
| `kickoff-market-fields` | "`mode` decide navegação" (`product-mode.ts:12-25`) deixou de valer | a seção descreve o ponto de partida e fica como está, com uma nota |

**Specs arquivadas.** Três âncoras de conferência andaram com a branch e ficam só registradas:

| spec arquivada | âncora na conferência (em `39ea92b`) | em `3262c2b` |
|----------------|--------------------------------------|--------------|
| `last-used-sign-in-method` | `header/index.tsx:232-241`, `:245-266` | `:233-242`, `:246-267` |
| `prelaunch-waitlist` | `docs/FORKING.md:663-685`, `:572` | `:720-742`, `:629` |
| `lifecycle-emails` | `apps/api/.env.example:161-168` | `:172-179` |

### Âncoras relidas em 2026-12-17, pós-PR #96

Cada âncora `arquivo:linha` das dez specs vivas com inventário foi aberta em `39ea92b`. **15 apontavam para a linha
errada e foram corrigidas na própria spec**; as demais resolvem. Os links relativos e os 21 caminhos de `contends_on`
existem.

| spec | âncora antiga | âncora nova | o que há na linha antiga |
|------|---------------|-------------|--------------------------|
| `app-layout-single-domain` | `packages/next-config/keys.ts:31-35` | `:28-35` | a validação começava em `:33`, com o comentário em `:28-32` |
| `app-layout-single-domain` | `docs/AUTH-SSO.md:96-117` | `:96-119` | o aviso de "desenho, não código" vai até `:119` |
| `landing-session-awareness` | `header/index.tsx:63-75` | `:68-76` (itens), `:226-241` (CTAs) | o intervalo começava no cálculo do CTA e não chegava aos botões |
| `landing-session-awareness` | `docs/AUTH-SSO.md:105-111` | `:116-118` | as linhas da tabela do modo `simple` |
| `single-layout-top-navigation` | `PanelNavbarControls.tsx:43-57` | `:42-62` | o intervalo cortava as opções de ambiente |
| `admin-user-view-shortcut` | `UsersListClient.tsx:177-201` | `:177-204` (`ActionsMenu` em `:187-202`) | a coluna termina em `:204` |
| `client-error-reporting` | `apps/app/app/global-error.tsx:20` | `:24` | o tipo da prop `error` |
| `client-error-reporting` | `apps/app/.env.example:29-32` | `:26-29` | o bloco de `ONBOARDING_ENABLED` |
| `client-error-reporting` | `requestErrorReporter.ts:18-27` | `:17-24` | o fim de `pathWithoutQuery` e o começo da função seguinte |
| `firebase-rules-deploy-ci` | `docs/SECURITY.md:82-83` | `:83-84` | uma linha antes do comando |
| `firebase-rules-deploy-ci` | `docs/FORKING.md:315-316` | `:349-350` | o arquivo cresceu 34 linhas antes deste ponto |
| `firestore-data-migrations` | `docs/FORKING.md:88-129` | `:121-163` | a parte do dossiê no §0 e no §1 |
| `firestore-data-migrations` | `CHANGELOG.md:133-134` | `:188-189` | o arquivo cresceu 55 linhas antes deste ponto |
| `list-column-sorting` | `firestore.indexes.json:4-30` | `:11-37` | o índice de `creditEntry`, novo da PR #96 |
| `list-column-sorting` | `EntitiesListClient.tsx:190-197` | `:212-224` | o botão de adicionar e a descrição do cabeçalho |

Além das âncoras: `app-layout-single-domain` dizia que as duas `api/auth` tinham `sign-in` e `sign-up`, que são páginas
(`apps/app/app/[locale]/(unauthenticated)/` e `apps/web/app/[locale]/`); `single-layout-top-navigation` deixava o
Playground fora da lista de `useCommonNavRoutes()`; e `kickoff-app-layout-decision` não citava a pré-visualização do
kickoff que imprime `NEXT_PUBLIC_PRODUCT_MODE` (`scripts/kickoff/public/app.js:656`). As três foram corrigidas.
`kickoff-market-fields` tem as âncoras de "O que já existe" do estado anterior ao corte (`KICKOFF_VERSION = 1`, hoje 2);
ficaram como estão, porque a seção descreve o ponto de partida.

**Specs arquivadas.** A auditoria não edita a conferência de spec arquivada além do número da PR (§3.1). As âncoras que
andaram, quase todas por fatias seguintes da mesma PR, ficam registradas aqui:

| spec arquivada | âncora na conferência | em `39ea92b` |
|----------------|-----------------------|--------------|
| `last-used-sign-in-method` | `packages/auth/provider.tsx:512-516`, `:533`, `:540`, `:545`, `:547-557` | `:552-556`, `:581`, `:588`, `:593`, `:596-606` |
| `last-used-sign-in-method` | `SignInForm.tsx:170-171`, `:187`, `:202-203`; `SignUpFormClient.tsx:186-192` | `:168-170`, `:185`, `:200-202`; `:184-190` |
| `last-used-sign-in-method` | `sign-in-form-client.tsx:129-130`, `:167-168`; `header/index.tsx:249-256`, `:263-283` | `:165-167`, `:200-202`; `:232-241`, `:245-266` |
| `ui-ux-design-review` | `biome.jsonc:64-74`, `clientLayout.tsx:35-43`, `sign-in-form-client.tsx:70-85` | `:63-77`, `:33-44`, `:72-85` |
| `prelaunch-waitlist` | `apps/api/proxy.ts:110-111`, `:124`; `docs/FORKING.md:622-641`, `:534` | `:111-112`, `:126`; `:663-685`, `:572` |
| `plan-usage-limits` | `entities/route.ts:96-110`; `translations/packages/shared/utils.ts:351`, `:584`; `apps/api/env.ts:97`; `docs/PAYMENTS.md:490-544` | `:104-126`; `:360`, `:602`; `:109`; `:500-554` |
| `conversion-funnel-metrics` | `usePaymentsMutations.tsx:26-30`, `:48-52`; `user.repository.ts:283`; `purchase.repository.ts:83`; `docs/PAYMENTS.md:586-658` | `:44`, `:67`; `:398`; `:86`; `:662-734` |
| `lifecycle-emails` | `apps/api/env.ts:53-59`, `:107-111`; `apps/api/.env.example:155-162` | `:56-62`, `:111-115`; `:161-168` |
| `usage-credits` | `BillingProductCard.tsx:31` (rótulo de comprar créditos) | a linha é `formatPackCredits`; o rótulo está em outro ponto do arquivo |

`kickoff-dossier-import` não tem âncora deslocada. O plano de `ui-ux-design-review` (§7.1) cita
`packages/shared/utils/formattedError.ts`, que a PR #89 moveu para `packages/shared/utils/helpers/formattedError.ts`.

### Âncoras relidas em 2026-12-02, pós-PR #88

O mesmo script descartável extraiu de novo as **22 âncoras `arquivo:linha`** das 5 specs vivas e conferiu cada uma em
`7e250fa`: as 22 resolvem, dentro do tamanho do arquivo. Nenhuma spec cita um arquivo que a PR #88 mexeu (o cruzamento
com `git diff --name-only e0932a1 7e250fa` não dá interseção). Os links Markdown de `specs/` e do `CHANGELOG.md` resolvem
todos; o único alvo inexistente segue o `<topico>.md` de exemplo do `TEMPLATE.md`.

Nas linhas abertas deste arquivo, a PR #88 deslocou três âncoras, corrigidas onde a linha continua aberta: o `DELETE` do
admin ganhou o apagamento do código (`users/[id]/route.ts:241-247`, e a exclusão pela pessoa, que era citada em `:245`,
passou a ser `account-erasure.ts:245-246`); o achado do laço sem a URL agora aponta `useSignedInRedirect.ts:71-89` e
`proxy.ts:273`, `:279` (eram `:57`, `:89` e `:270-272`); e a âncora do `docs/SECURITY.md:216` virou `:217`. As linhas que
fecharam ficam como estão nas seções históricas, valendo para `e0932a1`.

Leitura: **deriva de referência nas specs: nenhuma. Deriva de corte: nenhuma**, porque nenhuma spec viva tem corte
implementado.

### Âncoras relidas em 2026-12-01, pós-PR #87

Um script descartável, fora do repositório, extraiu as **22 âncoras `arquivo:linha`** das 5 specs vivas e conferiu cada
uma em `e0932a1`: as 22 resolvem e caem na linha que a spec descreve (a rodada anterior contou 20 com um padrão mais
estreito; nenhuma âncora é nova). Nenhuma spec cita um dos 18 arquivos de código, teste e documento que a PR #87 mexeu;
no `docs/PRE-PRODUCTION.md` e no `docs/SECURITY.md`, a PR trocou linhas sem mudar a contagem, então as âncoras de
`firebase-rules-deploy-ci` nos dois arquivos (`PRE-PRODUCTION.md:40`, `SECURITY.md:82`) não andaram. Os links Markdown de
`specs/` e do `CHANGELOG.md` resolvem todos, e as âncoras `#…` entre `BACKLOG.md`, `AUDIT.md` e as specs também; o único
alvo inexistente é o `<topico>.md` de exemplo do `TEMPLATE.md`.

No `BACKLOG.md` e neste arquivo, a PR #87 deslocou âncoras de linhas abertas: `email-verification-code.ts:12-15` (as
constantes ganharam o teto diário e o prazo saiu para o `@repo/shared`) e `ConfirmEmailClient.tsx:25` (o
`CODE_TTL_MINUTES` local saiu). As duas só apareciam em linhas que fecharam nesta rodada; ficam como estão nas seções
históricas, valendo para `f1e2a8e`.

Leitura: **deriva de referência nas specs: nenhuma. Deriva de corte: nenhuma**, porque nenhuma spec viva tem corte
implementado.

### Âncoras relidas em 2026-11-30 (tarde), pós-PR #86

Um script descartável, fora do repositório, extraiu as **20 âncoras `arquivo:linha`** das 5 specs vivas, procurou cada
caminho entre os arquivos rastreados e conferiu que a linha cai dentro do arquivo: as 20 resolvem. Nenhuma cai num dos
11 arquivos de código e teste que a PR #86 mexeu, e nenhuma spec cita o guard, as duas rotas de direitos do titular ou a
tela de confirmação. Os links Markdown de `specs/` e do `CHANGELOG.md` resolvem todos; o único alvo inexistente é o
`<topico>.md` de exemplo do `TEMPLATE.md`.

Leitura: **deriva de referência: nenhuma. Deriva de corte: nenhuma**, porque nenhuma spec viva tem corte implementado.

### Âncoras relidas em 2026-11-30, pós-PR #85

Um script descartável, fora do repositório, extraiu as âncoras de arquivo das 5 specs vivas, conferiu que cada caminho
existe (com caminho curto, procurado entre os arquivos rastreados) e cruzou com os 90 arquivos que a PR #85 mexeu fora de
`docs/features/` e `specs/`. Quatro citações caem em arquivo mexido; cada uma foi relida:

| spec | referência gravada | em `cd94753` | leitura |
|------|--------------------|--------------|---------|
| `firebase-rules-deploy-ci` | `docs/FORKING.md:273-274` (o comando manual de publicação) | `docs/FORKING.md:315-316` | a PR #85 acrescentou o roteiro "Atualizar a partir do core" antes da §4 e empurrou o trecho; a âncora antiga já caía uma linha abaixo. Corrigida |
| `firebase-rules-deploy-ci` | `docs/PRE-PRODUCTION.md:40-44` | o comando segue em `:43` | a PR #85 mexeu no arquivo a partir do §1.2; sem mudança |
| `list-column-sorting` | `base.repository.ts:104-105` (ordem fixa por `createdAt` e id) | `:105-106` | deslocada em uma linha por `undo-delete`. Corrigida, junto com o risco "disputa `base.repository.ts` com `undo-delete`", que deixou de valer com o merge, e o Resumo, que esperava essa entrega |
| `client-error-reporting` | "o `ROPA.md` pode precisar de uma linha" (Riscos) | a PR #85 mexeu na linha do `auditEvent` | sem âncora de linha; sem mudança |

E uma referência que faltava: `firestore-data-migrations` promete, no último item do corte, que "o roteiro de atualização
do fork manda rodar as pendentes". Esse roteiro não existia quando a spec foi escrita; a PR #85 o criou em
`docs/FORKING.md:88-129`, e o `CHANGELOG.md:133-134` manda rodar os dois backfills à mão. A spec ganhou a linha em "O que
já existe no repo" e `docs/FORKING.md` no `contends_on`, o que muda os [lotes](#lotes-paralelos).

Leitura: **o mundo mudou embaixo das specs**; nenhum corte muda. **Deriva de corte: nenhuma**, porque nenhuma spec viva
tem corte implementado. As derivas das cinco entregas da PR #85 estão escritas na "Conferência da entrega" de cada spec
arquivada e resumidas em [Entregues](#entregues).

### Âncoras relidas em 2026-11-29 (23h), pós-PR #84

Um script descartável, fora do repositório, extraiu as **41 âncoras `arquivo:linha`** das 10 specs vivas e conferiu que
cada caminho existe (com caminho curto, procurado entre os arquivos rastreados, sem ambiguidade) e que a linha cai dentro
do arquivo: as 41 resolvem. O número caiu de 45 porque as âncoras de `checkout-trial-promotion-codes` saíram com a spec, e
porque o script desta rodada conta só a âncora com caminho na mesma célula de código (`:194` solto não conta). A auditoria
também cruzou as âncoras com os 19 arquivos que a PR #84 mexeu fora de `docs/features/` e `specs/`: nenhuma spec viva cita
algum deles. Os três nomes que coincidem são homônimos: `client-error-reporting` cita `apps/app/.env.example`, não o da
`api`; `account-activity-history` e `organization-event-notifications` citam outros `route.ts`; e
`firebase-rules-deploy-ci` cita `docs/PRE-PRODUCTION.md:40-44`, que a PR #84 não alterou (mexeu a partir de `:661`).

| spec | referência gravada | em `554d832` | leitura |
|------|--------------------|--------------|---------|
| `core-versioning-fork-updates` | "nenhuma das 46 entregas do core aparece nele" (Problema) e "As 46 entregas já feitas entram numa única entrada 1.0.0" (Decisões da triagem) | 48 `spec.md` arquivados, todos `done` | contagem envelhecida pelas PRs #83 e #84; corrigida na spec com a data da contagem. A decisão da triagem não muda: a entrada "1.0.0" resume todas as entregas feitas até a spec rodar |

Leitura: **o mundo mudou embaixo da spec**; o corte não muda. **Deriva de corte: nenhuma**, porque nenhuma spec viva tem
corte implementado.

### Âncoras relidas em 2026-11-29 (fim da noite), pós-PR #83

Um script descartável, fora do repositório, extraiu as **45 âncoras `arquivo:linha`** das 11 specs vivas (eram 51 com as
seis de `checkout-return-sync`, que saiu com o arquivamento) e conferiu que cada caminho existe e que a linha cai dentro do
arquivo. Quatro âncoras usam caminho curto, ancorado no parágrafo (`SignInForm.tsx:64`, `organization/members/[id]/route.ts:67`,
`organization/members/[id]/ownership/route.ts:76`, `organization/leave/route.ts:38`); os quatro arquivos existem com o
caminho completo e não mudaram desde `ce3f847`. Além disso, a auditoria cruzou as âncoras com os 22 arquivos que a PR #83
mexeu fora de `docs/features/` e `specs/`: só `checkout-trial-promotion-codes` cita algum deles.

| spec | âncora gravada | em `53e2732` | leitura |
|------|----------------|--------------|---------|
| `checkout-trial-promotion-codes` | `billing.ts:239-245` (sessão de assinatura) | `billing.ts:260-271`; a volta já leva o `session_id` em `:67-70` | deslocada pela PR #83; corrigida |
| `checkout-trial-promotion-codes` | `AccountBillingPanel.tsx:57` (`trialing` como ativa) | `:58` | deslocada em uma linha; corrigida |
| `checkout-trial-promotion-codes` | `webhooks/payments/route.ts:476-478` (eventos de assinatura) | `route.ts:184-193`, que chama `reconcileSubscription`, agora em `billing-sync.ts:239` | o arquivo encolheu de 576 para 293 linhas com a extração; a âncora caía além do fim. Corrigida, com o caminho novo da função |
| `firebase-rules-deploy-ci` | `docs/PRE-PRODUCTION.md:40-44` (publicação manual) | igual | a PR #83 mexeu no documento só a partir da linha 658 |

A spec `checkout-trial-promotion-codes` também ganhou uma linha em "O que já existe" (`billing-state.ts:67-84`,
`toSubscriptionState`, onde o fim do teste entraria ao lado de `currentPeriodEnd`) e o arquivo no `contends_on`. Leitura:
**o mundo mudou embaixo da spec**; o corte não muda. **Deriva de corte: nenhuma**, porque nenhuma spec viva tem corte
implementado.

### Âncoras relidas em 2026-11-29, pós-PR #82

As 12 specs vivas foram escritas nas duas descobertas de 2026-11-29 sobre `ce3f847`, o mesmo SHA desta auditoria. Um
script descartável, fora do repositório, extraiu as **51 âncoras `arquivo:linha`** das 12 specs, resolveu cada caminho
no `git ls-files` e conferiu que a linha cai dentro do arquivo: **0 arquivos ausentes, 0 linhas além do fim**. O texto
de cada uma foi relido e cai no símbolo que a spec descreve. **Deriva de referência: nenhuma.**

O que esta rodada corrigiu foi o que a spec deixou de dizer, não âncora deslocada:

- [`checkout-return-sync`](../../docs/features/checkout-return-sync/spec.md): "O que já existe" ganhou a gravação da assinatura em
  funções locais da rota de webhook (`route.ts:264`, `:368`), o estado pendente de `international-billing`
  (`checkout-payment-state.ts:38-56`), o consumidor do hook na aba (`AccountBillingPanel.tsx:405-419`) e a volta da
  compra avulsa, que recebe `session_id` e também só relê (`AccountPurchasesSection.tsx:158-170`). O `contends_on`
  ganhou o webhook e o `AccountBillingPanel.tsx`. Leitura: **a spec estava incompleta**; o corte não muda.
- [`checkout-trial-promotion-codes`](../../docs/features/checkout-trial-promotion-codes/spec.md): o `contends_on` ganhou o
  `AccountBillingPanel.tsx`, onde o próprio corte põe a linha "teste até".

### Âncoras relidas em 2026-11-28, pós-PR #81

A PR #81 mudou 117 arquivos fora de `docs/features/` e `specs/`. A auditoria cruzou essa lista com toda âncora
`arquivo:linha` das cinco specs vivas e remediu as que caíam em arquivo mudado, comparando o texto da linha em
`48c4995` com o de `ebd8e54`: **40 âncoras em 13 arquivos**, todas deslocadas, nenhuma perdida.

| arquivo | âncoras | deslocamento | specs |
|---------|---------|--------------|-------|
| `apps/api/proxy.ts` | 9 | +8, e a lista estrita cresceu de `:74-96` para `:79-103` | `observability-logging`, `social-sign-in-providers` |
| `apps/api/app/(routes)/auth/sign-up/route.ts` | 5 | +36 (a rota inteira foi de `:19-79` para `:55-120`) | `observability-logging`, `account-security-mfa` |
| `apps/api/app/(routes)/health/route.ts` | 3 | +2 | `observability-logging` |
| `packages/auth/provider.tsx` | 4 | +45 | `account-security-mfa`, `social-sign-in-providers` |
| `packages/auth/client.ts` | 2 | +63 a +71 | `account-security-mfa`, `social-sign-in-providers` |
| `apps/api/(shared)/validation/auth.schema.ts` | 4 | +1 a +16 | `account-security-mfa`, `social-sign-in-providers` |
| `packages/internationalization/translations/packages/shared/utils.ts` | 2 | +15 e +30 | `account-security-mfa` |
| `SignInForm.tsx` (app) | 2 | −3 a −12 | `social-sign-in-providers` |
| `SignUpFormClient.tsx` (app) e `sign-up-form-client.tsx` (landing) | 2 | −18 e −9 | `account-security-mfa` |
| `packages/email/index.ts` | 2 | +1 e −2 | `observability-logging` |
| `apps/api/(shared)/lib/account-erasure.ts` | 2 | +1 e +2 | `observability-logging` |
| `apps/api/(shared)/lib/user-merge.ts` | 1 | −18 (saiu `getMergedUserFromIdToken`) | `observability-logging` |
| `docs/PRE-PRODUCTION.md` | 2 | +14 | `international-billing`, `one-time-purchase` |

Cada âncora nova leva o valor antigo entre parênteses ("era `:x` até a PR #81"). Ficaram iguais, conferidas:
`auth.schema.ts:6`, `utils.ts:62` e `:107`, e `docs/FORKING.md:227`.

**Deriva de spec, não de âncora:** o `contends_on` de `account-security-mfa` descrevia as fatias 1 e 2 (servidor e
sessão). O que falta, o desafio no login, passa por `packages/auth/client.ts`, `provider.tsx` e o `SignInForm.tsx`.
**A spec estava incompleta**; a auditoria acrescentou os três caminhos e uma nota na seção "Estado das fatias". A mesma
nota registra que o `HookFormInputOTP` e a confirmação do e-mail no cadastro já estão em `main`.

### Âncoras relidas em 2026-11-28, pós-PR #79

A auditoria anterior já tinha remedido as âncoras contra o `HEAD` da branch de design (`a0a4f36`). Depois dele, a PR
#79 levou 48 arquivos a mais; os de código são 11 fora de teste (`apps/app/app/layout.tsx`, a página de playground,
`MetricStrip.tsx`, o header e o layout da landing, `apps/web/shared/lib/layout.ts`, `action-menu.tsx`, `sonner.tsx`,
`table.tsx`, `themeColor.ts` e a tradução da `Table`). Nenhuma âncora `caminho:linha` das seis specs vivas nem das
notas de pesquisa cita esses arquivos, e os documentos que a PR mudou e que as specs citam (`docs/FORKING.md`, duas
linhas trocadas em `:191` e `:200`) não deslocaram nenhuma âncora citada (`FORKING.md:227` segue certa).

| arquivo | o que mudou | origem |
|---------|-------------|--------|
| `account-security-mfa` | quatro âncoras remedidas na rodada anterior diziam "na branch `feat/design-system-refresh`, ainda não mergeada" e passaram a dizer que a branch entrou em `main` pela PR #79; os números (`AccountSecurityForm.tsx:168`, `:134`, `SignUpFormClient.tsx:104`, `EmailLinkCompletion.tsx:150-165`) foram reconferidos em `48c4995` e batem | PR #79 |
| `observability-logging` | o mesmo para `apps/app/package.json:27,35`, reconferido | PR #79 |
| `one-time-purchase` | a pergunta do estorno passou de D9 para E22 | §5.1 |
| este arquivo | âncoras de `docs/SUBPROCESSORS.md:33` (o `super` do repositório está em `:48`) e do `PRE-PRODUCTION.md` §12 (`:661`) remedidas nas contradições; a âncora do `AuthProvider` da landing na E17 passou de `layout.tsx:38` a `:43` | PR #79 e releitura |

Depois das correções, o script de links (fora do repositório, descartado) dá **zero** links mortos em `specs/` e nos
40 `spec.md` arquivados, fora o marcador `<topico>` do `TEMPLATE.md`. Nos demais artefatos de `docs/features/` são
**28** links relativos mortos (eram 27 em 2026-11-26), sem contar os 15 que apontam para as pastas `e2e/` e
`screenshots/`, ignoradas pelo `.gitignore` de propósito.

### Âncoras relidas em 2026-11-27, pós-PR #78, na branch de design

Um script descartável, fora do repositório, comparou cada âncora `caminho:linha` das specs vivas e das notas de
pesquisa entre `a13768c` (a auditoria anterior) e o `HEAD` da branch (`a0a4f36`), nos 457 arquivos que mudaram desde
então, e casou as linhas pelo conteúdo. As que citam só o nome do arquivo foram conferidas à mão. Onde a mudança vem
só da branch, a spec diz "na branch `feat/design-system-refresh`, ainda não mergeada".

| arquivo | o que mudou | origem |
|---------|-------------|--------|
| `account-security-mfa` | `AccountSecurityForm.tsx:165` → `:168` e `:131` → `:134`; `SignUpFormClient.tsx:100` → `:104`; `EmailLinkCompletion.tsx:152-163` → `:150-165` | branch |
| `account-security-mfa` | `users/route.ts:48-49` → `:54-55`; `auth/sign-up/route.ts:19-77` → `:19-79`; a contagem de falsos positivos de `2FA` (o teste citado em `onboardingState.test.ts:119` mudou; hoje são 10 linhas de teste com `%2Faccount`) | PR #78 |
| `observability-logging` | `webhooks/payments/route.ts:296,308` → `:314,326` (cinco citações), `:198` → `:216`; `users/route.ts:80` → `:87`; `auth/sign-up/route.ts:58` → `:60`; `audit-recorder.ts:112` e `:163` → `:109` e `:232`; `user-merge.ts:64` → `:65` | PR #78 |
| `observability-logging` | `apps/app/package.json:27,36` → `:27,35` (o antd saiu da lista) | branch |
| `international-billing` | `webhooks/payments/route.ts:206-251` → `:224-269` e `:212-215` → `:230-233`; `docs/PRE-PRODUCTION.md:586-603` → `:666-683` | PR #78 |
| `one-time-purchase` | `docs/PRE-PRODUCTION.md:607-610` → `:687-690`; `webhooks/payments/route.ts:211-249` → `:229-267` | PR #78 |
| `signup-email-verification` | `SignUpFormClient.tsx:98-107` → `:102-111`, `:88-96` → `:92-100`, `:81-87` → `:85-91` | branch |
| `signup-email-verification` | `users/route.ts:63` → `:69`; o parágrafo sobre a trilha deixou de dizer que `audit-log-levels` "propõe" o evento e passou a citar a gravação real (`email-verification/confirm/route.ts:56-62`) | PR #78 |
| `docs/features/audit-log-levels/spec.md` | o `PR: pendente de merge` virou "#78, `6943ce9`", e o Resumo diz que a spec entrou em `main` | §3.1 |
| `specs/BACKLOG.md` | as linhas do antd (a tarefa direta do CSS sem SSR e a D24) saíram, com a menção à branch de design | branch |

Nenhuma âncora de `social-sign-in-providers` nem das notas de pesquisa caiu em arquivo alterado. Depois das
correções, o verificador de links dá **zero** links mortos em `specs/` e nos 40 `spec.md` arquivados, fora o marcador
`<topico>` do `TEMPLATE.md`. Os links mortos dos `analyze/plan.md` não foram recontados nesta rodada (eram 27 em
2026-11-26).

### Âncoras relidas em 2026-11-26, pós-PR #76

Um script descartável, fora do repositório, comparou cada âncora `caminho:linha` das specs vivas e das notas de
pesquisa contra `b7f9124` e `a13768c`, nos arquivos que a PR #76 mudou. As âncoras com caminho completo bateram todas;
as que citam só o nome do arquivo foram conferidas à mão.

| arquivo | o que mudou |
|---------|-------------|
| `account-security-mfa` | `AccountSecurityForm.tsx:154` → `:165` e `:123` → `:131` (a seção Segurança foi reescrita para servir também ao admin); `translations/packages/shared/utils.ts:60` → `:62` (dois códigos novos acima) e `:105`, `:289`, `:475` → `:107`, `:294`, `:483` (as duas últimas já estavam erradas antes da PR, eram `:290` e `:477` em `b7f9124`) |
| `audit-log-levels` | `base.repository.ts:97-103` → `:99-105` |
| `docs/features/app-internal-ux-polish/spec.md` | dois links de entrada para `admin-own-account`, de `../../../specs/features/admin-own-account.md` para `../admin-own-account/spec.md` |
| as duas specs arquivadas | links de saída para `settings-page-patterns.md` e para a spec de `app-internal-ux-polish` reescritos para o caminho novo |

Depois das correções, o verificador de links dá **zero** links mortos em `specs/` e nos 39 `spec.md` arquivados, fora o
marcador `<topico>` do `TEMPLATE.md`. Os 27 mortos dos `analyze/plan.md` estão em
[Achados da PR #76](#-achados-da-pr-76-2026-11-26).

### Âncoras relidas em 2026-11-25, pós-PR #75

A PR #75 não mexeu em código, então as âncoras de código das cinco specs auditadas em 2026-11-24 seguem valendo. A
releitura desta rodada cobriu as quatro specs novas, linha a linha contra `b7f9124`, e os documentos que a PR mudou. O
script de links (fora do repositório, descartado) passou por `specs/**` e pelos `spec.md` arquivados.

| arquivo | o que mudou |
|---------|-------------|
| `app-form-layout-centered` | `OrganizationClient.tsx:36-47` → `:36-46` e o `mx-auto` `:47` → `:46` (a spec estava errada desde a escrita; o arquivo não muda desde a PR #62). As demais âncoras do arquivo conferem |
| `signup-email-verification` | `SignUpFormClient.tsx:98-106` → `:98-107` e o comentário `:80-87` → `:81-87` (erro de escrita). As demais âncoras do arquivo conferem |
| `audit-log-levels`, `international-billing` | nenhuma: as âncoras de código e de documento das duas batem |
| `social-sign-in-providers` | `docs/FORKING.md:196` → `:227`, deslocada pelo §0 novo do `FORKING.md` |
| `account-security-mfa` | três citações ao `BACKLOG.md` (a lacuna de geolocalização, a E12 e a defasagem do `STATE.md`) passam a apontar para `reference/AUDIT.md`, para onde a reorganização levou esse conteúdo |
| notas de pesquisa | seis links mortos desde a reorganização, de `../../docs/` para `../../../docs/`: quatro em `compliance-trust-baseline.md:341-343`, um em `object-storage-costs.md:170` e um em `saas-starter-feature-benchmark.md:230` |
| este arquivo | `package.json:49` → `:52` e `:61-66` → `:64-69` (três scripts novos na raiz); `docs/FORKING.md:364` → `:395`, `:218-225` → `:249-256` e `:372-387` → `:403-418`; e as âncoras do `PRE-PRODUCTION.md` deslocadas em +3 pela PR #74 nas pendências e nas contradições |

Depois das correções, o script dá **zero** links mortos em `specs/` e nos `spec.md` arquivados, fora o marcador
`<topico>` do `TEMPLATE.md`. Os 18 mortos dos artefatos de `docs/features/` estão em
[Contradições](#contradições-doc--código).

### Âncoras relidas em 2026-11-24, pós-PR #74

As specs vivas que citavam arquivo alterado pela PR #74 com número de linha foram corrigidas, com o número antigo
entre parênteses. A conferência mapeou cada âncora pelo diff `5829ea3..c58f2ef` do arquivo e releu a linha nova.

| spec | o que mudou |
|------|-------------|
| `account-security-mfa` | `packages/auth/server.ts` (`revokeUserSessionsOrThrow` `:331-342` → `:354-365`; `verifyIdToken` `:183` → `:198`; o aplicador do `checkRevoked` `:153-166` → `:168-181` e `:185` → `:200`; o session cookie `:305-308` → `:324-327`); `session-routes.ts` (o "Sair" `:174-183` → `:177-191`; as duas rotas de sessão `:95` → `:92` e `:127` → `:125`; a renovação `:141`/`:151` → `:144`/`:154`); `session.ts:78` → `:79`, com nota de que a origem passou a ser exigida; `provider.tsx:353-365` → `:377-393`; `user-admin.schema.ts:9` → `:10`; `SignUpFormClient.tsx:129` → `:100` |
| `admin-own-account` | `account/route.ts:105`, `:115` → `:111`, `:121` |
| `delivery-product-quality` | o `AuthProvider` duplicado da landing marcado como removido (`apps/web/app/[locale]/layout.tsx:39`); `layout.tsx:24` → `:23`; `apps/api/proxy.ts:137-139` → `:141-143`; os seis pontos do `sign_up` remedidos (`SignUpFormClient.tsx:104`, `SignInForm.tsx:52`, `:53`, `googleSignInApi.ts:41`, `sign-in-form-client.tsx:146-147`, `sign-up-form-client.tsx:97-98`); a D20 com a recomendação nova |
| `delivery-security-review` | a conferência das fatias 2 e 3 com âncoras de `c58f2ef`; `apps/api/proxy.ts:70-116` → `:74-118`; `revokeUserSessions` `:336-342` → `:359-365`; as âncoras das lacunas 1.x ficaram como estavam, descrevendo o código anterior, com nota |
| `observability-logging` | `apps/api/proxy.ts` (`:124` → `:128`; o UUID `:179` → `:187`; `:225` → `:245`; `:132-133` → `:136-137`); `entity-photo.ts:93` → `:118`; `apps/api/instrumentation.ts` (`:20` → `:21`; `:76-77` → `:83-84`; `:58-74` → `:59-81`; e as duas internas, `:40-44` → `:60-67` e `:46-50` → `:31-46`, que já não batiam antes); `packages/email/index.ts:41-51` → `:42-52` e `:122-132` → `:123-133`; o item dos `console.error` de `@repo/auth` marcado como migrado |
| `one-time-purchase` | `docs/PRE-PRODUCTION.md:604-607` → `:607-610`, deslocada pelas três linhas que a PR acrescentou em `:383-386` |
| `social-sign-in-providers` | `provider.tsx:371`, `:378`, `:381-384` → `:399`, `:406`, `:409-412`; `googleSignInApi.ts:27-97` → `:27-96`; `apps/api/proxy.ts:70-92` → `:74-96` e `:73` → `:77`; o botão do Google em `SignInForm.tsx:197-207` → `:157-167`; o link por e-mail em `:210-219` → `:178-187` (a âncora anterior já apontava para o link de senha esquecida) |

Nenhuma nota de `research/` cita arquivo alterado pela PR #74. Os 27 caminhos distintos de `contends_on` existem.

Neste arquivo foram remedidas as âncoras das linhas que a auditoria editou: os textos em inglês de
`googleSignInApi.ts` (`:61`, `:75`), o laço da conta arquivada (`apps/app/proxy.ts:271-286`), os quatro chamadores
da revogação (`server.ts:359-365`) e seis âncoras de `apps/api/proxy.ts` (o orçamento de `GET /payments/plans`, o
estrito de checkout e portal, o comentário do catálogo, o `/auth/sign-up` na lista estrita, o `retryAfterSeconds`
homônimo e a lista estrita da pendência 24). As demais âncoras deste arquivo em arquivos que a PR mexeu ficaram como
estavam; as do `docs/PRE-PRODUCTION.md` posteriores a `:383` estão deslocadas em +3. As âncoras dentro de texto
histórico ("era `:N` até a PR #X") ficaram como estavam.

### O que a auditoria **não** encontrou

**Em 2026-11-25:** nenhuma regressão possível pela PR #75, que não mexeu em código. O `e2e` vermelho dela é um teste
que não abre o menu de ações, e os outros 44 testes, que cobrem login, cadastro, SSO, CRUD de `entity` e organização,
passaram nas duas execuções. A suíte do repositório foi remedida nesta auditoria (ver
[Gates](#gates-medidos-nesta-auditoria)).

**Em 2026-11-24:** Nenhuma spec `done` perdeu código. A PR #74 mexeu em peças de `session-refresh` (as rotas de sessão, que passaram a
exigir `Origin`), de `account-active-sessions` (o "Sair" local, `sessionDELETE`, que mudou de assinatura), de
`file-upload-storage` (o upload, que ganhou o teto por leitura e a remoção de metadados), de `account-settings` (o
avatar, que ganhou a allowlist) e de `linked-sign-in-methods` (o Google da app e da landing, que ganhou o pós-login por
carga completa e a trava no cadastro). As cinco seguem inteiras: o `e2e` da execução de merge passou com 45 testes
(login, cadastro, SSO, saída nos dois sentidos, CRUD de `entity` e organização), e a suíte do repositório passou nesta
auditoria (ver [Gates](#gates-medidos-nesta-auditoria)). Nenhuma entrega parcial órfã além da fatia 3 de
`account-security-mfa`, que é a E12.

## Achados: correções pontuais, não specs

Coisas que não merecem spec própria, mas que são correções pontuais. Viram tarefa direta no `/analyze`.

> **Adendo de 2026-11-28 (pós-PR #79):** a branch de design entrou em `main`. Dos 23 achados "fechados na branch", 21
> passaram a fechados em `main`; os outros dois já estavam em `main` desde a PR #78. Dos quatro que tinham "mudado", três fecharam (o tema do `Toaster` e o menu móvel
> pelo acabamento da própria branch, o indicador de carregamento da `Table` por releitura dos chamadores) e a lacuna de
> seleção múltipla segue aberta. As linhas ganharam a nota "mergeada pela PR #79". Duas linhas antigas da tabela de abertos, fechadas pela PR #76
> e esquecidas ali, ganharam a nota de fechamento.
> O veredito de cada herdado está em [Achados da PR #79](#-achados-da-pr-79-2026-11-28). **Placar: 31 fechados em
> `main` nesta rodada (21 da branch, 3 que tinham mudado, 4 do acabamento, a tabela "vazia" antes de buscar e 2
> antigos) · 6 novos** (🟡 1, 🟢 4, 🔒 1).
> O total de abertos não foi recontado linha a linha.
>
> **Adendo de 2026-11-27 (pós-PR #78, na branch `feat/design-system-refresh`):** a PR #78 fechou dez achados em
> `main`, os seis das tarefas da madrugada e quatro candidatas (ver [Tarefas diretas entregues](#tarefas-diretas-entregues-sem-spec)). A branch de design, ainda não
> mergeada, fecha outros 23 e muda 4; cada linha afetada ganhou a nota "Reconferido em 2026-11-27", e o veredito de
> cada uma está em [Achados da PR #78 e da branch de design](#-achados-da-pr-78-e-da-branch-de-design-2026-11-27). As
> linhas fechadas só na branch continuam nas tabelas até o merge, porque em `main` o defeito ainda existe. **Placar: 10 fechados em `main` · 23 fechados só na branch · 4 mudaram · 7 novos** (🟡 2, 🟢 5). O total de abertos
> não foi recontado linha a linha nesta rodada.
>
> **Adendo de 2026-11-26 (madrugada, working tree):** onze tarefas diretas resolvidas no working tree, nenhuma
> fechada aqui (ver [Tarefas diretas resolvidas no working tree](#tarefas-diretas-resolvidas-no-working-tree-2026-11-26-aguardando-commitmerge)),
> e 12 achados novos (🟡 2, 🟢 9, 🔒 1) em
> [Achados das tarefas diretas da madrugada](#-achados-das-tarefas-diretas-da-madrugada-2026-11-26-ainda-no-working-tree).
> Abertos: **192** (🟡 57, 🟢 131, ⚠️ 2, ⚪ 1, 🔒 1), somando ao placar abaixo; caem quando o merge for conferido.
>
> **Auditoria de 2026-11-25 (pós-PR #75).** A PR #75 não alterou nenhum arquivo de `apps/` nem de `packages/`, então
> nenhum achado de código fechou nem mudou; as âncoras de código desta seção valem em `b7f9124`. As poucas que apontam
> para arquivos que a PR mexeu (`package.json` da raiz e `docs/FORKING.md`) foram remedidas.
> **Placar: 0 fechados · 7 novos, um em [Achados da PR #75](#-achados-da-pr-75-2026-11-25), três em [Achados do `/test` de `app-form-layout-centered`](#-achados-do-test-de-app-form-layout-centered-2026-11-25-ainda-no-working-tree) e três em [Achados do `/test` de `admin-own-account`](#-achados-do-test-de-admin-own-account-2026-11-25-ainda-no-working-tree) · 180 abertos** (🟡 55, 🟢 122,
> ⚠️ 2, ⚪ 1): o placar de 2026-11-24 mais os novos. A contagem não foi refeita linha a linha nesta rodada.
>
> **Auditoria de 2026-11-24 (pós-PR #74).** A PR #74 alterou 79 arquivos de código, teste e configuração e nove
> documentos fora de `docs/features` e `specs`. As linhas desta seção que a PR fechou ou mudou foram relidas em `main`
> (`c58f2ef`); as âncoras foram remedidas nessas linhas (ver [Âncoras relidas](#âncoras-relidas-em-2026-11-24-pós-pr-74)).
> **Placar: 9 fechados · 4 reduzidos (1 rebaixado de 🟡 a 🟢) · 8 novos, em
> [Achados da PR #74](#-achados-da-pr-74-2026-11-24) · 173 abertos** (🟡 52, 🟢 118, ⚠️ 2, ⚪ 1), pela contagem direta
> das linhas com marcador de severidade nas tabelas `| achado |` desta seção. Os placares das auditorias anteriores, de
> 2026-10-23 à noite de 2026-11-23, estão nas versões deste arquivo em `afb5b35`, `a391d1c`, `18288c9`, `5829ea3` e
> `c58f2ef`.
>
> **Absorvidos por spec `approved`:** nenhum. Os que a fatia 2 e a fatia 3 de `delivery-security-review` absorviam
> foram entregues pela PR #74, menos os quatro chamadores que engolem a falha da revogação, que a fatia 2 deixou de
> fora (Q9) e voltaram a ser tarefa direta.

### ⚠️ Achados abertos, reconferidos ou herdados

Reconferidos a cada auditoria desde 2026-10-04, a última em 2026-10-28, pós-PR #59, que não tocou nenhum dos arquivos citados. A PR #57 tocou `apps/api/proxy.ts` e o `docs/SECURITY.md`, citados na linha das rotas de `payments/`; as âncoras foram remedidas.

| achado | onde | por que importa |
|--------|------|-----------------|
| ⚠️ **O modo `simple` não restringe o painel comum** (A1) | `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx` (não lê o modo) · `packages/next-config/product-mode.ts:12-23` (sem `commonUserUsesPanel`) · `docs/AUTH-SSO.md:66-71` | O documento descreve um redirecionamento que não existe, e uma pendência do `PRE-PRODUCTION.md` partia dele. Hoje o `simple` só esconde a cobrança. Estacionado (E10): o usuário decidiu ignorar o modo por ora. **Fechado na branch de [`app-layout-single-domain`](../../docs/features/app-layout-single-domain/spec.md) em 2026-12-17, aguardando merge:** a tabela do modo `simple` saiu do `docs/AUTH-SSO.md`, que agora descreve `split` × `single` em `:97-136` e trata `NEXT_PUBLIC_PRODUCT_MODE` só como cobrança; a navegação passou para `NEXT_PUBLIC_APP_LAYOUT`. A pendência antiga do `docs/PRE-PRODUCTION.md` ("no modo `simple` o titular não alcança a aba de privacidade") continua no arquivo, com a nota de que o comportamento não existe |
| 🟡 **`GET /payments/plans` chama a Stripe a cada requisição e está fora do rate limit** (reduzido em 2026-11-23, pós-PR #64; era "as rotas de `payments/` que chamam a Stripe") | `apps/api/app/(routes)/payments/plans/route.ts:12-28` (`listPlans` sem cache) · `apps/api/proxy.ts:106-119` (`GET` só conta quando está na lista estrita; era `:104-116` até a PR #74) | Cada chamada lista os preços na Stripe. Exige sessão comum, então o abuso depende de conta válida, mas um cliente em loop consome a cota de API da Stripe do fork. **Reduzido:** a PR #64 pôs `POST /payments/checkout` e `POST /payments/portal` no orçamento estrito (`apps/api/proxy.ts:94-95`, era `:90-91` até a PR #74), e a seção do rate limit do `docs/SECURITY.md` foi reescrita. `GET /payments/catalog` segue fora de propósito e responde do cache de uma hora (`apps/api/proxy.ts:59-61`, era `:55-57` até a PR #74). O histórico das âncoras está na versão deste arquivo em `388a453` |
| 🟡 **`findByStripeCustomerId` devolve o documento cru, sem mapper** (ampliado em 2026-10-04) | `apps/api/(shared)/repositories/user.repository.ts:87-98` (era `:71-82` até a PR #50) | `{ ...(live.data() as UserDTO), id }` entrega `Timestamp` onde o tipo promete `Date`. Hoje o webhook só lê `id` e `stripeCustomerId`, então não quebra nada. A PR #38 deu ao método um segundo chamador, `reconcileEntitlements` (`webhooks/payments/route.ts:156`), que também só lê o `id`. Com o A2 fechado, o perfil arquivado já não tem assinatura viva quando o webhook deixa de achá-lo; quebra no primeiro chamador que ler uma data. Contraria a regra de ouro 5 (normalizar no mapper). **Fechado pela PR #76 (`stripe-customer-lookup-mapper`), reconhecido em 2026-11-28:** o método devolve `this.toDTO(live.id, live.data())` (`user.repository.ts:97`) |
| 🟡 **`.env.example` da `apps/app` e da `apps/web` publicam `STRIPE_*`, que nenhum dos dois lê** (A3) | `apps/app/.env.example:26-27` · `apps/web/.env.example:5-6` | Quem configura o fork põe a chave secreta em dois apps que não precisam dela. Só a `apps/api` lê (`PRE-PRODUCTION.md` §12 já diz isso). **Fechado pela PR #76 (`setup-docs-cleanup`), reconhecido em 2026-11-28:** `STRIPE` dá 0 ocorrências nos dois `.env.example` |
| 🟡 **Lacunas de teste do arquivamento pelo admin** (nova, PR #28; ampliada em 2026-10-19, pós-PR #50) | `apps/api/app/(routes)/users/[id]/route.ts:202-228` (era `:194-220` até a PR #58 e `:192-204` antes) · `apps/api/__tests__/usersAdminDeleteBilling.test.ts` · `usersAdminArchiveAccess.test.ts` | Não há teste para o cancelamento que passa seguido do soft delete que falha (Firestore fora) nem para o duplo clique no "Sim" do diálogo. **Ampliada:** desde a PR #50 a desativação no Auth fica entre os dois passos; se o soft delete falhar depois dela, a conta fica desativada com o perfil vivo, e os sete casos de `usersAdminArchiveAccess.test.ts` não cobrem isso. Pela leitura é recuperável: a nova tentativa repete a desativação, que não tem efeito numa conta já desativada. O `/review` da PR descreveu por leitura o primeiro caso como recuperável: a assinatura já cancelada conta como cancelada na tentativa seguinte (`(shared)/lib/billing.ts:164`, âncora remedida em 2026-10-04) |

### 🆕 Achados da entrega `e2e-testing`

Registrados pelo `/review` da suíte E2E. Eram três: a allowlist e o gatilho do `ActionsMenu` fecharam com a PR
#32 e estão na lista de fechados. O CTA do hero segue aberto.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **O CTA primário do hero diz "Entrar" e leva a `/contact`** | `apps/web/app/[locale]/(home)/components/hero.tsx:28-42` (destino em `:36`) · o mesmo par no bloco final (`cta.tsx:29`, `:33`) | Texto e destino não combinam. A suíte E2E não afirma esse comportamento, para não transformar o defeito em contrato. Reconferido em 2026-09-29: a PR #32 trocou o `Button` por `Link` com `buttonVariants` e manteve rótulo e destino. **Medido de novo pelo `/test` da PR #49 (2026-10-19):** o link chega ao formulário de contato, que agora entrega, e o rótulo segue `cta.primaryCta` ("Entrar", "Sign In", "Iniciar sesión"); destinos em `hero.tsx:36` e `cta.tsx:29` **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O rótulo virou "Falar com a equipe" e leva a `/contact`; o CTA "Criar conta" vai para o cadastro (`hero.tsx:34-51`, `cta.tsx:29-45`). |

### 🆕 Achados da fatia 1 de `account-security-mfa` (PR #29)

Vindos do plano, do `/review` e do `/test` da fatia, conferidos no código em 2026-09-27. Nenhum bloqueia a
entrega; os três ficaram fora dela por decisão registrada.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **Reenviar o cadastro depois de conta criada e login falho responde `USERS_AUTH_EMAIL_ALREADY_IN_USE`** | `apps/app/.../sign-up/components/SignUpFormClient.tsx:127-136` (era `:119-126` até a PR #73, `:112-119` até a PR #47) · `apps/web/.../sign-up/components/sign-up-form-client.tsx:54-63` (era `:50-57` até a PR #73, `:34-40` até a PR #55, que acrescentou o pedido de verificação no `onSuccess`) | A criação e o login são duas chamadas. Se a primeira passa e a segunda falha (rede, 429, cookie de sessão), a pessoa reenvia, recebe "e-mail já cadastrado" e precisa ir ao login por conta própria. O `/review` deixou como está porque a correção muda o fluxo; a alternativa registrada é tentar o `signIn` quando o reenvio receber esse código logo depois de um 201 na mesma tela |
| 🟡 **`create-dev-admin.mjs` não aplica a política de senha** | `apps/api/scripts/create-dev-admin.mjs:36-46` | O script cria administrador com qualquer senha que o Firebase aceite (6 ou mais). Fora da fatia por decisão do plano (P4): o script roda em Node puro e repetir a constante criaria a 12ª cópia. Afeta só quem opera o fork |
| 🟡 **Sem `ARCJET_KEY`, nada limita a criação de contas em massa** | `apps/api/proxy.ts:76` (`/auth/sign-up` na lista estrita; era `:72` até a PR #74) · `docs/PRE-PRODUCTION.md:772-774` · `docs/SECURITY.md:218` (remedida em 2026-11-28, era `:216` até a rodada do working tree; âncora remedida em 2026-11-23, pós-PR #71, era `:207` até a PR #71 e `:187` até a PR #65; as três foram remedidas também depois da PR #64, quando eram `:62`, `:770-772` e `:173`) | A rota cria a conta pelo Admin SDK, que não passa pelo limite do Firebase de 100 contas por hora por IP. A rota está na lista de rate limit, mas o limite é no-op sem a chave. Está escrito nos dois documentos; o critério 19 do `/test` ficou 🔒 |

### Segurança: seguem abertos, confirmados no código

**Pós-PR #74 (2026-11-24):** O ⚠️ do gate de `CORS_ORIGIN` que não derrubava o processo fechou com a PR #74 (fatia 2 de `delivery-security-review`); a renovação de sessão foi reduzida. Ver [Achados da PR #74](#-achados-da-pr-74-2026-11-24).

| achado | onde | por que importa |
|--------|------|-----------------|
| ⚠️ **Superfície não-guardada da API: 18 de 56** arquivos de rota exportam handler nu, 12 deles `/auth/*` (recontado em 2026-10-28, pós-PR #59) | `apps/api/app/(routes)/auth/**` · `apps/api/app/(routes)/payments/catalog/route.ts` · `apps/api/app/(routes)/contact/route.ts` · `apps/api/app/(routes)/invitations/preview/route.ts` | **Recontado em 2026-10-28, pós-PR #59:** 56 arquivos, 38 com guard; a rota nova de transferência tem guard, então os nus seguem 18. O `docs/SECURITY.md:17-19` dizia 55 e 37 e foi corrigido nesta auditoria. **Recontado em 2026-11-28 no working tree:** 58 arquivos, 38 com guard, 20 nus, 14 em `/auth/*` (as duas rotas novas do código de cadastro), e o `docs/SECURITY.md:18-25` traz essa conta. **Ampliado em 2026-10-23, pós-PR #57:** 55 arquivos, 37 com guard (`find "apps/api/app/(routes)" -name route.ts` e `grep -LE "require(CommonPanel\|Admin\|Plan\|Organization)Api"`; sem `Organization` no padrão o `grep` dá 28, porque dez rotas passaram para o guard novo). A PR #57 acrescentou `POST /invitations/preview`, nua por desenho: quem abre o convite ainda não tem sessão, o token é a prova, e a rota está na lista de rate limit. Os 18 nus: 12 em `/auth/*`, os dois `health`, o webhook de pagamento, o catálogo, o contato e a prévia do convite. Cada um tem motivo, e o `docs/SECURITY.md:17-24` traz a conta certa desde esta auditoria. A série anterior (37, 40, 41, 45 e 47 arquivos) está nas versões deste arquivo até `61a781e` |
| 🟡 **O endpoint de renovação de sessão está fora do rate limit** (reduzido em 2026-11-24, pós-PR #74; era "…e aceita requisição sem `Origin`") | `packages/auth/session-routes.ts:125` (a rota) · `docs/SECURITY.md:222` (o aviso; era `:220` até a rodada do working tree) | **Reduzido:** a fatia 2 de [`delivery-security-review`](../../docs/features/delivery-security-review/spec.md) passou a exigir `Origin` do mesmo host ou `Sec-Fetch-Site: same-origin` nas quatro rotas de sessão (`packages/auth/session.ts:79-90`, chamada em `session-routes.ts:129`). Segue o rate limit: o orçamento da `apps/api` não alcança a rota, que vive nas front-ends, e o documento diz isso. Desde a PR #39 a rota também pergunta à API se a sessão foi encerrada noutro aparelho antes de renovar |

### 🟡 Dependências, exports e código morto

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **Dependência importada sem ser declarada**: `apps/app/env.ts:1` importa `@repo/email/keys` sem `@repo/email` no `package.json`; `apps/web` importa `@repo/auth` em **8 arquivos** sem declará-lo | `apps/app/package.json` · `apps/web/package.json` | Reconferido, os dois `grep` no `package.json` devolvem 0. Funciona por hoisting; o turbo não invalida `web#*` quando `@repo/auth` muda |
| 🟡 `packages/auth/package.json:13` exporta `./client-ui` para arquivo **inexistente** | `packages/auth/package.json:13` | Reconferido em 2026-10-22, pós-PR #56: `client-ui.tsx` não existe, e o export segue em `:13` |
| 🟡 **`packages/email/package.json` não tem `main` nem `exports`** | `packages/email/package.json` | Reconferido: 0 |
| 🟡 **`input-otp.tsx` é código morto** | `packages/design-system/components/ui/input-otp.tsx` | Reconferido: só ele, o barril, o `package.json` do pacote e o `playground`. `account-security-mfa` (fatia 3, segundo fator) é quem o usaria | **Fechado: em uso desde a PR #81 (`hookformInputOtp.tsx`), reconhecido em 2026-11-29.**
| 🟡 **`import-in-the-middle` e `require-in-the-middle` instalados e nunca importados** | `apps/app/package.json:27,36` | Reconferido: 0 importadores |
| 🟡 **`packages/internationalization` tem dois defeitos de `exports`** | `packages/internationalization/package.json:5-12` | Reconferido em 2026-09-26, depois da PR #28 mexer no arquivo: falta `"./utils/*"`, e `"."` (`:6`) aponta para `index.ts`, que não existe |
| 🟡 **`isRateLimitEnforced()` é export morto** | `packages/security/index.ts:53` (era `:48` até a PR #65 e `:30` até a PR #64) | Reconferido em `main` em 2026-10-03: a PR #36 passou a função a ler a chave por chamada (`readArcjetKey()`), e ela segue sem chamador fora dos testes. As 9 referências estão em `__tests__/rateLimit.test.ts`. Reconferido em 2026-11-23, depois das PRs #64 e #65: a função segue sem chamador |
| 🟡 **`FormattedError.retryAfterSeconds` sem consumidor** fora dos testes | `packages/shared/utils/helpers/formattedError.ts:14,23` | Reconferido. O homônimo de outro tipo em `apps/api/proxy.ts:171` (âncora remedida em 2026-11-24, depois da PR #74, que a levou de `:163`; antes, em 2026-11-23, depois da PR #64; era `:139` desde a PR #58 e `:129` antes) segue sem relação |
| 🟡 **`reloadCurrentUser` sem teste próprio** | `packages/auth/client.ts:266` (era `:261` até a PR #73, `:244` até a PR #56 e `:214` até a PR #48) | Reconferido em 2026-10-22: só testes que a mockam (`useEmailVerification.test.tsx` e, desde a PR #48, `accountSignInMethodsPanel.test.tsx` e `useSignInMethodMutations.test.tsx`, que conferem que ela **não** é chamada). O único chamador de produção segue sendo `useEmailVerification.ts:34` |
| 🟡 **`packages/shared` tem `test` e não tem `typecheck`** | `packages/shared/package.json:11` (só `test`) | Metade fechada pela PR #32: o `@repo/design-system` ganhou a task de `test` (`packages/design-system/package.json:7`, 45 testes). Falta o `typecheck` do `packages/shared`, adiado desde a primeira auditoria. **Medido em 2026-10-14:** `tsc --noEmit` sobre os 21 arquivos do pacote, com um `tsconfig` temporário fora do repositório, dá 0 erros neles e 2 `TS2580` em `packages/internationalization/utils.ts:22-23` (`process` sem `@types/node`, que o pacote não declara). A correção é o script, um `tsconfig.json` e o `@types/node` que os outros workspaces já usam. P. **Ampliado em 2026-10-16, pós-PR #47:** o pacote passou a guardar o formatador de preço (`formatPlanPrice.ts`), que a landing e a aba de cobrança usam; ele continua checado só pelo `typecheck` da `app` e da `web`, que o importam **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`tooling-gates-hardening`](../../docs/features/tooling-gates-hardening/STATE.md):** `packages/shared/package.json:12`, `packages/shared/tsconfig.json` novo e a tarefa `transit` em `turbo.json:11-15`; a sonda com erro de tipo reprova com `TS2322`. |
| 🟡 **`welcomeEmail` sem chamador de produção** (reduzido em 2026-10-19, pós-PR #49) | `packages/email/templates/welcome.tsx:50` | Reconferido em 2026-10-20, pós-PR #52: `git grep welcomeEmail` fora de testes acha só a definição. A PR #52 criou as boas-vindas como notificação no sino (`user-merge.ts:94-99`), sem o e-mail; mandar ou não o e-mail de boas-vindas segue decisão de produto. **Reduzido:** a outra metade da linha, o formulário de contato de fachada para onde o canal de privacidade caía, fechou com a PR #49; o formulário entrega na caixa de suporte ou diz que o canal está indisponível. A spec `in-app-notifications`, entregue pela PR #52, usou as boas-vindas como produtor de notificação, não de e-mail |
| 🟡 **`useListAuditEvents.test.tsx` deixa trabalho do React pendente depois do teardown** (novo, 2026-09-28) | `apps/app/__tests__/useListAuditEvents.test.tsx:55-70` (um `QueryClient` por teste, sem `clear()` nem `unmount` ao fim) | A suíte da `apps/app` falhou em 2 de 6 execuções locais em 2026-09-28 com `ReferenceError: window is not defined`, que o Vitest atribui a este arquivo: os testes passam e o erro não tratado reprova a task. Na auditoria pós-PR #31 passou nas 6 execuções (688 testes cada) na pós-PR #32 também (6 de 6, 702 testes cada) e na pós-PR #33 também (6 de 6, 756 testes cada), então o acumulado era 2 falhas em 24; com as execuções das rodadas pós-PR #34, #35, #36, #39, #40, #41, #42, #43, #44 (três, 841 testes cada), #45 e #46 (uma cada, 846 testes), #47 (uma, 861 testes), #48 (uma, 914 testes), #49 (uma, 919 testes), #50 (uma, 924 testes), #51 (uma, 924 testes), #52 (uma, 958 testes), #53 (uma, 968 testes), #54 (uma, 975 testes), #55 (uma, 1001 testes), #56 (uma, 1045 testes), #57 (uma, 1099 testes), #58 (uma, 1099 testes) e #59 (uma, 1108 testes) e as duas da auditoria pós-PR #63 (1198 testes; uma delas reprovou por outro arquivo), nenhuma com falha neste, é 2 em 61. O arquivo não muda desde a PR #18. O CI passou nas execuções de merge das PRs #29 a #63. Correção provável, não testada: limpar o `QueryClient` e desmontar o hook no `afterEach`. Tarefa direta P |

### 🟡 Repositório, rotas e proxy

**Pós-PR #74 (2026-11-24):** O TTL do `x-locale` e o helper de cookie sem `Secure` fecharam com a PR #74 (fatia 2 de `delivery-security-review`). Ver [Achados da PR #74](#-achados-da-pr-74-2026-11-24).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **`userRepository.list()` mente no tipo de retorno** | `apps/api/(shared)/repositories/user.repository.ts:187` (era `:171` até a PR #50) | Declara `Promise<UserDTO[]>`, devolve o merge com o Auth e descarta linhas em silêncio (`:197`). N+1 do Admin SDK. Décima primeira rodada aberto; âncoras desceram com os métodos de recursos da PR #38 (remedidas em 2026-10-04) |
| 🟡 **`userRepository` tem cinco métodos com semântica própria de "quantos usuários existem"** | `user.repository.ts:171` · `:183` · `:187` · `:206` · `:224` (eram `:155`, `:167`, `:171`, `:190` e `:208` até a PR #50) | `touchLastAccess`, `purgeProfile`, `list`, `summary` e `activitySummary`. O cartão de total pode mostrar mais do que a tabela lista, e nada na tela explica |
| ⚪ **`cors.ts` allow-lista `x-locale`, que só existe como cookie** | `apps/api/(shared)/lib/cors.ts:17` | Reconferido. `x-role` (`:16`) **não** é resíduo |
| 🟡 **O papel do painel viaja em dois headers** | `packages/sdk/src/client/base.ts:45,53,61,95` | Reconferido nas quatro âncoras |

### 🟡 UI, i18n e front-end

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A mensagem de erro padrão está cravada em pt-br num pacote** | `packages/shared/utils/helpers/handleClientError.ts:19` | Reconferido, literal |
| 🟡 **O filtro por usuário da trilha não alcança evento de usuário excluído** | `admin/(pages)/audit/(components)/AuditFilters.tsx:40` | Reconferido. A exclusão de conta apaga o perfil e anonimiza os rótulos, então esses eventos ficam sem entrada no `select` |
| 🟡 **`resolveUserAuditLabel` engole a falha sem log** | `apps/api/(shared)/lib/audit-label.ts:14-16` | Reconferido |
| 🟡 **`setTimeout` sem cleanup no carrossel da landing** | `apps/web/app/[locale]/(home)/components/cases-client.tsx:29` | Reconferido: nenhum `clearTimeout` **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O `cases-client.tsx` foi apagado; fora dos testes, a `apps/web` não tem `setTimeout` nem `setInterval`. |
| 🟡 **`useHealthCheck` não exporta a função imperativa** | `apps/app/shared/hooks/useHealthCheck.ts:19` | Reconferido: um único `export` |
| 🟡 **`provider-error` não distingue as falhas do provedor de e-mail** | `packages/email/index.ts:122-132` (era `:121-131` até a PR #49) | Reconferido em 2026-09-28. Descartar o objeto de erro é deliberado |
| 🟡 **O rodapé da `apps/web` depende de `data-cookie-banner` sem teste** | `apps/web/app/[locale]/components/footer.tsx:56` | Reconferido |
| 🟡 **`turbo run` aborta na primeira falha no CI** | `.github/workflows/ci.yml:53` | Reconferido em 2026-09-29, sem `--continue`; a linha agora roda também `test:emulator` |

### 🆕 Achados do inventário da descoberta (2026-09-26)

Vistos pelos quatro inventários paralelos desta rodada. Nenhum vira spec.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A `apps/web` não tem `not-found` nem `error`** (reescrito em 2026-10-21; **reduzido** em 2026-10-21, pós-PR #54) | `apps/web/app/` (sem `layout.tsx`, `not-found.tsx` nem `error.tsx`; o `global-error.tsx` está lá desde a PR #54) · `apps/web/app/[locale]/` (sem `error.tsx`) | Rota inexistente na landing cai no 404 padrão do Next, sem tradução nem marca, e um erro dentro de um segmento sobe direto para a tela de erro global. **Reduzido:** a parte do `global-error` fechou com a PR #54 (`web-global-error`, na lista de fechados): o arquivo foi para `apps/web/app/global-error.tsx:1-29`, o build passou a usá-lo sem exigir `app/layout.tsx`, e o `/test` mediu a tela da web em build de produção nos três idiomas. `not-found` e `error` seguem M, porque pedem decisão sobre o root layout da web (PR #41). A `apps/app` tem `not-found.tsx` e `global-error.tsx` na raiz, mas nenhum `error.tsx` de segmento **Reconferido em 2026-11-27:** a metade do `not-found` já estava fechada em `main` (`apps/web/app/[locale]/not-found.tsx`); segue faltando o `error.tsx`. |
| 🟡 **O `package.json` da raiz ainda é o do next-forge** | `package.json:8-12` · `:52` (era `:49` até a PR #75 e `:48` até a PR #72; eram `:2-5` e `:42` até a PR #64, que pôs o campo `"//"` no topo) | Reconferido em 2026-11-23: a PR #64 mexeu no arquivo e manteve os três resíduos; o `FORKING.md` ("Resíduos do projeto de origem") descreve a limpeza que cada fork faz à mão. `"name": "next-forge"` e um `bin` para `dist/index.js`, gerado de `scripts/index.ts`, que não existe. `engines.node` diz `>=18` e o `.nvmrc`, `22.12.0`. Todo fork herda os três |

### 🆕 Achados do `/test` de `brand-config` (2026-09-27)

Medidos pelo `analista-qa` com o nome padrão da marca, em `build && start`, e reconferidos no código em 2026-09-28. A inicial do avatar abaixo do AA fechou com a PR #32, e o `/favicon.ico` que devolvia a home, com a PR #71. Nenhum bloqueia a entrega; o detalhe e o repro estão em [`docs/features/brand-config/test/report.md`](../../docs/features/brand-config/test/report.md).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Nome de marca com 30 caracteres quebra em duas linhas na barra lateral** | `apps/app/shared/components/ui/Sidebar.tsx` | O critério de 30 caracteres da spec só valia para o header da web. Decidir truncar ou aceitar a quebra **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** A marca ganhou `truncate` (`Sidebar.tsx:160`); falta medir com uma marca de 30 caracteres. |


### 🆕 Achados da rodada de `storage-emulator-rules-tests` (2026-09-28)

Vindos do plano e do `/test` da spec, entregue pela PR #31. Eram dois; o `alt` do avatar do menu de perfil
fechou com a PR #32 e está na lista de fechados. O outro segue aberto.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Nada impede um `*_EMULATOR_HOST` em produção** | `packages/auth/emulator.ts:27-32`, `:44` · `apps/app/env.ts:27` · `apps/app/shared/lib/storageEnabled.ts:6` | Nenhuma checagem de boot recusa um host de emulador configurado por engano, e isso vale também para o `FIREBASE_STORAGE_EMULATOR_HOST` e o `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST` novos. Se só a variante `NEXT_PUBLIC_` for copiada para a Vercel, o app mostra o seletor de arquivo e põe `http://<host>` no `img-src` da CSP; o upload falha com `error.code` e nada vaza. É o risco R-5 do plano da spec, deixado fora do corte |

**Lacunas de teste herdadas do `/review` e do `/test` da entrega, com o veredito da auditoria pós-PR #31 (a PR #32
não tocou nesses arquivos):**

| lacuna | veredito 2026-09-29 | motivo |
|--------|---------------------|--------|
| Nenhum teste da `apps/app` renderiza o seletor com só o host de emulador | **continua aberta**, fora do corte | cobertura atual: `storageEnabled.test.ts` e `securityPolicySources.test.ts` |
| O `signReadUrl` emulado não codifica o `path` | **continua aberta, condicional** | só vira defeito se o `STORAGE_OBJECT_PATH_RE` (`apps/api/(shared)/lib/storage.ts:26-27`) afrouxar |
| O `listAll` das rules do Storage só é testado na raiz `uploads` | **continua aberta**, risco baixo | uma mutação `allow list` em `/uploads/{uid}/{file}` passou pela suíte; não foi medido se ela abre de fato a listagem de `uploads/<uid>/` |
| Objeto que não abre sem assinatura e expiração da URL V4 | **fora de escopo** | exige bucket real (`docs/PRE-PRODUCTION.md` §6, pendência 11) |

### 🆕 Achados da entrega `accessibility-conformance` (2026-09-29)

Vindos do §12.2 do plano, do handoff, do `/review` e do `/test` da spec, entregue pela PR #32 e arquivada em
2026-09-29. Todos são anteriores ao diff ou ficaram fora do corte por decisão registrada; nenhum bloqueou a entrega.
Reconferidos no código em 2026-09-29. Os dois do `ActionsMenu` (Enter em "Excluir" e o gatilho sem
`aria-haspopup`) fecharam com a PR #40; a lista de fechados daquela rodada está na versão deste arquivo em `0a49a3b`.
O dos seed tokens do antd fechou com a PR #42, e o do `<title>` igual em todas as páginas de cada área do painel, com a
PR #73 (fatia 3 de `delivery-product-quality`). O grupo de rádio sem nome, o menu mobile da web sem nome, o `Button` que
encolhia, o `disabled` antes do spread, o `placeholder` ignorado e o rótulo da data da `/contact` fecharam com a PR #45
e estão na lista de fechados daquela rodada.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **`--destructive` do claro abaixo de 4,5:1 sobre `--accent` e `--muted`** | `packages/design-system/styles/globals.css:24` | 4,38:1 no "Excluir" com foco de teclado (fundo `--accent`, medido pelo `/test`) e 4,37:1 como texto de erro dentro de card `muted` (calculado no plano). Não aparece nas rotas que a suíte cobre. **Remedido pelo `/test` da PR #42** (O1): no foco por seta, o item "Excluir" fica `#e7000b` sobre `#f5f5f5`, 4,38:1, igual no código anterior; a PR #42 não mudou o `--destructive` **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** Calculado pelos tokens novos (`globals.css:29`): 5,41:1 sobre `--accent` e 5,57:1 sobre `--muted`. |
| 🟡 **Os tokens `Menu.dangerItem*` não alcançam o `Dropdown`** | `packages/design-system/providers/antd-app.tsx:97-101` (âncora remedida em 2026-10-13, pós-PR #43; era `:91-95` e, antes da PR #42, `:66-70`) | Configuração que não tem efeito onde o `danger` aparece no repo. Reconferido depois da PR #43: o item `danger` é pintado pelo `colorError` global, em hex (`:136`), e os testes esperam esse hex (`actionMenu.test.tsx:101-104`), não os tokens do `Menu`. A PR #42 não os resolveu, como a recomendação previa **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O `antd-app.tsx` foi apagado com o antd, e o `ActionsMenu` passou para o `DropdownMenu` do Radix (`action-menu.tsx`). |
| 🟡 **A página 404 da `apps/app` sai com `document.title` vazio** | `apps/app/app/not-found.tsx:3-5` | Fica fora dos layouts do painel, que são os que ganharam `generateMetadata` |
| 🟡 **A dica do `TextareaInput` não entra no `aria-describedby`** | `packages/design-system/components/ui/textarea-input.tsx:42-43` | O `<p>` do `hint` não tem id |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-09-29 | motivo |
|--------|---------------------|--------|
| Links da web (hero, CTA, FAQ, preços) sem teste de componente | **continua aberta**, risco baixo | a regra `nested-interactive` do axe na suíte E2E barra a regressão nas rotas cobertas |
| Botão de checkout em carregamento | **fora de escopo** | exige chave de teste da Stripe (pendência 23) |
| Campo com erro lido por leitor de tela de verdade | **continua aberto** | o `/test` conferiu atributos na árvore de acessibilidade; nenhum NVDA ou VoiceOver rodou. Não cabe em rodada autônoma |

### 🆕 Achados da entrega `account-email-change` (2026-09-30)

Vindos do `/review`, do handoff e do `/test` da spec, entregue pela PR #33 e arquivada em 2026-09-30. Nenhum
bloqueou a entrega. Reconferidos no código em 2026-09-30. O do foco do diálogo de exclusão de conta fechou com a PR
#43 e está na lista de fechados daquela rodada.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **Os dois diálogos da aba de conta repetem o mesmo tratamento de foco** (ampliado em 2026-10-13; **reduzido em 2026-10-19**, pós-PR #48) | `AccountPrivacyPanel.tsx:62-63`, `:70-72` · `AccountEmailChangeDialog.tsx:70-71`, `:92-93` (âncoras remedidas em 2026-11-19; a PR #62 deslocou três delas em uma linha) | Era "`lacksPasswordProvider` duplica `requiresPrivacyChannel`". **Reduzido pela PR #48:** a checagem de provedor `password` virou uma função só (`apps/app/shared/lib/signInMethods.ts:22-23`), usada pela privacidade, pelo perfil e pela segurança. Segue duplicado o que a PR #43 acrescentou: o comentário do `onOpenAutoFocus`, palavra por palavra (`AccountPrivacyPanel.tsx:62-63`, `AccountEmailChangeDialog.tsx:70-71`), e o `onError` que devolve o foco à senha, com nome num arquivo (`focusPasswordAfterRefusal`, `AccountPrivacyPanel.tsx:70-72`) e inline no outro (`AccountEmailChangeDialog.tsx:92-93`). Se um terceiro diálogo puser o `Footer` dentro de um `AlertDialogContent`, a `cycle-policy` §3 manda corrigir no componente compartilhado |
| 🟢 **A confirmação da troca mostra o mesmo cartão de erro para qualquer código** | `apps/app/app/[locale]/(unauthenticated)/verify-email/components/ConfirmEmailChangeResult.tsx:88-95` (era `:53-62` até a PR #64, que separou o caso de `AUTH_SESSIONS_NOT_REVOKED` em `:68-86`) | Um `429 AUTH_RATE_LIMITED` diz que o link pode ter expirado, embora o código não tenha sido gasto e recarregar resolva. Espelha o `VerifyEmailResult` por decisão do plano (§5.2) |
| 🟢 **O aviso ao endereço antigo sugere que trocar a senha resolve** | `packages/internationalization/translations/packages/email/index.ts:66`, `:142`, `:217` (eram `:58`, `:126`, `:193` até a PR #57) | "Troque sua senha agora e fale com o suporte": trocar a senha não invalida um link já emitido; quem reverte é o suporte. A frase não mente, mas a ordem engana. Decisão de copy |
| 🟢 **Endereço que o Zod aceita e o Admin SDK recusa vira 500** | `apps/api/(shared)/lib/auth-action-links.ts:162-169` (era `:122-129` até a PR #56) · `account/email/route.ts:127-137` | Se `getUserByEmail` responder `auth/invalid-email`, o erro sobe e a rota devolve `500 ACCOUNT_UPDATE_FAILED`, com `error.code` e sem stack. Raro, não vaza nada |
| 🟢 **Código de troca aplicado direto no Identity Toolkit pula a revogação e a trilha** | `auth/email-change/confirm/route.ts:82`, `:98-108` (eram `:79` e `:91-101` até a PR #64) · `docs/SECURITY.md:14` (era `:13` até a rodada do working tree e `:12` até a PR #48) | Quem tem o link e a chave web pública aplica o código sem passar pela rota. O e-mail muda, as sessões antigas não caem pela revogação explícita e o evento não é gravado. Declarado no documento; fora do corte |


**Lacunas de teste herdadas da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-09-30 | motivo |
|--------|---------------------|--------|
| Confirmação contra o emulador de Auth sem teste automatizado | **continua aberta**, fora do corte; **ampliada em 2026-10-19** | o `test:emulator` sobe Firestore e Storage, não o Auth (decisão D13 do plano); o `/test` mediu à mão. A PR #48 repetiu o caso, e virou achado em [Achados da PR #48](#-achados-da-pr-48-2026-10-19) |
| Comportamento do Firebase de produção (conferir sem gastar, link pendente que perde a validade, gerador que recusa endereço em uso) | **fora de escopo** | exige projeto real; declarado no `PRE-PRODUCTION.md` §3 |
| Entrega real dos dois e-mails | **fora de escopo**, 🔒 | pendência 13 |

### 🆕 Achados da entrega `compliance-docs-kit` (2026-09-30)

Vindos do plano, do `/review` e do `/test` da spec, entregue pela PR #34 e arquivada em 2026-09-30. O 🔴 da conta
desativada fechou com a PR #35 e está na lista de fechados.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **A `review-checklist.md` não cobra atualizar `SUBPROCESSORS.md` e `ROPA.md` quando entra integração nova** | `docs/review-checklist.md:37-58` (§0, transversal, sem item sobre provedor novo) · `docs/SUBPROCESSORS.md` · `docs/ROPA.md` (em `main` desde a PR #34) | A lista de subprocessadores e o registro de operações descrevem as integrações que o código tem hoje. Sem um item no checklist, o primeiro provedor novo entra no código e fica fora dos dois documentos. Apareceu no plano (`analyze/plan.md:751`) e no `/review` (`review/review.md:129`) da entrega; pela §5.1 da `cycle-policy` vira achado em vez de voltar ao relatório. Correção de documento, P. O pré-requisito (os dois arquivos em `main`) caiu com a PR #34; reconferido em 2026-09-30, `grep` por `SUBPROCESSORS` e `ROPA` na `review-checklist.md`: 0 |
| 🟡 **`ROPA.md` e `SUBPROCESSORS.md` não citam o campo `entitlements` do perfil** (novo, 2026-10-04) | `docs/ROPA.md:83` (operação de cobrança) · `docs/SUBPROCESSORS.md:33` (linha do Firestore) · `packages/sdk/src/types/user/user.ts:67-68` | A PR #38 passou a gravar no perfil a lista de recursos que a pessoa paga, vinda da Stripe pelo webhook. A exportação de dados já inclui o campo (`AccountDataExportDTO` herda o `AccountDTO`), mas os dois inventários listam o perfil sem ele. É o primeiro caso concreto do achado acima: dado novo entrou e os documentos não acompanharam. Correção de texto, P **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`docs-truth-sweep`](../../docs/features/docs-truth-sweep/STATE.md):** `docs/ROPA.md:78-79`. |

### 🆕 Lacunas da tarefa `disabled-account-revocation` (2026-09-30)

O achado desta tarefa (o admin que se desativava, ampliado para arquivar e rebaixar) fechou com a PR #37 e está
na lista de fechados.

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-09-30 | motivo |
|--------|---------------------|--------|
| `revokeUserSessions` lançando dentro do `PUT` | **fora de escopo** | a função engole a falha (`server.ts:326-328`) e a rota nunca vê o erro; o `catch` sem teste é anterior à tarefa |
| Pessoa desativada com o app aberto cai no sign-in com a mensagem certa, nos 3 idiomas | **continua aberta**, 🔒 | sem passada de navegador, por custo: o diff não toca UI e o 401 é o mesmo que a revogação de sessão já produzia |
| Admin desativado como alvo (critério 1 medido só com conta comum) | **continua aberta**, risco baixo | mesmo caminho de código; o `/test` não desativou a conta de QA de admin, que é compartilhada entre rodadas. Desde a PR #37 o admin não desativa a si mesmo, mas desativa outro admin |

### 🆕 Achados da tarefa `arcjet-key-lazy-validation` (2026-10-03)

Vindos do `/review` da tarefa, entregue pela PR #36, e reconferidos no `e791d3a`. Nenhum bloqueou a entrega.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **A regra "aparar e tratar vazio como ausente" existe em duas cópias** | `packages/security/keys.ts:35-41` (o `preprocess` do schema estrito) · `:8-17` (`trimmedString` e `arcjetKeyState`) | O schema do build e o leitor de runtime decidem cada um, por conta própria, o que é chave válida. Se uma cópia mudar, o build de `app`/`web` e a API passam a discordar. O `/review` não aplicou porque o schema estrito ficou fora do escopo por decisão do plano. P |
| 🟢 **Os `.env.example` de `app` e `web` não avisam que uma chave sem `ajkey_` derruba o build** | `apps/app/.env.example:29-30` · `apps/web/.env.example:8-9` | O comentário diz só que, sem a chave, o pacote vira no-op. O `.env.example` da `apps/api` foi atualizado pela PR #36; os outros dois ficaram fora do diff. Quem cola a chave errada descobre no deploy, que falha em "Collecting page data". Correção de texto, P |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-10-03 | motivo |
|--------|---------------------|--------|
| O build de `app`/`web` falhando com a chave errada, sem teste automatizado | **fora de escopo** | o build não roda no CI; `keys.test.ts` protege a causa (o schema estrito), e o `/test` mediu o build à mão |
| Chave válida contra a Arcjet real | **continua aberta**, 🔒 | exige credencial e IP de cliente; somada à pendência 24 |

### 🆕 Achados das PRs #37 a #39 (2026-10-04)

Vindos dos `/review` e `/test` das três entregas e da medição desta rodada, conferidos no código em `d92d21b`.
Nenhum bloqueou uma entrega.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Dois admins que desativam um ao outro ao mesmo tempo ficam os dois desativados** | `apps/api/app/(routes)/users/[id]/route.ts:134-136` (era `:133-135` até a PR #58 e `:131-133` até a PR #50; a recusa só compara alvo e ator) | Os dois pedidos passam pelo `requireAdminApi` antes de qualquer gravação. Num fork com dois admins, o painel pode ficar sem admin ativo. Fechar exige transação ou contagem de admins ativos. Registrado pelo `/review` da PR #37, que reescreveu `docs/SECURITY.md:39` (era `:36` até a PR #57 e `:35` até a PR #49) para não prometer o contrário |
| 🟢 **O `aria-describedby` dos `HookForm*` sem descrição aponta para um id que não existe** | `packages/design-system/components/ui/form.tsx:115-119` (o `FormControl` sempre põe o id da descrição) · `hookformSwitch.tsx` e `hookformSelect.tsx`, os dois únicos com prop `description` | Todo campo de formulário do repo sem `FormDescription` publica uma referência órfã, e quem acrescentar uma descrição precisa saber que ela só liga se renderizar o `FormDescription`. Medido pelo `/test` da PR #37 no select de tipo e corrigido só ali. Parente do achado da dica do `TextareaInput`, não o mesmo. P no design system |
| 🟢 **Aparelho encerrado com a tela aberta não sai sozinho** | o `401` da API vira só toast na `apps/app`; o aviso de sessão encerrada do `AuthProvider` (`packages/auth/provider.tsx`) só dispara na troca de token ou ao recarregar | As chamadas respondem `401 AUTH_INVALID_TOKEN` e a tela mostra "Sessão inválida ou expirada." com o id da requisição, mas a pessoa segue no painel até recarregar. Medido pelo `/test` da PR #39. Sugestão registrada lá: tratar o `401` da API como sinal para conferir a sessão |
| 🟢 **O expurgo apaga as sessões antes da conta no Firebase** | `apps/api/(shared)/lib/account-erasure.ts:229-239` (era `:218-228` até a PR #59, `:126-137` até a PR #57, que pôs o passo `organization` em `:212-214`, e `:123-129` até a PR #52, que pôs o passo `notifications` entre as sessões e o perfil) | Uma requisição com credencial ainda válida que chegue entre os dois passos recria o documento da sessão pelo `trackSession`, e ele sobra depois da exclusão. O documento não tem nome nem e-mail, mas é dado pessoal residual. Inverter a ordem fecha a janela e muda o relatório de exclusão e o `accountErasure.test.ts`. Do `/review` da PR #39 |
| 🟢 **`listByUid` lê todos os documentos de sessão da conta, sem limite** | `apps/api/(shared)/repositories/session.repository.ts:66-79` · `session-tracker.ts:43-54` | A coleção guarda um documento por login e não apaga os encerrados, de propósito (o `PRE-PRODUCTION.md` proíbe TTL nela). A lista e a checagem de "encerrar as outras" leem tudo a cada sessão nova. Para conta com muitos logins, cresce sem teto; hoje não pesa. Do `/review` da PR #39 |
| 🟢 **O link do plano para a spec morre a cada arquivamento** (ampliado em 2026-10-28, pós-PR #59) | `docs/features/organization-ownership-transfer/analyze/plan.md:3` · `docs/features/teams-organizations/analyze/plan.md:3` · `docs/features/plan-entitlements/analyze/plan.md:3` · `docs/features/pricing-page-catalog/analyze/plan.md:3` · `docs/features/linked-sign-in-methods/analyze/plan.md:3` · `docs/features/contact-support-channel/analyze/plan.md:3` · `docs/features/in-app-notifications/analyze/plan.md:3` e `review/review.md:6` · `docs/features/magic-link-sign-in/analyze/plan.md:3` | Os nove apontam para `../../../../specs/<id>.md`, e as oito specs foram movidas para `../spec.md` (a de `organization-ownership-transfer`, na auditoria pós-PR #59). A auditoria só escreve em `docs/features/` para arquivar spec e não corrige o plano. Os planos de `account-active-sessions` e `account-security-mfa` têm o mesmo link e vão quebrar quando a spec deles for arquivada. Correção de uma linha por plano, ou um passo novo na `spec-audit` §4.1 |
| 🟢 **Âncoras de documento deslocadas pelas PRs #37 a #39** (reduzido em 2026-10-07: a PR #41 corrigiu a do `PRE-PRODUCTION.md:414`; ampliado em 2026-10-14 com a do `RESEARCH-tanstack-vs-next.md:40`; em 2026-10-16, a PR #46 corrigiu as contagens do `SECURITY.md` e deslocou as do `skipValidation`, e esta auditoria mediu mais duas antigas; ampliado em 2026-10-19: a PR #48 acrescentou três ações ao enum de auditoria, e as âncoras do `INCIDENT-RESPONSE.md` e do `BACKUP.md` passaram a `audit.ts:2-16` e `:34-36`; reduzido em 2026-10-19, pós-PR #49: a frase do `ROPA.md` com as âncoras da web saiu, e a PR corrigiu as seis âncoras que ela mesma deslocou; reduzido em 2026-10-21, pós-PR #53: a PR corrigiu a âncora interna do `PRE-PRODUCTION.md:552` para `account-erasure.ts:99` e as duas do `SUBPROCESSORS.md:35`; reduzido em 2026-10-28, pós-PR #59: esta auditoria corrigiu as do `INCIDENT-RESPONSE.md:64` e do `BACKUP.md:89`, que a PR #59 tinha deslocado de novo, e a do `SUBPROCESSORS.md:35`; reduzido em 2026-11-23, pós-PR #65: a PR reescreveu a linha do Arcjet do `SUBPROCESSORS.md:40`, e as cinco âncoras novas batem com o código) | `docs/SUBPROCESSORS.md:33` (`user.repository.ts:42`; o `super` está em `:46`) · `docs/ROPA.md:69`, `:83` · `docs/AUTH-SSO.md:105` · `docs/RESEARCH-tanstack-vs-next.md:85` · `docs/RESEARCH-tanstack-vs-next.md:40` (`LanguageSwitcher.tsx:3`, hoje `:1`) | Valores corretos em [Contradições](#contradições-doc--código). Metade veio do paralelo: as PRs #38 e #39 partiram do mesmo `e791d3a`, e cada uma editou documentos sem ver o deslocamento que a outra causava no código. Correção de texto, P |

**Lacunas de teste e 🔒 herdados das entregas, com veredito desta auditoria:**

| lacuna | veredito 2026-10-04 | motivo |
|--------|---------------------|--------|
| `PlanGate`: skeleton em light, dark e 375 px | **continua aberta** | não remedido na segunda rodada do `/test` de `plan-entitlements`; o componente é o `FormSkeleton` já usado em outras telas |
| Evento real de recursos da Stripe e paginação de `listActiveEntitlementKeys` | **fora de escopo**, 🔒 | exige conta Stripe (pendência 23) |
| `useAccountSessionMutations` com o axios real no caminho de erro (404 e 409 pela UI) | **continua aberta** | o sucesso passou pelo navegador; o erro só no teste com `apiClient` mockado |
| Latência da leitura de sessão em produção | **continua aberta**, 🔒 | medida só no emulador; somada à pendência 27 |
| Leitor de tela na recusa do próprio admin | **continua aberta**, 🔒 | o `/test` da PR #37 mediu atributos e Tab, sem leitor de tela |

### 🆕 Achados da PR #40 (2026-10-07)

Vindos do plano (§13.3) e do `/test` (§6, O1 a O4) da tarefa `action-menu-keyboard-delete`, conferidos no código e
nas bibliotecas instaladas em 2026-10-07. Todos são anteriores ao diff ou ficaram fora do corte por decisão do plano;
nenhum bloqueou a entrega. O O1 ampliou o achado dos seed tokens do antd e o O4, o do `getDictionary()` do
servidor, nas linhas deles.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Espaço não ativa item do menu de ações**, só Enter | `rc-menu` 9.16.1, `es/MenuItem.js:139` (só `KeyCode.ENTER`) · `packages/design-system/components/ui/action-menu.tsx:98-153` (era `:98-145` até a PR #59) | Vale para "Editar", "Excluir" e os itens customizados, e desde a PR #59 também para "Tornar dono". **Reconfirmado em 2026-10-28** pelo `/review` da PR #59, que o achou de novo lendo o `rc-menu`; a PR corrigiu o Enter que reabria o diálogo, não o Espaço. Quem usa Espaço para ativar o item fica sem resposta. É da biblioteca. O plano deixou como achado (§11, pergunta 4): corrigir só no "Excluir" deixaria o menu inconsistente, e corrigir em todos os itens é outra tarefa, P no design system **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O menu é o `DropdownMenu` do Radix, que ativa item com Enter e Espaço (`action-menu.tsx:116-143`). |
| 🟢 **A confirmação de exclusão sai com `role="tooltip"` e não prende o foco** | `rc-tooltip` 6.4.0, `es/Popup.js:17` · `action-menu.tsx:71-96` | O leitor de tela anuncia uma dica, não um diálogo de confirmação destrutiva, e Tab sai do painel. O padrão para esse caso seria `alertdialog` com foco preso, o que exige trocar o `Popconfirm` por outro componente (decisão D3 do plano) **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** A confirmação é um `AlertDialog` (`role="alertdialog"`, foco preso), em `action-menu.tsx:150-185`. |
| 🟢 **Depois de excluir, a linha some e o foco cai no `body`** | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/` (lista de entidades) · `Table` do `@repo/design-system` | O "Sim" devolve o foco ao gatilho, mas a mutação tira a linha da tabela, e o gatilho some com ela. Quem navega por teclado recomeça do topo da página. O plano atribuiu à `Table`, não ao menu |
| 🟢 **Ao reabrir o menu, o foco cai no último item ativo** | `rc-menu` (guarda o `activeKey`) · `action-menu.tsx:98-99` (`autoFocus`) | Medido pelo `/test` da PR #40 nos ciclos 2 e 3 de cada combinação (O2). Como "Excluir" agora responde ao teclado, ele vira o primeiro item focado na reabertura; a confirmação ainda protege **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O Radix não guarda o item ativo entre aberturas (`action-menu.tsx:91-146`); falta medir no navegador. |
| 🟢 **Item de menu que não navega deixa o foco no `body`** | `rc-dropdown`, no fechamento do menu · `action-menu.tsx:117-124` (itens customizados) | Medido pelo `/test` da PR #40 no "Approve" do `playground`, pelo teclado e pelo mouse (O3), num caminho que o diff não tocou. Não medido em `main` antes da PR. Afeta todo fork que acrescentar item que só dispara ação **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O `onCloseAutoFocus` devolve o foco ao gatilho, menos no "Excluir", que abre a confirmação (`action-menu.tsx:108-113`). Nenhum teste cobre item customizado. |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-10-07 | motivo |
|--------|---------------------|--------|
| `aria-expanded` voltando a `false` por clique fora com o menu aberto | **continua aberta** | sem teste; o caminho é do `rc-dropdown` e não mudou |
| Anúncio do menu e da confirmação por leitor de tela | **fora de escopo** | não há instrumento no repo; o `/test` leu os atributos |

### 🆕 Achados da PR #41 (2026-10-07)

Vindos do `/review` ("Achados para o backlog") e do `/test` (O1 e O3) da tarefa `server-locale-from-url`,
conferidos no código em `0a49a3b`. Todos existiam antes do diff; nenhum bloqueou a entrega. O O2 do `/test` (o
`<html lang>` parado na troca suave de idioma) foi corrigido dentro da própria PR e está na lista de fechados.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **Arquivo inexistente de um segmento na app manda o anônimo para o login em vez do 404** (O1) | `apps/app/proxy.ts:229-231` (o caminho com extensão passa pelo proxy sem checar o idioma; era `:225-227` até a PR #71 e `:215-217` até a PR #65 e `:210-212` até a PR #57) · `apps/app/lib/server/authSession.ts:35` (era `:37` até a PR #64; `requireSession` redireciona para `/<segmento>/sign-in` com o segmento que veio na URL) · `apps/app/app/[locale]/` (sem `layout.tsx` que valide o segmento) | `/favicon-novo.png` responde 307 para `/favicon-novo.png/sign-in` e, depois de três redirecionamentos, cai em `/pt-br/sign-in?redirect=...` (medido pelo `/test` da PR #41 em build). O comentário de `isStaticAssetPath` (`apps/app/proxy.ts:136-142`, era `:132-138` até a PR #65) diz que esse ramo existe para não mandar visitante ao login. Com dois segmentos (`/x/y/nao-existe.txt`) o 404 sai certo. Correção provável, não testada: `notFound()` quando o segmento `[locale]` não está em `locales`. P |
| 🟢 **Redirecionamento sem fim com `NEXT_PUBLIC_DEFAULT_LOCALE` fora da lista** | `apps/app/proxy.ts:235`, `:245-248` (eram `:231` e `:241-244` até a PR #71, `:221` e `:231-234` até a PR #65, e `:216` e `:226-229` até a PR #57) · `apps/web/proxy.ts:109`, `:120` (eram `:113` e `:124` até a PR #71 e `:99` e `:110` até a PR #65) · `packages/internationalization/utils.ts:21-24` (`getDefaultLocale()` não valida) · `packages/next-config/keys.ts:27` (`z.string().optional()`) | Com `NEXT_PUBLIC_DEFAULT_LOCALE=pt-BR`, `/` vai para `/pt-BR/`, que não é idioma válido, e o proxy redireciona de novo sem fim. Erro de configuração do fork, não de quem usa o produto. O `getDictionary()` já cai em `pt-br` nesse caso (`resolveLocale`, `utils.ts:27-38`), então só o proxy fica preso. Correção provável: os proxies usarem `resolveLocale(getDefaultLocale())`, ou o schema da env aceitar só os três valores. P |
| 🟢 **`getDictionary` e `getTranslations` ficam expostas como Server Actions** (O3) | `packages/internationalization/server.ts:1` (`"use server"`) | O build registra as duas no manifesto de Server Actions, e qualquer `POST` com o id certo recebe o dicionário inteiro (o `/test` usou isso para medir o critério 3). O conteúdo é o texto público da UI, então o risco é baixo. Trocar a diretiva por `import "server-only"` muda o contrato do módulo e pede conferir os chamadores client. P |
| 🟢 **O `next start` da web registra `Cannot assign to read only property 'redirects'`** | `apps/web/next.config.ts:15` (provável: `nextConfig.redirects = redirects` grava no objeto `config` importado de `@repo/next-config`) | Visto pelo `/test` da PR #41 no log do build de produção, fora do diff. Causa e efeito **não investigados**: se a atribuição falha, o redirecionamento `/legal` → `/legal/privacy` de produção (`next.config.ts:7-13`) pode não existir. O primeiro passo é medir, em `next build && next start`, se `/legal` ainda redireciona para `/legal/privacy`. A auditoria não sobe app (`cycle-policy` §3.1). **Ampliado em 2026-10-14:** o `/test` da PR #45 viu a mesma mensagem ("Unexpected error occurred while checking config") ao subir a web em build, com a configuração padrão e com a extrema, e o servidor respondeu normalmente; o redirecionamento de `/legal` segue não medido. Nota de leitura: o `source` é `/legal` sem idioma, e `apps/web/app/[locale]/legal/` não tem `page.tsx` (só `privacy`, `terms` e `components`), então `/pt-br/legal` não é coberto por esse redirecionamento. **Visto de novo em 2026-10-15** pelo `/test` da PR #46, nos dois builds da web (com e sem `NEXT_PUBLIC_DOCS_URL`), com a página respondendo 200; o `/legal` segue não medido. Terceira aparição: pela §5.1 a próxima passa a ser medição, não registro |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-10-07 | motivo |
|--------|---------------------|--------|
| A ligação entre o header gravado pelo proxy e o `headers()` do Server Component, sem teste automatizado | **continua aberta**, comportamento medido | o `/test` mediu os itens 1 a 9 por `curl` e navegador em build de produção; um teste automatizado exigiria servidor de pé, que o plano recusou |
| Testes de proxy presos ao formato interno `x-middleware-request-*` do Next 16.0.0 | **continua aberta**, aceita | mesmo padrão dos testes de `x-app-path` que já estavam em `main`; um upgrade do Next quebra os dois juntos |
| Caso de `lang` no Playwright | **fora de escopo** | decisão do plano (pergunta 6) |

### 🆕 Achados da PR #42 (2026-10-07)

Vindos do plano (§13.4), do `/review` e do `/test` (O1 a O5) da tarefa `antd-theme-seed-colors`, conferidos no
código em `dbcac2a`. Todos existiam antes do diff ou ficaram fora dele por decisão do plano; nenhum bloqueou a
entrega. O O1 (`--destructive` a 4,38:1 no foco do "Excluir") e o O4 (seletor de tema em inglês) ampliaram achados
que já estavam abertos, nas linhas deles; o O4 fechou com eles na PR #43. O O3 (paginação do antd em inglês) também
fechou com a PR #43 e saiu desta tabela. O O5 não é defeito: o spinner que o plano queria medir é do `Button` do
design system, não do antd.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **O hash do `typecheck` no turbo ignora os pacotes internos** | `turbo.json:11-14` (`"dependsOn": []`) | O `/review` da PR #42 mediu com `pnpm turbo run typecheck --filter=app --dry=json`, com o diff do design-system no working tree: `dependencies: []`, 289 inputs, nenhum de `packages/design-system`, cache `HIT`. Uma mudança de tipo em `packages/*` pode sair verde em `pnpm turbo run lint typecheck test` no terminal e vermelha no CI, que não guarda cache do turbo. Quem roda `pnpm --filter <app> typecheck` não é afetado, e a auditoria roda com `--force`. Correção provável, não testada: `"dependsOn": ["^typecheck"]` ou o padrão de tarefa `transit` da documentação do turbo. P |
| 🟡 **O item selecionado do seletor de tamanho da paginação fica a 2,74:1 no claro** | `antd-app.tsx:133` (âncora remedida em 2026-10-13, pós-PR #43; era `:127`; o primário neutro deriva `colorPrimaryBg` e `controlItemBgActive` cinza médio) · `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx:205` (era `:195` até a PR #62; `showSizeChanger: true`, a única tabela do repo com ele) | Medido pelo `/test` da PR #42 em build: texto `#0a0a0a` sobre `#575757` no claro (2,74:1) e `#fafafa` sobre `#595959` no escuro (6,71:1). Antes da PR, com o primário em `#404040`, o claro media cerca de 1,9:1, então melhorou sem chegar a 4,5:1. Afeta só o admin, na `/admin/users`. P no design system **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O seletor do antd saiu; o `Table` usa um `NativeSelect` (`table.tsx:336-354`), cujo contraste não foi medido. |
| 🟢 **`useAlert` escolhe o tema do toast pelo `resolvedTheme` sem `forcedTheme`** | `packages/design-system/hooks/useAlert.ts:12`, `:22` | Mesmo padrão que o `/review` da PR #42 corrigiu no provider do antd: no `next-themes` 0.4.6, o `resolvedTheme` ignora o tema forçado. Uma página com `forcedTheme` mostraria o toast no tema salvo pelo usuário. Nenhum app passa `forcedTheme` hoje. P **Reconferido em 2026-11-27: mudou na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O `useAlert` só chama o `toast` do Sonner, mas o `Toaster` repete o padrão: `resolvedTheme` em `packages/design-system/components/ui/sonner.tsx:15`, `:37`. Fundo e texto vêm de variáveis CSS, o que reduz o efeito. Segue 🟢 aberto, agora no `Toaster`. **Fechado em `main` pela PR #79 (2026-11-28):** `forcedTheme ?? resolvedTheme` (`sonner.tsx:16-17`). |
| 🟢 **Os aliases `controlOutline`, `colorErrorOutline` e `colorWarningOutline` do antd saem sem sentido** | `antd-app.tsx:57` (`colorBgContainer` em `var(...)`; âncora remedida em 2026-10-13, era `:51`) · `antd/theme/util/alias.js` (`getAlphaColor` sobre o fundo) | O antd calcula esses aliases misturando cor com o `colorBgContainer`, que é variável CSS. Pintam o foco de `Input` e `Select` do antd; no repo, só o seletor de tamanho da paginação os usa. Registrado pelo plano (§13.4), não medido no navegador **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O antd saiu do repositório. |
| 🟢 **`--success` do escuro fica a 3,69:1 sobre o fundo** | `packages/design-system/styles/globals.css:66` | Calculado no plano da PR #42 (`colorSuccess` `#007a55`, 5,36:1 no claro). Abaixo de 4,5:1 para texto, acima de 3:1 para componente. Nenhum app usa o token como cor de texto hoje (`git grep` por `text-success`: 0), então o defeito é latente **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** Calculado pelos tokens novos (`globals.css:87`): 8,83:1 sobre o fundo escuro. |
| 🟢 **O comentário das regras `.ant-table` no `globals.css` ficou impreciso** | `packages/design-system/styles/globals.css:291-294` | Diz que o hover da linha fica escuro "sem um ConfigProvider sincronizado com o next-themes". Desde a PR #42 o provider segue o tema; as regras continuam necessárias porque o fundo vem de `colorFillSecondary` em `var(...)`, mas o motivo escrito mudou. Correção de texto, P **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O `globals.css` não tem mais nenhuma regra `.ant-*`. |
| 🟢 **A confirmação de exclusão do `ActionsMenu` começa em x = −15 a 390 px** (O2) | `packages/design-system/components/ui/action-menu.tsx:94` (`placement="bottom"`) | Medido pelo `/test` da PR #42: a margem interna esquerda do painel fica fora da tela; o texto começa em x = 18 e os botões cabem, então nada fica ilegível. O `HEAD` anterior não foi medido em mobile. A PR #40 trocou o `placement` para `bottom` justamente para o painel não sair da tela; resta o recuo **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** A confirmação virou um `AlertDialog` centralizado, sem `placement` (`action-menu.tsx:158-164`). |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-10-07 | motivo |
|--------|---------------------|--------|
| Indicador de carregamento da `Table` do antd | **fora de escopo** | nenhum fluxo passa `loading` à `Table`; o token `colorPrimary` cobre o caso se um fork passar. **Reconferido em 2026-11-27: mudou na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O `Table` é próprio, mostra esqueleto quando recebe `loading` sem linhas e um aviso com `role="status"` (`table.tsx:184`, `:327-331`), e a lista da auditoria já passa `loading` (`AuditListClient.tsx:154`). **Fechado em 2026-11-28:** os seis chamadores passam `loading` |

### 🆕 Achados da PR #43 (2026-10-09)

Vindos dos planos, do handoff, dos `/review` e dos `/test` das tarefas `account-deletion-dialog-focus` e
`ui-strings-and-password-focus`, conferidos no código em `7fb2fe9`. Todos existiam antes do diff ou ficaram fora do
corte por decisão do plano; nenhum bloqueou a entrega. O menu mobile da web sem nome, que o plano da segunda listou
na §13.3, já tinha linha neste arquivo e não conta como novo. O `HookFormInputPassword` que perdia o foco no envio fechou
com a PR #45 e está na lista de fechados daquela rodada.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **`CommandDialog` com título e descrição padrão em inglês** | `packages/design-system/components/ui/command.tsx:31-32` (`"Command Palette"`, `"Search for a command to run..."`) | Lidos pelo leitor de tela quando o diálogo abre. Sem consumidor no repo hoje; o fork que adotar o componente herda o inglês. Fora do corte da PR #43 por isso. P, no molde dos oito componentes da PR |
| 🟢 **`DialogFooter` com `showCloseButton` põe um `<button>` dentro de outro** | `packages/design-system/components/ui/dialog.tsx:117-121` (`DialogPrimitive.Close` sem `asChild` em volta do `Button`) | HTML inválido e erro de hidratação no primeiro consumidor. Sem consumidor hoje (`git grep showCloseButton -- apps`: 0). Medido nesta auditoria: o caso `componentCopy.test.tsx` "nomeia os dois botões de fechar do Dialog" imprime `In HTML, <button> cannot be a descendant of <button>` no stderr do `@repo/design-system`. Defeito do shadcn, anterior à PR #43. P |
| 🟢 **Clique no overlay de um `AlertDialog` manda o foco para o `body`** | `@radix-ui/react-focus-scope` 1.1.16, `dist/index.mjs:49-50` (ignora `focusout` com `relatedTarget` nulo) · todo `AlertDialog` do repo | O diálogo não fecha, mas o foco sai dele; o Tab seguinte volta. Medido pelo `/test` de `account-deletion-dialog-focus` e anterior à mudança. É da biblioteca; fica registrado para quem auditar acessibilidade |
| 🟢 **O diálogo de troca de e-mail devolve o foco à senha também quando o erro é do e-mail** | `<account>/AccountEmailChangeDialog.tsx:92-93` (era `:91-92` até a PR #62 e `:111-112` até a PR #48) | Em `USERS_AUTH_EMAIL_ALREADY_IN_USE`, o campo errado é o novo e-mail, e o foco vai para a senha. O `onError` não lê o código porque o `FormattedError` não o expõe (pergunta P2 do plano, opção (a) adotada). Mudar exige expor `code` no `FormattedError` |

**Lacunas de teste e 🔒 herdados das entregas, com veredito desta auditoria:**

| lacuna | veredito 2026-10-13 | motivo |
|--------|---------------------|--------|
| Limpeza do diálogo de exclusão depois de uma exclusão bem-sucedida | **fora de escopo** | no sucesso a sessão termina e o app vai para o login; o diálogo não reabre |
| Anúncio do diálogo por leitor de tela | **continua aberta**, 🔒 | não há instrumento no repo |
| T1 sem o `SidebarRail` no celular | **continua aberta**, risco baixo | no celular a barra vira `Sheet`; o rótulo é o mesmo do caso de desktop |
| T6 com um código de recusa só | **continua aberta**, aceitável | o `onError` não lê o código, então outro código percorre a mesma linha |
| Recusa `ACCOUNT_CURRENT_PASSWORD_INVALID` e sucesso no diálogo de e-mail | **continua aberta**, 🔒 | exige a Resend (pendência 13) |
| Diálogo de preferências de cookies | **continua aberta**, 🔒 | o consentimento só aparece com um ID do Google Analytics; o rótulo "Fechar" do `Dialog` está no Vitest |
| `Pagination` do design system no navegador | **fora de escopo** | o componente não tem consumidor; o texto está no `componentCopy.test.tsx` |
| Seletores de idioma e de tema da web a 390 px | **fora de escopo** | o cabeçalho esconde os dois nessa largura; o botão do menu mobile ganhou nome na PR #45 |

### 🆕 Achados da PR #44 (2026-10-14)

Vindos do plano (§13.3), do `/review` e do `/test` (§"Achados para o backlog") da tarefa `date-input-locale`,
conferidos no código em `fa7041b`. Todos existiam antes do diff; nenhum bloqueou a entrega. O estouro do header da
web em es a 1280 px ampliou o achado do header deslogado. Fecharam com a PR #45, e estão na lista de fechados desta
rodada: o calendário que abria no mês atual, a hidratação da `/contact`, o `initialFocus` e o caso preso a outubro.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O `Calendar` grava `data-day` com `toLocaleDateString()` do navegador** | `packages/design-system/components/ui/calendar.tsx:229` | O atributo segue o idioma e o formato do navegador, não o da página. Invisível hoje: nenhum teste nem CSS do repo o lê (`git grep data-day` fora do componente: 0). Vira defeito se alguém passar a depender dele. Do plano da PR #44 (§13.3). P |
| 🟢 **Clicar no botão de enviar tira o foco do botão, e no login ele fica no `body` depois da recusa** (novo, 2026-10-14, 3ª passada, do plano de `form-field-focus-and-names`) | `packages/design-system/components/ui/button.tsx:72` (`loading` liga `disabled`) | O botão focado fica `disabled` durante o pedido, e o navegador tira o foco dele. Nos dois diálogos de conta, o `onError` devolve o foco à senha; no login, não. Lido no código; **não medido** no navegador para o clique (o `/test` mediu o Enter no campo, que passou a manter o foco). Resolver pede `aria-disabled` no lugar de `disabled` no `Button`, que muda a semântica de todo botão do repositório. Os outros seis `HookForm*` que ainda ligam `disabled` no envio (`hookformTextarea.tsx:58`, `hookformSelect.tsx:90`, `hookformSwitch.tsx:65`, `hookformDateInput.tsx:54`, `hookformImageUpload.tsx:57`, `hookformRadioGroup.tsx:57`) não enviam o formulário com Enter, então só perderiam o foco por este caminho |
| 🟢 **O asterisco de obrigatório do `Label` do design system entra no nome acessível, e a cor dele não existe** (novo, 2026-10-14, 3ª passada) | `packages/design-system/components/ui/label.tsx:27` (`<span className="text-error-500">*</span>`, sem `aria-hidden`) | Um campo `required` que usa este `Label` (`DateInput`, `TextareaInput`, `RadioGroupInput`, `ImageUploadInput`) teria o nome "Gênero *". O `FormLabel` dos `HookFormInput*` já esconde o asterisco com `aria-hidden` (`hookformInputPassword.tsx:66-72`). `git grep error-500` em `apps` e `packages`, fora do `label.tsx`: 0, então a classe não gera cor e o asterisco sai na cor do rótulo. Latente: nenhum consumidor passa `required` a esses quatro componentes hoje. Do plano de `form-field-focus-and-names` (§1.3). P |
| 🟢 **O `RadioGroupInput` recebe `required` e não repassa ao Radix** (novo, 2026-10-14, 3ª passada) | `packages/design-system/components/ui/radio-group-input.tsx` (`required` só vai ao `Label`) | O grupo não publica `aria-required`. Repassar ao Radix marca também os `input` ocultos com `required`, o que liga a validação nativa do navegador dentro do `<form>`, por isso o plano deixou de fora. Latente: nenhum grupo de rádio do repositório é obrigatório. P |
| 🟢 **O `useSubmitEnterGuard` depende de o React Query entregar o estado por `setTimeout(0)`** (novo, 2026-10-14, 3ª passada; risco, não defeito) | `packages/design-system/components/form/hookform/useSubmitEnterGuard.ts` | O hook barra o Enter enquanto o `isSubmitting` está ligado e por um `setTimeout(0)` depois, até o botão do formulário receber o `isPending` da mutação. A janela fecha porque o React Query notifica o estado nesse mesmo tempo. Um fork que troque o scheduler do React Query (`notifyManager.setScheduler`) ou dispare a mutação de outro jeito reabre a janela, e dois Enter a 2 a 5 ms voltam a mandar dois pedidos, como o `/test` mediu antes da correção. Os testes `hookformEnterResubmit.test.tsx` e `signInEnterResubmit.test.tsx` cobrem o comportamento atual. Registrado para quem mexer no React Query |
| 🟢 **Os alertas de erro mostram "(Código do erro: <uuid>)" também em recusa esperada** (novo, 2026-10-14, 3ª passada) | `packages/shared/utils/helpers/handleClientError.ts:4-11` (anexa o `requestId` a toda resposta da API) · `formattedError.ts:112-121` | Visto pelo `/test` de `form-field-focus-and-names` nos diálogos de conta: "A senha atual está incorreta. (Código do erro: …)". O código existe para a pessoa citá-lo ao suporte (PR #15, `observability-logging`), e o `panelErrorRequestId.test.tsx:115` o exige num 404. Escolher quais recusas escondem o código (só 4xx de validação? todo 4xx?) é decisão de copy e de suporte, não técnica. Fica como achado até essa decisão |
| 🟢 **Salvar as preferências em `/es` leva para `/pt-br`, porque o formulário começa com o idioma da conta** (novo, 2026-10-14, 3ª passada) | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm.tsx:66` (era `:65` até a PR #62; o campo começa com `account.preferences.locale`) · `:89-99` (grava o cookie e navega para o idioma salvo) | Medido pelo `/test` com a conta do seed, que guarda português: quem lê a tela em espanhol e salva o tema volta para o português. É o comportamento previsto da preferência de idioma, mas surpreende quem chegou pela URL. Se o campo deve começar com o idioma da URL é decisão de produto; fica como achado |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-10-14 | motivo |
|--------|---------------------|--------|
| Troca de idioma pela navegação do App Router sem teste automatizado | **continua aberta**, comportamento medido | o jsdom não reproduz a troca de rota; o `/test` mediu pt-br → en → es → pt-br com um marcador em `window`. Mesma lacuna da PR #43 |
| Precedência do `placeholder` do chamador no navegador | **continua aberta**, aceitável | os textos da trilha são iguais ao padrão, então a tela não distingue; o caso `:124` cobre |
| `DateInput` sob personificação | **fora de escopo** | o diff não mexeu no `disabled`; `entityFormsReadOnly.test.tsx` cobre |
| `locale={undefined}` explícito do chamador volta o `Calendar` ao `enUS` | **fora de escopo** | registrado pelo `/review` para quem ler a API (`calendar.tsx:200-202`); nenhum consumidor faz isso |

### 🆕 Achados da PR #45 (2026-10-14)

Vindos do `/test` ("Achados fora do diff" e "Menu ao navegar") e da rodada 2 do `/review` da tarefa
`web-header-reflow-and-menu-name`, conferidos no código em `eb47e80`. Eram três; o link de documentação que não
aparecia e o menu que ficava aberto fecharam com a PR #46 e estão na lista de fechados daquela rodada (versão em `dd31a95`). Sobra o que restou
do estouro do header depois da correção. O erro de `redirects` no `next start` da web, que o mesmo `/test` viu de
novo, ampliou a linha que já existia, em [Achados da PR #41](#-achados-da-pr-41-2026-10-07).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Com marca de 30 caracteres, o header da web ainda rola de lado a 1024 px** | `apps/web/app/[locale]/components/header/index.tsx:236` (grupo da direita com `w-full`) · `:39` (grade da barra a partir de `lg`; `:45`, a partir de `xl`) · `:231-233` (nome da marca), âncoras remedidas em 2026-10-16 depois da PR #46 | Medido pelo `/test` da PR #45 com `NEXT_PUBLIC_APP_NAME` de 30 caracteres: +34 px em es visitante, +26 em es logado, +11 em en logado e +4 em pt-br logado; a 1280 e 1440 px, sem rolagem. A grade antiga dava +49 e 1304 no mesmo caso, então a PR melhorou sem zerar. Causa provável, por leitura do `/review`: o `w-full` zera a contribuição mínima do grupo da direita na trilha `1fr`, e a coluna do meio nunca encolhe. Correção candidata, não medida: `lg:w-auto` ou `lg:min-w-max` no grupo e `lg:truncate` no nome, com a marca podendo sair do centro, que é decisão de produto. Desde a PR #46, com o link de documentação ligado a barra cheia só aparece a partir de 1280 px, então a 1024 px o caso só vale sem o link; a marca longa não foi medida de novo |

**Lacunas de teste e 🔒 herdados das entregas, com veredito desta auditoria:**

| lacuna | veredito 2026-10-14 | motivo |
|--------|---------------------|--------|
| Layout e rolagem do header sem teste automatizado | **continua aberta**, comportamento medido | o jsdom não calcula layout (decisão D6 do plano); o `/test` da PR #45 mediu 36 combinações em build, e o da PR #46, 48 com o link de documentação e as mesmas 36 sem ele |
| Evento de toque real no botão do menu | **continua aberta** | o `agent-browser` gera só mouse; o botão usa `onClick`, que o toque também dispara |
| Lista nativa do `<select>` do seletor de ano no tema escuro | **continua aberta**, 🔒 | o navegador headless não desenha a lista nativa (`/test` de `date-input-navigation`) |
| Sonda de novembro do `dateInputLocale.test.tsx` contra o código antigo | **fora de escopo** | o código antigo saiu de `main`; o caso passa hoje porque o calendário abre no mês do valor |

### 🆕 Achados da PR #46 (2026-10-16)

Vindos dos planos, dos `/review` e dos `/test` das tarefas `web-docs-link-and-mobile-menu` e
`api-auth-webhook-error-codes`, conferidos no código em `c8577b7`. Todos ficaram fora do corte por decisão
registrada ou existiam antes do diff; nenhum bloqueou a entrega.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **O design system declara `radix-ui: latest`** | `packages/design-system/package.json:25` | Medido pelo `/review` da tarefa da web: qualquer `pnpm install` que precise resolver de novo (bastou acrescentar três devDependencies na web) sobe o `radix-ui` de 1.6.7 para 1.8.1 no lockfile, com cerca de 1.380 linhas de diff sem relação com a tarefa. A PR #46 evitou isso editando o lockfile à mão, conferido com `--frozen-lockfile`. A próxima tarefa que instalar algo traz a atualização junto, sem ninguém ter pedido. P: fixar a versão que o lockfile tem hoje **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`tooling-gates-hardening`](../../docs/features/tooling-gates-hardening/STATE.md):** `packages/design-system/package.json:24` com `^1.8.1`; `--frozen-lockfile` passa. |
| 🟢 **Sem `FIREBASE_WEB_API_KEY` fora do emulador, as rotas que conferem senha respondem como se a senha estivesse errada** (ampliado em 2026-10-19, pós-PR #51) | `apps/api/(shared)/lib/firebase-identity-toolkit.ts:40-51` (lança `IdentityToolkitError` quando a chave falta) · `auth/sign-in/route.ts:32-44` · `account/password/route.ts:44` · `auth/sign-in/google/route.ts:34-46` (as três desceram com a PR #64) | O erro de configuração cai no mesmo mapeamento da credencial recusada e vira `400 AUTH_INVALID_CREDENTIALS` no login pela API (antes da PR #46 era 500), e o código equivalente nas rotas de conta. Quem configura o fork vê "senha incorreta" e não a chave faltando. Registrado pelo plano e pelo `/review` da tarefa da API. **Ampliado:** desde a PR #51 a rota do Google também responde assim (antes era 401 com a mensagem do provedor), e `authSignInGoogleToolkit.test.ts:62` fixa esse comportamento como contrato, sem citar a variável na resposta. Separar a falta de chave pede um código novo e decisão sobre o que a resposta pública pode dizer |
| 🟢 **O menu mobile da web não fecha com Escape nem com clique fora, não tem `aria-controls`, e o foco cai no `body` ao seguir um link** | `apps/web/app/[locale]/components/header/index.tsx:305-372` (o menu) · `:332`, `:359` (os links do painel) | D6 do plano, fora do corte. O `/test` mediu o foco: seguir "Início" estando na home deixa quem usa teclado sem foco visível, porque o link sai do DOM com o painel e a rota não muda. Nas outras rotas, é o comportamento comum do App Router. P, no mesmo arquivo **Reconferido em 2026-11-27: mudou na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** Escape fecha o menu (`header/index.tsx:81-93`) e o botão tem `aria-controls` (`:231`). Seguem abertos o clique fora e o foco no `body` depois de seguir um link (`:262`). **Fechado em `main` pela PR #79 (2026-11-28):** o toque fora fecha o menu (`header/index.tsx:114-125`) e seguir um link leva o foco ao `main` ou ao botão do menu (`:88-99`). |
| 🟢 **A 390 px, o painel do menu mobile deixa duas faixas da página à mostra** | `header/index.tsx:324` (`container absolute top-20 right-0 w-full`) | Medido pelo `/test` da PR #46: o painel vai de x = 16 a x = 359 numa janela de 375 px úteis, e o texto da página aparece nas faixas laterais de 16 px com o menu aberto. A classe não mudou no diff. P **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O painel usa `inset-x-0` (`header/index.tsx:247`); falta medir a 390 px. |
| 🟢 **`NEXT_PUBLIC_DOCS_URL` preenchida em dois `.env.example` que não a leem** | `apps/app/.env.example:74` · `apps/api/.env.example:87` (era `:86` até a PR #47) | D5 do plano da tarefa da web. Só a web lê a variável (`apps/web/env.ts:23`, era `:24` até a PR #65), e o `docs/SETUP.md:72` já diz isso. Quem copia o exemplo da app ou da API acha que a variável faz algo ali. Correção de texto, P |
| 🟢 **Header e footer da web decidem "link externo" de jeitos diferentes** | `apps/web/app/[locale]/components/footer.tsx:84-92`, `:109-121` (`includes("http")`) · `header/index.tsx:52` (`startsWith("http")`) | Para os valores reais (`/<locale>/...` e a URL da documentação) o resultado é o mesmo. Um caminho interno com "http" no meio abriria em aba nova só no footer. Registrado pelo `/review`; o footer não estava no diff **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** Os dois usam `startsWith("http")` (`footer.tsx:12-14`, `header/index.tsx:41`); o helper ficou duplicado. |

O `/test` da tarefa da web também mediu, com a barra de rolagem clássica, `scrollWidth` 376 contra `clientWidth` 375
em `/<locale>/pricing` a 390 px, sem elemento passando da borda por mais de 0,5 px: arredondamento de subpixel, sem
linha própria. O da API viu o `console.error` com stack ao verificar o token de uma conta apagada
(`packages/auth/server.ts:194`), já contado entre os `console` crus de `observability-logging`.

**Lacunas de teste e 🔒 herdados das entregas, com veredito desta auditoria:**

| lacuna | veredito 2026-10-16 | motivo |
|--------|---------------------|--------|
| Largura e layout do header sem teste automatizado | **continua aberta**, por desenho | medido no navegador (48, 36 e 24 combinações); o `apps/web/CLAUDE.md` reserva layout ao `agent-browser` |
| `headerMobileMenu.test.tsx` só em pt-br | **fora de escopo** | no navegador, o fechamento foi medido nos três idiomas |
| `IdentityToolkitError` de chave ausente sem teste | **reduzida** em 2026-10-19, pós-PR #51 | a rota do Google ganhou o caso (`authSignInGoogleToolkit.test.ts:62`); o `/auth/sign-in` e as rotas de conta seguem sem. Ver o achado acima |
| `429` do Arcjet no `/auth/sign-in` | **continua aberta**, 🔒 | exige `ARCJET_KEY` válida; somado à pendência 24 |

### 🆕 Achados do inventário da descoberta (2026-10-16)

Vindos do inventário da descoberta de 2026-10-16, lidos no código de `c8577b7` (pós-PR #46) e **não medidos**: a
rodada não subiu app nem rodou teste. Três tinham spec que os resolve (o da aba Segurança fechou com a PR #48, o do formulário
de contato com a PR #49, e os dois saíram da tabela); dos outros cinco, tarefa direta, o do arquivamento pelo admin
fechou com a PR #50, o da rota do Google, com a PR #51, e o da tela de erro global da app em inglês, com a PR #54, e os
três saíram também. Na
auditoria do mesmo dia, as âncoras dos oito foram conferidas (todas batem), o mecanismo do 500 do
`/auth/sign-in/google` foi medido, e o arquivamento pelo admin ganhou o fato da confirmação da tela. Os três que
restam na tabela seguem só lidos: medir exigiria subir app.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **O login da landing não tem link de "esqueci a senha"** (**reduzido** em 2026-10-21, pós-PR #55) | `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx` (nenhum link para a recuperação) · a app tem o fluxo em `apps/app/app/[locale]/(unauthenticated)/forgot-password/` e `reset-password/`; a landing não tem rota de recuperação | Quem esqueceu a senha e chegou pela landing precisa saber que a recuperação mora na app. A linha nasceu maior: o login não levava a lugar nenhum depois de entrar e o cadastro não pedia o e-mail de verificação. As duas partes fecharam com a PR #55 (`web-auth-forms`, na lista de fechados). Não bloqueou [`pricing-page-catalog`](../../docs/features/pricing-page-catalog/spec.md): pela D4, o CTA de preços leva ao cadastro da app. Foi também o motivo de [`magic-link-sign-in`](../../docs/features/magic-link-sign-in/spec.md), entregue pela PR #56, deixar a landing fora do corte. P **Reconferido em 2026-11-27: fechado em `main` pela PR #78** (`sign-in-form-client.tsx:38-39`, `:169`). O link só aparece com `NEXT_PUBLIC_APP_URL`. |
| 🟢 **O `playground` de componentes aparece no menu lateral do usuário final** | `apps/app/app/[locale]/(authenticated)/(common)/routes.tsx:24-30` (era `:27-33` até a PR #62, que reescreveu o menu e manteve o item) | É vitrine de quem desenvolve; num fork em produção, o usuário vê uma página de componentes de exemplo. Esconder fora do desenvolvimento, ou tirar do menu, é decisão rápida |
| 🟢 **Os menus laterais não levam às homes** | `(common)/routes.tsx:23-81` (sem item "Início"; era `:26-82` até a PR #62) · `admin/routes.tsx:18-33` (só usuários e auditoria, sem `/admin`) | A home do usuário e o painel do admin, entregues por `dashboard-home` e `admin-analytics-dashboard`, só se alcançam pelo breadcrumb ou pelo logo |

### 🆕 Achados da PR #47 (2026-10-16)

Vindos do plano (Riscos e "Achados para o backlog"), do `/review` (rodada 1) e do `/test` da spec
`pricing-page-catalog`, conferidos no código em `dd31a95`. Todos existiam antes do diff ou ficaram fora do corte por
decisão registrada; nenhum bloqueou a entrega.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **`postAuthRedirectTarget` decodifica o destino duas vezes** | `packages/auth/redirect.ts:27` (`decodeURIComponent` sobre um valor que o `searchParams.get` já decodificou) | Valores de query com `%26`, `%3D` ou `%25` perdem a codificação ao passar pelo guard, e um `%` malformado faz o destino cair no fallback. Os `priceId` da Stripe (`price_` e alfanuméricos) não são afetados. Do plano da PR #47; o `/test` o deixou fora de escopo. P |
| 🟢 **A sessão expirada leva ao login só com o caminho, sem a query** | `packages/auth/provider.tsx:87-97` (era `:80-90` até a PR #56; `expiredSessionOrigin` usa `window.location.pathname` quando não há `redirect`) | Quem estava numa listagem filtrada ou na aba de cobrança com `?plan=` volta para a página sem os filtros depois de entrar de novo. Fora do caminho do CTA de preços. Do plano da PR #47. P. Encostava em `provider.tsx`, que `linked-sign-in-methods` declarava no `contends_on`; a PR #48 não tocou o arquivo, e nenhuma spec da fila o declara mais |
| 🟢 **O guard de redirect é testado fora do próprio pacote** | `apps/app/__tests__/postAuthRedirectTarget.test.ts` testa `packages/auth/redirect.ts` | `pnpm --filter @repo/auth test` não exercita o guard que acabou de ganhar a checagem contra open redirect; só a suíte da `apps/app` pega uma regressão nele. Mover o arquivo para `packages/auth/__tests__/` resolve. Do `/review` da PR #47 (D8). P |
| 🟢 **As seções da home da web colam na borda lateral no celular** (ampliado em 2026-10-19, pós-PR #49) | `apps/web/app/[locale]/(home)/components/` (`hero.tsx`, `features.tsx`, `stats.tsx`, `cases-client.tsx`, `testimonials-client.tsx`, `faq.tsx` e `cta.tsx`, com `container mx-auto` sem padding) · `apps/web/app/[locale]/contact/components/contact-form-client.tsx:144` | Medido pelo `/test` da PR #47: sete containers começam em x = 0 a 375 px. A correção na raiz seria um padding no `container`, mas o header e o footer já compensam por fora e teriam de mudar junto; a `/pricing` resolveu com o recuo no wrapper (`px-4 md:px-2`). Do `/review` da PR #47. P a M. **Ampliado em 2026-10-19:** o `/test` da PR #49 mediu o cartão do formulário de contato encostado nas bordas a 375 px, sem rolagem horizontal; a página usa o mesmo `container mx-auto` sem padding **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** As seções usam o container com `px-4 sm:px-6` de `apps/web/shared/lib/layout.ts`; não sobrou `container` sem padding em `apps/web/app`. |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-10-16 | motivo |
|--------|---------------------|--------|
| Proxy da app testado com `URL`, não com o `NextURL` do Next | **continua aberta** | a relativização do `Location` ganhou asserção (`proxy.test.ts`), e a resposta real foi medida em `next dev` e `next start`; o tipo `NextURL` segue fora do teste |
| Cache do catálogo por instância em serverless | **continua aberta**, 🔒 | critério 23 do `/test`; exige deploy com mais de uma instância |
| Catálogo, chamadas e checkout contra uma conta Stripe real | **fora de escopo**, 🔒 | pendência 23 |
| Layout da `/pricing` sem teste automatizado | **continua aberta**, por desenho | o `apps/web/CLAUDE.md` reserva layout ao `agent-browser`; o `/test` mediu o recuo em 375, 768 e 1280 px, claro e escuro |

### 🆕 Achados da PR #48 (2026-10-19)

Vindos do plano (Riscos), do handoff, do `/review` e do `/test` da spec `linked-sign-in-methods`, e da execução de
merge do CI, conferidos no código em `44b2b04`. Os quatro primeiros ficaram fora do corte por decisão registrada;
nenhum bloqueou a entrega. O do desvínculo da senha que deixava a conta sem e-mail fechou com a PR #51 e está na lista
de fechados.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Dois desvínculos simultâneos podem tirar o último método** | `account/sign-in-methods/[id]/route.ts:72` (era `:44` até a PR #51; a regra lê o `UserRecord` do início da requisição) | Numa conta com dois métodos, dois `DELETE` concorrentes, um por provedor, passam os dois pela checagem. Na mesma aba o painel impede (`AccountSignInMethodsPanel.tsx:52-53`, era `:53-54` até a PR #62); exige duas abas ou chamada direta, e só prejudica o próprio titular. O Admin SDK não oferece pré-condição no `updateUser`. Do plano e do `/review` |
| 🟢 **A prova de login recente não tolera diferença de relógio** | `apps/api/(shared)/lib/recent-google-sign-in.ts:28-29` (`ageSeconds >= 0`) | O `auth_time` vem do Firebase; um servidor com o relógio alguns segundos atrás recusaria uma prova válida com `ACCOUNT_REAUTH_INVALID`. O teste `recentGoogleSignIn.test.ts:105` fixa a recusa de `auth_time` no futuro de propósito. A janela de 300 s também não se mede no emulador, que renova o `auth_time` ao renovar o token (medido pelo `/test`) |
| 🟢 **O evento de vínculo pode faltar ou se repetir** | `account/sign-in-methods/linked/route.ts:37-56` · `useSignInMethodMutations.tsx:42-57` | O vínculo acontece no navegador e a API só grava o evento depois. Se a chamada de registro falhar, o vínculo existe e a trilha não o mostra; repetir a chamada, ou chamá-la direto com o provedor já vinculado, grava o evento outra vez. O ruído fica na trilha da própria conta. Do plano e do `/review` |
| 🟢 **`test:emulator` não sobe o emulador de Auth, e dois fluxos dependem de comportamento do Auth medido à mão** (ampliado em 2026-10-19, pós-PR #51) | `apps/api/scripts/emulator-tests.mjs` e o guard da suíte (só Firestore e Storage) · `accountSignInMethodsRoute.test.ts` (Admin SDK mockado) | **Ampliado:** a PR #51 deixou de fora de novo (§1.5 do plano de `password-unlink-email-restore`), e o `/test` dela mediu à mão no emulador de Auth as premissas da nova tentativa; o `/test` do contrato do Google mediu o `USER_DISABLED` também à mão. A rota de desvínculo supõe que o Firebase apaga o e-mail ao tirar a senha e que devolver o e-mail revoga os tokens; a confirmação da troca de e-mail (PR #33) supõe o comportamento do código de ação. As duas medições foram feitas à mão no emulador e não ficaram no repositório; uma mudança de comportamento do Firebase passa pela suíte sem ninguém ver. Incluir o Auth muda o runner, o guard e o job do CI. M. Amplia a lacuna de `account-email-change`. **Ampliado em 2026-10-22:** a PR #56 deixou o Auth de fora de novo (D11 do plano), e o `/analyze` e o `/test` mediram à mão a conclusão do link, o código não gasto pelo e-mail errado e as contas inelegíveis; o emulador diverge da produção num ponto (mantém a senha da conta não confirmada), e só a documentação sustenta o comportamento real |
| 🟢 **O CI usa `ubuntu-latest` durante a migração do rótulo para o Ubuntu 26** | `.github/workflows/ci.yml:21`, `:57`, `:99`, `:120`, `:146`, `:204` (eram quatro jobs até a PR #65, que acrescentou `secrets` e `audit`) | A execução de merge da PR #48 trouxe a anotação do GitHub: o rótulo passa a migrar para o Ubuntu 26 a partir de 2026-10-19 (<https://github.com/actions/runner-images/issues/14748>). Aquela execução ainda rodou em `ubuntu-24.04` (versão 20261012). Os jobs `verify` e `e2e` instalam JDK 21 e navegador do Playwright, que dependem da imagem; uma falha que apareça só depois da troca de imagem vai parecer culpa da PR da vez. P: fixar `ubuntu-24.04` ou acompanhar a próxima execução. Reconferido em 2026-11-23, pós-PR #65: a PR pinou as Actions por SHA e manteve o rótulo nos seis jobs **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`tooling-gates-hardening`](../../docs/features/tooling-gates-hardening/STATE.md):** os seis jobs fixam `ubuntu-26.04` (`.github/workflows/ci.yml:21`, `:57`, `:99`, …), a imagem que o rótulo já resolvia nas 38 execuções lidas pelo plano, não a `ubuntu-24.04` sugerida aqui. A imagem só se prova na primeira execução da PR (🔒 no `/test`). |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-10-19 | motivo |
|--------|---------------------|--------|
| Popup real do Google, "User account linking" do projeto e `auth/unauthorized-domain` | **fora de escopo**, 🔒 | exigem projeto Firebase real; somados à pendência 17 |
| Falha da devolução do e-mail pelo produto | **continua aberta**, 🔒 | não se reproduz sem injetar falha no Admin SDK. O achado fechou com a PR #51 (nova tentativa, revogação e log); a sequência no navegador depois do `500` ficou 🔒 também no `/test` dela |
| `auth_time` acima de 300 s | **continua aberta** | o emulador renova o `auth_time`; a recusa de 301 s está só em `recentGoogleSignIn.test.ts` |
| As três ações novas do SDK sem teste no `@repo/sdk` | **continua aberta**, risco baixo | `@repo/sdk` segue com 10 testes; as ações são exercitadas pelos testes da `apps/app` com o `apiClient` mockado |

### 🆕 Achados da PR #49 (2026-10-19)

Vindos do plano ("Achados adjacentes"), do `/review` (rodadas 1 e 2) e do `/test` da spec `contact-support-channel`,
conferidos no código em `4eeb07b`. Todos existiam antes do diff ou ficaram fora do corte por decisão registrada;
nenhum bloqueou a entrega. O das rotas públicas que liam o corpo inteiro fechou com a PR #51 e está na lista de
fechados. O cartão encostado na borda a 375 px ampliou a linha das seções da home, em
[Achados da PR #47](#-achados-da-pr-47-2026-10-16); o CTA do hero, que o `/test` mediu de novo, já tinha linha em
[Achados da entrega `e2e-testing`](#-achados-da-entrega-e2e-testing).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **A `apps/web` ainda declara `RESEND_*` e depende de `@repo/email`, sem enviar nada** | `apps/web/env.ts:1` (importa `@repo/email/keys`) · `apps/web/.env.example:2-3` · `apps/web/package.json:19` | Desde a PR #49 o envio do contato passa pela API, e o único uso do pacote na web é o `env.ts`. Quem configura o fork põe a chave da Resend num projeto que não a usa, como o achado A3 registra para a Stripe. **Reduzido em 2026-11-23, pós-PR #65:** o `docs/FORKING.md` §7.1 (`:316-317`) passou a mandar `RESEND_TOKEN` e `RESEND_FROM` só para a `api`; o código e o `.env.example` da web seguem iguais. P, só configuração da web **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`tooling-gates-hardening`](../../docs/features/tooling-gates-hardening/STATE.md):** `apps/web/env.ts` e `apps/web/package.json` sem `@repo/email`, `.env.example` sem `RESEND_*`; o build da web passa com `RESEND_*` malformado. A `apps/app` tem o mesmo padrão (achado novo). |
| 🟢 **A página de contato mostra "Next Boilerplate" fixo no título e promete resposta em 24 horas** | `translations/apps/web/pages/contact/contact.ts:4`, `:49`, `:94` (`meta.title`, que também é o `<h1>`, `contact-form-client.tsx:153-155`, era `:149-151` até a PR #73) · `:11`, `:56`, `:101` (o benefício) | O título não lê a marca de `getBrand()`, e a resposta em 24 horas é um compromisso que o core não cumpre sozinho. Copy, P. Do plano da PR #49 **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** Título e benefício reescritos nos 3 idiomas (`translations/apps/web/pages/contact/contact.ts:4`, `:11-13`). |
| 🟢 **O `Textarea` do design system cresce sem limite de altura** | `packages/design-system/components/ui/textarea.tsx:11` (`field-sizing-content` sem `max-h`) | Medido pelo `/test` da PR #49: com 5000 caracteres, a caixa de mensagem chega a 2798 px e empurra o botão de enviar para fora da tela. Vale para todo `HookFormTextarea` e `TextareaInput`. P no design system |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-10-19 | motivo |
|--------|---------------------|--------|
| Entrega real pela Resend | **fora de escopo**, 🔒 | exige domínio verificado; somada à pendência 13 |
| `429` real em `/contact` com `ARCJET_KEY` | **continua aberta**, 🔒 | somada à pendência 24; a lista e o `429` estão em `corsOrigin.test.ts` |
| Confirmação de envio vista no navegador | **continua aberta**, 🔒 | depende de envio aceito, que exige Resend; o bloco usa as mesmas classes do aviso de indisponível, cujo contraste foi medido |
| E-mail preenchido com `SESSION_COOKIE_DOMAIN` num domínio real | **continua aberta**, 🔒 | somada à pendência 10; medido só em `localhost` |
| Trava do envio duplo sem passada de navegador | **continua aberta**, risco baixo | entrou na rodada 2 do `/review`, depois do `/test`; `contactFormPrefill.test.tsx` falha com a guarda antiga, e a suíte E2E não passa pela `/contact` |
| Texto de `EMAIL_SEND_FAILED` ("o e-mail") no formulário de mensagem | **fora de escopo** | decisão do plano (pergunta 3); um código próprio custa três linhas de tradução se a copy incomodar |

### 🆕 Achados da tarefa `admin-archive-access-revocation` (2026-10-19)

Vindos do `/review` e do `/test` da tarefa direta que fecha o arquivamento pelo admin sem tirar o acesso, conferidos
no working tree sobre `4eeb07b` e de novo em `main` (`4b0be90`) na auditoria pós-PR #50, que acrescentou a última
linha. Nenhum bloqueou a entrega. O do `USER_DISABLED` no `/auth/sign-in` saiu para a lista de fechados como "não
procede". O contrato de erro do `/auth/sign-in/google` com conta
desativada ampliou a linha da rota, que fechou com a PR #51 e está na lista de fechados.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **Conta arquivada antes da correção entra em laço de redirecionamento se a desativação no primeiro contato falhar sempre** | `apps/api/(shared)/lib/user-merge.ts:62-68` (a falha do `revokeAccountAccess` só vai para o log; era `:60-66` até a PR #52) · `apps/app/proxy.ts:270-285` (sessão válida numa rota pública volta para a home; era `:266-281` até a PR #71 e `:256-271` até a PR #65) · `apps/app/lib/server/authSession.ts:32-37` (o 401 do `/auth/me` manda para o login; era `:34-39` até a PR #64) | Com a conta ainda habilitada no Auth, o proxy aceita o cookie, o layout recebe 401 e manda para `/sign-in`, e o proxy devolve para a home. Falha transitória se resolve na volta seguinte, que tenta desativar de novo; a persistente (o Admin SDK recusando o `updateUser`) prende a pessoa até o navegador cortar os redirecionamentos. Antes da tarefa esse caminho criava um perfil novo e não tinha laço. Saída provável: a app limpar o cookie quando o `/auth/me` responder 401 com sessão válida, o que fecha também o laço equivalente para qualquer outra falha do `/auth/me`. Não medido; o `/test` não tem como forçar a recusa persistente. P a M, `apps/app` |
| 🟢 **A primeira entrada por e-mail e senha de uma conta arquivada antes da correção volta ao formulário sem mensagem** | `packages/auth/provider.tsx:353-359` (era `:346-352` até a PR #56; `onAuthSuccess` grava o cookie e navega antes de o perfil ser consultado) · `apps/api/(shared)/lib/user-merge.ts:62-68` (a conta é desativada no `/auth/me` do layout) · `apps/app/lib/server/authSession.ts:32-37` | Medido pelo `/test`: a pessoa volta ao login sem aviso, porque o redirecionamento do servidor descarta o toast. A segunda tentativa mostra "Esta conta foi desativada.". Acontece uma vez por conta arquivada antes da correção, e é o comportamento que o plano da tarefa previu. P se alguém quiser a mensagem já na primeira vez |
| 🟢 **`actionMenu.test.tsx` "closes the open menu on Escape and returns focus to the trigger" falhou uma vez sob carga** | `packages/design-system/__tests__/actionMenu.test.tsx:447` (era `:419` até a PR #59) | No `pnpm test` da raiz, durante o `/test` desta tarefa, o caso levou 3711 ms e falhou com dois `next dev`, o Chrome do `agent-browser` e o build da app disputando a máquina. Passou nas três execuções seguintes do `/test`, na da auditoria pós-PR #50 (346 ms, com o arquivo inteiro em 14,3 s sob load 15,8), na da auditoria pós-PR #51, na da auditoria pós-PR #52 (arquivo inteiro em 21,8 s, sob load 24), nas das pós-PR #53, #54, #55 e #56 (o arquivo inteiro em 39,8 s, sob load perto de 33) na pós-PR #57 (load perto de 11), na pós-PR #58 e na pós-PR #59: 1 falha em 14. **Ampliado em 2026-11-19, pós-PR #63:** com a máquina sob load de 48 a 66, o arquivo reprovou nas duas primeiras execuções da auditoria, com dois casos de teclado por vez estourando os 20 s ("moves focus to the cancel button once the confirmation opens" nas duas; "closes on Escape and returns focus to the trigger" e "opens the confirmation when Enter is pressed on the delete item", uma vez cada), e passou na execução sequencial com load 25. Acumulado: 3 execuções com falha em 17. **Ampliado em 2026-11-23, pós-PR #64:** com load de 30 a 55, o arquivo reprovou nas três execuções da suíte (3, 1 e 1 caso; entre eles dois que ainda não tinham caído, "uses the custom delete labels from the keyboard path" e "keeps the confirm button loading until an async onDelete resolves", e este mesmo "closes the open menu on Escape", por um `waitFor` vencido aos 2,7 s) e passou isolado, 20/20. Acumulado: 6 execuções com falha em 21. O `/test` da PR #62 também viu 4 falhas no pacote sob load de 31 a 39, sem guardar os nomes. É o terceiro caso de teste instável registrado, de causa provavelmente diferente do `useListAuditEvents` (tempo, não teardown); não apareceu no CI. Ver [Detector de teste instável no CI](#lacunas-avaliadas-e-não-especificadas). P |
| 🟢 **`getMergedUserFromIdToken` não tem chamador** (novo, auditoria pós-PR #50) | `apps/api/(shared)/lib/user-merge.ts:33-49` (era `:31-47` até a PR #52; `git grep getMergedUserFromIdToken` fora de testes acha só a definição; o teste é `userMergeArchivedProfile.test.ts:180-190`) | O plano da PR #50 já registrava que a função não tinha chamador (§1.1) e mesmo assim a corrigiu e cobriu com teste, para os dois caminhos seguirem a mesma regra. É código morto mantido em par com `getMergedUserByUid`, com teste próprio que custa manutenção sem proteger caminho de produção. Apagar a função e o caso de teste, P, `apps/api` **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`auth-session-hygiene`](../../docs/features/auth-session-hygiene/STATE.md):** `git grep getMergedUserFromIdToken -- apps packages` sai vazio. |

### 🆕 Achados da PR #51 (2026-10-19)

Vindos dos `/review` e dos `/test` das tarefas `google-sign-in-error-contract`, `password-unlink-email-restore` e
`request-body-size-limit`, conferidos no código em `9b37e02`. Eram três: o primeiro, a conexão aberta depois do `413`,
foi aberto pela própria PR e fechou com a PR #53 (lista de fechados); os outros dois existiam antes do diff. O quarto registro pedido, o `console.error` de
`revokeUserSessions` (`packages/auth/server.ts:340`, era `:334` até a PR #64), já é um dos sete de `packages/auth/server.ts` que
[`observability-logging`](../../docs/features/observability-logging/spec.md) lista, e não ganhou linha própria. O `AUTH_INVALID_CREDENTIALS` com
a copy "E-mail ou senha incorretos." num fluxo do Google também não: é a pergunta P1 do plano, adotada com o custo
declarado, e pela tela o caminho quase não é alcançável.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **13 arquivos de teste da `api` usam dublê de `Request` sem `body`, e esses testes nunca passam pelo teto** | ex.: `apps/api/__tests__/accountRoute.test.ts:85-97` · `parse-request-json.ts:60-63` (sem stream, o helper delega ao `req.json()`; era `:55-58` até a PR #53) | Em produção não muda nada: um `Request` real com corpo sempre tem `body`. Mas um teste de rota desses arquivos não consegue provar o `413`, e o ramo `req.json()` do helper existe só por causa deles (desvio 1 do handoff, para não quebrar 95 testes). Migrar os dublês para `new Request(...)` quando alguém tocar o arquivo. Do `/review` de `request-body-size-limit`; a contagem é dele, não refeita nesta auditoria |
| 🟢 **A criação de usuário pelo admin aceita `email` sem limite de tamanho** | `apps/api/(shared)/validation/user-admin.schema.ts:8` (`z.string().email()`, sem `.max()`) | Os outros schemas usam `EMAIL_MAX = 320` (`auth.schema.ts:11`). O teto de 100 KiB do corpo limita o estrago, e a rota exige admin. Correção de uma linha. Do `/review` de `request-body-size-limit` |

**Lacunas de teste e 🔒 herdados das entregas, com veredito desta auditoria:**

| lacuna | veredito 2026-10-19 | motivo |
|--------|---------------------|--------|
| Tetos da plataforma (Vercel acima de 4,5 MB, truncamento do Next em 10 MiB) | **fora de escopo**, 🔒 | CA12 do `/test`; comportamento da plataforma, que o diff não muda |
| Revogação que falha dentro do desvínculo da senha | **continua aberta**, 🔒 | `revokeUserSessions` engole o erro (`packages/auth/server.ts:336-342`, era `:334`), então a rota nunca o vê; o `/test` leu o código. Reconferido em 2026-11-23: a PR #64 trocou a variante só nas rotas do corte e deixou esta (`account/sign-in-methods/[id]/route.ts:122`); ver o achado novo da PR #64 |
| Sequência no navegador depois do `500` do desvínculo | **continua aberta**, 🔒 | exige injetar falha no Admin SDK; o efeito esperado (sair da conta pelo `401` seguinte) está no §1.3 do plano |
| Comportamento do Auth medido à mão (apagar o e-mail ao tirar a senha, `USER_DISABLED` no `signInWithIdp`) | **continua aberta** | é o achado do `test:emulator` sem o Auth, em [Achados da PR #48](#-achados-da-pr-48-2026-10-19), ampliado nesta rodada |

### 🆕 Achados da PR #52 (2026-10-20)

Vindos do `/review` e do `/test` da spec `in-app-notifications`, conferidos no código em `3a118c6`. Eram sete; o id com
`%2F` nas rotas `[id]` (que existia antes do diff) e os três do sino (a lista com 60 s de `staleTime`, o popover na borda
e o badge depois de uma falha) fecharam com a PR #53 e estão na lista de fechados. Os três que sobram nasceram com o diff
e ficaram fora por decisão registrada. Nenhum bloqueou a entrega. O `/test` viu
uma vez dois avisos de hidratação por id do Radix no `/pt-br/playground` e não reproduziu em seis carregamentos seguintes;
sem repro, não virou linha.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **`markRead` pode achar o documento apagado e responder 500** | `apps/api/(shared)/repositories/notification.repository.ts:63-67` (`update`, que lança `NOT_FOUND`) · `notifications/[id]/read/route.ts:24-30` | Entre o `findById` da rota e a escrita, a TTL ou o expurgo podem apagar o documento. A janela é de milissegundos. Do `/review` |
| 🟢 **Dois eventos diferentes e concorrentes da Stripe podem gerar dois avisos de tipos diferentes** | `apps/api/app/(routes)/webhooks/payments/route.ts:94`, `:108-110` (o estado anterior vem de fora da transação de `applySubscriptionState`) | A reentrega do mesmo evento não duplica (o `event.id` está no id do documento); dois eventos distintos para o mesmo perfil, ao mesmo tempo, podem. Aceito no plano (§4.8). Do `/review` |
| 🟢 **Com `99+`, o badge cobre quase todo o ícone do sino** | `NotificationsBell.tsx:52-60` (era `:50-57` até a PR #53) | 31 px de badge sobre um botão de 36 px. Medido pelo `/test` com 105 não lidas. P |

**Lacunas de teste e 🔒 herdados da entrega, com veredito desta auditoria:**

| lacuna | veredito 2026-10-20 | motivo |
|--------|---------------------|--------|
| Índices publicados e TTL só existem no projeto real | **continua aberta**, 🔒 | os índices foram medidos nesta rodada (não publicados no projeto de referência); a TTL não tem leitura pelas ferramentas da auditoria. Pendências 1 e 28 |
| Corrida entre dois eventos diferentes da Stripe | **continua aberta**, aceita | virou o achado acima |
| Evento real da Stripe | **fora de escopo**, 🔒 | pendência 23 |
| As quatro ações novas do SDK sem teste no `@repo/sdk` | **continua aberta**, risco baixo | `@repo/sdk` tem 14 testes desde a PR #57, nenhum para estas; as ações são exercitadas pelos testes da `apps/app` com o `apiClient` mockado. A PR #56 somou mais duas (ver a lacuna em [Achados da PR #56](#-achados-da-pr-56-2026-10-22)) |

### 🆕 Achados da PR #53 (2026-10-20): `api-edge-413-close-and-route-id`

Vindos do `/review` e do `/test` da tarefa `api-edge-413-close-and-route-id`, conferidos na branch (`6048311`) e de novo
em `main` (`d19e6fd`) nesta auditoria: `packages/auth/keys.ts` e `file.schema.ts` não mudaram. Nenhum foi aberto pelo
diff: os dois existiam antes dele. O terceiro
registro, o gate do `CORS_ORIGIN`, ampliou a linha que já existia em
[Segurança](#segurança-seguem-abertos-confirmados-no-código).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Com o conjunto parcial da conta de serviço em `""`, o `keys()` de `@repo/auth` lança uma mensagem que não ajuda** | `packages/auth/keys.ts:49-50` (e-mail e chave lidos sem `\|\| undefined`, ao contrário de `:54-61`) · checagem em `:65-70` | O `/review` da PR #53 abriu como 🟡, supondo que o `.env.example` derrubasse o build; o `/test` mediu com um teste descartável e derrubou: com os três `FIREBASE_ADMIN_*` vazios, `keys()` não lança. Só lança com o projeto preenchido e o e-mail ou a chave vazios, e aí a mensagem é "Invalid email address", enquanto o mesmo conjunto com as variáveis ausentes recebe "is required when any other FIREBASE_ADMIN_* variable is set". Trocar por `\|\| undefined` só melhora a mensagem. P |
| 🟢 **O `413` do `/files` sai sem `connection: close`** | `apps/api/(shared)/validation/file.schema.ts:60`, `:108-109` (recusa pelo `content-length` declarado) · `:125` (âncoras deslocadas uma linha pela PR #57) | Consistência com o `parseRequestJson` da PR #53. O `/test` não mediu defeito: 20 envios de 5 MiB com `content-length` deixaram 0 conexões abertas aos 2 s, porque o `curl` fecha sozinho, e em `chunked` a rota lê o corpo inteiro pelo `formData()` antes de recusar, então não sobra corpo preso no socket. Fica como nota para quem mexer no arquivo |

**Lacunas de teste e 🔒 herdados da PR #53, com veredito desta auditoria:**

| lacuna | veredito 2026-10-20 | motivo |
|--------|---------------------|--------|
| Sem teste de rota para id inválido em `entities/[id]` e `users/[id]` (D6 do plano) | **continua aberta**, por decisão do plano | as suítes de rota mockam o repositório; a guarda tem 8 casos em `baseRepository.test.ts` e o comportamento por HTTP foi medido pelo `/test` |
| Sem teste de emulador para a guarda (D7 do plano) | **continua aberta**, por decisão do plano | a guarda age antes de qualquer chamada ao Firestore, e o espião em `fakeDb.collection` já prova isso |
| `413` com `connection: close` na Vercel | **fora de escopo**, 🔒 | exige deploy; o comportamento foi medido em `next start` |

### 🆕 Achados da tarefa `notifications-bell-freshness` (PR #53)

Vindos do `/review` (cinco 🟢 aceitos sem correção) e do `/test` da tarefa, conferidos no código de `main` (`d19e6fd`).
Nenhum é defeito de produção nem bloqueou a entrega. Dois dos cinco 🟢 do `/review` viraram lacuna de teste, abaixo
(o `LIST_STALE_MS` copiado e a releitura extra depois de uma falha, que o `/test` mediu e fechou como custo aceito).
Os três registros de ambiente do `/test` (o glob do `network route` que não casa, a página headless que se declara
oculta e a porta 3000 ocupada) mudam como o próximo `/test` repete os fluxos e ficam no relatório da feature.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **A marca de "lista velha" depende de todo escritor devolvê-la, e o `fetchNextPage` tem uma corrida** | `apps/app/shared/hooks/useListNotifications.ts:15-19` (a regra, só no JSDoc) · `:60-67` (o wrapper lê a marca antes do `await`) · `useNotificationActions.ts:57-69` (`writeList`) | No React Query 5.90.20 toda escrita bem-sucedida na lista apaga a marca de invalidada. Hoje todos os escritores passam por `writeList` ou pelo wrapper; uma mutação nova que use `setQueryData` direto (apagar notificação, por exemplo) perde a marca sem aviso. E se a contagem mudar enquanto uma página está em voo, a marca posta durante o pedido some e o wrapper não a recoloca: a reabertura dentro de 60 s mostra a lista sem a novidade, o comportamento de antes da tarefa. A janela é a de um `GET /notifications` com o popover aberto. Aceito no `/review`, não medido. P se alguém quiser fechar (o `/review` descreve o caminho) |
| 🟢 **Com a contagem em erro, "marcar todas" fica desabilitado se as páginas carregadas estiverem todas lidas** | `apps/app/shared/components/notifications/NotificationsList.tsx:46` (`canMarkAll = unreadCount > 0 \|\| hasUnreadLoaded`) · `:134` | Desde a PR #53 a contagem em erro vale 0, então o botão depende só do que está carregado, mesmo com não lidas além da página. Antes, o número velho habilitava o botão. Volta quando a contagem responde. Lido pelo `/review`; o `/test` não montou o arranjo (as páginas carregadas tinham não lidas). Observação, sem correção proposta |
| 🟢 **A 375 px com scrollbar clássica, o popover do sino avança 3 px sobre a barra** | `apps/app/shared/components/notifications/NotificationsBell.tsx:65` (largura `min(24rem, calc(100vw - 1.5rem))`) · `:66` (`collisionPadding` de 12) | Medido pelo `/test`: com a barra de rolagem clássica de 15 px, o popover fica a 12 px da janela e a −3 px do `clientWidth`; com a barra sobreposta (celular real, iPhone 15 emulado), 12 px dos dois lados. Sem rolagem horizontal. O `100vw` conta a largura da barra. Era o R1 do plano. Cosmético, só em desktop estreito |

**Lacunas de teste e 🔒 herdados da tarefa, com veredito desta auditoria:**

| lacuna | veredito 2026-10-21 | motivo |
|--------|---------------------|--------|
| `LIST_STALE_MS` do teste copia o `staleTime` de 60 s do `QueryProvider.tsx:6`, que não é exportado | **continua aberta** | se o `staleTime` global mudar, o caso "reabrir sem contagem nova não relê" segue passando com o valor antigo (`useNotifications.test.tsx:62-63`). Fechar exige exportar a constante de produção |
| Corrida entre o `queryFn` da contagem e uma mutação (R4 do plano) | **continua aberta**, não medida | janela de milissegundos |
| Contagem travada em 100 não marca a lista (R2 do plano) | **fora de escopo** | aceita no plano: acima do teto, o servidor e o cache concordam em 100 |

### 🆕 Achados da PR #54 (2026-10-21)

Vindos do plano (§1.4 e §1.5), do `/review` e do `/test` de `leftover-ui-strings`, registrados pela passada incremental
da tarde, e do `/test` de `web-global-error`, conferidos no código de `main` (`af763bb`) nesta auditoria. Nenhum foi aberto
pelo diff: os quatro existiam antes dele. O registro do `global-error` inerte da web fechou com a PR e está na lista de
fechados; a linha da `apps/web` sem `not-found` e `error` foi reduzida. **Pós-PR #55:** três dos quatro fecharam (as telas de
erro sem estilo nem tema, o cartão colado na borda e a falta de `noValidate`) e saíram desta tabela para a lista de
fechados. Sobra o `start` sem porta.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O `start` da `web` e da `api` não fixa a porta, e as duas sobem na 3000 da `app`** (novo, 2026-10-21, pós-PR #54) | `apps/web/package.json:7` e `apps/api/package.json:9` (`"start": "next start"`) · o `dev` fixa as portas (`apps/web/package.json:5`, `-p 3001`; `apps/api/package.json:5`, `-p 3002`) | **Medido** pelo `/test` de `web-global-error`: `pnpm --filter web start` subiu na porta 3000, e o repro do `review/review.md` e do plano dizia 3001. Quem segue a receita de build de produção ao pé da letra põe a web no lugar da `app`, e o `/test` contornou com `pnpm exec next start -p 3001`. A `api` tem o mesmo script, lido no código. Não afeta a Vercel, que define a porta. **Reescrito em 2026-10-21 (terceira passada da noite):** a correção que esta linha propunha, `-p` no `start` como no `dev`, quebraria quem hospeda fora da Vercel. No CLI do Next 16, a opção é `-p, --port` com `.default(3000).env('PORT')` (`node_modules/next/dist/bin/next:108`, lido nesta passada), e pelo commander o valor passado na linha de comando vence a variável. Com `-p 3001` fixo, uma plataforma que injeta `PORT` (o Cloud Run, por exemplo) ficaria com o processo na porta errada. A correção precisa respeitar `PORT` quando ela existe e só cair em 3001 e 3002 sem ela. P, com essa decisão de forma **Reconferido em 2026-11-27: fechado em `main` pela PR #78** (`apps/web/package.json:7`, `apps/api/package.json:9`). |

**Lacunas de teste herdadas da PR #54, com veredito desta auditoria:**

| lacuna | veredito 2026-10-21 | motivo |
|--------|---------------------|--------|
| O T3 da app não clica no botão para conferir o `reset()` | **continua aberta**, P | o `/test` de `web-global-error` clicou no botão da web (o mesmo componente com outra chave) e viu o `reset()` refazer a árvore; o da app viu o handler ligado. Teste só para isso não se paga |
| O `reset()` não pede de novo ao servidor | **fora de escopo** | é o comportamento do Next: se a causa sumir no servidor, a pessoa precisa recarregar. Registrado no relatório de `web-global-error` |

### 🆕 Achados da tarefa `web-auth-forms` (PR #55)

Vindos do `/review` (os três 🟢) e da seção "Achados adjacentes" do `/test` de `web-auth-forms`, registrados pela passada
incremental da noite e conferidos no código do working tree. Nenhum foi aberto pelo diff: os quatro existiam antes dele,
e o do `signInStartedHereRef` tem o mesmo resultado visível que o código de `main`. A copy do cadastro foi medida pelo
`/test` só na landing; a passada conferiu por leitura que a `apps/app` tem as mesmas chaves e o mesmo texto. Antes de
registrar, a passada procurou cada um neste arquivo (`AuthProvider`, `noAccount`, `Regístrate`, `mockRestore`,
`signInStartedHere`): nenhum estava registrado.

**Pós-PR #74 (2026-11-24):** O `signInStartedHereRef` que não voltava a `false` fechou com a PR #74, e a linha dos dois `AuthProvider` foi reduzida à duplicação de `POST` que sobra. Ver [Achados da PR #74](#-achados-da-pr-74-2026-11-24).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O login faz mais de um `POST /api/auth/session`: três na app, dois na landing e no link por e-mail** (reduzido em 2026-11-24, pós-PR #74; era "A web monta dois `AuthProvider` aninhados…") | `packages/auth/provider.tsx:377-393` (`onAuthSuccess`, que grava a sessão) · o observador do token no mesmo provider · na app, também o `useSignedInRedirect` (`apps/app/shared/hooks/useSignedInRedirect.ts:35-70`) | **Reduzido:** a PR #74 tirou o `AuthProvider` interno do layout da landing (`apps/web/app/[locale]/layout.tsx:39`, só o `DesignSystemProvider`), e o `/test` da tarefa mediu 1 `custom-token` e 1 `refresh` por carga, onde antes eram 2 e 4, e um toast só. Segue a duplicação de outra causa, que a linha já previa em 2026-10-22: o `onAuthSuccess` e o observador gravam a sessão cada um, e na app o hook de redirecionamento soma um terceiro (medido pelo `/test` de `app-auth-refused-session-reload-loop`). Sem efeito visível; custa chamadas. P a M **Contagem corrigida em 2026-11-28:** eram dois na app desde a PR #74, não três. **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`auth-session-hygiene`](../../docs/features/auth-session-hygiene/STATE.md):** uma gravação por ID token (`packages/auth/provider.tsx:173`, `:199-207`); o `/test` mediu 1 `POST` por login, menos o Google da app, que segue em 2 (achado novo). |
| 🟢 **`consoleErrorSpy.mockRestore()` só roda quando as asserções passam** | `apps/web/__tests__/signUpFormApi.test.tsx:189` (o `spyOn`) e `:204` (o `mockRestore`, depois do `expect` de `:203`) | Se o `expect` falhar, o espião fica ligado para os testes seguintes do arquivo. Só afeta a suíte depois de um teste já vermelho. O arquivo entrou em `main` pela PR #55 sem a correção; o `/review` registrou e não corrigiu. P (um `afterEach` ou `try/finally`) |

**Lacunas de teste herdadas de `web-auth-forms`:** os vereditos estão na versão deste arquivo em `df381f4`, seção
"Executada no working tree, sem commit (`web-auth-forms`)"; o resumo, na seção "Entregas desta rodada (PR #55)" da versão em
`9c793c6`.

### 🆕 Achados da tarefa `global-error-theme` (PR #55)

Vindos do `/review` e do `/test` de `global-error-theme`, registrados pela terceira passada incremental da noite e
conferidos no código do working tree. Nenhum foi aberto pelo diff. O quadro claro é efeito da correção, mas o estado
anterior era pior (a tela inteira sem tema). Antes de registrar, a passada procurou cada um neste arquivo (`quadro claro`,
`apps/api/app/global-error`, `Oops`, `algo deu errado`): nenhum estava registrado. O `console.error` da mesma tela da API
já aparece em [`observability-logging`](../../docs/features/observability-logging/spec.md) (`:151`) e não ganhou linha aqui. O R4 do plano (cookie
`x-theme` sem `localStorage.theme`) ficou sem linha, com o motivo na versão deste arquivo em `df381f4`, seção "Executada no working tree, sem commit
(`global-error-theme`)". As duas tarefas entraram em `main` pela PR #55; as âncoras das linhas abaixo foram relidas em
`df381f4` e não mudaram.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Na tela de erro global, com tema escuro, aparecem 1 ou 2 quadros claros antes do escuro** | `apps/app/app/global-error.tsx:30` e `apps/web/app/global-error.tsx:30` (o `ThemeProvider` aplica a classe `dark` num efeito, depois do primeiro commit) · `docs/features/global-error-theme/test/report.md`, seção 6 | **Medido** pelo `/test`, com um script que grava, a cada `requestAnimationFrame`, a classe do `<html>` e o fundo do `<body>`, em 5 recargas por estado. No escuro pelo sistema, o quadro claro apareceu em 5 de 5 recargas nas duas apps; com a escolha salva escura, em 4 de 5 na app e 5 de 5 na web. A classe `dark` chegou entre 10 e 32 ms. O CSS já estava carregado, e o estado final estava certo em todas. Observação, não defeito: a tela só aparece quando o root layout quebra. A hipótese do relatório para eliminar o quadro, aplicar a classe no `<html>` durante o render com a mesma regra do `next-themes`, não foi testada. P |
| 🟢 **A tela de erro global da `apps/api` tem o texto fixo em pt-br** | `apps/api/app/global-error.tsx:19` (`lang="pt-BR"`), `:21` ("Oops, algo deu errado") e `:22` ("Tentar novamente"), sem passar pelo dicionário · `apps/api/app/layout.tsx:7-11`, o root layout de quatro linhas que ela substitui · nenhuma `page.tsx` em `apps/api/app` | Contraria a regra de ouro 2 na letra. Na prática, a API não tem página, e a tela só aparece se aquele layout quebrar, então ninguém a vê. Registrado pelo `/review` de `global-error-theme`, fora do diff. P: ou passar pelo dicionário, ou apagar a tela, se o build da API provar que ela é dispensável. Valor quase nulo |

### 🆕 Achados da PR #55 (2026-10-21)

Vindos do `/review` de `app-sign-up-copy` (o componente) e das lacunas do plano da mesma tarefa (a chave do header),
conferidos no código de `main` (`df381f4`) nesta auditoria. Nenhum foi aberto pelo diff. Antes de registrar, a auditoria
procurou cada um neste arquivo (`components/sign-in`, `header.noAccount`, `header/index.ts`): nenhum estava registrado.

**Pós-PR #74 (2026-11-24):** O componente `@repo/auth/components/sign-in` morto fechou com a PR #74 (fatia 3 de `delivery-security-review`).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **A chave `components.header.noAccount` não tem consumidor, e em es falta o "¿"** | `packages/internationalization/translations/components/header/index.ts:15`, `:33`, `:51` ("No tienes una cuenta? ") · `git grep "header.noAccount"` em `apps/` e `packages/`: 0 | Chave órfã com a mesma copy que a PR #55 corrigiu no login. Quem a reaproveitar herda o erro em es. Ficou fora de `app-sign-up-copy` por decisão do plano (D6). P: apagar a chave nos três idiomas, junto da linha acima |

### 🆕 Achados da PR #56 (2026-10-22)

Vindos do `/review` (os 🟢 e a decisão em aberto 1), das "Observações" e das lacunas do `/test` de
`magic-link-sign-in`, e da medição desta auditoria, conferidos no código de `main` (`9c793c6`). Nenhum bloqueou a
entrega. Antes de registrar, a auditoria procurou cada um neste arquivo (`Could not establish`, `User disabled`,
`noValidate`, `AuthCard`, `FullScreenLoader`, `redirect=`, `SECURITY.md:17`, `session-refresh/spec.md`,
`localStorage`): só o `noValidate` aparecia, na linha da landing já fechada. O balão nativo e o cartão sem margem
existem também no "Esqueci minha senha" da app, então são anteriores à feature; o loader e o `?redirect=` nasceram com
ela.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **O `docs/SECURITY.md` não acompanhou a PR #56** (reduzido em 2026-10-23, pós-PR #57, e em 2026-11-23, pós-PR #64) | `docs/SECURITY.md:7` (métodos de login sem o link) | **Reduzido de novo:** a PR #64 reescreveu a seção do rate limit (`:161-188`), e a rota de disponibilidade do link fica fora pela regra geral, todo `GET` fora da lista estrita (`:169`; o comentário em `apps/api/proxy.ts:44-45`, era `:34-36`). Seguem de fora o login por link entre os métodos de entrada e a regra de quem recebe o link. A PR #57 já tinha corrigido as contagens. P, só documento |
| 🟢 **Na conclusão do link, o texto "Entrando…" fica cerca de 280 px abaixo do spinner** | `apps/app/shared/components/ui/FullScreenLoader.tsx:13` (`min-h-[60vh]`) · `EmailLinkCompletion.tsx:168-193` | Medido pelo `/test`: a 375×812 o texto e o link de volta cabem na dobra, mas ficam longe do indicador. Cosmético. P **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O `FullScreenLoader` saiu; o texto fica logo abaixo do spinner (`AuthPending.tsx:12-19`). |
| 🟢 **O link não leva o `?redirect=` da tela de login** | decisão D8 do plano · `EmailLinkRequestForm.tsx` e `emailLinkSignIn.ts` (o e-mail guarda só o código) | Quem chegou ao login por um deep link e escolheu o link por e-mail cai no destino padrão, não na página que pedia. O plano chamou de "melhoria pequena e isolada para depois": levar o destino sanitizado por `postAuthRedirectTarget`. P |
| 🟢 **O e-mail do pedido fica no `localStorage`, e o inventário de armazenamento do navegador só lista cookies** | `apps/app/shared/lib/emailLinkSignIn.ts:1`, `:7-13` (grava), `:24-30` (apaga só depois do sucesso) · `docs/PRE-PRODUCTION.md:495-504` e a seção "Cookies que usamos" | O endereço fica no navegador até o link ser usado, e a chave não aparece em nenhum inventário (o `bp:panel-state` do painel também não, `docs/AUTH-PANEL.md:78`). A gravação serve ao pedido que a pessoa fez; se o inventário deve cobrir armazenamento local é decisão de quem escreve a política de cada fork. Registro, P de texto |
| 🟢 **Âncora interna morta na spec arquivada de `session-refresh`** | `docs/features/session-refresh/spec.md:20` (`#entrega-—-o-que-foi-conferido`) · `:170` (o título) | O GitHub publica `#entrega--o-que-foi-conferido`, sem o travessão. Achado pelo verificador de links desta auditoria. Correção de um caractere |

**Ampliados na auditoria pós-PR #56, nas linhas deles:**

- **Os links mortos dos planos** ([Achados das PRs #37 a #39](#-achados-das-prs-37-a-39-2026-10-04)): o
  `analyze/plan.md:3` de `magic-link-sign-in` morreu com aquele arquivamento, o sétimo.
- **O `test:emulator` sem o Auth** ([Achados da PR #48](#-achados-da-pr-48-2026-10-19)): a PR #56 decidiu de novo não
  levar o Auth à suíte (D11 do plano), e o `/analyze` e o `/test` mediram à mão no emulador que o link de conta não
  confirmada mantém a senha, ao contrário da documentação de produção.
- **Os dois `POST /api/auth/session`** ([Achados da tarefa `web-auth-forms`](#-achados-da-tarefa-web-auth-forms-pr-55)):
  o `/test` da PR #56 viu dois por conclusão do link também na `apps/app`, que monta um provider só.

**Lacunas de teste e 🔒 herdados da PR #56, com veredito desta auditoria:**

| lacuna | veredito 2026-10-22 | motivo |
|--------|---------------------|--------|
| Nenhum teste monta o `AuthProvider` real com `signInWithEmailLink` | **continua aberta**, comportamento medido | o `/test` mediu cookie, `lastAccessAt`, destino do admin e onboarding no emulador; montar o provider com o Firebase mockado provaria só a linha `onSuccess: onAuthSuccess` |
| `429` real no pedido do link | **continua aberta**, 🔒 | exige `ARCJET_KEY`; somado à pendência 24. A lista está em `corsOrigin.test.ts` |
| Provedor de link desligado no console ou domínio não autorizado | **continua aberta**, 🔒 | exige projeto Firebase real; pendência 29 |
| Expiração real do link e leitor de link de e-mail corporativo | **continua aberta**, 🔒 | o emulador não expira o código; o `GET` do link antes de abrir não o gastou (medido), mas um leitor real não foi testado |
| A conta não confirmada perde a senha em produção ao concluir o link | **fora de escopo** | o filtro D1 impede que aconteça; a premissa vem da documentação do Firebase e diverge do emulador |
| As duas ações novas do SDK (`emailLinkSignInAvailability`, `requestEmailLinkSignIn`) sem teste no `@repo/sdk` | **continua aberta**, risco baixo | `@repo/sdk` tem 14 testes desde a PR #57, nenhum para estas; as ações são exercitadas pelos testes da `apps/app` com o `apiClient` mockado. Soma às quatro de notificação |

### 🆕 Achados da PR #57 (2026-10-23)

Vindos do `/review` (D2, D3 e o achado 13), das perguntas em aberto do plano e das observações e lacunas do `/test` de
`teams-organizations`, conferidos no código de `main` (`61a781e`) nesta auditoria. Nenhum bloqueou a entrega. Antes de
registrar, a auditoria procurou cada um neste arquivo e no `docs/PRE-PRODUCTION.md`: nenhum estava registrado. Os
pré-requisitos de infra da entrega (índices de `entity` por organização, TTL de convites, Resend, `ARCJET_KEY`, a
variável nas duas apps) já estão no `PRE-PRODUCTION.md` §1.10 e §16 e não se repetem aqui. **Na auditoria pós-PR #58
(2026-10-27)** saíram desta tabela as linhas de D10, D11 e do `500` do convite, fechadas pela PR #58 (conferência na
versão deste arquivo em `277da43`). **Na auditoria pós-PR #59 (2026-10-28)** saiu a linha da trilha de auditoria da
organização, fechada pela PR #59 (conferência na versão deste arquivo em `c9b4d9c`).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O cadastro aberto a partir do convite não traz o e-mail preenchido** | `apps/app/app/[locale]/(unauthenticated)/sign-up/page.tsx:9`, `:26` (só lê `redirect`) | Quem é convidado digita o endereço de novo e pode errar, e o aceite exige o mesmo e-mail do convite. `SignUpFormClient.tsx` é do `contends_on` de `social-sign-in-providers`. P a M |
| 🟢 **Trocar a foto de um registro apaga o objeto mesmo que outro registro o use** | `apps/api/app/(routes)/entities/[id]/route.ts:89-103` | Com fotos na pasta da organização, um membro pode copiar a URL de outro registro; trocar a foto de um apaga a do outro. Corrigir pede contagem de referência. M |
| 🟢 **O aceite não exige e-mail verificado, e quem convida também não precisa ter** | `apps/api/app/(routes)/invitations/accept/route.ts:44-49` (o comentário declara; era `:41-46` até a PR #59) · `organization/invitations/route.ts:50-182` (nenhum `emailVerified`; era `:48-167` até a PR #59 e `:47-149` até a PR #58) | Um link encaminhado funciona para uma conta não verificada criada com o endereço convidado. Escolha do plano (Q12, Q13), escrita só no comentário; o `docs/SECURITY.md` não a cita. P de texto, ou decisão de produto |
| 🟢 **`requirePlanApi` ficou sem chamador** | `apps/api/app/(guards)/plan.ts:30` · o gate da criação de `entity` passa por `requireOrganizationApi({ plan })` | Guard exportado sem uso, e o `docs/PRE-PRODUCTION.md` §12 ainda o cita como o gate por status. O `docs/SECURITY.md:37` registra. P: apagar ou manter como exemplo, com o texto acompanhando |
| 🟢 **A nota do `STATE.md` da feature contradiz a tabela** | `docs/features/teams-organizations/STATE.md:43` ("a linha `review` continua `in-progress`") · a tabela, `:16`, diz `done` | Quem lê o histórico da feature encontra os dois. A auditoria não edita o `STATE.md` além do campo `spec:`. Soma à E11 |

**Ampliados nesta rodada, nas linhas deles:**

- **Os links mortos dos planos** ([Achados das PRs #37 a #39](#-achados-das-prs-37-a-39-2026-10-04)): o
  `analyze/plan.md:3` de `teams-organizations` morreu com este arquivamento, o oitavo.
- **O predicado de posse copiado**: fechado pela PR #57; a linha saiu da tabela de
  [Repositório, rotas e proxy](#-repositório-rotas-e-proxy) e o registro está no topo de [Achados](#achados-correções-pontuais-não-specs).
- **A superfície sem guard e as rotas fora do rate limit** ([Segurança](#segurança-seguem-abertos-confirmados-no-código)):
  18 de 55 arquivos nus, e cinco das oito rotas de organização fora da lista.

**Lacunas de teste e 🔒 herdados da PR #57, com veredito desta auditoria:**

| lacuna | veredito 2026-10-23 | motivo |
|--------|---------------------|--------|
| Membros e convites sem fluxo na suíte E2E | **fechada em 2026-10-28** pela PR #59, com ressalva | `apps/e2e/tests/organizationOwnership.spec.ts:68` percorre convite, aceite e transferência com a variável ligada na pilha inteira (`stackEnv.ts:37`) e passou no job `e2e` do merge. A emissão do convite pela tela e a entrega do e-mail seguem sem rede (🔒, em [Achados da PR #59](#-achados-da-pr-59-2026-10-28)) |
| O prefetch no servidor da página da equipe | **continua aberta**, risco baixo | `organization/page.tsx:18-35`; `organizationPagesSwitch.test.tsx` cobre só o 404 e as props |
| O teto de 20 convites pendentes contra o Firestore real | **continua aberta**, risco baixo | coberto com mock (`organizationInvitationsRoute.test.ts`); o teste de emulador define o teto e não o exercita |
| As ações do SDK de organização | **continua aberta**, risco baixo | `organizationAction.test.ts` tem 3 casos para 9 métodos; soma às ações de notificação e do link de acesso |
| Entrega real do convite, `429` com `ARCJET_KEY`, índices publicados e TTL | **continua aberta**, 🔒 | exigem Resend, chave, projeto real; pendências 13, 24, 1 a 4 e §16 do `PRE-PRODUCTION.md` |

### 🆕 Achados da tarefa `organization-guardrails` (PR #58, 2026-10-23)

Vindos do `/review` (o 🟡 e os dois 🟢) e das lacunas do `/test` da tarefa direta `organization-guardrails`, registrados
na rodada delta e reconferidos no código de `main` (`c0c06f2`) na auditoria pós-PR #58, que levou a tarefa. A linha do
🟡 do membro arquivado saiu: a tarefa `organization-archived-member`, na mesma PR, fechou o caso. Antes de registrar, a rodada procurou cada caso neste arquivo
(`ownsOrganizationWithMembers`, `listByOrganization`, `MEMBERS_ENABLED`, promoção, `500` sem código): só o `500` do
convite aparecia, e ele é outro caso, em andamento na própria tarefa.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` desligada depois de haver membros, ninguém remove membro e o dono não sai** | `apps/api/(shared)/lib/organization-members.ts:21-28` (as rotas de membros respondem `404 ORGANIZATION_MEMBERS_DISABLED`) · `organization-membership.ts:108-132` (o helper não lê a variável; era `:105-117` até a PR #59) | O dono não remove ninguém, a exclusão da própria conta é recusada (já em `main`) e, com `organization-guardrails`, o admin também não o arquiva. Resta o bloqueio (`PUT` com `disabled: true`). O `docs/PRE-PRODUCTION.md` §16 já diz que desligar a variável não desfaz a equipe. Desde a PR #59 a transferência também responde `404` com a variável desligada, então ela não serve de saída nesse caso. Decisão de produto: abrir a remoção com a variável desligada ou só documentar o efeito. P |
| 🟢 **O admin promove a admin o dono de uma organização com membros sem recusa** | `apps/api/app/(routes)/users/[id]/route.ts:138-140` (grava `type` sem consultar vínculo; mesmas linhas em `main`) | O guard do painel comum recusa perfil que não é `COMMON` (`(guards)/common-panel.ts:77-80`), e o guard da organização compõe sobre ele; promovido, o dono perde as rotas da equipe, e a organização fica sem quem a gerencie, como no D10. Fora do escopo de `organization-guardrails`; o `/review` e o `/test` deixaram como lacuna aberta. Pede decisão (recusar a promoção ou aceitar que um admin siga dono). Desde a PR #58 o arquivo está em `main`, sem colisão. Desde a PR #59 ([`organization-ownership-transfer`](../../docs/features/organization-ownership-transfer/spec.md)), o dono tem como entregar a equipe antes da promoção, mas o admin ainda promove sem recusa; a decisão continua sua e está no "Fora do corte" daquela spec. Reconferido em 2026-10-28: `users/[id]/route.ts` não foi tocado pela PR. P |
| 🟢 **Falha do Firestore numa leitura de recusa vira `500` sem `error.code`** | `apps/api/app/(routes)/users/[id]/route.ts:178` (`findById`) e `:191` (`ownsOrganizationWithMembers`), em `main` desde a PR #58 · `account/deletion/route.ts:44` (o helper; era `:43` até a PR #59) | Contraria a regra de ouro 3: o front mostra o erro genérico. O `/review` de `organization-guardrails` deixou como está porque é o mesmo comportamento das leituras vizinhas. Recebe também o resto do 🟢 do convite ("outras rotas fazem o mesmo"), que a PR #58 fechou. **Ampliado na rodada delta 2:** com `organization-archived-member`, o helper lê também um perfil por membro (`organization-membership.ts:128-130`, `Promise.all`; era `:123-125` até a PR #59), e a falha de qualquer leitura vira o mesmo `500`, antes de qualquer escrita nos dois consumidores (medido pelo teste de rota novo). **Ampliado em 2026-10-28, pós-PR #59:** antes das leituras por membro, o helper lê a lista de organizações de que a pessoa é dona (`listOwnedBy`, `organization-membership.ts:111`), e uma leitura por organização. A correção que vale é um padrão comum de leitura que falha, não um `try` por chamada. P a M |

### 🆕 Achados da tarefa `organization-archived-member` (PR #58, 2026-10-23)

Vindos da §12 do plano, do `/review` (os dois 🟢 e a decisão em aberto dos documentos) e das lacunas do `/test` da
tarefa direta `organization-archived-member`, registrados na rodada delta 2. A tarefa entrou em `main` pela PR #58;
as âncoras foram relidas em `c0c06f2`. Antes de registrar, a rodada procurou cada caso neste arquivo (`refuseCurrentMembership`,
`OWNER_HAS_MEMBERS`, `isOrganizationActive`, `ROPA.md:193`): o D10 cita convites aceitáveis de um dono arquivado com
membros, que é o caso que `organization-guardrails` passa a recusar; o dono arquivado sem membros vivos é outro, e
entrou como linha própria. **Na auditoria pós-PR #59 (2026-10-28)** saíram as duas linhas do convite (o aceite que
contava o membro arquivado e os convites de um dono arquivado), fechadas pela PR #59, e a dos documentos foi reduzida.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Dois documentos da recusa não dizem que perfil arquivado não conta** (reduzido em 2026-10-28, pós-PR #59) | `docs/ROPA.md:193` · `docs/INCIDENT-RESPONSE.md:52` | Falam do "dono que ainda tem membros" sem a exceção que o helper faz. Não ficam falsos. **Reduzido:** a PR #59 reescreveu os três trechos para citar a transferência como saída, e o `docs/PRE-PRODUCTION.md:1021-1025` (era `:996-1000` até a PR #71, `:955-959` até a PR #65 e `:946-950` até a PR #64) passou a dizer "membro vivo"; os outros dois seguem sem a exceção. O `docs/SECURITY.md:40` já tinha sido ajustado. P, só texto |

### 🆕 Achados da PR #59 (2026-10-28)

Vindos do `/review` (os 🟢) e das lacunas do `/review` e do `/test` de `organization-ownership-transfer`, conferidos no
código de `main` (`277da43`) nesta auditoria. Nenhum bloqueou a entrega. Antes de registrar, a auditoria procurou cada
caso neste arquivo (`ORGANIZATION_FORBIDDEN`, `findOwnedBy`, `listOwnedBy`, `claimLegacyRecords`, `rc-menu`): só o
Espaço do menu de ações aparecia, e a linha dele, em [Achados da PR #40](#-achados-da-pr-40-2026-10-07), ganhou a
reconfirmação. Os pré-requisitos de infra de membros e convites seguem no `PRE-PRODUCTION.md` §16, sem passo novo.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Depois de uma recusa da transferência, a tabela da equipe segue com as ações de dono** | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/organization/(hooks)/useOrganizationActions.tsx:73-96` (o `onError` só mostra o alerta) | Se outra aba já transferiu, aparece o toast de `ORGANIZATION_FORBIDDEN` e a tabela continua oferecendo "Tornar dono" e "Remover da equipe" até recarregar. A API recusa certo; é tela defasada. A remoção de membro faz o mesmo, então não é regressão. Nenhum teste cobre a tela depois dessa recusa. P |
| 🟢 **A organização recebida por transferência fica dormente quando o dono entra noutra equipe e sai** | `apps/api/(shared)/repositories/organization.repository.ts:24-42` (`listOwnedBy` em ordem de criação; `findOwnedBy` devolve a mais antiga) · `organization-membership.ts:47-64` (`joinHomeOrganization`) | Quem é dono de duas organizações, aceita convite de uma terceira e depois sai volta para a mais antiga. A outra fica sem ninguém, com os registros fora do alcance da tela até a exclusão da conta, que a apaga. Foi a decisão 6 do plano, tomada de propósito; fica como risco, não defeito. Pede decisão só se um fork esbarrar nele |

**Lacunas de teste e 🔒 herdados da PR #59, com veredito desta auditoria:**

| lacuna | veredito 2026-10-28 | motivo |
|--------|---------------------|--------|
| A retrocarga pendente do antigo dono não tem teste (`claimLegacyRecordsQuietly` sai cedo quando a pessoa deixou de ser dona) | **continua aberta**, risco aceito no plano | só alcança o dono que transfere antes de a migração dos registros antigos terminar |
| A corrida entre o arquivamento pelo admin e a transferência, fora de transação | **fora de escopo**, risco aceito no plano | o arquivamento não roda numa transação com os vínculos; a transferência recusa alvo arquivado dentro da dela |
| A suíte E2E não emite o convite pela tela nem entrega e-mail | **continua aberta**, 🔒 | depende de Resend (pendência 13); a emissão fica com `organizationInvitationsRoute.test.ts` |
| A suíte E2E roda só em pt-br, desktop e tema claro | **continua aberta**, risco baixo | o `/test` percorreu en, es, escuro e 375 px à mão nesta entrega; ampliar a suíte é outra tarefa |
| O envio do convite e o rótulo "convite enviado" na trilha | **continua aberta**, 🔒 | sem provedor de e-mail a rota responde `503 EMAIL_NOT_CONFIGURED` antes de gravar; coberta por teste de rota. Soma à pendência 13 |

**Ampliados nesta rodada, nas linhas deles:**

- **Os links mortos dos planos** ([Achados das PRs #37 a #39](#-achados-das-prs-37-a-39-2026-10-04)): o
  `analyze/plan.md:3` de `organization-ownership-transfer` morreu com este arquivamento, o nono.
- **As rotas fora do rate limit e a superfície sem guard** ([Segurança](#segurança-seguem-abertos-confirmados-no-código)):
  seis das nove rotas de organização fora da lista; 18 de 56 arquivos nus.
- **O `500` sem `error.code` nas leituras de recusa** ([Achados da tarefa `organization-guardrails`](#-achados-da-tarefa-organization-guardrails-pr-58-2026-10-23)):
  o helper passou a ler também a lista de organizações do dono antes das leituras por membro.

### 🆕 Achados da tarefa `app-auth-forms` (PR #60)

Vindos do `/review` (os dois 🟡 e o 🟢 do `catch`), da §1.6 do plano e da seção "Achados fora do corte" do `/test` de
`app-auth-forms`, conferidos no `HEAD` da branch (`7348247`) na rodada delta de 2026-10-29 e de novo em `main`
(`c9b4d9c`) nesta auditoria: o laço e os dois textos do Google seguem iguais. O 🟢 das duas formas de "não coincidem"
fechou com a PR #60 e saiu da tabela. Nenhum foi aberto pelo diff: o laço do
login e o do cadastro existem em `main` igual, e os dois textos do Google e as duas formas de "não coincidem" também.
Antes de registrar, a auditoria procurou cada um neste arquivo (`recarga`, `laço`, `não conferem`, `não coincidem`,
`did not return an ID token`, `Invalid response from auth API`, `resolvePostLoginPath`): só a linha do alerta da sessão
recusada, em [Achados da PR #56](#-achados-da-pr-56-2026-10-22), falava do provider que engole a falha, sem citar o laço.

**Pós-PR #74 (2026-11-24):** O laço de recarga com a sessão recusada fechou com a PR #74 (tarefa `app-auth-refused-session-reload-loop`).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Dois textos fixos em inglês sobram no Google da app** | `apps/app/shared/lib/googleSignInApi.ts:62` ("Google sign-in did not return an ID token") · `:76` ("Invalid response from auth API"); eram `:49` e `:63` até a PR #73, que acrescentou o aviso de conta nova acima, e `:48` e `:62` até a PR #64 | Saem pelo `FormattedError` como `message` crua, em inglês nos três idiomas (regra de ouro 2). Só aparecem com resposta malformada do Google ou da API, então ninguém deve vê-los em uso normal. Registrado pela §1.6 do plano. P, uma chave e duas linhas, no arquivo que a branch mudou |

**Lacunas de teste herdadas de `app-auth-forms`, com veredito desta rodada:**

| lacuna | veredito 2026-10-29 | motivo |
|--------|---------------------|--------|
| Recuo lateral sem teste de unidade | **continua aberta**, por decisão do plano (§7) | o `/test` mediu no navegador a 375, 500, 639, 640, 768 e 1280 px, em claro e escuro |
| `auth/user-disabled` en sem teste de copy | **fechada** pela PR #60 | caso novo em `apps/app/__tests__/apiErrorCopy.test.ts`, que falha com "User disabled." |
| Alerta traduzido na `apps/web` sem teste próprio | **continua aberta**, risco baixo | medido no navegador (F1b); o provider é o mesmo módulo que o teste `authProviderSessionNotEstablished` monta |
| O teste do provider só dispara o login por senha | **continua aberta**, risco baixo | as três mutações apontam para o mesmo `onAuthSuccess` (`provider.tsx:371`, `:378`, `:383`); o link foi medido no navegador; a mutação de Google do provider, que só a landing usa, não foi exercida |

### 🆕 Achados da PR #62 (2026-11-19)

Vindos do `/test` (seção "Achados" e "O que falta testar") e do `/review` de `app-internal-ux-polish`, conferidos no
código de `main` (`c9b4d9c`) nesta auditoria. Nenhum bloqueou a entrega. Antes de registrar, a auditoria procurou cada
caso neste arquivo (`rodapé fixo`, `2.4.11`, `@layer`, `forceMount`, `AGENTS.md`): só o rodapé fixo aparecia, no 🟢
de [Achados da PR #44](#-achados-da-pr-44-2026-10-14), que esta linha absorve.

**Pós-PR #74 (2026-11-24):** O foco escondido pelo rodapé fixo fechou com a PR #74 (tarefa `app-footer-focus-not-obscured`).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O estilo global `a { background-color: transparent }` do antd fica fora de `@layer` e vence as utilitárias de fundo em links** | o reset global do antd · contornado só no menu lateral (`apps/app/shared/components/ui/Sidebar.tsx:38-39`, `ACTIVE_ITEM_CLASS`) | Medido pelo `/test` da PR #62: o sub-item ativo de Configurações tinha `aria-current` e `data-active` sem nenhum destaque, e os itens de primeiro nível também ficam sem o fundo `bg-sidebar-accent`, só com negrito e barra. A PR contornou no menu; qualquer outro link com `bg-*` no app herda o problema. P a M, no provider do antd **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O reset do antd saiu com ele; o `ACTIVE_ITEM_CLASS` (`Sidebar.tsx:38-39`) segue, agora sem conflito. |
| 🟢 **Texto não salvo se perde ao trocar de seção da conta** | `account/(components)/AccountTabs.tsx:132` (`TabsContent` do Radix desmonta o painel inativo) | Medido pelo `/test` da PR #62: o nome digitado sem salvar sumiu ao voltar ao perfil. Antes da PR as abas tinham o mesmo comportamento. Decidir entre um aviso de alterações pendentes e `forceMount` nos painéis é escolha de produto. P |
| 🟢 **O `next dev` do Next 16 grava `apps/api/AGENTS.md`, `apps/app/AGENTS.md` e `apps/web/AGENTS.md` ao subir** | `.gitignore` (sem regra para eles) · nenhum `next.config` com `agentRules` (`git grep agentRules`: 0) | O `/test` da PR #62 apagou os três à mão. Quem rodar `pnpm dev` num fork e der `git add .` versiona arquivos gerados que competem com os `CLAUDE.md` aninhados. P: `agentRules: false` no `next.config` compartilhado ou uma regra no `.gitignore` |

**Lacunas de teste e 🔒 herdados da PR #62, com veredito desta auditoria:**

| lacuna | veredito 2026-11-19 | motivo |
|--------|---------------------|--------|
| Aviso de checkout com Stripe real e conta só com Google | **fora de escopo**, 🔒 | pendências 23 e 17 |
| O seletor de seção abaixo de `lg` sem teste no Playwright | **continua aberta**, risco baixo | medido no navegador a 375 px e coberto no jsdom |
| Alinhamento do breadcrumb no `onboarding` | **continua aberta**, 🔒 | o seed já sai com o onboarding concluído e `ONBOARDING_ENABLED` vazio |
| As 4 falhas intermitentes da primeira execução do `@repo/design-system` no `/test` | **continua aberta**, provavelmente as do `actionMenu.test.tsx` | a auditoria de 2026-11-19 viu dois casos de teclado desse arquivo estourarem 20 s sob carga, e a de 2026-11-23 viu cinco casos diferentes caírem em três execuções; o `/test` não guardou os nomes, então a identificação não é confirmada |

### 🆕 Achados da PR #63 (2026-11-19)

Vindos do `review/review.md` de `delivery-stage` (as listas "Verificar no `/test`" e "Lacunas de teste"), conferidos
nesta auditoria. O `/review` corrigiu os dez achados de documento que encontrou e levou as duas decisões a você.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A etapa de entrega entrou em `main` sem o `/test`** | `docs/features/delivery-stage/STATE.md` (`test: pending`) · `review/review.md`, "Verificar no `/test`" | Dos seis itens que o `/review` não conseguiu provar lendo código, esta auditoria mediu três: a contagem do `pnpm audit --prod` (8 críticas e 120 altas, bate com as specs), os 210 testes da `web` (passaram) e o GIF no README do GitHub (`gh api repos/:owner/:repo/readme` com HTML publica o `<img>` de `showcase.gif` dentro do link para `showcase.mp4`). Seguem sem medição: a landing servir `/showcase/showcase.mp4`, `.gif` e `.jpg` com o tipo certo no build de produção, sem o `307` para `/pt-br/…` (o teste do matcher aproxima com `RegExp`); a captura `pnpm --filter e2e showcase` (27 testes e 23 PNGs); e a revisão humana dos 21 segundos do vídeo (só dados do seed, nenhuma URL interna). O vídeo vai para todo fork como exemplo. P: rodar o `/test` de `delivery-stage` |

**Lacunas de teste herdadas da PR #63, com veredito desta auditoria:**

| lacuna | veredito 2026-11-19 | motivo |
|--------|---------------------|--------|
| O teste do matcher não cobre `/showcase` sem barra | **continua aberta**, opcional | não há página nesse caminho; continua indo ao proxy e redirecionando |
| `apps/e2e/showcase/*` sem teste unitário | **fora de escopo** | é ferramenta de captura; a prova é o próprio `pnpm --filter e2e showcase`, no achado acima |

### 🆕 Achados da PR #64 (2026-11-23)

Vindos do `review/review.md` e do `test/report.md` de `delivery-security-review` e das medições desta auditoria,
conferidos no código de `main` (`388a453`). Nenhum bloqueou a entrega. Antes de registrar, a auditoria procurou cada
caso neste arquivo (`revokeUserSessions`, `ignoreGhsas`, `pnpm audit`): só o desvínculo da senha aparecia, como lacuna
🔒 da PR #51, que esta linha amplia.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **Quatro chamadores ainda engolem a falha da revogação** | `packages/auth/server.ts:359-365` (`revokeUserSessions`; era `:336-342` até a PR #74) · `apps/api/app/(routes)/account/sign-in-methods/[id]/route.ts:122` · `users/[id]/route.ts:155` · `(shared)/lib/account-erasure.ts:237` · `(shared)/lib/account-access.ts:20` | A fatia 1 trocou a variante só nas rotas do corte. Nos quatro, a revogação que falha vira um `logEvent` (`[auth] session-revoke-failed`, desde a PR #74; era `console.error`) e a operação responde sucesso. Três desativam ou apagam a conta antes de revogar, e a conta desativada já é recusada na verificação do token, então o efeito é pequeno. O quarto é diferente: desvincular a senha "encerra todas as sessões" por escolha da PR #48, e quem desvincula para cortar um acesso não fica sabendo se a revogação falhou. O `/analyze` da fatia 2 de [`delivery-security-review`](../../docs/features/delivery-security-review/spec.md) os manteve (Q9), e a deriva está escrita na spec. Tarefa direta. P |
| 🟢 **A exceção do `@grpc/grpc-js` vale por GHSA, e a data de revisão não tem gate** | `package.json:5` (o texto da exceção, com "by 2027-05-19") · `:64-69` (`pnpm.auditConfig.ignoreGhsas`; era `:61-66` até a PR #75 e `:60-65` até a PR #72) | O ignore do pnpm vale para o aviso em qualquer caminho: se outra cadeia trouxer um `@grpc/grpc-js` vulnerável para o runtime do servidor, o `pnpm audit` continua em silêncio. E a data só existe no texto. Registrado pelo `/review` da PR #64 sem ação, porque é o recorte mais estreito que o pnpm oferece. P: um passo no job `audit` que falhe depois da data. Reconferido em 2026-11-23, pós-PR #65: o job `audit` (`ci.yml:97-113`) roda o `pnpm audit --prod` com a exceção valendo, e nenhum passo lê a data |
| 🟢 **Sem `--prod`, o `pnpm audit` acusa 12 críticas e 98 altas** | as dependências de desenvolvimento da raiz (entre elas `vitest`, `handlebars` e `basic-ftp`) e do preview de e-mail (`next` 15: 4 críticas e 14 altas) | Medido em 2026-11-23 sobre `388a453`. Não roda em produção, mas roda na máquina de quem desenvolve e no CI. O job `audit` da PR #65 usa `--prod` e não as vê. **Reduzido em 2026-11-23, pós-PR #65:** as atualizações de versão do Dependabot alcançam as dependências de desenvolvimento (a #67 agrupa 14), mas reprovam no CI (D16), e os alertas de segurança seguem desligados. Remedido no mesmo dia: 12 críticas e 98 altas. P a M |

**Lacunas de teste e 🔒 herdados da PR #64, com veredito desta auditoria:**

| lacuna | veredito 2026-11-23 | motivo |
|--------|---------------------|--------|
| `429` dos dois orçamentos contra a API de decisão do Arcjet | **fora de escopo**, 🔒 | depende de `ARCJET_KEY` (pendência 24); a fiação tem teste de unidade (`packages/security/__tests__/rateLimit.test.ts`, `apps/api/__tests__/corsOrigin.test.ts`) |
| O sujeito do orçamento padrão com o cookie de sessão real como bearer | **continua aberta**, 🔒 | o teste de unidade cobre um JWT montado; o efeito só aparece com a chave |
| `rateLimitDegraded.test.ts` não pega chamada de rede por HTTP/2 | **continua aberta**, risco baixo | quem garante que o no-op não chama a rede é `rateLimit.test.ts` |
| O preview de e-mail (`:3003`) responde com `X-Powered-By` | **fora de escopo** | ferramenta de desenvolvimento, fora dos três apps da spec |

### 🆕 Achados da PR #65 (2026-11-23)

Vindos do `review/review.md`, do `develop/handoff.md` e do `test/report.md` de `delivery-infra-hardening` e das
medições desta auditoria depois do merge, conferidos no código de `main` (`afb5b35`). Nenhum bloqueou a entrega. Antes
de registrar, a auditoria procurou cada caso neste arquivo (`dependabot`, `bad revision`, `NEXT_PUBLIC_API_URL`,
`locale=api`, `status: 403`) e não achou linha anterior.

**Pós-PR #74 (2026-11-24):** O logout feito na app que não chegava à landing no E2E fechou com a PR #74 (tarefa `e2e-org-ownership-flake-and-web-api-url`, spec `crossAppSignOut.spec.ts`).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A fila do Dependabot para `npm` encheu no primeiro dia, com quatro de cinco PRs vermelhas** | `.github/dependabot.yml` (`open-pull-requests-limit: 5`) · PRs #66 (`verify`: `error TS2345` em `admin/(pages)/audit/(pages)/(home)/page.tsx:20` e `entities/(pages)/(home)/page.tsx:20`, tipos do TanStack Query), #67 (`verify` e `e2e`: o Biome novo não conhece `noDuplicateDependencies` e `noEmptySource`), #69 (`verify` e `e2e`: `packages/payments/index.ts:21`, versão da API da Stripe) e #70 (`verify`: regras novas do Ultracite 7). Só a #68 passou | Enquanto as cinco ficarem abertas, nenhuma atualização nova de `npm` é proposta, e as atualizações de segurança, quando forem ligadas, disputam a mesma fila. Todo fork herda o mesmo arquivo e o mesmo primeiro dia. A D16 foi respondida em 2026-11-24 pela recomendação: mergear a #68, fechar a #69 com `ignore` de versão maior do `stripe`, e tratar a #66, a #67 e a #70 como tarefas diretas, uma por PR. As PRs seguem abertas até você agir no GitHub. P cada |
| 🟢 **O 403 do bloqueio de bot responde `{"error":"Um erro inesperado aconteceu"}`, em pt-br e sem `error.code`** | `apps/web/proxy.ts:87` · `apps/app/proxy.ts:159` (`handleClientError` de um `Error` sem código) | Quem recebe é um robô, sem tela, então o `/review` manteve. Destoa do contrato `{ error: { code } }` da API e sai em pt-br para qualquer idioma. Medido pelo `/test` com `ARCJET_ENV=development`. O mesmo 403 barra o `HeadlessChrome`: um fork que rodar automação de navegador contra uma landing com chave vai ver o bloqueio (o e2e e o showcase zeram `ARCJET_KEY`). P |
| 🟢 **O job `secrets` reprova com "bad revision" num push à `main` depois de um force-push** | `.github/workflows/ci.yml:80-95` (o intervalo `BEFORE..SHA`) | Depois de um force-push, o `before` pode não existir no clone, e o `git log` falha. A `main` protegida não aceita force-push, então o caso existe só enquanto a E3 não for resolvida. Registrado pelo `/review` sem ação |

**Lacunas de teste e 🔒 herdados da PR #65, com veredito desta auditoria:**

| lacuna | veredito 2026-11-23 | motivo |
|--------|---------------------|--------|
| Job `secrets` provado pelo script local, não pelo runner | **reduzida**, segue 🔒 a reprovação | o job rodou verde no merge e nas cinco PRs do Dependabot; nenhuma PR com segredo rodou no GitHub |
| Job `audit` reprovando dependência vulnerável | **continua aberta**, 🔒 | o job rodou verde seis vezes; a reprovação só foi provada localmente (`--audit-level=moderate` sai 1) |
| Q7: o Dependabot com `directory: /` cobre os workspaces | **fechada aqui** por medição | a #66 mexe em quinze `package.json` de `apps/` e `packages/` |
| O Googlebot verdadeiro passando pelo bloqueio de bot | **continua aberta**, 🔒 | só a produção, com a chave, prova; a lista de permissões do `secure()` tem `CATEGORY:SEARCH_ENGINE` |
| Corpo do 403 do bloqueio de bot sem teste | **virou achado** (acima) | não vale teste enquanto ninguém decidir o corpo |
| Shield em `DRY_RUN` provado só pela configuração passada ao Arcjet | **fora de escopo** | que o provedor não recuse em `DRY_RUN` é comportamento dele |

### 🆕 Achados da PR #71 (2026-11-23)

Vindos do `develop/handoff.md`, do `review/review.md` e do `test/report.md` de `delivery-product-quality` (fatia 1)
e das medições desta auditoria, conferidos no código de `main` (`a391d1c`). Nenhum bloqueou a entrega. Antes de
registrar, a auditoria procurou cada caso neste arquivo (`405`, `https://http`, `<title>`, `organizationOwnership`) e
não achou linha anterior. A regressão do HTML do 404 da landing não está aqui: é a E16 (era a D17) e a deriva da spec.

**Pós-PR #74 (2026-11-24):** O E2E instável de `organizationOwnership` fechou no CI com a PR #74 e foi rebaixado a 🟢; sobra o tempo sob `next dev` local.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Método não suportado numa rota que existe responde `405` do Next, sem `error.code`** | `apps/api/app/(routes)/health/route.ts:5` (só `GET`) · a rota coringa `apps/api/app/[[...path]]/route.ts:6-16` cobre só caminho inexistente | Medido pelo `/develop` da PR #71: `PUT /health` → `405`, sem corpo no contrato `{ error: { code } }`. Vale para toda rota que não exporta o método pedido. Quem chama pelo SDK não manda método errado, então o efeito é em cliente externo. P **Reduzido no working tree em 2026-11-28 por [`small-runtime-fixes`](../../docs/features/small-runtime-fixes/STATE.md):** `/health` e `/health/ready` respondem `405 METHOD_NOT_ALLOWED` com `Allow` (`apps/api/(shared)/lib/method-not-allowed.ts:10`). Segue aberto nas outras 56 rotas (achado novo). |
| 🟢 **A `og:image` da metadata do 404 da landing sai como `https://http/localhost:3001/...` com o `.env` local** | `apps/app/.env.example:37` e `apps/api/.env.example:84` publicam `VERCEL_PROJECT_PRODUCTION_URL` com protocolo; o `apps/web/.env.example:11` deixa vazia · `packages/seo/metadata.ts:13-30` já tolera o protocolo, mas o Next monta a URL da imagem do arquivo do layout sozinho, prefixando `https://` | Medido pelo `/test` por `curl`. Só aparece na metadata do 404, porque nas páginas o `openGraph.images` de `buildLocaleMetadata` substitui a do layout; na Vercel a variável vem sem protocolo. Afeta só quem copia o valor com protocolo para a `web`. P: documentar que a variável é só o host, ou deixá-la fora dos `.env.example` |
| 🟢 **O 404 de `/favicon.ico` na landing tem dois `<title>`** | `apps/web/app/[locale]/(home)/page.tsx:15` (`generateMetadata` da home roda com `favicon.ico` no lugar do idioma) · `apps/web/shared/lib/localeSegment.ts:9-13` (a recusa acontece no layout, depois) | Medido pelo `/test` da PR #71: `document.title` mostra o do Next, e o segundo `<title>` vem da home. Ninguém lê esse título, porque o endereço não é página. P, valor quase nulo **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`small-runtime-fixes`](../../docs/features/small-runtime-fixes/STATE.md):** o `generateMetadata` da home recusa segmento que não é idioma (`apps/web/app/[locale]/(home)/page.tsx:22`); medido de 2 para 1 título em build. O `Home` ainda renderiza no payload (achado novo). |
| 🟢 **`organizationOwnership.spec.ts` estoura o tempo sob `next dev` local** (rebaixado de 🟡 em 2026-11-24, pós-PR #74; a parte do CI fechou) | `apps/e2e/tests/organizationOwnership.spec.ts:68` | Medido pelo `/test` da PR #71 em três execuções locais, cada uma quebrando num ponto diferente, sempre por tempo, com `next dev` frio. **Fechado no CI:** a reprovação por contraste da execução de merge da PR #73 vinha da busca dos convites, que começava depois de as esperas de opacidade passarem; a PR #74 passou a esperar a `GET /organization/invitations` e o botão habilitado antes do axe (`:20`, `:187`), o `/test` mediu 10 de 10 com `--retries=0`, e o `e2e` da execução de merge passou sem instável. Sobra o tempo sob `next dev` frio na máquina local, que não apareceu no CI. P |

**Lacunas de teste e 🔒 herdados da PR #71, com veredito desta auditoria:**

| lacuna | veredito 2026-11-23 | motivo |
|--------|---------------------|--------|
| O PNG renderizado pelo `ImageResponse` sem regressão automática | **continua aberta**, risco baixo | medido em runtime pelo `/develop` e pelo `/test`; `openGraph.test.ts` cobre a montagem do cartão, não o render |
| O validador de Open Graph com a landing publicada | **fora de escopo**, 🔒 | exige domínio público; virou a caixa do `PRE-PRODUCTION.md` §18 (pendência 34) |
| O `x-robots-tag` ausente em resposta da `web` que não passa pelo proxy | **continua aberta**, risco baixo | nenhuma rota da `web` grava o cabeçalho fora do proxy; o `/test` mediu `robots.txt`, `sitemap.xml` e a imagem sem ele |
| O HTML vazio do 404 da landing sem teste em nenhuma direção | **continua aberta**, depende da E16 (era a D17) | aceitando, não há o que travar; recusando, o teste é um `request.get` no E2E contando o `<h1>` |
| O 404 da landing mostrando o cartão no navegador | **fechada** pela PR #71 | E2E novo em `apps/e2e/tests/landing.spec.ts`, com `toHaveTitle` e `expectAccessible` |

**Reconferência dos achados da PR #71 em 2026-11-23, pós-PR #73:** os quatro **continuam abertos**; o do E2E instável
foi promovido a 🟡, porque reprovou o CI do merge da PR #73. A PR #73 não tocou `apps/api`, os `.env.example`, a home
da landing nem o arquivo do teste (tocou só a página da organização, para o título). **Pós-PR #72:** os quatro **continuavam abertos**. A PR #72 não tocou
`apps/api`, os `.env.example`, a home da landing nem `organizationOwnership.spec.ts`. O `405` segue: a rota de saúde
exporta só `GET` (`apps/api/app/(routes)/health/route.ts:5`). O E2E instável passou de novo no CI da execução de
merge (`[chromium] › tests/organizationOwnership.spec.ts:68:1`, 21,3 s) e não entrou no projeto `mobile`.

### 🆕 Achados da PR #72 (2026-11-23)

Vindos do `develop/handoff.md`, do `review/review.md` e do `test/report.md` de `delivery-product-quality-slice-2` e
das medições desta auditoria, conferidos no código de `main` (`18288c9`). Nenhum bloqueou a entrega. Antes de
registrar, a auditoria procurou cada caso neste arquivo (`destination stream`, `toggleSidebar`, `SIGTERM`,
`lighthouse`) e não achou linha anterior.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O cliente que fecha a conexão no meio da renderização vira `[request] failed` no log** | `packages/shared/utils/helpers/requestErrorReporter.ts:39-53` (registra todo erro que o Next passa ao `onRequestError`) · `apps/app/instrumentation.ts:4` | O job `e2e` da execução de merge da PR #72 registrou 7 linhas `[app] [request] failed … routeType=render` em `/pt-br`, `/pt-br/admin` e `/pt-br/onboarding`, todas com `Error: The destination stream errored while writing data`, o que acontece quando a navegação segue antes de a resposta terminar; os testes passaram. O `/review` da PR #72 achou o mesmo no CI de `a391d1c`, então é anterior. Hoje é ruído de log; com um coletor (E1, pendência 8), cada linha vira alerta falso. P: decidir no `/analyze` de `observability-logging` se o erro de stream fechado sai do relatório | **Fechado pela PR #82 (`requestErrorReporter.ts:43`, `:76`), reconhecido em 2026-11-29.**
| 🟢 **No celular, o primeiro toque no botão da barra lateral se perde antes da hidratação** | `packages/design-system/components/ui/sidebar.tsx:115-117` (`toggleSidebar` alterna o estado de desktop enquanto `isMobile` ainda é `false`) · `apps/e2e/support/panelNavigation.ts` (o helper repete o toque) | Medido pelo `/test` da PR #72: em 10 execuções que usam o helper, 1 precisou de dois toques. Para uma pessoa a janela é de milissegundos, e o E2E cobre com o retry, que não esconde menu que nunca abre. P, no componente compartilhado |
| 🟢 **Um `SIGTERM` mandado só ao `node` do `pnpm lighthouse` não chega ao `npx lighthouse`** | `apps/e2e/lighthouse/run.mjs:215` (o filho não é `detached`) · `:288-302` (o handler derruba o `next start`, não o filho) | Registrado pelo `/review` sem correção: com Ctrl+C o terminal sinaliza o grupo inteiro e o filho cai junto, que é o uso documentado. Um orquestrador que mande `SIGTERM` só ao processo pode deixar um Chromium aberto até a página terminar. P |
| 🟢 **Uma execução do `pnpm lighthouse` não sustenta o número que o relatório de entrega cita** | `apps/e2e/lighthouse/run.mjs` (uma execução por página, Q9 do plano) · `docs/delivery/03-product-quality.md:116-123` ("copie essa tabela para o relatório") | Em dez execuções na mesma máquina e no mesmo dia (cinco das etapas da PR #72, cinco desta auditoria), a Performance da home foi de 57 a 97 e o LCP dela de 2,3 s a 7,6 s, cruzando as faixas ✅ e 🟡 da parte 3. O relatório de um fork pode ganhar ou perder um 🟡 pela sorte da execução. P: a E18 (era a D19) |

**Lacunas de teste e 🔒 herdados da PR #72, com veredito desta auditoria:**

| lacuna | veredito 2026-11-23 | motivo |
|--------|---------------------|--------|
| `run.mjs` sem teste unitário do ciclo de processo e sinais | **continua aberta**, risco baixo | o `/test` mediu o Ctrl+C por execução nas duas rodadas (6 de 6 na rodada 2); o `/review` decidiu não escrever o teste que sobe processo de verdade |
| O ramo "Lighthouse sai com código ≠ 0" sem execução | **fechada** pelo `/test` da PR #72 | `CHROME_PATH=/usr/bin/false` produziu as três linhas `not measured`, a seção com o motivo e exit 1 |
| `pnpm lighthouse --url` contra uma preview da Vercel | **fora de escopo**, 🔒 | exige deploy; o `--url` contra um `next start` local foi medido (V5) |
| Tema escuro e os outros idiomas a 390 px | **fora de escopo** | o projeto `mobile` roda em `pt-br` e no tema claro por decisão do plano (Q2); o resto segue com o `agent-browser` no `/deliver` |

**Reconferência dos achados da PR #72 em 2026-11-23, pós-PR #73:** os quatro **continuam abertos**. O
`[request] failed … The destination stream errored while writing data` apareceu de novo no job `e2e` da execução de
merge da PR #73 (12 linhas, em `/pt-br`, `/pt-br/admin` e `/pt-br/onboarding`). A PR #73 não tocou
`requestErrorReporter.ts`, `sidebar.tsx`, `run.mjs` nem `summary.mjs`.

### 🆕 Achados da PR #73 (2026-11-23)

Vindos do `develop/handoff.md`, do `review/review.md` e do `test/report.md` de `delivery-product-quality-slice-3` e
das medições desta auditoria, conferidos no código de `main` (`5829ea3`). Nenhum bloqueou a entrega. Antes de
registrar, a auditoria procurou cada caso neste arquivo (`stackEnv`, `screenTitled`, `measuring`, `sendBeacon`) e não
achou linha anterior. O teste instável que reprovou o CI da execução de merge não está aqui: é a linha promovida em
[Achados da PR #71](#-achados-da-pr-71-2026-11-23). O `generate_lead` com `params` indefinido, que o `/test` registrou,
não entra: o `gtag` trata o terceiro argumento ausente como evento sem parâmetro.

**Pós-PR #74 (2026-11-24):** A pilha do E2E sem `NEXT_PUBLIC_API_URL` na landing fechou com a PR #74 (`apps/e2e/support/stackEnv.ts:87`).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O `screenTitled` do E2E monta a `RegExp` com o rótulo do dicionário sem escapar** | `apps/e2e/tests/entityCrud.spec.ts:15` | Registrado pelo `/review` sem correção. Os rótulos de hoje não têm metacaractere; um fork que copie o padrão para um recurso com `(`, `+` ou `?` no nome recebe um teste que reprova ou passa por engano. P |
| 🟢 **Aceitar o banner com o popup do Google aberto deixa aquele cadastro sem `sign_up`** | `packages/analytics/provider.tsx:102-113` (o `trackEvent` guarda o `measuring` do render em que a mutação começou) | Registrado pelo `/review` sem correção. O erro é para menos, nunca um envio sem consentimento. P, valor baixo |

**Lacunas de teste e 🔒 herdados da PR #73, com veredito desta auditoria:**

| lacuna | veredito 2026-11-23 | motivo |
|--------|---------------------|--------|
| Ver os eventos chegarem numa propriedade GA4 real | **fora de escopo**, 🔒 | exige conta no Google; virou o item 19 do `PRE-PRODUCTION.md` (pendência 35) |
| Nenhum teste automatizado chega ao `window.dataLayer` real nem à corrida com o `window.location.replace` das telas da app | **continua aberta**, risco baixo | o `/test` mediu no navegador que o evento sobrevive ao carregamento completo nas duas telas; um teste automatizado exigiria o `gtag` real no E2E, que roda sem id do GA |
| O `sign_up` do Google no login da landing com `?redirect=` para outra origem | **continua aberta**, risco baixo | o `router.push` vira navegação completa antes do callback; o `gtag` usa `sendBeacon`, o que não foi medido. Exige primeiro acesso com Google vindo de um link com redirect |
| Aceitar o banner e enviar o contato no mesmo instante | **continua aberta**, 🔒 por reprodução | o evento pode entrar na fila antes do `gtag('config')`; o pior caso é não medir |
| O `panelTitles.test.ts` quebrando com a chamada em várias linhas | **fechada** pelo `/review` da PR #73 | a comparação ignora espaço e quebra de linha, medida com duas sondas |

### 🆕 Achados da PR #74 (2026-11-24)

Vindos do `develop/handoff.md`, do `review/review.md` e do `test/report.md` das cinco pastas da PR e das medições
desta auditoria, conferidos no código de `main` (`c58f2ef`). Nenhum bloqueou a entrega. Antes de registrar, a
auditoria procurou cada caso neste arquivo (`LEAKY_TOKEN`, `gitleaks`, `motion-dom`, `call stack`, `dblclick`,
`estado vazio`, `PREFERENCE_COOKIE`) e não achou linha anterior.

**Fechados pela PR #74:** o ⚠️ do gate de `CORS_ORIGIN` que não derrubava o processo; o 🟡 do TTL do `x-locale`; o 🟡
do helper de cookie sem `Secure`; o 🟡 do laço de recarga com a sessão recusada; o 🟡 do foco escondido pelo rodapé
fixo; o 🟢 do `signInStartedHereRef`; o 🟢 do componente `@repo/auth/components/sign-in` morto; o 🟢 do logout que não
chegava à landing no E2E; e o 🟢 da pilha do E2E sem `NEXT_PUBLIC_API_URL` na landing. **Reduzidos:** a renovação de
sessão (sobra o rate limit), os dois `AuthProvider` da landing (sobra a duplicação de `POST`), os quatro chamadores
que engolem a falha da revogação (o log virou `logEvent`) e o E2E de `organizationOwnership`, rebaixado de 🟡 a 🟢
(sobra o tempo sob `next dev` local). Cada fechamento foi conferido no código; as âncoras estão em
[Tarefas diretas entregues](#tarefas-diretas-entregues-sem-spec) e na conferência das fatias da
[spec](../../docs/features/delivery-security-review/spec.md).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **O job `secrets` reprovou na PR #74 e na execução de merge dela, por um JWT fictício de teste** | `packages/auth/__tests__/serverErrorLogging.test.ts:62` (`LEAKY_TOKEN`) · `.github/workflows/ci.yml:78-95` (Gitleaks com `--redact`, só nos commits novos) | O log diz só `leaks found: 1`; a identificação veio de uma execução local do Gitleaks na primeira parte desta auditoria, não repetida na retomada. A `main` ficou com a execução de merge vermelha (`gh run 45408797430`), e a PR entrou mesmo com o job vermelho na execução dela (`gh run 45389706834`), porque nada exige o check (E3). O passo só examina commits novos, então o vermelho não se repete sozinho, mas volta em qualquer commit que toque a linha. O repositório não tem `.gitleaksignore` nem `.gitleaks.toml`. P: um comentário `gitleaks:allow` na linha, ou a impressão digital do achado num `.gitleaksignore`. A D22 foi respondida em 2026-11-24: a spec foi arquivada, e a marcação é a primeira tarefa direta da fila |
| 🟡 **`pnpm --filter email build` quebra** | o `@react-email/preview-server` (`'activeAnimations' is not exported from 'motion-dom'`, no `toolbar.tsx` dele) | Medido pelo `/develop` da fatia 3 com e sem a linha do `server-only`: o build do preview de e-mail falha igual, então é anterior à PR. Os templates (`packages/email/templates`) não importam o `index.ts` e o envio não depende do preview; quem sente é quem roda `pnpm build` inteiro ou o preview em produção. A #68 do Dependabot (`react-email` 4 → 6, D16) pode resolver por tabela; não foi medido. P a M |
| 🟢 **O `onSuccess` do login escreve o `Authorization` do `apiClient` mesmo quando o provider recusou a sessão e deslogou** | `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx` e `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx` (o `onSuccess` do `mutate`) | Registrado pelo `/review` de `app-auth-refused-session-reload-loop`. O header fica com o token de quem acabou de sair. Não causa laço; na app, contraria a regra de que só o `AuthRequestPanelProvider` escreve esses headers (`apps/app/CLAUDE.md`). Anterior à PR. P **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`auth-session-hygiene`](../../docs/features/auth-session-hygiene/STATE.md):** os dois formulários de login não escrevem mais o header, e o `ClientLayout` da landing segue o `accessToken` (`apps/web/app/[locale]/clientLayout.tsx:15-19`). |
| 🟢 **No login da app, um duplo clique envia duas vezes antes de o botão travar** | o botão e o `signIn.isPending` do login da app | Medido pelo `/test` de `app-auth-refused-session-reload-loop`: um `dblclick` nativo dispara duas tentativas e dois alertas de erro, sem sucesso nem navegação. Com um clique só, o botão trava em 9 ms. P |
| 🟢 **A tabela que espera o token mostra o estado vazio antes de buscar** | os convites do dono na página da organização e qualquer tabela sob personificação | Registrado pelo `/analyze` de `e2e-org-ownership-flake-and-web-api-url` por leitura, não medido. A pessoa vê "nenhum item" por um instante e depois a lista. É a mesma janela que deixava o E2E instável. P a M |
| 🟢 **SSR com `RangeError: Maximum call stack size exceeded` no `next dev`** | criar e editar usuário (admin) e criar entidade, em carga completa; o stack aponta para o carregamento de módulos do Turbopack em `.next/dev` | Medido pelo `/test` de `app-footer-focus-not-obscured`: a página cai para render no cliente e funciona; em `next build && next start` o mesmo pedido responde 200 sem erro, e o erro não apareceu no `pnpm e2e`. Só desenvolvimento. Hipótese do `/test`, não investigada: uma cadeia de `require` profunda. P a M |
| 🟢 **Constantes duplicadas: quatro cópias de `"access-token"` e três de 180 dias** | `apps/api/(shared)/lib/cookie-write-origin.ts:5` (a quarta cópia do nome do cookie) · as constantes de 180 dias da `app` e da `web` ao lado de `PREFERENCE_COOKIE_MAX_AGE_SECONDS` (`packages/shared/utils/helpers/cookies.ts`) | Registrado pelo `/review` da fatia 2 (Q14 e Q17 do plano): importar `@repo/auth/session` no proxy da API levaria `firebase-admin` e `next/headers` junto. Mesmo valor em todas as cópias hoje; um fork que renomeie o cookie precisa achar as quatro. P |
| 🟢 **`@repo/email` importa `server-only` sem declarar a dependência** | `packages/email/index.ts:1` · `packages/email/package.json` | Resolve pelo `public-hoist-pattern[]=*` do `.npmrc`, como o `@repo/auth`, que também não declara. O `/review` manteve para não mexer no lockfile. Some na mesma passada da linha de dependências não declaradas, em [Dependências, exports e código morto](#-dependências-exports-e-código-morto). P |

**Lacunas de teste e 🔒 herdados da PR #74, com veredito desta auditoria:**

| lacuna | veredito 2026-11-24 | motivo |
|--------|---------------------|--------|
| O encerramento do processo sem `CORS_ORIGIN` numa função da Vercel | **fora de escopo**, 🔒 | exige deploy; virou a caixa do `docs/PRE-PRODUCTION.md` (`:388-390`), que pede conferir no primeiro deploy de preview sem a variável |
| O envio real do e-mail pelo Resend depois do `server-only` | **fora de escopo**, 🔒 | pendência 13 |
| O toast da caixa de URL do avatar e da foto sem Storage | **continua aberta**, 🔒 parcial | o `/test` mediu a recusa por `curl` e no navegador; o toast com o Storage desligado ficou parcial |
| O login pelo Google na landing com um `AuthProvider` só | **fora de escopo**, 🔒 | exige o popup real; o E2E cobre o login por senha e o SSO |
| Safari, Firefox e teclado virtual no `scroll-padding` das barras fixas | **continua aberta** | o `/test` mediu no Chromium a 375, 390 e 1280 px; os outros motores ficaram como não verificados no plano |

### 🆕 Achados da PR #75 (2026-11-25)

Vindos das medições desta auditoria: o CI das duas execuções da PR, o artefato `e2e-evidence` e a varredura de links
de `specs/`. A PR #75 não tem pasta em `docs/features/` (não passou pelo pipeline de feature). Antes de registrar, a
auditoria procurou `focusNotObscured`, `menuitem` e `kickoff` neste arquivo e não achou linha anterior.

**Veredito dos achados da PR #74, um a um:** o 🟡 do `LEAKY_TOKEN` **continua aberto** (o `secrets` voltou ao verde só
porque o Gitleaks olha os commits novos; a linha e a falta de `.gitleaksignore` seguem); o 🟡 do
`pnpm --filter email build` **continua aberto**, medido de novo nesta auditoria: o build falha com o mesmo `'activeAnimations' is not exported from 'motion-dom'`; os cinco 🟢 (o `Authorization` depois da recusa, o duplo clique, a
tabela vazia antes de buscar, o `Maximum call stack` do `next dev` e as constantes duplicadas) e o 🟢 do `server-only`
sem dependência declarada **continuam abertos**, porque a PR #75 não mexeu em nenhum arquivo de `apps/` ou
`packages/`. As cinco lacunas de teste da PR #74 mantêm o veredito de 2026-11-24 pelo mesmo motivo.

**Fechado nesta rodada, sem PR:** os seis links mortos das notas de pesquisa (abaixo, corrigidos pela auditoria em
`specs/`), e a recomendação de política sobre o §4.1 do `spec-audit`, que a PR #75 atendeu com o passo 8 ("Conserte
os links que o movimento quebrou"; ver [Decisões estacionadas](#decisões-estacionadas-51)).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **O E2E `focusNotObscured` reprova na `main` desde a PR #75: o menu de ações não abre** | `apps/e2e/tests/focusNotObscured.spec.ts:188-197` ("arrow keys keep the focused genre option clear of the action bar") | Medido nesta auditoria nos logs de `gh run 45625331528` (execução da PR) e `gh run 45633106961` (execução de merge): nas quatro tentativas, o `locator.click` do item "Editar" esgota os 120 s, com 44 testes passando. O retrato da página no artefato mostra o botão "Mais ações" da linha "Acme Franchise" com o foco e nenhum menu. Passou na execução de merge da PR #74 e a PR #75 não mexeu em código de app, então a causa não está no diff; a hipótese (não medida) é o clique chegar antes de a lista hidratar. Deixa vermelho o job `e2e` de toda PR até ser corrigido, e é o mesmo teste que `app-form-layout-centered` vai mexer. P a M. **Conserto no working tree da branch `feat/app-form-layout-centered`, aguardando merge:** o `/test` da rodada confirmou a causa (o clique em "Mais ações" chega antes da hidratação) e reclica com `expect().toPass()`, medido 15/15 com `--repeat-each=5` e 10/10 no caso 3. Fecha no `--sync` depois do merge |

**Lacunas avaliadas nesta rodada:**

| lacuna | veredito 2026-11-25 | motivo |
|--------|---------------------|--------|
| Reproduzir o E2E vermelho localmente | **continua aberta** | a auditoria não sobe a pilha do E2E (emulador, três servidores e navegador); fica para a tarefa direta |
| O `pnpm kickoff` tem teste próprio (`pnpm kickoff:test`, `node --test`) fora do `turbo` | **fora de escopo** | é ferramenta de começo de fork, sem código de produto; os dois arquivos de teste não entram em nenhum gate do CI. Registro, não defeito |

### 🆕 Achados do `/test` de `app-form-layout-centered` (2026-11-25, ainda no working tree)

Vindos do `/test` da rodada do `/cycle` que implementou `app-form-layout-centered`, ainda não commitada (pasta
`docs/features/app-form-layout-centered/`). As medições são do `/test`; a auditoria conferiu as âncoras no código de
`b7f9124` e não repetiu as medições.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **O CSS do antd não sai no HTML do servidor** | `packages/design-system/providers/antd-app.tsx` (o `ConfigProvider`, montado por `DesignSystemProvider` em `packages/design-system/index.tsx:48`); nenhum `AntdRegistry`, `StyleProvider` ou `extractStyle` em `apps/` e `packages/` (`git grep`, 0) | Medido pelo `/test` em `next build && next start`: o HTML do servidor traz a tabela sem nenhuma tag `<style>`. Com 300 ms de latência, a tabela fica cerca de 4,7 s sem estilo (linhas de 40 px) até a hidratação injetar 21 tags de estilo (linhas de 73 px); sem limitar a rede, o salto aparece em 1 de 2 cargas, por cerca de 81 ms. Toda tela com componente antd pula de layout na primeira carga. A correção provável, não medida, é o `@ant-design/nextjs-registry` no layout da app; como é dependência nova, passa pela sua decisão (D24). P a M **Reconferido em 2026-11-27: fechado na branch `feat/design-system-refresh`, mergeada pela PR #79 em 2026-11-28.** O antd saiu de `apps/`, `packages/` e do lockfile, e o `Table` é HTML semântico renderizado no servidor. A D24 fechou junto. |
| 🟢 **O primeiro caso do E2E de foco passa por margem estreita** | `apps/e2e/tests/focusNotObscured.spec.ts:106-109` (a pré-condição "some field must start under the action bar") | Medido pelo `/test` a 375×812: a pré-condição depende de um campo só, o de nascimento, começar abaixo da barra (barra em 743 px, campo em 749 px). Uma mudança de espaçamento de 6 px faz o teste falhar sem defeito real. P |
| 🟢 **O `next dev` grava `AGENTS.md` nas três apps** | `apps/app`, `apps/web`, `apps/api`; o `.gitignore` não cita `AGENTS.md` | Registrado pelo `/test`: os arquivos aparecem como não rastreados depois de subir as apps em desenvolvimento e sujam o working tree. Na hora desta auditoria os três arquivos não estavam no disco, então a auditoria não reproduziu. Saídas sugeridas: uma linha no `.gitignore` ou desligar a geração no `next.config.ts` de cada app (o nome da opção, `agentRules`, não foi conferido na documentação do Next 16). P |

### 🆕 Achados do `/test` de `admin-own-account` (2026-11-25, ainda no working tree)

Vindos da segunda rodada do `/cycle`, na mesma branch de `app-form-layout-centered`, ainda não commitada. As medições
são do `/test` e do `/develop` da rodada; a auditoria conferiu as âncoras no código de `b7f9124` e não repetiu as
medições. `admin-own-account` segue `approved`: só vira `done` no `--sync` depois do merge.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A suíte da `app` falha sob carga, cada vez num arquivo** | `apps/app/__tests__/auditFiltersDateInput.test.tsx`, `apps/app/__tests__/signInEmailLinkEntry.test.tsx` (os `findByRole` em `:81` e `:93`), `apps/app/__tests__/tableLoadMore.test.tsx` (o `cleanup()` em `:51` e `:86`); o teto por teste é `testTimeout: 20_000` (`apps/app/vitest.config.mts:13`) | Medido pelo `/test` com load average de 35 a 58: `pnpm --filter app test` deu 1359 de 1360 em duas rodadas, falhando `auditFiltersDateInput` numa e `signInEmailLinkEntry` na outra; no `/develop` caiu também `tableLoadMore`, com um erro não tratado do jsdom depois do teardown, que faz o Vitest sair com código 1. Os três passam isolados, três vezes cada, e nenhum importa código das duas features da branch (conferido pelo grafo de import, não por execução contra `main`). Esta auditoria viu o mesmo padrão com load até 16: 6 testes da `app`, 3 da `web` e 5 do `@repo/design-system` caíram por tempo e passaram em série (ver [Gates](#gates-medidos-nesta-auditoria)). Como o `build` depende de `test`, `pnpm test` e `pnpm build` ficam vermelhos em máquina carregada. Hipótese de correção, não medida: prazo maior nos `findBy*` desses arquivos e limpar o que o `tableLoadMore` deixa pendente antes do teardown. P a M |
| 🟢 **Personificando, "Escolher imagem" do avatar fica habilitado na conta comum** | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountProfileForm.tsx:111-120` em `b7f9124` (o `HookFormImageUpload` sem `disabled`), enquanto o Salvar recebe `disabled={isImpersonating \|\| isUploading}` (`:140`); o botão vem de `packages/design-system/components/ui/image-upload-input.tsx:186` | Medido pelo `/test`: o admin personificando escolhe um arquivo, mas a API recusa o upload com `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`, então nada vaza nem é gravado. É incoerência de UI anterior à branch. P |
| 🟢 **Aviso de `src=""` no console do `next dev`, três vezes na conta** | candidato provável, não confirmado: `apps/app/shared/components/ui/ProfileDropdown.tsx:44` (`account?.avatarUrl ?? user?.photoURL ?? ""`) passa string vazia ao `AvatarImage` (`:53`) quando a conta não tem avatar. O `ImageUploadInput` não é a origem: ele só renderiza a imagem com `previewUrl` preenchido (`image-upload-input.tsx:82`, `:168`) | Registrado pelo `/test`; anterior à branch. Só ruído de desenvolvimento, mas o navegador pode tentar buscar a página atual como imagem quando `src` é vazio. P |

### Tarefas diretas resolvidas no working tree (2026-11-26, aguardando commit/merge)

Na madrugada de 2026-11-26, a mesma rodada do `/cycle` resolveu onze tarefas diretas no working tree da branch
`guilhermebittelbrunn/claude-cycle-full-pipeline`, sem commit nem merge. Cada uma tem pasta em `docs/features/<slug>/`.
**Nenhum achado abaixo está fechado:** o fechamento é do `--sync` seguinte ao merge, que confere o código em `main`.
Os números são dos artefatos de cada tarefa; esta auditoria não os repetiu.

| feature | achado deste arquivo que ela trata | situação |
|---------|------------------------------------|----------|
| `app-test-suite-stability` | 🟡 a suíte da `app` que falha sob carga (três arquivos) | **mitigado, não provado**: os sintomas originais não se reproduziram durante a tarefa, então não há antes e depois medidos |
| `account-avatar-polish` | 🟢 "Escolher imagem" habilitado sob personificação; 🟢 o `src=""` no console | resolvido no working tree. A causa do `src=""` era a URL do avatar passar de carregada para `""`, não a conta sem avatar |
| `auth-revocation-failure` | 🟡 os quatro chamadores que engolem a falha da revogação (`packages/auth/server.ts:359-365`) | resolvido no working tree em três dos quatro; o expurgo continua sem falhar quando a revogação falha, de propósito. Código de erro novo: `USERS_SESSIONS_NOT_REVOKED` |
| `repo-hygiene-ci` | 🟡 o `LEAKY_TOKEN` (D22); 🟢 o `AGENTS.md` do `next dev`; o `ignore` de versão maior do `stripe` (D16) | resolvido no working tree: `gitleaks:allow` na linha, medido com o Gitleaks 8.30.1; `agentRules: false`; `ignore` com `update-types: ["version-update:semver-major"]` em `.github/dependabot.yml:12-13` |
| `stripe-customer-lookup-mapper` | sem linha prévia | resolvido no working tree: o `userMapper` passa a ir no `super` do repositório, e quatro leituras devolvem `Date` |
| `focus-e2e-precondition` | 🟢 a pré-condição frágil do primeiro caso do E2E de foco (`focusNotObscured.spec.ts:106-109`) | resolvido no working tree: de um campo com 6 px de folga para 11 controles, com folga mínima de 19 px |
| `setup-docs-cleanup` | o A3 (`STRIPE_*` na `app` e na `web`) | resolvido no working tree; o `docs/SETUP.md` passa a citar `gitleaks git --pre-commit [--staged]` |
| `base-repository-id-precedence` | sem linha prévia | resolvido no working tree: `{ ...raw, id }` no repositório base, para o `id` do documento vencer um campo `id` gravado. Fecha um caminho latente de troca de identidade nos guards, que a tarefa do mapper tinha alargado |
| `avatar-preview-mobile-shrink` | sem linha prévia | resolvido no working tree: `shrink-0` na prévia do avatar, medida em 64×64 no celular |
| `google-signin-copy-i18n` | 🟢 os dois textos fixos em inglês de `googleSignInApi.ts` (`:61`, `:75`) | resolvido no working tree |
| `notification-markread-missing` | 🟢 `markRead` contra documento apagado (`notification.repository.ts:63-68`) | resolvido no working tree: a corrida responde `404` |

### 🆕 Achados das tarefas diretas da madrugada (2026-11-26, ainda no working tree)

Vindos dos artefatos das onze tarefas acima. As âncoras foram conferidas no working tree, que já contém as mudanças da
branch; as medições são das tarefas.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A suíte do design system também cai sob carga** | `@repo/design-system` | Medido nas tarefas: 4 de 173 testes caíram com load de 19 a 32 na primeira execução e passaram nas duas seguintes; os nomes não ficaram no log. Esta auditoria viu o mesmo em 2026-11-25 (5 de 172 com load até 16, todos por tempo). Junto com o da `app`, deixa `pnpm test` e `pnpm build` vermelhos em máquina carregada. P a M |
| 🟡 **`[vitest-pool]: Timeout starting forks runner` derruba o `pnpm test` da raiz sem teste reprovado** | o pool de forks do Vitest; visto duas vezes na `api` | Com load acima de 20 a 80, o Vitest não sobe os processos e a tarefa sai vermelha sem nenhuma asserção falhar. A auditoria de 2026-11-24 viu o mesmo no `e2e#test`. Só vale ação se aparecer no CI, onde a máquina não divide CPU com outras sessões. P |
| 🟢 **Mais três testes da `app` instáveis sob carga, fora do escopo das tarefas** | `apps/app/__tests__/signUpFormSubmitLock.test.tsx`, `accountSignInMethodsPanel.test.tsx:247`, `accountTabs.test.tsx:333` | Vistos com 16 a 32 processos `yes` gerando carga. Mesmo padrão da linha da suíte da `app`. P |
| 🟢 **Limpeza automática do Testing Library não é global na `app`** | `apps/app/vitest.config.mts` (`setupFiles`) | Cada arquivo chama `cleanup()` por conta própria, e o que esquece deixa estado para o seguinte. Ligar a limpeza global é decisão técnica que mexe em todos os testes da `app`; a recomendação das tarefas é uma tarefa própria. P |
| 🟢 **Shift+Tab num textarea longo deixa o topo do campo sob a navbar** | `apps/app/app/layout.tsx:71` (`scroll-pt-20` com `Navbar`) · `packages/design-system/components/ui/textarea.tsx:11` | Medido: o topo do campo fica 59 px acima da borda da navbar, com o cursor visível. Passa o WCAG 2.4.11 (AA, o foco não fica inteiramente escondido) e falha o 2.4.12 (AAA). P |
| 🟢 **Personificando alguém sem nome, o menu do perfil mostra o nome do admin** | `apps/app/shared/components/ui/ProfileDropdown.tsx:42` (`account?.displayName ?? user?.displayName`) | O fallback cai no `user` do Firebase, que é o admin, quando o alvo não tem nome. Engana quem está personificando sobre de quem é a conta. Anterior às tarefas. P |
| 🟢 **`markAllReadByUserId` tem a mesma corrida do `markRead`** | `apps/api/(shared)/repositories/notification.repository.ts:85-100` (o `batch.update`) | Se uma notificação some entre a leitura e o `batch.update`, o lote falha inteiro. A tarefa `notification-markread-missing` tratou só o `markRead`. P |
| 🟢 **O toast "Notificação não encontrada" é ruído para notificação expirada** | `apps/app/shared/hooks/useNotificationActions.ts:93-108` (`restoreCache` chama `errorAlert` para qualquer erro) | Com o `404` novo do `markRead`, quem clica numa notificação que expirou vê um erro em vez de a lista simplesmente se atualizar. P |
| 🟢 **A copy de `AUTH_SESSIONS_NOT_REVOKED` manda entrar de novo também no desvincular** | `packages/internationalization/translations/packages/shared/utils.ts:60` (pt-br), `:246` (en) e `:434` (es) | No desvincular método de login a pessoa segue logada, então "Entre de novo" está errado ali. P |
| 🟢 **Três helpers de `toDate()` por duck-typing, cada um com contrato diferente** | `apps/api/(shared)/mappers/user.mapper.ts:95`, `apps/api/(shared)/repositories/organization-invitation.repository.ts:59` (`instantOf`, devolve `Date \| null`), `apps/api/(shared)/lib/onboarding.ts:24` (`toIsoInstant`, devolve `string \| null`) | Cada um trata `Timestamp`, `Date` e string de um jeito. Um campo novo pode sair `Date` num recurso e ISO em outro. P |
| 🟢 **`GET /users` mudou a forma de instante gravado como string** | o mapper de `user` alterado por `stripe-customer-lookup-mapper` | Um instante gravado como `"2026-01-02"` agora sai como `2026-01-02T00:00:00.000Z`. Nenhum escritor do repositório grava string e nenhum consumidor depende da forma antiga; registrado como mudança de contrato observada. P |
| 🔒 **Não confirmado se o `ignore` do `stripe` bloqueia também as atualizações de segurança** | `.github/dependabot.yml:12-13` | A seção `allow` da referência do Dependabot diz que "`update-types` only affects version updates, not security updates"; a seção `ignore` não foi lida. Se o `ignore` valer para segurança, uma correção de CVE do `stripe` em versão maior deixa de chegar como PR. Conferir na documentação antes do merge |

**Pergunta de produto registrada como D25** (ver [Precisam de decisão](#precisam-de-decisão)): o admin não tem como
repetir só a revogação de sessões de uma conta desativada; reativar a conta para desativar de novo expõe as sessões
antigas no intervalo.

### 🆕 Achados da PR #76 (2026-11-26)

Vindos das medições desta auditoria (CI, gates, código de `main` em `a13768c`) e da releitura dos achados das duas
seções anteriores, que a PR levou para `main`. Antes de registrar, a auditoria procurou `#77`, `verify` e `contends_on`
neste arquivo.

**Veredito dos achados herdados, um a um:**

| achado | veredito 2026-11-26 | evidência |
|--------|---------------------|-----------|
| 🟡 E2E `focusNotObscured` vermelho na `main` (PR #75) | **fechado** | `toPass` no clique (`focusNotObscured.spec.ts:218`); `e2e` verde nas execuções da PR e de merge da #76 |
| 🟡 CSS do antd sem SSR | **continua aberto** em 2026-11-26; **fechado na branch `feat/design-system-refresh` em 2026-11-27**, e em `main` pela PR #79 em 2026-11-28 | em 2026-11-26, nenhum `AntdRegistry`, `StyleProvider` nem `extractStyle` em `apps/` e `packages/`; em 2026-11-27, o antd saiu do repositório |
| 🟢 pré-condição frágil do primeiro caso do E2E de foco | **fechado** | `focusNotObscured.spec.ts:83-86` conta todos os controles |
| 🟢 `AGENTS.md` gravado pelo `next dev` | **fechado** | `agentRules: false` em `packages/next-config/index.ts:5`, que as três apps usam |
| 🟡 suíte da `app` sob carga | **fechado como mitigado** | as três edições estão em `main`; a execução 2 desta auditoria passou de primeira com load de 15 a 70, mas com `--concurrency=1`, então não prova a causa |
| 🟢 "Escolher imagem" sob personificação | **fechado** | `AccountProfileForm.tsx:117` |
| 🟢 `src=""` no console | **fechado** | `ProfileDropdown.tsx:44` cai em `null` |
| 🟡 `LEAKY_TOKEN` (PR #74, D22) | **fechado** | `serverErrorLogging.test.ts:62` com `// gitleaks:allow`; `secrets` verde |
| 🟡 `pnpm --filter email build` | **continua aberto** | medido nesta auditoria: mesmo erro do `motion-dom`; a #68 segue aberta |
| 🟡 suíte do design system sob carga | **continua aberto, sem reprodução** | 173 de 173 na execução 2 desta auditoria; nenhuma mudança no código de teste do pacote |
| 🟡 `Timeout starting forks runner` | **continua aberto, sem reprodução** | não apareceu nesta auditoria nem no CI |
| 🟢 mais três testes da `app` instáveis sob carga | **continua aberto, sem reprodução** | passaram nesta auditoria |
| 🟢 limpeza global do Testing Library na `app` | **continua aberto** | `apps/app/vitest.config.mts` segue sem `setupFiles` |
| 🟢 Shift+Tab num textarea longo sob a navbar | **continua aberto** | sem mudança em `apps/app/app/layout.tsx` nem em `textarea.tsx` |
| 🟢 nome do admin no menu durante a personificação | **continua aberto** | `ProfileDropdown.tsx:42` segue com `account?.displayName ?? user?.displayName` |
| 🟢 corrida do `markAllReadByUserId` | **continua aberto** | o `batch.update` segue sem tratar documento apagado (`notification.repository.ts`) |
| 🟢 toast "Notificação não encontrada" para notificação expirada | **continua aberto** | `useNotificationActions.ts` sem mudança na PR |
| 🟢 copy de `AUTH_SESSIONS_NOT_REVOKED` no desvincular | **continua aberto** | `utils.ts:60`, `:246`, `:434` |
| 🟢 três helpers de `toDate()` | **continua aberto** | os três seguem em `main`, cada um com o seu contrato |
| 🟢 `GET /users` com a forma nova de instante gravado como string | **fora de escopo** | registro de mudança de contrato, sem consumidor afetado |
| 🔒 o `ignore` do `stripe` e as atualizações de segurança | **continua não confirmado** | ver [Precisam de decisão](#precisam-de-decisão), "resolvidos sem pergunta" |
| 🟢 os cinco da PR #74 (o `Authorization` depois da recusa, o duplo clique, a tabela vazia antes de buscar, o `Maximum call stack` do `next dev`, as constantes duplicadas) e o `server-only` sem dependência declarada | **continuam abertos** | a PR #76 não mexeu nos arquivos de nenhum deles |

**Novos:**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A #77 do Dependabot está vermelha no `verify`** | PR #77 (grupo de produção, 21 atualizações), `gh run 45865909348`, passo `pnpm turbo run lint typecheck test test:emulator` | Aberta em 2026-11-26, logo depois do merge da #76. O log do passo não estava disponível na hora da auditoria, então a causa não foi lida. Junta-se à #67 e à #70 como tarefa direta, uma por PR. P a M |
| 🟢 **27 links mortos nos `analyze/plan.md` de `docs/features/`** | o link de entrada para a spec na linha 3 de cada plano, e links relativos a documentos de `docs/` | Eram 18 em 2026-11-25. Dois são novos desta rodada, os de `app-form-layout-centered` e `admin-own-account`, que apontam para `specs/features/<id>.md`; os demais vêm de planos escritos com caminho relativo errado. O passo 8 do §4.1 do `spec-audit` não cobre o `plan.md`, e os limites da skill não deixam a auditoria editá-lo. Ver [Contradições](#contradições-doc--código). P |

### 🆕 Achados da PR #78 e da branch de design (2026-11-27)

Vindos das medições desta auditoria (CI, gates, os logs das PRs do Dependabot), da releitura no `HEAD` da branch
`feat/design-system-refresh` (`a0a4f36`, ainda não mergeada) e dos artefatos da branch
(`docs/features/design-system-refresh/review/review.md` e `test/report.md`). A releitura das linhas que citam arquivo
alterado pela branch foi feita linha a linha contra o código; o veredito "fechado na branch" quer dizer que o defeito
não existe no `HEAD` da branch e continua existindo em `main` até o merge.

**Veredito dos achados herdados da rodada anterior, um a um:**

| achado | veredito 2026-11-27 | evidência |
|--------|---------------------|-----------|
| 🟡 CSS do antd sem SSR | **fechado na branch** | antd fora de `apps/`, `packages/` e do lockfile; o `Table` é HTML semântico (`packages/design-system/components/ui/table.tsx:240`) |
| 🟡 `pnpm --filter email build` | **continua aberto** | medido nesta auditoria, mesmo erro do `motion-dom`; a #68 está verde (D26) |
| 🟡 suíte do design system sob carga | **continua aberto, sem reprodução** | 194 de 194 nesta auditoria |
| 🟡 `Timeout starting forks runner` | **continua aberto, sem reprodução** | não apareceu nesta auditoria nem no CI da PR #78 |
| 🟢 mais três testes da `app` instáveis sob carga | **continua aberto, sem reprodução** | passaram nesta auditoria |
| 🟢 limpeza global do Testing Library na `app` | **fechado em `main`** (PR #78) | `apps/app/vitest.setup.ts`, ligado em `vitest.config.mts:9` |
| 🟢 Shift+Tab num textarea longo sob a navbar | **mudou na branch, não medível por leitura** | a branch acrescentou `scrollIntoView` no foco (`textarea.tsx:17-20`); o E2E põe o cursor no início do campo (`focusNotObscured.spec.ts:114-116`) e não cobre o caso. Medir com o cursor na última linha |
| 🟢 nome do admin no menu durante a personificação | **fechado em `main`** (PR #78) | `ProfileDropdown.tsx:44-47` |
| 🟢 corrida do `markAllReadByUserId` | **fechado em `main`** (PR #78) | `notification.repository.ts:103-115` |
| 🟢 toast "Notificação não encontrada" | **fechado em `main`** (PR #78) | `useNotificationActions.ts:162` |
| 🟢 copy de `AUTH_SESSIONS_NOT_REVOKED` no desvincular | **fechado em `main`** (PR #78) | `useSignInMethodMutations.tsx:75-76`; a copy geral (`utils.ts:60`) segue para os outros chamadores |
| 🟢 três helpers de `toDate()` | **fechado em `main`** (PR #78) | `readFirestoreInstant` (`packages/shared/utils/helpers/normalizeFirestoreInstant.ts:23`) |
| 🟢 `GET /users` com a forma nova de instante gravado como string | **fora de escopo** | registro de mudança de contrato, sem consumidor afetado |
| 🔒 o `ignore` do `stripe` e as atualizações de segurança | **continua não confirmado** | as atualizações de segurança do Dependabot seguem desligadas (`security_and_analysis`, medido em 2026-11-27), então o efeito segue nulo |
| 🟢 os cinco da PR #74 e o `server-only` sem dependência declarada | **continuam abertos** | o `Authorization` depois da recusa segue incondicional (`SignInForm.tsx:87-90`, `sign-in-form-client.tsx:56`); a tabela "vazia" antes de buscar mudou com o `Table` novo e falta conferir os chamadores; os demais estão fora do diff |
| 🟡 a #77 do Dependabot vermelha no `verify` | **continua aberto, com causa lida** | `typecheck` de `@repo/payments` (`packages/payments/index.ts:21`): a `stripe` nova exige `"2025-10-29.clover"` |
| 🟢 27 links mortos nos `analyze/plan.md` | **continua aberto, não recontado** | a auditoria não edita os artefatos |

**Veredito das linhas antigas que citam arquivo alterado pela branch** (a nota está também em cada linha):

| veredito | achados |
|----------|---------|
| **fechado na branch** (23) | o CTA "Entrar" do hero; o `setTimeout` do carrossel; a marca de 30 caracteres na barra lateral; o `--destructive` do claro; os tokens `Menu.dangerItem*`; Espaço no menu de ações; a confirmação com `role="tooltip"`; o foco no último item ao reabrir; o foco no `body` depois de item sem navegação; o seletor de tamanho a 2,74:1; os aliases do antd; o `--success` do escuro; o comentário `.ant-table`; a confirmação em x = −15; as faixas do menu móvel a 390 px; o "link externo" do header e do footer; as seções da home sem margem lateral; o título fixo da página de contato; o "Entrando…" longe do spinner; o reset `a` do antd; o CSS do antd sem SSR; e, já em `main` pela PR #78, o "esqueci a senha" da landing e a porta do `start` |
| **mudou** (4) | o tema do toast, que passou do `useAlert` para o `Toaster` (`sonner.tsx:15`, `:37`); o indicador de carregamento do `Table`, que agora existe e já é usado; o menu móvel da landing, que fecha com Escape e tem `aria-controls`, mas não fecha com clique fora; a lacuna de seleção múltipla, que deixou de vir de graça com o antd |
| **não medível por leitura** (4) | o header a 1024 px com marca longa; o teste de Escape do `actionMenu` sob carga (o arquivo foi reescrito); o badge `99+` do sino (encolheu); o Shift+Tab no textarea |
| **continua aberto** (32) | entre eles, com âncora nova: `*-in-the-middle` (`apps/app/package.json:27,35`), `radix-ui: latest` (`packages/design-system/package.json:24`), o `loading` que tira o foco (`button.tsx:73`), os dois desvínculos simultâneos (`sign-in-methods/[id]/route.ts:76`), o 404 de `/favicon.ico` (`apps/web/app/[locale]/(home)/page.tsx:14`) e o foco duplicado dos diálogos da conta (`AccountPrivacyPanel.tsx:63-72`, `AccountEmailChangeDialog.tsx:70-93`). O rodapé da landing que depende de `data-cookie-banner` sem teste **ampliou**: o layout das telas de autenticação da app passou a usar o mesmo seletor (`apps/app/app/[locale]/(unauthenticated)/layout.tsx:21`) |

**Novos:**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A #77 do Dependabot reprova no `typecheck` de `@repo/payments`** | `packages/payments/index.ts:21` (`apiVersion: "2025-09-30.clover"`); log do job `verify` em `gh run 46059849171` | A `stripe` nova do grupo de produção tipa a versão da API como `"2025-10-29.clover"`. Subir a versão muda o formato dos eventos que o webhook recebe, e o endpoint de cada fork está registrado na versão antiga (pendência 23), então a correção pede `/test` e nota no `PRE-PRODUCTION.md`, não só o bump. A mesma PR atualiza o `react-toastify`, que a branch de design remove: depois do merge dela, a #77 vai precisar de rebase. P a M |
| 🟡 **A #67 do Dependabot reprova no `lint` e no E2E de acessibilidade no escuro** | `gh run 46059493886`: `//#lint` e `apps/e2e/tests/a11yDark.spec.ts:19` nas abas Perfil e Segurança da conta | A #67 traz o `@axe-core/playwright` e o Biome novos. As violações não foram lidas. Se forem reais, existem hoje em `main` e o axe antigo não as vê; se forem regra nova, a correção é no teste. P a M |
| 🟢 **O `confirmDelete` do `ActionsMenu` tem `try/finally` sem `catch`** | `packages/design-system/components/ui/action-menu.tsx:79-82` (na branch) | Um `onDelete` que rejeite vira rejeição não tratada. Os chamadores de hoje passam `mutate`, que não rejeita, então não há efeito agora. Registrado pelo `/review` da branch e conferido aqui. P |
| 🟢 **O `pageSize` do `Table` não acompanha a prop** | `packages/design-system/components/ui/table.tsx:142-144` (na branch) | O `pagination.pageSize` vira estado inicial; mudar a prop depois não muda a página. Registrado pelo `/review` da branch e conferido aqui. P |
| 🟢 **O `MetricStrip` com quatro itens ou mais cai no layout de três** | `apps/app/shared/components/ui/MetricStrip.tsx:18-22` (na branch) | O mapa só define 1, 2 e 3 colunas. Registrado pelo `/review` da branch e conferido aqui. P |
| 🟢 **Nenhum layout define `themeColor`** | `apps/app/app/layout.tsx`, `apps/web/app/[locale]/layout.tsx` (0 ocorrências de `themeColor` em `apps/*/app`) | Com o fundo off-white e o escuro azulado da branch, a barra do navegador móvel fica na cor padrão. Registrado pelo `/review` da branch e conferido aqui. P |
| 🟢 **As skills `founder-*` gravam em `founder/` na raiz, fora do `.gitignore`** | `.claude/skills/founder-plan/SKILL.md:34`, `:37`; `.gitignore` sem `founder` | O fork que usar as skills vai ver o plano de negócio como arquivo não rastreado e pode commitá-lo sem querer. Decisão de fork: versionar ou ignorar. P **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`tooling-gates-hardening`](../../docs/features/tooling-gates-hardening/STATE.md):** `/founder/` em `.gitignore:310`. |

Não entraram: a linha do `/review` da branch que dizia que só a tabela de convites mostra o título da coluna de ações
(a de membros também mostra, `OrganizationMembersTable.tsx:88`, então o padrão não é `sr-only` nas outras), e a falta
de `LICENSE` nas skills `thinkui`, que é questão de origem das skills, não do produto.

### 🆕 Achados da PR #79 (2026-11-28)

Vindos das medições desta auditoria (CI, gates, `gh pr list`), da releitura em `48c4995` e dos artefatos das quatro
pastas novas (`docs/features/design-system-refresh/`, `design-refresh-followups/`, `design-refresh-polish/` e
`table-search-feedback/`, nos `review/review.md` e `test/report.md`).

**Veredito dos achados herdados da rodada anterior, um a um:**

| achado | veredito 2026-11-28 | evidência |
|--------|---------------------|-----------|
| os 23 "fechados na branch" | **21 fechados em `main`** pela PR #79; os outros dois (o "esqueci a senha" da landing e a porta do `start`) já estavam em `main` pela PR #78 | a branch é `main` desde `48c4995`; cada linha ganhou a nota "mergeada pela PR #79" |
| 🟢 tema do `Toaster` (era "mudou": do `useAlert` para o `Toaster`) | **fechado em `main`** (PR #79) | `forcedTheme ?? resolvedTheme` (`packages/design-system/components/ui/sonner.tsx:16-17`) |
| indicador de carregamento da `Table` (era "mudou") | **fechado em `main`** (PR #79) | os seis chamadores passam `loading` (ver [Tarefas diretas candidatas](#tarefas-diretas-candidatas)) |
| 🟢 menu móvel da landing (era "mudou": faltavam o toque fora e o foco) | **fechado em `main`** (PR #79) | `header/index.tsx:114-125` (toque fora) e `:88-99` (foco no `main` ou no botão do menu) |
| lacuna de seleção múltipla da `Table` (era "mudou") | **continua aberta**, como lacuna | a `Table` própria não tem seleção; nenhum fluxo pede |
| 🟢 `try/finally` sem `catch` do `ActionsMenu` | **fechado em `main`** (PR #79) | `action-menu.tsx:156` |
| 🟢 `pageSize` do `Table` sem acompanhar a prop | **fechado em `main`** (PR #79) | `table.tsx:155-162` |
| 🟢 `MetricStrip` de quatro itens no layout de três | **fechado em `main`** (PR #79) | `MetricStrip.tsx:24-27`; o `/test` mediu `123.456.789` numa linha de 390 a 1440 px |
| 🟢 nenhum layout com `themeColor` | **fechado em `main`** (PR #79) | `apps/app/app/layout.tsx:26`, `apps/web/app/[locale]/layout.tsx:24`; a barra do navegador ficou 🔒 sem aparelho |
| 🟢 `founder/` fora do `.gitignore` | **continua aberto**, virou o item 10 da fila | `.gitignore` sem `founder`; segunda aparição, sai da pergunta e vira tarefa (§5.1) com o padrão de ignorar, que cada fork desfaz se quiser versionar o plano |
| 🟡 a #77 do Dependabot vermelha | **continua aberto, fora da fila** | `verify` vermelho e conflito com `main` (`gh pr list`, 2026-11-28); trabalho na branch do Dependabot |
| 🟡 a #67 do Dependabot vermelha | **continua aberto, fora da fila** | `verify` e `e2e` vermelhos e conflito com `main`; causa das violações não lida |
| 🟡 `pnpm --filter email build` | **continua aberto**, estacionado como E21 | remedido nesta auditoria (ver [Gates](#gates-medidos-nesta-auditoria)) |
| 🟡 suíte do design system sob carga | **continua aberto, sem reprodução** | 232 de 232 nas duas execuções desta auditoria |
| 🟡 `Timeout starting forks runner` | **reproduzido de outra forma** | na primeira execução da linha do CI, `app#test` e `web#test` ficaram parados mais de 9 minutos sem saída e sem CPU, com os workers abertos, e foram encerrados (`exit 143`); a mesma suíte passou sozinha logo depois. Ver [Gates](#gates-medidos-nesta-auditoria) |
| 🟢 mais três testes da `app` instáveis sob carga | **continua aberto, sem reprodução** | 1427 de 1427 na execução isolada |
| 🟢 Shift+Tab num textarea longo sob a navbar | **continua não medível por leitura** | `textarea.tsx:17-20` chama `scrollIntoView` no foco; o E2E não cobre o cursor na última linha |
| 🔒 o `ignore` do `stripe` e as atualizações de segurança | **continua não confirmado** | `dependabot_security_updates` segue `disabled` (medido em 2026-11-28) |
| 🟢 os cinco da PR #74 | **dois mudaram, três continuam** | a tabela "vazia" antes de buscar **fechou** (os seis chamadores passam `loading`); o `Authorization` depois da recusa virou o item 5 da fila (`SignInForm.tsx:87-90`, `sign-in-form-client.tsx:55-57`); o duplo clique, o `Maximum call stack` e as constantes duplicadas continuam |
| 🟢 27 links mortos nos artefatos de `docs/features/` | **continua aberto, recontado: 28**, virou parte do item 4 da fila | o script da auditoria acha 28 links relativos mortos fora das pastas ignoradas (`e2e/` e `screenshots/`); a lista está em [Contradições](#contradições-doc--código) |
| os 4 "não medíveis por leitura" (header a 1024 px com marca longa, teste de Escape do `actionMenu` sob carga, badge `99+` do sino, Shift+Tab) | **continuam**; o do header é decisão de produto | nenhum dos arquivos mudou depois de `a0a4f36`, menos o teste do `actionMenu`, reescrito pela PR #79 e verde nas duas execuções |
| os 32 "continua aberto" da rodada anterior | **continuam abertos** | nenhum dos arquivos citados mudou depois de `a0a4f36`, então as âncoras e o veredito valem |

**Duas linhas antigas que mentiam por omissão,** na tabela [Achados abertos, reconferidos ou herdados](#-achados-abertos-reconferidos-ou-herdados):
o 🟡 do `findByStripeCustomerId` sem mapper e o 🟡 do `STRIPE_*` nos `.env.example` da app e da landing (A3) fecharam
na PR #76 (`stripe-customer-lookup-mapper` e `setup-docs-cleanup`) e seguiam listados como abertos. Reconferidos agora:
o método devolve `this.toDTO(live.id, live.data())` (`apps/api/(shared)/repositories/user.repository.ts:97`), e
`STRIPE` dá 0 ocorrências nos dois `.env.example`. As duas linhas ganharam a nota de fechamento.

**Novos:**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A linha do CI travou a suíte da `app` e da `web` numa execução local** | `pnpm turbo run lint typecheck test test:emulator --force`, primeira execução desta auditoria | Os dois `vitest run` abriram os workers e ficaram mais de 9 minutos sem saída e sem CPU, com load acima de 30 no início. Não há timeout na tarefa, então a linha não termina sozinha. É a forma mais grave do `Timeout starting forks runner` registrado antes. No CI cada job roda isolado e não se viu isso; localmente, quem roda a linha inteira pode esperar indefinidamente. P a M, sem causa lida |
| 🟢 **O paginador da `Table` anuncia "Página X de N" a cada tecla da busca** | `packages/design-system/components/ui/table.tsx:464` (`aria-live="polite"`) | Disputa com o anúncio da busca, que espera 500 ms (`:429-435`). Registrado pelo `/review` de `table-search-feedback` e deixado fora do escopo. P, item 9 da fila **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`small-runtime-fixes`](../../docs/features/small-runtime-fixes/STATE.md):** a região `sr-only` própria só fala ao navegar (`table.tsx:154`, `:483-484`). Sobrou o último anúncio guardado na região (achado novo). |
| 🟢 **A exclusão que falha nunca foi provocada no navegador** | `action-menu.tsx:156` (o `catch`) | Coberta só pelo teste de componente; o `/test` de `design-refresh-polish` não provocou a falha da API. Lacuna de teste, P |
| 🔒 **O "x" de limpar a busca só foi medido no Chrome** | `table.tsx:295` | O `handoff.md` de `table-search-feedback` registra o risco de um "x" a mais no Safari, e o `/test` só mediu o Chrome |
| 🟢 **Aviso de `script` no render da landing em `next dev`** | o script de tema injetado no render, relatado em `docs/features/design-refresh-followups/test/report.md:106-107` | "Encountered a script tag while rendering React component" aparece no overlay do Next em dev, antes da PR. Não aparece em build de produção pelo relato; não medido aqui. P |
| 🟢 **A nota `object-storage-costs` vence em 2026-12-14** | `specs/reference/research/object-storage-costs.md:7` | Prazo de revalidação em 16 dias. Nenhuma spec viva depende dela; revalidar só se o storage voltar à pauta |

Não entrou: o anúncio "Nenhum resultado para “termo”." enquanto a tela mostra o `emptyText` do chamador. O `/review` de
`table-search-feedback` recomendou manter, o `/test` mediu, e as duas frases são verdadeiras.

### 🆕 Achados da PR #81 (2026-11-28)

Vindos dos `analyze/plan.md`, `review/review.md` e `test/report.md` das seis pastas da
[seção de entregas da PR #81](#entregas-da-pr-81-2026-11-28), escritos na manhã contra o working tree e conferidos de
novo em `main` (`ebd8e54`) nesta auditoria. O `verify-email-strict-mode-pending`, que o `/test` de
`signup-email-verification` já acrescentou às [candidatas](#tarefas-diretas-candidatas), não se repete aqui.

**Medidos nesta auditoria (noite):**

| achado | veredito | evidência |
|--------|----------|-----------|
| 🟡 `Timeout starting forks runner` | **reproduzido duas vezes** na linha do CI, nenhuma execução inteira verde | ver [Gates](#gates-medidos-nesta-auditoria): na execução 1, `web#test` falhou com um teste preso 20 s e o erro do pool; na 3, `api#test` passou 2067 de 2067 e falhou pelo mesmo erro não tratado. Com `--concurrency=1`, `app`, `api` e o emulador passaram. Load de 16 a 73. Sobe de P a M: quem roda a linha do CI localmente não tem mais um verde confiável |
| 🔒 a imagem do CI de `tooling-gates-hardening` | **fechado** | `Image: ubuntu-26.04` nos seis jobs de `gh run 46202851809` |
| 🟢 a `emailVerificationCode` sem regra própria | **não é achado** | coberta pelo `allow read, write: if false` de `firestore.rules:32-33` |
| linhas com `logEvent(` fora de testes | **64**, eram 59 | as cinco novas são da confirmação por código e das rotas de saúde |
| 🟡 todos os "Novos" abaixo | **continuam abertos** | nenhum arquivo citado mudou entre a escrita (working tree) e `ebd8e54`, a não ser pelo próprio commit da rodada |

**Fechados em `main` pela PR #81** (a nota de fechamento está em cada linha antiga, confirmada nesta auditoria): o `typecheck` do `@repo/shared`, o `radix-ui: latest`, o `ubuntu-latest` do CI, o `RESEND_*` da
landing, a pasta `founder/`, o `Authorization` depois da recusa no login, os `POST` duplicados de sessão (de dois
para um, menos o Google da app), `getMergedUserFromIdToken`, o paginador que disputava com a busca, o `405` sem
`error.code` nas duas rotas de saúde, o segundo `<title>` do 404 da landing e sete linhas de
[Contradições](#contradições-doc--código). [`dev-runtime-resilience`](../../docs/features/dev-runtime-resilience/STATE.md) fechou depois o 🟡 da landing sem `NEXT_PUBLIC_FIREBASE_*` e o
`verify-email-strict-mode-pending`. De quebra, `auth-session-hygiene` fechou a gravação do cookie depois de
deslogar (`session-write-after-sign-out`, que o `/review` tinha proposto como backlog): o contador por evento do
observador (`packages/auth/provider.tsx:172`, `:380-382`) descarta a gravação de um evento já superado, e o `/test` mediu
o F9 sem cookie. E `signup-email-verification` fechou um achado que `auth-session-hygiene` acabara de registrar, o
cadastro que escrevia o `Authorization` mesmo com a sessão recusada: os dois formulários de cadastro não escrevem mais
o header (`git diff` de `SignUpFormClient.tsx` e `sign-up-form-client.tsx`).

**Novos:**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **Exportar e excluir a conta ficam bloqueados até confirmar o e-mail** | `apps/api/app/(routes)/account/export/route.ts:9` e `account/deletion/route.ts:20` (as duas com `requireCommonPanelApi`); a recusa em `apps/api/app/(guards)/common-panel.ts:90-99` | Com a Resend configurada, a conta comum que nunca confirmou recebe `403 AUTH_EMAIL_VERIFICATION_REQUIRED` também nas duas rotas de direitos do titular. O plano aceitou como risco; o `/review` recomendou liberar as duas no guard. Quem errou o e-mail no cadastro não consegue apagar a conta. P |
| 🟡 **A ROPA não registra a coleção `emailVerificationCode` nem o e-mail com o código** | `docs/ROPA.md` §4 (`:92`, `:97`) | A coleção guarda hashes do endereço e do código, salt e contadores, e é apagada na confirmação e na exclusão. O `/review` deixou para depois do commit de `docs-truth-sweep`, que mexe no mesmo trecho. P, só documento |
| 🟡 **A landing sem `NEXT_PUBLIC_FIREBASE_*` lança erro no cliente** | relatado em `docs/features/small-runtime-fixes/test/report.md:243-248` | Em build sem essas variáveis, o estado do `.env.example`, toda carga registra `Missing Firebase client configuration`, e 2 de 21 cargas de `48c4995` terminaram no error boundary. Contamina o `pnpm lighthouse` e contraria o modo degradado da `cycle-policy` §3. P a M **Fechado em `main` pela PR #81 (`ebd8e54`, 2026-11-28), por [`dev-runtime-resilience`](../../docs/features/dev-runtime-resilience/STATE.md):** sem configuração fora de dev, `packages/auth/client.ts:104-138` (`resolveClientConfig`) faz as assinaturas avisarem uma vez e notificarem `null`, e as ações lançam `AuthClientNotConfiguredError` (`:93`), traduzido nos 3 idiomas. O `/test` mediu o hero em 22 de 22 cargas, contra a tela de erro em 22 de 22 em `48c4995`. |
| 🟢 **Sem teto diário de envios do código** | `apps/api/(shared)/lib/email-verification-code.ts:13-15` | 5 tentativas por código e 5 envios por hora dão 25 palpites por hora, cerca de 600 por dia (1 em 1.700 num milhão). O `/review` sugeriu 20 envios em 24 h, que também limita o volume na caixa de quem teve o e-mail usado. P |
| 🟢 **O prazo de 10 minutos e o intervalo de 60 s estão duplicados entre API e tela** | `email-verification-code.ts:12`, `:14` e `apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx:25`, `:137-139` | Os valores batem hoje, e nenhum teste pega a divergência. O `/review` sugeriu levar as constantes para `@repo/shared`, como as de `passwordPolicy.ts`. P |
| 🟢 **`POST /auth/email-verification/send` ficou sem chamador no front** | `apps/api/app/(routes)/auth/email-verification/send/`; `packages/sdk/src/actions/auth/action.ts:218` (`sendEmailVerification`) | O cadastro passou a mandar o código; o link de verificação só sobra para a troca de e-mail, que usa outra rota. Pergunta 5 do plano; o `/review` recomendou não remover agora. P |
| 🟢 **A exclusão pelo admin não apaga o desafio do código** | `apps/api/app/(routes)/users/[id]/route.ts:185` (`DELETE`) | Arquiva o perfil e desativa a conta, mas deixa `emailVerificationCode/{uid}`, só com hashes e contadores. A exclusão pela própria pessoa apaga (`account-erasure.ts:238`). P |
| 🟢 **O 404 de segmento que não é idioma carrega a home inteira no payload** | `apps/web/app/[locale]/(home)/page.tsx:31` (o componente `Home`, sem o `ensureSupportedLocale` que o `generateMetadata` ganhou em `:22`) | `/favicon.ico` e `/api` trazem cerca de 50 KB de HTML da home (50.726 bytes medidos pelo `/develop`) que ninguém vê. P |
| 🟢 **A região `sr-only` do paginador guarda o último anúncio** | `packages/design-system/components/ui/table.tsx:154`, `:483-484` | Depois de navegar, a árvore de acessibilidade lista "Página 1 de 3" duas vezes (o texto visível e a região), e um leitor de tela no modo de navegação pode ler o par. O `/test` sugeriu esvaziar a região depois de alguns segundos. P |
| 🟢 **O `405` sem `error.code` segue nas outras 56 rotas** | o helper `apps/api/(shared)/lib/method-not-allowed.ts:10` só foi ligado em `health/route.ts:10-15` e `health/ready/route.ts:24-29` | A linha antiga do `405` fechou só para as duas rotas de saúde; os outros 56 dos 58 arquivos de rota seguem com o `405` vazio do Next. Ligar o helper custa uma linha por método em cada rota. P |
| 🟢 **`@repo/shared` usa `axios` e `@repo/internationalization` sem declarar** | `packages/shared/utils/helpers/formattedError.ts:1-3` (o `:3` importa por caminho relativo que atravessa pacote); `packages/shared/package.json` sem as duas dependências | Resolve hoje pelo `public-hoist-pattern[]=*`. O `typecheck` novo do pacote passa por causa disso, e um fork que mudar o hoist quebra o pacote. P |
| 🟢 **A `apps/app` valida `RESEND_*` sem enviar e-mail** | `apps/app/env.ts:1` (importa `@repo/email/keys`); `apps/app/.env.example:23-24` | Conferido: fora do `env.ts`, nenhum arquivo da app importa `@repo/email` nem lê `RESEND_*`; o envio do código é da API. É o espelho do item 8 da fila, que tirou a mesma coisa da landing. P |
| 🟢 **`FORKING.md` e `SETUP.md` divergem sobre o destino do formulário de contato** | `docs/FORKING.md:349` (diz `RESEND_FROM`) · `docs/SETUP.md:96` (diz `NEXT_PUBLIC_APP_SUPPORT_EMAIL`) | O código dá razão ao `SETUP.md`: a rota entrega em `supportInbox()` (`apps/api/app/(routes)/contact/route.ts:15`, `:33`), que lê a marca (`packages/email/index.ts:82`). P, só documento |
| 🟢 **O Google da app ainda grava a sessão duas vezes** | `apps/app/shared/lib/googleSignInApi.ts:85` e o observador do provider | Com tokens diferentes, a dedupe por ID token não pega. O `/test` de `auth-session-hygiene` mediu F4 = 2 `POST`. P a M |
| 🟢 **Sessão Firebase persistida sem cookie grava duas vezes na tela de login da app** | `apps/app/shared/hooks/useSignedInRedirect.ts:10-20` (`writeSessionCookie`) e o observador | Registrado pelo plano de `auth-session-hygiene`, fora do corte. Sem efeito visível; custa uma chamada. P |
| 🟢 **Um SSO velho aceito ainda troca o usuário depois de um login manual** | `packages/auth/provider.tsx:247` (`loginWithCustomToken`), `:361` (`adoptSharedSession`) | Se a carga achou cookie compartilhado de outra app e a pessoa entrou com outra conta antes de a rota responder, o `custom-token` aceito troca o usuário. O contador por evento só cobre o caso recusado. Exige cookie de outra app e login nesse intervalo; anterior à rodada. P |
| 🟢 **O contador de links mortos não é versionado** | o script vive nos planos de `docs-truth-sweep` (§8.1) e nesta auditoria, fora do repositório | Cada rodada reescreve o contador, e os números divergem: esta auditoria contou 28 com os blocos de código e `docs-truth-sweep` contou 21 renderizados. Se for versionado, o slug precisa manter o `U+FE0F` que o GitHub preserva em título com emoji, senão `README.md:55` e `:59` dão falso positivo. P |
| 🟢 **`SUBPROCESSORS.md:36` cita `packages/email/index.ts` com uma linha de folga** | `docs/SUBPROCESSORS.md:36` (`:77-80` e `:90-101`; os símbolos estão em `:78-81` e `:91`) | As duas caem no símbolo certo; o trecho já estava assim antes da rodada. P, só documento |
| 🟢 **A landing pede `/pt-br/-/icon.png` e recebe 404** | `errors-in-console` do Lighthouse nas 5 rodadas de `docs/features/dev-runtime-resilience/test/report.md:83-85`; os ícones ficam em `apps/web/app/[locale]/icon.png` e `apple-icon.png` | Quem pede o caminho com `-/` não foi identificado, nem se já acontece em `main`. Reprova o item de console do Lighthouse em toda medição da landing. P |
| 🟢 **A app sem `NEXT_PUBLIC_API_URL` chama a API na própria origem** | `apps/app/shared/lib/client.ts:4` (`process.env.NEXT_PUBLIC_API_URL as string`); a chamada que apareceu foi a de `useEmailLinkAvailability` (`SignInForm.tsx:48`) | Sem a variável, o SDK usa caminho relativo, e `GET /auth/sign-in/email-link` vai ao Next da app, que redireciona para o login. Falha silenciosa em vez de erro de configuração. Relatado pelo `/test` de `dev-runtime-resilience` (`test/report.md:144-145`). P |
| 🟢 **Em `next dev` sem as variáveis do Firebase, o login mostra o código cru do Firebase** | `packages/auth/client.ts:50` (`MOCK_CONFIG`), `:118` | O desenvolvimento segue com o app de fachada: o login vai à rede com a chave `mock`, volta com um código que o dicionário não conhece, e o toast mostra o texto cru. Pergunta P2 do plano de `dev-runtime-resilience`, que manteve o comportamento e sugeriu unificar dev com o modo degradado de produção. P |

**Insumo para a E17:** `small-runtime-fixes` mediu o LCP da home em celular, cinco rodadas cada, em worktrees
destacados: **4,01 s** de mediana em `6943ce9`, antes da PR #79, e **3,95 s** em `48c4995`, com load de 4 a 8 e as
cargas contaminadas pelo erro do Firebase acima (`docs/features/small-runtime-fixes/test/report.md:140-143`). A PR #79
não mudou o LCP de forma mensurável.

### 🆕 Achados da PR #82 (2026-11-29)

Conferidos em `main` (`ce3f847`) nesta auditoria. A PR mexeu em 141 arquivos fora de teste; um script descartável
cruzou essa lista com as linhas abertas desta seção e achou **89** que citam pelo menos um arquivo mexido, a maior parte
por âncora de documento (`PRE-PRODUCTION.md`, `SECURITY.md`, `FORKING.md`). As que citam código foram relidas uma a uma;
as de documento mantêm o veredito, com a âncora possivelmente deslocada.

**Medidos nesta auditoria:**

| achado | veredito | evidência |
|--------|----------|-----------|
| 🔴 CI de `main` vermelho no SHA de merge da PR #82 | **novo, bloqueante pela §3.1** | `gh run 46279956471`: `verify` falhou em `app#test` com `Test Files 177 passed`, `Tests 1614 passed` e `Errors 1`: `ReferenceError: window is not defined` em `react-dom` chamado por um `setTimeout` do `input-otp`, "originated in `__tests__/secondFactorChallenge.test.tsx`", depois do teardown. Os outros cinco jobs passaram, e os seis checks da PR também. **Reproduzido localmente:** o arquivo rodado sozinho dez vezes seguidas, com load entre 17 e 21, reprovou 1 vez (a nona) com o mesmo `window is not defined` e os 7 testes passando; nas outras nove passou. Na execução 3 dos gates abaixo a `apps/app` passou inteira. É a mesma família do achado antigo de `useListAuditEvents.test.tsx`. Correção provável: desmontar o componente ou usar temporizador falso no fim de cada teste do arquivo. P. Decisão em D1 |
| 🟡 `input-otp.tsx` é código morto | **fechado** (pela PR #81, reconhecido agora) | `packages/design-system/components/form/hookform/hookformInputOtp.tsx` importa o componente; a confirmação do e-mail por código (PR #81) e os dois diálogos do segundo fator (`AccountSecondFactorSetupDialog.tsx:266`, `AccountSecondFactorCodeDialog.tsx:114`) usam |
| 🟢 O cliente que fecha a conexão vira `[request] failed` | **fechado pela PR #82** | `packages/shared/utils/helpers/requestErrorReporter.ts:43` (`AbortError`, `ResponseAborted`) registra `[request] aborted` em `:76`, entregue com `observability-logging` |
| 🟡 Superfície não-guardada da API | **recontado**: 66 arquivos de rota, 45 com guard, 21 nus, 15 em `/auth/*` | `find "apps/api/app/(routes)" -name route.ts` e `grep -LE "require(CommonPanel\|OwnAccount\|Admin\|Plan\|Organization)Api"`. Os nus são os mesmos grupos do `docs/SECURITY.md`, com `auth/second-factor/verify` e `auth/sign-in/provider` entre os de `/auth/*` |
| 🟢 `docs/SECURITY.md:20` diz 64 arquivos e 43 com guard | **novo, doc × código** | o código tem 66 e 45; a conta de nus (21) e a lista de `/auth/*` (15) batem. Duas rotas com guard entraram depois da medição do documento. P, só documento |
| 🟢 O Google da app ainda grava a sessão duas vezes | **continua aberto, âncora mudou** | `googleSignInApi.ts` foi substituído por `apps/app/shared/lib/socialSignInApi.ts`, que grava em `:92`; o observador do provider segue. Não medido no navegador nesta rodada |
| 🟢 `FORKING.md` e `SETUP.md` divergem sobre o destino do formulário de contato | **continua aberto, ampliado** | além de `docs/FORKING.md:360-361` (entrega em `RESEND_FROM`), o `:27` diz que a `web` envia e-mail do formulário; a landing chama `POST /contact` da API |
| 🟡 Exportar e excluir a conta bloqueados até confirmar o e-mail | **continua aberto** | `account/export/route.ts:9` e `account/deletion/route.ts:20` seguem com `requireCommonPanelApi`; a recusa está em `apps/api/app/(guards)/common-panel.ts:89-100` |
| 🟡 A ROPA sem `emailVerificationCode` | **continua aberto** | `grep emailVerificationCode docs/ROPA.md` dá 0 |
| 🟢 Sem teto diário de envios do código | **continua aberto** | `apps/api/(shared)/lib/email-verification-code.ts:13-16`: só limite por hora |
| 🟢 A exclusão pelo admin não apaga o desafio do código | **continua aberto** | `users/[id]/route.ts` não cita `emailVerificationCode` |
| 🟢 A `apps/app` valida `RESEND_*` sem enviar e-mail | **continua aberto** | `apps/app/env.ts:1` |
| 🟢 `@repo/shared` usa `axios` e `@repo/internationalization` sem declarar | **continua aberto** | `packages/shared/package.json` não cita os dois |
| 🟢 O 404 de segmento carrega a home inteira | **continua aberto** | `apps/web/app/[locale]/(home)/page.tsx:31`, sem `ensureSupportedLocale` |
| 🟢 A região `sr-only` do paginador guarda o último anúncio | **continua aberto** | `packages/design-system/components/ui/table.tsx:483` |
| 🟢 A app sem `NEXT_PUBLIC_API_URL` chama a própria origem | **continua aberto** | `apps/app/shared/lib/client.ts:4` |
| 🟢 Código cru do Firebase em `next dev` sem variáveis | **continua aberto** | `MOCK_CONFIG` em `packages/auth/client.ts:59`, devolvido em `:127` |
| 🟡 `packages/auth/package.json:13` exporta `./client-ui` inexistente | **continua aberto** | o export segue e o arquivo não existe |
| 🟡 `apps/web` importa `@repo/auth` sem declarar | **continua aberto** | 8 arquivos importam; o `package.json` da `web` não declara |
| linhas com `logEvent(` fora de testes | **82**, eram 64 | o crescimento vem das cinco specs da PR #82 |

**Novos (dos artefatos da PR #82):** não foram reextraídos nesta rodada. Os `review/review.md` e `test/report.md` das
cinco pastas registram as pendências de cada entrega, e as que dependem de infra estão no `docs/PRE-PRODUCTION.md`
(itens 11, 12, 20 e 21), somadas às [Pendências vivas sem dono](#pendências-vivas-sem-dono).

### 🆕 Achados da PR #83 (2026-11-29)

Conferidos em `main` (`53e2732`) nesta auditoria. A PR mexeu em 14 arquivos fora de teste, todos do fluxo de cobrança;
um cruzamento com as linhas abertas desta seção e da [seção da PR #82](#-achados-da-pr-82-2026-11-29) não achou nenhuma
linha de código que cite um deles, então os vereditos herdados valem sem releitura, exceto os medidos abaixo.

**Medidos nesta auditoria:**

| achado | veredito | evidência |
|--------|----------|-----------|
| 🔴 CI de `main` vermelho no SHA de merge da PR #82 | **fechado como bloqueio** | a execução de merge da PR #83 (`gh run 46324928246`) passou nos seis jobs, e a linha inteira do CI passou aqui com `--force` (ver [Gates](#gates-medidos-nesta-auditoria)) |
| 🟡 O temporizador do `input-otp` que sobrevive a `secondFactorChallenge.test.tsx` | **continua aberto, virou tarefa direta** (`second-factor-test-timer`) | o arquivo não mudou desde `ce3f847`; o `afterEach` de `apps/app/__tests__/secondFactorChallenge.test.tsx:150` só chama `cleanup`. Dez execuções isoladas nesta auditoria passaram as dez, com load 14 a 16; na anterior, 1 de 10 reprovou. A instabilidade é rara, não sumiu. P |
| 🟢 `docs/SECURITY.md:20` diz 64 arquivos de rota e 43 com guard | **continua aberto, ampliado** | o código tem agora **67** e **46** (a PR #83 somou `payments/checkout/confirm`, com `requireCommonPanelApi`); os 21 nus seguem os mesmos. P, só documento |
| linhas com `logEvent(` fora de testes | **83**, eram 82 | a rota de confirmação registra a falha da Stripe ou do Firestore antes do 503 |
| 🟡 Os nove itens das tarefas diretas do `BACKLOG.md` | **continuam abertos** | a PR #83 não mexeu em nenhum dos arquivos citados. Relidos: `account/export/route.ts:9` e `account/deletion/route.ts:20` com `requireCommonPanelApi`; `grep emailVerificationCode docs/ROPA.md` → 0; `email-verification-code.ts:15` só com `VERIFICATION_CODE_SENDS_PER_HOUR`; `users/[id]/route.ts` sem `emailVerificationCode`; `apps/app/env.ts:1` importa `@repo/email/keys`; `packages/shared/package.json` sem `axios` nem `@repo/internationalization`; `docs/FORKING.md:360-361` com `RESEND_FROM` e `:27` dizendo que a `web` envia; `(home)/page.tsx:31` sem `ensureSupportedLocale`; `table.tsx:483-484` com a região `sr-only`; `apps/app/shared/lib/client.ts:4` com `as string`; `MOCK_CONFIG` em `packages/auth/client.ts:59`, devolvido em `:127`. O 404 do ícone em `/pt-br/-/icon.png` não foi medido: pede a landing de pé |

**Novos (dos artefatos da PR #83):**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Confirmar uma sessão antiga `unpaid` sobrescreve o estado pendente de uma sessão mais nova** | `apps/api/(shared)/lib/billing-sync.ts:379-383` (`syncCheckoutSession`) e `checkout-payment-state.ts` (`decideCheckoutPaymentWrite`), que compara só o carimbo de tempo | Registrado pelo `/review` de `checkout-return-sync`, sem ação. Só acontece com o id de uma sessão antiga colado à mão depois do TTL de 7 dias, porque o checkout recusa com 409 enquanto há pendência. P, se um dia valer a pena: comparar também o id da sessão |
| 🟢 **`docs/PAYMENTS.md` diz que o evento já gravado "vence", mas com carimbo igual a confirmação aplica por cima** | `docs/PAYMENTS.md`, seção "Confirmação na volta do checkout", item "Carimbo de tempo" | O efeito descrito (nada regride) se mantém, porque o estado vem do `retrieve`; a frase é que está imprecisa. P, só documento |
| 🟢 **O sinal de pronto da spec previa uma notificação na primeira ativação** | a spec arquivada, seção "Conferência da entrega"; `apps/api/(shared)/lib/subscription-notifications.ts:41-60` | Deriva já registrada na spec: a primeira ativação não avisa no sino por regra anterior, e o teste `billingSync.test.ts:278` trava isso. Não é achado de código, fica aqui só para quem procurar |

### 🆕 Achados da PR #84 (2026-11-29)

Conferidos em `main` (`554d832`) nesta auditoria. A PR mexeu em 11 arquivos fora de teste, todos do fluxo de cobrança; um
cruzamento com as linhas abertas desta seção e das seções das PRs #81 a #83 não achou nenhuma linha de código que cite um
deles, então os vereditos herdados valem sem releitura, exceto os medidos abaixo.

**Medidos nesta auditoria:**

| achado | veredito | evidência |
|--------|----------|-----------|
| 🟡 O temporizador do `input-otp` que sobrevive a `secondFactorChallenge.test.tsx` | **continua aberto** (tarefa direta `second-factor-test-timer`) | o arquivo não mudou desde `ce3f847`; o `afterEach` de `apps/app/__tests__/secondFactorChallenge.test.tsx:150` só chama `cleanup`. Dez execuções isoladas passaram as dez, com load 10 a 11. A instabilidade é rara, não sumiu |
| 🟢 `docs/SECURITY.md:20` diz 64 arquivos de rota e 43 com guard | **continua aberto** | o código segue com **67** e **46**, e os 21 nus são os mesmos (`find` e `grep -L` desta rodada); a PR #84 só mexeu em `payments/checkout/route.ts`, que já tinha guard. P, só documento |
| linhas com `logEvent(` fora de testes | **83**, sem mudança | a PR #84 não registrou evento novo |
| 🟡 Exportar e excluir a conta bloqueados até confirmar o e-mail | **continua aberto** | `account/export/route.ts:9` e `account/deletion/route.ts:20` com `requireCommonPanelApi` |
| 🟡 A ROPA sem `emailVerificationCode` | **continua aberto** | `grep -c emailVerificationCode docs/ROPA.md` → 0 |
| 🟢 Sem teto diário de envios do código; prazo e intervalo duplicados | **continuam abertos** | `apps/api/(shared)/lib/email-verification-code.ts:12-15`: só `VERIFICATION_CODE_SENDS_PER_HOUR`, e as constantes seguem só na API |
| 🟢 A exclusão pelo admin não apaga o desafio do código | **continua aberto** | `users/[id]/route.ts` não cita `emailVerificationCode` |
| 🟢 A `apps/app` valida `RESEND_*` sem enviar e-mail | **continua aberto** | `apps/app/env.ts:1` importa `@repo/email/keys` |
| 🟢 `@repo/shared` usa `axios` e `@repo/internationalization` sem declarar | **continua aberto** | `packages/shared/package.json` não cita os dois |
| 🟢 `FORKING.md` e `SETUP.md` divergem sobre o destino do formulário de contato | **continua aberto** | `docs/FORKING.md:360-361` com `RESEND_FROM`, e `:27` dizendo que a `web` envia |
| 🟢 O 404 de segmento carrega a home inteira | **continua aberto** | `apps/web/app/[locale]/(home)/page.tsx` chama `ensureSupportedLocale` só no `generateMetadata` (`:22`) |
| 🟢 A região `sr-only` do paginador guarda o último anúncio | **continua aberto** | `packages/design-system/components/ui/table.tsx:483` |
| 🟢 A app sem `NEXT_PUBLIC_API_URL` chama a própria origem | **continua aberto** | `apps/app/shared/lib/client.ts:4` com `as string` |
| 🟢 Código cru do Firebase em `next dev` sem variáveis | **continua aberto** | `MOCK_CONFIG` em `packages/auth/client.ts:59`, devolvido em `:127` |
| 🟡 `packages/auth/package.json:13` exporta `./client-ui` inexistente | **continua aberto** | o export segue e `packages/auth/client-ui.tsx` não existe |
| 🟡 `apps/web` importa `@repo/auth` sem declarar | **continua aberto** | `apps/web/package.json` não cita `@repo/auth` |
| 🟢 O 404 do ícone em `/pt-br/-/icon.png` | **não medido** | pede a landing de pé |

**Novos (dos artefatos da PR #84):**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O `STATE.md` da feature ficou com `review: in-progress` depois do merge** | `docs/features/checkout-trial-promotion-codes/STATE.md`, linha `review`; a nota do arquivo explica que o `/test` rodou antes dos commits | A PR foi mergeada, então os commits aconteceram, mas o registro diz o contrário. É o caso que a recomendação da E11 descreve: a auditoria, ao confirmar o merge, gravaria a linha `review` como `done` com o SHA. A skill não deixa a auditoria editar o `STATE.md` além do campo `spec:`, então a linha fica como está. Sem efeito no código |
| 🟢 **Cliente Stripe criado fora do fluxo não tira o teste grátis** | `apps/api/(shared)/lib/billing.ts:48-65` (`isTrialEligible`): perfil sem `stripeCustomerId` é elegível sem consultar a Stripe | O `/review` aceitou como regra do plano ("por perfil e por cliente Stripe"), e o `PAYMENTS.md` documenta que outra conta da mesma pessoa ganha outro teste. Registrado para quem procurar; não é tarefa |
| 🟢 **Sessão com teste volta `no_payment_required` e segue o caminho de pagamento aprovado** | `apps/api/(shared)/lib/billing-sync.ts:379` e `webhooks/payments/route.ts:117` só tratam `unpaid` como pendente | Confirmado por leitura no `/review`; o comportamento real da Stripe só se prova na sandbox, e o roteiro está no item 12 do `PRE-PRODUCTION.md` (`:818-840`). Soma à pendência 38 |

### 🆕 Achados da PR #85 (2026-11-30)

Conferidos em `main` (`cd94753`) nesta auditoria. A PR mexeu em 63 arquivos fora de teste. Entre os arquivos citados pelas
linhas abertas das seções das PRs #81 a #84, ela só mexeu em `docs/ROPA.md` (na linha do `auditEvent`, não na do código de
confirmação) e em `docs/FORKING.md` (o trecho do contato desceu); os vereditos abaixo foram remedidos um a um.

**Medidos nesta auditoria:**

| achado | veredito | evidência |
|--------|----------|-----------|
| 🟡 Exportar e excluir a conta bloqueados até confirmar o e-mail | **continua aberto** | `account/export/route.ts:9` e `account/deletion/route.ts:20` com `requireCommonPanelApi` |
| 🟡 O temporizador do `input-otp` que sobrevive a `secondFactorChallenge.test.tsx` | **continua aberto** (tarefa direta `second-factor-test-timer`) | o arquivo não mudou desde `ce3f847`; o `afterEach` de `:150` só chama `cleanup` |
| 🟡 A ROPA sem `emailVerificationCode` | **continua aberto** | `grep -c emailVerificationCode docs/ROPA.md` → 0 |
| 🟢 Sem teto diário de envios do código; prazo e intervalo duplicados | **continuam abertos** | `apps/api/(shared)/lib/email-verification-code.ts:12-15`, só `VERIFICATION_CODE_SENDS_PER_HOUR` |
| 🟢 A exclusão pelo admin não apaga o desafio do código | **continua aberto** | `users/[id]/route.ts` não cita `emailVerificationCode` |
| 🟢 A `apps/app` valida `RESEND_*` sem enviar e-mail | **continua aberto** | `apps/app/env.ts:1` importa `@repo/email/keys` |
| 🟢 `@repo/shared` usa `axios` e `@repo/internationalization` sem declarar | **continua aberto** | `packages/shared/package.json` não cita os dois |
| 🟢 `FORKING.md` e `SETUP.md` divergem sobre o destino do formulário de contato | **continua aberto, âncora mudou** | `docs/FORKING.md:403-404` (entrega em `RESEND_FROM`, era `:360-361`), `:542` e `:652` dizem o mesmo; `:27` ainda diz que a `web` envia |
| 🟢 O 404 de segmento carrega a home inteira | **continua aberto** | `apps/web/app/[locale]/(home)/page.tsx` chama `ensureSupportedLocale` só no `generateMetadata` (`:22`) |
| 🟢 A região `sr-only` do paginador guarda o último anúncio | **continua aberto** | `packages/design-system/components/ui/table.tsx:483` |
| 🟢 A app sem `NEXT_PUBLIC_API_URL` chama a própria origem | **continua aberto** | `apps/app/shared/lib/client.ts:4` com `as string` |
| 🟢 Código cru do Firebase em `next dev` sem variáveis | **continua aberto** | `MOCK_CONFIG` em `packages/auth/client.ts:59`, devolvido em `:127` |
| 🟡 `packages/auth/package.json:13` exporta `./client-ui` inexistente | **continua aberto** | o export segue e `packages/auth/client-ui.tsx` não existe |
| 🟡 `apps/web` importa `@repo/auth` sem declarar | **continua aberto** | `apps/web/package.json` não cita `@repo/auth` |
| 🟢 `docs/SECURITY.md:20` diz 64 arquivos de rota e 43 com guard | **continua aberto, ampliado** | o código tem agora **69** e **48** (a PR #85 somou `account/activity`, com `requireCommonPanelApi`, e `entities/[id]/restore`, com `requireOrganizationApi`); os 21 nus seguem os mesmos. P, só documento |
| linhas com `logEvent(` fora de testes | **86**, eram 83 | as três novas vêm das rotas da PR #85 |
| 🟢 O 404 do ícone em `/pt-br/-/icon.png` | **não medido** | pede a landing de pé |
| 🟢 O `STATE.md` com `review: in-progress` depois do merge (PR #84) | **continua aberto** | a linha de `checkout-trial-promotion-codes` não mudou; a skill não deixa a auditoria editar o `STATE.md` além do `spec:` |

**Novos (dos artefatos da PR #85):**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O arquivamento pelo `--sync` não escreve no `CHANGELOG.md`** | `.claude/skills/spec-audit/SKILL.md:123-160` (§4.1); o passo 6 do `CHANGELOG.md` só existe no §4.2 (`:212`) | Registrado pelo `/review` de `core-versioning-fork-updates`, sem correção por decisão do orquestrador. Uma spec entregue que ninguém fechou e que o `--sync` arquivar some do changelog. Nesta rodada não aconteceu (nenhum arquivamento), mas o caminho existe. Tarefa direta P: o §4.1 chamar o passo 6 do §4.2 |
| 🟢 **A checagem de fork depende do `name` literal `next-forge`** | `.claude/skills/spec-audit/SKILL.md:213`; `package.json:8` | Observação do `/test` de `core-versioning-fork-updates`: um fork que não trocou o `name` escreve no changelog do core, e um core que renomear o pacote faz o passo pular sem aviso. Sem ação agora |
| 🟢 **Os cinco `STATE.md` da PR #85 têm `branch: -`** | `docs/features/{organization-event-notifications,undo-delete,unsaved-changes-guard,account-activity-history,core-versioning-fork-updates}/STATE.md` | A linha `review` de cada um registra os commits em `feat/cycle-backlog-2026-11-30`, mas o campo `branch` ficou vazio. Soma à E11 |
| 🟢 **O `Sheet` do menu lateral no celular não fecha ao navegar** | registrado em `docs/features/unsaved-changes-guard/test/report.md:97-100` | Anterior à PR #85: tocar num item do menu com o formulário limpo também deixa o `Sheet` aberto depois de navegar. P, pede emulação de toque no `/test` |
| 🟢 **O foco vai para o `body` quando o diálogo de "Sair sem salvar?" abre a partir de um item que some** | o "Minha conta" do `ProfileDropdown.tsx:83`, relatado no `/test` de `unsaved-changes-guard` | Ao fechar o diálogo, o foco não volta a um elemento visível. Afeta teclado e leitor de tela nesse caminho. P |

### 🆕 Achados da PR #86 (2026-11-30)

Conferidos em `main` (`f1e2a8e`) na rodada da tarde. A PR mexeu em 11 arquivos de código e teste: o guard do painel
comum, as rotas de exportar e excluir, a tela `/confirm-email`, o dicionário dela e os testes. Entre os arquivos citados
pelas linhas abertas das seções das PRs #81 a #85, ela só mexeu no `ConfirmEmailClient.tsx` (a tela passou a receber a
seção de direitos do titular); os vereditos abaixo foram remedidos um a um.

**Medidos nesta auditoria:**

| achado | veredito | evidência |
|--------|----------|-----------|
| 🟡 Exportar e excluir a conta bloqueados até confirmar o e-mail | **fechado pela PR #86** | `requireAccountDataRightsApi` em `apps/api/app/(guards)/common-panel.ts:222`, usado em `account/export/route.ts:9` e `account/deletion/route.ts:21`. Ver [Entrega da PR #86](#entrega-da-pr-86-2026-11-30) |
| 🟡 O temporizador do `input-otp` que sobrevive a `secondFactorChallenge.test.tsx` | **continua aberto**, agora a #1 da fila | o arquivo não mudou desde `ce3f847`; o `afterEach` de `:150` só chama `cleanup`. A causa ficou identificada lendo o `input-otp` 1.4.2: três `setTimeout` (0, 10 e 50 ms) por mudança de valor, sem cancelamento no desmonte. Ver [Ordem recomendada](#ordem-recomendada) |
| 🟡 A ROPA sem `emailVerificationCode` | **continua aberto** | `grep -c emailVerificationCode docs/ROPA.md` → 0 |
| 🟢 Sem teto diário de envios do código; prazo e intervalo duplicados | **continuam abertos** | `apps/api/(shared)/lib/email-verification-code.ts:12-15`, só `VERIFICATION_CODE_SENDS_PER_HOUR`; a tela repete `CODE_TTL_MINUTES = 10` em `ConfirmEmailClient.tsx:25`, e o intervalo de 60 s chega pela API |
| 🟢 A exclusão pelo admin não apaga o desafio do código | **continua aberto** | o `DELETE` de `users/[id]/route.ts:185` não cita `emailVerificationCode`; a exclusão pela própria pessoa apaga (`account-erasure.ts:245`) |
| 🟢 A `apps/app` valida `RESEND_*` sem enviar e-mail | **continua aberto** | `apps/app/env.ts:1` importa `@repo/email/keys`; `apps/app/.env.example:23-24` |
| 🟢 `@repo/shared` usa `axios` e `@repo/internationalization` sem declarar | **continua aberto** | `formattedError.ts:1-3`; `packages/shared/package.json` não cita os dois |
| 🟢 `FORKING.md` e `SETUP.md` divergem sobre o destino do formulário de contato | **continua aberto, e o `FORKING.md` diverge de si mesmo** | `docs/FORKING.md:208` e `:534` dizem `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, como o `SETUP.md:96` e o código; `:403-404`, `:542` e `:652` dizem `RESEND_FROM`; `:27` ainda diz que a `web` envia e-mail do formulário |
| 🟢 O 404 de segmento carrega a home inteira | **continua aberto** | `apps/web/app/[locale]/(home)/page.tsx` chama `ensureSupportedLocale` só no `generateMetadata` (`:22`); o `Home` de `:31` não chama |
| 🟢 A região `sr-only` do paginador guarda o último anúncio | **continua aberto** | `packages/design-system/components/ui/table.tsx:483` |
| 🟢 O 404 do ícone em `/pt-br/-/icon.png` | **continua aberto, não medido** | os ícones seguem em `apps/web/app/[locale]/icon.png` e `apple-icon.png`; nenhum `-/` aparece em `apps/web/app` nem em `apps/web/shared`. Pede a landing de pé |
| 🟢 A app sem `NEXT_PUBLIC_API_URL` chama a própria origem | **continua aberto** | `apps/app/shared/lib/client.ts:4` com `as string` |
| 🟢 Código cru do Firebase em `next dev` sem variáveis | **continua aberto** | `MOCK_CONFIG` em `packages/auth/client.ts:59`, devolvido em `:127` |
| 🟢 O arquivamento pelo `--sync` não escreve no `CHANGELOG.md` | **continua aberto** | o passo do changelog só existe no §4.2 (`.claude/skills/spec-audit/SKILL.md:212`); nesta rodada não houve arquivamento, então o caminho não foi exercido |
| 🟡 `packages/auth/package.json:13` exporta `./client-ui` inexistente | **continua aberto** | o export segue e `packages/auth/client-ui.tsx` não existe |
| 🟡 `apps/web` importa `@repo/auth` sem declarar | **continua aberto** | `apps/web/package.json` não cita `@repo/auth` |
| 🟢 `docs/SECURITY.md:20` diz 64 arquivos de rota e 43 com guard | **continua aberto, ampliado** | o código segue com **69** arquivos de rota (a PR #86 não criou rota). Com o guard novo, a regra que o próprio documento publica em `:22-23` (`grep -LE "require(CommonPanel\|OwnAccount\|Admin\|Plan\|Organization)Api"`) passou a dar **23** nus, porque não conhece `requireAccountDataRightsApi`; somando o guard ao padrão, voltam os mesmos **21**. Ver a linha nova abaixo |
| linhas com `logEvent(` fora de testes | **86**, sem mudança | a PR #86 não registrou evento novo |
| 🟢 O `STATE.md` com `review: in-progress` depois do merge (PR #84) | **continua aberto** | a linha de `checkout-trial-promotion-codes` não mudou |

**Novos (dos artefatos da PR #86 e da releitura desta rodada):**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **A documentação dos guards não conhece `requireAccountDataRightsApi`** | `docs/SECURITY.md:36-42` (diz "um dos cinco guards" e lista cinco), `:216` (diz que a conta não confirmada recebe `403` "em toda rota do `requireCommonPanelApi`", sem citar a exceção), `:22-23` (a regra de contagem); `apps/api/CLAUDE.md:12` (lista de guards que o agente lê ao criar rota) | Quem lê o `SECURITY.md` acha que exportar e excluir exigem e-mail confirmado, e quem roda a contagem do documento acha duas rotas nuas a mais. P, só documento: uma linha na lista, uma frase no `:216` e o guard no padrão do `grep` |
| 🟢 **Conta não confirmada sem senha não consegue excluir a conta** | `account/deletion/route.ts` responde `ACCOUNT_DELETION_REAUTH_UNSUPPORTED`; critério 12 do `docs/features/unverified-account-data-rights/test/report.md` | Só acontece com login social cujo e-mail o provedor não confirmou; coberto pelo teste de rota com mock, nunca percorrido. A pessoa ainda exporta os dados e pode pedir a exclusão pelo canal de privacidade. Registrado para quem procurar; não é tarefa |
| 🟢 **O gatilho da seção em `/confirm-email` não indica que expande** | `ConfirmEmailDataRights.tsx` (botão `ghost` sem ícone); observação do `/test` | O texto basta para entender a ação. Polimento, P |
| 🟢 **A branch da PR #86 fora do padrão e viva no remoto** | `feat/unverified-account-data-rights` (`git ls-remote`); o `STATE.md` grava esse nome | Soma à E11, como a da PR #85 |

### 🆕 Achados da PR #87 (2026-11-30)

Conferidos em `main` (`e0932a1`) nesta auditoria. A PR mexeu em 18 arquivos de código, teste e documento: a biblioteca, o
mapper e o repositório do código de confirmação, a tela `/confirm-email`, o setup de teste da `app`, o helper novo do
`@repo/shared`, as traduções, o `docs/SECURITY.md` e o `docs/PRE-PRODUCTION.md`. Entre os arquivos citados pelas linhas
abertas das seções das PRs #81 a #86, ela só mexeu no `ConfirmEmailClient.tsx` e no `docs/SECURITY.md` (na linha `:216`,
que o achado do guard novo cita); os vereditos abaixo foram remedidos um a um.

**Medidos nesta auditoria:**

| achado | veredito | evidência |
|--------|----------|-----------|
| 🟡 O temporizador do `input-otp` que sobrevive a `secondFactorChallenge.test.tsx` | **fechado pela PR #87** | `afterAll` em `apps/app/vitest.setup.ts:14-23`; a suíte da `app` fechou 186 de 186 arquivos sem `Errors` nos gates desta rodada |
| 🟢 Sem teto diário de envios do código; prazo e intervalo duplicados | **fechado pela PR #87** | `VERIFICATION_CODE_SENDS_PER_DAY` em `email-verification-code.ts:17`; prazo e intervalo em `packages/shared/utils/helpers/emailVerificationCode.ts`, importados pela API e pela tela |
| 🟡 A ROPA sem `emailVerificationCode` | **continua aberto, ampliado** | `grep -c emailVerificationCode docs/ROPA.md` → 0. A linha nova precisa citar também `dailyWindowStartedAt` e `sendsInDailyWindow`, que a PR #87 pôs no documento. Tarefa 2 da fila |
| 🟢 A exclusão pelo admin não apaga o desafio do código | **continua aberto** | o `DELETE` de `users/[id]/route.ts:185` não chama `purgeByUid`; a exclusão pela pessoa (`account-erasure.ts:245`) e a confirmação (`auth/email-verification/code/confirm/route.ts:97`) apagam. Tarefa 1 |
| 🟢 A `apps/app` valida `RESEND_*` sem enviar e-mail | **continua aberto** | `apps/app/env.ts:1`, `:10`; `apps/app/.env.example:23-24`; fora do `env.ts`, nenhum arquivo da app importa `@repo/email`. Tarefa 8 |
| 🟢 `@repo/shared` usa `axios` e `@repo/internationalization` sem declarar | **continua aberto** | `formattedError.ts:1-2`; `packages/shared/package.json` só tem `devDependencies` de tipos e o `peerDependencies` de `react`. Tarefa 7 |
| 🟢 `FORKING.md` e `SETUP.md` divergem sobre o destino do formulário de contato | **continua aberto** | `docs/FORKING.md:208` e `:534` dizem `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, como o `SETUP.md:96`; `:403-404`, `:542` e `:652` dizem `RESEND_FROM`; `:27` diz que a `web` envia. Tarefa 8 |
| 🟢 O 404 de segmento carrega a home inteira | **continua aberto** | `(home)/page.tsx:22` chama `ensureSupportedLocale` no `generateMetadata`; o `Home` de `:31` não chama. Tarefa 9 |
| 🟢 A região `sr-only` do paginador guarda o último anúncio | **continua aberto** | `table.tsx:483`. Tarefa 10 |
| 🟢 O 404 do ícone em `/pt-br/-/icon.png` | **continua aberto, não medido** | nenhum `-/` em `apps/web/app` nem em `apps/web/shared`; pede a landing de pé. Tarefa 13 |
| 🟢 A app sem `NEXT_PUBLIC_API_URL` chama a própria origem | **continua aberto** | `apps/app/shared/lib/client.ts:4`. Tarefa 11 |
| 🟢 Código cru do Firebase em `next dev` sem variáveis | **continua aberto** | `MOCK_CONFIG` em `packages/auth/client.ts:59`, devolvido em `:127`. Tarefa 12 |
| 🟢 O arquivamento pelo `--sync` não escreve no `CHANGELOG.md` | **continua aberto** | o §4.1 da skill não tem o passo; o passo 6 só existe no §4.2 (`.claude/skills/spec-audit/SKILL.md:212`). Nesta rodada não houve arquivamento. Tarefa 14 |
| 🟡 `packages/auth/package.json:13` exporta `./client-ui` inexistente | **continua aberto** | o export segue, `packages/auth/client-ui.tsx` não existe, e nenhum arquivo importa `@repo/auth/client-ui`. Entrou na tarefa 7 |
| 🟡 `apps/web` importa `@repo/auth` sem declarar | **continua aberto** | `apps/web/package.json` não cita `@repo/auth`; 24 arquivos de `apps/web` importam. Entrou na tarefa 7 |
| 🟢 A documentação dos guards não conhece `requireAccountDataRightsApi` | **continua aberto** | nenhuma ocorrência em `docs/SECURITY.md` nem em `apps/api/CLAUDE.md`; o `:20` segue com 64 e 43. No código: 69 arquivos de rota em `apps/api/app/(routes)`, 48 com um dos seis guards, 21 nus; o `grep` que o documento publica dá 23. Tarefa 6 |
| 🟢 O `Sheet` do menu lateral no celular não fecha ao navegar | **continua aberto** | anterior à PR #85, medido no `/test` de `unsaved-changes-guard`; o `Sidebar.tsx` da app não fecha o `openMobile` ao navegar. Tarefa 4 |
| 🟢 O foco vai para o `body` quando o diálogo de "Sair sem salvar?" abre a partir de um item que some | **continua aberto** | `handleCloseAutoFocus` em `UnsavedChangesProvider.tsx` só devolve o foco se a origem existir. Tarefa 5 |
| linhas com `logEvent(` fora de testes | **86**, sem mudança | a PR #87 não registrou evento novo |
| 🟢 O `STATE.md` com `review: in-progress` depois do merge (PR #84) | **continua aberto** | a linha de `checkout-trial-promotion-codes` não mudou |

**Novos (dos artefatos da PR #87 e da releitura desta rodada):**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Com o teto atingido em outra aba, a tela de confirmação deixa o botão habilitado** | `useEmailVerificationCode.ts:67-68` (o `onError` do envio só mostra o toast; o do confirmar invalida o status em `:91-93`); relatado no "Follow-up" de `docs/features/email-code-daily-cap/test/report.md:126-132` | Anterior à PR #87, mas ela piorou o caso: a mensagem do limite deixou de dizer "na última hora" e agora não traz prazo, então a pessoa só vê quanto esperar depois de recarregar. P. Tarefa 3 |
| 🟢 **Duas tarefas diretas na mesma branch e na mesma PR** | `docs/features/second-factor-test-timer/STATE.md` e `email-code-daily-cap/STATE.md` (notas); a PR #87 | A tarefa 1 começou numa branch, a 3 entrou no mesmo working tree antes dos commits, e o `/review` renomeou a branch para a segunda. O plano de commits ficou num `review.md` só. Funcionou, mas o `STATE.md` da primeira aponta para o plano da segunda. Sem ação; soma à E11 |
| 🟢 **A branch da PR #87 fora do padrão e viva no remoto** | `feat/email-code-daily-cap` (`git ls-remote`); os dois `STATE.md` gravam `branch: -` | Soma à E11, como as das PRs #85 e #86 |

### 🆕 Achados da rodada `fix/cycle-backlog-2026-12-01`

Lidos nos artefatos das quatro features desta rodada (`review/review.md` e `test/report.md`) e conferidos no working
tree da branch, ainda sem merge. As âncoras valem para esse working tree. A branch entrou em `main` pela PR #88
(`7e250fa`); o veredito de cada linha, com as âncoras de `main`, está em
[Achados da PR #88](#-achados-da-pr-88-2026-12-01).

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **Sem `NEXT_PUBLIC_API_URL`, a pessoa com sessão no navegador entra em laço no login** | `apps/app/shared/hooks/useSignedInRedirect.ts:57`, `:89` (grava o cookie e navega para o painel); o layout autenticado não confirma a sessão sem a URL e devolve ao login; o proxy já parou de devolver (`apps/app/proxy.ts:270-272`). Medido no `/test` de `small-runtime-fixes-2` (`test/report.md:123-128`: mais de 60 voltas em 12 s, critério C3 ❌) | A tela de login pisca sem parar e não dá para usar. **Tarefa direta nova, `app-api-url-client-loop`**, P: o hook não navega (e desloga o cliente) com a URL vazia, ou o `POST /api/auth/session` da app recusa gravar o cookie sem ela e o hook cai no ramo `failed` que já existe; um teste do hook com a URL vazia, provando que nada navega, fecha o caso (`test/report.md:134-140`). É o que falta da tarefa 11 |
| 🟡 **Com a URL configurada e a API fora do ar, o mesmo laço** | o layout recebe erro em `/auth/me` e manda para o login, e o proxy, lendo a sessão como `"unknown"`, manda de volta para casa, que é a decisão de `packages/auth/types.ts:46-48`; registrado em `docs/features/small-runtime-fixes-2/review/review.md:154-155`, `:170-173` | Não medido no `/test`. Fechar pede decidir o que o proxy faz com uma sessão que a API não confirma, o que é desenho de auth. **Precisa de decisão** (D5) |
| 🟢 **O `DELETE` do admin não apaga `userSecondFactor`** | `apps/api/app/(routes)/users/[id]/route.ts:186` (o `DELETE` passou a apagar o código em `:242`, mas não o segundo fator); a exclusão pela pessoa apaga (`apps/api/(shared)/lib/account-erasure.ts:246`); registrado em `docs/features/email-code-followups/review/review.md:38-40` | O segredo TOTP e os códigos de recuperação de uma conta excluída pelo admin ficam no Firestore. P, mesmo molde da tarefa 1 |
| 🟢 **A ROPA não cita `userSecondFactor`** | `docs/ROPA.md` (nenhuma ocorrência; a tarefa 2 pôs `emailVerificationCode` em `:92-95`); `docs/features/email-code-followups/test/report.md:116-117` | Coleção com dado pessoal fora do registro de tratamento. P, só documento; depende do achado anterior para a retenção |
| 🟢 **A confirmação pelo link não apaga o documento do código** | `apps/api/app/(routes)/auth/email-verification/confirm/route.ts:96` (registra a verificação e responde, sem `purgeByUid`); a ROPA já declara o caso (`docs/ROPA.md:95`) | O documento fica até a exclusão da conta. P |
| 🟢 **`/favicon.ico` e `/api` na landing dão o 404 padrão do Next, em inglês e sem `lang`** | `docs/features/small-runtime-fixes-2/test/report.md:71`, `:99-100`; consequência da tarefa 9 em `apps/web/app/[locale]/(home)/page.tsx` | Antes vinha a home inteira, o que era pior; agora o 404 sem idioma não usa o `not-found.tsx` localizado. P |
| 🟢 **Seletor `[data-sidebar="trigger"]` duplicado** | `packages/design-system/components/ui/sidebar.tsx:226` e `SIDEBAR_TRIGGER` em `apps/app/shared/providers/UnsavedChangesProvider.tsx:35`; `docs/features/app-shell-nav-and-focus/review/review.md:29` | Se o atributo mudar no design system, o fallback de foco do provider para de achar o gatilho sem nenhum teste falhar. P |
| 🟢 **A landing tem o mesmo padrão de URL opcional da API** | `apps/web/shared/lib/client.ts:4` (`process.env.NEXT_PUBLIC_API_URL as string`); fora do escopo da tarefa 11 (`docs/features/small-runtime-fixes-2/analyze/plan.md:124`, `develop/handoff.md:75`) | Na landing a variável é opcional, então a correção pede decidir o que cada tela faz sem ela. P |

### 🆕 Achados da PR #88 (2026-12-01)

Conferidos em `main` (`7e250fa`) nesta auditoria. A PR mexeu em 33 arquivos de código, teste, manifesto e documento. As
linhas abertas das PRs #85 a #87 que ela fechou estão em [Entregas da PR #88](#entregas-da-pr-88-2026-12-01) e na tabela
de [Tarefas diretas entregues](#tarefas-diretas-entregues-sem-spec); abaixo, o veredito das linhas que a rodada
`fix/cycle-backlog-2026-12-01` abriu e das que seguiam abertas.

**Medidos nesta auditoria:**

| achado | veredito | evidência |
|--------|----------|-----------|
| 🟡 Sem `NEXT_PUBLIC_API_URL`, a pessoa com sessão no navegador entra em laço no login | **continua aberto** (tarefa 3 da fila) | `apps/app/shared/hooks/useSignedInRedirect.ts:71-89` grava o cookie e navega sem olhar a URL; o proxy parou de devolver (`apps/app/proxy.ts:273`, `:279`); C3 ❌ em `docs/features/small-runtime-fixes-2/test/report.md:39` |
| 🟡 Com a URL configurada e a API fora do ar, o mesmo laço | **continua aberto, estacionado** (E25) | `packages/auth/types.ts:47`, `:54`; nenhuma mudança no layout autenticado |
| 🟢 O `DELETE` do admin não apaga `userSecondFactor` | **continua aberto** (tarefa 1) | o `DELETE` (`users/[id]/route.ts:186`) só apaga o código (`:241-247`); a exclusão pela pessoa apaga os dois (`account-erasure.ts:245-246`) |
| 🟢 A ROPA não cita `userSecondFactor` | **continua aberto** (tarefa 1) | `grep -c userSecondFactor docs/ROPA.md` → 0 |
| 🟢 A confirmação pelo link não apaga o documento do código | **continua aberto** (tarefa 2) | `auth/email-verification/confirm/route.ts:96` só registra a verificação; `docs/ROPA.md:95` descreve a sobra |
| 🟢 `/favicon.ico` e `/api` na landing dão o 404 padrão do Next, em inglês | **continua aberto, não medido** (tarefa 4) | `apps/web/app/` sem `not-found.tsx` na raiz; `favicon.ico` fora do matcher (`apps/web/proxy.ts:61`). Pede a landing de pé |
| 🟢 Seletor `[data-sidebar="trigger"]` duplicado | **continua aberto** (tarefa 5) | `packages/design-system/components/ui/sidebar.tsx:226`, `:298`; `UnsavedChangesProvider.tsx:35` |
| 🟢 A landing tem o mesmo padrão de URL opcional da API | **continua aberto** (tarefa 8) | `apps/web/shared/lib/client.ts:4`; `apps/web/env.ts:16` com `optional()` |
| 🟢 O gatilho da seção em `/confirm-email` não indica que expande (PR #86) | **continua aberto**, polimento | fora da fila |
| 🟢 A checagem de fork depende do `name` literal `next-forge` | **continua aberto**, sem ação | `package.json:8`; `.claude/skills/spec-audit/SKILL.md:220-221` |
| 🟢 O `STATE.md` com `review: in-progress` depois do merge (PR #84) | **continua aberto** | a linha de `checkout-trial-promotion-codes` não mudou; soma à E11 |
| linhas com `logEvent(` fora de testes | **87**, eram 86 | o `admin-user-delete-code-purge-failed` novo do `DELETE` do admin (`users/[id]/route.ts:244`) |

**Novos (dos artefatos da PR #88 e da releitura desta rodada):**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **O `formattedError.ts` importa o dicionário por caminho relativo** | `packages/shared/utils/formattedError.ts:3` (`../../../internationalization/translations/global`); o pacote já declara `@repo/internationalization` (`packages/shared/package.json:15`), que exporta `./translations/global` (`packages/internationalization/package.json:11`) | Atravessa a fronteira de pacote pelo disco: funciona porque os dois moram no mesmo monorepo, e quebra se o pacote for consumido de outro lugar. Pergunta 2 do plano de `docs-and-manifest-hygiene`, adiada para o `--sync`. P. Tarefa 6 |
| 🟢 **O `AUTH-PANEL.md` não conhece `requireAccountDataRightsApi`** | `docs/AUTH-PANEL.md:44` (diagrama dos guards) e `:60` (conta da própria pessoa); `grep -c AccountDataRights docs/AUTH-PANEL.md` → 0 | O `SECURITY.md` e o `apps/api/CLAUDE.md` já listam o guard, e este documento fica para trás. Pergunta 3 do mesmo plano. P, só documento. Tarefa 7 |
| 🟢 **A PR #88 entrou com uma feature em `test: blocked`** | `docs/features/small-runtime-fixes-2/STATE.md` (C3 ❌) | Não é regressão: o laço já existia antes da branch, e a parte entregue do item 11 tem teste. Mas a PR não deixa isso visível no título nem no `CHANGELOG.md`. Registro; soma à E11 |

### 🆕 Achados da rodada `fix/cycle-backlog-2026-12-02`

Lidos nos artefatos das três features da rodada e conferidos no working tree da branch, ainda sem merge. As âncoras valem
para esse working tree, salvo quando citam `main`.

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **A raiz da landing ignora o idioma escolhido** | `route()` em `apps/web/proxy.ts:140-158`: sem idioma no caminho, redireciona para o padrão e regrava `x-locale` (`:157`), sem ler o cookie; em `main`, o mesmo trecho está em `:116-134`, então o defeito é anterior à branch. Repro do `/test`: `curl -c jar -b jar http://localhost:3001/en` e depois `curl -D - -c jar -b jar http://localhost:3001/` → `location: /pt-br/` | Quem escolheu inglês ou espanhol e volta pela raiz cai em português, e a escolha some do cookie. Não é decisão registrada: o descarte de 2026-11-29 ([Lacunas](#lacunas-avaliadas-nesta-rodada-e-não-especificadas)) trata de detectar o idioma pelo `Accept-Language` na primeira visita, não de respeitar uma escolha já gravada, e nenhuma spec nem o `docs/ARCHITECTURE.md:104` dizem que a raiz ignora o cookie. O proxy da app tem o mesmo padrão (`apps/app/proxy.ts:240-251`). P. Tarefa 9 da fila |
| 🟢 **O harness recusou o `Write` do `test/report.md` pelo `analista-qa`** | as três features da rodada; a mensagem foi "Subagents should return findings as text" | O agente de QA é o dono do relatório (`.claude/agents/`), mas não conseguiu gravá-lo, e o orquestrador gravou o texto devolvido. O relatório chegou ao disco, mas quem escreveu não foi quem mediu. Pendência de ferramental, linha 39 de [Pendências vivas sem dono](#pendências-vivas-sem-dono) |
| 🟢 **Rótulos longos do login da app passam do botão em 320 px** | `/test` de `last-used-sign-in-method`, `es`: "Recibir un enlace de acceso por correo" sai do botão e do cartão, "Continuar con Microsoft" encosta na borda. O `Button` é `whitespace-nowrap` (`packages/design-system/components/ui/button.tsx:8`); o link é `AuthActionLink.tsx:18-22`. A feature só acrescentou `relative` ao link, então o defeito é anterior | Texto cortado num celular pequeno em espanhol, na tela por onde todo mundo entra. P. Tarefa 10 da fila |
| 🟢 **"Registrarse" encosta no ícone do menu da landing em 320 px** | `/test` de `last-used-sign-in-method`, `es`: `apps/web/app/[locale]/components/header/index.tsx:249-256` (botão) e `:263-283` (menu). Anterior à feature, que não mexe no cabeçalho | Dois alvos de toque colados no celular pequeno. P. Tarefa 11 da fila |

### 🆕 Achados da auditoria de 2026-12-17 (pós-PR #96)

Conferidos em `main` (`39ea92b`).

**Reconferidos, das rodadas de 2026-12-01 e 2026-12-02:**

| achado | veredito | evidência em `39ea92b` |
|--------|----------|------------------------|
| 🟡 Sem `NEXT_PUBLIC_API_URL`, laço no login com sessão no navegador | **fechado** pela PR #89 | `apps/app/shared/hooks/useSignedInRedirect.ts:73-76` |
| 🟡 Com a URL configurada e a API fora do ar, o mesmo laço | **aberto, estacionado** (E25) | nada mudou em `packages/auth/types.ts` nem no layout autenticado desde `7e250fa` |
| 🟢 O `DELETE` do admin não apaga `userSecondFactor`, e a ROPA não cita a coleção | **fechado** pela PR #89 | `users/[id]/route.ts:250-261`; `docs/ROPA.md:52-55` |
| 🟢 A confirmação pelo link não apaga o documento do código | **fechado** pela PR #89 | `auth/email-verification/confirm/route.ts:102-108` |
| 🟢 `/favicon.ico` e `/api` com o 404 padrão do Next | **fechado** pela PR #89 | `apps/web/proxy.ts:69`, `:110-116` |
| 🟢 Seletor do gatilho do menu duplicado | **fechado** pela PR #89 | `sidebar.tsx:30`; `UnsavedChangesProvider.tsx:13` |
| 🟢 A landing com a URL da API opcional chamava a própria origem | **fechado** pela PR #89 | `apps/web/shared/lib/client.ts:19-31`; `apps/web/env.ts:16` segue `optional()`, como o plano decidiu |
| 🟢 `formattedError.ts` importava o dicionário por caminho relativo | **fechado** pela PR #89 | `packages/shared/utils/helpers/formattedError.ts:1` |
| 🟢 `AUTH-PANEL.md` sem `requireAccountDataRightsApi` | **fechado** pela PR #89 | `docs/AUTH-PANEL.md:45`, `:73-80` |
| 🟢 A raiz da landing ignorava o idioma escolhido | **fechado** pela PR #89, na landing e na app | `apps/web/proxy.ts:155-160`; `apps/app/proxy.ts:244-252` |
| 🟢 O gatilho da seção em `/confirm-email` não indica que expande | **aberto**, polimento, fora da fila | `ConfirmEmailDataRights.tsx:25-33`, sem mudança desde `7e250fa` |
| 🟢 A checagem de fork depende do `name` literal `next-forge` | **aberto**, sem ação | `package.json:9`; `.claude/skills/spec-audit/SKILL.md:220` |
| 🟢 `STATE.md` com `review: in-progress` depois do merge | **aberto**, soma à E11 | `checkout-trial-promotion-codes/STATE.md:17`; 24 pastas de 139 |
| 🟢 A PR #88 entrou com `small-runtime-fixes-2` em `test: blocked` | **aberto, só registro** | o C3 foi corrigido pela tarefa 3 e remedido no `/test` de `api-url-missing-handling`, mas `small-runtime-fixes-2/STATE.md:18` segue `blocked`; a auditoria não edita o `STATE.md` |
| 🟢 O harness recusa o `Write` do `analista-qa` | **aberto**, ferramental (pendência 39) | `.claude/agents/analista-qa.md:4` declara `Write`; a recusa vem do harness |
| linhas com `logEvent(` fora de testes | **96**, eram 87 | duas da PR #89 (`users/[id]/route.ts:250-261`, `confirm/route.ts:104`), o resto das PRs #90 e #96 |

**Novos:**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **`kickoff-market-fields` entrou em `main` com o defeito que bloqueou o `/test`** | `scripts/kickoff/public/app.js:1297-1305`: `rerenderKeepingFocus` redesenha o formulário e chama `focus()` sem selecionar o conteúdo; o nome do plano dispara o redesenho pelo `endsWith(".name")` de `handleChange` (`:1307-1313`), e o preço de um plano novo nasce com `0` (`:223-227`). Repro do `/test`: nome, Tab e `19` gravam R$ 190,00 | Quem preenche planos no kickoff grava preço errado sem aviso, e o preço vai para o `PRODUCT.md` e para as specs de preço do fork. A spec não fecha, e `kickoff-app-layout-decision` espera por ela. P: rodada 3 do `/review` da feature, `/test` e `/spec --close` |
| 🟢 **Os `STATE.md` da PR #96 gravam a branch errada** | três (`conversion-funnel-metrics`, `prelaunch-waitlist`, `plan-usage-limits`) gravam `guilhermebittelbrunn/spec-passive-income-systems`; quatro gravam `-`; a PR saiu de `feat/passive-income-systems` | Quem reconstrói a feature pelo `STATE.md` não acha a branch. Soma à E11 |
| 🟢 **A `apps/api/.env.example` não declara `NEXT_PUBLIC_PRODUCT_MODE`** | a variável só aparece num comentário (`:75`), mas `apps/api/(shared)/lib/billing.ts` a lê pelo `isSubscriptionMode()`; a `app` e a `web` declaram (`apps/app/.env.example:95`, `apps/web/.env.example:77`) | Um fork em `simple` que esqueça a variável na API mantém as rotas de cobrança ligadas. `app-layout-single-domain` mexe nesse mesmo arquivo de chaves e pode fechar junto. **Fechado na branch de [`app-layout-single-domain`](../../docs/features/app-layout-single-domain/spec.md) em 2026-12-17, aguardando merge:** `apps/api/.env.example:138` declara `NEXT_PUBLIC_PRODUCT_MODE="subscription"` |
| 🟢 **Os comentários do modo de produto descrevem a navegação antiga** | `packages/next-config/product-mode.ts:1-11`, `keys.ts:28-32`; `docs/AUTH-SSO.md:99` cita `commonUserUsesPanel()`, que não existe | Mesma raiz do achado A1; `app-layout-single-domain` tem no corte a reescrita da tabela e do código. **Fechado na branch de [`app-layout-single-domain`](../../docs/features/app-layout-single-domain/spec.md) em 2026-12-17, aguardando merge:** `product-mode.ts:1-11` e `keys.ts:28-39` descrevem o modo de produto só como cobrança, e `commonUserUsesPanel()` não aparece mais no `docs/AUTH-SSO.md` |

**As vinte tarefas diretas abertas, com as âncoras de `39ea92b`.** Nenhuma foi fechada pelas PRs #90 e #96. A numeração é
a do `BACKLOG.md`; entre parênteses, a anterior.

| # | status | evidência |
|---|--------|-----------|
| 1 (10) | aberta, pede navegador | `button.tsx:8` segue `whitespace-nowrap`; `AuthActionLink.tsx:19-22` e `SocialSignInButtons.tsx:45` só têm `relative w-full`; texto em `es` em `translations/apps/app/pages/signIn/index.ts:136` |
| 2 (11) | aberta, pede navegador | marca `whitespace-nowrap` sem `truncate` (`header/index.tsx:179`), cadastro no grupo `gap-2` (`:214`, `:236-243`), menu em `:246` |
| 3 (12) | aberta | hover só em `input.tsx:23`; `Select` horizontal sem `aria-labelledby` (`select/index.tsx:275-284`); `useAlert` sem `id` |
| 4 (13) | aberta | sombra do botão solta (`button.tsx:13`); véu `bg-black/40` em `dialog.tsx:41`, `sheet.tsx:39`, `alert-dialog.tsx:43`, `drawer.tsx:38`; lista do `Select` em `select/components/select.tsx:64` |
| 5 (14) | aberta | `switch.tsx:38` e `accordion.tsx:43` sem `motion-reduce`; saída do diálogo com `--duration-base` (`dialog.tsx:64`) |
| 6 (15) | aberta | título em inglês em `command.tsx:31-32`; `ComboboxClear` sem rótulo (`combobox.tsx:42-51`); `apps/web/package.json:15`, `:27`, `:28` com `@radix-ui/react-icons`, `date-fns` e `react-icons` |
| 7 (16) | aberta | `router.push` nas linhas de `UsersListClient.tsx:200` e `EntitiesListClient.tsx:166`; filtros da auditoria fora da URL |
| 8 (17) | aberta | `ProfileDropdown.tsx:116` sem estado pendente; iniciais por `slice(0,2)` (`:54-55`); `lib/themeColor.ts:3-6` segue o tema do sistema |
| 9 (18) | parcial | `leading-tight` só em `SettingsSection.tsx:48`, anterior à PR #90; `dialog.tsx:132` e `card.tsx:33` com `leading-none`; `badge.tsx:7` sem `truncate` |
| 10 (19) | aberta | painel móvel sem rolagem (`header/index.tsx:271`); `100vh` sem `svh` em `sign-in-form-client.tsx:92` e `sign-up-form-client.tsx:125` |
| 11 (20) | aberta | `contact-form-client.tsx:121-131` sem `spellCheck`; "Esqueci minha senha" depois do `</form>` (`sign-in-form-client.tsx:206`) |
| 12 (21) | aberta | `apps/web/app/sitemap.ts:26-32` sem `x-default`; legais com `text-foreground/80` (`legal-document.tsx:45`, `:55`); preço sem `font-mono` (`plan-card.tsx:50`) |
| 13 (22) | aberta | Geist Mono com preload padrão (`packages/design-system/lib/fonts.ts:2`, `:7`); `planCatalog.ts:37` sem cache; nenhum `next/dynamic` na `apps/web` |
| 14 (23) | aberta | `"Buscar..."` com três pontos em `translations/components/ui/select.ts:3`, `:7`, `:11`; avatar sem iniciais |
| 15 (24) | aberta | o hero desenha `ProductPreview` (`(home)/components/hero.tsx:12`, `:70`); `apps/web/public/showcase/showcase.jpg` existe e ninguém usa |
| 16 (25) | aberta | `ButtonGroupText` com `border` sem `border-input` (`button-group.tsx:50`) |
| 17 (26) | aberta | `aria-invalid:ring-destructive/20` e `dark:…/40` em treze componentes, de `input.tsx:25` a `toggle.tsx:9` |
| 18 (27) | aberta | `packages/shared/utils/helpers/formattedError.ts:87` cai em `` `${status} - ${statusText}` `` sem tradução |
| 19 (28) | aberta, pede navegador | `handleClientError.ts:11` acrescenta o rótulo e o identificador; o rótulo é traduzido nos três idiomas (`translations/packages/shared/utils.ts:5`, `:245`, `:483`), então o "Error code" do `/test` deve ter sido medido em inglês. Falta decidir se o identificador aparece |
| 20 (29) | aberta | `LoadErrorState.tsx:36` com `disabled={retrying}` e nenhum tratamento de foco |

### 🆕 Achados da auditoria de 2026-12-17 (tarde), na branch de `app-layout-single-domain`

Conferidos em `3262c2b`.

**Reconferidos, da rodada da manhã:**

| achado | veredito | evidência em `3262c2b` |
|--------|----------|------------------------|
| 🟡 `kickoff-market-fields` em `main` com o defeito do foco | **aberto** | `scripts/kickoff/public/app.js:1302` chama `focus()` sem `select()`; o arquivo não mudou desde a PR #96 |
| 🟢 Os `STATE.md` da PR #96 gravam a branch errada | **aberto**, soma à E11 | os sete `STATE.md` não mudaram |
| 🟢 A `apps/api/.env.example` não declara `NEXT_PUBLIC_PRODUCT_MODE` | **fechado na branch**, aguardando merge | `apps/api/.env.example:138` |
| 🟢 Os comentários do modo de produto descrevem a navegação antiga | **fechado na branch**, aguardando merge | `packages/next-config/product-mode.ts:1-12`, `keys.ts:28-39`; `commonUserUsesPanel` dá 0 no `docs/AUTH-SSO.md` |
| 🟡 Laço entre painel e login com a API fora do ar | **aberto, estacionado** (E25) | a branch não mexeu em `packages/auth/types.ts` nem no layout autenticado |
| 🟢 Gatilho da seção em `/confirm-email` sem indicar que expande | **aberto**, polimento | `ConfirmEmailDataRights.tsx` fora da branch |
| 🟢 Checagem de fork pelo `name` literal `next-forge` | **aberto**, sem ação | `package.json:9` |
| 🟢 `small-runtime-fixes-2` em `test: blocked` · harness recusa o `Write` do `analista-qa` | **abertos**, só registro | nada mudou |
| linhas com `logEvent(` fora de testes | **96**, sem mudança | a branch não acrescentou evento |
| As vinte tarefas diretas | **abertas**, nenhuma fechada pela branch | a branch moveu quatro âncoras em arquivos da landing: tarefa 2, `header/index.tsx:180`, `:215`, `:237-244`, `:247` (eram `:179`, `:214`, `:236-243`, `:246`); tarefa 10, `header/index.tsx:272` (era `:271`); tarefa 15, `hero.tsx:13`, `:71` (eram `:12`, `:70`). A 12 segue em `plan-card.tsx:50` |

**Novos:**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **A branch de `app-layout-single-domain` nunca passou pelo CI** | `gh run list --branch feat/app-layout-single-domain` vazio; sem PR. O `test:emulator` e o `pnpm e2e` não rodaram contra este código nem no `/test` (`docs/features/app-layout-single-domain/STATE.md:18`) nem nesta auditoria (porta 8080 ocupada) | A entrega mexe nas rotas de sessão (`packages/auth/session.ts`) e no proxy das duas apps, que a suíte do emulador e o E2E cobrem. O merge não pode ser confirmado sem esses jobs. Fecha quando a PR abrir e o CI rodar (D6) |
| 🟢 **O `STATE.md` de `app-layout-single-domain` ficou para trás** | `docs/features/app-layout-single-domain/STATE.md:6` grava `branch: -` e `:17` grava `review: in-progress`; os 18 commits estão na branch e no remoto | Quem reconstrói a feature pelo `STATE.md` não acha a branch e lê o `/review` como aberto. Soma à E11. A auditoria não edita o `STATE.md`; o dono é o próximo `/review` ou o usuário |
| 🟢 **O `kickoff.schema.json` contradiz o código sobre `product.mode`** | `scripts/kickoff/kickoff.schema.json:23` diz "Decide navegação, não cobrança"; `packages/next-config/product-mode.ts:1-12` diz que o modo só liga e desliga a cobrança. O formulário ainda chama o campo de "Onde o usuário opera" (`scripts/kickoff/public/app.js:343`) | O fork que preenche o kickoff escolhe a cobrança achando que escolhe a navegação. O dono é `kickoff-app-layout-decision`, cujo segundo item do corte renomeia o campo |
| 🟢 **Tarefa direta 21: o E2E não cobre o modo `single`** | `apps/e2e` não cita `NEXT_PUBLIC_APP_LAYOUT`; a suíte sobe as zonas em `split` | O `single` só foi medido no `/test` da feature, em build local das duas zonas. Uma regressão no rewrite ou no cookie do domínio público passa pelo CI sem aviso. P, entra como tarefa 21 do `BACKLOG.md` |
| 🟢 **`BACKLOG.md` com contadores divergentes** | a linha de situação dizia 9 `proposed` e 61 entregues; o rodapé, 8 e 62 | **fechado nesta rodada**: os dois dizem 8 e 62 |

### 🆕 Achados da auditoria de 2026-12-17 (22h), na branch de `app-layout-single-domain`

Conferidos em `3144287`. Só foram reabertos um a um os achados em que as duas entregas do kickoff mexeram
(`scripts/kickoff/`, `.claude/commands/kickoff.md`, `docs/FORKING.md`, `CHANGELOG.md`); os outros ficam com o veredito
da [noite](#-achados-da-auditoria-de-2026-12-17-noite-na-branch-de-app-layout-single-domain), porque nada em `apps/` ou
`packages/` mudou desde `a42f439`.

**Reconferidos:**

| achado | veredito | evidência em `3144287` |
|--------|----------|------------------------|
| 🟡 `kickoff-market-fields` em `main` com o defeito do foco | **fechado na branch**, commitado e no remoto, aguardando merge | `f26e5ab`; `caretToRestore` em `scripts/kickoff/documents.mjs:74`, chamado por `rerenderKeepingFocus` em `scripts/kickoff/public/app.js:1360-1369`, com o `select()` em `:1369`; caso novo em `documents.test.mjs`; `pnpm kickoff:test` 68 de 68 nesta rodada |
| 🟢 O `kickoff.schema.json` contradiz o código sobre `product.mode` | **fechado na branch**, aguardando merge | `scripts/kickoff/kickoff.schema.json:30`: o campo liga ou desliga planos, checkout e a aba de cobrança e "não muda navegação nem endereços"; o formulário o chama de "Cobrança no produto" (`app.js:374`); "Onde o usuário opera" não aparece mais em `scripts/kickoff/` |
| 🟡 A branch nunca passou pelo CI | **aberto, maior** | sem PR e sem run; agora são 51 commits e cinco entregas. Os dois `/test` do kickoff também não rodaram `pnpm e2e` nem `test:emulator` |
| As vinte e três tarefas diretas | **abertas**, nenhuma fechada | as entregas não alteraram arquivo de nenhuma |

**Novos.** Os quatro primeiros estão na "Conferência da entrega" de `kickoff-app-layout-decision` (o `/spec --close` não
escreve no `AUDIT.md`) e entram aqui para não ficarem só numa spec arquivada:

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **A tabela "O que você vai montar" do `FORKING.md` só descreve o `split`** | `docs/FORKING.md:14-24`; a linha `:19` pede "Domínio próprio com três hosts (landing, painel, API)" como obrigatório "para a sessão compartilhada funcionar" | O fork que escolheu o `single` no kickoff lê que precisa de três hosts. No `single` são dois, landing e API, e o projeto da `app` fica sem domínio público (`docs/FORKING.md` §5, "Um domínio só", `:405-464`). O `/analyze` da feature apontou e deixou fora do corte; a conferência registra em `docs/features/kickoff-app-layout-decision/spec.md:186-188`. Conserto de uma linha no documento, P |
| 🟢 **A lista de variáveis do `PRODUCT.md` gerado no `single` não traz `NEXT_PUBLIC_WEB_URL`** | `scripts/kickoff/documents.mjs:201` (`variables` do `single`); a do `split`, em `:188`, também não a cita | O `docs/FORKING.md` manda definir `NEXT_PUBLIC_WEB_URL=https://example.com` no `single` (passo 6 de "Um domínio só", `:434`), e a referência de variáveis a dá como obrigatória nos três apps (`:624`). A linha "Passo a passo" do bloco (`guide`, `:202`) aponta para os dois documentos, mas a lista curta que o `/kickoff` leva para as specs sai incompleta. Nit 🟢 do `/review`, gravado em `spec.md:174-176`. P |
| 🟢 **O servidor do kickoff anuncia `docs/product/` mesmo com `KICKOFF_PRODUCT_DIR`** | `scripts/kickoff/server.mjs:320-322` imprime `salva em ${PRODUCT_DIR}/`, a constante `"docs/product"` (`documents.mjs:93`); os arquivos vão para o diretório resolvido em `server.mjs:30-32` | Só a mensagem erra. A conferência de `kickoff-market-fields` cita `server.mjs:296` (`docs/features/kickoff-market-fields/spec.md:159`), âncora da época; hoje a linha é a `:321`. Comportamento anterior às duas features. P3 |
| 🟢 **`scripts/kickoff/public/app.js` não tem teste automatizado** | 1471 linhas; nenhum dos quatro arquivos de `scripts/kickoff/__tests__/` importa o `app.js` | `load`, `save`, a troca de rádio do modo de uso e o rascunho do `localStorage` só foram medidos no navegador, pelo `/test` (`spec.md:184-185`). As funções puras que o formulário usa ficam em `documents.mjs` e têm teste; o comportamento da tela não tem rede de regressão |
| 🟢 **Os testes do kickoff não rodam no CI** | `package.json:27` (`kickoff:test`, `node --test`); nenhuma menção a `kickoff` em `.github/workflows/ci.yml` nem em `turbo.json` | A linha de gates do CI não enxerga `scripts/kickoff/`: nesta rodada, 29 das 30 tarefas vieram do cache com o kickoff alterado. Ficar fora foi decisão de `kickoff-market-fields` ("Fora do corte", `docs/features/kickoff-market-fields/spec.md:162-163`); o registro aqui é porque esta branch somou 29 testes que só rodam à mão. Um passo no job `verify` resolve |
| 🟢 **A conferência de `kickoff-app-layout-decision` diz que os commits esperam aprovação** | `docs/features/kickoff-app-layout-decision/spec.md:140`; os commits da entrega estão no remoto (`origin/feat/app-layout-single-domain` em `3144287`) | Terceira vez da mesma frase velha, depois de `single-layout-top-navigation` e `landing-session-awareness`. O §3.1 reescreve as três quando trocar o `pendente de merge` |

### 🆕 Achados da auditoria de 2026-12-17 (noite), na branch de `app-layout-single-domain`

Conferidos em `a42f439`. Só foram reabertos um a um os achados e as tarefas diretas em que `landing-session-awareness`
mexeu; os outros ficam com o veredito do
[fim da tarde](#-achados-da-auditoria-de-2026-12-17-fim-da-tarde-na-branch-de-app-layout-single-domain), porque a
entrega não tocou nenhum arquivo deles (`scripts/kickoff/`, `packages/design-system/`, `ConfirmEmailDataRights.tsx`,
`package.json` da raiz, as telas de login e cadastro).

**Reconferidos:**

| achado | veredito | evidência em `a42f439` |
|--------|----------|------------------------|
| 🟡 `kickoff-market-fields` em `main` com o defeito do foco | **fechado na branch** depois da rodada, aguardando commit e merge | rodada 3: `scripts/kickoff/documents.mjs:72-83` (`caretToRestore`) e `scripts/kickoff/public/app.js:1298-1311` (`rerenderKeepingFocus`); `/test` com 18 aprovados; spec arquivada pelo `/spec --close` |
| 🟡 A branch nunca passou pelo CI | **aberto, maior** | sem PR e sem run; agora são 42 commits e três features. O `/test` de `landing-session-awareness` também ficou sem `pnpm e2e` e sem `test:emulator` pela porta 8080, e o T12 (`apps/e2e/tests/crossAppSignOut.spec.ts`) nunca rodou |
| 🟢 O `kickoff.schema.json` contradiz o código sobre `product.mode` | **aberto** | `scripts/kickoff/kickoff.schema.json:23` sem mudança; dono `kickoff-app-layout-decision`, a #1 desta rodada |
| 🟢 Tarefa direta 21: o E2E não cobre o modo `single` | **aberto** | `apps/e2e` segue sem `NEXT_PUBLIC_APP_LAYOUT`; o teste novo de sair pela landing roda só no `split` |
| Tarefa direta 2 (cabeçalho da landing em 320 px, `es`) | **aberta, âncoras andaram**, pede navegador | marca `whitespace-nowrap` sem `truncate` em `header/index.tsx:199` (era `:179`); o grupo da direita em `:234` (era `:214`); "Registrar-se" em `:253-262`, agora dentro do `SessionSlot`, que empilha visitante e sessão na mesma célula de grade (`header/sessionSlot.tsx:183-192`); botão do menu em `:271-291` (era `:246`). A mudança de layout pede nova medição em 320 px |
| Tarefa direta 8 (shell do painel) | **aberta, âncoras andaram** | "Sair" sem estado pendente em `ProfileDropdown.tsx:148` (era `:116`); iniciais por `slice(0, 2)` em `:63-64` (era `:54-55`); `lib/themeColor.ts:3-6` sem mudança |
| Tarefa direta 10 (cabeçalho da landing no celular) | **aberta, âncora andou** | painel móvel sem rolagem em `header/index.tsx:293-296` (era `:271`); nenhum `overflow-y` no arquivo |
| Tarefa direta 22 (foco inicial do menu recolhido do `TopNavbar`) | **aberta, âncora andou** | `Sheet` em `TopNavbar.tsx:312-405` (era `:281-358`), sem `onOpenAutoFocus`. O painel ganhou o link do site depois do `<nav>` (`:381-396`); a ordem de foco não foi remedida |
| Tarefa direta 23 (nome acessível do seletor compacto) | **aberta, âncora andou** | `PanelNavbarControls compact` em `TopNavbar.tsx:282` (era `:275`) |
| As outras dezesseis tarefas diretas | **abertas**, nenhuma fechada | a entrega não alterou arquivo de nenhuma |

**Novos:**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟡 **As rotas `/api/*` da landing seguem fora do Arcjet, agora com uma leitura nova, e o assunto não chega ao `/deliver`** | `apps/web/proxy.ts:144-148` (rota de API recebe só os cabeçalhos de segurança); `packages/auth/session-routes.ts:214-235`; a pendência está só em `docs/features/landing-session-awareness/spec.md:211-213` e no `test/report.md:263` da feature | A entrega mandou o assunto para a parte de segurança do `/deliver`, mas o `docs/delivery/01-security-review.md` não o cita, então o fork que roda a entrega não é perguntado. Entrou como pendência 44 e decisão D7 |
| 🟢 **A spec entregue afirma que o limite da API contém o volume da rota nova; o código não confirma** | `docs/features/landing-session-awareness/spec.md:212` ("o rate limit da `apps/api` limita o volume") contra `apps/api/proxy.ts:46-47` (`/auth/me` fica fora de propósito; `GET` só conta quando está na lista estrita) e `:134-143` | Divergência entre documento e código. As duas leituras que a rota faz (`/auth/me` e `/account`) não contam em orçamento nenhum. A auditoria não edita a conferência de spec arquivada; a correção cabe ao §3.1, junto com o número da PR, ou à D7 |
| 🟢 **A conferência de `landing-session-awareness` diz que os commits esperam aprovação** | `docs/features/landing-session-awareness/spec.md:149`; o `STATE.md:16` da feature grava `review: done`, e os commits da entrega estão no remoto (`origin/feat/app-layout-single-domain` em `a42f439`) | Mesma frase velha achada no fim da tarde em `single-layout-top-navigation`. O §3.1 reescreve as duas quando trocar o `pendente de merge` |

### 🆕 Achados da auditoria de 2026-12-17 (fim da tarde), na branch de `app-layout-single-domain`

Conferidos em `80c4407`. Só foram reabertos um a um os achados em que `single-layout-top-navigation` mexeu; os outros
ficam com o veredito da [rodada da tarde](#-achados-da-auditoria-de-2026-12-17-tarde-na-branch-de-app-layout-single-domain),
porque a entrega não tocou nenhum arquivo deles (`scripts/kickoff/`, `packages/auth/`, `ConfirmEmailDataRights.tsx`,
`package.json` da raiz, `apps/web/`).

**Reconferidos:**

| achado | veredito | evidência em `80c4407` |
|--------|----------|------------------------|
| 🟡 A branch nunca passou pelo CI | **aberto, maior** | sem PR e sem run; agora são 28 commits e duas features, e o `/test` de `single-layout-top-navigation` também ficou sem `pnpm e2e` e sem `test:emulator` pela porta 8080 (critério do `split` 🔒) |
| 🟢 O `STATE.md` de `app-layout-single-domain` ficou para trás | **fechado na branch**, aguardando merge | `docs/features/app-layout-single-domain/STATE.md:6` grava `branch: feat/app-layout-single-domain` e `:17` grava `review: done` (commit `29414ec`) |
| 🟢 O `kickoff.schema.json` contradiz o código sobre `product.mode` | **aberto** | `scripts/kickoff/kickoff.schema.json:23` sem mudança; dono `kickoff-app-layout-decision` |
| 🟢 Tarefa direta 21: o E2E não cobre o modo `single` | **aberto, maior** | `apps/e2e` segue sem `NEXT_PUBLIC_APP_LAYOUT`; o `TopNavbar` também só foi medido no `/test` da feature, em build local |
| As vinte tarefas diretas | **abertas**, nenhuma fechada | a entrega não alterou arquivo de nenhuma. A tarefa 8 (C71 e C72, `ProfileDropdown.tsx`) passa a valer também no cabeçalho do `single`, que reaproveita o mesmo menu do avatar |

**Novos:**

| achado | onde | por que importa |
|--------|------|-----------------|
| 🟢 **Tarefa direta 22: foco inicial do menu recolhido do `TopNavbar`** | `apps/app/shared/components/ui/TopNavbar.tsx:281-358` (`Sheet`); sugestão P2 do `/test` de `single-layout-top-navigation`, registrada na "Conferência da entrega" da spec | Em 390 px o foco abre no seletor de idioma, o 9º de 10 elementos focáveis, e quem usa teclado precisa de Shift+Tab para chegar aos links. A saída indicada é `onOpenAutoFocus` focar o primeiro link do `<nav>`. P, sem infra |
| 🟢 **Tarefa direta 23: nome acessível do seletor compacto** | `apps/app/shared/components/ui/PanelNavbarControls.tsx` com `compact` (`TopNavbar.tsx:275`); nit do `/review` da mesma feature, ainda aberto | O gatilho anuncia só o nome da pessoa, sem dizer que é o seletor de ambiente. É o mesmo comportamento do popover do `split` abaixo de 768 px, então a correção vale para os dois. P |
| 🟢 **`client-error-reporting` não cobre os boundaries por segmento da app** | `(common)/(pages)/error.tsx:5-7` e `(admin)/admin/(pages)/error.tsx:5-7`, desde a PR #90; `PageRenderError.tsx` não lê o erro | O corte fala só da "tela de erro global", e o erro de uma tela do painel para antes dela. Fato e pergunta com recomendação acrescentados à spec; o corte espera a triagem |
| 🟢 **A conferência de `single-layout-top-navigation` diz que os commits esperam aprovação** | `docs/features/single-layout-top-navigation/spec.md:113`; o `STATE.md:17` da feature diz que os 10 commits foram aprovados e enviados ao remoto | Frase do momento do `/spec --close` que ficou velha. O §3.1 reescreve essa linha quando trocar o `pendente de merge` pelo número da PR; a auditoria não edita spec arquivada fora desse passo |
| 🟢 **A rodada da tarde deixou passar uma âncora de `firestore-data-migrations`** | `CHANGELOG.md:188-189`, que já não apontava para os backfills em `3262c2b` | **fechado nesta rodada** (`:196-197`). O cruzamento da tarde listava o `CHANGELOG.md` entre os arquivos alterados, mas a âncora não foi aberta |

## Pendências vivas sem dono

> A maior parte destas tem **casa versionada** em [`docs/PRE-PRODUCTION.md`](../../docs/PRE-PRODUCTION.md).
>
> Na auditoria das 22h de 2026-12-17, na mesma branch, as 44 linhas não foram relidas uma a uma: as duas entregas do
> kickoff não tocaram o `docs/PRE-PRODUCTION.md`, nenhuma variável de ambiente, regra, índice nem rota, e a conferência
> de `kickoff-app-layout-decision` diz que nada entra no `PRE-PRODUCTION.md`. **0 fechadas, 0 novas, âncoras do
> `docs/FORKING.md` andaram:** o §0 ganhou 8 linhas, e tudo depois de `:83` desceu 8. A 43 foi corrigida na tabela
> ("Um domínio só", de `:397-456` para `:405-464`); as citadas só na lista abaixo da tabela (17, 24, 31 e 35) estão no
> parágrafo das 22h.
>
> Na auditoria da noite de 2026-12-17, na mesma branch, as 43 linhas não foram relidas uma a uma:
> `landing-session-awareness` não tocou o `docs/PRE-PRODUCTION.md`, o `docs/FORKING.md`, nenhuma variável de ambiente,
> regra nem índice; as âncoras da 43 seguem valendo. **0 fechadas, 1 nova (44).** A entrega criou uma rota (`GET
> /api/auth/session` nas duas apps) e mexeu no `apps/web/proxy.ts`; a pendência que ela deixou para o `/deliver` não
> tinha casa versionada e entrou como a 44. As demais mantêm o veredito da tarde.
>
> Na auditoria do fim da tarde de 2026-12-17, na mesma branch, as 43 linhas não foram relidas uma a uma:
> `single-layout-top-navigation` não tocou o `docs/PRE-PRODUCTION.md`, nenhuma variável, regra, índice nem rota, e a
> seção 11 do plano dela não deixou pré-requisito de infra. **0 fechadas, 0 novas, 1 âncora andou:** a 43 cita o
> `docs/FORKING.md` "Um domínio só", que foi de `:397-451` para `:397-456`. As demais mantêm o veredito da tarde.
>
> Na auditoria da tarde de 2026-12-17, na branch `feat/app-layout-single-domain`, as 42 linhas foram relidas, com
> veredito: **1 fechada na branch (21), 1 nova (43), 2 ampliadas (10 e 24), 38 sem mudança.** A branch somou 41 linhas ao
> `docs/PRE-PRODUCTION.md` (o §25, `:1092-1131`) e reescreveu a pendência do modo `simple` (de 41 para 15 linhas, em
> `:1493-1503`); as âncoras depois do §24 andaram, e as novas estão na
> [lista abaixo da tabela](#âncoras-do-pre-productionmd-relidas-em-2026-12-17). Ampliadas: a 10 (no `single`, o cookie
> fica no domínio público, e `SESSION_COOKIE_DOMAIN` vazia ou com o domínio registrável funcionam, `:1115-1116`) e a 24
> (no `single`, o rewrite pode chegar ao app sem `x-forwarded-for`, e o limite por IP agruparia todos os visitantes,
> `:1119-1123`). As que dependem de projeto real (1 a 4, 18, 28 e a 43) não foram medidas. A 6, a 16 e a 32 não foram
> remedidas: `main` não mudou desde a manhã.
> Na auditoria de 2026-12-17 (pós-PR #96) as 39 linhas foram relidas, com veredito: **0 fechadas, 3 novas (40 a 42), 2
> ampliadas.** As PRs #89, #90 e #96 somaram 101 linhas ao `docs/PRE-PRODUCTION.md` (hoje com 1669), com as seções 22 a
> 24; quase todas as âncoras de linha da tabela andaram, e as novas estão na
> [lista abaixo da tabela](#âncoras-do-pre-productionmd-relidas-em-2026-12-17). Ampliadas: a 4 (o `firestore.indexes.json`
> declara agora 12 compostos, com o de `creditEntry`, e o §1.8 do `PRE-PRODUCTION.md:248-256` ainda diz 11) e a 23 (o
> webhook pede agora dez eventos, `:646`, `:747-751`, mais o opcional `charge.refunded`). Foram remedidas a 6 (404 e `[]`;
> as três PRs entraram verdes no merge), a 8 (as linhas com `logEvent(` fora de testes passaram a **96**), a 16 (**88**
> cabeças, com as branches das PRs #88, #89, #90 e #96 vivas) e a 32 (o alerta #1, `google_api_key`, segue `open`;
> `dependabot_security_updates`, `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem
> `disabled`). Os índices e as rules (1 a 4, 18 e 28) não foram medidos: a auditoria não usa credencial de projeto.
> Na auditoria de 2026-12-02 (pós-PR #88) as 38 linhas foram relidas, com veredito: **0 fechadas, 0 novas, 0
> ampliadas.** A PR #88 não trouxe pendência de infra: não mexeu no `docs/PRE-PRODUCTION.md`, não pediu índice, variável
> nem backfill, e tirou da app as variáveis de e-mail que ela validava sem usar. Os `/test` rodaram no emulador. Foram
> remedidas a 6 (404 e `[]`; a PR #88 entrou verde no merge), a 8 (as linhas com `logEvent(` fora de testes passaram a
> **87**, com o `admin-user-delete-code-purge-failed` novo), a 16 (**83** cabeças, com `fix/cycle-backlog-2026-12-01` viva
> depois do merge) e a 32 (o alerta #1, `google_api_key`, segue `open`; `dependabot_security_updates`,
> `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem `disabled`). Os índices e as rules (1
> a 4 e 18) não foram medidos: a auditoria não usa credencial de projeto.
> Na auditoria de 2026-12-01 (pós-PR #87) as 38 linhas foram relidas, com veredito: **0 fechadas, 0 novas, 0
> ampliadas.** A PR #87 não trouxe pendência de infra: o teto diário mora no documento do desafio, sem índice, variável
> nem backfill, e o `docs/PRE-PRODUCTION.md` só ganhou o número novo no parágrafo do código (`:1038-1039`). O `/test` rodou
> no emulador, com a Resend apontada para um servidor local, sem tocar projeto real. Foram remedidas a 6 (404 e `[]`; a PR
> #87 entrou verde no merge), a 8 (as linhas com `logEvent(` fora de testes seguem em **86**), a 16 (**82** cabeças, com
> `feat/email-code-daily-cap` viva depois do merge) e a 32 (o alerta #1, `google_api_key`, segue `open`;
> `dependabot_security_updates`, `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem
> `disabled`). Os índices e as rules (1 a 4 e 18) não foram medidos: a auditoria não usa credencial de projeto.
> Na auditoria da tarde de 2026-11-30 (pós-PR #86) as 38 linhas foram relidas, com veredito: **0 fechadas, 0 novas, 0
> ampliadas.** A PR #86 não trouxe pendência de infra: o `/test` ligou o envio de e-mail com valores de mentira só no
> ambiente dos processos e rodou tudo no emulador, sem tocar projeto real. Foram remedidas a 6 (404 e `[]`; a PR #86 entrou
> verde no merge), a 8 (as linhas com `logEvent(` fora de testes seguem em **86**), a 16 (**81** cabeças, com
> `feat/unverified-account-data-rights` viva depois do merge) e a 32 (o alerta #1, `google_api_key`, segue `open`;
> `dependabot_security_updates`, `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem
> `disabled`). Os índices e as rules (1 a 4 e 18) não foram medidos: a auditoria não usa credencial de projeto.
> Na auditoria de 2026-11-30 (pós-PR #85) as 38 linhas foram relidas, com veredito: **0 fechadas, 0 novas, 0
> ampliadas.** A PR #85 não trouxe pendência de infra nova; o índice `involvedUserIds` + `createdAt` que
> `account-activity-history` usa já estava na 1.2. Foram remedidas a 6 (404 e `[]`; a PR #85 entrou verde no merge), a 8
> (as linhas com `logEvent(` fora de testes passaram a **86**), a 16 (**80** cabeças, com `feat/cycle-backlog-2026-11-30`
> viva depois do merge) e a 32 (o alerta #1, `google_api_key`, segue `open`; `dependabot_security_updates`,
> `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem `disabled`). Os índices e as rules (1 a
> 4 e 18) não foram medidos: a auditoria não usa credencial de projeto. As demais mantêm o veredito escrito nelas.
> Na auditoria das 23h de 2026-11-29 (pós-PR #84) as 38 linhas foram relidas, com veredito: **0 fechadas, 0 novas, 1
> ampliada.** A 38 ganhou o roteiro de `checkout-trial-promotion-codes` (assinatura que nasce em teste, segundo teste
> recusado e código promocional reduzindo o total), que a PR #84 pôs no item 12 (`PRE-PRODUCTION.md:665-666` no checklist,
> `:818-840` no passo a passo); depende das mesmas chaves da 23. Foram remedidas a 6 (404 e `[]`; a PR #84 entrou verde no
> merge), a 8 (as linhas com `logEvent(` fora de testes seguem em **83**), a 16 (**79** cabeças, com
> `feat/checkout-trial-promotion-codes` viva depois do merge) e a 32 (o alerta #1, `google_api_key`, segue `open`;
> `dependabot_security_updates`, `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem
> `disabled`). Os índices e as rules (1 a 4 e 18) não foram medidos: a auditoria não usa credencial de projeto. **Fora de
> escopo** seguem a 9 e a 19 (painel de plataforma); **fechada** segue a 21; **metade fechada** seguem a 12 e a 18; as
> demais **continuam abertas**, com o veredito escrito nelas.
> Na auditoria do fim da noite de 2026-11-29 (pós-PR #83) as 38 linhas foram relidas, com veredito: **0 fechadas, 0
> novas, 1 ampliada.** A 38 ganhou o roteiro F1 a F3 de `checkout-return-sync` (plano ativo na volta sem `stripe listen`,
> uma só `subscription.activate` com o webhook ligado, compra avulsa `paid` sem listener), que a PR #83 pôs no checklist
> do item 12 (`PRE-PRODUCTION.md:661-664`); depende das mesmas chaves da 23. Foram remedidas a 6 (404 e `[]`; a PR #83
> entrou verde na PR e no merge), a 8 (as linhas com `logEvent(` fora de testes passaram a **83**), a 16 (**78**
> cabeças, com `feat/checkout-return-sync` viva depois do merge) e a 32 (o alerta #1, `google_api_key`, segue `open`;
> `dependabot_security_updates`, `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem
> `disabled`). Os índices e as rules (1 a 4 e 18) não foram medidos: a auditoria não usa credencial de projeto. As
> demais mantêm o veredito escrito nelas.
> Na auditoria da noite de 2026-11-29 (pós-PR #82) as 35 linhas foram relidas, com veredito: **0 fechadas, 3 novas**
> (36 a 38). Foram remedidas a 6 (404 e `[]`), a 8 (**reduzida**: o coletor existe no código e fica desligado sem
> `SENTRY_DSN`, `errorCollector.ts:293`; falta a conta e a regra de alerta de cada fork, `PRE-PRODUCTION.md` §11; as linhas
> com `logEvent(` fora de testes passaram a **82**), a 16 (**77** cabeças, com `feat/cycle-remaining-specs` viva depois
> do merge) e a 32 (o alerta #1, `google_api_key`, segue `open`; `dependabot_security_updates`,
> `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem `disabled`). A PR #82 acrescentou
> ao `PRE-PRODUCTION.md` o item 20 (login com GitHub e Microsoft), o item 21 (segundo fator), os passos 10 e 11 do item
> 12 (sandbox da Stripe para cobrança internacional e compra avulsa) e o circuito do coletor no §11. Os índices e as
> rules (1 a 4 e 18) não foram medidos: a auditoria não usa credencial de projeto.
>
> Na auditoria da noite de 2026-11-28 (pós-PR #81) as 35 linhas foram relidas, com veredito: **0 fechadas, 0 novas.**
> A PR #81 acrescentou ao `PRE-PRODUCTION.md` o domínio verificado na Resend antes de ligar o código de confirmação e
> o parágrafo das contas antigas, que somam às linhas 13 e 24. Foram remedidas a 6 (404 e `[]`), a 8 (os quatro SDKs
> dão 0; as linhas com `logEvent(` fora de testes passaram de 59 para **64**), a 16 (**76** cabeças, com
> `feat/cycle-backlog-2026-11-28` viva depois do merge) e a 32 (o alerta #1, `google_api_key`, segue `open`;
> `dependabot_security_updates`, `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem
> `disabled`). Os índices e as rules (1 a 4 e 18) não foram medidos: o servidor MCP do Firebase não conectou e a
> auditoria não usa credencial de projeto.
>
> Na auditoria de 2026-11-28 (pós-PR #79) as 35 linhas foram relidas, com veredito: **0 fechadas, 0 novas.** A PR #79
> não pediu variável, serviço nem índice e não mexeu no `PRE-PRODUCTION.md`. Foram remedidas a 6 (branch protection:
> 404 e `[]`), a 8 (os quatro SDKs de coletor dão 0; as linhas com `logEvent(` fora de testes seguem em **59**), a 16
> (75 cabeças, com `feat/design-system-refresh` e `feat/audit-log-levels` vivas depois do merge) e a 32 (o alerta #1,
> `google_api_key`, segue `open`; `dependabot_security_updates`, `secret_scanning_non_provider_patterns` e
> `secret_scanning_validity_checks` seguem `disabled`). A 33 segue **não medida**, pelo mesmo motivo da rodada
> anterior. Os índices e as rules (1 a 4) não foram medidos: a auditoria não usou credencial de projeto real.
>
> Na auditoria de 2026-11-27 (pós-PR #78, na branch de design) as 35 linhas foram relidas, com veredito: **0
> fechadas, 0 novas.** A PR #78 acrescentou ao `PRE-PRODUCTION.md` três passos de infra de `audit-log-levels` (os
> índices por `level` no §1.11, o backfill no §1.12 e a TTL dos eventos `info` no §1.3), que somam às pendências 1 a 5 e
> não abrem linha nova. A branch de design não pede variável, serviço nem índice. Foram remedidas a 6 (branch
> protection: 404 e `[]`), a 8 (as linhas com `logEvent(` fora de testes passaram de 58 a **59**), a 16 (75 cabeças,
> com `feat/audit-log-levels` viva depois do merge) e a 32 (o alerta #1, `google_api_key`, segue `open`; as
> atualizações de segurança do Dependabot seguem `disabled`). A 33 segue **não medida**: `git for-each-ref
> 'refs/conductor-checkpoints/*'` dá 0 neste workspace e no `origin`, e a regra do ciclo proíbe abrir outro checkout.
> Os índices e as rules (1 a 4) não foram medidos: o servidor MCP do Firebase não conectou nesta sessão. As demais
> mantêm o veredito escrito nelas. As âncoras do `PRE-PRODUCTION.md` posteriores à antiga `:332` estão deslocadas em
> +80 pela PR #78; nas linhas 6 e 32 foram remedidas.
>
> Na auditoria de 2026-11-26 (pós-PR #76) as 35 linhas foram relidas, com veredito: **0 fechadas, 0 novas.** A PR #76
> não pediu variável, serviço nem índice e não mexeu no `PRE-PRODUCTION.md`. Foram remedidas a 6 (branch protection:
> 404 e `[]`), a 16 (branches vivas: 73 cabeças, com `feat/admin-account-forms-and-session-revocation` viva depois do
> merge) e a 32 (secret scanning: `gh api .../secret-scanning/alerts` devolve **1** alerta aberto); a 33 ficou **não
> medida** (`git for-each-ref 'refs/conductor-checkpoints/*'` dá 0 neste workspace, e a regra do ciclo proíbe abrir outro
> checkout). As publicações de índices e rules (1 a 4 e as demais de console) não foram medidas: o servidor MCP do
> Firebase não conectou nesta sessão, e a auditoria não tem credencial de projeto real. As demais linhas mantêm o
> veredito escrito nelas: **continuam abertas** a 1 a 5, 7, 10, 11, 13 a 15, 17, 20, 22 a 35 (a 12 e a 18 pela metade,
> a 25 como opcional declarada); **fora de escopo** da auditoria a 9 e a 19 (painel de plataforma); **fechada** a 21
> (pelo usuário em 2026-09-25). Os registros das auditorias anteriores, de 2026-10-23 a 2026-11-25, estão nas versões
> deste arquivo em `afb5b35`, `a391d1c`, `18288c9`, `c58f2ef`, `b7f9124` e `a13768c`.

| # | pendência | onde vive | veredito (2026-10-23, pós-PR #57, nas linhas remedidas; datas anteriores nas demais) |
|---|-----------|-----------|---------------------|
| 1 | 🔴 Publicar os três índices dos resumos da home (`GET /entities/summary` e `/users/summary` respondem 503 sem eles) | `PRE-PRODUCTION.md` §1.5 | **continua aberto, medido de novo em 2026-10-23, pós-PR #57**: o `ListIndexes` do Firestore Admin em `next-boilerplate-576d0` (pelo MCP do Firebase, grupo `-`) devolve um único índice composto, o de `user` `reference_id` + `deletedAt`, `READY`. **Ampliado:** os dois índices de `entity` do resumo passaram a `organizationId` + `deletedAt` + (`enabled` ou `type`), e o §1.10 (`PRE-PRODUCTION.md:299-331`) pede publicá-los **antes** do deploy da API, senão a home responde 503 |
| 2 | 🔴 Publicar o índice das faixas de recência (`user`: `deletedAt` + `lastAccessAt`) | `PRE-PRODUCTION.md` §1.7 | **continua aberto, medido em 2026-10-23**; idem |
| 3 | 🔴 Publicar o índice da trilha de auditoria (filtro por usuário responde 503) | `PRE-PRODUCTION.md` §1.2 | **continua aberto, medido em 2026-10-23**; idem |
| 4 | 🔴 Publicar o índice da listagem paginada de `entity` | `PRE-PRODUCTION.md` §1.1 | **continua aberto, medido**: o `/test` da PR #35 recebeu `503 PAGINATION_INDEX_MISSING` em `GET /entities` contra o projeto de desenvolvimento (`test/report.md:85`), então o índice não está publicado nem lá; a medição de 2026-10-23 confirma. **Ampliado pela PR #57:** o índice passou a `organizationId` + `deletedAt` + `createdAt`, e o antigo por `userId` saiu do arquivo. Com os dois de `notification` (§1.9, PR #52), seguem **oito** índices sem publicação, de nove declarados; o comando é um só |
| 5 | Retenção da coleção `auditEvent` | `PRE-PRODUCTION.md` §1.3 | **continua aberto**, estacionado (E5) |
| 6 | ⚠️ `main` sem branch protection | `PRE-PRODUCTION.md` §9 (`:881-957`, era `:801-877` até a PR #78) | **continua aberto**, remedido em 2026-11-28 (noite) pós-PR #81 (404, `[]`; quatro PRs abertas, todas do Dependabot). A PR #81 entrou com os seis checks verdes, na PR e no merge. Remedido em 2026-11-28 pós-PR #79 (404, `[]`; quatro PRs abertas, todas do Dependabot). A PR #79 entrou com os seis checks verdes, na PR e no merge. Remedido em 2026-11-27 pós-PR #78 (404, `[]`; quatro PRs abertas, todas do Dependabot). A PR #78 entrou com todos os checks verdes, na PR e no merge. Remedido em 2026-11-25 pós-PR #75 (404, `[]`; as mesmas cinco PRs do Dependabot abertas). A PR #75 entrou com o `e2e` vermelho na execução dela (`gh run 45625331528`), o segundo merge seguido com um check vermelho. Remedido antes em 2026-11-24 pós-PR #74 (404, `[]`; cinco PRs abertas, todas do Dependabot); estacionado (E3). A PR #74 entrou com o job `secrets` vermelho na execução dela; com a proteção exigindo `secrets`, o merge teria parado. Remedido antes em 2026-11-23 pós-PR #73 (404, `[]`, 73 PRs). Sem proteção, o merge da PR #73 entrou com o `e2e` da PR verde e deixou a `main` com a execução de merge vermelha; com a proteção, o check exigido é o da PR, então o caso se repetiria. **Ampliado pela PR #65:** o §9 passou a pedir os checks `verify`, `e2e`, `secrets` e `audit`. É o que falta para o item 2 de `e2e-testing`, arquivada com esse ⚠️ |
| 7 | Backfill de instantes em base que já tem dado | `PRE-PRODUCTION.md` §1.4 | **continua aberto**; não é mensurável daqui |
| 8 | Ninguém vigia a trilha de erro (nenhum coletor) | `PRE-PRODUCTION.md` §11 | **continua aberto**, remedido em 2026-11-28 (noite) pós-PR #81: os quatro SDKs dão 0 e as linhas com `logEvent(` fora de testes passaram a **64**. É o objeto da posição 1 da rodada de todas as specs. Remedido em 2026-11-28 pós-PR #79: os quatro SDKs dão 0 e as linhas com `logEvent(` fora de testes seguem em **59**. Remedido em 2026-11-27 pós-PR #78: os quatro SDKs de coletor dão 0, e as linhas com `logEvent(` fora de testes passaram a **59**. A PR #78 somou casos que só um coletor alcança, como o `audit/subject-not-found` da confirmação de e-mail sem titular. Remedido em 2026-11-25 pós-PR #75: os quatro SDKs de coletor dão 0 e as linhas com `logEvent(` fora de testes seguem em **58** (a PR #75 não mexeu em código). Remedido antes em 2026-11-24 pós-PR #74: `git grep` por `@sentry`, `@logtail`, `@axiomhq` e `betterstack` em `apps/` e `packages/` devolve 0, e as linhas com `logEvent(` fora de testes passaram a **58**: a PR #74 trocou os sete `console.error` de `packages/auth/server.ts` por `logEvent("auth", …)`, sete casos que só um coletor alcança. Em 2026-11-23, pós-PR #73, eram 51 (50 chamadas e a definição). A PR #73 não somou caso, e o CI do merge dela repetiu as 12 linhas `[request] failed` de cliente que fechou a conexão. A PR #72 não somou caso, mas o CI dela mostrou o inverso: sete `[request] failed` de cliente que fechou a conexão, que um coletor transformaria em alerta falso (ver [Achados da PR #72](#-achados-da-pr-72-2026-11-23)). A PR #64 somou um caso que só um coletor alcança: a revogação que falha sai como `[auth] session-revoke-failed` (`(shared)/lib/session-revocation.ts:15`, `account/sessions/revoke/route.ts:13`), e a tela mostra o aviso; estacionado (E1). A PR #58 somou um caso que só um coletor alcança: a falha na conferência do convidado sai como `[organization] invitation-member-check-failed` (`organization/invitations/route.ts:82`), e a tela mostra `503 ORGANIZATION_INVITATION_FAILED`. A PR #57 somou quatro casos que só um coletor alcança: o convite gravado cujo e-mail falhou (`[organization] invitation-delivery-failed`, `organization/invitations/route.ts:162`), a organização que não se cria no cadastro (`membership-create-failed`, `organization-membership.ts:96`) e a migração dos registros antigos que falha ou para no teto (`legacy-claim-failed` e `legacy-claim-unfinished`, `:41` e `:37`). A PR #56 somou dois casos: a entrega do link que falha depois da resposta sai só como `[auth] email-link-delivery-failed` (`auth/sign-in/email-link/request/route.ts:40`), e o provedor de link desligado num projeto real só aparece como `[auth-action-link] refused` no log, com a tela dizendo "Confira seu e-mail" (`PRE-PRODUCTION.md` §15). A PR #52 somou mais um caso: a notificação que não se grava sai só como `[notifications] emit-failed` no log (`(shared)/lib/notifications.ts:46`), e o produtor segue sem ela. A PR #51 trocou um caso por outro: o desvínculo da senha que falha no meio agora registra o `uid` no log (`password-unlink-email-restore-failed`, `account/sign-in-methods/[id]/route.ts:125`), mas a conta pode seguir sem e-mail, e só um coletor faz alguém ver a linha. A PR #50 acrescentou mais um caso que só um coletor alcança: a falha persistente da desativação no primeiro contato vai só para o log (`archived-account-lockout-failed`, `user-merge.ts:64`). A PR #48 tinha deixado o desvínculo da senha sem registro nenhum do `uid` (achado fechado pela PR #51) |
| 9 | Health check da plataforma não aponta para `/health/ready` | `PRE-PRODUCTION.md` §11 | **fora de escopo** da auditoria: configuração de plataforma |
| 10 | `SESSION_COOKIE_DOMAIN` em subdomínios distintos | `PRE-PRODUCTION.md` §7 | **continua aberto** (configuração de deploy). Desde a PR #49 o e-mail preenchido em "Ajuda e contato" depende dele: a landing lê a sessão compartilhada, e o `/test` só mediu em `localhost` (🔒). **Ampliado na branch de `app-layout-single-domain` (2026-12-17):** no `single` o cookie fica no domínio público, vazio ou com o domínio registrável (`PRE-PRODUCTION.md:1115-1116`); a pendência original segue para o `split` |
| 11 | Cloud Storage não ativado (plano Blaze) | `PRE-PRODUCTION.md` §6 | **continua aberto** em produção. Desde a PR #31, upload, avatar e o passo `storage` do expurgo rodam e têm teste sob o emulador; contra bucket real seguem sem prova o objeto que não abre sem assinatura e a expiração da URL V4 |
| 12 | Revogação de sessão nunca provada ponta a ponta | *(só neste arquivo)* | **metade fechada**, reconhecido na auditoria pós-PR #34: o `/test` de `compliance-docs-kit` mediu em 2026-09-30, contra o projeto Firebase de desenvolvimento, que depois de `revokeRefreshTokens` o cookie emitido antes volta `null`, o bearer volta `null` em `resolveApiActor` e `createSessionCookie` com o token anterior lança `auth/id-token-expired` (`docs/features/compliance-docs-kit/test/report.md`, tabela "Resultado bruto"). É a prova que a ressalva de `session-refresh` pedia para a camada de verificação. **Continua aberto** só o percurso de navegador: sair numa app e ver a outra perder a sessão. O `/test` da PR #35 somou a medição da conta desativada (bearer recusado com e sem revogação, e depois da reativação) e também não subiu navegador |
| 13 | Envio real de e-mail nunca provado | `PRE-PRODUCTION.md` §3 | **continua aberto** (exige domínio com SPF/DKIM). O `/test` da PR #24 viu o envio do e-mail de verificação falhar sob o emulador, com `RESEND_TOKEN` vazio, como esperado. O `/test` da PR #29 deixou 🔒 o e-mail de verificação depois do cadastro pela API (critério 20). O `/test` de `brand-config` deixou 🔒 o nome da marca com acento na caixa de entrada. O `/test` da PR #33 deixou 🔒 a entrega do aviso ao endereço antigo e do link ao novo; sem Resend o pedido responde `503 EMAIL_NOT_CONFIGURED`, medido nos 3 idiomas. O `/test` da PR #49 deixou 🔒 a entrega do formulário de contato na caixa de suporte; sem Resend a rota responde `503 CONTACT_UNAVAILABLE`, e com token falso, `503 EMAIL_SEND_FAILED`, medidos nos 3 idiomas. O `/test` de `web-auth-forms` (PR #55) deixou 🔒 o e-mail de verificação pedido pelo cadastro da landing; sem Resend, `503 EMAIL_NOT_CONFIGURED` nos 3 idiomas. O `/test` da PR #56 deixou 🔒 a entrega do link de acesso; sem Resend, `503 EMAIL_NOT_CONFIGURED`, e com token falso o Resend recusou e a resposta seguiu `200`, sem endereço no log. O `/test` da PR #57 deixou 🔒 a entrega do convite; sem Resend, o `POST /organization/invitations` responde `503 EMAIL_NOT_CONFIGURED` antes de gravar (`organization/invitations/route.ts:55-60`, era `:53-58` até a PR #59), e o `PRE-PRODUCTION.md:752-753` registra que o ciclo com e-mail real nunca rodou. O `/test` da PR #59 deixou 🔒 o envio do convite pelo dono novo e o rótulo "convite enviado" na trilha, pelo mesmo motivo |
| 14 | CSP Report-Only na `apps/web` | `PRE-PRODUCTION.md` §10 | **continua aberto**, deliberado |
| 15 | Contas de QA acumuladas no projeto de desenvolvimento | `PRE-PRODUCTION.md` | **continua aberto, não recontado**: exige o console do Firebase. O `/test` da PR #35 criou e apagou a própria conta (`PRE-PRODUCTION.md:1278`, era `:1275` até a PR #74, `:1228` até a PR #73, `:1203` até a PR #71, `:1162` até a PR #65 e `:1153` até a PR #64). Pelos relatórios, todos os `/test` desde a PR #37 rodaram sob o emulador, com contas `@example.com` que morreram com o processo; o da PR #56 criou cinco `qa-magic-link-*@example.com` lá, e o da PR #57 rodou sob o emulador, que parou sem exportar (`STATE.md` da feature). Os dois `/test` da PR #58 não criaram dado de QA (os `STATE.md` registram "sem dado de QA"). O da PR #59 rodou sob o emulador, com três contas `qa-ownership-*@example.com` e a do seed, apagadas pelo próximo seed (`test/report.md` da feature). O da PR #73 rodou sob o emulador, com onze contas `qa-dpq-slice-3-*@example.com` que morreram com o processo, e não criou conta em projeto real (`test/report.md` da feature). A lista de cada rodada está no relatório da feature e na versão deste arquivo em `9c793c6`. O console não foi aberto |
| 16 | Branches mergeadas vivas no remoto | `PRE-PRODUCTION.md` | **continua aberto**, remedido em 2026-11-28 (noite) pós-PR #81: 76 cabeças, com `feat/cycle-backlog-2026-11-28`, a da PR #81, viva depois do merge. Remedido em 2026-11-28 pós-PR #79: 75 cabeças, as mesmas da rodada anterior; `feat/design-system-refresh`, a da PR #79, segue viva depois do merge. **Ampliado** em 2026-11-27 pós-PR #78: `git ls-remote --heads origin` devolve 75, com `feat/audit-log-levels`, a da PR #78, viva depois do merge, e `feat/design-system-refresh`, a desta auditoria, ainda sem PR. Em 2026-11-25 pós-PR #75: `git ls-remote --heads origin` devolve 73, as 72 da rodada anterior e `guilhermebittelbrunn/spec-sync`, a da PR #75, viva depois do merge. Em 2026-11-24 pós-PR #74, `git ls-remote --heads origin` devolvia 72, as 71 da rodada anterior e `feat/delivery-security-hardening`, a da PR #74, viva depois do merge. Em 2026-11-23 pós-PR #73 eram 71: as 70 da rodada anterior e `guilhermebittelbrunn/cycle-command-v13`, a da PR #73, que ficou viva depois do merge, como a `feat/delivery-product-quality-slice-2`, a `feat/delivery-product-quality` e a `feat/delivery-infra-hardening`; as cinco do Dependabot são de PRs abertas e não contam como mergeadas. As branches das PRs #56 a #63 seguem vivas. O registro das rodadas anteriores está nas versões deste arquivo em `afb5b35` e `18288c9` |
| 17 | Login com Google sem passe manual com conta real; desde a PR #48, também vincular e confirmar o Google num projeto real | *(só neste arquivo)*; o "User account linking" e os domínios autorizados estão no `FORKING.md` §4, passos 3 e 4 | **continua aberto, ampliado em 2026-10-19.** O `/test` da PR #24 não percorreu o Google no emulador; o da PR #48 percorreu, mas com o IdP falso do emulador. Ficaram 🔒 o popup real do Google, a escolha de "User account linking" do projeto (que muda o primeiro login com Google de uma conta com senha) e a mensagem de `auth/unauthorized-domain` num domínio fora da lista |
| 18 | `storage.rules` nunca publicado (o teste veio com a PR #31) | `PRE-PRODUCTION.md` §6 e `:54-58` | **metade fechada** pela PR #31: `storage.rules` e `firestore.rules` têm teste contra emulador no `verify` (20 e 145 testes; entrega em [`storage-emulator-rules-tests`](../../docs/features/storage-emulator-rules-tests/spec.md)). **Continua aberto** publicar no projeto real, que depende da 11 |
| 19 | Conferir a retenção de log da plataforma | `PRE-PRODUCTION.md` §11 | **fora de escopo** da auditoria: painel do provedor |
| 20 | Reabertura do consentimento no `ProfileDropdown` nunca vista num browser | *(só neste arquivo)* | **continua aberto** |
| 21 | No modo `simple` o titular não alcança a aba de privacidade | `PRE-PRODUCTION.md`, seção "Pendência — no modo `simple`…" | **premissa falsa, medida**: o `simple` não restringe o painel comum, então o titular alcança a aba. **Fechada pelo usuário em 2026-09-25.** A nota de correção fica no documento. Volta se o `simple` passar a restringir o painel comum (E10). **Sem premissa desde a branch de `app-layout-single-domain` (2026-12-17), aguardando merge:** a seção foi reescrita (`PRE-PRODUCTION.md:1493-1503`) e diz que o `simple` só esconde a cobrança e que a aba fica em `/{locale}/account?tab=privacy` nos dois layouts. **Fechada na branch** |
| 22 | `NEXT_PUBLIC_PRIVACY_CONTACT` precisa ser definida por fork | `PRE-PRODUCTION.md` §7 (checklist) | **continua aberto, reduzido em 2026-10-19.** Vazia, o canal cai no formulário de contato, que desde a PR #49 entrega na caixa de `NEXT_PUBLIC_APP_SUPPORT_EMAIL` e mostra o canal como indisponível sem ela ou sem a Resend. Deixou de ser maquete, mas o fork ainda precisa definir uma das duas variáveis para o titular ter canal |
| 23 | Stripe por fork: catálogo recorrente, Customer Portal, endpoint de webhook na versão `2025-09-30.clover` com **seis** eventos (a PR #27 acrescentou `invoice.paid` e a PR #38, `entitlements.active_entitlement_summary.updated`, `PRE-PRODUCTION.md:545`, era `:542` até a PR #74 e `:456` até a PR #52), recursos cadastrados no Dashboard para o gate por recurso, conferir o custo do Entitlements, chaves na `apps/api`, TTL opcional de `paymentEvent`; e a decisão sobre checar assinatura duplicada na Stripe antes do release | `PRE-PRODUCTION.md` §12 | **continua aberto**. A PR #33 acrescentou ao §12 habilitar a edição do e-mail no Customer Portal, porque a troca de e-mail não atualiza o `customer`. Cinco critérios de `billing-subscription`, quatro de `admin-billing-insights` o cancelamento real no arquivamento pelo admin (PR #28) , o botão de checkout em carregamento (PR #32) a entrega real do evento de recursos (PR #38) e o catálogo, as chamadas e o checkout reais da `/pricing` (PR #47) e a segunda tentativa de arquivamento com assinatura viva (PR #50) e os três avisos de mudança da assinatura no sino (PR #52) e o aviso de checkout na conta reorganizada (PR #62) seguem 🔒 até uma conta real existir. A PR #47 acrescentou ao §12 o parágrafo da página de preços (`PRE-PRODUCTION.md:562-567`, era `:526-531` até a PR #57), sem passo novo: o catálogo é o mesmo da aba de cobrança. `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` seguem vazias nos `.env` locais |
| 24 | 🆕 `ARCJET_KEY` por fork: sem ela o rate limit é no-op, e o cadastro pela API passa a depender dela (a rota usa o Admin SDK, fora do limite do Firebase por IP) | `PRE-PRODUCTION.md` §8 (`:764-800`, era `:761-788` até a PR #65 e `:761-779` até a PR #64) | **aberto**, entrou com a PR #29. **Ampliado pela PR #65:** com a chave, a landing também consulta o Arcjet em toda página que serve (o bloqueio de bot passou a rodar), e a cota precisa caber esse tráfego; os dois orçamentos da API levam o `shield` em `DRY_RUN`, e passar para `LIVE` depois de uma semana em produção é a caixa nova do §8 (`:794-800`). Localmente, o bloqueio só decide com `ARCJET_ENV=development` (`docs/FORKING.md:395`, era `:364` até a PR #75 e `:363` até a PR #71). **Ampliado pela PR #64:** sem a chave, o orçamento padrão também é no-op, então todo `POST`, `PUT`, `PATCH` e `DELETE` da API fica sem limite; com a chave, o orçamento padrão consulta o Arcjet em toda escrita, e a cota do plano gratuito não foi medida (a caixa "Conferir o plano do Arcjet", `:786-792`). O `429` dos dois orçamentos ficou 🔒 no `/test`. A lista estrita tem 21 caminhos (`apps/api/proxy.ts:74-96`, era `:70-92` até a PR #74). Critério 19 do `/test` da fatia 1 🔒. Desde a PR #36, a chave precisa ter o prefixo `ajkey_`: sem ele, a API trata a chave como ausente e registra um erro no boot, e o build de `app` e `web` falha (`PRE-PRODUCTION.md:779-781`). A chave válida contra a Arcjet real segue 🔒 (`/test` da tarefa `arcjet-key-lazy-validation`). O `/test` da PR #46 deixou 🔒 o `429` do `/auth/sign-in`, pelo mesmo motivo (remedido em 2026-10-16). Desde a PR #49 a lista inclui `POST /contact`, e o §8 diz que, sem a chave, qualquer script enche a caixa de suporte e gasta a cota da Resend (`:772-773`); o `429` real da rota ficou 🔒. Desde a PR #51, sem a chave, nada limita quantos corpos acima do teto alguém manda às rotas públicas; até a PR #53 cada um prendia uma conexão por até cerca de 300 s, e desde ela o `413` fecha a conexão, então sobra o custo de cada invocação. Desde a PR #56 a lista inclui `POST /auth/sign-in/email-link/request`; sem a chave, o pedido de link manda e-mail sem teto, como a recuperação de senha, e o `429` real ficou 🔒. Desde a PR #57 a lista inclui `/organization/invitations`, `/invitations/preview` e `/invitations/accept` (17 caminhos, `apps/api/proxy.ts:60-78` até a PR #64); sem a chave sobram o teto de 20 convites pendentes e o intervalo de 60 s entre reenvios (`PRE-PRODUCTION.md:727-729`). **Ampliado na branch de `app-layout-single-domain` (2026-12-17):** no `single`, o rewrite local chegou ao app sem `x-forwarded-for`; se a Vercel fizer o mesmo, o limite por IP das rotas do app agrupa todos os visitantes. O §25 manda conferir o `ip.src` no painel do Arcjet com duas redes (`PRE-PRODUCTION.md:1119-1123`) |
| 25 | 🆕 Fechar o cadastro pelo REST do Identity Toolkit com a chave pública, que ainda aceita senha de 6 ou 7 (Identity Platform: password policy em `ENFORCE` ou cadastro pelo cliente desligado) | `PRE-PRODUCTION.md`, "Declaração — o que a política de senha não alcança" | **opcional, declarado**: o upgrade tem custo ou teto (3.000 DAU no Spark). Critério 18 do `/test` da fatia 1 🔒 |
| 26 | 🆕 Marca por fork: `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_LOGO_URL` e `NEXT_PUBLIC_APP_SUPPORT_EMAIL` nos projetos `app`, `web` e `api`, logo numa URL `https` pública, ícones do produto no lugar dos padrões | `PRE-PRODUCTION.md` §13 (`:921-934`, era `:902-915` até a PR #65 e `:893-906` até a PR #64) | **aberto**, entrou com a PR #30. Sem ela, o produto sobe com o nome `next-boilerplate`; não bloqueia nada. Desde a PR #33, sem `NEXT_PUBLIC_APP_SUPPORT_EMAIL` o aviso de troca de e-mail sai sem a linha de suporte, que é o canal para contestar (`PRE-PRODUCTION.md` §3). Desde a PR #49, sem ela o formulário de contato fica indisponível, e a variável precisa estar na `api` (o destino) e na `web` (decide se o formulário aparece) (`:927-930`, era `:911-914` até a PR #65) |
| 27 | 🆕 Custo e latência da leitura de sessão em cada requisição autenticada | *(só neste arquivo)*; a declaração de sessões do `PRE-PRODUCTION.md` (`:1140`, era `:1137` até a PR #74, `:1090` até a PR #73, `:1065` até a PR #71, `:1024` até a PR #65 e `:1015` até a PR #64) fala da recusa, não do custo | **aberto**, entrou com a PR #39. Toda requisição autenticada lê o documento da sessão antes do guard (`session-tracker.ts:106-134`), além da leitura do perfil. No emulador, `GET /auth/session` p50 9,3 ms; em produção, latência e consumo da cota de leituras do Firestore não foram medidos (🔒 no `/test`) |
| 28 | 🆕 Política de TTL em `notification.expiresAt` (90 dias), e os dois índices compostos de `notification` | `PRE-PRODUCTION.md` §1.9 (`:253-298`) | **aberto**, entrou com a PR #52. Os índices foram medidos em 2026-10-20 e duas vezes em 2026-10-21 e não estão publicados no projeto de referência (somam às linhas 1 a 4). A TTL exige faturamento ativo no projeto; sem ela nada quebra, as notificações ficam até a exclusão da conta e o prazo de 90 dias do `ROPA.md` §10 deixa de valer. A auditoria não tem leitura da TTL pelas ferramentas que usa; conferir com `gcloud firestore fields ttls list`. Os critérios 18 e 19 do `/test` ficaram 🔒 |
| 29 | 🆕 Login por link num projeto real: provedor "E-mail/senha" com "Link de e-mail" ativo no console, domínio da app autorizado e `EMAIL_LINK_SIGN_IN_ENABLED="true"` na `apps/api`, só para o fork que liga o recurso | `PRE-PRODUCTION.md` §15 (`:678-710`) | **aberto**, entrou com a PR #56. Desligado por padrão, então não bloqueia quem não liga. O documento marca ⛔ "nunca foi provado de ponta a ponta fora do emulador": com o provedor desligado ou o domínio fora da lista, o pedido responde `200` e nenhum e-mail sai. Os critérios de falha do provedor e de `429` do `/test` ficaram 🔒. Depende das pendências 13 e 24 |
| 30 | 🆕 Membros e convites num projeto real: `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"` na `api` e na `app`, a TTL opcional em `organizationInvitation.expiresAt`, e os três índices de `entity` por organização publicados antes do deploy da API | `PRE-PRODUCTION.md` §16 (`:712-756`, era `:709-751` até a PR #59) e §1.10 (`:299-331`) | **aberto**, entrou com a PR #57; remedido em 2026-10-28, pós-PR #59, que acrescentou ao §16 o passo da transferência ("Tornar dono") no roteiro de validação, sem passo novo de infra. Desligado por padrão, então membros e convites não bloqueiam quem não liga; os índices de `entity` valem para todo fork (pendências 1 e 4). O documento marca que o ciclo com e-mail real nunca rodou. Desligar a variável com membros não desfaz a equipe (`:744-746`). Os critérios de rate limit, entrega, índices e TTL do `/test` ficaram 🔒. Depende das pendências 13 e 24 |
| 31 | 🆕 Restringir as chaves do Firebase: a do navegador por referenciador HTTP e por API, e uma chave separada, só com restrição de API, para `FIREBASE_WEB_API_KEY` | `PRE-PRODUCTION.md` §17 (`:950-974`) · `docs/FORKING.md` §4, passo 8 (`:249-256`, era `:218-225` até a PR #75 e `:217-224` até a PR #71) | **aberto**, entrou com a PR #65. Vale para todo fork e para o projeto de referência. O documento traz o `curl` que confere: a chave restrita responde 403 sem `Referer`, e 400 quer dizer que ela aceita chamada de qualquer origem. A auditoria não mediu a chave do projeto de referência, para não usar credencial |
| 32 | 🆕 Repositório de referência: o alerta #1 de secret scanning (`google_api_key`, aberto desde 2026-04-04, apontando para um commit em `origin/main`) e os alertas e as atualizações de segurança do Dependabot desligados | *(só neste arquivo)* para o alerta; `PRE-PRODUCTION.md` §9 (`:884`, era `:804` até a PR #78) para o Code security | **aberto**, era pergunta em aberto de `delivery-infra-hardening`, que foi arquivada. Remedido em 2026-11-28 (noite), pós-PR #81: idem. Remedido em 2026-11-28, pós-PR #79: idem à rodada anterior. Remedido em 2026-11-27, pós-PR #78: o #1 segue `open` (`google_api_key`), e `dependabot_security_updates`, `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` seguem `disabled`. Remedido em 2026-11-25, pós-PR #75: o #1 segue `open` (`google_api_key`); `dependabot_security_updates` e `secret_scanning_non_provider_patterns` seguem `disabled`. Remedido em 2026-11-24, pós-PR #74: o #1 segue `open` (`google_api_key`), e o `security_and_analysis` segue igual. Remedido em 2026-11-23, pós-PR #73: idem. Medido antes, no mesmo dia: `gh api …/secret-scanning/alerts` → o #1 `open`; `security_and_analysis` com `dependabot_security_updates: disabled`, `secret_scanning_validity_checks: disabled` e `secret_scanning_non_provider_patterns: disabled`. A recomendação da spec continua: restringir a chave no Google Cloud (ou rotacioná-la), conferir o login e fechar o alerta como "revoked". É ação de console, sua |
| 33 | 🆕 Um ref local de checkpoint do Conductor guarda três `.env` com chave privada | a máquina do dono · `docs/features/delivery-infra-hardening/analyze/plan.md:704` (P5) | **aberto, não medido em 2026-11-27** (0 refs neste workspace e no `origin`) **nem em 2026-11-25**: esta auditoria rodou num workspace que não tem os refs do Conductor (`git for-each-ref 'refs/conductor-checkpoints/*'` → 0 aqui), e a regra do ciclo proíbe olhar outro checkout; o `origin` segue sem nenhum (`git ls-remote origin 'refs/conductor-checkpoints/*'` → 0). Remedido em 2026-11-24, pós-PR #74: 663 refs de checkpoint no repositório local e nenhum no `origin` (`git ls-remote origin 'refs/conductor-checkpoints/*'` → 0), e o ref `conductor-archive-bb3ed7d1-…` segue lá. Em 2026-11-23, pós-PR #73, o ref existia no repositório local (entre 657 refs de checkpoint; eram 652) e nenhum ref de checkpoint está no `origin` (`git ls-remote origin 'refs/conductor-checkpoints/*'` → 0). O risco é um `git push --all` ou `--mirror`. Apagar o ref é decisão sua e irreversível; a auditoria não mexeu |
| 34 | 🆕 Imagem de compartilhamento e indexação por fork: `NEXT_PUBLIC_WEB_URL` no projeto `web` da Vercel com o domínio público, a landing conferida num validador de Open Graph, o `x-robots-tag` conferido numa preview da landing e, para fork que já esteve no ar, a remoção das URLs do painel e da API pedida no Search Console | `PRE-PRODUCTION.md` §18 (`:975-999`) | **aberto**, entrou com a PR #71. Sem `NEXT_PUBLIC_WEB_URL`, a `og:image` aponta para `localhost` e o cartão sai sem imagem em toda rede social. A preview da landing não leva `noindex` do código, de propósito; fica fora do índice só pela proteção de previews da Vercel. O validador ficou 🔒 no `/test` |
| 35 | 🆕 Eventos de conversão no GA4 por fork: propriedade GA4, `NEXT_PUBLIC_GA_MEASUREMENT_ID` nos projetos `web` e `app` da Vercel, e `sign_up` e `generate_lead` marcados como eventos principais (mais os eventos do produto, se o fork criar) | `PRE-PRODUCTION.md` §19 (`:1000-1045`) · `docs/FORKING.md` §7.4 (`:403-418`, era `:372-387` até a PR #75) | **aberto**, entrou com a PR #73. Só vale para o fork que usa Google Analytics. Sem o id, nada quebra: o hook não faz nada e cadastro e contato seguem iguais (`packages/analytics/keys.ts:7-13`, `events.ts:20-31`). Com o id e sem marcar os eventos, eles chegam ao GA4 mas não contam como conversão. Ver os eventos numa propriedade real ficou 🔒 no `/test` |
| 36 | 🆕 Login com GitHub e Microsoft num projeto real: apps OAuth no GitHub e no Azure, provedores ligados no Firebase e o caso do e-mail já usado por outro método conferido em projeto real | `PRE-PRODUCTION.md` §20 (`:914`) | **aberto**, entrou com a PR #82. Desligado por padrão; o `/test` deixou 4 critérios não verificados |
| 37 | 🆕 Segundo fator (TOTP) num fork que liga: `AUTH_SECOND_FACTOR_KEY` na `api` e o risco residual declarado | `PRE-PRODUCTION.md` §21 (`:949`) | **aberto**, entrou com a PR #82. Sem a chave, a seção não aparece e o login é o de antes |
| 38 | 🆕 Sandbox da Stripe para cobrança internacional, compra avulsa, confirmação na volta do checkout, teste grátis e código promocional: catálogo em várias moedas, imposto calculado, Boleto, Pix, SEPA e ACH reais contra o prazo de 7 dias, preço avulso ativo e estorno, e o roteiro F1 a F3 de `checkout-return-sync` | `PRE-PRODUCTION.md` §12, passos 10 e 11 (a partir de `:631`) e o checklist em `:661-664` | **aberto**, entrou com a PR #82 e foi ampliado pelas PRs #83 e #84. As três fatias de `international-billing` e a compra avulsa entram desligadas; a confirmação na volta funciona sem configuração extra, mas só se prova contra a Stripe. A PR #84 somou o teste grátis por metadado do preço e o código promocional por `BILLING_PROMOTION_CODES_ENABLED`, os dois opcionais, com três critérios 🔒 do `/test` (`PRE-PRODUCTION.md:818-840`) |
| 39 | 🆕 O harness recusa o `Write` do `test/report.md` quando quem escreve é o subagente `analista-qa` ("Subagents should return findings as text") | *(só neste arquivo)*; a definição do agente em `.claude/agents/` e as permissões do harness | **aberto**, entrou na rodada de 2026-12-02: aconteceu nas três features, e o orquestrador gravou o relatório a partir do texto devolvido. Sem dono: é configuração de ferramenta, fora do mandato do ciclo. Saídas possíveis: liberar a escrita em `docs/features/**/test/` para o agente, ou assumir no `/test` que o orquestrador grava o relatório |
| 40 | 🆕 Lista de espera num fork: `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` na landing, Resend para a confirmação, `ARCJET_KEY` para o rate limit e a remoção dos documentos de `waitlistEntry` quando o produto abre | `PRE-PRODUCTION.md` §22 (`:1025`) | **aberto**, entrou com a PR #96. Desligada por padrão; sem a variável, a landing segue com o cadastro |
| 41 | 🆕 `CRON_SECRET` na `apps/api` para o job diário de reengajamento, e o cabeçalho `List-Unsubscribe` conferido num provedor real | `PRE-PRODUCTION.md` §23 (`:1047`, `:1055`, `:1062`) | **aberto**, entrou com a PR #96. Sem o segredo, o cron da Vercel é recusado e nenhum e-mail de retorno sai; o reengajamento já nasce desligado |
| 42 | 🆕 Créditos de uso num fork: metadado do produto de pacote na Stripe, o índice composto de `creditEntry` publicado e os termos de uso com a regra de estorno | `PRE-PRODUCTION.md` §24 (`:1069`, índice em `:1080`) | **aberto**, entrou com a PR #96. Sem produto de pacote, a seção de créditos não aparece; o índice também soma às linhas 1 a 4 |
| 43 | 🆕 Um domínio só num fork que usa `NEXT_PUBLIC_APP_LAYOUT=single`: dois projetos na Vercel, `APP_ZONE_URL` no build da web, Deployment Protection do app desligada ou com bypass, a flag nos três projetos, as URLs públicas iguais, `CORS_ORIGIN`, o domínio autorizado no Firebase Auth e a conferência do IP no Arcjet | `PRE-PRODUCTION.md` §25 (`:1092-1131`) · `docs/FORKING.md` §5, "Um domínio só" (`:405-464`, era `:397-456` até `kickoff-app-layout-decision`) | **aberto**, entrou com a branch de `app-layout-single-domain`, aguardando merge. Sem `APP_ZONE_URL`, a web sobe sem rewrite e os caminhos do painel respondem 404 (modo degradado, conferido em build). O rewrite na borda da Vercel, o cookie num domínio real e o segundo fator atrás do rewrite não rodaram em ambiente nenhum (`:1130-1131`); no `/test` ficaram 🔒 |
| 44 | 🆕 Rotas `/api/*` da landing fora do Arcjet, agora com o `GET /api/auth/session`: com `Origin` forjado fora do navegador e qualquer valor de cookie, cada requisição faz duas leituras na API (`GET /auth/me` e `GET /account`), e nenhuma das duas conta em limite de taxa, porque o proxy da API só limita `GET` listado na lista estrita (`apps/api/proxy.ts:46-47`, `:134-143`) | *(só neste arquivo)*; a spec entregue registra o assunto em `docs/features/landing-session-awareness/spec.md:211-213`, e o `docs/delivery/01-security-review.md` não o cita | **aberto**, entrou com a branch de `landing-session-awareness`, aguardando merge. **Dono: a parte 1 do `/deliver`** (revisão de segurança) de cada fork, por decisão da entrega; no core, sem dono até a D7. A rota responde só no mesmo origin para o navegador (`packages/auth/session-routes.ts:218`) e não chama a API sem cookie (`:227-230`). O custo por requisição forjada (verificação do cookie e leitura do documento de sessão, que soma à 27) não foi medido |

### Âncoras do `PRE-PRODUCTION.md` relidas em 2026-12-17

**22h, em `3144287`.** O `PRE-PRODUCTION.md` não mudou desde a tarde. O `docs/FORKING.md` ganhou 8 linhas no §0 e
mais 5 na entrega de `single-layout-top-navigation`, depois do §4: §4 passo 3 `:311` e passo 4 `:333` (17), passo 8
`:345-352` (31), `ARCJET_ENV` em `:561` e §7.4 `:563-586` (24 e 35), "Um domínio só" `:405-464` (43).

**Tarde, em `3262c2b`.** O §25 entrou em `:1092-1131`, antes de "Fortemente recomendados", e a pendência do modo
`simple` encolheu 26 linhas. Até o §24 nada andou. Depois: §8 `:1139-1180` (24), §9 `:1181-1257` (6), §10 `:1258` (14),
§11 `:1266` (9 e 19), §13 `:1317-1330` (26), §17 `:1346-1370` (31), §18 `:1371-1395` (34), §19 `:1396-1455` (35), a
privacidade do modo `simple` em `:1493` (21), a declaração da sessão em `:1522` (27), a da política de senha em `:1583`
(25) e as contas de QA em `:1636` (15). No `docs/FORKING.md`, que ganhou 57 linhas a partir de `:394`: `ARCJET_ENV` em
`:548` e §7.4 `:550-573` (24 e 35); os passos do §4 (17 e 31) não andaram.

**Manhã, em `39ea92b`.** As linhas da tabela citam o `PRE-PRODUCTION.md` com o número de linha da época em que cada uma entrou. Em `39ea92b`, as
seções estão em: §1.1 `:61` (linha 4), §1.2 `:85` (3), §1.3 `:105` (5), §1.4 `:147` (7), §1.5 `:170` (1), §1.7 `:219`
(2), §1.9 `:284-329` (28), §1.10 `:330-363` (1 a 3 e 30), §3 `:431`, com o ⛔ em `:441` (13), §6 `:488` (11), §7 `:568` (10
e 22), §8 `:1098-1139` (24), §9 `:1140-1216` (6), §10 `:1217` (14), §11 `:1225` (9 e 19), §12 `:635` (23 e 38, com os
passos 10 a 12 em `:798`, `:813`, `:828` e o checklist 🔒 em `:668-678`), §13 `:1276-1289` (26), §15 `:875-908` (29), §16
`:909-954` (30; o convite que nunca rodou em `:952`, linha 13), §17 `:1305-1329` (31), §18 `:1330-1354` (34), §19
`:1355-1414` (35), §20 `:955` (36), §21 `:990` (37), a declaração da sessão em `:1507` (27), a da política de senha em
`:1568` (25), a privacidade do modo `simple` em `:1452` (21) e as contas de QA em `:1621` (15). Fora dele: `docs/FORKING.md`
§4 passo 3 `:303` e passo 4 `:325` (17), passo 8 `:337` (31), `ARCJET_ENV` em `:493` (24) e §7.4 `:495-518` (35); a lista
estrita do `apps/api/proxy.ts` em `:88-119`, com 30 caminhos (24); `session-tracker.ts`, `recordNewSession` em `:112` e
`trackSession` em `:151` (27); `sendAnalyticsEvent` em `packages/analytics/events.ts:32`, com `begin_checkout` e
`purchase` no mapa (35).

A PR #74 não criou pendência; a PR #73 criou a 35, e a PR #72 não criou pendência. A 21 foi fechada pelo usuário em 2026-09-25. A 18 fechou pela metade em 2026-09-29, e a 12 em 2026-09-30. Com a PR #56
entrou a 29, com a PR #57, a 30, com a PR #65, as 31 a 33, e com a PR #71, a 34; a PR #57 também somou casos às 1 a 4, 8, 13 e 24. O histórico de quem criou ou mudou cada linha está na versão
deste arquivo em `9c793c6`.

## Lacunas avaliadas e **não** especificadas

Descartadas de propósito, com o motivo. Reabrir exige argumento novo.

> **Em 2026-10-16, duas linhas saíram daqui** porque a descoberta as reabriu com argumento novo, escrito no topo de
> cada spec: "Notificações in-app + preferências" (3/10, "Esforço G à mão; a referência terceiriza num serviço
> pago") virou [`in-app-notifications`](../../docs/features/in-app-notifications/spec.md), entregue pela PR #52, com 4/10 remedido e corte sem preferências nem
> tempo real; "Consertar o formulário de contato da landing" ("Não é spec, é achado") virou
> [`contact-support-channel`](../../docs/features/contact-support-channel/spec.md), entregue pela PR #49, com 2 de 4 starters verificados e dois consumidores
> novos no core. Entraram nove linhas novas, marcadas com a data.
>
> **Em 2026-10-04, a linha "Tela de sessões e dispositivos ativos" saiu daqui**: virou a fatia 2 de
> [`account-security-mfa`](../../docs/features/account-security-mfa/spec.md), entregue pela PR #39.
>
> **Em 2026-09-26, cinco linhas saíram daqui** porque viraram spec ou foram absorvidas:
> gate por plano → [`plan-entitlements`](../../docs/features/plan-entitlements/spec.md), entregue em 2026-10-04 (o bloqueio em `past_due`, trial, cupom,
> reembolso e faturas em UI própria voltaram como linha própria abaixo); RoPA, incidente, DPA e transferência
> internacional → [`compliance-docs-kit`](../../docs/features/compliance-docs-kit/spec.md), entregue em 2026-09-30; troca de e-mail →
> [`account-email-change`](../../docs/features/account-email-change/spec.md), entregue em 2026-09-29; emulador de Storage e testes de rules →
> [`storage-emulator-rules-tests`](../../docs/features/storage-emulator-rules-tests/spec.md), entregue em 2026-09-28 ("promover admin pela UI" saiu porque já
> existe: campo de tipo no formulário de edição de usuário, `users/[id]/route.ts:138-139`, que desde a PR #37 trava o tipo do próprio perfil); task de teste do
> design system → [`accessibility-conformance`](../../docs/features/accessibility-conformance/spec.md), entregue em 2026-09-29.

| lacuna | prevalência | por que ficou de fora |
|--------|-------------|------------------------|
| **Bloqueio em `past_due` · reembolso e faturas em UI própria · nome do plano traduzido** (trial e cupom saíram em 2026-11-29 para [`checkout-trial-promotion-codes`](../../docs/features/checkout-trial-promotion-codes/spec.md)) | — | Fora do corte de [`billing-subscription`](../../docs/features/billing-subscription/spec.md) e de [`plan-entitlements`](../../docs/features/plan-entitlements/spec.md). O Customer Portal cobre trial, cupom, reembolso e faturas; o bloqueio por situação é decisão de produto de cada fork. |
| 🆕 2026-10-16 **App instalável (manifest de PWA) · push no navegador** | 0 de 4 páginas de features lidas mencionam | O Next.js gera o manifest nativamente e HTTPS basta para instalar (doc do Next, atualizada em 2026-07-30); os ícones já vêm de `brand-config`. Sem sinal de mercado, é decisão de fork e cabe numa tarefa P quando alguém pedir. Push exige chaves VAPID e coleção de inscrições, custo que todo fork herdaria. |
| 🆕 2026-10-16 **Aviso global do admin para todos os usuários · modo manutenção** | 0 de 4 páginas lidas mencionam | Sem prevalência. Com [`in-app-notifications`](../../docs/features/in-app-notifications/spec.md) entregue pela PR #52, o aviso para todos vira extensão dela (está no "Fora do corte" de lá): um tipo novo e um produtor que grava para cada perfil, ou uma coleção de avisos sem dono, que a central de hoje não lê. |
| 🆕 2026-10-16 **Convite de usuário pelo admin, no lugar da senha definida pelo admin** | não medido nos starters | O plugin de admin do Better-Auth cria usuário com senha, como este repositório (`users/route.ts:63`); o Clerk tem convite de aplicação por e-mail. Convite com link e expiração é o mesmo mecanismo dos convites de [`teams-organizations`](../../docs/features/teams-organizations/spec.md), entregue pela PR #57: o convite pelo admin, se vier, deve reaproveitar aquele (hash do token, validade, uso único) em vez de criar um segundo modelo. **Reavaliada em 2026-10-27, pós-PR #58,** como candidata à entrega maior pedida pelo usuário, e preterida por [`organization-ownership-transfer`](../../docs/features/organization-ownership-transfer/spec.md), entregue pela PR #59: segue sem prevalência medida, e o admin já cria usuário com senha. |
| 🆕 2026-10-16 **Lixeira e restauração de registros** | não medido (starters não trazem CRUD de domínio) | O soft delete existe (`base.repository.ts:229-231`) e `findById` ignora registro apagado. Restaurar é decisão de produto de cada fork sobre o próprio recurso. **Em 2026-11-29**, só a janela curta de desfazer no recurso de referência virou [`undo-delete`](../../docs/features/undo-delete/spec.md); a lixeira segue descartada. |
| 🆕 2026-10-16 **Seleção múltipla e ações em massa nas listagens · exportar a listagem do usuário** | não medido | Até a branch `feat/design-system-refresh`, o `Table` repassava as props do antd, e `rowSelection` passava sem código novo. Desde a PR #79, o `Table` é HTML próprio e não aceita mais `rowSelection` (`table.tsx:42-62`): seleção múltipla passa a exigir implementação no componente. O repositório base tem `deleteBulk` sem rota (`base.repository.ts:269`). Vira tarefa do fork quando a listagem dele pedir; a exportação do admin já está descartada acima. |
| 🆕 2026-10-16 **Aviso de pagamento pendente fora da aba de cobrança** | — | A aba já mostra o aviso (`AccountBillingPanel.tsx:146-150`). **Entregue pela PR #52** como produtor de [`in-app-notifications`](../../docs/features/in-app-notifications/spec.md): o tipo `subscriptionPaymentPending` aparece no sino e leva à aba (`apps/app/shared/lib/notifications.ts:22-25`). A linha fica como registro; não há banner próprio. |
| 🆕 2026-10-16 **Exemplo de IA (chat, integração com LLM)** | 2 de 4 páginas lidas (Supastarter, Open SaaS) | Arrasta chave e custo por uso de um provedor pago para todo fork, e o caso de uso é do produto. Moda com vida útil incerta; fica com o fork. |
| 🆕 2026-10-22 **Link por e-mail para conta só Google ou com e-mail não confirmado** | — | Fora da entrega de [`magic-link-sign-in`](../../docs/features/magic-link-sign-in/spec.md) (D1 e Q1 do plano): concluir o link tira a senha da conta não confirmada e acrescenta um provedor sem senha à conta só Google, e a área de conta passaria a pedir uma senha que não existe. Servir esse público pede um marcador no perfil e mudança em seis arquivos da área de conta, esforço M. Reabrir quando um fork medir que o público não confirmado pesa. |
| 🆕 2026-10-16 **Passkeys · código de acesso por e-mail (OTP)** | 2/10 (Makerkit com os dois desligados por padrão; Supastarter com passkeys) | Passkeys já estão fora do corte de [`account-security-mfa`](../../docs/features/account-security-mfa/spec.md). Suporte nativo no Firebase a nenhum dos dois foi confirmado nesta rodada; o login sem senha ficou com [`magic-link-sign-in`](../../docs/features/magic-link-sign-in/spec.md), entregue pela PR #56. |
| 🆕 2026-10-16 **Preferências de fuso horário e de e-mail · descadastro (unsubscribe)** | não medido | O fuso já é detectado no navegador e vai em cookie (`DisplayTimeZoneProvider.tsx:37-51`). O core só manda e-mail transacional, que não pede descadastro; o fork que mandar e-mail de marketing traz o mecanismo junto. **Descadastro reaberto em 2026-12-04** dentro de [`lifecycle-emails`](../../docs/features/lifecycle-emails/spec.md). |
| 🆕 **Jobs agendados (Vercel Cron) para expurgo e retenção** | — | Avaliado em 2026-09-26. Não há job concreto que o core precise rodar: o expurgo da trilha depende do prazo de retenção (E5) e o TTL de `paymentEvent` já é nativo do Firestore. Infra sem consumidor vira código morto. Reabrir quando E5 for decidida. **Reaberta em 2026-12-04** com consumidor: o e-mail de retorno a inativos de [`lifecycle-emails`](../../docs/features/lifecycle-emails/spec.md). |
| 🆕 **Exportar tabelas do admin em CSV** | não medido | Avaliado em 2026-09-26. Nenhuma tabela exporta hoje e nenhuma referência do painel foi verificada. Sem prevalência, é decisão de fork. |
| 🆕 **Aceite de termos e privacidade registrado no cadastro** | não medido | Avaliado em 2026-09-26. O aviso de privacidade é dever de informação (LGPD art. 9º), não consentimento; aceite de termos é decisão contratual de cada fork. Um link para os dois documentos junto ao botão de cadastro é achado P, não spec. |
| 🆕 **Avisos de segurança por e-mail (senha trocada, sessões encerradas, login novo)** | — | Avaliado em 2026-09-26. É o requisito 6.3.7 da ASVS 5.0.0, **nível 3** (6.3.5, login suspeito, também é nível 3). O aviso ao endereço antigo entrou em [`account-email-change`](../../docs/features/account-email-change/spec.md), entregue pela PR #33, por ser barato; o resto espera pedido. |
| 🆕 **OpenAPI / documentação da API gerada** | — | Avaliado em 2026-09-26. O SDK é o contrato e a única porta para a API (regra de ouro 1); um segundo contrato gerado envelhece junto. Vale só se o produto for uma API, como as API keys. |
| 🆕 **Banir usuário pelo admin** | 4/10 (admin) | Já existe como desativar: `disabled` no `PUT /users/[id]` (`user-admin.schema.ts:21`, `users/[id]/route.ts:147-156`) e o switch da listagem (`UsersListClient.tsx:111-139`). Desde a PR #35, desativar também corta o bearer e revoga as sessões na hora; desde a PR #37, o admin não desativa a si mesmo. |
| 🆕 **CLI de criação de fork** | 1 de 4 verificados (next-forge) | Fora do corte de [`brand-config`](../../docs/features/brand-config/spec.md), entregue em 2026-09-28 com o roteiro escrito (`docs/FORKING.md`). O script só vale depois que o roteiro se mostrar estável em forks reais. |
| 🆕 **`/.well-known/security.txt` e política de divulgação de vulnerabilidade** | não medido | Fora do corte de [`compliance-docs-kit`](../../docs/features/compliance-docs-kit/spec.md), entregue em 2026-09-30 sem ele. É código na web, e o campo `Expires` do RFC 9116 exige manutenção. |
| **Coletor de erro gerenciado (Sentry, Better Stack, Axiom)** | prática 6 | A costura existe e está vazia: `onRequestError` nos três apps, sem ninguém do outro lado. Estacionado (E1). |
| **Passos de onboarding condicionais por papel ou plano · checklist de ativação · tour interativo** | — | Fora do corte de [`onboarding-flow`](../../docs/features/onboarding-flow/spec.md), arquivada. Dependem de haver produto, e cada fork tem o seu. O fork acrescenta um passo editando `ONBOARDING_STEPS`. |
| **Coleta de dados de domínio no onboarding (empresa, cargo, segmento)** | — | Fora do mesmo corte. Não é genérico; é código do fork. |
| **Onboarding para a conta criada pelo admin** | — | Decisão D3 da entrega: o admin já informa o nome, e a mesma rota cria admins. O perfil sem o campo conta como concluído. |
| **Demais direitos do art. 18 com fluxo próprio · painel de pedidos de titular · exportação assíncrona** | — | Fora do corte de [`data-rights-lgpd`](../../docs/features/data-rights-lgpd/spec.md), arquivada. O canal de privacidade cobre os demais pedidos por ora. |
| **Exclusão de conta sem senha (conta só Google)** | — | Fora da entrega: reautenticar conta federada exige outro fluxo. Pertence à iteração de "sessão recente" de [`account-security-mfa`](../../docs/features/account-security-mfa/spec.md). Desde a PR #48 a conta só Google tem um caminho, definir uma senha na aba Segurança, e o repositório tem uma prova de login Google recente (`recent-google-sign-in.ts:13-30`) que essa iteração pode reaproveitar. |
| **Histórico de acessos · IP, user-agent, dispositivo e geolocalização · presença em tempo real** | — | Fora do corte de [`user-activity-tracking`](../../docs/features/user-activity-tracking/spec.md). IP mudaria a natureza jurídica do dado (Marco Civil art. 5º, VIII). |
| **Série temporal de acessos na home do admin** | — | `lastAccessAt` guarda um instante por perfil; série temporal exigiria a coleção de eventos que `user-activity-tracking` descartou. |
| **Backfill retroativo do último acesso** | — | Fora do corte, e a tela diz quando o registro de cada pessoa começa. |
| **Ordenação da coluna de último acesso pelo servidor** | — | O índice por `lastAccessAt` existe declarado (não publicado). Reavaliar quando a fila drenar. |
| **Rotação de refresh token com detecção de reuso** | — | O refresh token é do Firebase. |
| **"Continuar conectado" · reautenticação para operação sensível · aviso de inatividade** | — | Fora do corte de `session-refresh`. A exclusão de conta já nasceu com reautenticação própria; o contrato geral fica com `account-security-mfa`. |
| **Rate limit próprio para as rotas de sessão** | — | Virou achado de segurança; o mecanismo existe e não alcança os front-ends. |
| **Widgets configuráveis na home · comparação com período anterior · exportar métricas · tempo real** | — | Fora dos cortes de `dashboard-home` e `admin-analytics-dashboard`. |
| **Contador materializado / agregação incremental** | — | A home do admin faz oito agregações por carregamento. Medir quando alguma coleção crescer. |
| **Exportar a trilha de auditoria · expurgo automático** | — | Dependem do prazo de retenção (E5). |
| **Alerta em tempo real sobre ação sensível** | — | Depende de haver coletor (E1). |
| **Auditar toda escrita de qualquer recurso** | — | Começa caro e gera ruído. |
| **Busca textual no servidor** | — | Fora do corte de `cursor-pagination`. Estacionado (E7). |
| **Medir visitas à `apps/web`** | — | Nenhuma das três saídas teve preço ou prevalência levantados. Estacionado (E8). |
| **Contagem total de registros na listagem** | — | O `countQuery` (`base.repository.ts:139`) é a peça que faltava. Reavaliar quando alguém pedir. |
| **Registro auditável de consentimento no servidor** | — | Fora do corte de `cookie-consent`. A escolha vai no arquivo de exportação, lida do cookie do navegador (`useAccountDataRights.tsx:23-36`); prova no servidor segue inexistente. |
| **CMP certificada · TCF do IAB · geolocalização do visitante** | — | Arrastam serviço pago para todo fork. |
| Command palette (⌘K) | 2/10 | Valor estético. |
| Metering / limites de uso / créditos | 2/10 | Fora do corte de `plan-entitlements`, entregue em 2026-10-04 com o gate por status e por recurso, sem contagem de uso. **Reaberta em 2026-12-04** como [`usage-credits`](../../docs/features/usage-credits/spec.md) e [`plan-usage-limits`](../../docs/features/plan-usage-limits/spec.md). |
| Feature flags | 2/10 | Variável de ambiente basta num MVP; `ONBOARDING_ENABLED` é o exemplo mais recente. |
| Firebase App Check | — | Exige configuração de projeto por fork. |
| Waitlist / captura de lead | 2/10 | Decisão do fork. **Reaberta em 2026-12-04** como [`prelaunch-waitlist`](../../docs/features/prelaunch-waitlist/spec.md) (ver [spec dirigida de 2026-12-04](#spec-dirigida-de-2026-12-04-portfólio-de-forks)). |
| **Migrar a listagem de usuários para o cursor** | — | O N+1 de `userRepository.list()` vem primeiro. |
| **Detector de teste instável no CI** | — | O primeiro caso foi consertado na PR #22. Em 2026-09-28 apareceu um segundo, de causa diferente, só local (`useListAuditEvents.test.tsx`, 2 falhas em 61 execuções locais até 2026-11-19, pós-PR #63; ver achados), e o CI passou. Em 2026-10-19 apareceu um terceiro, também só local e sob carga (`actionMenu.test.tsx`, 3 execuções com falha em 17 até a auditoria pós-PR #63, as duas novas com load acima de 48; ver achados da tarefa `admin-archive-access-revocation`). Na mesma auditoria, `securityPolicySources.test.ts` da `apps/app` e o arranque do pool do Vitest em `@repo/auth` e `api` também estouraram o tempo sob carga, e passaram em sequência. Na auditoria de 2026-11-23, pós-PR #64 (load de 22 a 55), o `actionMenu.test.tsx` caiu em mais três execuções, quatro arquivos da `apps/app` caíram por tempo (`securityPolicySources`, `accountSecurityForm`, `auditFiltersDateInput` e `signInEmailLinkEntry`, este o primeiro a cair perto dos 2 s, pela espera do `findBy`, duas vezes em quatro), o pool da `apps/app` morreu com `EPIPE`, e o arranque do pool falhou em `@repo/internationalization`, `web` e `api`; todos passaram em outra execução. Na auditoria de 2026-11-23, pós-PR #71 (load de 12 a 15), nenhum arquivo caiu. Na pós-PR #72 (load de 11 a 25), também nenhum, nem na pós-PR #73. O `/test` da PR #71 registrou o primeiro E2E instável, `organizationOwnership.spec.ts`, que estourou o tempo sob `next dev` local em três execuções, inclusive em `main`, e passou no CI (ver achados); passou de novo no CI da PR #72. O critério de reabertura era um segundo *flake* **no CI**, e ele foi atingido em 2026-11-24, na execução de merge da PR #73 (`gh run 45311956449`): o mesmo `organizationOwnership.spec.ts` reprovou na primeira tentativa, por contraste num estado transitório, passou na segunda, e o `failOnFlakyTests: isCi` (`apps/e2e/playwright.config.ts:36`, desde a PR #26) reprovou o job. **Reavaliada em 2026-11-23, pós-PR #73: segue sem spec**, porque o detector já existe para o E2E: o Playwright retenta uma vez no CI e reprova o job quando a segunda tentativa passa, que foi o que tornou este caso visível. Falta só para o Vitest, onde nenhum *flake* chegou ao CI. **Pós-PR #74 (2026-11-24):** o teste foi consertado pela PR #74, e o `e2e` da execução de merge passou com 45 testes e nenhum instável. Nesta auditoria, a primeira execução da linha de gates, com outros processos na máquina, caiu no `e2e#test` do Vitest com `Timeout starting forks runner` (os 38 testes passaram), o mesmo padrão de arranque do pool sob carga; a segunda execução, com `--concurrency=4`, é a que vale (ver Gates). |
| Provedor de e-mail plugável · rastreio de abertura/clique | — | Fora do corte de `transactional-emails`. |
| Múltiplos arquivos, galeria, thumbnails, antivírus, PDF | — | Fora do corte de `file-upload-storage`. |
| Tracing distribuído (OpenTelemetry) · session replay · monitoramento sintético | prática 6 | Fora do corte de `observability-logging`. |
| API keys do usuário · webhooks de saída | 1/10 cada | Só valem se o produto é uma API. |
| Widget de feedback · referral/afiliados | 1/10 e 0/10 | Terceirizar é mais racional. |
| SSO enterprise · SCIM | 0/10 | Só entra com o primeiro contrato enterprise. |
| Preview deploy por PR · orçamento de performance | práticas 14 e 18 | O pré-requisito (CI verde e estável) vale nas 30 últimas execuções do CI na `main`, até `c9b4d9c` (`gh run list --branch main --limit 30`, todas `success`, remedido em 2026-11-19 pós-PR #63). A execução de merge da PR #73 (`5829ea3`) quebrou a série, por um E2E instável (ver [Achados da PR #71](#-achados-da-pr-71-2026-11-23)). Reavaliar junto com o branch protection (E3). **Saiu desta linha em 2026-11-19:** o Dependabot entrou no corte de [`delivery-infra-hardening`](../../docs/features/delivery-infra-hardening/spec.md), entregue pela PR #65, e o Lighthouse por comando, no de [`delivery-product-quality`](../../docs/features/delivery-product-quality/spec.md), entregue pela PR #72 sem bloquear o CI. O orçamento de performance só faz sentido com mediana: a home variou de 57 a 97 em dez execuções (E18). |
| Remote Cache do Turbo | prática 1 | Arrasta conta e env; entra quando doer, como opt-in. |
| Limiar de cobertura que bloqueia merge | prática 5 | A cobertura já é medida e consolidada (`pnpm coverage`, job `coverage` do CI), pela PR #26. O limiar ficou fora do corte de [`e2e-testing`](../../docs/features/e2e-testing/spec.md); reavaliar depois de algumas medições. |
| Changesets / versionamento · Storybook | — | Pacotes `private: true`; o `playground` serve de catálogo. |
| Blog/CMS · status page · changelog público | nível de marketing | Decisão de cada fork. |

# Revisão: varredura de verdade nos documentos

Diff só de documentos. Cada afirmação nova foi relida contra o código, sem aproveitar o "conferido" do handoff. Nenhum
arquivo de código, teste, tradução ou configuração faz parte desta tarefa.

## Branch

- Atual: `guilhermebittelbrunn/claude-feat-cycle-backlog`, sobre `main` em `48c4995`. O regex de
  `.claude/rules/git-commits.md` responde `BRANCH INVALIDA`.
- Não renomeei nem criei branch. O working tree carrega várias tarefas da mesma rodada do `/cycle`, que podem virar
  PRs separadas, e a criação fica para quando o usuário aprovar os commits.
- Proposta para esta tarefa: `docs/docs-truth-sweep`, criada a partir da branch atual. O diff cruza `docs/`,
  `README.md`, `.claude/skills/` e `docs/features/`, então o `project` fica de fora (forma `<type>/<title>`). O regex
  responde OK para esse nome.

## Achados

| severidade | arquivo:linha | problema | ação |
|------------|---------------|----------|------|
| 🟡 | `docs/SUBPROCESSORS.md:32` | A linha do Firebase Authentication ganhou "gerar o link de acesso por e-mail" na finalidade, mas a coluna "Onde no código" seguia com âncoras velhas: `client.ts:81` cai no laço de `listMissingEnvNames` e `client.ts:152-153` no JSDoc do `signInWithEmailLinkCode`. Na origem (`c7aa4d9`) as duas apontavam para `initializeApp` e para o `signInWithPopup`, hoje em `:86` e `:173-174`. A geração e a conclusão do link de acesso não tinham âncora. | Corrigido: `client.ts:86`, `client.ts:165` (`signInWithEmailLink`), `client.ts:173-174` e `apps/api/(shared)/lib/auth-action-links.ts:64` (`generateSignInWithEmailLink`). |
| 🟢 | `.claude/skills/write-tests/SKILL.md:8` | "e os demais pacotes, nenhum" deixava de fora a `apps/e2e`, que é app, tem `vitest.config.mts` e não tem alias. | Corrigido: "e os demais workspaces, `apps/e2e` incluído, nenhum". |
| 🟢 | `README.md:149-154` | O parágrafo dos guards foi refluído para manter o número de linhas, e a linha 151 ficou com 148 caracteres, contra ~105 no resto do arquivo. Nenhum documento cita `README.md:<linha>` (`git grep -nE "README\.md:[0-9]+"` fora de `docs/features/` sai vazio). | Corrigido: parágrafo refluído em seis linhas de até 108 caracteres; o arquivo continua com 514 linhas. |
| 🟢 | `docs/features/docs-truth-sweep/develop/handoff.md` | A tabela do blueprint fala em "20 arquivos de `docs/features/`"; são 21 (19 cabeçalhos, `compliance-docs-kit` e `session-refresh`). `git diff --stat` confirma 21 arquivos, 21 linhas de cada lado. | Registrado aqui; o handoff é registro da etapa e fica como está. |
| 👁 | `specs/reference/AUDIT.md:1021`, `:1030`, `:1148`, `:1663` | O `docs/SECURITY.md` ganhou duas linhas (`:12` e `:37`). As âncoras que o `AUDIT.md` cita depois delas deslocaram: `:13` é hoje `:14`, `:17` é `:18`, `:216` é `:218` e `:220` é `:222` (conferido com `sed -n` contra `HEAD`). O handoff só citava o `:17`. | Fora do corte (o plano deixa o `AUDIT.md` para o `/spec --sync` depois do merge, e o arquivo tem mudança de outra tarefa). Fica a lista para a remedição. |

## O que foi reconferido por leitura e vale

- `docs/SECURITY.md:7`, `:12`: `isEmailLinkSignInEnabled` aceita só `"true"` após `trim().toLowerCase()`
  (`email-link-sign-in.ts:4-5`); `isEmailLinkSignInAvailable` junta a variável e o `canSendAuthActionLink`, que exige
  `RESEND_FROM`, `RESEND_TOKEN` (`packages/email/index.ts:78-81`) e `NEXT_PUBLIC_APP_URL` (`auth-action-links.ts:28-30`).
  O `GET` responde `{ data: { enabled } }` (`email-link/route.ts:12`) e alimenta o `SignInForm` da `apps/app`
  (`:50`, `:179`); a `apps/web` não cita `email-link`. O `POST` responde `404 AUTH_EMAIL_LINK_DISABLED` e
  `503 EMAIL_NOT_CONFIGURED` antes de ler o corpo (`request/route.ts:48-60`), devolve `{ data: { requested: true } }`
  (`:79`) e faz busca, geração e envio dentro do `after` (`:26-42`). `canSignInByLink` exige provedor de senha e
  `emailVerified` (`auth-action-links.ts:48-50`); a recusa sai por `logEvent("auth-action-link", "refused", { kind, code })`
  (`:38-40`, `:102-104`), que imprime `[auth-action-link] refused kind=sign-in code=not-eligible` sem o endereço. O
  navegador conclui com `signInWithEmailLink` (`packages/auth/client.ts:156-166`). O caminho está em
  `STRICT_RATE_LIMITED_PATHS` (`apps/api/proxy.ts:78`). O item 15 do `PRE-PRODUCTION.md` existe (`:758`).
- `docs/SECURITY.md:20-21`, `:34`, `:37`: o comando citado dá 18 de 56 arquivos sem guard; os 18 batem com os grupos da
  tabela. `requireOwnAccountApi` (`common-panel.ts:156`) é usado exatamente nas cinco rotas listadas
  (`account/route.ts:111`, `:121`, `account/password/route.ts:22`, `account/password/set/route.ts:20`,
  `files/route.ts:57`). O item "Conta da própria pessoa" está na §3 do `docs/AUTH-PANEL.md` (`:60`).
- `README.md` e `docs/PRE-PRODUCTION.md:661-664`: `git grep -n "requirePlanApi(" -- "apps/api/app/(routes)"` sai vazio;
  `entityPlanRequirement` só devolve `{ feature }` ou `null` (`entity-plan.ts:4-7`), então nenhuma rota do core usa o
  requisito `{}`. O `PRE-PRODUCTION.md` segue com 1381 linhas.
- `docs/SUBPROCESSORS.md:33`, `:36`: o script G9 do plano dá 12 `OK` e 0 `FAIL`. As sete âncoras da Resend caem numa
  chamada `sendEmail`, incluindo `request/route.ts:33` e `organization-invitation.ts:136`.
- `docs/ROPA.md`: `lastAccessAt`, `stripeCustomerId`, `subscription` e `entitlements` existem no `UserDTO`
  (`user.ts:60`, `:64`, `:66`, `:68`). O desvio 1 do handoff procede: a API confere e aplica os códigos de verificação
  e de troca (`identityCheckOobCode`/`identityApplyOobCode` em `email-verification/confirm/route.ts:79`, `:88` e
  `email-change/confirm/route.ts:51`, `:70`), a redefinição passa por `identityResetPassword`
  (`password/reset/route.ts:29`), e o link de acesso não passa pela API. `proxy.ts:74-96` cobre a lista estrita inteira.
- `write-tests`: dos 14 `vitest.config.mts`, só `apps/app` e `packages/design-system` usam `jsdom`; aliases e script
  `test` batem com o texto (13 com `NODE_ENV=test vitest run`, `packages/next-config` sem). Os 7 testes com
  `// @vitest-environment jsdom` em `apps/web/__tests__/` trazem a diretiva na primeira linha.
- `spec-audit`, passo 8: o padrão `specs/<id>.md` pega o cabeçalho dos artefatos antigos
  (`../../../../specs/<id>.md`), e os alvos `../spec.md` e `../../<slug>/spec.md` resolvem a partir de
  `docs/features/<slug>/<etapa>/`.
- Artefatos de `docs/features/`: `git diff --word-diff-regex='[^()]+'` mostra 21 alvos removidos e 21 acrescentados, e
  nada além deles. O contador da §8.1 do plano, rodado do scratchpad, dá `dead_files=0 dead_anchors=0 ignored=15` sem
  blocos de código e `dead_files=10 dead_anchors=0` com eles (os 8 de propósito e os 2 do exemplo de diff do plano).
  Nenhum link relativo dos sete documentos editados ficou morto.

## Correções aplicadas

- `docs/SUBPROCESSORS.md:32`: âncoras do Firebase Authentication remedidas e as duas do link de acesso acrescentadas.
- `.claude/skills/write-tests/SKILL.md:8`: `apps/e2e` entra entre os workspaces sem alias.
- `README.md:149-154`: reflow do parágrafo dos guards, mesmo texto, mesmo número de linhas no arquivo.

## Raio de impacto

Nenhum contrato muda. Quem lê os documentos: o fork (o `ROPA.md` e o `SUBPROCESSORS.md` viram registro do produto
entregue), o `/deliver` e os agents que carregam as duas skills. O `AUDIT.md` passa a citar âncoras deslocadas do
`SECURITY.md` (achado 👁 acima).

## Verificar no `/test`

Não há superfície de runtime; nada sobe.

1. Repetir o contador de links da §8.1 do plano e os G1 a G12 da §8.2. Esperado: `0`/`0` sem blocos de código,
   `10`/`0` com eles, G4 = 18, G9 com 12 `OK`.
2. G9 estendido à linha do Firebase Authentication: `sed -n` em `packages/auth/client.ts:86`, `:165`, `:173-174` e
   `apps/api/(shared)/lib/auth-action-links.ts:64` tem de cair em `initializeApp`, `signInWithEmailLink`,
   `GoogleAuthProvider`/`signInWithPopup` e `generateSignInWithEmailLink`.
3. G13 isolado: `git diff --stat` restrito aos arquivos do plano de commits abaixo tem de listar só `.md`.
4. A afirmação de maior risco é a de que o pedido de link não revela se a conta existe. Pela leitura ela vale (resposta
   igual e trabalho no `after`), e `apps/api/__tests__/authEmailLinkSignInRoute.test.ts` já tem os casos "answers an
   eligible and an unknown address identically" (`:195`) e "resolves nothing about the account before answering"
   (`:207`). Rodar esse arquivo (`pnpm --filter api test -- authEmailLinkSignInRoute`) é a medição mais barata que
   sustenta o parágrafo novo do `SECURITY.md`.

## Lacunas de teste

O handoff não listava lacunas (nenhum código mudou). Continua assim: nenhuma lacuna nova. O contador de links
versionado (pergunta 4 do plano) segue como recomendação de tarefa à parte.

## Decisões em aberto

1. Branch: criar `docs/docs-truth-sweep` a partir da branch atual na hora dos commits. Recomendação: sim, e separar
   esta tarefa numa PR própria, já que ela não toca código e não depende das outras da rodada.
2. Remedir as quatro âncoras do `SECURITY.md` no `AUDIT.md` (`:13`, `:17`, `:216`, `:220`). Recomendação: deixar para o
   `/spec --sync`, como o plano decidiu.

## Gates

| gate | resultado |
|------|-----------|
| `pnpm check` (com cache) | `Checked 1184 files in 684ms. No fixes applied.` O Biome não lê Markdown, então o gate só prova que o diff não tocou código. |
| typecheck, Vitest, paridade de i18n | não se aplicam: nenhum arquivo dessas superfícies mudou |
| varredura de segredo | `git diff -U0` dos arquivos da tarefa e a pasta `docs/features/docs-truth-sweep/` sem senha, token, chave ou e-mail |
| índice | `git diff --cached --stat` vazio |

## Plano de commits

Branch proposta: `docs/docs-truth-sweep`. Título de PR sugerido: `docs: align security, compliance and skill docs with the code`.

1. `docs: describe email link sign-in and the own-account guard`
   `docs/SECURITY.md`, `README.md`, `docs/PRE-PRODUCTION.md`
2. `docs: refresh compliance inventory and anchors`
   `docs/SUBPROCESSORS.md`, `docs/ROPA.md`
3. `docs(claude): match write-tests and spec-audit to the repository`
   `.claude/skills/write-tests/SKILL.md`, `.claude/skills/spec-audit/SKILL.md`
4. `docs(features): fix dead links in feature artifacts`
   os 21 arquivos abaixo, todos sob `docs/features/`:
   - `admin-own-account/analyze/plan.md`
   - `app-form-layout-centered/analyze/plan.md`
   - `app-internal-ux-polish/analyze/plan.md`
   - `compliance-docs-kit/analyze/plan.md`
   - `contact-support-channel/analyze/plan.md`
   - `delivery-infra-hardening/analyze/plan.md`
   - `delivery-product-quality/analyze/plan.md`
   - `delivery-product-quality-slice-2/analyze/plan.md`
   - `delivery-product-quality-slice-3/analyze/plan.md`
   - `delivery-security-review/analyze/plan.md`
   - `delivery-security-review-slice-2/analyze/plan.md`
   - `delivery-security-review-slice-3/analyze/plan.md`
   - `in-app-notifications/analyze/plan.md`
   - `in-app-notifications/review/review.md`
   - `linked-sign-in-methods/analyze/plan.md`
   - `magic-link-sign-in/analyze/plan.md`
   - `organization-ownership-transfer/analyze/plan.md`
   - `plan-entitlements/analyze/plan.md`
   - `pricing-page-catalog/analyze/plan.md`
   - `session-refresh/spec.md`
   - `teams-organizations/analyze/plan.md`
5. `docs(features): docs-truth-sweep`
   `docs/features/docs-truth-sweep/`

Commits realizados: (preenchido pelo orquestrador)

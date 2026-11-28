# Relatório do `/test`: varredura de verdade nos documentos

Medição de 2026-11-28 no working tree da branch `guilhermebittelbrunn/claude-feat-cycle-backlog`, que acumula outras
tarefas da rodada sem commit. Tudo o que está aqui foi rodado nesta etapa; o que veio do handoff ou da revisão e não
foi remedido aparece como citação, com a origem.

## Ambiente

A tarefa não tem superfície de runtime: o diff só tem `.md`, e nenhum app, pacote, rota, tradução ou configuração
muda. Por isso não subi app, API nem emulador e não abri navegador. As portas 3000 a 3003, 9099, 8080 e 4001
não foram tocadas, não houve conta de QA, credencial nem screenshot, e nenhum dado de dev mudou.

## Verificar no `/test` (lista do `review.md`)

| # | item | veredito | medido |
|---|------|----------|--------|
| 1 | Contador de links da §8.1 e G1 a G12 | confirmado | `dead_files=0 dead_anchors=0 ignored=15` sem blocos de código; `dead_files=10 dead_anchors=0` com eles. G4 = 18, G9 com 12 `OK`. Detalhe nas seções abaixo. |
| 2 | Âncoras novas do Firebase Authentication (`SUBPROCESSORS.md:32`) | confirmado | `client.ts:86` `initializeApp`; `:165` `signInWithEmailLink`; `:173` `GoogleAuthProvider`; `:174` `signInWithPopup`; `auth-action-links.ts:64` `generateSignInWithEmailLink`. Iguais em `HEAD`: nenhum dos dois arquivos tem mudança no working tree. |
| 3 | G13, diff da tarefa só com `.md` | confirmado | 28 arquivos, 59 inserções e 53 remoções, todos `.md`; os 4 não rastreados da pasta da feature também. Índice vazio. |
| 4 | Teste que sustenta "o pedido não revela se a conta existe" | confirmado, com ressalva no comando | `authEmailLinkSignInRoute.test.ts`: 21 de 21 passam, entre eles `answers an eligible and an unknown address identically` e `resolves nothing about the account before answering`. O comando sugerido na revisão não filtra (ver "Defeitos e observações"). |

## Contador de links (§8.1 do plano)

O script do scratchpad é idêntico ao bloco das linhas 204 a 248 do plano (`diff` sem saída).

| comando | esperado | medido |
|---------|----------|--------|
| `node deadlinks.mjs docs/features` | `0` / `0` / `ignored=15` | `dead_files=0 dead_anchors=0 ignored(e2e/screenshots)=15 md_files=666` |
| `node deadlinks.mjs docs/features --fences` | `10` / `0` | `dead_files=10 dead_anchors=0 ignored=15` |

Os 10 com `--fences`: `docs-truth-sweep/analyze/plan.md:518` e `:519` (exemplo de diff do plano),
`compliance-docs-kit/analyze/plan.md:397`, `:638`, `:648`, `:649`, `:650`, `:651`, `:668` e
`delivery-product-quality-slice-3/analyze/plan.md:654`, todos dentro de bloco de código.

Rodei o mesmo contador, adaptado para receber a lista de arquivos, nos sete documentos editados (`docs/SECURITY.md`,
`README.md`, `docs/PRE-PRODUCTION.md`, `docs/SUBPROCESSORS.md`, `docs/ROPA.md` e as duas skills): `dead_files=0` e
`dead_anchors=2`. As duas âncoras são `README.md:55` e `:59` (`#️-estrutura`, `#️-comandos`), que já estavam assim em
`HEAD`, ficam fora do trecho editado e carregam o seletor de variação `U+FE0F` que o GitHub mantém no slug de título
com emoji. O slug do script remove esse caractere, então leio as duas como falso positivo do script, não do documento.

## Afirmações por `git grep` (§8.2)

| # | esperado | medido | veredito |
|---|----------|--------|----------|
| G1 | vazio | sem saída (`rc=1`) | ✅ |
| G2 | uma linha em cada documento | `ROPA.md` 2, `SECURITY.md` 2, `SUBPROCESSORS.md` 2 | ✅ |
| G3 | uma linha em cada | `SECURITY.md:12`; `auth-action-links.ts:48` (definição) e `:102` (uso) | ✅ |
| G4 | 18, com o padrão no texto | 18 sem guard de 56; sem `OwnAccount` no padrão, 21. O texto de `SECURITY.md:18-21` traz o padrão com `OwnAccount` e "dezoito" | ✅ |
| G5 | uma linha em cada | `README.md:149`, `SECURITY.md:37` | ✅ |
| G6 | nenhuma frase diz que há rota usando; código vazio | `README.md:150` e `PRE-PRODUCTION.md:661` negam o uso; `git grep -n "requirePlanApi(" -- "apps/api/app/(routes)"` sem saída | ✅ |
| G7 | só `docs/features/` | 5 linhas, todas em `docs/features/` (`admin-billing-insights/spec.md`, `billing-subscription/spec.md`, `compliance-docs-kit/analyze/plan.md` ×2, `plan-entitlements/analyze/plan.md`) | ✅ |
| G8 | uma linha em cada | `ROPA.md` 3 (`:78`, `:79`, `:83`), `SUBPROCESSORS.md` 1 (`:33`) | ✅ |
| G9 | toda linha `OK` | 12 `OK`, 0 `FAIL` | ✅ |
| G10 | `jsdom` só em `apps/app` e `packages/design-system` | 2 `jsdom`, 12 `node`, nos 14 configs | ✅ |
| G11 | nenhuma frase diz que todo config usa `jsdom` | `:3` diz "`node` na maioria dos workspaces, `jsdom` nos de componente"; `:8` nomeia os dois | ✅ |
| G12 | passo 8 com `../spec.md` | `SKILL.md:157-160` traz `](../spec.md)` e `](../../<slug>/spec.md)` | ✅ |
| G13 | só `.md` | 28 arquivos `.md`, nenhum de outra extensão | ✅ |

## Leitura do texto novo contra o código (§8.3)

Li o item de `docs/SECURITY.md:12` frase a frase contra `email-link-sign-in.ts`, `email-link/route.ts`,
`email-link/request/route.ts`, `auth-action-links.ts`, `packages/shared/utils/helpers/log.ts` e
`packages/auth/client.ts`. Todas as afirmações batem:

- variável: `env.EMAIL_LINK_SIGN_IN_ENABLED?.trim().toLowerCase() === "true"`, e o teste
  `emailLinkSignInEnabled.test.ts` aceita `"true"`, `" TRUE "` e `"True"`;
- disponibilidade: `isEmailLinkSignInAvailable` = variável e `canSendAuthActionLink`, que exige `isEmailEnabled()`
  (`RESEND_FROM` e `RESEND_TOKEN`) e `NEXT_PUBLIC_APP_URL`;
- `GET` responde `{ data: { enabled } }`; o `SignInForm` da `apps/app` consome por `useEmailLinkAvailability`, e
  nenhum arquivo de `apps/web` cita `email-link` ou `emailLink`;
- `POST`: `404 AUTH_EMAIL_LINK_DISABLED` (`:48-53`) e `503 EMAIL_NOT_CONFIGURED` (`:55-60`) antes do
  `parseRequestJson` (`:62`); resposta `{ data: { requested: true } }` (`:79`); busca, geração e envio dentro do
  `after` (`:26-42`);
- elegibilidade: `hasPasswordProvider(user) && user.emailVerified` (`auth-action-links.ts:48-50`), e o JSDoc logo
  acima explica o motivo que o documento repete (senha apagada em conta não confirmada, provedor de senha sem senha
  em conta só Google);
- log: `logEvent("auth-action-link", "refused", { kind, code })` imprime `[auth-action-link] refused kind=sign-in
  code=not-eligible`, e o `authActionLinks.test.ts:270` afirma essa string exata;
- conclusão no navegador: `signInWithEmailLinkCode` chama `signInWithEmailLink` (`client.ts:156-166`);
- rate limit: `/auth/sign-in/email-link/request` está em `STRICT_RATE_LIMITED_PATHS` (`apps/api/proxy.ts:78`);
- o item 15 do `PRE-PRODUCTION.md` existe (`:758`, "Entrar com link por e-mail").

Também li o `ROPA.md:94` (desvio 1 do handoff): o link de acesso é concluído pelo navegador e não passa pela API, e
`/auth/sign-in/email-link/request` está na lista estrita, como o texto diz.

## Cobertura

| comando | testes | resultado |
|---------|--------|-----------|
| `pnpm --filter api test -- authEmailLinkSignInRoute` | 138 arquivos, 1992 testes (o filtro não pega, ver abaixo) | todos passam, em 16,5 s |
| `pnpm --filter api exec vitest run __tests__/authEmailLinkSignInRoute.test.ts --reporter=verbose` | 1 arquivo, 21 testes | 21 passam |
| `pnpm --filter api exec vitest run __tests__/authActionLinks.test.ts __tests__/emailLinkSignInEnabled.test.ts --reporter=verbose` | 2 arquivos, 41 testes | 41 passam |

A suíte inteira da `apps/api` rodou sobre o working tree com as outras tarefas da rodada; o resultado vale como
sinal, não como gate desta tarefa.

Gates que esta tarefa não mexe e que não remedi: `pnpm check` (o `/review` mediu `Checked 1184 files in 684ms. No fixes
applied.`, e o Biome não lê Markdown), `typecheck`, paridade de i18n e `pnpm test` da raiz. Nenhum arquivo dessas
superfícies está no diff da tarefa.

## Decisões de custo de teste

Nenhum teste criado. Não há código no diff, e a afirmação de maior risco (o pedido de link não revela se a conta
existe) já tem cobertura na faixa barata: `authEmailLinkSignInRoute.test.ts` com repositório e Firebase mockados, e
`authActionLinks.test.ts` para a regra de elegibilidade e o formato do log. Nada aqui pede emulador.

## Critérios de aceite

Os 13 critérios de `test/criterios-aceite.md` ficaram ✅. Nenhum ❌, nenhum 🔒.

| critério | status | meio |
|----------|--------|------|
| Links renderizados de `docs/features/` sem alvo morto | PASS | contador |
| Links em bloco de código intactos | PASS | contador com `--fences` |
| Só o alvo muda nos 21 artefatos | PASS | `git diff --word-diff` |
| `SECURITY.md` descreve o login por link | PASS | leitura + testes de rota |
| `SECURITY.md` lista o `requireOwnAccountApi`; comando dá 18 | PASS | G4, `git grep` |
| `entitlements` e link de acesso no `ROPA.md` e no `SUBPROCESSORS.md` | PASS | G2, G8 |
| Âncoras de repositório no `super(db, ...)` | PASS | G9 |
| Âncoras novas do Firebase Authentication e da Resend | PASS | `sed -n` no working tree e em `HEAD` |
| Nenhuma rota usando `requirePlanApi` nos documentos | PASS | G6 |
| `write-tests` descreve ambiente, script e aliases | PASS | laço nos configs e `package.json` |
| Passo 8 do `spec-audit` com o alvo de `docs/features/` | PASS | leitura, G12 |
| Diff sem código | PASS | G13 |
| `PRE-PRODUCTION.md` e `README.md` sem linha nova | PASS | `wc -l` contra `HEAD` |

## Defeitos e observações

Nenhum documento desta tarefa afirma algo falso. Três observações, nenhuma bloqueia:

1. **O comando de repro da revisão não filtra.** `pnpm --filter api test -- authEmailLinkSignInRoute` repassa o `--`
   ao Vitest, que roda a suíte inteira da `apps/api` (138 arquivos). O comando que roda só o arquivo é
   `pnpm --filter api exec vitest run __tests__/authEmailLinkSignInRoute.test.ts`. Afeta só o `review.md`, que é
   registro de etapa.
2. **`SUBPROCESSORS.md:36`, âncoras de `packages/email/index.ts` com uma linha de folga.** `:77-80` começa no JSDoc e
   termina antes do `};` do `isEmailEnabled` (`:78-81`); `:90-101` começa no `*/` antes do `sendEmail` (`:91`). As
   duas caem no símbolo certo, e o trecho não foi editado por esta tarefa (já estava assim em `HEAD`). Fica para a
   próxima auditoria das âncoras.
3. **Falso positivo do contador em âncora com emoji.** `README.md:55` e `:59` aparecem como âncora morta porque o
   slug do script descarta o `U+FE0F`. Se o contador for versionado (pergunta 4 do plano), o slug precisa manter esse
   caractere.

## Lacunas herdadas

| lacuna | origem | veredito |
|--------|--------|----------|
| Leitura independente do `SECURITY.md:12` contra o código | handoff | fechada: seção "Leitura" acima |
| Repetir contador e G1 a G13 | handoff, review | fechada: todos medidos |
| G13 depende de separar o diff desta tarefa | handoff | fechada: medido restrito aos 28 arquivos da tarefa |
| Handoff fala em "20 arquivos" de `docs/features/` | review | fechada: são 21 (`git diff --stat` dá 21 arquivos, 21 linhas de cada lado) |
| Quatro âncoras do `SECURITY.md` deslocadas no `AUDIT.md` (`:13`→`:14`, `:17`→`:18`, `:216`→`:218`, `:220`→`:222`) | review | fora de escopo, segue aberta para o `/spec --sync` |
| `AUDIT.md` segue com ❌ para o que a tarefa fechou | handoff | fora de escopo, segue aberta para o `/spec --sync` |
| Âncoras numéricas antigas nos artefatos históricos | handoff | fora de escopo (registro de época) |
| Contador de links versionado | plano, handoff, review | aberta, tarefa à parte; a observação 3 entra nela |

## Estado de dev

Nada mudou: nenhum dado criado ou apagado, nenhuma conta de QA, nenhum processo deixado de pé.

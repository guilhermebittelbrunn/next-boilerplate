# Handoff do `/develop`: varredura de verdade nos documentos

Só documentos. Nenhum `.ts`, `.tsx`, `.json`, `.mts` ou tradução mudou. Cada afirmação abaixo traz o comando que a
produziu; o contador de links é o script da §8.1 do plano, copiado para o scratchpad e rodado da raiz do repo.

## Blueprint → arquivos

| item | arquivo | o que mudou |
|------|---------|-------------|
| D1 | `docs/SECURITY.md:7` | "e-mail/senha, Google ou link de acesso por e-mail" |
| D2 | `docs/SECURITY.md:12` (linha nova) | item "Login por link de acesso", entre o `POST /auth/sign-in` e "Métodos de login" |
| D3 | `docs/SECURITY.md:20-21` | data 2026-11-28 e padrão `require(CommonPanel\|OwnAccount\|Admin\|Plan\|Organization)Api` |
| D4, D5 | `docs/SECURITY.md:34`, `:37` (linha nova) | "um dos cinco guards" e o bullet do `requireOwnAccountApi` |
| D6, D7, D8, D9 | `docs/SUBPROCESSORS.md:32`, `:33`, `:36` | `entitlements` no perfil; 5 âncoras de repositório; link de acesso no Firebase Auth e na Resend; `organization-invitation.ts:136` |
| D10 a D14 | `docs/ROPA.md:69`, `:78`, `:79`, `:83`, `:92`, `:94`, `:96`, `:97` | âncoras de `user.ts` por nome de campo; `entitlements` no registro 3; link de acesso no registro 4 |
| D15 | `docs/PRE-PRODUCTION.md:661-664` | frase do gate por status sem afirmar que uma rota usa o `requirePlanApi`; parágrafo continua com cinco linhas |
| D16 | `README.md:149-151` | lista de guards com o `requireOwnAccountApi`; o `requirePlanApi` aparece como existente e sem uso no core |
| D17, D18 | `.claude/skills/write-tests/SKILL.md:3`, `:8` | ambiente `node`/`jsdom` real, script `test` e aliases por workspace |
| D19 | `.claude/skills/spec-audit/SKILL.md:153`, `:157-160` | `grep` com `specs/<id>.md`; alvo a partir de `docs/features/<slug>/<etapa>/` |
| D20 a D40 | 20 arquivos de `docs/features/` (19 `analyze/plan.md:3` ou `review/review.md:6`, `compliance-docs-kit/analyze/plan.md:660`, `session-refresh/spec.md:20`) | só o alvo entre parênteses |

Contagem de linhas: `docs/PRE-PRODUCTION.md` 1381 antes e depois, `README.md` 514 antes e depois, `docs/ROPA.md` sem
linha nova (`wc -l`). `docs/SECURITY.md` passou de 271 para 273 (D2 e D5 acrescentam uma linha cada, como o plano previa).

## Desvios do plano

1. **`docs/ROPA.md:94`, medida de segurança do registro 4 (fora do blueprint).** A frase dizia que "os links de ação
   são códigos do Firebase conferidos pela API antes de aplicar". Com o link de acesso na lista de dados do registro
   (D14), ela passaria a ser falsa para ele: a API confere e aplica os códigos de verificação, redefinição e troca
   (`identityCheckOobCode`/`identityApplyOobCode` em `auth/email-verification/confirm/route.ts:79`, `:88` e
   `auth/email-change/confirm/route.ts:51`, `:70`), mas o login por link é concluído pelo navegador direto no Firebase
   (`signInWithEmailLinkCode`, `packages/auth/client.ts:156`, que chama `signInWithEmailLink`). Acrescentei "salvo o
   link de acesso, que o navegador entrega direto ao Firebase para concluir o login". Medido com
   `grep -n "oobCode" .../confirm/route.ts` e leitura de `packages/auth/client.ts:150-166`.
2. **`write-tests/SKILL.md:8`, script `test`.** O plano dizia que o script é `NODE_ENV=test vitest run`. É em 13 dos 14
   workspaces; `packages/next-config` roda `vitest run` sem o `NODE_ENV` (laço de `node -e` sobre os `package.json`). O
   texto novo registra a exceção. Também acrescentei "e os demais pacotes, nenhum" aos aliases, que o plano medira mas
   não escrevera.
3. **D2, corpo da resposta.** O plano escrevia `{ requested: true }`; a rota responde `{ data: { requested: true } }`
   (`request/route.ts:79`). O texto usa o corpo real. O log da recusa foi escrito no formato em que sai
   (`[auth-action-link] refused kind=sign-in code=not-eligible`, por `logEvent` em `packages/shared/utils/helpers/log.ts:58`).
4. **D2, variável.** O texto cita `isEmailLinkSignInAvailable` (que junta a variável e o `canSendAuthActionLink`) além do
   arquivo, porque é a função que o `GET /auth/sign-in/email-link` consulta (`email-link/route.ts:12`).
5. **D5, ponteiro para o `AUTH-PANEL.md`.** "Conta da própria pessoa" não é título, é um item em negrito da §3
   (`docs/AUTH-PANEL.md:60`). O ponteiro diz "§3, item "Conta da própria pessoa"".
6. **D16, redação.** Em vez de "o `requirePlanApi` fica pronto para o fork", o README diz "existe para o fork, e nenhuma
   rota do core o usa", que é o que o `git grep -n "requirePlanApi(" -- "apps/api/app/(routes)"` (vazio) mede. A frase
   seguinte foi refluída para o parágrafo manter o número de linhas.
7. **D19, redação.** Generalizei a fatia para "de outra pasta de `docs/features/`, como a de uma fatia sem `spec.md`
   próprio, é `](../../<slug>/spec.md)`", que cobre também um artefato de outra feature citando a spec.

Nenhum desvio contradiz uma decisão do plano; as seis perguntas em aberto seguiram a opção adotada.

## Validação

| verificação | comando | resultado |
|-------------|---------|-----------|
| links mortos, antes | `node deadlinks.mjs docs/features` | `dead_files=20 dead_anchors=1 ignored=15` |
| links mortos, depois | `node deadlinks.mjs docs/features` | `dead_files=0 dead_anchors=0 ignored=15` |
| com blocos de código, antes | `node deadlinks.mjs docs/features --fences` | `dead_files=30 dead_anchors=1` (os 28 do `AUDIT.md` mais os 2 do exemplo de diff do próprio plano) |
| com blocos de código, depois | `node deadlinks.mjs docs/features --fences` | `dead_files=10 dead_anchors=0`: os 8 em bloco de código da §2.2 e os 2 do plano |
| só o alvo mudou nos artefatos | `git diff --word-diff=porcelain --word-diff-regex='[^()]+' -- docs/features` | todo token removido ou acrescentado é um alvo de link (21 de cada lado) |
| G1 | `git grep -n "e-mail/senha ou Google" -- docs/SECURITY.md` | vazio |
| G2 | `grep -c "link de acesso"` em `SECURITY.md`, `ROPA.md`, `SUBPROCESSORS.md` | 2, 2, 2 |
| G3 | `git grep -c canSignInByLink` | `SECURITY.md` 1, `auth-action-links.ts` 2 |
| G4 | `find "apps/api/app/(routes)" -name route.ts -print0 \| xargs -0 grep -LE "require(CommonPanel\|OwnAccount\|Admin\|Plan\|Organization)Api" \| wc -l` | 18 (sem `OwnAccount`: 21; total de arquivos: 56) |
| G5 | `git grep -c requireOwnAccountApi -- docs/SECURITY.md README.md` | 1 e 1 |
| G6 | `git grep -n requirePlanApi -- README.md docs/PRE-PRODUCTION.md`; `git grep -n "requirePlanApi(" -- "apps/api/app/(routes)"` | as duas frases dizem que nenhuma rota usa; o segundo comando sai vazio |
| G7 | `git grep -n "user.repository.ts:42\|user.ts:54-59\|user.ts:62-65\|organization-invitation.ts:131" -- docs` | só `docs/features/` (4 arquivos históricos) |
| G8 | `git grep -c entitlements -- docs/ROPA.md docs/SUBPROCESSORS.md` | 3 e 1 |
| G9 | script da §8.2 sobre as âncoras de repositório de `SUBPROCESSORS.md` | 12 `OK`, 0 `FAIL` (antes: 5 `FAIL`) |
| G10 | laço sobre os 14 `vitest.config.mts` | `jsdom` só em `apps/app` e `packages/design-system`; 12 em `node` |
| G11, G12 | `git grep -n jsdom` na skill `write-tests`; `git grep -n "docs/features/<slug>"` na `spec-audit` | nenhuma frase diz que todo config usa `jsdom`; o passo 8 traz `](../spec.md)` |
| âncoras da Resend | `sed -n <linha>p` em cada `arquivo:linha` da célula | as 7 apontam para uma chamada `sendEmail` |
| `pnpm check` | `pnpm check` | `Checked 1184 files ... No fixes applied.` O Biome não lê Markdown: `pnpm exec biome check docs/SECURITY.md README.md` responde "No files were processed", então o gate só prova que o diff não tocou código |

Typecheck, testes Vitest e paridade de i18n não se aplicam: nenhum arquivo dessas superfícies mudou.

## A verificar no `/test`

- Leitura do item novo do `docs/SECURITY.md` (linha 12) contra `email-link/request/route.ts`, `email-link/route.ts`,
  `email-link-sign-in.ts` e `auth-action-links.ts:48-50`, `:102-105` (§8.3 do plano). Conferi cada afirmação ao
  escrever, mas a leitura independente é do `/test`.
- Repetir o contador de links e os G1 a G13. O `md_files` do contador muda com as outras tarefas da rodada e não serve
  de comparação.
- G13 (`git diff --stat` só com `.md`) depende de separar o diff desta tarefa do resto do working tree, que tem código
  de outras tarefas (`apps/api` health, `apps/web`, `packages/design-system`, `packages/internationalization`).

## Pendências e decisões em aberto

- `specs/reference/AUDIT.md` ficou fora, como o plano decidiu. Ele segue dizendo ❌ para o que esta tarefa fechou, e
  cita `SECURITY.md:17` (`AUDIT.md:1663`), que agora é a linha 18, porque o item novo do login por link entrou depois
  da linha 11. Os dois ficam para o `/spec --sync` depois do merge.
- Nenhum artefato histórico de `docs/features/` foi corrigido além do alvo dos links; as âncoras numéricas antigas que
  eles citam (`SECURITY.md:155`, `:40` etc.) são registro de época.
- Versionar o contador de links (pergunta 4 do plano) continua como recomendação para uma tarefa à parte.

## Lacunas de teste

Nenhum teste Vitest: não há código. A verificação toda é por comando, listada acima.

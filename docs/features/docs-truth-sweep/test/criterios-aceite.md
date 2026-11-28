# Critérios de Aceite (Checklist)

Tarefa `docs-truth-sweep`, só documentos. Status medido no `/test` de 2026-11-28: ✅ medido e correto, ❌ falhou,
🔒 não verificável sem infra externa. O meio de cada medição aparece entre parênteses; os números e os comandos estão
no `report.md`.

- [x] **Nenhum link relativo renderizado de `docs/features/` aponta para arquivo ou âncora inexistente** ✅ (contador de links)
  O contador da §8.1 do plano, rodado sem `--fences` a partir da raiz, devolve `dead_files=0 dead_anchors=0` e ignora
  15 alvos em `e2e/` e `screenshots/`, pastas que o `.gitignore` descarta de propósito. O número de arquivos lidos
  (`md_files`) muda com as outras tarefas da rodada e não entra na comparação. Um link para spec movida por
  `/spec --close`, para arquivo de `docs/` citado sem o `../` certo ou para âncora com travessão conta como morto.

- [x] **Os links dentro de bloco de código ficam como estavam** ✅ (contador de links com `--fences`)
  Com `--fences`, o contador devolve `dead_files=10 dead_anchors=0`: as 8 linhas em bloco de código de
  `compliance-docs-kit` e `delivery-product-quality-slice-3`, que são trechos para colar noutro arquivo onde o
  caminho vale, e as 2 do exemplo de diff do próprio plano desta tarefa. Nenhum desses 10 aparece sem `--fences`,
  porque o GitHub não renderiza link dentro de bloco cercado.

- [x] **Nos 21 artefatos históricos, só o alvo do link muda** ✅ (`git diff --word-diff`)
  O diff dos 21 arquivos de `docs/features/` tem 21 linhas removidas e 21 acrescentadas. Com o separador `[^()]+`, o
  `--word-diff=porcelain` mostra 21 tokens de cada lado, e todo token é um alvo entre parênteses: 15 viram
  `../spec.md`, 4 viram `../../<slug>/spec.md` (as fatias 2 e 3 de dois épicos de entrega), um vira `../../../BACKUP.md` e um troca a âncora
  `#entrega-—-o-que-foi-conferido` por `#entrega--o-que-foi-conferido`. Nenhum rótulo, data ou número de linha
  citado no texto do artefato mudou.

- [x] **`docs/SECURITY.md` descreve o login por link e a regra de quem o recebe** ✅ (leitura contra o código e testes de rota)
  A lista de métodos da linha 7 cita o link de acesso, e o item novo da linha 12 tem lastro em cada afirmação: a
  variável aceita só `"true"` depois de `trim().toLowerCase()`; `isEmailLinkSignInAvailable` junta a variável e o
  `canSendAuthActionLink` (Resend e `NEXT_PUBLIC_APP_URL`); o `POST` responde `404 AUTH_EMAIL_LINK_DISABLED` e
  `503 EMAIL_NOT_CONFIGURED` antes de ler o corpo e `{ data: { requested: true } }` para endereço válido, com busca,
  geração e envio dentro do `after`; só conta com senha e e-mail confirmado recebe o link (`canSignInByLink`); a
  recusa sai como `[auth-action-link] refused kind=sign-in code=not-eligible`, sem o endereço. A landing não cita
  `email-link`. Os testes `answers an eligible and an unknown address identically` e
  `resolves nothing about the account before answering` passam, assim como os casos de recusa do `authActionLinks`.

- [x] **`docs/SECURITY.md` lista o `requireOwnAccountApi` e o comando citado reproduz o 18** ✅ (comando G4 e `git grep`)
  O comando do parágrafo de abertura da seção de guards, com `OwnAccount` no padrão, conta 18 de 56 arquivos de rota
  sem guard; sem `OwnAccount`, contaria 21. O texto diz "cinco guards", e o bullet novo lista as rotas que usam o
  `requireOwnAccountApi`. O `git grep` acha exatamente esses cinco usos: `account/route.ts:111` e `:121`,
  `account/password/route.ts:22`, `account/password/set/route.ts:20` e o upload pessoal de `files/route.ts:57`.

- [x] **`docs/SUBPROCESSORS.md` e `docs/ROPA.md` citam `entitlements` e o link de acesso** ✅ (`git grep` G2 e G8)
  "link de acesso" aparece 2 vezes em cada um dos três documentos (`SECURITY.md`, `ROPA.md`, `SUBPROCESSORS.md`).
  `entitlements` aparece 3 vezes no `ROPA.md` e 1 no `SUBPROCESSORS.md`. Os quatro campos que o `ROPA.md` passou a
  citar por nome (`lastAccessAt`, `stripeCustomerId`, `subscription`, `entitlements`) existem no `UserDTO`, nas
  linhas 60, 64, 66 e 68 de `packages/sdk/src/types/user/user.ts`.

- [x] **Toda âncora de repositório da célula do Firestore cai no `super(db, ...)`** ✅ (script G9)
  O script da §8.2 percorre as 12 âncoras de repositório do `SUBPROCESSORS.md` e devolve 12 `OK` e nenhum `FAIL`,
  incluindo as cinco que estavam deslocadas antes da tarefa (`user`, `audit-event`, `organization-member`,
  `organization-invitation`, `notification`).

- [x] **As âncoras novas do Firebase Authentication e da Resend caem no símbolo certo** ✅ (`sed -n` no working tree e em `HEAD`)
  Na linha 32 do `SUBPROCESSORS.md`, `client.ts:86` é o `initializeApp`, `client.ts:165` é o `signInWithEmailLink`,
  `client.ts:173-174` são o `GoogleAuthProvider` e o `signInWithPopup`, e `auth-action-links.ts:64` é o
  `generateSignInWithEmailLink`. As mesmas linhas dão o mesmo resultado em `HEAD`, então a edição de outra tarefa no
  working tree não as desloca. Na linha 36, as sete chamadas da Resend, entre elas `request/route.ts:33` e
  `organization-invitation.ts:136`, caem numa chamada `sendEmail`.

- [x] **Nenhuma frase do `README.md` ou do `PRE-PRODUCTION.md` diz que uma rota usa o `requirePlanApi`** ✅ (`git grep` G6)
  O `README.md:150` diz que o guard "existe para o fork, e nenhuma rota do core o usa", e o `PRE-PRODUCTION.md:661`
  diz que o requisito `{}` no `requirePlanApi` ou no `plan` do `requireOrganizationApi` não é usado por nenhuma rota do
  core. `git grep -n "requirePlanApi(" -- "apps/api/app/(routes)"` sai vazio.

- [x] **`write-tests/SKILL.md` descreve o ambiente, o script e os aliases dos 14 configs** ✅ (laço sobre os `vitest.config.mts` e `package.json`)
  `jsdom` só aparece em `apps/app` e `packages/design-system`; os outros 12 configs usam `node`. O script `test` é
  `NODE_ENV=test vitest run` em 13 workspaces e `vitest run` em `packages/next-config`. Os aliases `@` e `@repo`
  existem em `apps/api`, `apps/app` e `apps/web`; `packages/design-system` e `packages/sdk` têm só `@repo`; os demais,
  `apps/e2e` incluído, nenhum. Os 7 testes de `apps/web/__tests__/` com a diretiva `// @vitest-environment jsdom` a
  trazem na primeira linha. A descrição do frontmatter diz "`node` na maioria dos workspaces, `jsdom` nos de
  componente".

- [x] **O passo 8 do `spec-audit` dá o alvo a partir de `docs/features/<slug>/<etapa>/`** ✅ (leitura e G12)
  O passo traz `](../spec.md)` para quem cita a spec de dentro da própria pasta da feature e `](../../<slug>/spec.md)`
  para quem cita de outra pasta de `docs/features/`, e o `grep` procura também o padrão `specs/<id>.md` que os
  artefatos antigos usam. Os 21 alvos corrigidos nesta tarefa seguem exatamente essas duas formas.

- [x] **O diff da tarefa não toca código, teste, tradução nem configuração** ✅ (G13)
  Restrito aos 7 documentos editados, aos 21 artefatos e à pasta da feature, o `git diff --stat` dá 28 arquivos com
  59 inserções e 53 remoções, todos `.md`; o filtro por extensão diferente de `.md` sai vazio. Os quatro arquivos da
  pasta `docs/features/docs-truth-sweep/` ainda não rastreados também são `.md`. O índice está vazio.

- [x] **`docs/PRE-PRODUCTION.md` e `README.md` mantêm o número de linhas** ✅ (`wc -l` contra `HEAD`)
  `docs/PRE-PRODUCTION.md` tem 1381 linhas em `HEAD` e no working tree, e `README.md` tem 514 nos dois, então as
  âncoras numéricas que outros documentos citam nesses arquivos não se deslocam. `docs/ROPA.md` segue com 221.
  `docs/SECURITY.md` passou de 271 para 273, como o plano previa, e isso desloca quatro âncoras citadas no
  `specs/reference/AUDIT.md`, que a tarefa deixou para o `/spec --sync`.

# Plano: higiene de documentação e manifestos

Tarefa direta, sem spec. Junta quatro itens da fila de tarefas diretas (`specs/BACKLOG.md:45-70`, detalhe
em `specs/reference/AUDIT.md:905-913`): o 6 `security-doc-data-rights-guard`, o 7
`package-manifest-hygiene`, o 8 `app-email-env-and-contact-docs` e o 14 `spec-audit-sync-changelog`.

Todas as medições abaixo foram feitas neste checkout em 2026-12-01, na branch
`guilhermebittelbrunn/chore-cycle-pending-backlog`.

## Etapa 1: análise

### 1. Contexto

Quatro correções pequenas, sem comportamento novo para o usuário final:

1. O `docs/SECURITY.md` e o `apps/api/CLAUDE.md` não conhecem o `requireAccountDataRightsApi`, o guard que
   a PR #86 criou para exportar e excluir a conta sem e-mail confirmado. Por isso o `grep` publicado no
   documento conta as duas rotas como "sem guard", e as contagens estão velhas.
2. Três manifestos não batem com o código: o `packages/shared` importa pacotes que não declara, o
   `packages/auth` exporta um arquivo que não existe e a landing importa o `@repo/auth` sem declarar.
3. A `apps/app` valida `RESEND_*` no `env.ts` sem enviar e-mail, e o `docs/FORKING.md` diz em quatro
   lugares que o formulário de contato entrega no `RESEND_FROM` (ou que a `web` envia), quando o código
   entrega na caixa de `NEXT_PUBLIC_APP_SUPPORT_EMAIL`.
4. A skill `spec-audit` só escreve no `CHANGELOG.md` no `--close`. Quando o `--sync` arquiva uma spec que
   ninguém fechou, a linha nunca entra.

**Valor:** quem faz fork lê o `SECURITY.md` e o `FORKING.md` para configurar produção. Contagem errada e
destino de e-mail errado custam horas de investigação. Manifesto incompleto só funciona hoje porque o
`.npmrc` iça tudo para a raiz (`public-hoist-pattern[]=*`, `.npmrc:5`); qualquer mudança de linker quebra.

**Fora de escopo:**

- `apps/app/env.ts` e `apps/app/shared/lib/client.ts` para tornar `NEXT_PUBLIC_API_URL` obrigatória. É o
  item 11 (`app-api-url-required`), que roda depois e mexe no mesmo `env.ts`.
- Trocar o import relativo `../../../internationalization/translations/global`
  (`packages/shared/utils/helpers/formattedError.ts:3`) pelo export do pacote. Ver "Perguntas em aberto".
- `docs/AUTH-PANEL.md:44` e `:60`, que também listam guards sem o novo. A fila não pede; ver perguntas.
- A frase do `CHANGELOG.md:26-27` ("O `/spec --close` acrescenta a linha..."). Continua verdadeira; ver
  perguntas.
- Regra D4 do `AUDIT.md:1099` (se tarefa direta entra no `CHANGELOG.md`). Não muda aqui.

**Corte de MVP:** os quatro itens inteiros. Cada um é P.

### 1.1 Fontes

Só a fila e a auditoria do repo. Nenhum link externo, nenhuma referência não lida.

### Apps e áreas impactados

| Área | Arquivos | Tipo |
|------|----------|------|
| `docs` | `docs/SECURITY.md`, `docs/FORKING.md` | prosa |
| `apps/api` | `apps/api/CLAUDE.md` (só documentação, nenhum código) | prosa |
| `packages/shared` | `package.json` | manifesto |
| `packages/auth` | `package.json` | manifesto |
| `apps/web` | `package.json` | manifesto |
| raiz | `pnpm-lock.yaml` | lockfile |
| `apps/app` | `env.ts`, `.env.example`, teste novo | config |
| ferramental | `.claude/skills/spec-audit/SKILL.md` | skill |

Modo de produto, plano e área do painel: N/A. Nenhuma tela muda.

### 2. Dados (Firestore)

N/A.

### 3. Contrato `@repo/sdk`

N/A. Nenhum tipo nem ação muda.

### 4. API

N/A como código. Só o `apps/api/CLAUDE.md` muda.

### 4.1 Medições do item 1 (`SECURITY.md`)

Comandos e resultados:

```bash
find "apps/api/app/(routes)" -name route.ts | wc -l
# 69

# padrão publicado hoje (SECURITY.md:23)
find "apps/api/app/(routes)" -name route.ts | xargs grep -LE "require(CommonPanel|OwnAccount|Admin|Plan|Organization)Api" | wc -l
# 23  (inclui account/export e account/deletion)

# padrão novo
find "apps/api/app/(routes)" -name route.ts | xargs grep -LE "require(CommonPanel|OwnAccount|Admin|Plan|Organization|AccountDataRights)Api" | wc -l
# 21
```

São 69 arquivos de rota, 48 com guard e 21 sem. Os 21 batem com a tabela do documento (15 de `/auth/*`,
2 de `/health`, `/webhooks/payments`, `/payments/catalog`, `/contact`, `/invitations/preview`), que não
muda.

Rotas de negócio com guard, por pasta (`grep -l` com o padrão novo):

| pasta | doc hoje (`SECURITY.md:35`) | medido |
|-------|-----------------------------|--------|
| `account/*` | 13 | 19 |
| `entities` | 3 | 4 |
| `files` | 1 | 1 |
| `users` | 4 | 4 |
| `audit-events` | 1 | 1 |
| `payments/*` | 4 | 7 |
| `notifications/*` | 4 | 4 |
| `organization/*` | 7 | 7 |
| `invitations/accept` | 1 | 1 |
| **total** | 38 | 48 |

Uso de cada guard (arquivos que chamam `require<X>Api(` ou `require<X>Api<`):

| guard | arquivos | quais |
|-------|----------|-------|
| `requireCommonPanelApi` | 20 | `payments/*` ×6 (sem `summary` e `catalog`), `account/*` ×9, `notifications/*` ×4, `invitations/accept` |
| `requireOwnAccountApi` | 9 | `account`, `account/password`, `account/password/set`, `account/second-factor` e as quatro subrotas (`setup`, `enable`, `disable`, `recovery-codes`), `files` |
| `requireOrganizationApi` | 12 | `entities` ×4, `files`, `organization/*` ×7 |
| `requireAdminApi` | 6 | `users` ×4, `audit-events`, `payments/summary` |
| `requirePlanApi` | 0 | nenhuma |
| `requireAccountDataRightsApi` | 2 | `account/export` (`GET`), `account/deletion` (`POST`) |

`files` usa dois guards, por isso a soma passa de 48.

Drift encontrado no mesmo bloco `:34-42`, além do que a fila cita, e que entra no escopo pela política
(`.claude/cycle-policy.md`, §4, "Nenhum gate lê prosa"):

- `:38` diz que o `requireOwnAccountApi` é usado por `GET`/`PUT /account`, as duas rotas de senha e
  `POST /files`. Faltam as cinco rotas de `account/second-factor*`.
- `:40` diz "Usado por `entities` ×3, `files` e `organization/*` ×6". O medido é `entities` ×4 e
  `organization/*` ×7.

O guard novo (`apps/api/app/(guards)/common-panel.ts:217-229`) é o `guardSubject(acceptsCommonSubject, ...)`
do `requireCommonPanelApi` com `requireConfirmedEmail: false`. Aceita o mesmo sujeito comum (titular ou
personificado) e pula só a recusa `403 AUTH_EMAIL_VERIFICATION_REQUIRED`. As rotas mantêm as próprias
travas de personificação: `account/export/route.ts:12-17` responde
`403 ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN`, e `account/deletion/route.ts:25-30` responde
`403 AUTH_REQUEST_IMPERSONATION_FORBIDDEN` quando sujeito e ator divergem.

`SECURITY.md:216` diz que a conta sem e-mail confirmado recebe `403 AUTH_EMAIL_VERIFICATION_REQUIRED` "em
toda rota do `requireCommonPanelApi` (e, por composição, do `requireOwnAccountApi` e do
`requireOrganizationApi`)". Falta a exceção: exportar e excluir a conta passam, porque o direito do titular
não pode depender de um endereço que talvez esteja digitado errado.

`apps/api/CLAUDE.md:12` lista `requireOrganizationApi`, `requireCommonPanelApi`, `requireOwnAccountApi` e
`requireAdminApi`. Falta o novo.

### 4.2 Medições do item 2 (manifestos)

- `packages/shared/utils/helpers/formattedError.ts:1` importa `@repo/internationalization/utils` (tipo) e
  `:2` importa `axios` (valor). O `:3` importa por caminho relativo um arquivo do mesmo pacote. O
  `packages/shared/package.json` não declara nenhum dos dois. O `__tests__/formattedErrorRequestId.test.ts`
  também usa `axios`.
- Versão já presente no workspace: `axios` `^1.21.1` em `packages/sdk/package.json:10`, resolvido para
  `1.21.1` no lock (`pnpm-lock.yaml:744-746`). Nenhuma dependência nova entra no repo.
- Ciclo: o `@repo/internationalization` depende só de `next` e `zod` (`packages/internationalization/package.json`)
  e não importa `@repo/shared` (grep vazio). Declarar a dependência não cria ciclo no grafo do turbo
  (`test` e `transit` usam `^`, `turbo.json`).
- `packages/auth/package.json:13` exporta `"./client-ui": "./client-ui.tsx"`. O arquivo não existe
  (`ls packages/auth`), nunca existiu no histórico além do commit inicial e ninguém importa `@repo/auth/client-ui`
  (grep em `apps`, `packages` e `docs` fora de `docs/features`: só o próprio `package.json`).
- `apps/web`: 24 arquivos importam `@repo/auth` (`grep -rln "@repo/auth" apps/web`), pelos subpaths
  `client`, `provider` e `session-routes`. O `apps/web/package.json` não declara. A `apps/app` declara
  `"@repo/auth": "workspace:*"` (`apps/app/package.json:16`), que é o padrão a seguir.

### 4.3 Medições do item 3 (env de e-mail da app e docs do contato)

- `apps/app/env.ts:1` importa `keys as email` de `@repo/email/keys` e `:10` põe `email()` no `extends`. O
  `apps/app/package.json` não declara `@repo/email`.
- Nada na app lê `env.RESEND_FROM` nem `env.RESEND_TOKEN`. `grep -rn "RESEND\|@repo/email" apps/app` fora de
  `node_modules`/`.next` devolve só `env.ts:1`, `.env.example:23-24` e a constante
  `VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS` / o regex `RESEND_COUNTDOWN` (não têm relação com a env). O
  critério usa por isso o padrão `RESEND_FROM|RESEND_TOKEN|@repo/email`, não `RESEND` puro.
- As chaves do `packages/email/keys.ts` já são opcionais e tratam string vazia como ausência
  (`emptyToUndefined`). A app já sobe sem `RESEND_*`. O que muda é que um valor malformado (ex.:
  `RESEND_TOKEN="x"`) hoje derruba a app, e depois da mudança é ignorado, como já acontece na landing.
- Precedente: a `apps/web` saiu do esquema de e-mail na PR #81, e `apps/web/__tests__/webEnvEmail.test.ts`
  prova que a env carrega e ignora `RESEND_*` ausente, vazio ou malformado. O teste novo da app espelha
  esse.
- `apps/e2e` monta a env da stack a partir do `.env.example` de cada app (`apps/e2e/__tests__/stackEnv.test.ts`).
  Tirar as duas linhas da app não afeta: a chave some, e a app não a lê.
- Destino real do contato: `apps/api/app/(routes)/contact/route.ts:15-33` usa `supportInbox()` como `to`
  e responde `503 CONTACT_UNAVAILABLE` sem caixa ou sem Resend. A `apps/web` não envia e-mail (grep de
  `resend`/`@repo/email` em `apps/web` acha só o teste de env).
- `docs/FORKING.md`, linhas que mentem:
  - `:27` "Os e-mails de verdade são renderizados e enviados pela `api` (e pela `web`, no formulário de contato)."
  - `:403-405` "... formulário de contato da landing, que chama `POST /contact` da API e entrega no próprio
    `RESEND_FROM`. A `app` valida as duas se estiverem preenchidas, mas não envia nada; a `web` não as lê."
  - `:542` coluna Apps "api (app só valida)" e "`RESEND_FROM` é o remetente e a caixa que recebe o
    formulário de contato".
  - `:652` "O formulário de contato entrega na caixa do `RESEND_FROM`."
- Já certas e que servem de referência: `FORKING.md:208`, `:534` e `docs/SETUP.md:96`.

### 4.4 Medições do item 4 (skill)

- `.claude/skills/spec-audit/SKILL.md` §4.1 (`:123-172`) arquiva sem passo de `CHANGELOG.md`. A nota de
  commit em `:167-170` já admite que o `--sync` arquiva "uma spec entregue que ninguém fechou".
- O passo existe no §4.2, item 6 (`:212-224`), com as regras: só no core (`name` da raiz é `next-forge`,
  `package.json:8`), idempotente pelo ``[`<id>`]``, subtítulo por tipo, linhas de "O que o fork precisa
  fazer", não corta versão, não é critério de parada.
- O relatório do §8 (`:317-340`) não tem onde citar a linha. A tabela "Transições aplicadas" ganha uma
  coluna.
- `## Limites` (`:342-348`) diz que só o `--close` escreve no `CHANGELOG.md`. Precisa acompanhar.

### 5. Front-end

N/A. Nenhuma rota, hook, formulário nem texto de UI muda.

### 5.4 i18n

N/A.

### 6. Autorização e segurança

Nenhum guard muda. O item 1 só descreve o que existe. O item 3 tira validação de env de um app que não
usa a env; não há segredo novo nem caminho novo. O item 2 não muda código executado.

### 7. Testes

| teste | nível | prova |
|-------|-------|-------|
| `apps/app/__tests__/appEnvEmail.test.ts` (novo) | unitário, importa `@/env` com `vi.stubEnv` | a env da app carrega com `RESEND_*` ausente, vazio e malformado, e não expõe nenhuma das duas chaves. Espelha `apps/web/__tests__/webEnvEmail.test.ts` |
| suítes existentes de `@repo/shared`, `@repo/auth`, `web`, `app` | as que já existem | os manifestos novos não quebram resolução |

Nenhum teste com emulador. Os itens 1, 2 (parte do `auth`) e 4 são prosa ou manifesto, sem teste a
escrever: o instrumento é o `grep` e o `pnpm install --frozen-lockfile`.

### 8. O que o `/test` vai percorrer

Nada no browser. O diff não tem superfície de runtime visível (`cycle-policy.md` §3.1). O `/test` roda:

1. `pnpm install --frozen-lockfile` com o lock novo.
2. `pnpm turbo run typecheck test --filter=@repo/shared --filter=@repo/auth --filter=web --filter=app`.
3. `pnpm --filter app build` com `RESEND_FROM` e `RESEND_TOKEN` fora do ambiente (e uma rodada com
   `RESEND_TOKEN="x"` para provar que valor malformado não derruba mais).
4. Os três `grep` do §4.1 e o `grep` do §4.3, comparando com o texto final dos docs.

### 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **SECURITY.md conta 69, 48 e 21 com o padrão novo**
  O parágrafo de `docs/SECURITY.md:20-23` diz 69 arquivos de rota, 48 com guard e 21 sem, com a data da
  medição e o `grep` incluindo `AccountDataRights` no padrão. Rodar o `find`/`grep` publicado no próprio
  documento devolve 21 arquivos, os mesmos da tabela de exceções, que não muda.

- [ ] **A lista de rotas de negócio soma 48 e nomeia seis guards**
  O parágrafo que abre a lista (`:34-36`) diz "quarenta e oito" com `account/*` ×19, `entities` ×4,
  `payments/*` ×7 e as demais pastas como medido, e diz "um dos seis guards". A lista ganha o item
  `requireAccountDataRightsApi`, citando `GET /account/export` e `POST /account/deletion`, o arquivo
  `apps/api/app/(guards)/common-panel.ts` e que ele é o `requireCommonPanelApi` sem a exigência de e-mail
  confirmado. As travas de personificação das duas rotas aparecem pelos `error.code`
  `ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` e `AUTH_REQUEST_IMPERSONATION_FORBIDDEN`.

- [ ] **Os usos de `requireOwnAccountApi` e `requireOrganizationApi` batem com o código**
  O item do `requireOwnAccountApi` cita também as rotas de `account/second-factor*`, e o do
  `requireOrganizationApi` diz `entities` ×4 e `organization/*` ×7. Um `grep -lE "require<X>Api(<|\()"`
  por guard confirma cada número.

- [ ] **O parágrafo do código de confirmação cita a exceção**
  `SECURITY.md:216` continua dizendo que a conta sem e-mail confirmado recebe
  `403 AUTH_EMAIL_VERIFICATION_REQUIRED` nas rotas do painel comum e acrescenta que exportar e excluir a
  própria conta passam, pelo `requireAccountDataRightsApi`, porque um endereço digitado errado nunca recebe
  o código. Nenhum outro trecho do parágrafo muda.

- [ ] **`apps/api/CLAUDE.md` lista o guard**
  A linha `:12` lista `requireAccountDataRightsApi` com uma explicação curta (exportar e excluir a conta,
  sem exigir e-mail confirmado). Nenhum código da `apps/api` muda.

- [ ] **`packages/shared` declara o que importa**
  `packages/shared/package.json` ganha `dependencies` com `axios: ^1.21.1` e
  `@repo/internationalization: workspace:*`. Nenhuma versão nova entra no lock: `axios` resolve para o
  `1.21.1` que já está lá. `pnpm --filter @repo/shared typecheck` e `test` passam.

- [ ] **`packages/auth` não exporta arquivo inexistente**
  A entrada `"./client-ui": "./client-ui.tsx"` sai de `packages/auth/package.json`. Nenhum import quebra,
  porque nenhum arquivo do repo importa `@repo/auth/client-ui`. `typecheck` e `test` do `@repo/auth`
  passam.

- [ ] **A landing declara `@repo/auth`**
  `apps/web/package.json` ganha `"@repo/auth": "workspace:*"` em `dependencies`. `typecheck` e `test` da
  `web` passam.

- [ ] **O lockfile acompanha os manifestos**
  `pnpm-lock.yaml` muda só nos importers `packages/shared` (duas entradas novas) e `apps/web` (uma entrada
  nova). `pnpm install --frozen-lockfile` termina sem erro. Nenhum pacote novo aparece na seção
  `packages:` do lock.

- [ ] **A app não valida mais env de e-mail**
  `apps/app/env.ts` não importa `@repo/email/keys` e não estende `email()`. `apps/app/.env.example` perde as
  linhas `RESEND_FROM=""` e `RESEND_TOKEN=""`. `grep -rnE "RESEND_FROM|RESEND_TOKEN|@repo/email" apps/app`
  (fora de `node_modules` e `.next`) volta vazio. O resto do `env.ts` fica como está, inclusive
  `NEXT_PUBLIC_API_URL`, que é de outra tarefa.

- [ ] **A app sobe e builda sem Resend e com Resend malformado**
  `pnpm --filter app build` passa sem `RESEND_*` no ambiente. O teste novo `appEnvEmail.test.ts` cobre
  ausente, vazio (`""`, a forma do `.env.example`) e malformado (`RESEND_TOKEN="not-a-resend-token"`,
  `RESEND_FROM="not an address"`), e em todos os casos a env carrega e não expõe as duas chaves.

- [ ] **FORKING.md aponta o destino certo do contato**
  `docs/FORKING.md:27` diz que só a `api` envia e-mail, inclusive o do formulário de contato. `:403-405`
  diz que o contato entrega na caixa de `NEXT_PUBLIC_APP_SUPPORT_EMAIL` (seção 3.1) com `RESEND_FROM` de
  remetente, e que nem a `app` nem a `web` leem as duas variáveis. `:542` traz a coluna Apps só com `api` e
  diz que `RESEND_FROM` é o remetente. `:652` diz que o contato chega na caixa do
  `NEXT_PUBLIC_APP_SUPPORT_EMAIL`. Um `grep -n "RESEND_FROM" docs/FORKING.md` não acha nenhuma linha que
  chame o `RESEND_FROM` de destino ou de caixa do contato.

- [ ] **O `--sync` escreve no CHANGELOG ao arquivar spec não fechada**
  O §4.1 de `.claude/skills/spec-audit/SKILL.md` ganha um passo que manda aplicar o passo 6 do §4.2 quando
  o arquivamento vem do `--sync`, com as mesmas regras (só no core, idempotente pelo id, sem cortar
  versão, sem parar a auditoria se falhar). A fonte das linhas de "O que o fork precisa fazer" passa a ser
  o diff da PR que entregou a feature e as pendências registradas, já que não há branch aberta. A tabela
  "Transições aplicadas" do §8 ganha a coluna `CHANGELOG` com a linha escrita ou o motivo do pulo, e
  `## Limites` deixa de dizer que só o `--close` escreve no arquivo. O passo 6 do §4.2 continua igual.

## Etapa 2: blueprint

Sem contrato, handler, payload, documento Firestore, árvore de front nem chave de i18n. Abaixo, os
pseudo-diffs.

### `docs/SECURITY.md`

```diff
@@ :20-23
-São **64** arquivos de rota em `apps/api/app/(routes)/`. **Quarenta e três** exportam o handler embrulhado num
-guard, que roda **antes** da lógica; **vinte e um** exportam handler nu, e cada grupo tem um motivo próprio
-(medido em 2026-11-28 com `find "apps/api/app/(routes)" -name route.ts` e
-`grep -LE "require(CommonPanel|OwnAccount|Admin|Plan|Organization)Api"`):
+São **69** arquivos de rota em `apps/api/app/(routes)/`. **Quarenta e oito** exportam o handler embrulhado num
+guard, que roda **antes** da lógica; **vinte e um** exportam handler nu, e cada grupo tem um motivo próprio
+(medido em 2026-12-01 com `find "apps/api/app/(routes)" -name route.ts` e
+`grep -LE "require(CommonPanel|OwnAccount|Admin|Plan|Organization|AccountDataRights)Api"`):
@@ :34-36
-As **trinta e oito** rotas de negócio restantes — `account/*` ×13, `entities` ×3, `files`, `users` ×4,
-`audit-events`, `payments/*` ×4, `notifications/*` ×4, `organization/*` ×7 e `invitations/accept` — passam
-por um dos cinco guards:
+As **quarenta e oito** rotas de negócio restantes — `account/*` ×19, `entities` ×4, `files`, `users` ×4,
+`audit-events`, `payments/*` ×7, `notifications/*` ×4, `organization/*` ×7 e `invitations/accept` — passam
+por um dos seis guards:
@@ :38 (requireOwnAccountApi)
-... Usado por `GET`/`PUT /account`, `POST /account/password`, `POST /account/password/set` e pelo upload pessoal de `POST /files`. ...
+... Usado por `GET`/`PUT /account`, `POST /account/password`, `POST /account/password/set`, pelas rotas de
+segundo fator (`account/second-factor`, `/setup`, `/enable`, `/disable`, `/recovery-codes`) e pelo upload
+pessoal de `POST /files`. ...
+- `requireAccountDataRightsApi` — o `requireCommonPanelApi` sem a recusa por e-mail não confirmado
+  (`apps/api/app/(guards)/common-panel.ts`). Usado só por `GET /account/export` e `POST /account/deletion`:
+  exportar e excluir são direitos do titular, e quem digitou o endereço errado nunca recebe o código. As
+  duas rotas seguem recusando personificação (`ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN`,
+  `AUTH_REQUEST_IMPERSONATION_FORBIDDEN`).
@@ :40 (requireOrganizationApi)
-Usado por `entities` ×3, `files` e `organization/*` ×6;
+Usado por `entities` ×4, `files` e `organization/*` ×7;
@@ :216
-... recebe `403 AUTH_EMAIL_VERIFICATION_REQUIRED` em toda rota do `requireCommonPanelApi` (e, por composição, do `requireOwnAccountApi` e do `requireOrganizationApi`). ...
+... recebe `403 AUTH_EMAIL_VERIFICATION_REQUIRED` em toda rota do `requireCommonPanelApi` (e, por composição, do
+`requireOwnAccountApi` e do `requireOrganizationApi`). A exceção é exportar e excluir a própria conta, que
+usam o `requireAccountDataRightsApi` e passam mesmo sem confirmação. ...
```

O texto exato fica com o `desenvolvedor`. Os números não: são os medidos acima, e o `desenvolvedor` remede
antes de gravar se o código tiver mudado.

### `apps/api/CLAUDE.md:12`

```diff
-... `requireOwnAccountApi` para a conta da própria pessoa — aceita também o admin sem personificação —, `requireAdminApi`). ...
+... `requireOwnAccountApi` para a conta da própria pessoa — aceita também o admin sem personificação —,
+`requireAccountDataRightsApi` para exportar e excluir a conta, sem exigir e-mail confirmado, `requireAdminApi`). ...
```

### `packages/shared/package.json`

```diff
   "scripts": { ... },
+  "dependencies": {
+    "@repo/internationalization": "workspace:*",
+    "axios": "^1.21.1"
+  },
   "devDependencies": {
```

### `packages/auth/package.json`

```diff
     "./client": "./client.ts",
-    "./client-ui": "./client-ui.tsx",
     "./providers": "./providers.ts",
```

### `apps/web/package.json`

```diff
     "@repo/analytics": "workspace:*",
+    "@repo/auth": "workspace:*",
     "@repo/sdk": "workspace:*",
```

### `pnpm-lock.yaml`

Gerado por `pnpm install` (não editar à mão). Diff esperado: em `importers.packages/shared`, entradas
`'@repo/internationalization'` (`link:../internationalization`) e `axios` (`1.21.1`) em `dependencies`; em
`importers.apps/web`, `'@repo/auth'` (`link:../../packages/auth`). Depois, `pnpm install --frozen-lockfile`
tem de passar.

### `apps/app/env.ts`

```diff
-import { keys as email } from "@repo/email/keys";
 import { keys as core } from "@repo/next-config/keys";
 ...
-    extends: [core(), email(), security()],
+    extends: [core(), security()],
```

### `apps/app/.env.example`

```diff
 FIREBASE_ADMIN_PRIVATE_KEY=""
 
-RESEND_FROM=""
-RESEND_TOKEN=""
-
 # Optional. Without it, @repo/security degrades to a no-op.
```

### `apps/app/__tests__/appEnvEmail.test.ts` (novo)

Cópia adaptada de `apps/web/__tests__/webEnvEmail.test.ts`: `it.each` com ausente, vazio e malformado,
`vi.stubEnv` + `vi.resetModules()` + `import("@/env")`, e `expect("RESEND_TOKEN" in env).toBe(false)`
(idem `RESEND_FROM`). O `afterEach` chama `vi.unstubAllEnvs()`.

### `docs/FORKING.md`

```diff
@@ :26-27
-O `apps/email` não é publicado: ele só serve para visualizar os templates durante o desenvolvimento. Os
-e-mails de verdade são renderizados e enviados pela `api` (e pela `web`, no formulário de contato).
+O `apps/email` não é publicado: ele só serve para visualizar os templates durante o desenvolvimento. Os
+e-mails de verdade são renderizados e enviados pela `api`, inclusive o do formulário de contato da landing.
@@ :403-405
-2. `RESEND_TOKEN` (`re_…`) e `RESEND_FROM` **só na `api`**. Ela envia os e-mails de conta e também os do
-   formulário de contato da landing, que chama `POST /contact` da API e entrega no próprio `RESEND_FROM`.
-   A `app` valida as duas se estiverem preenchidas, mas não envia nada; a `web` não as lê.
+2. `RESEND_TOKEN` (`re_…`) e `RESEND_FROM` **só na `api`**. Ela envia os e-mails de conta e também os do
+   formulário de contato da landing, que chama `POST /contact` da API e entrega na caixa de
+   `NEXT_PUBLIC_APP_SUPPORT_EMAIL` ([seção 3.1](#31-marca)), com o `RESEND_FROM` de remetente. Nem a `app`
+   nem a `web` leem as duas variáveis.
@@ :542
-| `RESEND_TOKEN` · `RESEND_FROM` | api (app só valida) | obrigatória | Envio de e-mail. `RESEND_FROM` é o remetente e a caixa que recebe o formulário de contato | ...
+| `RESEND_TOKEN` · `RESEND_FROM` | api | obrigatória | Envio de e-mail. `RESEND_FROM` é o remetente; o formulário de contato entrega na caixa de `NEXT_PUBLIC_APP_SUPPORT_EMAIL` | ...
@@ :652
-- [ ] O formulário de contato entrega na caixa do `RESEND_FROM`.
+- [ ] O formulário de contato entrega na caixa do `NEXT_PUBLIC_APP_SUPPORT_EMAIL`.
```

A âncora `#31-marca` precisa ser conferida no cabeçalho real da seção 3.1 antes de gravar.

### `.claude/skills/spec-audit/SKILL.md`

```diff
@@ §4.1, depois do passo 8
+9. **Quando quem arquiva é o `--sync`** (a spec foi entregue e ninguém rodou o `--close`), aplique o
+   passo 6 do §4.2 e escreva a linha no `CHANGELOG.md`, com as mesmas regras: só no core, nada se o id
+   já estiver no arquivo, sem cortar versão, e falha no passo não para a auditoria. Sem branch aberta, as
+   linhas de "O que o fork precisa fazer" saem do diff da PR que entregou a feature (o merge citado no
+   `STATE.md` ou no `git log`) e das pendências da feature no `docs/PRE-PRODUCTION.md`.
@@ nota de commit do §4.1
-... o arquivamento vira um commit `docs(specs)` da rodada de auditoria.
+... o arquivamento, com a linha do `CHANGELOG.md`, vira um commit `docs(specs)` da rodada de auditoria.
@@ §8, tabela
-| id | de → para | evidência (arquivo:linha) | arquivada em |
+| id | de → para | evidência (arquivo:linha) | arquivada em | CHANGELOG |
@@ ## Limites
-... No `--close`, acrescenta também a linha da spec no `CHANGELOG.md` da raiz (só no core, passo 6 do §4.2).
+... Ao arquivar, no `--close` ou no `--sync`, acrescenta também a linha da spec no `CHANGELOG.md` da raiz
+(só no core, passo 6 do §4.2).
```

### Ordem de implementação e commits

Não há SDK, API nem i18n. Ordem proposta (o `revisor-codigo` decide o final):

1. `chore(shared): declare axios and internationalization dependencies`: `packages/shared/package.json` + o
   trecho do lock.
2. `chore(auth): drop export of missing client-ui file`: `packages/auth/package.json`.
3. `chore(web): declare @repo/auth dependency`: `apps/web/package.json` + o trecho do lock.
4. `chore(app): stop validating email env in the app`: `env.ts`, `.env.example`, teste novo.
5. `docs: document account data rights guard and recount guarded routes`: `docs/SECURITY.md`,
   `apps/api/CLAUDE.md`.
6. `docs: point contact form docs to the support inbox`: `docs/FORKING.md`.
7. `docs(claude): write changelog line when sync archives a spec`: a skill.
8. `docs(features): docs-and-manifest-hygiene`: por último.

Separar o lock entre 1 e 3 exige `git add -p`. Se o trecho não separar limpo, 1 e 3 viram um commit
`chore: declare used workspace dependencies`, com o motivo na mensagem (`cycle-policy.md` §6).

### Env nova

Nenhuma. A app perde `RESEND_FROM` e `RESEND_TOKEN` do `.env.example`; quem já tem as duas no `.env` da app
ou na Vercel pode apagar, mas nada quebra se ficarem.

### Pré-requisitos de infra

Nenhum. Não há passo manual em produção nem entrada no `docs/PRE-PRODUCTION.md`.

## Perguntas em aberto

Decididas pela regra de precedência da rodada autônoma. Cada uma traz o padrão adotado.

1. **Corrigir também o drift de `SECURITY.md:38` e `:40` (segundo fator no `requireOwnAccountApi`,
   `entities` ×4 e `organization/*` ×7)?** A fila só cita a contagem geral e o guard novo. Adotado: sim,
   porque está no mesmo bloco `:34-42` que a fila manda editar e a política manda corrigir prosa medida ao
   passar por ela. Alternativa descartada: deixar como achado novo para outra rodada.
2. **Trocar o import relativo `../../../internationalization/translations/global` do `formattedError.ts:3`
   por `@repo/internationalization/translations/global`, já que a dependência passa a ser declarada?**
   Adotado: não, mudança de código fora da fila. Fica como achado para o próximo `--sync`.
3. **Atualizar `docs/AUTH-PANEL.md:44` e `:60`, que listam guards sem o novo?** Adotado: não; a fila limita
   o item 1 ao `SECURITY.md` e ao `apps/api/CLAUDE.md`. Fica como achado.
4. **Atualizar o `CHANGELOG.md:26-27` para dizer que o `--sync` também escreve a linha?** Adotado: não; a
   frase continua verdadeira e o item 14 limita o escopo à skill.
5. **Lock em um commit ou dividido por pacote?** Adotado: dividido, com fallback para commit único se o
   `git add -p` não separar limpo.
6. **Teste para a app ignorar `RESEND_*`?** Adotado: sim, espelhando o da landing, porque o comportamento
   muda para valor malformado (antes derrubava a app). Alternativa descartada: só o `grep`, que não prova a
   carga da env.

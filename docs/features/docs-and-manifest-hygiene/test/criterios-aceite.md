# Critérios de Aceite (Checklist)

Legenda: ✅ aprovado (medido nesta etapa) · ❌ reprovado · 🔒 não verificado.
Resultado: 13 de 13 ✅. O meio de cada medição está entre parênteses no fim do item; o detalhe fica em
`report.md`.

- [x] ✅ **SECURITY.md conta 69, 48 e 21 com o padrão novo**
  O parágrafo de `docs/SECURITY.md` diz 69 arquivos de rota, 48 com guard e 21 sem, com a data da medição e o
  `grep` incluindo `AccountDataRights` no padrão. Rodar o `find`/`grep` publicado no próprio documento devolve 21
  arquivos, os mesmos da tabela de exceções.
  (comandos do documento rodados nesta etapa: 69 e 21)

- [x] ✅ **A lista de rotas de negócio soma 48 e nomeia seis guards**
  O parágrafo que abre a lista diz "quarenta e oito", com `account/*` ×19, `entities` ×4, `payments/*` ×7 e as
  demais pastas, e "um dos seis guards". A lista tem o item `requireAccountDataRightsApi`, com `GET /account/export`,
  `POST /account/deletion`, o arquivo `apps/api/app/(guards)/common-panel.ts` e as recusas
  `ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` e `AUTH_REQUEST_IMPERSONATION_FORBIDDEN`.
  (leitura de `SECURITY.md:34-40`)

- [x] ✅ **Os usos de `requireOwnAccountApi` e `requireOrganizationApi` batem com o código**
  O item do `requireOwnAccountApi` cita as rotas de `account/second-factor*`, e o do `requireOrganizationApi` diz
  `entities` ×4 e `organization/*` ×7.
  (`grep -lE "require<X>Api(<|\()"` por guard: CommonPanel 20, OwnAccount 9, Organization 12, Admin 6, Plan 0,
  AccountDataRights 2)

- [x] ✅ **O parágrafo do código de confirmação cita a exceção**
  O parágrafo continua dizendo que a conta sem e-mail confirmado recebe `403 AUTH_EMAIL_VERIFICATION_REQUIRED` nas
  rotas do painel comum e acrescenta que exportar e excluir a própria conta passam, pelo
  `requireAccountDataRightsApi`, porque um endereço digitado errado nunca recebe o código.
  (leitura de `SECURITY.md:217`)

- [x] ✅ **`apps/api/CLAUDE.md` lista o guard**
  A linha dos guards lista `requireAccountDataRightsApi` com uma explicação curta. Nenhum código da `apps/api`
  muda.
  (leitura de `apps/api/CLAUDE.md:12`; diff de 1 linha)

- [x] ✅ **`packages/shared` declara o que importa**
  `packages/shared/package.json` tem `dependencies` com `axios: ^1.21.1` e `@repo/internationalization:
  workspace:*`. Nenhuma versão nova entra no lock. `typecheck` e `test` passam.
  (`@repo/shared` 8 arquivos / 125 testes, typecheck ok)

- [x] ✅ **`packages/auth` não exporta arquivo inexistente**
  A entrada `"./client-ui"` saiu do `package.json`. Nenhum import quebra.
  (grep fora de `docs/features`: só uma menção em `specs/reference/AUDIT.md`, prosa; `@repo/auth` 17 / 245,
  typecheck ok)

- [x] ✅ **A landing declara `@repo/auth`**
  `apps/web/package.json` tem `"@repo/auth": "workspace:*"`. `typecheck` e `test` da `web` passam.
  (`web` 39 / 355, typecheck ok)

- [x] ✅ **O lockfile acompanha os manifestos**
  `pnpm-lock.yaml` muda só nos importers `packages/shared` e `apps/web`, e `pnpm install --frozen-lockfile`
  termina sem erro, sem pacote novo.
  (`--frozen-lockfile` saiu com 0; `git diff --numstat` segue `9 0` depois do install)

- [x] ✅ **A app não valida mais env de e-mail**
  `apps/app/env.ts` não importa `@repo/email/keys` nem estende `email()`, e o `.env.example` perdeu as duas linhas.
  O grep por `RESEND_FROM|RESEND_TOKEN|@repo/email` em `apps/app` (fora de `node_modules`, `.next` e
  `__tests__`) volta vazio.
  (grep com saída 1, nenhuma linha)

- [x] ✅ **A app sobe e builda sem Resend e com Resend malformado**
  `pnpm --filter app build` passa sem `RESEND_*` no ambiente. `appEnvEmail.test.ts` cobre ausente, vazio e
  malformado, e em todos a env carrega sem expor as duas chaves.
  (build sem nenhuma `RESEND_*` saiu com 0; build com `RESEND_TOKEN="not-a-resend-token"` e
  `RESEND_FROM="not an address"` também saiu com 0; teste 3/3)

- [x] ✅ **FORKING.md aponta o destino certo do contato**
  `docs/FORKING.md` diz que só a `api` envia e-mail, inclusive o do contato, que o contato entrega na caixa de
  `NEXT_PUBLIC_APP_SUPPORT_EMAIL` com `RESEND_FROM` de remetente, e que nem a `app` nem a `web` leem as duas
  variáveis. Nenhuma linha chama o `RESEND_FROM` de destino.
  (`grep -n "RESEND_FROM"`: linhas 403, 405, 410, 411 e 543, todas como remetente ou envio; a âncora
  `#31-marca` resolve para `### 3.1 Marca`)

- [x] ✅ **O `--sync` escreve no CHANGELOG ao arquivar spec não fechada**
  O §4.1 de `.claude/skills/spec-audit/SKILL.md` ganhou o passo 9, que aplica o passo 6 do §4.2 com as mesmas
  regras e tira as linhas do diff da PR que entregou a feature. A tabela do §8 tem a coluna `CHANGELOG`, e
  `## Limites` diz que o arquivamento pelo `--close` ou pelo `--sync` escreve no arquivo.
  (leitura do diff da skill)

# Relatório de QA: higiene de documentação e manifestos

Branch `fix/cycle-backlog-2026-12-01` (não protegida). Escopo: `docs/SECURITY.md`, `apps/api/CLAUDE.md`, os
manifestos de `packages/shared`, `packages/auth` e `apps/web`, `pnpm-lock.yaml`, `apps/app/env.ts`,
`apps/app/.env.example`, `apps/app/__tests__/appEnvEmail.test.ts`, `docs/FORKING.md` e
`.claude/skills/spec-audit/SKILL.md`.

Veredito: aprovado. 13 de 13 critérios ✅, nenhum defeito de produção encontrado.

## Sem passada de browser

O diff não muda tela nenhuma: é documentação, manifestos, lockfile e a remoção de duas chaves de e-mail da env
da `app`, que nenhum código da `app` lia. O efeito em runtime dessa remoção é a env carregar com valores de
Resend ausentes ou malformados, e isso se mede pelo teste de env e pelo build, não por tela. Não subi app,
emulador nem browser.

## Cobertura

| comando | resultado |
|---------|-----------|
| `npx vitest run __tests__/appEnvEmail.test.ts` (na `apps/app`) | 1 arquivo / 3 testes |
| `pnpm turbo run test typecheck --filter=app --filter=web --filter=@repo/shared --filter=@repo/auth` | 14/14 tasks; `app` 190 arquivos / 1718 testes; `web` 39 / 355; `@repo/shared` 8 / 125; `@repo/auth` 17 / 245; typecheck ok nos quatro |
| `pnpm test` (raiz, com `JAVA_HOME=/opt/homebrew/opt/openjdk@21`) | 15/15 tasks, 13 do cache; `api` 2587, `api:test:emulator` 348, `app` 1718, `web` 355, `e2e` 41, pacotes todos verdes |
| `pnpm install --frozen-lockfile` | saída 0; o lock continua com o mesmo diff (`9 0`) |
| `env -u RESEND_FROM -u RESEND_TOKEN pnpm --filter app build` | saída 0, 9 páginas estáticas geradas |
| `RESEND_TOKEN="not-a-resend-token" RESEND_FROM="not an address" pnpm --filter app build` | saída 0 |

Sem `--force`: o cache não deu motivo de suspeita. O `pnpm check` foi medido no `/review` (1341 arquivos) e esta
etapa não mexeu em código nem em teste. Nenhum teste novo: o único comportamento de runtime (env da `app`) já tem
`appEnvEmail.test.ts`, e o resto é prosa e manifesto, medido por grep, typecheck e pelo `--frozen-lockfile`.

## Critérios de aceite

| # | critério | status | meio |
|---|----------|--------|------|
| 1 | SECURITY.md conta 69, 48 e 21 com o padrão novo | ✅ | comandos do próprio documento |
| 2 | A lista de rotas de negócio soma 48 e nomeia seis guards | ✅ | leitura |
| 3 | Os usos de `requireOwnAccountApi` e `requireOrganizationApi` batem com o código | ✅ | grep por guard |
| 4 | O parágrafo do código de confirmação cita a exceção | ✅ | leitura |
| 5 | `apps/api/CLAUDE.md` lista o guard | ✅ | leitura |
| 6 | `packages/shared` declara o que importa | ✅ | typecheck + testes |
| 7 | `packages/auth` não exporta arquivo inexistente | ✅ | grep + typecheck + testes |
| 8 | A landing declara `@repo/auth` | ✅ | typecheck + testes |
| 9 | O lockfile acompanha os manifestos | ✅ | `--frozen-lockfile` |
| 10 | A app não valida mais env de e-mail | ✅ | grep |
| 11 | A app sobe e builda sem Resend e com Resend malformado | ✅ | build + teste de env |
| 12 | FORKING.md aponta o destino certo do contato | ✅ | grep + render do GitHub |
| 13 | O `--sync` escreve no CHANGELOG ao arquivar spec não fechada | ✅ | leitura do diff |

O texto completo, no formato §9.1, está em `criterios-aceite.md`.

## Decisões de custo de teste

- `apps/app/env.ts`: `appEnvEmail.test.ts` (3 casos, ambiente `node`) já prova que a env carrega com as chaves
  ausentes, vazias e malformadas. O build com as duas situações confirma o mesmo fora do Vitest.
- Manifestos e lock: o teste é o `pnpm install --frozen-lockfile` mais o typecheck dos quatro workspaces.
- Documentação e skill: leitura e grep. Nenhum Vitest mediria prosa.

## Verificar no `/test`

1. **Build da app sem nenhuma `RESEND_*`: confirmado.** Não há `.env` local em `apps/app` (só o `.env.example`) e
   o shell não tem nenhuma variável `RESEND`. `env -u RESEND_FROM -u RESEND_TOKEN pnpm --filter app build` saiu
   com 0 e gerou as 9 páginas estáticas. Rodei também com `RESEND_TOKEN="not-a-resend-token"` e
   `RESEND_FROM="not an address"`, o caso que antes derrubava a validação, e saiu com 0.
2. **`pnpm install --frozen-lockfile`: confirmado.** Saiu com 0 em 1 s. O `pnpm-lock.yaml` continuou com o
   mesmo diff (`9 0` no `--numstat`), então o install não reescreveu nada.
3. **Reexecutar `appEnvEmail.test.ts`: confirmado.** 3/3 sem o `vi.restoreAllMocks()`. Na suíte inteira da
   `app` (1718) ele também passa, sem vazar env para outros arquivos.
4. **Âncora `[seção 3.1](#31-marca)`: confirmado.** O título `### 3.1 Marca` tem o mesmo texto na branch
   (`FORKING.md:199`) e no `main` (`:156`), e é o único com esse texto. Pedi ao GitHub o HTML renderizado do
   `docs/FORKING.md` do `main`: o título sai com `id="user-content-31-marca"`, que é o destino que o GitHub
   usa para `#31-marca`. A branch ainda não está no remoto, mas como o texto do título não mudou, o id é o
   mesmo.

## Ambiente

Não subi app, API, emulador nem browser. O único processo de longa duração foi o emulador que o próprio
`pnpm test` sobe e derruba; conferi 8080, 9199, 9099, 4400, 3000 e 3002 livres antes e depois. O build da `app`
grava em `apps/app/.next`, que o `.gitignore` ignora.

## Lacunas

- O handoff e o review não deixaram lacuna de teste aberta. A dos itens de prosa e manifesto, medidos por grep
  e `--frozen-lockfile` e não por Vitest, continua assim de propósito.
- Fora de escopo, como o plano decidiu: as perguntas 2, 3 e 4 do plano, e o `NEXT_PUBLIC_API_URL` do
  `apps/app/env.ts`, que é de outra tarefa.

## Estado de dev alterado

Nenhum. Nenhuma conta criada, nenhum dado em projeto real.

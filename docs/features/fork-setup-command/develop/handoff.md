# Handoff: preparar o fork com um comando

`pnpm fork:setup` está implementado em `scripts/fork-setup/`, só com módulos do Node. Os resíduos genéricos saíram da
raiz e os testes de `scripts/` entraram no gate. Nada foi commitado. O comando não foi aplicado neste repositório.

## Blueprint → arquivos

| Item do plano | Arquivos |
|---------------|----------|
| §10.2 identidade do core e remotos | `scripts/fork-setup/core.mjs` |
| §10.3 cálculo das mudanças e pendências | `scripts/fork-setup/plan.mjs` |
| §10.5 opções, leitura, confirmação, gravação | `scripts/fork-setup/cli.mjs` |
| §7 testes | `scripts/fork-setup/__tests__/plan.test.mjs` (16), `cli.test.mjs` (9) |
| §10.6 raiz | `package.json` (`fork:setup`, `test:scripts`, `engines`, sem `tsup`, `@clack/prompts`, `commander`), `turbo.json` (`//#test:scripts`), `pnpm-lock.yaml`, `tsup.config.ts` apagado |
| §3.3 idioma nos exemplos | `apps/{api,app,web}/.env.example` |
| §3.5 marcadores novos | `docs/templates/README.template.md` |
| §10.7 documentos | `docs/FORKING.md`, `docs/SETUP.md`, `README.md`, `CLAUDE.md`, `.claude/commands/kickoff.md` |

Sem contrato de SDK, rota, tela, texto de UI, `error.code` ou chave de i18n. Skills de design e `hallmark` não se
aplicam.

## Desvios em relação ao plano

- `coreRemoteNames` no lugar de `findCoreRemote`: o histórico das specs considera todos os remotos que apontam para o
  core, não só o primeiro.
- Antes do `git log --remotes=`, o `cli.mjs` confere com `git for-each-ref` se o remoto tem alguma referência. O plano
  contava com o `git log` devolver vazio; a conferência evita depender disso, porque um resultado errado apagaria specs
  do produto.
- App sem `.env.example` é pulado e listado em "Mantidos". Sem `docs/templates/README.template.md`, o README fica como
  está.
- A gravação segue a ordem da lista (`package.json`, `.firebaserc`, README, `.env`, specs), não a do §3.8. Cada mudança
  é decidida pelo estado do próprio arquivo, então repetir o comando aplica o que faltou.
- A linha dos marcadores e a do GIF aparecem sempre que o README que fica ainda tem `{{...}}`, também na segunda
  execução.
- O `cli.test.mjs` escreve `package.json`, `.firebaserc` e README de fixture em vez de copiar os reais, para não quebrar
  o CI de um fork que já os trocou. Os `.env.example` e o modelo são os reais.

## Atalhos deliberados

- Falha de disco no meio da gravação não é desfeita (decisão do plano). O erro nomeia o arquivo.
- `.firebaserc` é regravado com `JSON.stringify` de 2 espaços. Outra formatação feita à mão se perde.
- A lista de marcadores sai numa linha só (33 no smoke). Quebrar em várias se incomodar.
- Uma cópia sem `.git` dentro de outro repositório leria os remotos do repositório de fora. Tratar se alguém usar o
  comando assim.
- Valor com `$` vai como `\$` no `.env`. O Next lê certo; o `node --env-file` do seed leria a barra, mas o seed não usa
  o nome do produto.
- Clone raso do remoto do core reconhece menos specs como herdadas. Sobra arquivo, não falta.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1520 arquivos, sem erro |
| `pnpm test:scripts` | 93 de 93 (25 do `fork-setup`, 68 do kickoff) |
| `pnpm turbo run lint typecheck test test:emulator` com `JAVA_HOME` no Zulu 21 | 32 de 32 tasks |
| mesma linha com o `java` padrão da máquina (17) | falha no `api#test:emulator`, porque o `firebase-tools` exige JDK 21 |
| `pnpm turbo build --filter=app --filter=web` (sem `.env`) | 12 de 12 tasks |
| `pnpm install --frozen-lockfile` | passou |
| `turbo run ... --dry=json` | a linha do CI inclui `//#test:scripts` |
| `turbo build --filter=api --dry=json` | 0 ocorrências de `test:scripts` |

Paridade de i18n: o diff não toca no pacote.

### Smoke em cópia temporária (já removida)

Clone do worktree com os arquivos alterados copiados por cima:

- `origin` no core: mensagem de recusa e `exit=1`.
- Pergunta interativa via `expect`: Ctrl+D e Enter imprimiram "Nada foi gravado.", `exit=0`, e o `git status` mostrou só
  o `kickoff.json` de teste.
- Resposta `s`, com `--clear-core-specs` e `--firebase-project acme-teste-123`: 12 mudanças (nome, `.firebaserc`,
  README, três `.env`, seis specs idênticas às do core).
- Nome `Joe's "Cash$App"` gravado como `` `Joe's "Cash\$App"` `` nos três `.env`. Medido com `@next/env`: `\$` volta a
  ser `$` com aspas duplas, simples e crase.
- Repetir o mesmo comando imprimiu "Nada a mudar.", `exit=0`.

## A verificar no `/test`

- O painel abre com o nome do produto, nos arranjos `split` e `single`. Repro no §8 do plano (`pnpm install`,
  `pnpm emulators`, `pnpm seed`, `pnpm dev`, login com `user@example.com`), com JDK 21. Não subi nenhum app.
- Um nome com aspas e `$` chega inteiro à tela. Só a leitura do `.env` foi medida.
- O `/{locale}/dashboard` que o README aponta no `single` responde em `localhost:3001`.
- A versão de Node no deploy da Vercel não muda com o `engines` da raiz (suposição do plano, sem instrumento aqui).

## Lacunas de teste

- A pergunta interativa (`s`, `n`, Enter, Ctrl+D) não tem teste automatizado; só o smoke com `expect`.
- Falha de gravação no meio e o `wx` contra um `.env` que aparece depois da lista não têm teste.
- O teste das constantes do core é pulado quando o `origin` não é o core.

## Decisões em aberto e pendências

Nenhum bloqueio e nenhuma pendência de infra. `@auto-it/first-time-contributor` continua no `package.json` como achado
para o backlog. A tarefa 26 do `specs/BACKLOG.md` fica atendida e sai no `/spec --close`, que também cuida do
`CHANGELOG.md`.

## Plano de commits sugerido

`package.json` reúne a limpeza e os dois scripts novos. Separar exigiria `git add -p`, então os três assuntos vão num
commit só, depois dos arquivos de `scripts/`. A ordem abaixo mantém cada commit com os testes passando.

| # | Mensagem | Arquivos |
|---|----------|----------|
| 1 | `docs(api): list the default locale in the env example` | `apps/api/.env.example` |
| 2 | `docs(app): list the default locale in the env example` | `apps/app/.env.example` |
| 3 | `docs(web): list the default locale in the env example` | `apps/web/.env.example` |
| 4 | `docs: add layout markers to the product README template` | `docs/templates/README.template.md` |
| 5 | `feat: compute the fork setup plan from kickoff.json` | `scripts/fork-setup/core.mjs`, `scripts/fork-setup/plan.mjs`, `scripts/fork-setup/__tests__/plan.test.mjs` |
| 6 | `feat: add the fork setup command line` | `scripts/fork-setup/cli.mjs`, `scripts/fork-setup/__tests__/cli.test.mjs` |
| 7 | `chore: expose fork:setup, gate the scripts tests and drop root leftovers` | `package.json`, `pnpm-lock.yaml`, `turbo.json`, `tsup.config.ts` (remoção) |
| 8 | `docs: route the fork guide through fork:setup` | `docs/FORKING.md`, `docs/SETUP.md`, `README.md`, `CLAUDE.md` |
| 9 | `docs(claude): suggest fork:setup in the kickoff command` | `.claude/commands/kickoff.md` |
| 10 | `docs(features): fork-setup-command` | `docs/features/fork-setup-command/` |

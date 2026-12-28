# Handoff: `pnpm run env:doctor`

## Blueprint e arquivos

| Item do plano | Arquivos |
|---------------|----------|
| 4.1, 4.8 workspace e gates | `scripts/env-doctor/package.json`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` (2 linhas), `turbo.json` |
| 4.2 leitura das regras e dos arquivos | `scripts/env-doctor/{loader,shims,codebase,envFiles}.mjs` |
| 4.3 tabela de regras | `scripts/env-doctor/rules.mjs` |
| 4.4 diagnóstico (R0 a R10) | `scripts/env-doctor/diagnose.mjs` |
| 4.5 recursos opcionais (20) | `scripts/env-doctor/features.mjs` |
| 4.6 conexões | `scripts/env-doctor/connection.mjs` |
| 4.7 CLI e saída | `scripts/env-doctor/{cli,report}.mjs` |
| 4.9 documentação | `docs/SETUP.md`, `docs/FORKING.md` (§2, §6, §8, §11), `docs/delivery/02-infra-hardening.md` (2.1), `docs/ARCHITECTURE.md`, `README.md`, `CLAUDE.md` |
| 5 testes | `scripts/env-doctor/__tests__/{envFiles,rules,diagnose,features,connection,cli}.test.mjs` e `examples.mjs` (apoio) |

Nada mudou em `apps/*` ou `packages/*`, nem no `ci.yml`. Não há DTO, action, código de erro, chave de i18n ou tela.

## Desvios do plano

- R9 compara o `hostname`, não o `host`: porta não separa cookie. A contagem dos exemplos em produção continua a
  medida no plano (24 erros, 5 avisos).
- R4 também cobre conta de serviço completa e recusada pelo schema (e-mail inválido em app ou web). Nesse caso o
  texto é de formato, não "falta para completar".
- O CLI ignora um `--` inicial, porque o pnpm o repassa e o comando sairia com 2.
- O CLI ignora `EPIPE` no stdout, para o caso de `| head` fechar o pipe durante as conexões.
- Há um arquivo de apoio aos testes que o plano não listava, `__tests__/examples.mjs`.

## Atalhos deliberados

- Endereço local cobre `localhost`, `127.0.0.1`, `0.0.0.0` e `[::1]`. IP de rede privada passa. Ampliar se um fork
  publicar um desses por engano.
- Mapa de moeda com um par válido e outro inválido não é acusado: só o valor que o repo ignora por inteiro.
- Cada app mostra um problema por variável; o segundo aparece depois que o primeiro é corrigido.
- O teste de conexão pede um token por app, mesmo quando os três usam a mesma conta.
- O Google Analytics conta como ligado com qualquer valor preenchido; o formato sem `G-` sai como erro na lista.

## Skills

- `ponytail` (full): nenhuma dependência nova; `@next/env` vem pelo `next` da api, `parseArgs` e `fetch` do Node.
- `humanizer`: texto da documentação e deste arquivo.
- `/write-tests` não rodou: é o roteiro de Vitest, e o plano pede `node --test`.
- Skills de design: não se aplicam, o diff não tem UI.

## Validação medida

| O quê | Comando | Resultado |
|-------|---------|-----------|
| Testes do workspace | `npm test` em `scripts/env-doctor` (Node 22.13.0) | 41 de 41 |
| Outras versões do Node | a mesma linha em 22.12.0 e 24.21.0 | 41 de 41 nas duas |
| Gates | `pnpm turbo run lint typecheck test` | 31 de 31 tarefas, `env-doctor:test` incluído |
| Lint | `pnpm check` | 1534 arquivos, sem correção pendente |
| Lockfile | `pnpm install --frozen-lockfile --offline` | passa |
| Exemplos em desenvolvimento | CLI com `--api/--app/--web` nos `.env.example` | saída 0, 0 erros, 3 avisos, só "Upload de arquivo" ligado |
| Exemplos em produção | o mesmo com `--production` | saída 1, 24 erros, 5 avisos |
| Exemplos com `--connection` | o mesmo com `--connection` | 5 conexões "pulado", sem credencial a enviar |
| Worktree sem `.env` | `pnpm run env:doctor` com `FIREBASE_ADMIN_CLIENT_EMAIL=fake` no terminal | saída 1, um R0 por app, aviso do terminal só com o nome |
| Opção desconhecida | `pnpm run env:doctor --nope` | saída 2, uma linha de uso |
| Saída cortada | CLI sem opções, com `head -1` | sem stack de `EPIPE` |
| Variável nova sem regra | `DOCTOR_MUTATION_API` em `apps/api/env.ts` e `DOCTOR_MUTATION_WEB` no exemplo da web | teste falha citando as duas; desfeito |
| Cache do turbo | editar o exemplo da web, `packages/auth/keys.ts`, `apps/app/env.ts` e `entity-plan.ts`, um por vez | `cache miss` em cada um, `cache hit` ao desfazer |
| Deploy | `pnpm turbo run build --filter=api --dry=json` | nenhuma menção a `env-doctor` |

`pnpm turbo run test:emulator` não rodou aqui.

## A verificar no `/test`

- `--connection` com chaves falsas contra Stripe, Resend e Google de verdade. Os testes trocam o `fetch`.
  Repro: `.env` de rascunho fora do repo, com emuladores esvaziados, conta de serviço com uma chave RSA gerada na
  hora, `sk_test_fake` e `re_fake`, passado por `--api=`. Esperado: três recusas, saída 1, nenhum valor na saída.
- 🔒 H1 a H3 do plano (respostas de sucesso e chave restrita da Resend): sem credencial real.
- Linha completa do CI com `test:emulator` (JDK 21) e o job `verify` no GitHub Actions.
- Sinais de pronto da spec pelo comando real, com arquivos de rascunho, nunca os `.env` locais da pessoa.

## Lacunas de teste

- O aviso do terminal não tem caso para "as três opções de arquivo suprimem o aviso".
- Recursos sem teste próprio: 2FA, link por e-mail, membros, retorno a inativos, domínio único, Analytics, Sentry e
  Arcjet (só o "desligado" da lista completa).

## Pendências e infra

Nenhuma variável, dependência externa, índice ou permissão nova. Os achados fora do escopo estão na seção 9 do
plano e continuam abertos.

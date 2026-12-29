# Handoff: projetos e variáveis da Vercel por comando

Nada rodou contra uma conta real da Vercel e nenhum token real foi usado. Tudo o que se afirma abaixo sobre a API
vem de `fetch` falso e do OpenAPI público.

## Blueprint e arquivos

| Item do plano | Arquivos |
|---------------|----------|
| Mapa de variáveis (5.1) | `scripts/env-doctor/rules.mjs`, trazido de `origin/feat/environment-doctor` (`c94743da`). `git hash-object` = `00ae249d` nos dois lados. Não está em `origin/main` (`766163d1`) |
| O que só este comando sabe (10.2) | `scripts/vercel-provision/variables.mjs` |
| Leitura, recusas e projetos (6, 8, 10.3) | `scripts/vercel-provision/plan.mjs` |
| Cliente e ordem do `--apply` (3, 4.2, 10.4) | `scripts/vercel-provision/vercel.mjs` |
| Argumentos, saída e códigos (4, 10.5) | `scripts/vercel-provision/cli.mjs` |
| Modelo (10.6) | `scripts/vercel-provision/.env.example`, 55 nomes |
| Workspace, script e turbo (10.1, 10.7) | `scripts/vercel-provision/package.json`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json` |
| Testes (11) | `__tests__/{variables,plan,vercel,cli}.test.mjs`, mais `fixtures.mjs` e `fakeVercel.mjs` |
| Documentação (12) | `docs/FORKING.md` (seção 5 passo 3, seção 6, 14 linhas na seção 8), `docs/PRE-PRODUCTION.md` (item 26), `docs/delivery/cowork-infra-prompt.md`, `docs/ARCHITECTURE.md`, `README.md`, `CLAUDE.md` |

Contrato `@repo/sdk`, rotas, telas, i18n e códigos de erro da API: nada mudou.

## Conferência dos formatos da API

Conferido em <https://openapi.vercel.sh/> em 2026-12-24: os cinco endpoints existem com os caminhos e os status do
plano; `slug` e `upsert` são parâmetros; `gitRepository` pede `type` e `repo`; o corpo de variáveis aceita array com
`type` `sensitive` ou `encrypted`; o 201 exige `failed`, com `code` e `message` garantidos; `nodeVersion` aceita
`22.x`; `link` de GitHub traz `org` e `repo`.

Continua sem confirmação (só conta real): o `error.code` de repositório sem acesso, se `<projeto>.vercel.app`
existe antes do primeiro deploy, se criar o projeto dispara deploy, o efeito do `upsert` sobre variável de
Production e Preview juntas e sobre a troca de Config por Secret, a unidade do limite de 120 por minuto.

## Desvios do plano

1. `plan.mjs` acrescenta `\n` ao texto antes do `parseEnv`. No Node 22.13.0, a última linha sem quebra e com `=`
   no valor gera uma entrada fantasma, com pedaço do valor no nome, e o arquivo era recusado. Medido com
   `parseEnv` direto em 22.12.0 (não acontece) e 22.13.0 (acontece).
2. `cli.mjs` compara `realpathSync(argv[1])` com `import.meta.filename`. Com a comparação crua do plano, chamar o
   script por um caminho com link simbólico saía com 0 sem fazer nada (reproduzido numa cópia em `/var/folders`,
   que no macOS é link para `/private/var`). Há teste. `scripts/kickoff/server.mjs` usa a comparação crua e não
   foi alterado.
3. `NODE_ENV` entrou nos nomes que nunca são enviados. Sem isso, um `NODE_ENV` no arquivo era recusado com a
   instrução de cadastrá-lo em `rules.mjs`.
4. A busca do domínio `.vercel.app` também descarta domínio com `customEnvironmentId`.

## Decisões tomadas sem consulta

Valem as 14 da seção 18 do plano. Nenhuma de produto foi acrescentada. As novas são técnicas:

| Decisão | Regra |
|---------|-------|
| `NODE_ENV` do arquivo é ignorado, não recusado | menor impacto |
| Resposta 2xx do envio sem o array `failed` conta todas as variáveis como não enviadas (`resposta-inesperada`) | menor impacto |
| Nome em `failed` só é impresso se for um dos enviados | menor impacto |

Comportamento que segue o plano e pode surpreender: a recusa de endereço local vale para o arquivo inteiro,
inclusive `VERCEL_PROJECT_PRODUCTION_URL`. Quem copiar um `.env` de desenvolvimento precisa apagar essa linha.

## Atalhos deliberados

- A leitura dos domínios usa a primeira página (20 por padrão). Projeto recém-criado tem um. Paginar se um fork
  acumular mais que isso.
- A conferência de `SESSION_COOKIE_DOMAIN` compara os hosts e não valida se o valor é o domínio pai. URL sem
  esquema (`app.example.com`) não é interpretada, e a regra não dispara.
- Versão do Node: só a maior do `.nvmrc`.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1528 arquivos, sem erro |
| `pnpm turbo run lint typecheck test` | 31 de 31 tarefas. Na primeira rodada completa, `apps/app` teve 222 arquivos e 2004 testes passando |
| `pnpm turbo run test --filter=vercel-provision` e `node --test` em 22.12.0 | 38 testes, 38 passando |
| `pnpm install --frozen-lockfile` | concluiu |
| `gitleaks dir scripts` | `no leaks found` |
| Nome novo em `apps/web/.env.example` | `vercel-provision#test` falha apontando `BRAND_NEW_NAME`, sem vir do cache; arquivo restaurado |
| Cópia do script fora do repo com o modelo vazio | lista as obrigatórias e sai com 1; `--token=abc` sai com 2 sem repetir o argumento |
| `pnpm vercel:provision --name=loja` sem `.env.vercel` | sai com 2 |
| `git check-ignore -v .env.vercel` | `.gitignore:64` |

`pnpm test:emulator` não rodou: nada da `apps/api` mudou. Não há interface, i18n nem smoke em browser.

## A verificar no `/test`

- O ponto de entrada real com `--apply` contra um `fetch` falso carregado por `NODE_OPTIONS="--import <arquivo>"`.
  Os testes chamam `run()` e `provision()` direto.
- Simulação com o modelo preenchido, em `split` e `single`, procurando cada valor na saída.
- O `single` em dois passos (`--only=app`, depois completo).
- Leitura do trecho novo de `docs/FORKING.md` contra o comportamento do comando.

## Pendências de infraestrutura

As oito da seção 15 do plano, agora no item 26 de `docs/PRE-PRODUCTION.md`: token, aplicativo da Vercel no GitHub,
`--apply` em conta sem projetos, segunda rodada com valor trocado, segredos marcados como Secret, variável que
valia para Production e Preview, primeiro deploy da `api` com a chave enviada, URL do `--only=app`.

## Lacunas de teste

- Nenhum teste cobre o tempo esgotado de 30 s (o caminho é o mesmo da falha de rede, que tem teste).
- `originRepo` com um `origin` de verdade não tem teste; `parseGithubRemote` tem.

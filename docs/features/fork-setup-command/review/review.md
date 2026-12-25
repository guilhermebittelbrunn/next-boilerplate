# Revisão: preparar o fork com um comando

Diff revisado: `origin/main...HEAD` em `338b52a8`, com 14 commits e 22 arquivos. Nenhum bloqueante. As correções desta
etapa estão em quatro arquivos de `scripts/fork-setup/`.

## Branch

`feat/fork-setup-command`, criada pelo board a partir de `main` e reutilizada. O nome passa no regex do padrão. A
`origin/main` já está contida na branch.

## Achados

| Severidade | Onde | Problema | Ação |
|------------|------|----------|------|
| 🟡 | `scripts/fork-setup/cli.mjs:82` (`readRemotes`) | Qualquer falha do `git remote -v` virava "nenhum remoto". No core com o `.git/config` quebrado, ou numa pasta de outro dono (`dubious ownership`), a recusa não acontecia e o comando oferecia as cinco mudanças. Reproduzido num clone temporário | corrigido |
| 🟡 | `scripts/fork-setup/core.mjs:8` (`SCP_REMOTE`) | `git@github.com:/dono/repo.git`, com barra depois dos dois pontos, não era reconhecido como o core | corrigido |
| 🟢 | `scripts/fork-setup/cli.mjs:370` | "Pronto: 1 mudanças aplicadas" | corrigido |
| 🟢 | `scripts/fork-setup/core.mjs:7` | Um `origin` que passa por proxy com prefixo no caminho (`http://proxy/git/dono/repo`), com barra dupla ou com `git+ssh://` não é reconhecido como o core. Ainda são precisos um `kickoff.json` e uma confirmação ou `--yes`, e o Git desfaz as mudanças em arquivo versionado | aceito |
| 🟢 | `scripts/fork-setup/cli.mjs:243` (`applyPlan`) | O conteúdo é calculado antes da pergunta. Quem editar README, `package.json` ou `.firebaserc` com a pergunta aberta perde a edição ao responder `s`. Os `.env` não correm esse risco, por causa do `wx` | aceito |
| 🟢 | `scripts/fork-setup/cli.mjs:97` (`isReadmeDirty`) | Numa cópia sem `.git`, um README do core editado é substituído, porque não há como saber da edição | aceito |
| 🟢 | `scripts/fork-setup/plan.mjs:38` (`quoteEnvValue`) | Um nome com barra invertida seguida de `n` (`C:\new`) vira quebra de linha no `.env`. Um nome com os três tipos de aspas perde a crase, que vira aspas simples | aceito, caso improvável |

## Correções aplicadas

- `scripts/fork-setup/cli.mjs`: se o `git` falha e existe `.git` na raiz, o comando sai com 1 e pede para rodar
  `git remote -v`. Uma cópia sem `.git` continua rodando. A mensagem não repete a saída do Git. O texto final virou
  "Pronto. Mudanças aplicadas: N.".
- `scripts/fork-setup/core.mjs`: a forma `host:/dono/repo` entra na comparação. `file://` e caminho local continuam de
  fora.
- `scripts/fork-setup/__tests__/cli.test.mjs`: caso novo com o `.git/config` inválido; texto final atualizado.
- `scripts/fork-setup/__tests__/plan.test.mjs`: a URL nova na lista das que são do core.

A primeira correção muda uma linha da tabela do §3.2 do plano: com `.git` presente e o executável `git` ausente, o comando
agora recusa.

## Raio de impacto

- `package.json`: nenhum arquivo versionado usa `tsup`, `@clack/prompts` ou `commander`, fora a spec e os registros
  históricos. O lockfile aceita `--frozen-lockfile`.
- `engines.node` em `>=22.12.0`: o CI lê o `.nvmrc`, o `.npmrc` não liga `engine-strict` e nenhum app declara `engines`.
- `turbo.json`: a linha do CI inclui `//#test:scripts`; `turbo build --filter=api` não. A task não usa cache.
- `.env.example`: a chave nova já existe em `packages/next-config/keys.ts:27`, e vazio vale como ausente
  (`packages/internationalization/utils.ts:21`).
- Nome do pacote raiz: o `/spec --close` compara com `next-forge` (`.claude/skills/spec-audit/SKILL.md:220`), e o core
  mantém esse nome.
- `docs/templates/README.template.md`: os dois marcadores novos só são preenchidos pelo comando. Quem copia o modelo à
  mão os vê no `grep -n "{{"`.

## Corte de MVP

Os 12 itens da spec têm código correspondente. As URLs locais do `single` batem com `docs/FORKING.md` §5 e com o que os
`env.ts` leem. A web recebe também `NEXT_PUBLIC_API_URL`, que faltava no guia e foi acrescentada lá.

## Segurança

Revisão focada no diff, em modo de orientação. O `git` é chamado por `execFile`, sem shell. O id do Firebase passa por
expressão regular. Os caminhos gravados são fixos e as remoções saem da listagem de `specs/features/`. Nenhuma mensagem
imprime URL de remoto. Os `.env` gerados não têm credencial, e o projeto continua `demo-`. Um `.env` que é symlink, mesmo
pendente, conta como existente (medido).

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1520 arquivos, sem erro |
| `pnpm test:scripts` | 94 de 94 (eram 93) |
| `pnpm turbo run typecheck` | 15 de 15 |
| `pnpm install --frozen-lockfile --lockfile-only --offline` | passou |

Do handoff, sem remedir: a linha completa do CI (32 de 32 tasks) e o build da `app` e da `web` (12 de 12). As correções
não tocam em apps nem pacotes. O diff não mexe em i18n.

## Verificar no `/test`

Tudo num clone temporário, com o `origin` trocado. Nunca neste repositório.

1. O painel abre com o nome do produto no `split`. `pnpm fork:setup --yes --firebase-project acme-teste-123`,
   `pnpm install`, `pnpm emulators`, `pnpm seed`, `pnpm dev`; entrar com a conta comum do seed e olhar a barra lateral e o
   título. Precisa de JDK 21.
2. No `single`, em outro clone com `appLayout.value` igual a `single`: `localhost:3001/pt-br/dashboard` responde o painel,
   e a landing cadastra pela API.
3. O nome `Joe's "Cash$App"` chega inteiro à tela.
4. Pergunta interativa com `expect`: `s` grava; `n`, Enter, Ctrl+C e Ctrl+D não gravam. Conferir o código de saída e o
   `git status --porcelain --ignored`.
5. Um `.env` criado enquanto a pergunta está aberta: abrir a pergunta, gravar `apps/web/.env` em outro terminal e
   responder `s`. O arquivo tem de sair idêntico, com erro que o nomeia e saída 1. Rodar de novo aplica o que faltou.
6. `--clear-core-specs` com as specs reais: renomear o `origin` para `upstream`, editar uma spec do core, criar uma do
   produto e comparar a lista com o que sumiu do disco. Só a lista foi medida aqui (cinco para remover, duas mantidas).
7. Recusa num worktree do core, com e sem `kickoff.json`.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| Pergunta interativa sem teste automatizado | aberta; item 4 acima |
| Falha no meio da gravação e `wx` contra `.env` novo | aberta; dá para testar `applyPlan` direto num diretório temporário |
| Constantes do core puladas quando o `origin` não é o core | fora de escopo; é o que mantém verde o CI do fork |
| Falha do `git` ao ler os remotos | fechada aqui |

## Decisões

| Decisão | Regra | Produto? |
|---------|-------|:--------:|
| Recusar quando os remotos não podem ser lidos e há `.git` | `spec` (recusa no core) | não |
| Não reconhecer proxy com prefixo no caminho | `least_impact` | não |
| Não reler os arquivos entre a pergunta e a gravação | `least_impact` | não |

A versão de Node usada na Vercel continua sem medição. Nenhum app declara `engines`, e a conferência só é possível no
primeiro deploy.

## Commits realizados

| # | Mensagem | Arquivos | Commit |
|---|----------|----------|--------|
| 1 | `fix: refuse fork setup when the core cannot be ruled out` | os quatro de `scripts/fork-setup/` | `3ad99d31` |
| 2 | `docs(features): fork-setup-command` | `review/review.md`, `STATE.md` | este commit |

Os dois commits foram enviados para `origin/feat/fork-setup-command`.

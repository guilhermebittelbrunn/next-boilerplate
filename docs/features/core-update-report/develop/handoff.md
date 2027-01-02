# Handoff: relatório de atualização do core para o fork

O `pnpm core:status` está implementado conforme o `analyze/plan.md`, incluindo o `CLAUDE.md`.

## Blueprint → arquivos

| Item do plano | Arquivo |
|---------------|---------|
| §6, script sem dependência (362 linhas; o plano estimava 250) | `scripts/core-status.mjs` (novo) |
| §9, 17 casos com `node:test` | `scripts/__tests__/core-status.test.mjs` (novo) |
| §5, scripts `core:status` e `core:status:test` | `package.json` |
| §5, passo no job `verify` | `.github/workflows/ci.yml` |
| §8, roteiro de atualização | `docs/FORKING.md` |
| §5, tabela de jobs e item "O comando é o mesmo dos dois lados" | `docs/SETUP.md` |
| §5, árvore `scripts/`, bloco "Verificar" e a nota sobre o `verify` | `README.md` |
| §5, "Comandos essenciais" | `CLAUDE.md` |

Não há contrato do SDK, código de erro, chave de i18n nem tela.

## Desvios do plano

1. **Arquivo renomeado em conflito aparecia também como "sem conflito".** O git informa o conflito por um
   nome só, e a lista dos dois lados usa `--no-renames`, então o nome antigo entrava nela. O script agora lê
   os renomes (`git diff --diff-filter=R -M`) e tira o nome antigo quando o novo está em conflito. Instrumento:
   com essa linha desligada numa cópia do script, o teste "predicts the same conflicts as the real merge" falha
   (16 passam, 1 falha).
2. **Guia, fork sem o comando:** `git fetch --no-tags upstream` no lugar de `git fetch upstream`. O `fetch`
   simples segue as tags e criaria as do core em `refs/tags/` do fork. No smoke, `git tag -l` ficou em 0
   depois da sequência do guia.
3. **`README.md`:** a nota que dizia que o `verify` roda "exatamente" a linha do turbo agora cita também o
   `pnpm core:status:test`.
4. `parseChangelog` virou duas funções (`splitSections` e `parseChangelog`) porque o Biome reprovou a
   complexidade.

## Decisões novas

| # | Decisão | Regra | Produto |
|---|---------|-------|---------|
| V1 | Filtrar o nome antigo de renome em conflito (desvio 1) | spec (o que junta sozinho aparece à parte) | não |
| V2 | `--no-tags` no comando do guia (desvio 2) | spec (as tags do fork não interferem) | não |
| V3 | Editar o `CLAUDE.md` (comando e frase do CI), como o plano pede | spec | não |
| V4 | Atualizar a nota do `README.md` (desvio 3) | repo_pattern | não |

## Atalhos deliberados

- Opção desconhecida sai com 1 e mostra o erro cru do `parseArgs`, com stack trace. Vale tratar se alguém além
  de quem mantém fork passar a usar o comando.
- "Versão do core" é a que tem tag ou seção no changelog. Se o core um dia publicar uma 5.2.3, o fork anterior
  à 1.0.0 passa a ser confundido com ela.
- O teste usa um `git` falso em `sh` e `/dev/null`, então não roda no Windows. O CI é Linux.
- O filtro do desvio 1 depende de o git reconhecer o renome. Se não reconhecer, o nome antigo e o novo
  aparecem como arquivos separados.

## Skills

`ponytail` (full): só módulos do Node, sem dependência nova e sem exportar nada. `humanizer` neste arquivo. As
skills de design não rodaram porque o diff não tem UI.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm core:status:test` | 17 testes, 17 passam, cerca de 8 s |
| `pnpm check` | 1518 arquivos, nenhum erro |
| `pnpm core:status --exit-code` neste worktree (só há `origin`) | mensagem de "sem remoto", código 1 |

Não rodei `typecheck` nem paridade de i18n: nenhum workspace TypeScript mudou.

### Smoke em clone descartável (já apagado)

Core clonado deste repositório, com `v1.0.0` em `cd94753` e uma `v1.1.0` cortada; fork em `cd94753` com o
`README.md` trocado.

- Comando do fork sem o script (`git show upstream/main:scripts/core-status.mjs`): relatório com 1.0.0, 1.1.0,
  um conflito previsto (`README.md`) e código 0; com `--exit-code`, 2.
- `git merge core/v1.1.0` em seguida: o único arquivo em conflito foi `README.md`.
- Depois de `git merge --squash -X theirs`: "Sem versão nova" com o aviso de squash. Depois de
  `git merge -s ours core/v1.1.0`: a árvore de `HEAD` não mudou e o aviso sumiu.
- No próprio core: mensagem de "sem remoto", código 1.

Depois do smoke, este worktree continuava sem tags e sem nada no índice (`git tag`, `git status --short`).

## A verificar no `/test`

- Fork duas versões atrás com o histórico real (`v1.1.0` e `v1.2.0` cortadas). O smoke só teve uma versão
  nova; o caso de duas está coberto nos repositórios pequenos do teste.
- `pnpm core:status` e `pnpm core:status --exit-code` num fork que já tem o script no `package.json`. No smoke
  o fork era anterior ao comando.
- Fork anterior à 1.0.0 com o `CHANGELOG.md` real, e os passos de "Fork anterior à 1.0.0" do guia.
- Comandos do guia palavra por palavra, incluindo o caminho `/tmp/core-status.mjs` (o smoke usou um diretório
  próprio).
- O passo novo no GitHub Actions: só dá para medir numa PR.

## Lacunas de teste conhecidas

Sem execução: "Squash and merge" feito pelo GitHub, busca por HTTPS num core privado, Windows, mais de um
merge-base, o conflito sem arquivo apontado e um git anterior à 2.38 de verdade (o teste usa um falso).

## Pendências

- **Infra:** publicar a tag `v1.0.0` em `cd94753` (decisão E23 do `specs/reference/AUDIT.md`). Sem ela o
  comando responde "nenhuma versão publicada" em todo fork.

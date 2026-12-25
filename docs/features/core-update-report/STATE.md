---
slug: core-update-report
title: Relatório de atualização do core para o fork
task: -
spec: core-update-report
branch: feat/core-update-report
epic: -
updated: 2026-12-24 15:39
---

# Pipeline: Relatório de atualização do core para o fork

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 15:13 | analyze/plan.md | `pnpm core:status` num script sem dependência: busca as tags do core em `refs/core/v*`, prevê conflito com `git merge-tree` (git 2.38+), lê o changelog da última tag e sai com 2 em `--exit-code` quando há versão nova; guia começa pelo comando e exige merge commit; teste `node --test` com passo próprio no `verify` |
| develop | done    | 2026-12-24 15:22 | develop/handoff.md | `scripts/core-status.mjs` com 17 testes `node --test`, passo no `verify` e guia atualizado; `CLAUDE.md` cita o comando |
| review  | done    | 2026-12-24 15:26 | review/review.md | partida não confia mais num `version` do produto que coincide com uma versão do core; `--no-prune-tags` no `fetch`; nenhum bloqueante aberto, correções a medir no `/test` |
| test    | done    | 2026-12-24 15:36 | test/report.md  | 25 testes `node --test` (8 novos) e `pnpm test` verdes; exercício em clones confirmou os itens da revisão; um achado baixo corrigido no guia e outro aberto (subpasta); passo no GitHub Actions só a PR mede |
| observe | done    | 2026-12-24 15:39 | observacao.md   | comando na raiz do fork mostra versão de partida, entregas, passos e conflitos previstos, sem alterar o fork; pendências: publicar a 1.0.0 no core e medir o passo de CI na PR |

## Notas

- Plano feito dentro de um ciclo do board, sem perguntas. As 16 decisões estão no `analyze/plan.md`, §11; as de
  produto são D1, D2, D8, D10 e D11.
- As medições usaram clones descartáveis fora do repositório, já apagados. Nenhuma tag foi criada aqui.
- O comando só serve aos forks depois que a tag `v1.0.0` for publicada, passo manual de quem mantém o core.
- Não há tela nesta tarefa: o `/test` não sobe app nem browser.

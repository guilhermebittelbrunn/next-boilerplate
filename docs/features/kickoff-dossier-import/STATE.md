---
slug: kickoff-dossier-import
title: O /kickoff reconhece um dossiê de validação pronto e escreve as specs a partir dele
task: -
spec: kickoff-dossier-import
branch: -
epic: -
updated: 2026-12-17 00:42
---

# Pipeline: o /kickoff reconhece um dossiê de validação

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-17 00:15 | analyze/plan.md | Só ferramental e docs: Passo 0 detecta o dossiê e oferece versionar `founder/`; Passo 1 não pergunta o que o dossiê cobre; Passo 2.0 pula skill `founder-*` com saída existente; Passo 4 cita o dossiê e não duplica spec; seção nova no `estrategista-produto`, nota na `market-research`, §0 do `FORKING.md`; 7 decisões tomadas sem perguntar. |
| develop | done    | 2026-12-17 00:19 | develop/handoff.md | Passo 0.4/0.5, tabela do Passo 1, tabela skill → saída no Passo 2.0 e colisão de specs no Passo 4 em `kickoff.md`; seção 2.1 no `estrategista-produto`; nota na `market-research`; comentário do `.gitignore`; subseção "Duas entradas" no `FORKING.md` §0. `pnpm check` limpo; comportamento fica para o `/test`. |
| review  | done    | 2026-12-17 00:40 | review/review.md | Sete correções na instrução, mais duas na rodada 2 (Passo 0.4 lista com `find`, que não respeita o `.gitignore`; Passo 0.5 apaga o parágrafo de comentário inteiro): Passo 0.5 localiza o bloco do `.gitignore` pelo conteúdo e confere com `git check-ignore -v`; regra 5 do agente aceita atualizar spec pedida pelo `/kickoff`; números do negócio fora do `BACKLOG.md` e das notas de pesquisa. `pnpm check` limpo; commits dependem da `kickoff-market-fields` primeiro (patches por feature no scratchpad). |
| test    | done    | 2026-12-17 00:28 | test/report.md  | Execução guiada em fork simulado, sem browser (diff só de instrução). Rodada 2 fechou os dois achados: `find` acha `founder/` ignorado e o Passo 0.5 remove comentário + `/founder/`, preservando `brag-output*/`. 9 ✅, 0 ❌, 3 🔒 (specs geradas pelo agente). |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Depende da `kickoff-market-fields`, implementada no working tree e com `/test` bloqueado por um defeito de foco em `scripts/kickoff/public/app.js`. Este plano não toca em `scripts/kickoff/`; `kickoff.md` e `FORKING.md` têm diff das duas features, e o `/review` precisa separar os commits.
- Rodada do `/cycle`: decisões em "Perguntas em aberto" do plano, com a alternativa descartada.
- Nenhum pré-requisito de infra e nenhuma dependência nova.

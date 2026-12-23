---
slug: ai-provider-toolkit
title: Base opcional para recursos de IA generativa
task: -
spec: ai-provider-toolkit
branch: feat/ai-provider-toolkit
epic: -
updated: 2026-12-23 07:32
---

# Pipeline — Base opcional para recursos de IA generativa

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 07:32 | analyze/plan.md | Rota `/ai/generations` em SSE por `fetch` nativo no formato Chat Completions, débito confirmado no primeiro texto, teto diário em `aiUsage`, `requestStream` no SDK, exemplo no `playground`; 9 commits |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada dentro de um ciclo do board: 15 decisões tomadas sem pergunta, na seção 11 do plano.
- A spec estava `proposed` no arquivo e foi aprovada pelo dono no board.
- O `vercel.json` não muda neste corte. O cancelamento na Vercel fica como teste em preview, em `docs/PRE-PRODUCTION.md`.

---
slug: declared-data-retention
title: Prazos de retenção que valem de verdade
task: "-"
spec: declared-data-retention
branch: feat/declared-data-retention
epic: "-"
updated: 2026-12-24 05:38
---

# Pipeline: prazos de retenção que valem de verdade

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 05:16 | analyze/plan.md | Quatro políticas com `ttl: true` em `firestore.indexes.json`; cópia gerada sem `ttl` para projeto sem faturamento; regras publicadas antes dos índices; teste que varre os repositórios e confere os prazos da ROPA |
| develop | done    | 2026-12-24 05:38 | develop/handoff.md | Quatro políticas declaradas, comando para plano gratuito, teste de retenção (11 casos) e roteiros com regras antes dos índices; suíte da `api` com 2847 testes aprovados |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

Próximo passo: `/review declared-data-retention`.

## Notas

- Ninguém mediu se o plano gratuito recusa a TTL: exige publicar em projeto real, o que a política do ciclo proíbe. O
  formato funciona com as duas respostas. A medição e a publicação no projeto real são pendências de infra da pessoa.
- A documentação oficial não foi lida nesta etapa, porque as ferramentas de web foram negadas. O plano separa o que foi
  medido, lido e não verificado (§4).
- O fechamento da spec precisa levar para o `CHANGELOG.md` o aviso de exclusão em massa; o texto está no plano.

---
slug: signup-access-mode
title: Decidir quem pode criar conta
task: -
spec: signup-access-mode
branch: feat/signup-access-mode
epic: -
updated: 2027-01-01 23:14
---

# Pipeline: decidir quem pode criar conta

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 23:14 | analyze/plan.md | Variável `SIGNUP_ACCESS_MODE` na API (aberto, convite, fechado); uma regra usada pelo cadastro e pela criação automática de perfil; recusa social apaga só a conta recém-criada; `/sign-up` da app e da web lê o modo no servidor |
| develop | pending | -                | -               | - |
| review  | pending | -                | -               | - |
| test    | pending | -                | -               | - |
| observe | pending | -                | -               | - (opcional) |

## Notas

- Rodada dentro de um ciclo do board: as 19 decisões da §13 do plano já vêm aplicadas, e 10 delas são de produto ou visíveis.
- Pendências de infraestrutura na §12 do plano.

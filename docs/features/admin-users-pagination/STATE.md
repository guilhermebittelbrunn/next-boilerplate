---
slug: admin-users-pagination
title: Lista de usuários do admin que aguenta crescer
task: -
spec: admin-users-pagination
branch: feat/admin-users-pagination
epic: -
updated: 2027-01-01 22:11
---

# Pipeline: Lista de usuários do admin que aguenta crescer

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 21:34 | analyze/plan.md | `GET /users` em páginas com `type` e `email` exato; um `getUsers` por página; `UserPicker` novo no topo, na auditoria e nas feature flags; dois índices novos em `user`; nenhum código de erro, dependência ou env nova |
| develop | done    | 2027-01-01 22:02 | develop/handoff.md | páginas na API e no app, `UserPicker` nos três pontos, dois índices; check, typecheck, i18n e `test:changed` verdes; nada executado em browser |
| review  | done    | 2027-01-01 22:11 | review/review.md | sem bloqueante; `aria-checked` no seletor e ordem de publicação dos índices corrigidos; check, typecheck e i18n verdes; 12 itens para o `/test` medir |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito dentro de um ciclo do board, sem ninguém no teclado. As 14 decisões (D1 a D14) estão na seção 13 do
  `analyze/plan.md`.
- Pendência de infraestrutura: publicar os dois índices de `user` antes do deploy.

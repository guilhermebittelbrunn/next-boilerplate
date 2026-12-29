---
slug: admin-user-overview
title: Ficha do usuário no painel do admin
task: -
spec: admin-user-overview
branch: feat/admin-user-overview
epic: -
updated: 2026-12-29 05:49
---

# Pipeline: ficha do usuário no painel do admin

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-29 05:49 | analyze/plan.md | Rota nova `GET /users/:id/overview` só para admin, com cobrança e equipe em `null` quando não se aplicam; tela `/admin/users/[id]` com ações da listagem extraídas; 10 eventos em requisição separada; trilha aceita `?userId=` |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Análise sem ninguém para responder: 15 decisões estão em "Decisões tomadas sem você" no plano, 9 delas de produto.
- Sem pendência de infra. O endereço do cliente na Stripe não foi conferido numa conta real.

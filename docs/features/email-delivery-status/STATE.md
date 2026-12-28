---
slug: email-delivery-status
title: Saber quando o e-mail não chegou
task: -
spec: email-delivery-status
branch: feat/email-delivery-status
epic: -
updated: 2026-12-28 20:01
---

# Pipeline — Saber quando o e-mail não chegou

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-28 20:01 | analyze/plan.md | `POST /webhooks/email` assinado grava a situação por hash do endereço; aviso no painel, selo em convites e usuários, lembrete pula; opcional por `RESEND_WEBHOOK_SECRET` |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- A spec foi aprovada no board em 2026-12-24 e passou de `proposed` direto para `in-progress`.
- A `main` de 2026-12-28 entrou na branch antes do plano, sem conflito (merge `0d2debe7`).
- A documentação do Resend não pôde ser consultada nesta etapa. Os pontos a conferir estão na seção 21 do plano.

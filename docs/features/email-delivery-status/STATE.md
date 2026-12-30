---
slug: email-delivery-status
title: Saber quando o e-mail não chegou
task: -
spec: email-delivery-status
branch: feat/email-delivery-status
epic: -
updated: 2026-12-30 20:37
---

# Pipeline — Saber quando o e-mail não chegou

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-28 20:01 | analyze/plan.md | `POST /webhooks/email` assinado grava a situação por hash do endereço; aviso no painel, selo em convites e usuários, lembrete pula; opcional por `RESEND_WEBHOOK_SECRET` |
| develop | done    | 2026-12-28 21:06 | develop/handoff.md | oito itens implementados com testes; nada renderizado nem testado contra o Resend |
| review  | done    | 2026-12-28 21:45 | review/review.md | sem bloqueante; exclusão de conta não confirmada passou a apagar a marca; ROPA e subprocessadores completados |
| test    | done    | 2026-12-30 20:34 | test/report.md | 20 critérios passam, 0 falham, 1 depende do Resend; nenhum defeito |
| observe | done    | 2026-12-30 20:37 | observacao.md | aviso de devolução no painel e nas listas; lembrete pula endereço marcado; faltam infra e teste com o Resend real |

## Notas

- A spec foi aprovada no board em 2026-12-24 e passou de `proposed` direto para `in-progress`.
- A `main` de 2026-12-28 entrou na branch antes do plano, sem conflito (merge `0d2debe7`).
- A documentação do Resend não pôde ser consultada nesta etapa. Os pontos a conferir estão na seção 21 do plano.
- No develop a documentação pública do Resend respondeu: o formato dos eventos confere com o plano (detalhe no handoff).

---
slug: security-alert-emails
title: Avisos de segurança da conta por e-mail
task: "-"
spec: security-alert-emails
branch: feat/security-alert-emails
epic: "-"
updated: 2026-12-23 15:07
---

# Pipeline: Avisos de segurança da conta por e-mail

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 14:17 | analyze/plan.md | Um template com variações, envio em 8 rotas depois da resposta e verificação de dispositivo novo por sessão |
| develop | done    | 2026-12-23 14:28 | develop/handoff.md | Template com variações, avisos em 8 rotas e verificação de dispositivo novo; gates verdes, sem smoke com app de pé |
| review  | done    | 2026-12-23 14:36 | review/review.md | Nada bloqueante; dois defeitos do aviso de dispositivo novo corrigidos, com teste pendente |
| test    | blocked | 2026-12-23 15:07 | test/report.md | Fluxos passam; título do e-mail estoura 375 px quando o nome é o próprio endereço |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Análise feita dentro de um ciclo do board, sem perguntas. As 14 decisões estão na §9 do plano, com a regra usada.

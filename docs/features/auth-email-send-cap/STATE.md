---
slug: auth-email-send-cap
title: Teto de e-mails de acesso por conta
task: -
spec: auth-email-send-cap
branch: feat/auth-email-send-cap
epic: -
updated: 2026-12-29 08:51
---

# Pipeline: teto de e-mails de acesso por conta

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-29 07:19 | analyze/plan.md | Contador por conta e tipo em `authEmailSend/<uid>_<tipo>` (60 s, 5/h, 20/24 h), reservado em transação antes de gerar o link; rotas públicas contam no `after()` e respondem igual; reenvio responde `429 AUTH_EMAIL_VERIFICATION_SEND_LIMIT` com `Retry-After`; remoção nos dois caminhos de exclusão; sem SDK, índice nem env |
| develop | done    | 2026-12-29 07:35 | develop/handoff.md | Teto por conta e tipo nos três links, `429 AUTH_EMAIL_VERIFICATION_SEND_LIMIT` no reenvio e remoção na exclusão; 3511 testes da api e 9 de emulador passando; fluxo HTTP a verificar no `/test` |
| review  | done    | 2026-12-29 07:39 | review/review.md | Sem bloqueante; corrigidos um comentário e dois trechos de documentação; teto diário de 20 dos links sem teste e fluxo HTTP a medir no `/test` |
| test    | done    | 2026-12-29 08:51 | test/report.md | Aprovado: fluxo HTTP medido com emuladores, `pnpm test` 20/20 (api 3522, emulador 587), 11 testes novos; `Retry-After` chega a 61 s em pedidos simultâneos (P3) |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma do board, dentro de um ciclo: as decisões tomadas sem perguntar estão na seção 12 do plano.
- As ferramentas de web estavam sem permissão no `/analyze`. Validade dos links, efeito de um pedido novo sobre os anteriores e cota do Firebase para o Admin SDK seguem não confirmados (seção 4 do plano).

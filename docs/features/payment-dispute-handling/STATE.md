---
slug: payment-dispute-handling
title: Reagir quando o cliente contesta a cobrança no cartão
task: -
spec: payment-dispute-handling
branch: feat/payment-dispute-handling
epic: -
updated: 2027-01-02 00:17
---

# Pipeline — Reagir quando o cliente contesta a cobrança no cartão

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 23:08 | analyze/plan.md | Estado `disputed` que mantém o acesso; `purchaseDispute` por pagamento, decidido por status e relógio; três eventos `charge.dispute.*`; aviso a cada admin com prazo e link; `requireOwnAccountApi` nas rotas de notificação e sino no painel admin; 19 decisões registradas |
| develop | done    | 2027-01-02 00:11 | develop/handoff.md | Slice completo; retrabalho: gatilho do seletor de ambiente passa a encolher (`min-w-0 shrink`); typecheck, check e test:changed passaram |
| review  | done    | 2027-01-02 00:17 | review/review.md | 2ª revisão: nenhum bloqueante; a correção do seletor se sustenta no código e falta medir; uma frase em `PRE-PRODUCTION.md`; sem migração de dados; check, typecheck e paridade de i18n passaram; 7 itens para o `/test` |
| test    | blocked | 2027-01-01 23:59 | test/report.md | Testes, typecheck e check passaram; 20 critérios ✅, 2 🔒 e 1 ❌: em telas de até 390 px o sino cobre o seletor de ambiente na barra do admin. Defeito corrigido no código, aguardando nova medição |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada pelo board, sem ninguém para responder: as 19 decisões estão em "Perguntas em aberto" do plano, com a regra usada.
- O formato do link do Dashboard, o evento da escalada de consulta para disputa e o efeito de `prevented` dependem da Stripe real (§8 e §9 do plano).

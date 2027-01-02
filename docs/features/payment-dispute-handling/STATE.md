---
slug: payment-dispute-handling
title: Reagir quando o cliente contesta a cobrança no cartão
task: -
spec: payment-dispute-handling
branch: feat/payment-dispute-handling
epic: -
updated: 2027-01-02 01:31
---

# Pipeline — Reagir quando o cliente contesta a cobrança no cartão

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 23:08 | analyze/plan.md | Estado `disputed` que mantém o acesso; `purchaseDispute` por pagamento, decidido por status e relógio; três eventos `charge.dispute.*`; aviso a cada admin com prazo e link; `requireOwnAccountApi` nas rotas de notificação e sino no painel admin; 19 decisões registradas |
| develop | done    | 2027-01-02 00:52 | develop/handoff.md | 2º retrabalho: no painel admin o seletor de ambiente encolhe a partir de `md`; estouro do painel comum vem de antes da branch e virou sugestão; typecheck, check e teste do navbar passaram; 768 px a medir no `/test` |
| review  | done    | 2027-01-02 00:57 | review/review.md | 3ª revisão: nenhum bloqueante; a correção de 768 px se sustenta no código e falta medir; merge da `main` sem conflito com a feature; uma frase no `ROPA.md` e um comentário corrigidos; check, typecheck e paridade de i18n passaram; 7 itens para o `/test` |
| test    | done    | 2027-01-02 01:35 | test/report.md | 3ª rodada: sino e seletor no painel admin com 8 px de folga em 768 px (medido em 320 a 1280 px, 3 idiomas, claro e escuro); estouro do painel comum é anterior à branch; 23 critérios ✅, 0 ❌, 1 🔒; testes, typecheck e check passaram |
| observe | done    | 2027-01-02 01:31 | observacao.md   | Contestação vira "Em contestação" com acesso mantido; perdida tira acesso e créditos, ganha volta a "Paga"; sino do admin com valor, prazo e link; pendência na Stripe (3 eventos) e ordem de publicação |

## Notas
- Rodada pelo board, sem ninguém para responder: as 19 decisões estão em "Perguntas em aberto" do plano, com a regra usada.
- O formato do link do Dashboard, o evento da escalada de consulta para disputa e o efeito de `prevented` dependem da Stripe real (§8 e §9 do plano).

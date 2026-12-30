---
slug: environment-mismatch-guard
title: Impedir que o preview use a produção, e vice-versa
task: -
spec: environment-mismatch-guard
branch: feat/environment-mismatch-guard
epic: -
updated: 2026-12-30 02:59
---

# Pipeline — Impedir que o preview use a produção, e vice-versa

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-30 00:40 | analyze/plan.md | Preview e desenvolvimento da Vercel não sobem com chave real nem com o projeto Firebase de produção; produção com chave de teste sobe sem vender (`isSellingEnabled` nova, `isBillingEnabled` intacta) e ignora evento de teste com 200; duas variáveis opcionais; sem SDK, tela, i18n ou Firestore |
| develop | done    | 2026-12-30 02:05 | develop/handoff.md | Conferência na subida, `isSellingEnabled` nas sete rotas de venda, webhook ignora evento de teste, duas variáveis e docs; 35/35 tarefas verdes; `next dev` recusado encerra em vez de responder 500, a remedir no `/test` |
| review  | done    | 2026-12-30 02:18 | review/review.md | Sem bloqueante; mensagens da subida deixam de afirmar que o pago está fechado quando não está; quatro trechos de docs corrigidos; saída do `next dev` confirmada no código do Next; 9 itens para o `/test` |
| test    | done    | 2026-12-30 02:55 | test/report.md | Aprovado: 9 itens do review confirmados no app rodando, 36/36 tarefas verdes (`api` 3544 testes), 6 casos novos; `test:emulator` não rodou (porta 8080 alheia); deploy real na Vercel segue sem medir |
| observe | done    | 2026-12-30 02:59 | observacao.md   | Preview e desenvolvimento com chave real não sobem; produção com chave de teste para de vender e ignora evento de teste; quem já assinava mantém o acesso; aviso para trocar a chave do Preview antes de atualizar |

## Notas

- A base já foi trazida (`5ff30869`). As linhas citadas no plano, de `8b8b0616`, continuam valendo.
- Plano feito sem perguntas, dentro de um ciclo. As 16 decisões estão no §11; D2, D3 e D9 são de produto.
- O isolamento das variáveis em `apps/api/vitest.config.mts` (§7.1) é obrigatório: sem ele, o build da Vercel de um fork
  com chave de teste em produção falha nos testes.
- As pendências de infra (§13) são do fork e não bloqueiam as próximas etapas.

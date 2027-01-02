---
slug: admin-plan-prices
title: Editar o preço dos planos pelo admin
task: -
spec: admin-plan-prices
branch: feat/admin-plan-prices
epic: -
updated: 2027-01-01 15:52
---

# Pipeline: editar o preço dos planos pelo admin

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 14:52 | analyze/plan.md | Tela `/admin/prices` com `GET` e `PUT /payments/plan-prices`: cria o preço novo, audita com os dois valores e arquiva o antigo por último; troca interrompida pode ser concluída pela lista |
| develop | done    | 2027-01-01 15:21 | develop/handoff.md | Rotas, tela `/admin/prices`, auditoria, i18n e docs no working tree; testes e typecheck passam, nada visto em browser nem contra a Stripe |
| review  | done    | 2027-01-01 15:28 | review/review.md | Sem bloqueante; corrigidos o diálogo que escondia a troca incompleta e o 409 indevido quando o mesmo valor já tinha vencido; nove itens para medir no `/test` |
| test    | done    | 2027-01-01 15:50 | test/report.md | Troca de preço conferida nos emuladores com Stripe falsa; sem bloqueante, três defeitos pequenos de interface; Stripe real não verificada |
| observe | done    | 2027-01-01 15:52 | observacao.md | Troca de preço pela tela Preços do admin, com valores antigo e novo na auditoria; chave da Stripe com três permissões e medição em conta de teste pendentes |

## Notas
- Rodada autônoma, sem perguntas: as 16 decisões estão na seção 13 do plano.
- O plano inclui três correções fora do texto da spec, todas ligadas à troca de preço: nome do plano de quem já assina, lista de planos velha no checkout e casas decimais de COP, ISK e UGX.
- Nada foi medido contra uma conta Stripe. O que depende disso está na seção 12 do plano.

---
slug: admin-plan-prices
title: Editar o preço dos planos pelo admin
task: -
spec: admin-plan-prices
branch: feat/admin-plan-prices
epic: -
updated: 2027-01-01 14:52
---

# Pipeline: editar o preço dos planos pelo admin

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 14:52 | analyze/plan.md | Tela `/admin/prices` com `GET` e `PUT /payments/plan-prices`: cria o preço novo, audita com os dois valores e arquiva o antigo por último; troca interrompida pode ser concluída pela lista |
| develop | pending | -                | -               | - |
| review  | pending | -                | -               | - |
| test    | pending | -                | -               | - |
| observe | pending | -                | -               | - (opcional) |

## Notas
- Rodada autônoma, sem perguntas: as 16 decisões estão na seção 13 do plano.
- O plano inclui três correções fora do texto da spec, todas ligadas à troca de preço: nome do plano de quem já assina, lista de planos velha no checkout e casas decimais de COP, ISK e UGX.
- Nada foi medido contra uma conta Stripe. O que depende disso está na seção 12 do plano.

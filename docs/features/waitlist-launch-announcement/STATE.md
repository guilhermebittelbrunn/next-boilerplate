---
slug: waitlist-launch-announcement
title: Avisar a lista de espera que o produto abriu
task: -
spec: waitlist-launch-announcement
branch: feat/waitlist-launch-announcement
epic: -
updated: 2027-01-01 22:20
---

# Pipeline — Avisar a lista de espera que o produto abriu

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 21:34 | analyze/plan.md | Aviso enviado em lotes de 50 com estado no próprio inscrito, sem repetir ninguém; cron próprio às 14h UTC; envio, andamento e remoção na seção da home do admin |
| develop | done    | 2027-01-01 22:04 | develop/handoff.md | Contrato, API, template, painel, i18n e docs implementados; gates verdes; tela ainda não vista na aplicação |
| review  | done    | 2027-01-01 22:20 | review/review.md | Sem bloqueante; corrigida a repetição de transação que deixava inscrito preso em `sending`; 15 itens para medir no `/test` |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Decisões tomadas sem perguntar: 19, em "Perguntas em aberto" do plano, com a regra usada e a alternativa descartada.
- A documentação da Resend não foi lida (acesso negado). O desenho não depende dela; ver 1.2 do plano.
- O `iframe` com `srcDoc` sob `frame-src 'none'` renderizou num arquivo local com a mesma política; falta repetir na aplicação.

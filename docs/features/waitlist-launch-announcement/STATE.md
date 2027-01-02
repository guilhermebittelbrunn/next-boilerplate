---
slug: waitlist-launch-announcement
title: Avisar a lista de espera que o produto abriu
task: -
spec: waitlist-launch-announcement
branch: feat/waitlist-launch-announcement
epic: -
updated: 2027-01-01 23:01
---

# Pipeline — Avisar a lista de espera que o produto abriu

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 21:34 | analyze/plan.md | Aviso enviado em lotes de 50 com estado no próprio inscrito, sem repetir ninguém; cron próprio às 14h UTC; envio, andamento e remoção na seção da home do admin |
| develop | done    | 2027-01-01 22:04 | develop/handoff.md | Contrato, API, template, painel, i18n e docs implementados; gates verdes; tela ainda não vista na aplicação |
| review  | done    | 2027-01-01 22:20 | review/review.md | Sem bloqueante; corrigida a repetição de transação que deixava inscrito preso em `sending`; 15 itens para medir no `/test` |
| test    | done    | 2027-01-01 22:58 | test/report.md | Aprovado sem P0/P1; 14 dos 15 itens confirmados e o audit feito (18/20); um P2 de foco depois de enviar e de apagar |
| observe | done    | 2027-01-01 23:01 | observacao.md | Observação para o card: envio em lotes de 50 por dia, teste e confirmação no painel, remoção da lista com confirmação; pendências de configuração na Vercel e foco do teclado |

## Notas

- Decisões tomadas sem perguntar: 19, em "Perguntas em aberto" do plano, com a regra usada e a alternativa descartada.
- A documentação da Resend não foi lida (acesso negado). O desenho não depende dela; ver 1.2 do plano.
- O `iframe` com `srcDoc` renderizou na aplicação em build de produção, sem violação de CSP. A política do ambiente de teste libera só a origem do emulador em `frame-src`; o caso `'none'` segue medido apenas em arquivo local.

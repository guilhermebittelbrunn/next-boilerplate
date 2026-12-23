---
slug: background-job-queue
title: Tarefas em segundo plano com nova tentativa
task: -
spec: background-job-queue
branch: feat/background-job-queue
epic: -
updated: 2026-12-23 10:24
---

# Pipeline — Tarefas em segundo plano com nova tentativa

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 09:23 | analyze/plan.md | Fila no Firestore com reserva transacional, 5 tentativas e cron `GET /cron/jobs`; lista de espera e boas-vindas passam por ela; tela `/admin/jobs` lista os falhos e repete com auditoria |
| develop | done    | 2026-12-23 09:41 | develop/handoff.md | Fila, cron, rotas e tela `/admin/jobs` implementadas; gates e emulador passam; nada renderizado |
| review  | done    | 2026-12-23 09:51 | review/review.md | Nada bloqueante; corrigidos limpeza de expirados, ordem da exclusão de conta, log de exceção e textos sobre `CRON_SECRET` |
| test    | done    | 2026-12-23 10:21 | test/report.md  | Gates verdes e fluxos medidos em emulador; 22 critérios PASS e 2 dependem de deploy; nenhum defeito |
| observe | done    | 2026-12-23 10:24 | observacao.md   | Envios de lista de espera e boas-vindas viram registro com repetição automática e tela de falhos no admin; avisos: `CRON_SECRET` na Vercel e índice `job` no Firestore |

## Notas

- Decisões tomadas sem perguntar: 17, na seção "Decisões" do plano, com a regra usada e a alternativa descartada.
- A janela da chave de idempotência da Resend e o que ela faz com um pedido que falhou não foram confirmados: o acesso
  ao site foi negado durante a análise. Isso não bloqueia o `/develop`; ver "Não confirmado" no plano.

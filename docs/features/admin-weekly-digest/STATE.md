---
slug: admin-weekly-digest
title: Resumo semanal do produto por e-mail
task: -
spec: admin-weekly-digest
branch: feat/admin-weekly-digest
epic: -
updated: 2026-12-25 17:10
---

# Pipeline — Resumo semanal do produto por e-mail

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-25 13:56 | analyze/plan.md | Cron diário `GET /cron/weekly-digest` envia a semana fechada uma vez por destinatário, com marca em coleção própria; template novo nos 3 idiomas; sem destinatários responde 200 e nada sai |
| develop | done    | 2026-12-25 16:09 | develop/handoff.md | Rota, marca por destinatário, template e textos nos 3 idiomas; retrabalho dos valores em tela estreita com testes, typecheck e `pnpm check` verdes; layout a medir no `/test` |
| review  | done    | 2026-12-25 16:18 | review/review.md | Segunda rodada: retrabalho da tabela aprovado na leitura; corrigidos o teste do `vercel:provision`, que quebraria o CI, e o idioma padrão repetido no `.env.example`; layout a medir no `/test` |
| test    | done    | 2026-12-25 16:45 | test/report.md  | Segunda rodada: 22 critérios ✅, 0 ❌, 3 🔒; tabela sem estouro em 320, 375 e 1280 px; aberto P2: número parte no meio em `en` em tela estreita |
| observe | done    | 2026-12-25 17:10 | observacao.md   | Resumo semanal por e-mail com a semana fechada ao lado da anterior; aviso: definir WEEKLY_DIGEST_RECIPIENTS na Vercel da API e conferir o primeiro envio |

## Notas

- A spec foi aprovada no board e passou de `proposed` para `in-progress` nesta etapa.
- A branch recebeu o merge de `origin/main` (`e6d22c2e`) antes da análise.
- 14 decisões tomadas sem perguntar, na seção 21 do plano, com a regra usada e a alternativa descartada.
- Não confirmado: a janela da chave de idempotência e o limite de pedidos por segundo da Resend.

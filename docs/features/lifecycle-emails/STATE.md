---
slug: lifecycle-emails
title: E-mails de boas-vindas e de reengajamento, com descadastro
task: -
spec: lifecycle-emails
branch: -
epic: -
updated: 2026-12-17 02:59
---

# Pipeline — E-mails de boas-vindas e de reengajamento, com descadastro

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-17 02:00 | analyze/plan.md | Boas-vindas único na confirmação e no primeiro login social, cron `GET /cron/reengagement` com `CRON_SECRET`, descadastro público por token na `web`, switch na aba de preferências e docs da Stripe e da ROPA |
| develop | done    | 2026-12-17 02:25 | develop/handoff.md | Contrato no SDK, boas-vindas via `after()` nas três rotas de auth, cron e descadastro com os quatro `error.code`, switch na aba, página na `web`, template e docs; 4 desvios estruturais registrados |
| review  | done    | 2026-12-17 03:00 | review/review.md | Rodada 2: boas-vindas e retorno no idioma do cadastro (`lifecycleEmails.locale`, sem gravar `preferences.locale`) e token de descadastro apagado quando o envio falha; 15 commits propostos |
| test    | done    | 2026-12-17 02:59 | test/report.md  | Rodada 2: boas-vindas e retorno no idioma do cadastro (en/es medidos), login seguinte sem redirect, 0 token órfão em 3 falhas; api 2792 e app 1865 testes; 🔒 só infra (Resend real, Vercel, índice, GA) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Planejado na rodada autônoma do `/cycle`, sobre o working tree com `prelaunch-waitlist`, `plan-usage-limits`,
  `conversion-funnel-metrics` e os dois `kickoff-*` ainda não commitados. O plano evita
  `packages/sdk/src/client/index.ts`, o webhook de pagamentos e `billing.ts`, que a `usage-credits` vai mexer.
- Dez decisões adotadas sem perguntar estão em "Perguntas em aberto" no plano.

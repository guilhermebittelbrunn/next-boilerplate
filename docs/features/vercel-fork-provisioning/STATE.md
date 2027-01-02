---
slug: vercel-fork-provisioning
title: Projetos e variáveis da Vercel por comando
task: -
spec: vercel-fork-provisioning
branch: feat/vercel-fork-provisioning
epic: -
updated: 2026-12-24 11:19
---

# Pipeline: Projetos e variáveis da Vercel por comando

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 09:39 | analyze/plan.md | Comando `vercel:provision` em `scripts/vercel-provision`: API REST da Vercel com `fetch`, simulação sem rede, `.env.vercel` lido com `parseEnv`, mapa reaproveitado de `scripts/env-doctor/rules.mjs` (PR #115), testes com `fetch` falso no job `verify` |
| develop | done    | 2026-12-24 10:12 | develop/handoff.md | Comando e testes prontos (38 testes), documentação atualizada, `lint typecheck test` 31/31; nada rodou contra conta real |
| review  | done    | 2026-12-24 10:31 | review/review.md | Sem bloqueante; duas recusas novas antes da rede (bucket de upload só na `app`, `--team` vazia), guia ajustado, `pnpm check` limpo |
| test    | done    | 2026-12-24 11:19 | test/report.md | Sem defeito; 7 testes novos (45/45), gates e `test:emulator` passando; API simulada, 5 critérios dependem de conta real (item 26 do `PRE-PRODUCTION.md`) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito em modo board, dentro de um ciclo. As 14 decisões tomadas sem consulta estão na seção 18 do plano.
- `scripts/env-doctor/rules.mjs` vem idêntico da branch `feat/environment-doctor`. Não editar aqui.
- Nada rodou contra uma conta real da Vercel. As pendências de infraestrutura estão na seção 15 do plano.

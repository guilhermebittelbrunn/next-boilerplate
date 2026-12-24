---
slug: environment-doctor
title: Diagnóstico do ambiente por comando
task: -
spec: environment-doctor
branch: feat/environment-doctor
epic: -
updated: 2026-12-24 01:04
---

# Pipeline: Diagnóstico do ambiente por comando

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 00:16 | analyze/plan.md | Comando `env:doctor` no workspace `scripts/env-doctor`: importa os schemas Zod por um loader do Node (medido em 22.12, 22.13 e 24.21), lê os arquivos com o `@next/env` do repo e entra no `verify` pelo `turbo run test`; nada muda em `apps/*` ou `packages/*` |
| develop | done    | 2026-12-24 00:31 | develop/handoff.md | Comando entregue em `scripts/env-doctor` com 41 testes e documentação; `turbo run lint typecheck test` passa, `test:emulator` e conexões com os provedores ficam para o `/test` |
| review  | done    | 2026-12-24 00:40 | review/review.md | Sem bloqueante; formato de logo, e-mail de suporte e idioma padrão passou a ser conferido; lint e typecheck passam; saída sem segredo, conexões e o teste dos exemplos ficam para o `/test` |
| test    | done    | 2026-12-24 01:04 | test/report.md | Sinais de pronto confirmados pelo comando real; 48 testes no workspace e linha completa do CI passam com o emulador em portas alternativas; job remoto e credencial real ficam sem verificação |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Spec aprovada no board. Rodada dentro de um ciclo: as 14 decisões estão na seção 3 do plano.
- Sem credencial real, as respostas de sucesso do Firebase, da Stripe e da Resend ficam como hipótese (H1 a H3 do plano).
- Pré-requisito de infra: nenhum.

---
slug: runtime-feature-flags
title: Chaves de recurso ligadas pelo admin, sem deploy
task: -
spec: runtime-feature-flags
branch: feat/runtime-feature-flags
epic: -
updated: 2026-12-23 13:21
---

# Pipeline: chaves de recurso ligadas pelo admin, sem deploy

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 12:22 | analyze/plan.md | Registro das chaves no SDK, coleção `featureFlag`, quatro rotas em `/feature-flags`, wrapper `whenFeatureEnabled`, tela `/admin/feature-flags`, hook `useFeatureFlag` e exemplo no playground; efeito em até 55 s |
| develop | done    | 2026-12-23 13:15 | develop/handoff.md | Retrabalho: envio recusado com pessoa escolhida e não adicionada (com "Limpar escolha") e aviso do `Select` corrigido; typecheck, lint e testes verdes; sem browser; sem commit |
| review  | done    | 2026-12-23 13:21 | review/review.md | Segunda revisão, sem bloqueante: escolha pendente recusa o envio e não chega à API; `Select` só muda com `null`; texto em es e testes ajustados; dez itens para o `/test` |
| test    | blocked | 2026-12-23 13:11 | test/report.md  | Fluxos confirmados e testes verdes; um critério falhou (P2: pessoa escolhida sem "Adicionar" fica de fora e a tela diz "Chave salva."); `impeccable` não rodou |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Rodada em modo board, dentro de um ciclo: as doze decisões da §11 do plano já vêm com a opção adotada. Cinco são de
  produto (6, 7, 9, 10 e 12) e podem ser revistas depois.
- O plano diverge da spec em três pontos (§1.2): wrapper no lugar de guard novo, descrição da chave no dicionário e uma
  linha em `packages/shared`.
- Pendências de infraestrutura: nenhuma.

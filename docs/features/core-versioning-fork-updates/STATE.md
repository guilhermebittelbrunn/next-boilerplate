---
slug: core-versioning-fork-updates
title: Versão do core, changelog próprio e roteiro de atualização dos forks
task: -
spec: core-versioning-fork-updates
branch: -
epic: -
updated: 2026-11-30 03:46
---

# Pipeline: Versão do core, changelog próprio e roteiro de atualização dos forks

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-30 03:24 | analyze/plan.md | `package.json` em `1.0.0` com `"private": true` entre `name` e `version` e sem `bin`/`files`; `.autorc` apagado; `CHANGELOG.md` novo (Keep a Changelog, 53 specs na 1.0.0, "O que o fork precisa fazer"); histórico do next-forge em `docs/NEXT-FORGE-CHANGELOG.md`; roteiro "Atualizar a partir do core" no `FORKING.md`; `/spec --close` acrescenta a linha em "Não lançado" sem gate novo |
| develop | done    | 2026-11-30 03:30 | develop/handoff.md | `package.json` em `1.0.0` e `private`, `.autorc` apagado, `CHANGELOG.md` do core com 53 specs, histórico em `docs/NEXT-FORGE-CHANGELOG.md` (via `mv`), roteiro no `FORKING.md`, passo 6 no `spec-audit` §4.2 e no `estrategista-produto`; índice vazio |
| review  | done    | 2026-11-30 09:10 | review/review.md | Nada bloqueante; 6 correções de doc (passo 6 do fechamento só no core, conflito do `CHANGELOG.md` no fork anterior à 1.0.0, nome de branch do roteiro, afirmação velha de escopo do fechamento na política e no `/cycle`, conflito previsível entre fechamentos paralelos, origem do `auto`); achado de backlog no `--sync`; branch atual reprova no regex, proposta `chore/core-versioning-fork-updates`; `pnpm check` limpo; commits feitos na branch `feat/cycle-backlog-2026-11-30` |
| test    | done    | 2026-11-30 03:46 | test/report.md  | 15 ✅ / 0 ❌ / 1 🔒 (render no GitHub); fork simulado: F1 sem conflito (controle sem `private` conflita), F2 fecha com a resolução do roteiro, passo 6 idempotente, pula no fork e o paralelo resolve mantendo as duas linhas; `pnpm test` 6.074 verdes; 4 observações 🟢 |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito em rodada autônoma do `/cycle`. As oito decisões tomadas sem confirmação (P1 a P8) estão no
  fim do `analyze/plan.md`, com a opção adotada, a descartada e o motivo.
- Nenhuma superfície de runtime: o `/test` não sobe app nem browser. A prova do roteiro é um fork simulado
  num clone descartável no scratchpad (plano, §9).
- A tag `v1.0.0` é passo manual seu depois do merge (plano, §10.9). O ciclo não cria tag nem faz push.
- O `docs/FORKING.md` já tem hunks de `organization-event-notifications` nesta branch; os desta tarefa são
  outros (plano, §10.5).

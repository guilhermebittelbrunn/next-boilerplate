---
slug: brand-apply-command
title: Aplicar a marca do kickoff no produto
task: -
spec: brand-apply-command
branch: feat/brand-apply-command
epic: -
updated: 2026-12-24 07:30
---

# Pipeline: aplicar a marca do kickoff no produto

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 06:51 | analyze/plan.md | `pnpm kickoff:brand` mostra o plano e grava com confirmação cor (claro, escuro, e-mails), raio e ícones; cor reprovada sai com código 1 e a proposta; algoritmo medido em 5.832 cores e no teste de contraste real; 13 decisões tomadas sem perguntar. |
| develop | done    | 2026-12-24 07:15 | develop/handoff.md | `pnpm kickoff:brand` implementado com testes (`kickoff:test` 94/94); lockfile ajustado à mão (10 linhas); telas ainda não renderizadas. |
| review  | done    | 2026-12-24 07:30 | review/review.md | nada bloqueante; três mensagens de erro do `brand.mjs` corrigidas; lockfile confere; 11 itens para o `/test`. |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Rodada do agent-board em ciclo: as decisões estão no fim do plano, com a alternativa descartada.
- `sharp` passa a ser declarado na raiz, na versão que já está no lockfile. Nenhuma pendência de infra.
- O `/test` aplica uma marca temporária e a desfaz com `git restore`; comece com o working tree limpo.

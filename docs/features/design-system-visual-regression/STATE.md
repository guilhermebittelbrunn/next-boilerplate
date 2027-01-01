---
slug: design-system-visual-regression
title: Comparação de telas para mudanças no design system
task: -
spec: design-system-visual-regression
branch: feat/design-system-visual-regression
epic: -
updated: 2026-12-31 06:34
---

# Pipeline: comparação de telas para mudanças no design system

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 18:07 | analyze/plan.md | `pnpm visual` e `pnpm visual:update` em `apps/e2e/visual/`: 26 seções do playground × claro, escuro e celular (78 imagens no git), com o Chromium na imagem Docker oficial do Playwright (`linux/amd64`) e os servidores no host; job `visual` no CI só quando a aparência pode mudar, com aviso em check próprio sem bloquear; nenhum código de produto muda |
| develop | done    | 2026-12-29 01:42 | develop/handoff.md | contêiner do navegador agora sai com a execução (fim normal, falha, `--global-timeout`, `SIGINT`, `SIGTERM`, `SIGKILL` no runner), medido com config enxuta; comparação completa segue para o `/test` |
| review  | done    | 2026-12-29 01:51 | review/review.md | segunda passada, sem bloqueante: o encerramento do contêiner confere com o código do Playwright; corrigidos o cache do turbo para os testes do `e2e` que leem arquivos de fora e o roteiro de remoção do playground no `SETUP.md` |
| test    | done    | 2026-12-31 06:31 | test/report.md  | `pnpm visual` completo cinco vezes sem diferença (81 capturas, cerca de 8,5 min cada); borda no escuro e seção isolada confirmadas; 14 critérios ✅, 0 ❌, 2 🔒 que dependem da PR |
| observe | done    | 2026-12-31 06:34 | observacao.md   | comparação visual sem diferença em cinco execuções; mudança só na comparação e no CI; avisos para QA sobre a PR e o Docker |

## Notas

- Plano feito dentro de um ciclo do agent-board, sem perguntas. As 16 decisões estão na seção 12 do plano; quatro são de
  produto (D3, D11, D12 e D15).
- O `/develop` começa pelo passo 0 da seção 10. O contêiner amd64 no Docker Desktop e o acesso dele aos servidores do host
  não foram provados na análise, porque o daemon do Docker estava parado.
- Critérios 7, 10, 11 e 12 têm parte que só se prova com a PR aberta. Ela fica 🔒 no `/test`.
- O `/develop` e o `/test` precisam do Docker ligado e do JDK 21 no `JAVA_HOME`.

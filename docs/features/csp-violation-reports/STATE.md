---
slug: csp-violation-reports
title: Receber os relatos da política de segurança do navegador
task: -
spec: csp-violation-reports
branch: feat/csp-violation-reports
epic: -
updated: 2026-12-30 23:57
---

# Pipeline — Receber os relatos da política de segurança do navegador

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-30 22:43 | analyze/plan.md | `POST /csp-reports` na API aceita os dois formatos e grava uma linha sem query, id nem trecho de código, com teto por instância; `reportUrl` em `applySecurityHeaders`; landing bloqueia com `CSP_ENFORCEMENT_ENABLED="true"`; origens do GA saem de `@repo/analytics` para os dois proxies |
| develop | done    | 2026-12-30 23:13 | develop/handoff.md | Rota, proxies, chave de bloqueio, ferramentas de ambiente e docs prontos; testes de componente oscilam com a máquina carregada |
| review  | done    | 2026-12-30 23:32 | review/review.md | Sem bloqueante; exceções de origem restritas ao `POST` e cinco documentos corrigidos; 11 itens para medir no `/test` |
| test    | done    | 2026-12-30 23:54 | test/report.md  | Corte de MVP medido no Chromium e testes afetados verdes; `blocked=eval` do Zod vira ruído no log, relato não chega em `http://localhost` e Arcjet sem verificação |
| observe | done    | 2026-12-30 23:57 | observacao.md | Bloqueios e avisos da CSP viram linhas no log; landing bloqueia por variável; pendências: `CSP_ENFORCEMENT_ENABLED` na Vercel e medição do Arcjet |

## Notas

- Próximo passo: abrir a PR; a spec está em `spec.md`. Os dois achados do `test/report.md` não bloqueiam.
- Plano feito no modo board, sem perguntas. As 16 decisões estão no fim do `analyze/plan.md`, com a alternativa descartada.
- A spec cita `docs/PRE-PRODUCTION.md:1258-1264`; o trecho hoje é o item 10, em `:1460-1466`. A tabela no começo do plano
  traz as outras linhas que andaram.
- Medido no `/test`: o Chromium manda a origem real nos dois formatos, não envia relato de página em `http://localhost` e
  a medição do Google Analytics sai com o bloqueio ligado.
- W3C, WHATWG e a página do Google sobre CSP não abriram nesta sessão; só a MDN foi consultada.

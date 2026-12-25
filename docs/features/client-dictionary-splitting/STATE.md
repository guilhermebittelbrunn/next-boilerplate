---
slug: client-dictionary-splitting
title: Enviar ao navegador só o idioma e o app em uso
task: -
spec: client-dictionary-splitting
branch: feat/client-dictionary-splitting
epic: -
updated: 2026-12-24 04:25
---

# Pipeline: textos por idioma e por app no navegador

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 01:22 | analyze/plan.md | Layout do servidor passa um idioma e um app ao `LocaleProvider`; registro por idioma alimenta `getDictionary()` e `FormattedError`; painel carrega o idioma novo por rota estática antes de navegar; protótipo mediu -62,4 KB líquidos na primeira visita à landing (mínimo: 25 KB) |
| develop | done    | 2026-12-24 03:28 | develop/handoff.md | Retrabalho: link com o nome do produto no `global-error` sem textos agora quebra linha nos dois apps; typecheck, lint e testes de app e web passam; layout a medir no `/test` |
| review  | done    | 2026-12-24 03:43 | review/review.md | Segunda revisão: nada bloqueante; quebra de linha do `global-error` confere na leitura e o nome do produto ganhou `translate="no"`; layout em 390 px a medir no `/test` |
| test    | done    | 2026-12-24 04:25 | test/report.md  | Segunda rodada: 18 de 18 critérios aprovados; nome longo no `global-error` sem textos cabe em 390 e 320 px nos dois apps; `pnpm test` passa (app 2021, web 510, api 2836 + 413 em emulador) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Medição feita com protótipo no build de produção; o código foi desfeito.
- HTML do dashboard com sessão: 12,1 para 33,7 KB (JS 444,9 para 371,7 KB).
- Pré-requisito de infra: nenhum.

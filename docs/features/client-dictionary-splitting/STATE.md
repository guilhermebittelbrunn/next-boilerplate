---
slug: client-dictionary-splitting
title: Enviar ao navegador só o idioma e o app em uso
task: -
spec: client-dictionary-splitting
branch: feat/client-dictionary-splitting
epic: -
updated: 2026-12-24 03:28
---

# Pipeline: textos por idioma e por app no navegador

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 01:22 | analyze/plan.md | Layout do servidor passa um idioma e um app ao `LocaleProvider`; registro por idioma alimenta `getDictionary()` e `FormattedError`; painel carrega o idioma novo por rota estática antes de navegar; protótipo mediu -62,4 KB líquidos na primeira visita à landing (mínimo: 25 KB) |
| develop | done    | 2026-12-24 03:28 | develop/handoff.md | Retrabalho: link com o nome do produto no `global-error` sem textos agora quebra linha nos dois apps; typecheck, lint e testes de app e web passam; layout a medir no `/test` |
| review  | done    | 2026-12-24 02:31 | review/review.md | Nada bloqueante; corrigidos o ponto cego do teste de grafo, a troca de idioma com falha fora de ordem e o `global-error` prerenderizado; `check`, `typecheck` e paridade passam |
| test    | blocked | 2026-12-24 03:23 | test/report.md  | 17 critérios passam, 1 falha: nome de produto longo passa da largura no `global-error` sem textos (390 px); suítes passam; landing com -72,3 KB líquidos |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Medição feita com protótipo no build de produção; o código foi desfeito.
- HTML do dashboard com sessão: 12,1 para 33,7 KB (JS 444,9 para 371,7 KB).
- Pré-requisito de infra: nenhum.

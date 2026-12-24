---
slug: client-dictionary-splitting
title: Enviar ao navegador só o idioma e o app em uso
task: -
spec: client-dictionary-splitting
branch: feat/client-dictionary-splitting
epic: -
updated: 2026-12-24 02:31
---

# Pipeline: textos por idioma e por app no navegador

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 01:22 | analyze/plan.md | Layout do servidor passa um idioma e um app ao `LocaleProvider`; registro por idioma alimenta `getDictionary()` e `FormattedError`; painel carrega o idioma novo por rota estática antes de navegar; protótipo mediu -62,4 KB líquidos na primeira visita à landing (mínimo: 25 KB) |
| develop | done    | 2026-12-24 01:38 | develop/handoff.md | Um idioma e um app no navegador; home da landing com JS de 391,1 para 308,4 KB e HTML de 19,0 para 29,4 KB; lint, typecheck e testes passam |
| review  | done    | 2026-12-24 02:31 | review/review.md | Nada bloqueante; corrigidos o ponto cego do teste de grafo, a troca de idioma com falha fora de ordem e o `global-error` prerenderizado; `check`, `typecheck` e paridade passam |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Medição feita com protótipo no build de produção; o código foi desfeito.
- HTML do dashboard com sessão ainda não foi medido; fica para o `/test`.
- Pré-requisito de infra: nenhum.

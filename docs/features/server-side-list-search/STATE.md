---
slug: server-side-list-search
title: Busca que enxerga a listagem inteira
task: -
spec: server-side-list-search
branch: feat/server-side-list-search
epic: -
updated: 2026-12-23 21:22
---

# Pipeline: Busca que enxerga a listagem inteira

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 20:25 | analyze/plan.md | Prefixos normalizados em `searchTerms`, consulta por `array-contains` com conferência em memória e teto de 300 leituras, busca controlada no `Table`, índice novo e backfill |
| develop | done    | 2026-12-23 20:45 | develop/handoff.md | Busca de `entity` no servidor, `Table` controlado, backfill e docs; gates verdes, nada renderizado em navegador |
| review  | done    | 2026-12-23 20:48 | review/review.md | Sem bloqueante; corrigido o "Nenhum resultado" falso ao trocar de usuário personificado com busca ativa; 14 itens para o `/test` medir |
| test    | done    | 2026-12-23 21:22 | test/report.md  | Testes verdes, 14 itens confirmados, 22 critérios ✅ e 3 🔒; dois P2 e um P3 sem bloqueio |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- A spec foi aprovada no board; o arquivo dela ainda dizia `proposed` quando o plano foi escrito.
- Dois passos manuais de infra que não reprovam a entrega: publicar o índice composto novo de `entity` antes do deploy
  e rodar `backfill-search-terms` depois dele. O emulador não cobra índice composto.
- Os limites do Firestore citados no plano não foram conferidos na documentação: o `WebFetch` estava sem permissão.

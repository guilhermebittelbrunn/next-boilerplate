---
slug: in-app-feedback
title: Enviar feedback de dentro do painel
task: -
spec: in-app-feedback
branch: feat/in-app-feedback
epic: -
updated: 2026-12-23 22:35
---

# Pipeline: Enviar feedback de dentro do painel

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 21:36 | analyze/plan.md | Coleção `feedback` por pessoa, `POST /feedback` com teto de 10 por dia no Firestore, lista e situação para o admin, item no menu do perfil, aviso por e-mail opcional, exportação e passo próprio na exclusão; um índice composto a publicar |
| develop | done    | 2026-12-23 21:54 | develop/handoff.md | SDK, API, app e textos implementados; typecheck, lint e testes unitários verdes; nada renderizado nem rodado contra emulador |
| review  | done    | 2026-12-23 22:01 | review/review.md | Nada bloqueante; nome acessível do filtro, esqueleto da tela, link do diálogo, testes e documentação corrigidos; 15 itens a medir no `/test` |
| test    | done    | 2026-12-23 22:33 | test/report.md | Aprovado sem bloqueio: 19 critérios ✅, 3 🔒; 15 itens medidos; api 2867, app 2025, emulador 429+2; 4 sugestões P2 de interface |
| observe | done    | 2026-12-23 22:35 | observacao.md   | Menu "Enviar feedback" com limite de 10 por dia, tela de feedback no admin com filtro e resolver, exportação e exclusão; índice do banco a publicar |

## Notas

- Análise feita dentro de um ciclo do board, sem perguntas. As 16 decisões estão no fim do `analyze/plan.md`, com a
  alternativa descartada e a regra usada.
- O usuário aprovou a spec no board em 2026-12-23. Ela passou a `in-progress` junto com este plano.
- Nenhum teste, lint ou typecheck rodou nesta etapa.

---
slug: api-url-missing-handling
title: Sem NEXT_PUBLIC_API_URL, login da app sem laço e landing com formulários indisponíveis
task: -
spec: -
branch: fix/cycle-backlog-2026-12-02
epic: -
updated: 2026-12-02 01:27
---

# Pipeline: comportamento sem a URL da API

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-02 00:43 | analyze/plan.md | App: sem a URL, o `useSignedInRedirect` desloga o cliente sem navegar e o `POST /api/auth/session` responde 503 `API_NOT_CONFIGURED`; landing: `apiClient` com o interceptor da app, contato e cadastro por e-mail aparecem indisponíveis; copy nova nos três idiomas; sem infra |
| develop | done    | 2026-12-02 00:59 | develop/handoff.md | Blueprint inteiro: helper `configuredApiUrl` nas duas apps, guarda no hook e 503 `API_NOT_CONFIGURED` na rota de sessão da app, interceptor e `available` no contato/cadastro da landing, `axios` declarado na web, 3 chaves nos 3 idiomas; testes app 1733/web 378/i18n 67 verdes |
| review  | done    | 2026-12-02 01:10 | review/review.md | Sem bloqueante nem correção; 3 nits mantidos; `pnpm fix` não tocou o outro pacote; check, typecheck app/web e paridade limpos; 6 itens para o `/test` (A1 primeiro); 7 commits propostos |
| test    | done    | 2026-12-02 01:27 | test/report.md  | 7 critérios PASS no navegador (build sem URL: sem laço, `503 API_NOT_CONFIGURED` + toast nos 3 idiomas, avisos da landing em 24 combinações); builds com env vazia ok; app 1733, web 378, i18n 67, `pnpm e2e` 45; sem defeito |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Tarefa direta, sem spec. Fecha as linhas 3 (`app-api-url-client-loop`) e 8 (`web-api-url-required`) da fila
  autônoma de `specs/reference/AUDIT.md` (`AUDIT.md:918`, `:923`). O `/test` repete o C3 de
  `small-runtime-fixes-2`.
- Fora do escopo: a E25 (API fora do ar com a URL configurada), decisão estacionada do usuário.
- Pré-requisito de infra: nenhum.

---
slug: small-runtime-fixes-2
title: 404 da home na landing, região viva do paginador, URL da API obrigatória na app, login sem Firebase em dev e ícone da landing
task: -
spec: -
branch: fix/cycle-backlog-2026-12-01
epic: -
updated: 2026-12-01 02:15
---

# Pipeline: correções pequenas de runtime (2)

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-01 00:32 | analyze/plan.md | `Home` da landing recusa segmento que não é idioma; região `aria-live` do paginador se esvazia 5 s depois do anúncio; `apiClient` da app recusa chamadas sem `NEXT_PUBLIC_API_URL` (interceptor com `AxiosError`, `axios` declarado na app); dev sem Firebase segue o modo degradado de produção (sai o `MOCK_CONFIG`); proxy da landing deixa passar `/-/` (ícone estático em `[locale]`); sem infra |
| develop | done    | 2026-12-01 01:41 | develop/handoff.md | Cinco itens implementados com teste que falha sem a correção; `axios` declarado na app só com a ligação do importer no lock (churn de `hasown` descartado, `--frozen-lockfile` ok); gates verdes; 307 do ícone e payload do 404 ficam para o `/test` |
| review  | done    | 2026-12-01 01:55 | review/review.md | Liberação do proxy estreitada de `/-/*` para os ícones (o `/-/opengraph-image` passava sem Arcjet); `SETUP.md` confere com o código; gates estáticos ok; 6 itens para o `/test`; plano consolidado da branch com 22 commits; rodada 2: laço de redirect sem `NEXT_PUBLIC_API_URL` (anterior à branch) cortado no proxy, com teste |
| test    | blocked | 2026-12-01 02:15 | test/report.md | Rodada 2: C3 ❌. O proxy sem `NEXT_PUBLIC_API_URL` parou o laço de 307 (curl ok), mas no navegador logado o `useSignedInRedirect` volta para `/pt-br` sem parar (60+ voltas em 12 s); demais 9 critérios ✅; `pnpm e2e` 45 ok; `pnpm test` raiz ok |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Tarefa direta, sem spec. Fecha os itens 9 a 13 da fila autônoma de `specs/reference/AUDIT.md`
  (`AUDIT.md:908-912`).
- Pré-requisito de infra: nenhum.
- Depende de `package-manifest-hygiene` e `app-email-env-and-contact-docs` já em `main` (o item C mexe em
  `apps/app/package.json` e no lockfile; a fila põe a 11 depois da 8, e a 8 depois da 7).

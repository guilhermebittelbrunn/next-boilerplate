---
slug: small-runtime-fixes
title: Paginador da Table, 405 da saúde da API, título do 404 da landing e linha de base do LCP
task: -
spec: none (tarefa direta)
branch: fix/small-runtime-fixes (proposta, ainda não criada)
epic: -
updated: 2026-11-28 08:05
---

# Pipeline: correções pequenas de runtime

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-28 07:14 | analyze/plan.md | Paginador fala só ao navegar (região `sr-only` própria, a busca deixa de disputar); `METHOD_NOT_ALLOWED` 405 com `Allow` em `/health` e `/health/ready` por helper, mais `apiErrors` nos 3 idiomas; `generateMetadata` da home recusa segmento que não é idioma (reverte se o smoke em build não mostrar um `<title>`); LCP da landing medido em `6943ce9` e `48c4995` em worktrees destacados, cinco rodadas cada; sem infra |
| develop | done    | 2026-11-28 07:27 | develop/handoff.md | Paginador anuncia só ao navegar (região `sr-only` própria); `/health` e `/health/ready` respondem 405 `METHOD_NOT_ALLOWED` com `Allow`, chave nos 3 idiomas; `generateMetadata` da home recusa segmento que não é idioma, medido em build (2 → 1 título no navegador); o `grep <title` do plano não mede o defeito, instrumento corrigido no handoff |
| review  | done    | 2026-11-28 07:40 | review/review.md | Nenhuma correção necessária; gates estáticos verdes; branch atual fora do padrão, proposta `fix/small-runtime-fixes`; o `/test` mede o título do 404 com `querySelectorAll('title')` e controle negativo em `48c4995`, e o 405 por `curl` sem cookie; `Home` no payload do 404 vai para o backlog; 5 commits propostos, nenhum feito |
| test    | done    | 2026-11-28 08:05 | test/report.md  | Os 5 itens do `review.md` confirmados por medição: paginador fala uma vez por ação (`MutationObserver`, 3 idiomas, layout igual em light/dark/390 px); 405 `METHOD_NOT_ALLOWED` com `Allow` pelo proxy; 404 da landing de 2 para 1 título com controle negativo em build; LCP da home 4,01 s antes e 3,95 s depois da PR #79 (load 4-8, com ressalva); `pnpm test` 15/15; leitor de tela real 🔒 |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Tarefa direta, sem spec. Fecha os itens 9, 11, 12 e 14 da fila autônoma de `specs/reference/AUDIT.md`; o
  11 fecha só para as rotas de saúde, e o achado de origem continua aberto para as outras 55 rotas.
- Pré-requisito de infra: nenhum. O item de LCP cria dois worktrees temporários no scratchpad do `/test`,
  que os remove no fim (procedimento em `analyze/plan.md`, seção 10.5).

---
slug: single-layout-top-navigation
title: Área logada com cabeçalho de site no modo single
task: -
spec: single-layout-top-navigation
branch: feat/app-layout-single-domain
epic: -
updated: 2026-12-17 17:04
---

# Pipeline — Área logada com cabeçalho de site no modo single

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-17 16:03 | analyze/plan.md | No `single`, o layout comum troca `SidebarProvider` + `Navbar` por um `TopNavbar` novo (marca, Início, itens de `useCommonNavRoutes()`, Configurações em menu suspenso, "Mais" a partir da 5ª folha, sino, idioma, avatar, `Sheet` abaixo de `lg`/`xl`); `PanelNavbarControls` ganha `compact`; rótulo "Área do usuário" por modo; `/admin` e `split` intactos; zero SDK, API, env ou infra |
| develop | done    | 2026-12-17 16:28 | develop/handoff.md | `TopNavbar` + `TopNavigationCommon` no ramo `single` do layout comum, `PanelNavbarControls compact`, rótulo "Área do usuário" por modo, 5 chaves de i18n e 4 docs; `split` e `/admin` fixados por T3/T6; typecheck, 1964 testes, paridade e `pnpm check` verdes |
| review  | done    | 2026-12-17 16:40 | review/review.md | Nenhum bloqueante nem atenção; nenhuma correção de código; 3 nits (tema do admin personificando, nome acessível do seletor compacto, fallback de foco do diálogo); `security-audit` e `web-design-guidelines` sem achado; `pnpm check` 1493 arquivos, typecheck e paridade (74) verdes; 12 itens para o `/test`; branch `feat/app-layout-single-domain` reutilizada e validada; 10 commits aprovados pelo usuário e enviados ao remoto |
| test    | done    | 2026-12-17 17:04 | test/report.md  | Nenhum defeito de produção: 17 critérios ✅ e o do `split` com a suíte E2E 🔒 (8080 de outra sessão); os 12 itens do `/review` confirmados no navegador (sem rolagem horizontal em 390 a 1440 px nos 3 idiomas, comum e admin com nome de 60 caracteres); `turbo run test` com 14 tarefas verdes (app 1964, i18n 74); nenhum teste novo; 1 sugestão P2 (foco inicial do menu recolhido) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Triagem por pedido direto: o usuário pediu esta spec ao rodar o `/cycle` nesta branch em 2026-12-17, sem passar por
  `approved`. A spec foi para `in-progress`.
- A branch é a mesma de `app-layout-single-domain` (dependência já commitada aqui). O `revisor-codigo` confirmou a
  branch no `/review`, a pedido do usuário, e o nome passou no regex de `.claude/rules/git-commits.md`.
- Plano feito em rodada autônoma do `/cycle`. As 10 perguntas em aberto já trazem a opção adotada, a descartada e o
  motivo, no fim do `analyze/plan.md`.
- Nenhum pré-requisito manual de infra (seção 11 do plano). Nada entra em `docs/PRE-PRODUCTION.md`.
- O `/spec --close` fechou a spec nesta branch e moveu a linha dela no `specs/BACKLOG.md` para Entregues, aguardando
  merge.

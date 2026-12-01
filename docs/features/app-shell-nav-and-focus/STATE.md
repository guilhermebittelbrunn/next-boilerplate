---
slug: app-shell-nav-and-focus
title: Menu lateral do celular fecha ao navegar e foco do diálogo de alterações não salvas
task: -
spec: none (tarefa direta)
branch: fix/cycle-backlog-2026-12-01
epic: -
updated: 2026-12-01 01:16
---

# Pipeline: menu do celular e foco do diálogo de alterações

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-01 00:33 | analyze/plan.md | `useGuardedLinkNavigate(href, onProceed)` fecha o `Sheet` do celular ao navegar e depois de "Sair sem salvar" ("Continuar editando" mantém); o `Sheet` do `Sidebar` devolve o foco ao `SidebarTrigger`; o diálogo devolve o foco à origem, ao abridor do contêiner (`aria-controls`) ou ao botão do menu; testes de componente; sem infra |
| develop | done    | 2026-12-01 01:00 | develop/handoff.md | `onProceed` no guard fecha o `Sheet` do celular ao navegar e após "Sair sem salvar"; `Sheet` devolve o foco ao `SidebarTrigger`; diálogo foca origem, abridor (`aria-controls`) ou botão do menu; desvio: tooltip escondido do `SidebarMenuButton` engolia o primeiro Escape, agora só monta recolhido no desktop; 19 testes novos |
| review  | done    | 2026-12-01 01:10 | review/review.md | Nenhum bloqueante; tirado o `cleanup` duplicado dos 2 testes novos; tooltip do `SidebarMenuButton` fica, no commit `fix(design-system)`; commits 2 e 3 do plano juntos; gates estáticos ok; 9 itens para o `/test` |
| test    | done    | 2026-12-01 01:16 | test/report.md | 10/10 critérios ✅; 9 itens do review confirmados (390 px light/dark, teclado, desktop recolhido/perfil/sino, admin 390 px, 3 idiomas); `app` 1715, `design-system` 252; `pnpm test` raiz ok |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Tarefa direta, sem spec. Fecha os itens 4 (`mobile-sidebar-close-on-navigate`) e 5
  (`unsaved-dialog-focus-fallback`) da fila autônoma de `specs/reference/AUDIT.md:903-904`.
- Inclui uma correção no `@repo/design-system` (`sidebar.tsx`, foco ao fechar o `Sheet` do celular), encontrada no
  caminho e corrigida na raiz; registrada em "Perguntas em aberto" do plano.
- Pré-requisito de infra: nenhum.

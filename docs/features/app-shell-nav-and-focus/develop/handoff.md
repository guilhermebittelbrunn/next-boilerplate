# Handoff do desenvolvimento: app-shell-nav-and-focus

Implementação do plano `analyze/plan.md` (itens A e B). Nenhuma mudança de contrato, API, i18n ou layout.
Smoke no navegador não foi feito: tudo que depende de navegador real está em "A verificar no `/test`".

## Desvios em relação ao plano

> **Desvio 1, corrigido contra o plano: o primeiro Escape no menu do celular não fechava o `Sheet`.**
> O `SidebarMenuButton` (`packages/design-system/components/ui/sidebar.tsx`) montava o `TooltipContent` com
> `hidden` quando o menu está expandido ou no celular. Ao abrir, o `Sheet` foca o primeiro item; o
> `TooltipTrigger` abre o tooltip no foco, e o conteúdo escondido continua montado como camada do
> `DismissableLayer`. O Escape fecha primeiro essa camada invisível e só o segundo Escape fecha o `Sheet`. O
> critério "fechar o menu devolve o foco ao botão do menu (Escape)" não tinha como passar. Correção: o
> `TooltipContent` só é montado quando o menu está recolhido no desktop (`showTooltip`); a árvore do botão não
> muda, então nada remonta. Instrumento: no jsdom, antes da correção, `document.querySelectorAll('[data-slot="tooltip-content"]').length`
> era `1` com o `Sheet` aberto, o primeiro `keyDown Escape` deixou o `Sheet` com `data-state="open"` e o
> segundo o fechou. Com a correção, o caso "fechar o menu com Escape" passa com um Escape só, e reverter só
> esse trecho derruba o caso (`1 failed | 6 passed`).

- **Versão do Radix.** O plano cita `@radix-ui/react-dialog` 1.1.15. O `radix-ui` 1.8.1 usado pelo
  design-system resolve para `@radix-ui/react-dialog` 1.3.1 (`readlink -f` em `packages/design-system/node_modules/radix-ui`).
  A causa é a mesma, conferida no fonte instalado: `DialogContentModal` compõe
  `onCloseAutoFocus` com `composeEventHandlers(props.onCloseAutoFocus, …)`, em que o handler do Radix faz
  `preventDefault()` e `context.triggerRef.current?.focus()` (`dist/index.mjs:174-177`). O `composeEventHandlers`
  (`@radix-ui/primitive`) roda o handler do consumidor primeiro e pula o do Radix se `defaultPrevented`. O
  `SidebarTrigger` não é `SheetTrigger`, então `triggerRef.current` é `null` e o foco fica sem destino.
  O fix do plano (`onCloseAutoFocus` no `SheetContent` mobile) estava certo e foi aplicado como escrito.
- **`findContainerOpener` começa pela própria origem**, não pelo `parentElement` como no pseudo-diff. Quando o
  foco está no próprio contêiner (o `role="menu"` do Radix recebe o foco ao abrir por ponteiro e é ele que tem
  o `id`), começar pelo pai pulava o contêiner e o abridor não era encontrado.
- **Prop do `NavBranch` chama `onItemNavigate`**, não `onNavigate`, para não confundir com a prop do `Link`
  (alternativa já prevista no plano).
- **Caso 14 virou arquivo novo** (`unsavedDialogFocusOpener.test.tsx`) em vez de estender
  `profileDropdownAccount.test.tsx`. O caso precisa de mock de `next/link` e `next/navigation` para o arquivo
  inteiro; estender o arquivo existente mudaria os mocks dos casos que já estão lá. O arquivo novo cobre também
  o sino de notificações.
- **Mock de `next/link` nos testes de componente.** O `Link` do Next só chama `onNavigate` quando há
  `AppRouterContext` montado (`next/dist/client/app-dir/link.js`, `linkClicked` só é chamado com `router`); sem
  ele o clique vira navegação nativa do jsdom ("Not implemented: navigation to another Document") e o
  `onNavigate` nunca roda. Os dois arquivos novos trocam o `Link` por um `<a>` que chama `onClick`,
  `preventDefault()` e `onNavigate`, na mesma ordem do Next para clique sem modificador. Ctrl/Cmd+clique não é
  coberto por esse mock (fica no `/test`).

## Blueprint → arquivos

| item | arquivos |
|------|----------|
| A, foco ao fechar o `Sheet` | `packages/design-system/components/ui/sidebar.tsx` (`onCloseAutoFocus` no `SheetContent` do ramo `isMobile`) |
| A, Escape engolido pelo tooltip (desvio 1) | `packages/design-system/components/ui/sidebar.tsx` (`SidebarMenuButton`, `showTooltip`) |
| A, fechar o `Sheet` ao navegar | `apps/app/shared/providers/UnsavedChangesProvider.tsx` (`onProceed` em `useGuardedLinkNavigate` e `requestNavigation`, `proceedRef`), `apps/app/shared/components/ui/Sidebar.tsx` (`closeMobileMenu` nas folhas e via `onItemNavigate` no `NavBranch`) |
| B, alvo de foco quando a origem some | `apps/app/shared/providers/UnsavedChangesProvider.tsx` (`findContainerOpener`, `resolveReturnFocusTarget`, `openerRef`) |
| testes | `apps/app/__tests__/sidebarMobileCloseOnNavigate.test.tsx` (novo, 7 casos), `apps/app/__tests__/unsavedChangesGuard.test.tsx` (+10 casos), `apps/app/__tests__/unsavedDialogFocusOpener.test.tsx` (novo, 2 casos) |

O commit 2 e o 3 do plano dividem o `UnsavedChangesProvider.tsx`. As duas partes ficaram entrelaçadas no
`requestNavigation`; o `/review` decide se junta os dois commits, como o plano já permite.

## Contrato

Nenhum DTO nem action do SDK mudou. O contrato interno que mudou:

- `useGuardedLinkNavigate()` devolve `(href, onProceed?) => NavigateHandler | undefined`. Sem provider e com
  `onProceed`, devolve um handler que só chama `onProceed`; sem provider e sem `onProceed`, `undefined` como
  antes.
- `requestNavigation(href, onProceed?)` no contexto.

Consumidores, todos conferidos com `grep -rn "useGuardedLinkNavigate\|requestNavigation" apps/app`:
`Sidebar.tsx` (passa o callback), `ProfileDropdown.tsx`, `NotificationItem.tsx` e `useUnsavedChangesGuard.ts`
(chamam sem ele, comportamento igual). O `sidebar.tsx` do design-system só é usado pela `apps/app` (layouts
comum e admin, `Navbar.tsx`, `Sidebar.tsx`); a `apps/web` não importa.

## Códigos de erro e i18n

Nenhum `error.code` novo, nenhuma chave nova. Os testes usam as chaves existentes
(`apps.app.shared.unsavedChanges.*`, `components.sidebar.toggle`, `apps.app.shared.profileDropdown.*`).

## Validação

| gate | comando | resultado |
|------|---------|-----------|
| typecheck app | `pnpm --filter app typecheck` | sem erro |
| typecheck design-system | `pnpm --filter @repo/design-system typecheck` | sem erro |
| lint | `pnpm check` | `Checked 1340 files`, sem erro (depois de corrigir 6 apontamentos nos testes novos) |
| testes | `pnpm turbo run test --filter=app --filter=@repo/design-system` | app `189 files / 1715 tests` passaram; design-system `16 / 252` passaram; `9 successful, 9 total` |
| arquivos da tarefa | `npx vitest run` em cada um | `sidebarMobileCloseOnNavigate` 7/7, `unsavedChangesGuard` 20/20, `unsavedDialogFocusOpener` 2/2 |

A contagem da `apps/app` inclui o teste de outra feature que está no mesmo working tree
(`useEmailVerificationCode.test.tsx`).

Checagem de mutação (reverter o trecho, rodar, restaurar), para confirmar que os testes medem o que dizem:

- sem o `onCloseAutoFocus` do `Sheet`: o caso de Escape falha (`1 failed | 6 passed`);
- sem o `showTooltip`: o caso de Escape falha (`1 failed | 6 passed`);
- sem a checagem `CLOSING_CONTAINER`: "origem num diálogo que está fechando" falha (`1 failed | 19 passed`);
- sem `findContainerOpener`: "origem desmontada dentro de um contêiner" falha (`1 failed | 19 passed`);
- com o `UnsavedChangesProvider.tsx` do `HEAD`: os dois casos de `unsavedDialogFocusOpener` falham (`2 failed`).

## Gate de design (`docs/DESIGN.md` §5)

1. Específico: não se aplica, nenhuma tela nova ou layout alterado; a mudança é de foco e fechamento.
2. Evidência: passo pulado, sem referência visual consultada; o padrão seguido é o do Radix (devolver o foco a
   quem abriu).
3. Estados: não se aplica (sem dados).
4. Conteúdo: nenhum texto ou dado de exemplo no markup de produção.
5. Hierarquia: não muda.
6. Limites: nada foi renderizado em navegador. A ordem de desmontagem entre `Sheet` e diálogo, o anel de
   `focus-visible` e o comportamento a 390 px ficam para o `/test`.

## A verificar no `/test`

Nenhum destes foi medido em navegador.

1. **390 × 844, formulário limpo:** tocar numa folha e num subitem fecha o `Sheet`
   (`document.querySelector('[data-slot="sidebar"][data-mobile="true"]')` vira `null`). Inclui o subitem que
   aponta para a URL atual (`/account?tab=profile` estando nela).
2. **390 × 844, formulário alterado, "Sair sem salvar":** navega uma vez, o `Sheet` fecha e o foco termina no
   botão do menu (`document.activeElement.dataset.sidebar === "trigger"`). Coberto no jsdom, mas lá o `Sheet`
   desmonta sem animação; a ordem real de desmontagem entre `Sheet` (saída de 200 ms) e diálogo só aparece no
   navegador.
3. **"Continuar editando" a partir do `Sheet`:** o `Sheet` continua e o foco volta ao item tocado.
4. **Escape com teclado a 390 px:** um Escape só fecha o `Sheet` e o foco vai ao botão do menu (desvio 1).
5. **Desktop, menu recolhido:** o tooltip dos itens continua aparecendo no hover e no foco por teclado, e
   Escape fecha o tooltip. O desvio 1 deixou de montar o tooltip só quando expandido ou no celular, mas o caso
   recolhido não tem teste.
6. **Desktop, "Minha conta" e notificação com formulário alterado, "Continuar editando":** foco no gatilho do
   menu do perfil e no sino. Coberto no jsdom com o Radix real; no navegador o item do menu recebe foco no
   `pointermove`, caminho diferente do jsdom (no teste o foco é posto à mão no item).
7. **Ctrl/Cmd+clique num item do `Sheet`:** abre nova aba e o `Sheet` continua aberto. O mock de `next/link`
   dos testes não reproduz esse caminho.
8. **Anel de foco:** aparece quando o foco volta por teclado e não aparece depois de toque.

## Lacunas de teste conhecidas

- Tooltip do menu recolhido no desktop (item 5 acima).
- Ctrl/Cmd+clique (item 7), que depende do `Link` real do Next.
- Painel admin: os testes montam o `GlobalSidebar` direto; o layout admin usa o mesmo componente, mas não foi
  exercitado.

## Decisões em aberto

Nenhuma bloqueia. O desvio 1 mexe em comportamento compartilhado do design-system (tooltip do
`SidebarMenuButton`) além do que o plano previa; vale o `/review` confirmar que fica nesta tarefa e não vira
achado separado.

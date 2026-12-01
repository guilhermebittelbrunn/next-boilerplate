# Revisão: menu lateral do celular e foco do diálogo de alterações não salvas

Escopo: `packages/design-system/components/ui/sidebar.tsx`,
`apps/app/shared/providers/UnsavedChangesProvider.tsx`, `apps/app/shared/components/ui/Sidebar.tsx` e os
testes `apps/app/__tests__/{sidebarMobileCloseOnNavigate,unsavedChangesGuard,unsavedDialogFocusOpener}.test.tsx`.
O resto do working tree é de outras tarefas da mesma rodada e não entra aqui.

## Branch

`fix/cycle-backlog-2026-12-01`, reutilizada. Foi criada na revisão de `email-code-followups` a partir de
`e0932a1` e leva as tarefas diretas desta rodada do `/cycle`. Regex do `/review`: `branch OK`.

## Revisão: app-shell-nav-and-focus

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `apps/app/__tests__/sidebarMobileCloseOnNavigate.test.tsx:144` e
  `apps/app/__tests__/unsavedDialogFocusOpener.test.tsx:149`: os dois arquivos novos chamavam `cleanup` no
  `afterEach`, que o `apps/app/vitest.setup.ts:6` já roda para todo arquivo (checklist §6). Corrigido: saiu
  o import e a chamada; no primeiro arquivo o `afterEach` ficou só com a restauração do `innerWidth`.

### 🟢 Sugestão / nit

- O seletor `[data-sidebar="trigger"]` aparece em dois lugares: no `onCloseAutoFocus` do `Sheet`
  (`sidebar.tsx:226`) e no `SIDEBAR_TRIGGER` do provider (`UnsavedChangesProvider.tsx:35`). Os dois
  dependem do atributo que o `SidebarTrigger` grava (`sidebar.tsx:298`). Hoje existe um único
  `SidebarTrigger` no app (`Navbar.tsx:27`), então o `querySelector` acha o certo. Se um fork montar um
  segundo, o foco vai para o primeiro na ordem do documento. Fica como está.

### ✅ OK

- Contrato interno: `useGuardedLinkNavigate()` e `requestNavigation` ganharam o `onProceed` opcional. Os
  consumidores são `Sidebar.tsx` (passa o callback), `ProfileDropdown.tsx`, `NotificationItem.tsx` e
  `useUnsavedChangesGuard.ts:34` (chamam sem ele e mantêm o comportamento). Nenhum DTO, action, i18n ou
  `error.code` mudou.
- Ctrl/Cmd+clique: o `linkClicked` do Next retorna antes do `onNavigate` em clique com modificador
  (`next/dist/client/app-dir/link.js:56-58`), então o `closeMobileMenu` não roda e o `Sheet` continua
  aberto. Isso fecha por leitura a afirmação 7 do handoff; o mock de `next/link` dos testes não cobre esse
  caminho, mas o código do Next sim.
- "Sair sem salvar": o `onClick` do `AlertDialogAction` lê o `proceedRef` antes de limpar e chama
  `router.push` antes do `proceed`; "Continuar editando" passa pelo `onOpenChange(false)`, que zera o
  `proceedRef`. Não sobra callback para a próxima navegação.
- `resolveReturnFocusTarget` tenta a origem, depois o abridor resolvido no momento do pedido (o contêiner
  ainda está montado) e por último o botão do menu. A checagem de contêiner fechando se limita a
  `role="dialog"`/`role="menu"`, porque o `TooltipTrigger` também grava `data-state` nos links do menu; o
  comentário diz isso sem citar o fluxo.
- Comentários novos (`sidebar.tsx:222-223`, `:569-571`; provider `:63-65`, `:121-122`) explicam o porquê
  e são autocontidos.
- `packages/design-system/components/ui` está fora do Biome; a indentação de 2 espaços foi mantida.
- `docs/DESIGN.md`: nenhuma tela, token ou movimento mudou. O que pede o §5 (anel de foco, 390 px, ordem
  real de desmontagem) só se vê no browser e está na lista abaixo.

### Decisão: tooltip do `SidebarMenuButton` no design-system

Fica nesta tarefa, num commit próprio `fix(design-system)`.

- O que muda (`sidebar.tsx:569-580`): o `TooltipContent` deixa de ser montado com `hidden` quando o menu
  está expandido ou no celular. Só é montado quando está recolhido no desktop. O `TooltipTrigger` e o botão
  continuam na mesma árvore, então nada remonta.
- Por que é preciso: com o conteúdo montado e escondido, o foco inicial do `Sheet` abre o tooltip, a camada
  invisível entra no `DismissableLayer` e o primeiro Escape fecha essa camada em vez do `Sheet`. Sem a
  correção o critério "Escape fecha o menu e devolve o foco ao botão" não passa; o handoff mediu a
  mutação (`1 failed | 6 passed` sem o `showTooltip`).
- Raio de impacto: o `SidebarMenuButton` só é usado em `apps/app/shared/components/ui/Sidebar.tsx`, que
  serve o layout comum e o admin. A `apps/web` não importa o `sidebar.tsx`. Recolhido no desktop o
  comportamento é o de antes (mesmo conteúdo, mesmas props). Expandido no desktop, o tooltip escondido
  deixava de ser visível e continuava montado; agora não existe, o que também tira a camada invisível do
  Escape no desktop.
- O caso recolhido no desktop não tem teste e vai para o `/test` (item 5).

Os dois trechos do `sidebar.tsx` (foco ao fechar o `Sheet` e tooltip) atendem ao mesmo critério, Escape
fechar o menu e o foco voltar ao botão, e estão no mesmo arquivo. Vão juntos no commit do design-system.

### 👁 Verificar no `/test`

1. Rodar de novo `sidebarMobileCloseOnNavigate.test.tsx` e `unsavedDialogFocusOpener.test.tsx`: a revisão
   tirou o `cleanup` duplicado e não executou a suíte.
2. 390 x 844, formulário limpo: tocar numa folha e num subitem fecha o `Sheet`
   (`document.querySelector('[data-slot="sidebar"][data-mobile="true"]')` vira `null`), inclusive o subitem
   da URL atual (`/account?tab=profile` estando nela).
3. 390 x 844, formulário alterado, "Sair sem salvar": navega uma vez, o `Sheet` fecha e o foco termina no
   botão do menu (`document.activeElement.dataset.sidebar === "trigger"`). No jsdom o `Sheet` desmonta sem
   a saída de 200 ms; a ordem real entre `Sheet` e diálogo é a afirmação de maior risco da tarefa.
4. "Continuar editando" a partir do `Sheet`: o `Sheet` continua aberto e o foco volta ao item tocado.
5. Desktop com o menu recolhido: o tooltip dos itens aparece no hover e no foco por teclado, e Escape o
   fecha. Repro: recolher pelo botão do menu, passar o mouse e depois `Tab` pelos itens.
6. Escape no teclado a 390 px: um Escape só fecha o `Sheet` e o foco vai ao botão do menu.
7. Desktop, "Minha conta" e item de notificação com formulário alterado, "Continuar editando": o foco vai
   ao gatilho do menu do perfil e ao sino. No browser o item recebe foco no `pointermove`, caminho diferente
   do teste.
8. Anel de foco: aparece quando o foco volta por teclado e não aparece depois de toque.
9. Painel admin a 390 px: mesmo comportamento do item 2 (os testes montam o `GlobalSidebar` direto).

## Lacunas de teste

- Tooltip do menu recolhido no desktop: aberta, item 5.
- Ctrl/Cmd+clique: fechada por leitura do `link.js` do Next; sem teste, e não precisa de um.
- Layout admin: aberta, item 9.

## Correções aplicadas

- `apps/app/__tests__/sidebarMobileCloseOnNavigate.test.tsx`: tirados o import de `cleanup` e a chamada no
  `afterEach`.
- `apps/app/__tests__/unsavedDialogFocusOpener.test.tsx`: tirados o import de `cleanup`, o
  `afterEach(cleanup)` e o `afterEach` do import do `vitest`.

## Decisões em aberto

Nenhuma. A do tooltip está decidida acima.

## Gates estáticos

| comando | resultado |
|---------|-----------|
| `pnpm check` | 1340 arquivos, sem correção nem erro (depois do `biome check --write` nos dois testes editados) |
| `pnpm turbo run typecheck --filter=app --filter=@repo/design-system` | 2/2 tasks ok |
| paridade de i18n | não rodada: nenhuma chave mudou; último resultado 7 arquivos / 67 testes |
| varredura de segredo em `docs/features/app-shell-nav-and-focus/` | nada encontrado |

## Plano de commits

Junta os commits 2 e 3 do plano (`analyze/plan.md` §10.3), como ele permite: o `onProceed` e o alvo de
foco estão entrelaçados no `requestNavigation` do `UnsavedChangesProvider.tsx`.

1. `fix(design-system): return focus and first Escape to the mobile sidebar sheet`
   - `packages/design-system/components/ui/sidebar.tsx`
2. `fix(app): close the mobile sidebar on navigation and return focus from the unsaved changes dialog`
   - `apps/app/shared/providers/UnsavedChangesProvider.tsx`
   - `apps/app/shared/components/ui/Sidebar.tsx`
   - `apps/app/__tests__/sidebarMobileCloseOnNavigate.test.tsx`
   - `apps/app/__tests__/unsavedChangesGuard.test.tsx`
   - `apps/app/__tests__/unsavedDialogFocusOpener.test.tsx`
3. `docs(features): app-shell-nav-and-focus`
   - `docs/features/app-shell-nav-and-focus/`

Na ordem da branch, os dois commits de código entram depois dos commits de código de `email-code-followups`
e antes dos commits `docs`/`docs(specs)`; o `docs(features)` vai junto dos outros artefatos no fim.

### Commits realizados

(preenchido pelo orquestrador)

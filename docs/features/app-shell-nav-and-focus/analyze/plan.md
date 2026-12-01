# Plano: app-shell-nav-and-focus

Tarefa direta, sem spec. Junta dois itens da fila autônoma de `specs/reference/AUDIT.md`: o 4,
`mobile-sidebar-close-on-navigate` (`AUDIT.md:903`), e o 5, `unsaved-dialog-focus-fallback` (`AUDIT.md:904`).
Os achados de origem estão em `AUDIT.md:3215` e `:3286` (o `Sheet` que não fecha) e no próprio `:904` (o foco no
`body`). Branch: definida pelo `/review`. Infra: nenhuma.

| item | slug da fila | onde | tamanho |
|------|--------------|------|---------|
| A | `mobile-sidebar-close-on-navigate` | `apps/app` (`Sidebar.tsx`, `UnsavedChangesProvider.tsx`) + `packages/design-system` (`sidebar.tsx`, uma prop) | P |
| B | `unsaved-dialog-focus-fallback` | `apps/app` (`UnsavedChangesProvider.tsx`) | P |

Os dois mexem no `UnsavedChangesProvider.tsx` e se cruzam no mesmo fluxo (sair sem salvar a partir do menu do
celular), por isso viram uma tarefa só. Cada item continua sendo um commit próprio.

---

## Etapa 1: análise

### 1. Contexto, objetivo e corte

**A. O menu lateral do celular não fecha ao navegar.** Abaixo de 768 px o `Sidebar` do design system vira um
`Sheet` controlado por `openMobile` (`packages/design-system/components/ui/sidebar.tsx:84`, `:207-228`). Nada na
app fecha esse estado ao seguir um link: o `GlobalSidebar` (`apps/app/shared/components/ui/Sidebar.tsx:200-213`,
folhas; `:112-124`, subitens) só passa `onNavigate={guardNavigation(url)}`. O `/test` de `unsaved-changes-guard`
mediu a 390 × 844 (`docs/features/unsaved-changes-guard/test/report.md:97-100`): com o formulário limpo, tocar num
item navega e o `Sheet` fica aberto cobrindo a página nova; com o formulário alterado, "Sair sem salvar" navega e o
`Sheet` também fica aberto; "Continuar editando" fecha só o diálogo, o que está certo.

Há um segundo defeito no mesmo caminho, no componente compartilhado. O `Sheet` do celular é aberto pelo
`SidebarTrigger` (`sidebar.tsx:280-305`), que chama `toggleSidebar` e não é um `SheetTrigger`. O Radix Dialog, ao
fechar, cancela o foco padrão e chama `context.triggerRef.current?.focus()`
(`@radix-ui/react-dialog/dist/index.mjs:146-148`, versão 1.1.15 instalada); sem gatilho registrado, nada recebe o
foco e ele cai no `body` quando o conteúdo desmonta. Isso já acontece hoje ao fechar o menu com Escape ou tocando
fora. Depois do item A, aconteceria a cada navegação pelo menu do celular. A correção vai na raiz: o `Sheet` do
`Sidebar` devolve o foco ao `SidebarTrigger`.

Objetivo: no celular, seguir um item do menu fecha o `Sheet` (direto, ou depois de "Sair sem salvar"), "Continuar
editando" mantém o `Sheet` aberto, e quem usa teclado não fica sem foco quando o `Sheet` fecha.

**B. O foco cai no `body` quando a origem do diálogo sumiu.** O diálogo de alterações não salvas abre a partir de
um link, não de um `AlertDialogTrigger`. O provider guarda o elemento ativo em `requestNavigation`
(`apps/app/shared/providers/UnsavedChangesProvider.tsx:66-72`) e, ao fechar, devolve o foco só se ele continuar no
documento (`:81-87`). Quando a origem desmontou, o evento segue para o handler do Radix, que foca o gatilho nulo,
e o foco termina no `body`. Casos reais:

| origem | por que some | onde |
|--------|--------------|------|
| "Minha conta" no menu do perfil | o `DropdownMenu` fecha ao selecionar o item | `apps/app/shared/components/ui/ProfileDropdown.tsx:81-87` |
| item de notificação no sino | o `Popover` fecha ao seguir o link (`report.md:101-104` do mesmo `/test`) | `apps/app/shared/components/notifications/NotificationItem.tsx` |
| item do menu lateral do celular | depois do item A, o `Sheet` fecha em "Sair sem salvar" | `Sidebar.tsx` |

Objetivo: ao fechar o diálogo com a origem fora do documento (ou dentro de um contêiner que está fechando), o foco
vai para quem abriu aquele contêiner: o gatilho do menu do perfil, o sino, o botão do menu lateral. Sem um
contêiner reconhecível, o foco vai para o botão do menu lateral (`[data-sidebar="trigger"]`), que existe e fica
visível nos dois painéis em qualquer largura (`apps/app/shared/components/ui/Navbar.tsx:28`; o `Navbar` está nos
layouts comum e admin).

**Fora de escopo**

- Fechar o `Sheet` quando a navegação vem de fora dele (notificação, perfil, breadcrumb). Esses controles não ficam
  dentro do `Sheet`; com ele aberto, o overlay modal impede tocar neles.
- Ctrl/Cmd+clique (nova aba). O `Link` do Next não chama `onNavigate` nesse caso (`report.md` item 10 do mesmo
  `/test`), então o menu continua aberto, o que é o esperado.
- Mover o foco para o `<main>` da página nova depois de navegar, como faz o menu da landing
  (`apps/web/app/[locale]/components/header/index.tsx:88-99`). No painel, o foco volta ao botão do menu, o
  comportamento padrão de diálogo do Radix. Fica registrado como alternativa em "Perguntas em aberto".
- `aria-controls` no `SidebarTrigger` e o `SidebarRail` (achados separados, `AUDIT.md:2056`).
- O foco que cai no `body` depois de excluir uma linha da tabela (`AUDIT.md:1978`): outro componente, outra causa.

### 1.1 Fontes

`specs/reference/AUDIT.md:903-904` (fila), `:1038-1039` (lotes), `:3215`, `:3286` (achado do `Sheet`);
`docs/features/unsaved-changes-guard/test/report.md:97-104` (medição a 390 px e do sino);
`docs/features/unsaved-changes-guard/analyze/plan.md:503` (D3: provider nos layouts, abaixo do `SidebarProvider`).
Fontes do Radix lidas em `node_modules`: dialog `index.mjs:146-148`, dropdown-menu `index.mjs:68` (o gatilho
publica `aria-controls` com o id do conteúdo enquanto está aberto), popover `index.mjs:92` (o gatilho publica
`aria-controls` sempre). Nenhuma referência inacessível.

### 1.2 Apps, área e modo de produto

| item | app | área | modo `subscription`/`simple` |
|------|-----|------|------------------------------|
| A | `apps/app` + `@repo/design-system` (`sidebar.tsx`) | comum e admin (os dois layouts montam `SidebarProvider` > `UnsavedChangesProvider`: `(common)/layout.tsx:72-73`, `(admin)/admin/layout.tsx:51-52`) | indiferente |
| B | `apps/app` | comum e admin | indiferente |

Sem dependência de plano ou assinatura. Impersonação não muda nada: os dois itens são navegação e foco no cliente.

## 2. Dados (Firestore)

N/A.

## 3. Contrato `@repo/sdk`

N/A.

## 4. API (`apps/api`)

N/A. Nenhum `error.code` novo, nenhuma entrada em `apiErrors`.

## 5. Front-end

### 5.1 Item A: fechar o `Sheet` ao navegar

**Onde fechar.** Duas opções medidas contra o código:

| opção | cobre | falha |
|-------|-------|-------|
| efeito no `GlobalSidebar` que fecha `openMobile` quando `usePathname`/`useSearchParams` mudam | toda navegação, de qualquer origem | item que aponta para a URL atual (o subitem "Perfil" estando em `/account?tab=profile`, caso medido no `report.md` item 9): a URL não muda e o `Sheet` fica aberto; e um efeito que só sincroniza estado derivado de outra mudança de estado |
| callback `onProceed` no `useGuardedLinkNavigate`, chamado quando a navegação de fato segue | clique sem bloqueio e "Sair sem salvar", inclusive para a URL atual; "Continuar editando" não chama | só o que passa pelo guard (é exatamente o menu) |

Adotada a segunda. O contrato do hook ganha um segundo argumento opcional:

```ts
useGuardedLinkNavigate(): (href: string, onProceed?: () => void) => NavigateHandler | undefined
```

- Com provider e sem bloqueio: o handler chama `onProceed?.()` e deixa o `Link` navegar.
- Com provider e bloqueio: `preventDefault()` e `requestNavigation(href, onProceed)`. O provider guarda o callback
  num `ref` e o chama no clique de "Sair sem salvar", depois do `router.push`. Fechar o diálogo de outro jeito
  ("Continuar editando", Escape) descarta o callback.
- Sem provider: devolve `onProceed ? () => onProceed() : undefined`. Sem `onProceed`, nada muda (o teste "sem
  provider" de `unsavedChangesGuard.test.tsx:205-218` continua valendo).

`requestNavigation(href, onProceed?)` ganha o mesmo argumento opcional. O `useUnsavedChangesGuard`
(`apps/app/shared/hooks/useUnsavedChangesGuard.ts`), o `ProfileDropdown` e o `NotificationItem` continuam chamando
sem ele.

No `GlobalSidebar`, `const closeMobileMenu = () => sidebar.setOpenMobile(false)` vai como segundo argumento nas
folhas (`Sidebar.tsx:207`) e, via prop, no `NavBranch` (`:119`). No desktop `openMobile` já é `false` e o `setState`
com o mesmo valor não re-renderiza, então não precisa checar `isMobile`.

O gatilho de grupo (`CollapsibleTrigger` do `NavBranch`, `:87-100`) só abre e fecha o grupo; não navega e não fecha
o `Sheet`.

**Foco ao fechar o `Sheet`.** No `Sidebar` do design system, o `SheetContent` do ramo `isMobile`
(`sidebar.tsx:210`) recebe:

```tsx
onCloseAutoFocus={(event) => {
  event.preventDefault()
  document.querySelector<HTMLElement>('[data-sidebar="trigger"]')?.focus()
}}
```

Vale para todo fechamento do `Sheet` (navegação, Escape, toque fora). Sem `SidebarTrigger` na página, o
`querySelector` dá `null` e o comportamento é o de hoje. `data-sidebar="trigger"` é o atributo que o próprio pacote
publica (`sidebar.tsx:290`). Não há string nova.

### 5.2 Item B: alvo de foco quando a origem sumiu

No provider, `requestNavigation` passa a guardar dois elementos: a origem (como hoje) e o **abridor** do contêiner
em que a origem está, resolvido naquele momento, porque depois que a origem desmonta não há mais ancestral para
consultar.

```ts
function findContainerOpener(origin: HTMLElement): HTMLElement | null {
  const openers = Array.from(document.querySelectorAll<HTMLElement>("[aria-controls]"));
  for (let node = origin.parentElement; node; node = node.parentElement) {
    if (node.id) {
      const opener = openers.find((element) =>
        element.getAttribute("aria-controls")?.split(" ").includes(node.id)
      );
      if (opener) return opener;
    }
  }
  return null;
}
```

A busca compara o atributo em vez de montar seletor, porque os ids do Radix vêm do `useId` do React e têm
caracteres que exigiriam `CSS.escape` (que o jsdom não garante). Ela cobre o menu do perfil e o sino sem conhecer
nenhum dos dois: os gatilhos do Radix publicam `aria-controls` com o id do conteúdo (dropdown `index.mjs:68`,
popover `index.mjs:92`).

Ao fechar (`handleCloseAutoFocus`), a ordem é:

1. a origem, se `isConnected` e fora de um diálogo ou menu fechando
   (`!origin.closest('[role="dialog"][data-state="closed"], [role="menu"][data-state="closed"]')`). O Radix mantém o
   conteúdo montado com `data-state="closed"` durante a animação de saída; sem essa checagem, o foco iria para um
   link do `Sheet` que vai desmontar em seguida. A checagem é restrita a `role="dialog"`/`role="menu"` porque o
   `TooltipTrigger` do `SidebarMenuButton` põe `data-state="closed"` no próprio link do menu;
2. o abridor guardado, se `isConnected`;
3. `[data-sidebar="trigger"]`, se existir;
4. nenhum dos três: não chama `preventDefault`, e fica o comportamento atual do Radix.

Nos casos 1 a 3, `event.preventDefault()` e `target.focus()`. A lógica fica em funções do próprio módulo do
provider, sem arquivo novo (não há segundo consumidor).

**Cruzamento com o item A, a 390 px, "Sair sem salvar" a partir do menu.** O `Sheet` (saída de 200 ms,
`sheet.tsx:64`) e o diálogo fecham quase juntos, e a ordem de desmontagem não é garantida. As duas ordens terminam
no mesmo lugar:

- o diálogo fecha primeiro: a origem está num `role="dialog"` com `data-state="closed"`, não serve; não há
  abridor por `aria-controls`; o provider foca o `SidebarTrigger`. Depois o `Sheet` desmonta e o
  `onCloseAutoFocus` dele foca o mesmo botão;
- o `Sheet` desmonta primeiro: ele foca o `SidebarTrigger`; depois a origem está desconectada e o provider foca o
  mesmo botão.

### 5.3 Rotas, dados, formulários e tabelas

N/A. Nenhuma rota, hook de dados, `queryKey`, formulário ou tabela muda.

### 5.4 i18n e a11y

Nenhuma chave nova; os rótulos do `Sheet` (`components.sidebar.mobileTitle`, `mobileDescription`, `toggle`) já
existem. O ganho de a11y é o próprio objeto da tarefa: WCAG 2.4.3 (ordem de foco) no fechamento do `Sheet` e do
diálogo.

Direção visual: nenhuma mudança de layout. Pelo contrato de `docs/DESIGN.md` (seção de foco, linha 131), o
`SidebarTrigger` já tem `focus-visible` do `Button`; o foco devolvido por teclado mostra o anel, e o devolvido
depois de um toque não mostra, que é o comportamento do navegador para `:focus-visible`.

## 6. Autorização e segurança

N/A. Nada muda na autorização. Sob impersonação, o menu e o diálogo se comportam igual.

## 7. Testes (Vitest)

Todos de componente, em jsdom, no nível mais barato. Nenhum precisa de emulador nem de app de pé.

| arquivo | nível | casos |
|---------|-------|-------|
| `apps/app/__tests__/sidebarMobileCloseOnNavigate.test.tsx` (novo) | componente: `SidebarProvider` > `UnsavedChangesProvider` > `GlobalSidebar` + uma sonda que liga o `useUnsavedChangesGuard(dirty)`; `window.innerWidth = 390` antes do render (o `useIsMobile` lê `innerWidth`, `packages/design-system/hooks/useMobile.ts:9-14`); `matchMedia` stub como em `sidebarActiveQuery.test.tsx:58-65`; `next/navigation` com `useRouter().push` mock | (1) limpo: abrir o `Sheet` pelo `SidebarTrigger`, clicar numa folha, o `dialog` some; (2) idem num subitem de grupo; (3) alterado: clicar na folha abre o `alertdialog` e o `Sheet` continua; "Continuar editando" fecha o diálogo e o `Sheet` continua aberto; (4) alterado: "Sair sem salvar" chama `push` com o destino e o `Sheet` fecha; (5) depois de fechar o `Sheet` com Escape, `document.activeElement` é o `SidebarTrigger`; (6) desktop (`innerWidth = 1024`): clicar numa folha não lança e o menu continua renderizado |
| `apps/app/__tests__/unsavedChangesGuard.test.tsx` (estender) | componente | (7) `onProceed` é chamado uma vez sem bloqueio e não é chamado com bloqueio até "Sair sem salvar"; (8) "Continuar editando" descarta o `onProceed`; (9) sem provider, `guardNavigation(href, onProceed)` devolve handler que chama `onProceed`; (10) origem desmontada dentro de um contêiner com `id` cujo abridor tem `aria-controls`: ao fechar, o foco vai ao abridor; (11) origem desmontada sem abridor, com um botão `data-sidebar="trigger"` na árvore: o foco vai a ele; (12) origem ainda montada mas dentro de `[role="dialog"][data-state="closed"]`: o foco não vai para ela; (13) origem montada e normal: continua recebendo o foco (regressão do comportamento atual) |
| `apps/app/__tests__/profileDropdownAccount.test.tsx` (estender, opcional se o caso 10 cobrir com DOM real do Radix) | componente: `UnsavedChangesProvider` + `ProfileDropdown` + sonda alterada | (14) abrir o menu (`fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false })`, `apps/app/CLAUDE.md`), clicar em "Minha conta", "Continuar editando": o foco está no gatilho do menu |

Clicar num `next/link` sem router montado já é feito em `notificationsBell.test.tsx:196-199`; o desenvolvedor
segue o mesmo padrão. Se o jsdom não aplicar a animação de saída, o `Sheet` desmonta na hora, e os casos 1 a 4
conferem `queryByRole("dialog")` nulo direto (com `waitFor` se o Presence do Radix atrasar).

Os testes existentes que precisam continuar verdes sem mudança: `sidebarActiveQuery.test.tsx`,
`sidebarPersistence.test.tsx`, `sidebarBrand.test.tsx`, `entityFormUnsavedGuard.test.tsx`,
`accountFormsUnsavedGuard.test.tsx`, `notificationsBell.test.tsx`, `profileDropdown*.test.tsx`.

## 8. O que o `/test` vai percorrer

Uma passada de `agent-browser`, painel comum, logado com a credencial de dev de
`.claude/dev-credentials.local.md`:

1. **390 × 844, light, pt-br, formulário limpo.** Abrir o menu, tocar em "Entidades": a página muda e o `Sheet`
   some. Abrir de novo, tocar no subitem "Perfil" do grupo de configurações: idem.
2. **390 × 844, dark, es, formulário alterado** (perfil da conta com o nome editado). Abrir o menu, tocar em
   "Equipo": o diálogo abre por cima do `Sheet`. "Seguir editando": o diálogo fecha, o `Sheet` continua, o foco
   está no item tocado. Tocar de novo, "Salir sin guardar": navega e o `Sheet` some.
3. **Foco por teclado, 390 × 844, en.** Com teclado (Tab até o botão do menu, Enter), entrar no menu, Escape: o
   foco está no botão do menu (`document.activeElement` com `data-sidebar="trigger"`). Repetir o fluxo 2 por
   teclado e conferir o mesmo depois de "Leave without saving".
4. **Desktop 1280, light, pt-br, menu do perfil.** Com o formulário alterado, abrir o menu do perfil, "Minha
   conta", "Continuar editando": o foco está no gatilho do menu do perfil (antes: `body`). Repetir pelo sino de
   notificações: foco no sino.
5. **Desktop, regressão.** Formulário alterado, clicar num item do menu lateral fixo, "Continuar editando": o foco
   volta ao item, como hoje.

O que se mede é texto: `document.activeElement` (tag, `data-sidebar`, `aria-label`) e a presença do
`[data-slot="sidebar"][data-mobile="true"]`. Nada de layout muda, então não há comparação visual entre temas além
de conferir que nada mudou.

**Verificar no `/test`:** a ordem de desmontagem entre o `Sheet` e o diálogo no navegador real (seção 5.2); o jsdom
não reproduz a animação de saída.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Item do menu fecha o menu no celular, com formulário limpo**
  Abaixo de 768 px, tocar numa folha ou num subitem do menu lateral navega e fecha o `Sheet`. Antes desta mudança
  o `Sheet` ficava aberto cobrindo a página nova. Tocar no item que aponta para a URL atual também fecha o `Sheet`,
  mesmo sem a URL mudar.

- [ ] **"Sair sem salvar" fecha o menu no celular**
  Com um formulário alterado, tocar num item do menu abre o diálogo de alterações não salvas por cima do `Sheet`.
  "Sair sem salvar" navega uma vez para o destino e fecha o `Sheet`. Clicar duas vezes rápido no botão não navega
  duas vezes, porque o diálogo fecha no primeiro clique.

- [ ] **"Continuar editando" mantém o menu aberto**
  No mesmo fluxo, "Continuar editando" (ou Escape no diálogo) fecha só o diálogo; o `Sheet` continua aberto, a URL
  não muda e o foco volta ao item tocado. Uma navegação seguinte sem alteração fecha o `Sheet` normalmente, sem
  efeito residual da tentativa anterior.

- [ ] **Abrir o grupo do menu não fecha o menu**
  Tocar no gatilho de um grupo (o que abre e fecha os subitens) não navega e não fecha o `Sheet`. Ctrl/Cmd+clique
  num item abre em nova aba e mantém o `Sheet` aberto, como antes.

- [ ] **Fechar o menu do celular devolve o foco ao botão do menu**
  Ao fechar o `Sheet` por qualquer caminho (navegação, Escape, toque fora), o foco vai para o botão do menu na barra
  superior, em vez de cair no `body`. Página sem esse botão mantém o comportamento atual, sem erro.

- [ ] **Foco depois do diálogo aberto pelo menu do perfil**
  Com formulário alterado, "Minha conta" no menu do perfil abre o diálogo. Ao fechar com "Continuar editando", o
  foco vai para o gatilho do menu do perfil, e não para o `body`. Vale igual para um item de notificação: o foco
  vai para o sino.

- [ ] **Foco depois do diálogo aberto pelo menu do celular**
  A 390 px, depois de "Sair sem salvar" a partir de um item do `Sheet`, o foco termina no botão do menu, qualquer que
  seja a ordem em que o `Sheet` e o diálogo desmontam. O foco nunca fica num link do `Sheet` que está saindo.

- [ ] **Origem ainda presente recebe o foco, como hoje**
  Quando o elemento que abriu o diálogo continua visível (item do menu lateral no desktop, link no corpo da página),
  fechar o diálogo devolve o foco a ele. Sem origem, sem abridor e sem botão de menu, o comportamento é o atual do
  Radix, sem erro no console.

- [ ] **Desktop sem regressão**
  No desktop, seguir um item do menu lateral fixo navega como antes, o menu continua visível e o estado
  expandido/recolhido (cookie `sidebar_state`) não muda. Os dois painéis (comum e admin) se comportam igual.

- [ ] **Temas, idiomas e larguras**
  Os fluxos acima valem em light e dark, em pt-br, en e es, a 390 px e no desktop. Nenhum texto novo aparece e
  nenhum layout muda; o anel de foco aparece quando o foco chega por teclado.

---

## Etapa 2: blueprint

### 10.1 Arquivos

```
packages/design-system/components/ui/sidebar.tsx      (onCloseAutoFocus no SheetContent mobile)
apps/app/shared/providers/UnsavedChangesProvider.tsx  (onProceed + alvo de foco)
apps/app/shared/components/ui/Sidebar.tsx             (closeMobileMenu nas folhas e no NavBranch)
apps/app/__tests__/sidebarMobileCloseOnNavigate.test.tsx   (novo)
apps/app/__tests__/unsavedChangesGuard.test.tsx            (estendido)
apps/app/__tests__/profileDropdownAccount.test.tsx         (estendido, opcional)
```

### 10.2 Pseudo-diffs

`packages/design-system/components/ui/sidebar.tsx` (ramo `isMobile`, `:209-221`):

```diff
       <Sheet open={openMobile} onOpenChange={setOpenMobile} {...props}>
         <SheetContent
           data-sidebar="sidebar"
           data-slot="sidebar"
           data-mobile="true"
           className="..."
           style={...}
           side={side}
+          onCloseAutoFocus={(event) => {
+            event.preventDefault()
+            document.querySelector<HTMLElement>('[data-sidebar="trigger"]')?.focus()
+          }}
         >
```

Um comentário curto é legítimo aqui (regra de `code-comments.md` §2, comportamento de biblioteca não evidente):
o `Sheet` é aberto pelo `SidebarTrigger`, que não é `SheetTrigger`, e o Radix não tem para onde devolver o foco.

`apps/app/shared/providers/UnsavedChangesProvider.tsx`:

```diff
 type UnsavedChangesContextValue = {
     register: (id: string, dirty: boolean) => void;
     isBlocking: boolean;
-    requestNavigation: (href: string) => void;
+    requestNavigation: (href: string, onProceed?: () => void) => void;
 };
+
+const CLOSING_CONTAINER = '[role="dialog"][data-state="closed"], [role="menu"][data-state="closed"]';
+const SIDEBAR_TRIGGER = '[data-sidebar="trigger"]';
+
+function findContainerOpener(origin: HTMLElement): HTMLElement | null { ... }   // 5.2
+
+function resolveReturnFocusTarget(origin: HTMLElement | null, opener: HTMLElement | null) {
+    if (origin?.isConnected && !origin.closest(CLOSING_CONTAINER)) return origin;
+    if (opener?.isConnected) return opener;
+    return document.querySelector<HTMLElement>(SIDEBAR_TRIGGER);
+}

     const returnFocusRef = useRef<HTMLElement | null>(null);
+    const openerRef = useRef<HTMLElement | null>(null);
+    const proceedRef = useRef<(() => void) | null>(null);

-    const requestNavigation = useCallback((href: string) => {
-        returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
+    const requestNavigation = useCallback((href: string, onProceed?: () => void) => {
+        const origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
+        returnFocusRef.current = origin;
+        openerRef.current = origin ? findContainerOpener(origin) : null;
+        proceedRef.current = onProceed ?? null;
         setPendingHref(href);
     }, []);

     const handleCloseAutoFocus = (event: Event) => {
-        const returnTarget = returnFocusRef.current;
-        if (returnTarget?.isConnected) {
+        const returnTarget = resolveReturnFocusTarget(returnFocusRef.current, openerRef.current);
+        if (returnTarget) {
             event.preventDefault();
             returnTarget.focus();
         }
     };

             onOpenChange={(open) => {
                 if (!open) {
                     setPendingHref(null);
+                    proceedRef.current = null;
                 }
             }}

                         <AlertDialogAction
                             onClick={() => {
                                 const href = pendingHref;
+                                const proceed = proceedRef.current;
+                                proceedRef.current = null;
                                 setPendingHref(null);
                                 if (href) {
                                     router.push(href);
+                                    proceed?.();
                                 }
                             }}

 export function useGuardedLinkNavigate() {
     const context = useUnsavedChangesContext();

-    return (href: string) => {
+    return (href: string, onProceed?: () => void) => {
         if (!context) {
-            return;
+            return onProceed ? () => onProceed() : undefined;
         }
         return (event: NavigateEvent) => {
             if (context.isBlocking) {
                 event.preventDefault();
-                context.requestNavigation(href);
+                context.requestNavigation(href, onProceed);
+                return;
             }
+            onProceed?.();
         };
     };
 }
```

Atenção à ordem no `AlertDialogAction`: ler `proceedRef.current` antes de qualquer `setPendingHref(null)`, porque
o `onOpenChange(false)` que o Radix dispara ao clicar no `Action` zera o ref.

O comentário existente em `:79-80` continua verdadeiro e pode ganhar uma linha sobre o abridor, se o
desenvolvedor achar necessário; sem citar o fluxo.

`apps/app/shared/components/ui/Sidebar.tsx`:

```diff
 function NavBranch({
     item,
     isActive,
+    onNavigate,
 }: {
     item: NavMainBranch;
     isActive: (url: string) => boolean;
+    onNavigate: () => void;
 }) {
 ...
-                                            onNavigate={guardNavigation(subItem.url)}
+                                            onNavigate={guardNavigation(subItem.url, onNavigate)}

 export const GlobalSidebar = (...) => {
     const sidebar = useSidebar();
+    const closeMobileMenu = () => sidebar.setOpenMobile(false);
 ...
-                                        <NavBranch isActive={isActive} item={item} key={item.title} />
+                                        <NavBranch isActive={isActive} item={item} key={item.title} onNavigate={closeMobileMenu} />
 ...
-                                                onNavigate={guardNavigation(item.url)}
+                                                onNavigate={guardNavigation(item.url, closeMobileMenu)}
```

O nome da prop `onNavigate` no `NavBranch` espelha o do `Link`; se o Biome reclamar de sombra, `onItemNavigate`.

### 10.3 Ordem de implementação e commits

Um commit por pacote/app, em ordem de dependência:

1. `fix(design-system): return focus to the sidebar trigger when the mobile sheet closes`
   (`sidebar.tsx`).
2. `fix(app): close the mobile sidebar after navigating, including after leaving without saving`
   (`UnsavedChangesProvider.tsx` só a parte do `onProceed`, `Sidebar.tsx`, `sidebarMobileCloseOnNavigate.test.tsx`,
   casos 7 a 9 de `unsavedChangesGuard.test.tsx`).
3. `fix(app): move focus to the container opener when the unsaved changes dialog origin is gone`
   (`UnsavedChangesProvider.tsx` a parte do foco, casos 10 a 14).
4. `docs(features): app-shell-nav-and-focus`.

Se dividir o `UnsavedChangesProvider.tsx` entre os commits 2 e 3 ficar artificial, o `/review` pode juntar 2 e 3
num só commit da app.

### 10.4 Env nova

Nenhuma.

### 10.5 Gates

`pnpm check`, `pnpm --filter app typecheck`, `pnpm --filter @repo/design-system typecheck`, `pnpm --filter app test`, `pnpm --filter @repo/design-system test`.

---

## Perguntas em aberto

Nenhuma bloqueia. Todas foram decididas pela precedência da rodada autônoma (fila, padrão do repo, menor raio).

1. **Onde fechar o `Sheet`: callback no guard ou efeito na mudança de rota?**
   Opções: (a) `onProceed` no `useGuardedLinkNavigate`; (b) efeito no `GlobalSidebar` observando `usePathname`.
   Adotada: (a). Porquê: cobre o item que aponta para a URL atual e o "Sair sem salvar" sem estado derivado, e o
   critério da fila ("inclusive depois de Sair sem salvar; Continuar editando mantém") sai direto do contrato.

2. **Corrigir o foco do `Sheet` no design system agora?**
   Opções: (a) `onCloseAutoFocus` no `SheetContent` do `Sidebar`, em `packages/design-system`; (b) deixar como
   achado no backlog e tratar só o diálogo. Adotada: (a). Porquê: o defeito é do componente compartilhado
   (`cycle-policy` §3, corrigir na raiz), o item A o tornaria frequente, e a mudança é uma prop.

3. **Para onde vai o foco quando a origem sumiu?**
   Opções: (a) abridor do contêiner por `aria-controls`, depois o botão do menu lateral; (b) sempre o `<main>` da
   página (`tabIndex={-1}`), como o menu da landing faz ao seguir um link; (c) sempre o botão do menu lateral.
   Adotada: (a). Porquê: devolve o foco a quem abriu o que sumiu, que é o padrão do Radix e o exemplo da própria
   fila ("o gatilho do menu"); (b) exigiria `tabIndex` no `SidebarInset` e mudaria o ponto de partida do teclado
   também no caso "Continuar editando", em que a página não mudou.

4. **Fechar o `Sheet` no desktop?** `setOpenMobile(false)` é chamado sempre; no desktop o valor já é `false` e o
   React não re-renderiza. Adotada: sem checar `isMobile`. Porquê: menos código, sem efeito observável.

## Pré-requisitos de infra

Nenhum.

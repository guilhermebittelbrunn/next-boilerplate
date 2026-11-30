# Plano: aviso de alterações não salvas nos formulários

- **Spec de origem:** `specs/features/unsaved-changes-guard.md` (status `approved` → `in-progress`)
- **Modo:** `/cycle` autônomo. As decisões seguem a spec, depois o padrão do repo, depois o menor raio de
  impacto, e ficam registradas em "Perguntas em aberto".
- **Estado do disco:** o working tree já traz `organization-event-notifications` e `undo-delete`
  implementadas e não commitadas. Este plano parte desse estado: `NotificationItem.tsx` e `useEntityCrud.tsx`
  estão alterados por elas, e só o primeiro é tocado aqui.

---

## Etapa 1: análise

### 1. Contexto

Quem edita um formulário do painel e clica num item do menu lateral perde o que digitou, sem aviso. Nada no
app observa o estado "alterado" do React Hook Form: a busca por `isDirty`, `beforeunload` e `onNavigate` em
`apps/app` e `packages/design-system` não encontra uso fora dos componentes de notificação, onde
`onNavigate` é uma prop interna com outro sentido (`NotificationItem.tsx:59`).

**Objetivo (corte de MVP da spec, adotado sem mudança):**

1. Formulário alterado e não enviado + clique num link do menu → diálogo do design system "Sair sem
   salvar?" com as opções ficar e sair.
2. Fechar a aba ou recarregar com alterações → aviso nativo do navegador (`beforeunload`).
3. Formulário limpo, ou já salvo → nenhum aviso.
4. O formulário liga o aviso com uma linha. Usam: criar e editar `entity`, perfil e preferências da conta.

**Fora de escopo (da spec):** rascunho automático; botão voltar do navegador; onboarding (a recomendação da
spec é não cobrir, e o layout do onboarding não tem menu).

**Também fora, por decisão deste plano** (ver "Perguntas em aberto"):

- `router.push` disparado por código em geral (troca de idioma no `LanguageSwitcher.tsx:56`, redirecionamento
  pós-salvar). A exceção é o botão "Voltar" do `Footer` nos formulários de `entity`, que é saída explícita
  do formulário e entra no corte (D4).
- Troca de aba dentro da tela de conta (`AccountTabs.tsx:80-90` usa `history.replaceState`, não navega).
  Trocar de aba desmonta o formulário e perde a edição, mas isso é navegação interna da tela, não saída.
- Formulários do admin (`users/create`, `users/edit/[id]`), segurança da conta e convite de membro. Ligar
  neles é uma linha cada; o fork decide.

**Apps impactados:** só `apps/app` e `packages/internationalization`. `packages/sdk`, `apps/api` e `apps/web`
não mudam. `packages/design-system` também não (D1).

**Área do painel:** comum e admin. O provider entra nos dois layouts porque a tela de conta existe nas duas
áreas (`AccountTabs` com `area="admin"`, `AccountTabs.tsx:59`).

**Modo de produto:** indiferente (`subscription` e `simple`). Sem dependência de plano.

### 1.1 Fontes

- Spec `specs/features/unsaved-changes-guard.md` e a nota `specs/reference/research/end-user-experience-gaps.md`.
- Next instalado: `next@16.4.6` (`apps/app/package.json`). A prop `onNavigate` do `Link` existe no tipo
  (`node_modules/.pnpm/next@16.4.6_…/next/dist/client/app-dir/link.d.ts:4-6` e `:170`) e é chamada dentro de
  `linkClicked` (`link.js:51-73`) só depois do filtro de clique com modificador (`link.js:56`). Ctrl/Cmd+clique
  abre aba nova sem passar pelo bloqueio, o que é o comportamento certo: nada se perde.
- Nenhuma referência inacessível.

### 2. Dados (Firestore)

N/A. Nenhuma coleção, campo ou consulta.

### 3. Contrato `@repo/sdk`

N/A.

### 4. API

N/A. Não há validação de borda a espelhar: o aviso é conforto de UI, não regra de autorização.

### 5. Front-end

#### 5.1 Como a navegação acontece hoje (mapa de cada saída)

| Saída | Onde | Mecanismo | Cobertura no MVP |
|-------|------|-----------|------------------|
| Item do menu lateral (folha) | `Sidebar.tsx:194-204` | `next/link` | `onNavigate` → diálogo |
| Subitem do menu lateral | `Sidebar.tsx:110-119` | `next/link` | `onNavigate` → diálogo |
| "Minha conta" no menu do perfil | `ProfileDropdown.tsx:78` | `next/link` | `onNavigate` → diálogo |
| Link de uma notificação | `NotificationItem.tsx:95-101` | `next/link` | `onNavigate` → diálogo |
| Breadcrumb do `Header` | `Header.tsx:34` → `breadcrumb.tsx:51` | `<a href>` cru (carga completa) | `beforeunload` (aviso nativo) |
| Fechar aba, recarregar | navegador | `beforeunload` | aviso nativo |
| "Voltar" do `Footer` (entity) | `create/page.tsx:88`, `EditEntityClient.tsx:140` | `router.push` | `confirmNavigation` → diálogo (D4) |
| Pós-salvar | `create/page.tsx:62`, `EditEntityClient.tsx:83`, `AccountPreferencesForm.tsx:97` | `router.push` | não bloqueia (de propósito) |
| Troca de idioma | `LanguageSwitcher.tsx:56` | `router.push` | fora (registrado) |
| Botão voltar do navegador | navegador | popstate | fora (spec) |

O breadcrumb renderiza `<a>` sem `next/link`, então clicar nele já recarrega a página e cai no
`beforeunload`. Não há o que mudar ali.

#### 5.2 Desenho

Três peças em `apps/app`:

1. **`UnsavedChangesProvider`** (`apps/app/shared/providers/UnsavedChangesProvider.tsx`, `"use client"`):
   guarda o conjunto de formulários alterados (chave por `useId`), o `href` pendente e o diálogo. Expõe pelo
   contexto `register(id, dirty)`, `isBlocking` e `requestNavigation(href)`. Ao confirmar "sair", limpa o
   `href` pendente e chama `router.push(href)`. Como `router.push` não passa por `onNavigate`, a navegação
   confirmada não volta a ser bloqueada.
2. **`useUnsavedChangesGuard(isDirty)`** (`apps/app/shared/hooks/useUnsavedChangesGuard.ts`): a linha que o
   formulário liga. Registra o estado no provider e, só enquanto `isDirty`, adiciona o listener de
   `beforeunload` (o MDN recomenda registrar apenas enquanto houver alteração). Devolve
   `{ confirmNavigation(href) }` para saídas por código, como o "Voltar". Sem provider acima (testes, tela de
   onboarding), o diálogo vira no-op e `confirmNavigation` navega direto; o `beforeunload` continua valendo.
3. **`useGuardedLinkNavigate()`** (no mesmo arquivo do provider): devolve
   `(href) => (event) => { if (isBlocking) { event.preventDefault(); requestNavigation(href); } }`, para a prop
   `onNavigate` dos links. Sem provider, devolve `undefined` e o `Link` segue como hoje.

O diálogo usa o `AlertDialog` controlado que o repo já usa em `TransferOwnershipDialog.tsx:50-76`. O
`AlertDialogCancel` ("Continuar editando") recebe o foco inicial, porque o Radix foca o cancelar ao abrir
(`AccountSecondFactorCodeDialog.tsx:88`), e ficar é a escolha segura. Sair usa `variant="destructive"`
(`apps/app/CLAUDE.md`, seção "Formulários com ações no rodapé").

Foco ao fechar: o diálogo abre a partir de um link e não de um `AlertDialogTrigger`, então o Radix soltaria o
foco no `<body>`. Mesmo tratamento de `TransferOwnershipDialog.tsx:42-47`: guardar `document.activeElement`
quando `requestNavigation` abre o diálogo e devolver o foco a ele no `onCloseAutoFocus`, se o elemento ainda
estiver no documento. Quando o link estava num dropdown já fechado (perfil, notificações), o elemento sumiu e
o foco fica onde o Radix deixar.

**Fonte do "alterado":** `form.formState.isDirty`. Ler o campo no render do componente que chamou `useForm`
inscreve o componente na mudança (proxy do `formState` do RHF).

- Edição de `entity`: `form.reset(entity)` no `useEffect` (`EditEntityClient.tsx:64-76`) troca os valores
  padrão, então o formulário recém-carregado está limpo.
- Perfil e preferências: o mesmo `form.reset(...)` a partir de `account` (`AccountProfileForm.tsx:63-71`,
  `AccountPreferencesForm.tsx:64-71`). Depois de salvar o perfil, `invalidateQueries(account.me)`
  (`useAccountMutations.tsx:26-30`) traz `account` novo, o `reset` roda e o formulário fica limpo. Preferências
  navega no sucesso (`AccountPreferencesForm.tsx:86-100`).
- `isSubmitSuccessful` **não** entra no cálculo: `mutate` não lança, então o RHF marca envio bem-sucedido
  mesmo quando a API responde erro, e o aviso sumiria justamente quando a edição ainda não foi salva.

Impersonação: o formulário continua editável e só o envio é bloqueado (`Footer disabled={isImpersonating}`,
`create/page.tsx:86`). O aviso aparece igual, porque a edição se perde do mesmo jeito.

#### 5.3 Rotas, dados, queryKeys

Nenhuma rota nova, nenhum hook de dados, nenhuma `queryKey`.

#### 5.4 Formulários ligados

| Formulário | Arquivo | Linha nova |
|-----------|---------|------------|
| Criar `entity` | `entities/(pages)/create/page.tsx` | `const { confirmNavigation } = useUnsavedChangesGuard(form.formState.isDirty);` + `onBack={() => confirmNavigation(routes.entities.list.url)}` |
| Editar `entity` | `entities/(pages)/edit/[id]/EditEntityClient.tsx` | idem |
| Perfil da conta | `account/(components)/AccountProfileForm.tsx` | `useUnsavedChangesGuard(form.formState.isDirty);` |
| Preferências da conta | `account/(components)/AccountPreferencesForm.tsx` | idem |

### 5.5 i18n e a11y

Chaves novas em `apps.app.shared.unsavedChanges` (pt-br/en/es), no arquivo novo
`translations/apps/app/shared/unsavedChanges.ts`, com o mesmo padrão de `notifications.ts` em
`translations/apps/app/shared/index.ts:1,23,44,65`. Sem `apiErrors` novo.

A11y: o `AlertDialog` do Radix já entrega `role="alertdialog"`, título e descrição ligados por
`aria-labelledby`/`aria-describedby`, Esc fecha (equivale a ficar) e prende o foco.

### 6. Autorização e segurança

N/A. Nada de autorização muda. O `href` pendente sai sempre de um `Link` ou de uma rota montada pelo próprio
app (`COMMON_ROUTES`), nunca de entrada do usuário, então não abre redirecionamento.

### 7. Testes (Vitest, `apps/app/__tests__/`, jsdom)

| Arquivo | Nível | Prova |
|---------|-------|-------|
| `unsavedChangesGuard.test.tsx` | hook + componente com provider | (a) limpo: `onNavigate` não chama `preventDefault`; (b) alterado: chama, e o diálogo abre com o título do dicionário; (c) "Continuar editando" fecha sem `router.push`; (d) "Sair sem salvar" chama `router.push(href)` uma vez; (e) `beforeunload` despachado com o formulário alterado sai com `defaultPrevented`, e limpo não; (f) desmontar o formulário remove o listener e libera o bloqueio; (g) sem provider, `confirmNavigation` navega direto e `useGuardedLinkNavigate` devolve `undefined`. Mock de `next/navigation` (`useRouter`) e de `@repo/internationalization/client`. |
| `entityFormUnsavedGuard.test.tsx` (opcional se o anterior cobrir o "Voltar") | componente | Na criação de `entity`, digitar no nome e clicar em "Voltar" abre o diálogo em vez de navegar. |

Os testes atuais que renderizam `GlobalSidebar`, `ProfileDropdown`, `NotificationItem` e os formulários de
conta sem provider (`sidebarActiveQuery.test.tsx`, `profileDropdownAccount.test.tsx`,
`accountProfileFormEmail.test.tsx`, `accountPreferencesForm.test.tsx` e outros) têm de continuar passando sem
mudança. É isso que obriga o hook a ser no-op sem provider. A paridade de i18n já é coberta pelo teste
existente do pacote de traduções.

Nenhum teste com emulador: não há infra no objeto do teste.

### 8. O que o `/test` vai percorrer

Rodar com `pnpm --filter app build && start` quando houver dúvida entre `next dev` e produção (o
`onNavigate` é do cliente e deve se comportar igual, mas a política manda conferir).

1. **Editar `entity`** → mudar o nome → clicar em outro item do menu → diálogo abre. "Continuar editando":
   texto preservado, URL igual. Repetir e "Sair sem salvar": navega.
2. **Criar `entity`** → digitar algo → "Voltar" → diálogo. Sem digitar → "Voltar" navega direto.
3. **Salvar e sair:** editar, salvar (volta à lista), clicar no menu: sem diálogo.
4. **Aviso falso (risco da spec):** abrir cada um dos 4 formulários sem tocar em nada e clicar no menu. Nenhum
   diálogo. Atenção ao `HookFormDateInput` e ao `HookFormImageUpload`, que podem escrever no campo ao montar.
5. **Recarregar:** com alteração, F5 mostra o aviso nativo; sem alteração, não. Também o clique no breadcrumb.
6. **Perfil:** alterar o nome, salvar, esperar o toast, clicar no menu: sem diálogo. Alterar e clicar em
   "Minha conta" no menu do perfil: diálogo.
7. **Notificação:** com formulário alterado, abrir o sino e clicar num link de notificação: diálogo.
   Registrar se a notificação foi marcada como lida mesmo escolhendo ficar (o `onClick` roda antes do
   `onNavigate`, `link.js:309`).
8. **Admin:** `/admin/account`, aba perfil, alterar e clicar no menu do admin: diálogo.
9. **Mobile:** menu lateral em `Sheet`. Com alteração, tocar num item: o diálogo precisa ficar visível e
   operável por cima (ou depois) do sheet.
10. **Ctrl/Cmd+clique** num item do menu com alteração: abre aba nova sem diálogo.
11. Light + dark, 3 idiomas (título, descrição, botões), e o gate de 6 perguntas do `DESIGN.md`.

Nada depende de infra externa. Dado de QA: um registro `entity` criado no emulador, nome identificável
(`qa-unsaved-guard`).

### 9. Critérios de aceite (rascunho para o `/test`, formato §9.1)

```markdown
# Critérios de Aceite (Checklist)

- [ ] **Menu com formulário alterado abre o diálogo**
  Na edição de uma entity, mudar o nome e clicar em outro item do menu lateral abre "Sair sem salvar?" e não
  navega. "Continuar editando" fecha o diálogo e mantém o texto e a URL; Esc tem o mesmo efeito.

- [ ] **Sair sem salvar navega uma vez**
  Escolher "Sair sem salvar" leva ao destino do link clicado, sem um segundo diálogo e sem dupla navegação.
  O formulário de origem desmonta e o aviso de recarregar deixa de valer.

- [ ] **Formulário limpo ou salvo não avisa**
  Abrir criar/editar entity, perfil e preferências sem tocar em nada e clicar no menu não mostra diálogo.
  Depois de salvar com sucesso, o menu também não mostra; depois de salvar com erro da API, mostra.

- [ ] **Recarregar e fechar a aba**
  Com alteração, recarregar ou clicar no breadcrumb mostra o aviso nativo do navegador. Sem alteração, nada
  aparece. Em celular o navegador pode não exibir o aviso, o que é limitação documentada pelo MDN.

- [ ] **Voltar do formulário de entity**
  Com alteração, "Voltar" abre o diálogo; sem alteração, vai direto para a lista.

- [ ] **Outras saídas por link**
  "Minha conta" no menu do perfil e o link de uma notificação também abrem o diálogo com formulário alterado.

- [ ] **Área admin**
  Na conta do admin, a aba perfil alterada bloqueia o menu do admin do mesmo jeito.

- [ ] **Abrir em nova aba não bloqueia**
  Ctrl/Cmd+clique num item do menu abre a aba nova sem diálogo e sem perder a edição.

- [ ] **Copy e tema**
  Título, descrição e botões aparecem traduzidos em pt-br, en e es; o diálogo é legível em light, dark e
  mobile, com o botão de sair em estilo destrutivo e o foco inicial em "Continuar editando".
```

---

## Etapa 2: blueprint

### 10.1 Contrato e rota

N/A (sem SDK e sem API).

### 10.2 Árvore de arquivos

```
apps/app/shared/providers/UnsavedChangesProvider.tsx   (novo)  provider + diálogo + useGuardedLinkNavigate
apps/app/shared/hooks/useUnsavedChangesGuard.ts        (novo)  hook do formulário
apps/app/app/[locale]/(authenticated)/(common)/layout.tsx           (alterado) monta o provider
apps/app/app/[locale]/(authenticated)/(admin)/admin/layout.tsx      (alterado) monta o provider
apps/app/shared/components/ui/Sidebar.tsx              (alterado) onNavigate nos 2 links
apps/app/shared/components/ui/ProfileDropdown.tsx      (alterado) onNavigate em "Minha conta"
apps/app/shared/components/notifications/NotificationItem.tsx   (alterado) onNavigate no link
apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/create/page.tsx         (alterado)
apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/edit/[id]/EditEntityClient.tsx (alterado)
apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountProfileForm.tsx     (alterado)
apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm.tsx (alterado)
apps/app/__tests__/unsavedChangesGuard.test.tsx        (novo)
packages/internationalization/translations/apps/app/shared/unsavedChanges.ts (novo)
packages/internationalization/translations/apps/app/shared/index.ts          (alterado)
```

### 10.3 Esqueleto do provider

```tsx
"use client";

type UnsavedChangesContextValue = {
    register: (id: string, dirty: boolean) => void;
    isBlocking: boolean;
    requestNavigation: (href: string) => void;
};

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(null);

export function UnsavedChangesProvider({ children }: { readonly children: ReactNode }) {
    const router = useRouter();
    const { dictionary } = getDictionary();
    const unsavedChangesCopy = dictionary.apps.app.shared.unsavedChanges;
    const [dirtyIds, setDirtyIds] = useState<ReadonlySet<string>>(new Set());
    const [pendingHref, setPendingHref] = useState<string | null>(null);
    const returnFocusRef = useRef<HTMLElement | null>(null);

    const register = useCallback((id: string, dirty: boolean) => {
        setDirtyIds((current) => {
            if (current.has(id) === dirty) return current;
            const next = new Set(current);
            dirty ? next.add(id) : next.delete(id);
            return next;
        });
    }, []);

    const requestNavigation = useCallback((href: string) => {
        returnFocusRef.current = document.activeElement as HTMLElement | null;
        setPendingHref(href);
    }, []);

    const value = useMemo(
        () => ({ register, isBlocking: dirtyIds.size > 0, requestNavigation }),
        [register, dirtyIds, requestNavigation]
    );

    return (
        <UnsavedChangesContext.Provider value={value}>
            {children}
            <AlertDialog open={pendingHref !== null} onOpenChange={(open) => !open && setPendingHref(null)}>
                <AlertDialogContent onCloseAutoFocus={/* devolve o foco se returnFocusRef ainda está no DOM */}>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{unsavedChangesCopy.title}</AlertDialogTitle>
                        <AlertDialogDescription>{unsavedChangesCopy.description}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{unsavedChangesCopy.stay}</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() => {
                                const href = pendingHref;
                                setPendingHref(null);
                                if (href) router.push(href);
                            }}
                        >
                            {unsavedChangesCopy.leave}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </UnsavedChangesContext.Provider>
    );
}

export function useUnsavedChangesContext() {
    return useContext(UnsavedChangesContext);
}

export function useGuardedLinkNavigate() {
    const context = useUnsavedChangesContext();
    if (!context) return () => undefined;
    return (href: string) => (event: { preventDefault: () => void }) => {
        if (context.isBlocking) {
            event.preventDefault();
            context.requestNavigation(href);
        }
    };
}
```

`AlertDialogAction` já aceita `variant` (`packages/design-system/components/ui/alert-dialog.tsx:152-165`).

### 10.4 Esqueleto do hook

```ts
export function useUnsavedChangesGuard(isDirty: boolean) {
    const id = useId();
    const router = useRouter();
    const context = useUnsavedChangesContext();
    const register = context?.register;

    useEffect(() => {
        register?.(id, isDirty);
        return () => register?.(id, false);
    }, [register, id, isDirty]);

    useEffect(() => {
        if (!isDirty) return;
        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            // Chrome e Edge antigos só mostram o aviso com returnValue preenchido.
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", handleBeforeUnload);
        return () => window.removeEventListener("beforeunload", handleBeforeUnload);
    }, [isDirty]);

    const confirmNavigation = (href: string) => {
        if (isDirty && context) {
            context.requestNavigation(href);
            return;
        }
        router.push(href);
    };

    return { confirmNavigation };
}
```

`useGuardedLinkNavigate` sem provider devolve uma fábrica que produz `undefined`; o `Link` aceita
`onNavigate={undefined}`.

### 10.5 Pseudo-diffs

`(common)/layout.tsx` e `(admin)/admin/layout.tsx`:

```diff
 <SidebarProvider defaultOpen={await resolveSidebarDefaultOpen()}>
-    <SidebarCommon>
-        ...
-    </SidebarCommon>
+    <UnsavedChangesProvider>
+        <SidebarCommon>
+            ...
+        </SidebarCommon>
+    </UnsavedChangesProvider>
 </SidebarProvider>
```

`Sidebar.tsx` (folha e subitem):

```diff
+const guardNavigation = useGuardedLinkNavigate();
 <Link
     aria-current={...}
     href={item.url}
+    onNavigate={guardNavigation(item.url)}
 >
```

No `NavBranch`, o hook é chamado dentro do próprio componente (o `href` é `subItem.url`).

`ProfileDropdown.tsx:78`:

```diff
-<Link href={withLocalePath(locale, accountPath)}>
+<Link href={accountHref} onNavigate={guardNavigation(accountHref)}>
```

`NotificationItem.tsx:95`: `onNavigate={guardNavigation(href)}` ao lado do `onClick={followLink}` existente.
O nome `onNavigate` já é usado como prop do componente (`NotificationItem.tsx:59`), então a variável local
do hook se chama `guardNavigation` para não sombrear.

`create/page.tsx`:

```diff
+const { confirmNavigation } = useUnsavedChangesGuard(form.formState.isDirty);
 ...
-onBack={() => router.push(routes.entities.list.url)}
+onBack={() => confirmNavigation(routes.entities.list.url)}
```

`EditEntityClient.tsx`: mesma mudança (`:140-142`). `AccountProfileForm.tsx` e `AccountPreferencesForm.tsx`:
só `useUnsavedChangesGuard(form.formState.isDirty);` logo depois do `useForm`.

### 10.6 i18n

```ts
export const unsavedChangesTranslations = {
    "pt-br": {
        title: "Sair sem salvar?",
        description: "As alterações feitas neste formulário ainda não foram salvas e serão perdidas.",
        stay: "Continuar editando",
        leave: "Sair sem salvar",
    },
    en: {
        title: "Leave without saving?",
        description: "Your changes to this form have not been saved and will be lost.",
        stay: "Keep editing",
        leave: "Leave without saving",
    },
    es: {
        title: "¿Salir sin guardar?",
        description: "Los cambios en este formulario aún no se han guardado y se perderán.",
        stay: "Seguir editando",
        leave: "Salir sin guardar",
    },
};
```

Entra em `appSharedTranslations[locale].unsavedChanges` nos três idiomas. Usar a skill `/i18n-sync`.

### 10.7 Ordem de implementação e de commit

Sem SDK e sem API. Ordem: `apps/app` (provider + hook + teste; depois links; depois formulários) →
`packages/internationalization`. Sugestão de commits:

1. `feat(app): add unsaved changes guard provider and hook` (provider, hook, layouts, teste)
2. `feat(app): guard sidebar, profile and notification links` (Sidebar, ProfileDropdown, NotificationItem)
3. `feat(app): enable unsaved changes guard on entity and account forms`
4. `feat(internationalization): add unsaved changes dialog copy`
5. `docs(features): unsaved-changes-guard`

Como o app depende da chave nova para compilar, o commit 4 pode subir antes do 1 se o revisor preferir que
cada commit passe no `typecheck`.

`NotificationItem.tsx` já está alterado no working tree por `organization-event-notifications`. O commit 2
precisa entrar depois do commit daquela feature, ou separar o trecho com `git add -p`.

### 10.8 Env e config

Nenhuma. Nenhum pré-requisito de infra.

---

## Decisões adotadas

| # | Decisão | Alternativa descartada | Por quê |
|---|---------|------------------------|---------|
| D1 | Provider, hook e diálogo ficam em `apps/app`; o design system não muda | Peça de bloqueio no `packages/design-system` (como a spec sugere) | `packages/design-system/package.json` não declara `next`, e o bloqueio precisa de `useRouter`. O diálogo é composição do `AlertDialog` que já existe. A política (§2) põe escopo em `apps/*`. Também tira `components/ui/index.ts` da contenção da spec. |
| D2 | Interceptar com `Link onNavigate` (Next 16.4.6) | Patch em `history.pushState`, listener global de clique em `<a>`, ou `window.navigation` | `onNavigate` é a API documentada do `Link` para este caso, só roda em navegação client-side e já respeita clique com modificador. As outras dependem de interno do router ou de API de navegador sem suporte geral. |
| D3 | Provider montado nos dois layouts do painel | Provider dentro do `GlobalSidebar` | O `GlobalSidebar` não consome um provider que ele próprio renderiza; nos layouts, sidebar, navbar e páginas ficam todos abaixo. |
| D4 | `router.push` por código fica de fora, exceto o "Voltar" do `Footer` de `entity` | Cobrir todo `router.push` (wrapper do router) | O "Voltar" é saída explícita do formulário e custa duas linhas. Envolver o router inteiro bloquearia o redirecionamento pós-salvar e a troca de idioma, que têm semântica própria. |
| D5 | Fonte do estado é só `isDirty` | `isDirty && !isSubmitSuccessful` | `mutate` não lança, então o RHF marca sucesso mesmo com erro da API e o aviso sumiria com a edição não salva. |
| D6 | Formulários ligados: criar/editar `entity`, perfil, preferências | Todos os formulários do painel | Corte da spec. Os demais ficam a uma linha de distância. |
| D7 | Onboarding fora | Cobrir | Recomendação da spec; o onboarding fica fora dos layouts com provider. |

## Perguntas em aberto

1. **Peça reaproveitável no design system?** A spec põe "peça reaproveitável de bloqueio e o diálogo" no
   `packages/design-system`. Opções: (a) tudo em `apps/app`; (b) diálogo apresentacional no design system e
   bloqueio no app; (c) tudo no design system com `next` como dependência. **Adotada:** (a). O design system
   não depende de `next`, o diálogo é só `AlertDialog` com quatro textos, e a política do `/cycle` prefere
   escopo em `apps/*`.
2. **Cobrir `router.push` por código?** A spec deixa para o `/analyze`. Opções: (a) nada; (b) só o "Voltar"
   dos formulários; (c) todo `router.push`. **Adotada:** (b), pelo motivo de D4.
3. **Ligar também nos formulários do admin** (`users/create`, `users/edit/[id]`) **e na segurança da conta?**
   **Adotada:** não, porque estão fora do corte da spec. Ficam a uma linha cada.
4. **Troca de aba na tela de conta perde a edição sem aviso.** É navegação interna (`history.replaceState`).
   **Adotada:** fora do corte. Se você quiser, vira spec ou achado no backlog; o hook já expõe o que seria
   preciso.
5. **Notificação marcada como lida mesmo quando a pessoa escolhe ficar.** O `onClick` do `Link` roda antes do
   `onNavigate`. **Adotada:** aceitar; marcar como lida não perde dado.

## Pré-requisitos de infra

Nenhum.

# Plano: Área logada com cabeçalho de site no modo single

- **Spec:** [`spec.md`](../spec.md)
  (o `/spec --close` move para `../spec.md` na entrega).
- **Rodada:** passo 2 do `/cycle`, autônoma, na branch `feat/app-layout-single-domain`. As decisões que a spec não
  tomou estão em "Perguntas em aberto", cada uma com a opção adotada, a descartada e o motivo.
- **Herança:** a flag `NEXT_PUBLIC_APP_LAYOUT`, `isSingleLayout()`, `commonHomePath` e `APP_ZONE_LOCALE_SEGMENTS`
  vêm de [`app-layout-single-domain`](../../app-layout-single-domain/analyze/plan.md), já commitada nesta branch.
- **Decisões do usuário que este plano não reabre:** no `single`, a área comum troca a barra lateral por um cabeçalho
  no estilo da landing (logo, Início, CRUDs, Configurações, sino, idioma, avatar), validado em protótipo em
  2026-12-17; o admin dá suporte pelo mesmo seletor de contexto do `split` (Ambiente + "Atuando como"), no cabeçalho,
  sem banner; o `/admin` mantém a barra lateral; o `split` não muda; "Voltar ao site" fica para
  `landing-session-awareness`.
- **Fontes externas:** nenhuma. A spec não aponta link; o protótipo foi descrito em texto pelo usuário.

---

# Etapa 1: Análise

## 1. Contexto

### Problema e valor

No `single`, quem sai da landing e entra na área logada cai num painel com barra lateral recolhível, ícones e cara de
back-office. Para um produto com duas ou três telas a troca visual é maior do que o produto pede. O cabeçalho de site
mantém a moldura da landing e usa as mesmas rotas que a barra lateral já lista.

### Corte de MVP (o da spec, sem mudança)

1. No `single`, a área comum mostra um cabeçalho com logo, Início, os itens de `useCommonNavRoutes()` (Playground,
   Entidades, Equipe atrás da flag) e Configurações, mais sino, idioma e menu do avatar. Sem barra lateral.
2. As abas de Configurações continuam as telas de hoje (`/account?tab=…`), com Assinatura só em `subscription`.
3. Equipe só aparece com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED=true`, como na barra lateral.
4. O admin vê no cabeçalho o seletor de Ambiente (Administração / Área do usuário) e, na área do usuário, o "Atuando
   como". É o `PanelNavbarControls` de hoje, com o somente leitura e o aviso das telas com ação.
5. O `/admin` mantém a barra lateral nos dois modos.
6. No `split`, nada muda.
7. A navegação funciona no celular (menu recolhido), nos dois temas e nos três idiomas.

### Fora de escopo

- Cabeçalho também no `split` (seria outra flag).
- "Voltar ao site" e qualquer link da área logada para a landing. O cabeçalho fica com o lugar previsto (seção 5.6),
  sem o item.
- Botão de tema no cabeçalho. A spec e o protótipo não o listam; o tema continua em Configurações > Preferências
  (`AccountPreferencesForm.tsx` usa `useTheme`). Ver pergunta 3.
- Link de pular para o conteúdo. O `split` também não tem; `<nav>` e `<main>` como landmarks atendem o WCAG 2.4.1.
  Ver pergunta 8.
- Recolher itens medindo a largura (`ResizeObserver`). O MVP usa limite fixo de itens e breakpoint (seção 5.3).

### Apps impactados

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | ramo `single` no layout comum, componente de cabeçalho novo, prop `compact` no `PanelNavbarControls`, rótulo da área comum por modo |
| `apps/web` | nenhum |
| `packages/internationalization` | 1 chave em `navbar` e um bloco novo `apps.app.shared.topNavigation`, nos 3 idiomas |
| `packages/next-config`, `design-system` | nenhum |
| Docs | `AUTH-SSO.md` (tabela do arranjo), `AUTH-PANEL.md` §9, `apps/app/CLAUDE.md` (barra fixa), `FORKING.md` (um domínio só) |
| Infra/env | nenhuma |

- **Área do painel:** comum. O admin só aparece na área comum quando personifica (`(common)/layout.tsx:50-56`
  redireciona o admin sem alvo para `/admin`). O layout do admin não é tocado.
- **Modos:** `NEXT_PUBLIC_APP_LAYOUT` decide o layout (só `single` muda). `NEXT_PUBLIC_PRODUCT_MODE` continua decidindo
  só a aba Assinatura, dentro de `useCommonNavRoutes()` (`routes.tsx:67-74`).
- **Assinatura/plano:** não depende.
- **Genérico × específico:** o componente de cabeçalho recebe rotas por prop (como o `GlobalSidebar`) e fica em
  `apps/app/shared/components/ui/`. A lista de itens da área comum fica no grupo `(common)`, ao lado de `sidebar.tsx`.
- **Contrato das zonas:** nenhuma rota nova. Todo item do cabeçalho aponta para um segmento que já está em
  `APP_ZONE_LOCALE_SEGMENTS` (`dashboard`, `playground`, `entities`, `organization`, `account`;
  `packages/next-config/app-layout.ts:42-57`). `appZoneContract.test.ts` não muda.

## 1.1 Fontes

| Fonte | Lida? | O que trouxe |
|-------|-------|--------------|
| Spec `single-layout-top-navigation` | sim | corte, riscos, rótulo "Área do usuário" |
| Plano e handoff de `app-layout-single-domain` | sim | `commonHomePath`, rota alias `dashboard`, contrato das zonas |
| Spec `landing-session-awareness` | sim (trechos) | "Voltar ao site" entra no cabeçalho do `single` e no menu do avatar (`landing-session-awareness.md:27-28,74`) |
| Protótipo de 2026-12-17 | descrito pelo orquestrador | ordem dos itens: logo, Início, CRUDs, Configurações, sino, idioma, avatar; seletor do admin no cabeçalho |

Referências não lidas: nenhuma.

## 1.2 O que já existe (evidência)

| Peça | Onde | Uso no cabeçalho |
|------|------|------------------|
| Layout comum com barra lateral | `(common)/layout.tsx:71-81` | ganha um ramo `single`; o ramo atual fica byte a byte igual |
| Itens da área comum | `(common)/routes.tsx:17-83` (`useCommonNavRoutes`) | mesma lista, sem alteração |
| Início por modo | `(common)/paths.ts:11-14` (`COMMON_ROUTES.root`, `buildPath("/")`) + `localePath.ts:8-24` | `/{locale}/dashboard` no `single` |
| Tipo `NavItem` (folha × grupo) | `shared/components/ui/Sidebar.tsx:54-68` | mesmo tipo |
| Ativo por URL e query | `shared/lib/navActive.ts:7-29` (`isNavUrlActive`) | mesma regra para folha e subitem |
| Grupo como menu suspenso | `Sidebar.tsx:96-135` (barra lateral recolhida abre o grupo em `DropdownMenu`, com `aria-current` no subitem) | precedente de Configurações no cabeçalho |
| Navegação protegida por formulário alterado | `UnsavedChangesProvider.tsx:199-215` (`useGuardedLinkNavigate(href, onProceed)`) | todo link do cabeçalho passa por ele |
| Barra do topo atual | `shared/components/ui/Navbar.tsx:15-37` | estilo (`sticky h-14 border-b bg-background/90 backdrop-blur-md`) e `data-panel-navbar` |
| Seletores do admin | `shared/components/ui/PanelNavbarControls.tsx:25-284` | reaproveitado; ganha `compact` |
| Menu do avatar | `shared/components/ui/ProfileDropdown.tsx:33-124` | sem alteração |
| Sino | `shared/components/notifications/NotificationsBell.tsx:25` | sem alteração |
| Idioma | `shared/components/ui/LanguageSwitcher.tsx:33-57` | sem alteração |
| Marca (logo ou inicial) | `Sidebar.tsx:208-225` + `getBrand()` | mesma marcação no cabeçalho |
| Cabeçalho da landing | `apps/web/app/[locale]/components/header/index.tsx:36-39,143-318` | referência de forma: `NavigationMenu` no desktop, botão de menu à direita, breakpoint por quantidade de itens (`FULL_BAR_FROM`) |
| Sheet (Radix Dialog) | `packages/design-system/components/ui/sheet.tsx:47-87` | menu recolhido; já é o que a barra lateral usa no celular (`sidebar.tsx:210`) |
| Troca de ambiente navega para a home do modo | `AuthRequestPanelContext.tsx:228-233` (`withLocalePath(locale, role === ADMIN ? "/admin" : "/")`) | no `single` cai em `/{locale}/dashboard`, já com o cabeçalho |
| Aviso de somente leitura | `ImpersonationReadOnlyNotice.tsx:19` usado em 6 telas comuns | fica nas páginas, não no layout; nada muda |
| Folga de rolagem sob barra fixa | `app/layout.tsx:74` (`has-[[data-panel-navbar]]:scroll-pt-20`) | o cabeçalho publica `data-panel-navbar` e tem 56 px (< 80) |

**Lacuna:** não existe variante de layout sem barra lateral para a área comum, e o `PanelNavbarControls` só mostra os
dois seletores lado a lado a partir de `md` (`PanelNavbarControls.tsx:195,259`), o que não cabe num cabeçalho que
também carrega os itens de navegação.

## 2. Dados (Firestore)

N/A. Nenhuma coleção, campo, consulta ou regra muda.

## 3. Contrato `@repo/sdk`

N/A.

## 4. API (`apps/api`)

N/A. Nenhuma rota, guard ou `error.code` novo. A regra de somente leitura da impersonação continua no guard
(`docs/AUTH-PANEL.md` §5, item 9).

## 5. Front-end (`apps/app`)

### 5.1 O layout comum por modo

`(common)/layout.tsx` mantém tudo até a linha 69 (Arcjet, redirect do admin sem alvo, e-mail não verificado,
onboarding). No retorno, escolhe a moldura por `isSingleLayout()`:

- `split`: o JSX atual, sem tocar (`SidebarProvider` → `UnsavedChangesProvider` → `SidebarCommon` → `Navbar` +
  `EmailNotVerifiedNotice` + `children`).
- `single`: `UnsavedChangesProvider` → `div.flex.min-h-svh.flex-col.bg-background` → `TopNavigationCommon` (com
  `notifications={<NotificationsBell />}`) → `<main className="relative flex w-full flex-1 flex-col">` com
  `EmailNotVerifiedNotice` e `children`.

No `single` o layout não chama `resolveSidebarDefaultOpen()` nem monta `SidebarProvider`: nada da área comum usa
`useSidebar()` fora de `Sidebar.tsx` e `Navbar.tsx` (busca por `useSidebar|SidebarTrigger` em `apps/app`). O
`UnsavedChangesProvider` só consulta `SIDEBAR_TRIGGER_SELECTOR` no DOM como último recurso de foco
(`UnsavedChangesProvider.tsx:76`) e não depende do contexto da barra.

O `<main>` sai do layout porque é o `SidebarInset` que o renderiza hoje (`sidebar.tsx:342-353`). O cabeçalho fica
fora do `<main>`, como landmark próprio. Nenhuma página comum renderiza `<main>` (busca por `<main` em `apps/app`:
só telas fora de `(common)`).

O `generateMetadata` do layout (`layout.tsx:26-37`) passa a usar o rótulo da área por modo (seção 5.5): "Área do
usuário | Marca" no `single`, "Painel do usuário | Marca" no `split`.

### 5.2 Anatomia do cabeçalho

Desktop, da esquerda para a direita:

```
[marca] [Início] [Playground] [Entidades] [Equipe] [Configurações ▾] [Mais ▾]?    [Área do usuário · Fulano ▾]? [sino] [idioma] [avatar]
```

Celular (390 px):

```
[marca]                      [Fulano ▾]? [sino] [avatar] [☰]
```

- **Marca:** `next/link` para `commonHomePath(locale)`, com a mesma marcação da barra lateral (`Avatar` com
  `brand.logoUrl` ou a inicial em `bg-primary`, `Sidebar.tsx:210-219`). O nome da marca aparece a partir de `sm`
  (`hidden sm:inline`, `truncate`). `aria-label` vem do Início traduzido somado ao nome; ver seção 5.4.
- **Início:** `COMMON_ROUTES(dictionary, locale).root` (`paths.ts:11-14`), que já resolve
  `/{locale}/dashboard` no `single`. Entra só no cabeçalho, não em `useCommonNavRoutes()`, para a barra lateral do
  `split` não ganhar um item.
- **Folhas** (Playground, Entidades, Equipe): `NavigationMenuLink` com `next/link`, estilo de botão `ghost` `sm`
  como na landing (`header/index.tsx:192-209`). Só texto no desktop; o ícone de cada `NavItem` aparece no menu
  recolhido.
- **Grupo** (Configurações): `DropdownMenu` com os subitens, igual à barra lateral recolhida
  (`Sidebar.tsx:96-135`): rótulo do grupo no topo do menu, `aria-current="page"` no subitem ativo.
- **"Mais":** aparece só quando há mais folhas que o limite (seção 5.3); `DropdownMenu` com as excedentes.
- **Seletor do admin:** `PanelNavbarControls compact` (seção 5.5). Renderiza `null` para usuário comum
  (`PanelNavbarControls.tsx:170-172`), então não reserva espaço.
- **Sino:** o `notifications` passado pelo layout, como no `Navbar` hoje.
- **Idioma:** `LanguageSwitcher icon` com o mesmo `iconButtonProps` do `Navbar` (`Navbar.tsx:16-19`). Na barra a
  partir de `sm`; abaixo disso, dentro do menu recolhido.
- **Avatar:** `ProfileDropdown` sem props (o `accountPath` padrão é `/account`).
- **Botão de menu:** só abaixo do breakpoint da barra cheia; abre o `Sheet`.

Estilo da barra: o do `Navbar` sem o canto arredondado do inset: `sticky top-0 z-40 h-14 border-b border-border
bg-background/90 backdrop-blur-md supports-backdrop-filter:bg-background/75`, padding horizontal `px-4 md:px-8` para a
marca alinhar com o breadcrumb e o corpo das páginas (`Header.tsx:24`, `pageLayout.ts:1-2`). Publica
`data-panel-navbar`.

Item ativo: superfície `bg-accent`, `text-foreground` e `font-medium`; inativo `text-muted-foreground`, hover
`bg-accent text-foreground`. É a regra da barra lateral (`Sidebar.tsx:46-47`) sem cor nova: o `--primary` fica para a
ação principal de cada tela. Todo item clicável leva `pressable`.

### 5.3 Excesso de itens e menu recolhido

Duas regras, as duas fixas e testáveis sem medir o viewport:

1. **Limite de folhas inline:** `TOP_NAV_INLINE_LEAF_LIMIT = 4`, contando o Início. As folhas além do limite vão para
   "Mais". Grupos (Configurações) ficam sempre inline, depois das folhas. Com a configuração padrão do boilerplate há
   no máximo 4 folhas (Início, Playground, Entidades, Equipe), então "Mais" não aparece. Um fork que acrescentar dois
   CRUDs passa a ter "Mais" com os dois últimos.
2. **Breakpoint da barra cheia:** abaixo dele, o `<nav>` do desktop some e o botão de menu abre o `Sheet`. `lg`
   (1024 px) para o usuário comum e `xl` (1280 px) quando o seletor do admin está presente
   (`shouldRenderPanelControls(profileKind)`, que vem do snapshot do servidor e não muda depois da hidratação,
   `PanelNavbarControls.tsx:40-43`). Mesmo padrão da landing (`FULL_BAR_FROM`, `header/index.tsx:36-39`), com as
   classes como literais num mapa para o Tailwind gerar.

Conta de largura que sustenta os breakpoints (estimativa, o `/test` mede): marca ~130 px, 4 folhas + Configurações
~515 px, sino + idioma + avatar com primeiro nome ~210 px, padding 64 px → ~920 px para o usuário comum, abaixo de
1024. O seletor compacto do admin soma até 256 px (16rem), ~1180 px, abaixo de 1280.

O `Sheet` (lado direito, como o botão) contém:

- um `<nav aria-label>` com Início e as folhas (todas, sem "Mais"), cada uma com ícone e rótulo, altura mínima de 44
  px;
- Configurações como grupo: título visível (`text-sm text-muted-foreground`) e os subitens em lista, sem
  collapsible (são cinco itens no máximo);
- abaixo de `sm`, o `LanguageSwitcher` com rótulo (`showLabel`).

`SheetTitle` com o texto "Menu" em `sr-only` (Radix Dialog exige título). Seguir um link fecha o `Sheet` pelo
`onProceed` do `useGuardedLinkNavigate`, como a barra lateral faz com `closeMobileMenu` (`Sidebar.tsx:200,263-266`).
Com formulário alterado, o link não navega, o diálogo de alterações não salvas abre e o `Sheet` continua aberto
(mesma ordem testada em `sidebarMobileCloseOnNavigate.test.tsx:173-207`). O foco volta ao botão de menu quando o
`Sheet` fecha por Escape ou pelo X (comportamento do Radix).

### 5.4 Acessibilidade

- `<header>` com `<nav aria-label="Navegação principal">` no desktop e outro `<nav aria-label>` igual dentro do
  `Sheet` (só um existe no DOM acessível por vez: o do desktop fica `hidden` abaixo do breakpoint, o do `Sheet` só
  monta aberto).
- `aria-current="page"` em toda folha e subitem ativos, pela regra de `isNavUrlActive`. O gatilho do grupo e o de
  "Mais" são botões; neles o ativo é só visual (`data-active`), e o `aria-current` fica no subitem dentro do menu.
- Grupo ativo: algum subitem ativo **ou** o caminho atual igual ao caminho (sem query) de algum subitem. Assim
  Configurações fica marcado em `/account` sem `?tab`, que é para onde o menu do avatar leva
  (`ProfileDropdown.tsx:43`). A barra lateral não faz isso; o cabeçalho faz porque o grupo não tem outro sinal
  visível. Função pura em `shared/lib/topNavItems.ts`.
- Botão de menu com `aria-label` traduzido, `aria-expanded` e `aria-controls` vindos do `SheetTrigger`.
- A marca é um link com `aria-label` = `"{Início} · {marca}"` montado no componente a partir das duas strings do
  dicionário e da configuração (nenhum texto novo).
- Foco visível: os componentes do design system já trazem `focus-visible:ring-[3px]`; nada de `outline-none` sem
  troca (`DESIGN.md` §4).
- Alvo de toque: botões de ícone `size-9` (36 px) como no `Navbar`; links do `Sheet` com `min-h-11`.

### 5.5 Seletor do admin no `single`

`PanelNavbarControls` ganha `compact?: boolean` (default `false`).

- `compact = false`: marcação atual, sem mudança. Os testes existentes fixam isso, inclusive
  "swaps the layouts by breakpoint class instead of measuring the viewport" (`panelNavbarControls.test.tsx:310`).
- `compact = true`: renderiza só o bloco do popover (o que hoje é o do celular), sem `md:hidden`, e não renderiza o
  bloco inline. O gatilho troca `max-w-[55vw]` por `max-w-[min(40vw,16rem)]`, para um nome longo não estourar o
  cabeçalho no desktop nem empurrar o avatar no celular. O resto (selects, `aria-label`, efeito de alvo padrão,
  desabilitar enquanto a lista carrega) é o mesmo código.

O comportamento do suporte não muda: escolher "Área do usuário" chama `setPanelEnvironment(COMMON, alvo)`, que navega
para `withLocalePath(locale, "/")` = `/{locale}/dashboard` (`AuthRequestPanelContext.tsx:228-233`); trocar a pessoa
chama `setImpersonatedUser` (cookies + `router.refresh()`); voltar para Administração limpa o alvo e vai para
`/{locale}/admin`, que tem barra lateral. As regras 1 a 9 de `docs/AUTH-PANEL.md` §5 continuam no mesmo código.

**Rótulo da área por modo.** A opção do seletor e o título da aba da área comum usam
`commonAreaLabel(navbarCopy)`, em `shared/lib/commonAreaLabel.ts`:
`isSingleLayout() ? navbarCopy.environmentCommonSingle : navbarCopy.environmentCommon`. No `split` o texto continua
"Painel do usuário"; no `single` é "Área do usuário" (recomendação da spec). A E2E `panelSwitch.spec.ts` roda no
`split` (nenhum arquivo de `apps/e2e` define `NEXT_PUBLIC_APP_LAYOUT`) e não muda.

### 5.6 Onde o "Voltar ao site" vai entrar depois

Sem código agora. O cabeçalho é montado a partir de dados (`homeItem` + `routes`), então a spec
`landing-session-awareness` acrescenta o item em `TopNavigationCommon`. Como ele atravessa zonas, vai precisar de
`<a>` em vez de `next/link`; o lugar previsto é o fim do cluster da direita, antes do avatar, e o menu do avatar
(`ProfileDropdown`), que aquela spec já lista em `contends_on`. Registrado também no `handoff` para o `/develop` não
deixar prop vazia esperando o item.

### 5.7 Estados

O cabeçalho não carrega dado próprio, exceto o que os componentes reaproveitados já tratam:

| Estado | Comportamento |
|--------|---------------|
| Lista de usuários do admin carregando | seletor de Ambiente desabilitado (`PanelNavbarControls.tsx:176-179`) |
| Nenhum usuário comum | seletor de Ambiente desabilitado; o admin nem chega à área comum |
| Conta sem nome nem avatar | `ProfileDropdown` mostra iniciais do e-mail (`ProfileDropdown.tsx:54-55`) |
| Nome longo do personificado | gatilho compacto com `truncate` e `max-w-[min(40vw,16rem)]` |
| Marca longa | `truncate` com `min-w-0`; some abaixo de `sm` |
| Muitos CRUDs | "Mais" a partir da 5ª folha; no celular, lista rolável dentro do `Sheet` (`overflow-y-auto`) |
| Sem notificações | o sino é o mesmo do `split` |

As telas (vazio, carregando, erro) não mudam: as páginas usam `Container`, `PageSkeleton` e `LoadErrorState` como
hoje.

### 5.8 Movimento

Nenhuma animação nova. Press em todo clicável (`pressable`), transição curta de cor no hover, e as entradas que os
componentes do design system já têm (`DropdownMenu` nasce do gatilho, `Sheet` com `--ease-drawer`). Itens ativos não
deslizam indicador entre si (`MOTION_INTENSITY` 3 do painel, `DESIGN.md` §2). Sem `transition-all`.

### 5.9 Decisões das skills de design

| Skill | Decisão |
|-------|---------|
| `brainstorming` | o gate de design foi cumprido pelo protótipo validado pelo usuário em 2026-12-17; a rodada é autônoma e não reabriu a forma |
| `frontend-design` / `ui-ux-pro-max` | superfície de **operação** com moldura de site: cabeçalho fino de 56 px, itens só texto, nada compete com o `h1` da página |
| `design-taste-frontend-v1` (lida por `Read`) | `DESIGN_VARIANCE` 3, `MOTION_INTENSITY` 3, `VISUAL_DENSITY` 6; nenhum dos menus "criativos" da seção 135 (dock, gooey, mega menu); `z-40` só na barra fixa, igual ao `Navbar` |
| `find-animation-opportunities` | nada a animar além do que o design system já faz (seção 5.8) |
| `pick-ui-library` (lida por `Read`) | nenhuma lib nova: `NavigationMenu`, `DropdownMenu` e `Sheet` já estão em `packages/design-system/components/ui/` |
| `ask-sonner` | não se aplica: o cabeçalho não dispara toast |
| `thinkui` | pulada, sem chave do MCP nesta sessão |

O elemento que vence a tela continua sendo o `PageHeader` de cada página; o cabeçalho recua por cor
(`muted-foreground`) e peso.

Componentes **novos** para o `/develop` passar com a `hallmark` (escopo de componente): `TopNavbar` e
`TopNavigationCommon`. Telas que o `/test` audita com `/impeccable audit`: Início (`/{locale}/dashboard`),
Entidades e Conta, no `single`, como usuário comum e como admin personificando.

## 5.10 i18n

Duas mudanças, nos três idiomas (seção 10.6):

- `apps.app.pages.navbar.environmentCommonSingle`: "Área do usuário" / "User area" / "Área de usuario".
- `apps.app.shared.topNavigation`: `label`, `openMenu`, `menuTitle`, `more`.

Início, nomes dos itens, Configurações e as abas já existem (`common/routes/index.ts`, `common/account.ts`). O
`/develop` roda `/i18n-sync`; o teste de paridade de `@repo/internationalization` cobre as chaves.

## 6. Autorização e segurança

- Nenhuma regra nova. A autorização continua nas camadas de hoje: `proxy.ts` → `requireSession`
  (`(authenticated)/layout.tsx:14`) → redirect do admin sem alvo (`(common)/layout.tsx:50-56`) → guards da API.
  O cabeçalho só esconde ou mostra itens que a barra lateral já esconde ou mostra.
- **Impersonação:** o seletor é o mesmo componente, alimentado pelo mesmo snapshot do servidor. O somente leitura é
  regra da API (`AUTH-PANEL.md` §5, item 9) e o aviso fica nas páginas. O menu do avatar mostra a conta do
  personificado, não a do admin (`ProfileDropdown.tsx:46-53`). Nada muda.
- **Usuário comum:** `PanelNavbarControls` devolve `null` para `profileKind` comum, então o usuário comum nunca vê o
  seletor, nem no `single`.
- **`/admin` no `single`:** `(admin)/admin/layout.tsx` não é tocado e continua com `SidebarAdmin` + `Navbar`.
- Nenhum dado sensível novo em tela, log ou URL.

## 7. Testes (Vitest, nível mais barato)

Todos em `apps/app/__tests__/`, sem emulador nem app de pé.

| # | Arquivo | Nível | O que prova |
|---|---------|-------|-------------|
| T1 | `topNavItems.test.ts` (novo, `node`) | função pura | `splitTopNavItems`: até 4 folhas inline contando o Início, excedentes em `overflow` na ordem original, grupos sempre inline e nunca em `overflow`; com 3 folhas, `overflow` vazio. `isTopNavBranchActive`: ativo por subitem com query, ativo em `/pt-br/account` sem `?tab`, inativo em `/pt-br/entities` |
| T2 | `commonAreaLabel.test.ts` (novo, `node`) | função pura com `vi.stubEnv` | `split` → `environmentCommon`; `single` → `environmentCommonSingle`; nos 3 idiomas os dois textos existem e são diferentes |
| T3 | `commonLayoutByAppLayout.test.tsx` (novo, `jsdom`) | layout com `vi.mock` dos filhos (padrão de `panelLayoutEmailGate.test.ts:46-61`) | `split`: renderiza `SidebarCommon` e `Navbar`, não renderiza `TopNavigationCommon`; `single`: renderiza `TopNavigationCommon` dentro de um `<main>`-irmão, sem `SidebarCommon` nem `Navbar`, e não chama `resolveSidebarDefaultOpen`; layout do admin no `single` continua com `SidebarAdmin` e `Navbar`; título da área comum é "Área do usuário" no `single` |
| T4 | `topNavbar.test.tsx` (novo, `jsdom`) | componente | `<nav>` com `aria-label`; `aria-current="page"` no item da URL atual; Início aponta para `/pt-br/dashboard` com `NEXT_PUBLIC_APP_LAYOUT=single`; Configurações abre os subitens (Radix com `fireEvent.pointerDown`, como em `apps/app/CLAUDE.md`); com 6 folhas aparece "Mais" com as 2 últimas; nenhum `ModeToggle`; botão de menu abre o `Sheet` com todos os itens; seguir um link fecha o `Sheet`; com formulário alterado, o link não navega e o `Sheet` continua aberto; com `profileKind` admin o mapa de breakpoint usa `xl`, com comum usa `lg` |
| T5 | `topNavigationCommon.test.tsx` (novo, `jsdom`) | componente com `vi.mock` de `isOrganizationMembersEnabled` e `vi.stubEnv` de `NEXT_PUBLIC_PRODUCT_MODE` | Equipe só com a flag ligada; Assinatura só em `subscription`; a ordem é Início, Playground, Entidades, [Equipe], Configurações |
| T6 | `panelNavbarControls.test.tsx` (estender) | componente | `compact` renderiza um único gatilho de popover (sem o bloco `md:flex`) com os dois selects dentro; no `single` a opção de ambiente comum diz "Área do usuário". Os 11 casos atuais seguem sem mudança e provam o `split` |
| T7 | `focusNotObscuredScrollPadding.test.tsx` (estender) | componente | o `TopNavbar` publica `data-panel-navbar` |

Ajustes de mock (sem mudar asserção): `panelLayoutEmailGate.test.ts` e `panelLayoutTitle.test.ts` ganham
`vi.mock("@/app/[locale]/(authenticated)/(common)/topNavigation", …)`, no mesmo estilo do mock de `./sidebar`, para
o import novo do layout não carregar o componente real.

**O que fixa que o `split` não muda:** T3 (ramo `split` do layout comum e layout do admin nos dois modos), T6 (os
casos atuais do `PanelNavbarControls` sem `compact`), T2 (rótulo do `split`) e os testes existentes que não são
tocados: `sidebarActiveQuery`, `sidebarMobileCloseOnNavigate`, `sidebarBrand`, `sidebarCollapsedBranch`,
`sidebarPersistence`, `panelTitles`, `focusNotObscuredScrollPadding` (caso do `Navbar`) e a E2E `panelSwitch`.

Nenhum teste de emulador: nada desta tarefa depende de Firestore, regra ou índice.

## 8. O que o `/test` percorre

**Como subir o `single`:** `.env.local` por app como em `docs/FORKING.md` (seção "Um domínio só", passo local), e
navegar por `localhost:3001`. Para a passada de responsivo e tema basta o `apps/app` com
`NEXT_PUBLIC_APP_LAYOUT=single` em `localhost:3000`; o login atrás do rewrite já foi medido em
`app-layout-single-domain`. Credenciais de dev em `.claude/dev-credentials.local.md` (nunca no relatório).

**Matriz:** claro e escuro (tema trocado em Configurações > Preferências), 390 px, 1024 px, 1280 px e 1440 px, pt-br,
en e es.

Fluxos nomeados:

1. **Usuário comum, desktop.** Entrar, cair em `/{locale}/dashboard` com o cabeçalho, sem barra lateral. Navegar
   Início → Entidades → Configurações > Segurança → Configurações > Perfil. Conferir `aria-current` e o destaque do
   item, e que Configurações fica marcado em `/account` vindo do menu do avatar.
2. **Usuário comum, celular (390 px).** Abrir o menu, seguir Entidades (o menu fecha), abrir de novo e seguir uma aba
   de Configurações. Fechar com Escape e conferir o foco no botão de menu. Trocar o idioma pelo menu.
3. **Formulário alterado.** Editar uma entidade sem salvar e clicar em Início no cabeçalho (desktop) e no menu
   (celular): o diálogo de alterações não salvas aparece; "continuar editando" mantém a tela; "sair sem salvar"
   navega.
4. **Admin dando suporte.** Entrar como admin (cai no `/admin` com barra lateral). No seletor de Ambiente, escolher
   "Área do usuário": cai em `/{locale}/dashboard` com cabeçalho e o gatilho compacto mostrando a pessoa. Trocar a
   pessoa em "Atuando como": a tela recarrega os dados da nova pessoa. Abrir Entidades e conferir o aviso de somente
   leitura e as ações desabilitadas. Voltar para "Administração": cai no `/admin` com barra lateral.
5. **`split` intacto.** Sem a flag, repetir 1 e 4 rapidamente: barra lateral, seletores lado a lado a partir de `md`,
   rótulo "Painel do usuário".
6. **Flags de produto.** Com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED=true`, Equipe aparece; sem, some. Com
   `NEXT_PUBLIC_PRODUCT_MODE=simple`, Assinatura some das Configurações.

Estados e como produzi-los:

- **Nome longo:** em Perfil, trocar o nome de exibição de uma conta de QA para ~60 caracteres; personificar essa
  conta e medir o gatilho em 390 e 1280 px. Desfazer depois.
- **Excesso horizontal:** em cada largura da matriz, `document.documentElement.scrollWidth <= clientWidth`, nas
  três línguas (pt-br tem os rótulos mais longos), como comum e como admin personificando.
- **Muitos CRUDs:** não dá para criar no QA sem código; fica coberto por T1 e T4. Marcar como coberto por teste,
  não 🔒.

Gate de 6 perguntas (`DESIGN.md` §5) e `/impeccable audit` nas três telas da seção 5.9.

Sem dependência de infra externa: nada vira 🔒 por infraestrutura.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Cabeçalho no lugar da barra lateral no `single`**
  Com `NEXT_PUBLIC_APP_LAYOUT=single`, toda tela da área comum (`/dashboard`, `/entities`, `/account`,
  `/organization`, `/playground`) mostra um cabeçalho fixo no topo com marca, Início, Playground, Entidades,
  Configurações, sino, idioma e avatar, e nenhuma barra lateral nem botão de recolher barra. O conteúdo ocupa a largura
  toda abaixo do cabeçalho, dentro de um único `<main>`. Não há botão de tema no cabeçalho; o tema continua em
  Configurações > Preferências.

- [ ] **Início leva à home do modo**
  No `single`, Início e a marca apontam para `/{locale}/dashboard` e a home comum abre ali com os cartões de resumo.
  Nenhum link do cabeçalho aponta para `/{locale}` puro, que no `single` é a landing. Trocar o idioma em
  `/pt-br/dashboard` leva a `/en/dashboard` ou `/es/dashboard`, não à landing.

- [ ] **Configurações com as mesmas abas**
  Configurações abre um menu com Perfil, Segurança, Preferências, Privacidade e, só com cobrança ligada
  (`NEXT_PUBLIC_PRODUCT_MODE` diferente de `simple`), Assinatura. Cada item abre a mesma tela de hoje
  (`/account?tab=…`). Em `/account` sem `?tab`, alcançado pelo "Minha conta" do avatar, Configurações aparece
  marcado.

- [ ] **Equipe segue a flag**
  Com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED=true`, Equipe aparece entre Entidades e Configurações, no desktop e no
  menu do celular. Com a variável vazia, ausente ou diferente de `true`, o item não aparece em lugar nenhum. A página
  `/organization` continua protegida como hoje, independente do item.

- [ ] **Item atual marcado e anunciado**
  O item da página atual tem `aria-current="page"` e o destaque visual (superfície de acento neutro e peso médio), sem
  cor de marca. Em `/entities/create` e `/entities/edit/{id}`, Entidades fica marcado. Subitens de Configurações
  marcados ficam com `aria-current="page"` dentro do menu; o gatilho do grupo tem só o destaque visual.

- [ ] **Excesso de itens recolhido em "Mais"**
  Com até 4 folhas contando Início, todas ficam inline e "Mais" não aparece. Com 5 ou mais, as excedentes vão para
  "Mais" na ordem original, e Configurações continua inline depois das folhas. Em nenhuma largura de 1024 a 1440 px,
  em nenhum idioma, a página ganha rolagem horizontal, como usuário comum ou como admin personificando.

- [ ] **Menu recolhido no celular**
  Abaixo de 1024 px (usuário comum) ou de 1280 px (admin com seletor), os itens saem da barra e o botão de menu abre
  um painel lateral com Início, as folhas com ícone, o grupo Configurações com os subitens e, abaixo de 640 px, o
  seletor de idioma. Seguir um link navega e fecha o painel; Escape fecha e devolve o foco ao botão. Os links têm pelo
  menos 44 px de altura.

- [ ] **Alterações não salvas protegem a navegação do cabeçalho**
  Com um formulário alterado, clicar em qualquer item do cabeçalho ou do menu recolhido não navega e abre o diálogo de
  alterações não salvas. "Continuar editando" fecha só o diálogo e mantém o formulário com os dados digitados;
  "Sair sem salvar" navega e fecha o menu. Duplo clique no item não abre dois diálogos.

- [ ] **Seletor de contexto do admin no cabeçalho**
  Um admin personificando vê, no cabeçalho, um gatilho compacto com o nome da pessoa; ao abrir, vê "Ambiente" e
  "Atuando como" com os mesmos selects do `split`. A opção da área comum se chama "Área do usuário" (en "User area",
  es "Área de usuario") no `single`. Um nome com 60 caracteres é truncado com reticências e não empurra sino nem avatar
  para fora da tela em 390 px nem em 1280 px.

- [ ] **Suporte de ponta a ponta no `single`**
  O admin entra no `/admin` (com barra lateral), escolhe "Área do usuário" e cai em `/{locale}/dashboard` com o
  cabeçalho, já atuando como a primeira pessoa da lista ou a última escolhida. Trocar a pessoa em "Atuando como"
  recarrega os dados sem recarregar a página inteira e sem mostrar dado da pessoa anterior. Voltar para
  "Administração" limpa o alvo e leva ao `/admin` com barra lateral.

- [ ] **Somente leitura da impersonação inalterado**
  Personificando no `single`, as telas com ação (Entidades, criar e editar entidade, Conta, Equipe, Início) mostram o
  aviso de somente leitura e mantêm as ações mutantes desabilitadas. Uma escrita forçada continua recusada pela API
  como hoje. O menu do avatar mostra nome e e-mail da pessoa personificada, nunca os do admin.

- [ ] **Usuário comum nunca vê o seletor**
  Um usuário comum no `single` não vê Ambiente nem "Atuando como" em nenhuma largura, e o cabeçalho não reserva
  espaço vazio para eles. Mexer nos cookies `bp:panel-request-role` ou `bp:impersonate-firebase-uid` não faz o seletor
  aparecer (a normalização do painel descarta o par).

- [ ] **`/admin` com barra lateral nos dois modos**
  No `single` e no `split`, todas as telas sob `/{locale}/admin` mantêm a barra lateral do admin, o `Navbar` com os
  seletores lado a lado a partir de 768 px e o título "Administração | Marca". Nenhuma tela do admin mostra o cabeçalho
  novo.

- [ ] **`split` sem mudança**
  Sem a flag (ou com `split`), a área comum continua com barra lateral, `Navbar`, seletores lado a lado a partir de
  768 px, popover abaixo disso e rótulo "Painel do usuário" na opção e no título da aba. A suíte E2E roda no `split`
  sem ajuste.

- [ ] **Título da aba por modo**
  Na home comum do `single`, o título da aba é "Área do usuário | Marca"; nas outras telas continua
  "<tela> | Marca". No `split`, a home continua "Painel do usuário | Marca".

- [ ] **Três idiomas em paridade**
  "Navegação principal", "Abrir menu", "Menu", "Mais" e "Área do usuário" existem em pt-br, en e es, e o teste de
  paridade passa. Nenhum texto do cabeçalho fica fixo no JSX, inclusive `aria-label` e o título do painel do menu.

- [ ] **Landmarks e foco**
  A página tem um `<header>` com `<nav aria-label>` fora do `<main>`, e um único `<main>`. Tab percorre marca, itens,
  seletor do admin, sino, idioma, avatar e, abaixo do breakpoint, o botão de menu, nessa ordem, com anel de foco
  visível em claro e escuro. O campo focado por teclado não fica atrás do cabeçalho fixo.

- [ ] **Tema claro e escuro**
  Em claro e escuro, o cabeçalho usa só os tokens (`--background` translúcido com desfoque, `--border`,
  `--muted-foreground`, `--accent`), o texto passa 4,5:1 e o anel de foco passa 3:1. Nenhuma cor nova aparece.

---

# Etapa 2: Blueprint técnico

## 10.1 Contrato, rota, persistência

N/A (sem SDK, API ou Firestore).

## 10.2 Árvore de arquivos

```
apps/app/
  app/[locale]/(authenticated)/(common)/
    layout.tsx                         ← ramo single (editar)
    topNavigation.tsx                  ← TopNavigationCommon (novo, "use client")
  shared/components/ui/
    TopNavbar.tsx                      ← cabeçalho genérico (novo, "use client")
    PanelNavbarControls.tsx            ← prop compact (editar)
  shared/lib/
    topNavItems.ts                     ← splitTopNavItems, isTopNavBranchActive, TOP_NAV_INLINE_LEAF_LIMIT (novo)
    commonAreaLabel.ts                 ← rótulo da área comum por modo (novo)
  __tests__/
    topNavItems.test.ts                ← T1 (novo)
    commonAreaLabel.test.ts            ← T2 (novo)
    commonLayoutByAppLayout.test.tsx   ← T3 (novo)
    topNavbar.test.tsx                 ← T4 (novo)
    topNavigationCommon.test.tsx       ← T5 (novo)
    panelNavbarControls.test.tsx       ← T6 (estender)
    focusNotObscuredScrollPadding.test.tsx ← T7 (estender)
    panelLayoutEmailGate.test.ts       ← mock do topNavigation (ajuste)
    panelLayoutTitle.test.ts           ← mock do topNavigation (ajuste)
packages/internationalization/translations/apps/app/
  pages/navbar/index.ts                ← environmentCommonSingle (editar)
  shared/topNavigation.ts              ← bloco novo
  shared/index.ts                      ← registrar topNavigation (editar)
docs/
  AUTH-SSO.md · AUTH-PANEL.md · FORKING.md
apps/app/CLAUDE.md
```

Arquivos que **não** mudam: `Sidebar.tsx`, `Navbar.tsx`, `ProfileDropdown.tsx`, `LanguageSwitcher.tsx`,
`NotificationsBell.tsx`, `(common)/routes.tsx`, `(common)/sidebar.tsx`, `(common)/paths.ts`, todo
`(admin)/admin/*`, `AuthRequestPanelContext.tsx`, `panelState.ts`, `app-layout.ts`.

## 10.3 `shared/lib/topNavItems.ts`

```ts
import type { NavItem } from "@/shared/components/ui/Sidebar";
import { isNavUrlActive } from "@/shared/lib/navActive";

export const TOP_NAV_INLINE_LEAF_LIMIT = 4;

type Leaf = Extract<NavItem, { url: string }>;
type Branch = Extract<NavItem, { items: unknown }>;

export type TopNavSplit = { leaves: Leaf[]; overflow: Leaf[]; branches: Branch[] };

export function splitTopNavItems(items: NavItem[], limit = TOP_NAV_INLINE_LEAF_LIMIT): TopNavSplit {
    const leaves = items.filter((item): item is Leaf => !("items" in item));
    const branches = items.filter((item): item is Branch => "items" in item);
    return { leaves: leaves.slice(0, limit), overflow: leaves.slice(limit), branches };
}

export function isTopNavBranchActive(branch: Branch, pathname: string, searchParams: Pick<URLSearchParams, "get">): boolean {
    return branch.items.some(
        (subItem) =>
            isNavUrlActive(subItem.url, pathname, searchParams) ||
            pathname === subItem.url.split("?")[0]
    );
}
```

## 10.4 `shared/components/ui/TopNavbar.tsx` (esqueleto)

```tsx
"use client";

const FULL_BAR_FROM = {
    common: { nav: "lg:flex", menu: "lg:hidden" },
    admin: { nav: "xl:flex", menu: "xl:hidden" },
} as const;

type TopNavbarProps = {
    homeItem: Extract<NavItem, { url: string }>;
    routes: NavItem[];
    notifications?: ReactNode;
};

export default function TopNavbar({ homeItem, routes, notifications }: TopNavbarProps) {
    const { dictionary, locale } = getDictionary();
    const topNavigationCopy = dictionary.apps.app.shared.topNavigation;
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const guardNavigation = useGuardedLinkNavigate();
    const { profileKind } = useAuthRequestPanel();
    const [menuOpen, setMenuOpen] = useState(false);
    const brand = getBrand();

    const fullBar = FULL_BAR_FROM[shouldRenderPanelControls(profileKind) ? "admin" : "common"];
    const { leaves, overflow, branches } = splitTopNavItems([homeItem, ...routes]);
    const isActive = (url: string) => isNavUrlActive(url, pathname, searchParams);

    return (
        <header data-panel-navbar="" className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-4 border-border border-b bg-background/90 px-4 backdrop-blur-md supports-backdrop-filter:bg-background/75 md:px-8">
            {/* marca: Link para homeItem.url, Avatar/inicial como Sidebar.tsx:210-219, nome hidden sm:inline */}
            <NavigationMenu aria-label={topNavigationCopy.label} className={cn("hidden flex-none", fullBar.nav)} viewport={false}>
                {/* leaves → NavigationMenuLink asChild + Link com aria-current e onNavigate={guardNavigation(url)} */}
                {/* branches → DropdownMenu (padrão Sidebar.tsx:99-131), ativo por isTopNavBranchActive */}
                {/* overflow.length > 0 → DropdownMenu "Mais" */}
            </NavigationMenu>
            <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
                <PanelNavbarControls compact />
                {notifications}
                <div className="hidden sm:flex"><LanguageSwitcher icon triggerProps={iconButtonProps} /></div>
                <ProfileDropdown />
                <Sheet onOpenChange={setMenuOpen} open={menuOpen}>
                    <SheetTrigger asChild>
                        <Button aria-label={topNavigationCopy.openMenu} className={cn("pressable size-9", fullBar.menu)} size="icon" variant="ghost">
                            <MenuIcon aria-hidden="true" />
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="right" className="overflow-y-auto">
                        <SheetTitle className="sr-only">{topNavigationCopy.menuTitle}</SheetTitle>
                        {/* <nav aria-label> com todas as folhas + grupos; onNavigate={guardNavigation(url, () => setMenuOpen(false))} */}
                        {/* <div className="sm:hidden"><LanguageSwitcher /></div> */}
                    </SheetContent>
                </Sheet>
            </div>
        </header>
    );
}
```

Pontos de atenção:

- O `aria-label` vai no `NavigationMenu`: o wrapper do design system repassa `...props` ao
  `NavigationMenuPrimitive.Root` (`navigation-menu.tsx:11-23`), que é o `<nav>` do Radix. O T4 confere no DOM.
- `NavMainLeaf` e `NavMainBranch` são tipos locais de `Sidebar.tsx:54-66`. Exportar os dois é a única linha que muda
  em `Sidebar.tsx` (só `export` no tipo, nenhuma mudança de runtime). Alternativa sem tocar no arquivo:
  `Extract<NavItem, …>` como em 10.3. **Preferir o `Extract`** e deixar `Sidebar.tsx` intacto.
- `useSearchParams()` num componente do layout exige `Suspense` no build estático? A área comum é dinâmica
  (cookies no layout), e o `GlobalSidebar` já usa `useSearchParams()` no mesmo lugar (`Sidebar.tsx:197`). Mesmo
  comportamento.
- `iconButtonProps`: copiar a constante do `Navbar.tsx:16-19` (sem exportá-la de lá, para não tocar no `Navbar`).

## 10.5 `(common)/topNavigation.tsx`

```tsx
"use client";

export function TopNavigationCommon({ notifications }: { readonly notifications?: ReactNode }) {
    const routes = useCommonNavRoutes();
    const params = useParams();
    const locale = typeof params.locale === "string" ? params.locale : "pt-br";
    const homeItem = useMemo(() => {
        const { dictionary } = getDictionaryForLocale(locale);
        const { root } = COMMON_ROUTES(dictionary, locale);
        return { title: root.label, url: root.url, icon: HouseIcon };
    }, [locale]);

    return <TopNavbar homeItem={homeItem} notifications={notifications} routes={routes} />;
}
```

## 10.6 Pseudo-diffs

`(common)/layout.tsx`:

```diff
+import { isSingleLayout } from "@repo/next-config/app-layout";
+import { commonAreaLabel } from "@/shared/lib/commonAreaLabel";
+import { TopNavigationCommon } from "./topNavigation";
 …
     return {
-        title: panelTitleTemplate(dictionary.apps.app.pages.navbar.environmentCommon),
+        title: panelTitleTemplate(commonAreaLabel(dictionary.apps.app.pages.navbar)),
     };
 …
+    if (isSingleLayout()) {
+        return (
+            <UnsavedChangesProvider>
+                <div className="flex min-h-svh flex-col bg-background">
+                    <TopNavigationCommon notifications={<NotificationsBell />} />
+                    <main className="relative flex w-full flex-1 flex-col">
+                        <EmailNotVerifiedNotice />
+                        {children}
+                    </main>
+                </div>
+            </UnsavedChangesProvider>
+        );
+    }
+
     return (
         <SidebarProvider defaultOpen={await resolveSidebarDefaultOpen()}>
         …(sem mudança)
```

`shared/lib/commonAreaLabel.ts`:

```ts
import { isSingleLayout } from "@repo/next-config/app-layout";

type NavbarCopy = { environmentCommon: string; environmentCommonSingle: string };

export const commonAreaLabel = (navbarCopy: NavbarCopy): string =>
    isSingleLayout() ? navbarCopy.environmentCommonSingle : navbarCopy.environmentCommon;
```

`PanelNavbarControls.tsx`:

```diff
-export default function PanelNavbarControls() {
+type PanelNavbarControlsProps = { compact?: boolean };
+
+export default function PanelNavbarControls({ compact = false }: PanelNavbarControlsProps) {
 …
             {
                 value: UserRoleLevel.COMMON,
-                label: navbarCopy.environmentCommon,
+                label: commonAreaLabel(navbarCopy),
 …
-            <div className="flex min-w-0 items-center gap-2 pl-2 md:hidden">
+            <div className={cn("flex min-w-0 items-center gap-2 pl-2", !compact && "md:hidden")}>
 …
-                            className="h-9 max-w-[55vw] justify-between gap-2 bg-sidebar-border px-3"
+                            className={cn("h-9 justify-between gap-2 bg-sidebar-border px-3", compact ? "max-w-[min(40vw,16rem)]" : "max-w-[55vw]")}
 …
-            <div className="hidden min-w-0 items-center gap-2 pl-2 md:flex">
-                …
-            </div>
+            {compact ? null : (
+                <div className="hidden min-w-0 items-center gap-2 pl-2 md:flex">
+                    …(sem mudança)
+                </div>
+            )}
```

O `cn` produz exatamente as classes de hoje quando `compact` é `false`. O teste T6 confere as duas formas; os casos
existentes confirmam a atual.

i18n, `pages/navbar/index.ts`:

```diff
     "pt-br": {
         environmentCommon: "Painel do usuário",
+        environmentCommonSingle: "Área do usuário",
     en: {
         environmentCommon: "User dashboard",
+        environmentCommonSingle: "User area",
     es: {
         environmentCommon: "Panel de usuario",
+        environmentCommonSingle: "Área de usuario",
```

i18n, `shared/topNavigation.ts` (novo) e registro em `shared/index.ts` como `topNavigation:
topNavigationTranslations[locale]`, igual a `notifications`:

```ts
export const topNavigationTranslations = {
    "pt-br": { label: "Navegação principal", openMenu: "Abrir menu", menuTitle: "Menu", more: "Mais" },
    en: { label: "Main navigation", openMenu: "Open menu", menuTitle: "Menu", more: "More" },
    es: { label: "Navegación principal", openMenu: "Abrir menú", menuTitle: "Menú", more: "Más" },
};
```

Docs:

- `docs/AUTH-SSO.md`, tabela "Arranjo dos apps": linha nova "Navegação da área comum | barra lateral | cabeçalho;
  `/admin` com barra lateral nos dois".
- `docs/AUTH-PANEL.md` §9 "Onde mexer": o seletor também aparece no `TopNavbar` do `single`, em modo `compact`.
- `apps/app/CLAUDE.md`, parágrafo da barra fixa: "o `Navbar` e o `TopNavbar` publicam `data-panel-navbar`".
- `docs/FORKING.md`, "Um domínio só": uma frase dizendo que a área comum usa cabeçalho e que um fork com muitos
  CRUDs vê os excedentes em "Mais" (ou prefere `split`).

## 10.7 Payloads e erros

N/A.

## 10.8 Ordem de implementação e de commits

Sem SDK nem API. Ordem por dependência, um commit por pacote e por unidade:

1. `feat(app): add top navigation helpers and common area label by layout`: `topNavItems.ts`,
   `commonAreaLabel.ts`, T1, T2.
2. `feat(app): compact mode for the panel context switcher`: `PanelNavbarControls.tsx`, T6.
3. `feat(app): top navigation header for the common area in the single layout`: `TopNavbar.tsx`,
   `topNavigation.tsx`, `(common)/layout.tsx`, T3, T4, T5, T7 e os dois ajustes de mock.
4. `feat(internationalization): top navigation and user area labels`: as duas mudanças de tradução.
5. `docs: describe the single layout top navigation`: os quatro documentos.
6. `docs(features): single-layout-top-navigation`: artefatos do fluxo, por último.

O commit 1 e o 3 importam chaves que só existem no 4. Como o build e o typecheck rodam no estado final, isso não
quebra a branch; se o `/review` quiser cada commit verde isoladamente, o 4 sobe para primeiro (o `git-commits.md` põe
i18n por último por convenção, não por dependência de build).

## 10.9 Env nova

Nenhuma. O fork escolhe o cabeçalho só com o `NEXT_PUBLIC_APP_LAYOUT=single` que já existe.

## 11. Pré-requisitos manuais de infra

Nenhum. Não há variável nova, serviço, índice, regra, webhook nem configuração de provedor. Nada vai para
`docs/PRE-PRODUCTION.md` por esta feature.

## 12. Riscos para o `/develop`

| Risco | Mitigação |
|-------|-----------|
| Cabeçalho estoura a largura com nomes longos ou traduções | breakpoints `lg`/`xl`, limite de 4 folhas, `truncate`/`min-w-0`; o `/test` mede `scrollWidth` na matriz |
| `split` muda sem querer | o ramo `split` do layout e o `PanelNavbarControls` sem `compact` ficam idênticos; T3, T6 e os testes de barra lateral existentes |
| Dois diálogos modais (Sheet + alterações não salvas) brigam pelo foco | mesma ordem da barra lateral no celular, que já usa `Sheet` (`sidebarMobileCloseOnNavigate.test.tsx`); T4 cobre o caso |
| `aria-label` não chega ao `<nav>` do `NavigationMenu` | conferir no DOM do T4; se faltar, envolver num `<nav>` próprio |
| Hidratação do breakpoint do admin | a escolha vem de `profileKind` do snapshot do servidor, igual no SSR e no cliente; nada de `matchMedia` |
| QA dobra: toda tela nova da área comum agora tem duas molduras | registrado na spec como trade-off; o `/test` desta feature já percorre as duas |

---

## Perguntas em aberto

Todas já têm opção adotada, porque a rodada é autônoma. O usuário confirma ou inverte no relatório do `/cycle`.

1. **Rótulo do ambiente comum no `single`.** **Adotado:** "Área do usuário" / "User area" / "Área de usuario", numa
   chave nova `environmentCommonSingle`, escolhida por `isSingleLayout()`. **Descartado:** manter "Painel do usuário",
   ou trocar o texto de `environmentCommon` nos dois modos. **Por quê:** recomendação da spec; trocar a chave existente
   mudaria o `split`, o título da aba e a E2E `panelSwitch`.
2. **Configurações no desktop: menu suspenso ou link único para `/account`.** **Adotado:** menu suspenso com as abas,
   como a barra lateral recolhida faz. **Descartado:** link para `/account?tab=profile`. **Por quê:** é a mesma lista
   de `useCommonNavRoutes()` sem transformação, dá acesso direto a cada aba e a spec pede "as abas de Configurações
   continuam as mesmas telas".
3. **Botão de tema no cabeçalho.** **Adotado:** fora, como na spec e no protótipo; o tema fica em Configurações >
   Preferências. **Descartado:** manter o `ModeToggle` do `Navbar`. **Por quê:** a spec lista os itens do cabeçalho
   (notificações, idioma, avatar) sem o tema, e cada ícone a menos alivia a largura. Inverter é uma linha no
   `TopNavbar`.
4. **Destino da marca (logo).** **Adotado:** a home comum (`/{locale}/dashboard`). **Descartado:** a landing
   (`/{locale}`). **Por quê:** levar à landing é o "Voltar ao site" de `landing-session-awareness`, fora do corte, e
   exigiria `<a>` entre zonas.
5. **Como recolher excesso de itens.** **Adotado:** limite fixo de 4 folhas inline (com o Início) e "Mais" para o
   resto, mais breakpoint `lg` (comum) / `xl` (admin) para o menu recolhido. **Descartado:** medir a largura com
   `ResizeObserver` e esconder item por item. **Por quê:** a regra fixa é testável em função pura, não pisca na
   hidratação e segue o padrão da landing (`FULL_BAR_FROM`). Um fork que queira outro limite muda uma constante.
6. **Seletor do admin: compacto sempre ou lado a lado no desktop largo.** **Adotado:** compacto (popover) em todas as
   larguras do `single`, via prop `compact`. **Descartado:** os dois selects lado a lado a partir de algum breakpoint.
   **Por quê:** lado a lado somam 26rem (416 px) e não cabem junto com os itens a 1280 px; o popover é o mesmo
   componente e os mesmos selects que o `split` já usa no celular, então o "mesmo seletor" do pedido continua valendo.
7. **Menu recolhido: `Sheet` ou painel suspenso como o da landing.** **Adotado:** `Sheet` lateral do design system.
   **Descartado:** copiar o painel da landing (`header/index.tsx:99-141`, com foco e Escape tratados à mão).
   **Por quê:** o `Sheet` traz foco preso, Escape e devolução de foco do Radix, e já é o que a barra lateral usa no
   celular, com testes de alterações não salvas.
8. **Link de pular para o conteúdo.** **Adotado:** não entra. **Descartado:** reaproveitar
   `apps.web.layout.skipToContent`. **Por quê:** o `split` também não tem; `<header>/<nav>` e `<main>` atendem o
   critério de blocos repetidos; fica como melhoria para o painel inteiro, não só para o `single`.
9. **Início no `split`.** **Adotado:** o item Início só existe no cabeçalho; `useCommonNavRoutes()` não muda.
   **Descartado:** acrescentar Início à lista compartilhada. **Por quê:** mudaria a barra lateral do `split`.
10. **Status da spec no `BACKLOG.md`.** **Adotado:** só o frontmatter e o resumo da spec vão para `in-progress`, como
    manda o `/analyze`; a linha do backlog continua em "Aguardando triagem" até o próximo `/spec --sync` ou o
    `/spec --close`. **Descartado:** reescrever o `BACKLOG.md` agora. **Por quê:** o `BACKLOG.md` tem mudanças não
    commitadas da auditoria desta rodada, e quem reescreve a fila é o `/spec`.

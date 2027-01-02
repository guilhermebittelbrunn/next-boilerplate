# App Next (`apps/app`)

Regras de escopo para a aplicação do usuário (dashboard, cadastro, **admin** com impersonação). O Claude carrega este arquivo automaticamente ao trabalhar em `apps/app`. Veja também o [`CLAUDE.md`](../../CLAUDE.md) raiz e o [`AGENTS.md`](../../AGENTS.md) (padrões detalhados, incl. design system/RHF). Recurso de referência: `entity` (`app/[locale]/(authenticated)/(common)/(pages)/entities/`).

## Rotas e pastas

- App Router sob `app/[locale]/`. Respeitar grupos existentes: `(unauthenticated)`, `(authenticated)`, `(admin)`, etc.
- Colocation: `(hooks)`, `(validations)`, `(components)` ao lado da rota quando forem específicos da página.

## Dados e API

- Chamar a API **apenas** via `@repo/sdk` (`apiClient` de `@/shared/lib/client`). Nenhum `fetch`/axios cru nem URL hardcoded.
- Server Components por padrão; `"use client"` só onde há estado, browser APIs ou eventos.

## Hooks que chamam a API

- Listagens: prefixo **`useList`** + recurso no plural, ex.: `useListUsers`.
- Busca por identificador: prefixo **`useFind`** + recurso + **`By`** + parâmetro, ex.: `useFindUserById`. Para vários filtros, mantenha `useList…` com query params no `queryKey`.
- No cliente, use nomes de domínio genéricos (`id`, `userId`); **não** use termos de infraestrutura (`firestoreId`, `docId`) salvo em código exclusivo de infraestrutura da API.
- No **mesmo ficheiro** do hook, exporte sempre uma função imperativa (`fetchEntitiesList`, `findEntityById`, …) que chama o `apiClient`/SDK. Se faltarem parâmetros obrigatórios, essa função pode devolver `undefined`; o `useQuery` correspondente deve usar `enabled` coerente com esses parâmetros.
- Em CRUDs, mutations de **toggle de `enabled`** só atualizam cache (`setQueryData` na lista e na query por id, fazendo merge de `enabled` quando a API devolve só `{ id }`), **sem** `invalidateQueries`, salvo regra explícita do produto. No sucesso, o detalhe inativo sai do cache (`removeQueries` com `type: "inactive"`), porque guarda a versão anterior à escrita.
- Formulário de edição que envia todos os campos manda `expectedUpdatedAt` com a versão que **preencheu o formulário** (guardada junto do `form.reset`, não a do cache) e trata 409 `RECORD_CHANGED` com o `EditConflictDialog`. Referência: `EditEntityClient.tsx`.

## Tabelas e listas

- Busca em memória sobre `dataSource` + botão de atualizar: use o **`Table`** do design system com `searchFields`, `onRefresh` e `refreshLoading` em vez de duplicar toolbar + `useMemo` filter em cada página. Ele é HTML semântico (sem antd): `columns` com `title`/`dataIndex`/`render(value, record, index)`/`align`/`width`, `rowKey`, `loading` (esqueleto quando ainda não há linhas), `locale.emptyText` (estado vazio com ícone) e `pagination` (`false` ou `{ pageSize, showSizeChanger, hideOnSinglePage }`).
- `searchFields` só serve para lista que está inteira em memória. Em listagem paginada pelo servidor, use `search={{ value, onChange, maxLength }}` (o `Table` não filtra), com `useDebouncedValue`, o termo na `queryKey` e `errorContent` para o erro da busca, como em `entities`.
- Seleção de linhas: passe `selection` (`selectedKeys`, `onChange`, `getRowName`) ao `Table` e monte a barra de ações em lote pela prop `footer` do `Container`. Referência: `useEntitySelection` e `EntitySelectionBar`.
- Tabela dentro de um cartão (`SettingsSection`, `Card`): `variant="flush"`, que troca a superfície por um anel de 1 px.
- Ações por linha: **`ActionsMenu`** (`onEdit`, `onDelete` com confirmação em `AlertDialog`, `items` extras). No jsdom o menu do Radix abre com `fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false })`, não com `click`.
- Status em célula: `Badge` tonal (`success`, `warning`, `destructive`, `secondary`) com texto; nome em `font-medium`, dado secundário em `text-muted-foreground`.
- Para refresh isolado fora do `Table`, use **`TableRefreshButton`** (mesmo pacote que exporta `Table`).
- Listagens com foto: miniaturas via `ResponsiveImage` (`@repo/design-system/components/ui/responsive-image`).
- Coluna `enabled` em listas: renderize um `Switch` controlado que dispara a mutation de toggle (não só texto Sim/Não).

## Páginas

- Toda tela interna tem `Header` (barra de 56 px com o breadcrumb) e, logo abaixo, o cabeçalho da página passado ao `Container` pela prop **`header`**: `<Container header={<PageHeader title=… description=… actions=… />}>`. O `PageHeader` (`shared/components/ui/PageHeader.tsx`) renderiza o único `h1` da tela, a descrição opcional e as ações à direita. O `Container` mantém esse cabeçalho visível durante `loading` e `loadError`.
- A ação primária da tela (ex.: `AddButton`) vai em `actions` do `PageHeader`, não no `sideElement` do `Header`.
- Formulários e configurações usam `width="narrow"` no `Container` externo (coluna centralizada com largura máxima em `shared/components/ui/pageLayout.ts`); listas e dashboards ficam com a largura cheia. `Container` aninhado com `className="p-0"` não recebe `header` nem `width`. O `<form>` de página inteira não leva `flex-1` nem `min-h-*`: o painel e a barra de ações acompanham a altura dos campos.
- Pilhas dentro da página usam `gap-6`.
- `loading.tsx` usa **`PageSkeleton`** (`shared/components/ui/PageSkeleton.tsx`) com as mesmas flags da tela (`description`, `actions`, `width`) e o corpo como filho (`TableSkeleton`, `FormSkeleton`…), para o título e o breadcrumb não pularem quando o conteúdo chega.
- **Título da aba**: tela nova do painel registra o rótulo em `PANEL_PAGE_TITLES` (`shared/lib/panelTitles.ts`), com chave que já existe no dicionário, e exporta `generateMetadata = panelPageMetadata("<rota>")` (`lib/server/panelMetadata.ts`). Página com `"use client"` não pode exportar metadata: o export vai num `layout.tsx` irmão que só devolve `children`. O layout da área compõe `"<tela> | <marca>"` com `title.template`, e `__tests__/panelTitles.test.ts` reprova tela sem registro.
- Indicadores no topo de um painel usam **`MetricStrip`** (uma faixa com células separadas por linha, número formatado com `Intl` e `tabular-nums`), não um cartão por número. Avatar de registro sem foto: **`RecordAvatar`** (iniciais).
- Blocos de configuração usam **`SettingsSection`** (`shared/components/ui/SettingsSection.tsx`): região nomeada pelo `h3` do título, descrição opcional e `tone="destructive"` para ações irreversíveis, que ficam por último na seção. Quando a seção é região de primeiro nível da página, use `headingLevel={2}`; `surface={false}` mantém título e espaçamento sem o cartão; `titleRef` deixa a página mover o foco para o título.

## Formulários com ações no rodapé

- Evite `form="…"` em botões fora do `<form>`. Use **`Footer`** (`shared/components/ui/Footer.tsx`) **dentro** do `<form>`: `showBack` (padrão `true`, `router.back()`), `onBack`/`backLabel` opcionais; primário é `type="submit"` se `onConfirm` ausente, senão `type="button"`. Props genéricas: `isLoading`, `disabled`.
- Por padrão o `Footer` é uma barra fixa no rodapé (`sticky`), para formulários de página inteira com uma ação só (criar/editar entidade e usuário). Com **`sticky={false}`** ele vira uma linha de ações dentro do bloco: use em formulários que convivem com outros na mesma tela (blocos da conta, convite da equipe) e em formulário dentro de um cartão estreito, como o do onboarding, onde a barra fixa desenharia uma faixa no meio do cartão.
- Barra fixa publica **`data-sticky-action-bar`** (o `Footer` fixo, a barra do `Container` e o `PageFormFooter` já publicam), e o `Navbar` e o `TopNavbar` (cabeçalho da área comum no `single`) publicam `data-panel-navbar`. O `<html>` do root layout reserva 80 px no `scroll-padding` do documento enquanto cada uma existir, para o campo focado por teclado não ficar atrás delas (WCAG 2.4.11). Barra fixa nova sem o atributo, ou mais alta que 80 px, volta a esconder o foco; `__tests__/focusNotObscuredScrollPadding.test.tsx` e o E2E `focusNotObscured.spec.ts` acusam.
- Em diálogo (`AlertDialog`) com formulário, não use `Footer`: use `AlertDialogFooter` com dois `Button`, cancelar `type="button" variant="outline"` e confirmar `type="submit"`. O `type="button"` do cancelar é obrigatório, senão ele envia o formulário. Confirmação de ação destrutiva usa `variant="destructive"` (no `AlertDialogAction` ou no `Button` de confirmar).
- Layout de campos em grelha: **`FormContainer`** — 1 coluna no mobile, 2 no `md+`; filhos com `display: contents` para cada campo ocupar uma célula.
- Páginas de formulário: `Container` com **`contentOnly`** + **`FormSurface`** (`shared/components/ui/FormSurface.tsx`), que é o cartão do formulário; o `Container` não desenha painel de fundo. O `loading.tsx` da tela usa o mesmo `FormSurface` em volta do `FormSkeleton` (`columns={1}` quando o formulário é de uma coluna). Erro de carga: prop **`loadError`** (string) para renderizar **`LoadErrorState`** em vez do conteúdo principal. Fora do `Container`, passe `onRetry={() => refetch()}` e `retrying={isFetching}` ao `LoadErrorState` para oferecer "Tentar de novo".

## Campos compostos (design system + RHF)

- Use **`HookFormInput`**, **`HookFormTextarea`**, **`HookFormSelect`**, **`HookFormRadioGroup`**, **`HookFormDateInput`**, **`HookFormSwitch`** em vez de reinventar, cada um importado do próprio arquivo (`@repo/design-system/components/form/hookform/hookformInput`). O barrel `components/form/hookform` é reprovado pelo `noRestrictedImports` do `biome.jsonc` nos apps: ele leva o calendário e o `input-otp` a todo formulário.
- **`RadioOption`**: importar de `@repo/design-system/components/ui/radio-group-input` (o barrel `components/ui` é reprovado pelo Biome nos apps).
- **Labels**: passar strings do dictionary na prop **`label`** quando houver rótulo visível; **`description`** no switch só quando precisar de texto extra (ex.: a11y com `sr-only`).
- **Erros**: os compostos do design system expõem **`error`** (string); o `HookForm*` liga isso à mensagem do resolver. Não reintroduzir `errorMessage`.
- Detalhe de implementação (Popover+Calendar no `DateInput`, `Switch` com label opcional, reexports em `index.ts`): **`AGENTS.md`** e [`packages/CLAUDE.md`](../../packages/CLAUDE.md).

## i18n e a11y

- **Não** use strings literais em JSX para mensagens de interface, placeholders, `aria-label`, confirmações, toasts ou títulos de coluna. Centralize em `@repo/internationalization` (mesmo padrão de chave em `pt-br`, `en`, `es`) — use a skill `/i18n-sync`.
- Resolver locale: prefira `getDictionary()` (client/server). Os helpers já aplicam fallback/default. O do client segue o segmento `[locale]` via `LocaleProvider` (montado no root layout); o do servidor segue o mesmo segmento, que o `proxy.ts` repassa no header `x-request-locale`, e só cai no cookie `x-locale` quando o header falta. Componente client acima do segmento `[locale]` usa `useDictionary()`, para re-renderizar na troca de idioma.
- Ao guardar um objeto/fatia do dictionary em variável, use **nome descritivo** (`adminUsersForm`, `entitiesMessages`, …), **nunca** letras soltas como `t`/`d`.
- Para Zod, injete mensagens a partir do `dictionary` (ex.: `buildXxxSchema(dictionary)`), não texto fixo no schema compartilhado.
- Layouts responsivos: mobile primeiro, breakpoints consistentes com o design system.

## Erros e fluxo

- Evite `try`/`catch` vazios. Para mutations, use `mutate(data, { onSuccess, onError })` ou trate o erro explicitamente (log + fallback), alinhado ao `onError` do hook.
- Na página, passe o **payload completo** do formulário para a mutation quando o hook já fizer o mapeamento para a API (`mutate(values)`), evitando objeto intermediário redundante.
- Evite criar função nomeada de **uma linha** usada **uma única vez**; prefira callback inline quando o objetivo for só legibilidade.

## Autenticação / admin / contexto de painel

> 📖 **Regra de negócio completa: [`docs/AUTH-PANEL.md`](../../docs/AUTH-PANEL.md)** — matriz papel × painel × rota, contrato de headers, códigos de erro, ciclo de vida do estado. Leia antes de mexer em qualquer coisa de auth.

- Guards no servidor (proxy → `requireSession` → `requireAdmin` → guard da API). Nunca confiar só em UI oculta para "área admin".
- **O estado de painel é semeado pelo servidor.** `app/layout.tsx` resolve o snapshot (`lib/server/panelSnapshot.ts`) e injeta via `initialPanel`; o store é inicializado sincronamente no render. **Não** reintroduza descoberta de contexto por rede no cliente (`/auth/me` para saber o próprio papel) — é o que fazia os controles de painel desaparecerem durante o reload.
- **Cookie manda, localStorage espelha**: cookies `bp:panel-request-role` / `bp:impersonate-firebase-uid` são a autoridade (Server Components leem); o localStorage guarda o mesmo + o nome de exibição.
- **Troca de contexto usa `router.refresh()`**, nunca `window.location.reload()`.
- **Lógica pura em `shared/lib/panelState.ts`** (normalização, visibilidade dos controles, espelhos) — é onde os testes de regressão batem. Visibilidade nunca depende de estado assíncrono.
- **`AuthRequestPanelProvider` é o único dono dos headers de auth do `apiClient`** (token + `x-*`, escritos juntos). Nenhum outro componente escreve ou limpa — propriedade dividida já causou 403 em toda request de impersonação.
- **Hooks que leem dado autenticado usam `useAuthorizedQuery`**, nunca `useQuery` direto: request antes do token volta 401 e o React Query cacheia a falha.
- **Trocar de sujeito (usuário de contexto ou painel) faz `queryClient.resetQueries()`** — descarta o dado do sujeito anterior **e** refaz o que está na tela (`clear()` não refaz). Uma navegação por troca: `push` ao mudar de painel, `refresh` ao mudar de usuário — as duas no mesmo tick se cancelam.
- **Estado de UI persistido no browser tem de ser resolvido no servidor.** Ler `localStorage`/cookie dentro de um `useState` de componente cliente roda no SSR também, onde o valor não existe: o servidor renderiza o default, o cliente o valor salvo, e o resultado é mismatch de hidratação + "pisca" na tela. Padrão: um helper em `lib/server/` lê o cookie e o layout passa como prop (ex.: `resolveSidebarDefaultOpen` → `SidebarProvider defaultOpen`).
- **Pós-login (admin vs comum)**: `AppDesignProvider` passa `resolveDefaultPostLoginPath`; Google/sign-up usam `resolveAppPostLoginPath`. O sanitizador de `?redirect=` é `postAuthRedirectTarget` de `@repo/auth/redirect` (guard de open-redirect — não duplique).
- **Pós-login é carga completa, nunca `router.push`.** O `AppDesignProvider` passa `postLoginNavigation="full-page"` ao `AuthProvider`, e o Google dos formulários navega com `window.location.replace`. O store do painel nasce no layout raiz com o snapshot da tela de login, sem sessão; uma navegação client-side leva esse store para o painel e todo `useAuthorizedQuery` fica parado até recarregar. A carga completa só acontece depois de o cookie estar gravado, então quem decide o destino é o proxy.

## Nomes de arquivos e estilo

- Módulos de feature em **camelCase** (ex.: `userFormFields.tsx`); componente React exportado em **PascalCase** (`UserFormFields`).
- Evite arquivos que só reexportam um único símbolo; importe do módulo concreto, salvo barrel já estabelecido do pacote.
- Preferir componentes de `@repo/design-system` antes de duplicar primitives. Tailwind: seguir padrão dos arquivos vizinhos.

## 404

- UI de rota não encontrada: **`NotFoundPage`** (RSC) + `app/not-found.tsx` (não há `not-found` sob `[locale]`); textos em `apps.app.pages.common.notFound`; botão "início" com `href` resolvido no servidor (`resolveNotFoundHomePath`: comum → `commonHomePath(locale)`, que é `/{locale}` no `split` e `/{locale}/dashboard` no `single`; admin → `/{locale}/admin`).

## Visual e movimento

- Toda tela segue [`docs/DESIGN.md`](../../docs/DESIGN.md). Para desenhar ou redesenhar uma, comece pela skill `anti-ui-slop` (roteiro `operate` para painel); para movimento e toque, `emil-design-eng`; para o pior caso de dados, `break-ui`; para revisar, `web-design-guidelines`. Feche com o gate de 6 perguntas da seção 5 do contrato.
- Toast só por `useAlert()` (Sonner, montado no `DesignSystemProvider`). Não monte outro `Toaster`.

## Validação visual

- Toda mudança de UI/fluxo deve ser validada com a skill **`agent-browser`** antes de concluir (ver regra de ouro 11 no `CLAUDE.md` raiz).

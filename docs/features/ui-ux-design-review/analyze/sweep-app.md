# Pente fino de UI/UX: painel (`apps/app`)

Segunda passada sobre o painel, na frente de `apps/app`. Escopo: `app/[locale]/(authenticated)/(common)`, `(admin)`,
`(unauthenticated)`, os layouts, `loading.tsx`, `error.tsx`, `not-found` e `apps/app/shared/components/ui/`. A landing,
os primitivos do design system e a performance são de outras frentes; quando um achado daqui nasce num primitivo, ele
aparece com a frente dona indicada.

Nada foi renderizado. Nenhum app subiu, nenhum browser abriu, nenhuma captura foi feita. O que depende de tela
renderizada está marcado "medir no /test" e reunido na seção 6.

Achados que já estão no `plan.md` (G1 a G17, M1 a M21) não se repetem. Quando um achado daqui toca o mesmo ponto, ele
cita o ID existente.

## 1. Método

| Skill | Como rodou | Resultado |
|---|---|---|
| `hallmark` (audit) | `node .claude/skills/hallmark/scripts/sloplint.mjs "apps/app/app/[locale]" --scope app` e `node .claude/skills/hallmark/scripts/sloplint.mjs apps/app/shared/components/ui --scope app`, da raiz, sem `--render` nem `--url`. Sistema travado: `docs/DESIGN.md`. Escopo `app` (regras de tela de trabalho, `references/flow.md` § App screens) | `[locale]`: 13 FAIL, 28 REFLEX, 2 WARN em 147 arquivos. `shared/components/ui`: 5 FAIL, 2 REFLEX, 5 WARN em 26 arquivos. Todos classificados nas seções 3 e 4 |
| `impeccable audit` | `.claude/skills/impeccable/scripts/impeccable detect apps/app/app apps/app/shared/components` | 210 arquivos, 0 achados. O próprio detector avisa que sem página renderizada as regras de contraste e texto pequeno não rodam. A nota por dimensão da seção 2 é leitura de código |
| `impeccable critique` | Só o que se julga no código: hierarquia, estados, consistência entre telas | Seções 2 e 3 |
| `web-design-guidelines` | Regras de `references/command.md` (snapshot `434b7f9`) contra os arquivos do escopo, com `grep` por `transition-all`, `outline-none`, `onClick` em `div`, `autoComplete`, `router.push`, `...`, datas e números fixos | Seção 3 |
| `anti-ui-slop` | Playbooks `operate` e `audit` sobre as telas principais | Seção 3 e gate da seção 2 |
| `thinkui-anti-slop` | Gate de 6 perguntas por tela principal. Sem MCP do ThinkUI nem do Uizze: a pergunta 2 (evidência) foi pulada | Seção 2 |
| `frontend-design` | Leitura de direção: o painel é superfície de operar, com o contrato de `docs/DESIGN.md` travado. Não há marca nem layout a propor nesta passada | Nada a mudar na direção; achados de hierarquia na seção 3 |
| `ui-ux-pro-max` | Checklist da Quick Reference §1 a §9 aplicado ao código | Seção 3 |
| `design-taste-frontend-v1` | Não rodou. A skill tem `disable-model-invocation` e só roda quando o usuário digita `/design-taste-frontend-v1` | Pendente: rodar à mão se o usuário quiser os mostradores de variação, movimento e densidade |
| `emil-design-eng` | Revisão de interação e polimento no formato Before/After | Seção 5.1 |
| `find-animation-opportunities` | Varredura de lacunas de feedback, estado que "teletransporta" e entradas em grupo, com o gate de frequência, propósito, duração e função | Seção 5.2 |
| `review-animations` | Não rodou. Mesmo bloqueio: `disable-model-invocation`, só por `/review-animations` | Pendente. O inventário de movimento da seção 5.3 cobre a parte de leitura |
| `animation-performance` | Inventário do que anima no painel, com propriedade e momento em que toca | Seção 5.3 |
| `animation-vocabulary` | Nome de cada movimento encontrado | Usado nas seções 5.2 e 5.3 |
| `break-ui` | Só raciocínio sobre tabelas, cards e cabeçalhos com dado de pior caso (nome longo, e-mail sem quebra, lista vazia, contagem 1, número enorme, emoji, texto não latino). Sem fixture, sem alternador, sem render | Seção 5.4 |
| `mobile-native` | Leitura de viewport, alvo de toque, teclado virtual, área segura e `theme-color` a 390 px | Seção 5.5 |
| `ask-sonner` | Mapa dos 23 arquivos que usam `useAlert()` e da montagem do `Toaster` | Seção 5.6 |
| `pick-ui-library` | Não rodou: `disable-model-invocation`. Dois componentes sem consumidor real foram anotados (A33) sem passar pela skill | Pendente, só se o usuário quiser decidir o destino deles |

## 2. Nota por dimensão e gate da seção 5

Nota 0 a 4 lida do código, só do painel. Vale como linha de base estática; a nota que conta é a que o `/test` mede
renderizando.

| Superfície | A11y | Perf | Tema | Responsivo | Integridade | Achado que pesa (além dos do `plan.md`) |
|---|---|---|---|---|---|---|
| Painel comum | 3 | 3 | 4 | 3 | 3 | Erro de página sem "Tentar de novo" (A02); troca de seção da conta perde edição (A05); rolagem suave em toda troca de rota (A01) |
| Admin | 2 | 3 | 4 | 2 | 3 | Select de impersonação sem rótulo (A06); navbar a 390 px pinta a versão desktop antes (A07) |
| Autenticação | 3 | 3 | 4 | 3 | 3 | Sem seletor de idioma (A08); erro de rede no convite parece convite inválido (A19) |
| Shell (layouts, 404, erro) | 3 | 3 | 3 | 3 | 3 | Sem `error.tsx` por segmento (A13); 404 sem `h1` (A12) |

Gate, uma linha por pergunta e por tela principal:

| Pergunta | Início comum | Entidades (lista e formulário) | Conta | Organização | Admin (início, usuários, auditoria) | Autenticação e onboarding |
|---|---|---|---|---|---|---|
| 1. Específico | Genérico de propósito (core de boilerplate) | Idem; é o CRUD de referência | Idem | Idem | Idem | Idem |
| 2. Evidência | Pulado: sem ThinkUI nem Uizze | Pulado | Pulado | Pulado | Pulado | Pulado |
| 3. Estados | Os quatro cobertos, com retry | Vazio e carregando cobertos; erro sem retry (A02); esqueleto muda de forma sob impersonação (A32) | Erro sem retry (A02); erro de sessões e compras vira vazio (M3, A03) | Erro de membros e convites vira vazio (A03) | Lista de usuários sem erro (M2); filtros fora da URL (A17) | Convite: erro de rede sem retry (A19); onboarding sem retry (A02) |
| 4. Conteúdo | Sem dado inventado | Placeholder repete o rótulo (A27) | Limpo | Limpo | Ponto médio juntando metadados (A25) | Limpo |
| 5. Hierarquia | `h1` com saudação; métrica e gráfico logo abaixo | `h1` único; a 390 px o nome da página aparece duas vezes (A31) | Seção com `h2` por aba | `h2` por bloco | `h1` único | `AuthCard` com `h1`; onboarding com `h1` menor que o `h2` (M16) |
| 6. Limites | Nada renderizado: contraste, alvo, estouro a 390 px ficam para o `/test` | Idem | Idem | Idem | Idem | Idem |

## 3. Achados

Severidade: 🔴 grave, 🟡 médio, 🟢 baixo. "Medir no /test" marca o que só se confirma renderizando.

| # | Arquivo:linha | Skill | Sev. | Regra / problema | Correção sugerida | Medir no /test |
|---|---|---|---|---|---|---|
| A01 | `apps/app/app/layout.tsx:69-74` | `emil-design-eng`, `animation-performance` | 🟡 | `scroll-smooth` no `<html>` sem `data-scroll-behavior="smooth"`. No Next 16.4.6, `disableSmoothScrollDuringRouteTransition` (`node_modules/next/dist/shared/lib/router/utils/disable-smooth-scroll.js`) só desliga a rolagem suave durante a navegação quando o atributo existe. Sem ele, toda troca de rota a partir de uma página rolada anima a volta ao topo. É ação de 100+ vezes por dia, que não deve animar | Acrescentar `data-scroll-behavior="smooth"` ao `<html>`. A rolagem suave continua só para âncora e foco programático | Sim: rolar a lista de entidades, abrir "Editar" e conferir que a nova página começa no topo sem animação |
| A02 | `apps/app/shared/components/ui/Container.tsx:122-136` | `thinkui-anti-slop` (estados), `ui-ux-pro-max` (`error-recovery`) | 🟡 | O `Container` não aceita `onRetry`, então o erro de carga em nível de página mostra só a mensagem. Afeta `EntitiesListClient.tsx:181`, `EditEntityClient.tsx:112`, `OrganizationClient.tsx:43`, `AccountClient.tsx:34`, `AdminAccountClient.tsx:34`, `admin/(pages)/users/(pages)/edit/[id]/page.tsx:90` e `OnboardingClient.tsx:178-183`. As seções que usam `LoadErrorState` direto já têm o botão (ex.: `CommonHomeClient.tsx:124-128`) | Props `onRetry` e `retrying` no `Container`, repassadas ao `LoadErrorState`, e cada tela passa o `refetch` da query | Sim: bloquear a rota da API e conferir "Tentar de novo" nas sete telas |
| A03 | `organization/(components)/OrganizationMembersTable.tsx:143-145`, `OrganizationInvitationsTable.tsx:108-110`, `account/(components)/AccountPurchasesSection.tsx:130` | `thinkui-anti-slop` (estados) | 🟡 | Mesmo padrão do M3 em três lugares novos: o erro de carga vira o `emptyText` da tabela, sem ícone de erro nem "Tentar de novo" | Entra na tarefa direta 1 do `plan.md` (seção 7): `LoadErrorState` com `onRetry` no lugar do `emptyText` | Sim |
| A04 | `apps/app/shared/components/ui/Sidebar.tsx:87-135` com `packages/design-system/components/ui/sidebar.tsx:684` | `ui-ux-pro-max` (`nav-state`, `empty-nav-state`), `anti-ui-slop` | 🟡 | Com a sidebar recolhida em ícones, o ramo "Conta" (`(common)/routes.tsx:51-79`) vira um botão morto: o `SidebarMenuSub` tem `group-data-[collapsible=icon]:hidden`, então clicar abre um submenu invisível | No modo ícone, o gatilho do ramo navega para o primeiro item ou abre um `DropdownMenu` ao lado com os subitens | Sim: recolher a sidebar a 1440 px e clicar em "Conta" |
| A05 | `account/(components)/AccountTabs.tsx:76-86, 129-133, 161-172` | `ui-ux-pro-max` (`sheet-dismiss-confirm`), `web-design-guidelines` (aviso de alteração não salva) | 🟡 | Trocar de seção pela aba ou pelo `NativeSelect` usa `history.replaceState` e não passa pelo `useUnsavedChangesGuard`. O `TabsContent` do Radix desmonta o painel inativo, então uma edição suja em Perfil ou Preferências some sem o diálogo que a navegação por link mostra | `selectTab` consulta o guarda antes de trocar (o mesmo `confirmNavigation` de `useUnsavedChangesGuard`) | Sim: editar o nome em Perfil, trocar para Segurança e voltar |
| A06 | `apps/app/shared/components/ui/PanelNavbarControls.tsx:274-281` (desktop) e `:234-247` (mobile) | `web-design-guidelines` (form control sem label), `ui-ux-pro-max` (`aria-labels`) | 🔴 | O `Select` de impersonação não tem `aria-label`. Sem valor, o nome vem do placeholder; com valor, o leitor de tela anuncia só o nome do usuário escolhido, sem dizer o que o controle faz. No mobile, o `DropdownMenuLabel` visível não está associado ao campo. O `Select` de ambiente, ao lado, tem `aria-label` | `aria-label={navbarCopy.selectUserPlaceholder}` (ou chave própria de rótulo, nos três idiomas) nos dois `Select` | Sim: leitor de tela no navbar do admin |
| A07 | `apps/app/shared/components/ui/PanelNavbarControls.tsx:190-254`, `packages/design-system/hooks/useMobile.ts:6,18` | `mobile-native`, `web-design-guidelines` | 🟡 | `useIsMobile` devolve `false` no primeiro render. A 390 px o navbar do admin pinta primeiro os dois `Select` de 11rem e 15rem e só depois troca pelo dropdown: salto de layout e estouro momentâneo. Além disso, o mobile põe `Select` (popover em portal) dentro de `DropdownMenu` (`role="menu"`): a semântica de menu não comporta campos, e o clique no popover do `Select` cai fora do menu | Trocar o ramo JS por classes (`md:hidden` / `hidden md:flex`) e o `DropdownMenu` por `Popover` | Sim: a 390 px, recarregar o admin e abrir o seletor de ambiente e o de usuário |
| A08 | `app/[locale]/(unauthenticated)/layout.tsx:22-38`; também `onboarding/(components)/OnboardingClient.tsx:144-153` e `confirm-email/(components)/ConfirmEmailClient.tsx:264` | `ui-ux-pro-max` (`persistent-nav`), `frontend-design` | 🟡 | Entrada, cadastro, recuperação, convite, onboarding e confirmação de e-mail não têm seletor de idioma. O painel tem um no navbar. Quem chega pelo idioma errado só troca editando a URL | `LanguageSwitcher icon` ao lado do `ModeToggle` no cabeçalho da autenticação (depois do G1, sem bandeira) e no topo do onboarding | Sim |
| A09 | `apps/app/shared/components/ui/ProfileDropdown.tsx:110` | `find-animation-opportunities` (lacuna de feedback) | 🟢 | "Sair" fecha o menu e não mostra nada até o redirecionamento. Em rede lenta o clique parece perdido | Manter o item com `Spinner` e desabilitado enquanto `signOut.isPending`, ou um `useAlert` de carregamento | Sim, com rede lenta |
| A10 | `apps/app/shared/components/ui/ProfileDropdown.tsx:58-69` | `hallmark` (26a/26b), `docs/DESIGN.md` (pressable) | 🟡 | O gatilho é o `DropdownMenuTrigger` cru (`dropdown-menu.tsx:25-34`, sem classe). Sem `pressable`, sem hover, e o foco cai no `outline-ring/50` do base (`globals.css:205`) em vez do anel de 3 px do contrato. O sloplint não pega porque a classe não está no arquivo | `asChild` com um `Button variant="ghost"` (como o `SidebarTrigger` do `Navbar.tsx:27`), ou as classes `pressable rounded-md hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/40` | Sim: Tab até o avatar, claro e escuro |
| A11 | `apps/app/shared/components/ui/ProfileDropdown.tsx:53-54` | `break-ui` | 🟢 | Iniciais por `slice(0, 2)`: "Aleksandra Wiśniewska" vira "Al", um nome que começa com emoji corta o par substituto, e `displayName === ""` deixa o avatar vazio (o `??` não cobre string vazia). O `RecordAvatar` já resolve isso com `initialsOf` (`RecordAvatar.tsx:20-33`) | Reusar `initialsOf(displayName \|\| email \|\| "")` | Não |
| A12 | `apps/app/shared/components/ui/NotFoundPage.tsx:25-27` | `web-design-guidelines` (headings), `ui-ux-pro-max` (`heading-hierarchy`) | 🟡 | A página 404 não tem `h1`: `CardTitle` é `div` (`packages/design-system/components/ui/card.tsx:30-38`). O `global-error.tsx:34` tem `h1` | `<h1>` dentro do `CardTitle` (ou `CardTitle asChild` se o primitivo ganhar a prop) | Não |
| A13 | `apps/app/app/` (nenhum `error.tsx`; só `global-error.tsx`) | `anti-ui-slop` (estados), `ui-ux-pro-max` (`error-recovery`) | 🟡 | Uma exceção de render em qualquer tela sobe até o `global-error.tsx`, que troca o `<html>` inteiro: some a sidebar, o navbar e o contexto. O erro de dado já é tratado pelo `Container`, mas o erro de render não tem fronteira | `error.tsx` em `(authenticated)/(common)/(pages)` e `(admin)/admin/(pages)` com `LoadErrorState` e `reset` como `onRetry`, mantendo o shell | Sim: forçar um erro de render numa tela |
| A14 | `apps/app/app/global-error.tsx:31-47` | `ui-ux-pro-max` (`error-clarity`) | 🟢 | Só título e "Tentar de novo": sem descrição do que aconteceu nem caminho para o início se o retry falhar. Usa `min-h-screen` onde o resto usa `min-h-dvh` | Uma linha de descrição e um link para o início, ambos do dicionário; `min-h-dvh` | Não |
| A15 | `(common)/(pages)/(components)/CommonHomeClient.tsx:146`; `PanelNavbarControls.tsx:190-207` | `anti-ui-slop`, `ui-ux-pro-max` (`disabled-states`) | 🟡 | Sob impersonação, o início desabilita o CTA do estado vazio sem o `ImpersonationReadOnlyNotice` que entidades, conta e organização mostram. A 390 px, a única pista de quem está sendo impersonado fica escondida dentro do dropdown do ambiente | `ImpersonationReadOnlyNotice` no início; no mobile, o gatilho mostra o nome do usuário impersonado (truncado) em vez de só "Comum" | Sim, impersonando a 390 px |
| A16 | `EntitiesListClient.tsx:151-153, 171-176`; `UsersListClient.tsx:192-194, 212-215`; `CommonHomeClient.tsx:144-148` | `web-design-guidelines` (links para navegação) | 🟢 | "Adicionar", "Editar" e o CTA do vazio navegam com `router.push` num `<button>`: não abrem em nova aba com Cmd/Ctrl+clique e não mostram o destino | `Link` com `buttonVariants`, como `AuthActionLink.tsx:18-25`. O `ActionsMenu` pode receber `editHref` | Não |
| A17 | `admin/(pages)/audit/(pages)/(home)/AuditListClient.tsx:28` | `web-design-guidelines` (URL reflete estado), `hallmark` (app screens: estado na URL) | 🟢 | Filtros da auditoria em `useState`: recarregar ou compartilhar o link perde o filtro. A aba da conta já vive na URL (`AccountTabs.tsx:71-96`) | Filtros em query string, lidos com `useSearchParams` | Não |
| A18 | `OrganizationInvitationsTable.tsx` (reenviar) com `InviteMemberForm.tsx:66-67` | `find-animation-opportunities` (feedback) | 🟢 | "Reenviar" numa linha usa o mesmo `inviteMutation` do formulário: o botão "Convidar" lá em cima entra em carregamento, e a linha não mostra nada | Mutação separada para reenvio, ou estado pendente por `id` na linha | Sim |
| A19 | `(unauthenticated)/invite/components/InvitationAcceptance.tsx:84-115` | `ui-ux-pro-max` (`error-clarity`, `timeout-feedback`) | 🟡 | Uma falha de rede ou 5xx cai no ramo de "convite inválido": título de convite inválido, ícone de link quebrado e só "Ir para a entrada". A pessoa conclui que o convite morreu quando a falha era passageira | Ramo próprio para erro sem código de convite: título de falha de carga e `refetch` como "Tentar de novo" | Sim: derrubar a API e abrir um link de convite |
| A20 | `onboarding/(components)/OnboardingClient.tsx:45-51, 154-177` | `web-design-guidelines` (foco), `ui-ux-pro-max` (`focus-management`) | 🟡 | Ao avançar de etapa, o botão que tinha o foco desmonta e o foco cai no `body`. O leitor de tela não anuncia a etapa nova | Focar o `h2` da etapa (`tabIndex={-1}` e `ref`) quando `step` muda | Sim, com teclado e leitor de tela |
| A21 | `packages/design-system/components/ui/table.tsx:314` (frente design-system) | `mobile-native` (§4) | 🟡 | A busca da tabela é `text-sm` (14 px) também no mobile. O `input.tsx:23` faz `text-base md:text-sm`; a busca não. No iOS, focar a busca de qualquer lista do painel dá zoom na página e não volta | `text-base md:text-sm` na busca da tabela. Registrado aqui porque aparece em toda lista do painel; a correção é da frente do design system | Sim, só em iPhone real (emulação não reproduz) |
| A22 | `admin/(pages)/users/(pages)/(home)/UsersListClient.tsx:56-67` | `ui-ux-pro-max` (`color-not-only`), `web-design-guidelines` | 🟢 | "Último acesso aproximado" se distingue só por itálico e por `title`, que não aparece no toque nem no teclado | Sufixo visível curto (ex.: "aprox.") do dicionário, ou ícone com rótulo | Não |
| A23 | `UsersListClient.tsx:135-158` | `ui-ux-pro-max` (`disabled-states`) | 🟢 | O switch da própria conta fica desabilitado e explica o motivo só em `title`. Elemento desabilitado não recebe foco, e o `title` não aparece no toque | Texto de apoio na célula ou `aria-describedby` ligado a um texto visível | Não |
| A24 | `admin/(pages)/(components)/BillingRevenueCard.tsx:51-59` | `break-ui` | 🟢 | O valor em `text-3xl` tem `[overflow-wrap:anywhere]`, que pode partir "R$ 1.234.567,89" no meio num card estreito. O `MetricStrip.tsx:31-33` evita isso de propósito com `whitespace-nowrap`. O fallback da linha 58 mostra o valor em unidade mínima ("123456 BRL") quando `formatPlanPrice` devolve `null` | `whitespace-nowrap` com tamanho menor em telas estreitas; fallback sem valor cru | Sim: receita de sete dígitos a 390 px |
| A25 | `RecentActivationsCard.tsx:65`, `BillingPlansCard.tsx:57`, `account/(components)/AccountSessionsPanel.tsx:54` | `hallmark` (piso 10, regra 63) | 🟢 | Metadados unidos por " · " montados em JS, fora do alcance do sloplint | Dois `span` com separação por espaço ou por linha; decidir junto com a landing | Não |
| A26 | `OrganizationMembersTable.tsx:61`, `OrganizationInvitationsTable.tsx:41` | `break-ui` | 🟢 | `break-all` no e-mail quebra no meio da palavra mesmo quando cabe. O resto do painel usa `[overflow-wrap:anywhere]` (ex.: `UsersListClient.tsx:109`) | Trocar por `[overflow-wrap:anywhere]` | Sim, a 390 px |
| A27 | `entities/(components)/EntityFormFields.tsx:114-116, 124-127, 189-191`; `admin/(pages)/users/(components)/UserFormFields.tsx:42-44, 76-78, 90-93` | `web-design-guidelines` (placeholder com exemplo) | 🟢 | Placeholders repetem o rótulo, e o switch de ativo usa o mesmo texto em `label` e `description`, lido duas vezes | Placeholder com exemplo ou nenhum; `description` com o efeito do switch | Não |
| A28 | `admin/(pages)/users/(pages)/create/page.tsx:45-90` e `edit/[id]/page.tsx`; `UserFormFields.tsx:39-47` | `ui-ux-pro-max` (`sheet-dismiss-confirm`) | 🟢 | Os formulários de usuário do admin não usam `useUnsavedChangesGuard`, que entidades e conta usam. O e-mail não tem `spellCheck={false}` | Guarda e `spellCheck={false}`, como em `entities/(pages)/create/page.tsx:60-62` | Não |
| A29 | `apps/app/shared/components/ui/SettingsSection.tsx:47-49` | `break-ui` | 🟢 | `leading-none` no `h3`: um título que quebra em duas linhas (es e en a 390 px) fica com as linhas encostadas | `leading-tight` | Sim, a 390 px em es |
| A30 | `apps/app/shared/components/ui/Sidebar.tsx:169-173` | `emil-design-eng`, `find-animation-opportunities` | 🟢 | O nome da marca depende de `sidebar.open`, que é o estado do desktop. No sheet mobile, com a sidebar desktop recolhida (cookie), o nome some. No desktop, ele aparece de estalo enquanto a largura ainda anima | Esconder por classe (`group-data-[collapsible=icon]:hidden`), como os rótulos do primitivo, e deixar o sheet sempre com o nome | Sim |
| A31 | `apps/app/shared/components/ui/Header.tsx:31-43` | `anti-ui-slop` (hierarquia) | 🟢 | Abaixo de `md` os breadcrumbs somem e o `Header` mostra só o `BreadcrumbPage`, que repete o `h1` do `PageHeader` logo abaixo. A 390 px a tela gasta 56 px para dizer o nome da página duas vezes | Esconder o `Header` abaixo de `md` quando ele só teria a página atual, ou mostrar o item pai como link de volta | Sim, a 390 px |
| A32 | `apps/app/shared/components/ui/Container.tsx:33-44` | `ui-ux-pro-max` (`content-jumping`) | 🟢 | Sob impersonação a lista de entidades não tem prefetch (`entities/(pages)/(home)/page.tsx:20-30`): passa pelo `TableSkeleton` da rota, depois pelo `LoadingPanel` genérico do `Container` (uma barra e um bloco de 256 px) e só então pela tabela. O esqueleto muda de forma no meio | Prop de esqueleto no `Container` (ou `TableSkeleton` quando a tela é lista) | Sim, impersonando |
| A33 | `apps/app/shared/components/ui/PageBreadcrumb.tsx`, `ScrollToTopButton.tsx:31-35` | leitura (pick-ui-library não rodou) | 🟢 | Os dois só aparecem no playground. `PageBreadcrumb` duplica o que o `Header` faz. Se um fork usar o `ScrollToTopButton`, o `fixed bottom-4` cobre a barra de ações fixa (`Footer`, `PageFormFooter`) | Remover `PageBreadcrumb` ou fazer o `Header` usá-lo; no botão, subir acima da barra quando `data-sticky-action-bar` existir. G3 continua valendo | Não |
| A34 | `packages/design-system/lib/themeColor.ts` com `apps/app/app/layout.tsx:75-77` | `mobile-native` (§10) | 🟢 | O `theme-color` segue `prefers-color-scheme`, mas o painel troca o tema por classe e cookie. Quem escolheu escuro num sistema claro vê a barra do navegador clara | Atualizar a meta no cliente quando o tema resolvido muda | Sim, em celular |
| A35 | `EntitiesListClient.tsx:112-133`, `UsersListClient.tsx:135-158` | `mobile-native`, `ui-ux-pro-max` (`touch-target-size`) | 🟢 | O switch da tabela tem cerca de 18 px de altura. Passa no WCAG 2.5.8 só pela exceção de espaçamento | Medir; se o círculo de 24 px encostar em outro alvo, aumentar a área clicável com pseudo-elemento | Sim, a 390 px |


## 4. Falsos positivos

| Achado | Onde | Motivo |
|---|---|---|
| `hallmark` 26a (sem `:focus-visible`) e 26b (sem `:active`/`:disabled`), 12 arquivos | `AuditFilters.tsx`, `CommonHomeClient.tsx`, `InviteMemberForm.tsx`, `ConfirmEmailClient.tsx`, `AuthActionLink.tsx`, `ForgotPasswordForm.tsx`, `InvitationAcceptance.tsx`, `ResetPasswordForm.tsx`, `SignInForm.tsx`, `EmailLinkCompletion.tsx`, `SecondFactorChallenge.tsx`, `SignUpFormClient.tsx`, `Container.tsx` | Os controles vêm de `Button`, `buttonVariants`, `HookForm*` ou da classe `authLinkClassName` em `(unauthenticated)/components/authLink.ts:2`, que já têm anel e estados. O lint lê o arquivo isolado. A exceção real é o gatilho do `ProfileDropdown` (A10), que o lint não apontou |
| `hallmark` 26b | `AccountActivityPanel.tsx`, `playground/layout.tsx` | Idem: sem controle próprio no arquivo |
| `hallmark` 19 (travessão) | `UsersListClient.tsx:104` | Já dispensado no `plan.md` 3.3 |
| `hallmark` F1 (aspas retas) | `AccountPurchasesSection.tsx:134`, `AccountSessionsPanel.tsx:140` | Já dispensado no `plan.md` 3.3 |
| `hallmark` 27 | `LoadErrorState.tsx:42` | Não é falso positivo: é o G2 |
| `hallmark` 30a | `LanguageSwitcher.tsx:18-20` | Não é falso positivo: é o G1 |
| `hallmark` 29 (vidro) | `Container.tsx:101`, `Footer.tsx:48`, `Navbar.tsx:22`, `PageFormFooter.tsx:28` | Já dispensado no `plan.md` 3.3 |
| `hallmark` 54 | `SettingsSection.tsx:44` | Já dispensado no `plan.md` 3.3 |
| `outline-none` | `authLink.ts:2`, `AccountPrivacyPanel.tsx:92` | Têm `focus-visible:ring-[3px]` na mesma classe |
| String de UI solta | Busca por texto em JSX, atributos `placeholder`/`title`/`aria-label`/`alt` literais e `toLocaleString("pt-BR")` fora do playground | Nada encontrado. O único `"pt-BR"` é o mapeamento de locale em `shared/lib/formatDisplayDateTime.ts:9`. O playground já é o M8 |
| Toast fora do `useAlert()` | `import` de `sonner` e `toast(` no escopo | Nada: todo toast passa por `useAlert()` |
| `window.confirm` / `alert` nativos | Escopo inteiro | Nada: toda ação destrutiva usa `AlertDialog` ou o `ActionsMenu` com confirmação |
| Rótulo de toque de 36 px no navbar | `Navbar.tsx:18, 27` | Passa no WCAG 2.5.8 (mínimo 24 px). Os 44 px da `ui-ux-pro-max` são diretriz de plataforma, não critério do contrato; já está na lista de medição do `plan.md` seção 6 |

## 5. Leitura por skill de interação e casos

### 5.1 `emil-design-eng`

| Before | After | Why |
|---|---|---|
| `scroll-smooth` no `<html>` sem `data-scroll-behavior` (`layout.tsx:74`) | Mesmo `scroll-smooth` com `data-scroll-behavior="smooth"` | Navegar é ação de centenas de vezes por dia; a rolagem ao topo tem de ser instantânea |
| Gatilho do `ProfileDropdown` sem `:active` (`ProfileDropdown.tsx:58`) | `pressable` (escala do contrato, zerada no movimento reduzido) | Todo clicável responde ao toque |
| Nome da marca montado por `sidebar.open &&` (`Sidebar.tsx:169`) | Classe que esconde no modo ícone | O texto aparece de estalo enquanto a largura anima e quebra a continuidade |
| "Sair" sem estado pendente (`ProfileDropdown.tsx:110`) | Item com spinner e desabilitado durante a mutação | O clique precisa de resposta antes do redirecionamento |

### 5.2 `find-animation-opportunities`

| # | Local | Hoje | Propósito | Frequência | Movimento sugerido |
|---|---|---|---|---|---|
| 1 | `onboarding/(components)/OnboardingClient.tsx:177` | A etapa nova troca de uma vez | Evitar troca brusca | Rara (primeira vez) | **Crossfade** do conteúdo da etapa: `opacity` de 0 a 1 em 150 ms, `ease-out` do contrato (`--ease-out`), sem deslocamento; com movimento reduzido, sem animação. Junto do foco do A20 |
| 2 | `Sidebar.tsx:169-173` | O nome da marca surge de estalo | Evitar troca brusca | Ocasional | **Fade** de `opacity` em `--duration-base` acompanhando o recolher; com movimento reduzido, instantâneo |

Recusados:

- Troca de seção da conta (`AccountTabs.tsx`): dezenas de vezes por dia e conteúdo de leitura. Sem animação.
- Linha que some ao excluir uma entidade (`useEntityCrud.tsx:208-225`): dado de tabela que a pessoa está lendo, e o toast com "Desfazer" já dá o retorno.
- Contador do sino de notificações: número que se lê; animar atrapalha.
- Ctrl/⌘+B da sidebar: ação de teclado. Já decidido no `plan.md` (decisão 2).
- Gráfico do início (`EntityTypeChart.tsx`): dado funcional; desenho animado da barra só atrasa a leitura.

Veredito: o painel precisa de pouco movimento e já está perto do certo. A mudança de maior efeito não é acrescentar nada, é tirar a rolagem suave da troca de rota (A01).

### 5.3 `animation-performance` e `animation-vocabulary`

| Elemento | Driver | Propriedades | Toca durante | Nome |
|---|---|---|---|---|
| Chevron do ramo da sidebar (`Sidebar.tsx:99`) | transição CSS | `transform` (rotate) | clique | **Rotate**; já é o M14 |
| Ícone de "Tentar de novo" (`LoadErrorState.tsx:44`) | `animate-spin` | `transform` | nova tentativa | **Loop** linear; já é o G2 |
| Rolagem do documento (`layout.tsx:74`) | `scroll-behavior: smooth` | posição de rolagem | troca de rota, foco | **Page transition** acidental; A01 |
| Barra de progresso do onboarding (`progress.tsx:24`, usada em `OnboardingClient.tsx:160-167`) | transição CSS | `transform` | troca de etapa | **Tween**; sem achado |

Nada no escopo anima `width`, `height`, `top`, `left`, `margin` ou `box-shadow`. As transições de layout da sidebar são do primitivo e já estão no lote 3 do `plan.md`. Tudo foi verificado só pelo código; quadro perdido só se confirma com gravação num celular de médio porte.

### 5.4 `break-ui` (raciocínio, sem fixture)

O que quebra está na tabela da seção 3 (A11, A24, A26, A29, A32). O que aguentou:

- Nome longo e sem espaço em tabela: `EntitiesListClient.tsx:75-77` e `UsersListClient.tsx:98-100` têm `[overflow-wrap:anywhere]` com `min-w` e `max-w`.
- E-mail sem quebra: `UsersListClient.tsx:109`, `RecentActivationsCard.tsx:75-82` e `NotificationItem.tsx:98-111` quebram onde precisam.
- Avatar sem foto ou com nome estranho: `RecordAvatar.tsx:16-33` usa grafema, ignora sufixo (Jr, III) e tem `shrink-0`.
- Número enorme no início: `MetricStrip.tsx:29-33` formata com `Intl.NumberFormat` do locale e evita partir o número.
- Lista vazia: entidades, usuários, auditoria, membros, convites e notificações têm `emptyText` ou `Empty` com texto do dicionário.
- Nome impersonado longo no navbar desktop: largura fixa com truncamento (`PanelNavbarControls.tsx:257-281`).
- Busca com páginas não carregadas: o `Table` avisa quando a busca não cobre as páginas pendentes (`table.tsx:247`).

Decisões em aberto: truncar ou quebrar o nome do usuário no gatilho do `ProfileDropdown` (hoje trunca o primeiro nome em `max-w-56`, o que serve); e se o fallback de receita sem formatação (A24) deve esconder o valor ou mostrar a moeda.

### 5.5 `mobile-native` a 390 px

Já resolvido no código: `-webkit-tap-highlight-color: transparent` (`globals.css:218`), `touch-action: manipulation` (`globals.css:251`), campos com `text-base` no mobile (`input.tsx:23`, `textarea.tsx:11`), `theme-color` por esquema (`themeColor.ts`), `min-h-dvh` nas telas de tela cheia, `scroll-pb-20` reservando a barra de ações fixa para o campo focado (`layout.tsx:74`), `overscroll-contain` no painel de notificações (`NotificationsList.tsx:164`). Sem `viewport-fit=cover`, os `env(safe-area-inset-*)` valem zero e as barras fixas de baixo não entram na área do indicador de início; nada a fazer enquanto o painel não pintar até a borda.

Achados: A07, A21, A34, A35. Pedem celular de verdade: o zoom da busca (A21), a barra de ações fixa com o teclado aberto nos formulários de entidade e de conta, e o `theme-color` (A34).

### 5.6 `ask-sonner`

Um `Toaster` só, montado no provider do design system (`packages/design-system/index.tsx:60`), com tema vindo do `next-themes` (`sonner.tsx:39`). Os 23 arquivos do escopo usam `useAlert()`; nenhum importa `sonner`. Toast com ação ganha duração maior para dar tempo de alcançar o botão pelo teclado (`useAlert.ts:12-30`), e a exclusão de entidade oferece "Desfazer" (`useEntityCrud.tsx:218`). Confirmações destrutivas usam `AlertDialog`: sair da organização, transferir posse, revogar sessão, remover método de entrada, trocar senha, excluir conta, além do `ActionsMenu`. Nenhum achado novo; o A09 e o A18 são de feedback no botão, não de toast.

## 6. Para o `/test`

Telas e estados que só se provam renderizando, além dos da seção 6 do `plan.md`:

| Tela | Rota | O que medir | Achado |
|---|---|---|---|
| Lista de entidades | `/{locale}/entities` | Rolar, abrir "Editar": a nova página começa no topo sem rolagem animada | A01 |
| Entidades, organização, conta, admin (edição) | `/{locale}/entities`, `/{locale}/organization`, `/{locale}/account`, `/{locale}/admin/users/edit/<id>` | Com a API bloqueada, cada tela mostra "Tentar de novo" e o botão refaz a carga | A02, A03 |
| Sidebar recolhida | qualquer tela do painel comum a 1440 px | Clicar em "Conta" no modo ícone leva a algum lugar | A04 |
| Conta | `/{locale}/account` | Editar o nome em Perfil e trocar de seção pede confirmação | A05 |
| Navbar do admin | `/{locale}/admin` a 390 px e 1440 px | Leitor de tela no `Select` de impersonação; ao recarregar a 390 px, o navbar não pinta a versão desktop; o `Select` dentro do menu abre e funciona | A06, A07 |
| Autenticação e onboarding | `/{locale}/sign-in`, `/{locale}/sign-up`, `/{locale}/onboarding` | Existe seletor de idioma | A08 |
| Navbar | qualquer tela | Tab até o avatar: anel de 3 px em claro e escuro; pressionar encolhe | A10 |
| Erro de render | qualquer tela do painel | A tela de erro mantém sidebar e navbar | A13 |
| Início impersonando | `/{locale}` a 390 px | Aviso de somente leitura visível e nome do impersonado acessível | A15 |
| Convite | `/{locale}/invite?token=…` com API fora | Mensagem de falha de carga com "Tentar de novo", não "convite inválido" | A19 |
| Onboarding | `/{locale}/onboarding` | Depois de avançar, o foco está no título da etapa nova | A20 |
| Listas no iPhone | `/{locale}/entities` | Focar a busca não dá zoom | A21 (só hardware) |
| Admin, início | `/{locale}/admin` a 390 px | Receita de sete dígitos não quebra no meio | A24 |
| Organização | `/{locale}/organization` a 390 px | E-mail quebra só onde precisa; reenviar convite não aciona o botão "Convidar" | A26, A18 |
| Conta em es | `/es/account` a 390 px | Títulos de seção em duas linhas não se sobrepõem | A29 |
| Sidebar mobile | qualquer tela a 390 px, com a sidebar desktop recolhida antes | O sheet mostra o nome da marca | A30 |
| Listas a 390 px | `/{locale}/entities`, `/{locale}/admin/users` | Cabeçalho da página não repete o título; alvo do switch | A31, A35 |
| Entidades impersonando | `/{locale}/entities` | O esqueleto não muda de forma até a tabela aparecer | A32 |

## 7. Por skill

| Skill | O que achou |
|---|---|
| `hallmark` (audit, sloplint estático) | 18 FAIL no total, 16 deles 26a falsos positivos de controle composto (seção 4); os reais são G1 e G2, já no plano. Pela leitura do piso: A10 (gatilho sem `pressable` nem anel), A17 (estado fora da URL), A25 (ponto médio) |
| `impeccable` (audit e critique) | Detector: 0 achados em 210 arquivos, sem as regras que exigem render. Leitura: notas da seção 2; A02, A12, A13 |
| `web-design-guidelines` | A06, A12, A16, A17, A20, A22, A27 |
| `anti-ui-slop` | A04, A13, A15, A31 |
| `thinkui-anti-slop` | Gate da seção 2; a pergunta 3 rendeu A02, A03, A19 e A32; a pergunta 2 foi pulada (sem chave) |
| `frontend-design` | Nada a mudar na direção: o painel é superfície de operar e o contrato fixa a linguagem. Contribuiu para A08 |
| `ui-ux-pro-max` | A04, A05, A14, A19, A20, A22, A23, A28, A32, A35 |
| `design-taste-frontend-v1` | Não rodou (só por `/design-taste-frontend-v1`) |
| `emil-design-eng` | A01, A10, A30 (tabela 5.1) |
| `find-animation-opportunities` | Duas oportunidades (crossfade do onboarding, fade da marca), cinco recusas, e as lacunas de feedback A09 e A18 |
| `review-animations` | Não rodou (só por `/review-animations`) |
| `animation-performance` | Inventário da 5.3; nenhuma propriedade de layout animada no escopo do painel; A01 |
| `animation-vocabulary` | Nomes da 5.2 e 5.3 (crossfade, fade, rotate, loop, tween, page transition) |
| `break-ui` | A11, A24, A26, A29, A32; a lista do que aguentou está na 5.4 |
| `mobile-native` | A07, A21, A34, A35; a base de toque e de viewport já está feita |
| `ask-sonner` | Nada: um `Toaster`, tudo por `useAlert()`, confirmações por `AlertDialog` |
| `pick-ui-library` | Não rodou (só por `/pick-ui-library`). A33 anota os dois componentes sem consumidor |

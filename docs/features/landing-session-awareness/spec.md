---
id: landing-session-awareness
title: Landing que reconhece a sessão e caminho de volta ao site
status: done
value: médio
effort: M
audience: produto
area: [apps/web, apps/app, packages/internationalization]
mode: ambos
depends_on: [app-layout-single-domain]
contends_on: ["apps/web/app/[locale]/components/header/index.tsx", apps/app/shared/components/ui/ProfileDropdown.tsx, apps/app/shared/components/ui/TopNavbar.tsx]
feature: landing-session-awareness
updated: 2026-12-17
---

# Landing que reconhece a sessão e caminho de volta ao site

> **Resumo**
> - **O quê:** quem está logado pode voltar à landing a qualquer momento, nos dois modos, e a landing mostra que a
>   pessoa está logada (avatar, nome e um botão para a área dela). Em `split` o painel abre o site original numa nova
>   aba; em `single` a área logada tem um "Voltar ao site" que leva à landing no mesmo domínio.
> - **Por quê:** hoje a landing é estática e não sabe da sessão: quem volta a ela parece deslogado e precisa entrar de
>   novo para chegar ao painel. E o único link do painel para o site é o "Ajuda e contato" do menu do avatar, que abre
>   a página de contato.
> - **Status:** `done` · valor médio · esforço M · produto. Entregue em 2026-12-17 na branch
>   `feat/app-layout-single-domain`, junto de `app-layout-single-domain` e `single-layout-top-navigation`; o plano está em
>   [`analyze/plan.md`](analyze/plan.md).
> - **Próximo passo:** commitar o plano do `/review` e abrir a PR da branch. A conferência do corte está no fim deste
>   arquivo.

## Problema

A landing é a vitrine do produto, e o usuário logado volta a ela para ver preços, novidades ou o contato. Hoje, a
partir do painel, ele só chega à página de contato, pelo menu do avatar. Quando chega à landing, o cabeçalho oferece
"Entrar" e "Criar conta", como se ele fosse um visitante. Os botões levam ao painel, mas a pessoa não tem sinal nenhum
de que continua logada. No modo `single`, em que landing e área logada dividem o domínio, essa quebra fica ainda mais
visível.

## O que já existe no repo

- `apps/web/app/[locale]/components/header/index.tsx:69-77`: o cabeçalho monta os itens fixos (início, preços,
  contato, documentação); os CTAs de entrar e criar conta são calculados em `:62-64` e desenhados em `:221-242` (no
  painel móvel, `:295-308`). Não lê sessão. Os links para o painel já passam por `ZoneLink`
  (`apps/web/shared/components/ZoneLink.tsx`), que no `single` troca o `next/link` por `<a>` nos caminhos da zona do
  app; o avatar e o botão novos seguem o mesmo componente.
- `apps/web/app/[locale]/clientLayout.tsx:28-31`: a sessão do Firebase só existe nos segmentos `sign-in` e `sign-up`, e
  o resto da landing sai sem ela, de propósito, pela performance medida no `pnpm lighthouse` (`docs/SETUP.md`, seção
  "Lighthouse da landing"). O `docs/AUTH-SSO.md` deixou de repetir essa regra quando a seção "Arranjo dos apps"
  (`:97-137`) entrou.
- `apps/web/app/api/auth/session` e `apps/app/app/api/auth/session`: rotas de sessão de cada app, as duas só com `POST`
  e `DELETE`. No `single`, `/api/auth/*` é reescrito para a zona do app (`APP_ZONE_PATH_PREFIXES`,
  `packages/next-config/app-layout.ts:59-62`), então uma checagem feita pela landing na própria origem chega à rota do
  app, com o cookie do domínio público.
- `apps/web/shared/lib/pricingCta.ts:63-74`: `resolvePanelHomeHref`, que já calcula o destino "ir para o painel":
  `/{locale}/dashboard` no `single` e `NEXT_PUBLIC_APP_URL/{locale}` no `split`.
- `apps/app/shared/components/ui/ProfileDropdown.tsx`: o menu do avatar, usado nos dois cabeçalhos do painel. Já tem
  um link que atravessa para a landing: "Ajuda e contato" é um `<a>` com `target="_blank"` (`:95-101`), e o destino vem
  de `apps/app/shared/lib/contactPageUrl.ts:8-15`, que devolve `/{locale}/contact` no `single` e
  `NEXT_PUBLIC_WEB_URL/{locale}/contact` no `split`, ou `null` sem a variável. É o precedente para calcular o endereço
  do site em cada modo.
- Onde cada área desenha a navegação, desde
  [`single-layout-top-navigation`](../../features/single-layout-top-navigation/spec.md):
  - área comum no `split` e `/admin` nos dois modos: barra lateral e `apps/app/shared/components/ui/Navbar.tsx`
    (`(admin)/admin/layout.tsx:55` monta o `Navbar` do admin);
  - área comum no `single`: `apps/app/shared/components/ui/TopNavbar.tsx`, montado por
    `apps/app/app/[locale]/(authenticated)/(common)/topNavigation.tsx:15-34` dentro do ramo `isSingleLayout()` do
    layout comum (`(common)/layout.tsx:74-88`). Da esquerda para a direita: marca, `<nav>` com Início, as folhas de
    `useCommonNavRoutes()` (até quatro, contando o Início; o resto vai para "Mais") e Configurações em menu; à direita,
    `PanelNavbarControls compact`, sino, idioma, `ProfileDropdown` e o botão do menu recolhido (`TopNavbar.tsx:274-281`).
    Abaixo de `lg` (`xl` com o seletor do admin), os links vão para um `Sheet`.
  - O plano daquela feature reservou o lugar do "Voltar ao site" no `single`: no fim do cluster da direita, antes do
    avatar, e no menu do avatar, acrescentado a partir de `TopNavigationCommon`
    (`docs/features/single-layout-top-navigation/analyze/plan.md`, seção 5.6). Nada foi deixado pronto: o
    `TopNavbar` recebe só `homeItem`, `routes` e `notifications` (`TopNavbar.tsx:67-71`), e todo link dele é
    `next/link`. Como o item atravessa zonas, precisa de `<a>`, então o `/analyze` decide entre uma prop nova e um
    item fora da lista de rotas.
  - No `single`, o `/admin` continua com a barra lateral, então o "Voltar ao site" do admin entra nela ou no `Navbar`,
    como no `split`.
- **Lacuna:** a landing não sabe se há sessão, e nenhum dos dois cabeçalhos do painel nem a barra lateral têm link
  para o site.

## Evidência de mercado

- Aposta de produto, sem pesquisa de prevalência. O fluxo foi validado pelo usuário num protótipo em 2026-12-17.
- A restrição técnica vem do próprio repositório: a landing tem uma meta de performance medida e não pode passar a
  carregar o SDK do Firebase em toda página para descobrir a sessão.

## Proposta — corte de MVP

- [x] Logado, o cabeçalho da landing mostra o avatar com o nome no lugar de "Entrar" e "Criar conta", e um botão para
      a área da pessoa: "Ir para o painel" em `split`, "Minha área" em `single`, e "Área admin" para o admin nos dois.
      Nota da entrega: o gatilho mostra só o avatar; o nome fica no topo do menu e no `aria-label`, para a largura do
      nome não deslocar o cabeçalho quando a sessão responde.
- [x] O menu do avatar na landing oferece a área da pessoa, as configurações da conta e sair. Qualquer opção da área
      logada leva de volta à home logada.
- [x] A landing descobre a sessão sem carregar o Firebase e sem deixar de ser estática: a checagem roda no navegador,
      depois da página pronta, e o cabeçalho de visitante aparece enquanto ela não responde.
- [x] Em `split`, o painel comum e o admin têm "Ver o site" no fim do menu lateral e no menu do avatar, e o link abre
      a landing numa nova aba. Na landing, "Ir para o painel" volta para a aba do painel em vez de abrir outra.
      Nota da entrega: voltar à aba do painel não é possível com o COOP `same-origin-allow-popups` dos dois apps; "Ir
      para o painel" abre o painel na própria aba da landing, sem abrir outra.
- [x] Em `single`, a área logada e o admin têm "Voltar ao site", que leva à landing na mesma aba.
- [x] Sair a partir da landing encerra a sessão nos dois apps, como sair pelo painel já faz.
- [x] Os textos novos estão no dicionário nos três idiomas.

### Fora do corte

- Conteúdo personalizado na landing (saudação, números da conta). A landing continua igual para todo mundo; só o
  cabeçalho muda.
- Mostrar a sessão em `split` quando a pessoa entrou só pelo painel e o host da landing ainda não tem cookie. Fica
  como pergunta em aberto, porque depende de como a SSO de hoje se comporta sem o Firebase carregado.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum, se a checagem usar a rota de sessão do próprio app; se usar a API, um método novo |
| `apps/api` | nenhum ou uma leitura leve de sessão, conforme a decisão do `/analyze` |
| `apps/app` | "Ver o site" ou "Voltar ao site" no menu lateral (área comum do `split` e admin dos dois modos), no `TopNavbar` da área comum do `single` e no menu do avatar |
| `apps/web` | cabeçalho com estado logado, carregado no cliente sem o Firebase |
| `packages/*` | `@repo/internationalization` com os textos novos |
| Infra/env | nenhuma |

## Riscos e trade-offs

- A checagem de sessão no navegador pode piorar o Lighthouse se carregar código demais ou mexer no layout quando
  responde. O cabeçalho precisa reservar o espaço do avatar para não deslocar a página.
- Em `split`, cada host tem o próprio cookie. A landing pode não saber da sessão de quem entrou só pelo painel.
- O cabeçalho deixa de ser idêntico para todos, então qualquer cache de CDN da página não pode incluir o estado logado.

## Sinais de pronto

- Logado, o usuário clica em "Ver o site" no painel (`split`), vê a landing numa nova aba com o avatar dele, e "Ir para
  o painel" volta para a aba anterior.
- Logado em `single`, o usuário clica em "Voltar ao site", vê a landing com os menus originais e o avatar, e "Minha
  área" o leva de volta à home logada.
- O `pnpm lighthouse` da landing não piora em relação à medição anterior.

## Perguntas em aberto

- Em `split`, de onde a landing tira a sessão de quem entrou só pelo painel? — **recomendação:** de uma leitura leve na
  API com o cookie do painel; o `/analyze` mede se a SSO atual já cobre o caso.
- O admin, ao voltar ao site enquanto atua como outro usuário, continua atuando? — **recomendação:** não. Sair da área
  logada encerra a impersonação, para o acesso não ficar aberto sem ninguém olhando.

## Conferência da entrega

Conferido em 2026-12-17 pelo `/spec --close`, no working tree da branch `feat/app-layout-single-domain`, a mesma de
`app-layout-single-domain` e `single-layout-top-navigation`. Os commits esperam a aprovação do usuário. PR: pendente de
merge.

### Corte de MVP, item a item

| # | Item do corte | Evidência no código |
|---|---------------|---------------------|
| 1 | Logado, o cabeçalho mostra o avatar e o botão da área ("Ir para o painel", "Minha área" ou "Área admin") | o cabeçalho lê a sessão em `apps/web/app/[locale]/components/header/index.tsx:69-77` e desenha o `SessionSlot` em `:239`; botão da área e avatar em `sessionSlot.tsx:195-216`; rótulo por modo e por papel em `apps/web/shared/lib/landingSession.ts:50-73`; no painel móvel, o link da área troca o "Entrar" (`header/index.tsx:78-83`, `:320-333`) |
| 2 | Menu do avatar com a área, as configurações da conta e sair | `sessionSlot.tsx:50-139`: nome e e-mail no topo, área e "Configurações da conta" por `ZoneLink`, "Sair" que fica aberto durante a requisição; destinos `/admin` ou a home comum e `/admin/account` ou `/account` em `landingSession.ts:59-71` |
| 3 | Sessão descoberta sem Firebase, depois da página pronta, com o cabeçalho de visitante enquanto isso | `useLandingSession.ts:21-75` lê no `requestIdleCallback` (2 s de teto) e relê na volta pelo bfcache; `fetchLandingSession` (`landingSession.ts:8-29`) trata qualquer falha como visitante; os dois estados dividem a mesma célula da grade, com o de visitante invisível e `inert` (`sessionSlot.tsx:183-194`); a rota nova é `sessionSummaryGET` (`packages/auth/session-routes.ts:203-236`), montada nos dois front-ends (`apps/web/app/api/auth/session/route.ts:21-22`, `apps/app/app/api/auth/session/route.ts:33-34`), com checagem de origem, `Cache-Control: private, no-store` e `Vary: Cookie`; o leitor fica no SDK (`packages/sdk/src/client/sessionSummary.ts:12`), sobre `GET /auth/me` e `GET /account`; o Firebase continua só em `sign-in` e `sign-up` (`apps/web/app/[locale]/clientLayout.tsx:28-31`) |
| 4 | `split`: "Ver o site" no fim do menu lateral e no menu do avatar, em nova aba | `useSiteLink` (`apps/app/shared/hooks/useSiteLink.ts:25-61`) dá rótulo, `target="_blank"` e `rel` no `split`, com destino em `apps/app/shared/lib/siteHomeUrl.ts:5-12`; rodapé da barra em `SidebarSiteLink.tsx:11-43`, passado como `footer` em `(common)/sidebar.tsx:15` e `(admin)/admin/sidebar.tsx:15` e desenhado em `Sidebar.tsx:281`; menu do avatar em `ProfileDropdown.tsx:104-125`. "Ir para o painel" abre na própria aba (ver divergência) |
| 5 | `single`: "Voltar ao site" na área logada e no admin, na mesma aba | o mesmo `useSiteLink`, sem `target`; ícone com tooltip no `TopNavbar.tsx:287-308` e item no menu recolhido em `:381-393`; no `/admin`, rodapé da barra e menu do avatar, como no item 4 |
| 6 | Sair pela landing encerra a sessão nos dois apps | `endLandingSession` manda `DELETE /api/auth/session` (`landingSession.ts:31-41`), que revoga e apaga o cookie compartilhado (`session-routes.ts:187-201`); sem duplo envio (`useLandingSession.ts:77-90`); foco devolvido ao "Entrar" ou ao conteúdo, e toast em caso de falha (`sessionSlot.tsx:155-178`) |
| 7 | Textos nos três idiomas | `packages/internationalization/translations/components/header/index.ts:18-26` (e os blocos `en` e `es` em `:44` e `:70`); `packages/internationalization/translations/apps/app/shared/siteLink.ts:1-17`, ligado em `shared/index.ts:34`, `:63` e `:92` |

Corte completo. Além do corte, ir ao site encerra a impersonação do admin, como a spec recomendava: no `split` no
clique, e no `single` só quando o documento sai de fato (`apps/app/shared/lib/leaveOnPageHide.ts:10-42`). A regra
entrou como regra 10 em `docs/AUTH-PANEL.md`, e a rota nova está descrita em `docs/AUTH-SSO.md`. A CSP da landing
libera as origens de avatar (`apps/web/proxy.ts:28-31`). Nada mudou em API, variável de ambiente, regra ou índice, e
o SDK só ganhou um export. Nada entra no `docs/PRE-PRODUCTION.md`.

### Resultado do `/test`

Duas rodadas. Dos 19 critérios, 18 passaram e 1 ficou sem cobertura do E2E ("`split` e visitante sem regressão"),
percorrido à mão. A rodada 1 reprovou o critério do formulário alterado (ver abaixo); a rodada 2 mediu a correção e
ele passou. `pnpm --filter app test` com 1993 testes e `pnpm turbo run test` verde em 14 tarefas. CLS 0 em 30 cargas
(o maior valor medido foi 0,0001), cabeçalhos `private, no-store` com `Cookie` no `Vary` medidos por `curl` contra
`next start` nos dois modos, nenhum script do Firebase na landing logada. Detalhe em
[`test/report.md`](test/report.md).

**Defeito achado e corrigido na própria branch.** Na rodada 1, no `single`, o admin que personificava uma conta, com
um formulário alterado, clicava em "Voltar ao site" e escolhia ficar no aviso de saída. A impersonação já tinha
terminado no clique: a tela seguia com os dados da outra pessoa, sem o aviso de somente leitura, e com o "Salvar"
habilitado. O `PUT` saía com os headers do admin e a API respondia 403, então nada foi gravado. A segunda passada do
`/review` moveu a saída para o `pagehide` e fez a próxima interação com a página desarmar a saída armada pelo clique.
A rodada 2 confirmou, no `single` e no `split`, que ficar mantém a impersonação, aceitar a encerra e voltar pelo
navegador leva ao `/admin`.

### Divergência da spec

A spec estava errada em dois pontos, e o corte acima ganhou uma nota em cada um:

- No `split`, "Ir para o painel" não volta à aba do painel. Os dois apps mandam COOP `same-origin-allow-popups`, e o
  navegador isola a aba da landing aberta a partir do painel. O link abre o painel na própria aba da landing, sem
  abrir outra. O primeiro "Sinal de pronto" continua com o texto original e vale com essa ressalva.
- O gatilho do avatar na landing mostra só o avatar. O nome aparece no topo do menu e no `aria-label`. A largura do
  nome só é conhecida quando a sessão responde, e desenhá-lo no gatilho deslocaria o idioma e o tema.

As duas perguntas em aberto foram resolvidas pela recomendação. No `split`, a landing lê a sessão pelo cookie
compartilhado, na rota da própria origem; com domínios distintos, sem `SESSION_COOKIE_DOMAIN` comum, ela não vê a
sessão, como o "Fora do corte" já previa. O admin que personifica deixa de personificar ao ir para o site.

### Pendências sem bloqueio

- 🔒 O T12 (`apps/e2e/tests/crossAppSignOut.spec.ts`, sair pela landing) foi escrito e não rodou: a porta 8080 estava
  com o emulador de outra sessão. O mesmo fluxo foi percorrido à mão, e o job `e2e` do CI roda a suíte.
- A restauração pelo bfcache que leva ao `/admin` só tem cobertura unitária; as páginas do painel não entraram no
  bfcache durante a medição.
- `prelaunch` com sessão não foi medido nem tem teste.
- O avatar do Google não foi medido, porque o emulador não emite foto do Google; a origem está no `img-src` servido.
- Lighthouse da home: mediana 85 contra 87 da base, com a máquina carregada (load average entre 6 e 24). CLS 0, e
  acessibilidade e "Best Practices" iguais à base.
- As rotas `/api/*` da landing não passam pelo Arcjet. Já era assim para o `POST` e o `DELETE`; o `GET` novo pode gerar
  duas chamadas à API por requisição forjada fora do navegador, e o rate limit da `apps/api` limita o volume. Fica para
  a parte de segurança do `/deliver`.
- Em dev, o avatar enviado vem do emulador do Storage (`127.0.0.1:9199`) e gera relatório de CSP `report-only` na
  landing, sem bloquear a imagem. Em produção a URL é de `storage.googleapis.com`, que está liberada.
- No `split` sem `NEXT_PUBLIC_WEB_URL`, o rodapé da barra lateral fica vazio, com o padding dele. Atalho aceito no
  `/review`, não medido.

Branch: `feat/app-layout-single-domain`. PR: pendente de merge.

# QA: single-layout-top-navigation

Rodada autônoma do `/cycle`, passo `/test`, em 2026-12-17. Branch `feat/app-layout-single-domain` (não é protegida;
reutilizada e validada pelo `/review`). Nada foi commitado.

Resultado: **nenhum defeito de produção**. 17 critérios ✅, 0 ❌, 1 parcial 🔒 (a parte "a suíte E2E roda no `split`
sem ajuste" do critério do `split`, porque a porta 8080 é de outra sessão). Os 12 itens de "Verificar no `/test`"
foram medidos: 12 confirmados, nenhum derrubado. Nenhum teste novo: as duas lacunas que pediam medição foram
fechadas no navegador, e nenhuma pedia teste unitário a mais. Todos os processos que subi foram derrubados.

## 1. Cobertura de testes

| Comando | Resultado |
|---|---|
| `pnpm turbo run test` (sem `--force`) | 14 tarefas verdes, 3 do cache. `app` 216 arquivos / 1964 testes; `@repo/internationalization` 8 / 74 (paridade pt-br/en/es incluída); `api` 184 / 2836; `web` 53 / 481; `@repo/design-system` 23 / 311; `@repo/auth` 19 / 273; `@repo/email` 8 / 260; `@repo/shared` 8 / 128; `@repo/next-config` 77; `@repo/security` 65; `@repo/analytics` 58; `e2e` (helpers) 41; `@repo/sdk` 35; `@repo/payments` 19 |
| `impeccable detect --json` nos quatro arquivos de UI do diff | `[]` (nenhum achado) |
| `sloplint --scope component --url http://localhost:3001/pt-br/dashboard` | `0 FAIL, 2 REFLEX, 1 WARN`, igual ao handoff; o tier renderizado não rodou (sem `puppeteer-core` na máquina) |

A suíte do `app` e a do i18n rodaram de verdade (cache miss) dentro do `turbo run test`, e os números batem com os do
handoff. A falha `Timeout starting forks runner` não apareceu. Não rodei `--force`: o cache não deu motivo de
suspeita. Não remedi `pnpm check` nem `pnpm --filter app typecheck`, porque não mudei nenhum arquivo; o `/review`
mediu os dois (1493 arquivos sem achado; typecheck sem erro).

Não executados, com o motivo:

- **`test:emulator` e o `pnpm test` da raiz**, que roda `test test:emulator`. O script lê as portas do
  `firebase.json` (Firestore 8080). A 8080 está com o emulador de outra sessão (PID 29249): o script o reutilizaria e
  gravaria no banco dela. O diff não toca regra, índice nem repositório. 🔒
- **`pnpm e2e`**. O `playwright.config.ts` fixa o Firestore em `127.0.0.1:8080`; pelo mesmo motivo, a suíte
  conversaria com o banco da outra sessão. 🔒

### Decisões de custo de teste

Nenhum teste novo, de nenhuma faixa. O diff não tem consulta ao Firestore, regra de segurança, contrato de
repositório nem sessão. O que só um app de pé prova (largura real, breakpoints, foco do `Sheet`, troca de idioma
dentro do menu) foi medido uma vez com o `agent-browser`.

| Módulo tocado | O que já cobria |
|---|---|
| `shared/lib/topNavItems.ts` | `topNavItems.test.ts` (limite de 4 folhas, "Mais" na ordem original, grupo ativo em `/account` sem `?tab`) |
| `shared/lib/commonAreaLabel.ts` | `commonAreaLabel.test.ts` (rótulo por modo nos três idiomas) |
| `shared/components/ui/TopNavbar.tsx` | `topNavbar.test.tsx` (`nav` com `aria-label`, `aria-current`, "Mais" com 6 folhas, `Sheet`, guarda de alterações, mapa `lg`/`xl`) e `focusNotObscuredScrollPadding.test.tsx` (`data-panel-navbar`) |
| `(common)/topNavigation.tsx` | `topNavigationCommon.test.tsx` (Equipe pela flag, Assinatura só em `subscription`, ordem dos itens) |
| `(common)/layout.tsx` | `commonLayoutByAppLayout.test.tsx` (ramo `single` × `split`, `/admin` com barra lateral nos dois) e `panelLayoutTitle.test.ts` |
| `PanelNavbarControls.tsx` (`compact`) | `panelNavbarControls.test.tsx` (11 casos antigos sem `compact` e os novos com ele) |
| i18n (5 chaves) | teste de paridade de `@repo/internationalization` |

## 2. Critérios de aceite, item a item

| # | Critério | Status | Meio |
|---|---|---|---|
| 1 | Cabeçalho no lugar da barra lateral | ✅ | e2e: em `/dashboard`, `/entities`, `/account`, `/playground` e `/organization`, `sidebar=false`, um `<main>`, `<header>` fora dele, sem botão de tema; unit T3 |
| 2 | Início leva à home do modo | ✅ | e2e: Início e marca em `/pt-br/dashboard`; idioma pelo menu recolhido em 390 px levou `/pt-br/dashboard` → `/en/dashboard`, título "User area \| next-boilerplate", `lang=en` |
| 3 | Configurações com as mesmas abas | ✅ | e2e: menu com rótulo "Configurações" + Perfil, Segurança, Preferências, Privacidade (produto em `simple`, sem Assinatura); `/pt-br/account` com Configurações `data-active=true`; Assinatura em `subscription` por unit T5 |
| 4 | Equipe segue a flag | ✅ | e2e com a flag `true`: Equipe entre Entidades e Configurações na barra e no menu recolhido; flag vazia por unit T5. A proteção de `/organization` não mudou e não foi remedida |
| 5 | Item atual marcado e anunciado | ✅ | e2e: `aria-current="page"` + peso 500 em Playground, Entidades (inclusive em `/entities/create`) e Equipe; em `?tab=privacy` só Privacidade com `aria-current` no menu; gatilho de Configurações sem `aria-current` |
| 6 | Excesso em "Mais", sem rolagem horizontal | ✅ | e2e: matriz da seção 4 (`scrollWidth == clientWidth` em todas as 30 medições); "Mais" com 5+ folhas por unit T1/T4 |
| 7 | Menu recolhido no celular | ✅ | e2e (390 px): painel de 98 a 390 px (pela direita), links com 44 px, idioma com "Português" visível, Escape devolve o foco a "Abrir menu", seguir link fecha o painel |
| 8 | Alterações não salvas | ✅ | e2e: barra (subitem de Configurações) e menu recolhido (Preferências, Início); foco, dados mantidos, duplo clique com 1 diálogo; unit T4 |
| 9 | Seletor compacto do admin | ✅ | e2e: popover com "Ambiente / Área do usuário / Atuando como"; nome de 60 caracteres cortado com reticências, gatilho de 256 px (1280) e 156 px (390), botão mais à direita termina em 1233 px (1280) e 359 px (390) |
| 10 | Suporte de ponta a ponta | ✅ | e2e: `/admin` → "Área do usuário" → `/pt-br/dashboard`; troca para a pessoa de nome longo mudou o h1 para "Olá, Maria" e o total de 4 para 2 entidades; "Administração" → `/pt-br/admin` com barra lateral; `/pt-br/dashboard` depois disso redireciona para `/pt-br/admin` |
| 11 | Somente leitura inalterado | ✅ | e2e: aviso em Início, Entidades e Conta; "Novo" e interruptores desabilitados, "Salvar" desabilitado; avatar com nome e e-mail da pessoa personificada. Escrita forçada pelos testes da API (`impersonationReadOnly.test.ts`, `entitiesRouteImpersonation.test.ts`), que passaram. Equipe e edição de entidade não abertas no navegador |
| 12 | Usuário comum nunca vê o seletor | ✅ | e2e: botões do cabeçalho do comum sem seletor em todas as larguras; com os dois cookies gravados à mão, nenhum seletor e nenhum aviso de somente leitura |
| 13 | `/admin` com barra lateral nos dois modos | ✅ | e2e: `single` e `split`, `sidebar=true`, título "Administração \| next-boilerplate", select "Ambiente" inline; unit T3 |
| 14 | `split` sem mudança | ✅ tela / 🔒 E2E | e2e (`split`): barra lateral, "Ambiente" e "Atuando como" lado a lado em 768 px, popover em 767 px, opção e título "Painel do usuário". `pnpm e2e` 🔒 pela 8080 |
| 15 | Título da aba por modo | ✅ | e2e: "Área do usuário / User area / Área de usuario \| next-boilerplate"; "Entidades \| …", "Minha conta \| …"; `split` "Painel do usuário \| …" |
| 16 | Três idiomas em paridade | ✅ | paridade 74/74; e2e mostrou os textos traduzidos nos três idiomas |
| 17 | Landmarks e foco | ✅ | e2e: ordem do Tab marca → Início → Playground → Entidades → Equipe → Configurações → sino → idioma → avatar → conteúdo; anel de 3 px; `data-panel-navbar` no DOM; unit T7 |
| 18 | Tema claro e escuro | ✅ | e2e: texto inativo 5,81:1 (claro) e 7,77:1 (escuro); ativo sobre `--accent` 15,13:1 e 13,65:1; anel 3,31:1 e 4,28:1 |

## 3. Verificar no `/test` (lista do `review.md`)

| # | Item | Veredito |
|---|---|---|
| 1 | Largura sem rolagem horizontal | **confirmado**. 30 medições, todas com `scrollWidth == clientWidth` (seção 4). No pior caso do comum, 1024 px em pt-br, sobram 147 px entre o último item da barra (Configurações, termina em 662 px) e o primeiro botão da direita (809 px). No admin a barra cheia só aparece a partir de 1280 px, com o gatilho em 774 a 1030 px |
| 2 | Troca entre barra cheia e menu | **confirmado**. Comum: barra em 1024 px, "Abrir menu" em 1023 px. Admin: barra em 1280 px, "Abrir menu" em 1279 px |
| 3 | `Sheet` | **confirmado**. Abre pela direita (98 a 390 px em 390), Início e folhas com ícone, Configurações como `h3` com quatro subitens, links com 44 px, idioma com nome visível ("Português", `display: block`), Escape devolve o foco a "Abrir menu". Ver a sugestão P2 sobre o foco inicial na seção 5 |
| 4 | Foco depois do diálogo de alterações não salvas | **confirmado**. Subitem Segurança pela barra → "Continuar editando" → foco no gatilho "Configurações" com `:focus-visible`. Preferências pelo menu recolhido → foco no link "Preferências", menu ainda aberto. Nos dois casos o Nome manteve "QA Cabecalho" |
| 5 | Seletor compacto do admin | **confirmado**. Popover com "Ambiente" e "Atuando como"; opção "Área do usuário", "User area", "Área de usuario"; nome de 60 caracteres mostrado como "Maria Apar…" em 390 px, sem empurrar sino nem avatar |
| 6 | Suporte de ponta a ponta | **confirmado** (critério 10) |
| 7 | Somente leitura | **confirmado** em Início, Entidades e Conta, e no menu do avatar (critério 11) |
| 8 | Tema claro e escuro | **confirmado** (critério 18). O admin escolheu "Escuro" no `ModeToggle` do `/admin`, entrou na área do usuário e a página abriu em escuro (`html.dark`) |
| 9 | Título da aba | **confirmado** (critério 15) |
| 10 | Idioma | **confirmado**: `/pt-br/dashboard` → `/en/dashboard` pelo menu recolhido |
| 11 | `split` intacto | **confirmado** (critério 14) |
| 12 | Alvo de toque dos botões de ícone | **confirmado**. Em 390 px: sino, avatar e "Abrir menu" com 36×36 e 8 px entre eles; a marca tem 28×28. Todos passam do mínimo de 24 px da WCAG 2.5.8 e ficam abaixo dos 44 px recomendados, como o `Navbar` do `split` |

## 4. Evidências e2e

Medições por `eval` no navegador, servidas pelo domínio da web (`localhost:3001`) com `next dev`.

Largura como usuário comum (produto `simple`, Equipe ligada, ou seja, quatro folhas mais Configurações, o máximo
da configuração padrão):

| Largura | pt-br | en | es | Barra | Menu |
|---|---|---|---|---|---|
| 1440 | 1440/1440 | 1440/1440 | 1440/1440 | sim | não |
| 1280 | 1280/1280 | 1280/1280 | 1280/1280 | sim | não |
| 1024 | 1024/1024 | 1024/1024 | 1024/1024 | sim | não |
| 1023 | 1023/1023 | 1023/1023 | 1023/1023 | não | sim |
| 390 | 390/390 | 390/390 | 390/390 | não | sim |

Largura como admin personificando a conta com nome de 60 caracteres (`scrollWidth/clientWidth`, já descontada a
barra de rolagem vertical de 15 px):

| Largura | pt-br | en | es | Barra | Menu | Gatilho |
|---|---|---|---|---|---|---|
| 1440 | 1425/1425 | 1425/1425 | 1425/1425 | sim | não | 256 px |
| 1280 | 1265/1265 | 1265/1265 | 1265/1265 | sim | não | 256 px |
| 1279 | 1264/1264 | 1264/1264 | 1264/1264 | não | sim | 256 px |
| 1024 | 1009/1009 | 1009/1009 | 1009/1009 | não | sim | 256 px |
| 390 | 375/375 | 375/375 | 375/375 | não | sim | 156 px |

Contrato de `docs/DESIGN.md`:

- Elemento que vence cada tela: no Início, o h1 "Olá" e a faixa de métricas; em Entidades, a tabela; em Conta, o
  formulário da aba. O cabeçalho recua em `muted-foreground` com peso 400, e o item ativo usa `bg-accent` com peso
  500, sem `--primary`.
- Foco visível: anel de 3 px (`box-shadow 0 0 0 3px` na cor do `--ring` com 70% de opacidade), transição de 0,14 s.
- Press: todo clicável da barra tem `pressable` (`transition-property: transform, color, …`), sem `transition-all`.
- Estados: o cabeçalho não tem vazio nem carregando próprios; as telas mantêm os delas.
- Movimento: o diff não acrescenta animação. Com `prefers-reduced-motion`, o `Sheet` mantém `enter 0.3s`, e a regra
  global do design system zera o deslocamento, então só a opacidade anima. `animation-performance` e
  `review-animations` não se aplicam.
- `mobile-native`: em 390 px nada encosta na borda (cabeçalho com 16 px de cada lado), alvos da seção 3, item 12.
- `break-ui`: nome de exibição com 60 caracteres, que aparece cortado no gatilho e quebra em linhas no aviso de
  somente leitura, sem estourar. Rótulos em es e pt-br, os mais longos, cabem em 1024 px.
- `seo-audit`/`ai-seo`: não se aplicam; o diff não toca a `apps/web`.

Screenshots em `test/e2e/` (descartados pelo `.gitignore`; o texto acima é a prova): `01-dashboard-390-dark.png`,
`02-sheet-390-dark.png`, `03-settings-menu-1280-dark.png`, `04-focus-inicio-dark.png`,
`05-dashboard-1280-light-focus.png`, `06-unsaved-dialog-1280-light.png`, `07-dashboard-390-light.png`,
`08-admin-compact-popover-1280-light.png`, `09-admin-longname-390-light.png` (em es),
`10-admin-impersonating-1280-dark.png`, `11-split-common-1280.png`. Só aparecem contas do seed (`@example.com`) e o
nome fictício de QA.

## 5. Impeccable

Rodei só `audit`, em modo de leitura, sobre `TopNavbar.tsx`, `topNavigation.tsx`, `PanelNavbarControls.tsx` e
`(common)/layout.tsx`. O projeto não tem `PRODUCT.md`; a skill usou `docs/DESIGN.md` e o código como referência. O
motor não tem sessão, então a parte renderizada veio das medições acima.

| Tela | A11y | Perf | Tema | Responsivo | Integridade |
|---|---|---|---|---|---|
| Início, Entidades e Conta no `single` (comum e admin personificando) | 3 | 4 | 4 | 4 | 4 |

Nenhum P0 nem P1. O detector devolveu `[]`. O WARN 29 do `sloplint` (vidro no cabeçalho) é a receita do `Navbar`,
que o contrato mantém, e os dois REFLEX 26b são falso positivo (o `:active` vem da utility `pressable`).

### Sugestões de design (P2/P3, sem bloquear)

- **P2. Foco inicial do menu recolhido cai no fim da lista.** Em 390 px, abrir "Abrir menu" põe o foco no seletor
  de idioma, o 9º de 10 elementos focáveis do painel; um Tab vai para "Fechar". O Radix Dialog descarta links ao
  escolher o primeiro foco, e Início é um link. Quem usa teclado precisa de Shift+Tab para voltar à lista. Uma saída
  é `onOpenAutoFocus` focar o primeiro link do `<nav>`. Acima de 640 px o idioma sai do painel e o foco inicial vai
  para "Fechar".
- **P3.** O botão do idioma dentro do painel tem 32 px de altura, enquanto os links ao lado têm 44 px.
- **P3.** A marca tem 28×28 px em 390 px; passa do mínimo de 24 px, mas é o alvo menor do cabeçalho.

## 6. Ambiente do e2e

Portas checadas com `lsof` antes de subir. Todas estavam livres, exceto a 8080 (emulador de outra sessão, PID 29249),
que não toquei e continuava de pé no fim.

| O que subi | Porta | Como terminou |
|---|---|---|
| Emuladores Auth/Firestore/Storage (config alternativa no scratchpad, JDK 21 Zulu) + `pnpm seed` | 9099, 8085, 9199, 4001, 4401, 4501, 9151 | `SIGINT` no processo do `firebase-tools`; todas livres |
| `api` com `next dev` (`single`, Equipe ligada) | 3002 | derrubada pelo PID |
| `app` com `next dev` (`single`, Equipe ligada, `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` em `localhost:3001`), depois `next dev` no `split` | 3000 | derrubado pelo PID |
| `web` com `next dev` (`single`, `APP_ZONE_URL=http://localhost:3000`) | 3001 | derrubada pelo PID |
| Sessões `agent-browser` `qa-tln`, `qa-tln-adm`, `qa-tln-split` | n/a | fechadas |

Nada foi reaproveitado do usuário. As variáveis foram passadas na linha de comando; os `apps/*/.env` não foram
editados. Não fiz build, então `.next` ficou como estava. Como não achei defeito, não precisei confirmar nada em
`build && start`; o que medi depende de CSS e de comportamento do Radix, iguais nos dois modos. O
`firestore-debug.log` na raiz é ignorado pelo git.

## 7. Lacunas herdadas

| Lacuna | Origem | Veredito |
|---|---|---|
| Breakpoints conferidos só pela classe no DOM (T4) | handoff, review | **fechada**: largura real medida nas duas trocas (1023/1024 e 1279/1280) |
| `LanguageSwitcher` e `ProfileDropdown` mockados; troca de idioma no `Sheet` sem teste de componente | handoff, review | **fechada** no navegador (idioma pelo painel e menu do avatar do personificado); sem teste unitário novo, porque o componente do idioma não mudou |
| Nenhum E2E roda no `single`; `panelSwitch.spec.ts` segue no `split` | handoff, review | **fora de escopo**, como o `/review` decidiu; o E2E do `single` pede as duas zonas em build e uma tarefa própria |
| "Voltar ao site" | handoff, review | **fora de escopo** (spec `landing-session-awareness`) |
| Tema do admin personificando sem `ModeToggle` no cabeçalho | review (decisão em aberto 1) | **medido**: o tema escolhido no `/admin` vale na área do usuário. A recomendação do `/review` (manter como está) se sustenta |
| Último recurso de foco do diálogo usa `SIDEBAR_TRIGGER_SELECTOR` | review (nit) | **fechada**: nos dois caminhos medidos o foco voltou ao gatilho ou ao link de origem, sem chegar ao último recurso |
| Nome acessível do gatilho compacto sem dizer que é o seletor de ambiente | review (nit) | **continua aberta**, fora de escopo; o gatilho anuncia só o nome da pessoa, como o popover do `split` abaixo de 768 px |

## 8. Estado de dev alterado e dados de QA

Só os emuladores locais, que morreram com o processo. Usei as contas do seed (`admin@example.com`,
`user@example.com`, `user2@example.com`; senha em `docs/SETUP.md`). O nome de exibição de `user2@example.com` virou
"Maria Aparecida Fernandes Albuquerque de Souza Lima QA Teste" para o caso de 60 caracteres. Um rascunho de entidade
foi descartado com "Sair sem salvar". Nenhuma conta foi criada, nem no emulador nem em projeto Firebase real; nada
entra no `docs/PRE-PRODUCTION.md`.

## 9. Cross-check

- Comum × admin × admin personificando: os três no `single`; comum (via personificação) e admin no `split`.
- `subscription` × `simple`: a rodada usou `simple` (valor do `.env`); Assinatura em `subscription` fica com o T5.
- Equipe ligada × desligada: ligada no `single`; desligada no `split` e no T5.
- Mobile × desktop: 390, 1023, 1024, 1279, 1280 e 1440 px.
- Claro × escuro: os dois, com contraste medido.
- Três idiomas: pt-br, en e es em todas as larguras.
- `apps/app` × `apps/web`: o `single` foi servido pelo domínio da web; a landing não mudou.

## 10. Roteiro manual para quem for repetir

1. Subir os emuladores e rodar `pnpm seed`.
2. Subir `api` com `NEXT_PUBLIC_APP_LAYOUT=single` e `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED=true`; `app` com as
   mesmas duas e `NEXT_PUBLIC_APP_URL`/`NEXT_PUBLIC_WEB_URL` em `http://localhost:3001`; `web` com
   `NEXT_PUBLIC_APP_LAYOUT=single` e `APP_ZONE_URL=http://localhost:3000`.
3. Em `localhost:3001/pt-br/sign-in`, entrar como `user@example.com`: espera-se `/pt-br/dashboard` com o cabeçalho,
   título "Área do usuário | Marca".
4. Medir `document.documentElement.scrollWidth <= clientWidth` em 390, 1023, 1024, 1280 e 1440 px nos três idiomas.
   Espera-se barra cheia a partir de 1024 px e "Abrir menu" abaixo disso.
5. Em 390 px, abrir o menu: espera-se painel pela direita, links de 44 px e o idioma com nome. Seguir Entidades
   fecha o painel. Escape devolve o foco a "Abrir menu". Trocar para English leva a `/en/dashboard`.
6. Em `/pt-br/entities/create`, digitar um nome e clicar num subitem de Configurações: espera-se o diálogo;
   "Continuar editando" devolve o foco a "Configurações".
7. Entrar como `admin@example.com`, trocar o nome de `user2@example.com` para 60 caracteres, escolher "Área do
   usuário" e personificar essa conta: espera-se o gatilho cortado com reticências e nenhuma rolagem horizontal em
   390 e 1280 px. Voltar para "Administração" leva a `/pt-br/admin`.
8. Repetir no `split` (sem a flag, `localhost:3000`): espera-se barra lateral e "Painel do usuário".

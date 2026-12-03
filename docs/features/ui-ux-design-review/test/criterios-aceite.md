# Critérios de Aceite (Checklist): ui-ux-design-review

Os critérios vêm da seção 5 do `analyze/plan.md`, um bloco por lote. O `/test` roda em duas partes: a parte 1
(suítes, E2E, builds e medição estática) e a parte 2 (passada no navegador com `agent-browser`, `impeccable` e
Lighthouse). A marca na frente de cada título dá o status final:

- `[x]` passou na parte 1, com o meio no fim do parágrafo;
- `[x] ✅` passou no navegador, na parte 2 ou no reteste da parte 3; a linha "Parte 2" ou "Parte 3" diz o valor e
  como foi obtido;
- `[ ] ❌` falhou na parte 2; a linha "Parte 2" traz o repro e o arquivo suspeito;
- `[ ] 🔒` não verificado na parte 2, com o motivo (infraestrutura externa ou estado que não se produz sem editar
  código).

Placar final: 17 critérios passaram na parte 1; dos 48 que dependiam de render, 41 passaram (o do
sheet, que falhou na parte 2, passou na parte 3) e 7 ficaram sem verificação. A segunda rodada acrescentou 4
critérios, todos medidos e aprovados na parte 3.

O usuário dispensou o roteiro manual.

## Lote 0: dicionário do servidor sem Server Actions

- [x] **Dicionário do servidor não vira endpoint**
  Depois de `pnpm --filter app build` e `pnpm --filter web build`, nenhum `server-reference-manifest.json` em
  `apps/*/.next/server` cita `packages/internationalization/server.ts`. As páginas dos dois apps continuam renderizando
  no idioma da URL, e `pnpm --filter @repo/internationalization test` e `pnpm --filter web test` passam. Meio: `grep`
  nos manifestos dos dois builds desta parte, suítes do turbo e HTML pré-gerado em `pt-br`, `en` e `es` com o `lang`
  certo.

- [x] **Locale inválido não indexa o objeto**
  `getTranslations` com um valor fora de `pt-br`, `en` e `es` devolve o dicionário do idioma padrão, sem erro. Isso
  inclui `__proto__`, que antes indexava o protótipo do objeto. Meio: `serverOnly.test.ts` e `serverDictionary.test.ts`
  no `@repo/internationalization` (74 testes).

## Lote 1: movimento reduzido no `globals.css`

- [x] ✅ **Spinner gira a um terço da velocidade com movimento reduzido**
  Com `prefers-reduced-motion: reduce` emulado, o ícone do `Button` em carregamento, o do toast de carregamento, o do
  "Atualizar" da tabela e o do `LoadErrorState` continuam girando, com `animation-duration` computado de `3s`. Sem a
  preferência, o valor é `1s`. Em nenhum dos dois casos o `animation-name` é `none`. O botão em carregamento mantém
  `aria-busy="true"` e o `Spinner`, `role="status"`. O `reducedMotion.test.ts` confere a regra no CSS; o estilo
  computado é da parte 2.
  Parte 2: no `Atualizar` de `/pt-br/entities`, com a API atrasada em 5 s, o ícone tem `animation-name: spin` e
  `animation-duration` de `1s` sem a preferência e `3s` com ela; o botão fica desabilitado. No `Salvar` da edição de
  entidade (`Button` em carregamento), `aria-busy="true"`, botão desabilitado, ícone dentro de `role="status"` e `3s`
  com a preferência. O toast de carregamento não foi produzido (nenhum fluxo do painel usou `toast.loading` nesta
  passada); o ícone do `LoadErrorState` está no critério do lote 7.

- [x] ✅ **Caret do código de segundo fator fixo com movimento reduzido**
  Com a preferência emulada, o caret em `/{locale}/sign-in/second-factor` fica visível e parado (`animation-name:
  none`), e o quadrado ativo continua marcado pelo anel. Sem a preferência, pisca como antes.
  Parte 2: em `/pt-br/sign-in/second-factor` (conta do emulador com o segundo fator ligado), o caret tem `caret-blink`
  de 1,25 s sem a preferência e `animation-name: none` com opacidade 1 com ela. O quadrado ativo segue com o anel.

- [x] ✅ **FAQ da landing abre sem animar altura com movimento reduzido**
  Com a preferência emulada, abrir e fechar uma pergunta troca o conteúdo de uma vez (`animation-name: none`). Sem a
  preferência, a animação de 200 ms continua. Abrir duas perguntas seguidas e fechar no meio não deixa conteúdo
  cortado.
  Parte 2: em `/pt-br` (build de produção), abrir uma pergunta dá `accordion-down` de 0,2 s sem a preferência (23 px de
  altura 20 ms depois do clique) e `animation-name: none` com ela (altura final de 69 px de uma vez).

## Lote 2: anel de foco com 3:1

- [x] ✅ **Anel de foco com contraste de 3:1 nos dois temas**
  Navegando por Tab em `/{locale}/entities`, `/{locale}/account` e `/{locale}/sign-in` (painel e landing), o anel de
  3 px de botões, gatilhos de menu, fechar de diálogo, olho da senha, abas e campos aparece em `--ring` a 70 %, em
  claro e em escuro, com pelo menos 3:1 contra o fundo do cartão. Clicar com o mouse não desenha o anel. Campo com erro
  focado por teclado mantém o anel vermelho, e a variante destrutiva do `Button` e do `Badge` usa
  `ring-destructive/70`. O `themeContrast.test.ts` calcula os pares a partir dos tokens; falta a medição na tela.
  Parte 2: anel de 3 px por Tab. Claro: 3,35:1 nos botões e campos do painel sobre o fundo, 3,43:1 no diálogo (cartão
  branco), 3,27:1 nos itens da sidebar (2 px, `--sidebar-ring`), 3,43:1 no olho da senha da landing. Escuro: 4,38:1,
  4,10:1, 4,42:1 e 4,24:1. Em `main` o mesmo anel media 1,88:1 (claro) e 2,17:1 (escuro). Clique do mouse num botão
  comum não desenha o anel (`:focus-visible` falso). Variante destrutiva do `Button` com `ring-destructive/70`: 3,81:1
  no claro e 3,54:1 no escuro. Campo com `aria-invalid` focado por Tab mantém o anel vermelho, a `/20` no claro e `/40`
  no escuro (1,4:1 e 1,96:1); a borda vermelha sólida é o sinal principal (sugestão no `report.md`).

- [x] ✅ **Contorno nativo sólido**
  O `CookiePreferencesButton` da landing e links sem anel próprio, focados por Tab, mostram o contorno na cor
  `--ring` sem transparência.
  Parte 2: o `Preferências de cookies` do rodapé e os links de termos do cadastro, focados por Tab, mostram `outline:
  auto 1px` na cor de `--ring`, sem alfa: 6,16:1 e 6,44:1 no claro, 7,78:1 e 7,29:1 no escuro.

- [x] **Contrato atualizado**
  O §4 do `docs/DESIGN.md` descreve o anel de 3 px com o alfa garantido pelo `globals.css` e não cita mais
  `ring-ring/40` como padrão; a única menção restante diz que a classe é sobrescrita. Também registra as duas exceções
  (campo com `aria-invalid` e `data-variant="destructive"`). Meio: leitura de `docs/DESIGN.md:162-168`.

## Lote 3: primitivos próprios do design system

- [x] **Imagem que falha mantém o nome acessível**
  Quando o `ResponsiveImage` não carrega a foto, o ícone no lugar é exposto como imagem com o mesmo `alt`. Sem `src`,
  não renderiza nada; com a imagem carregada, nada muda. Meio: `responsiveImage.test.tsx` (jsdom, evento `error` na
  `<img>`). O caso de host inexistente numa lista real fica para a parte 2.

- [x] ✅ **Troca de tema sem escala zero e sem rotação com movimento reduzido**
  Sem a preferência, alternar claro e escuro troca sol e lua em 200 ms, e o ícone que sai termina em `opacity: 0` e
  `scale(0.75)`, nunca em `scale(0)`. Com a preferência emulada, a troca é instantânea, sem girar nem escalar.
  Parte 2: no cabeçalho da landing, o ícone que sai fica em `scale: 0.75` e opacidade 0 (nunca 0), com
  `transition-property: transform, opacity` de 0,2 s. Com a preferência, `transition-property: none`: a troca é
  instantânea.

## Lote 4: `sidebar.tsx`, `tabs.tsx` e o teste de guarda

- [x] ✅ **Sidebar recolhe animada, e instantânea com movimento reduzido**
  No painel comum e no admin, a 1440 px, recolher pela `Navbar`, pelo trilho e por Ctrl/⌘+B anima até o modo ícone em
  cerca de 200 ms, com a curva `--ease-in-out`. Com `prefers-reduced-motion: reduce`, os três gatilhos levam ao modo
  ícone de uma vez (`transition-property: none` em `sidebar-gap`, `sidebar-container`, rótulo do grupo e botão do
  menu). Recolher e expandir em sequência rápida não deixa largura intermediária; a 390 px a sidebar abre como sheet.
  Parte 2: a 1440 px, Ctrl+B leva a largura de 256 para 64 px em 13 quadros intermediários, com `cubic-bezier(0.77, 0,
  0.175, 1)` e 0,2 s. Com a preferência, Ctrl+B e o botão do `Navbar` passam de 256 a 64 px e de volta sem quadro
  intermediário, com `transition-property: none` em `sidebar-gap`, `sidebar-container`, rótulo do grupo e botão do
  menu. O trilho não foi acionado separadamente (mesmo estado). A 390 px a sidebar abre como diálogo
  (`data-mobile="true"`).

- [x] ✅ **Botão do menu lateral não encolhe com movimento reduzido**
  Sem a preferência, pressionar um item encolhe para 98 %. Com ela, só a cor de fundo muda.
  Parte 2: com o botão do mouse pressionado sobre um item, `scale` de 0,98 sem a preferência e 1 com ela.

- [ ] 🔒 **Tooltip da sidebar recolhida com atraso no primeiro**
  Com a sidebar em modo ícone, o primeiro tooltip abre depois de cerca de 400 ms parado sobre o ícone; no ícone
  vizinho, logo em seguida, abre sem atraso.
  Parte 2: o primeiro tooltip abriu 418 ms depois do `pointerover`, perto dos 400 ms do `TooltipProvider`
  (`delayDuration={400}`, `skipDelayDuration={300}` em `sidebar.tsx:155`). A metade do vizinho sem atraso não se
  confirmou: os movimentos de mouse por CDP do `agent-browser` pulam de ponto a ponto, e em três tentativas o tooltip
  do vizinho abriu entre 200 e 420 ms ou ficou preso no anterior. Fica para conferir com mouse real.

- [x] ✅ **Painel de aba com foco visível**
  Em `/{locale}/account`, a 1440 px, Tab até a lista de seções e mais um Tab levam o foco ao painel da aba ativa, que
  mostra o anel de 3 px em claro e em escuro. Clicar numa aba não desenha o anel. A 390 px o painel segue com o mesmo
  anel quando focado por teclado.
  Parte 2: em `/pt-br/account` a 1440 px, Tab até a lista e mais um Tab levam o foco ao `tabpanel`, com anel de 3 px:
  3,35:1 no claro e 4,38:1 no escuro. Clicar numa aba não leva o anel ao painel. Observação: o gatilho da aba clicado
  com o mouse fica com `:focus-visible` verdadeiro e desenha o anel nele mesmo; `main` faz o mesmo (medido na
  worktree), então não vem deste diff.

- [x] **Divergência do shadcn protegida por teste**
  Voltar o `sidebar.tsx`, o `tabs.tsx`, o `label.tsx`, o `sheet.tsx`, o `switch.tsx`, o `checkbox.tsx` ou o
  `button.tsx` ao texto do upstream faz `pnpm --filter @repo/design-system test` falhar com mensagem que nomeia o
  arquivo e o que restaurar. A tabela de `packages/CLAUDE.md` lista os arquivos com o motivo e o teste que guarda cada
  um. Meio: `shadcnDivergences.test.ts` (18 testes, dois deles novos nesta etapa, para o `pressable` e o
  `data-variant` do `button.tsx`).

## Lote 5: médios do design system

- [x] ✅ **Busca da tabela sem zoom no iPhone**
  Em `/{locale}/entities` num iPhone, focar a busca não dá zoom na página (`font-size` computado de 16 px abaixo de
  `md`). A 1440 px a busca continua a 14 px.
  Parte 2: `font-size` da busca em `/pt-br/entities` de 16 px a 390 px e 14 px a 1440 px.

- [x] ✅ **Rótulo de campo nos tokens e asterisco silencioso**
  Num formulário com `TextareaInput` ou `DateInput` obrigatório, o asterisco aparece em `--destructive` e o leitor de
  tela não lê "asterisco". A distância entre rótulo e campo é a mesma no `Input`, no `Textarea` e no `Select`. O
  `label.test.tsx` cobre o `aria-hidden` do asterisco; a distância e a cor ficam para a medição na tela.
  Parte 2: em `/pt-br/entities/create`, o asterisco de "Nome" e "Tipo" tem `aria-hidden="true"` e a cor computada igual
  a `--destructive`. A distância entre rótulo e campo é de 8 px no `Input`, no gatilho do `Select` e no `Textarea`.

- [x] ✅ **Senha longa não passa por baixo do olho**
  Com uma senha de 40 caracteres, visível ou não, o texto termina antes do botão de mostrar.
  Parte 2: no campo de senha da landing, o texto termina em x = 295 px e o botão do olho começa em 301 px (o
  `padding-right` reserva o espaço); o botão mede 28 × 28 px.

- [x] ✅ **Busca do Select e menu de tema com nome e estado**
  A busca do filtro de usuário da auditoria tem nome acessível igual ao placeholder. O menu de tema marca Claro, Escuro
  ou Sistema como selecionado (`aria-checked="true"`) conforme o tema ativo. O `modeToggle.test.tsx` cobre o menu de
  tema; a busca da auditoria fica para a árvore de acessibilidade na tela.
  Parte 2: a busca do filtro de usuário em `/pt-br/admin/audit` tem nome acessível "Buscar...", igual ao placeholder. O
  menu de tema do painel marca "Sistema" com `checked=true` e os outros dois com `false`.

- [x] ✅ **Fechar do sheet com o anel do contrato**
  A 390 px, abrir a sidebar e dar Tab até o fechar mostra o anel de 3 px; pressionar encolhe.
  Parte 2: a 390 px a sidebar abre como sheet, mas o botão "Fechar" tem `display: none` (a classe `[&>button]:hidden`
  do `SheetContent` em `packages/design-system/components/ui/sidebar.tsx:215`, herdada do shadcn) e Tab circula entre
  os itens do menu sem chegar a ele. Não há outro `Sheet` no app. O anel do `sheet.tsx` existe na classe, mas não há
  tela onde medi-lo. Não é regressão do diff: o critério descreve uma superfície que não existe. Volta ao `/review`
  para decidir entre expor o fechar no sheet da sidebar ou reescrever o critério.
  Parte 3: depois da correção, a 390 px em `/{locale}/entities`, Enter no gatilho abre o sheet e um Tab leva ao
  fechar, com `:focus-visible` e anel de 3 px (`--ring` a 70 %): 3,19:1 contra o fundo da sidebar no claro e 4,46:1 no
  escuro. Com o mouse pressionado, o botão fica em `scale(0.97)`. Enter fecha o sheet e o foco volta ao "Alternar barra
  lateral". Medido em pt-br, en e es, nos dois temas.

- [x] ✅ **Alvo de toque dos controles pequenos**
  A 390 px, com ponteiro grosso, a área clicável do switch das listas de entidades e de usuários tem pelo menos
  24 × 24 px medida no elemento, sem mudar o tamanho visível, e não rouba o toque da linha da tabela. O
  `hitArea.test.ts`, novo nesta etapa, compila o `@utility hit-area` com o Tailwind e confere que o `::after` só cresce
  sob `pointer: coarse` e que o menor controle (16 px) chega a 28 px; a medição no elemento é da parte 2.
  Parte 2: a 390 px com toque emulado por CDP (`pointer: coarse` verdadeiro), o switch de `/pt-br/entities` mede 32 ×
  18 px e o `::after` do `hit-area` estende 6 px para cada lado (44 × 30 px). Toques 4 px à esquerda, acima e abaixo do
  switch caem nele; à direita, o contêiner da tabela recorta a extensão, e a área útil fica em 38 × 30 px, acima dos 24
  px. O switch da lista de usuários usa o mesmo componente e não foi medido sob toque. Sem `pointer: coarse`, o
  `::after` não existe.

- [x] ✅ **Switch desligado e checkbox visíveis**
  Em claro e em escuro, o trilho do switch desligado e a borda do checkbox vazio têm contraste de pelo menos 3:1 contra
  o cartão. A borda dos campos de texto não muda neste lote e entra na parte 2 só como medição para a decisão 7. O
  `themeContrast.test.ts` calcula os dois pares a partir dos tokens.
  Parte 2: trilho do switch desligado 3,16:1 no claro e 4,23:1 no escuro (em `main`, 1,44:1 e 1,31:1); borda do
  checkbox vazio 3,16:1 e 4,23:1. Borda dos campos de texto, só para a decisão 7: `Textarea` sobre o cartão 1,44:1
  (claro) e 1,43:1 (escuro); busca da tabela sobre o fundo 1,38:1 e 1,52:1.
  Parte 3: com o `--input` escurecido, a borda dos campos passou a 3:1 (critério próprio em "Segunda rodada", abaixo).

## Lote 6: contexto de auth estável

- [ ] 🔒 **Renovação de token não re-renderiza o painel inteiro**
  No React DevTools Profiler, com o painel aberto, forçar a renovação do token re-renderiza só os componentes que leem
  `user` ou `accessToken`; os oito migrados para `useAuthActions()` não re-renderizam. Entrar, sair e trocar de conta
  continuam funcionando nos dois apps. O `authProviderStableValue.test.tsx` prova a estabilidade do valor em unidade, e
  o `pnpm e2e` desta parte confirma entrar, sair, cadastro com onboarding e convite; o Profiler é da parte 2.
  Parte 2: a renovação do token não tem gatilho sem editar código (o Firebase renova a cada hora, e a instância do Auth
  não fica exposta no `window`), então o Profiler não rodou. A outra metade passou: entrar e sair no painel, entrar
  pela landing com e-mail e com o Google do emulador, cadastro pela landing e segundo fator de ponta a ponta, todos
  depois da troca para `useAuthActions()`. Link por e-mail não foi exercitado (ver `report.md`).

## Lote 7: componentes compartilhados da `apps/app`

- [x] ✅ **Seletor de idioma do painel sem bandeira**
  No `Navbar` do painel comum e do admin, o gatilho mostra o ícone de idiomas, sem emoji. O menu lista "Português",
  "English" e "Español", cada um com `lang` correspondente, e o atual tem o visto. O leitor anuncia "Trocar idioma",
  "Switch language" ou "Cambiar idioma" e não lê "bandeira". Trocar leva à mesma rota no novo locale e grava o cookie
  `x-locale`. O `sharedComponentCopy.test.tsx` cobre o texto nos três idiomas.
  Parte 2: o gatilho tem o ícone de idiomas e o nome "Trocar idioma" (36 × 36 px); em `main` o nome era "🇧🇷 Trocar
  idioma". O menu lista "Português", "English" e "Español" com `lang` `pt-br`, `en` e `es`, e o visto só no atual.
  Escolher "English" em `/pt-br/entities` leva a `/en/entities` e grava `x-locale=en`; o nome vira "Switch language".

- [x] ✅ **"Voltar ao topo" respeita movimento reduzido**
  Sem a preferência, rola suave até o topo. Com ela emulada, o salto é imediato. O `scrollToTopButton.test.tsx` cobre
  a escolha do `behavior` em unidade.
  Parte 2: no playground, de `scrollY` 4000, o botão rola em vários quadros (4000, 3998, 3991, 3978…) sem a preferência
  e salta direto para 0 com ela.

- [ ] 🔒 **Ícone de "Tentar de novo" mais lento com movimento reduzido**
  Numa tela com erro de carga, o ícone gira com `animation-duration` de `1s`; com a preferência, `3s`. O botão fica
  desabilitado até a resposta.
  Parte 2: não produzido. O retry do `LoadErrorState` respondeu rápido demais para capturar o ícone, e o bloqueio de
  rota pelo `agent-browser` (`network route --abort`) não pegou a chamada de convites. A regra global que dá 3 s ao
  `.animate-spin` foi medida no `Atualizar` e no `Button`; o botão "Tentar de novo" em si funcionou em todas as telas
  do lote 10.

- [x] ✅ **Select de impersonação com nome**
  No navbar do admin, a 1440 px e a 390 px, o leitor de tela anuncia "Atuando como" (pt-br), "Acting as" (en) ou
  "Actuando como" (es) seguido do usuário escolhido, ou do placeholder quando vazio. O `panelNavbarControls.test.tsx`
  cobre o nome; o anúncio real é da parte 2.
  Parte 2: no navbar do admin, a 1440 px e dentro do `Popover` a 390 px, o `combobox` se chama "Atuando como", "Acting
  as" e "Actuando como", com o usuário escolhido como valor.

## Lote 8: bundle do painel

- [x] **Rota do painel sem gráfico, paleta e calendário no bundle inicial**
  Depois de `pnpm --filter app build`, o `firstload.mjs` mostra as páginas do painel comum e do admin com JS inicial
  bem abaixo do "antes" (649 a 671 KB gzip). A meta de 450 KB vale para 8 das 13 telas; as cinco acima dela carregam o
  `DayPicker` ou o `input-otp` porque usam esses campos, como o handoff registrou e a decisão do bloco 2 aceitou.
  `/entities` e `/admin/users` não carregam `recharts`, `cmdk`, `vaul` nem `react-day-picker`. Um import novo do barrel
  em `apps/` faz `pnpm check` falhar, e um import do barrel dentro de `__tests__` passa. Meio: build e `firstload.mjs`
  desta parte, `grep` nos chunks e arquivos de sonda temporários com `biome lint` (seção "Parte 1" do `report.md`).

- [ ] 🔒 **Imagens do painel em AVIF**
  Um avatar otimizado da lista de entidades, num navegador que aceita AVIF, chega com `content-type: image/avif`.
  Parte 2: no emulador, nenhum avatar passa pelo otimizador. A lista de entidades usa `unoptimized` de propósito
  (decisão do lote 13 no handoff), e a lista de usuários mostra iniciais, porque o `photoURL` só vem preenchido pelo
  Google real; a foto enviada pelo perfil não chega à coluna. Medir exige uma foto em `lh3.googleusercontent.com` ou no
  bucket do Storage, que são externos.

## Lote 9: cascata do painel

- [x] ✅ **Página do painel sem ida em série à API**
  No log da API com `requestId`, carregar `/{locale}/entities` sem impersonação mostra a busca da lista começando antes
  do `/auth/me` terminar. Impersonando, a lista mostrada é a do usuário impersonado e o aviso de somente leitura
  continua. O curto-circuito tem teste de unidade (`panelSnapshot.test.ts`); a sobreposição real só aparece no log.
  Parte 2: com um proxy de medição entre o app e a API (marca de tempo por requisição), recarregar `/pt-br/entities`
  mostra `GET /entities?limit=20` saindo do servidor 3 ms depois do `GET /auth/me`, que termina 177 ms depois; nenhuma
  busca da lista sai do navegador. Impersonando `user2@example.com`, a lista mostrada é a dele ("Alex Moreira" e "Other
  Owner Shop") e o aviso "Modo somente leitura" aparece; nesse caso a lista é buscada pelo navegador depois do
  `/auth/me`, como previsto.

## Lote 10: estados de erro do painel

- [x] ✅ **Toda tela com dados oferece "Tentar de novo"**
  Com a rota da API bloqueada, entidades (lista e edição), organização (membros e convites), conta (sessões e compras),
  admin (usuários, edição de usuário) e onboarding mostram o erro com "Tentar de novo"; com a API de volta, o botão
  recarrega sem recarregar a página. Nenhuma lista mostra "vazio" quando a carga falhou. O `containerRetry.test.tsx` e o
  `loadErrorState.test.tsx` cobrem o componente.
  Parte 2: com a rota correspondente derrubada no proxy (conexão encerrada), mostram o erro e "Tentar de novo": lista
  de entidades ("Um erro inesperado aconteceu"), edição de entidade ("Não foi possível carregar a entidade."),
  organização (membros e convites, dois alertas), sessões da conta, lista de usuários do admin, edição de usuário e
  onboarding ("Não foi possível carregar sua conta.", depois das novas tentativas). Com a API de volta, "Tentar de
  novo" na lista de entidades trouxe as 4 linhas sem recarregar a página. Nenhuma lista mostrou "vazio" no lugar do
  erro. Compras da conta não foram produzidas: sem Stripe, a aba de cobrança mostra o aviso de pagamentos não
  configurados.

- [x] ✅ **Convite com falha de rede não parece convite inválido**
  Com a API fora, abrir `/{locale}/invite?token=…` mostra título de falha de carga e "Tentar de novo"; com um token
  inválido, a tela de convite inválido continua. O `invitationAcceptance.test.tsx` cobre os dois ramos em unidade.
  Parte 2: com `/invitations` derrubado, `/pt-br/invite?token=…` mostra "Não foi possível carregar o convite",
  "Verifique a sua conexão e tente de novo. O convite continua valendo." e "Tentar de novo". Com a API de volta, o
  retry leva a "Este convite não vale mais" para o token inválido.

- [ ] 🔒 **Erro de render mantém o shell**
  Forçando uma exceção de render numa tela do painel comum e numa do admin, sidebar e navbar continuam na tela, com o
  erro no conteúdo e "Tentar de novo". Não há gatilho de dev; se não for produzido sem editar código, fica registrado
  como não produzido.
  Parte 2: não produzido. Não há gatilho de dev que faça uma tela lançar no render sem editar código.

- [x] **404 e erro global com estrutura**
  A 404 do painel tem um `h1`. O erro global diz o que fazer e oferece o início, nos três idiomas. Meio:
  `notFoundPageHomeLink.test.tsx` e `globalErrorLocale.test.tsx` da `apps/app`. O `min-h-dvh` na tela é da parte 2.

## Lote 11: navegação, foco e impersonação do painel

- [x] ✅ **Troca de rota sem rolagem animada**
  Rolar `/{locale}/entities` até o fim e abrir "Editar": a nova página começa no topo sem animação. Um link de âncora
  na mesma página continua rolando suave.
  Parte 2: a 390 px, com a lista rolada até o fim, abrir "Editar" leva a nova página direto ao topo (amostras de
  `scrollY` por quadro: 43, depois 0). O link de âncora na mesma página não foi testado.

- [x] ✅ **"Conta" funciona com a sidebar recolhida**
  A 1440 px, com a sidebar em ícones, clicar em "Conta" abre um menu ao lado com os subitens, que navegam, e o tooltip
  do ícone continua. O `sidebarCollapsedBranch.test.tsx` cobre o ramo em unidade.
  Parte 2: com a sidebar em ícones, clicar em "Configurações" abre um menu com Perfil, Segurança, Preferências,
  Cobrança e Privacidade; "Segurança" leva a `/pt-br/account?tab=security`. O tooltip dos ícones continua (critério do
  lote 4).

- [x] ✅ **Troca de seção da conta pede confirmação**
  Editar o nome em Perfil e trocar para Segurança pela aba ou pelo seletor mobile abre o diálogo de alteração não
  salva; "Cancelar" mantém a edição e "Sair" leva à seção nova. O `accountTabs.test.tsx` prova a metade de código: com
  edição pendente, a aba e o `select` pedem a navegação ao guarda e a seção não troca. O diálogo, os dois botões e a
  entrada extra no histórico são da parte 2.
  Parte 2: com o nome editado em Perfil, clicar na aba Segurança abre "Sair sem salvar?"; "Continuar editando" mantém o
  texto e a aba Perfil, e "Sair sem salvar" leva a `?tab=security`. A 390 px, o `select` nativo pede o mesmo diálogo e
  volta para "profile".

- [x] ✅ **Navbar do admin estável a 390 px**
  Recarregar `/{locale}/admin` a 390 px não mostra os dois `Select` de desktop antes do menu compacto; o seletor de
  ambiente e o de usuário abrem e funcionam dentro do `Popover` (o teste de unidade mocka as camadas do Radix).
  Impersonando, o gatilho compacto mostra o nome do impersonado truncado, e o início mostra o aviso de somente
  leitura.
  Parte 2: recarregar `/pt-br/admin` a 390 px não registra nenhum `layout-shift`, e só o gatilho compacto aparece.
  Dentro do `Popover`, o seletor de ambiente abre a lista e trocar para "Painel do usuário" funciona; o seletor de
  usuário abre com busca e trocar para `user2@example.com` funciona. Impersonando, o gatilho compacto mostra o e-mail
  do impersonado e o início mostra "Modo somente leitura". Em `main` o gatilho de idioma ainda tinha a bandeira.

- [x] **Autenticação com seletor de idioma**
  Entrada, cadastro, recuperação, convite, onboarding e confirmação de e-mail têm o seletor ao lado do tema, sem
  bandeira. Meio: `authLayoutBrand.test.tsx` (layout de autenticação com os dois botões) e leitura dos três
  consumidores do `PreferenceControls`. O aspecto visual é da parte 2.

- [x] ✅ **Avatar do navbar com foco e press**
  Tab até o avatar mostra o anel de 3 px em claro e escuro; pressionar encolhe.
  Parte 2: Tab até o avatar mostra anel de 3 px, 3,35:1 no claro e 4,38:1 no escuro; o botão tem `pressable`. O
  encolhimento foi medido em outro botão `pressable` com o mouse pressionado (`matrix(0.97…)`, `none` com movimento
  reduzido), porque o menu do avatar abre no `pointerdown`.

- [x] **Foco segue a etapa do onboarding**
  Ao avançar, o foco vai para o título da etapa nova, que o leitor de tela anuncia. Meio: `onboardingClient.test.tsx`
  (o handoff registrou a mutação: sem o `focus()`, o teste falha). O anel só com teclado é da parte 2.
  Parte 2: avançando por teclado, o foco vai para o `h2` "Em que idioma prefere usar o produto?" (`tabindex="-1"`), com
  contorno sólido de 7,29:1 no escuro.

## Lote 12: playground traduzido

- [x] ✅ **Playground nos três idiomas**
  `/en/playground` e `/es/playground` não mostram texto em português; preço, data e números saem no formato do
  locale. O `playgroundCopy.test.ts` cobre a paridade das chaves.
  Parte 2: `/en/playground` e `/es/playground` sem texto em português. Em `en`, `R$49.00`, `1,284`, `123,456,789` e
  `1/12/2027`; em `es`, `49,00 BRL`, `1284`, `123.456.789` e `12/1/2027`.

## Lote 13: dados e imagens do painel

- [x] ✅ **Edição de usuário preenchida no primeiro paint**
  Abrir `/{locale}/admin/users/edit/<id>` não faz a busca do usuário no navegador depois de carregar; o formulário já
  chega preenchido.
  Parte 2: recarregar `/pt-br/admin/users/edit/<id>` faz `GET /users/<id>` só do servidor; do navegador saem apenas
  `GET /users?type=common` (opções do seletor de impersonação) e `GET /account`. O e-mail chega preenchido.

- [ ] 🔒 **Avatar da lista baixa miniatura**
  Na lista de usuários e na de entidades com foto, cada avatar pede ao otimizador uma largura pequena (`sizes="36px"`)
  e transfere menos de 10 KB.
  Parte 2: mesmo motivo do critério de AVIF. A lista de usuários do emulador não tem foto, e a de entidades usa
  `unoptimized` por decisão registrada (a foto enviada foi servida direto do Storage, 400 px de largura natural num
  quadro de 36 px).

## Lote 14: entrada e cadastro da `apps/web`

- [x] ✅ **Entrada da landing com autocomplete**
  Em `/pt-br/sign-in`, `/en/sign-in` e `/es/sign-in`, o e-mail tem `autocomplete="email"` e `spellcheck="false"`, e a
  senha `autocomplete="current-password"`. O gerenciador de senhas oferece a credencial salva. Mostrar e ocultar a
  senha não envia o formulário. A entrada é dinâmica (`ƒ`), então o HTML não sai no build; fica para o DOM na parte 2.
  Parte 2: no DOM de `/pt-br/sign-in` (e o mesmo componente em `/en` e `/es`), e-mail com `autocomplete="email"` e
  `spellcheck="false"`, senha com `autocomplete="current-password"`. Mostrar a senha troca o tipo para `text` sem
  enviar o formulário. O gerenciador de senhas não existe no Chrome headless, então essa metade fica sem medição.

- [x] ✅ **Cadastro da landing com autocomplete**
  E-mail com `autocomplete="email"` e `spellcheck="false"`, senha e confirmação com `autocomplete="new-password"`, nos
  três idiomas. O cadastro sai `●`, mas o build da parte 1 rodou sem `NEXT_PUBLIC_API_URL`, e nesse caso a página
  pré-gerada mostra o aviso de cadastro indisponível no lugar do formulário. Sem formulário no HTML, a conferência fica
  para o DOM na parte 2, com a API configurada.
  Parte 2: com o build feito com `NEXT_PUBLIC_API_URL`, o HTML pré-gerado de `/pt-br/sign-up`, `/en/sign-up` e
  `/es/sign-up` traz o formulário: e-mail com `autocomplete="email"` e `spellcheck="false"`, senha e confirmação com
  `autocomplete="new-password"`.

- [x] ✅ **Divisor "ou" em caixa de frase**
  "Ou continue com", "Or continue with" e "O continuar con" em caixa de frase a 12 px, entre duas linhas que o leitor
  de tela ignora; em claro e escuro sem faixa de fundo cortando; a 390 px sem quebra.
  Parte 2: "Ou continue com", "Or continue with" e "O continuar con" a 12 px, sem `text-transform`, sem fundo próprio,
  numa linha só (16 px de altura) a 390 px, entre dois elementos `aria-hidden`. Contraste do texto: 6,02:1 no claro e
  7,32:1 no escuro.

- [x] ✅ **Aviso de termos no cadastro**
  Acima do botão, nos três idiomas, a frase diz que criar a conta é concordar com os termos e a política, com os links
  "Termos de Uso" e "Política de Privacidade" (pt-br), "Terms of Service" e "Privacy Policy" (en), "Términos de
  Servicio" e "Política de Privacidad" (es), que abrem `/{locale}/legal/terms` e `/{locale}/legal/privacy`. Não há
  checkbox, e o botão não depende de aceite. Pelo mesmo motivo do critério anterior, o HTML pré-gerado não traz o
  formulário; texto, links, Tab e anel ficam para a parte 2.
  Parte 2: acima do botão, "Ao criar a conta, você concorda com os Termos de Uso e a Política de Privacidade.", "By
  creating an account, you agree to the Terms of Service and the Privacy Policy." e "Al crear la cuenta, aceptas los
  Términos de Servicio y la Política de Privacidad.", com links para `/{locale}/legal/terms` e
  `/{locale}/legal/privacy`. Sem checkbox. Tab chega aos links com contorno sólido (6,44:1 e 7,29:1).

## Lote 15: cabeçalho da landing sem salto

- [x] ✅ **CTA do cabeçalho no primeiro paint**
  Recarregando `/pt-br` como visitante, com cache limpo, a 390 px e a 1440 px, os links de entrar e de cadastro estão
  no HTML do servidor e o CLS do cabeçalho é 0. Acima de 1280 px, o rótulo do idioma está no HTML do servidor. "Painel"
  e "Sair" para quem tem sessão saíram por decisão do usuário (lote 17). A parte 1 conferiu no HTML pré-gerado da home,
  nos três idiomas, os dois links ("Entrar"/"Cadastrar", "Sign In"/"Sign Up", "Iniciar sesión"/"Registrarse"), o rótulo
  por extenso em `hidden xl:inline` e a ausência de "Sair"; o CLS é da parte 2.
  Parte 2: recarregando `/pt-br`, `/en` e `/es` como visitante a 390 e a 1440 px, o `PerformanceObserver` de
  `layout-shift` não registra nenhuma entrada. O rótulo "Português" está no HTML servido (`hidden xl:inline`).

## Lote 16: UX da landing

- [x] ✅ **Troca de rota da landing sem rolagem animada**
  Clicar em "Preços" no rodapé da home abre a página no topo sem animar.
  Parte 2: no fim da home (`scrollY` 3680), clicar em "Preços" no rodapé leva a `/pt-br/pricing` com `scrollY` 0 no
  quadro seguinte.

- [x] **"Criar conta" leva ao cadastro**
  Com `NEXT_PUBLIC_APP_URL` definido, o CTA do hero, o do bloco final e o do cabeçalho abrem
  `${NEXT_PUBLIC_APP_URL}/{locale}/sign-up`; sem a variável, os três abrem `/{locale}/sign-up` da landing. Meio:
  `pricingCta.test.ts` para o helper, HTML pré-gerado da home nos três idiomas (build sem a variável: três links para
  `/{locale}/sign-up`, cabeçalho, hero e bloco final) e o
  `landing.spec.ts` do `pnpm e2e`, que clica no CTA e cai no cadastro.

- [x] **Seletor de idioma da landing acessível e com a query**
  O nome acessível do gatilho contém o texto visível; o idioma atual está marcado com `aria-checked="true"`; em
  `/pt-br/sign-in?redirect=%2Fpt-br%2Faccount`, trocar para `en` leva a `/en/sign-in?redirect=%2Fpt-br%2Faccount` e
  grava `x-locale=en`. Ctrl/⌘+clique não intercepta e abre o `href` sem a query, limite aceito no handoff. Meio:
  `languageSwitcherQuery.test.tsx`, novo nesta etapa. O login caindo no destino depois da troca é da parte 2.
  Parte 2: no navegador, trocar para English em `/pt-br/sign-in?redirect=%2Fpt-br%2Faccount` leva a
  `/en/sign-in?redirect=%2Fpt-br%2Faccount` e grava `x-locale=en`; o nome do gatilho a 1440 px é "Português Trocar
  idioma". O login depois da troca não cai no destino: com `NEXT_PUBLIC_APP_URL`, a landing faz
  `location.replace("/pt-br/account")` na própria origem e mostra a 404. Defeito registrado no `report.md`; o critério
  deste lote, que é sobre a query, continua de pé.
  Parte 3: o login depois da troca para English cai em `http://localhost:3000/pt-br/account?tab=profile`, autenticado.

- [x] **Menu da landing marca a página e fecha quando o foco sai**
  Em `/pricing`, o item "Preços" tem `aria-current="page"`. A 390 px, com o menu aberto, o foco que sai do último item
  fecha o painel, e abrir o seletor de idioma ou de tema dentro dele não fecha. Meio: `headerMobileMenu.test.tsx`, que
  dispara `focusin` em vez de Tab real; o Tab real é da parte 2.
  Parte 2: com Tab real a 390 px em `/pt-br/pricing`, o menu aberto fecha (`aria-expanded="false"`) quando o foco sai
  do último item para "Falar com a equipe". Abrir o seletor de idioma dentro dele mantém o menu aberto; Escape fecha os
  dois e devolve o foco ao botão "Menu". "Preços" tem `aria-current="page"`.

- [x] ✅ **Erro de envio fica no formulário**
  Senha errada na entrada, e-mail já usado no cadastro e falha no contato mostram a mensagem acima do botão, com
  `role="alert"`, e ela continua lá depois que o toast fecha. O cadastro mostra o spinner no botão durante o envio. O
  `contactFormSubmission.test.tsx` cobre o contato; a entrada e o cadastro ficam para a tela.
  Parte 2: senha errada em `/es/sign-in` a 390 px mostra "Contraseña incorrecta." com `role="alert"` acima do botão, e
  a mensagem continua lá depois que o toast some. E-mail já usado em `/en/sign-up` mostra "This email is already in
  use." no formulário, e o botão passa por spinner, `disabled` e `aria-busy` durante o envio. O contato não foi
  produzido: sem Resend, a página mostra "Canal de contato indisponível" (o teste de unidade cobre).

- [ ] 🔒 **Sucesso do contato anunciado**
  Enviar o contato com leitor de tela anuncia o sucesso, e o foco vai para o título da mensagem.
  Parte 2: o canal de contato exige o Resend (`RESEND_TOKEN`), um serviço externo. Sem ele a página mostra "Canal de
  contato indisponível".

- [x] **Erro global da landing com saída**
  A tela de erro global diz o que fazer e tem link para o início, nos três idiomas. Meio: `globalErrorLocale.test.tsx`
  da `apps/web`. Sem gatilho de dev, o erro real no layout não é produzido.

- [x] ✅ **Canonical e logo na mesma origem**
  Com `NEXT_PUBLIC_WEB_URL` definido e sem a variável da Vercel, `<link rel="canonical">` e o sitemap usam a mesma
  origem; `curl -I` no logo do JSON-LD (`/-/icon.png`) responde 200 sem passar pelo redirecionamento de idioma. O
  `seo.test.ts` e o `sitemap.test.ts` cobrem a origem; o `curl` com a landing de pé é da parte 2.
  Parte 2: com `NEXT_PUBLIC_WEB_URL=http://localhost:3001` e sem a variável da Vercel, o `canonical` de `/pt-br` é
  `http://localhost:3001/pt-br`, o sitemap usa a mesma origem e o `logo` do JSON-LD é
  `http://localhost:3001/-/icon.png`. `curl` no logo responde 200, sem redirecionamento.

- [x] **Robôs de IA liberados com Arcjet**
  `pnpm --filter web test` confirma `CATEGORY:AI` na lista do `secure()` (`proxyBotProtection.test.ts`), e o
  `docs/SETUP.md` explica a liberação e como desfazer (`docs/SETUP.md:142-143`). Sem `ARCJET_KEY` no ambiente de QA, o
  comportamento contra um robô real não é medido.

- [x] **Preços com uma ação que vence**
  Em `/pt-br/pricing`, os CTAs de plano são primários e o "Falar com a equipe" é `outline`; o nome acessível de cada
  CTA inclui o nome do plano. Meio: `pricingPage.test.tsx` ("nomeia cada CTA de plano com o plano e deixa o contato
  como ação secundária"). A leitura por leitor de tela e o visual a 1440 px são da parte 2.

## Lote 17: landing estática e sem Firebase no caminho crítico

- [x] **Rotas da landing saem estáticas no build**
  `pnpm --filter web build` marca `/[locale]`, `/[locale]/legal/privacy`, `/[locale]/legal/terms`, `/[locale]/contact`
  e `/[locale]/sign-up` como estáticas (`●`, com os três idiomas pré-gerados). `pricing` e `sign-in` continuam `ƒ` (país
  por IP e cookie do último método). Cada página estática sai no idioma da URL, com o `lang` certo no `<html>`. Meio:
  tabela de rotas do build desta parte e `lang` lido no HTML pré-gerado.

- [x] ✅ **Nenhum script de terceiro antes do aceite**
  Como visitante novo em `/pt-br`, com `NEXT_PUBLIC_GA_MEASUREMENT_ID` de teste e cache limpo, a aba Rede não mostra
  nenhuma requisição a `googletagmanager.com`, `google-analytics.com` nem ao script do Vercel Analytics antes de
  clicar em "Aceitar". Depois de "Recusar", continua sem nenhuma. Depois de "Aceitar", o `gtag('consent','update')` sai
  com `analytics_storage: granted` e a tag carrega. Recarregar depois de aceitar carrega a tag já com
  `analytics_storage: granted` no `consent default`. O `consentBootstrapScript.test.ts` cobre o script em unidade.
  Parte 2: visitante novo em `/pt-br` com `G-TEST000000`: nenhuma requisição a `googletagmanager.com`,
  `google-analytics.com` nem ao script da Vercel, e o `dataLayer` só tem o `consent default` negado. Depois de "Recusar
  tudo", continua sem nenhuma, e o `consent update` sai com `analytics_storage: denied`. Depois de "Aceitar tudo",
  `consent update` com `granted`, `gtag/js?id=G-TEST000000` carrega e o `collect` sai. Recarregar depois do aceite traz
  `consent default` com `analytics_storage: granted`. O script da Vercel responde 404 fora da Vercel
  (`/pt-br/_vercel/insights/script.js`), esperado em ambiente local.

- [x] ✅ **Banner sem piscar para quem já decidiu**
  Com o cookie de consentimento gravado (aceite ou recusa), recarregar `/pt-br`, `/en` e `/es` não mostra o banner em
  nenhum quadro. Sem o cookie, o banner aparece depois da hidratação sem deslocar o conteúdo (CLS 0). O botão
  "Preferências de cookies" do rodapé abre o diálogo e salvar muda o cookie.
  Parte 2: com um `MutationObserver` registrado antes do primeiro byte, o banner não aparece em nenhum momento em
  `/pt-br`, `/en` e `/es` com o cookie de recusa, nem depois de aceitar. Sem o cookie, ele aparece e nenhum
  `layout-shift` é registrado. "Preferências de cookies" abre o diálogo; desligar "Medição de uso" e salvar grava
  `analytics=denied` e empurra `consent update` negado.

- [x] ✅ **Landing sem Firebase para o visitante**
  Como visitante em `/pt-br`, a aba Rede não mostra `POST /api/auth/custom-token` nem o chunk do `firebase/auth`. O JS
  inicial da home medido pelo `firstload.mjs` fica menor que o "antes" em pelo menos o tamanho do chunk do
  `firebase/auth`. A parte 1 mediu a metade estática: a home caiu de 387 para 336 KB gzip (51 KB, contra 36 KB do chunk
  do `firebase/auth`), e `identitytoolkit` só aparece nos chunks de `sign-in` e `sign-up`. A aba Rede é da parte 2.
  Parte 2: como visitante em `/pt-br`, a aba Rede não tem `POST /api/auth/custom-token` nem chamada ao
  `identitytoolkit`. Em `main`, a mesma visita fazia `POST /api/auth/custom-token` e recebia 401.

- [x] ✅ **Entrada e cadastro continuam com sessão**
  Em `/pt-br/sign-in`, entrar com e-mail e senha e com o Google leva ao painel quando `NEXT_PUBLIC_APP_URL` existe; em
  `/pt-br/sign-up`, o cadastro cria a conta; quem já tem sessão e abre `/pt-br/sign-in` é mandado adiante. A parte 1
  confirmou a metade sem a variável e a lógica com ela: o `crossAppSignOut.spec.ts` do `pnpm e2e` passou (com sessão
  aberta no painel, a entrada da landing manda para a home da landing; depois de sair no painel, mostra o formulário),
  o `signInFormRedirect.test.tsx` faz `location.assign` para o painel no idioma da rota quando a variável existe, e o
  `clientLayoutPostLogin.test.tsx` confere `full-page` e o destino no painel com a variável e navegação cliente sem
  ela. Entrar e cadastrar de verdade pela landing com a variável, inclusive pelo Google, ficam para a parte 2.
  Parte 2: com `NEXT_PUBLIC_APP_URL`, entrar com e-mail e senha em `/es/sign-in` leva a `http://localhost:3000/es`
  autenticado; o Google do emulador em `/pt-br/sign-in` cria a conta `qa-ui-ux-design-review@example.com` e leva ao
  onboarding do painel; o cadastro em `/en/sign-up` cria `qa-ui-ux-design-review-web@example.com` e leva ao onboarding.
  Com sessão aberta, `/pt-br/sign-in` da landing manda para `http://localhost:3000/pt-br`. Quando a URL traz
  `?redirect=`, o destino não vai para o painel: ver o defeito no `report.md`.
  Parte 3: o defeito do `?redirect=` está corrigido; ver "Login da landing com `redirect` chega ao painel" em "Segunda
  rodada", abaixo.

- [x] **Contato sem sessão**
  `/pt-br/contact` renderiza e envia sem `AuthProvider`; o campo de e-mail começa vazio. Meio:
  `contactFormSubmission.test.tsx` ("renders with the email empty and no auth provider mounted") e a rota `●` no
  build. O envio real com sessão aberta no painel é da parte 2.

## Segunda rodada: defeitos do `/test`

Critérios dos três itens que o usuário decidiu depois da parte 2 e do ajuste do `Select` pedido no `/review`. Todos
medidos na parte 3, no navegador, contra o emulador.

- [x] ✅ **Login da landing com `redirect` chega ao painel**
  Com `NEXT_PUBLIC_APP_URL` definido na landing, entrar por `/{locale}/sign-in` sem `redirect` leva à home do painel
  autenticado; com `?redirect=` saneado, leva a esse caminho na origem do painel, mesmo depois de trocar o idioma da
  entrada. Um `redirect` que aponte para outro host (`//evil.com`, `https://evil.com`, `/\evil.com`) é descartado e o
  login cai na home do painel, nunca fora dele. Meio: `postLoginOrigin.test.ts` (helper e provedor),
  `clientLayoutPostLogin.test.tsx` e o navegador.
  Parte 3: build de produção da landing com `NEXT_PUBLIC_APP_URL=http://localhost:3000` e painel em dev. Sem
  `redirect`, o login vai para `http://localhost:3000/pt-br` com o painel "Olá" carregado. Com
  `?redirect=%2Fpt-br%2Faccount`, vai para `http://localhost:3000/pt-br/account?tab=profile` ("Minha conta"); trocando
  para English antes de entrar, o mesmo destino. Com `%2F%2Fevil.com`, `https%3A%2F%2Fevil.com` e `%2F%5Cevil.com`, os
  três terminam em `http://localhost:3000/pt-br`.

- [x] ✅ **Fechar do sheet mobile da sidebar visível e alcançável**
  A 390 px, o sheet da sidebar mostra o botão de fechar no canto, com rótulo para leitor de tela traduzido ("Fechar",
  "Close", "Cerrar"), alcançável por Tab, com anel de foco do contrato, e Enter fecha devolvendo o foco ao gatilho. O
  nome da marca não passa por baixo do X, mesmo longo. Meio: `shadcnDivergences.test.ts` (guarda de fonte) e o
  navegador.
  Parte 3: medido nos três idiomas e nos dois temas. O ícone, a 70 % de opacidade, fica em 6,16:1 (claro) e 9,01:1
  (escuro) contra o fundo da sidebar; o anel, em 3,19:1 e 4,46:1. O cabeçalho ganhou 40 px de recuo à direita: com um
  nome de marca trocado no DOM por um texto de 53 caracteres, ele termina com reticências em x = 243 px, e o X começa em
  x = 255 px. O botão tem 16 × 16 px; nenhum outro alvo fica a menos de 24 px dele.

- [x] ✅ **Borda dos campos com 3:1**
  Em claro e em escuro, a borda de `Input`, `Textarea`, `Select` e da busca das listas tem pelo menos 3:1 contra o
  cartão e contra o fundo da página. Meio: `themeContrast.test.ts` (tokens) e o navegador.
  Parte 3: em `/pt-br/entities/create`, a borda do nome, do "Tipo" e da descrição fica em 3,37:1 contra o cartão no
  claro e 3,29:1 no escuro; contra o fundo da página, 3,22:1 e 3,51:1. A busca de `/pt-br/entities`, que fica sobre o
  fundo, mede 3,22:1 (claro) e 3,51:1 (escuro). O cálculo do `/review` previa 3,36, 3,29, 3,22 e 3,50; a diferença é de
  arredondamento. Foco (borda na cor do `--ring`, 6,44:1 e 7,29:1, e anel de 3 px em 3,48:1 e 4,08:1) e
  `aria-invalid` (borda no `--destructive`, 6,38:1 e 6,28:1, com "Informe o nome.") seguem como antes.

- [x] ✅ **Placeholder do `Select` sob o mouse no escuro**
  No escuro, o texto do `Select` vazio continua com pelo menos 4,5:1 quando o mouse está sobre o campo. Meio:
  `shadcnDivergences.test.ts` (guarda de `dark:hover:bg-input/30`) e o navegador.
  Parte 3: nenhuma tela do app deixa um `Select` vazio (todos têm valor padrão), então o estado foi produzido
  acrescentando `data-placeholder` ao gatilho real de "Todos os níveis" em `/pt-br/admin/audit`, o que aplica a mesma
  classe do placeholder. O fundo sob o mouse passa a `--input` a 30 % e o texto fica em 5,45:1 (6,12:1 parado); no
  claro, 6,02:1. O `/review` previa 5,41:1.

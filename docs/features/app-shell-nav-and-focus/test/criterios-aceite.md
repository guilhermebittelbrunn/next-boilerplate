# Critérios de Aceite (Checklist)

Legenda: ✅ aprovado (medido nesta etapa) · ❌ reprovado · 🔒 não verificado.
Resultado: 10 de 10 ✅. O meio de cada medição está entre parênteses no fim do item; o detalhe fica em
`report.md`.

- [x] ✅ **Item do menu fecha o menu no celular, com formulário limpo**
  Abaixo de 768 px, tocar numa folha ou num subitem do menu lateral navega e fecha o `Sheet`. Tocar no item que
  aponta para a URL atual também fecha o `Sheet`, mesmo sem a URL mudar.
  (componente; e2e a 390 px: "Entidades" levou a `/pt-br/entities` e o `[data-slot="sidebar"][data-mobile="true"]`
  sumiu; "Perfil" idem para `/pt-br/account?tab=profile`, e um segundo toque em "Perfil" já nessa URL também fechou)

- [x] ✅ **"Sair sem salvar" fecha o menu no celular**
  Com um formulário alterado, tocar num item do menu abre o diálogo de alterações não salvas por cima do `Sheet`.
  "Sair sem salvar" navega uma vez para o destino e fecha o `Sheet`. Clicar duas vezes rápido no botão não navega
  duas vezes.
  (componente; e2e es dark 390 px: duplo clique em "Salir sin guardar" levou `history.length` de 5 para 6 e a URL
  para `/es/organization`, com o `Sheet` fechado)

- [x] ✅ **"Continuar editando" mantém o menu aberto**
  No mesmo fluxo, "Continuar editando" (ou Escape no diálogo) fecha só o diálogo; o `Sheet` continua aberto, a URL
  não muda e o foco volta ao item tocado. Uma navegação seguinte fecha o `Sheet` normalmente.
  (componente; e2e: "Seguir editando" deixou o `Sheet` aberto e o foco no link "Equipo"; em en, Escape no diálogo
  deixou o foco em "Entities" com o `Sheet` aberto; a navegação seguinte fechou o `Sheet`)

- [x] ✅ **Abrir o grupo do menu não fecha o menu**
  Tocar no gatilho de um grupo não navega e não fecha o `Sheet`. Ctrl/Cmd+clique num item abre em nova aba e mantém o
  `Sheet` aberto.
  (e2e: tocar em "Configurações" expandiu os subitens com o `Sheet` aberto e a URL igual; Ctrl/Cmd+clique por leitura
  do `next/dist/client/app-dir/link.js` instalado: `isModifiedEvent` faz o `linkClicked` retornar antes de chamar
  `onNavigate`, então o `closeMobileMenu` não roda)

- [x] ✅ **Fechar o menu do celular devolve o foco ao botão do menu**
  Ao fechar o `Sheet` por qualquer caminho (navegação, Escape, toque fora), o foco vai para o botão do menu na barra
  superior, em vez de cair no `body`.
  (componente; e2e: depois de navegar, de um Escape e de um toque fora, `document.activeElement.dataset.sidebar` era
  `trigger`)

- [x] ✅ **Foco depois do diálogo aberto pelo menu do perfil**
  Com formulário alterado, "Minha conta" no menu do perfil abre o diálogo. Ao fechar com "Continuar editando", o
  foco vai para o gatilho do menu do perfil. Vale igual para um item de notificação: o foco vai para o sino.
  (componente; e2e desktop com mouse: foco em "Abrir menu do perfil" e em "Notificações (não lidas: 12)")

- [x] ✅ **Foco depois do diálogo aberto pelo menu do celular**
  A 390 px, depois de "Sair sem salvar" a partir de um item do `Sheet`, o foco termina no botão do menu, qualquer que
  seja a ordem em que o `Sheet` e o diálogo desmontam. O foco nunca fica num link do `Sheet` que está saindo.
  (e2e com registro a cada 10 ms: o `Sheet` desmontou cerca de 270 ms depois do clique, o diálogo 30 ms depois dele,
  e o foco passou de "Salir sin guardar" direto para o botão do menu; também por teclado em en e no painel admin)

- [x] ✅ **Origem ainda presente recebe o foco, como hoje**
  Quando o elemento que abriu o diálogo continua visível, fechar o diálogo devolve o foco a ele.
  (componente; e2e desktop: "Continuar editando" a partir do link "Entidades" do menu fixo devolveu o foco ao link)

- [x] ✅ **Desktop sem regressão**
  No desktop, seguir um item do menu lateral fixo navega como antes, o menu continua visível e o estado
  expandido/recolhido (cookie `sidebar_state`) não muda. Os dois painéis (comum e admin) se comportam igual.
  (e2e: "Sair sem salvar" pelo menu fixo navegou para `/pt-br/entities` com o menu `expanded` e o cookie sem
  mudança; recolhido, o tooltip "Equipe" apareceu no hover e "Entidades" no foco por Tab, e Escape o fechou; painel
  admin a 390 px com o mesmo comportamento do celular)

- [x] ✅ **Temas, idiomas e larguras**
  Os fluxos acima valem em light e dark, em pt-br, en e es, a 390 px e no desktop. Nenhum texto novo aparece e
  nenhum layout muda; o anel de foco aparece quando o foco chega por teclado.
  (e2e: pt-br light 390 px, es dark 390 px, en light 390 px por teclado, pt-br light 1280 px, admin pt-br dark
  390 px; `:focus-visible` verdadeiro no botão do menu depois de Escape por teclado e falso depois de toque)

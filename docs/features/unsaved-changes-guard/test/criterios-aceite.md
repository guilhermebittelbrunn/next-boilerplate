# Critérios de Aceite (Checklist)

Status medido no `/test` de 2026-11-30, com o app em `next dev` contra os emuladores. O meio de cada medição
está entre parênteses; o detalhe fica em `test/report.md`.

- [x] **Menu com formulário alterado abre o diálogo** (e2e)
  Na edição de uma entity, mudar o nome e clicar em outro item do menu lateral abre "Sair sem salvar?" e não
  navega. "Continuar editando" fecha o diálogo e mantém o texto e a URL; Esc tem o mesmo efeito.

- [x] **Sair sem salvar navega uma vez** (e2e)
  Escolher "Sair sem salvar" leva ao destino do link clicado, sem um segundo diálogo e sem dupla navegação.
  O formulário de origem desmonta e o aviso de recarregar deixa de valer.

- [x] **Formulário limpo ou salvo não avisa** (e2e + teste de componente)
  Abrir criar/editar entity, perfil e preferências sem tocar em nada e clicar no menu não mostra diálogo,
  inclusive com o upload de imagem ligado. Depois de salvar com sucesso, o menu também não mostra; depois de
  salvar com erro da API, mostra.

- [x] **Recarregar e fechar a aba** (e2e, mecanismo; a caixa nativa não foi observada)
  Com alteração, recarregar ou clicar no breadcrumb dispara `beforeunload` com `defaultPrevented`, que é o
  que faz o navegador mostrar o aviso nativo. Sem alteração, o evento sai sem `defaultPrevented`. A caixa
  em si não aparece no `agent-browser`, que aceita `beforeunload` sozinho. Em celular o navegador pode não
  exibir o aviso, limitação documentada pelo MDN.

- [x] **Voltar do formulário de entity** (e2e + teste de componente)
  Com alteração, "Voltar" abre o diálogo; sem alteração, vai direto para a lista. Vale para criar e editar.

- [x] **Outras saídas por link** (e2e)
  "Minha conta" no menu do perfil e o link de uma notificação também abrem o diálogo com formulário alterado.
  A notificação fica marcada como lida mesmo quando a pessoa escolhe ficar, como o plano aceitou.

- [x] **Área admin** (e2e)
  Na conta do admin, a aba perfil alterada bloqueia o menu do admin do mesmo jeito.

- [x] **Abrir em nova aba não bloqueia** (e2e, clique sintético com modificador)
  Ctrl/Cmd+clique num item do menu abre a aba nova sem diálogo e sem perder a edição.

- [x] **Copy e tema** (e2e)
  Título, descrição e botões aparecem traduzidos em pt-br, en e es; o diálogo é legível em light, dark e
  390 px, com o botão de sair em estilo destrutivo e o foco inicial em "Continuar editando".

- [x] **Menu lateral no celular** (e2e)
  Em 390 px, com o menu aberto em `Sheet` e o formulário alterado, tocar num item abre o diálogo por cima do
  menu, com foco em "Continuar editando", e os dois botões funcionam.

- [x] **Troca de idioma fica fora do aviso** (e2e, comportamento documentado da decisão D4)
  Trocar de idioma com formulário alterado navega sem diálogo e descarta a edição. O comportamento é o
  previsto pelo plano, não um defeito desta entrega.

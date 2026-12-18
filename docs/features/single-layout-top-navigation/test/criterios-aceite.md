# Critérios de Aceite (Checklist)

Feature `single-layout-top-navigation`. Os critérios vêm da seção 9 do `analyze/plan.md`, ajustados ao que o `/test`
mediu. O status de cada item, com o meio de verificação, está na seção 2 do `test/report.md`. Itens marcados `[x]`
foram verificados nesta rodada; `[ ]` ficou sem verificação (🔒) e o motivo está no relatório.

- [x] **Cabeçalho no lugar da barra lateral no `single`**
  Com `NEXT_PUBLIC_APP_LAYOUT=single`, toda tela da área comum (`/dashboard`, `/entities`, `/account`,
  `/organization`, `/playground`) mostra um cabeçalho fixo no topo com marca, Início, Playground, Entidades,
  Configurações, sino, idioma e avatar. Não aparece barra lateral nem botão "Alternar barra lateral". O conteúdo
  ocupa a largura toda abaixo do cabeçalho, dentro de um único `<main>`, e o `<header>` fica fora dele. O cabeçalho
  não tem botão de tema: o usuário comum troca o tema em Configurações > Preferências.

- [x] **Início leva à home do modo**
  No `single`, Início e a marca apontam para `/{locale}/dashboard`, e a home comum abre ali com os cartões de resumo.
  Nenhum link do cabeçalho aponta para `/{locale}` puro, que no `single` é a landing. Trocar o idioma em
  `/pt-br/dashboard` leva a `/en/dashboard` ou `/es/dashboard`, tanto pelo botão do cabeçalho quanto pelo seletor
  dentro do menu recolhido, e nunca à landing.

- [x] **Configurações com as mesmas abas**
  Configurações abre um menu com o rótulo do grupo no topo e Perfil, Segurança, Preferências e Privacidade.
  Assinatura só aparece com cobrança ligada (`NEXT_PUBLIC_PRODUCT_MODE` diferente de `simple`); com `simple` o item
  some do menu da barra e do menu recolhido. Cada item abre a mesma tela de hoje (`/account?tab=…`). Em `/account`
  sem `?tab`, alcançado pelo "Minha conta" do avatar, Configurações aparece marcado.

- [x] **Equipe segue a flag**
  Com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED=true`, Equipe aparece entre Entidades e Configurações, na barra e no
  menu recolhido. Com a variável vazia, ausente ou diferente de `true`, o item não aparece em lugar nenhum. A página
  `/organization` continua protegida como hoje, independente do item.

- [x] **Item atual marcado e anunciado**
  O item da página atual tem `aria-current="page"` e o destaque visual (superfície `bg-accent` e peso 500), sem cor
  de marca. Em `/entities/create` e `/entities/edit/{id}`, Entidades fica marcado. O subitem ativo de Configurações
  tem `aria-current="page"` dentro do menu; o gatilho do grupo só recebe o destaque visual (`data-active`), sem
  `aria-current`.

- [x] **Excesso de itens recolhido em "Mais"**
  Com até 4 folhas contando o Início, todas ficam na barra e "Mais" não aparece. Com 5 ou mais, as excedentes vão
  para "Mais" na ordem original, e Configurações continua na barra depois das folhas. Em nenhuma largura entre 390 e
  1440 px, em nenhum dos três idiomas, a página ganha rolagem horizontal, seja como usuário comum, seja como admin
  personificando alguém com nome de 60 caracteres.

- [x] **Menu recolhido no celular**
  Abaixo de 1024 px (usuário comum) ou de 1280 px (admin com o seletor), os itens saem da barra e o botão "Abrir
  menu" abre um painel pela direita com Início, as folhas com ícone, o grupo Configurações com os subitens e, abaixo
  de 640 px, o seletor de idioma com o nome do idioma visível. Seguir um link navega e fecha o painel. Escape fecha e
  devolve o foco ao botão "Abrir menu". Os links do painel têm pelo menos 44 px de altura.

- [x] **Alterações não salvas protegem a navegação do cabeçalho**
  Com um formulário alterado, clicar em qualquer item da barra, de um menu suspenso dela ou do menu recolhido não
  navega e abre o diálogo de alterações não salvas. "Continuar editando" fecha só o diálogo, mantém os dados
  digitados e devolve o foco ao gatilho de Configurações (barra) ou ao link de origem (menu recolhido), nunca ao
  `<body>`. "Sair sem salvar" navega e fecha o menu recolhido. Duplo clique no item abre um diálogo só.

- [x] **Seletor de contexto do admin no cabeçalho**
  Um admin personificando vê no cabeçalho um gatilho compacto com o nome da pessoa (ou o e-mail, se ela não tiver
  nome). Ao abrir, vê "Ambiente" e "Atuando como" com os mesmos selects do `split`. A opção da área comum se chama
  "Área do usuário" (en "User area", es "Área de usuario") no `single`, inclusive no seletor do `/admin`. Um nome de
  60 caracteres aparece cortado com reticências, o gatilho não passa de 16rem (40vw no celular) e não empurra sino,
  idioma nem avatar para fora da tela em 390 px nem em 1280 px.

- [x] **Suporte de ponta a ponta no `single`**
  O admin entra no `/admin` (com barra lateral), escolhe "Área do usuário" e cai em `/{locale}/dashboard` com o
  cabeçalho, já atuando como a primeira pessoa da lista ou a última escolhida. Trocar a pessoa em "Atuando como"
  recarrega os dados da nova pessoa sem mostrar dado da anterior. Voltar para "Administração" limpa o alvo e leva ao
  `/admin` com barra lateral; depois disso, abrir `/{locale}/dashboard` direto redireciona de volta ao `/admin`.

- [x] **Somente leitura da impersonação inalterado**
  Personificando no `single`, as telas com ação (Início, Entidades, criar e editar entidade, Conta, Equipe) mostram o
  aviso "Modo somente leitura" e mantêm as ações mutantes desabilitadas (botão "Novo", interruptores de ativo,
  "Salvar"). Uma escrita forçada continua recusada pela API como hoje. O menu do avatar mostra nome e e-mail da
  pessoa personificada, nunca os do admin.

- [x] **Usuário comum nunca vê o seletor**
  Um usuário comum no `single` não vê Ambiente nem "Atuando como" em nenhuma largura, e o cabeçalho não reserva
  espaço vazio para eles. Gravar à mão os cookies `bp:panel-request-role` e `bp:impersonate-firebase-uid` não faz o
  seletor aparecer nem ativa o modo somente leitura: a normalização do painel descarta o par.

- [x] **`/admin` com barra lateral nos dois modos**
  No `single` e no `split`, as telas sob `/{locale}/admin` mantêm a barra lateral do admin, o `Navbar` com os
  seletores lado a lado a partir de 768 px e o título "Administração | Marca". Nenhuma tela do admin mostra o
  cabeçalho novo. O `ModeToggle` continua no `Navbar` do admin, e o tema escolhido ali vale também na área do usuário
  durante a personificação.

- [ ] **`split` sem mudança**
  Sem a flag (ou com `split`), a área comum continua com barra lateral, `Navbar`, seletores lado a lado a partir de
  768 px, popover abaixo disso e o rótulo "Painel do usuário" na opção e no título da aba. A suíte E2E roda no
  `split` sem ajuste. O comportamento na tela foi verificado; a parte da suíte E2E ficou 🔒 (ver relatório).

- [x] **Título da aba por modo**
  Na home comum do `single`, o título da aba é "Área do usuário | Marca" (en "User area", es "Área de usuario"); nas
  outras telas continua "<tela> | Marca", como "Entidades | Marca" e "Minha conta | Marca". No `split`, a home
  continua "Painel do usuário | Marca".

- [x] **Três idiomas em paridade**
  "Navegação principal", "Abrir menu", "Menu", "Mais" e "Área do usuário" existem em pt-br, en e es, e o teste de
  paridade passa. Nenhum texto do cabeçalho fica fixo no JSX, inclusive `aria-label`, o título do painel do menu e o
  `aria-label` da marca, que junta o nome da marca e o Início traduzido.

- [x] **Landmarks e foco**
  A página tem um `<header>` com `<nav aria-label>` fora do `<main>`, e um único `<main>`. Tab percorre marca,
  itens, seletor do admin, sino, idioma, avatar e, abaixo do breakpoint, o botão de menu, nessa ordem, com anel de
  foco visível em claro e escuro. O campo focado por teclado não fica atrás do cabeçalho fixo, porque o cabeçalho
  publica `data-panel-navbar` e o `<html>` aplica a folga de rolagem.

- [x] **Tema claro e escuro**
  Em claro e escuro, o cabeçalho usa só tokens (`--background` translúcido com desfoque, `--border`,
  `--muted-foreground`, `--accent`). O texto dos itens inativos passa de 4,5:1 sobre o fundo do cabeçalho e o anel de
  foco passa de 3:1. Nenhuma cor nova aparece.

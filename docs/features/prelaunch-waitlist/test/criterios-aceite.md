# Critérios de Aceite (Checklist)

Escopo: modo de pré-lançamento da landing (`apps/web`), as quatro rotas de `waitlist` na `apps/api`, a seção
"Lista de espera" no início do admin (`apps/app`), o template de e-mail de confirmação e as chaves novas de i18n.
O modo liga com `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"`, lido separadamente pela web e pela API.

Legenda do status ao lado de cada título: ✅ medido e aprovado no `/test`, ❌ medido e reprovado, 🔒 não
verificável neste ambiente. O meio de verificação de cada item está no `report.md`.

- [x] **Modo ligado troca os chamados de cadastro pelo formulário** ✅
  Com a variável `"true"` na web, o hero da home mostra o formulário "Entre na lista de espera" no lugar dos botões,
  o header mostra "Entrar na lista" apontando para `/<idioma>#waitlist`, o CTA final aponta para o mesmo destino e
  o `/pricing` mostra o formulário num cartão abaixo do título. Nenhum link visível leva a `/sign-up` em nenhuma das
  duas páginas. O link "Entrar" (login) continua no header, porque quem já tem conta precisa chegar ao painel.

- [x] **Modo desligado mantém a landing de antes** ✅
  Com a variável vazia, ausente ou diferente de `"true"`, a home não tem `#waitlist` nem link para `#waitlist`, e os
  links "Cadastrar" (header) e "Criar conta" (hero) levam a `/<idioma>/sign-up`. O `/pricing` mantém os links de
  plano. A página `/waitlist/leave` continua acessível, para quem recebeu o e-mail antes de a lista fechar.

- [x] **Inscrição válida grava e responde sucesso com foco** ✅
  E-mail válido com o consentimento marcado envia um `POST /waitlist` e recebe `200 { data: { joined: true } }`. O
  formulário dá lugar ao título "Your email is on the list" (en) ou "Tu correo está en la lista" (es), que recebe o foco, e o
  documento `waitlistEntry` guarda e-mail normalizado, idioma, origem (`home` ou `pricing`), versão do texto de
  consentimento e `createdAt`. O hash do token de saída é gravado; o token em si não.

- [x] **Consentimento ausente ou falso bloqueia o envio** ✅
  Sem marcar a caixa, o envio mostra "Check the box to get the notice." (en) no campo e não dispara requisição. Na API,
  `consent` ausente ou `false` responde `400 VALIDATION_FAILED`, então a validação não depende só do navegador.

- [x] **E-mail inválido ou só com espaços é recusado** ✅
  "   " e "no-es-correo" mostram "Introduce un correo válido." (es) sem requisição. Na API,
  e-mail inválido, só espaços, `source` fora de `home`/`pricing` e JSON malformado respondem `400 VALIDATION_FAILED`.

- [x] **Reinscrição não revela que o e-mail já existia** ✅
  Repetir o mesmo endereço, inclusive com caixa diferente e espaços nas pontas (`  QA-Waitlist@Example.com `),
  devolve a mesma resposta `200 { data: { joined: true } }` e a mesma tela de sucesso. O documento é um só por
  endereço (id pelo hash do e-mail normalizado), o total no admin não sobe e nenhum segundo e-mail de confirmação
  é disparado.

- [x] **Honeypot preenchido finge sucesso sem gravar** ✅
  Corpo com o campo `website` preenchido recebe o mesmo `200 { data: { joined: true } }`, sem documento novo e sem
  tentativa de envio de e-mail.

- [x] **E-mail que começa com `+` ou `-` é aceito e sai seguro no CSV** ✅
  `+qa-waitlist@example.com` é aceito pela API. Na exportação, a célula sai como `'+qa-waitlist@example.com`, para a
  planilha não interpretar o valor como fórmula.

- [x] **Modo ligado na web e desligado na API mostra `WAITLIST_UNAVAILABLE` traduzido** ✅
  A API responde `503 { error: { code: "WAITLIST_UNAVAILABLE" } }` sem gravar nada. O formulário mostra "A lista de
  espera não está aberta no momento.", "The waitlist is not open right now." e "La lista de espera no está abierta
  en este momento." nos três idiomas, num alerta inline (`role="alert"`) e num toast. Nenhum caminho responde 500.

- [x] **Saída pelo link com token válido apaga o registro** ✅
  `/<idioma>/waitlist/leave?token=<token>` mostra "Sair da lista de espera" e o botão "Sair da lista". O clique envia
  `POST /waitlist/leave`, a tela passa para "Você saiu da lista" com foco no título, e o documento some. O total no
  admin cai em um. Nada é apagado por `GET`: abrir o link sem clicar não altera o registro.

- [x] **Saída repetida e token desconhecido dão a mesma tela** ✅
  Abrir o mesmo link de novo e clicar outra vez mostra de novo "Saliste de la lista" (ou equivalente), com
  `200 { data: { left: true } }`. Token desconhecido recebe a mesma resposta, então a rota não confirma quais tokens
  existem. Token vazio ou com mais de 128 caracteres responde `400 VALIDATION_FAILED`, e `GET /waitlist/leave`
  responde 405.

- [x] **Token sai da barra de endereço; reload mostra "Link incompleto"** ✅
  Assim que a página de saída monta, o `?token=` é removido da URL. Recarregar antes de clicar mostra "Link
  incompleto" com a orientação de abrir de novo o link do e-mail. O fluxo correto depois de um reload é reabrir o
  link original, não recarregar a página.

- [x] **Page view de analytics na página de saída não leva o token** ✅
  Com consentimento de analytics aceito, o `page_view` do GA4 sai com `dl=http://localhost/pt-br/waitlist/leave`, sem
  a query, e o Vercel Analytics registra a view sem a query. O evento `generate_lead` do envio do formulário leva só
  `form=waitlist`, sem e-mail. Medido em `next dev`; o build de produção não foi medido.

- [x] **Saída funciona com o modo desligado** ✅
  Com a variável desligada na API e na web, `POST /waitlist/leave` continua respondendo `200 { data: { left: true } }`
  e a página de saída continua funcionando, para quem se inscreveu antes de a lista fechar poder sair.

- [x] **Duplo clique não duplica requisição** ✅
  Duplo clique em "Sair da lista" dispara um único `POST /waitlist/leave`. Duplo clique em "Exportar CSV" dispara um
  único `GET /waitlist/export`. Durante o envio do formulário o botão fica em loading e desabilitado.

- [x] **Seção do admin mostra total e últimos 7 dias** ✅
  O admin vê "Lista de espera" com "Inscritos" e "Últimos 7 dias", contados por `count()` no Firestore, incluindo o
  filtro `createdAt >=`, sem pedir índice composto. Os rótulos aparecem em pt-br, en e es, em claro, escuro e 390 px,
  sem rolagem horizontal.

- [x] **Exportação CSV no idioma da tela** ✅
  "Exportar CSV" baixa um arquivo com BOM UTF-8, linhas terminadas em CRLF, cabeçalho no idioma da tela
  ("E-mail,Idioma,Origem,Data de inscrição" em pt-br; "Correo electrónico,Idioma,Origen,Fecha de inscripción" em es)
  e as linhas da mais recente para a mais antiga. O arquivo não traz o hash do token nem o id do documento.

- [ ] **CSV abre legível no Excel e no Numbers** 🔒
  Acentos legíveis por causa do BOM e a célula `'+...` exibida como texto. O conteúdo em bytes foi conferido; a
  abertura no Excel ou no Numbers não foi feita neste ambiente.

- [x] **Modo desligado com inscritos mantém a seção e a exportação** ✅
  Com a API desligada e inscritos gravados, a seção continua visível com o aviso "A lista está fechada para novas
  inscrições. Quem já entrou continua aqui até sair ou até a lista ser apagada." e a exportação continua baixando o
  arquivo.

- [x] **Fork que nunca ligou o modo não vê a seção nem salto de layout** ✅
  Com a API desligada e nenhum inscrito, a seção não aparece. Com o prefetch do servidor, o CLS medido no início do
  admin foi 0,0002, sem esqueleto visível antes de a seção sumir.

- [x] **Rotas do admin exigem admin** ✅
  Sem token, `GET /waitlist/summary` e `GET /waitlist/export` respondem `401 AUTH_INVALID_TOKEN`. Com sessão de
  usuário comum, `403 ADMIN_FORBIDDEN`. Com admin, 200.

- [ ] **Admin personificando um usuário comum** 🔒
  A seção pertence ao painel admin e o prefetch fica fora do caminho de personificação. O comportamento da rota com
  personificação ativa não foi percorrido nesta rodada; a cobertura vem dos testes do guard `requireAdminApi`.

- [x] **Header no modo ligado, desktop e menu móvel** ✅
  No desktop, "Entrar na lista" leva de `/pricing` a `/pt-br#waitlist`, a página rola até o formulário e o Tab
  seguinte cai no campo de e-mail. No celular, o botão fica fixo na barra do header (fora do menu); com o menu aberto,
  o clique fecha o menu e rola até o formulário.

- [x] **Anel de foco do link da política dentro do rótulo** ✅
  Navegando por Tab, o link "Política de Privacidade" ganha `:focus-visible` com contorno de 1 px na cor do acento e
  deslocamento de 1 px, visível em claro e em escuro.

- [x] **Contraste dos textos novos** ✅
  O menor contraste medido nos textos do formulário, da página de saída e da seção do admin foi 5,76:1 no claro e
  7,32:1 no escuro, acima de 4,5:1.

- [ ] **Entrega real do e-mail de confirmação e clique no link da caixa de entrada** 🔒
  Exige Resend configurado. Sem ele, a API registra `[email] skipped template=waitlist-confirmation
  reason=not-configured locale=<idioma>`, sem e-mail nem token no log, e responde sucesso do mesmo jeito.

- [ ] **Rate limit de 20 por minuto em `/waitlist` e `/waitlist/leave`** 🔒
  Exige `ARCJET_KEY`. O roteamento das duas rotas para o orçamento estrito está coberto por teste unitário do proxy.

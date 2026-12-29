# Critérios de Aceite (Checklist)

Status: ✅ medido e correto · ❌ falhou · 🔒 não verificado. Entre colchetes, o meio usado.

- [x] **✅ Cadastro por senha com UTM grava a origem** [navegador + emulador]
  Chegar pela landing com `?utm_source=Newsletter&utm_medium=email&utm_campaign=Lancamento` e cadastrar por senha grava
  os três valores em minúsculas. O perfil não guarda domínio nesse caso.

- [x] **✅ Origem sobrevive à navegação interna da landing** [navegador]
  Passar por preços, trocar para inglês, abrir o login e seguir para o cadastro mantém a origem. O blog não foi
  percorrido, e o `redirect` de plano não foi exercitado no navegador (há teste unitário do link).

- [ ] **❌ Sem UTM, só o domínio é gravado** [navegador]
  Quem chega de outro site pelo endereço sem idioma (`https://produto/`) precisa ficar com o domínio de origem. Hoje o
  redirect para `/pt-br` apaga o referrer e o perfil fica sem origem. Com o link direto em `/pt-br` o domínio é gravado,
  sem caminho nem query.

- [ ] **🔒 Domínio próprio não conta como origem** [unit]
  Navegar da landing para o painel não pode gravar o endereço do próprio produto, em `split` ou `single`. Coberto por
  teste do helper; no navegador, a app e a landing ficaram ambas em `localhost`, e o `single` não subiu.

- [ ] **🔒 Login social no painel grava a origem da conta nova** [API + unit]
  Entrar com Google pela primeira vez cria o perfil com a origem. A rota gravou `ads` em um perfil único no emulador; o
  popup do emulador não fechou no navegador automatizado.

- [ ] **🔒 Login social na landing grava a origem da conta nova** [unit]
  A landing registra a conta nova na API antes de ir ao painel, e segue mesmo se a API falhar ou passar de 3 s. A chamada
  com a origem tem teste; o fluxo com popup não foi percorrido.

- [ ] **🔒 Login posterior não altera a origem** [rota]
  Conta antiga que entra por outro link mantém a origem do cadastro, e o login não faz escrita extra. Coberto por
  `signupOriginWrite.test.ts`, sem repro no navegador.

- [x] **✅ Lista de espera grava a origem sem perder a página** [navegador + emulador]
  A inscrição com `utm_source=Parceiro` gravou `parceiro` com `source: "home"`. Inscrever o mesmo e-mail com
  `utm_source=outro-canal` não criou outro registro nem trocou a origem.

- [x] **✅ Chegada direta ao painel com UTM** [navegador]
  A raiz sem sessão com `?utm_source=ads` levou a `/pt-br/sign-in` com o parâmetro na URL e no `redirect`. O cadastro por
  senha nesse caminho não foi concluído; o envio da origem pelo painel foi provado no caso de referrer.

- [x] **✅ Origem inválida nunca impede o cadastro** [API + unit]
  `signupOrigin: 5` respondeu 201. Um `source` de 140 caracteres foi cortado em 100.

- [x] **✅ Nada é gravado no navegador** [navegador]
  Antes e depois do fluxo, na landing: só o cookie `x-locale`, `localStorage` e `sessionStorage` vazios. O consentimento
  não foi recusado de forma explícita, porque o analytics está desligado neste ambiente.

- [x] **✅ Home do admin mostra a contagem por período** [navegador + unit]
  Abriu em 30 dias; 7 e 90 foram escolhidos pelo teclado. Linhas em ordem decrescente e "Sem origem identificada" por
  último. Todos os dados eram do dia, então a troca de período não mudou os números.

- [ ] **🔒 Mais de dez origens** [unit]
  Com 12 origens a tela mostra 10 e soma as demais em "Outras origens (2)". Coberto por teste; não produzido na tela.

- [ ] **🔒 Limite de leitura avisado** [unit]
  Acima de 2.000 registros a resposta traz `truncated: true` e a tela avisa. Coberto por teste com mock.

- [x] **✅ Estados da seção** [navegador + unit]
  Com a API derrubada apareceu "Um erro inesperado aconteceu" e "Tentar de novo", com o seletor no lugar. Vazio e
  carregando têm teste; não foram vistos na tela.

- [ ] **🔒 Coluna da lista de espera só quando faz sentido** [unit]
  Sem inscrição no período a tabela tem duas colunas (visto na tela); com inscrição aparece a terceira (só teste).

- [x] **✅ Origem exibida como texto** [navegador]
  `<img src=x onerror=alert(1)>` apareceu escrito, sem nenhum `img` na seção. O nome de 100 caracteres quebrou na célula,
  e em 390 px a página ficou com 390 px de largura e os números terminaram em 374 px.

- [x] **✅ Só o admin lê a contagem** [API]
  Sem sessão: 401 `AUTH_INVALID_TOKEN`. Comum: 403 `ADMIN_FORBIDDEN`. `days=15`, `0` e `abc`: 400 `VALIDATION_FAILED`.
  Sem `days`: 30. A leitura do admin personificando não foi exercitada.

- [x] **✅ Exportação traz a origem** [API]
  `GET /account/export` devolveu `"signupOrigin":{"source":"qa-del"}`.

- [x] **✅ Exclusão remove a origem** [API]
  Depois de `POST /account/deletion` (200), a linha `qa-del` saiu de 1 para 0 na contagem.

- [x] **✅ Texto de privacidade nos três idiomas** [navegador + unit]
  A frase sobre campanha ou domínio apareceu em pt-br, en e es. Paridade: 108 testes.

- [ ] **🔒 Páginas estáticas continuam estáticas** [build]
  No `next build`, home, blog, jurídico, contato e cadastro saem pré-renderizados. Não houve build da base para comparar
  tabela de rotas e peso de JavaScript, nem leitura do console no build de produção.

- [ ] **🔒 Tema, tela estreita e teclado** [navegador]
  Claro e escuro em 1440 px e 390 px legíveis, período trocado pelo teclado. Leitor de tela e contraste não foram medidos.

## Roteiro de teste manual

Preparo: emuladores, `pnpm dev` e o seed (contas em `docs/SETUP.md`).

| # | Entrada | Resultado esperado |
|---|---|---|
| 1 | Abrir `http://localhost:3001/?utm_source=Newsletter`, ir a preços, trocar o idioma | Os links de conta levam `utm_source=newsletter` |
| 2 | Cadastrar `qa-signup-manual@example.com` por senha | Onboarding no painel; perfil com `source: "newsletter"` |
| 3 | Em outro host, criar um link para a raiz da landing (sem `/pt-br`), clicar e cadastrar | Perfil com `referrer` igual ao domínio do host (**falha hoje**) |
| 4 | Mesmo passo com o link apontando para `/pt-br` | Perfil com `referrer` |
| 5 | Lista de espera ligada: abrir com `?utm_source=parceiro` e inscrever; repetir com outra UTM | Um registro, origem `parceiro` |
| 6 | Entrar como admin e abrir a home | Seção "Origem dos cadastros" com as origens dos passos anteriores |
| 7 | Trocar o período para 7 e 90 pelo teclado | Tabela atualiza, foco fica no seletor |
| 8 | Derrubar a API e trocar o período | Mensagem de erro com "Tentar de novo", seletor visível |
| 9 | Painel: `/sign-up?utm_source=ads` e "Continuar com Google" com conta nova | Perfil único com `source: "ads"` |
| 10 | Exportar os dados da conta do passo 2 e depois excluí-la | O arquivo traz `signupOrigin`; a contagem cai em 1 |
| 11 | Abrir a política de privacidade em pt-br, en e es | Frase sobre campanha ou domínio de origem |

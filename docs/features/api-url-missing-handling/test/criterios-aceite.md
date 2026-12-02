# Critérios de Aceite (Checklist)

Feature: `api-url-missing-handling`. "Sem a URL" quer dizer `NEXT_PUBLIC_API_URL` vazia (`""`) ou ausente no
ambiente da app ou da landing. As duas formas contam como ausência.

- [x] **A1. Login da app sem a URL não entra em laço com usuário Firebase em memória**
  Com um usuário do Firebase persistido no navegador e o cookie de sessão compartilhado ainda presente, abrir
  `/pt-br` leva a um único `307` para `/pt-br/sign-in`, e o formulário aparece. O `useSignedInRedirect`
  desloga o cliente do Firebase antes de gravar qualquer cookie e não navega. Nos 10 s seguintes não sai nenhum
  `GET /pt-br` novo. Um reload faz no máximo um `POST /api/auth/custom-token` (o provider adota a sessão do
  cookie uma vez por carga) e nenhuma navegação. A tela de cadastro da app (`/pt-br/sign-up`) segue a mesma
  regra: fica parada mostrando o formulário.

- [x] **A2. Login pelo formulário da app sem a URL termina com aviso e sem navegação**
  Enviar e-mail e senha válidos autentica no Firebase, mas o `POST /api/auth/session` da app responde `503`
  com corpo `{"error":{"code":"API_NOT_CONFIGURED"}}` e não grava cookie. O provider mostra o toast
  `session.notEstablished` no idioma da rota ("Não foi possível iniciar sua sessão. Tente entrar novamente.",
  "Your session could not be started. Try signing in again.", "No se pudo iniciar tu sesión. Intenta iniciar
  sesión de nuevo."), e a URL continua em `/<locale>/sign-in`. A recusa vem do servidor e vale também para um
  `POST` sem cabeçalho `Origin` (a guarda roda antes do `refuseForeignOrigin`, então uma origem estranha recebe
  `503` e não `403 AUTH_FORBIDDEN_ORIGIN`; nenhum cookie é gravado nos dois casos). O `DELETE` da mesma rota
  continua funcionando e limpa o cookie. A chave `apiErrors.API_NOT_CONFIGURED` existe nos três idiomas, mas
  hoje não aparece na tela porque o provider ignora o código da recusa.

- [x] **A3. Com a URL, login e redirecionamento de quem já está logado seguem como antes**
  Com `NEXT_PUBLIC_API_URL` preenchida, o login pelo formulário leva ao painel (`/pt-br`) e abrir
  `/pt-br/sign-in` já logado redireciona para `/pt-br`. A guarda nova não interfere quando a URL existe: o
  `POST /api/auth/session` delega ao `sessionPOST` normalmente. A suíte `pnpm e2e` cobre login comum, login de
  admin, senha errada e deep link.

- [x] **W1. Sem a URL, a landing não faz chamada de API para a própria origem**
  O `apiClient` da landing ganha o mesmo interceptor da app: toda chamada rejeita com `AxiosError`
  `ERR_API_URL_NOT_CONFIGURED`, sem sair para a rede, e o console recebe uma única vez a mensagem que nomeia
  `NEXT_PUBLIC_API_URL` e `apps/web/.env.local` (sem valor nem segredo). Com contato e cadastro indisponíveis,
  nenhum componente chega a chamar o `apiClient`: nas páginas da landing só aparece `POST /api/auth/custom-token`,
  que é rota `/api/auth/*` da própria landing. O catálogo de planos continua saindo cedo sem a URL, inclusive
  quando ela é string vazia.

- [x] **W2. Sem a URL, contato e cadastro por e-mail aparecem indisponíveis em todos os idiomas e temas**
  `/<locale>/contact` mostra "Canal de contato indisponível" (en "Contact channel unavailable", es "Canal de
  contacto no disponible") mesmo com `NEXT_PUBLIC_APP_SUPPORT_EMAIL` válido, sem campos nem botão de enviar.
  `/<locale>/sign-up` troca o formulário de e-mail e o divisor "ou continue com" pelo aviso "Cadastro por
  e-mail indisponível" (en "Email sign-up unavailable", es "Registro por correo no disponible") com a
  descrição do dicionário; o botão "Continuar com Google" e o link "Já tem uma conta? Entrar" continuam. Vale
  para claro e escuro, desktop e 390 px, sem rolagem horizontal. O título do card (`h1`) continua acima do aviso
  (`h2` menor), e o aviso fica separado do botão Google pelo mesmo ritmo vertical do card.

- [x] **W3. Com a URL, contato e cadastro da landing funcionam como antes**
  Com `NEXT_PUBLIC_API_URL` preenchida, `/pt-br/contact` mostra o formulário (nome, e-mail, mensagem e
  "Enviar mensagem") e `/pt-br/sign-up` mostra e-mail, senha, confirmação e botão de enviar. O envio do contato
  sai para a origem da API (`POST <API>/contact`), não para a landing. A resposta depende da configuração de
  e-mail da API (no emulador, `503 CONTACT_UNAVAILABLE`), comportamento anterior a esta mudança.

- [x] **B1. Build de produção passa com a variável vazia**
  `pnpm --filter app build` e `pnpm --filter web build` com `NEXT_PUBLIC_API_URL=""` terminam com sucesso: a
  validação do `env.ts` aceita a string vazia e as rotas de contato e cadastro (dinâmicas) não quebram no
  build. O bundle do cliente da landing contém o código `ERR_API_URL_NOT_CONFIGURED`, sinal de que a variável
  foi inlinada vazia e o interceptor entrou.

- [x] **Autorização e sessão**
  Sem a URL, a app não emite cookie de sessão que não tem como confirmar: a recusa mora no servidor (rota da
  app), e o hook só evita a ida à rede. Não existe painel acessível sem a API, então comum, admin e
  personificação ficam todos no formulário de login. Nenhum cookie novo é criado; o cookie compartilhado antigo
  permanece até o `DELETE` (decisão do provider, que não o limpa no logout local).

- [x] **Repetição e corrida**
  Submeter o login de novo sem a URL repete o mesmo `503` e o mesmo toast, sem navegação (três envios seguidos
  na mesma sessão do navegador, um por idioma, deram o mesmo resultado). O hook só age
  quando não há mutação em andamento (`queryClient.isMutating() > 0`), então não disputa com o login iniciado
  pelo formulário.

# Critérios de Aceite (Checklist)

Feature: login com GitHub e Microsoft, ligados por configuração. Status medido no `/test` de 2026-11-28:
✅ medido e passou, ❌ medido e falhou, 🔒 não verificável neste ambiente (motivo no texto).

- [x] **1. Modo degradado com as variáveis vazias** ✅
  Com `GITHUB_SIGN_IN_ENABLED=""` e `MICROSOFT_SIGN_IN_ENABLED=""` na API, a app sobe, `GET /auth/sign-in/provider`
  responde `200 {"data":{"providers":["google.com"]}}` e as telas de login e de cadastro mostram só
  "Continuar com Google", como antes da feature. String vazia conta como desligado, e não como erro de configuração.
  Medido com `curl` no servidor real e no navegador (`/pt-br/sign-in` e `/pt-br/sign-up`).

- [x] **2. Botões de GitHub e Microsoft aparecem quando ligados** ✅
  Com as duas variáveis em `"true"`, o `GET` responde `["google.com","github.com","microsoft.com"]` e login e
  cadastro mostram três botões na ordem Google, GitHub, Microsoft, com rótulo traduzido: "Continuar com GitHub"
  (pt-br), "Continue with GitHub" (en), "Continuar con GitHub" (es). Enquanto a disponibilidade carrega ou se ela
  falhar, só o Google aparece. O clique dos botões na tela de cadastro tem cobertura de unidade; o fluxo de conta
  nova pelo popup foi percorrido na tela de login.

- [x] **3. O claim real do emulador é aceito pela rota** ✅
  O popup federado do GitHub e o da Microsoft, concluídos no emulador do Firebase Auth, produzem um ID token com
  `firebase.sign_in_provider` igual a `github.com` e `microsoft.com`, e `POST /auth/sign-in/provider` responde 200
  com `{ user }` sem o token no corpo. A conta nova cai no onboarding. Medido de duas formas: token emitido pelo
  `signInWithIdp` do emulador e enviado por `curl`, e o popup dirigido no navegador, com o cookie de sessão
  decodificado depois.

- [x] **4. Google continua igual por fora** ✅
  O login com Google passa a chamar `POST /auth/sign-in/provider` (200) e nenhuma chamada a `/auth/sign-in/google`
  aparece no log da API (0 ocorrências). O destino é o mesmo (onboarding para conta nova). O Google fica ligado
  mesmo com as variáveis vazias. O toast de sucesso não foi capturado, porque a navegação por carga completa o
  some antes da leitura.

- [x] **5. Provedor desligado depois do popup concluído** ✅
  Se o provedor estiver desligado na API e o popup tiver terminado (tela com botão em cache, API reiniciada sem a
  variável), a rota responde `404 AUTH_SIGN_IN_PROVIDER_DISABLED`, o toast mostra "Entrar por este provedor não
  está disponível." seguido do código de rastreio, nenhum cookie de sessão é gravado e o Firebase client fica
  deslogado (armazenamento local do Firebase vazio). O formulário volta a ficar utilizável. O texto existe em en
  ("Sign-in with this provider is not available.") e es ("Entrar con este proveedor no está disponible.").

- [x] **6. Token recusado responde 400, nunca 500** ✅
  `{"idToken":"x"}` responde `400 AUTH_INVALID_TOKEN`; corpo sem `idToken` responde `400 VALIDATION_FAILED`; um
  ID token real de conta de senha (`sign_in_provider = password`) responde `400 AUTH_INVALID_TOKEN`. Um
  `providerId` no corpo é ignorado (vale o claim assinado). Token com `auth_time` velho, no futuro ou ausente, e
  conta desativada ou revogada estão cobertos por teste de rota e do pacote `auth`.

- [x] **7. A variável controla as telas e esta rota, não o acesso** ✅
  Com o GitHub desligado na API e ligado no emulador, um ID token do GitHub enviado direto a `POST /api/auth/session`
  da app abre sessão (200, cookie gravado) e `GET /auth/me` responde 200 criando o perfil. É o comportamento que a
  documentação corrigida na revisão descreve; para barrar de fato, o fork desliga o provedor no console do Firebase.

- [ ] **8. E-mail já usado por outro método** 🔒
  Esperado no Firebase real: popup do GitHub com e-mail de conta de senha gera
  `auth/account-exists-with-different-credential`, toast "Este e-mail já tem uma conta com outro método de login..."
  (traduzido nos três idiomas) e nenhuma conta nova. O emulador não reproduz pelo popup: o widget sempre declara o
  e-mail verificado, e o emulador então vincula o GitHub à conta de senha verificada, ou substitui o método de senha
  quando o e-mail da conta não estava verificado. Pela API REST do emulador, com `email_verified: false`, a
  resposta é `needConfirmation: true`, que é o que o SDK converte nesse erro. Nenhuma conta duplicada foi criada em
  nenhum caso. O toast em si ficou sem medição.

- [x] **9. Duplo clique abre um popup só** ✅
  Duplo clique em "Continuar com GitHub" abriu uma única janela do emulador. Durante o popup os três botões
  ficam desabilitados e só o botão clicado mostra o spinner (`aria-busy="true"`).

- [x] **10. Popup fechado pelo usuário** ✅
  Fechar a janela do provedor sem concluir mostra o toast "Login cancelado." e devolve os três botões ao estado
  habilitado, sem sessão criada.

- [x] **11. Vincular e desvincular na aba Segurança** ✅
  Numa conta só GitHub, as linhas Google e Microsoft aparecem como "Não vinculado" com "Vincular conta {provedor}".
  Vincular a Microsoft abre o popup e a linha passa a "Vinculado" com o e-mail. "Desvincular Microsoft" pede
  confirmação ("Desvincular Microsoft?") e, confirmada, mostra o toast "Método de login removido." e a linha volta
  a "Não vinculado".

- [x] **12. Último método de login não pode ser removido** ✅
  Com um só método vinculado, a linha mostra "É o único método de login da conta e não pode ser removido." e o
  botão "Desvincular" fica desabilitado. Vale para GitHub, Microsoft e senha.

- [x] **13. Provedor vinculado mas desligado continua gerenciável** ✅
  Com o GitHub desligado na API, uma conta com senha e GitHub ainda vê a linha do GitHub como "Vinculado" e
  consegue desvinculá-la (toast "Método de login removido."; no emulador a conta fica só com `password`). A linha
  da Microsoft, não vinculada e desligada, some da lista.

- [x] **14. Definir senha numa conta sem senha usando o provedor vinculado** ✅
  Conta só GitHub: o texto diz "Esta conta entra só com GitHub..." e o botão "Confirmar com GitHub e definir senha"
  abre o popup do GitHub; `POST /account/password/set` responde 200, a conta passa a ter `github.com` e `password`
  e todas as sessões são encerradas (volta ao login). Conta só Microsoft mostra o texto equivalente em en ("This
  account signs in only with Microsoft...", "Confirm with Microsoft and set password") e es ("Esta cuenta entra
  solo con Microsoft...", "Confirmar con Microsoft y definir contraseña"). Token de provedor não vinculado é
  recusado (teste de rota).

- [x] **15. Rate limit estrito só no POST** ✅
  `POST /auth/sign-in/provider` entra no orçamento estrito de login e o `GET` de disponibilidade fica fora dele.
  Coberto por `corsOrigin.test.ts`; não exercitado no navegador.

- [x] **16. Visual: tema, tamanho e idioma** ✅
  Em 375 px os três botões ficam empilhados, com 295 x 44 px cada, sem quebra de rótulo e sem rolagem horizontal
  (largura do documento 375). No escuro, os ícones do GitHub e da Microsoft usam a cor do texto (claro sobre fundo
  escuro) e o do Google mantém as cores da marca. O foco por Tab mostra anel de 3 px na cor primária. Transição sem
  `transition-all`. Medido em pt-br, en e es.

- [ ] **17. CSP com os popups dos provedores reais** 🔒
  No emulador, nenhuma violação de CSP apareceu no console durante os popups. A janela do provedor real
  (github.com, login.microsoftonline.com) abre no domínio de auth do Firebase e não está sujeita ao CSP da app, mas
  isso só se confirma com app OAuth real e deploy.

- [ ] **18. Login com os apps OAuth reais e `emailVerified` de cada provedor** 🔒
  Pré-requisito de infra: app OAuth do GitHub e registro no Entra ID, provedores ligados no console. No emulador a
  conta criada pelo GitHub veio com `emailVerified = true`, o que não diz nada sobre o provedor real.

- [ ] **19. Suíte `api#test` estável** 🔒
  A falha intermitente relatada no `/develop` não se reproduziu: três rodadas de
  `pnpm turbo run test --filter=api --force` passaram (142 arquivos, 2093 testes cada), duas delas com app, API e
  emulador compilando em paralelo. Sem saída de falha, não dá para dizer se era `Timeout starting forks runner`.

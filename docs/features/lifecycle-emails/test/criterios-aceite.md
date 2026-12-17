# Critérios de Aceite (Checklist)

Marcado `[x]` o que o `/test` mediu e passou. Marcado `[ ]` o que ficou sem medição; o motivo está em
`report.md`, na tabela de status por critério. Estado depois da rodada 2.

- [x] **Boas-vindas único, no idioma da pessoa, depois de confirmar o e-mail**
  Confirmar uma conta nova, por código ou por link, entrega um e-mail `welcome`. Confirmar de novo, com
  duplo clique, reenvio do formulário ou um segundo `POST` com outro ID token, responde
  `{ confirmed: true }` e não entrega outro. O e-mail sai no idioma em que a pessoa se cadastrou, porque é a
  primeira mensagem que ela recebe depois do código de confirmação, que já sai nesse idioma. O idioma do
  cadastro fica em `lifecycleEmails.locale`, e não em `preferences.locale`, para que o login seguinte não
  leve a pessoa de volta ao idioma da tela de cadastro. A ordem de escolha é `preferences.locale`, depois
  `lifecycleEmails.locale`, depois pt-br.

- [x] **Conta criada pelo admin não recebe boas-vindas**
  Perfil criado por `POST /users` não carrega o marcador `lifecycleEmails.welcome = "pending"`, então a
  confirmação dessa conta não abre transação nem envia nada. Perfil anterior à feature, sem o marcador,
  segue a mesma regra. Perfil `admin` também fica de fora.

- [x] **Conta social nova recebe um boas-vindas no primeiro login, e só nele**
  O primeiro `POST /auth/sign-in/provider` de uma conta Google nova agenda o envio por `after()`. Os logins
  seguintes não agendam nada, porque o marcador já está em `"sent"`. O e-mail sai no idioma da tela de login
  (`locale` no corpo; valor fora dos três idiomas responde `400 VALIDATION_FAILED`). Se o provedor falhar, a
  marca volta para `"pending"` e o próximo login tenta de novo, sem afetar a resposta do login.

- [x] **Sem Resend configurada, o login e a confirmação respondem como antes**
  Sem `RESEND_TOKEN`/`RESEND_FROM`, o login social responde 200 e nenhuma chamada ao provedor acontece. A
  falha do envio nunca vira erro na rota de auth: o `after()` roda depois da resposta e engole a exceção,
  registrando só `[email] welcome-failed`.

- [x] **Cron: ordem das recusas e nunca 500**
  `GET /cron/reengagement` responde `503 CRON_NOT_CONFIGURED` sem `CRON_SECRET` no servidor, com ou sem
  cabeçalho. Com o segredo configurado, cabeçalho ausente, sem o prefixo `Bearer`, com segredo mais curto,
  muito mais longo ou com caractere multibyte responde `401 CRON_UNAUTHORIZED`. Só depois vem
  `503 REENGAGEMENT_UNAVAILABLE` (job desligado ou sem as duas URLs) e `503 EMAIL_NOT_CONFIGURED` (sem
  Resend). `POST` responde 405. Nenhum desses casos responde 500.

- [x] **Cron: um lembrete por período de inatividade**
  Com o job ligado, um perfil `common`, confirmado e ativo, com `lastAccessAt` entre 31 e 37 dias atrás,
  recebe um e-mail na primeira execução, e `lifecycleEmails.reengagementSentAt` passa a valer o instante do
  envio sem mexer em `updatedAt`. A segunda execução não envia nada. Se a pessoa voltar e sumir de novo,
  ou seja, se `lastAccessAt` ficar depois do último envio, ela volta a ser elegível.

- [x] **Cron: quem fica de fora**
  Conta não confirmada, conta desabilitada, perfil `admin`, preferência `reengagementEmails = false`,
  perfil excluído e perfil inativo há mais de 37 dias não recebem nada. Os quatro primeiros contam em
  `skipped`; os dois últimos nem aparecem na consulta.

- [x] **Cron: teto de 50 tentativas, contando falhas**
  Com o provedor recusando todos os envios e mais de 50 candidatos, a execução para em `failed: 50` e
  `sent: 0`, com exatamente 50 chamadas ao provedor. Os 50 perfis voltam ao valor anterior de
  `reengagementSentAt`, os candidatos que sobraram ficam intocados para o dia seguinte, e nenhum documento
  de `emailUnsubscribeToken` fica para trás: o token de cada envio que falhou é apagado.

- [x] **Todo e-mail de retorno leva o caminho de volta e o descadastro**
  O e-mail tem botão para `NEXT_PUBLIC_APP_URL/<idioma>` e link para
  `NEXT_PUBLIC_WEB_URL/<idioma>/email-preferences/unsubscribe?token=…`, no idioma das preferências do
  perfil (ou, sem ele, no idioma do cadastro), nos três idiomas.

- [x] **Descadastro por link, sem login**
  `POST /email-preferences/unsubscribe` com um token válido desliga `preferences.reengagementEmails` e
  mantém `theme` e `locale`. Clicar de novo, ou usar o link de um e-mail anterior, responde 200. Token
  desconhecido responde `404 EMAIL_UNSUBSCRIBE_LINK_INVALID`. Corpo vazio, campo a mais, token acima de
  128 caracteres ou JSON quebrado responde `400 VALIDATION_FAILED`. `GET` responde 405, então um scanner
  de link não desliga nada.

- [x] **Página de descadastro na `web`**
  Sem token, a página mostra "Link incompleto" sem botão. Com token, o token sai da barra de endereço
  assim que a página hidrata, e o botão "Parar de receber" faz o pedido. Sucesso mostra "Pronto, lembretes
  desligados" com foco no título. Token desconhecido mostra "Este link não vale mais", apontando para as
  preferências da conta. A página tem `noindex` e é servida com `Referrer-Policy: no-referrer`. Funciona
  em light, dark e 375 px, nos três idiomas.

- [ ] **Token fora do analytics**
  Com consentimento dado e GA configurado, o `page_view` não pode carregar o token na `page_location`. O
  token sai da barra por `history.replaceState` depois da hidratação.

- [x] **Aba de preferências mostra o estado gravado pelo link e permite religar**
  Com o job disponível na API, o switch "E-mails de retorno" aparece com o valor gravado. Ligar e salvar
  persiste; recarregar mostra o mesmo valor. Com o job desligado, o switch some e o resto da aba fica
  como antes.

- [x] **Admin personificando vê a aba em modo somente leitura**
  Sob personificação, a aba mostra o switch com o valor da pessoa personificada, e o botão "Salvar
  preferências" fica desabilitado, com o aviso "Modo somente leitura".

- [ ] **Exclusão da conta apaga os tokens de descadastro**
  Excluir a conta remove todos os documentos `emailUnsubscribeToken` com aquele `userId`, antes do
  perfil. Um link antigo dessa conta passa a responder 404.

- [ ] **Entrega real e disparo agendado**
  O e-mail chega a uma caixa de entrada real a partir de um domínio verificado na Resend, e a Vercel
  chama a rota todo dia com o cabeçalho do segredo.

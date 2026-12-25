# Critérios de Aceite (Checklist)

- [ ] **Inscrição na lista registra o trabalho junto da entrada**
  Um endereço novo cria a entrada e um trabalho `waitlistConfirmation` no mesmo lote. Se o lote falha, nenhum dos
  dois existe. O trabalho guarda só o id da entrada, sem e-mail e sem token.

- [ ] **A resposta da inscrição não revela se o endereço já existia**
  Endereço novo, repetido e robô recebem `200 {"data":{"joined":true}}`. O endereço repetido não cria trabalho nem
  envia e-mail. Corpo inválido responde `400 VALIDATION_FAILED`.

- [ ] **A primeira tentativa acontece logo após a resposta**
  Com o provedor aceitando, o trabalho termina `done` com `attempts: 1`, sem o cron. A rota responde antes de o
  provedor responder.

- [ ] **Falha do provedor deixa o trabalho pendente**
  O trabalho fica `pending` com `PROVIDER_ERROR` e `dueAt` cerca de 5 minutos à frente. As esperas seguintes são de
  30 minutos, 2 horas e 12 horas. Quando o provedor volta, a execução seguinte do cron envia.

- [ ] **Depois de 5 tentativas o trabalho fica falho**
  A quinta falha grava `failed`, `failedAt` e `expiresAt` 30 dias à frente, e o cron deixa de selecionar o
  documento. Uma falha definitiva, como `EMAIL_NOT_CONFIGURED` ou `INVALID_RECIPIENT`, chega a `failed` na primeira.

- [ ] **Duas execuções simultâneas geram um envio**
  Duas chamadas ao cron disputam o mesmo trabalho vencido e só uma envia. A outra conta `skipped` e não aumenta
  `attempts`.

- [ ] **Processo que morre não prende o trabalho**
  Um trabalho `running` com reserva vencida volta a executar, e a tentativa perdida conta. Se ela era a quinta, o
  trabalho vira `failed` com `LEASE_EXPIRED` sem executar.

- [ ] **Processo atrasado não sobrescreve o resultado**
  Quem perdeu a reserva e termina depois não altera status, tentativas nem código de erro. Se o documento foi apagado
  durante a execução, ele não volta a existir.

- [ ] **Boas-vindas sai uma vez**
  Confirmação por link, confirmação por código e primeiro login social usam um trabalho por conta. Repetir a
  confirmação ou o login não envia de novo. Conta criada pelo admin continua sem receber.

- [ ] **Falha ao registrar não derruba confirmação nem login**
  Se a gravação do trabalho falha, a rota responde o sucesso de sempre, registra `welcome-enqueue-failed` e tenta o
  envio uma vez, sem registro.

- [ ] **Conta não confirmada recebe depois de confirmar**
  Um login social com e-mail não confirmado conclui o trabalho sem enviar, e o perfil segue `pending`. O login depois
  da confirmação rearma o mesmo documento e o e-mail sai.

- [ ] **Link de saída da lista funciona**
  O link de uma tentativa dada como falha remove a pessoa. Links antigos, gravados em `tokenHash`, também. A saída
  apaga a entrada e os trabalhos dela. Token desconhecido recebe a mesma resposta `200`.

- [ ] **Cron exige o segredo**
  Sem `CRON_SECRET`, `503 CRON_NOT_CONFIGURED`. Com cabeçalho ausente ou errado, `401 CRON_UNAUTHORIZED`. Com o
  certo, `200` e só contagens, mesmo sem nada vencido.

- [ ] **Trabalhos vencidos são apagados**
  O cron apaga concluídos com mais de 7 dias e falhos com mais de 30, em lotes de 100, até esvaziar ou passar de 40
  segundos. Ativos e falhos recentes ficam. Um documento que volta à fila durante a limpeza sobrevive, e um erro na
  limpeza não derruba a resposta do cron.

- [ ] **O admin vê os falhos**
  A tela mostra tipo, horário, erro com código e tentativas, do mais novo para o mais antigo, com "Carregar mais"
  acima de 20. Lista vazia mostra a frase de vazio. Código ou tipo desconhecido não quebra a tela.

- [ ] **O admin tenta de novo**
  O botão devolve o trabalho à fila, a linha sai da lista e um evento `job.retry`, de nível sensível e sem a pessoa
  afetada, aparece na auditoria. O toast confirma a ação.

- [ ] **Clique duplo e duas abas não duplicam**
  O segundo pedido recebe `409 JOB_NOT_RETRYABLE` com texto traduzido, e a lista recarrega. Há um evento de
  auditoria por repetição aceita. Trabalho apagado ou id inválido responde `404 JOB_NOT_FOUND`.

- [ ] **Quem não é admin não acessa**
  Sem credencial, `401 AUTH_INVALID_TOKEN`. Usuário comum recebe `403 ADMIN_FORBIDDEN` nas duas rotas e é
  redirecionado da tela. Durante a impersonação, o `POST` responde `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`, nada
  muda e a tela redireciona.

- [ ] **Excluir a conta apaga os trabalhos dela**
  A exclusão pelo titular remove o perfil, a conta de autenticação e todos os documentos `job` com o `uid`.

- [ ] **Sem Resend tudo segue como antes**
  Inscrição, confirmação e login funcionam e nenhum trabalho é criado. Sem `NEXT_PUBLIC_WEB_URL`, a lista de espera
  também não cria trabalho.

- [ ] **Textos nos três idiomas**
  Tela, menu, título da aba, toasts, os dois `apiErrors` e a ação nova na auditoria existem em pt-br, en e es.
  Nenhuma chave crua aparece.

- [ ] **Tema, celular, teclado e estados**
  A tela funciona em claro e escuro e em 375 px, sem rolagem horizontal da página. Em 375 px o botão fica fora da
  área visível e a rolagem da tabela o alcança. O foco é visível pelo Tab, e há estados de carregando, vazio e erro.

- [ ] **Envio real e disparo pela Vercel**
  Depois do deploy com `CRON_SECRET`, um e-mail sai pela Resend e o cron aparece no painel da Vercel. Só dá para
  verificar em um ambiente publicado.

- [ ] **Índice publicado**
  Com o índice `job (status ASC, createdAt DESC)` publicado, a lista abre em produção. Sem ele, a rota responde
  `503 PAGINATION_INDEX_MISSING`. O emulador não exige índice composto.

# Roteiro de teste manual

Pré-condição: emuladores de Auth, Firestore e Storage, `api` e `app` de pé, seed aplicado
(`node apps/api/scripts/seed-emulator.mjs`), `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED=true`, `CRON_SECRET` definido.
Para simular o provedor sem mandar e-mail, aponte `RESEND_BASE_URL` para um servidor local que responda 500 ou 200.

| # | Entrada | Resultado esperado |
|---|---------|--------------------|
| 1 | Com o provedor em 500, `POST /waitlist` com `{"email":"qa-jobs@example.com","source":"home","consent":true}` | `200 joined`. Documento em `job` com `pending`, `attempts: 1`, `PROVIDER_ERROR`, `dueAt` em 5 min |
| 2 | Repetir o mesmo `POST` | Mesma resposta, nenhum trabalho novo, nenhum envio |
| 3 | `GET /cron/jobs` sem cabeçalho e com segredo errado | `401 CRON_UNAUTHORIZED` |
| 4 | Gravar `dueAt` no passado e chamar o cron com `Authorization: Bearer <CRON_SECRET>`, quatro vezes | Esperas de 30, 120 e 720 min; na quinta tentativa, `failed` e `expiresAt` em 30 dias |
| 5 | Entrar como admin e abrir `/pt-br/admin/jobs` | Uma linha "Confirmação da lista de espera", erro traduzido, `PROVIDER_ERROR`, 5 tentativas |
| 6 | Abrir a mesma tela em uma segunda aba. Voltar o provedor para 200 e clicar "Tentar de novo" na primeira | Toast "A tarefa voltou para a fila...", linha some, e-mail sai |
| 7 | Clicar "Tentar de novo" na linha velha da segunda aba | Toast "Esta tarefa já voltou para a fila.", lista recarrega |
| 8 | Abrir `/pt-br/admin/audit` | Um evento "Tarefa em segundo plano repetida", nível Sensível |
| 9 | Com a lista vazia, trocar o idioma para en e es | Frase de vazio em cada idioma |
| 10 | Parar a `api` e clicar "Atualizar" | Estado de erro com "Tentar de novo" |
| 11 | Entrar como usuário comum e abrir `/pt-br/admin/jobs` | Redireciona para a home do painel |
| 12 | Como admin, escolher "Painel do usuário" e abrir `/pt-br/admin/jobs` | Redireciona |

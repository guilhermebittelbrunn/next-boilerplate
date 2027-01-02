# Critérios de Aceite (Checklist)

Situação medida em 2026-12-30, com emuladores do Firebase, API e app locais e um servidor local no lugar do Resend.
✅ passou, ❌ falhou, 🔒 não verificado. Total: 20 ✅, 0 ❌, 1 🔒.

- [x] ✅ **Devolução permanente marca o endereço**
  Um `email.bounced` assinado, com `bounce.type` `Permanent`, responde `200 {"ok":true}` e cria um documento em
  `emailDeliveryIssue` com motivo `bounced`. O documento não contém o endereço em nenhum campo nem no id.

- [x] ✅ **Defeito temporário não marca**
  Um `email.bounced` com tipo `Transient`, `Undetermined` ou sem o bloco `bounce` responde 200 e não grava nada.

- [x] ✅ **Supressão e reclamação marcam**
  `email.suppressed` grava o motivo `suppressed` e `email.complained` grava `complained`. Os dois fazem o aviso aparecer no
  painel.

- [x] ✅ **Assinatura errada é recusada**
  Corpo alterado, cabeçalho ausente, segredo diferente ou horário com mais de 5 minutos respondem
  `400 VALIDATION_FAILED`. Nenhum documento muda, e o log não traz endereço. Corpo acima de 256 KiB responde 413.

- [x] ✅ **Evento repetido deixa um registro só**
  O mesmo evento enviado duas vezes responde 200 nas duas. O documento não é regravado, com o id da mensagem uma única vez
  em `failedMessageIds` e o mesmo `expiresAt`.

- [x] ✅ **Evento fora de ordem não desfaz o mais novo**
  Um `email.delivered` com data anterior à da marca não a tira. Com data posterior, tira, e o aviso some na próxima leitura
  da conta.

- [x] ✅ **Falha ao gravar pede nova tentativa**
  Com o Firestore fora, a rota responde `500 EMAIL_WEBHOOK_HANDLER_FAILED` e registra o alerta. Evento assinado com formato
  inesperado responde 200 com alerta, porque repetir não corrige o formato.

- [x] ✅ **Aviso no painel com caminho para trocar o e-mail**
  A pessoa com e-mail marcado vê o aviso nas telas do painel comum, nos dois layouts, com o endereço e um link para o
  perfil. O aviso não bloqueia nada, não tem botão de fechar, e com formulário alterado o link pede a confirmação de saída.

- [x] ✅ **Conta sem senha**
  A conta que só tem provedor Google mostra o link "Ver e-mail da conta". A tela de perfil explica que é preciso definir
  uma senha para trocar o e-mail.

- [x] ✅ **Trocar o e-mail tira o aviso**
  Depois que o link enviado ao novo endereço é aberto e a pessoa entra de novo, o aviso não aparece. Pedir a troca sem
  abrir o link não muda nada.

- [x] ✅ **Salvar o perfil não esconde o aviso**
  O aviso continua na tela depois de salvar o nome.

- [x] ✅ **Impersonação**
  O admin que vê a conta de outra pessoa vê o aviso dela. O botão de trocar o e-mail continua desabilitado e a API continua
  recusando a troca.

- [x] ✅ **Convite não entregue**
  Quando a mensagem daquele convite falha, a lista mostra "Não entregue" abaixo do endereço. O reenvio tira o selo, que volta
  se a nova mensagem também falhar.

- [x] ✅ **O dono não descobre nada de fora**
  Falha de outra mensagem ao mesmo endereço, ou reclamação sobre o convite, não muda a lista. A resposta traz só
  `deliveryFailed`, sem motivo nem data.

- [x] ✅ **Lista de usuários do admin**
  A conta marcada mostra o selo com o motivo na coluna de e-mail. Contas sem marca não mostram nada, a busca por e-mail
  continua funcionando e a lista faz uma leitura em lote.

- [x] ✅ **Lembrete a inativos pula**
  A conta marcada soma em `skipped`, não recebe e-mail e não tem a data do último lembrete alterada. Se a leitura da
  situação falhar, o lembrete segue como antes.

- [x] ✅ **Sem o segredo, o produto funciona como antes**
  Sem `RESEND_WEBHOOK_SECRET`, a rota responde `503 EMAIL_NOT_CONFIGURED` e nenhuma tela mostra marca, mesmo com marcas já
  gravadas.

- [x] ✅ **Exclusão e exportação**
  Excluir a conta, confirmada ou não, apaga o documento do e-mail dela. A exportação traz motivo e data quando há marca.

- [x] ✅ **Prazo**
  O documento grava `expiresAt` 365 dias depois da gravação, há política de TTL em `firestore.indexes.json` e a ROPA traz a
  mesma linha. Documento vencido e ainda não apagado conta como ausente.

- [x] ✅ **Três idiomas, dois temas, celular**
  Aviso e selos aparecem em pt-br, en e es, em claro e escuro, sem corte do título e sem rolagem horizontal da página a
  390 px, inclusive com um endereço longo. As tabelas rolam dentro da própria caixa, como antes.

- [ ] 🔒 **Comportamento contra o Resend e a infraestrutura publicada**
  Uma devolução real marca a conta, a troca de e-mail funciona com o endereço atual suprimido no Resend e a TTL apaga o
  documento vencido. Depende do endpoint cadastrado, do segredo na Vercel e dos índices publicados.

# Roteiro de teste manual

## Preparação

1. Suba os emuladores (`pnpm emulators`, JDK 21) e rode `pnpm seed`.
2. Na `api`, defina `RESEND_TOKEN="re_local"`, `RESEND_FROM="hi@example.com"`, um `RESEND_WEBHOOK_SECRET` gerado na hora
   (`whsec_` seguido de 32 bytes em base64) e `RESEND_BASE_URL` apontando para um servidor local que responda
   `{"id":"msg-1"}`, trocando o id a cada chamada. No `app`, defina as mesmas duas primeiras variáveis. Ligue
   `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"` nos dois.
3. Envie eventos assinados com o script da seção 8 de `analyze/plan.md`. As contas são as do seed.

## Passos

| # | Ação | Resultado esperado |
|---|---|---|
| 1 | Enviar `email.bounced` permanente para `user@example.com` e entrar com essa conta | Faixa "Nossos e-mails não chegam até você", com o endereço e o link "Trocar e-mail" |
| 2 | Enviar o mesmo evento de novo | 200, documento sem mudança |
| 3 | Enviar o evento com assinatura errada, sem cabeçalhos e com horário de 10 minutos atrás | 400 `VALIDATION_FAILED` nos três |
| 4 | Enviar `email.delivered` com data de agora e recarregar | A faixa some |
| 5 | Marcar de novo, alterar o nome no perfil sem salvar e clicar em "Trocar e-mail" na faixa | Diálogo "Sair sem salvar?" |
| 6 | Salvar o perfil | A faixa continua |
| 7 | Em `/organization`, convidar `convidado@example.com` e enviar `email.bounced` com o `email_id` devolvido pelo servidor local | Selo "Não entregue" no convite |
| 8 | Depois de 60 s, reenviar o convite | O selo some; volta com um evento sobre o id novo |
| 9 | Como `admin@example.com`, abrir `/admin/users` | Selo "E-mail devolvido", "Envio suspenso" ou "Marcou como spam" conforme o evento |
| 10 | No admin, usar "Ver conta" na conta marcada | A faixa mostra o endereço dela; "Trocar e-mail" no perfil fica desabilitado |
| 11 | Pedir a troca de e-mail e abrir o link recebido pelo servidor local; entrar com o novo endereço | Sem faixa |
| 12 | Reiniciar a `api` sem `RESEND_WEBHOOK_SECRET` | Webhook responde 503 e nenhuma tela mostra marca |
| 13 | Repetir os passos 1, 7 e 9 em en e es, em claro e escuro, a 390 px | Mesmos textos traduzidos, sem corte e sem rolagem horizontal da página |

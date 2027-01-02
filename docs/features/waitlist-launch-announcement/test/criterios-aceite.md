# Critérios de Aceite (Checklist)

Status: ✅ verificado, ❌ falhou, 🔒 não dá para verificar sem infraestrutura externa. As evidências estão no
[`report.md`](report.md).

- [x] ✅ **Pré-visualização igual ao e-mail enviado**
  O diálogo mostra assunto e corpo no idioma escolhido, com a marca do fork. Nos três idiomas, o HTML do pedido ao
  provedor foi idêntico ao da pré-visualização, exceto o token do link de saída. Com um idioma publicado, o seletor não
  aparece. Idioma inválido responde `400 VALIDATION_FAILED`. Clicar num link da pré-visualização não sai da tela.
  Meio: API, navegador e teste de componente.

- [x] ✅ **Teste só para quem pediu**
  "Enviar teste para mim" manda um e-mail ao endereço da conta do admin, no idioma escolhido, e mostra um toast. Um
  endereço enviado no corpo é ignorado. O link de saída do teste responde sucesso e não apaga ninguém, nem o próprio
  admin inscrito. Recusa do provedor responde `503 EMAIL_SEND_FAILED`. Meio: API, navegador e teste de rota.

- [x] ✅ **Cada inscrito recebe uma vez, no próprio idioma**
  Com 60 inscritos em pt-br, en e es, saíram 60 pedidos para 60 endereços, 20 em cada idioma, com os dois links no mesmo
  idioma. Uma inscrição com idioma inválido (`fr`) saiu em pt-br, o padrão. Meio: API e emulador.

- [x] ✅ **Confirmar duas vezes não envia duas vezes**
  Três cliques no botão de confirmar geraram um `POST`. Dois pedidos simultâneos deram um `200` e um
  `409 WAITLIST_LAUNCH_NOTICE_STARTED`, com um e-mail por pessoa. O cron chamado durante a primeira execução respondeu
  `active: false`. Meio: navegador, API e emulador.

- [x] ✅ **Interromper e retomar não repete ninguém**
  Com a API encerrada depois de o provedor receber o terceiro pedido, a execução seguinte não mandou outro para a mesma
  pessoa. Ela conta em "Falharam", o CSV mostra `unconfirmed` e as outras quatro receberam. Meio: API com provedor falso.

- [x] ✅ **Lote de 50 e continuação**
  Com 60 inscritos, a confirmação enviou 50 e deixou 10 faltando, com estimativa de 2 dias antes de confirmar. O cron
  dentro da janela de 16 horas não enviou. Com `windowStartedAt` recuado, enviou os 10. Meio: API, emulador e teste.

- [x] ✅ **Cota estourada não perde ninguém**
  Com `429`, a execução para, ninguém é marcado como falho, e a execução seguinte envia os que faltavam. A tela diz que o
  provedor atingiu o limite. Meio: API com provedor falso, teste unitário e navegador.

- [x] ✅ **Configuração recusada não queima a lista**
  Com `401` ou `403`, a execução para no primeiro pedido, sem falhos, e a tela diz que o provedor recusou o envio. Com
  `422` ou `400` em todos os pedidos, para depois de 3. Esses 3 ficam como falhos e não são repetidos, como o plano
  decidiu. Meio: API com provedor falso e navegador.

- [x] ✅ **Contadores corretos**
  Enviados, faltam e falharam somam o total enquanto ninguém sai. Quem sai depois de receber continua contado em
  "Enviados". Endereço marcado pelo webhook conta em "Falharam" sem pedido ao provedor. Meio: API, emulador e teste
  unitário (o caso do webhook só no unitário).

- [x] ✅ **Quem sai não recebe**
  Quem saiu no meio do envio não gerou pedido, e os outros seguiram. Os links do e-mail de confirmação e do aviso
  funcionam na tela de saída, e o link antigo com `tokenHash` também. Meio: API, navegador e teste de emulador.

- [x] ✅ **Quem entra depois recebe**
  Uma inscrição feita com o envio em andamento ficou em "Faltam" e recebeu na execução seguinte do cron, não na mesma.
  Com o envio terminado, a tela volta para "Enviando" com 1 faltando. Meio: API e emulador.

- [x] ✅ **Apagar a lista**
  O diálogo diz quantos registros serão apagados e que não há volta. A resposta é `204`, o total vai a zero, sem
  documento em `waitlistEntry` nem job de confirmação. O evento aparece em `/admin/audit` como sensível. Cancelar não
  apaga. Repetir com a lista vazia responde `204` e registra outro evento. Meio: navegador, API e emulador.

- [x] ✅ **Apagar durante o envio é recusado no servidor**
  Com alguém faltando ou com execução em curso, `DELETE /waitlist` responde `409 WAITLIST_LAUNCH_NOTICE_IN_PROGRESS` e
  nada é apagado. O botão não aparece nesse estado. Meio: API, emulador e navegador.

- [x] ✅ **Apagar sem ter enviado**
  Com a lista cheia e nenhum envio, o diálogo avisa que ninguém recebeu. Depois da remoção, uma inscrição nova devolve a
  tela ao estado inicial. Meio: navegador, teste de componente e teste unitário da política de estado.

- [x] ✅ **Remoção interrompida**
  Com a remoção pela metade, a tela mostra quantos restam, o botão conclui e o cron não envia. O
  `503 WAITLIST_DELETE_INCOMPLETE` foi verificado no teste de rota, porque não há como derrubar o banco no meio pela
  tela. Meio: navegador, API e teste de rota.

- [x] ✅ **Autorização**
  Sem credencial, `401 AUTH_INVALID_TOKEN`. Usuário comum, `403 ADMIN_FORBIDDEN`. Admin personificando,
  `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` nas três escritas, sem alterar nada. Cron com segredo errado,
  `401 CRON_UNAUTHORIZED`. `POST /waitlist` continua público. Meio: API e testes de rota.

- [x] ✅ **Modo degradado**
  Sem `RESEND_TOKEN`, sem cada uma das duas URLs ou sem `CRON_SECRET`, a API sobe, a tela diz o que falta e as rotas
  respondem `503` com código. Nenhum caminho respondeu `500`. Exportar e apagar continuam disponíveis. Meio: API e
  navegador.

- [x] ✅ **Exportação**
  O CSV traz a coluna "Aviso" com `sent`, `failed` ou `unconfirmed`, ou vazia antes do envio. Com a lista vazia, o botão
  fica desabilitado. Meio: API e teste de componente.

- [x] ✅ **Idiomas, tema e celular**
  Textos e toasts aparecem em pt-br, en e es. Nos dois temas, em 390 e 1440 px, não há rolagem horizontal nem texto
  cortado, e o diálogo rola até os botões mesmo em 667x375. Meio: navegador.

- [ ] 🔒 **Entrega pela Resend real**
  Entrega numa caixa real, o formato do `429` e dos outros erros da Resend e o comportamento da chave de idempotência
  dependem de conta. Só o provedor falso foi usado.

- [ ] 🔒 **Disparo e limite de tempo na Vercel**
  O registro do cron, o disparo às 14h UTC e o corte de `maxDuration` de 60 s só existem no deploy.

- [ ] 🔒 **Aparência nos clientes de e-mail**
  Gmail, Outlook e afins renderizam o HTML de formas diferentes do `iframe` da pré-visualização.

## Roteiro de teste manual

Preparo: `pnpm emulators`, `pnpm seed`, API com `CRON_SECRET` qualquer, `RESEND_FROM` e `RESEND_TOKEN` fictícios
(`re_...`), `RESEND_BASE_URL` apontando para um servidor local que grava os pedidos,
`NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED=true`, e entrar no app com o admin do seed.

| # | Faça | Resultado esperado |
|---|------|--------------------|
| 1 | Inscreva três endereços `@example.com` pela landing, em pt-br, en e es; abra `/admin` | Seção com 3 inscritos e os botões "Enviar aviso", "Exportar CSV" e "Apagar lista" |
| 2 | Clique "Enviar aviso" e troque o idioma | Assunto e corpo mudam; sem erro de CSP no console |
| 3 | Clique "Enviar teste para mim" | Toast "Teste enviado para o e-mail da sua conta."; um pedido no servidor falso, para o admin |
| 4 | Clique "Enviar aviso (3)" | Toast "Envio iniciado."; 3 pedidos; tela mostra "Envio concluído. Apague a lista, que já cumpriu a finalidade." |
| 5 | Abra o link de saída de um dos e-mails e confirme | "Você saiu da lista"; o documento some |
| 6 | Exporte o CSV | Coluna "Aviso" com `sent` |
| 7 | Clique "Apagar lista" e confirme | Toast "Lista de espera apagada."; total 0; "Lista apagada em <data>." |
| 8 | Com 60 inscritos, confirme o envio | 50 enviados, 10 faltando, botão de apagar ausente |
| 9 | `GET /cron/waitlist-launch-notice` com `Authorization: Bearer <segredo>` | `{"data":{"active":false}}` |
| 10 | Recue `windowStartedAt` em 17 h no documento `waitlistLaunchNotice/current` e repita o 9 | 10 enviados |
| 11 | Faça o servidor falso responder `429` e confirme um envio novo | 0 falhos; "O provedor de e-mail atingiu o limite de envios..." |
| 12 | Repita com `403` | "O provedor de e-mail recusou o envio. Confira a chave e o domínio na Resend..." |
| 13 | Durante um envio, chame `DELETE /waitlist` como admin | `409 WAITLIST_LAUNCH_NOTICE_IN_PROGRESS` |
| 14 | Suba a API sem `NEXT_PUBLIC_WEB_URL` | Botão desabilitado e "Defina NEXT_PUBLIC_WEB_URL na API..." |
| 15 | Como admin personificando, chame `POST /waitlist/launch-notice` | `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` |

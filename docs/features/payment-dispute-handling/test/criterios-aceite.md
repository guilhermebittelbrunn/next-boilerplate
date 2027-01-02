# Critérios de Aceite (Checklist)

Status: ✅ passou, ❌ falhou, 🔒 não verificável sem infra externa. Os vereditos são da 3ª rodada. O meio aparece no fim de
cada parágrafo. "Webhook local" quer dizer evento assinado com o segredo de teste do emulador e enviado à API de pé.
"Teste" quer dizer a suíte que rodou na 3ª rodada pelo `pnpm test:changed`. Onde o parágrafo diz "2ª rodada", a medição
vem de lá e o código correspondente não mudou desde então.

Resultado: 23 ✅, 0 ❌, 1 🔒.

- [x] **✅ Disputa aberta marca a compra e mantém o acesso**
  Um evento com `needs_response` leva a compra `paid` daquele pagamento a `disputed`. Acesso, saldo, extrato e `paidAt`
  ficam iguais. Meio: webhook local, leitura no Firestore e tela (saldo 85 durante a disputa).

- [x] **✅ A pessoa e o admin veem "Em contestação"**
  O selo aparece em `/account?tab=billing` (a própria pessoa e o admin personificando) e em `/admin/users/[id]`, como
  "Em contestação", "Disputed" e "En disputa", em 360 e 1280 px, claro e escuro. Contraste de 5,39:1 no claro e 7,17:1 no
  escuro. Meio: navegador (a própria pessoa e
  a ficha do admin na 3ª rodada; personificando, contraste e 360 px na 2ª).

- [x] **✅ Disputa perdida retira acesso e créditos**
  `lost` leva a compra a `refunded` e cria um único lançamento `refund_<sessionId>`, mesmo com o evento reenviado duas
  vezes. Com parte dos créditos gasta, o saldo vai de 85 a -15. A saída do `productId` do perfil numa compra que não é
  pacote é coberta pelo teste de repositório. Meio: webhook local e teste (3ª
  rodada); tela do saldo na 2ª.

- [x] **✅ Disputa ganha devolve a compra a "Paga"**
  `won` leva de `disputed` a `paid` sem lançamento novo e sem mudar saldo nem `paidAt`. Meio: teste de repositório.

- [x] **✅ Evento atrasado não desfaz estado mais novo**
  Um evento com relógio anterior ao gravado é ignorado, e um `checkout.session.completed` atrasado não tira a compra de
  `disputed` nem de `refunded`. Meio: teste (`disputeState.test.ts` e `purchaseState.test.ts`).

- [x] **✅ Disputa que chega antes da compra**
  Sem compra, a API guarda a situação e responde 200. O `paid` posterior entra como `disputed` ou `refunded`, inclusive
  quando os dois chegam juntos. Meio: teste de repositório e de emulador.

- [x] **✅ Várias disputas no mesmo pagamento**
  Ganhar uma de duas mantém `disputed`. Perder qualquer uma leva a `refunded`. Meio: teste de repositório.

- [x] **✅ Cada admin ativo recebe um aviso por disputa**
  Admin apagado e conta comum não recebem. Um `updated` seguinte ou uma reentrega não geram aviso novo. Meio: webhook
  local (um aviso por disputa para o admin do seed) e teste com dois admins (`userActiveAdmins.emulator.test.ts`).

- [x] **✅ Consulta do banco só avisa**
  `warning_needs_response` cria o aviso "Banco pediu informações sobre uma cobrança" e não muda a compra. A mesma disputa
  em `needs_response` gera o segundo aviso, de contestação. `warning_closed` não gera nada. Meio: webhook local e teste. A consulta nova foi remedida na 3ª rodada;
  a passagem para contestação e o `warning_closed`, na 2ª.

- [x] **✅ Pagamento sem compra avulsa só avisa**
  Um pagamento desconhecido (o caso da fatura de assinatura) responde 200, avisa os admins e não escreve em compra nem
  perfil. Uma fatura real de assinatura fica para o sandbox. Meio: webhook local e teste.

- [x] **✅ Aviso sem prazo ou sem valor continua legível**
  Disputa que nasce perdida mostra "não há". Parâmetros ausentes ou moeda inválida mostram "não informado", "not
  available" e "no informado", sem `{marcador}` na tela. O valor segue a moeda: `R$ 299,00` para 29900 e `JP¥ 5.000` para
  5000. Meio: navegador (`R$ 299,00` remedido na 3ª rodada, iene na 2ª) e
  `notificationCopy.test.ts`.

- [x] **✅ O título leva ao pagamento na Stripe em aba nova**
  `href` com `/test/payments/<id>` em evento de teste e sem `/test` em produção, `target="_blank"`,
  `rel="noopener noreferrer"` e texto de aba nova para leitor de tela. `paymentId` fora do formato vira texto. Foco por
  teclado no título mostra anel de 3 px. Meio: navegador e teste.

- [x] **✅ Admin lê os próprios avisos no painel admin**
  Sino em `/admin` e `/admin/users/[id]`, "Carregar mais", marcar uma (a contagem cai em 1), marcar todas (o selo some) e
  Escape devolvendo o foco ao sino. Aviso de outro dono responde 404 `NOTIFICATION_NOT_FOUND`. O estado de erro com
  "Tentar de novo" não foi provocado na 2ª nem na 3ª rodada, e a branch não altera a lista. Meio: navegador (sino com dois avisos na 3ª rodada;
  paginação, marcar e Escape na 2ª) e teste.

- [x] **✅ O sino não cobre o seletor de ambiente no celular**
  Em 320, 360, 375 e 414 px há 8 px entre o seletor e o sino, o chevron fica dentro do botão e não há rolagem horizontal,
  em pt-br, en e es, claro e escuro, no painel admin e no painel comum personificando um nome de 51 caracteres. Em 320 px
  o rótulo some e ficam os ícones. Meio: medição no navegador.

- [x] **✅ O sino não cobre o seletor de ambiente no tablet e no desktop (painel admin)**
  Com a barra lateral aberta há 8 px de folga em 768 px (seletor de x=333 a 485,8, sino em 493,8), 780 e 790 px, 16,8 px
  em 800, 240,8 em 1024 e 496,8 em 1280. Com ela fechada a folga vai de 176,8 px em 768 a 688,8 em 1280. Igual nos três
  idiomas e nos dois temas, com o chevron clicável. De 768 a cerca de 789 px o rótulo aparece cortado ("Administra...").
  Era o critério reprovado na 2ª rodada. O painel comum personificando continua estourando a barra a partir de 768 px,
  por causa anterior a esta branch, e não entra neste critério. Meio: medição no navegador.

- [x] **✅ Valor e prazo aparecem antes do corte de três linhas**
  Em 360 px, nos três idiomas e nos dois temas, o fim do prazo fica a no máximo 60 px do topo de um corpo de 63 px
  visíveis, nos dez primeiros itens. A frase explicativa final é cortada em parte deles. Meio: medição no navegador (2ª rodada; conferido nos prints de 360 px na 3ª).

- [x] **✅ Personificação não mistura avisos**
  Personificando, o sino mostra só os avisos da pessoa (lista vazia ou os dela), com os botões de marcar desabilitados e a
  frase de somente leitura. Ao voltar, a lista é a do admin. O 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` vem do teste de
  rota. Meio: navegador (2ª rodada) e teste.

- [x] **✅ Falha ao avisar não perde a disputa**
  Se um aviso não grava, a compra já está certa, os demais admins receberam, a API responde 500 e a reentrega avisa quem
  faltou. Meio: `disputes.test.ts` e `paymentsWebhookRoute.test.ts`; a falha não foi provocada na pilha de pé.

- [x] **✅ Desistência respeita a disputa**
  Com a compra `disputed`, `GET /payments/withdrawals` não traz opção e o `POST` responde 409
  `PAYMENTS_WITHDRAWAL_UNAVAILABLE`. Meio: API de pé (2ª rodada) e `withdrawalState.test.ts`.

- [x] **✅ Estorno e disputa juntos debitam uma vez**
  Disputa aberta, `charge.refunded` total e `lost` geram um lançamento `refund`. Disputa de compra já estornada avisa o
  admin e não debita. Meio: teste de repositório.

- [x] **✅ Recomprar o produto em disputa responde 409**
  Durante a disputa o perfil mantém o `productId`, e `POST /payments/purchases` recusa produto já possuído com
  `PAYMENTS_PURCHASE_ALREADY_OWNED`. Na pilha de pé a rota consulta o preço na Stripe antes, então a prova é a soma de dois
  testes. Meio: `purchaseRepository.test.ts` e `paymentsPurchasesRoute.test.ts`.

- [x] **✅ Sem Stripe configurada, nada muda**
  O webhook responde 503 `PAYMENTS_NOT_CONFIGURED` sem cliente ou sem segredo, e o sino sem avisos mostra o estado vazio.
  Meio: `paymentsWebhookRoute.test.ts` e navegador (2ª rodada). O build não foi rodado aqui.

- [x] **✅ Log e assinatura do webhook**
  Os logs da API não trazem id do pagamento nem da disputa. Assinatura inválida responde 400. Meio: leitura do log da pilha
  local e `disputes.test.ts`.

- [ ] **🔒 Comportamento da Stripe real**
  Formato do link do Dashboard, evento e id na escalada de consulta para disputa, e se `prevented` vem com
  `charge.refunded`. Só o sandbox da Stripe responde; o roteiro está no item 12 do `docs/PRE-PRODUCTION.md`.

## Roteiro de teste manual

1. Suba emuladores, `api` e `app` como em `docs/SETUP.md`, com as duas variáveis de cobrança do emulador (seção "Ligar
   cobrança e equipe com as contas do seed"). Rode `pnpm seed`.
2. Envie para `POST /webhooks/payments` um `charge.dispute.created` assinado, com `payment_intent` `pi_seed_pack_100`,
   `status` `needs_response`, `amount` 3400, `currency` `brl` e `evidence_details.due_by` no futuro. Esperado: 200.
3. Entre como `credits@example.com` e abra `/pt-br/account?tab=billing`. Esperado: "100 credits" em "Em contestação",
   saldo 85.
4. Entre como `admin@example.com`. Esperado: sino com "Cobrança contestada", `R$ 34,00`, o prazo e link em aba nova.
5. Envie `charge.dispute.closed` com o mesmo id, `status` `won` e `created` maior. Esperado: "Paga", saldo 85, nenhum aviso
   novo.
6. Abra outra disputa (id novo) e encerre com `lost`. Esperado: "Estornada", um lançamento "Estorno de pacote", saldo -15.
7. Reenvie o `lost`. Esperado: 200 e nada muda.
8. Envie um `created` com `warning_needs_response` para um pagamento inexistente. Esperado: aviso "Banco pediu informações
   sobre uma cobrança".
9. No painel admin, marque um aviso, depois todos. Troque o ambiente para o painel do usuário e volte. Esperado: em
   personificação os botões ficam desabilitados, e na volta aparecem só os avisos do admin.
10. Em `/pt-br/admin`, confira a barra do topo em 320, 375, 414, 768, 1024 e 1280 px, claro e escuro, em `en` e `es`, com
    a barra lateral aberta e fechada. Esperado: o sino não encosta no seletor de ambiente. De 768 a cerca de 789 px, com a
    barra aberta, o rótulo aparece cortado.
11. Em 768 px, abra o seletor de ambiente. Esperado: as duas opções aparecem cortadas, mas dá para distinguir
    "Administra..." de "Painel do u...".

# Critérios de Aceite (Checklist)

Status: ✅ passou, ❌ falhou, 🔒 não verificável sem infra externa. O meio que produziu cada veredito aparece no fim do
parágrafo. "Webhook local" quer dizer evento assinado com o segredo de teste do emulador e enviado à API de pé.

- [x] **✅ Disputa aberta marca a compra e mantém o acesso**
  Um evento com `needs_response` leva a compra `paid` daquele pagamento a `disputed`. Acesso, saldo, extrato e `paidAt`
  ficam iguais. Meio: webhook local e leitura no Firestore.

- [x] **✅ A pessoa e o admin veem "Em contestação"**
  O selo aparece em `/account?tab=billing` (a própria pessoa e o admin personificando) e em `/admin/users/[id]`, como
  "Em contestação", "Disputed" e "En disputa". Contraste medido de 5,39:1 no claro e 7,22:1 no escuro. Meio: navegador.

- [x] **✅ Disputa perdida retira acesso e créditos**
  `lost` leva a compra a `refunded` e cria um único lançamento `refund_<sessionId>`, mesmo com reentrega do mesmo evento
  ou de outro id. Com parte dos créditos gasta, o saldo vai a -15. A saída do `productId` do perfil numa compra que não é
  pacote foi medida pelo teste de repositório. Meio: webhook local e `purchaseRepository.test.ts`.

- [x] **✅ Disputa ganha devolve a compra a "Paga"**
  `won` leva de `disputed` a `paid` sem lançamento novo e sem mudar saldo nem `paidAt`. Meio: webhook local e teste de
  repositório.

- [x] **✅ Evento atrasado não desfaz estado mais novo**
  Um `created` com relógio anterior, depois de `lost`, responde 200, não muda a compra e não avisa. O caso do
  `checkout.session.completed` atrasado sobre compra `disputed` foi coberto só por teste de unidade. Meio: webhook local e
  `purchaseState.test.ts`.

- [x] **✅ Disputa que chega antes da compra**
  Sem compra, a API guarda a situação e responde 200. O `paid` posterior entra como `disputed` ou `refunded`. O
  `checkout.session.completed` real pede a Stripe, então a segunda metade foi medida no repositório. Meio: webhook local,
  `purchaseRepository.test.ts` e emulador.

- [x] **✅ Várias disputas no mesmo pagamento**
  Ganhar uma de duas mantém `disputed`. Perder qualquer uma leva a `refunded`. Meio: teste de repositório.

- [x] **✅ Cada admin ativo recebe um aviso por disputa**
  Com dois admins ativos e um apagado, saem dois avisos; o apagado e as contas comuns não recebem. `updated` seguinte e
  reentrega não geram aviso novo. Meio: webhook local e `userActiveAdmins.emulator.test.ts`.

- [x] **✅ Consulta do banco só avisa**
  `warning_needs_response` cria o aviso de consulta e não muda a compra. A mesma disputa em `needs_response` gera o
  segundo aviso, de contestação. `warning_closed` não gera nada. Meio: webhook local e teste de repositório.

- [x] **✅ Pagamento sem compra avulsa só avisa**
  Um pagamento desconhecido (o caso da fatura de assinatura) responde 200, avisa os admins e não escreve em compra nem
  perfil. Uma fatura real de assinatura fica para o sandbox. Meio: webhook local.

- [x] **✅ Aviso sem prazo ou sem valor continua legível**
  Disputa que nasce perdida mostra "não há". Parâmetros ausentes ou moeda inválida mostram "não informado", "not
  available" e "no informado". Nenhum `{marcador}` apareceu. Iene não é dividido por 100 (`JP¥ 5.000`). Meio: navegador.

- [x] **✅ O título leva ao pagamento na Stripe em aba nova**
  `href` com `/test/payments/<id>` em evento de teste e sem `/test` em produção, `target="_blank"`,
  `rel="noopener noreferrer"` e texto de aba nova para leitor de tela. `paymentId` fora do formato vira texto. Clicar marca
  como lido e fecha o popover (contagem de 14 para 13). Meio: navegador.

- [x] **✅ Admin lê os próprios avisos no painel admin**
  Sino em `/admin` e `/admin/users/[id]`, "Carregar mais" (10 para 15 itens), marcar uma, marcar todas (0 não lidas em 18),
  vazio e erro com "Tentar de novo". Aviso de outro dono responde 404 `NOTIFICATION_NOT_FOUND`. Meio: navegador e API.

- [ ] **❌ O sino não cobre o seletor de ambiente no celular**
  Em 360 px o sino fica sobre o seletor "Administração" em 52 px (375 px: 37 px; 390 px: 22 px), nos três idiomas e nos
  dois temas. Sem o sino a sobreposição era de 8 px em 360 px e zero a partir de 375 px. Meio: medição no navegador.

- [x] **✅ Valor e prazo aparecem antes do corte de três linhas**
  Em 360 px, nos três idiomas e nos dois temas, o fim do prazo fica a no máximo 60 px do topo de um corpo de 63 px visíveis,
  nos dez primeiros itens. A frase explicativa final é cortada na maioria. Meio: medição no navegador.

- [x] **✅ Personificação não mistura avisos**
  Personificando, o sino mostra os avisos da pessoa, com os botões de marcar desabilitados e a faixa de somente leitura. Ao
  voltar, a lista é a do admin, sem item da pessoa. O 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` vem do teste de rota já
  existente. Meio: navegador e `notificationsRouteImpersonation.test.ts`.

- [x] **✅ Falha ao avisar não perde a disputa**
  Se um aviso não grava, a compra já está certa, os demais admins receberam, a API responde 500 e a reentrega avisa quem
  faltou. Meio: `disputes.test.ts` e `paymentsWebhookRoute.test.ts`; a falha não foi provocada na pilha de pé.

- [x] **✅ Desistência respeita a disputa**
  Com a compra `disputed`, `GET /payments/withdrawals` não traz opção e o `POST` responde 409
  `PAYMENTS_WITHDRAWAL_UNAVAILABLE`. Depois de `won`, a tela volta a oferecer "Desistir da compra". Meio: API e navegador.

- [x] **✅ Estorno e disputa juntos debitam uma vez**
  Disputa aberta, `charge.refunded` total e `lost`: um lançamento `refund`, saldo -15. Disputa de compra já estornada avisa o
  admin e não debita. Meio: webhook local e teste de repositório.

- [ ] **🔒 Recomprar o produto em disputa responde 409**
  O perfil mantém o `productId` durante a disputa (medido), e a recusa `PAYMENTS_PURCHASE_ALREADY_OWNED` lê esse campo. A
  rota consulta o preço na Stripe antes, e com a chave falsa do emulador respondeu 503 `PAYMENTS_PROVIDER_UNAVAILABLE`.

- [x] **✅ Sem Stripe configurada, nada muda**
  O webhook responde 503 `PAYMENTS_NOT_CONFIGURED` sem cliente ou sem segredo, e o sino do admin mostra o estado vazio.
  Meio: `paymentsWebhookRoute.test.ts` e navegador. O build não foi rodado aqui.

- [x] **✅ Log e assinatura do webhook**
  Os logs da API não trazem id do pagamento, id da disputa nem valor. Assinatura inválida responde 400. Meio: leitura do log
  da pilha local e `disputes.test.ts`.

- [ ] **🔒 Comportamento da Stripe real**
  Formato do link do Dashboard, evento e id na escalada de consulta para disputa, e se `prevented` vem com
  `charge.refunded`. Só o sandbox da Stripe responde; o roteiro está no item 12 do `docs/PRE-PRODUCTION.md`.

## Roteiro de teste manual

1. Suba emuladores, `api` e `app` como em `docs/SETUP.md`, com as duas variáveis de cobrança do
   emulador (seção "Ligar cobrança e equipe com as contas do seed"). Rode `pnpm seed`.
2. Envie para `POST /webhooks/payments` um `charge.dispute.created` assinado, com `payment_intent`
   `pi_seed_pack_100`, `status` `needs_response`, `amount` 3400, `currency` `brl` e `evidence_details.due_by` no futuro.
   Esperado: 200.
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
10. Repita o passo 4 em 360 px, claro e escuro, em `en` e `es`. Confira a barra do topo (hoje falha).

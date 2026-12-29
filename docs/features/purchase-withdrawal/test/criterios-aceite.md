# Critérios de aceite: desistir da compra

✅ verificado · ❌ falhou · 🔒 não verificado

- ✅ **1. Ação visível no prazo**
  Compra, pacote e assinatura mostraram a ação e o último dia. A compra de 20 dias não mostrou. Pendente, estornada e valor zero: só teste unitário.
- ✅ **2. Fora do prazo há recusa na API**
  `POST` respondeu 409 `PAYMENTS_WITHDRAWAL_EXPIRED`. O limite exato está no teste unitário.
- ✅ **3. Confirmação em duas etapas**
  O diálogo diz valor e perda. `Esc` fecha e devolve o foco ao botão.
- ✅ **4. Compra avulsa desfeita**
  Um `POST /v1/refunds` sem `amount`; a linha passou a "Reembolso em andamento". A retirada de `purchaseAccess` vem dos testes de transação.
- ✅ **5. Pacote desfeito**
  Emulador: um documento e um estorno.
- ✅ **6. Créditos já gastos**
  Diálogo com explicação, link `mailto:` e só "Fechar"; API 409.
- ✅ **7. Gasto e desistência simultâneos**
  Emulador: saldo nunca negativo.
- ✅ **8. Assinatura desfeita**
  Cancelada na Stripe falsa e tela atualizada. 🔒 Recusa de rota que exige plano e ausência de fatura real.
- ✅ **9. Teste grátis**
  Só teste unitário.
- 🔒 **10. Troca de plano e nova assinatura**
  O aviso de cobranças posteriores tem teste. O prazo de uma assinatura nova não foi exercido.
- ✅ **11. Um reembolso só**
  Dois `POST` simultâneos: dois 200, um documento, um reembolso.
- ✅ **12. Falha parcial é completada**
  Com `DELETE` em 500 o pedido ficou "Pedido recebido"; botão e `GET /cron/jobs` completaram.
- ✅ **13. Situação do reembolso**
  Vistos "Pedido recebido", "em andamento" e "falhou". `requires_action` e ordem dos eventos: teste unitário.
- ✅ **14. Reembolso que falhou**
  Seção e selo mostraram "Reembolso falhou" com suporte.
- ✅ **15. E-mail de confirmação**
  Testes de rota e template (três idiomas, JPY, sem nome). 🔒 Entrega real.
- ✅ **16. Autorização**
  Outra pessoa 404; anônimo 401; admin personificando: `GET` 200 e `POST` 403. 🔒 Botão desabilitado na tela.
- ✅ **17. Prazo configurável**
  Teste unitário.
- ✅ **18. Modo degradado**
  Teste unitário. 🔒 Não visto na tela.
- ✅ **19. Admin**
  Registro gravado com causa `withdrawal`. 🔒 Tela do admin não aberta.
- ✅ **20. Conta e dados**
  Testes de exclusão e exportação.
- ✅ **21. Interface**
  Teclado, 390 e 1440 px, claro e escuro, três idiomas, nome longo, sem rolagem horizontal da página.
- ✅ **22. Documentação**
  `PAYMENTS.md` e a skill não atribuem reembolso ao portal; `FORKING.md:919` cita os 14 dias.

## Roteiro manual

1. Suba emuladores, API e app com chaves de teste da Stripe e rode o seed.
2. Faça uma compra, um pacote e uma assinatura. Em `/account?tab=billing`, confira "Desistir da compra" e a data.
3. Abra o diálogo e aperte `Esc`. Esperado: nada muda e o foco volta ao botão.
4. Confirme a compra. Esperado: aviso "Pedido de desistência recebido.", foco em "Desistências", um reembolso na Stripe.
5. Gaste créditos de um pacote e tente desistir. Esperado: explicação e contato, sem confirmar.
6. Desista da assinatura. Esperado: cancelada na Stripe, reembolso total, nenhuma fatura nova.
7. No Dashboard, faça um reembolso falhar. Esperado: "Reembolso falhou".
8. Repita em 390 px, tema escuro, `en` e `es`.

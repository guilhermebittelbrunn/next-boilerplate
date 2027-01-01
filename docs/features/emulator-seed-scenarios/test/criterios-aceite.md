# Critérios de Aceite (Checklist)

- [x] ✅ **O seed cria dez contas com os cenários**
  Duas execuções seguidas deram a mesma contagem: 10 perfis, 5 faturas, 4 contratações, 2 compras, 5 lançamentos, 2 membros e 1 convite. O comando lista cada conta.
- [x] ✅ **O seed recusa alvo que não é emulador**
  Sem os hosts do emulador ou com project id `my-real`, o script sai com código 1 e "Refusing to seed".
- [x] ✅ **Assinatura ativa, em teste e em atraso aparecem na aba de cobrança**
  Ativa: R$ 79,00, renova em 14/01/2027. Teste: até 08/01/2027. Atraso: R$ 29,00 com o aviso de cartão, em pt-br e en.
- [x] ✅ **Assinatura cancelada volta à lista de planos**
  Sem cartão de plano atual. Com a chave fictícia aparece "Não foi possível carregar os planos".
- [x] ✅ **Créditos, extrato e compras**
  Saldo 85, cinco lançamentos, um pacote pago e um estornado, em pt-br e es, claro e escuro.
- [x] ✅ **Resumo de cobrança do admin**
  R$ 79,00, Pro 2, Starter 1, quatro contratações, "Muito caro" 1, conversão 16,7% em dezembro e 75% em novembro.
- [ ] 🔒 **Revogar o convite pendente**
  Dono e convite aparecem e o menu oferece "Reenviar" e "Revogar", com diálogo de confirmação. A confirmação não foi concluída nesta passada.
- [ ] 🔒 **Visão do membro em /organization**
  A tela como `team-member` não foi aberta. O dono vê o membro e o teste do emulador lê os dois papéis.
- [x] ✅ **Variáveis vazias mostram "Cobrança em breve"**
  A aba de cobrança mostrou o texto para a conta em atraso, e o seed imprimiu os avisos de cobrança, equipe e modo `simple`.
- [ ] 🔒 **Admin sem a seção e modo simple na tela**
  Nenhuma das duas telas foi medida. O aviso do comando para `simple` foi visto.
- [x] ✅ **Excluir conta com assinatura vigente é recusado**
  `503 ACCOUNT_DELETION_BILLING_FAILED`, toast traduzido, assinatura `active` e `deletedAt` nulo depois.
- [x] ✅ **Suíte E2E inteira passa com a cobrança ligada**
  49 de 49, desktop e `mobile`.

## Roteiro manual

1. Copie os `.env.example`, ligue cobrança e equipe como em `docs/SETUP.md`, rode `pnpm emulators`, `pnpm seed` e `pnpm dev`. A senha das contas está no `SETUP.md`.
2. Entre como `billing-past-due@example.com` e abra Minha conta, Cobrança. Espere o selo "Pagamento pendente".
3. Repita com as contas ativa, em teste, cancelada e `credits@example.com`.
4. Entre como `admin@example.com` e confira os números do resumo.
5. Entre como `team-owner@example.com`, abra Equipe e revogue o convite. Entre como `team-member@example.com` e confira que não há formulário de convite.
6. Esvazie as duas variáveis da Stripe e confira "Cobrança em breve" e o admin sem a seção.

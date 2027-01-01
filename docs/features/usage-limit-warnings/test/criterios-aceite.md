# Critérios de Aceite (Checklist)

Status: ✅ aprovado, ❌ reprovado, 🔒 não verificado.

- ✅ **Aviso na listagem a partir de 80%**
  Num plano com limite 10, a listagem não mostra aviso com 7 itens. Com 8, mostra que faltam 2 itens e o link "Ver planos"; com 9, mostra "Falta 1 item". Criar continua disponível.
  Meio: e2e (navegador).

- ✅ **Convite no limite atingido**
  Com 10 de 10, o aviso some e o convite aparece com criar e importar travados. A API responde 403 `PLAN_LIMIT_REACHED`.
  Meio: e2e e chamada direta à API.

- ✅ **Uma notificação ao cruzar**
  O oitavo item gera uma notificação. O nono e o décimo não geram outra.
  Meio: e2e, contando documentos no emulador.

- ✅ **Restaurar conta como criar**
  Desfazer uma exclusão de 8 para 7 não repete o aviso. Restaurar item já ativo não gera nada, e a resposta do lote traz só `applied` e `changedIds`.
  Meio: e2e, API e testes de rota.

- ✅ **Importação que salta a faixa**
  Importar de 7 para 10 gera uma notificação. Reenviar o mesmo `importId` não gera outra, e o arquivo recusado por limite não gera nada.
  Meio: e2e (CSV) e API.

- ✅ **Volta a valer depois de uma queda**
  Com o último aviso há 30 dias ou mais, um novo item em 80% ou mais avisa de novo. Dentro dos 30 dias, a queda só fica registrada.
  Meio: e2e, recuando `notifiedAt` 31 dias.

- ✅ **Volta a valer depois de o limite mudar**
  Quem foi avisado com um limite e passa a outro recebe novo aviso, respeitados os 30 dias.
  Meio: unit (`planLimitNoticeState`).

- ✅ **Limite menor que 5**
  Com limite 3 não há aviso com 1 ou 2 itens, e com 3 aparece só o convite. Nenhuma notificação.
  Meio: e2e (limite 3); 0, 1 e 4 por unit.

- ✅ **Sem limite, sem cobrança e modo `simple`**
  Nada muda na tela, no sino nem nas respostas.
  Meio: unit e rota. O modo `simple` não foi aberto no navegador.

- 🔒 **Membros com planos diferentes**
  Na mesma organização, só quem tem limite é avisado, e a notificação de um nunca aparece para outro.
  Meio: não medido com dois membros.

- ✅ **Saldo baixo ao debitar**
  Com mínimo 10, saldo 17 e custo 5: nada em 12, aviso em 7, nada de novo em 2. Saldo igual a 10 não conta.
  Meio: e2e; o valor 10 por unit.

- ✅ **Débito devolvido não avisa**
  Ação recusada ou que falha devolve o débito e não avisa.
  Meio: API (recusa por limite com saldo 12) e unit. Falha de IA só por unit.

- ✅ **Saldo baixo na importação**
  Importar com saldo 17 e custo 5 por linha, duas linhas, deixa 7 e avisa. Lote repetido não avisa.
  Meio: API no emulador.

- ✅ **Saldo volta a valer**
  Alcançar o mínimo libera o próximo aviso; ficar abaixo dele não.
  Meio: teste de emulador. Compra real na Stripe 🔒.

- ✅ **Aba de cobrança**
  Com saldo baixo a dica aparece sem recarregar. Saldo negativo mostra só a dica atual, e quem nunca teve créditos não vê dica.
  Meio: e2e; negativo e sem histórico por teste de componente.

- ✅ **Variável vazia ou inválida**
  `CREDITS_LOW_BALANCE` vazia, `0`, `-1`, `2.5` ou `abc` desliga o aviso.
  Meio: unit.

- ✅ **Falha ao avisar**
  A criação continua valendo e o débito não volta; o log traz só o nome do erro.
  Meio: unit.

- 🔒 **Criações simultâneas**
  Duas criações que saem de 7 geram uma notificação.
  Meio: a disputa da marca de saldo passa no emulador; a de 80% não foi disparada em paralelo nesta rodada, nem o duplo clique.

- ✅ **Destino da notificação**
  O clique abre `/{locale}/account?tab=billing`, com ícone de atenção.
  Meio: e2e no aviso de limite; o de créditos por teste.

- ✅ **Personificação**
  O admin vê o mesmo estado, com os botões travados. Criar responde 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` sem gravar nada.
  Meio: e2e e API.

- ✅ **Idiomas, temas e tela estreita**
  Textos em pt-br, inglês e espanhol, sem corte em 390 px, em claro e escuro.
  Meio: e2e. A notificação de saldo só foi lida em pt-br.

- ✅ **Falha ao ler o uso ou o saldo**
  Sem o uso, a listagem não mostra aviso. Sem o saldo, a seção mostra o erro.
  Meio: testes de componente; não provocado no navegador.

## Roteiro de teste manual

Preparação: emuladores de auth, Firestore e Storage; API com `ENTITY_FREE_LIMIT=10`, `ENTITY_CREDIT_COST=5`,
`CREDITS_LOW_BALANCE=10`, modo `subscription` e chaves da Stripe preenchidas. Conta
`qa-usage-limit-warnings@example.com` com 7 itens e saldo 100 em `creditBalance/{profileId}`.

1. Abra `/pt-br/entities`. Esperado: "7 de 10", sem aviso.
2. Crie o 8º item. Esperado: "Faltam 2 itens", link "Ver planos", uma notificação no sino.
3. Clique na notificação. Esperado: `/pt-br/account?tab=billing`.
4. Crie o 9º. Esperado: "Falta 1 item", sino sem notificação nova.
5. Crie o 10º. Esperado: convite "Limite do plano atingido", "Novo" e "Importar planilha" travados.
6. Exclua até 7 e use "Desfazer". Esperado: aviso volta, sino igual, `planLimitNotices.entity.rearmed: true`.
7. Recue `notifiedAt` 31 dias e crie um item. Esperado: segunda notificação.
8. Em outra conta com 7 itens, importe um CSV de 3 linhas. Esperado: uma notificação.
9. Conta com saldo 17 e sem itens: crie três. Esperado: 12 sem aviso; 7 com dica e notificação; 2 sem outra.
10. Com `ENTITY_FREE_LIMIT=3`, crie até 3. Esperado: nenhum aviso antes do convite.
11. Personifique a conta como admin. Esperado: mesmo estado, botões travados, nada novo no sino.
12. Repita a listagem e a cobrança em `/en` e `/es`, em 390 px, claro e escuro.
13. Com `NEXT_PUBLIC_PRODUCT_MODE=simple`, abra a listagem. Esperado: nenhuma diferença.

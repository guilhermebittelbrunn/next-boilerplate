# Critérios de Aceite (Checklist)

Legenda: ✅ passou, ❌ falhou, 🔒 não verificado nesta rodada (inteiro ou em parte, o texto diz qual). O meio usado vai
entre colchetes: e2e (app com emulador), API (chamada direta) ou teste automatizado.

- [x] ✅ **Abrir a ficha pela listagem** [e2e]
  Clicar no nome, ou focar o link e apertar Enter, abre `/admin/users/{id}`. Sem nome, o link fica no e-mail. `Switch` e
  menu da linha não são cobertos pelo link. O texto "Não informado" (sem nome e sem e-mail) não foi exercitado.

- [x] ✅ **Identidade e acesso** [e2e, teste]
  A ficha mostra nome, e-mail, tipo, situação, formas de entrar, cadastro e último acesso, e "Nunca acessou" para quem
  nunca entrou. O valor aproximado em itálico não foi semeado.

- [x] ✅ **Pessoa desativada** [e2e]
  A ficha de conta desativada abre, mostra "Desativado" e permite reativar.

- [x] ✅ **Assinatura** [e2e, teste]
  Conferidos renovação, término agendado, fim do teste, preço e "Plano contratado" sem nome salvo. Assinatura cancelada
  ou sem data não mostra linha de data (teste). Assinatura sem valor não foi exercitada.

- [x] ✅ **Pessoa sem nada comprado** [e2e]
  Mostra "Sem assinatura" e saldo 0, sem tabela de compras.

- [ ] 🔒 **Compras e créditos** [e2e, teste]
  Saldo negativo, ordem das compras, valor, data e situação passaram. O aviso de mais de 100 compras só foi testado no
  componente, com a marcação vinda da API simulada; não semeei 101 compras.

- [ ] 🔒 **Atalho da Stripe no ambiente certo** [e2e, teste]
  Com chave `sk_test_` fictícia o `href` é `https://dashboard.stripe.com/test/customers/{id}`, em outra aba. Sem cliente
  não há atalho. O endereço de produção é coberto por teste do pacote; nenhum dos dois foi aberto numa conta real.

- [ ] 🔒 **Cobrança não configurada** [teste]
  Sem chaves ou no modo `simple` a API devolve `billing: null` (teste de rota) e a tela omite o bloco (teste de
  componente). Não subi o app nessas duas configurações.

- [ ] 🔒 **Ficha de um administrador** [e2e, teste]
  Admin sem pagamento não tem bloco de cobrança nem "Ver conta" (e2e). O admin promovido depois de assinar só está
  coberto na rota.

- [ ] 🔒 **Equipe e papel** [e2e, teste]
  Dono e membro passaram no app. "Conta indisponível" passou no teste de componente. Membros desligados não foram
  exercitados no app.

- [x] ✅ **Eventos recentes** [e2e]
  Lista do mais novo ao mais antigo, sem IP nem dispositivo, e "Nenhum evento registrado." quando vazia. O corte em 10
  apareceu com 12 eventos semeados.

- [ ] 🔒 **Falha isolada dos eventos** [teste]
  O teste com `PAGINATION_INDEX_MISSING` mantém a conta na tela. No browser, a interceptação não pegou a requisição, e o
  bloco carregou normalmente.

- [x] ✅ **Trilha filtrada pela pessoa** [e2e]
  O link abre com a pessoa selecionada (12 de 13 eventos), recarregar mantém, "Limpar" tira o parâmetro e o menu abre sem
  filtro. Parâmetro inválido é coberto por teste. O caso do botão voltar está em "Defeitos" no `report.md`.

- [ ] 🔒 **Desativar pela ficha** [e2e, teste]
  Desativar e reativar persistiram na API e a listagem mostrou o mesmo estado. A recusa da API e
  `USERS_SESSIONS_NOT_REVOKED` não foram provocadas no app.

- [ ] 🔒 **Arquivar pela ficha** [e2e, teste]
  Confirmação com o texto da listagem, volta para a lista sem erro no caminho e pessoa ausente. Os dois erros de recusa
  não foram provocados no app.

- [x] ✅ **Restrições sobre a própria conta** [e2e, teste]
  Na própria ficha o menu só tem "Editar" e o `Switch` fica travado com a explicação. A recusa direta da API é coberta por
  teste que já existia.

- [x] ✅ **Editar e voltar** [e2e]
  Salvar pela ficha volta a ela com o nome novo no título. Editar pela listagem volta para a listagem. Limpar o nome não
  tem efeito, um defeito anterior a esta feature.

- [x] ✅ **Usuário inexistente ou arquivado** [e2e, API, teste]
  Endereço de pessoa arquivada mostra "Usuário não encontrado." sem ações. Id inexistente responde 404
  `USERS_NOT_FOUND`.

- [x] ✅ **Acesso negado a conta comum** [API]
  Conta comum recebe 403 `ADMIN_FORBIDDEN`; sem token, 401 `AUTH_INVALID_TOKEN`.

- [x] ✅ **Dados fora da resposta** [API]
  Li o corpo de cinco fichas: não há IP, sessões, claims, telefone nem segundo fator.

- [x] ✅ **Idiomas, temas e celular** [e2e]
  `pt-br`, `en` e `es` sem chave faltando. Em 390 px a página mede 390 px e as tabelas rolam dentro do bloco. Contraste
  mínimo medido: 5,34 no claro e 5,15 no escuro.

## Roteiro de teste manual

Use só o emulador, com as contas do seed (`docs/SETUP.md`), cobrança ligada com chaves fictícias e membros ligados.

1. Entre como admin e abra Usuários. Clique num nome. Esperado: a ficha, com o nome no título.
2. Numa pessoa com assinatura, créditos e compras, confira plano, preço, data, saldo e tabela. Passe o mouse em "Abrir na
   Stripe": o endereço tem `/test/customers/`.
3. Numa pessoa sem nada, confira "Sem assinatura", saldo 0 e nenhuma tabela de compras.
4. Na ficha de um membro, clique em "Equipe de ...". Esperado: a ficha do dono.
5. Desligue o `Switch`, volte à lista e confira o estado. Religue.
6. "Mais ações", "Editar", troque o nome e salve. Esperado: volta à ficha com o nome novo.
7. "Ver na auditoria", recarregue, clique em "Limpar" e depois em "Auditoria" no menu.
8. Na sua própria ficha, confira o `Switch` travado e a ausência de "Arquivar".
9. Arquive uma pessoa de teste. Esperado: volta à lista sem ela. Abra o endereço antigo: "Usuário não encontrado.".
10. "Ver conta" numa pessoa comum. Esperado: painel dela em modo somente leitura.
11. Repita a ficha em 390 px, no tema escuro, em `/en` e em `/es`.
12. Bloqueie `GET /audit-events` e recarregue a ficha. Esperado: erro só no bloco de eventos.

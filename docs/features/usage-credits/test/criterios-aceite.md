# Critérios de Aceite (Checklist)

Marcado `[x]` o que o `/test` mediu e passou. Marcado `[ ]` o que falhou ou ficou sem medição; o status de cada
item (✅ aprovado, ❌ reprovado, 🔒 não verificado) e o meio da medição estão em `report.md`. Estado depois da
rodada 2: os dois critérios que reprovaram na rodada 1 passaram depois da correção do `/review`.

- [x] **Débito atômico ao criar `entity` com a cobrança ligada**
  Com cobrança ligada e `ENTITY_CREDIT_COST` inteiro positivo, cada `POST /entities` bem-sucedido tira o custo do
  saldo da pessoa e grava um lançamento `debit` com motivo `entityCreate` e o saldo depois. Com saldo menor que o
  custo, a API responde 402 `CREDITS_INSUFFICIENT` e nada é criado. Saldo zero sem documento de saldo conta como 0.

- [x] **Débitos simultâneos nunca levam o saldo abaixo de zero**
  Duas ou mais criações em paralelo com saldo para menos do que todas terminam com exatamente o número de 201
  que o saldo paga; as demais recebem 402. O saldo final é 0, nunca negativo, e o extrato tem um `debit` por
  criação aprovada.

- [x] **Teto do plano atingido com saldo devolve o débito**
  Com `ENTITY_FREE_LIMIT` já atingido e saldo suficiente, a API responde 403 `PLAN_LIMIT_REACHED`, o saldo volta
  ao valor anterior e o extrato mostra o `debit` seguido do `reversal` com o mesmo motivo. Com saldo zero e teto
  atingido ao mesmo tempo, a resposta é 402, porque o saldo é conferido antes do teto.

- [x] **Custo inválido não cobra**
  Custo zero, negativo, fracionado, `NaN` ou infinito não vira cobrança: `creditChargeOf` devolve `null` e a
  ação roda sem tocar no saldo. Um custo negativo nunca pode virar crédito pelo caminho do débito.

- [x] **Falha na ação e na devolução preserva o erro original**
  Se a ação lança depois do débito, o débito é devolvido e o erro da ação sobe. Se a devolução também falha, o
  erro relançado continua sendo o da ação e o log recebe `payments credit-reversal-failed` com o `entryId`, para
  o saldo poder ser corrigido à mão.

- [ ] **Crédito do pacote soma uma vez por compra paga**
  A transição para `paid` de uma sessão de pacote (`credits` na metadata) soma os créditos uma vez, venha pelo
  webhook, pelo `confirm` ou pelo reenvio do mesmo evento. O lançamento `purchase_<sessão>` é criado com
  `tx.create`, e uma segunda transição para `paid` é descartada antes. Sem conta Stripe de teste, o fluxo real
  não foi percorrido; a corrida no repositório está coberta pelo teste de emulador.

- [ ] **Estorno total depois de gastar deixa saldo negativo**
  O estorno total de um pacote pago retira o valor congelado na compra e pode deixar o saldo negativo, com
  lançamento `refund_<sessão>`. Estorno antes do pagamento não credita nem debita. O estorno real pela Stripe não
  foi percorrido; a tela com saldo negativo foi medida com lançamentos gravados no emulador.

- [x] **Saldo negativo aparece em vermelho com o aviso**
  Com saldo menor que zero, o número aparece em `text-destructive` e abaixo dele um aviso em texto ("Seu saldo
  ficou negativo por causa de um estorno…"), para a cor não ser o único sinal. Vale nos três idiomas e nos dois
  temas, com contraste acima de 4,5:1.

- [ ] **Pacote pode ser comprado de novo**
  O pacote fica fora de `productIds`, então o botão segue "Comprar créditos" depois de uma compra e a API não
  responde 409 `PAYMENTS_PURCHASE_ALREADY_OWNED`. O rótulo foi medido; a recusa da API só por teste de rota,
  porque sem Stripe a sessão de checkout não abre.

- [x] **Um clique de compra por vez em toda a aba de cobrança**
  Enquanto uma compra redireciona para a Stripe, nenhum outro botão de compra da aba (pacote, compra avulsa ou
  "Assinar") dispara uma segunda sessão: todos ficam desabilitados até a navegação. Se a compra é recusada (por
  exemplo, `PAYMENTS_PRODUCT_NOT_FOUND`), aparece o toast traduzido e os botões voltam a funcionar.

- [x] **Seção de créditos só aparece para quem usa créditos**
  A seção não aparece sem pacote à venda, com saldo 0 e sem lançamentos. Com pacote à venda, aparece com saldo,
  cartões dos pacotes, extrato e o estado vazio "Nenhuma movimentação ainda." quando não há lançamento. O
  produto comum continua em "Compras avulsas".

- [x] **Estados de erro do saldo e do extrato**
  Falha na leitura do saldo troca o número por "Não foi possível carregar o saldo." com "Tentar de novo", que
  recupera quando a API volta. Falha no extrato troca só a tabela por "Não foi possível carregar o extrato.",
  com o saldo e os pacotes visíveis.

- [x] **Saldo visível quando o catálogo da Stripe falha**
  Se `/payments/plans` falha (provedor fora do ar ou chave inválida), a aba mostra "Não foi possível carregar
  os planos." e mantém a seção de créditos com saldo, pacotes e extrato, que vêm da API e não da Stripe. Como o
  débito continua ativo nesse cenário, a pessoa precisa ver o saldo que explica o 402. Com a cobrança
  desligada, a aba segue com o placeholder e sem as seções.

- [x] **Modo degradado sem Stripe e sem custo**
  Sem chaves da Stripe e sem `ENTITY_CREDIT_COST`, a aba de cobrança mostra o placeholder "Cobrança em breve",
  `GET /payments/credits` responde 200 com `balance: 0`, o extrato responde vazio e `POST /entities` cria com
  201 sem lançamento.

- [x] **Toast traduzido de `CREDITS_INSUFFICIENT`**
  Criar `entity` sem saldo mostra o toast traduzido nos três idiomas, seguido do código de erro da requisição, e
  a tela continua no formulário com os dados preenchidos.

- [x] **Personificação só lê**
  O admin personificando vê o saldo e o extrato do sujeito; "Comprar créditos" e "Comprar" ficam desabilitados
  e "Salvar" da criação de `entity` também. A API recusa `POST /entities` e `POST /payments/purchases` com 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes de qualquer débito: o saldo do sujeito não muda.

- [x] **Exportação e exclusão da conta levam os créditos**
  A exportação inclui `credits` com `balance` e `entries` (itens e `truncated`) quando há saldo ou lançamento. A
  exclusão apaga todos os `creditEntry` do dono e o documento `creditBalance`.

- [x] **Layout em claro, escuro e 390 px**
  Em 390 px o extrato de quatro colunas rola na horizontal dentro do próprio contêiner (358 px visíveis para
  504 px de tabela) e a página não ganha rolagem horizontal. Foco por teclado mostra anel de 3 px nos botões.

- [x] **Hooks de saldo e extrato**
  `useFindCreditBalance` lê o saldo na chave `payments.credits()` e só consulta depois de o SDK estar
  autorizado. `useListCreditEntries` pede a primeira página sem cursor, leva o cursor adiante e junta as páginas
  na ordem; nos dois, a falha chega ao chamador.

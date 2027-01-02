# Critérios de Aceite (Checklist)

- [ ] **Item "Preços" no menu do admin**
  Com a cobrança ligada e em modo `subscription`, o menu do admin mostra "Preços" e abre `/admin/prices`. O item
  some quando a Stripe não está configurada e quando `NEXT_PUBLIC_PRODUCT_MODE=simple`; no modo `simple` a URL
  digitada na mão responde "Página não encontrada".

- [ ] **Lista de planos**
  A tela mostra nome, valor, moeda e intervalo de cada preço recorrente ativo, lidos da Stripe a cada abertura e
  ordenados por valor. Produto arquivado fica de fora. Um preço sucessor que ainda convive com o antigo não aparece
  como segundo plano.

- [ ] **Estados da tela**
  Carregando mostra esqueleto, sem lista parcial. Catálogo vazio mostra "Nenhum plano à venda". Cobrança desligada
  mostra "Cobrança desligada". Falha da Stripe mostra a mensagem traduzida de `PAYMENTS_PROVIDER_UNAVAILABLE` e o
  botão "Tentar de novo".

- [ ] **Diálogo de confirmação**
  "Alterar preço" abre um diálogo com o foco no campo vazio, o valor atual, o aviso de que quem já assina continua
  no valor antigo e o aviso de que a página de preços pode demorar até uma hora. Um valor válido mostra "De X para
  Y" antes de confirmar. Cancelar ou Esc fecham sem escrever nada e devolvem o foco ao botão da linha.

- [ ] **Validação do valor**
  Campo vazio, texto, mais de um separador, valor acima do máximo e valor igual ao atual mostram erro no campo e
  não enviam. Na API, corpo inválido responde 400 `VALIDATION_FAILED`; valor igual ao atual ou acima do máximo
  responde 400 `PAYMENTS_PLAN_PRICE_AMOUNT_INVALID`, sem nenhuma escrita na Stripe.

- [ ] **Troca do preço**
  A API cria um preço no mesmo produto, com a mesma moeda e o mesmo intervalo, transfere a `lookup_key`, troca o
  `default_price` quando era o antigo e arquiva o antigo por último. O cache do catálogo do processo é limpo, e o
  valor novo aparece em `GET /payments/plans` e na landing. Voltar ao valor anterior cria um terceiro preço e deixa
  só ele ativo.

- [ ] **Assinantes antigos**
  A troca não chama nada de assinatura: quem já assina continua com o próprio preço. Na aba de cobrança o nome do
  plano continua aparecendo, achado pelo produto, e o valor é o contratado.

- [ ] **Portal do cliente**
  O portal criado pelo core passa a oferecer o preço novo. Quando o portal é o padrão do Dashboard, ou a
  atualização falha, a troca conclui e a tela avisa para conferir o portal.

- [ ] **Troca incompleta**
  Se a troca para depois de o preço novo existir, a linha mostra "Troca incompleta" e o botão "Concluir troca",
  mesmo depois de recarregar. Outro valor é recusado com 409 `PAYMENTS_PLAN_PRICE_CHANGED`; concluir reaproveita o
  preço já criado e deixa um só evento de auditoria. Falha no passo final responde 503
  `PAYMENTS_PLAN_PRICE_INCOMPLETE`.

- [ ] **Clique duplo e concorrência**
  Enter repetido e clique duplo criam um preço só, e Esc não fecha o diálogo durante o envio. Dois admins com
  valores diferentes recebem um sucesso e um 409. Repetir o mesmo pedido já concluído responde sucesso. Um 409
  fecha o diálogo e recarrega a lista.

- [ ] **Preços que a tela não altera**
  Preço em mais de uma moeda, por faixa ou por uso aparece com a explicação no lugar do botão. Com o catálogo
  regional ligado, todos ficam somente leitura. A API responde 409 `PAYMENTS_PLAN_PRICE_NOT_EDITABLE`.

- [ ] **Autorização**
  Sem sessão: 401 `AUTH_INVALID_TOKEN`. Usuário comum: 403 `ADMIN_FORBIDDEN`, e a URL do painel o manda para a
  própria home. Admin personificando: a escrita responde 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` e o painel não
  deixa entrar na área admin.

- [ ] **Cobrança desligada na API**
  Sem as chaves da Stripe, ou em modo `simple`, o `GET` responde `{ enabled: false, plans: [] }` e o `PUT`
  responde 503 `PAYMENTS_NOT_CONFIGURED`.

- [ ] **Erros sem texto do provedor**
  Chave recusada ou sem permissão vira 503 `PAYMENTS_PROVIDER_PERMISSION_DENIED`; as outras falhas viram os
  códigos acima. Nem o corpo da resposta nem o log levam a mensagem da Stripe, e a tela mostra o texto do
  dicionário. Um preço que não existe responde 404 `PAYMENTS_PLAN_NOT_FOUND`.

- [ ] **Auditoria**
  Cada troca grava um evento sensível, assinado pelo admin, com o nome do plano, moeda, intervalo e os dois
  valores. A trilha mostra "antes → depois"; evento sem `priceChange` mostra o campo alterado, como os demais. A
  atividade da conta nunca recebe nome do plano nem valores.

- [ ] **Checkout com lista velha**
  Quem tem a lista aberta e tenta assinar um preço já trocado recebe "Este plano não está mais disponível"
  (`PAYMENTS_PLAN_NOT_FOUND`), e a lista recarrega com o valor novo.

- [ ] **Idiomas**
  Tela, diálogo, validações, estados, avisos e erros aparecem em pt-br, en e es, com o valor formatado no idioma.

- [ ] **Tema, celular e teclado**
  Claro e escuro legíveis (contraste mínimo de 4,5:1). Em 390 px a página não rola na horizontal, a tabela rola até
  o botão e o campo usa teclado decimal sem dar zoom. O foco é visível, fica preso no diálogo e volta para a linha.

- [ ] **Comportamento na Stripe real**
  Em conta de teste: arquivar depois de trocar o `default_price`, transferir a `lookup_key`, atualizar o portal,
  preço arquivado no portal, Checkout Session aberta antes da troca, chave sem cada permissão, renovação no valor
  antigo e as casas decimais das moedas de zero e três casas.

## Roteiro de teste manual

Precisa de uma conta Stripe em modo de teste com dois produtos recorrentes, a API com as duas chaves e os usuários
do seed nos emuladores (`admin@example.com` e `billing-active@example.com`; a senha está em `docs/SETUP.md`).

| # | O que fazer | Resultado esperado |
|---|-------------|--------------------|
| 1 | Entrar como admin | "Preços" no menu |
| 2 | Abrir "Preços" | Planos ativos, do mais barato ao mais caro |
| 3 | "Alterar preço", confirmar vazio | "Informe o novo valor." |
| 4 | Digitar `abc`, depois o valor atual | Erro de valor inválido; depois "Informe um valor diferente do atual." |
| 5 | Digitar `59,90` | "De R$ 49,90 / mês para R$ 59,90 / mês" |
| 6 | Pressionar Enter várias vezes | Um preço novo na Stripe, antigo arquivado, aviso "Preço alterado." |
| 7 | Abrir a landing em `/pt-br/pricing` | Valor novo (pode levar até uma hora em outra instância) |
| 8 | Abrir "Auditoria" | Linha "Preço de plano alterado" com os dois valores |
| 9 | Entrar como assinante antigo, aba Cobrança | Nome do plano e valor antigo |
| 10 | Com a lista de planos aberta, trocar o preço em outra sessão e clicar em "Assinar" | "Este plano não está mais disponível" e lista nova |
| 11 | Usar uma chave restrita sem escrita em produtos e trocar um preço padrão | Diálogo vira "Concluir troca" |
| 12 | Devolver a permissão e concluir | Um preço ativo, sem "Troca incompleta" |
| 13 | Personificar um usuário e abrir `/admin/prices` | Volta para a home do usuário |
| 14 | Subir com `NEXT_PUBLIC_PRODUCT_MODE=simple` | Sem item no menu; URL responde "Página não encontrada" |
| 15 | Repetir 2 a 5 em en e es, no escuro e em 390 px | Textos traduzidos, sem rolagem horizontal da página |

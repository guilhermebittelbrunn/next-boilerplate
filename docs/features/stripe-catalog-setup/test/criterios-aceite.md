# Critérios de Aceite (Checklist)

Status: ✅ confirmado nesta rodada (testes, Stripe falsa local ou navegador) · ❌ falhou · 🔒 exige conta Stripe de teste.
Todo ✅ que envolve a Stripe vale para o que o comando envia. A resposta da Stripe real não foi medida.

- [x] ✅ **Simulação não escreve nada**
  Sem opção, o comando mostra o que existe, o que falta e o que difere, com a `lookupKey` que seria gravada. Nenhum
  `POST` sai para a Stripe e o `kickoff.json` fica idêntico byte a byte.

- [x] ✅ **Aplicar cria o catálogo**
  Com `--apply` e conta vazia, cada plano mensal ou anual pago ganha um preço com `lookup_key`, e `includes` vai para
  `marketing_features`. Mensal e anual de mesmo nome, moeda e itens dividem o produto; com itens diferentes, cada um tem
  o seu.

- [x] ✅ **A chave nasce uma vez e sobrevive**
  A primeira aplicação grava `lookupKey` no arquivo antes de criar na Stripe. Renomear ou trocar valor e salvar pelo
  formulário não a apaga, e a execução seguinte não cria outro plano.

- [x] ✅ **Aba aberta antes do comando não apaga a chave**
  Com a aba aberta antes da gravação, voltar o foco, renomear e salvar mantém a chave. Sem o evento de foco, renomear
  perde a chave: é o limite aceito no plano, porque o casamento é por nome, moeda e intervalo. Remover o plano de
  propósito remove a chave.

- [x] ✅ **Nomes difíceis**
  Nome com acento, sem caractere latino ou igual ao antigo de um plano renomeado gera chave válida e única. Nome vazio,
  ou dois planos com mesmo nome, moeda e intervalo, é recusado antes de qualquer escrita.

- [x] ✅ **Rodar de novo não duplica**
  A segunda execução com `--apply` responde `Nothing to create.` sem `POST`. O segredo do webhook não aparece.

- [x] ✅ **Retomada no meio**
  Falha depois do arquivo, entre produto e preço, entre planos, antes do webhook e antes do portal: a execução seguinte
  cria só o que falta. A que falhou sai com 1 e pede para rodar de novo.

- [x] ✅ **Preço diferente ou arquivado é só relatado**
  Preço com a chave e valor, moeda ou intervalo diferentes aparece com os dois valores e não é recriado. Preço ou
  produto arquivado aparece como arquivado, e os outros planos seguem.

- [x] ✅ **Webhook criado com os eventos certos**
  Com `--api-url` pública, o comando cria o endpoint em `<url>/webhooks/payments`, na versão `2025-09-30.clover`, com os
  11 eventos, e imprime o segredo uma vez. Barra no fim da URL não gera um segundo endpoint.

- [x] ✅ **Webhook existente é conferido**
  O comando diz quais eventos faltam, se a versão é outra e se está desativado, sem alterar nada. Endpoint com `*` não
  acusa falta. Sem `--api-url`, confere os que terminam em `/webhooks/payments`; em localhost, indica o `dev:with-stripe`.

- [x] ✅ **Portal criado e usado**
  Sem portal na conta, o comando cria a configuração com cancelamento no fim do período, troca entre planos, cartão,
  e-mail e faturas. `POST /payments/portal` abre a sessão com ela e consulta a lista uma vez por hora por processo.

- [x] ✅ **Portal do Dashboard preservado**
  Com configuração padrão na conta e nenhuma do comando, nada é criado e a sessão abre com os parâmetros de antes. Se a
  consulta das configurações falha, a sessão também abre assim, com 200.

- [x] ✅ **Plano novo entra no portal**
  Acrescentar um plano e aplicar de novo cria o preço e o inclui na configuração do comando. Produto de fora do kickoff
  que já estava nela continua.

- [x] ✅ **Modo real pede confirmação**
  `sk_live_` ou `rk_live_` com `--apply` e sem `--allow-live-mode` sai com 1 sem chamar a Stripe. A opção com chave de
  teste também é recusada, assim como prefixo desconhecido, `pk_` e `sk_org_`.

- [x] ✅ **Catálogo feito à mão não duplica sem aviso**
  Com um produto ativo de mesmo nome criado no Dashboard, a simulação avisa ao lado do plano que seria criado. Com a
  `lookup_key` do preço existente no `kickoff.json`, o comando o adota.

- [x] ✅ **Avulso e gratuito**
  Plano `one_time` ou de valor zero aparece como não criado, com o motivo, e não recebe chave. Só com planos assim, o
  comando termina com 0 sem chamar a Stripe.

- [x] ✅ **Limites antes de escrever**
  Dezesseis itens, item com 81 caracteres, 11 produtos no portal ou dois preços do mesmo produto e intervalo param a
  execução antes de escrever. Quinze itens de 80 caracteres passam.

- [x] ✅ **Entradas ausentes ou inválidas**
  Sem `kickoff.json`, com JSON quebrado, fora do schema, sem `STRIPE_SECRET_KEY` ou com argumento desconhecido: mensagem
  do que fazer e saída 1. `product.mode: "simple"` sai com 0 sem conectar.

- [x] ✅ **Uma fonte para os eventos**
  A lista vive em `packages/payments/account-setup.ts`. Trocar um `case` ou tirar um item da lista quebra o `typecheck`
  da `apps/api`. `FORKING.md`, `PRE-PRODUCTION.md` e `.env.example` apontam para ela.

- [x] ✅ **Formato 4 do kickoff**
  Arquivo v1, v2 ou v3 abre e é gravado como v4 sem perder campo. Versão maior é recusada.

- [x] ✅ **Chave restrita e COP**
  As chaves de `@repo/payments` aceitam `rk_test_` e `rk_live_` e seguem recusando `pk_`. COP usa duas casas em qualquer
  runtime, então COP 50.000 grava `5000000`.

- [x] ✅ **Nada sensível na saída**
  A chave da Stripe não aparece em nenhuma mensagem, inclusive em erro de permissão. O segredo do webhook aparece só na
  criação.

- [ ] 🔒 **Conta nova não lista portal padrão**
  Numa conta que nunca salvou o portal no Dashboard, nenhuma configuração pode vir com `is_default`. Se vier, o comando
  não cria a dele. É a primeira coisa a medir.

- [ ] 🔒 **Catálogo aparece na landing e o pagamento ativa a assinatura**
  Dois planos mensais aplicados viram dois cards na `/pricing` com os itens, e um pagamento de teste ativa a assinatura
  pelo webhook criado.

- [ ] 🔒 **Portal real com troca de plano**
  O botão da aba de cobrança abre o portal com cancelamento, troca de plano, cartão, e-mail e faturas. Depois de um plano
  novo, a atualização mantém `enabled`, `default_allowed_updates` e `proration_behavior`.

- [ ] 🔒 **Preço arquivado e chave restrita na Stripe**
  Um preço arquivado aparece na busca por `lookup_keys` com `active=false`. Uma `rk_test_` só com `product_write`,
  `plan_write`, `webhook_write` e `customer_portal_write` completa o cadastro.

## Roteiro manual (conta Stripe em modo de teste)

Use uma conta de teste vazia, com o portal do cliente nunca salvo no Dashboard. A chave vai no terminal, não em arquivo
versionado.

| # | Ação | Resultado esperado |
|---|------|--------------------|
| 1 | `pnpm kickoff`: produto `subscription`, planos "Pro" 49,90 BRL/mês e "Team" 99,90 BRL/mês, com itens. Salvar | `docs/product/kickoff.json` em v4, sem `lookupKey` |
| 2 | `export STRIPE_SECRET_KEY=<rk_test_ com as quatro permissões>` e `pnpm --filter api stripe-setup --api-url=https://<api pública>` | `Dry run against Stripe TEST mode`, duas linhas `+`, webhook `create`, portal `create`; nada no Dashboard |
| 3 | O mesmo com `--apply` | Produtos, preços, webhook e portal criados; `Signing secret` uma vez; arquivo com `pro_brl_month` e `team_brl_month` |
| 4 | Repetir o passo 3 | `Nothing to create.`, sem segredo |
| 5 | Gravar o segredo em `STRIPE_WEBHOOK_SECRET`, subir `api`, `app` e `web`, abrir `/pricing` | Dois cards com os itens |
| 6 | Assinar "Pro" com o cartão 4242 4242 4242 4242 | Assinatura ativa na aba de cobrança |
| 7 | Botão de gerenciar a assinatura | Portal com cancelar, trocar para "Team", trocar cartão, e-mail e faturas |
| 8 | Acrescentar o plano "Solo" 19,90 BRL/mês no kickoff, salvar, `--apply` | Um preço novo, `updated portal configuration`; no portal, as três opções e a troca continua ligada |
| 9 | Arquivar o preço de "Solo" no Dashboard e rodar sem opção | Linha `~ solo_brl_month ... archived` |
| 10 | Em outra conta, salvar o portal no Dashboard antes de rodar | `configured in the Dashboard: not touched`; o botão abre o portal padrão |

---
id: stripe-lifecycle-rehearsal
title: Ensaio do ciclo da assinatura na sandbox da Stripe, com o tempo acelerado
status: proposed
value: médio
effort: M
audience: dx
area: [apps/api, docs]
mode: subscription
depends_on: []
contends_on: [apps/api/package.json]
feature: "-"
updated: 2027-01-01
---

# Ensaio do ciclo da assinatura na sandbox da Stripe, com o tempo acelerado

> **Resumo**
> - **O quê:** Um comando cria uma assinatura de teste na sandbox do fork, avança o relógio da Stripe por teste grátis,
>   renovação, falha de pagamento e cancelamento, e confere o que o produto gravou em cada passo.
> - **Por quê:** Os testes da cobrança usam eventos escritos à mão, e o guia de produção deixa para o operador a medição
>   contra a Stripe de verdade.
> - **Status:** `proposed` · valor médio · esforço M · dx
> - **Próximo passo:** aguardando triagem; depois `/analyze stripe-lifecycle-rehearsal`

## Problema

Quem lança um fork com assinatura só descobre se a renovação funciona no mês seguinte, com cliente pagando. Um campo que
mudou de lugar ou um evento que chega em outra ordem passam pelos testes e quebram em produção. Conferir à mão pede um
roteiro longo, e esperar 30 dias não é viável.

## O que já existe no repo

Âncoras conferidas em 2027-01-01.

- Os testes do webhook trocam a verificação do evento por um retorno simulado
  (`apps/api/__tests__/paymentsWebhookRoute.test.ts:222`). Alguns assinam o payload de verdade (`:1567`), mas o conteúdo
  continua escrito à mão.
- No roteiro de pagamento assíncrono, o guia reconhece o limite: "Nada disto foi medido no desenvolvimento; os testes da
  suíte usam payloads montados" (`docs/PRE-PRODUCTION.md:974`). Sobre a configuração da conta, diz que "nenhum teste
  alcança essa conta" (`docs/PRE-PRODUCTION.md:844`).
- Há itens abertos pedindo medição manual na sandbox. Os que tocam este ciclo são o de cancelamento
  (`docs/PRE-PRODUCTION.md:804`) e o de teste grátis (`:840`).
- Já existe o encaminhamento local de eventos da Stripe (`apps/api/package.json:13`) e a subida conjunta com a API
  (`:6`).
- O tratamento de cada evento fica em `apps/api/(shared)/lib/payment-events.ts:139`, e a lista dos eventos tratados, em
  `packages/payments/account-setup.ts:5`.
- A API acha o dono da assinatura pelo cliente da Stripe ou pelo `profileId` nos metadados
  (`apps/api/(shared)/lib/billing-sync.ts:219`). Uma assinatura criada sem passar pelo Checkout também encontra o perfil.
- As duas travas de que o comando precisa já existem: `stripeKeyMode` separa chave de teste de chave real
  (`packages/payments/key-mode.ts:7`), e `refuseSeedReason` recusa banco que não seja o emulador
  (`apps/api/scripts/emulatorTarget.mjs:26`).
- O comando `stripe-setup` já cria produtos e preços na conta do fork (`apps/api/package.json:20`) e serve de modelo para
  um comando de operação que fala com a Stripe.
- O código precisa lidar com diferenças de versão da API da Stripe: o fim do período é lido do item da assinatura por
  causa de uma delas (`apps/api/(shared)/lib/billing-state.ts:81`).
- **Lacuna:** uma busca por `test_clock` e `testHelpers` em `apps/`, `packages/`, `scripts/` e `docs/` não encontra nada.
  O repositório não usa o recurso que a Stripe oferece para isso.

## Evidência de mercado

- **Prevalência:** não medida entre starters. É recurso oficial do provedor.
- **Fontes** (relidas em 2027-01-01):
  - [Stripe, test clocks](https://docs.stripe.com/billing/testing/test-clocks): simulam a passagem do tempo para
    assinaturas em ambiente de teste.
  - [Stripe, uso avançado pela API](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage): cada
    relógio aceita até 3 clientes, com 3 assinaturas cada, e avança no máximo dois intervalos por vez. A fatura de
    renovação fica uma hora em rascunho, então é preciso avançar mais uma hora para ela ser cobrada. O fim do avanço é
    conhecido consultando o relógio ou por um evento próprio. Apagar o relógio apaga os clientes e cancela as
    assinaturas; a simulação some sozinha em 30 dias. Débito bancário não é cobrado durante o avanço.

## Proposta — corte de MVP

- [ ] Um comando roda contra a sandbox do fork, com a API local e o encaminhamento de eventos ligados.
- [ ] Ele se recusa a rodar com chave de produção da Stripe ou apontando para um banco que não seja o emulador.
- [ ] Ele aceita um preço recorrente do fork. Sem preço informado, usa um temporário, para funcionar antes de o catálogo
      existir.
- [ ] O roteiro cobre: início com teste grátis, primeira cobrança, renovação, renovação recusada, recuperação do
      pagamento e cancelamento no fim do período.
- [ ] Depois de cada avanço, compara a situação na Stripe com a gravada no perfil e com o acesso liberado pelo produto.
      Na renovação recusada, o esperado é a assinatura em `past_due` com o acesso mantido, que é a regra atual do core
      (`packages/sdk/src/types/payments/payments.ts:20`).
- [ ] No fim, imprime uma tabela com passo, esperado, encontrado e resultado, e termina com erro se algo divergir.
- [ ] Apaga o relógio e o perfil de teste mesmo quando falha.
- [ ] `docs/PRE-PRODUCTION.md` indica o comando e diz, item por item, o que ele substitui e o que continua manual.

### Fora do corte

- Rodar no CI: depende de segredo da Stripe e de rede.
- Preencher a página do Checkout. O ensaio cria a assinatura pela API, então continuam manuais a volta do checkout, a
  leitura de `trial_period_days` no preço e a regra de um teste grátis por pessoa.
- Cancelar pelo portal do cliente e conferir o motivo escolhido.
- Boleto e Pix, reembolso, disputa e compra avulsa.
- Criar os produtos e preços do fork, que é o trabalho do `stripe-setup`
  ([`stripe-catalog-setup`](../../docs/features/stripe-catalog-setup/spec.md)).

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | um comando de operação que usa a cobrança já existente |
| `apps/app` | nenhum |
| `apps/web` | nenhum |
| `packages/*` | nenhum |
| Infra/env | nenhuma variável nova; exige sandbox, Stripe CLI, JDK 21 e o emulador |

## Riscos e trade-offs

- O encaminhamento local pode usar uma versão de API diferente da do endpoint publicado, e recebe eventos que o endpoint
  pode não ter marcados. O ensaio prova o código, mas não a configuração do endpoint de produção.
- Os eventos chegam com atraso variável. O comando precisa esperar com limite e distinguir "ainda não chegou" de
  "chegou errado".
- A API descarta evento mais antigo que o último gravado, comparando a data de criação de cada um. As páginas lidas não
  dizem se essa data segue o relógio simulado ou o real. É a primeira coisa a medir, porque muda o que o ensaio prova
  sobre ordem de eventos.
- A chave e o banco conferidos são os do comando. A API local é outro processo e pode ter subido com outro ambiente; se
  o perfil de teste não receber o primeiro evento, a mensagem precisa apontar essa causa.
- A API da Stripe não exclui preço, só arquiva. O preço temporário fica arquivado na sandbox depois do ensaio, e enquanto
  está ativo pode aparecer no catálogo local. Reaproveitar o mesmo entre rodadas evita acúmulo.
- Apagar o relógio cancela o que restar e pode gerar eventos depois que o perfil já saiu. Faturas e cancelamentos
  gravados pelo ensaio também contam nos números da home do admin enquanto o emulador não for zerado.
- O ensaio depende de um serviço externo e pode falhar por motivo alheio ao fork. Por isso fica fora do CI.
- Mudanças da Stripe nos limites do relógio exigem ajuste no roteiro.

## Sinais de pronto

- Com a sandbox configurada, o comando percorre o roteiro inteiro e termina sem divergência, com preço do fork e sem
  preço informado.
- Desligar de propósito o tratamento de um evento que o roteiro confere faz o passo correspondente falhar, com o nome do
  evento.
- Com chave de produção ou banco fora do emulador, o comando para antes de qualquer chamada.
- Depois de rodar, a sandbox não guarda cliente nem assinatura do ensaio, e nenhum preço temporário fica ativo.

## Perguntas em aberto

Nenhuma.

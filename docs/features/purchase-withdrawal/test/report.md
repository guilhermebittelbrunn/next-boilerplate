# Relatório de QA: desistir da compra

## Rodada final, pelo orquestrador

Os números da tabela seguinte são da primeira rodada, com a máquina sobrecarregada. Depois dela, as três suítes que
tinham ficado abertas rodaram isoladas, com 4 workers e timeout de 60 s, e passaram inteiras:

| Suíte | Resultado |
|---|---|
| `api` | 250 arquivos, 3574 de 3574 |
| `web` | 65 arquivos, 592 de 592 |
| `app` | 266 arquivos, 2283 de 2283 |

`pnpm turbo run test typecheck lint --concurrency=3` fechou com 34 de 35 tarefas: `typecheck` e Biome passaram, e o
`app#test` teve uma falha em `entityImportPage.test.tsx` (tela fora do diff), arquivo que passou na rodada isolada.
Com isso, `test = done`.

## Testes

| Comando | Resultado |
|---|---|
| `pnpm test` (root) | falhou em `web`: 7 de 592, todos em `headerSession.test.tsx`, arquivo fora do diff, com a máquina em load 30. 16 de 19 tarefas concluídas |
| `pnpm --filter app test` | 2282 de 2283; `entitiesListSelection` estourou 20 s (tela fora do diff) |
| `pnpm --filter api test` | não terminou dentro do prazo da etapa |
| nova rodada do `web` | não terminou dentro do prazo da etapa |
| i18n | 108 de 108 |
| emulador, suíte inteira | 582 testes passaram; o arquivo novo de desistência não carregava (`Invalid environment variables`) |
| emulador, desistência após o ajuste | 3 de 3 |
| `typecheck` app e api | sem erro no log; a revisão mediu 16 de 16 |
| Biome nos testes | sem erro |

A rodada isolada dos arquivos do `app` não iniciou os workers (`Timeout starting forks runner`).

Testes criados ou ampliados: `withdrawalAcceptance.test.ts` (novo), `withdrawalState`, `paymentsWithdrawalsRoute`, `subscriptionCancellation`, `accountPurchasesSection`, `withdrawalHooks`. No teste de emulador, acrescentei o mock de `@/env`. Nenhum teste novo na faixa cara.

## Verificar no /test

| Item | Veredito |
|---|---|
| 1. Testes das correções | confirmado no `app` (suíte inteira); `api` conforme a tabela acima |
| 2. Transações no emulador | derrubado como estava (o arquivo não carregava); confirmado após o ajuste |
| 3. Cancelamento falho e reembolso manual | confirmado: assinatura cancelada pelo cron, nenhum `POST /v1/refunds` novo |
| 4. Reembolso manual falho | confirmado: ficou `requested`; a nova tentativa criou o reembolso |
| 5. Desistir logo após assinar | confirmado: URL virou `?tab=billing`, sem aviso |
| 6. Pagamento pendente | confirmado: "Comprar" desabilitado, "Desistir" habilitado |
| 7. Suíte do `app` | o teste citado continua estourando o tempo sob carga; `withdrawalHooks` passou |
| 8. Interface | confirmado; estado de falha da consulta não visto na tela |
| 9. Foco | confirmado: cancelar volta ao botão, sucesso vai ao título, `Esc` não fecha no envio. Foco no painel: não verificado |
| 10. E-mail | confirmado por teste de template; preview não aberto |

Stripe falsa com `next dev`: o preload funcionou. Dinheiro voltando, fatura, boleto, Pix e chave restrita dependem de conta real.

## Lacunas herdadas

Fechadas: `acceptWithdrawal`, `listWithdrawals`, retomada com cancelamento pendente, reembolso alheio `failed`/`canceled`, alvo com `/`, parâmetros do checkout, `withdrawDisabled`, causa `withdrawal`.
Abertas: `purgeAllByUserId` na exclusão, `purchaseWithdrawals` preenchido na exportação, teste automatizado do foco (medido à mão).

## Interface e impeccable

Audit feito por leitura de `reference/audit.md` e medição na tela, sem o lançador da skill. Notas: acessibilidade 3, performance 4, tema 4, responsivo 3, anti-padrões 4. Nenhum P0 ou P1.

Sugestões de design (P3):
- Os botões têm 32 px de altura em 390 px. Passam no mínimo de 24 px, abaixo dos 44 recomendados.
- Em 390 px a coluna "Situação" fica fora da área visível da tabela; a seção "Desistências" mostra o mesmo dado.
- Sem rótulo de plano gravado, a linha mostra "Plano contratado" enquanto o cartão mostra "Pro". Depois que o catálogo carregou, saiu "Pro".

Contraste não medido (o daemon do browser travou). Na leitura visual do escuro, os textos estão legíveis. Elemento que vence a tela: o cartão do plano ou do pagamento pendente. No diálogo, o botão vermelho. `sloplint` renderizado não rodou.

## Ambiente

Subi: emuladores (auth 9719, firestore 8680, storage 9829, hub 4690, logging 4790, websocket 9450), API 3612, app 3610, Stripe falsa 12888. Derrubei por PID e as nove portas ficaram livres. Portas de outras sessões não foram tocadas. Nenhum serviço real; dados só no emulador, com as contas do seed. Os prints em `test/e2e/` são ignorados pelo git; oito foram enviados ao board.

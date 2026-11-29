---
topic: client-errors-and-billing-sync
question: O que Next.js e Sentry recomendam para registrar erros que acontecem no navegador, e o que a Stripe recomenda para não deixar a pessoa esperando o webhook depois de pagar?
lens: dx
panel: [nextjs-docs, sentry-nextjs, stripe-checkout-fulfillment, stripe-webhooks]
collected: 2026-11-29
revalidate_after: 2027-05-29
confidence: alta
---

# Erros do navegador e sincronização com a Stripe na volta do checkout

## Resposta curta

As duas recomendações vêm de fonte primária. O Next.js manda o `error.tsx` registrar o erro num serviço dentro de um
`useEffect`, e o Sentry faz o mesmo no `global-error.tsx`; o `onRequestError` que o core usa só vê erro do servidor.
A Stripe diz que o webhook é obrigatório, mas "can sometimes be delayed", e recomenda processar também na página de
volta do checkout, com o `session_id`, de forma idempotente.

## Prevalência

Não é tema de prevalência entre starters: as duas práticas estão na documentação oficial do framework e do provedor.
O Sentry, que o core imita com o coletor compatível, captura erro do navegador por padrão no guia de Next.js.

## O que o mercado trata como o mínimo

- Erro de renderização no navegador chega ao mesmo coletor que os erros do servidor, com a página e o app de origem.
- A volta do checkout com `session_id` consulta a sessão na Stripe e grava o resultado se o webhook ainda não chegou.
- A gravação é a mesma função do webhook, segura para rodar duas vezes ao mesmo tempo.

## O que é opcional ou avançado

- Replay de sessão, rastreamento de desempenho e widget de feedback no navegador (o guia do Sentry liga os dois
  primeiros na inicialização do cliente).
- Captura de erro em manipulador de evento e código assíncrono, que o error boundary não pega.
- Ressincronização periódica de todas as assinaturas com a Stripe.

## Obrigações e requisitos externos

- Next.js: error boundaries "don't catch errors inside event handlers" nem em código assíncrono; o `global-error` substitui
  o layout raiz e precisa de `<html>` e `<body>` próprios.
- Stripe: "You can't rely on triggering fulfillment only from your checkout landing page"; webhook é obrigatório para
  assinatura e para pagamento com confirmação adiada. A função de fulfillment "might be called multiple times, possibly
  concurrently".
- Stripe: em produção, a entrega do evento é retentada por até três dias com atraso exponencial; na sandbox, três vezes
  em poucas horas. A Stripe não garante a ordem dos eventos.
- Stripe: com webhook configurado e `success_url`, o Checkout espera até 10 segundos pela resposta ao
  `checkout.session.completed` antes de redirecionar; com a Stripe CLI local, redireciona na hora.

## Armadilhas conhecidas

- Mandar erro do navegador direto para o DSN expõe o DSN no bundle; passar pela API exige limite de taxa para a rota
  não virar canal de ruído.
- Mensagem de erro do navegador pode carregar dado pessoal digitado; precisa da mesma limpeza que o coletor do servidor
  já faz no caminho (query string).
- Gravar o resultado da sessão na volta e no webhook ao mesmo tempo sem idempotência gera duas notificações ou dois
  registros.

## Custo herdado por todo fork

Zero. Erros do navegador usam o coletor e a variável opcional que já existem. A sincronização usa a chave da Stripe que
o modo assinatura já exige.

## Fontes

- <https://nextjs.org/docs/app/getting-started/error-handling>: `error.tsx`, `global-error.tsx`, limites do error
  boundary (página atualizada em 2026-10-15, lida em 2026-11-29)
- <https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/>: `captureException` no `global-error.tsx` e
  inicialização no cliente
- <https://docs.stripe.com/checkout/fulfillment.md?ui=full-page>: webhook obrigatório, fulfillment também na página de
  volta, idempotência, espera de 10 segundos
- <https://docs.stripe.com/webhooks>: retentativa por até três dias e ordem não garantida

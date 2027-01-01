---
id: client-error-reporting
title: Erros do navegador no mesmo coletor dos erros do servidor
status: done
value: médio
effort: P
audience: dx
area: [apps/app, apps/web, apps/api, packages/shared]
mode: ambos
depends_on: []
contends_on: [apps/app/app/global-error.tsx, apps/web/app/global-error.tsx, apps/app/shared/components/ui/PageRenderError.tsx, packages/shared/utils/helpers/errorCollector.ts, packages/sdk/src/client/index.ts, apps/api/proxy.ts, apps/app/next.config.ts, apps/web/next.config.ts, turbo.json]
feature: client-error-reporting
updated: 2027-01-01
---

# Erros do navegador no mesmo coletor dos erros do servidor

> **Resumo**
> - **O quê:** quando uma tela quebra no navegador, o erro chega ao coletor que já recebe os erros do servidor, com o
>   app e a página de origem.
> - **Por quê:** hoje só falha de servidor é registrada; a tela branca que a pessoa vê no navegador não deixa rastro.
> - **Status:** `done` · valor médio · esforço P · dx
> - **Próximo passo:** nenhum; entregue, aguardando merge

## Problema

`observability-logging` ligou o coletor de erros nos três apps pelo `onRequestError`, que só vê o que falha no servidor.
Um erro de renderização no navegador cai no `global-error.tsx`, que mostra a tela de erro e descarta o erro sem
registrar. O time do fork fica sabendo pelo cliente, que é justamente o que a spec de observabilidade queria evitar. A
documentação do Next.js manda registrar o erro num serviço dentro do error boundary, e o guia do Sentry, que o coletor
do core imita, faz isso no `global-error`.

## O que já existe no repo

- `apps/app/instrumentation.ts:4-5` e `apps/web/instrumentation.ts:4-5`: `onRequestError` ligado ao coletor.
- `packages/shared/utils/helpers/errorCollector.ts:196`, `:290`: monta o envelope compatível com Sentry e envia erro de
  requisição.
- `packages/shared/utils/helpers/requestErrorReporter.ts:17-24`: limpa a query string do caminho antes de enviar.
- `apps/app/app/global-error.tsx:25`: recebe só `reset`; o erro não é lido nem enviado. O mesmo arquivo existe na
  landing (`apps/web/app/global-error.tsx`).
- Na app, o erro de renderização de uma tela do painel não chega ao `global-error.tsx`: as páginas da área comum e do
  admin têm boundary próprio, `apps/app/app/[locale]/(authenticated)/(common)/(pages)/error.tsx:5-7` e
  `.../(admin)/admin/(pages)/error.tsx:5-7`. Os dois recebem só `reset` e entregam a tela a
  `apps/app/shared/components/ui/PageRenderError.tsx`, que também não lê o erro. Entraram com a PR #90, depois de esta
  spec ser escrita. *Nota de 2026-12-17:* sem eles, o primeiro item do corte cobre só o erro que derruba o layout raiz,
  e o sinal de pronto "forçar um erro de renderização na app gera um evento" não fecha para uma tela comum.
- `apps/app/.env.example:26-29`: `SENTRY_DSN` opcional.
- **Lacuna:** nenhum caminho do navegador até o coletor.

## Evidência de mercado

- Nota: [`reference/research/client-errors-and-billing-sync.md`](../../../specs/reference/research/client-errors-and-billing-sync.md)
- Fonte primária: Next.js manda registrar o erro no `error.tsx` dentro de `useEffect`; o Sentry chama
  `captureException` no `global-error.tsx`. Tracing e replay seguem fora, como em `observability-logging`.
- Fontes: <https://nextjs.org/docs/app/getting-started/error-handling> ·
  <https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/>

## Proposta — corte de MVP

- [ ] Um erro de renderização que chega à tela de erro global da app ou da landing é enviado ao coletor, identificado
      pelo app e pela página, sem query string.
- [ ] Sem coletor configurado, nada é enviado e a tela de erro se comporta como hoje.
- [ ] O envio não expõe o DSN no bundle do navegador e não vira canal aberto de ruído: tem limite de taxa e tamanho.
- [ ] Erros iguais em sequência não geram um envio por renderização.

### Fora do corte

- Erros em manipulador de evento e promessa rejeitada sem tratamento: o error boundary não pega, e capturar tudo pede
  decidir o volume aceitável.
- Replay de sessão, desempenho no navegador e widget de feedback.
- Error boundary por segmento (`error.tsx`) na landing: depende do achado da PR #54 sobre o layout raiz.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | uma ação nova, se o envio passar pela API |
| `apps/api` | rota pública com limite de taxa que repassa ao coletor, se essa for a escolha |
| `apps/app` | tela de erro global envia o erro |
| `apps/web` | idem |
| `packages/*` | `shared` monta o envelope de erro do navegador |
| Infra/env | nenhuma variável nova; usa o `SENTRY_DSN` opcional |

## Riscos e trade-offs

- A mensagem de erro pode carregar dado que a pessoa digitou; o envio precisa da mesma limpeza que o servidor faz no
  caminho, e o `ROPA.md` pode precisar de uma linha.
- Rota pública de ingestão atrai abuso; o limite de taxa do Arcjet só vale com `ARCJET_KEY`.

## Sinais de pronto

- Com o coletor configurado, forçar um erro de renderização na app gera um evento com `app` e página.
- Sem o coletor, a tela de erro aparece e nenhuma requisição de envio sai.
- Recarregar a página quebrada várias vezes não gera um evento por recarga além do limite.

## Perguntas em aberto

- Enviar pelo navegador direto ao DSN (como o SDK do Sentry faz) ou por uma rota da API? — **recomendação:** pela API;
  o DSN fica no servidor e a rota reaproveita o limite de taxa existente.
- Os dois boundaries por segmento da app entram no corte? — **recomendação:** sim. Eles pegam o caso mais comum, o de
  uma tela do painel que quebra, e dividem o `PageRenderError`, então o envio fica num lugar só. Se entrarem, o
  `contends_on` ganha `apps/app/shared/components/ui/PageRenderError.tsx`.

## Entrega

Conferida em 2027-01-01 na branch `feat/client-error-reporting`. PR: pendente de merge.

| Item do corte | Veredito | Evidência |
|---------------|----------|-----------|
| Erro de renderização da app ou da landing chega ao coletor, com app e página, sem query string | implementado | `apps/app/app/global-error.tsx:30`, `apps/web/app/global-error.tsx:29`, `apps/app/shared/components/ui/PageRenderError.tsx:21`, `apps/api/app/(routes)/client-errors/route.ts:35-43` |
| Sem coletor, nada é enviado e a tela se comporta como hoje | implementado | `apps/app/next.config.ts:27-28`, `apps/web/next.config.ts:17-18`, `apps/{app,web}/shared/lib/reportClientError.ts` |
| DSN fora do bundle, com limite de taxa e de tamanho | implementado | o build expõe só o indicador; `apps/api/app/(routes)/client-errors/route.ts:11-18`, `apps/api/proxy.ts:44`. O limite por IP depende de `ARCJET_KEY` |
| Erros iguais em sequência não geram um envio por renderização | implementado | `packages/shared/utils/helpers/clientErrorReport.ts:45`, `apps/api/app/(routes)/client-errors/route.ts:37-39` |

Os dois boundaries por segmento da app entraram no corte, como a recomendação da pergunta em aberto.

O `/test` não reprovou nenhum critério: 13 aprovados e 2 não verificados (o 429 com `ARCJET_KEY` e os frames de
Firefox e Safari). O relatório está em [`test/report.md`](test/report.md).

Pendências de infraestrutura: `SENTRY_DSN` nos três projetos, visível no build de `app` e `web`; `NEXT_PUBLIC_API_URL`
nos dois fronts e as origens em `CORS_ORIGIN`; `ARCJET_KEY` na API.

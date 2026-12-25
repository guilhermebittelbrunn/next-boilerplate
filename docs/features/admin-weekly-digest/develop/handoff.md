# Resumo semanal do produto por e-mail: handoff do develop

## Blueprint para arquivos

| Item | Arquivos |
|---|---|
| Textos nos 3 idiomas e código de erro | `packages/internationalization/translations/packages/email/index.ts`, `.../packages/shared/utils.ts` |
| Template | `packages/email/templates/weekly-digest.tsx`, `templates/previews/weekly-digest.{en,es}.tsx`, `preview-data.ts` |
| Dependência e alias | `packages/email/package.json`, `vitest.config.mts`, `pnpm-lock.yaml` |
| Semana, destinatários, receita | `apps/api/(shared)/lib/weekly-digest.ts` |
| Marca por destinatário | `apps/api/(shared)/repositories/weekly-digest.repository.ts` |
| Contagem da lista por intervalo | `apps/api/(shared)/repositories/waitlist-entry.repository.ts` |
| Contagens e envio | `apps/api/(shared)/lib/weekly-digest-delivery.ts`; `billing-summary.ts` (`countFunnelMonth` virou `countFunnelPeriod`, exportada) |
| Rota e agendamento | `apps/api/app/(routes)/cron/weekly-digest/route.ts`, `env.ts`, `.env.example`, `vercel.json` |
| Testes | `apps/api/__tests__/{weeklyDigest,weeklyDigestDelivery,cronWeeklyDigestRoute}.test.ts`, `weeklyDigestClaim.emulator.test.ts`, `funnelCountRepositories.test.ts`; `packages/email/__tests__/{weeklyDigest,templates,previews,emailCopy}.test` |
| Documentação | `docs/{FORKING,SETUP,PRE-PRODUCTION,SECURITY,ROPA,SUBPROCESSORS}.md` |

## Contrato

`packages/sdk`, `apps/app` e `apps/web` não mudam. A rota só é chamada pelo agendador.

Código de erro novo: `WEEKLY_DIGEST_UNAVAILABLE`, em `apiErrors` nos 3 idiomas (paridade: 74 testes passando).

## Desvios do plano

- O merge do #113 mudou os números do `SECURITY.md`. Medido com os comandos do próprio documento, já com a rota
  nova: 98 arquivos, 71 com guard, 27 sem (o plano falava em 96, 69 e 27). Completei a tabela e a lista por grupo,
  que omitiam `ai`, `jobs`, `attachments` e três rotas de `entities`.
- `funnelCountRepositories.test.ts` precisou de mock de `server-only` e de `@/env`, porque o repositório da lista
  de espera importa os dois indiretamente.

## Atalhos deliberados

- Falha ao reservar o destinatário conta em `failed` sem linha de log própria; aparece só no contador de
  `weekly-digest-run`. Acrescentar um evento se a falha precisar ser diferenciada de recusa do provedor.
- O envio é sequencial, no máximo 5. Paralelizar só se o limite de destinatários subir.

## Tela ou componente novo

O e-mail é um template novo, sobre o `EmailLayout`, o `ActionButton` e a paleta dos outros e-mails. Tabela de dados
com duas colunas ("Na semana", "Semana anterior"), rótulo de cada métrica na linha de cima, sem componente
interativo, movimento ou biblioteca.

`sloplint.mjs packages/email/templates/weekly-digest.tsx --scope component`: 0 `FAIL`, 0 `REFLEX`, 0 `WARN`.

## Skills de design

- `ponytail` (full): reaproveitamento das contagens, da autorização de cron e do layout de e-mail.
- Não carregadas: `hallmark`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`, `anti-ui-slop`,
  `thinkui`/`thinkui-anti-slop`, `emil-design-eng`, `web-design-guidelines`, `mobile-native`, as de movimento,
  `ask-sonner` e `pick-ui-library`. A seção 11 do plano dispensou as de tela e de animação: é um e-mail de
  leitura, sem interação, que segue o desenho dos existentes. O gate de 6 perguntas não foi respondido.
- `break-ui`: não carregada. Os testes de render cobrem zeros, seções ausentes, várias moedas, moeda inválida,
  valor grande e virada de ano. Marca longa e largura de 320 px ficam para o `/test`.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test` | 32 de 32 tasks |
| `pnpm --filter api test` | 235 arquivos, 3315 testes |
| `pnpm --filter api test:emulator` (JDK 21) | 28 arquivos, 545 testes |
| `pnpm --filter @repo/email test` | 9 arquivos, 330 testes |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `email export --dir ../../packages/email/templates` (em `apps/email`) | exportou `weekly-digest` nos 3 idiomas |
| `next dev` na 3002 e `curl /cron/weekly-digest`, sem destinatários e sem segredo | `200 {"data":{"enabled":false}}` |

Nas três primeiras execuções do turbo, duas falharam por tempo em testes que o diff não toca
(`design-system/actionMenu`, `web/headerSession`). Os dois pacotes passaram quando rodados sozinhos, e a terceira
execução fechou verde. Nenhum e-mail foi enviado.

No Java padrão desta máquina (17) o `test:emulator` não roda; usei `JAVA_HOME` do Zulu 21.

## O que cada teste já mede

- As seis respostas da rota, com status e corpo, e log sem endereço (`cronWeeklyDigestRoute.test.ts`).
- Semana já enviada não conta nem envia; recusa de um não atinge o outro e devolve a reserva; falha de contagem
  não reserva; seções desligadas não consultam; idioma padrão e link (`weeklyDigestDelivery.test.ts`).
- Duas reservas simultâneas têm um vencedor contra o emulador (`weeklyDigestClaim.emulator.test.ts`).

## A verificar no `/test`

Roteiro completo na seção 19 do plano. Com mock ou sem medição até aqui:

- Rota de ponta a ponta com emulador e `RESEND_BASE_URL` falso: totais contra documentos gravados dentro, fora e
  no limite da semana; segunda chamada com `sent: 0`; um de dois endereços recusado; duas chamadas simultâneas.
- `NEXT_PUBLIC_DEFAULT_LOCALE=en` na API: assunto, corpo e link em inglês (reiniciar depois de mudar).
- Nenhum endereço no log da API nem nos documentos de `weeklyDigest`.
- Render em 1280, 375 e 320 px, com marca longa e `R$ 1.234.567,89` nas duas colunas, sem rolagem horizontal.
- Escuro: `prefers-color-scheme: dark` e a inversão automática do Chrome.
- `next build` da `apps/api`: só o `next dev` compilou a rota com o import novo de `@repo/shared`.

Sem infra, ninguém verifica: disparo pela Vercel, entrega em caixa real, janela de idempotência e limite de taxa
da Resend.

## Pendências de infra (só para o fork que liga)

`WEEKLY_DIGEST_RECIPIENTS`, `CRON_SECRET`, Resend com domínio verificado, `NEXT_PUBLIC_APP_URL` e, fora do
português, `NEXT_PUBLIC_DEFAULT_LOCALE` na `apps/api`. Nenhum índice ou regra nova do Firestore.

A base legal do resumo ficou marcada como `[FORK]` no registro 4 da `ROPA.md`.

## Bloqueios

Nenhum.

## Retrabalho: valores em tela estreita

O `/test` mostrou os valores de receita estourando a tabela do e-mail em 320 e 375 px. Só mudaram
`packages/email/templates/weekly-digest.tsx` e `packages/email/__tests__/weeklyDigest.test.tsx`.

| Mudança | Instrumento |
|---|---|
| Tabela com `table-layout: fixed`. As larguras de 50% vêm do `thead`, que é a primeira linha | HTML renderizado, no teste |
| Células de valor com `padding-right: 8px` e `overflow-wrap: anywhere` | HTML renderizado, no teste |
| Valores em `text-sm` (`0.875rem`, 14 px com raiz de 16 px) no lugar de `text-lg`, em qualquer largura | HTML renderizado, no teste |
| Valores monetários com espaço comum no lugar de U+00A0 e U+202F | HTML sem normalização, nos 3 idiomas, no teste |

O teste novo falhou nos 3 idiomas com o template anterior e passa com o atual.

Atalhos deliberados:

- A fonte menor vale também no desktop. Uma media query manteria 18 px nas telas largas, mas o suporte varia entre
  clientes de e-mail.
- Em `en`, o real sai sem espaço (`R$1,234,567.89`), então não há ponto de quebra entre símbolo e número. Se o valor
  não couber na coluna, o `overflow-wrap` parte o número.

Validação: `pnpm --filter @repo/email test` (9 arquivos, 333 testes), `pnpm check` (1929 arquivos, sem erro),
`pnpm turbo run typecheck --filter=...@repo/email` (2 de 2) e `sloplint` no template (0 `FAIL`, 0 `REFLEX`,
0 `WARN`). Não subi app nem abri o e-mail em navegador.

A verificar no `/test`:

- 320 e 375 px, nos 3 idiomas, com `R$ 1.234.567,89`, `US$ 1.234.567,89` e `CLP 123.456.789` nas duas colunas:
  `scrollWidth` igual à largura, número inteiro numa linha e colunas sem encostar. Quando houver quebra, ela deve
  cair entre símbolo e número.
- `en` com `R$1,234,567.89` em 320 px, pelo caso dos atalhos.
- 1280 px: a hierarquia entre rótulo e valor, agora os dois em 14 px.
- Cliente de e-mail real: o suporte a `overflow-wrap` e `table-layout` não foi medido.

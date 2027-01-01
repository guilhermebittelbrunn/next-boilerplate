# QA: erros do navegador no mesmo coletor

Branch `feat/client-error-reporting`. Medido em 2027-01-01. Nenhum critério reprovado. Ficaram sem verificação o limite
do Arcjet e os frames de Firefox e Safari. Uma afirmação do plano caiu (item 9), sem efeito no comportamento.

## Verificar no `/test`

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | Erro chega sem `digest` à página comum, à do admin e ao layout raiz | confirmado | Um `POST /client-errors` 204 e um evento em cada lugar: `/pt-br`, `/pt-br/admin`, `/pt-br/account` (layout raiz da app) e `/pt-br` da landing |
| 2 | Indicador no bundle, DSN fora; build vazio não chama a API | confirmado | Zero arquivos em `.next/static` das duas com a chave pública, o host do coletor, `SENTRY_DSN` ou `CLIENT_ERROR_REPORTING`. Com a variável vazia, nenhuma requisição nas três telas testadas e zero eventos |
| 3 | Erro de Server Component não se repete | confirmado | Um evento `platform=node` com `digest`, nenhuma chamada a `/client-errors` |
| 4 | Falha no SSR e no navegador dá dois eventos | confirmado | Um `node` com `digest` e um `javascript` com `runtime=browser` |
| 5 | Envio entre origens | confirmado | `OPTIONS` 204 e `POST` 204, com `content-security-policy` em modo de bloqueio e a origem da API em `connect-src` |
| 6 | Frames reais | confirmado | Dez frames, todos em `/_next/static/chunks/…`, com nomes minificados e `MessagePort.z`. Sem origem nem query. Nome de chunk com `%5B` passou no teste por curl |
| 7 | Repetição | confirmado | Três cliques: nenhuma requisição nova. Dez recargas: onze `POST` 204 no total e um evento |
| 8 | API desligada ou em 429 | confirmado | 429 e conexão cortada no painel, API parada na landing: botões funcionam, `unhandledrejection` vazio no painel |
| 9 | Chunk do SDK fora da carga inicial da home | derrubado | A home da landing carrega três chunks com o SDK, com e sem o envio. `clientLayout.tsx:7` importa o `apiClient` de forma estática. O envio soma 689 bytes (184 com gzip) ao JS da home |
| 10 | Tela de erro igual | confirmado | O diff não muda marcação nem texto. pt-br, en e es em claro, escuro e 390 px, sem rolagem horizontal |
| 11 | Firefox e Safari | impossível de medir aqui | Não há Firefox nem WebKit. O `jsc` do macOS produziu um stack real do JavaScriptCore, e o leitor devolveu os quatro frames e descartou `[native code]`. Isso não é o navegador |

Os itens marcados no `handoff.md` como "a verificar" são os mesmos.

Sobre o item 9: a premissa da decisão D12 do plano estava errada para a home. O comentário em
`apps/{app,web}/shared/lib/reportClientError.ts` diz que o import sob demanda mantém o SDK fora das páginas que nunca
quebram, e isso não vale para a home da landing. O comentário foi removido dos dois arquivos no fim desta etapa; o import sob demanda ficou. A medição "sem o envio" usou a branch com `global-error`,
`next.config.ts`, a action do SDK e `reportClientError` da `web` revertidos para a base.

Um detalhe do teto: o erro da sonda no layout raiz da app em `/pt-br` não gerou segundo evento depois do erro do
dashboard na mesma página, porque app, página, tipo e frame mais interno eram iguais. É a regra D1 funcionando.

## Exemplos do que chegou ao coletor

O evento do painel em `/pt-br/entities/edit/Zk3n9QpLm2XcV7abT4rY?token=…` trouxe `platform=javascript`,
`transaction=/pt-br/entities/edit/*`, tags `app=app` e `runtime=browser`, tipo `TypeError`, dez frames, sem `value`, sem
`release`, sem o e-mail da mensagem e sem o token. A requisição do navegador levava o id na página e nada da mensagem.

O relato montado à mão com e-mail no caminho, no tipo e no nome de função, `oobCode` na página e em um frame de
documento e um frame de extensão virou a linha `client-failed app=web page=/pt-br/u/*/* type=Error`, com um único frame.

## Testes automatizados

| Comando | Resultado |
|---------|-----------|
| `pnpm test:changed` | passou: `sdk` 29, `shared` 59, `api` 195, `app` 36, `web` 28, mais os pacotes de `scripts/` |
| `pnpm --filter {api,app,web,@repo/shared,@repo/sdk} typecheck` | 0 erros nos cinco |
| `pnpm check` | 2190 arquivos, sem apontamento |
| `vitest run __tests__/reportClientError.test.ts` (`web`, novo) | 3 de 3 |
| `vitest run __tests__/clientErrorReport.test.ts` (`shared`) | 10 de 10 |

Os dois testes novos ou alterados entraram antes do `test:changed`, e o código não mudou depois.

Ficou para o CI: a suíte completa, `test:emulator`, `e2e`, `coverage`, `visual` e os consumidores dos pacotes
(`--consumers` não foi usado porque a branch só acrescenta ao `@repo/sdk` e ao `@repo/shared`, sem mudar assinatura nem
retorno do que já existia).

### Testes criados

- `apps/web/__tests__/reportClientError.test.ts`: indicador desligado não carrega o cliente; ligado envia uma vez e
  engole a recusa.
- `packages/shared/__tests__/clientErrorReport.test.ts`, caso novo: `stack` que não é texto não lança e envia zero
  frames.

Nenhum teste da faixa cara. A entrega não toca Firestore, regras nem índices, e rota, proxy, schema e limpeza já têm
unitário.

### Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| `reportClientError` da `web` sem teste | fechada |
| Navegador, proxy e rota juntos | aberta como automação; medida à mão nesta etapa |
| `stack` que não é texto | fechada |
| `collector-failed reason=build` no caminho do navegador | fora de escopo: é o mesmo `sendEvent` do servidor |

## Impeccable audit

Só leitura. O detector não apontou nada. `PRODUCT.md` e `docs/product/` não existem no core, então o contrato foi
`docs/DESIGN.md`. O relatório não foi salvo pelo `audit-storage`, que grava arquivo no projeto.

| Tela | Acessibilidade | Performance | Tema | Responsivo | Integridade | Total |
|------|----------------|-------------|------|------------|-------------|-------|
| `PageRenderError` | 3 | 4 | 4 | 3 | 4 | 18/20 |
| `global-error` da app | 4 | 4 | 4 | 4 | 4 | 20/20 |
| `global-error` da web | 4 | 4 | 4 | 4 | 4 | 20/20 |

Contraste medido: texto do painel de erro 6,02 em claro e 7,32 em escuro; na tela global, título 17,76 e 16,31,
descrição 6,02 e 7,32, botão principal 6,17 e 7,59. Botões da tela global com 44 px de altura, anel de foco de 3 px no
Tab, nenhuma animação em execução. Nenhum P0 ou P1.

O `sloplint` deu dois FAIL 26a (sem `:focus-visible`) nos `global-error`. Derrubados: o anel vem do `Button` do design
system e apareceu na medição.

### Sugestões de design

Nenhuma veio deste diff.

- P2: no painel, o card do erro de página encosta na barra superior, sem respiro (`PAGE_BODY_CLASS` em
  `apps/app/shared/components/ui/pageLayout.ts:1` não tem espaçamento no topo e o `Container` sem `header` não
  acrescenta).
- P3: "Tentar de novo" tem 32 px de altura a 390 px (`apps/app/shared/components/ui/LoadErrorState.tsx:35-38`, `size="sm"`).
- P3: o painel de erro não tem título; a tela fica sem nenhum `h1`.

## Observado fora do escopo

Com a API parada e a pessoa logada, o painel entrou em `ERR_TOO_MANY_REDIRECTS`. O diff não toca em sessão nem no proxy
da app. A causa não foi investigada; a suspeita é o par `apps/app/lib/server/authSession.ts:35` (manda para o login) e
`apps/app/proxy.ts:303` (devolve quem tem cookie).

## Evidências

Os prints estão em `test/e2e/`, que o git ignora: `01` e `02` (comum, claro e escuro), `03` e `04` (admin), `05` (comum a
390 px, três idiomas), `06` a `08` (tela global da app) e `09` a `11` (tela global da landing). Só contas do seed
aparecem.

## Ambiente do e2e

As portas 3000, 3002 e 9099 apareciam em `lsof` por conexões de outro processo e não foram usadas. Subi, em portas
próprias: coletor falso em 9997, emuladores em 9197 (Auth), 8197 (Firestore) e 9297 (Storage) com JDK 21, `api` com
`next dev` em 4302 (e 4303 por trás de um proxy no teste de 429), `app` e `web` com `next build` e `next start` em 4300 e
4301. Nada foi reutilizado. Todos os processos foram encerrados por PID e as portas ficaram livres.

Para forçar os erros, coloquei sondas temporárias em cinco arquivos e em cinco arquivos novos da `app` e da `web`.
Reverti e apaguei tudo, junto com os `.next` gerados e o `firestore-debug.log`. Os dados ficaram só no emulador.

## Pendências de infraestrutura

- `SENTRY_DSN` nos três projetos da Vercel, disponível no build de `app` e `web`, com deploy novo.
- `NEXT_PUBLIC_API_URL` nos dois fronts e as duas origens em `CORS_ORIGIN`.
- `ARCJET_KEY` na API, para o limite por IP, e um teste do 429 depois de configurar.
- Conferir no coletor real um evento de cada front, inclusive de Safari e Firefox.

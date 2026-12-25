# QA: busca que enxerga a listagem inteira

Branch `feat/server-side-list-search`, 2026-12-23. A entrega passa: os testes estão verdes e nenhum defeito P0 ou P1 apareceu. Há três problemas menores, descritos em "Defeitos".

## Testes

| comando | resultado |
|---|---|
| `pnpm test` (inclui `test:emulator`, JDK 21) | 15 de 15 tarefas |
| `pnpm turbo run lint typecheck test` (arquivos finais) | 30 de 30 tarefas |
| `pnpm turbo run typecheck` | 15 de 15 |
| `pnpm check` | 1531 arquivos, sem erro |

| workspace | arquivos | testes |
|---|---|---|
| `api` | 188 | 2882 |
| `api`, emulador | 20 | 416 |
| `app` | 224 | 2016 |
| `web` | 55 | 502 |
| `design-system` | 24 | 317 |
| `sdk` | 8 | 43 |
| `internationalization` (paridade) | 8 | 74 |
| `auth` | 20 | 282 |
| `email` | 8 | 260 |
| `shared` | 8 | 128 |
| `next-config` | 3 | 78 |
| `security` | 3 | 65 |
| `analytics` | 4 | 58 |
| `e2e` (unitários) | 4 | 41 |
| `payments` | 3 | 19 |

Sem `--force`. O primeiro `pnpm check` reprovou a formatação dos testes que esta etapa escreveu; corrigi os arquivos e rodei de novo.

### Testes criados

- `apps/app/__tests__/entitiesListSearch.test.tsx`, três casos: cache zerado com busca ativa mostra carregando e não "Nenhum resultado"; "Carregar mais" dentro da busca usa o cursor; falha na página seguinte troca as linhas pelo erro. O primeiro caso falha se a condição `|| isLoading` for retirada (conferi retirando e restaurando).
- `apps/api/__tests__/searchTermsBackfillScript.test.ts`: o script percorre 250 registros em lotes de 100, 100 e 50, só grava com `--apply` e informa 0 na repetição.

Os dois usam mocks. Não criei teste novo de emulador: `entitySearch.emulator.test.ts` já cobre consulta, desempate, exclusão e restauração, e o backfill contra o emulador foi medido à mão. Rota, hooks, repositório, normalização e `Table` já tinham teste do `/develop`.

### Lacunas herdadas

| lacuna | veredito |
|---|---|
| Emulador não cobra índice composto | aberta, só um projeto Firebase real mostra |
| "Carregar mais" dentro da busca na tela | fechada (componente e e2e) |
| `resetQueries()` com busca ativa na tela | fechada (componente e e2e) |
| Paginação do backfill acima de 100 | fechada (unitário e emulador) |

## Verificar no `/test`

| # | item | veredito | o que foi medido |
|---|---|---|---|
| 1 | Troca de usuário com busca respondida | confirmado | esqueleto por 3 s (atraso injetado), sem linha anterior, "Nenhum resultado" só depois da resposta |
| 2 | Troca com a busca em voo | confirmado | linhas do usuário anterior a 0,6 de opacidade por cerca de 13 s, com 7 s de atraso injetado. A segunda requisição só saiu depois de a primeira responder; não investiguei o motivo |
| 3 | `pnpm seed` grava `searchTerms` | confirmado | 6 registros com termos, "acme" encontra "Acme Franchise" |
| 4 | Backfill acima de 100 | confirmado | 236 lidos, 230 pendentes, 230 gravados, depois 0; o excluído ganhou termos; `updatedAt` igual |
| 5 | 20, 20, 5 e teto de 300 | confirmado | 45 linhas únicas; "comprimento zulu" vazio com continuar, um clique traz 3 |
| 6 | Falha no "Carregar mais" | confirmado | erro no lugar das linhas, repetir traz as 20 |
| 7 | Erro na busca com 503 | confirmado, com ressalva | o erro some durante a nova consulta e voltam, esmaecidas, as linhas da última busca bem-sucedida. O foco vai para o `body` |
| 8 | Foco e redigitação | confirmado | foco fica no campo e volta a ele pelos dois botões. Redigitar em 120 ms mostra as linhas do termo anterior por cerca de 400 ms |
| 9 | Switch na busca | confirmado | alteração aparece na lista; recusa desfaz na busca e na lista |
| 10 | `searchTerms` não entra nem sai | confirmado | `PUT` só com o campo dá 400; com `enabled` junto, grava o `enabled` e ignora os termos; exportação sem o campo |
| 11 | Região de status | confirmado no DOM | "Carregando…", vazio, um anúncio final. Leitor de tela real: impossível de medir aqui |
| 12 | Temas, larguras, idiomas | confirmado | 48 capturas; overflow da página 0 em 390 px; nome de 255 caracteres quebra linha |
| 13 | Tela com `searchFields` | confirmado | `/admin/users`: "USER2" 1, "ser" 2, "zzz" vazio, limpar volta a 3 |
| 14 | Demais testes de emulador | confirmado | 20 arquivos, 416 testes |

Do handoff, fora dessa lista: o `next build` da `api` compilou e passou o TypeScript com o import `.mjs`, e parou na coleta de páginas por `Invalid environment variables` em `/auth/password/reset-request`. O build completo segue sem verificação.

## Critérios de aceite

O status por item está em [`criterios-aceite.md`](criterios-aceite.md): 22 ✅, 0 ❌, 3 🔒.

## Defeitos

Nenhum bloqueia. Não alterei código de produto.

1. **P2, foco perdido depois de "Tentar de novo" na busca.** `EntitiesListClient.tsx` monta o `LoadErrorState` só enquanto `!isSearchPending` (linhas 235 a 247), e o `Table` troca o bloco pelas linhas. O botão focado sai do DOM e o foco vai para o `body` (WCAG 2.4.3). Repro: fazer a busca falhar, focar "Tentar de novo", acionar.
2. **P2, linhas do usuário personificado anterior com a busca em voo.** `useListEntities.tsx:30` (`keepPreviousData`). Já registrado na revisão como decisão. Repro: atrasar `GET /entities`, digitar um termo e trocar o usuário no seletor do topo antes da resposta. O mesmo admin já via essas linhas, e os switches ficam desabilitados.
3. **P3, resultado antigo pisca ao limpar e redigitar em menos de 300 ms.** `EntitiesListClient.tsx:38-43`. Repro: buscar "zacarias", apagar e digitar "pagina" em seguida. Por cerca de 400 ms aparece "Zacarias Antigo" esmaecido sob o campo com "pagina". É o atalho que o handoff anotou, e é visível.

## Design

`/impeccable audit`, só leitura, sobre `EntitiesListClient.tsx` e `table.tsx`. Não há `PRODUCT.md`, então o contrato foi `docs/DESIGN.md`. O detector devolveu zero achados. Não gravei o arquivo de relatório próprio da skill; o resultado está aqui.

| dimensão | nota | motivo |
|---|---|---|
| Acessibilidade | 3/4 | foco perdido no defeito 1 |
| Desempenho | 4/4 | uma requisição por pausa, transição só de opacidade |
| Tema | 4/4 | contraste 6,02 no claro e 7,32 no escuro |
| Responsivo | 3/4 | em 390 px a tabela rola na horizontal (330 a 367 px), comportamento anterior a este diff |
| Integridade | 4/4 | componentes do design system, sem valor solto novo |

P0: 0. P1: 0. P2: o defeito 1 e a rolagem horizontal da tabela no celular. `sloplint`: 0 `FAIL`, 2 `REFLEX` já dispensados no handoff; a camada renderizada dele não rodou por falta do `puppeteer-core`. `critique` não rodou porque não há tela nova.

Medidas: campo com 36 px de altura e fonte de 16 px em 390 px; botão de limpar com 24 por 24 px; foco por Tab com anel de 3 px no X e em "Atualizar"; a transição para 0,6 de opacidade leva cerca de 180 ms e continua com movimento reduzido, quando o ícone de atualizar gira em 3 s. Na lista o elemento que vence é a tabela, com "Novo" como único acento; no vazio e no erro, o bloco central.

## Evidências

Observado no navegador, com atraso, 503 e registro de requisições feitos por um proxy local entre o app e a API. As capturas ficam em `test/e2e/` (ignoradas pelo git). Enviei 11 ao board: busca com resultado, listagem e erro em claro e escuro, sem resultado e continuar em 390 px nos dois temas, e carregando no claro.

## Ambiente

- Subi: emuladores (Auth 9919, Firestore 8871, Storage 9929, UI 4171, hub 4471, logging 4571, websocket 9171), `api` em 3713, proxy em 3712, `app` em 3710.
- Editei `firebase.json` para essas portas e restaurei ao fim.
- Havia um emulador de outra sessão na 8080. Não usei nem derrubei.
- Ao fim derrubei só o que subi, por PID, e as dez portas ficaram livres. Fechei as duas sessões do `agent-browser`.
- Os dados (cerca de 600 registros e um registro renomeado) viveram só no emulador e sumiram com ele. Nenhuma conta em projeto real.

## O que não foi medido

- Índice composto publicado e 503 real do Firestore.
- Leitor de tela e teclado virtual em aparelho real.
- Modo de produto `simple`.
- `pnpm e2e`: usa a porta 8080 fixa, ocupada. Nenhum spec dele usa a busca da listagem.
- `next build` completo da `api`.

## Pendências de infra

1. Publicar o índice novo de `entity` e esperar ficar pronto, antes do deploy.
2. Subir a API antes do app.
3. Rodar `backfill-search-terms` depois do deploy e repetir o dry-run até informar 0.

Roteiro em `docs/PRE-PRODUCTION.md` §1.13.

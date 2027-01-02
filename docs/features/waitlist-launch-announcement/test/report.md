# Relatório de teste: aviso de lançamento para a lista de espera

Veredito: aprovado. Nenhum P0 ou P1. Fica um P2 de foco de teclado e alguns P3, descritos abaixo.

Branch `feat/waitlist-launch-announcement`, commit `00ae4a03`. O `review` já estava fechado. Nada foi commitado; os
testes novos estão no working tree.

## Testes

`pnpm test:changed`, com JDK 21, comparando com `origin/main` (`42fac792`), 68 arquivos:

| Passo | Resultado |
|---|---|
| `@repo/email` | 347 passaram |
| `@repo/internationalization` | 48 passaram |
| `@repo/sdk` | 30 passaram |
| `api` | 2591 passaram |
| `app` | 1124 passaram |
| pacotes de `scripts/` | passou |
| emulador (relacionados) | 4 falharam na primeira vez, 66 de 66 na repetição |

As 4 falhas foram do ambiente: o emulador de Storage desta etapa caiu no meio (`ENOENT` num blob de
`$TMPDIR/firebase/storage`, diretório que outros emuladores da máquina também usam). Subi os emuladores de novo com
`TMPDIR` próprio e repeti só esse passo, com os mesmos argumentos.

Depois disso entrou mais um teste de componente. Rodei só o arquivo dele:
`pnpm exec vitest run __tests__/waitlistSection.test.tsx`, 18 de 18.

`pnpm --filter api typecheck`, `pnpm --filter app typecheck` e `pnpm check` (2213 arquivos) passaram.

Ficou para o CI: os consumidores dos pacotes alterados (`@repo/analytics`, `@repo/auth`, `@repo/design-system`,
`@repo/email`, `@repo/sdk`, `@repo/shared`, `api`, `app`, `e2e`, `web`), a suíte completa, `coverage` e o `e2e`.

Para o emulador usar portas livres, editei `firebase.json` (8480 e 9599) com `git update-index --assume-unchanged` e
restaurei depois de cada rodada.

## Testes criados e nível escolhido

| Arquivo | O que entrou | Por que neste nível |
|---|---|---|
| `apps/api/__tests__/launchNotice.emulator.test.ts` | commit repetido em `start` e em `claimLaunchNotice`; janela de 16 h; `startDeletion` com reserva viva; `settle` de quem saiu e reserva `gone`; saída pelo link do aviso | São transação, `Timestamp` gravado e consulta por hash. Com repositório simulado o teste passaria sem provar nada |
| `apps/api/__tests__/launchNoticeRoutes.test.ts` | personificação nas três escritas; `401` e `403` na pré-visualização | Rota com repositório simulado já prova o guard |
| `apps/api/__tests__/launchNoticeRun.test.ts` | segunda página e cursor recuado em 60 s | Lógica do laço, sem infra |
| `apps/app/__tests__/waitlistSection.test.tsx` | sem seletor de idioma quando há um idioma publicado | Componente em `jsdom` |

## Lista "Verificar no `/test`"

| # | Item | Veredito | O que foi medido |
|---|---|---|---|
| 1 | Commit com resposta perdida | confirmado | Transação repetida no emulador: `claimed` nas duas, outro hash `handled`; `start` devolve a própria reserva |
| 2 | Interromper e retomar | confirmado | API morta com o 3º pedido preso; um pedido por endereço, 4 `sent`, 1 `unconfirmed` |
| 3 | Lote e retomada | confirmado | 50 enviados e 10 restantes; com a janela recuada, mais 10; 60 endereços e 60 chaves únicas |
| 4 | Cron com a janela gasta | confirmado | `{"active":false}`, sem pedido novo |
| 5 | Clique e cron, dois `POST` | confirmado | `200` e `409`; 5 rodadas de clique com cron, 3 e-mails em cada; dois crons, um ativo |
| 6 | `DELETE` durante e depois | confirmado | `409` com reserva viva e com gente faltando; `204`, 0 entradas, 0 jobs |
| 7 | Sair pelos dois links | confirmado | Os dois documentos somem; as duas telas de saída abriram e concluíram |
| 8 | Sair e entrar durante o envio | confirmado, com ressalva | Quem saiu não recebeu. Quem entrou ficou em "Faltam" (19 enviados, 1 restante) e recebeu no cron seguinte |
| 9 | `429`, `403`, `422`, `500` | confirmado | Também `401` e `400`. `429`, `401` e `403`: 1 pedido, 0 falhos. `422` e `400`: 3 falhos e parada. `500`: 2 pedidos com a mesma chave, 1 `unconfirmed` e parada |
| 10 | Lote em 60 s com `after()` | confirmado no build local | `POST` respondeu em 92 ms; 50 envios em 30,0 s com `next start`. O corte da Vercel não dá para medir |
| 11 | Pré-visualização sob CSP | confirmado | Build de produção do app, `frame-src` só com a origem do emulador, `iframe` renderizou, nenhum `securitypolicyviolation` |
| 12 | Personificação | confirmado | `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` nas três escritas; nada mudou |
| 13 | Variáveis ausentes | confirmado | Tabela abaixo |
| 14 | Telas, foco e toque | confirmado, com achados | Sem overflow nos três idiomas, dois temas, 390 e 1440 px. Foco se perde depois de enviar e de apagar. Seletor de idioma com 36 px |
| 15 | `/impeccable audit` | feito | 18/20, abaixo |

Os itens da seção "A verificar no `/test`" do `handoff.md` estão todos cobertos pela tabela.

| Sem | Na tela | `preview` | `test` | `POST` | cron |
|---|---|---|---|---|---|
| `RESEND_TOKEN` | "Configure a Resend na API para enviar o aviso." | 200 | 503 `EMAIL_NOT_CONFIGURED` | 503 `EMAIL_NOT_CONFIGURED` | 200 inativo |
| `NEXT_PUBLIC_WEB_URL` | botão desabilitado e frase da variável | 503 | 503 | 503 | 200 inativo |
| `NEXT_PUBLIC_APP_URL` | botão desabilitado e frase da variável | 503 | 503 | 503 | 200 inativo |
| `CRON_SECRET` | frase da variável; confirmação travada | 200 | 200 | 503 | 503 `CRON_NOT_CONFIGURED` |

Os `503` sem código na tabela são `WAITLIST_LAUNCH_NOTICE_UNAVAILABLE`.

## Navegador

App e API em build de produção, `agent-browser`, sessão própria.

A home do admin foi medida nos estados pronta, enviando, aguardando o próximo lote, parada por cota, parada pelo
provedor, concluída com falha, removendo e com números grandes (1.234.567 e 98.765), em três idiomas, claro e escuro,
390 e 1440 px. Em nenhuma combinação houve rolagem horizontal, elemento fora da tela ou texto cortado. O que vence a
tela é a faixa com os três números do envio.

Os diálogos cabem em 390x844 (358 px de largura, até 778 px de altura em es). Em 667x375 o de envio rola (650 px de
conteúdo em 343) e o botão de confirmar fica a 335 px do topo.

Três cliques em confirmar geraram um `POST`. Com a lista apagada por fora, confirmar mostrou o toast de
`WAITLIST_EMPTY` traduzido nos três idiomas. Com a pré-visualização falhando, o diálogo mostra "Tentar de novo" e trava
teste e confirmação; a nova tentativa carregou. Com a releitura do resumo falhando, a seção mostra o estado de erro e o
diálogo aberto fecha junto com os botões.

O menor contraste medido no texto da seção e dos diálogos foi 5,76 no claro e 4,8 no escuro (botão "Apagar lista" do
diálogo). Com `prefers-reduced-motion`, o diálogo mantém a animação de entrada de 0,24 s; `globals.css` zera escala e
deslocamento, e o diff não adiciona animação.

Enviei 10 prints ao board. Há mais em `test/e2e/`, que o git ignora.

## Impeccable (`audit`)

| Dimensão | Nota | Achado principal |
|---|---|---|
| Acessibilidade | 3 | foco perdido depois de enviar e de apagar |
| Performance | 4 | releitura a cada 5 s só enquanto há execução |
| Tema | 4 | tokens; o branco do `iframe` é o fundo do e-mail |
| Responsivo | 3 | alvos de 36 px |
| Integridade | 4 | detector sem achados nos cinco `.tsx` |

Total 18/20. `sloplint` repete o que o `review` já tinha dispensado (1 FAIL 26a, 2 REFLEX); o modo renderizado não rodou
por falta de `puppeteer-core`. Não rodei `critique`.

Nenhum P0 ou P1.

## Sugestões de design

Não bloqueiam.

- **P2, foco de teclado.** Em `/admin`, abra "Enviar aviso" e confirme: o diálogo fecha e `document.activeElement` vira
  `BODY`, porque o botão que abriu some. O mesmo acontece depois de confirmar "Apagar lista", com o botão desabilitado.
  Quem usa teclado volta para o começo da página (WCAG 2.4.3). Correção provável: mover o foco para o título da seção em
  `SendLaunchNoticeDialog.tsx` e `DeleteWaitlistDialog.tsx`.
- **P3, Escape dentro da pré-visualização.** Com o foco no `iframe` (Tab a partir do seletor de idioma, ou um clique no
  e-mail), Escape não fecha o diálogo. Tab sai do quadro e Escape volta a funcionar.
- **P3, alvo de toque.** Botões e seletor de idioma têm 36 px de altura, o padrão do design system. Passa em WCAG 2.5.8
  (24 px) e fica abaixo dos 44 px recomendados para celular.

## Observações fora do escopo

- A tela de saída da `apps/web` diz "você não recebe o aviso de lançamento" e "Não enviaremos o aviso de lançamento",
  inclusive para quem chegou pelo link do próprio aviso.
- `DELETE /waitlist` com a lista já vazia responde `204` e grava outro evento de auditoria. A tela não oferece esse
  caminho, porque o botão fica desabilitado.
- Um `400` ou `422` causado pela conta, e não pelo endereço, deixa até 3 pessoas como falhas definitivas por execução. O
  `review` já tinha apontado; o comportamento foi confirmado com o provedor falso.

## Lacunas do `review.md`

| Lacuna | Situação |
|---|---|
| Personificação nas rotas novas | fechada |
| Layout, tema e foco | fechada no navegador; sem teste automatizado novo |
| Resend real | fora de escopo, depende de conta |
| Repetição de `claimLaunchNotice` e `start` | fechada |
| `acquire()` com janela gasta e nova | fechada |
| `startDeletion()` com reserva viva no emulador | fechada |
| `settle()` de quem já saiu | fechada |
| `leaveByTokenHash` com o hash do aviso | fechada |
| Segunda página e cursor | fechada |
| `401` e `403` na pré-visualização | fechada |

## Ambiente

No começo, 3410 a 3412, 3499, 8480, 9499, 9599, 4600 e 4700 estavam livres.

| Subi | Porta |
|---|---|
| Emuladores de Auth, Firestore e Storage, projeto `demo-next-boilerplate`, `firebase.json` fora do repositório | 9499, 8480, 9599 (hub 4600) |
| API, build de produção (e `next dev` no teste das variáveis) | 3412 |
| App, build de produção | 3410 |
| Landing, `next dev` | 3411 |
| Provedor de e-mail falso, via `RESEND_BASE_URL` | 3499 |

Tudo foi derrubado e as portas ficaram livres. Quando o emulador caiu, o processo Java do Firestore ficou órfão na 8480;
era o meu e foi encerrado. Outra execução passou a usar 8080 e 9199 durante a etapa, e não mexi nela. Não usei conta nem
serviço real. Os dados ficaram só nos emuladores.

Os builds de `apps/api` e `apps/app` deixaram `.next` apontando para o emulador (ignorado pelo git). Rode o build de
novo antes de um `next start`.

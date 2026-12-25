# Resumo semanal do produto por e-mail: relatório de teste

Segunda rodada, em `feat/admin-weekly-digest` (`eac3a4ff`), depois do retrabalho da tabela e da segunda revisão.

**Veredito: aprovado.** A tabela não estoura mais em 320, 375 nem 1280 px. Fica uma limitação P2 que não bloqueia:
em inglês, um valor grande em tela de 320 ou 360 px pode partir no meio do número.

## Limitação aberta

**P2: número partido no meio em inglês.** O `Intl` em `en` não põe espaço entre o símbolo e o número (`R$1,234,567.89`,
`$1,234,567.89`), então a célula não tem onde quebrar e o `overflow-wrap: anywhere` corta o número. O valor continua
inteiro e legível em duas linhas, sem sobrepor a coluna vizinha. No e-mail que saiu pela rota, em 320 px, apareceu como
`R$1,234,567.` / `89` e `$1,234,567.8` / `9`.

Menor valor que parte, medido com a sequência `1234…` de dígitos:

| Largura | `en` | `pt-br` e `es` |
|---|---|---|
| 320 | `MX$12,345.00`, `R$123,456.00`, `$1,234,567.00`, `€1,234,567.00` | 8 dígitos inteiros (`CLP`: 10) |
| 360 | `MX$1,234,567.00`, `R$12,345,678.00`, `$123,456,789.00` | 10 dígitos inteiros (`CLP`: 12) |
| 375 | `MX$8,888,888.00`, `R$123,456,789.00`, `$1,234,567,890.00` | 10 dígitos inteiros (`CLP`: não parte até 12) |

Ajuste testado só no DOM: inserir U+200B entre o símbolo e o número em `formatMoney`
(`packages/email/templates/weekly-digest.tsx:68`). Com ele, os valores de `route-en` e do caso extremo em 320 px deixaram
de partir no meio do número, e a largura ficou em 320. Não mudei o código de produção.

## Verificar no `/test`

| # | Item da segunda revisão | Veredito |
|---|---|---|
| 1 | 320 e 375 px, 3 idiomas, `R$`, `US$` e `CLP` de sete a nove dígitos nas duas colunas: sem rolagem, colunas sem encostar, quebra só entre símbolo e número | confirmado em `pt-br` e `es`. Em `en`, a parte de largura e de colunas está confirmada, e a da quebra foi derrubada em 320 px (acima) |
| 2 | `R$1,234,567.89` e `MX$1,234,567.89` em 320 px não estouram a tabela; se o número partir, registrar a partir de quantos dígitos | confirmado que não estouram. Partem: `R$` a partir de 6 dígitos, `MX$` a partir de 5 |
| 3 | 1280 px: rótulo e valor distinguíveis, os dois em 14 px | confirmado: rótulo em peso 500, valor em 600, separados por linha própria |
| 4 | Escuro com o tamanho novo | confirmado: `prefers-color-scheme: dark` não muda nenhuma cor, e com a inversão forçada do Chrome os textos continuam legíveis |
| 5 | `overflow-wrap` e `table-layout` num cliente de e-mail real | impossível de medir sem caixa de entrada |

Os itens 1 a 6 da primeira revisão (rota e build) foram medidos de novo nesta rodada. Todos confirmados.

## O que foi medido no layout

Renderizei o template com `render()` e abri o HTML no `agent-browser`. Casos: valores extremos em seis moedas, 8 a 10
dígitos, tudo zero, seções desligadas e os dados de preview, nos 3 idiomas, além dos três e-mails capturados da rota.
Marca de 55 caracteres em todos. Larguras 320, 375 e 1280.

- `scrollWidth` igual à largura da janela em todos os casos, e nenhum texto passou da própria célula.
- Menor folga entre o fim do texto da esquerda e o começo do da direita: 8,2 px.
- Controle: o template anterior ao retrabalho, com os mesmos dados, chegou a 478 px de largura em 320 px, com as colunas
  encostadas. O método pega o defeito.
- Botão com 41 px de altura, 58 px quando o rótulo em espanhol quebra em 320 px.
- Contraste no claro: título 6,16:1, rótulo e valor 17,76:1, texto secundário 6,02:1, botão 6,44:1.

## Rota de ponta a ponta

API em `next dev` na 3002, emuladores e um Resend falso local. O código da rota não mudou desde a primeira rodada
(só o template e o `pnpm-lock.yaml`), e medi de novo assim mesmo.

- Totais contra documentos gravados dentro, fora e nos limites da semana de 14 a 20 de dezembro: cadastros 3/2,
  assinaturas 1/1, compras 1/1, lista 3/2 e `R$`, `US$`, `CLP` de 123456789 unidades mínimas em cada semana.
- Sem destinatários: `200 {"data":{"enabled":false}}`, com e sem segredo. Sem cabeçalho ou com segredo errado:
  `401 CRON_UNAUTHORIZED`. Sem segredo: `503 CRON_NOT_CONFIGURED`. Só inválidos: `503 WEEKLY_DIGEST_UNAVAILABLE`. Sem
  Resend: `503 EMAIL_NOT_CONFIGURED`.
- Segunda chamada: `sent: 0`, `skipped` igual ao total. Duas simultâneas: dois pedidos no total.
- Um de dois endereços recusado: `sent: 1, failed: 1`, depois `sent: 1, skipped: 1`, com a mesma chave de idempotência
  para o recusado.
- Reserva dentro da validade: pulado. Reserva vencida: `sent: 1`.
- Seis válidos e um inválido: `sent: 5`, log `invalid=1 overLimit=1`.
- Nenhum endereço no log da API nem nos documentos de `weeklyDigest`.
- Assunto e remetente com o nome do produto; `en` e `es` com assunto e link no idioma.
- `next build` da `apps/api` com credenciais fictícias: compila e lista `ƒ /cron/weekly-digest`.

## Cobertura e gates

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test test:emulator --concurrency=2` (JDK 21) | 37 de 37 tasks |
| dentro dele: `api` | 238 arquivos, 3372 testes; emulador 29 arquivos, 550 testes |
| dentro dele: `@repo/email`, `@repo/internationalization` | 333 e 84 testes |
| dentro dele: `app`, `web` | 2246 e 552 testes |
| dentro dele: lint | 1933 arquivos, sem erro |
| dentro dele: `//#test:scripts` | 153 de 153 |
| `pnpm test` (root) | 20 de 20 tasks |

A primeira execução, com `--concurrency=3` e a máquina em carga 37, teve um timeout de 20 s em
`apps/app/__tests__/entitiesListSelection.test.tsx`, que o diff não toca. Na segunda, com carga menor, a suíte de
`apps/app` passou inteira. Os pacotes que não mudaram entre as duas vieram do cache.

Não criei testes. O retrabalho já trouxe o teste da tabela, e o número partido depende de cálculo de layout, que o
ambiente do Vitest não faz. Nenhum teste de faixa cara: a disputa da reserva já tem teste contra o emulador.

### Lacunas herdadas da revisão

| Lacuna | Veredito |
|---|---|
| Reserva vencida permite nova tentativa | fechada |
| `release` que falha | fechada |
| `env-doctor` com destinatários inválidos | fora de escopo |
| Nenhum teste recusa chave repetida nos `.env.example` | aberta, e não é desta feature |

## Impeccable (audit, só leitura)

| Dimensão | Nota | Motivo |
|---|---|---|
| Acessibilidade | 3 | contraste e semântica da tabela corretos; o título é um parágrafo, sem cabeçalho |
| Performance | 4 | sem imagem nem animação |
| Tema | 3 | cores vêm de `emailBrand`; sem tema escuro próprio, como os outros e-mails |
| Responsivo | 3 | sem estouro; número partido em `en` |
| Integridade | 4 | mesmo layout dos demais e-mails |
| Total | 17/20 | |

Sem P0 nem P1. O detector apontou `line-height` de 0,06, o mesmo achado da primeira rodada na `div` oculta do texto de
preview (falso positivo). `sloplint` com 0 `FAIL`, 0 `REFLEX`, 0 `WARN`. Não gravei o relatório da skill no projeto e não
rodei o `init` que ela sugere.

Sugestões de design (não bloqueiam):

- P2: o ponto de quebra entre símbolo e número em `en`, descrito acima.
- P3: marcar o título como cabeçalho e levar o botão a 44 px (valem para todos os e-mails).

## Evidências e ambiente

Prints em `test/e2e/` com prefixo `r2-`, ignorados pelo git. Enviei 12 ao board: `pt-br`, `en` e `es` em 320 px, `pt-br`
em 375 e 1280 px e o caso de zeros, cada um em claro e com a inversão forçada do Chrome.

Subi, em portas que estavam livres: emuladores (9099, 8080, 9199, 4001), API na 3002, Resend falso na 4777, servidor
estático na 4778 e duas sessões do `agent-browser`. Não reutilizei serviço de ninguém. Derrubei o que subi, e as portas
ficaram livres.

Nenhum e-mail saiu: token fictício e `RESEND_BASE_URL` local, projeto `demo-next-boilerplate` em memória e endereços
`@example.com`. Apaguei o diretório temporário com o segredo descartável. Ficou o `.next` da `apps/api`, gerado com
valores fictícios e ignorado pelo git.

## Pendências de infra (só para o fork que liga)

`WEEKLY_DIGEST_RECIPIENTS`, `CRON_SECRET`, Resend com domínio verificado, `NEXT_PUBLIC_APP_URL` e, fora do português,
`NEXT_PUBLIC_DEFAULT_LOCALE` na `apps/api` antes do build. Sem índice nem regra nova.

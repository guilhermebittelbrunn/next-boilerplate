# QA: comparação de telas do design system (terceira rodada)

Resultado: aprovado, sem defeito de código. A segunda rodada tinha ficado bloqueada por falta de medição. Desta vez a
comparação completa rodou cinco vezes sem diferença, e os critérios 3 e 8 foram medidos. Ficam dois itens 🔒: o job
`visual` no runner do GitHub (10) e a linha completa do gate (14), que só a PR prova.

A rodada foi feita sobre `b0dd52a3`, já com a `main` trazida por merge. No `ci.yml`, o merge só subiu de 15 para 25 min
o teto dos jobs `verify`, `coverage` e `generator`. O job `visual`, o `visual-changed` e o filtro do `changes` ficaram
inteiros.

## Comparação completa

`pnpm visual` literal, com um worker e a porta padrão do contêiner (3030).

| Execução | Saída | Testes | Duração |
|----------|-------|--------|---------|
| 1 | 0 | 85/85 | 502 s |
| 2 | 0 | 85/85 | 495 s |
| 3 | 0 | 85/85 | 503 s |
| 4 | 0 | 85/85 | 510 s |
| 5 | 0 | 85/85 | 519 s |

Os 85 são 4 de `setup` e 81 capturas. Em 405 comparações não houve diferença, então `threshold` 0,02 com
`maxDiffPixels` 0 não gerou alarme falso neste Mac. Depois de cada execução não havia contêiner do Playwright nem
processo nas portas do app, da API, do contêiner e dos emuladores. A execução seguinte começou todas as vezes.

A segunda rodada levou de 40 s a 1,7 min por captura, com load entre 15 e 80. Agora cada uma levou cerca de 6 s.

## Mudanças de propósito

Uma execução completa com duas trocas temporárias: `--border` do bloco `.dark` igual a `--card`, e uma linha a mais na
seção `typography`. Saída 1, 16 capturas com diferença e 69 testes passando, em 555 s.

| Variação | O que falhou |
|----------|--------------|
| `light` | `typography` |
| `mobile` | `typography` |
| `dark` | `typography`, `tokens`, `page-header`, `settings-section`, `navbar`, `form-container`, `metric-strip`, `ds-badge`, `ds-card`, `ds-table`, `ds-feedback`, `ds-disclosure`, `ds-misc`, `ds-catalog` |

`typography` no claro passou de 951x315 para 951x359. Abri a diferença de `ds-card` no escuro: ela marca o contorno do
cartão e as duas linhas divisórias, sem mudança no texto. O `report.mjs` sobre essa execução saiu com 0, gravou
`changed=14` e a lista das seções.

## Lista "Verificar no /test"

| # | Item | Veredito |
|---|------|----------|
| 1 | Contêiner depois de `pnpm visual`, e a execução seguinte | confirmado para saída 0 (terceira rodada), interrupção e teto estourado (segunda) |
| 2 | Encerramento em Docker nativo no Linux | 🔒 sem máquina Linux |
| 3 | Servidores depois de um sinal externo | confirmado que ficam (segunda rodada), não repetido |
| 4 | Comparação completa sem diferença | confirmado, 81 de 81 |
| 5 | Ruído em cinco execuções | confirmado, nenhuma diferença |
| 6 | Critérios 3, 8 e 9 | confirmados |
| 7 | Cache do gate | confirmado (segunda rodada) |
| 8 | Itens que só a PR prova | 🔒 sem PR |

Sobre o item 3: na segunda rodada, depois de um `kill -INT` no grupo, `api`, `app`, `web` e os emuladores seguiam nas
portas 30 s depois, e o contêiner saiu. O sinal não veio de um terminal, e não testei o mesmo no `pnpm e2e`, que usa as
mesmas entradas de servidor. O `SETUP.md` só promete a saída do contêiner. Quem interromper a suíte deve conferir as
portas.

## Testes e gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1979 arquivos, sem correções |
| `pnpm --filter e2e typecheck` | sem erro |
| `pnpm test:changed` | `e2e` 9 arquivos, 67/67; `scripts/` de `vercel-provision` 47/47, `production-smoke` 72/72 e `env-doctor` 48/48 |
| `pnpm turbo run lint typecheck` | 17/17 tasks, sem cache |
| `pnpm --filter e2e exec playwright test --list` | 47 testes em 11 arquivos |

O `test:changed` comparou 112 arquivos com `origin/main` (`914bb6d5`) e escolheu o `e2e` inteiro e os pacotes de
`scripts/`. A suíte completa, o `test:emulator` e o `pnpm e2e` ficam com o CI. O diff não toca tradução, então a
paridade de i18n não se aplica.

Não criei teste novo. Os três da primeira rodada cobrem o que dá para provar sem Docker, e nenhum teste da faixa cara
entrou no repositório.

### Lacunas herdadas

| Lacuna | Situação |
|--------|----------|
| `report.mjs`, filtro `appearance` e referência órfã sem teste | fechadas na primeira rodada |
| Comparação completa e cinco rodadas | fechada nesta rodada |
| Ciclo de vida do contêiner sem teste automatizado | aberta, só se prova com Docker |
| Job `visual` no runner do GitHub | aberta, depende da PR |
| Seção `feature-flag` fora da comparação | fora de escopo, documentada no `SETUP.md` |

## Escopo que não se aplica

O diff não toca tela do produto, então não usei `agent-browser` nem `/impeccable`, e não há print para enviar.

## Ambiente

As portas estavam livres no começo, e tudo que subiu foi pelo `pnpm visual`: contêiner, emuladores e os três apps. Cada
execução derrubou o que subiu, e não precisei encerrar processo na mão. No fim, as portas 3000, 3001, 3002, 3030, 3102,
3330, 8080, 9099, 9199, 4001, 4400 e 4500 estavam vazias e não havia contêiner da imagem do Playwright. Os contêineres
`comanda10-*`, de outro projeto, continuam de pé e não foram tocados.

As trocas em `globals.css` e no `page.tsx` do playground foram revertidas com `git checkout`. Nenhum PNG novo ficou em
`references/`. Não criei conta fora do emulador.

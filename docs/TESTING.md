# Testes: o que rodar em cada etapa

Cada etapa roda só os testes que alcançam o que a branch mudou. A suíte completa é do CI, que a executa em toda PR
numa máquina só dela. Este documento diz qual comando usar, o que ele deixa de fora e o que falta para o tempo cair
mais.

## Qual comando, em cada momento

| Momento | Comando | Quem roda |
|---------|---------|-----------|
| Escrevendo código | `pnpm --filter <workspace> exec vitest run __tests__/<arquivo>` | `/develop` |
| Antes de entregar a etapa | `pnpm test:changed`, uma vez, com o código pronto | `/test` |
| PR aberta | `pnpm turbo run lint typecheck test test:emulator` e o job `e2e` | CI |
| Antes da entrega do produto | a suíte completa e o e2e, na `main` | `/deliver` |

Rodar a suíte completa na máquina de desenvolvimento só faz sentido quando não há CI, ou para investigar uma falha
que o CI mostrou e o `test:changed` não.

## O que o `pnpm test:changed` faz

Compara a branch com o ponto em que ela saiu de `origin/main`, somando o que ainda não foi commitado, e decide por
workspace:

| O que mudou | O que roda |
|-------------|------------|
| Arquivo de um workspace | `vitest related` com os arquivos **dele** |
| `package.json`, `tsconfig.json`, configuração ou setup do Vitest do workspace | A suíte inteira do workspace |
| O lockfile sozinho ou com o `package.json` da raiz, ou a configuração do Vitest da raiz | Todas as suítes |
| Repositório, regras, índices ou `*.emulator.test.ts` da API | Os testes de emulador relacionados (exige JDK 21) |
| Algo em `scripts/` | Os testes dos scripts |
| Só documentação | Nada |

Opções: `--dry-run` mostra o plano sem rodar, `--base=<ref>` troca a base e `--consumers` inclui quem consome um
pacote alterado.

### O que ele não cobre

Quando um pacote muda, os testes dos apps que o consomem ficam de fora e aparecem na saída em "Ficou para o CI".
O motivo é o tamanho: quase todo teste da `api` e da `app` importa o dicionário ou os tipos do SDK, e seguir essas
importações selecionava 2.816 dos 3.519 testes da API e 1.724 dos 2.281 da `app`. Se a mudança altera o
**comportamento** do pacote, use `--consumers`.

Um `test:changed` verde não substitui o CI. O merge continua dependendo do check da PR.

## Quanto demora

Medido em 30/12/2026, num Mac de 8 núcleos e 16 GB, na mesma branch (`feat/organization-admin-role`, que toca SDK,
API, app, i18n e regras do Firestore):

| Execução | Tempo | Resultado |
|----------|-------|-----------|
| `pnpm turbo run test test:emulator --force` | 6 min 10 s | 1 teste da `app` estourou os 20 s de limite |
| `pnpm test:changed` | 1 min 34 s | tudo passou |

O teste que estourou o limite passa em 3,5 s quando roda sozinho: a falha é de disputa por CPU, não do código. A
máquina tinha outros comandos leves rodando durante a medição da suíte completa. Como ela parou na falha, 6 min 10 s
é um piso.

Nas suítes completas, as mais demoradas foram `app` (4 min 9 s), `api` (2 min), `web` (1 min 40 s), `generators`
(1 min 28 s), `email` (1 min 3 s) e `design-system` (55 s). Elas rodam em paralelo, então os tempos não se somam.

## Vários cards ao mesmo tempo

O limite de `stageTimeoutMinutes` no [`.kanban/board.yml`](../.kanban/board.yml) é de 90 minutos; o padrão do board é
45. Nas 74 execuções do `/test` entre 23 e 30/12/2026, 27 morreram sem relatório, e 24 delas tinham entre 42 e 45
minutos. A taxa de falha acompanhou a quantidade de execuções simultâneas na máquina:

| Execuções simultâneas | Falhas |
|-----------------------|--------|
| 1 | 0 de 12 |
| 2 | 9 de 29 |
| 3 | 6 de 10 |
| 4 | 12 de 23 |

Numa máquina de 16 GB, deixe o runner com uma ou duas vagas. O `test:changed` usa metade dos núcleos por padrão;
`VITEST_MAX_WORKERS` muda isso.

## Próximos passos

1. **Feito:** `pnpm test:changed`, prazo de 90 minutos e suíte completa só no CI.
2. **Cache do Turborepo compartilhado entre worktrees.** Cada card abre um worktree com cache vazio e refaz o que
   outro card já fez. Apontar todos para um `--cache-dir` comum evita isso. Antes, é preciso confirmar que duas
   execuções simultâneas gravam nele sem se corromper.
3. **Pilha com portas próprias por card**, como o `pnpm stack:up` do agent-board. Hoje dois cards disputam as portas
   3000 a 3002 e as dos emuladores. Dirigir o browser consumiu em média 7 minutos por execução do `/test`, e parte
   disso é espera por ambiente.
4. **Encurtar as suítes lentas:** a renderização dos e-mails, os testes do `generators` e do `env-doctor`, que abrem
   processos, e os da `app` em `jsdom` que poderiam testar a função sem montar a tela.
5. **Dividir o job `verify` do CI** (`vitest --shard`) quando ele passar de 10 minutos.

Meça antes e depois de cada passo com o mesmo comando e a mesma branch, e atualize a tabela acima.

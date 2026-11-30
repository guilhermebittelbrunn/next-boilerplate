# Relatório do /test: temporizador do input-otp nos testes da app

Rodada autônoma do `/cycle`, em 2026-11-30, na branch `guilhermebittelbrunn/claude-cycle-remaining-backlog-2` (não
protegida; o nome final `app/test/second-factor-test-timer` fica para a aprovação dos commits, como o `review.md`
decidiu). Nenhum arquivo do diff foi editado nesta etapa e nenhum teste novo foi criado.

## Sem navegador

O diff não tem superfície de runtime: muda `apps/app/vitest.setup.ts`, dois arquivos de `apps/app/__tests__/` e
documentação. Não subi app, API nem emulador, e não abri o `agent-browser`. Não há tela para conferir em light, dark,
mobile ou nos três idiomas.

## Verificar no /test

| Item do `review.md` | Veredito | O que medi |
|---------------------|----------|------------|
| O `ReferenceError: window is not defined` não volta sob carga | **Confirmado, com ressalva estatística** | Com a correção: 70 execuções isoladas de `secondFactorChallenge.test.tsx`, zero `window is not defined`, load de 1 min entre 36 e 203. Com o setup antigo, na mesma faixa de carga: 2 falhas em 50 execuções, com o stack exato do CI. Detalhe abaixo. |
| `confirmEmailClient.test.tsx` verde sem a espera por teste, inclusive em ordem aleatória | **Confirmado** | 17/17 na ordem normal e 17/17 com `--sequence.shuffle` nas seeds 1, 2, 3, 42 e 1234. |
| `pnpm turbo run test --filter=app --force` verde, sem `Errors` | **Confirmado** | `app:test` com `Test Files 186 passed (186)`, `Tests 1688 passed (1688)`, nenhuma linha `Errors`, `Tasks: 9 successful, 9 total`, 2m35s, load 1 min de 160 no fim. |
| Prova negativa da guarda revertida: o teste novo procura `input-otp-style` | **Confirmado** | `grep -c renamed` no arquivo dá `0`; a linha 35 procura `"input-otp-style"`. O bundle instalado (`input-otp@1.4.2`, `dist/index.mjs`) tem uma ocorrência de `getElementById("input-otp-style")` e uma de `id="input-otp-style"`. Não refiz a troca de id; a reprovação está registrada no `handoff.md`. |

### Laço sob carga, em detalhe

Load inicial da máquina: 18,9 (outras sessões já rodavam). Para subir mais, deixei `pnpm turbo run test --force` em
laço em background durante as medições; ele completou 11 rodadas. O baseline usou dois arquivos temporários não
rastreados em `apps/app/` (uma cópia do `vitest.setup.ts` do `HEAD` e uma config que apontava para ela, passada com
`--config`), sem tocar nos arquivos rastreados e sem `git stash`. Apaguei os dois antes da medição oficial do turbo.

| Rodada | Setup | Execuções | `window is not defined` | Falha de infra | Load 1 min |
|--------|-------|-----------|-------------------------|----------------|------------|
| Laço de 20 | antigo (`HEAD`) | 20 | 1 (execução 12) | 0 | 23 a 178 |
| Laço de 40 | corrigido | 40 | 0 | 1 (execução 26) | 37 a 203 |
| 30 pares intercalados | antigo | 30 | 1 (par 30) | 0 | 36 a 122 |
| 30 pares intercalados | corrigido | 30 | 0 | 0 | 36 a 122 |

Totais: setup antigo 2 em 50 (4%), setup corrigido 0 em 70. As duas falhas do baseline trazem o mesmo stack do CI:
`resolveUpdatePriority` (`react-dom-client.development.js:1308`) chamado por `Timeout._onTimeout` do
`input-otp/dist/index.mjs`, com a mensagem do Vitest "This error was caught after test environment was torn down" e
`Errors 1 error` no resumo, embora os 7 testes passem.

A falha de infra da execução 26 com a correção foi `Error: [vitest-pool]: Timeout starting forks runner`, com
`Test Files no tests`: o worker não subiu a tempo e nenhum teste rodou. Não é o defeito. As execuções 1 a 25 e 27 a
40 formam duas sequências limpas, a primeira com mais de 20 seguidas.

Ressalva: com taxa de base de 4%, a chance de 70 execuções limpas por sorte, sem correção nenhuma, é de cerca de 6%
(0,96^70). O laço tem poder de detecção, porque reproduziu a falha no setup antigo, mas a amostra não basta para
provar estatisticamente que a correção zera a taxa. O argumento que fecha a conta é o do `review.md`: o temporizador
de 50 ms do último teste é agendado antes do `setTimeout` de 100 ms do `afterAll`, e os temporizadores do Node vencem
em ordem.

Tentei um repro mais sensível (`--no-isolate --maxWorkers=1` com um segundo arquivo depois de
`secondFactorChallenge.test.tsx`, para manter o worker vivo depois do teardown). O setup antigo passou nas duas
tentativas, então descartei o caminho.

As 11 rodadas do gerador de carga rodaram a suíte inteira da `app` com o setup corrigido e sem cache: 11 com
`Test Files 186 passed`, zero `window is not defined`. Duas fecharam com `Errors 2` e `Errors 3`, todos
`Timeout starting forks runner`, com load entre 100 e 200.

## Cobertura e comandos

| Comando | Resultado |
|---------|-----------|
| `cd apps/app && NODE_ENV=test npx vitest run` nos 4 arquivos do campo + `inputOtpTeardownMarker.test.tsx` + `nextConfigImages.test.ts` | `Test Files 6 passed (6)`, `Tests 47 passed (47)` |
| `NODE_ENV=test npx vitest run __tests__/confirmEmailClient.test.tsx` | `Tests 17 passed (17)` |
| idem com `--sequence.shuffle --sequence.seed=<1,2,3,42,1234>` | 5 de 5 com `Tests 17 passed (17)` |
| laço de `secondFactorChallenge.test.tsx` (tabela acima) | 0 `window is not defined` em 70 com a correção |
| `pnpm turbo run test --filter=app --force` | 9 tarefas verdes; `app` 186/186 arquivos, 1688/1688 testes, sem `Errors` |
| `pnpm turbo run test` (com cache) | `Tasks: 14 successful, 14 total`, `Cached: 14 cached`, `FULL TURBO` |
| `pnpm --filter app typecheck` | exit 0 |

Não rodei `pnpm check` de novo: o `/review` mediu exit 0 e nada mudou nos arquivos desde então. Paridade de i18n não
se aplica, porque nenhuma chave mudou. Não rodei `test:emulator`: o diff não toca a `apps/api`.

## Critérios de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Os arquivos que montam o campo de código passam, junto com o teste novo | PASS | Vitest, 6 arquivos, 47 testes |
| `secondFactorChallenge.test.tsx` passa 20 vezes seguidas isolado, sem `Errors`, sob carga | PASS, com a ressalva estatística acima | laço de 70 execuções, load 36 a 203, baseline reproduzido 2 em 50 |
| `confirmEmailClient.test.tsx` segue verde sem a espera de 80 ms por teste | PASS | Vitest, ordem normal e 5 seeds de shuffle |
| `pnpm turbo run test --filter=app --force` verde | PASS | turbo sem cache, depois com cache |
| O teste de guarda reprova se a marca do `input-otp` mudar | PASS | leitura do arquivo e do bundle; reprovação medida no `/develop` |
| Zero mudança de código de produção | PASS | `git diff --stat` e `git status` |
| Nenhum arquivo da `app` fora do setup carrega espera própria para o `input-otp` | PASS | grep de `setTimeout`/`SETTLE` nos 4 arquivos do campo: vazio |

## Decisões de custo de teste

Não criei teste. O teste de guarda do `/develop` roda em jsdom, na faixa barata. Uma prova direta de que o `afterAll`
impede o `ReferenceError` exigiria um teste não determinístico sob carga, que não cabe na suíte. O laço desta etapa
faz esse papel uma vez, fora do CI.

## Lacunas

- Nenhum teste prova direto que o `afterAll` impede o `ReferenceError`: **continua aberta**, por decisão do plano. O
  laço desta etapa reduz a lacuna (baseline 2 em 50, corrigido 0 em 70), sem fechá-la estatisticamente.
- Os dois testes do `packages/design-system` com espera por teste: **fora de escopo**, como o plano decidiu.
- Item do handoff "`git diff --stat` restrito ao setup e a `__tests__`": **fechada**. Fora disso só aparecem os dois
  arquivos de `specs/` da auditoria e esta pasta de artefatos.

## Observação fora do escopo

Com load acima de 100, o Vitest da `app` às vezes não sobe worker a tempo e registra
`Error: [vitest-pool]: Timeout starting forks runner` como erro não tratado, o que reprova o `app#test` mesmo com
todos os testes verdes. Vi isso em 2 das 11 rodadas da suíte e em 1 das 110 execuções isoladas. Não tem relação com o
`input-otp` e só apareceu com a máquina saturada de propósito. Se aparecer no CI, o ajuste fica na config do pool.

## Ambiente

- Subi só processos de teste: o laço de `pnpm turbo run test --force` em background (PID 90134, parado por arquivo de
  sinal; terminou sozinho depois da rodada em curso) e as execuções do Vitest em primeiro plano. Nenhum servidor e
  nenhuma porta: 3000 a 3003, 9099, 8080 e 4001 não foram usadas.
- Apaguei os arquivos temporários de baseline (`apps/app/zz-baseline.config.mts` e `apps/app/zz-baseline.setup.ts`).
  O `git status` final mostra o mesmo conjunto do começo da etapa, mais esta pasta `test/`.
- Nenhum dado de dev criado ou apagado; nenhuma conta usada.

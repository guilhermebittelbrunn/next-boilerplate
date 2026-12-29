# Handoff do develop: comparação de telas do design system

**Estado: defeito do contêiner corrigido; as 81 referências estão gravadas** (27 seções em claro, escuro e celular;
1.896 KB por `du -ck`). Falta uma comparação completa sem diferença, que fica para o `/test`.

## Correção do contêiner que sobrevivia

**Causa.** O Playwright manda `SIGTERM` ao grupo do processo do `webServer`, e o sinal chega ao contêiner pelo cliente
`docker`. Com um navegador aberto, o `run-server` trata o `SIGTERM` fechando o navegador e não encerra o processo.
Passados 10 s, o Playwright mata o cliente com `SIGKILL` e o contêiner fica. O `docker kill --signal=TERM` que o QA
usou era um segundo sinal, depois de o navegador já ter sido fechado.

**Correção.** `browserServer.ts` roda o contêiner com `-i` e sobe o servidor por `bash -c`, ao lado de um `cat` que lê
o stdin, com `wait -n`. O `bash` recebe o `SIGTERM` e sai, o que encerra o contêiner. Se o cliente `docker` ou o
processo do Playwright morrem sem rodar teardown, o stdin fecha, o `cat` termina e o contêiner sai do mesmo jeito. Se o
servidor cai, o contêiner também sai. Em `playwright.config.ts` mudou só o comentário do `gracefulShutdown`, e o
parágrafo do `SETUP.md` sobre contêiner que sobra foi reescrito.

**Por que não `--name` com `docker rm -f` no `globalTeardown`.** Num `SIGTERM` externo o Playwright morre sem rodar
teardown, e a checagem de porta ocupada roda antes do `globalSetup`. Sem nome e sem remoção, a suíte também não tem
como derrubar o contêiner de outra worktree.

| Afirmação | Instrumento e resultado |
|-----------|-------------------------|
| O comando anterior deixava o contêiner | config temporária com a entrada `browser` real e um teste que captura a tela, `DEBUG=pw:webserver`: 10 s entre `Terminating` e `Terminated`, `docker ps` com o contêiner |
| O que decide é o navegador aberto | comando anterior, `SIGTERM` no grupo: sem navegador e com navegador já fechado o contêiner saiu; com navegador aberto, o cliente seguia vivo após 10 s |
| Fim normal (duas vezes), falha e a execução seguinte à falha | mesma config, comando novo: saídas 0, 0, 1 e 0, `docker ps -a --filter publish=3331` vazio, nenhum `already used`, teardown entre 0,5 e 1,6 s |
| `--global-timeout` estourado, com o teardown estourando junto | mesma config, `globalTimeout` de 40 s: contêiner ausente |
| `SIGINT` no grupo; `SIGTERM` no runner e no grupo; `SIGKILL` no runner | cada sinal com o navegador aberto: saídas 130, 143, 143 e 137, contêiner ausente em até 2 s |
| Queda do servidor encerra o contêiner | `docker exec <id> pkill -f run-server`: `docker ps` vazio 3 s depois |
| Gates | `pnpm check` sem correções (1973 arquivos); `pnpm --filter e2e typecheck` sem erro; `pnpm --filter e2e test` 67/67 em 9 arquivos |

Sem teste unitário: o comportamento depende do Docker, e conferir a string do comando não provaria nada. A config
temporária foi apagada. Medido só no Docker Desktop deste Mac.

Há um contêiner na porta 3030 (`epic_almeida`), criado pela versão anterior a partir da worktree
`KfHYLBOIkvtnYnvk7RTR`. Não mexi nele. Enquanto estiver de pé, rode com `VISUAL_BROWSER_PORT`.

## Última retomada

- `origin/main` entrou com três conflitos, em `package.json`, `docs/SETUP.md` e `docs/FORKING.md`. Os três eram linhas
  somadas dos dois lados e ficaram com as duas (`0d951c53`). O CI passou a ter nove jobs.
- As 10 referências que faltavam foram gravadas (`0b7335e5`): 14 testes passaram, contando 4 de `setup`, em 12,2 min.
  Abri `dark/ai`, `mobile/ai`, `mobile/ds-table` e `mobile/ds-overlays`: seção inteira e tema certo. As outras seis não
  foram abertas.
- Comparação completa com `--workers=3` e `--global-timeout=840000`: 31 testes passaram (4 de `setup` e 27 capturas),
  nenhum acusou diferença (`stats.unexpected` 0 no `results.json`) e 54 não rodaram. As três capturas de
  `scroll-to-top` marcadas com `✘` foram cortadas pelo teto (`session closed` no `error-context.md`).
- As portas 3002, 8080, 9099, 9199 e 4001 estavam ocupadas por processos de outra worktree
  (`JHg3HBByqBwFbx37RmSz`, de pé há 3 dias). Não mexi neles. Troquei temporariamente as portas em
  `apps/e2e/support/urls.ts` e `firebase.json`, usei `E2E_*_PORT` nos apps e restaurei os dois arquivos.
- Depois do merge: `pnpm check` sem correções, `pnpm --filter e2e typecheck` sem erro e `pnpm --filter e2e test` 51/51.
  O gate completo do turbo não rodou.

## Seção que a suíte não enxerga

A `main` criou a seção `feature-flag` em `playground/(components)/FeatureFlagSection.tsx`. O `sections.ts` só lê o
`page.tsx`, então ela não é comparada. Hoje isso não muda nenhuma captura, porque a flag `playgroundExample` nasce
desligada e a seção não renderiza. Um fork que ligar o padrão da flag ganha uma seção sem referência e sem aviso.

## Blueprint e arquivos

| Item | Arquivos |
|------|----------|
| 7.1 a 7.4, suíte | `apps/e2e/visual/{browserServer,sections}.ts`, `visual.css`, `visual.spec.ts`, `playwright.config.ts` |
| 7.5, comandos | `package.json`, `apps/e2e/package.json`, `.gitignore` |
| 7.6, relatório do CI | `apps/e2e/visual/{summary,report}.mjs` |
| Testes unitários | `apps/e2e/__tests__/{visualSections,visualSummary}.test.ts` |
| 8, CI | `.github/workflows/ci.yml`: saída `visual` em `changes`, jobs `visual` e `visual-changed` |
| 9, documentação | `docs/{SETUP,FORKING,DESIGN,review-checklist}.md`, `CLAUDE.md`, `README.md`, `packages/CLAUDE.md` |
| Referências | 81 em `apps/e2e/visual/references/`, 27 por variação |

Contrato de API, SDK, i18n e `error.code`: nada mudou. Nenhuma dependência nova. Nenhuma tela nova, então `hallmark`,
`sloplint` e as skills de design não se aplicam.

## Desvios do plano

- O tema é conferido com o seletor `html.<tema>`, porque o Biome recusa regex montada dentro da função.
- `BROWSER_IMAGE` ficou sem `export`: ninguém de fora usa.
- `report.mjs` não grava `changed` nem `sections` quando reprova. Com `changed` vazio, o upload do artefato continua
  ligado; com `changed=0` numa execução quebrada, a evidência se perderia.
- `sections` sai separado por vírgula e espaço.

## Atalhos deliberados

Nenhum.

## Skills

`ponytail` na correção do contêiner. O diff não toca UI, então as skills de design não rodaram.

## Validação e instrumento

| Afirmação | Instrumento e resultado |
|-----------|-------------------------|
| Gate passa sem usar o contêiner | `pnpm turbo run lint typecheck test`: 30/30 tasks, sem cache |
| Testes novos | `pnpm --filter e2e test`: 6 arquivos, 51 testes |
| A config lista 26 × 3 capturas e o `setup` | `playwright test -c visual/playwright.config.ts --list`: 82 testes |
| O `pnpm e2e` não enxerga a suíte visual | `pnpm --filter e2e exec playwright test --list`: 45 testes em 11 arquivos |
| `setup`, tema, isolamento e captura funcionam | config temporária sem contêiner, saída em `/tmp`: 4 testes de `setup` passaram e as 78 capturas falharam só com `A snapshot doesn't exist`. Config e imagens apagadas |
| Enquadramento | abertas duas dessas capturas (`dark/profile-dropdown`, `mobile/ds-button`); as outras 76 não |
| `report.mjs` lê um `results.json` real | mesma execução: 78 comparadas, 26 seções `changed`, saída 0 |
| Filtro do `changes` | script extraído do YAML com `git` falso: rota da API, SDK, `pnpm-lock.yaml` e teste do design system dão `false`; `globals.css`, `page.tsx` do playground e uma referência dão `true` |
| YAML do workflow | `actionlint`: os avisos vistos são o rótulo `ubuntu-26.04`, que ele não conhece |
| Portas livres depois da execução | `lsof` em 3000, 3001, 3002, 3030, 8080 e 9099, vazio |

### Com o contêiner

| Afirmação | Instrumento e resultado |
|-----------|-------------------------|
| Chromium amd64 roda emulado no host aarch64 e alcança os servidores pelo `exposeNetwork` | `pnpm --filter e2e visual --project=light -g ds-button`: gravou a imagem (7 min 31 s no total, captura de 31,9 s) |
| `light/ds-button` é estável entre execuções | 3 capturas em outra execução passaram e o arquivo manteve o horário da primeira gravação (`ls -l`), ou seja, `changed` não o regravou |
| As duas imagens mostram a seção inteira, no tema certo | abertas com `Read` |
| Gates depois da mudança | `pnpm check` sem correções; `pnpm --filter e2e test`: 51/51; `pnpm --filter e2e typecheck` sem erro |

Na primeira retomada, 28 KB por imagem (`du -ch`). As 78 capturas do host, numa medição anterior, somaram 2,2 MB.

## A verificar no `/test`

- Critérios 1 a 6, 8 e 9 do plano.
- `pnpm visual` literal, com os apps de pé, não rodou depois da correção do contêiner. Ao fim dele,
  `docker ps --filter publish=<porta>` deve sair vazio e a execução seguinte deve começar.
- `pnpm visual` completo sem diferença. Só 27 das 81 capturas foram comparadas depois do merge. Com a máquina em load
  23 a 28, cada captura levou até 1,7 min, então reserve mais de 40 min.
- Ruído entre execuções. `threshold` 0,02 e `maxDiffPixels` 0 seguem sem calibração.
- Mudar o token de raio dos botões e ver o comando apontar as seções com botão. Não medido.
- `pnpm visual` com o Docker parado falha com a mensagem do cliente `docker`.
- O job `visual` no runner do GitHub, incluindo se cabe nos 25 min. Só se mede com a PR aberta.

## Lacunas de teste

O ciclo de vida do contêiner não tem teste automatizado.

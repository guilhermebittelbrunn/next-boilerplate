# Handoff do develop: comparação de telas do design system

**Estado: implementação completa, com as 81 referências gravadas** (27 seções em claro, escuro e celular; 1.896 KB por
`du -ck`). Falta uma comparação completa sem diferença, que fica para o `/test`.

## Última retomada

- `origin/main` entrou com três conflitos, em `package.json`, `docs/SETUP.md` e `docs/FORKING.md`. Os três eram linhas
  somadas dos dois lados e ficaram com as duas (`0d951c53`). O CI passou a ter nove jobs.
- As 10 referências que faltavam foram gravadas (`0b7335e5`): 14 testes passaram, contando 4 de `setup`, em 12,2 min.
  Abri `dark/ai`, `mobile/ai`, `mobile/ds-table` e `mobile/ds-overlays`: seção inteira e tema certo. As outras seis não
  foram abertas.
- Comparação completa com `--workers=3` e `--global-timeout=840000`: 31 testes passaram (4 de `setup` e 27 capturas),
  nenhum acusou diferença (`stats.unexpected` 0 no `results.json`) e 54 não rodaram. As três capturas de
  `scroll-to-top` marcadas com `✘` foram cortadas pelo teto (`session closed` no `error-context.md`).
- Quando o `--global-timeout` estoura, o teardown também estoura e o contêiner fica de pé. Parei com `docker stop`.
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
| Fim normal e `SIGINT` derrubam o contêiner | `docker ps` sem a imagem do Playwright e portas livres |
| `SIGTERM` externo no comando deixa o contêiner de pé | a execução foi morta por limite de tempo: `docker ps` mostrou o contêiner e a porta 3030 ocupada. Parado com `docker stop` |
| Gates depois da mudança | `pnpm check` sem correções; `pnpm --filter e2e test`: 51/51; `pnpm --filter e2e typecheck` sem erro |

Na primeira retomada, 28 KB por imagem (`du -ch`). As 78 capturas do host, numa medição anterior, somaram 2,2 MB.

## A verificar no `/test`

- Critérios 1 a 6, 8 e 9 do plano.
- `pnpm visual` completo sem diferença. Só 27 das 81 capturas foram comparadas depois do merge. Com a máquina em load
  23 a 28, cada captura levou até 1,7 min, então reserve mais de 40 min.
- Ruído entre execuções. `threshold` 0,02 e `maxDiffPixels` 0 seguem sem calibração.
- Mudar o token de raio dos botões e ver o comando apontar as seções com botão. Não medido.
- `pnpm visual` com o Docker parado falha com a mensagem do cliente `docker`.
- O job `visual` no runner do GitHub, incluindo se cabe nos 25 min. Só se mede com a PR aberta.

## Lacunas de teste

O `report.mjs` (leitura do arquivo, outputs e código de saída) não tem teste unitário; a lógica de decisão está em
`summary.mjs`, que tem.

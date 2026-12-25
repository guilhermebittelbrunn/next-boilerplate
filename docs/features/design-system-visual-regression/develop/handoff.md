# Handoff do develop: comparação de telas do design system

**Estado: 60 das 78 referências gravadas.** Claro e escuro estão completos (26 cada). No celular há 8, faltam 18.
A gravação parou no limite de 35 min do comando em segundo plano, com a máquina em load average entre 18 e 87.

## O que falta para fechar

1. Ligar o Docker e exportar `JAVA_HOME=$(/usr/libexec/java_home -v 21)`.
2. `pnpm --filter e2e visual:update --project=mobile`.
3. Abrir as imagens, rodar `pnpm visual` duas vezes e conferir que não há diferença. Nenhuma comparação completa foi
   feita até aqui.
4. Rodar o teste do token de raio dos botões.

Com 2 workers, o `setup` levou cerca de 10 min sob carga e as capturas de 9 s a 1 min. A execução não teve captura
reprovada.

## O que mudou nesta retomada

`apps/e2e/visual/playwright.config.ts`: a asserção passou a ter 120 s e o teste 300 s. Com os 30 s herdados e
`--workers=3`, as 6 capturas que terminaram falharam esperando as iniciais do perfil, e o log da API mostrava 4
`GET /account` para 9 cargas do playground. Com 1 worker o limite de 30 s não chegou a ser testado nas demais seções.

## Blueprint e arquivos

| Item | Arquivos |
|------|----------|
| 7.1 a 7.4, suíte | `apps/e2e/visual/{browserServer,sections}.ts`, `visual.css`, `visual.spec.ts`, `playwright.config.ts` |
| 7.5, comandos | `package.json`, `apps/e2e/package.json`, `.gitignore` |
| 7.6, relatório do CI | `apps/e2e/visual/{summary,report}.mjs` |
| Testes unitários | `apps/e2e/__tests__/{visualSections,visualSummary}.test.ts` |
| 8, CI | `.github/workflows/ci.yml`: saída `visual` em `changes`, jobs `visual` e `visual-changed` |
| 9, documentação | `docs/{SETUP,FORKING,DESIGN,review-checklist}.md`, `CLAUDE.md`, `README.md`, `packages/CLAUDE.md` |
| Referências | 60 de 78 em `apps/e2e/visual/references/`: `light` 26, `dark` 26, `mobile` 8 |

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

Na segunda retomada só entraram imagens. `pnpm --filter e2e visual:update --workers=2` gravou 58 (contagem com
`find`), e 4 delas foram abertas (`dark/ds-overlays`, `dark/ds-table`, `light/navbar`, `mobile/typography`): seção
inteira e tema certo. As outras não foram abertas. Peso das 60: 1.356 KB (`du -ck`).

## Consequência de abrir a PR com as referências incompletas

O `ci.yml` mudou, então o job `visual` roda na própria PR. O esperado é as seções sem referência saírem como
`changed`, o job ficar verde com o aviso e o artefato `visual-diff` trazer as capturas feitas no CI. Copiar cada
`-actual.png` para `references/<variação>/<id>.png` é a saída descrita no plano. Isso não foi medido no runner.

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

- Critérios 1 a 6, 8 e 9 do plano, que dependem do conjunto completo.
- Ruído entre execuções em `dark`, `mobile` e nas outras 25 seções. `threshold` 0,02 e `maxDiffPixels` 0 seguem sem
  calibração.
- Mudar o token de raio dos botões e ver o comando apontar as seções com botão. Não medido.
- `pnpm visual` com o Docker parado falha com a mensagem do cliente `docker`.

## Lacunas de teste

O `report.mjs` (leitura do arquivo, outputs e código de saída) não tem teste unitário; a lógica de decisão está em
`summary.mjs`, que tem.

## Decisões em aberto e pendências

- Gravar as 18 referências de celular que faltam na máquina ou tirá-las do artefato da primeira execução do CI.
- Há dois conjuntos de emuladores Firebase de outras sessões rodando na máquina, em portas aleatórias. Não foram
  tocados.

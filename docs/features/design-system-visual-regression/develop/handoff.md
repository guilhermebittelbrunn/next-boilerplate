# Handoff do develop: comparação de telas do design system

**Estado: código pronto, imagens de referência não gravadas.** O download da imagem
`mcr.microsoft.com/playwright:v1.63.0-noble` (956 MB comprimidos) começou às 21:12 UTC e não terminou até 21:35. Nada
foi gravado no host, porque imagem feita no Mac não serve de referência.

## O que falta para fechar

1. `open -a Docker`, `export JAVA_HOME=$(/usr/libexec/java_home -v 21)` e
   `docker pull --platform linux/amd64 mcr.microsoft.com/playwright:v1.63.0-noble`.
2. Passo 0 do plano, ainda não provado: `pnpm --filter e2e visual --project=light -g ds-button`. Mostra se o Chromium
   amd64 roda emulado e se o `exposeNetwork` alcança os servidores do host.
3. `pnpm visual:update`, abrir as 78 imagens, rodar `pnpm visual` de novo e conferir que não há diferença.
4. Medir o peso com `du -ch apps/e2e/visual/references/*/*.png`.

Reserve perto de 25 minutos além do download. No host, sem contêiner, uma passada das 78 levou 6,5 min.

## Blueprint e arquivos

| Item | Arquivos |
|------|----------|
| 7.1 a 7.4, suíte | `apps/e2e/visual/{browserServer,sections}.ts`, `visual.css`, `visual.spec.ts`, `playwright.config.ts` |
| 7.5, comandos | `package.json`, `apps/e2e/package.json`, `.gitignore` |
| 7.6, relatório do CI | `apps/e2e/visual/{summary,report}.mjs` |
| Testes unitários | `apps/e2e/__tests__/{visualSections,visualSummary}.test.ts` |
| 8, CI | `.github/workflows/ci.yml`: saída `visual` em `changes`, jobs `visual` e `visual-changed` |
| 9, documentação | `docs/{SETUP,FORKING,DESIGN,review-checklist}.md`, `CLAUDE.md`, `README.md`, `packages/CLAUDE.md` |
| Referências | **não gravadas** (`apps/e2e/visual/references/` não existe) |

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

## Consequência de abrir a PR sem as referências

O `ci.yml` mudou, então o job `visual` roda na própria PR. Sem referência, o esperado é as 26 seções saírem como
`changed`, o job ficar verde com o aviso e o artefato `visual-diff` trazer as capturas feitas no CI. Copiar cada
`-actual.png` para `references/<variação>/<id>.png` é a saída descrita no plano para quando o Docker local não serve.
A classificação foi medida no host; o comportamento no runner, não.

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

Peso: as 78 capturas do host somaram 2,2 MB (`du -ch`). Serve de estimativa; o número das referências está por medir.

## A verificar no `/test`

Tudo depende das referências, menos o último item.

- Critérios 1 a 6, 8 e 9 do plano, com o contêiner.
- Ruído entre execuções: nunca houve duas comparações seguidas, nem no host. `threshold` 0,02 e `maxDiffPixels` 0 não
  foram calibrados.
- Se o `gracefulShutdown` derruba o contêiner (`docker ps` vazio no fim).
- `pnpm visual` com o Docker parado falha com a mensagem do cliente `docker`.

## Lacunas de teste

O `report.mjs` (leitura do arquivo, outputs e código de saída) não tem teste unitário; a lógica de decisão está em
`summary.mjs`, que tem.

## Decisões em aberto e pendências

- Gravar as referências antes da PR ou tirá-las do artefato da primeira execução do CI.
- Sobraram camadas parciais da imagem no Docker e o disco tinha 8 GB livres. O Docker Desktop foi ligado nesta etapa e
  desligado no fim.

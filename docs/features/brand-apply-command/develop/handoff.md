# Handoff: aplicar a marca do kickoff no produto

`pnpm kickoff:brand [--logo <arquivo>] [--include-defaults] [--yes]` está implementado como no plano. Sem SDK, API,
tela nem i18n. Não há `error.code` novo, e nenhuma variável de ambiente.

## Blueprint para arquivos

| Item | Arquivo |
|------|---------|
| Matemática de cor | `scripts/kickoff/color.mjs` (novo), `__tests__/color.test.mjs` |
| `planBrand`, `setTokens`, `buildIcons`, CLI | `scripts/kickoff/brand.mjs` (novo), `__tests__/brand.test.mjs` |
| Exports usados pelo script | `server.mjs` (`repoRoot`, `kickoffFile`, `schema`), `documents.mjs` (`RADIUS_REM`) |
| Script e `sharp` | `package.json`, `pnpm-lock.yaml` |
| Comentário do topo | `packages/design-system/styles/globals.css` (nenhum token muda) |
| `/kickoff`, Passo 2, item 5 | `.claude/commands/kickoff.md` |
| Documentação | `docs/DESIGN.md` §6, `docs/FORKING.md` §0 e §3.2, `README.md` |

Contrato: `planBrand({ brand, css, email, includeDefaults })` devolve `{ issues, notices, report, files }`, com `files`
vazio quando há problema. Só o CLI e os testes consomem.

## Desvios do plano

- **Lockfile editado à mão.** O `pnpm install` normal refez a resolução e mexeu em 178 linhas (peers de vários
  `@radix-ui` sem relação com a tarefa). Restaurei o arquivo, acrescentei a entrada `sharp` no importer da raiz e tirei
  `optional: true` de três snapshots (`@img/colour@1.1.0`, `detect-libc@2.1.2`, `sharp@0.35.5`). São 10 linhas de diff.
  `pnpm install --frozen-lockfile` aceita.
- **Ctrl-D na pergunta.** Com o desenho do plano o processo saía com código 13 e um aviso de top-level await. A pergunta
  agora corre contra o `close` da interface: Ctrl-D e Ctrl-C saem com 0 sem gravar.
- **Caminho do `--logo` relativo** é resolvido a partir de `INIT_CWD`, a pasta de onde a pessoa chamou o `pnpm`.
- **`autoOrient()`** antes de redimensionar, para respeitar a rotação EXIF de JPEG.
- A recusa do amarelo mostra `1,29:1` onde o exemplo do plano tinha `1,30:1`: a razão é truncada em duas casas, para
  4,497 não aparecer como 4,50.

## Atalhos deliberados

- `runChecks` chama `pnpm` por `execFileSync`, o que não funciona no Windows (`pnpm.cmd`). Rever se algum fork
  desenvolver em Windows.
- A matemática de cor repete a do `themeContrast.test.ts` (decisão 10 do plano).
- Os testes do processo nunca usam `--yes`, porque gravaria no repositório. O caminho de gravação foi medido à mão.

## Skills de design

Nenhuma rodou. O diff não tem componente, tela nem animação; em `globals.css` só mudou um comentário.

## Decisões em aberto, pendências e bloqueios

Nenhuma. Valem as 13 decisões do fim do plano; as quatro escolhas novas estão em "Desvios".

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1520 arquivos, sem erro |
| `pnpm kickoff:test` | 94 de 94 |
| `pnpm --filter @repo/design-system test` | 311 de 311 |
| `pnpm --filter app test` | 2004 de 2004 |
| `typecheck` de `@repo/design-system` e `app` | sem erro |
| `pnpm install --frozen-lockfile` | lockfile em dia |

Paridade de i18n não rodou: nenhuma chave mudou.

### Comportamento medido

O comando real rodou neste worktree com `KICKOFF_PRODUCT_DIR` temporário, e os arquivos voltaram com `git restore`.

| Afirmação | Instrumento |
|-----------|-------------|
| As oito cores da tabela 3.6 dão os valores do plano | script descartável importando `color.mjs` com as superfícies do `globals.css` |
| Em 5.832 cores (passo 15), 1.437 passam como estão, toda proposta passa de volta e o escuro sempre resolve; menor anel 3,0006 no claro e 3,917 no escuro | o mesmo script |
| Sem TTY, Enter, `n`, Ctrl-D e Ctrl-C não gravam | `git status` / `git diff --stat` após cada um, TTY via `script -q /dev/null` |
| `s` e `sim` gravam, e os dois testes finais passam (77 e 4) | saída do comando no pseudo-terminal |
| `--yes` com `#c60113`, `lg` e logo SVG grava 7 arquivos | `git status` |
| A segunda execução diz "Nada a mudar" e os bytes ficam iguais | `shasum -c` nos três ícones do painel e no `globals.css` |
| `#facc15` com `--yes` e logo válido sai 1, propõe `#7a6202` e não grava | código de saída e `git status` |
| Logo 30x20 com cor aprovada e `--yes` sai 1 sem gravar | código de saída e `git status` |
| `none` e `sm` viram `0rem` e `0.375rem` | linha "Cantos:" da saída |
| Padrões avisam e não mudam; JSON quebrado, versão 9 e flag desconhecida saem 1 com mensagem | saída do comando |

## A verificar no `/test`

- Telas com a marca aplicada, em claro e escuro, 1440 e 390 px: botão, link e anel de foco no login do `app`, item ativo
  da barra lateral e primeira cor do gráfico, chamada principal e ícone da aba na `web`, botão num modelo do `email`.
  Roteiro na seção 8 do plano. Nada foi renderizado aqui.
- `/favicon.ico` e uma rota do painel respondem 200 com o ícone gerado. Só o `appIcons.test.ts` rodou.
- Teste final falhando depois da gravação: sai 1 e mostra o `git restore`. Repro possível: numa cópia descartável,
  quebrar um token que o comando não escreve (`--muted-foreground`) e rodar com `--yes`.
- Falha de disco no meio da gravação lista gravados e faltantes. Repro: `chmod a-w packages/email/brand.ts` antes do
  `--yes`, e restaurar depois.
- O item 5 do Passo 2 do `/kickoff` é texto de comando e não foi executado.
- A linha do CI (`pnpm turbo run lint typecheck test test:emulator`) não rodou.

## Lacunas de teste

- Nenhum teste automatizado cobre gravação, confirmação no terminal, `runChecks` e `writeAll`.
- `kickoff:test` segue fora do CI (decisão 13).
- Bytes dos ícones só foram medidos em macOS arm64.

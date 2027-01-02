# Revisão: aplicar a marca do kickoff no produto

Revisão de `git diff origin/main...HEAD` (17 arquivos, tudo já commitado) contra `docs/review-checklist.md`, em
2026-12-24. Nada bloqueante. Três mensagens de erro de `scripts/kickoff/brand.mjs` foram corrigidas no working tree.

## Branch

| Item | Valor |
|------|-------|
| Nome | `feat/brand-apply-command`, definido pelo board e reutilizado |
| Base | `origin/main`, já integrada |
| Validação do nome | passou no regex (`branch OK: feat/brand-apply-command`). Sem `project` porque o diff toca a raiz, `packages/design-system` e a documentação |

## Achados

| Severidade | Onde | Achado | Ação |
|------------|------|--------|------|
| 🟡 | `scripts/kickoff/brand.mjs:164` | Cor fora de `#rrggbb` (vazia, `red`, `#fff`) saía como `cor fora do formato #rrggbb: red`, sem dizer o campo. O critério "Kickoff ausente ou inválido" pede o campo na mensagem | corrigido |
| 🟡 | `scripts/kickoff/brand.mjs:430` | Teste final com falha sugeria `git restore` sem avisar que ele descarta edição não commitada nos mesmos arquivos. O próprio `DESIGN.md` §6 manda ajustar os neutros à mão em `globals.css`, então isso pode acontecer | corrigido |
| 🟡 | `scripts/kickoff/brand.mjs:430` | Sem `pnpm` executável (Windows, onde ele é `pnpm.cmd`, ou `node` chamado direto), o comando dizia "um teste falhou" depois de gravar certo, e mandava desfazer | mensagem corrigida; rodar no Windows segue fora |
| 🟢 | `scripts/kickoff/color.mjs:173` | O anel de foco é medido sobre `--card` e `--background`, e não sobre `--sidebar`, que é mais escuro no tema claro. Das 1.437 cores aprovadas na varredura de passo 15, 12 ficam abaixo de 3:1 ali; a pior é `#4b6978`, com 2,94:1. O `themeContrast.test.ts` tem a mesma omissão | sem edição; ver "Decisões" |
| 🟢 | `scripts/kickoff/brand.mjs:418` | `writeFile` trunca antes de escrever. Se o disco encher no meio de `globals.css`, a orientação "Rode de novo para completar" não resolve, porque o comando não acha mais o bloco. `git restore` resolve | sem edição; caso raro |
| 🟢 | `scripts/kickoff/__tests__/brand.test.mjs:325`, "only shows the plan" | Usa o `globals.css` real. Um fork que mudar as superfícies pode ver `#c60113` recusado e o teste falhar sem defeito no comando | sem edição |
| 🟢 | `scripts/kickoff/brand.mjs:340` | `EMAIL_WHITE` também é o fundo do `apple-icon.png`; o nome engana | sem edição |
| 🟢 | `specs/BACKLOG.md` | A spec está `in-progress` e não aparece em "Em andamento" | fica para o fechamento da spec |

A `/code-review` (nível baixo) não apontou nada.

## Corte de MVP contra o código

| Item | Resultado |
|------|-----------|
| Mostra cores e contraste antes de gravar | ✅ relatório impresso antes de `confirmWrite` e de `writeAll`, com os oito pares por tema |
| Grava a cor nos tokens que a repetem e nos e-mails | ✅ cinco tokens por tema, dois de texto, `primaryColor` e `primaryTextColor`. `git grep` dos valores do core não acha outra cópia fora dos testes |
| Texto claro ou escuro por contraste | ✅ `pickText`; mantém o texto atual quando ele passa |
| Recusa cor reprovada e propõe a mais próxima | ✅ a recusa vira `issue`, `planBrand` devolve `files` vazio e `run` lança antes de gravar, com ou sem `--yes`. `#facc15` propõe `#7a6202` |
| Raio | ✅ valor fora da lista é recusado |
| Ícones a partir de logo quadrado local | ✅ por leitura: cinco destinos existentes, cabeçalho ICO de 22 bytes com os deslocamentos certos, conferência do byte RGBA |
| Rodar de novo não muda nada | ✅ para CSS e e-mail por leitura. Para PNG e ICO depende do `sharp`; vai para o `/test` |
| `/kickoff` oferece o comando | ✅ Passo 2, item 5 |

Substituição por regex: `--primary:` não casa com `--sidebar-primary:`, e `primaryColor:` não casa com
`primaryTextColor:`. A troca do raio monta `$10rem`, que o JavaScript lê como `$1` seguido de `0rem`, porque a expressão
só tem três grupos.

Sem TTY em stdin ou stdout, e sem `--yes`, o comando imprime o plano, não grava e sai com 0.

## Segurança

Revisão focada no diff, com a skill `security-audit` em modo de orientação. Nenhum achado.

- O caminho do logo vem só de `--logo`, digitado por quem roda. O `brand.logoUrl` do `kickoff.json` não é lido.
- Os destinos de escrita são constantes. Nada do `kickoff.json` entra em caminho nem em comando.
- `execFileSync` roda com argumentos fixos e sem shell.
- O SVG chega ao `sharp` como buffer, sem URL de base, e os limites padrão de tamanho continuam ligados. O conteúdo é do
  próprio operador.
- `server.mjs` só ganhou exports. Nenhuma rota nova, e importar o módulo não abre porta.

## Lockfile

Copiei os manifestos para uma pasta temporária e rodei
`pnpm install --frozen-lockfile --lockfile-only --offline --ignore-scripts`: aceito, com o arquivo idêntico depois. A
entrada da raiz aponta para `sharp@0.35.5(@types/node@24.9.1)`, que já existia. As três dependências diretas do `sharp`
(`@img/colour`, `detect-libc`, `semver`) estão sem `optional`, e os binários por plataforma continuam opcionais.

## Correções aplicadas

- `scripts/kickoff/brand.mjs`, `applyColor`: confere o formato primeiro e responde
  `brand.primaryColor: "red" não está no formato #rrggbb`.
- `scripts/kickoff/brand.mjs`, `runChecks`: separa "não encontrei o pnpm" de "um teste falhou" e avisa que o
  `git restore` descarta também o que não estava commitado.

Conferi as mensagens de cor chamando `planBrand` direto. As de `runChecks` só por leitura.

## Raio de impacto

- `RADIUS_REM`, `repoRoot`, `kickoffFile` e `schema` passaram a ser exportados. O formulário importa `documents.mjs` no
  navegador e não muda.
- `sharp` na raiz: com `public-hoist-pattern[]=*`, `node_modules/sharp` passa a ser a 0.35.5. Nenhum outro código do
  repositório importa `sharp` direto; o Next declara a própria versão.
- `globals.css`: só o comentário do topo.
- `.claude/commands/kickoff.md`, `README.md`, `DESIGN.md` e `FORKING.md` batem com as flags e o comportamento do código.

## Verificar no `/test`

1. Maior risco: `/favicon.ico` e uma rota do painel respondem 200 com o ícone gerado. Repro: aplicar `#c60113` com logo
   SVG e `--yes`, subir a `app` e pedir as duas URLs. Repetir com um logo PNG em tons de cinza.
2. Marca aplicada nas telas, em claro e escuro, 1440 e 390 px: botão, link e anel no login; item ativo da barra lateral e
   primeira cor do gráfico; chamada principal e ícone da aba na `web`; botão de um e-mail. Roteiro na seção 8 do plano.
3. Segunda execução com `--logo` diz "Nada a mudar" e mantém os bytes. Repro: `shasum` nos cinco ícones, em
   `globals.css` e em `brand.ts` antes e depois.
4. Pergunta do terminal: Enter, `n`, Ctrl-D e Ctrl-C não gravam e saem com 0; `s` e `sim` gravam. Repro:
   `script -q /dev/null pnpm kickoff:brand`, com `git status` após cada um.
5. Cor boa com logo inválido (30x20) e `--yes` sai com 1 e não grava nada.
6. Teste final com falha: sai com 1 e mostra o aviso novo e o `git restore`. Repro: numa cópia descartável, estragar
   `--muted-foreground` e rodar com `--yes`. Colar o comando sugerido e confirmar que ele restaura também os arquivos em
   `[locale]`.
7. Sem `pnpm` no `PATH`, a mensagem diz que não encontrou o `pnpm`. Repro na mesma cópia:
   `PATH=/usr/bin:/bin <caminho do node> scripts/kickoff/brand.mjs --yes`.
8. Falha de escrita no meio lista gravados e faltantes. Repro: `chmod a-w packages/email/brand.ts` antes do `--yes`, e
   restaurar a permissão depois.
9. SVG com `<image href="file:///...">` ou `http://` não puxa o recurso externo. Repro: logo apontando para um PNG local
   de cor chapada e leitura dos pixels do `icon.png`.
10. Cor vazia, `red` e `#fff` no `kickoff.json` saem com 1 e citam `brand.primaryColor`.
11. `pnpm kickoff:test` depois das correções, e a linha do CI.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| Gravação, confirmação, `runChecks` e `writeAll` sem teste automatizado (handoff) | continua aberta |
| `kickoff:test` fora do CI (handoff) | fora de escopo; já é o item 26 das tarefas diretas do `BACKLOG.md` |
| Bytes dos ícones medidos só em macOS arm64 (handoff) | continua aberta |
| O caso de cor malformada confere `#rrggbb`, mas não o campo `brand.primaryColor` | nova, aberta |
| Nenhum caso do processo passa `--logo`; a recusa conjunta de cor e logo não tem teste | nova, aberta |

## Decisões

Tomadas nesta revisão:

- Corrigir as mensagens sem acrescentar suporte a Windows (`least_impact`).
- Não incluir `--sidebar` entre as superfícies do anel (`least_impact`). O plano adotou os pares do
  `themeContrast.test.ts` como critério, e mudar só o script faria os dois divergirem. Recomendo uma tarefa direta que
  acrescente o par no teste e no `color.mjs` juntos.

Em aberto: nenhuma. As 13 decisões do plano continuam valendo.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | `Checked 1520 files in 776ms. No fixes applied.` |
| `pnpm turbo run typecheck` em `app`, `@repo/design-system` e `@repo/email` | `3 successful, 3 total` |
| `pnpm kickoff:test`, depois das correções | 94 de 94 passaram |
| Paridade de i18n | não rodou; nenhuma chave mudou |

`scripts/kickoff` é JavaScript sem `typecheck` próprio; só o Biome o cobre.

## Commits

| # | Mensagem | Arquivos | Commit |
|---|----------|----------|--------|
| 1 | `fix(kickoff): make the kickoff:brand error messages actionable` | `scripts/kickoff/brand.mjs` | `da9ae94d` |
| 2 | `docs(features): brand-apply-command` | `docs/features/brand-apply-command/review/review.md`, `docs/features/brand-apply-command/STATE.md` | o commit que traz este arquivo |

Título de PR sugerido: `feat(kickoff): apply the kickoff brand to themes, emails and icons`.

Os dois commits foram enviados para `origin/feat/brand-apply-command`.

# Revisão: comparação de telas do design system

Escopo: `git diff origin/main...HEAD`. Nenhum achado bloqueante. Um defeito no CI foi corrigido aqui: a evidência não
subia justamente quando a comparação falhava.

## Branch

`feat/design-system-visual-regression`, criada pelo board a partir de `main` e mantida como estava. O nome passa no regex
de validação (forma sem `project`, permitida para mudança em vários workspaces).

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `.github/workflows/ci.yml:253` | O upload de `visual-diff` usava `always() && steps.report.outputs.changed != '0'`. Quando o `report.mjs` reprova, ele não grava saída. No runner, propriedade ausente vale `null`, e `null` comparado com `'0'` vira `0 == 0`. O artefato não subia no único caso em que o job fica vermelho. O handoff afirma o contrário ("com `changed` vazio, o upload continua ligado") | corrigido |
| 🟡 | `docs/SETUP.md`, "Comparação visual" | A seção `feature-flag` mora em `FeatureFlagSection.tsx` e o `sections.ts` só lê o `page.tsx`. O texto dizia que seção nova entra sozinha, sem essa exceção | documentado |
| 🟡 | `docs/SETUP.md`, "Comparação visual" | `SIGTERM` externo ou `--global-timeout` deixa o contêiner de pé na porta 3030, e a execução seguinte falha por porta ocupada. Nada dizia como sair disso | documentado |
| 🟢 | `apps/e2e/visual/browserServer.ts:32` | O `run-server` não confere `Origin` nem exige caminho secreto. Uma página aberta no navegador de quem roda o comando poderia conectar em `ws://127.0.0.1:3030` enquanto a suíte está de pé e dirigir o navegador do contêiner | registrado, ver "Segurança" |
| 🟢 | `.github/workflows/ci.yml:144` | O filtro não cobre `apps/e2e/support/`, `apps/e2e/tests/global.setup.ts`, o seed do emulador nem o texto de `routes.home`. Eles mudam o nome no `profile-dropdown` e na `navbar`, ou a primeira migalha do `page-breadcrumb`. A diferença só apareceria na próxima PR de design system | registrado |
| 🟢 | `apps/e2e/visual/references/` | Apagar uma seção do playground deixa três PNG órfãos, e nada avisa | registrado |
| 🟢 | `apps/e2e/visual/summary.mjs:73` | Mensagem de erro com várias linhas ou código de cor quebra a lista "Problems" do sumário. O texto continua legível no log | registrado |

### O que confere

- **Gatilho por caminhos.** A expressão extraída do YAML dá `true` para `globals.css`, `page.tsx` do playground,
  `AiExample.tsx`, `Navbar.tsx` da `app` e uma referência. Dá `false` para rota da API, SDK, `pnpm-lock.yaml` e teste do
  design system.
- **Diferença não esconde falha.** Só conta como diferença o teste que anexou `-actual.png`. Falha de setup, captura
  pulada, seção não encontrada, erro fora dos testes e zero comparações entram em `problems` e reprovam. Sem
  `results.json`, o `readFileSync` lança e o passo falha. O checkout do CI é novo, então não há relatório antigo para ler.
- **Seções e imagens.** 27 ids no `page.tsx` e 27 arquivos em cada pasta (`light`, `dark`, `mobile`), com os mesmos nomes
  nas três e nenhum arquivo repetido. São 1.896 KB. Todas têm 951 px de largura no desktop e 358 px no celular, e os PNG
  não carregam metadado de texto. Nenhum documento de uso cita 26 ou 78. O plano e o `STATE.md` citam porque são de antes
  da seção `ai`.
- **Versão da imagem.** Sai do `package.json` do `@playwright/test` instalado, e o `run-server` é o `playwright-core` do
  repositório. Subir o Playwright troca os dois juntos.
- **Data.** A única data nas seções é fixa (`SAMPLE_RENEWAL_DATE`).
- **Documentação.** O `ci.yml` tem nove jobs, como o `SETUP.md` diz.

Abri 14 das 81 imagens: `light/{footer,ds-feedback,navbar,scroll-to-top,ds-card,ds-catalog}`,
`dark/{profile-dropdown,ds-table,ai,ds-misc}` e `mobile/{ds-fields,ds-table,container,navbar}`. Seção inteira, tema certo,
e só dados de exemplo (`example.com` e o usuário do seed).

### Segurança

Revisão focada no diff, sem a auditoria completa.

- O workflow segue com `permissions: contents: read`, sem bloco próprio nos jobs novos e sem segredo. PR vinda de fork
  roda com o mesmo token de leitura.
- `sections` chega ao `run:` por variável de ambiente entre aspas, e os ids passam por `[\w-]+`. Não há interpolação de
  `${{ }}` em shell.
- As actions usam os SHAs dos jobs existentes.
- O contêiner monta só o `playwright-core`, em leitura, roda como `pwuser`, e a porta sai apenas em `127.0.0.1`.
- O `run-server` roda sem `--unsafe`, então quem conecta não escolhe executável nem argumentos do navegador. O alcance
  de uma conexão indevida fica no navegador do contêiner, durante a execução. Passar `--path` com um valor sorteado
  fecharia a porta. A mudança mexe na conexão entre a suíte e o contêiner e só se prova executando, por isso não entrou
  aqui.

## Correções aplicadas

- `.github/workflows/ci.yml`: a condição do upload passou a olhar o resultado do passo.

  ```yaml
  # antes
  if: always() && steps.report.outputs.changed != '0'
  # depois
  if: always() && (steps.report.outcome != 'success' || steps.report.outputs.changed != '0')
  ```

- `apps/e2e/visual/report.mjs`: o comentário justificava a ausência de saída pelo upload, o que era falso. Agora diz o
  motivo que vale. O código não mudou.
- `docs/SETUP.md`: a exceção da `feature-flag` e como parar um contêiner que sobrou.

A regra de comparação foi lida no código do `actions/runner` (`EvaluationResult.cs` e `Index.cs`). O condicional do
`visual-changed` não tem o mesmo problema: com a saída ausente, `null != ''` dá falso, que é o resultado esperado.

## Raio de impacto

- **CI de todas as PRs:** o job `changes` ganha uma saída. `product` não mudou, e `e2e`, `coverage` e `generator` seguem
  iguais.
- **PR de aparência:** ganha um job de até 25 min. Ele fica vermelho quando não consegue comparar, e isso segura o merge
  pelo board (`requireChecks: true`), como decidido no plano (D12).
- **Raiz:** dois scripts novos. `pnpm e2e` e a linha do gate não mudam.
- **Forks:** herdam 1,9 MB de imagens e passam a receber aviso até refazer as referências depois da troca de marca. O
  roteiro está em `docs/FORKING.md` §3.2.
- **Produto:** nenhum arquivo de app, API, SDK ou tradução mudou.

O que foi implementado corresponde ao corte da spec.

## Verificar no `/test`

1. **Comparação completa sem diferença.** Só 27 das 81 capturas foram comparadas depois do último merge. Repro:
   `pnpm visual`, esperado 81 comparadas e 0 diferenças. Reserve mais de 40 min no Mac.
2. **Ruído entre execuções**, com `threshold` 0,02 e `maxDiffPixels` 0. Repro: repetir o item 1 cinco vezes. Se o tempo
   não der, repetir ao menos `ds-table`, `ds-feedback` e `ai` com `-g` e dizer no relatório o que ficou sem medir.
3. **Token de raio aponta as seções com botão.** Repro: trocar `--radius-md` em
   `packages/design-system/styles/globals.css` por `calc(var(--radius) - 8px)` e rodar com
   `--project=light -g "ds-button|footer|ds-badge"`. Esperado: `ds-button` e `footer` falham, `ds-badge` passa. Reverter.
4. **`pnpm visual:update` regrava só o que mudou.** Repro: ainda com o item 3, rodar o update com o mesmo recorte e
   conferir o `git status`. Reverter token e imagens.
5. **Relatório numa diferença e numa falha.** Repro: com o `results.json` do item 3,
   `GITHUB_OUTPUT=/tmp/out node apps/e2e/visual/report.mjs` sai com 0 e grava `changed`. Sem o `results.json`, sai com 1 e
   não grava nada.
6. **Docker parado.** Repro: `DOCKER_HOST=unix:///tmp/nope.sock pnpm visual`. Esperado: falha com a mensagem do cliente
   `docker`.
7. **Contêiner derrubado no fim normal e no `Ctrl+C`.** Repro: `docker ps --filter publish=3030` vazio depois de cada um.
   Conferir também que o comando documentado acha o contêiner enquanto a suíte roda.
8. **As 67 imagens não abertas aqui.** Repro: abrir e conferir enquadramento, tema e ausência de dado pessoal.
9. 🔒 **Só com a PR aberta:** referências gravadas no Mac passam no runner, o job cabe em 25 min, e `visual-diff` sobe
   quando o passo `report` falha.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| `report.mjs` sem teste (código de saída e saídas gravadas) | veio do handoff, continua aberta. Um teste que roda o script com um `results.json` temporário cobre, mas o caminho hoje é fixo |
| Filtro `appearance` do `ci.yml` sem teste | nova. A expressão só foi conferida à mão, no `/develop` e aqui |
| Referência órfã | nova. Um teste que compare `readSectionIds()` com os arquivos de `references/` pega sem Docker. Deve acusar só a sobra: acusar a falta deixaria o `verify` vermelho em seção nova, contra a decisão de avisar sem bloquear |

## Decisões

**Em aberto:** nenhuma.

**Tomadas nesta etapa:**

- Corrigir o upload pela condição do passo, sem fazer o `report.mjs` gravar um valor especial na falha.
- Documentar a `feature-flag` como fora da comparação, em vez de ampliar o `sections.ts`. A seção não renderiza com a flag
  desligada, então incluí-la deixaria o comando sempre vermelho.
- Manter o filtro como está. Ampliar para `apps/e2e/support/` ligaria um job de até 25 min em PR que quase nunca muda a
  aparência.
- Deixar o `--path` sorteado do `run-server` como sugestão.

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm check` | `Checked 1970 files in 5s. No fixes applied.` |
| `pnpm --filter e2e typecheck` | sem erro |
| Paridade de i18n | não se aplica, o diff não toca tradução |

O `ci.yml` carrega como YAML válido depois da edição. O `actionlint` não está instalado nesta máquina.

## Commits

| # | Mensagem | Arquivos | Commit |
|---|----------|----------|--------|
| 1 | `ci: upload the visual evidence when the report fails` | `.github/workflows/ci.yml`, `apps/e2e/visual/report.mjs` | `e3876e35` |
| 2 | `docs: list what the visual comparison misses and how to stop its container` | `docs/SETUP.md` | `6cea86e1` |
| 3 | `docs(features): design-system-visual-regression` | `docs/features/design-system-visual-regression/review/review.md`, `docs/features/design-system-visual-regression/STATE.md` | o que traz este arquivo |

Os três foram enviados para `origin/feat/design-system-visual-regression`.

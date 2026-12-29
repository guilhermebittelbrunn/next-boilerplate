# Revisão: comparação de telas do design system

Duas passadas. A primeira terminou em `9a7ddee3`; depois dela o `/test` reprovou porque o contêiner do navegador ficava
de pé. A segunda, abaixo, lê a correção (`7638cfc6`, `e6ccb6db`) e os testes do QA (`34d150a8`), e mede de novo o raio de
impacto do diff inteiro contra `origin/main`.

Nenhum achado bloqueante. O encerramento do contêiner se sustenta pela leitura do código do Playwright. Duas correções
pequenas entraram, no cache do gate e no roteiro de remoção para fork.

## Branch

`feat/design-system-visual-regression`, criada pelo board a partir de `main` e reutilizada. Passa no regex de validação
(forma sem `project`, permitida para mudança em vários workspaces). `origin/main` (`8b8b0616`) já está contida nela.

# Segunda passada

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `turbo.json`, task `test` do `e2e` | `visualReferences.test.ts` lê o `page.tsx` do playground e `visualCiFilter.test.ts` lê o `ci.yml`. Os dois ficam fora de `apps/e2e`, e o `--dry=json` do turbo não listava nenhum entre as entradas da task. Quem apagasse uma seção ou mudasse o filtro receberia o resultado antigo do cache, verde. No CI o cache começa vazio, então o erro só apareceria lá | corrigido |
| 🟡 | `docs/SETUP.md:513` | O roteiro do fork que apaga o playground mandava remover dois testes. O `visualReferences.test.ts`, criado depois, importa `../visual/sections` no topo do arquivo: sem a pasta, ele falha no import antes de o `describe.skipIf` agir, e o `typecheck` falha junto | corrigido |
| 🟢 | `apps/e2e/visual/browserServer.ts:26` | O `run-server` continua sem segredo no caminho. Uma página aberta na máquina de quem roda a suíte pode dirigir o navegador do contêiner enquanto ela está de pé | registrado na primeira passada, sem mudança |
| 🟢 | `apps/e2e/playwright.config.ts` | Um `SIGTERM` ou `SIGKILL` no processo do Playwright encerra o contêiner, mas os servidores e emuladores não têm o mesmo mecanismo e podem continuar nas portas deles. O `pnpm e2e` já se comporta assim, e o `SETUP.md` só promete a saída do contêiner | registrado, medir no `/test` |

## Ciclo de vida do contêiner

Lido em `playwright/lib/runner/index.js` e `playwright-core/lib/coreBundle.js`, versão 1.63.0.

| Situação | O que o código faz |
|----------|--------------------|
| Causa do defeito | confirmada. Com navegador aberto, o `run-server` registra um tratador de `SIGTERM` que só fecha os navegadores. Quando eles fecham, o tratador sai, e por isso um segundo sinal derrubava o processo |
| Fim normal, teste que falha e `Ctrl+C` | o Playwright manda `SIGTERM` ao grupo do processo, o cliente `docker` repassa, o `--init` entrega ao `bash`, que não tem tratador e sai. O contêiner termina com ele, seja qual for o estado do servidor |
| Cliente ou Playwright morto com `SIGKILL` | o Playwright abre o stdin do `webServer` como pipe e nunca escreve nele. Com a morte do dono o pipe fecha, o `cat` termina, o `wait -n` retorna e o `bash` sai |
| Segundo `Ctrl+C` durante a descida | se o Playwright morrer sem concluir o teardown, o stdin fecha e vale o caso anterior |
| `cat` lendo do descritor 3 | necessário. O shell liga o stdin de processo em segundo plano a `/dev/null`, e sem a cópia o contêiner sairia ao subir |
| Servidor cai no meio da suíte | o contêiner sai, as capturas seguintes falham sem `-actual.png` e o `report.mjs` reprova o job. Não passa por diferença |
| Porta com servidor HTTP | a execução para com `already used`, antes de subir o contêiner |
| Porta tomada entre a checagem e o `docker run` | o `docker run` falha, o Playwright mostra o código de saída e desfaz o que subiu |
| `sh -c` com aspas aninhadas | a string não tem `$`, crase nem aspas internas. A porta passa por `Number()`, então a variável de ambiente não injeta comando |

As medições do handoff usaram só o Docker Desktop. No runner do GitHub a máquina é descartada, então contêiner que sobre
ali não atrapalha a execução seguinte. Falta medir num Linux com Docker nativo (item 2 da lista abaixo).

## Segurança

Revisão focada no diff, em modo de orientação. Nenhuma fronteira nova desde a primeira passada.

- A porta sai só em `127.0.0.1`. O `-i` liga o contêiner a um pipe do Playwright, sem dar entrada a mais ninguém.
- Nenhuma variável de ambiente do host vai para o contêiner. O volume é só o `playwright-core`, em leitura, e o processo
  roda como `pwuser`.
- O workflow segue com `permissions: contents: read` e sem segredo nos jobs novos. `sections` chega ao shell por variável
  entre aspas.
- O artefato `visual-diff` não leva a configuração dos servidores: com `webServer` em lista, o Playwright grava
  `webServer: null` no `results.json`. A sessão salva em `.auth` também fica fora.

## Correções aplicadas

- `turbo.json`: entrada `e2e#test` com o `ci.yml` e o `page.tsx` do playground entre as entradas da task, no mesmo formato
  de `env-doctor#test`. Mantém `dependsOn: ["^test"]`. O `--dry=json` passou de 129 para 131 entradas, com os dois
  arquivos.
- `docs/SETUP.md`: o roteiro de remoção cita `apps/e2e/__tests__/visual*.test.ts` e a entrada nova do `turbo.json`.

## Raio de impacto

- **CI de todas as PRs:** o job `changes` ganha uma saída. `product` não mudou, e `e2e`, `coverage` e `generator` seguem
  iguais.
- **PR de aparência:** ganha um job de até 25 min. Ele fica vermelho quando não consegue comparar, e isso segura o merge
  pelo board (`requireChecks: true`), como decidido no plano (D12).
- **Raiz:** dois scripts novos. `pnpm e2e` e a linha do gate não mudam.
- **Forks:** herdam 1,9 MB de imagens e passam a receber aviso até refazer as referências depois da troca de marca. O
  roteiro está em `docs/FORKING.md` §3.2.
- **Produto:** nenhum arquivo de app, API, SDK ou tradução mudou.
- **Cache do gate:** mudar o `ci.yml` ou o `page.tsx` do playground passa a reexecutar os testes do `apps/e2e`.

O que foi implementado corresponde ao corte da spec.

## Verificar no `/test`

1. **O defeito que reprovou a etapa, com o comando literal.** Repro: `pnpm visual` e, ao terminar,
   `docker ps --filter publish=3030`; depois `pnpm visual` de novo. Esperado: lista vazia e a segunda execução começa. Se a
   3030 estiver ocupada por outra worktree, use `VISUAL_BROWSER_PORT` e a mesma porta no filtro.
2. **Encerramento em Docker nativo no Linux.** O handoff mediu só no Docker Desktop. Repro: num Linux, abrir uma captura,
   mandar `kill -9` no processo do Playwright e conferir `docker ps --filter publish=3030`. Sem máquina Linux, fica 🔒.
3. **Servidores depois de um sinal externo.** Repro: com a suíte completa de pé, `kill -TERM <pid do Playwright>` e
   `lsof -ti` nas portas 3000, 3001, 3002, 8080 e 9099. O contêiner deve sumir. Se os servidores ficarem, registrar como
   comportamento herdado do `pnpm e2e`.
4. **Comparação completa sem diferença.** Esperado: 81 comparadas e 0 diferenças. Nas etapas anteriores rodaram 27 e 6.
   Reserve mais de 40 min no Mac.
5. **Ruído entre execuções**, com `threshold` 0,02 e `maxDiffPixels` 0. Repro: repetir o item 4 cinco vezes. Se o tempo
   não der, repetir ao menos `ds-table`, `ds-feedback` e `ai` com `-g` e dizer no relatório o que ficou sem medir.
6. **Critérios 3, 8 e 9**, que o QA não executou: borda igual ao cartão no escuro, altura de `typography` e seção com id
   novo. O repro de cada um está em `criterios-aceite.md`.
7. **Cache do gate.** Repro: rodar `pnpm turbo run test --filter=e2e` duas vezes, a segunda sai do cache. Trocar um
   espaço no `ci.yml` e rodar de novo: a task `e2e#test` executa. Reverter.
8. 🔒 **Só com a PR aberta:** referências gravadas no Mac passam no runner, o job cabe em 25 min, e `visual-diff` sobe
   quando o passo `report` falha.

Token de raio, update seletivo, relatório, Docker parado e as 81 imagens já foram confirmados pelo QA. A correção não
tocou nesses caminhos.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| `report.mjs`, filtro `appearance` e referência órfã | fechadas pelo QA em `34d150a8`. Os dois últimos só valiam com o cache vazio; a entrada do `turbo.json` resolve isso |
| Ciclo de vida do contêiner | aberta. Só se prova com Docker, e conferir a string do comando não provaria nada. Concordo com o handoff |
| Seção `feature-flag` fora da comparação | fora de escopo, documentada no `SETUP.md` |

## Decisões

**Em aberto:** nenhuma.

**Tomadas nesta passada:**

- Declarar os arquivos externos no `turbo.json`, em vez de desligar o cache da task, como o repositório já faz em
  `env-doctor`, `vercel-provision` e `production-smoke`.
- Corrigir o roteiro do fork, sem trocar o import do teste por um dinâmico. O `visualSections.test.ts` tem o mesmo import
  no topo e já estava na lista de remoção.
- Manter o `run-server` sem `--path` sorteado. A recomendação da primeira passada continua como sugestão.

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm check` | `Checked 1973 files in 12s. No fixes applied.` |
| `pnpm --filter e2e typecheck` | sem erro |
| `pnpm turbo run test --filter=e2e`, com a entrada nova do `turbo.json` | 9 arquivos, 67 testes, todos passam |
| Paridade de i18n | não se aplica, o diff não toca tradução |

## Commits da segunda passada

| # | Mensagem | Arquivos | Commit |
|---|----------|----------|--------|
| 1 | `chore: rerun the e2e unit tests when the files they read change` | `turbo.json` | `42958757` |
| 2 | `docs: complete what a fork removes along with the playground` | `docs/SETUP.md` | `571758d1` |
| 3 | `docs(features): design-system-visual-regression` | `docs/features/design-system-visual-regression/review/review.md`, `docs/features/design-system-visual-regression/STATE.md` | o que traz este arquivo |

Os três vão para `origin/feat/design-system-visual-regression`.

# Primeira passada

Números de linha e situação são os daquela etapa. O terceiro achado (contêiner que sobra) foi só documentado aqui, o
`/test` mostrou que acontecia em toda execução, e a correção é a que a segunda passada revisou. O achado das referências
órfãs foi fechado por um teste.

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

### O que foi conferido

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

## Decisões

- Corrigir o upload pela condição do passo, sem fazer o `report.mjs` gravar um valor especial na falha.
- Documentar a `feature-flag` como fora da comparação, em vez de ampliar o `sections.ts`. A seção não renderiza com a flag
  desligada, então incluí-la deixaria o comando sempre vermelho.
- Manter o filtro como está. Ampliar para `apps/e2e/support/` ligaria um job de até 25 min em PR que quase nunca muda a
  aparência.
- Deixar o `--path` sorteado do `run-server` como sugestão.

## Commits

`e3876e35` (upload da evidência), `6cea86e1` (limitações no `SETUP.md`) e `9a7ddee3` (artefatos).

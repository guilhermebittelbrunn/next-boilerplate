# QA: comparação de telas do design system

Resultado: bloqueado. A comparação acusa o que deve e nomeia a seção, mas o contêiner do navegador fica de pé depois de
cada execução, e a execução seguinte não começa. A comparação completa das 81 referências continua sem ser feita.

## Defeito

**O contêiner do navegador sobrevive ao fim da execução.** Arquivos: `apps/e2e/visual/playwright.config.ts` (entrada
`browser` do `webServer`) e `apps/e2e/visual/browserServer.ts`.

| Situação | Contêiner depois |
|----------|------------------|
| Recorte do raio, saída 1 (3 falhas) | de pé |
| Update do mesmo recorte, 8 passaram | de pé |
| Config só com o `browser` e um teste que captura a tela, 3 vezes | de pé nas 3 |
| Execução completa encerrada com `SIGINT` | de pé |
| Mesma config com um teste que não abre o navegador, 2 vezes | derrubado |

Com o contêiner sobrando, a execução seguinte para com `http://127.0.0.1:3330/ is already used`. Aumentar o
`gracefulShutdown` para 40 s não resolveu: a execução passou a levar 1 min e o contêiner ficou. Um
`docker kill --signal=TERM` direto o encerra na hora, então o sinal do Playwright não está chegando nele pelo cliente
`docker`. A causa disso não foi determinada.

No começo desta etapa já havia um contêiner de outra worktree, criado mais de três horas antes, ainda na porta 3030.

Correção sugerida, não testada: dar `--name` ao contêiner e removê-lo com `docker rm -f` num `globalTeardown`, além de
remover um que tenha sobrado antes de subir. O CI não é afetado, porque o runner é descartado.

O handoff afirmava que o fim normal e o `SIGINT` derrubam o contêiner. As duas afirmações caíram. Medido só no Docker
Desktop deste Mac.

## Lista "Verificar no /test"

| # | Item | Veredito |
|---|------|----------|
| 1 | Comparação completa sem diferença | não confirmado. Só 6 das 81 capturas rodaram (`tokens` e `typography` nas três variações), sem diferença |
| 2 | Ruído em cinco execuções | não medido. Nenhuma rodada completa |
| 3 | Token de raio aponta as seções com botão | confirmado no recorte: `ds-button` (814 pixels), `footer` e `page-form-footer` falharam, `ds-badge` passou |
| 4 | `visual:update` regrava só o que mudou | confirmado no recorte: três PNG alterados, o de `ds-badge` não. Update completo sem mudança não rodou |
| 5 | Relatório numa diferença e numa falha | confirmado: com diferença, saída 0, `changed=3` e `sections=footer, page-form-footer, ds-button`. Sem `results.json`, saída 1 e nenhuma saída gravada |
| 6 | Docker parado | confirmado com `DOCKER_HOST` inválido: `failed to connect to the docker API`, saída 1 |
| 7 | Contêiner derrubado no fim e no `Ctrl+C` | derrubado (ver "Defeito"). O `docker ps --filter publish=<porta>` documentado acha o contêiner |
| 8 | As imagens não abertas | confirmado: as 81 foram vistas em três folhas de contato, com tema certo, seção inteira e só dados de exemplo |
| 9 | CI com a PR aberta | 🔒 |

O filtro do CI, extraído do YAML, deu `false` para rota da API, SDK, `pnpm-lock.yaml` e teste do design system, e `true`
para `globals.css`, o `page.tsx` do playground e uma referência. A condição de upload da evidência foi conferida por
leitura; só a PR prova o artefato.

Do handoff, "setup, tema e captura funcionam com o contêiner" se confirmou. "O fim normal derruba o contêiner" não.

## Tempo

| Execução | Duração |
|----------|---------|
| Recorte do raio (4 `setup` e 4 capturas), servidores já de pé | 3,5 min |
| Update do mesmo recorte | 4,2 min |
| Completa, encerrada por mim | 8,3 min, 4 `setup` e 6 capturas |

Na tentativa completa o load ficou entre 40 e 72 por causa de outras tarefas na máquina. O login do `setup` levou 2,2
min, e as primeiras capturas, 2 min cada. Depois caíram para cerca de 55 s. A tentativa não serve para estimar o tempo
numa máquina livre.

## Testes

| Comando | Resultado |
|---------|-----------|
| `vitest run __tests__/visual` em `apps/e2e` | 5 arquivos, 26 testes, todos passaram |
| `playwright test --list` em `apps/e2e` | 47 testes em 11 arquivos |
| `pnpm turbo run lint typecheck test //#test:scripts`, 1ª tentativa | falhou em `@repo/payments#test`: `Timeout starting forks runner`, nenhum teste chegou a rodar, com a comparação rodando junto |
| Mesma linha com `--continue` e sem a comparação | lint sem correções (1973 arquivos); `api` 3493/3493, `design-system` 341/341, `auth` 282/282, `shared` 159/159, `internationalization` 108/108, `next-config` 100/100, `e2e` 67/67, `sdk` 66/66, `security` 65/65, `generators` 45/45, `payments` 21/21; `app` 2266/2266, `web` 586/592 e `production-smoke` 71/72; 33 de 36 tasks com sucesso, em 15 min |
| `headerSession.test.tsx` (`web`) e `limits.test.mjs` (`production-smoke`) isolados | 11/11 e 10/10 |
| `biome check apps/e2e` | sem correções |

As três tasks que falharam foram `api#test`, `web#test` e `production-smoke#test`; lint e typecheck passaram. As sete
falhas em `web` e `production-smoke` são de tempo esgotado, em arquivos que o diff não toca, e passaram isoladas. Em
`api`, os 3493 testes que rodaram passaram, mas um worker do Vitest não subiu a tempo (`Timeout starting forks
runner`). Os 245 arquivos reportados passaram, e o que ficou no
worker que não subiu pode não ter rodado. Não repeti a suíte. Tudo isso aconteceu com o load acima de 40.

`test:emulator` não rodou: a porta 8080 está ocupada por outra worktree e o diff não toca a API.

Testes criados, todos sem contêiner:

- `apps/e2e/__tests__/visualReferences.test.ts`: acusa referência órfã.
- `apps/e2e/__tests__/visualReport.test.ts`: código de saída e saídas do `report.mjs`.
- `apps/e2e/__tests__/visualCiFilter.test.ts`: a expressão `appearance` do `ci.yml`.

Nenhum é da faixa cara. O comportamento do contêiner só se prova executando e não ganhou teste.

### Lacunas herdadas

| Lacuna | Situação |
|--------|----------|
| `report.mjs` sem teste | fechada |
| Filtro `appearance` sem teste | fechada |
| Referência órfã | fechada |
| Comparação completa e cinco rodadas | aberta |
| Job `visual` no runner do GitHub | aberta, depende da PR |
| Seção `feature-flag` fora da comparação | fora de escopo, documentada no `SETUP.md` |

## Critérios

Em `criterios-aceite.md`: 9 ✅, 2 ❌ e 5 🔒.

## Evidências

- Diferença do raio: a imagem marca os cantos de todos os botões de `ds-button`, menos o `XS`, o `Fantasma` e o `Link`.
  O resto da seção fica igual.
- Referências: 27 por variação, 1.896 KB, `panel-navbar-controls` só com título e descrição, como o plano previa.
- Prints enviados ao board: botões em claro e escuro, a diferença do raio e o breadcrumb no celular.

Não há tela de produto no diff, então `/impeccable audit` e a passada com `agent-browser` não se aplicam.

## Achado fora do diff

Na referência `mobile/page-breadcrumb.png`, a 390 px, o separador do breadcrumb com três níveis fica por cima do texto
`Playground`. O componente não mudou nesta branch. A imagem registra o defeito como referência; quem o corrigir precisa
regravá-la.

## Ambiente

Subi emuladores, `api`, `app` e `web` nas portas 3102, 3100, 3101, 8180, 9099, 9199 e 4001, e o contêiner nas portas
3330 e 3331. Para reaproveitar os servidores entre recortes, usei configs temporárias em `apps/e2e/zz-qa/`. A comparação
rodou por elas, com a mesma entrada `browser` da config real, e não pelo `pnpm visual` literal.

Ao final, parei os contêineres que eu subi, encerrei os servidores e apaguei `zz-qa/`. As mudanças temporárias em
`urls.ts`, `firebase.json`, `globals.css` e nas três referências foram revertidas. Não toquei nos processos nem no
contêiner de outras worktrees. Não criei conta nem dado fora do emulador.

# Plano: comparação de telas para mudanças no design system

- **Spec de origem:** `specs/features/design-system-visual-regression.md`. Problema, evidência e corte de MVP estão
  decididos lá e não são rediscutidos aqui.
- **Rodada:** ciclo do agent-board, sem ninguém para responder. As decisões seguem a escada política, spec, padrão do
  repo e menor impacto, e estão na seção 12 com a alternativa descartada.
- **Dependências novas:** nenhuma no `package.json`. O Docker passa a ser pré-requisito de máquina, só para os comandos
  `visual` (decisão D3).

---

## Etapa 1. Análise

### 1. Contexto

`pnpm visual` abre o playground num Chromium fixo, fotografa cada seção em claro, escuro e largura de celular e compara
com imagens versionadas. No CI, a comparação roda só quando a PR toca algo que muda a aparência, e a diferença vira aviso.

| # | Item do corte | Como este plano entrega |
|---|---------------|-------------------------|
| C1 | Um comando compara cada seção em claro, escuro e celular | `pnpm visual`: 26 seções × 3 projetos do Playwright (seções 2 e 7) |
| C2 | A falha diz a seção e mostra antes, depois e diferença | Um teste por seção, com o id no título; relatório HTML do Playwright (7.4) |
| C3 | Outro comando atualiza as referências, visíveis na PR | `pnpm visual:update` grava PNG em `apps/e2e/visual/references/`, no git comum |
| C4 | Referências geradas no mesmo ambiente do CI, de qualquer computador | O navegador roda na imagem oficial do Playwright, `linux/amd64`, nos dois lados (seção 4) |
| C5 | CI só quando a PR toca design system, tema ou playground | Saída `visual` nova no job `changes` (8.1) |
| C6 | A diferença avisa e não bloqueia | Job `visual` verde com diferença, mais o check `visual changed, see the report` (8.2) |
| C7 | O roteiro do fork explica como refazer as referências | `docs/FORKING.md` §3.2 e `docs/DESIGN.md` §6 (seção 9) |

**Fora de escopo**, copiado da spec: telas do produto, outros navegadores, serviço pago e bloqueio do merge. Este plano
também deixa de fora menus, diálogos e tooltips abertos, os idiomas `en` e `es` e o escuro em largura de celular.

**Camadas:**

| Camada | Situação |
|--------|----------|
| `packages/sdk` | N/A: nenhuma chamada nova à API |
| `apps/api` | N/A: nenhuma rota, guard ou `error.code` |
| Firestore | N/A: nenhuma coleção, campo, índice ou regra. A suíte só usa o seed do emulador |
| `apps/app` | N/A: o playground já dá para isolar sem editar nada (seção 2) |
| `apps/web` | N/A |
| `packages/design-system` | nenhum componente muda; só o guia do `bump-ui` |
| `packages/internationalization` | N/A: nenhuma string de UI nova |
| `apps/e2e`, CI, docs | é onde a feature mora |

Cobrança, modo de produto e arranjo dos apps não mudam nada: a suíte roda com os padrões do `.env.example`
(`NEXT_PUBLIC_APP_LAYOUT="split"`, `apps/app/.env.example:102`).

**Referências não lidas:** a documentação online do Playwright e do GitHub Actions. O acesso à web não foi liberado
nesta sessão. O que o plano afirma do Playwright saiu do código instalado (1.63.0); o que afirma do GitHub Actions está
marcado na seção 11.

### 2. As seções do playground

`page.tsx` tem 26 usos de `PlaygroundSection`, com 26 ids distintos (contados por script). O componente renderiza
`<section id={id} aria-labelledby={`${id}-title`}>` (`playground/page.tsx:359-388`). O id é estável, é o destino das
âncoras do menu (`:122-164`) e serve de seletor e de nome de arquivo.

| Grupo | Ids |
|-------|-----|
| Fundação (2) | `tokens` `typography` |
| Estrutura do painel (14) | `page-header` `settings-section` `navbar` `panel-navbar-controls` `language-switcher` `profile-dropdown` `page-breadcrumb` `scroll-to-top` `form-container` `load-error-state` `metric-strip` `footer` `page-form-footer` `container` |
| Design system (10) | `ds-button` `ds-badge` `ds-card` `ds-fields` `ds-table` `ds-feedback` `ds-overlays` `ds-disclosure` `ds-misc` `ds-catalog` |

- As 26 seções são renderizadas de uma vez, irmãs dentro do mesmo `div` (`:502`). Não há abas de página, conteúdo lazy
  nem rota por seção.
- `ds-disclosure` tem `Tabs`, `Accordion` e `Collapsible` dentro dela. A captura pega o estado inicial: primeira aba
  aberta (`:1596-1599`), acordeão e colapsável fechados.
- `ds-feedback` só dispara toast por clique (`:1390-1440`). `ds-overlays` mostra só os gatilhos (`:1547-1582`).
- `panel-navbar-controls` sai só com título e descrição: o componente devolve `null` para quem não é admin
  (`PanelNavbarControls.tsx:215-217`) e a suíte entra como usuário comum. A captura fica, porque o corte pede cada seção,
  e a limitação vai para o `docs/SETUP.md`.

**`page.tsx` não muda.** O spec lê os ids do próprio arquivo com uma expressão regular, já testada contra o arquivo atual
(26 de 26). Seção nova entra na comparação sozinha e aparece como "sem referência", sem lista paralela para manter.

### 3. O que faz a captura variar

O que já não varia: a data de exemplo é fixa (`page.tsx:349`), o avatar é um SVG embutido (`:354-355`), as métricas são
constantes (`:228-241`), a conta vem do seed (`user@example.com`) e o banner de cookies não existe sem
`NEXT_PUBLIC_GA_MEASUREMENT_ID` (`apps/app/.env.example:69`, vazia).

| Fonte | Onde | Como neutralizar |
|-------|------|------------------|
| Spinner e skeleton girando | `skeleton.tsx`, `spinner.tsx`, `Container.tsx` (`LoadingPanel`) | `animations: "disabled"` (padrão do `toHaveScreenshot`): cancela animação infinita e termina a finita (`playwright-core/lib/coreBundle.js`, `inPagePrepareForScreenshots`) |
| Transições e rolagem suave | `apps/app/app/layout.tsx` (`scroll-smooth`), `mode-toggle.tsx:37-38` | o mesmo, mais `reducedMotion: "reduce"` |
| Cursor piscando | nenhum campo recebe foco sozinho | `caret: "hide"` (padrão) |
| Fonte atrasada | Geist por `next/font` (`packages/design-system/lib/fonts.ts`) | o Playwright espera `document.fonts.ready` antes da captura (`coreBundle.js:21784`) |
| Caractere fora da Geist, como o `⌘` (`page.tsx:1699`) | cai na fonte do sistema | a imagem do contêiner fixa as fontes do sistema |
| Navbar `sticky` e botão "voltar ao topo" por cima da seção | `Navbar.tsx` (`sticky top-0 z-40`), `ScrollToTopButton.tsx` (`fixed`, só depois de rolar 300 px) | viewport de 3.000 px de altura: isolada, a seção cabe inteira e a página não rola |
| Selo de desenvolvimento do Next | `nextjs-portal`, já escondido em `showcase/capture.spec.ts:16` | `stylePath` com a mesma regra |
| Posição da seção: a de cima muda de altura e desloca as de baixo em fração de pixel | seções empilhadas em `page.tsx:502` | esconder as irmãs da seção fotografada |
| Hidratação e dados da conta | `ProfileDropdown.tsx` (`useMyAccount`) preenche nome e iniciais no cliente | `waitUntil: "networkidle"` e asserção de que o gatilho do perfil já tem texto |
| Tema errado: `x-theme` e o tema salvo podem vencer o do navegador | `apps/app/app/layout.tsx` (`resolvePreferredTheme`) | gravar `localStorage.theme`, como faz o showcase, e conferir a classe do `<html>` |
| Toasts | só por clique | nada a fazer |

**`next dev`, não build.** A suíte E2E e o showcase já rodam assim (`playwright.config.ts:93-126`), o CSS é o mesmo e o
build de produção na suíte já foi descartado em `e2e-testing` (decisão D4 de lá). O que o modo de desenvolvimento
acrescenta à tela é o `nextjs-portal`, escondido acima.

### 4. Ambiente único de geração e conferência

| Opção | A favor | Contra |
|-------|---------|--------|
| **A. Navegador no contêiner, servidores no host** (escolhida) | Só a renderização precisa ser igual, e ela sai da mesma imagem nos dois lados. O host segue com o próprio `node_modules`, JDK 21 e emuladores | Exige Docker na máquina; no Apple Silicon o contêiner é emulado |
| B. Suíte inteira no contêiner | Um ambiente só | `node_modules` do host é darwin-arm64 e não serve no Linux: pede segundo install, mais JDK 21 e JARs do emulador dentro da imagem |
| C. Gerar no CI por `workflow_dispatch` e baixar o artefato | Não pede Docker | O GitHub só oferece o botão para workflow que já está na branch padrão, então não serve à primeira PR. Cada ajuste custa uma execução inteira |
| D. Uma referência por plataforma | Sem contêiner | Contraria o corte e dobra as imagens |

**Como A funciona.** O Playwright se conecta a um navegador remoto (`connectOptions.wsEndpoint`), e
`exposeNetwork: "<loopback>"` faz o navegador do contêiner alcançar `localhost` e `127.0.0.1` do host pelo próprio
cliente. O padrão cobre os três apps e o emulador de Auth (`coreBundle.js:9677-9682`). Não precisa de `--network host`,
que se comporta diferente no Mac, nem trocar `localhost` por outro nome, que a API recusaria (`support/urls.ts:18-19`).

- **Imagem:** `mcr.microsoft.com/playwright:v<versão>-noble`, com a versão lida do `@playwright/test` instalado. Subir o
  Playwright troca a imagem junto.
- **Arquitetura:** `--platform linux/amd64` sempre, a mesma do runner. A imagem existe para arm64, mas outro binário
  em outra arquitetura abre margem para diferença de rasterização. A folga fica na tolerância (7.3).
- **Servidor do navegador:** a imagem traz os navegadores, não o pacote npm. Em vez de `npx -y playwright@…`, que baixa
  da rede a cada execução, o contêiner monta em leitura o `playwright-core` do repositório e roda o `cli.js` dele. A
  versão é a mesma dos dois lados por construção.
- **Porta:** publicada só em `127.0.0.1`. O `run-server` não tem autenticação e entrega o controle de um navegador.

Conferido nesta máquina em 2026-12-24:

| Afirmação | Resultado |
|-----------|-----------|
| A imagem `v1.63.0-noble` existe para `amd64` e `arm64` | sim, por `docker manifest inspect` |
| Tamanho comprimido | 956 MB em amd64, 937 MB em arm64 |
| `playwright-core` copiado para fora do repo sobe o `run-server` sozinho | sim, e responde `200` em `GET /`, o que serve de sonda para o `webServer` |
| Docker instalado | Docker Desktop 4.89.0, com o daemon **parado** |
| JDK 21 instalado | sim, mas o `java` padrão é o 17 |
| Chromium amd64 emulado no Docker Desktop | **não verificado** |
| `exposeNetwork` de ponta a ponta com o contêiner | **não verificado**, só lido no código |

Por isso o `/develop` começa pelo passo 0 da seção 10.

### 5. Autorização e segurança

- Nenhuma superfície de produto muda. A suíte só fala com emulador: a config importa a base, que recusa ambiente capaz
  de alcançar um projeto real (`playwright.config.ts:21-27`).
- O CI continua com `permissions: contents: read` (`ci.yml:11-12`) e sem segredo.
- As imagens mostram só `user@example.com` e nomes de exemplo. Nenhum dado de pessoa entra no git.

### 6. Tamanho e tempo

- **Capturas:** 26 × 3 = 78 PNG, em 1 pixel por pixel CSS (`scale: "css"`, padrão).
- **Peso: estimativa de 1 a 3 MB no total**, supondo 12 a 40 KB por imagem. Não medido. O pack do repositório tem
  34 MB hoje. O `/develop` mede com `du -ch apps/e2e/visual/references/**/*.png` e grava o número no handoff. Acima de
  5 MB, registre como pendência antes de seguir.
- Refazer tudo, como na troca de marca, soma outro tanto ao histórico.
- **Tempo do job: estimativa de 7 a 10 min.** O job `e2e` inteiro leva hoje de 5 a 8 min. Aqui entram o download da
  imagem e 78 capturas. O número real sai da primeira execução no CI.

---

## Etapa 2. Blueprint

### 7. `apps/e2e`

```
apps/e2e/
  visual/
    playwright.config.ts     config separada, herda da base
    visual.spec.ts           um teste por seção
    sections.ts              lê os ids do page.tsx
    browserServer.ts         comando do contêiner e endereço
    visual.css               stylePath
    summary.mjs              classifica o results.json (funções puras)
    report.mjs               entrada do CI: sumário, outputs e código de saída
    references/{light,dark,mobile}/<id>.png
  __tests__/visualSummary.test.ts
  __tests__/visualSections.test.ts
```

O `pnpm e2e` não enxerga nada disso: o `testDir` dele é `./tests` (`playwright.config.ts:31`). É o mesmo arranjo do
`showcase/`.

#### 7.1 `visual/browserServer.ts`

```ts
import { createRequire } from "node:module";
import path from "node:path";

const DEFAULT_BROWSER_PORT = 3030;
const port = Number(process.env.VISUAL_BROWSER_PORT) || DEFAULT_BROWSER_PORT;

const requireFromHere = createRequire(import.meta.url);
const playwrightTest = requireFromHere.resolve("@playwright/test/package.json");
const playwright = createRequire(playwrightTest).resolve(
    "playwright/package.json"
);
const playwrightCore = createRequire(playwright).resolve(
    "playwright-core/package.json"
);
const { version } = requireFromHere(playwrightTest) as { version: string };

export const BROWSER_IMAGE = `mcr.microsoft.com/playwright:v${version}-noble`;
export const BROWSER_HTTP_URL = `http://127.0.0.1:${port}/`;
export const BROWSER_WS_URL = `ws://127.0.0.1:${port}/`;

// The server has no authentication, so the port is published on the loopback only. The
// platform is pinned because a reference drawn on arm64 is not the image CI would draw.
export const BROWSER_COMMAND = [
    "docker run --rm --init --ipc=host",
    "--platform linux/amd64",
    `-p 127.0.0.1:${port}:${port}`,
    `-v "${path.dirname(playwrightCore)}:/playwright-core:ro"`,
    "--user pwuser --workdir /home/pwuser",
    BROWSER_IMAGE,
    `node /playwright-core/cli.js run-server --port ${port} --host 0.0.0.0`,
].join(" ");
```

A cadeia `@playwright/test` → `playwright` → `playwright-core` foi resolvida a partir de `apps/e2e` e devolve 1.63.0 nos
três. O pnpm não deixa resolver `playwright-core` direto.

#### 7.2 `visual/playwright.config.ts`

```ts
export default defineConfig({
    ...base,
    testDir: ".",
    outputDir: "../visual-results",
    snapshotPathTemplate: "{testDir}/references/{projectName}/{arg}{ext}",
    retries: 0,
    reporter: [
        ["list"],
        ["html", { open: "never", outputFolder: "../visual-report" }],
        ["json", { outputFile: "../visual-results/results.json" }],
    ],
    expect: {
        ...base.expect,
        toHaveScreenshot: {
            threshold: 0.02,
            maxDiffPixels: 0,
            stylePath: "./visual.css",
        },
    },
    use: {
        ...base.use,
        contextOptions: { reducedMotion: "reduce" },
        connectOptions: {
            wsEndpoint: BROWSER_WS_URL,
            exposeNetwork: "<loopback>",
        },
        trace: "off",
        video: "off",
        screenshot: "off",
    },
    projects: [
        {
            name: "setup",
            testDir: "../tests",
            testMatch: /global\.setup\.ts/,
            retries: isCi ? 1 : 0,
            use: { trace: "retain-on-failure" },
        },
        { name: "light", use: DESKTOP, dependencies: ["setup"] },
        {
            name: "dark",
            use: { ...DESKTOP, colorScheme: "dark" },
            dependencies: ["setup"],
        },
        { name: "mobile", use: PHONE, dependencies: ["setup"] },
    ],
    webServer: [
        {
            name: "browser",
            command: BROWSER_COMMAND,
            url: BROWSER_HTTP_URL,
            reuseExistingServer: false,
            gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
            timeout: IMAGE_PULL_TIMEOUT,
            stdout: "pipe",
        },
        ...webServers,
    ],
});
```

- `DESKTOP`: `devices["Desktop Chrome"]` com viewport 1280 × 3000. `PHONE`: 390 × 3000, `isMobile`, `hasTouch` e
  `deviceScaleFactor: 1`; o 2,625 do Pixel 7 obrigaria a reduzir a imagem. Os dois levam
  `storageState: AUTH_STATE.common`.
- `IMAGE_PULL_TIMEOUT = 900_000`: a primeira subida baixa quase 1 GB. Os 300 s da base não bastam em rede comum.
- `gracefulShutdown` é obrigatório. O padrão do Playwright mata o grupo de processos com `SIGKILL`, que derruba o cliente
  `docker` e deixa o contêiner de pé segurando a porta.
- `base.webServer` tem tipo união (objeto ou lista). Normalize numa constante `webServers` antes de espalhar.
- `retries: 0` nas capturas: um falso alarme precisa aparecer, já que a decisão de bloquear o merge depende de contá-los.
- O `setup` é o da suíte, sem cópia. Ele compila rotas que esta comparação não usa; se o tempo no CI incomodar, enxugar
  é ajuste posterior.

#### 7.3 Tolerância

O `threshold` padrão, 0,2, deixaria passar o exemplo que abre a spec, a borda que some no escuro. A comparação ignora
diferença abaixo de `35215 × threshold²` (`coreBundle.js:7005`). Calculado com os tokens atuais de `globals.css`:

| Par de cores | Diferença | O `threshold` precisa ser menor que |
|--------------|-----------|-------------------------------------|
| borda × cartão, claro | 402,1 | 0,107 |
| borda × cartão, escuro | 179,1 | 0,071 |
| `secondary` × cartão, claro | 117,8 | 0,058 |
| `secondary` × cartão, escuro | 69,3 | 0,044 |
| `primary` × cartão, claro | 15.881,9 | 0,672 |

Com 0,02 o corte cai em 14,1, perto de 5 níveis de cinza em 255. Acusa todos os pares acima e absorve o arredondamento
de 1 ou 2 níveis que a emulação de amd64 pode trazer. `maxDiffPixels` começa em 0. Se as cinco execuções limpas ou a
primeira conferência no CI acusarem ruído, suba **`maxDiffPixels`** até cobrir o ruído medido e escreva o número no
handoff. Não suba o `threshold` acima de 0,04.

#### 7.4 `visual/sections.ts` e `visual/visual.spec.ts`

```ts
const SECTION_TAG = /<PlaygroundSection\s/g;
const SECTION_ID = /<PlaygroundSection\s[\s\S]*?\bid="([\w-]+)"/g;

export const parseSectionIds = (source: string) => {
    const ids = [...source.matchAll(SECTION_ID)].map(([, id]) => id);
    const tags = source.match(SECTION_TAG)?.length ?? 0;
    if (ids.length === 0 || new Set(ids).size !== tags) {
        throw new Error(
            `Expected one unique literal id per PlaygroundSection: ${tags} sections, ${new Set(ids).size} ids.`
        );
    }
    return ids;
};
```

```ts
for (const id of readSectionIds()) {
    test(id, async ({ page, colorScheme }) => {
        await openPlayground(page, colorScheme === "dark" ? "dark" : "light");
        await isolateSection(page, id);
        await expect(page.locator(`section#${id}`)).toHaveScreenshot(
            `${id}.png`
        );
    });
}
```

- `openPlayground`: `addInitScript` grava `localStorage.theme`, com a mesma guarda de protocolo de
  `showcase/capture.spec.ts:33-37`; `goto` com `networkidle`; confere a classe do tema no `<html>`; espera o primeiro
  gatilho de perfil, pelo nome `ptBr.apps.app.shared.profileDropdown.triggerLabel`, ter texto.
- `isolateSection`: `addStyleTag` com
  `:has(> section#${id}) > :not(#${id}) { display: none !important; }`. Não depende de classe do Tailwind.
- `visual.css`: `nextjs-portal { display: none !important; }`.

No terminal a falha aparece como `[dark] › visual.spec.ts › ds-button`. O relatório HTML mostra a referência, a captura
atual e a diferença. Os arquivos `-expected.png`, `-actual.png` e `-diff.png` ficam em `visual-results/`.

#### 7.5 Comandos

| Comando | Faz |
|---------|-----|
| `pnpm visual` | compara |
| `pnpm visual:update` | regrava só as referências que mudaram (`--update-snapshots=changed`) |
| `pnpm --filter e2e visual --project=dark -g ds-button` | recorta por variação e seção |
| `pnpm --filter e2e visual:report` | abre o relatório HTML |

`package.json` da raiz ganha `visual` e `visual:update`. `apps/e2e/package.json` ganha `visual`
(`playwright test -c visual/playwright.config.ts`), `visual:update` e `visual:report`
(`playwright show-report visual-report`), e o `clean` passa a incluir `visual-report` e `visual-results`. O `.gitignore`
recebe as duas pastas no bloco do Playwright. Nenhuma regra atual ignora `visual/references/` (conferido com
`git check-ignore`).

`changed`, e não `all`: com `all`, uma diferença dentro da tolerância regravaria o PNG e sujaria o diff.

#### 7.6 `summary.mjs` e `report.mjs`

Mesmo formato de `lighthouse/summary.mjs` e `run.mjs`: funções puras com teste, entrada e saída à parte.

| Resultado do teste no `results.json` | Classe |
|--------------------------------------|--------|
| passou, em `light`, `dark` ou `mobile` | igual |
| falhou com anexo terminado em `-actual.png` | mudou (cobre diferença, referência ausente e captura instável) |
| qualquer outra falha, inclusive do `setup` | não comparado |

`report.mjs` escreve a tabela seção × variação em `GITHUB_STEP_SUMMARY` e grava `changed` (número de seções) e
`sections` (ids separados por vírgula) em `GITHUB_OUTPUT`. Sai com 1 quando o `results.json` não existe, quando há erro
no topo do relatório, quando nada foi comparado ou quando existe "não comparado". Diferença sai com 0.

A separação evita os dois defeitos do `continue-on-error` puro: uma suíte quebrada passar por verde e uma diferença
passar em silêncio.

### 8. CI (`.github/workflows/ci.yml`)

#### 8.1 Filtro no job `changes`

Saída nova `visual`, ao lado de `product`. Só em `pull_request`; em push na `main` é `false`.

```bash
appearance='^(packages/design-system/|apps/app/app/(layout\.tsx|styles\.css)$|apps/app/app/\[locale\]/\(authenticated\)/\(common\)/(layout\.tsx$|\(pages\)/playground/)|apps/app/shared/components/ui/|packages/internationalization/translations/apps/app/pages/common/playground\.ts$|apps/e2e/(visual/|playwright\.config\.ts$|package\.json$)|\.github/workflows/ci\.yml$)'
if [ "$EVENT" = "pull_request" ] &&
   git diff --name-only HEAD^1 HEAD | grep -v '/__tests__/' | grep -qE "$appearance"; then
```

| Caminho | Por quê |
|---------|---------|
| `packages/design-system/`, menos `__tests__/` | componentes, tokens (`styles/globals.css`), fontes e a versão das libs no `package.json` |
| `apps/app/app/styles.css` e `layout.tsx` | CSS global e classes do `<html>` da `app` |
| `(common)/layout.tsx` e `playground/` | a página e a moldura dela |
| `apps/app/shared/components/ui/` | as 14 seções do grupo "Estrutura do painel" mostram esses componentes |
| `translations/.../common/playground.ts` | os textos das seções |
| `apps/e2e/visual/`, config base, `package.json` | a suíte, as referências e a versão do Playwright |
| `ci.yml` | mudança no próprio job |

A expressão foi testada com 14 caminhos: 7 ligam a comparação; rota da API, SDK, `apps/web`, `pnpm-lock.yaml`, docs,
teste do design system e `apps/e2e/tests/` não ligam. O `pnpm-lock.yaml` fica de fora porque muda em qualquer PR de
dependência, e versão direta do design system já aparece no `package.json` dele.

O `git diff --name-only` não põe aspas em caminho com colchetes e parênteses, então a expressão casa com o nome puro.

#### 8.2 Jobs `visual` e `visual-changed`

```yaml
  visual:
    name: visual
    needs: changes
    if: needs.changes.outputs.visual == 'true'
    runs-on: ubuntu-26.04
    timeout-minutes: 25
    outputs:
      changed: ${{ steps.report.outputs.changed }}
      sections: ${{ steps.report.outputs.sections }}
    steps:
      # checkout, pnpm, node, java 21, install and emulator cache: same steps and SHAs as `e2e`.

      # The next step tells a difference, which only warns, from a run that never
      # compared anything, which fails the job.
      - run: pnpm visual
        continue-on-error: true

      - id: report
        run: node apps/e2e/visual/report.mjs

      - if: always() && steps.report.outputs.changed != '0'
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: visual-diff
          path: |
            apps/e2e/visual-report
            apps/e2e/visual-results
            *-debug.log
          retention-days: 14

  # Shows up as an executed check only when something changed: the notice has to be
  # readable in the pull request without turning the job red or asking for write access.
  visual-changed:
    name: visual changed, see the report
    needs: visual
    if: needs.visual.outputs.changed != '' && needs.visual.outputs.changed != '0'
    runs-on: ubuntu-26.04
    timeout-minutes: 5
    steps:
      - env:
          SECTIONS: ${{ needs.visual.outputs.sections }}
        run: echo "::warning title=Appearance changed::$SECTIONS"
```

O job não instala navegador no runner, porque ele vem do contêiner. O reporter `github` fica de fora: ele emitiria
`::error` para cada diferença.

| Situação | `visual` | `visual changed, see the report` | Merge |
|----------|----------|----------------------------------|-------|
| PR não toca a aparência | pulado | pulado | livre |
| Sem diferença | verde | pulado | livre |
| Com diferença | verde, tabela no sumário, artefato | verde, com aviso | livre |
| A suíte não conseguiu comparar | **vermelho** | pulado | trava no board (`requireChecks: true`, `.kanban/board.yml`) |

A última linha é escolha consciente. O corte diz que a **diferença** não bloqueia, e comparação que não rodou não é
diferença. Rodar o job de novo resolve falha de rede.

Alternativas para avisar na PR:

| Alternativa | Por que não |
|-------------|-------------|
| Comentário na PR | pede `pull-requests: write`, não funciona em PR de fork e dispararia o `/mediate` do board (`onPrComment`) |
| Job vermelho | trava o merge pelo board e aciona `/fix-checks` |
| Status neutro ou com texto pela API | pede `checks: write` ou `statuses: write`, contra o comentário que abre o workflow (`ci.yml:8-10`) |

O aviso tem um limite. Os checks passam todos, e o GitHub recolhe a lista quando tudo está verde. Quem quiser o detalhe
abre o check. Se isso se mostrar fraco, a troca é o comentário na PR, com o custo da tabela.

### 9. Documentação

| Arquivo | Mudança |
|---------|---------|
| `docs/SETUP.md` | "São seis jobs" vira oito, com as duas linhas na tabela; parágrafo do `changes` com a saída `visual`; runbook de proteção: não exigir `visual` nem `visual changed, see the report`; Docker em Pré-requisitos, só para `pnpm visual`; seção nova "Comparação visual do design system" depois de "Lighthouse da landing" |
| `docs/FORKING.md` | §3.2: depois do teste de contraste, rodar `pnpm visual:update` e commitar as imagens; §1 "CI": citar os dois jobs; §12: linha `apps/e2e/visual/references/` |
| `docs/DESIGN.md` | §6, passo novo no fim: refazer as referências |
| `packages/CLAUDE.md` | parágrafo do `bump-ui`: depois do teste do pacote, `pnpm visual`, conferir o que mudou e `pnpm visual:update` para o que for intencional. O `table.tsx` cai em `ds-table` |
| `CLAUDE.md` | `pnpm visual` e `pnpm visual:update` nos comandos; na frase do `pnpm e2e` fora do gate, citar o job `visual` |
| `README.md` | os dois comandos no bloco "Comandos" e `visual` na linha de CI (`:238`) |
| `docs/review-checklist.md` | §0: a comparação avisa, não reprova; referência regravada na PR se confere olhando a imagem |

A seção nova do `SETUP.md` cobre: o que é comparado; pré-requisitos (Docker ligado, JDK 21, portas 3000 a 3002 e 3030,
com `VISUAL_BROWSER_PORT` para trocar a última); os quatro comandos; como ler o relatório; como o CI avisa; o
que fazer sem Docker (baixar o artefato `visual-diff` e copiar os `-actual.png` como `references/<variação>/<id>.png`);
as limitações (menus fechados, `panel-navbar-controls` vazio, só `pt-br`, escuro só em desktop); e o que apagar num fork
que remova o playground (`apps/e2e/visual`, os dois jobs, a saída do `changes`, os scripts e os dois testes).

O `CHANGELOG.md` recebe a linha pelo `/spec --close`, não aqui.

### 10. Ordem de implementação

**Passo 0, antes de escrever o resto.** Ligar o Docker (`docker desktop start`), apontar o `JAVA_HOME` para o JDK 21 e
provar o caminho com `browserServer.ts`, a config e uma seção: o contêiner sobe, o login do `setup` passa e a captura sai.

| Se | Então |
|----|-------|
| O daemon não ligar | Escrever o código, não gravar referência feita no Mac, registrar em `infraPending`. O artefato da primeira PR traz as 78 capturas para virar referência |
| O Chromium amd64 cair na emulação | Conferir se o Rosetta está ligado no Docker Desktop. Sem solução, trocar para `linux/arm64` no Mac e medir a diferença contra o CI, que vira pendência aberta |
| O `run-server` montado falhar | Usar `npx -y playwright@<versão> run-server` no contêiner |

1. `browserServer.ts`, `sections.ts`, `visual.css`, `visual.spec.ts`, config, scripts e `.gitignore`.
2. `pnpm visual:update`. **Abrir as 78 imagens** antes de aceitar: seção cortada, tema trocado ou perfil vazio viram
   verdade a partir daqui.
3. Cinco execuções seguidas de `pnpm visual` sem diferença. Se houver ruído, corrigir a fonte; tolerância é o último
   recurso (7.3).
4. `summary.mjs`, `report.mjs` e os testes unitários.
5. `ci.yml`.
6. Documentação e medição do peso das imagens.

**Plano de commits:**

| # | Mensagem | Conteúdo |
|---|----------|----------|
| 1 | `test(e2e): compare playground sections against reference screenshots` | `visual/` sem imagens nem relatório do CI, `visualSections.test.ts`, scripts, `.gitignore` |
| 2 | `test(e2e): add the reference screenshots` | `visual/references/` |
| 3 | `test(e2e): report which sections changed` | `summary.mjs`, `report.mjs`, `visualSummary.test.ts` |
| 4 | `ci: run the visual comparison when the appearance can change` | `ci.yml` |
| 5 | `docs: explain the visual comparison and how a fork redoes it` | os sete documentos |
| 6 | `docs(features): design-system-visual-regression` | artefatos |

**Testes unitários** (Vitest, `apps/e2e/__tests__/`, sem processo externo):

- `visualSummary.test.ts`: tudo igual; diferença; referência ausente; captura instável; falha no `setup`; relatório
  vazio; erro no topo; a mesma seção em duas variações conta uma vez em `changed`.
- `visualSections.test.ts`: extrai ids de um trecho com `description` antes do `id`; recusa id repetido, seção sem id
  literal e arquivo sem seção. Usa texto de exemplo, não o `page.tsx`, para não quebrar o `verify` do fork que apagar o
  playground.

**Env nova:** nenhuma de produto. `VISUAL_BROWSER_PORT` é opcional e só da suíte.

**Rollback:** reverter os commits. Nada fica gravado fora do git.

---

## 11. Critérios de aceite

Marcação: **[local]** dá para provar nesta máquina, com Docker e JDK 21; **[estático]** por leitura ou comando sem subir
nada; **[CI remoto]** só com a PR aberta, e fica 🔒 no `/test` até lá.

# Critérios de Aceite (Checklist)

- [ ] **1. O comando compara as 26 seções nas três variações** [local]
  `pnpm visual` com o Docker ligado sobe contêiner, emuladores e apps, roda o `setup` e termina verde com 78
  comparações: 26 em `light`, 26 em `dark` e 26 em `mobile`. Ao final não sobra contêiner (`docker ps`) nem processo nas
  portas 3000, 3001, 3002 e 3030.

- [ ] **2. Mudar o raio dos botões em um token aponta as seções com botão** [local]
  Trocar `--radius-md` em `packages/design-system/styles/globals.css:159` por `calc(var(--radius) - 8px)` faz o comando
  falhar em `ds-button`, `footer`, `page-header` e `scroll-to-top`, entre outras. `ds-badge` e `ds-catalog`, que usam
  `rounded-full`, continuam passando. O token é revertido no fim, com `git diff` vazio nele.

- [ ] **3. A borda que some no escuro é acusada** [local]
  Igualar `--border` a `--card` só no bloco `.dark` faz falhar seções do projeto `dark` e nenhuma de `light` nem de
  `mobile`. É o exemplo da spec e a razão do `threshold` de 0,02; com 0,2 a mudança passaria.

- [ ] **4. Cinco execuções sem mudança não acusam diferença** [local]
  Cinco `pnpm visual` seguidos, cada um subindo os servidores do zero, terminam verdes. Se a tolerância tiver subido, o
  valor final e o ruído medido estão no handoff.

- [ ] **5. A falha nomeia a seção e mostra antes, depois e diferença** [local]
  Com a mudança do critério 2, o terminal traz a variação e o id da seção em cada falha. O
  `pnpm --filter e2e visual:report` abre as três imagens, e os arquivos `-expected`, `-actual` e `-diff` existem em
  `visual-results/`.

- [ ] **6. O comando de atualizar regrava só o que mudou** [local]
  Ainda com o critério 2 aplicado, `pnpm visual:update` altera no `git status` só as imagens das seções que falharam, e o
  `pnpm visual` seguinte passa. Sem mudança nenhuma, o comando não altera arquivo.

- [ ] **7. As imagens atualizadas aparecem na PR** [estático] e [CI remoto]
  Os 78 PNG estão versionados no git comum, sem `.gitattributes` de LFS, e a soma deles está escrita no handoff. A
  exibição da imagem na aba de arquivos é do GitHub e só se confere na PR.

- [ ] **8. Um problema numa seção não acusa as outras** [local]
  Aumentar a altura de uma seção do começo da página, por exemplo com um parágrafo a mais em `typography`, faz falhar só
  `typography` nas variações afetadas. Sem o isolamento, as seções de baixo mudariam de posição.

- [ ] **9. Seção nova entra sozinha** [local]
  Acrescentar temporariamente uma `PlaygroundSection` com id novo faz o comando falhar com "A snapshot doesn't exist" para
  esse id, sem editar nada em `apps/e2e`. O `pnpm visual` grava a imagem faltante; removida a seção, apague o arquivo.

- [ ] **10. As referências geradas num Mac passam no CI** [CI remoto]
  O job `visual` da PR desta feature termina com `changed=0` contra as referências gravadas no Mac. Localmente só dá para
  provar que a imagem, a versão e a plataforma do contêiner são as mesmas que o job usa.

- [ ] **11. Uma PR que só toca a API não roda a comparação** [estático] e [CI remoto]
  O trecho do `changes`, extraído do YAML e executado com `apps/api/app/(routes)/entities/route.ts`, dá `false`; com
  `packages/design-system/styles/globals.css` e com o `page.tsx` do playground, dá `true`. O job pulado de verdade
  aparece na primeira PR de API depois do merge.

- [ ] **12. A diferença avisa e não bloqueia** [local] e [CI remoto]
  `report.mjs` sobre um `results.json` com diferença sai com 0 e grava `changed` maior que zero. Na PR, `visual` fica
  verde e o check `visual changed, see the report` executa com o aviso. Provar isso exige uma PR com diferença
  proposital, que não faz parte desta entrega.

- [ ] **13. Comparação que não rodou não passa por verde** [local]
  `report.mjs` sai com 1 sem `results.json`, com falha do `setup` e com zero comparações. Com o Docker parado,
  `pnpm visual` falha com a mensagem do cliente `docker` no terminal.

- [ ] **14. A suíte E2E e o gate não mudam** [local]
  `pnpm --filter e2e exec playwright test --list` devolve a mesma lista de antes. `pnpm turbo run lint typecheck test`
  passa sem Docker, e os testes novos aparecem em `apps/e2e`.

- [ ] **15. O CI segue sem permissão de escrita** [estático]
  `ci.yml` mantém `permissions: contents: read`, sem bloco `permissions` nos jobs novos e sem segredo. As actions usam os
  mesmos SHAs dos jobs existentes.

- [ ] **16. O roteiro do fork explica como refazer as referências** [estático]
  `docs/FORKING.md` §3.2 traz o comando depois da troca de cor, com Docker e JDK 21 como pré-requisito e o commit das
  imagens. `packages/CLAUDE.md` traz a comparação depois do `bump-ui`. `docs/SETUP.md` descreve oito jobs e explica o que
  fazer sem Docker.

**O que o `/test` percorre.** Não há tela de produto nova, então a passada com `agent-browser` nos três idiomas não se
aplica. O equivalente visual é abrir as referências das 26 seções nas três variações e conferir enquadramento, tema e
conteúdo. As mudanças temporárias dos critérios 2, 3, 8 e 9 se desfazem no fim, com `git status` limpo.

### Riscos

| Risco | Tratamento |
|-------|------------|
| Chromium amd64 instável na emulação do Mac | passo 0, com saída definida |
| Diferença de rasterização entre a emulação e o runner | `threshold` absorve até 5 níveis de cinza; o critério 10 mede |
| Referência errada gravada na primeira vez | abrir as 78 imagens antes de commitar |
| Subir o Playwright muda o Chromium e várias seções | o CI avisa sem travar; quem sobe a versão roda `pnpm visual:update` |
| Duas PRs mudam a mesma referência | conflito de binário no git: refazer com `pnpm visual:update` na branch atualizada |
| `networkidle` não chegar com consulta periódica | o showcase já usa em telas logadas; se falhar, trocar pela espera do gatilho do perfil |
| O aviso passar despercebido | limite descrito em 8.2 |
| PRs abertas mudam o que é fotografado: #105 e #108 (`page.tsx` do playground), #118 (`globals.css`) | quem entrar depois traz a `main` e roda `pnpm visual:update`; a contagem de 26 seções e 78 imagens vale para a base de hoje |
| PRs abertas mexem no `ci.yml` (#91, #110, #123) e em `docs/FORKING.md` e `docs/SETUP.md` (várias) | edições pequenas e localizadas; o número de jobs citado no `SETUP.md` se confere de novo no merge |

### Afirmações sobre o GitHub Actions não conferidas na documentação

Saem do comportamento conhecido e serão medidas na PR: passo com `continue-on-error` deixa o job verde; job que depende
de um pulado também é pulado; `workflow_dispatch` exige o arquivo na branch padrão.

O Docker no runner `ubuntu-26.04` foi conferido na lista de software do `actions/runner-images`: cliente e servidor
29.4.2.

---

## 12. Decisões tomadas sem você

| # | Decisão | Regra | Produto | Alternativa descartada |
|---|---------|-------|---------|------------------------|
| D1 | Fotografar as 26 seções em claro desktop, escuro desktop e claro celular | `spec` | não | Escuro também no celular: 26 imagens a mais |
| D2 | Navegador no contêiner oficial, servidores no host | `least_impact` | não | Suíte inteira no contêiner; gerar pelo CI |
| D3 | Docker vira pré-requisito só dos comandos `visual`, sem pacote novo | `policy` (§2, registrar) | **sim** | Gerar só pelo CI, sem Docker e com espera a cada ajuste |
| D4 | `linux/amd64` também no Mac | `spec` (mesmo ambiente do CI) | não | arm64 nativo, mais rápido e com binário diferente do CI |
| D5 | Versão da imagem lida do Playwright instalado, sem digest | `least_impact` | não | Fixar digest com teste de guarda, que travaria a PR semanal do Dependabot |
| D6 | Config separada em `apps/e2e/visual/` | `repo_pattern` (showcase) | não | Projeto novo na config base, que entraria no `pnpm e2e` |
| D7 | `next dev` | `repo_pattern` | não | Build de produção |
| D8 | Ids lidos do `page.tsx`, sem editar a página | `spec` | não | Lista mantida à mão |
| D9 | `threshold` 0,02 e `maxDiffPixels` 0, a calibrar | `spec` (borda no escuro) | não | Padrão do Playwright, que não veria a borda |
| D10 | Esconder as seções irmãs na captura | `spec` (dizer qual seção mudou) | não | Capturar no lugar, com falha em cascata |
| D11 | Aviso por check próprio e sumário, sem permissão de escrita | `repo_pattern` | **sim** | Comentário na PR |
| D12 | Comparação que não rodou deixa o job vermelho | `least_impact` | **sim** | Verde sempre, com a suíte quebrada em silêncio |
| D13 | Só em PR, não no push em `main` | `spec` | não | Rodar também na `main` |
| D14 | `pnpm-lock.yaml` fora do filtro | `spec` | não | Incluir e rodar em toda PR de dependência |
| D15 | Nomes `pnpm visual` e `pnpm visual:update` | `repo_pattern` (`kickoff:render`) | **sim** | `e2e:visual` |
| D16 | Imagens no git comum, sem LFS | `spec` | não | Git LFS |

## 13. Perguntas em aberto

Nenhuma trava o `/develop`. As de produto (D3, D11, D12 e D15) já têm resposta adotada e ficam para revisão no board.

## 14. Pendências fora do código

- Docker Desktop ligado na máquina que roda o `/develop` e o `/test`. Hoje o daemon está parado.
- `JAVA_HOME` apontando para o JDK 21 nessas etapas. O `java` padrão da máquina é o 17.
- O job `audit` falha nas PRs abertas hoje, por avisos `high` do `domutils` (via `@react-email/components`), sem relação
  com esta feature. Com `requireChecks: true`, ele segura o merge desta PR também.
- Não marcar `visual` nem `visual changed, see the report` como check obrigatório na proteção da `main`.

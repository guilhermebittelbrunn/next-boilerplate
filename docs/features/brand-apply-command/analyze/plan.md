# Plano: aplicar a marca do kickoff no produto

> Spec de origem: [`specs/features/brand-apply-command.md`](../../../../specs/features/brand-apply-command.md), aprovada
> no board. No fechamento ela vai para `docs/features/brand-apply-command/spec.md`. Problema, evidência e corte de MVP
> vêm de lá; este plano responde como fazer.
>
> Rodada sem ninguém no teclado. As decisões que a spec não fechou estão em "Decisões tomadas sem você", no fim.

## 1. Contexto da tarefa

### 1.1 Resumo

Um script novo, `pnpm kickoff:brand`, lê `brand` do `docs/product/kickoff.json`, calcula a cor principal dos dois
temas, mede o contraste e mostra o que muda. Com confirmação, grava os tokens em `globals.css`, a cor em
`packages/email/brand.ts`, o raio e, se receber `--logo <arquivo>`, cinco arquivos de ícone (três do painel, dois da
landing). Cor que não passa no contraste é recusada, com a alternativa mais próxima na mensagem.

Não há slice SDK, API nem i18n: a mudança é um script da raiz, mais documentação. As seções 2 a 6 do guia que tratam
de Firestore, contrato, rota e tela são N/A.

### 1.2 O que existe hoje

- `scripts/kickoff/documents.mjs:255-262`: padrões da marca. `primaryColor: "#18181b"`, `radius: "md"`, `logoUrl: ""`.
- `documents.mjs:274-276`: `md` vira `0.625rem`, e o core usa `0.75rem` (`globals.css:41`). O raio tem a mesma
  armadilha da cor: quem não escolheu nada mudaria o core. `radiusToRem` também troca valor desconhecido por `md` em
  silêncio.
- `packages/design-system/styles/globals.css`: `--primary`, `--ring`, `--chart-1`, `--sidebar-primary` e
  `--sidebar-ring` repetem um valor em cada tema (`:21,35,36,44,49` no claro, `:77,91,92,99,104` no escuro). O texto
  sobre eles está em `--primary-foreground` e `--sidebar-primary-foreground`. `--radius` só existe em `:root`.
- `packages/email/brand.ts:7-8`: `primaryColor` e `primaryTextColor` em hex. Fora esses dois arquivos, nenhum outro
  repete o azul do core (conferido com `git grep`).
- `packages/design-system/__tests__/themeContrast.test.ts`: cobra, por tema, sete medidas da cor principal além do
  texto do botão. Estão na seção 3.2.
- Ícones: `apps/app/app/{favicon.ico,icon.png,apple-icon.png}` e `apps/web/app/[locale]/{icon.png,apple-icon.png}`,
  32x32 e 192x192. O `apple-icon.png` atual é opaco; o `icon.png` tem transparência.
- `scripts/kickoff/server.mjs:35-41`: resolve `KICKOFF_PRODUCT_DIR` e lê o schema. Serve de base para o script.

### 1.3 O corte de MVP e o que cada item vira

| Item da spec | Implementação |
|--------------|---------------|
| Mostra cores e contraste antes de gravar | `planBrand` devolve o relatório; o CLI sempre o imprime antes de perguntar |
| Grava a cor e os tokens que a repetem, e os e-mails | `setTokens` nos blocos `:root` e `.dark`; `primaryColor` em `brand.ts` |
| Texto claro ou escuro pelo contraste | `pickText`, aplicado aos dois `*-foreground` e ao `primaryTextColor` |
| Cor reprovada: propõe e não grava | `resolveLight` devolve a proposta; o CLI sai com código 1 sem gravar nada |
| Raio escolhido | `--radius` do bloco `:root` |
| Ícones a partir de logo quadrado local | `--logo <arquivo>` e `buildIcons` |
| Rodar de novo não muda nada | compara os bytes com o disco e só grava o que difere |
| `/kickoff` oferece o comando | Passo 2, item 5, de `.claude/commands/kickoff.md` |

### 1.4 Fora de escopo

O que a spec lista (fonte, neutros, cor de apoio, hospedar logo, tema por cliente) e também: os ícones de
`apps/api/app`, o upload do logo pelo formulário, as outras cores de gráfico e a pré-visualização do formulário.

## 2. Interface do comando

```
pnpm kickoff:brand [--logo <arquivo>] [--include-defaults] [--yes]
```

| Situação | Comportamento | Saída |
|----------|---------------|-------|
| Terminal, há diferença | Mostra o plano e pergunta `Gravar? (s/N)`. Só `s` ou `sim` grava | 0 |
| Sem TTY e sem `--yes` | Mostra o plano, não grava e diz para repetir com `--yes` | 0 |
| `--yes` | Mostra o plano e grava sem perguntar | 0 |
| Nada muda | "Nada a mudar" e não pergunta | 0 |
| `kickoff.json` ausente, JSON inválido ou fora do schema | Diz o motivo e, quando ausente, manda rodar `pnpm kickoff` | 1 |
| Cor inválida ou reprovada, raio desconhecido, logo recusado, token ausente | Lista todos os problemas, não grava nada | 1 |
| Gravou e um dos dois testes finais falhou | Diz o que foi gravado e o `git restore` que desfaz | 1 |
| Flag desconhecida | Mensagem do `parseArgs` e a linha de uso | 1 |

`--yes` não aceita cor reprovada. O caminho é trocar `brand.primaryColor` no kickoff (etapa Marca ou o próprio arquivo)
e rodar de novo; assim o `kickoff.json` e o produto dizem a mesma cor.

Valor igual ao padrão do formulário não é aplicado: `#18181b` (sem diferenciar maiúsculas) mantém a cor atual, e `md`
mantém o raio atual. Cada caso imprime um aviso, por exemplo:

```
Cor principal: #18181b é o padrão do formulário, então a cor atual fica. Para aplicar assim mesmo: --include-defaults
```

Os padrões vêm de `createEmptyKickoff().brand`, sem repetir os literais.

A pergunta usa `node:readline/promises`. O `@clack/prompts` está no `package.json` da raiz, mas é resíduo que o
`FORKING.md:179` manda remover.

## 3. Algoritmo de cor

### 3.1 Conversão

- Entrada: `^#[0-9a-f]{6}$`, sem diferenciar maiúsculas, normalizada para minúsculas. Qualquer outro formato é recusado.
- Hex para OKLab pelas matrizes de Björn Ottosson, depois para OKLCH. `l` e `c` com 3 casas, `h` com 1. Com `c` igual
  a 0, `h` é 0. A medida usa sempre o valor já arredondado, que é o que vai para o CSS.
- Gamut: `fitGamut` baixa `c` de 0,001 em 0,001 até os três canais lineares caberem em [0, 1], com tolerância de 1e-4.

### 3.2 O que conta como aprovado

Mínimo de 4,5:1, por tema, contra as superfícies lidas do próprio `globals.css`:

1. o texto escolhido sobre `--primary`;
2. `--primary` sobre `--background` e sobre `--card`;
3. `--primary` sobre uma tinta de 10% dele mesmo em `--background`, `--card` e `--muted`, composta em sRGB codificado.

Mínimo de 3:1: `--ring` com a opacidade lida do CSS (hoje 70%, `globals.css:277`) sobre `--card` e `--background`. Não
fixe a opacidade: com 65%, o próprio azul do core (`#2559bf`) seria recusado. A regex é a mesma do teste.

São os pares do `themeContrast.test.ts` que dependem da cor principal. A matemática fica repetida de propósito no
script: o teste do pacote continua como conferência independente.

### 3.3 Tema claro

1. Converte e mede. Passou: o hex escolhido vai para os e-mails e o `oklch` dele para o tema.
2. Não passou: `nearestPassing` percorre `l` para os dois lados, de 0,001 em 0,001, com matiz fixa e croma ajustado ao
   gamut. Cada candidata vira hex, volta para `oklch` e só então é medida, para que a proposta passe quando for colada
   no kickoff. A primeira que passa é a proposta.

### 3.4 Tema escuro

Deriva da cor aprovada no claro:

- croma abaixo de 0,04 (cinzas): `l` 0,92, com croma e matiz iguais. Com 0,72 o acento ficaria igual ao
  `--muted-foreground` (`oklch(0.72 0.012 264)`);
- as outras: `l` 0,72, a mesma do core, matiz igual, e croma proporcional à saturação:
  `min(1, c / cmax(l, h)) * min(cmax(0.72, h), 0.15)`. O teto de 0,15 segue a regra do `DESIGN.md:89` contra cor
  saturada demais.

Se a derivada não passar, a mesma `nearestPassing` acha a mais próxima. Com as superfícies do core isso nunca ocorreu,
mas um fork pode ter mudado o fundo. Sem nenhuma aprovada, o comando recusa.

Comparei quatro regras de croma numa folha de amostras. Multiplicar por 0,76 (a razão do core) deixou amarelo e ciano
acinzentados; a proporção sem teto deixou laranja e verde estridentes. A proporção com teto manteve a cor reconhecível.

### 3.5 Texto sobre a cor

`pickText(primary, current)`: se o texto que já está no arquivo tem 4,5:1, fica. Senão, entra o de maior contraste
entre `oklch(0.985 0.003 264)` e `oklch(0.18 0.03 264)`, os dois valores do core. Manter o atual preserva o neutro que o
fork ajustou à mão. Nos e-mails vale a mesma regra, com `#ffffff` e o hex do texto escuro.

### 3.6 Números medidos

Protótipo descartável fora do repo, com as superfícies do core e anel a 70%. "Pior par" é o menor dos seis de texto.

| Escolhida | Pior par | Resultado no claro | Pior par | Escuro | Pior par |
|-----------|---------:|--------------------|---------:|--------|---------:|
| `#2559bf` azul do core | 4,90 | aprovada, `oklch(0.491 0.17 262)` | 4,90 | `oklch(0.72 0.109 262)` | 5,41 |
| `#2563eb` azul | 3,98 | recusada, propõe `#1b58e0` | 4,55 | `oklch(0.72 0.122 262.9)` | 5,40 |
| `#facc15` amarelo | 1,30 | recusada, propõe `#7a6202` | 4,52 | `oklch(0.72 0.147 91.9)` | 5,47 |
| `#dc2626` vermelho | 3,65 | recusada, propõe `#c60113` | 4,51 | `oklch(0.72 0.15 27.2)` | 5,20 |
| `#16a34a` verde | 2,61 | recusada, propõe `#017430` | 4,52 | `oklch(0.72 0.15 149.1)` | 5,76 |
| `#18181b` padrão | 12,73 | aprovada, `oklch(0.21 0.006 285.9)` | 12,73 | `oklch(0.92 0.006 285.9)` | 9,67 |
| `#ffffff` branco | 1,00 | recusada, propõe `#646464` | 4,57 | `oklch(0.92 0 0)` | 9,68 |
| `#808080` cinza | 3,13 | recusada, propõe `#646464` | 4,57 | `oklch(0.92 0 0)` | 9,68 |

- Varredura de 5.832 cores (passo 15 por canal): toda recusada teve proposta, toda proposta passou ao voltar como
  entrada, e o tema escuro nunca precisou da busca. Menor anel: 3,0006 no claro e 3,92 no escuro.
- Só 1.437 das 5.832 (25%) passam como estão. A recusa é comum, inclusive em azul 600 e violeta 600 do Tailwind:
  `#2563eb` tem 5,17:1 no branco, mas 3,98:1 como texto na tinta de 10% sobre `--muted`.
- Nas 5.832, o texto escolhido foi claro no tema claro e escuro no escuro. É consequência do contrato: a cor também é
  texto de link, então no claro ela precisa ser escura. Botão amarelo com texto preto não sai deste comando.
- Apliquei dez cores (já com a proposta, quando recusadas) numa cópia do pacote e rodei o `themeContrast.test.ts` real:
  77 de 77 nas dez. A segunda aplicação deixou o arquivo idêntico. Com raio novo, mudaram 11 linhas.

## 4. Escrita dos arquivos

- `setTokens(css, selector, values)` acha o bloco com a mesma regex do teste e troca só o trecho entre `--nome:` e `;`.
  Comentário, ordem e espaçamento ficam. Token ausente ou bloco ausente é erro com o nome do que faltou.
- `brand.ts`: troca só o conteúdo das aspas de `primaryColor` e `primaryTextColor`.
- Superfície fora de `oklch()` (o fork trocou por hex, por exemplo) é erro que cita o token.
- Todo o conteúdo novo, inclusive os ícones, é montado em memória e validado antes da primeira gravação. Um problema em
  qualquer parte impede todas.
- Cada arquivo só é gravado se os bytes diferirem. Se o disco falhar no meio, o comando lista os já gravados e o que
  faltou; rodar de novo completa. Não há rollback: o git já desfaz.
- Depois de gravar, o comando roda o teste de contraste e o `appIcons.test.ts`. Medido aqui: 0,8 s e 1,3 s.

## 5. Logo e ícones

Aceita PNG, JPEG, WebP e SVG, pelo formato que o `sharp` detecta no conteúdo. Recusa:

- arquivo inexistente ou ilegível, com o caminho absoluto na mensagem;
- outro formato (GIF, por exemplo, que o `sharp` leria);
- largura diferente da altura, com as medidas na mensagem;
- imagem que não seja SVG com menos de 192 px de lado, o tamanho do maior ícone.

| Saída | Como sai |
|-------|----------|
| `icon.png` (app e web) | 32x32, RGBA, transparência mantida |
| `apple-icon.png` (app e web) | 192x192, sobre fundo branco, opaco como o atual |
| `favicon.ico` (app) | cabeçalho ICO de 22 bytes mais o PNG de 32x32 |

Antes de gravar, confira que o byte de tipo de cor do PNG embutido é 6 (RGBA). Sem isso, um formato errado derruba toda
rota do painel com 500.

Medido com os dois `sharp` do lockfile: entradas em cinza, paleta, JPEG, CMYK, 16 bits, WebP e SVG saem RGBA de 8 bits
com `toColourspace("srgb").ensureAlpha().png()`. O SVG de 24x24 redimensiona sem perda, sem ajustar `density`. Duas
execuções na mesma máquina dão os mesmos bytes. As duas versões do `sharp` dão bytes diferentes no ícone de 32 px, o que
reforça fixar uma. O ICO montado assim passou no `appIcons.test.ts` numa cópia.

**`sharp`:** declare `"sharp": "^0.35.5"` em `devDependencies` da raiz. É a versão que o Next do repo já usa e está no
lockfile. Importe com `await import("sharp")` só quando houver `--logo`. Simulei a instalação: o lockfile muda cerca de
16 linhas e não ganha pacote novo (`lightningcss` e `make-dir` passam a apontar para versões que já estavam lá, e dois
pacotes ganham aviso de depreciação). Se o diff real for maior, pare e veja o motivo.

## 6. Autorização e segurança

N/A para guard e impersonação. O script é local e não abre rede. O caminho do logo vem de quem roda, e os destinos são
fixos no código. Os testes finais rodam por `execFileSync` com argumentos fixos, sem shell.

## 7. Testes

Tudo em `node --test`, no `pnpm kickoff:test`, que não está no CI. Os testes não podem depender da cor atual do
`globals.css`: um fork que aplicou a marca continuaria rodando esta suíte. Use um CSS mínimo no próprio teste.

| Arquivo | Nível | O que prova |
|---------|-------|-------------|
| `__tests__/color.test.mjs` | função pura | conversões da tabela 3.6; ida e volta do hex de `#dc2626`; preto, branco e cinza sem `NaN`; aprovação do azul do core; recusa e proposta do amarelo; a proposta passa quando vira entrada; escuro cromático e neutro; `pickText` mantém o atual quando ele passa e troca quando não passa |
| `__tests__/brand.test.mjs` | função pura | os 7 tokens por tema e o raio mudam, e o resto do CSS fica idêntico; aplicar duas vezes não muda nada; padrão gera aviso e não muda; `--include-defaults` aplica; hex e raio inválidos são recusados; token ausente é citado; cor reprovada não devolve arquivos |
| `__tests__/brand.test.mjs` | `sharp` em memória, pasta temporária | os cinco ícones com tamanho certo; ICO com PNG RGBA também a partir de logo cinza; duas gerações com bytes iguais; recusa de retangular, pequeno, GIF e arquivo ausente; SVG de 24x24 aceito |
| `__tests__/brand.test.mjs` | processo, com `KICKOFF_PRODUCT_DIR` temporário e sem TTY | sem `kickoff.json` sai 1; amarelo sai 1 com a proposta no texto; cor boa sem `--yes` sai 0; nos três, `globals.css` e `brand.ts` do repo ficam iguais |

O teste de processo existe porque o objeto é o CLI: código de saída e a garantia de não gravar sem confirmação. Ele
nunca passa `--yes`, que gravaria no repo.

Os testes existentes de contraste e de ícones não mudam.

Gates: `pnpm install --frozen-lockfile`, `pnpm kickoff:test`, `pnpm check`,
`pnpm --filter @repo/design-system test`, `pnpm --filter app test`, e no `/test` a linha do CI
(`pnpm turbo run lint typecheck test test:emulator`).

## 8. O que o `/test` vai percorrer

A marca de teste não pode ficar no repo:

1. Comece com tudo commitado: `git status --short` vazio.
2. Crie uma pasta temporária com `kickoff.json` e um logo SVG, e exporte `KICKOFF_PRODUCT_DIR` para ela.
3. Rode `pnpm kickoff:brand --logo <svg> --yes`, com uma cor bem diferente do azul (`#c60113` serve).
4. Suba os apps e confira as telas abaixo.
5. Desfaça com
   `git restore packages/design-system/styles/globals.css packages/email/brand.ts apps/app/app 'apps/web/app/[locale]'`
   e confirme `git status --short` vazio, fora os artefatos do teste.

Superfícies, em claro e escuro, 1440 px e 390 px:

- `app`, login: botão principal, link e anel de foco pelo teclado. `/favicon.ico` e uma rota qualquer com 200.
- `app`, dashboard com o emulador, se o ambiente permitir: item ativo da barra lateral e primeira cor do gráfico. Sem
  emulador, registre como não verificado.
- `web`, home: chamada principal e ícone da aba.
- `email` (3003): um modelo com botão, cor e texto do botão.

Um idioma basta, porque nenhum texto da interface muda. Fora do browser: a pergunta do terminal com `s`, com Enter e com
`n` (num pseudo-terminal, `script -q /dev/null pnpm kickoff:brand`); a segunda execução sem diferença; o amarelo recusado.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **O plano aparece antes de qualquer gravação**
  O comando imprime a cor principal de cada tema, o texto sobre ela e a razão de cada par com o mínimo exigido. Sem
  terminal e sem `--yes`, ele termina com código 0 e nenhum arquivo muda. No terminal, Enter ou `n` também não grava.

- [ ] **A cor aprovada chega aos dois temas e aos e-mails**
  Com `#c60113`, os cinco tokens de cor mudam em `:root` e em `.dark`, e `primaryColor` do e-mail recebe o hex escolhido.
  Comentários, ordem e demais tokens de `globals.css` ficam como estavam.

- [ ] **O texto sobre a cor é escolhido por contraste**
  Os dois tokens `*-foreground` e o `primaryTextColor` ficam com pelo menos 4,5:1. O valor que já está no arquivo é
  mantido quando atende; quando não atende, entra o de maior contraste entre claro e escuro.

- [ ] **A cor reprovada é recusada com alternativa**
  Com `#facc15`, o comando sai com código 1, mostra os pares que falharam e propõe `#7a6202`. Nenhum arquivo muda, nem
  com `--yes`, nem quando o logo informado é válido. Colocar a proposta no kickoff e rodar de novo passa.

- [ ] **Valor padrão do formulário não troca o core sem querer**
  Com `#18181b` e `md`, o comando avisa que são os padrões e mantém cor e raio. Com `--include-defaults`, aplica os dois,
  e o raio vira `0.625rem`.

- [ ] **O raio escolhido é aplicado**
  `none`, `sm` e `lg` viram `0rem`, `0.375rem` e `1rem` em `--radius`. Um valor fora da lista é recusado com código 1, em
  vez de virar `md`.

- [ ] **O logo quadrado gera os ícones do painel e da landing**
  Com um SVG ou uma imagem quadrada de 192 px ou mais, os cinco arquivos são gerados nos tamanhos atuais. O `favicon.ico`
  leva um PNG RGBA, inclusive quando o logo é cinza, e as rotas do painel respondem 200. Sem `--logo`, os ícones ficam.

- [ ] **Logo inválido é recusado**
  Arquivo ausente, retangular, com menos de 192 px (fora SVG) ou em formato não aceito encerra com código 1 e o motivo.
  Nenhum arquivo muda, mesmo que a cor esteja aprovada.

- [ ] **Rodar de novo não muda nada**
  A segunda execução com os mesmos dados diz que não há nada a mudar e não pergunta. O `git status` fica igual ao de antes
  dela, também para PNG e ICO.

- [ ] **Kickoff ausente ou inválido tem mensagem clara**
  Sem `docs/product/kickoff.json`, o comando manda rodar `pnpm kickoff` e sai com código 1. JSON quebrado, versão futura
  ou `primaryColor` fora de `#rrggbb` também são recusados, com o campo na mensagem e sem stack trace.

- [ ] **Os testes existentes rodam no fim**
  Depois de gravar, o comando roda o teste de contraste e o de ícones, e os dois passam sem edição manual. Se um falhar,
  ele sai com código 1 e mostra como desfazer.

- [ ] **O `/kickoff` oferece o comando no passo de design**
  O Passo 2 mostra o plano sem gravar, pede o "sim" e só então roda com `--yes`. Cor recusada vira pergunta com a
  proposta, e a resposta vai para o `kickoff.json`.

- [ ] **A conferência visual não deixa marca de teste**
  Botões, foco, ícone da aba e botão do e-mail aparecem com a marca nova em claro e escuro. Ao fim, o repositório volta às
  cores e aos ícones do core.

## 10. Blueprint técnico

### 10.1 Arquivos

```
scripts/kickoff/
  color.mjs                    novo, puro
  brand.mjs                    novo: planBrand, buildIcons, CLI
  server.mjs                   exporta kickoffFile, schema e repoRoot
  documents.mjs                exporta RADIUS_REM
  __tests__/color.test.mjs     novo
  __tests__/brand.test.mjs     novo
package.json                   script kickoff:brand; devDependency sharp
pnpm-lock.yaml
packages/design-system/styles/globals.css   só o comentário do topo
.claude/commands/kickoff.md
docs/DESIGN.md, docs/FORKING.md, README.md
```

Importar `server.mjs` não sobe o servidor: ele só inicia quando é o arquivo executado (`server.mjs`, última condição).
Use a mesma guarda em `brand.mjs`.

### 10.2 `color.mjs`

```js
export const hexToOklch = (hex) => ({ l, c, h });
export const oklchToHex = (color) => "#rrggbb";
export const parseOklch = (value) => ({ l, c, h }); // aceita l em %, lança erro no resto
export const formatOklch = ({ l, c, h }) => `oklch(${l} ${c} ${h})`;

// context = { surfaces: { background, card, muted }, text, ringAlpha }
// surfaces e text já convertidos por parseOklch
export const pickText = (primary, current) => color;
export const measurePrimary = (primary, context) => ({
    text,
    pairs: [{ name, ratio, minimum }],
    approved,
});

export const nearestPassing = (start, passes) => {
    // distância 0..1000 em milésimos de l; para cada uma, os dois lados;
    // fitGamut na candidata; devolve a primeira aprovada ou null
};

export const resolveLight = (hex, context) => ({ hex, color, measure, proposal });
// proposal: null quando aprovada, senão { hex, color, measure }
export const resolveDark = (lightColor, context) => ({ color, measure }); // ou null
```

O arquivo leva o mesmo `biome-ignore-all lint/style/noMagicNumbers` do teste de contraste, com a mesma razão: as matrizes
são constantes publicadas. As matrizes OKLab para sRGB estão em `themeContrast.test.ts`; as inversas são:

```js
const LINEAR_SRGB_TO_LMS = [
    [0.412_221_470_8, 0.536_332_536_3, 0.051_445_992_9],
    [0.211_903_498_2, 0.680_699_545_1, 0.107_396_956_6],
    [0.088_302_461_9, 0.281_718_837_6, 0.629_978_700_5],
];
const LMS_TO_OKLAB = [
    [0.210_454_255_3, 0.793_617_785, -0.004_072_046_8],
    [1.977_998_495_1, -2.428_592_205, 0.450_593_709_9],
    [0.025_904_037_1, 0.782_771_766_2, -0.808_675_766],
];
```

### 10.3 `brand.mjs`

```js
export const setTokens = (css, selector, values) => css;

// puro: não lê disco
export const planBrand = ({ brand, css, email, includeDefaults }) => ({
    issues: [],   // não vazio: nada é gravado e files é {}
    notices: [],  // padrões ignorados
    report: "",
    files: { [GLOBALS_CSS]: css, [EMAIL_BRAND]: email },
});

export const buildIcons = async (logoPath) => ({ [relativePath]: Buffer });

const main = async () => {
    // 1. parseArgs strict
    // 2. lê e valida o kickoff.json (normalizeKickoff + validateAgainstSchema)
    // 3. planBrand, e buildIcons se houver --logo; junta os issues dos dois
    // 4. com issues: imprime e process.exitCode = 1
    // 5. filtra os arquivos cujos bytes diferem do disco; vazio: "Nada a mudar"
    // 6. confirma (TTY), segue (--yes) ou para (sem TTY)
    // 7. grava em sequência e roda os dois testes
};
```

Tokens por tema: `primary`, `ring`, `chart-1`, `sidebar-primary` e `sidebar-ring` recebem a cor; `primary-foreground` e
`sidebar-primary-foreground` recebem o texto. `radius` só em `:root`. `context.text` é o `--primary-foreground` atual do
tema.

Quando a cor é a padrão e fica mantida, o bloco de cor inteiro é pulado, inclusive a leitura das superfícies. Raio e ícones
seguem.

Cabeçalho do ICO:

```js
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);           // tipo: ícone
header.writeUInt16LE(1, 4);           // uma imagem
header.writeUInt8(32, 6);
header.writeUInt8(32, 7);
header.writeUInt16LE(1, 10);          // planos
header.writeUInt16LE(32, 12);         // bits por pixel
header.writeUInt32LE(png.length, 14);
header.writeUInt32LE(22, 18);         // início do PNG
```

No código, troque os comentários por constantes nomeadas (regra de `code-comments.md` e do `noMagicNumbers`).

Testes finais, com `cwd: repoRoot`, `stdio: "inherit"` e `NODE_ENV=test`:

```
pnpm --filter @repo/design-system exec vitest run __tests__/themeContrast.test.ts
pnpm --filter app exec vitest run __tests__/appIcons.test.ts
```

### 10.4 Saída de exemplo

```
Marca de docs/product/kickoff.json

Tema claro: oklch(0.49 0.17 262) -> oklch(0.52 0.212 27.2), texto claro
  texto sobre a cor               5,89:1  mínimo 4,5  passa
  ...
Tema escuro: oklch(0.72 0.13 258) -> oklch(0.72 0.15 27.2), texto escuro
  ...
E-mails: #2559bf -> #c60113, texto #ffffff
Cantos: 0.75rem -> 1rem

Arquivos que mudam:
  packages/design-system/styles/globals.css
  packages/email/brand.ts

Gravar? (s/N)
```

Recusa:

```
brand.primaryColor: #facc15 não passa no contraste do tema claro
  sobre a tinta de 10% em --muted  1,30:1  mínimo 4,5  falha
  ...
A mais próxima que passa é #7a6202. Troque a cor na etapa Marca do pnpm kickoff e rode de novo. Nada foi gravado.
```

### 10.5 Documentação

- `.claude/commands/kickoff.md`, Passo 2, item 5. Com `brand.primaryColor` ou `radius` fora do padrão, ou com um logo
  quadrado local, rode `pnpm kickoff:brand` (sem terminal ele só mostra), apresente o plano e peça o "sim" com
  `AskUserQuestion`; aí rode com `--yes`. Pergunte o caminho do logo se a pessoa tiver um. Cor recusada: ofereça a
  proposta, grave a escolha no `kickoff.json`, rode `pnpm kickoff:render` e repita. Se o Claude Design devolveu tokens, a
  cor principal vai para o `kickoff.json`, e os neutros continuam manuais pela seção 6 do `DESIGN.md`.
- `docs/DESIGN.md` §6: o passo 2 passa a ser o comando, com a lista completa de tokens (falta `--sidebar-ring` e os dois
  `*-foreground`) para quem fizer à mão. O passo 3 diz que o comando aplica o raio. O passo 5 deixa de pedir o espelho nos
  e-mails quando o comando foi usado. Registre que rodar de novo recalcula o tema escuro e desfaz ajuste manual dele.
- `docs/FORKING.md` §3.2: uma frase no topo com o comando e as linhas da tabela ajustadas. §0: uma frase depois de
  `kickoff:render`.
- `README.md`: a linha do comando na lista de scripts (perto de `:355`).
- Comentário no topo de `globals.css`: cite o comando e a lista completa de tokens.

### 10.6 Ordem e commits sugeridos

1. `feat(kickoff): compute brand colours that pass the theme contrast` (`color.mjs` e teste)
2. `chore: declare sharp as a root dev dependency` (`package.json`, `pnpm-lock.yaml`)
3. `feat(kickoff): add the kickoff:brand command` (`brand.mjs`, exports, script e teste)
4. `docs(design-system): list every token that repeats the brand colour` (comentário de `globals.css`)
5. `docs(claude): offer kickoff:brand in the design step`
6. `docs: point the rebrand steps to kickoff:brand` (`DESIGN.md`, `FORKING.md`, `README.md`)
7. `docs(features): brand-apply-command`

Nenhuma variável nova e nenhuma pendência de infra.

## 11. Riscos

- Marca de cor viva muda bastante no tema claro: o amarelo vira ocre. O contrato exige isso, mas pode surpreender.
- Marca vermelha fica próxima de `--destructive`, e marca verde ou turquesa, de `--success` e `--chart-2`. O comando não
  avisa; fica para o olho no `/test` do fork.
- Logo branco com fundo transparente some no `apple-icon.png`, que tem fundo branco.
- A idempotência dos ícones foi medida numa máquina (macOS arm64). Outra arquitetura ou outra versão do `sharp` pode dar
  bytes diferentes; não medi.
- `package.json` e `pnpm-lock.yaml` não estão no `contends_on` da spec e podem conflitar com tarefas paralelas.

## Referências não lidas

As duas páginas do shadcn/ui citadas na spec. Elas sustentam a evidência de mercado, que não se rediscute aqui.

## Decisões tomadas sem você

| # | Decisão | Alternativa descartada | Regra | Produto? |
|---|---------|------------------------|-------|----------|
| 1 | Cor reprovada encerra sem gravar; a pessoa troca a cor no kickoff e roda de novo | Gravar a proposta com um "sim". O `kickoff.json` ficaria com uma cor e o produto com outra | `spec` | sim |
| 2 | Aprovar exige todos os pares do teste de contraste, não só texto sobre botão. Recusa cores comuns, como `#2563eb` | Cobrar só 4,5:1 no botão. O teste do pacote falharia depois | `spec` | sim |
| 3 | Cor `#18181b` e raio `md` são tratados como "não escolhido": avisa e mantém o atual; `--include-defaults` aplica | Aplicar com aviso. Trocaria o core de quem não mexeu na etapa Marca | `spec` | sim |
| 4 | O tema escuro é derivado (luminosidade 0,72, ou 0,92 para cinzas, e croma com teto de 0,15) | Usar a mesma cor nos dois temas ou pedir uma segunda cor no formulário | `repo_pattern` | sim |
| 5 | Logo por `--logo <arquivo>` | Baixar `brand.logoUrl` ou criar campo no formulário. A spec pede arquivo local | `spec` | não |
| 6 | `apple-icon.png` com fundo branco | Manter transparência. O atual é opaco | `repo_pattern` | sim |
| 7 | Ícones de `apps/api` ficam como estão | Trocar também. A spec fala em painel e landing | `spec` | não |
| 8 | Sem terminal só mostra; `--yes` grava | Flags `--dry-run` e `--write`. Uma flag cobre os dois casos | `least_impact` | não |
| 9 | `sharp` declarado na raiz na versão que já está no lockfile | Depender do hoist, que hoje entrega a 0.34.4 enquanto o Next usa a 0.35.5, ou carregá-lo por dentro do `next` | `policy` | não |
| 10 | Matemática de cor repetida em `color.mjs` | Extrair do teste para um pacote. Mexeria no design system e tiraria a conferência independente | `least_impact` | não |
| 11 | O comando roda os dois testes existentes depois de gravar | Só imprimir os comandos. A spec diz que o teste tem de rodar no fim | `spec` | não |
| 12 | Texto atual sobre a cor fica quando já tem 4,5:1 | Sempre regravar com o valor do core. Desfaria neutro ajustado à mão | `least_impact` | não |
| 13 | `kickoff:test` continua fora do CI | Incluir agora. É assunto separado | `least_impact` | não |

Sobre a decisão 9: a política pede cautela com dependência nova. Aqui não entra pacote novo na instalação; a linha no
`package.json` só torna explícito e fixo o que o script importa.

# Handoff do develop: mercado e monetização no kickoff.json

Rodada do `/cycle`. O plano foi seguido quase inteiro; os desvios estão na seção própria. Nada em `apps/*`,
`packages/*`, SDK ou i18n.

## Blueprint → arquivos

| Item do plano | Arquivos |
|---------------|----------|
| §10.1 contrato | `scripts/kickoff/kickoff.schema.json` (novo). Draft 2020-12, sem `$ref`, blocos antigos abertos com `type`, blocos novos fechados, `examples` com um v2 mínimo |
| §10.2 validador | `scripts/kickoff/validate.mjs` (novo, sem import). Cobre `type`, `const`, `enum`, `pattern`, `minimum`, `maxLength`, `minItems`, `uniqueItems`, `items`, `required`, `properties` e `additionalProperties: false`. Corta em 20 issues e em 40 caracteres o valor citado na mensagem |
| §10.3 constantes, versão, migração | `scripts/kickoff/documents.mjs`: `KICKOFF_VERSION = 2`, `LOCALES`, `MONETIZATION_MODELS`, `PLAN_INTERVALS`, `CURRENCIES`, `VALIDATION_VERDICTS`, `currencyDigits`, `formatPrice`, `createEmptyPlan`, blocos novos em `createEmptyKickoff`, `normalizeKickoff` com `Math.max` na versão e `normalizeMarket` |
| §10.4 documentos | `documents.mjs`: `buildMarketSection` chamada por `buildProductDoc`; a linha "Cobrança" lista os modelos; `launchLocalesLine` exportada e usada no `PRODUCT.md`, no `DESIGN-PROMPT.md` e na pré-visualização |
| §10.5 servidor | `scripts/kickoff/server.mjs`: schema lido na subida; `saveKickoff` valida antes de gravar; `writeKickoff` responde 400 `INVALID_JSON` e 400 `INVALID_KICKOFF` com `issues`; `--render` imprime `caminho: mensagem` no stderr e sai com 1; `/kickoff.schema.json` servido como estático |
| §10.6 formulário | `scripts/kickoff/public/app.js`: etapa `market`, `renderMarketForm`, `renderPlan`, `priceInput`, `listField`, `choiceChips`, `legacyPricingField`, `previewMarket`, `saveIssuesNotice`, ações `add-plan`/`remove-plan`, ramos `data-choice-path`, `data-list-path` e `data-money-path` em `handleInput`, `stepDone.market`. `pricing` e `defaultLocale` saíram da etapa Produto. `styles.css` não mudou |
| §10.7 comando | `.claude/commands/kickoff.md`: sete etapas, contrato e versão, lacunas de mercado e preço, `monetization.plans` com `unitAmount`, `NEXT_PUBLIC_DEFAULT_LOCALE` a partir de `product.defaultLocale`, `market`/`monetization` repassados ao `estrategista-produto` |
| §10.8 FORKING | `docs/FORKING.md` §0: sete etapas, linha do `PRODUCT.md` e parágrafo do contrato |
| §7 testes | `__tests__/validate.test.mjs` (novo, 9 casos), `documents.test.mjs` (+7), `server.test.mjs` (+3) |

## Contrato

O contrato é o `kickoff.schema.json`. Quem consome: `server.mjs` (gravação e `--render`), o `/kickoff`
(lê e grava o `kickoff.json`) e qualquer ferramenta externa que gere o arquivo. O teste de sincronia em
`validate.test.mjs` compara os `enum` do schema com as constantes de `documents.mjs` e `version.const` com
`KICKOFF_VERSION`.

## Códigos de erro novos

`INVALID_KICKOFF` (400, com `issues[]`) e `INVALID_JSON` (400). São do servidor local do kickoff, que não passa
pelo `apiErrors` dos apps, então não há entrada de i18n. A ferramenta é só em pt-br.

## Desvios em relação ao plano

1. **Idioma padrão travado na lista de idiomas de lançamento.** O plano deixava a pessoa desmarcar o idioma
   padrão e contava com o `normalizeKickoff` para devolvê-lo ao salvar (§8, "Desmarcar o idioma padrão: ele
   volta à lista ao salvar"). Nesse intervalo o select de idioma padrão ficaria apontando para um idioma que
   não está na lista dele. Troquei por checkbox desabilitado no idioma padrão, com a dica "O idioma padrão
   fica sempre marcado", e o select passou a re-renderizar a etapa ao mudar. Para trocar o padrão, a pessoa
   escolhe outro no select e depois desmarca o antigo. A correção no `normalizeKickoff` continua valendo para
   arquivo editado à mão. O roteiro do `/test` nesse ponto precisa mudar.
2. **Migração de `launchLocales` lê só o que veio no arquivo.** O esboço do plano espalhava o `market` vazio
   (que traz `["pt-br"]`) antes de decidir a lista, e um v1 com `defaultLocale: "en"` acabaria com
   `["en", "pt-br"]`, contrariando o próprio §2.2. `normalizeMarket` usa só `source.market.launchLocales` e cai
   em `[defaultLocale]` quando falta. O teste "opens a v1 file without losing data" cobre isso.
3. **Países sem repetição e sem vazio.** Além de passar para maiúsculas, `normalizeMarket` descarta string
   vazia e repetição (`br, BR` virava 400 por `uniqueItems`). Nenhum dado se perde.
4. **`formatPrice` não quebra com moeda malformada.** O `Intl.NumberFormat` lança erro com moeda fora do
   formato ISO, e a pré-visualização roda sobre arquivo ainda não validado (o `GET` não valida, por decisão do
   plano). Com erro, mostra `unitAmount moeda`. Leva o único comentário novo no código.
5. **`README.md` também mudou.** A tabela de etapas do kickoff no README dizia "seis etapas" e punha cobrança
   em Produto. Ganhou a linha "Mercado e preço" e o `kickoff.json` passou a citar o schema.
6. **Comando de teste.** O pedido de rodar `node --test scripts/kickoff/__tests__` falha no Node 22.13 (diretório
   não é aceito como argumento). Usei `pnpm kickoff:test`, que passa o glob.

## Atalhos deliberados

- **Trocar a moeda de um plano não converte o preço.** `unitAmount` fica como está e é reinterpretado na
  moeda nova (4990 em BRL é R$ 49,90; em CLP vira $ 4.990). Limite: quem troca a moeda depois de digitar o
  preço tem de redigitar. Atualizar se o `/test` ou o uso mostrar que isso confunde.
- **Moeda fora da lista vinda de arquivo aparece no select como a primeira opção.** O select só lista as 12
  moedas válidas; o dado continua inválido até a pessoa escolher uma, e o painel de issues aponta o campo.
- **Validação só no servidor** (decisão 7 do plano).

## Tela ou componente novo

Nenhum. É uma etapa a mais no formulário local do kickoff, montada com `panel`, `grid`, `field`, `toggle`,
`chip-list`, `item`, `callout`, `empty` e `preview-card`, que já existem. Sem `hallmark` e sem `sloplint`.

## Skills de design

Nenhuma skill de design rodou. Motivo: o formulário do kickoff é ferramenta de dev fora de `apps/*`, sem
componente novo, sem animação e sem toast, e o plano (§5.6) deixa o gate de 6 perguntas do `docs/DESIGN.md`
para o `/test`. O que fiz à mão, sem skill: painel de issues com `role="alert"`, checkboxes dentro de
`<label>`, input de preço com `inputmode="decimal"`, `min="0"` e `step` pela moeda. `ponytail` (modo
`full`) e `humanizer` (neste arquivo) rodaram.

## Decisões em aberto

- Escopo do commit (`feat(kickoff)` ou `chore(scripts)`) fica com o `/review`, como no plano.
- O desvio 1 muda o comportamento descrito no §8 do plano; se a preferência for deixar desmarcar, é só tirar o
  `locked` do `choiceChips`.

## Validação

| Gate | Comando | Resultado |
|------|---------|-----------|
| Testes do kickoff | `pnpm kickoff:test` | 36 testes, 36 passam, 0 falham |
| Lint/format | `pnpm check` | "Checked 1388 files … No fixes applied", sem erro |
| Sintaxe do front | `node --check scripts/kickoff/public/app.js` | ok |

O worktree não tinha `node_modules`; rodei `pnpm install --frozen-lockfile --ignore-scripts` para ter o Biome.
Nenhuma dependência nova, lockfile intacto.

Smoke local (porta 3011, diretório temporário, servidor e browser derrubados no fim), só para me desbloquear:

- v1 com `pricing` e `defaultLocale: "es"`: `GET /api/kickoff` devolveu `"version":2` (curl). Na etapa nova,
  `agent-browser eval` contou 5 painéis (Mercado, Monetização, Planos, Palavras-chave, Validação), o campo de
  `pricing` presente e o checkbox `es` marcado e desabilitado.
- Marcar `credits`, `+ Plano`, preço `49.9`, países `br, pt`, Salvar: status "Salvo às 22:54: 5 arquivos"; no
  disco, `unitAmount: 4990`, `currency: "EUR"`, `countries: ["BR","PT"]`, `launchLocales: ["es"]`.
- Moeda trocada à mão para `XYZ`, dois cliques em Salvar: status "Não salvo: 1 campo(s) inválido(s)", 1 painel
  `[role=alert]` com `monetization.plans.0.currency: valor fora da lista: "XYZ"`, `shasum` do `kickoff.json`
  igual antes e depois. `node scripts/kickoff/server.mjs --render` com o mesmo diretório: exit 1 e o mesmo
  caminho no stderr.

## A verificar no /test

- Tema claro e escuro e 390 px na etapa "Mercado e preço": nada medido. Repro: `theme-toggle` e viewport 390,
  alternar formulário/pré-visualização.
- Fluxo A do plano completo (dois idiomas, três palavras-chave em cada, plano mensal e pacote `one_time`,
  veredito com data) e o `PRODUCT.md` na aba Revisar e no disco.
- Linha em branco ao digitar palavras-chave e `includes`: o handler não re-renderiza a cada tecla, mas não
  medi digitando de verdade.
- Trocar o idioma padrão: escolher outro no select e conferir que o antigo fica desmarcável e o novo travado.
- Painel de issues some no próximo salvamento bem-sucedido (o código zera `saveIssues`; não medido).
- Preço com moeda de 0 casas no formulário (`step="1"` em CLP).

## Lacunas de teste conhecidas

- Nada no `public/app.js` tem teste automatizado (já era assim); a etapa nova depende da passada do `/test`.
- `pnpm kickoff:test` segue fora do CI, como a spec definiu.

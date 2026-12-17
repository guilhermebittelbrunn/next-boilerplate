# Plano: mercado e monetização no kickoff.json, com o formato versionado como contrato

> Spec de origem: [`specs/features/kickoff-market-fields.md`](../../../../specs/features/kickoff-market-fields.md)
> (status `approved`, triagem de 2026-12-04). Problema, evidência e corte de MVP vêm de lá e não são rediscutidos
> aqui. Este plano responde como fazer.
>
> Rodada autônoma (`/cycle`): as decisões que a spec não fechou foram tomadas pela escada spec → padrão do repo →
> menor raio de impacto e estão listadas em "Perguntas em aberto", com a alternativa descartada.

## 1. Contexto da tarefa

### 1.1 Resumo

O `kickoff.json` ganha três blocos novos (`market`, `monetization`, `validation`), passa para a versão 2 com
migração explícita da versão 1, e o formato vira um JSON Schema publicado em `scripts/kickoff/kickoff.schema.json`.
O servidor do `pnpm kickoff` recusa com 400 e a lista de campos inválidos qualquer gravação que não passe no schema,
e o `pnpm kickoff:render` faz o mesmo com código de saída 1. O formulário ganha uma etapa "Mercado e preço", e o
`PRODUCT.md` e o `DESIGN-PROMPT.md` passam a mostrar os campos novos.

### 1.2 Problema, com evidência no código

- O formato inteiro é definido só em `createEmptyKickoff` (`scripts/kickoff/documents.mjs:93-132`). Não existe
  schema, tipo nem validação: `saveKickoff` (`scripts/kickoff/server.mjs:123-136`) normaliza e grava o que chegar.
- `normalizeKickoff` (`documents.mjs:531-556`) força `version: KICKOFF_VERSION` (`:537`) em qualquer entrada, então
  um arquivo de uma versão futura seria rebaixado em silêncio. A única migração é `entity.description` → `role`
  (`:547`).
- Idioma: um só, `product.defaultLocale` (`:106`). País, palavra-chave e veredito não têm campo.
- Cobrança: `product.mode` (`:101`) decide navegação, não cobrança (`packages/next-config/product-mode.ts:12-25`).
  O resto é o texto livre `product.pricing` (`:102`), exibido no `PRODUCT.md` como a linha "Cobrança" (`:196`).
- O `/kickoff` pede para trazer "os planos e o preço" ao `kickoff.json` (`.claude/commands/kickoff.md:87-88`) sem
  campo onde guardar.

### 1.3 Objetivos (o corte de MVP da spec, item a item)

| # | Item do corte | Como este plano entrega |
|---|---------------|-------------------------|
| 1 | Formulário coleta e salva países, idiomas de lançamento com o padrão, modelos de monetização (múltipla escolha), planos (nome, preço, moeda, intervalo, o que libera), palavras-chave por idioma e veredito (valor, data, justificativa) | Etapa nova `market` no `STEPS` de `public/app.js`, com dois handlers genéricos novos (lista por linha e escolha múltipla) e as ações `add-plan`/`remove-plan` (§10.6) |
| 2 | `PRODUCT.md` mostra os campos numa seção própria; `DESIGN-PROMPT.md` cita os idiomas de lançamento | `buildMarketSection` em `documents.mjs`, chamada por `buildProductDoc`; uma linha nova no prompt (§10.4) |
| 3 | Versão nova; v1 abre sem perder nada; `pricing` e `competitors` continuam visíveis | `KICKOFF_VERSION = 2`, migração pelos defaults de `normalizeKickoff`; nenhum campo antigo removido; `pricing` aparece no formulário enquanto tiver texto (§10.3, §10.6) |
| 4 | Contrato publicado como schema versionado; arquivo inválido recusado com o nome do campo | `scripts/kickoff/kickoff.schema.json` (draft 2020-12) + validador sem dependência em `scripts/kickoff/validate.mjs`, que interpreta o próprio schema; 400 `INVALID_KICKOFF` com `issues[].path` (§10.1, §10.2, §10.5) |
| 5 | Testes cobrem leitura da v1, validação e documentos novos | `__tests__/validate.test.mjs` novo; casos novos em `documents.test.mjs` e `server.test.mjs` (§7) |

### 1.4 Fora de escopo

Da spec, sem mudança:

- importar `founder/` ou `docs/product/research/` para preencher o formulário (`kickoff-dossier-import`);
- gravar planos na Stripe a partir do arquivo (a Stripe continua dona do catálogo);
- mudar `NEXT_PUBLIC_PRODUCT_MODE` ou qualquer `.env` a partir do arquivo;
- pôr `pnpm kickoff:test` no CI (registrado como fora de escopo em `specs/reference/AUDIT.md:2928`).

Decididos aqui, pelo menor raio:

- converter `product.pricing` ou `product.competitors` em dado estruturado automaticamente. Os dois ficam como
  estão; a pessoa migra à mão. Para `competitors` a spec não cria campo estruturado, então ele segue no lugar atual.
- traduzir o formulário. O kickoff é ferramenta de dev em português (`public/index.html:2`, `lang="pt-BR"`), fora do
  sistema de dicionários dos apps; a regra de ouro 2 vale para `apps/*`.
- validar no navegador com o schema. O servidor é a borda (política §3, "validação de borda no servidor"); o
  formulário só mostra os `issues` que o servidor devolve. Os campos novos usam `select` e checkbox, então pelo
  formulário só sai valor inválido de arquivo editado fora dele.
- gravar `"$schema"` dentro do `kickoff.json` (o caminho relativo muda com `KICKOFF_PRODUCT_DIR`).

### 1.5 Apps impactados

| Camada | Impacto |
|--------|---------|
| `packages/sdk`, `apps/api`, `apps/app`, `apps/web`, `packages/*` | nenhum |
| `scripts/kickoff/` | `documents.mjs`, `server.mjs`, `public/app.js`, `public/styles.css` (só se faltar classe), `kickoff.schema.json` (novo), `validate.mjs` (novo), testes |
| Ferramental | `.claude/commands/kickoff.md` cita os campos novos e o contrato |
| Docs | `docs/FORKING.md` §0 ganha o parágrafo do contrato e da versão |
| Infra/env | nenhuma |

### 1.6 Área do painel, modo de produto, assinatura

N/A. Nada roda dentro de `apps/*`. Os modelos `subscription`/`one_time`/`credits`/`freemium`/`ads` são dado de
planejamento; não ligam recurso nenhum.

### 1.7 Genérico × específico

Genérico: o formulário é do core e serve a qualquer fork. Os valores são do fork e moram em `docs/product/`, que no
core não existe.

### 1.8 Fontes

Spec, `specs/reference/AUDIT.md:55-75` (contexto do repositório de prototipação que gera o `kickoff.json`),
`specs/reference/research/portfolio-validation-and-monetization.md` (modelos de monetização). Sem link externo nem
card. Nenhuma referência ficou sem leitura.

## 2. Dados

N/A para Firestore. O "documento" aqui é o `docs/product/kickoff.json`. A forma completa está em §10.1.

### 2.1 Campos novos

| Caminho | Tipo | Default | Por quê |
|---------|------|---------|---------|
| `market.countries` | `string[]`, cada item `^[A-Z]{2}$` (ISO 3166-1 alfa-2), sem repetição | `[]` | País-alvo. O formulário aceita `br, pt` e o `normalizeKickoff` passa para maiúsculas |
| `market.launchLocales` | `("pt-br"\|"en"\|"es")[]`, sem repetição, mínimo 1 | `[product.defaultLocale]` | Idiomas de lançamento. O padrão continua em `product.defaultLocale` porque é ele que vira `NEXT_PUBLIC_DEFAULT_LOCALE` (`documents.mjs:198`) |
| `market.keywords` | objeto com chaves só `pt-br`/`en`/`es`, cada uma `string[]` | `{ "pt-br": [], "en": [], "es": [] }` | Palavras-chave por idioma. Chave fora dos três é recusada |
| `monetization.models` | `("subscription"\|"one_time"\|"credits"\|"freemium"\|"ads")[]`, sem repetição | `[]` | Modelos de cobrança, escolha múltipla |
| `monetization.plans[]` | objeto `{ name, unitAmount, currency, interval, includes }` | `[]` | Planos |
| `…plans[].name` | `string`, até 80 | `""` | |
| `…plans[].unitAmount` | inteiro ≥ 0, na menor unidade da moeda | `0` | Mesma convenção do `unit_amount` da Stripe: sem ponto flutuante em dinheiro. `4990` em BRL é R$ 49,90; em CLP (sem casas decimais) `4990` é $ 4.990 |
| `…plans[].currency` | enum de 12 moedas ISO 4217 (§10.1) | moeda do idioma padrão (`BRL` para `pt-br`, `USD` para `en`, `EUR` para `es`) | Moeda inválida é recusada, como a spec pede |
| `…plans[].interval` | `"month"\|"year"\|"one_time"` | `"month"` | `month`/`year` espelham o `recurring.interval` da Stripe; pacote de créditos e compra avulsa usam `one_time` |
| `…plans[].includes` | `string[]` | `[]` | O que o plano libera, um item por linha no formulário |
| `validation.verdict` | `""\|"go"\|"pivot"\|"stop"` | `""` | Veredito da validação; `""` é "não decidido", como o resto do formato usa string vazia para ausência |
| `validation.decidedAt` | `string`, `^(\d{4}-\d{2}-\d{2})?$` | `""` | Data do veredito |
| `validation.reason` | `string`, até 280 | `""` | Uma linha de justificativa; o texto longo fica no dossiê (decisão da triagem) |

Regra cruzada que JSON Schema não expressa: `product.defaultLocale` tem de estar em `market.launchLocales`. O
`normalizeKickoff` garante isso acrescentando o padrão à lista quando falta, e o schema documenta a regra no
`description`. Não vira erro porque não há perda de dado em corrigir.

### 2.2 Dados existentes

Arquivo v1 (ou sem `version`) é migrado pelo `normalizeKickoff`: `market.launchLocales = [product.defaultLocale]` e os
blocos novos com default. `pricing`, `competitors` e todo o resto ficam intactos. Arquivo com `version` maior que 2
não é rebaixado: o `normalizeKickoff` preserva o número, e a validação recusa com `path: "version"`.

## 3. Contrato `@repo/sdk`

N/A. O contrato desta tarefa é o JSON Schema (§10.1).

## 4. "API": o servidor local do kickoff

### 4.1 Rotas

Nenhuma rota nova. Muda o comportamento de `POST /api/kickoff` (`server.mjs:181-184`) e do `--render`
(`server.mjs:262-265`). `GET /api/kickoff` (`server.mjs:207-209`) continua devolvendo o arquivo normalizado sem
validar, para que um arquivo com erro ainda abra no formulário e possa ser corrigido lá.

### 4.2 Validação na borda

`saveKickoff` normaliza, valida contra o schema e só então grava. A validação roda sobre o objeto **normalizado**:
o teste atual que posta `{ product: { name: "Agendaí" } }` (`server.test.mjs:66-87`) continua passando porque a
normalização preenche o resto.

### 4.3 Erros

| Situação | Status | Corpo |
|----------|--------|-------|
| kickoff fora do schema | 400 | `{ "error": { "code": "INVALID_KICKOFF", "issues": [{ "path": "monetization.plans.0.currency", "message": "valor fora da lista: brl" }] } }` |
| corpo que não é JSON | 400 (hoje cai em 500 `KICKOFF_SERVER_ERROR` pelo `JSON.parse` em `server.mjs:182`) | `{ "error": { "code": "INVALID_JSON" } }` |
| demais | sem mudança | |

O `INVALID_JSON` entra porque o caminho de recusa passa pelo mesmo `handleWrite`; deixar JSON quebrado responder 500
enquanto campo inválido responde 400 seria incoerente. É uma linha.

`issues` limitado aos 20 primeiros para o corpo não crescer com um arquivo todo errado. `message` em português, como
o resto da ferramenta.

## 5. Front-end (o formulário do kickoff)

Não é `apps/app`. Página estática servida pelo próprio `server.mjs`, renderizada por template string em
`public/app.js`, com estado em `state.kickoff` e rascunho em `localStorage` (`app.js:815-856`).

### 5.1 Etapa nova

`STEPS` (`app.js:31-61`) ganha, depois de `product`:

```js
{ id: "market", label: "Mercado e preço", hint: "Países, idiomas, como cobra e o veredito" },
```

`FORMS.market = renderMarketForm`, `PREVIEWS.market = previewMarket`, `stepDone.market` verdadeiro quando há ao
menos um modelo de monetização escolhido.

O seletor "Idioma padrão" sai da etapa Produto (`app.js:160-168`) e vai para "Mercado e preço", ao lado dos idiomas
de lançamento. O caminho do dado (`product.defaultLocale`) não muda. O seletor lista só os idiomas marcados.

O campo "Como cobra" (`product.pricing`, `app.js:158`) sai da etapa Produto e aparece em "Mercado e preço" **só
quando tem texto**, com o rótulo "Cobrança (texto livre, formato antigo)" e a dica "Passe para os planos acima e
apague este texto". Quem começa um fork novo não vê o campo; quem abre um v1 vê o texto até apagar. É a leitura
literal de "continua visível até a pessoa migrar".

`competitors` fica onde está.

### 5.2 Painéis da etapa

1. **Mercado**: países (input de texto, separados por vírgula), idiomas de lançamento (três checkboxes em
   `chip-list`), idioma padrão (select).
2. **Monetização**: os cinco modelos em checkboxes (`toggle`, como os recursos do core em `app.js:217-222`), cada um
   com uma linha de apoio. `ads` diz "o core não tem anúncios; fica a cargo do fork". `credits` e `freemium` citam
   que dependem das specs `usage-credits` e `plan-usage-limits`. Um aviso fixo lembra que `mode` (etapa Recursos)
   decide navegação, não cobrança.
3. **Planos**: lista de `item` (mesmo padrão das telas, `app.js:336-358`) com nome, preço (número com `step` da
   moeda), moeda (select), intervalo (select) e "o que libera" (textarea, um por linha). Botões `+ Plano` e
   `Remover`. Vazio: só o botão e a frase "Nenhum plano ainda".
4. **Palavras-chave**: uma textarea por idioma de lançamento marcado, uma palavra-chave por linha. Chaves de idioma
   desmarcado continuam no dado e voltam a aparecer se o idioma for remarcado.
5. **Validação**: veredito (select com "não decidido", seguir, pivotar, parar), data (`type="date"`) e justificativa
   (input de uma linha, `maxlength="280"`).

### 5.3 Handlers novos (genéricos, no lugar de um caso por campo)

- `data-list-path` + `data-separator` (default `\n`): no `input`, `setAt(path, value.split(sep).map(trim).filter(Boolean))`.
  Ao renderizar, `join(sep === "," ? ", " : "\n")`. Usado por países, palavras-chave e `includes`. O form não é
  re-renderizado a cada tecla (`handleInput` só chama `renderPreview`, `app.js:1066`), então linha em branco
  digitada não some enquanto a pessoa escreve.
- `data-choice-path`: checkbox que liga e desliga `value` no array do caminho. Generaliza o `data-screen-state`
  (`app.js:1048-1053`), que fica como está para não mexer fora da tarefa. Marca `data-rerender` quando o caminho é
  `market.launchLocales`, porque o seletor de idioma padrão e as textareas de palavra-chave dependem dele.
- `data-money-path`: input numérico que grava `Math.round(Number(value) * 10 ** currencyDigits(currency))` em
  `unitAmount` e exibe o inverso. `currencyDigits` vem de `documents.mjs` (puro, usa `Intl.NumberFormat`).

### 5.4 Erro ao salvar

`save()` (`app.js:822-843`) hoje mostra "Falha ao salvar. Veja o terminal do kickoff." para qualquer erro. Com 400
`INVALID_KICKOFF`, guarda `state.saveIssues` e o `renderForm` mostra no topo um painel no mesmo formato do aviso de
rascunho (`draftNotice`, `app.js:796-803`): "O arquivo não foi salvo. Corrija:" e a lista `caminho: mensagem`. O
status do topo diz "Não salvo: N campo(s) inválido(s)". O painel some no próximo salvamento bem-sucedido.

### 5.5 Pré-visualização

`previewMarket`: cartão com os planos (nome, preço formatado com `formatPrice`, intervalo), chips dos modelos e dos
idiomas, e o veredito. Reaproveita `.preview-card` e `.chip`.

### 5.6 Direção visual

Propósito da superfície: operar (formulário interno). Elemento que vence: a lista de planos. Estados: vazio (sem
plano), preenchido, erro de gravação (painel de `issues`). Sem animação nova. Nenhum componente novo: tudo usa
`panel`, `grid`, `field`, `toggle`, `chip-list`, `item` e `preview-card` que já existem em `public/styles.css`
(`:208-380`). Por isso não houve rodada de `brainstorming`/`hallmark`/`frontend-design`: não há tela nem componente
novo, só uma etapa a mais no formulário que já existe. O `/test` confere o gate de 6 perguntas de `docs/DESIGN.md` na
etapa nova.

## 6. Autorização e segurança

- O servidor já escuta só em `127.0.0.1` e recusa escrita de outra origem (`server.mjs:100-108`). Sem mudança.
- Todo texto novo passa por `escapeHtml` no formulário e por `cell`/`text` no markdown (`documents.mjs:151-157`), que
  já escapam `|` e quebra de linha em célula. Palavra-chave e `includes` vão para listas com `- `; usar o mesmo
  `bulletLines`/escape.
- `issues[].message` repete o valor recebido; o formulário escapa ao exibir. Valor truncado em 40 caracteres na
  mensagem.
- Impersonação: N/A.

## 7. Testes

Todos `node --test`, rodando com `pnpm kickoff:test` (`package.json:27`). Fora do `pnpm test` e do CI, como a spec
deixa fora do corte.

| Arquivo | Caso | Nível |
|---------|------|-------|
| `__tests__/validate.test.mjs` (novo) | kickoff vazio normalizado passa | unit |
| | exemplo completo (2 idiomas, `credits` + `subscription`, 3 palavras-chave por idioma, 2 planos, veredito) passa | unit |
| | moeda `brl` → issue `monetization.plans.0.currency` | unit |
| | idioma `fr` em `launchLocales` → issue `market.launchLocales.1` | unit |
| | chave `fr` em `keywords` → issue `market.keywords.fr` | unit |
| | `unitAmount` negativo e decimal → issue no caminho | unit |
| | modelo repetido → issue `monetization.models` | unit |
| | propriedade desconhecida em `market` → issue `market.foo`; propriedade desconhecida em `entities[]` (ex.: `inferred`) passa | unit |
| | `version: 3` → issue `version` | unit |
| | sincronia: os `enum` do schema são iguais a `LOCALES`, `MONETIZATION_MODELS`, `PLAN_INTERVALS`, `CURRENCIES`, `VALIDATION_VERDICTS` de `documents.mjs`, e `properties.version.const === KICKOFF_VERSION` | unit; é o que impede schema e formulário de divergirem |
| `__tests__/documents.test.mjs` | v1 real (com `pricing`, `competitors`, `defaultLocale: "en"`, sem `version`) → v2 com `launchLocales: ["en"]` e `pricing`/`competitors` intactos | unit |
| | `defaultLocale` fora de `launchLocales` é acrescentado | unit |
| | países minúsculos viram maiúsculos | unit |
| | `PRODUCT.md` tem "## Mercado e monetização", plano com preço formatado (`R$ 49,90`), palavras-chave por idioma e veredito | unit |
| | `PRODUCT.md` com `pricing` preenchido mostra o texto livre; sem ele, não mostra a linha | unit |
| | `DESIGN-PROMPT.md` cita "Idiomas de lançamento: pt-br (padrão), en" | unit |
| | `formatPrice` com CLP (0 casas) e BRL (2 casas) | unit |
| `__tests__/server.test.mjs` | POST com moeda inválida → 400 `INVALID_KICKOFF`, `issues[0].path` correto, `kickoff.json` no disco inalterado | processo (o arquivo já sobe o servidor; não é custo novo) |
| | POST com corpo que não é JSON → 400 `INVALID_JSON` | processo |
| | `--render` com `kickoff.json` inválido em `KICKOFF_PRODUCT_DIR` → código de saída 1 e caminho do campo no stderr | processo (`spawn`, mesmo padrão do `before`) |

O teste atual `normalizeKickoff(null)` deep-equal `createEmptyKickoff()` (`documents.test.mjs:133-135`) continua
válido porque `createEmptyKickoff` passa a trazer os blocos novos.

## 8. O que o `/test` vai percorrer

Sem `apps/*` no diff, então nada de 3 idiomas da app nem comum × admin. O formulário é ferramenta pt-br.

- Subir com `KICKOFF_PRODUCT_DIR=.context/kickoff pnpm kickoff` (nunca gravar em `docs/product/` do core,
  `.claude/commands/kickoff.md:34-36`) e dirigir `http://localhost:3010` com `agent-browser`.
- Fluxo A (sinal de pronto 1): etapa "Mercado e preço", marcar `credits` e `subscription`, idiomas pt-br e en,
  três palavras-chave em cada, um plano de R$ 49,90/mês e um pacote de créditos `one_time`, veredito "seguir" com data
  e justificativa; salvar; conferir o `PRODUCT.md` na aba Revisar e no disco.
- Fluxo B (sinal de pronto 2): copiar uma fixture v1 (sem `version`, com `pricing` e `defaultLocale: "es"`) para
  `.context/kickoff/kickoff.json`, abrir o formulário, ver o texto livre de cobrança na etapa nova, salvar, conferir
  `"version": 2` e `launchLocales: ["es"]` no disco.
- Fluxo C (sinal de pronto 3): editar o arquivo à mão com `"currency": "XYZ"`; `pnpm kickoff:render` com o mesmo
  `KICKOFF_PRODUCT_DIR` sai com código 1 e cita `monetization.plans.0.currency`; no formulário, salvar mostra o painel
  de `issues` com o mesmo caminho e o arquivo não muda.
- Estados: etapa sem plano (vazio), com planos, painel de erro. Desmarcar o idioma padrão: ele volta à lista ao
  salvar (regra de §2.1).
- Tema claro e escuro (`theme-toggle`) e celular (390 px, alternância formulário/pré-visualização) na etapa nova.
- Nada depende de infra externa.

## 9. Critérios de aceite (rascunho para o `/test`)

O `/test` gera a versão final no formato §9.1. Pontos que ela tem de cobrir: os três sinais de pronto da spec;
campos opcionais (salvar com a etapa inteira vazia funciona); moeda, idioma, chave de palavra-chave e intervalo
inválidos recusados com caminho; `unitAmount` `0` aceito, negativo e fracionário recusados; versão futura recusada;
`pricing` visível só com texto; `competitors` sem mudança; preço com moeda de 0 casas; duplo clique em Salvar com
erro não duplica o painel.

## 10. Blueprint técnico

### 10.1 Contrato: `scripts/kickoff/kickoff.schema.json` (novo)

Draft 2020-12, sem `$ref` para o validador caber em poucas linhas. Blocos antigos tipados com `additionalProperties`
aberto, porque o `/kickoff` já grava chaves fora do formulário (`inferred`, `codeName`, `.claude/commands/kickoff.md:62-72`).
Blocos novos fechados. Enum nos campos antigos só em `product.mode` e `product.defaultLocale`, que a spec cita; os
outros enums antigos (`access`, `panel`, `type`) ficam como string para não recusar arquivo v1 editado à mão.

Esqueleto (os blocos antigos aparecem resumidos):

```json
{
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "urn:next-boilerplate:kickoff:2",
    "title": "kickoff.json",
    "description": "Definição do produto gravada pelo pnpm kickoff. Mudança de campo exige versão nova e migração em normalizeKickoff.",
    "type": "object",
    "required": ["version", "product", "market", "monetization", "validation"],
    "properties": {
        "version": { "const": 2 },
        "product": {
            "type": "object",
            "properties": {
                "name": { "type": "string" },
                "pricing": { "type": "string", "description": "Formato antigo, texto livre. Use monetization.plans." },
                "competitors": { "type": "string" },
                "mode": { "enum": ["subscription", "simple"] },
                "defaultLocale": { "enum": ["pt-br", "en", "es"], "description": "Precisa estar em market.launchLocales." }
            }
        },
        "features": { "type": "object" },
        "roles": { "type": "array", "items": { "type": "object" } },
        "rules": { "type": "string" },
        "entities": { "type": "array", "items": { "type": "object" } },
        "flows": { "type": "array", "items": { "type": "object" } },
        "screens": { "type": "array", "items": { "type": "object" } },
        "brand": { "type": "object" },
        "market": {
            "type": "object",
            "additionalProperties": false,
            "required": ["countries", "launchLocales", "keywords"],
            "properties": {
                "countries": { "type": "array", "uniqueItems": true, "items": { "type": "string", "pattern": "^[A-Z]{2}$" } },
                "launchLocales": { "type": "array", "minItems": 1, "uniqueItems": true, "items": { "enum": ["pt-br", "en", "es"] } },
                "keywords": {
                    "type": "object",
                    "additionalProperties": false,
                    "properties": {
                        "pt-br": { "type": "array", "items": { "type": "string", "maxLength": 80 } },
                        "en": { "type": "array", "items": { "type": "string", "maxLength": 80 } },
                        "es": { "type": "array", "items": { "type": "string", "maxLength": 80 } }
                    }
                }
            }
        },
        "monetization": {
            "type": "object",
            "additionalProperties": false,
            "required": ["models", "plans"],
            "properties": {
                "models": { "type": "array", "uniqueItems": true, "items": { "enum": ["subscription", "one_time", "credits", "freemium", "ads"] } },
                "plans": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "additionalProperties": false,
                        "required": ["name", "unitAmount", "currency", "interval", "includes"],
                        "properties": {
                            "name": { "type": "string", "maxLength": 80 },
                            "unitAmount": { "type": "integer", "minimum": 0, "description": "Menor unidade da moeda, como o unit_amount da Stripe." },
                            "currency": { "enum": ["BRL", "USD", "EUR", "GBP", "CAD", "AUD", "MXN", "ARS", "CLP", "COP", "PEN", "UYU"] },
                            "interval": { "enum": ["month", "year", "one_time"] },
                            "includes": { "type": "array", "items": { "type": "string", "maxLength": 200 } }
                        }
                    }
                }
            }
        },
        "validation": {
            "type": "object",
            "additionalProperties": false,
            "required": ["verdict", "decidedAt", "reason"],
            "properties": {
                "verdict": { "enum": ["", "go", "pivot", "stop"] },
                "decidedAt": { "type": "string", "pattern": "^(\\d{4}-\\d{2}-\\d{2})?$" },
                "reason": { "type": "string", "maxLength": 280 }
            }
        }
    }
}
```

O arquivo real descreve todas as chaves de `product`, `brand`, `entities[]`, `screens[]` etc. com `type` (são as de
`createEmptyKickoff`, `documents.mjs:93-132`), cada propriedade com `description` curta, e `examples` com um
kickoff v2 mínimo. Formatado pelo Biome (4 espaços; o `biome.jsonc` cobre `**/*`).

### 10.2 Validador: `scripts/kickoff/validate.mjs` (novo, puro)

Interpreta o subconjunto do schema que o arquivo usa. Sem dependência nova (a política proíbe sem passar pelo
relatório, e `ajv` não está no lockfile).

```js
const typeOf = (value) => {
    if (Array.isArray(value)) return "array";
    if (value === null) return "null";
    if (Number.isInteger(value)) return "integer";
    return typeof value;
};

const matchesType = (expected, value) =>
    expected === "number" ? typeof value === "number" : typeOf(value) === expected;

const MAX_ISSUES = 20;

export const validateAgainstSchema = (schema, value, path = "", issues = []) => {
    // const, enum, type, pattern, minimum, maxLength, minItems, uniqueItems,
    // required, properties, additionalProperties: false, items
    // cada falha: issues.push({ path: path || "(raiz)", message })
    return issues.slice(0, MAX_ISSUES);
};
```

Mensagens: `"valor fora da lista: <v>"`, `"esperado <tipo>"`, `"formato inválido"`, `"campo obrigatório"`,
`"campo desconhecido"`, `"item repetido"`, `"mínimo <n>"`, `"máximo de <n> caracteres"`. Caminho com ponto e índice
numérico (`monetization.plans.0.currency`), igual ao `data-path` do formulário, para o painel de erro poder apontar o
campo.

O schema é lido pelo `server.mjs` com `readFile` + `JSON.parse` na subida (o `documents.mjs` precisa continuar sem
import de Node, `documents.mjs:1-2`). O `validate.mjs` não importa nada e recebe o schema por parâmetro.

### 10.3 `documents.mjs`: constantes, versão, migração

```diff
-export const KICKOFF_VERSION = 1;
+export const KICKOFF_VERSION = 2;
+
+export const LOCALES = ["pt-br", "en", "es"];
+export const MONETIZATION_MODELS = {
+    subscription: "Assinatura",
+    one_time: "Pagamento único",
+    credits: "Créditos",
+    freemium: "Freemium com limites",
+    ads: "Anúncios",
+};
+export const PLAN_INTERVALS = { month: "por mês", year: "por ano", one_time: "pagamento único" };
+export const CURRENCIES = ["BRL", "USD", "EUR", "GBP", "CAD", "AUD", "MXN", "ARS", "CLP", "COP", "PEN", "UYU"];
+export const VALIDATION_VERDICTS = { "": "não decidido", go: "seguir", pivot: "pivotar", stop: "parar" };
+const LOCALE_CURRENCY = { "pt-br": "BRL", en: "USD", es: "EUR" };
+
+export const currencyDigits = (currency) =>
+    new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
+
+export const formatPrice = ({ unitAmount, currency }) =>
+    new Intl.NumberFormat("pt-BR", { style: "currency", currency })
+        .format(unitAmount / 10 ** currencyDigits(currency));
+
+export const createEmptyPlan = (defaultLocale) => ({
+    name: "", unitAmount: 0, currency: LOCALE_CURRENCY[defaultLocale] ?? "USD",
+    interval: "month", includes: [],
+});
```

`createEmptyKickoff` ganha:

```js
market: { countries: [], launchLocales: ["pt-br"], keywords: { "pt-br": [], en: [], es: [] } },
monetization: { models: [], plans: [] },
validation: { verdict: "", decidedAt: "", reason: "" },
```

`normalizeKickoff`:

```diff
 export const normalizeKickoff = (input) => {
     const empty = createEmptyKickoff();
     const source = input && typeof input === "object" ? input : {};
+    const sourceVersion = Number.isInteger(source.version) ? source.version : 1;
+    const product = { ...empty.product, ...source.product };
+    const market = { ...empty.market, ...source.market };
+    const launchLocales = Array.isArray(market.launchLocales) && market.launchLocales.length > 0
+        ? market.launchLocales
+        : [product.defaultLocale];
     return {
         ...empty,
         ...source,
-        version: KICKOFF_VERSION,
-        product: { ...empty.product, ...source.product },
+        version: Math.max(sourceVersion, KICKOFF_VERSION),
+        product,
+        market: {
+            ...market,
+            countries: (Array.isArray(market.countries) ? market.countries : []).map((c) => String(c).trim().toUpperCase()),
+            launchLocales: launchLocales.includes(product.defaultLocale)
+                ? launchLocales
+                : [product.defaultLocale, ...launchLocales],
+            keywords: { ...empty.market.keywords, ...market.keywords },
+        },
+        monetization: { ...empty.monetization, ...source.monetization },
+        validation: { ...empty.validation, ...source.validation },
         ...
```

`Math.max` é o que impede rebaixar um arquivo de versão futura. A migração v1 → v2 é toda feita pelos defaults acima
(`launchLocales` a partir de `defaultLocale`); se a v3 precisar de passo que default não resolve, aí sim entra um
mapa `MIGRATIONS`. Hoje ele seria uma função vazia, então fica fora.

`product.pricing` continua no `createEmptyKickoff` com `""`.

### 10.4 `documents.mjs`: documentos

`buildProductDoc` (`:175-224`):

- a linha "Cobrança" da tabela "Ideia" (`:196`) passa a listar os modelos (`Assinatura, Créditos`) ou `_a definir_`;
- nova seção depois de "Concorrentes e referências" (`:204-206`):

```markdown
## Mercado e monetização

| | |
|---|---|
| Países | Brasil (BR), Portugal (PT) |
| Idiomas de lançamento | `pt-br` (padrão), `en` |
| Modelos de cobrança | Assinatura, Créditos |

### Planos

| Plano | Preço | Cobrança | O que libera |
|-------|-------|----------|--------------|
| Pro | R$ 49,90 | por mês | Agenda ilimitada; Lembretes por e-mail |
| 100 créditos | R$ 19,90 | pagamento único | 100 lembretes por WhatsApp |

### Palavras-chave

- **pt-br:** agenda para salão, agendamento online, ...
- **en:** salon booking, ...

### Validação

Veredito: **seguir** em 2026-12-04. Lista de espera com 40 inscritos em 10 dias.

### Cobrança (texto livre, formato antigo)

R$ 49/mês por unidade
```

Nome do país com `new Intl.DisplayNames(["pt-BR"], { type: "region" }).of(code)`, com o código entre parênteses.
Sem plano: `_Nenhum plano definido._`. Sem palavra-chave em nenhum idioma: `_nenhuma informada_`. Veredito vazio:
`_não decidido_`. A subseção "Cobrança (texto livre…)" só aparece com `pricing` preenchido. Células passam por
`cell`; `includes` vira `item; item` na célula.

`buildDesignPrompt` (`:435-522`), linha 496:

```diff
-- Os textos existem em três idiomas; deixe folga de 30% na largura para inglês e espanhol.
+- Idiomas de lançamento: ${launchLocalesLine} (o seletor do cabeçalho continua com pt-br, en e es).
+  Deixe folga de 30% na largura para inglês e espanhol.
```

`launchLocalesLine` = `pt-br (padrão), en`, a mesma função usada no `PRODUCT.md`.

### 10.5 `server.mjs`

```diff
+import { validateAgainstSchema } from "./validate.mjs";
+const schema = JSON.parse(await readFile(path.join(import.meta.dirname, "kickoff.schema.json"), "utf8"));
+
+class KickoffValidationError extends Error {
+    constructor(issues) { super("INVALID_KICKOFF"); this.issues = issues; }
+}
+
 const saveKickoff = async (input) => {
     const kickoff = normalizeKickoff(input);
+    const issues = validateAgainstSchema(schema, kickoff);
+    if (issues.length > 0) throw new KickoffValidationError(issues);
     await mkdir(productDir, { recursive: true });
```

`handleWrite`: `JSON.parse` em `try` → 400 `INVALID_JSON`; `KickoffValidationError` → 400
`{ error: { code: "INVALID_KICKOFF", issues } }`.

`renderFromDisk`: captura `KickoffValidationError`, imprime cada `path: message` com `console.error` e
`process.exitCode = 1`.

`STATIC_FILES` ganha `/kickoff.schema.json` (`application/json`), para o arquivo ser legível no navegador e
referenciável; o formulário não depende dele.

### 10.6 `public/app.js`

- imports novos de `/documents.mjs`: `LOCALES`, `MONETIZATION_MODELS`, `PLAN_INTERVALS`, `CURRENCIES`,
  `VALIDATION_VERDICTS`, `createEmptyPlan`, `currencyDigits`, `formatPrice`;
- `STEPS` com `market` (§5.1); `renderProductForm` perde `pricing` e `defaultLocale`;
- `renderMarketForm`, `renderPlan(plan, index)`, `previewMarket`;
- helpers `listField({ path, label, separator, hint })`, `choiceChips({ path, pairs, rerender })`;
- `ACTIONS["add-plan"]` = `state.kickoff.monetization.plans.push(createEmptyPlan(state.kickoff.product.defaultLocale))`;
  `ACTIONS["remove-plan"]`;
- `handleInput`: ramos novos para `data-choice-path`, `data-list-path` e `data-money-path`, antes do `data-path`;
- `handleChange`: re-render também para `data-choice-path="market.launchLocales"` e para a moeda do plano (muda o
  `step` do input de preço);
- `save()`: trata 400 `INVALID_KICKOFF` (§5.4); `state.saveIssues` zerado no sucesso;
- `stepDone.market`.

Sem comentário novo além de um, se o handler de dinheiro precisar explicar a menor unidade da moeda (regra de
`code-comments.md` §2.1). Preferível o nome `unitAmount` + `currencyDigits` dizer isso sozinho.

### 10.7 `.claude/commands/kickoff.md`

- §1 Lacunas: "produto: … como cobra" passa a olhar `monetization.models` e `monetization.plans`; nova linha em
  recursos: modelo `subscription`/`one_time`/`credits` sem `features.payments` ligado; `credits` ou `freemium` citam
  as specs `usage-credits`/`plan-usage-limits` enquanto não forem entregues; `ads` não tem suporte no core;
  `validation.verdict` igual a `stop` ou `pivot` merece pergunta antes de gerar specs.
- §2.0: "traga para o `kickoff.json` … os planos e o preço" aponta `monetization.plans` (`unitAmount` na menor
  unidade) e `market.keywords`.
- §3: `NEXT_PUBLIC_DEFAULT_LOCALE` vem de `product.defaultLocale`; idiomas fora de `launchLocales` podem sair do
  seletor da landing, mas isso é decisão do fork (só listar).
- §4: o `estrategista-produto` recebe `market.countries` e `market.keywords` para as specs de landing/SEO e
  `monetization` para a de preços.
- Parágrafo "Código do formulário" (`:23-24`): o formato é `scripts/kickoff/kickoff.schema.json`; ao gravar no
  `kickoff.json`, o comando roda `pnpm kickoff:render`, que recusa arquivo fora do schema.

### 10.8 `docs/FORKING.md` §0

Depois da tabela de arquivos (`:59-66`), um parágrafo: o formato do `kickoff.json` é o contrato em
`scripts/kickoff/kickoff.schema.json`, versão atual 2; arquivo de versão anterior é migrado ao abrir e gravado na
versão atual; o servidor e o `kickoff:render` recusam arquivo fora do schema e dizem o campo; quem gera o arquivo
fora deste repositório valida contra o mesmo schema. A linha do `PRODUCT.md` na tabela passa a citar mercado e
monetização.

### 10.9 Ordem de implementação e commits

Sem SDK, API, app nem i18n. Ordem por dependência dentro do `scripts/kickoff/`:

1. `feat(kickoff)`: contrato e validação. `kickoff.schema.json`, `validate.mjs`, constantes, `createEmptyKickoff`,
   `normalizeKickoff`, `server.mjs` (400 + `--render`), `__tests__/validate.test.mjs` e os casos de migração e de
   servidor.
2. `feat(kickoff)`: documentos. `buildProductDoc`, `buildDesignPrompt`, `formatPrice`, casos em
   `documents.test.mjs`.
3. `feat(kickoff)`: etapa "Mercado e preço" no formulário (`public/app.js`, `styles.css` se precisar).
4. `docs(claude)`: `.claude/commands/kickoff.md`.
5. `docs`: `docs/FORKING.md`.
6. `docs(features)`: `docs/features/kickoff-market-fields/`.

O `project` do commit é `kickoff`, que não é pasta em `apps/` nem pacote. Quem fecha o nome é o `revisor-codigo`;
alternativa óbvia é `chore(scripts)`.

### 10.10 Env e config

Nenhuma variável nova. Nenhuma dependência nova. Nenhum pré-requisito manual de infra.

Gates: `pnpm kickoff:test` e `pnpm check` (o Biome cobre `scripts/` e o `.json` novo). `pnpm turbo run test` não
toca `scripts/kickoff/`.

## Perguntas em aberto

Todas foram decididas nesta rodada pela escada do `/cycle`. Ficam registradas para revisão.

1. **Como guardar o preço do plano?**
   Opções: (a) inteiro na menor unidade da moeda (`unitAmount`, como a Stripe); (b) número decimal (`49.9`);
   (c) string decimal (`"49.90"`).
   Adotada: (a). Dinheiro sem ponto flutuante e o mesmo formato que o fork vai digitar na Stripe. Custo: o formulário
   converte na entrada e na exibição (`currencyDigits`).

2. **Moeda: lista fechada ou só formato ISO?**
   Opções: (a) enum de 12 moedas (BRL, USD, EUR, GBP, CAD, AUD, MXN, ARS, CLP, COP, PEN, UYU); (b) padrão
   `^[A-Z]{3}$`; (c) padrão + checagem com `Intl.supportedValuesOf` só no validador.
   Adotada: (a). A spec pede que moeda inválida seja recusada, e só a lista fechada faz o outro repositório recusar o
   mesmo valor com o mesmo schema. (b) aceita `XYZ`; (c) faria o schema e o validador discordarem. Custo: moeda nova
   pede versão nova do formato.

3. **Onde fica o idioma padrão?**
   Opções: (a) continua em `product.defaultLocale`, com `market.launchLocales` ao lado; (b) muda para
   `market.defaultLocale`.
   Adotada: (a). Não quebra quem lê `product.defaultLocale` (o `PRODUCT.md`, o `/kickoff` §3) e a migração v1 fica
   trivial. A regra "padrão dentro da lista" é corrigida pelo `normalizeKickoff` em vez de virar erro.

4. **Listas (`countries`, `keywords`, `includes`) como array ou texto com uma linha por item?**
   Opções: (a) array de strings; (b) string com quebra de linha, como `outOfScope`, `competitors`, `rules` e
   `flows[].steps` já fazem.
   Adotada: (a). O arquivo é contrato para outra ferramenta, e item por item é o que permite validar cada país. Custo:
   um handler genérico novo no formulário (`data-list-path`). Os campos antigos não mudam.

5. **Quão estrito é o schema nos blocos antigos?**
   Opções: (a) blocos novos fechados, antigos com tipo e `additionalProperties` aberto, enum só em `mode` e
   `defaultLocale`; (b) tudo fechado, com todos os enums.
   Adotada: (a). O `/kickoff` já grava chaves fora do formulário (`inferred`, `codeName`), e um v1 editado à mão com
   `type: "string"` num campo seria recusado em (b), contrariando "v1 abre sem perder nada".

6. **Onde aparece o texto livre de `pricing`?**
   Opções: (a) na etapa nova, só quando tem texto; (b) sempre, na etapa Produto, como hoje; (c) migrado para um plano
   automaticamente.
   Adotada: (a). Cumpre "visível até migrar" sem mostrar campo obsoleto para quem começa do zero. (c) exigiria
   interpretar texto livre.

7. **Validar também no navegador?**
   Opções: (a) só no servidor, com o formulário exibindo os `issues`; (b) carregar o schema no navegador e validar a
   cada edição.
   Adotada: (a). O servidor é a borda, os campos novos são `select`/checkbox, e (b) acrescentaria carregamento do
   schema e estado de erro por campo sem mudar o resultado gravado.

8. **Escopo do commit (`kickoff` não é app nem pacote).**
   Opções: `feat(kickoff)`, `chore(scripts)`, `feat` sem escopo.
   Adotada: proposta `feat(kickoff)`; a decisão é do `revisor-codigo`.

Sem discordância com o corte de MVP da spec.

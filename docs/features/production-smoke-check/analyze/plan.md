# Plano: conferência do produto no ar por comando (`production:smoke`)

Spec: [`specs/features/production-smoke-check.md`](../../../../specs/features/production-smoke-check.md) (vai para
`../spec.md` no `/spec --close`). Problema, evidência e corte de MVP vêm de lá e não são rediscutidos aqui. Código lido em
`59138506`, igual ao de `766163d1` fora de `specs/`.

## 1. Produto

**Entrega.** `pnpm --silent run production:smoke --web <url> --app <url> --api <url>` confere o produto publicado de fora e
imprime uma tabela com item do roteiro, status, gravidade e valor encontrado. Termina com erro quando um item 🔴 reprova.

**Quem usa.** O `/deliver`, uma vez por rodada, e a pessoa do fork depois de cada deploy de produção.

**Fora do corte** (da spec): passos com login, cadastro ou pagamento; agendamento e alerta; rodar no GitHub depois do deploy;
configuração de console; PageSpeed; o julgamento humano dos textos e da imagem.

**Impacto.** Ferramenta em `scripts/`. Nenhum arquivo de `apps/*` ou `packages/*` muda. SDK, rotas, Firestore, autorização,
telas, i18n, modo de produto e impersonação: N/A. O slice `entity` não se aplica. As referências são `scripts/kickoff/`
(módulos `.mjs`, texto em português, `node --test`) e `scripts/env-doctor/`, que existe só na branch
`feat/environment-doctor` e já resolveu o mesmo problema de teste no CI.

### Cobertura do corte

| # | Item da spec | Onde |
|---|--------------|------|
| 1 | Endereços por argumento, `split` e `single` | §4.1 |
| 2 | Cabeçalhos, HTTPS, `X-Powered-By`, source map, CORS, Firestore | §4.4 linhas 1 a 9, §4.5 |
| 3 | Firestore por argumento; sem eles, não verificado | §4.5 |
| 4 | robots, `noindex`, sitemap, imagem social | §4.4 linhas 10 a 14 |
| 5 | 404 na landing e na API; login no painel | §4.4 linhas 15 a 17 |
| 6 | Nome do modelo e aviso nas páginas legais, 3 idiomas | §4.4 linhas 18 a 21 |
| 7 | Aprovado, reprovado ou não verificado, com item, gravidade e valor | §4.6 |
| 8 | 🔴 reprovado termina com erro; não verificado entra na contagem | §4.1, §4.6 |
| 9 | `/deliver` usa e cola; roteiros apontam | §5 |

## 2. O que foi medido e o que é hipótese

### Medido nesta análise

| Pergunta | Medição | Resultado |
|----------|---------|-----------|
| O bloqueio de robô barra um `User-Agent` próprio e honesto? | `detectBot` do `@arcjet/analyze` 1.16.0 instalado, com as listas de `apps/web/proxy.ts` e `apps/app/proxy.ts` | `production-smoke/1.0`: nenhum robô negado, nas duas listas. `curl/8.7.1` é negado como `CURL` e `python-requests/2.31` como `PYTHON_REQUESTS` |
| E sem `User-Agent`? | `node_modules/arcjet/dist/index.js:1891` | A regra lança erro. O comando sempre manda o cabeçalho |
| O `pnpm run` mostra os argumentos? | Pacote descartável, `pnpm smoke --firebase-key FAKE` | **Sim: o pnpm imprime a linha de comando inteira, com a chave.** Com `pnpm --silent`, não |
| O `--` extra chega ao script? | `pnpm smoke -- --help` | Chega como primeiro argumento. Precisa ser descartado |
| `parseArgs` vaza valor na mensagem de erro? | `parseArgs({ args: ["AIzaFAKE"], options: {} })` | Sim: "Unexpected argument 'AIzaFAKE'". A mensagem do Node nunca pode ser impressa |
| O `fetch` do Node aceita `Origin`, e devolve 3xx com `redirect: "manual"`? | Servidor local | Sim. Status e `Location` chegam inteiros |
| Que erro o `fetch` dá sem rede? | Host inexistente | `TypeError: fetch failed`, com o código em `error.cause.code` (`ENOTFOUND`) |
| Dá para testar sem costura no código? | Teste que troca `globalThis.fetch` por um que redireciona para servidor local e manda a URL original num cabeçalho | Sim. `https://web.example.com` e `http://web.example.com` chegam ao mesmo servidor, distinguíveis |
| Que cabeçalhos o nosecone emite? | `nosecone(defaults)` da versão instalada | `strict-transport-security: max-age=31536000; includeSubDomains`, `x-content-type-options: nosniff`, `referrer-policy: no-referrer`, `x-frame-options: SAMEORIGIN` |
| Regras abertas e coleção vazia ou inexistente | Emulador do Firestore com regra `allow read: if true` | 200 com `{}`. **Vazio não quer dizer fechado** |
| Regras do repo, sem chave nenhuma | Emulador com `firestore.rules` | 403, `status: "PERMISSION_DENIED"`, sem `details`. A mensagem do emulador é outra (`false for 'list' @ L33`) |

### Fontes lidas

- [Vercel, Protected Source Maps](https://vercel.com/docs/deployment-protection/protected-source-maps): o `.map` bloqueado
  responde 404, não 401 nem 403. A regra "404 aprova" vale com ou sem essa proteção.
- [Vercel, Deployment Protection](https://vercel.com/docs/deployment-protection) e
  [Vercel Authentication](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication):
  a proteção padrão cobre todo domínio menos os de produção e manda o visitante para o login da Vercel; requisição de asset
  pode voltar 401.

### Hipóteses, para o `/test` ou para a primeira entrega real

A documentação da Arcjet e a do Google não puderam ser lidas nesta sessão, por falta de permissão. Se uma de H1 a H5 falhar, o
item sai como não verificado, nunca como aprovado. A H6 é a exceção: com o App Check obrigatório, o 2.4 pode sair aprovado sem
que as regras tenham sido a causa da recusa. Por isso a saída avisa que o App Check não é conferido.

| # | Hipótese | Se estiver errada |
|---|----------|-------------------|
| H1 | Com `ARCJET_KEY` real, a decisão remota da Arcjet também libera o `User-Agent` próprio. Só a regra local foi medida | Landing e painel saem 🔒 nos itens de página |
| H2 | O Firestore de produção nega pelas regras com a mensagem exata "Missing or insufficient permissions." e sem `ErrorInfo` | Item 2.4 sai 🔒 |
| H3 | Recusa por restrição de chave traz `error.details[].reason` começando com `API_KEY_`. Os códigos existem no `google/api/error_reason.proto` instalado com o `google-gax` 4.6.1 (`API_KEY_INVALID`, `API_KEY_SERVICE_BLOCKED`, `API_KEY_HTTP_REFERRER_BLOCKED`); falta ver o Firestore devolvê-los por REST | Item 2.4 sai 🔒 com o motivo genérico |
| H4 | O Firestore aceita leitura REST sem chave e aplica as regras | Item 2.4 sai 🔒 quando a chave é restrita |
| H5 | O Firestore aceita a chave no cabeçalho `x-goog-api-key` | A chamada vale como "sem chave" ou sai 🔒 |
| H6 | O App Check com aplicação obrigatória responde com a mesma mensagem das regras | Nada muda: é o limite descrito acima |

## 3. O que a spec não previu

1. **Restringir a chave deixaria o item 2.4 sempre não verificado.** O roteiro manda a chave do navegador aceitar só Identity
   Toolkit e Token Service (`docs/delivery/02-infra-hardening.md:71-73`). Num produto que seguiu isso, a chave é recusada
   antes das regras e o sinal "todos os itens saem aprovados" não se cumpre. O §4.5 resolve com uma segunda leitura, sem
   chave.
2. **O comando `curl` do 2.4 aprova errado hoje.** Ele olha só o status 403 (`02-infra-hardening.md:109-115`), e a restrição
   de chave também dá 403. `docs/SECURITY.md:96-101` tem o mesmo problema.
3. **O 3.3 espera 404 do painel** (`03-product-quality.md:96`), mas sem sessão o proxy manda para o login antes de a rota ser
   resolvida (`apps/app/proxy.ts:265-270`). A spec está certa e o roteiro, não.
4. **O Arcjet barra só as páginas.** `robots.txt`, `sitemap.xml` e `_next/static` ficam fora do proxy da landing
   (`apps/web/proxy.ts:81-83`), a API não tem detecção de robô nem conta GET fora da lista estrita (`rateLimitBudgetFor`, em `apps/api/proxy.ts`) e o redirecionamento do
   painel para o login vem antes dela (`apps/app/proxy.ts:265-270` e `:302`).
5. **O nome do modelo não tem item próprio no roteiro.** Na landing ele entra no 3.6: a imagem social é desenhada com
   `getBrand().name` (`resolveOpenGraphCard`, em `apps/web/shared/lib/openGraph.ts`), e o 3.6 dá 🔴 a "imagem do boilerplate". No painel entra no
   3.11, que pede a marca do produto no título.

O restante da spec conferiu: 12 e 14 linhas com `curl`, as linhas 124 e 160 dos proxies, `brand.ts:14`, 15 URLs no sitemap
(`apps/web/app/sitemap.ts:5-15`) e os avisos em três idiomas (`legal/index.ts:41,68,101,128,161,188`).

## 4. Blueprint

### 4.1 Linha de comando

```
Uso:
  pnpm --silent run production:smoke --web <url> --app <url> --api <url>
                                     [--firebase-project <id> --firebase-key <chave>]

  --web               landing, ex.: https://example.com
  --app               painel. No arranjo single, o mesmo endereço da landing
  --api               API
  --firebase-project  id do projeto Firebase
  --firebase-key      chave pública do navegador (NEXT_PUBLIC_FIREBASE_API_KEY)
  --help              esta ajuda

Use --silent: sem ele o pnpm repete a linha de comando, com a chave.
```

Regras de argumento:

- `--web`, `--app` e `--api` são obrigatórios. `split` ou `single` sai da comparação: mesma origem em `--web` e `--app` é
  `single`. Não há flag de arranjo. Omitir `--app` é erro de uso, porque a landing do `split` também tem `/sign-in`
  (`apps/web/app/[locale]/sign-in`) e o painel seria medido no lugar errado sem ninguém notar.
- Cada endereço é uma origem: `https:`, sem usuário, caminho, query ou hash (a barra final é aceita). `http:` só em
  `localhost`, `127.0.0.1` e `[::1]`, para medir o build local.
- `--firebase-project` casa com `/^[a-z0-9][a-z0-9.:-]*$/` e `--firebase-key` com `/^[\w-]+$/`. Valor inválido é erro de uso.
  A mensagem cita o nome da opção e nunca o valor. Faltando um dos dois, o item 2.4 sai 🔒.
- Um `--` como primeiro argumento é descartado.
- Exceção do `parseArgs` vira o texto de uso. `error.message` não é impresso.

| Código | Quando |
|--------|--------|
| 0 | Nenhum 🔴 reprovado. Vale com 🟡 reprovado ou item não verificado |
| 1 | Pelo menos um 🔴 reprovado |
| 2 | Uso inválido, endereço que redireciona para outro domínio, ou endereço que não respondeu (sem 🔴 reprovado) |

O código 2 para endereço sem resposta existe para um nome digitado errado não terminar com sucesso. O que decide é o
endereço, não os itens: a regra da spec (item não verificado não muda o código) continua valendo.

### 4.2 Arquivos

```
scripts/production-smoke/
  package.json            workspace, só com o script de teste
  cli.mjs                 argumentos, ajuda, impressão, código de saída
  http.mjs                createClient(): User-Agent, tempo limite, repetição, cache
  checks.mjs              as checagens; exporta runChecks(targets, client)
  report.mjs              tabela, contagem, o que não foi conferido
  __tests__/
    fakeProduct.mjs       servidor local e troca do globalThis.fetch
    checks.test.mjs       os quatro sinais de pronto e cada reprovação
    cli.test.mjs          uso, códigos de saída, sigilo da chave
    sources.test.mjs      constantes iguais às do código do produto
```

Um workspace, como em `feat/environment-doctor`, faz o teste rodar dentro de `pnpm turbo run ... test`, a linha que o CI já
executa (`.github/workflows/ci.yml:53`). O `ci.yml` não muda, e a frase "o CI roda exatamente essa linha" (`CLAUDE.md:59`,
`README.md:384`, `docs/SETUP.md:213`) segue verdadeira. O `kickoff:test`, fora do turbo, não roda no CI até hoje
(`specs/BACKLOG.md:128`). A linha única no lockfile, o `cache miss` por arquivo de fora e a ausência no build
da Vercel foram medidos naquela branch, no plano dela, e não aqui; o `/test` confere (§7).

```json
{
  "name": "production-smoke",
  "private": true,
  "type": "module",
  "scripts": { "test": "NODE_ENV=test node --test __tests__/*.test.mjs" }
}
```

`package.json` da raiz, depois de `lighthouse`:

```json
"production:smoke": "node scripts/production-smoke/cli.mjs",
```

`pnpm-workspace.yaml` ganha `- "scripts/production-smoke"`, e o `pnpm install` acrescenta só
`scripts/production-smoke: {}` ao lockfile. `turbo.json` precisa saber dos arquivos de fora do workspace que o
`sources.test.mjs` lê, senão o cache esconde a mudança:

```json
"production-smoke#test": {
  "env": [],
  "inputs": [
    "$TURBO_DEFAULT$",
    "$TURBO_ROOT$/packages/next-config/*.ts",
    "$TURBO_ROOT$/packages/internationalization/utils.ts",
    "$TURBO_ROOT$/packages/internationalization/translations/apps/web/pages/legal/index.ts"
  ]
}
```

### 4.3 Requisições (`http.mjs`)

**Identificação.** `User-Agent: production-smoke/1.0`, o nome do próprio comando. O comando não se passa por navegador, por
buscador nem por serviço de monitoramento da lista liberada. Também não se acrescenta esse nome às listas dos proxies: seria
um passe livre que qualquer um copiaria.

Na prática, com `ARCJET_KEY` ligada, espera-se que as páginas respondam 200, porque a detecção barra robôs conhecidos e esse
nome não é um deles (§2). Isso não enfraquece o item 2.12, que segue medido com `python-requests`. Se a Arcjet barrar mesmo
assim, os itens de página saem 🔒.

**Limites.** 15 s por requisição (`AbortSignal.timeout`), uma repetição só para falha de rede ou tempo esgotado, nunca para
resposta HTTP. `redirect: "manual"` sempre. Uma requisição por vez, menos o sitemap (lotes de 5). Respostas em cache por
método, URL e cabeçalhos, então a home serve a cinco checagens com uma chamada. São cerca de 45 chamadas no total.

```js
// Resposta: { status, headers, body, url } ou { error: "ENOTFOUND" | "TIMEOUT" | ... }
request(url, { method = "GET", headers = {}, readBody = () => true } = {})
```

`readBody(status)` decide se o corpo é lido. Quando devolve falso, `response.body?.cancel()`.

**Primeiro contato.** Antes das checagens: `{web}/pt-br`, `{app}/pt-br/sign-in` e `{api}/health`.

| Resposta | Efeito |
|----------|--------|
| Erro de rede, DNS ou TLS depois da repetição | Itens daquele endereço saem 🔒 com o código do erro, sem novas chamadas; saída 2 |
| 3xx para outra origem que não `vercel.com` | Para tudo: "`--web` redireciona para https://www.example.com. Rode de novo com esse endereço." Saída 2 |
| Qualquer outra | Segue |

**Como ler uma resposta de página.** Uma função só, usada por toda checagem de página:

| Resposta | Resultado | Valor impresso |
|----------|-----------|----------------|
| 200 | segue para a condição do item | |
| 403 com JSON `{"error": "<texto>"}` | 🔒 | `403 do bloqueio de robô do produto` |
| 401, 429, outro 403, ou 3xx para `vercel.com` | 🔒 | `403 de fora do produto (firewall ou proteção de deploy)` |
| Erro de rede | 🔒 | `sem resposta (TIMEOUT)` |
| Qualquer outra (404, 500, 3xx) | ❌ | `respondeu 500` |

O primeiro 403 é reconhecível porque os proxies respondem `NextResponse.json({ error: message })` com texto
(`apps/web/proxy.ts:122-124`, `apps/app/proxy.ts:158-160`), enquanto a API usa `error.code`. Nenhuma rota da landing nem do
sign-in responde 403 por outro motivo, então 403 em página nunca reprova. Página quebrada responde 404 ou 5xx.

### 4.4 Checagens (`checks.mjs`)

`{l}` percorre `pt-br`, `en` e `es`. Item com vários alvos vira uma linha: reprova se algum reprovar; senão, não verificado se
algum não foi verificado; senão, aprovado. O valor lista os alvos que decidiram.

| # | Item | Grav. | Requisição | Aprovado | Reprovado | Não verificado |
|---|------|-------|-----------|----------|-----------|----------------|
| 1 | 2.19 HTTP vai para HTTPS | 🔴 | `http://<host>/` de cada host distinto | 3xx com `Location` em `https:` | 2xx, 4xx ou 5xx por HTTP, ou 3xx para `http:` | endereço local; porta 80 sem resposta; 401/403/429 |
| 2 | 2.19 HSTS de um ano | 🔴 | respostas do primeiro contato | `max-age` ≥ 31536000 nos três | ausente ou menor | página bloqueada |
| 3 | 2.18 Cabeçalhos do painel | 🔴 | `{app}/pt-br/sign-in` | HSTS, `content-security-policy`, `nosniff`, `Referrer-Policy` e proteção contra frame | falta HSTS ou CSP: 🔴; falta outro: 🟡 | bloqueada |
| 4 | 2.18 Cabeçalhos da landing | 🟡 | `{web}/pt-br` | os mesmos; a CSP pode ser `-report-only` (`apps/web/proxy.ts:69`) | falta algum | bloqueada |
| 5 | 2.18 Cabeçalhos da API | 🟡 | `{api}/health` | os cinco | falta algum | bloqueada |
| 6 | 1.12 · 2.15 · 2.18 Sem `X-Powered-By` | 🟡 | respostas do primeiro contato | ausente nos três | presente; imprime o valor | bloqueada |
| 7 | 2.15 Source map fora do ar | 🟡 | `.map` dos 3 primeiros scripts da home e do sign-in | todos 404 | algum 200 | sem script no HTML; outro status |
| 8 | 1.19 CORS recusa origem desconhecida | 🔴 | `GET` e `OPTIONS {api}/health` com `Origin: https://evil.example` | GET 403 com `error.code`, e nenhum dos dois com `Access-Control-Allow-Origin` | cabeçalho presente em algum, ou GET 200 | 403 sem `error.code`; 401/429 |
| 9 | 2.4 Firestore fechado | 🔴 | §4.5 | §4.5 | §4.5 | §4.5 |
| 10 | 3.9 `robots.txt` libera a landing | 🔴 | `{web}/robots.txt` | 200, grupo `*` sem `Disallow: /`, linha `Sitemap:` no domínio certo | `Disallow: /` no grupo `*`: 🔴; resto: 🟡 | bloqueado |
| 11 | 3.9 Painel com `noindex` | 🟡 | `{app}/pt-br/sign-in` | `x-robots-tag` contém `noindex` | não contém | bloqueada |
| 12 | 3.9 API com `noindex` | 🟡 | `{api}/health` | idem | idem | idem |
| 13 | 3.7 URLs do sitemap | 🔴 | `{web}/sitemap.xml` e cada `<loc>` | todas na origem da landing e 200 sem redirecionar | localhost ou preview: 🔴; outro domínio, status diferente de 200, ou sitemap ausente/vazio: 🟡 | alguma bloqueada; `<sitemapindex>`; mais de 500 URLs |
| 14 | 3.6 Imagem social | 🔴 | `og:image` de `{web}/{l}` | URL absoluta em `https`, 200, `content-type` `image/*` | ausente, relativa, em `http`, em localhost, outro status ou tipo | página ou imagem bloqueada |
| 15 | 3.3 404 da landing | 🟡 | `{web}/pt-br/production-smoke-not-found` | 404 | outro status | bloqueada |
| 16 | 3.3 404 da API | 🟡 | `{api}/production-smoke-not-found` | 404, JSON com `error.code` | outro status ou corpo | bloqueada |
| 17 | 3.3 Endereço desconhecido no painel | 🟡 | `{app}/pt-br/account/production-smoke-not-found` | 3xx para `/pt-br/sign-in` na mesma origem, ou 404 | 200, 5xx, ou login em outra origem | bloqueada |
| 18 | 3.6 Nome do produto na landing | 🔴 | `{web}/{l}` | sem `next-boilerplate` | presente; diz os idiomas | bloqueada |
| 19 | 3.11 Nome do produto no painel | 🟡 | `{app}/{l}/sign-in` | idem | idem | bloqueada |
| 20 | 5.1 Política sem aviso de modelo | 🔴 | `{web}/{l}/legal/privacy` | 200 sem o aviso | aviso presente ou página ausente | bloqueada |
| 21 | 5.2 Termos sem aviso de modelo | 🟡 | `{web}/{l}/legal/terms` | idem | idem; o valor acrescenta "🔴 se o produto cobra" | bloqueada |

Detalhes que o desenvolvedor não deve ter de redescobrir:

- **Linha 3.** `frame-ancestors` só conta numa CSP que vale; a `Report-Only` não protege. `X-Frame-Options` basta. No
  `single`, a CSP reforçada em `/sign-in` prova que quem respondeu foi o painel: sem `APP_ZONE_URL`, a landing responde
  (`apps/web/proxy.ts:71-75`) e as linhas 3 e 11 reprovam, com razão.
- **Linha 7.** Os scripts saem de `src` e `href` que contêm `/_next/static/` e terminam em `.js`, com a query descartada (na
  Vercel pode haver `?dpl=`). No `single`, os do painel ficam em `/app-static/_next/static/`
  (`packages/next-config/app-layout.ts:35`). Só entram os da mesma origem.
- **Linha 8.** `apps/api/proxy.ts:178-195` responde 403 com `AUTH_FORBIDDEN_ORIGIN` no GET e 204 sem o cabeçalho no preflight.
- **Linhas 10, 13 e 14, URL pública.** Mesma origem de `--web`: serve. Origem de localhost, ou `*.vercel.app` diferente de
  `--web`: 🔴. Se o próprio `--web` é um `*.vercel.app`, um sitemap no domínio definitivo sai 🔒 ("aponta para outro domínio;
  rode contra a produção"), e a imagem também. O comando só pede URLs do sitemap que estejam na origem da landing. A imagem
  pode estar em outro domínio `https`, porque um fork pode usar CDN.
- **Linha 13.** O XML é lido por expressão regular em `<loc>`, com `&amp;` decodificado. As páginas já em cache não são
  pedidas de novo.
- **Linha 14.** A tag é procurada pelos atributos, em qualquer ordem, no HTML inteiro. Tamanho, peso e conteúdo seguem com uma
  pessoa. Com `--web` local, `http` é aceito.
- **Linha 17.** O caminho fica sob `/account` porque no `single` só os segmentos de `APP_ZONE_LOCALE_SEGMENTS` chegam ao
  painel (`app-layout.ts:42-57`). O mesmo caminho serve aos dois arranjos. O valor diz "307 para o login; a página 404 do
  painel exige sessão".
- **Linhas 18 a 21.** A busca roda no HTML sem `<script>` e `<style>`. O nome usa
  `/(?<![\w./@-])next-boilerplate(?![\w/-]|\.\w)/i`, que ignora URL, domínio e nome de arquivo. O aviso usa
  `/modelo do boilerplate|boilerplate template|plantilla del boilerplate/i`, as mesmas frases do `git grep` do item 5.1. As
  três são procuradas nos três idiomas. O texto chega ao HTML num `<p>` renderizado no servidor
  (`apps/web/app/[locale]/legal/components/legal-document.tsx:32-34`).

**Constantes copiadas.** Um `.mjs` não importa os `.ts` no Node 22.12 sem flag. `checks.mjs` repete locales, nome padrão e
frases, e o `sources.test.mjs` lê os arquivos `.ts` como texto e compara, do jeito que
`scripts/kickoff/__tests__/appLayout.test.mjs` já faz com `COMMON_HOME_SEGMENT`. O teste dos avisos exige que toda linha de
`legal/index.ts` com a palavra "boilerplate" case com alguma frase. No fork que já reescreveu os textos não sobra linha, e o
teste passa.

### 4.5 Firestore

```
GET https://firestore.googleapis.com/v1/projects/{id}/databases/(default)/documents/user?pageSize=1
x-goog-api-key: <chave>
```

- `user` é a coleção que o roteiro já usa e existe em todo produto. As regras do core negam `/{document=**}`
  (`firestore.rules`), então uma coleção basta para medi-las.
- A chave vai no cabeçalho, para não aparecer em URL.
- `readBody: (status) => status !== 200`. Com 200 o corpo é descartado sem leitura, e `pageSize=1` limita o que chega a
  trafegar. O corpo de erro serve só para classificar; a saída usa textos fixos do comando.

| Resposta | Resultado |
|----------|-----------|
| 200, vazia ou não | ❌ `200, leitura aberta a qualquer pessoa` |
| 403, `PERMISSION_DENIED`, mensagem "Missing or insufficient permissions." e sem `reason` em `error.details` | ✅ `403, negado pelas regras` |
| `reason` começando com `API_KEY_` | repete **sem chave** e aplica as duas linhas acima; aprovado, o valor diz `403, negado pelas regras (lido sem chave; a chave é restrita)` |
| Qualquer outra: `SERVICE_DISABLED`, 404 de banco inexistente, 429, 5xx, rede, mensagem desconhecida | 🔒 com status e `reason`, se ele casar com `/^[A-Z_]+$/` |

A segunda leitura não contorna a restrição: é a mesma leitura anônima que qualquer pessoa faria, e é ela que diz se o banco
está aberto quando a chave não serve. Regra diferente por coleção e banco com outro nome ficam fora do alcance; a saída avisa.

### 4.6 Saída (`report.mjs`)

Tabela Markdown com as colunas do `report-template.md`, em português, só no stdout. Erro de uso vai para o stderr.

```markdown
## Conferência do produto no ar

2026-12-24 12:00 · landing https://example.com · painel https://app.example.com · API https://api.example.com · split

| # | Item | Status | Gravidade | Evidência |
|---|------|--------|-----------|-----------|
| 1.19 | CORS recusa origem desconhecida | ✅ | 🔴 | GET 403 (AUTH_FORBIDDEN_ORIGIN), preflight sem permissão |
| 2.4 | Firestore fechado para leitura direta | 🔒 | 🔴 | faltou --firebase-project ou --firebase-key |
| 5.1 | Política de privacidade sem aviso de modelo | ❌ | 🔴 | aviso publicado em pt-br, en, es |

21 itens: 19 aprovados, 1 reprovado (1 🔴, 0 🟡), 1 não verificado.

Reprovado 🔴: 5.1.
Não verificado: 2.4. Abra no navegador ou confira pelo roteiro antes de aprovar a entrega.

Esta conferência olha de fora, sem login. Ela não cobre cadastro, pagamento, painel dos serviços, as outras coleções do
Firestore, o App Check, o PageSpeed, nem se o texto das políticas e a imagem social são os do produto. Tudo aprovado aqui não
quer dizer que a entrega está aprovada.
```

- Ordem pelo número do item. A gravidade sai em toda linha, como a spec pede: na reprovada é a do caso; nas outras, a que o
  item teria. Quem conta 🔴 abertos usa a linha "Reprovado 🔴".
- Valor vindo de fora passa por uma função: remove caracteres de controle, junta quebras de linha, escapa `|` e corta em 200
  caracteres. Sem isso, um cabeçalho malicioso poderia mexer no terminal ou quebrar a tabela do relatório.
- `Location` é impresso só como origem e caminho, sem query.

## 5. Documentação e comandos

O comando é descrito num lugar só, `docs/delivery/README.md`. Os roteiros apontam para lá e guardam o que continua manual. As
linhas de `curl` que o comando substitui saem, para não haver dois critérios.

| Arquivo | Mudança |
|---------|---------|
| `docs/delivery/README.md` | Seção nova "Conferência do produto no ar", entre "Como rodar" e "O relatório": os dois exemplos (`split` e `single`), o `--silent` e por quê, os códigos de saída, o que fazer com 🔒 (abrir no navegador ou seguir o roteiro) e "rode de novo depois de cada deploy de produção" |
| `01-security-review.md` 1.12 | Sai o `curl` de `x-powered-by`. Ficam manuais o JSON quebrado e o `/auth/me` |
| 1.19 | Saem as duas linhas da origem desconhecida. Ficam manuais a origem da landing aceita e a leitura de `CORS_ORIGIN` |
| `02-infra-hardening.md` 2.4 | O comando no lugar do `curl`, com a frase "um 403 sozinho não prova as regras: a restrição da chave (2.3) também responde 403". Continua manual comparar as rules do console com o arquivo e conferir o Storage |
| 2.15 | Saem `x-powered-by`, `.map` e `x-robots-tag`. Fica manual o `ls apps/*/public` |
| 2.18 | Sai o laço. Ficam o securityheaders.com e a conferência das origens de terceiros na CSP |
| 2.19 | Sai o `curl`. Ficam manuais o `http://` em env ou código e o preload |
| `03-product-quality.md` 3.3 | Saem os três `curl`. Corrigir: sem sessão, o painel responde 307 para o login; a 404 dele se vê logado. A abertura no navegador continua |
| 3.6 | O comando cobre existência, `https`, 200 e o nome do modelo na landing. Ficam manuais 1200 × 630, peso, conteúdo e validadores |
| 3.7 | Sai o laço. Ficam manuais `hreflang`, URL indevida e Search Console |
| 3.9 | Saem os três primeiros `curl`. Fica o da preview |
| 3.11 | Uma frase: o nome do modelo no título do painel é 🟡 e o comando confere no sign-in |
| `05-legal-policies.md` 5.1 e 5.2 | Sai o `curl` do status. Fica manual a leitura do texto (e o `git grep` do 5.1, que olha o repositório) |
| `report-template.md` | Seção "Conferência do produto no ar" depois do "Resumo": "cole a saída do comando" e a regra "item aprovado aqui só fecha o item do roteiro se a parte manual também passou" |
| `.claude/commands/deliver.md` | Passo 0, item 4: pedir também o id do projeto e a chave pública. Item novo depois do 5: rodar o comando uma vez com `pnpm --silent`, colar a saída na seção nova e usá-la nas partes 1, 2, 3 e 5. Sem URL pública, não rodar e deixar 🔒. Passo 1, item 1, Passo 2, item 1 (hoje cita `curl -I`), Passo 3 e Passo 5: usar a saída, sem refazer. Código 1 não interrompe o `/deliver` |
| `docs/FORKING.md:813` | Primeiro item da lista: o comando termina sem 🔴 e sem 🔒 no 2.4. Os itens "leitura direta do Firestore", "nenhum `next-boilerplate` à vista" e "política e termos reescritos" ficam, porque também pedem olho humano |
| `docs/SECURITY.md:91-101` | Trocar "Esperado 403" por "403 com a mensagem `Missing or insufficient permissions.`; 403 com `API_KEY_...` é a restrição da chave" e apontar para o comando |
| `CLAUDE.md` "Comandos essenciais", `README.md` "Verificar" e árvore de `scripts/` | Uma linha em cada |
| `docs/ARCHITECTURE.md:120` | `scripts/production-smoke` na lista de workspaces |

Conferidos e sem mudança: `AGENTS.md` (não lista comandos), `docs/SETUP.md` (a linha do CI é a mesma),
`cowork-infra-prompt.md` (só console), `PRE-PRODUCTION.md` itens 17 e 18 (passos de console e validadores),
`docs/templates/README.template.md`. A linha do `CHANGELOG.md` é do `/spec --close`.

## 6. Testes

Todos `node --test`, sem processo externo além de um servidor HTTP do próprio teste em `127.0.0.1`, porta 0.

`fakeProduct.mjs` sobe um servidor que imita landing, painel, API e Firestore, com as respostas corretas por padrão e trocas
por caso. O `globalThis.fetch` do teste manda tudo para ele com a URL original em `x-original-url`, e o real volta no `after`.
Assim `https://`, `http://` e `firestore.googleapis.com` são testados sem TLS e **sem opção de teste no código de produção**.
Requisição para um host que o teste não conhece falha o teste.

| Teste | O que prova |
|-------|-------------|
| Produto correto, `split` e `single` | Sinal 1: 21 ✅, código 0, nos dois arranjos |
| Bloqueio de robô 403 em landing e painel | Sinal 2: itens de página 🔒, nenhum ❌, código 0; robots e API seguem ✅ |
| Firestore 200 com um documento marcado | Sinal 3: ❌, código 1, e a marca não aparece em stdout nem stderr |
| Aviso na política, um idioma por vez | Sinal 4: ❌ no 5.1, idioma citado, código 1. Nos termos: 🟡, código 0 |
| Firestore: chave restrita e regras fechadas; restrita e regras abertas; `SERVICE_DISABLED`; mensagem desconhecida; 200 `{}` | ✅, ❌, 🔒, 🔒, ❌ |
| Uma reprovação por linha da §4.4 | Cada condição, inclusive a troca de gravidade das linhas 3, 10 e 13 |
| `single` sem `APP_ZONE_URL` (landing responde o sign-in) | Linhas 3 e 11 reprovam |
| 500 numa página legal | ❌, e não 🔒 |
| Nome em URL, domínio e `demo-next-boilerplate` | Não reprova |
| Rede: endereço mudo; apex que vai para `www`; 3xx para `vercel.com` | Código 2; código 2 com a mensagem; 🔒 |
| Uso: argumento faltando, `http://` público, caminho na URL, `--` inicial, `--help`, opção desconhecida, posicional | Códigos 2 e 0; o valor digitado não aparece |
| Sigilo | Com chave e falha em todos os itens, a chave não aparece na saída nem em URL recebida pelo servidor |
| Valor hostil (`\u001b[2J`, `\|`, quebra de linha) em `X-Powered-By` | Limpo e escapado |
| `sources.test.mjs` | Locales, nome padrão, avisos e o segmento `account` iguais aos do produto |

O `cli.mjs` exporta `main(argv)` e só executa quando é o arquivo de entrada (`process.argv[1] === import.meta.filename`, como
em `scripts/kickoff/server.mjs`). Um dos testes de uso roda por `spawnSync`, para provar o código de saída do processo.

Nenhum teste precisa de emulador. A resposta real do Google não sai dele: a mensagem do emulador é outra (§2).

## 7. O que o `/test` mede

Sem superfície visual: não abre navegador, sem tema, viewport nem print.

1. `pnpm turbo run lint typecheck test` com `production-smoke#test` na lista de tarefas. Editar `brand.ts` e desfazer deve dar
   `cache miss` e depois `hit`. `pnpm turbo run build --filter=web --dry=json` não pode incluir o workspace.
2. `pnpm install --frozen-lockfile` limpo.
3. O comando contra o build de produção local da landing e do painel (`pnpm --filter web build`, `pnpm --filter app build`,
   `next start`). O build da API exige as três `FIREBASE_ADMIN_*` (`apps/api/env.ts:15-17`); sem valor de mentira que passe,
   medir a API em `next dev` e dizer isso no relatório.
   - `split`: portas 3001, 3000 e 3002.
   - `single`: `NEXT_PUBLIC_APP_LAYOUT=single` nas três e `APP_ZONE_URL` na landing, com `--app` igual a `--web`.
   - Esperado no core sem marca: ❌ nos itens 5.1, 5.2, 3.6 (nome) e 3.11; 🔒 no 2.19 (HTTP) e no 2.4; o resto ✅; código 1.
     Com `NEXT_PUBLIC_APP_NAME` no build, os dois itens de nome passam.
   - Conferir à mão três valores da tabela com `curl`, em especial a extração dos scripts e o `.map`.
4. Uma página com o `User-Agent` do comando e `ARCJET_KEY` de verdade, se houver chave de desenvolvimento
   (`ARCJET_ENV=development`). Sem ela, H1 fica 🔒.
5. `pnpm run` com e sem `--silent` e uma chave falsa: com `--silent`, a chave não aparece.
6. H2 a H5 exigem um projeto Firebase real com chave restrita. Não usar o projeto de ninguém sem autorização: 🔒, com a
   pendência para a primeira entrega.

## 8. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Produto correto sai todo aprovado nos dois arranjos**
  Com respostas corretas e sem bloqueio de robô, os 21 itens saem ✅ e o código é 0. Vale com três hosts e com `--app` igual a
  `--web`; no segundo caso o cabeçalho diz `single` e o 404 do painel usa um caminho da zona dele.

- [ ] **Bloqueio de robô não reprova**
  Com 403 e corpo `{"error":"..."}` nas páginas, os itens que dependem delas saem 🔒, com o motivo, e nenhum sai ❌. `robots.txt`
  e a API seguem avaliados. Um 500 na mesma página reprova.

- [ ] **Leitura aberta do Firestore é apontada sem mostrar dado**
  Resposta 200, inclusive `{}`, reprova o 2.4 com 🔴 e código 1. O corpo não é lido, impresso nem gravado.

- [ ] **403 por restrição de chave não aprova sozinho**
  Com `API_KEY_HTTP_REFERRER_BLOCKED` ou `API_KEY_SERVICE_BLOCKED`, o comando lê de novo sem chave. Só aprova com a recusa das
  regras. Outro motivo ou mensagem desconhecida sai 🔒.

- [ ] **Sem projeto ou sem chave, o Firestore não é verificado**
  Faltando um dos dois argumentos, nenhuma chamada ao Google é feita e o item sai 🔒. O código não muda por isso.

- [ ] **Aviso de modelo nas páginas legais**
  Na política, em qualquer idioma, ❌ 🔴 e código 1. Nos termos, ❌ 🟡, código 0 e a nota de que sobe a 🔴 quando o produto cobra.
  Página legal fora do ar também reprova.

- [ ] **Nome do modelo**
  `next-boilerplate` no HTML da home reprova o 3.6 com 🔴, e no sign-in reprova o 3.11 com 🟡. O nome dentro de URL, domínio ou
  outra palavra não conta.

- [ ] **Cabeçalhos por app**
  A landing passa com CSP `Report-Only`; o painel, não. Falta de HSTS ou CSP no painel é 🔴; falta dos outros é 🟡.

- [ ] **HTTPS**
  3xx para `https:` aprova. 200 por HTTP reprova com 🔴. Endereço local sai 🔒.

- [ ] **CORS**
  `Origin` desconhecida com `Access-Control-Allow-Origin` no GET ou no preflight reprova com 🔴, seja `*` ou a origem refletida.

- [ ] **Robots, noindex, sitemap e imagem**
  `Disallow: /` no grupo `*` é 🔴; num grupo de robô específico, não reprova. URL de localhost ou de preview no sitemap é 🔴; URL
  que responde 404 ou redireciona é 🟡. Imagem social inacessível é 🔴.

- [ ] **Visitante sem sessão no painel**
  307 para `/pt-br/sign-in` na mesma origem aprova o item e o valor explica que a 404 exige sessão. 200 ou 500 reprova.

- [ ] **A chave não aparece**
  Nem na saída, nem em URL, nem em mensagem de uso, inclusive quando a pessoa digita a opção errada. A documentação manda usar
  `pnpm --silent`.

- [ ] **Uso inválido**
  Argumento faltando, `http://` em endereço público, caminho na URL ou opção desconhecida: mensagem curta no stderr, código 2 e
  nenhuma requisição. `--help` sai com 0.

- [ ] **Endereço que não responde**
  Os itens dele saem 🔒 com o código do erro, os outros endereços são conferidos, e o código é 2, ou 1 se houver 🔴 reprovado.
  Endereço que redireciona para outro domínio para antes da tabela e diz qual usar.

- [ ] **Saída colável**
  A tabela renderiza em Markdown com número, status, gravidade e valor em toda linha, contagem final e o texto do que não foi
  conferido. Cabeçalho com `|` ou caractere de controle não quebra nada.

- [ ] **Só leitura**
  O comando faz apenas GET e um OPTIONS, e não grava arquivo.

- [ ] **Testes no CI**
  `pnpm turbo run test` executa os testes do comando, e mudar o aviso, o nome padrão ou os idiomas sem atualizar o comando
  quebra o teste. Reescrever as páginas legais num fork não quebra.

- [ ] **Entrega aponta para o comando**
  Os 12 itens da spec citam o comando e dizem o que continua manual. O `/deliver` roda uma vez, cola a saída e não refaz os
  `curl`. O modelo do relatório tem o lugar da saída.

## 9. Decisões

Regras: `policy`, `spec`, `repo_pattern`, `least_impact`. "P" marca decisão de produto, escopo ou nome visível.

| # | Decisão | Regra | P | Alternativa descartada |
|---|---------|-------|---|------------------------|
| D1 | Comando `production:smoke`, pasta `scripts/production-smoke` | `repo_pattern` (`env:doctor` em `scripts/env-doctor`) | sim | `production-check`, que se confunde com o `.env.production-check` do `env:doctor`; `pnpm check:...`, porque `check` é o lint |
| D2 | `--app` obrigatório; mesma origem da landing é `single` | `least_impact` | sim | flag `--layout` ou `--app` opcional, que esconde esquecimento |
| D3 | `User-Agent` próprio, sem liberar nos proxies nem imitar navegador | `spec` | não | imitar monitor ou navegador |
| D4 | Segunda leitura do Firestore sem chave quando ela é restrita | `spec` (sinal 1 num produto que seguiu o 2.3) | não | parar em 🔒, que seria permanente em produto bem configurado |
| D5 | Código 2 para endereço mudo ou redirecionado | `least_impact` | sim | sair com 0 sem ter conferido nada |
| D6 | Nome na landing em 3.6 🔴; no painel em 3.11 🟡 | `spec` (gravidade do roteiro) | sim | um item só, sem número no roteiro |
| D7 | Workspace próprio, para o teste entrar na linha do CI | `repo_pattern` (`feat/environment-doctor`) | não | passo novo no `ci.yml`, que desmente a frase "exatamente essa linha" |
| D8 | Origem da landing aceita pelo CORS continua manual | `spec` (o corte fala só da recusa) | sim | uma requisição a mais |
| D9 | `kickoff:test` continua fora do CI | `policy` (mudança mínima) | não | aproveitar a tarefa 26 do backlog |
| D10 | Saída em português, tabela do `report-template.md`, sem opção de arquivo ou JSON | `repo_pattern` | não | JSON, sem consumidor hoje |
| D11 | As linhas de `curl` substituídas saem dos roteiros | `spec` ("passam a apontar") | não | manter as duas formas |

## 10. Riscos

- **H1 falhar** deixa landing e painel quase todos 🔒. O sintoma aparece na primeira entrega com `ARCJET_KEY`. A saída seria
  discutir uma identificação assinada, em outra tarefa.
- **Falso ✅ por mudança do texto do Google**: não acontece; mensagem desconhecida sai 🔒.
- **App Check obrigatório** pode responder como as regras (H6). A saída diz que ele não é conferido.
- **Fork que mudou o aviso sem trocar o texto** passa. A spec aceita, e a leitura manual do 5.1 continua.
- **Conflito com `feat/environment-doctor`** em `package.json`, `pnpm-workspace.yaml`, `turbo.json`, lockfile, `README.md`,
  `CLAUDE.md`, `docs/ARCHITECTURE.md` e `FORKING.md`: linhas vizinhas, ficam as duas. Os formatos de saída diferem porque um
  lista problemas e o outro preenche um relatório; o tom e os códigos 0, 1 e 2 são os mesmos.
- **Reversão**: desfazer os commits. Nada é gravado em lugar nenhum.

## 11. Ordem de commits

1. `feat(production-smoke): check a published product from the outside` (workspace, `http.mjs`, `checks.mjs`, `report.mjs`,
   testes, lockfile, `turbo.json`)
2. `feat(production-smoke): add the production:smoke command` (`cli.mjs`, teste, `package.json` da raiz)
3. `docs(delivery): point the checklists to production:smoke` (roteiros, `README.md` e `report-template.md` da entrega)
4. `docs: document production:smoke` (`FORKING.md`, `SECURITY.md`, `ARCHITECTURE.md`, `README.md`, `CLAUDE.md`)
5. `chore(claude): run production:smoke in the deliver command`
6. `docs(features): production-smoke-check`

Env nova: nenhuma. Para o fork, nada a configurar.

## 12. Perguntas em aberto

Nenhuma bloqueia. D1, D2, D5, D6 e D8 são de produto ou de nome visível e já seguem com a recomendação aplicada.

## 13. Referências não lidas

- Documentação da Arcjet sobre identificação de robôs (`docs.arcjet.com/bot-protection/identifying-bots`) e a do Google sobre
  chaves de API e Firestore REST: sem permissão de leitura nesta sessão. Ver H1 a H6.

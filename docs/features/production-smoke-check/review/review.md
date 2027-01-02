# Revisão: conferência do produto no ar por comando

Diff revisado: `origin/main...HEAD` (`766163d1..c49863a8`, 9 commits), em 2026-12-24. **A tarefa segue para o `/test`.**
Um achado reprovaria o CI e foi corrigido. Nenhum achado pede reimplementação.

## Branch

`feat/production-smoke-check`, nomeada pelo board e reutilizada. Base `origin/main`, já incorporada. O nome passa no
regex do `/review` (`branch OK: feat/production-smoke-check`). Todos os commits já estão no remoto, então as correções
entram em commits novos.

## Achados

As linhas são as do código depois das correções.

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🔴 | `scripts/production-smoke/__tests__/cli.test.mjs:20` | A chave falsa `KEY` dispara a regra `generic-api-key` do gitleaks. Com o comando do job `secrets`, `gitleaks git --log-opts="origin/main..HEAD"` terminava com `leaks found: 1`, e a PR nasceria vermelha. Trocar o valor não adianta: o commit `492fd700` já subiu e continua no intervalo lido | corrigido: valor exato liberado no `.gitleaks.toml`; o mesmo comando agora termina com `no leaks found` |
| 🟡 | `scripts/production-smoke/checks.mjs:82`, `:310`, `:571` | Falso aprovado no 1.19 (item 🔴). Um firewall que responda 403 com `{"error":{"code":"403"}}` passava como recusa de CORS da API: `GET 403 (403), preflight sem permissão`. O 404 da API tinha a mesma brecha | corrigido: só vale `error.code` no formato da API (`AUTH_FORBIDDEN_ORIGIN`); teste novo |
| 🟡 | `scripts/production-smoke/checks.mjs:398` | Falso reprovado 🔴. Numa preview de um produto sem domínio próprio, o sitemap aponta para `<produto>.vercel.app`, que é a produção, e o comando dizia "aponta para a preview" | corrigido: com `--web` em `vercel.app`, outro domínio público sai 🔒 com "rode contra a produção"; teste novo |
| 🟡 | `docs/delivery/03-product-quality.md` (3.6) | O roteiro perdeu o único comando que mostrava a URL do `og:image`, o título e a descrição do card. A parte manual do item ainda precisa dos três, e o relatório do comando não imprime a URL | corrigido: a linha voltou |
| 🟡 | `scripts/production-smoke/report.mjs:49` | Regra do Firestore que libera qualquer conta logada (`request.auth != null`) sai ✅ no 2.4, porque o comando lê sem login. O 2.4 mantém a comparação das rules com o arquivo, mas a saída não avisava | corrigido: a nota final cita o que uma conta logada consegue ler |
| 🟢 | `scripts/production-smoke/cli.mjs:126` | Chamado por um caminho com symlink (`node /link/.../cli.mjs`), o comando não fazia nada e terminava com 0. Pelo `pnpm run` não acontece | corrigido; teste novo |
| 🟢 | `scripts/production-smoke/report.mjs:5` | Valor vindo de fora (`X-Powered-By`, `Content-Type` da imagem num CDN) levava link, imagem ou HTML para o relatório em Markdown | corrigido: `<`, `[` e crase são escapados junto com `\|` e `\` |
| 🟢 | `scripts/production-smoke/checks.mjs:126` | Com três scripts por página, a evidência do 2.15 repetia o rótulo ("landing, landing, landing") | corrigido |
| 🟢 | `.claude/commands/deliver.md` (Passo 2) | Citava só o `curl` do 2.12, e o roteiro 2 mantém outros (2.3, 2.9 e 2.16) | corrigido |
| 🟢 | `docs/SETUP.md` | Dizia que não existe `.gitleaks.toml`; o arquivo está em `main` desde `ce3f847d` | corrigido junto com o achado 🔴 |

## Corte de MVP

Os nove itens da spec estão no código, sem divergência de escopo. O que foi conferido contra os apps, por leitura:

- **Bloqueio de robô:** os dois proxies respondem 403 com `{ error: <texto> }`, e `blockReason` separa isso do
  `error.code` da API. `robots.txt` e `sitemap.xml` ficam fora do proxy da landing.
- **Firestore:** só aprova com 403, `PERMISSION_DENIED`, a mensagem das regras e nenhum `reason`. `API_KEY_*` leva à
  segunda leitura, sem chave. Qualquer outra recusa sai 🔒. O corpo de um 200 nunca é lido.
- **Cabeçalhos:** o `nosecone` instalado usa `max-age` de 365 dias, exatamente o mínimo cobrado, e
  `applySecurityHeaders` cobre os três apps, inclusive nas recusas.
- **Painel sem sessão:** o Next 16.4.6 reescreve o `Location` do proxy como caminho relativo quando a origem é a mesma.
  Assim, no `single`, o login resolve para o domínio da landing.
- **CORS:** a origem desconhecida recebe 403 com `AUTH_FORBIDDEN_ORIGIN` no GET e 204 sem `Access-Control-Allow-Origin`
  no preflight.
- **Aviso de modelo:** as seis linhas de `legal/index.ts` casam com a expressão, e o texto sai num `<p>` do servidor.
- **Código de saída:** 1 com 🔴 reprovado; 2 com endereço mudo, redirecionado ou uso inválido; 0 no resto.

## Segurança

A `security-audit` rodou em modo de orientação, só nas fronteiras do diff.

- A chave vai apenas no cabeçalho para `firestore.googleapis.com`, sem seguir redirecionamento, e não entra em URL, erro
  nem saída.
- O sitemap só gera requisição para a origem da landing. O `og:image` pode levar a outro host `https`, com um GET sem
  corpo impresso; quem controla essa URL já controla o produto.
- `--firebase-project` não aceita `/`, então não muda o caminho pedido ao Google.

## Raio de impacto

- Nada em `apps/*` ou `packages/*` mudou, e nenhum deles depende do workspace novo.
- `production-smoke#test` entra na linha do CI. A tarefa não herda `dependsOn: ["^test"]`, o que é correto: o workspace
  não tem dependência.
- O `vitest.config.ts` da raiz só lista `apps/*` e `packages/*`, então `pnpm coverage` não tenta rodar os testes de
  `node:test`.
- O `.gitleaks.toml` libera um valor exato, e não um arquivo ou uma pasta.

## Verificar no `/test`

1. **Maior risco: os 21 itens contra os apps reais.** Tudo foi medido num servidor falso. Repro: build de produção local
   de landing e painel, em `split` e em `single`, e o comando contra eles. Esperado sem marca: ❌ em 5.1, 5.2, 3.6 (nome) e
   3.11; 🔒 no HTTP do 2.19 e no 2.4; o resto ✅; código 1.
2. **Extração dos scripts e `.map` no HTML do Next.** Repro: comparar a linha 2.15 com `curl` na home e no sign-in; no
   `single`, conferir que os scripts do painel vêm de `/app-static/`.
3. **`og:image` real encontrado nos três idiomas.** Repro: a linha recolocada no 3.6 do roteiro contra a landing local.
4. **Login na mesma origem no `single`.** Repro: `curl -si $WEB/pt-br/account/x | grep -i location`.
5. **`--silent` esconde a chave.** Repro: `pnpm --silent run production:smoke ... --firebase-key FAKEKEY123 | grep FAKEKEY`
   vazio.
6. **Arcjet com `ARCJET_KEY` real libera `production-smoke/1.0`** (H1). Sem chave de desenvolvimento, fica 🔒.
7. **Respostas do Firestore de produção** (H2 a H6). Pedem um projeto Firebase real e autorizado; sem ele, 🔒.
8. **Cache do turbo.** O handoff mediu `miss` e `hit`; basta conferir `production-smoke#test` na lista de tarefas.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| Tempo limite de 15 s e repetição única | aberta. `createClient({ timeoutMs })` permite testar sem espera longa |
| Lotes de 5, limite de 500 URLs e `<sitemapindex>` | aberta |
| 401, 429 e porta 80 sem resposta no item de HTTPS | aberta |
| Firewall na frente da API, produção em `vercel.app`, symlink e Markdown hostil | fechada aqui |

## Decisões

| Decisão | Regra | Produto? |
|---------|-------|----------|
| Liberar o valor exato no `.gitleaks.toml` em vez de reescrever o commit ou trocar o fixture | `repo_pattern` | não |
| Com `--web` em `vercel.app`, qualquer outro domínio público sai 🔒 | `spec` (o que não dá para afirmar não reprova) | não |
| Não conferir `noindex` na landing. O corte pede `robots.txt` liberando a landing e `noindex` só no painel e na API | `spec` | sim |

Sugestão fora do corte: um `noindex` deixado por engano na landing também tira o site da busca, e hoje nem o comando nem
o roteiro 3.9 olham isso. Seria uma checagem pequena sobre a resposta da home, 🔒 em `vercel.app`, porque a Vercel marca
as previews com `noindex`.

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm check` | 1525 arquivos, sem erro |
| `pnpm turbo run lint typecheck` | 16 de 16 tarefas |
| `pnpm --filter production-smoke test` | 62 de 62. Rodou porque os `.mjs` foram editados |
| `gitleaks git --redact --log-opts="origin/main..HEAD"` | sem achado (antes: 1) |
| Paridade de i18n | não se aplica |

A suíte dos outros workspaces não rodou nesta etapa.

## Plano de commits

1. `fix(production-smoke): leave ambiguous answers unverified and escape evidence`: `checks.mjs`, `report.mjs`,
   `__tests__/checks.test.mjs`
2. `fix(production-smoke): run from a symlinked checkout`: `cli.mjs`, `__tests__/cli.test.mjs`
3. `ci: allow the fake browser key in the secret scan`: `.gitleaks.toml`, `docs/SETUP.md`
4. `docs(delivery): restore the social card command`: `docs/delivery/03-product-quality.md`
5. `chore(claude): mention the remaining curl checks in the deliver command`: `.claude/commands/deliver.md`
6. `docs(features): production-smoke-check`: `review/review.md`, `STATE.md`

Commits realizados, todos enviados para `origin/feat/production-smoke-check`:

- `82978dcd` fix(production-smoke): leave ambiguous answers unverified and escape evidence
- `8919f745` fix(production-smoke): run from a symlinked checkout
- `4f6f7b9a` ci: allow the fake browser key in the secret scan
- `6896c0c1` docs(delivery): restore the social card command
- `daadd186` chore(claude): mention the remaining curl checks in the deliver command
- docs(features): production-smoke-check (este arquivo e o `STATE.md`)

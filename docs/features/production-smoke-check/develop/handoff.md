# Handoff: conferência do produto no ar por comando

Implementa `pnpm --silent run production:smoke --web <url> --app <url> --api <url>
[--firebase-project <id> --firebase-key <chave>]`. Nada em `apps/*` ou `packages/*` mudou. Sem SDK, rota,
`error.code`, i18n, tela ou env nova, então as skills de design e o `hallmark` não se aplicam.

## Blueprint e arquivos

| Blueprint | Arquivos |
|-----------|----------|
| §4.1 linha de comando | `scripts/production-smoke/cli.mjs`, `production:smoke` no `package.json` |
| §4.2 workspace e turbo | `scripts/production-smoke/package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json` (`production-smoke#test`) |
| §4.3 requisições | `scripts/production-smoke/http.mjs` |
| §4.4 e §4.5 checagens | `scripts/production-smoke/checks.mjs` |
| §4.6 saída | `scripts/production-smoke/report.mjs` |
| §5 documentação | `docs/delivery/` (`README.md`, `01`, `02`, `03`, `05`, `report-template.md`), `.claude/commands/deliver.md`, `docs/FORKING.md`, `docs/SECURITY.md`, `docs/ARCHITECTURE.md`, `README.md`, `CLAUDE.md` |
| §6 testes | `scripts/production-smoke/__tests__/` (`checks`, `cli`, `sources`, `fakeProduct`) |

## Desvios do plano

- A parada por redirecionamento compara `host` com porta, e não a origem. Um `https` que manda para `http` no
  mesmo host segue para a tabela em vez de sugerir um endereço que o comando recusaria.
- `--firebase-project ""` ou `--firebase-key ""` contam como ausentes (política: string vazia é ausência).
- `Location` ou `src` malformado vindo do servidor não derruba o comando. Tem um teste para isso.
- A linha final "Não verificado" e a "Reprovado 🔴" não repetem número de item (há três linhas 2.18).
- Três arquivos de teste têm `biome-ignore-all` com o motivo, como as suítes da `apps/api` já fazem.

## Atalhos deliberados

- HTML e XML são lidos por expressão regular, e atributos só com aspas duplas (o que o React emite). Se um
  fork servir a landing por outra ferramenta, trocar por um parser.
- `robots.txt`: `Disallow: /` no grupo `*` reprova mesmo que o grupo tenha também `Allow: /`. O core não
  gera essa combinação; rever se um fork precisar dela.
- Firestore: só a coleção `user` e o banco `(default)`. A saída avisa que as outras não são conferidas.
- Sitemap: não percorre `<sitemapindex>` nem mais de 500 URLs; os dois casos saem 🔒.
- Locales, nome padrão, frases do aviso e o segmento `account` são cópias. `sources.test.mjs` quebra quando o
  original muda.

## Validação

| Gate | Comando | Resultado |
|------|---------|-----------|
| Testes do comando | `pnpm --filter production-smoke test` | 59 testes, 59 passam |
| Lint | `pnpm check` | 1525 arquivos, sem erro |
| Lint, typecheck e testes | `pnpm turbo run lint typecheck test` | 31 de 31 tarefas |
| Lockfile | `pnpm install --frozen-lockfile` | termina sem erro |
| Cache do turbo | comentário em `brand.ts`, `turbo run test --filter=production-smoke`, desfazer, rodar de novo | `cache miss`, depois `cache hit` |
| Build da web | `turbo run build --filter=web --dry=json` | 20 tarefas, nenhuma de `production-smoke` |

`typecheck` próprio não existe: o workspace é `.mjs`.

Smoke local, feito uma vez:

- Contra três portas locais sem servidor: tabela com 21 linhas, 21 🔒 (`ECONNREFUSED`), código de saída 2.
- `--bogus`: mensagem de uso, código 2.
- `pnpm production:smoke --firebase-key FAKEKEY123 --help`, sem `--silent`: o pnpm imprime a linha com a
  chave falsa. É o comportamento que a documentação manda evitar.

## A verificar no `/test`

Tudo o que os testes afirmam foi medido contra o servidor falso de `fakeProduct.mjs`. Nada rodou contra os
apps do repositório.

- Comando contra o build de produção local de landing e painel, em `split` e `single` (plano §7, item 3).
  Esperado no core sem marca: ❌ em 5.1, 5.2, 3.6 (nome) e 3.11; 🔒 em 2.19 (HTTP) e 2.4; o resto ✅; código 1.
- A extração de scripts e o `.map` no HTML real do Next, incluindo `/app-static/` no `single`. Conferir com
  `curl`.
- Que o `health` da API e o sign-in respondem os cinco cabeçalhos, e que o `og:image` real é encontrado.
- Que o painel manda o 307 do endereço desconhecido para `/pt-br/sign-in` na origem pública, também atrás do
  rewrite do `single`.
- H1: Arcjet com `ARCJET_KEY` real libera `User-Agent: production-smoke/1.0`.
- H2 a H6: respostas do Firestore de produção (mensagem das rules, `reason` de chave restrita, leitura sem
  chave, cabeçalho `x-goog-api-key`, App Check). Pedem um projeto Firebase real e autorizado; sem ele ficam 🔒.
- `--silent` com chave falsa: a chave não aparece.

## Lacunas de teste conhecidas

- Tempo limite de 15 s e a repetição única em falha de rede não têm teste.
- Os lotes de 5 do sitemap, o limite de 500 e o `<sitemapindex>` não têm teste.
- 401, 429 e porta 80 sem resposta no item de HTTPS não têm caso próprio.

## Decisões em aberto e bloqueios

Nenhum bloqueio.

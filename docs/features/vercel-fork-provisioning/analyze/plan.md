# Plano: projetos e variáveis da Vercel por comando

Spec: [`specs/features/vercel-fork-provisioning.md`](../../../../specs/features/vercel-fork-provisioning.md) ·
Branch: `feat/vercel-fork-provisioning` · Base conferida: `766163d1` · Data: 2026-12-24

## 1. Objetivo e escopo

Um comando de raiz lê um arquivo local de produção, mostra o que cada projeto da Vercel receberia e, com `--apply`,
cria os projetos que faltam e envia as variáveis. Ele substitui o trabalho manual de `docs/FORKING.md:465-493`.

O corte de MVP e o "Fora do corte" são os da spec. Ficam fora: Preview, deploy, domínio e DNS, apagar variável ou
projeto, comparar valores com os da Vercel, outros provedores, criar Firebase ou chaves.

| Seção do guia | Situação |
|---------------|----------|
| Dados (Firestore), contrato `@repo/sdk`, rotas da API, telas, i18n, impersonação | N/A: tarefa de DX, só script de raiz e documentação |
| Variável de ambiente nova nos apps | N/A. `VERCEL_TOKEN` existe só no terminal de quem roda |
| Dependência nova | Nenhuma. `fetch`, `node:util` e `node:crypto` bastam no Node 22.12 (`.nvmrc`) |

## 2. O que muda em relação ao que a spec supunha

1. **A `environment-doctor` já foi implementada.** Está na branch `feat/environment-doctor` (PR #115, rascunho, fora da
   `main`), com a tabela de variáveis em `scripts/env-doctor/rules.mjs`: 283 linhas, nenhum import. Pela regra da spec
   ("quem vier primeiro cria, e a outra reaproveita"), este plano usa aquele arquivo. Ver a seção 5.
2. **O corpo de criação de projeto não aceita `nodeVersion`**, e projeto novo nasce em Node 26. O guia pede 22
   (`docs/FORKING.md:477`), então a criação precisa de uma segunda chamada. Ver a seção 3.
3. **A Vercel separa variáveis em Config e Secret.** `sensitive` equivale a Secret, e um Secret não volta a ser Config
   sem apagar e recriar. Marcar tudo como sensível seria difícil de desfazer.
4. **Os testes do kickoff não rodam no CI.** `kickoff:test` só existe no `package.json` da raiz, e o item 26 de
   `specs/BACKLOG.md` registra isso. Copiar o precedente deixaria este comando sem teste no CI. O precedente certo para
   os testes é o do `env-doctor`: um workspace próprio, que o `turbo run test` alcança.

## 3. CLI ou API da Vercel

**Decisão: API REST, com o `fetch` do Node.** (técnica, `least_impact`)

O CLI criaria a dependência `vercel` ou um download por `npx`, e nenhum `package.json` do repositório a tem. Ele também não
cria os projetos sem interação: `vercel link add --yes` seleciona os existentes e pula a criação. O `vercel env set
--file` (CLI 69) grava em lote, mas lê um par por linha e não sabe qual app usa cada nome. O mapa continuaria nosso.

### 3.1 Endpoints fixados

Servidor `https://api.vercel.com`. Tudo conferido em 2026-12-24 nas páginas citadas e em
<https://vercel.com/openapi.json>.

| Uso | Chamada | Fonte |
|-----|---------|-------|
| Projeto existe? | `GET /v9/projects/{name}` → 200 ou 404 | openapi.json, `getProject` |
| Criar projeto | `POST /v11/projects` → 200 | <https://vercel.com/docs/rest-api/projects/create-a-new-project> |
| Fixar Node 22 no projeto criado | `PATCH /v9/projects/{id}` → 200 | openapi.json, `updateProject` |
| Gravar variáveis | `POST /v10/projects/{id}/env?upsert=true` → 201 | <https://vercel.com/docs/rest-api/projects/create-one-or-more-environment-variables> |
| Domínio do projeto `app` | `GET /v9/projects/{id}/domains` → 200 | openapi.json, `getProjectDomains` |

Cabeçalhos: `Authorization: Bearer <VERCEL_TOKEN>` e `Content-Type: application/json`. Com `--team`, toda chamada leva
`?slug=<time>`, parâmetro documentado nos cinco endpoints. Sem ele, um token de conta inteira usa o time padrão da conta
(<https://vercel.com/docs/rest-api>).

Corpo da criação:

```json
{
  "name": "loja-api",
  "framework": "nextjs",
  "rootDirectory": "apps/api",
  "gitRepository": { "type": "github", "repo": "dono/repositorio" }
}
```

Não use o campo `environmentVariables` da criação. Com ele, projeto novo e projeto existente seguiriam caminhos
diferentes, e uma falha de criação poderia trazer valores na mensagem.

Corpo do `PATCH`, com a versão maior lida do `.nvmrc`: `{ "nodeVersion": "22.x" }`. `autoExposeSystemEnvs` não precisa ser
enviado, porque o OpenAPI diz "A new project starts with `true`". É ele que faz a Vercel definir
`VERCEL_PROJECT_PRODUCTION_URL`.

Corpo das variáveis, um array por projeto, só com `target: ["production"]`:

```json
[
  { "key": "RESEND_TOKEN", "value": "...", "type": "sensitive", "target": ["production"] },
  { "key": "CORS_ORIGIN", "value": "...", "type": "encrypted", "target": ["production"] }
]
```

`type: "encrypted"` é o Config, legível depois de salvo. O exemplo da página de Config e Secret inclui um campo
`visibility`, que o esquema do corpo no OpenAPI não declara. Envie só `type`, que os dois documentos trazem.

### 3.2 Resposta e erros

O `201` pode trazer falha parcial. `failed` é obrigatório na resposta, e cada item é
`{ "error": { "code", "message", "key"?, "envVarKey"?, "value"?, ... } }`. Só `code` e `message` são garantidos.
`error.value` pode conter o segredo, e `message` é texto livre.

Erro geral: `{ "error": { "code", "message" } }` (<https://vercel.com/docs/rest-api/errors>).

| Resposta | O que fazer |
|----------|-------------|
| `GET` do projeto 404 | Projeto a criar |
| `GET` 401 ou 403 | Parar antes de escrever: token inválido, expirado ou sem acesso ao time. Sugerir `--team` |
| `POST /projects` 400, 403 ou 404 | Parar. Mostrar o `code` e a `message` (com o token removido) e a instrução do GitHub da seção 3.3 |
| `POST /projects` 409 ("A project with the provided name already exists") | Parar. O `GET` deu 404, então o projeto surgiu no intervalo ou o token não o enxerga. Pedir para rodar de novo ou conferir o time |
| `POST /projects` 402 | Parar. Pendência de pagamento na conta |
| `POST .../env` 201 com `failed` | Listar nome e `code`, seguir para o próximo projeto, sair com 1 |
| `POST .../env` fora de 2xx (inclui 403 "already exists") | Listar todas as variáveis daquele projeto como não enviadas, seguir, sair com 1 |
| 429 em qualquer chamada | Esperar o `Retry-After` (segundos, no máximo 60) e tentar mais uma vez. Outro 429 vira falha |
| 5xx, rede ou tempo esgotado (30 s) | Falha, sem nova tentativa. Rodar o comando de novo é seguro |

O limite documentado de criação de variável é 120 por 60 s por conta (<https://vercel.com/docs/limits>). O comando faz uma
chamada por projeto. Mesmo que a Vercel conte por item, o máximo é 100 itens (38 na `api`, 31 na `app`, 31 na `web`).

### 3.3 Ligação ao GitHub

A Vercel enxerga o repositório pelo aplicativo dela no GitHub
(<https://vercel.com/docs/git/vercel-for-github>). Em organização, ele precisa estar instalado na organização. Com "Only
select repositories", o repositório precisa estar na lista. Em repositório de conta pessoal, só o dono consegue ligar.
Toda falha 4xx da criação termina com esta mensagem:

```
Se o motivo for o repositório: instale o aplicativo da Vercel no GitHub e libere <dono/repo> em
GitHub > Settings > Applications > Vercel > Configure. Depois rode o comando de novo.
```

### 3.4 O que a documentação não confirma

| Ponto | O que o comando faz | Quem confirma |
|-------|---------------------|---------------|
| O `error.code` de repositório sem acesso | Mostra a instrução da seção 3.3 em qualquer 4xx da criação | Conta real |
| Se `<projeto>.vercel.app` já existe logo depois de criar o projeto. A página de domínios fala em atribuição ao criar um deploy | Lê os domínios. Se não houver `.vercel.app`, manda fazer o primeiro deploy da `app` e rodar `--only=app` de novo | Conta real |
| Se criar o projeto pela API dispara um deploy. A documentação só fala em push | Não afirma nada na saída e recomenda conferir os deploys | Conta real |
| O efeito do `upsert` numa variável que já vale para Production e Preview juntas | Envia com alvo só em Production e lista a falha, se houver. O guia recomenda conferir a Preview de projeto que já existia | Conta real |
| Se o `upsert` troca Config por Secret. O CLI faz isso com `--type secret` | Envia `sensitive`. A recusa aparece em `failed` | Conta real |
| Se o limite de 120 por minuto conta por chamada ou por item | Fica abaixo dele nos dois casos | Não precisa |
| Se `engines.node` da raiz (`>=18`, `package.json:48`) vale para projeto com pasta raiz em `apps/*`. Se valer, vence o ajuste do projeto e resolve para 26 | Fixa 22 no projeto. O guia já manda alinhar `engines.node` com o `.nvmrc` ("Resíduos do projeto de origem"), e a seção 6 passa a citar isso | Conta real |

## 4. Interface do comando

```bash
cp scripts/vercel-provision/.env.example .env.vercel     # preencher
pnpm vercel:provision --name=loja                        # simula
read -rs VERCEL_TOKEN && export VERCEL_TOKEN             # o token não fica no histórico
pnpm vercel:provision --name=loja --apply
```

| Item | Decisão |
|------|---------|
| Script da raiz | `"vercel:provision": "node scripts/vercel-provision/cli.mjs"` |
| Arquivo local | `.env.vercel`, na raiz. Coberto por `.gitignore:64` (`git check-ignore -v`) |
| Modelo versionado | `scripts/vercel-provision/.env.example`. É o único nome que `.gitignore:65` libera; `.env.vercel.example` seria ignorado |
| `--name=<produto>` | Obrigatória. Gera `<produto>-api`, `<produto>-app` e `<produto>-web`, como em `docs/FORKING.md:469-473` |
| `--apply` | Sem ela, só simula |
| `--only=api\|app\|web` | Limita a um projeto. Resolve o `APP_ZONE_URL` (seção 7) e permite repetir um que falhou |
| `--team=<slug>` | Time da Vercel. Opcional |
| `--repo=<dono/repo>` | Opcional. Sem ela, sai do `origin` do Git, quando é do GitHub |
| Token | Só `VERCEL_TOKEN` no ambiente. `--token` não existe e cai em "opção desconhecida" |
| Saída 0 | Simulação sem problema, ou envio completo |
| Saída 1 | Arquivo recusado, ou qualquer falha na Vercel |
| Saída 2 | Uso errado: opção desconhecida, `--name` ausente ou inválido, arquivo ausente, repositório não descoberto, `--apply` sem token |

O nome `.env.vercel` evita três carregamentos por engano. O Next só lê `.env`, `.env.local` e `.env.<modo>` dentro da pasta
do app; o `globalDependencies` do turbo (`turbo.json:3`) cobre `**/.env.*local` e `**/.env`; e o arquivo mora na raiz,
fora dos três apps. `.env.production.local` entraria no cache do turbo e tem semântica própria no Next.

`--name` aceita `^[a-z0-9]+(-[a-z0-9]+)*$`, com até 96 caracteres. É mais estreito que a regra da Vercel (100 caracteres,
minúsculas, dígitos, `.`, `_`, `-`, sem `---`, em <https://vercel.com/docs/projects/managing-projects>).

A mensagem de opção desconhecida não repete os argumentos, porque um deles pode ser um token. Se o primeiro argumento for
`--`, descarte-o, como faz o `cli.mjs` do `env-doctor`.

O endereço HTTPS do `origin` pode trazer usuário e token antes do host. Extraia só `dono/repo` e nunca
imprima o endereço inteiro.

### 4.1 Simulação

**Decisão: a simulação não acessa a rede e não pede token.** (técnica, `least_impact`)

Ela mostra os três projetos com nome, pasta raiz e repositório, e os nomes das variáveis de cada um, com a frase "cria se
não existir, reaproveita se existir". Isso cumpre o "mostra o que criaria" e torna trivial provar que nada muda na Vercel.
O custo é não dizer quais projetos já existem. O `--apply` lê os três antes de escrever e informa isso ali.

A simulação faz as mesmas recusas do `--apply` e sai com 1 quando encontra uma.

Saída, sem valor nenhum, nem dos não secretos (alguém pode ter colado uma chave no campo errado):

```
Simulação: nada foi enviado. Repositório dono/repo, arranjo split.

loja-api  (apps/api)  cria se não existir, reaproveita se existir
  segredo   FIREBASE_ADMIN_PRIVATE_KEY
  legível   CORS_ORIGIN
  ...
  vazias, não enviadas: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, ...

Não enviadas por definição: VERCEL_PROJECT_PRODUCTION_URL (a Vercel define).
Para enviar: o mesmo comando com --apply e VERCEL_TOKEN no ambiente.
```

### 4.2 Ordem do `--apply`

1. Ler o arquivo e montar o plano. Com recusa, listar todas, sem nenhuma chamada de rede.
2. Conferir o token.
3. `GET` dos projetos selecionados. Se algum responder fora de 200 ou 404, parar.
4. Conferir os existentes: `rootDirectory` diferente do esperado ou `link` de outro repositório para tudo, porque os
   segredos iriam para o projeto errado. Sem `link`, ou com `nodeVersion` diferente, só avisa.
5. Criar os que faltam, na ordem `api`, `app`, `web`, com o `PATCH` do Node em cada um. Se uma criação falhar, parar
   antes de enviar variável e dizer o que já foi criado. Falha no `PATCH` conta como erro na saída, mas não interrompe.
6. Enviar as variáveis, um projeto por vez, acumulando falhas.
7. No `single`, com a `app` selecionada, mostrar a URL de produção dela.
8. Resumo: enviadas por projeto, faltantes com o `code`, e o lembrete de que valor novo só vale em deploy novo.

Rodar de novo reaproveita os projetos e atualiza os valores. O comando não altera configuração de projeto existente.

## 5. Mapa de variáveis

### 5.1 Onde mora

**Decisão: trazer `scripts/env-doctor/rules.mjs` da branch da `environment-doctor`, byte a byte, e importar dele.**
(técnica, `spec`)

```bash
mkdir -p scripts/env-doctor
git show "origin/feat/environment-doctor:scripts/env-doctor/rules.mjs" > scripts/env-doctor/rules.mjs
```

O arquivo é dado puro, sem import e sem o carregador de TypeScript que o resto daquele comando usa. Com conteúdo idêntico
nas duas branches, o Git junta os dois lados sem conflito, seja qual for a ordem do merge. Se a #115 entrar na `main`
antes, o merge da base no início do `/develop` já traz o arquivo, e este passo some.

⛔ Não edite `rules.mjs` nesta branch. O que é só deste comando fica em `scripts/vercel-provision/variables.mjs`: quais
nomes são legíveis, quais nunca são enviados e as três correções de app da seção 5.3. Outros módulos de `env-doctor`
(`diagnose.mjs`, `codebase.mjs`) não vêm, porque dependem do carregador.

`VARIABLES[nome]` traz `apps`, `required` (`"production"` ou `"real-firebase"`; aqui as duas valem como obrigatória),
`requiredIn`, `fallback`, `recommended`, `emulator` e `empty` (o efeito de deixar vazia, pronto para a mensagem). `GROUPS`
traz os conjuntos de tudo ou nada.

### 5.2 Tabela completa

Tipo: **S** é `sensitive`, **L** é `encrypted` (legível). Situação: **obrigatória**, **condicional** ou opcional.

| Variável | Apps que recebem | Situação | Tipo |
|----------|------------------|----------|------|
| `FIREBASE_ADMIN_PROJECT_ID` | api, app, web | obrigatória | L |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | api, app, web | obrigatória | L |
| `FIREBASE_ADMIN_PRIVATE_KEY` | api, app, web | obrigatória; precisa ser uma chave PEM legível | **S** |
| `FIREBASE_WEB_API_KEY` | api | obrigatória. A queda para `NEXT_PUBLIC_FIREBASE_API_KEY` não vale, porque a `api` não recebe essa variável | **S** |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | app, web | obrigatória | L |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | app, web | obrigatória | L |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | app, web | obrigatória | L |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | api, app, web | obrigatória em app e web | L |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | app, web | opcional | L |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | app, web | opcional | L |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | app, web | opcional | L |
| `FIREBASE_STORAGE_BUCKET` | api | opcional | L |
| `NEXT_PUBLIC_API_URL` | app, web | obrigatória | L |
| `NEXT_PUBLIC_APP_URL` | api, app; web só no `split` | obrigatória onde é enviada | L |
| `NEXT_PUBLIC_WEB_URL` | api, app, web | obrigatória | L |
| `CORS_ORIGIN` | api | obrigatória | L |
| `RESEND_TOKEN` | api | obrigatória | **S** |
| `RESEND_FROM` | api | obrigatória | L |
| `SESSION_COOKIE_DOMAIN` | app, web | condicional: obrigatória quando os hosts de `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` diferem | L |
| `SESSION_COOKIE_MAX_AGE_DAYS` | app, web | opcional | L |
| `SESSION_ABSOLUTE_MAX_AGE_DAYS` | api, app, web | opcional | L |
| `NEXT_PUBLIC_APP_LAYOUT` | api, app, web | opcional; vazia é `split`; outro valor que não `split` ou `single` é recusado | L |
| `APP_ZONE_URL` | web, só no `single` | condicional: obrigatória no `single`, com URL `http(s)` | L |
| `NEXT_PUBLIC_PRODUCT_MODE` | api, app, web | opcional | L |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | api, app, web | opcional | L |
| `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` | api, app | opcional | L |
| `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` | api, web | opcional | L |
| `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` | api, app | opcional | L |
| `NEXT_PUBLIC_APP_NAME` | api, app, web | opcional, recomendada | L |
| `NEXT_PUBLIC_APP_LOGO_URL` | api, app, web | opcional, recomendada | L |
| `NEXT_PUBLIC_APP_SUPPORT_EMAIL` | api, app, web | opcional, recomendada | L |
| `NEXT_PUBLIC_PRIVACY_CONTACT` | web | opcional, recomendada | L |
| `NEXT_PUBLIC_APP_AUTHOR` | app, web | opcional | L |
| `NEXT_PUBLIC_APP_AUTHOR_URL` | app, web | opcional | L |
| `NEXT_PUBLIC_TWITTER_HANDLE` | app, web | opcional | L |
| `NEXT_PUBLIC_DOCS_URL` | web | opcional | L |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | app, web | opcional | L |
| `ARCJET_KEY` | api, app, web | opcional, recomendada | **S** |
| `SENTRY_DSN` | api, app, web | opcional | **S** |
| `ONBOARDING_ENABLED` | app | opcional | L |
| `STRIPE_SECRET_KEY` | api | condicional: as duas da Stripe ou nenhuma | **S** |
| `STRIPE_WEBHOOK_SECRET` | api | condicional: as duas da Stripe ou nenhuma | **S** |
| `AUTH_SECOND_FACTOR_KEY` | api | opcional | **S** |
| `EMAIL_LINK_SIGN_IN_ENABLED` | api | opcional | L |
| `GITHUB_SIGN_IN_ENABLED` | api | opcional | L |
| `MICROSOFT_SIGN_IN_ENABLED` | api | opcional | L |
| `BILLING_CURRENCY_BY_COUNTRY` | api | opcional | L |
| `BILLING_CURRENCY_BY_LOCALE` | api | opcional | L |
| `BILLING_AUTOMATIC_TAX_ENABLED` | api | opcional | L |
| `BILLING_PROMOTION_CODES_ENABLED` | api | opcional | L |
| `ENTITY_FREE_LIMIT` | api | opcional | L |
| `ENTITY_CREDIT_COST` | api | opcional | L |
| `CRON_SECRET` | api | opcional; o e-mail de retorno não roda sem ela | **S** |
| `REENGAGEMENT_EMAILS_ENABLED` | api | opcional | L |
| `REENGAGEMENT_INACTIVE_DAYS` | api | opcional | L |
| `FIRESTORE_EMULATOR_HOST` | nenhum | só desenvolvimento; preenchida, é recusada | |
| `FIREBASE_AUTH_EMULATOR_HOST` | nenhum | só desenvolvimento; preenchida, é recusada | |
| `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` | nenhum | só desenvolvimento; preenchida, é recusada | |
| `FIREBASE_STORAGE_EMULATOR_HOST` | nenhum | só desenvolvimento; preenchida, é recusada | |
| `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST` | nenhum | só desenvolvimento; preenchida, é recusada | |
| `VERCEL_PROJECT_PRODUCTION_URL` | nenhum | definida pela Vercel; não é enviada | |

São 61 linhas: os 60 nomes dos três exemplos mais `NEXT_PUBLIC_DEFAULT_LOCALE`. Vão para a Vercel 55 deles, 9 como
segredo.

Também não são enviados, e aparecem na lista de ignoradas se estiverem no arquivo: os nomes de `PLATFORM_VARIABLES`
(`ANALYZE`, `NEXT_RUNTIME`, `LANGUNE_*` e `VERCEL_*`), qualquer outro nome que comece com `VERCEL_` (inclusive
`VERCEL_TOKEN`, que só vale no ambiente) e os três `DEV_ADMIN_*` do script de primeiro admin.

**`sensitive` em `NEXT_PUBLIC_*` não faz sentido.** O valor entra no JavaScript público durante o build. Marcá-lo como
Secret só impede a equipe de conferi-lo no painel e não pode ser desfeito sem apagar a variável
(<https://vercel.com/docs/environment-variables/sensitive-environment-variables>). O próprio CLI grava nomes com esse
prefixo como Config.

**Regra de classificação:** nome sem `NEXT_PUBLIC_` é segredo, salvo se estiver na lista de legíveis. Assim uma variável de
servidor que um fork criar nasce protegida. Seis dos nove segredos são a lista de `docs/delivery/02-infra-hardening.md`,
item 2.1. Os outros três são `SENTRY_DSN`, `CRON_SECRET` e `AUTH_SECOND_FACTOR_KEY`.

### 5.3 Divergências encontradas

Conferidas por script, cruzando os três exemplos, os `apps/*/env.ts`, os `packages/*/keys.ts` e o `rules.mjs`:

| Divergência | Tratamento |
|-------------|------------|
| `NEXT_PUBLIC_DOCS_URL` está nos três exemplos, mas só a `web` usa (`footer.tsx:28`, `header/index.tsx:85`) | Vai só para a `web` |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` está no exemplo da `api`, que não usa `@repo/analytics` | Vai para app e web |
| `NEXT_PUBLIC_DEFAULT_LOCALE` não está em nenhum exemplo, mas está em `packages/next-config/keys.ts:27` | Entra no modelo deste comando |
| `NEXT_PUBLIC_APP_AUTHOR`, `_AUTHOR_URL` e `NEXT_PUBLIC_TWITTER_HANDLE`: a `app` lê pelos metadados (`packages/seo/metadata.ts:11`, `:12`, `:41`) e o guia diz "app, web", mas o exemplo da `app` e o `rules.mjs` só citam a `web` | `variables.mjs` acrescenta a `app` a esses três |
| `SESSION_COOKIE_DOMAIN`, `SESSION_*_MAX_AGE_DAYS`, `APP_ZONE_URL`, `SENTRY_DSN` e parte dos `NEXT_PUBLIC_FIREBASE_*` não estão em nenhum `env.ts` nem `keys.ts`; são lidos direto de `process.env` | O mapa cobre; o teste olha os exemplos e os schemas |
| `docs/FORKING.md:631` diz que `SESSION_ABSOLUTE_MAX_AGE_DAYS` é de app e web; a `api` também lê | O mapa cobre. A linha é corrigida na PR #115; não mexer aqui, para não conflitar |

Não altere os `.env.example` dos apps nesta tarefa.

### 5.4 Valor que muda por app

O levantamento achou um caso só. No `single`, a `web` não usa `NEXT_PUBLIC_APP_URL` (`docs/FORKING.md:434-435`), e os
links para o painel passam a ser relativos. `api` e `app` recebem o domínio público. Portanto não existe valor diferente
para o mesmo nome: existe um app que deixa de receber.

Isso cabe em duas condições de envio, dentro de `variables.mjs`:

- `APP_ZONE_URL`: só para a `web`, só no `single`;
- `NEXT_PUBLIC_APP_URL`: a `web` recebe só no `split`.

No `split`, um `APP_ZONE_URL` preenchido não é erro. Ele aparece em "não enviadas: só vale no arranjo `single`".

Quem quiser uma chave do Arcjet ou um DSN por app ajusta no painel. O comando grava o mesmo valor nos três.

## 6. Leitura do arquivo

**Decisão: `parseEnv` de `node:util`.** (técnica, `least_impact`)

Medido nesta máquina em Node 22.12.0 e 22.13.0, com uma chave RSA gerada na hora, comparando com o `@next/env` do
repositório:

| Forma no arquivo | O que os dois leitores devolvem | A normalização do app aceita? |
|------------------|---------------------------------|-------------------------------|
| `K="...\n..."` | quebras de linha reais | sim |
| `K='...\n...'` | `\n` escapado | sim |
| `K=...\n...` sem aspas | `\n` escapado | sim |
| Quebras reais dentro de aspas duplas ou simples | quebras reais | sim |
| `K="...\n..."` com fim de linha CRLF | quebras de linha reais | sim |

O app troca `\\n` por quebra real em `packages/auth/server.ts:76-79`, e os três scripts da API fazem o mesmo. Os dois
formatos funcionam. O comando envia sempre o formato que o guia documenta ("Mantenha os `\n` da chave privada escapados"):

```js
value.replaceAll("\r\n", "\n").replaceAll("\n", "\\n")
```

Isso vale só para `FIREBASE_ADMIN_PRIVATE_KEY`. Nas cinco formas da tabela, o resultado foi idêntico ao texto escapado de
origem. Não acrescente `trim()`: ele tira a quebra final só das formas em que `parseEnv` já devolveu quebras reais, e o
valor enviado passaria a depender de como a pessoa colou a chave (medido).

Antes de qualquer envio, confira a chave com `createPrivateKey` de `node:crypto`, que lê o PEM sem rede. Chave cortada na
cópia é recusada ali, em vez de quebrar a `api` depois do deploy. A mensagem do erro do Node não vai para a saída.

Diferenças de `parseEnv` que importam aqui, também medidas:

- Ele não expande `$NOME`. O `@next/env` transforma `p$ss` em `p`. Para a Vercel, que não expande, o texto literal é o
  correto.
- Linha sem `=` gruda no nome seguinte: `lixo\nQ=1` vira a chave `"lixo\nQ"`. Um pedaço de segredo quebrado em várias
  linhas pode virar nome. Nome fora de `^[A-Z][A-Z0-9_]*$` gera a recusa "há uma linha fora do formato NOME=valor", sem
  repetir o texto.
- Aspa dupla escapada dentro de aspas duplas corta o valor. Nenhuma variável do mapa usa aspas no conteúdo. O modelo
  orienta a usar aspas simples nesse caso.
- Nome repetido fica com o último valor. O modelo tem cada nome uma vez.

Valor só com espaços conta como vazio, como em todo o repositório. Nome válido que o mapa não conhece é recusado, com a
instrução de cadastrá-lo em `scripts/env-doctor/rules.mjs`. Ignorá-lo em silêncio deixaria a variável fora da Vercel sem
ninguém saber.

## 7. `APP_ZONE_URL` antes de o projeto da `app` existir

**Decisão: `--only=app` cria o projeto da `app` e mostra a URL. A pessoa copia para o arquivo e roda o comando completo.**
(técnica, `least_impact`)

```bash
pnpm vercel:provision --name=loja --apply --only=app   # cria loja-app e mostra a URL de produção
# copiar a URL para APP_ZONE_URL em .env.vercel
pnpm vercel:provision --name=loja --apply              # reaproveita loja-app e completa os outros
```

Montar `https://<nome>-app.vercel.app` por convenção não serve: endereços `.vercel.app` são distribuídos por ordem de
chegada (<https://vercel.com/docs/domains/working-with-domains>), então o nome pode já ser de outra conta. Apontar o
rewrite para o site de um terceiro entregaria a ele o tráfego do painel. Por isso a URL sai da API, em
`GET /v9/projects/{id}/domains`: o primeiro domínio que termina em `.vercel.app`, com `verified` verdadeiro e sem
`redirect` nem `gitBranch`.

Se a lista vier sem esse domínio, a mensagem manda fazer o primeiro deploy da `app` e repetir `--apply --only=app`, ou
copiar de Settings > Domains. Isso combina com a ordem de deploy do guia, em que a `web` é a última.

Com `--only`, as obrigatórias cobradas são só as do projeto escolhido. As recusas por emulador, endereço local e projeto
de demonstração valem para o arquivo inteiro. Sem `--only`, `single` com `APP_ZONE_URL` vazia é recusado, e a mensagem
mostra o comando acima.

## 8. Recusas antes da rede

`buildPlan` é uma função pura e devolve todas as recusas de uma vez. O `cli.mjs` só constrói o cliente da Vercel depois
que a lista vem vazia.

| Recusa | Regra |
|--------|-------|
| Emulador | Qualquer variável com `emulator: true` preenchida, seja qual for o valor |
| Endereço local | Ver a expressão abaixo |
| Projeto de demonstração | Valor que contém `demo-next-boilerplate`, em qualquer variável; ou nome terminado em `FIREBASE_PROJECT_ID` ou igual a `FIREBASE_ADMIN_PROJECT_ID` com valor começando por `demo-` |
| Obrigatória vazia | `rule.required`, no app que receberia a variável, com o texto `rule.empty` |
| Condicional | `APP_ZONE_URL`, `SESSION_COOKIE_DOMAIN` e os `GROUPS` que não são de emulador |
| Arranjo inválido | `NEXT_PUBLIC_APP_LAYOUT` diferente de vazio, `split` e `single` |
| Chave privada ilegível, nome desconhecido, linha fora do formato | Seção 6 |

O prefixo `demo-` está em `packages/auth/emulator.ts:13-18`: os emuladores o aceitam sem credencial, e o Google nunca cria
um projeto assim. A busca por `demo-next-boilerplate` em qualquer valor também pega o bucket
`demo-next-boilerplate.appspot.com`.

Endereço local, avaliado em cada item separado por vírgula:

```js
/^(?:[a-z][a-z0-9+.-]*:\/\/)?(?:[^/@\s]*@)?(?:localhost|[^/:@\s]+\.localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])(?::\d+)?(?:[/?#]|$)/i
```

Medido em 2026-12-24:

- recusa `http://localhost:3000`, `localhost:3000`, `127.0.0.1:9099`, `https://a.com,http://localhost:3001`,
  `http://app.localhost:3000`, `HTTP://LOCALHOST`, `http://k@localhost:8000/1`, `hi@localhost`, `[::1]:9099` e
  `http://0.0.0.0:1`;
- aceita `0`, `30`, `2130706433`, `https://localhost.example.com`, `https://example.com/localhost`, `Localhost Café`,
  `https://api.example.com/?next=http://localhost`, `BR:brl,US:usd`, `https://127.0.0.1.nip.io` e a chave privada.

Não troque a expressão por `new URL()`. `new URL("http://0").hostname` é `0.0.0.0`, então `ENTITY_FREE_LIMIT=0` seria
recusada. O padrão equivalente do `env-doctor` (`diagnose.mjs:17`) recusaria um produto chamado "Localhost Café".

## 9. Segredos na saída

- Nenhum valor é impresso, nem dos legíveis.
- Erro do endpoint de variáveis mostra só o nome e o `code`. `message` e `value` são descartados. O `code` passa por
  `^[\w-]{1,64}$`; fora disso, vira `erro`.
- Erro do endpoint de projeto mostra `code` e `message`, com o token trocado por `[oculto]`. Aquela chamada não leva valor
  de variável.
- Corpo de resposta nunca é impresso. O `GET` de projeto devolve um campo `env`.
- Falha de rede mostra só "a Vercel não respondeu", sem o objeto do erro.
- O token não vai para argumento, arquivo nem mensagem de uso. O `fetch` usa `redirect: "error"`.
- Os testes geram a chave PEM na hora e montam prefixos como `sk_` por concatenação, para o job `secrets` do CI não os
  acusar.

## 10. Blueprint

### 10.1 Arquivos

```
scripts/env-doctor/
  rules.mjs                    trazido da branch da environment-doctor, sem alteração
scripts/vercel-provision/
  package.json                 workspace privado, só com o script de teste
  .env.example                 modelo do .env.vercel, com os 55 nomes agrupados e comentados
  variables.mjs                o que só este comando sabe sobre as variáveis
  plan.mjs                     lê o texto e devolve projetos, recusas e ignoradas (puro)
  vercel.mjs                   cliente HTTP e a sequência do --apply
  cli.mjs                      argumentos, arquivos, impressão e código de saída
  __tests__/variables.test.mjs
  __tests__/plan.test.mjs
  __tests__/vercel.test.mjs
  __tests__/cli.test.mjs
package.json                   script vercel:provision, entre "seed" e "check"
pnpm-workspace.yaml            - "scripts/vercel-provision"
pnpm-lock.yaml                 entrada vazia do workspace (pnpm install)
turbo.json                     entradas do teste
CLAUDE.md · README.md
docs/FORKING.md · docs/PRE-PRODUCTION.md · docs/ARCHITECTURE.md · docs/delivery/cowork-infra-prompt.md
```

A linha do script entra entre `seed` e `check` porque a #115 e a `feat/brand-apply-command` mexem perto de `kickoff`.
`pnpm-workspace.yaml` e `pnpm-lock.yaml` podem conflitar com a #115. A resolução é manter as duas linhas.

### 10.2 `variables.mjs`

```js
import { PLATFORM_VARIABLES, VARIABLES } from "../env-doctor/rules.mjs";

export const APPS = ["api", "app", "web"];

const SET_ELSEWHERE = new Set([
    ...PLATFORM_VARIABLES,
    "DEV_ADMIN_EMAIL",
    "DEV_ADMIN_PASSWORD",
    "DEV_ADMIN_ALLOW_REAL_PROJECT",
]);

// The shared page metadata reads these three in the panel too.
const PANEL_METADATA = new Set([
    "NEXT_PUBLIC_APP_AUTHOR",
    "NEXT_PUBLIC_APP_AUTHOR_URL",
    "NEXT_PUBLIC_TWITTER_HANDLE",
]);

const READABLE = new Set([/* os 21 nomes sem NEXT_PUBLIC_ marcados com L na seção 5.2 */]);

export const isNeverSent = (name) =>
    name.startsWith("VERCEL_") || SET_ELSEWHERE.has(name);

export const isSecret = (name) =>
    !(name.startsWith("NEXT_PUBLIC_") || READABLE.has(name));

export const receives = (app, name, layout) => {
    if (VARIABLES[name].emulator || isNeverSent(name)) return false;
    if (name === "APP_ZONE_URL") return app === "web" && layout === "single";
    if (name === "NEXT_PUBLIC_APP_URL" && app === "web") return layout === "split";
    return (
        VARIABLES[name].apps.includes(app) ||
        (app === "app" && PANEL_METADATA.has(name))
    );
};
```

### 10.3 `plan.mjs`

```js
export const buildPlan = ({ text, name, only }) => {
    const values = readValues(text);              // parseEnv, sem vazias, chave privada com \n escapado
    const layout = values.NEXT_PUBLIC_APP_LAYOUT || "split";
    const apps = only ? [only] : APPS;
    const issues = [
        ...malformedOrUnknown(values),
        ...emulators(values),
        ...localAddresses(values),
        ...demoProject(values),
        ...invalidLayout(values),
        ...unreadablePrivateKey(values),
        ...apps.flatMap((app) => missingFor(app, values, layout)),
    ];
    const projects = apps.map((app) => ({
        app,
        name: `${name}-${app}`,
        rootDirectory: `apps/${app}`,
        variables: Object.keys(VARIABLES)
            .filter((key) => values[key] && receives(app, key, layout))
            .map((key) => ({
                key,
                value: values[key],
                type: isSecret(key) ? "sensitive" : "encrypted",
                target: ["production"],
            })),
        empty: Object.keys(VARIABLES).filter(
            (key) => !values[key] && receives(app, key, layout)
        ),
    }));
    return { layout, projects, issues, ignored };
};
```

`issues` é uma lista de `{ name, text }` sem valor. A mesma variável vazia em dois apps vira uma linha, com os apps
citados. `missingFor` avalia a obrigatoriedade sobre o que aquele app receberia, então o `fallback` da
`FIREBASE_WEB_API_KEY` não mascara a falta dela.

### 10.4 `vercel.mjs`

```js
export const createClient = ({ token, team, fetch, wait }) => { /* request(method, path, body) → { status, data } */ };

export const provision = async ({ client, projects, repo, nodeVersion, layout, report }) => {
    const found = await readProjects(client, projects);     // só GET
    refuseWrongTargets(found, projects, repo);              // pasta raiz ou repositório diferente
    const ready = await createMissing(client, found, repo, nodeVersion);
    const failures = [];
    for (const project of ready) {
        failures.push(...(await sendVariables(client, project)));
    }
    const appUrl = layout === "single" ? await productionUrl(client, ready) : null;
    return { failures, appUrl };
};
```

`fetch` e `wait` entram por parâmetro, para o teste não acessar a rede nem esperar o `Retry-After`. O endereço da API é uma
constante. Não crie variável de ambiente para trocá-lo: ela permitiria desviar o token.

As chamadas seguintes usam o `id` devolvido pela Vercel, não o nome.

### 10.5 `cli.mjs`

`run({ argv, env, root, fetch, wait, write })` devolve o código de saída. O arquivo só chama `run` quando é o ponto de
entrada (`process.argv[1] === import.meta.filename`, como em `scripts/kickoff/server.mjs`).

`parseArgs` de `node:util` recusa opção desconhecida. O repositório sai de `git remote get-url origin` com `execFileSync`
quando `--repo` não vem.

### 10.6 Modelo

`scripts/vercel-provision/.env.example` traz os 55 nomes, vazios, em blocos: Firebase, endereços e sessão, e-mail, cobrança,
marca, recursos opcionais e proteção. No topo, em inglês como os outros exemplos: copie para `.env.vercel`, preencha,
apague ou guarde num cofre depois. Nenhum host de emulador aparece nele. No bloco de endereços, um comentário diz o que
muda no `single` e como obter `APP_ZONE_URL`.

### 10.7 Turbo e CI

```jsonc
"vercel-provision#test": {
  "env": [],
  "inputs": [
    "$TURBO_DEFAULT$",
    "$TURBO_ROOT$/apps/*/.env.example",
    "$TURBO_ROOT$/apps/*/env.ts",
    "$TURBO_ROOT$/packages/*/keys.ts",
    "$TURBO_ROOT$/scripts/env-doctor/rules.mjs"
  ]
}
```

`scripts/vercel-provision/package.json`:

```json
{
  "name": "vercel-provision",
  "private": true,
  "type": "module",
  "scripts": { "test": "NODE_ENV=test node --test __tests__/*.test.mjs" }
}
```

O `ci.yml` não muda. O job `verify` já roda `pnpm turbo run lint typecheck test test:emulator`, que passa a incluir o
workspace. Sem a lista `inputs`, mudar um `.env.example` reaproveitaria um resultado antigo do cache.

## 11. Testes

Nível: `node --test` com `fetch` falso. Nenhum teste acessa a Vercel, e nenhum precisa de emulador ou de app no ar.

| Arquivo | O que prova |
|---------|-------------|
| `variables.test.mjs` | Todo nome dos três `.env.example` e todo `process.env.X` de `apps/*/env.ts` e `packages/*/keys.ts` está em `VARIABLES`, em `PLATFORM_VARIABLES` ou é `NODE_ENV` |
| | Todo par (app, nome) dos exemplos é enviado, é de emulador, é da Vercel ou está na lista explícita das três exceções da seção 5.3 |
| | O modelo traz exatamente os 55 nomes enviáveis |
| | Os segredos são exatamente os 9 da tabela, e nenhum `NEXT_PUBLIC_*` está entre eles |
| | Nome de servidor fora da lista de legíveis é segredo |
| `plan.test.mjs` | `split` completo: `STRIPE_*` e `RESEND_*` só na `api`; `APP_ZONE_URL` em nenhum |
| | `single`: `APP_ZONE_URL` na `web`; `NEXT_PUBLIC_APP_URL` na `api` e na `app`, não na `web` |
| | `single` sem `APP_ZONE_URL` é recusado; com `--only=app` passa |
| | Cada recusa da seção 8, e a lista de valores que têm de passar |
| | As cinco formas da chave privada geram o mesmo texto; chave cortada é recusada |
| | Linha fora do formato não aparece no texto da recusa |
| | Só uma das chaves da Stripe é recusada; Resend vazia é recusada; opcional vazia vai para `empty` |
| `vercel.test.mjs` | Conta vazia: três `POST /v11/projects` com a pasta certa, três `PATCH`, três envios, nessa ordem |
| | Projeto existente: nenhuma criação nem `PATCH`; o envio usa `upsert=true` e o `id` |
| | Pasta raiz ou repositório diferente: nenhuma escrita |
| | `failed` parcial: lista o nome e o `code`, segue para o próximo, devolve falha |
| | 403 na leitura, 409 na criação, erro de repositório, 429 seguido de sucesso e 429 repetido |
| | `slug` presente em todas as chamadas quando há time |
| | Domínio `.vercel.app` achado e não achado |
| `cli.test.mjs` | Sem `--apply`: zero chamadas ao `fetch`, sem token, saída 0 |
| | Arquivo com emulador e `--apply`: zero chamadas, saída 1 |
| | Nenhum valor do arquivo e nem o token aparecem na saída, inclusive quando a resposta falsa devolve o valor em `message` e em `error.value` |
| | Saída 2 para `--name` ausente, opção desconhecida (sem repetir o argumento), arquivo ausente e `--apply` sem token |
| | Extração de `dono/repo` de HTTPS, SSH, com credencial embutida e de host que não é do GitHub |

## 12. Documentação

| Arquivo | Mudança |
|---------|---------|
| `docs/FORKING.md`, seção 6 | Subseção "Por comando" antes da criação manual: modelo, simulação, `--apply`, `--team`, aplicativo do GitHub, onde criar o token, apagar o `.env.vercel` ou guardá-lo num cofre. Dizer o que continua manual: domínios, Preview, deploy e apagar variável. Avisar que esvaziar um valor no arquivo não o remove da Vercel, que valor novo pede deploy novo e que builds de Preview ficam sem variáveis até alguém preenchê-las. O roteiro manual continua, como alternativa |
| `docs/FORKING.md`, seção 5, passo 3 do `single` | Como obter `APP_ZONE_URL` com `--only=app` |
| `docs/FORKING.md`, seção 8 | Os 14 nomes que faltam (abaixo) |
| `docs/PRE-PRODUCTION.md` | Item novo, entre os recomendados, com a lista da seção 15 e a frase de que o comando ainda não rodou contra uma conta real |
| `docs/delivery/cowork-infra-prompt.md:73-75` | A regra "toda variável com `KEY` no nome é Sensitive" ganha a exceção de `NEXT_PUBLIC_*`. Sem isso, ela contradiz o comando em `NEXT_PUBLIC_FIREBASE_API_KEY` |
| `docs/ARCHITECTURE.md` | O novo workspace na linha dos pnpm workspaces. Pode conflitar com a #115; manter os dois |
| `CLAUDE.md` | Uma linha na lista de comandos, depois de `pnpm kickoff` |
| `README.md` | A pasta na árvore e o comando na lista |

O `CHANGELOG.md` é do `/spec --close`.

Os 14 nomes, conferidos por script contra a seção 8. Acrescente linhas novas e não edite as existentes, porque a #115
altera três delas:

| Bloco | Nomes |
|-------|-------|
| Firebase, só em dev | `FIREBASE_STORAGE_EMULATOR_HOST` (api), `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST` (app) |
| Produto | `EMAIL_LINK_SIGN_IN_ENABLED`, `GITHUB_SIGN_IN_ENABLED`, `MICROSOFT_SIGN_IN_ENABLED`, `ENTITY_FREE_LIMIT`, `ENTITY_CREDIT_COST` (api), `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` (api, app) |
| E-mail, pagamentos, segurança e analytics | `BILLING_CURRENCY_BY_COUNTRY`, `BILLING_CURRENCY_BY_LOCALE`, `BILLING_AUTOMATIC_TAX_ENABLED`, `BILLING_PROMOTION_CODES_ENABLED`, `AUTH_SECOND_FACTOR_KEY` (api), `SENTRY_DSN` (api, app, web) |

O texto de cada linha sai dos comentários dos `.env.example`. A #115 escreve na abertura da seção 8 que a tabela "não
repete todas as variáveis". Depois das duas entregas essa frase deixa de valer, e quem entrar por último a retira.

## 13. Critérios de aceite

| # | Item do corte | Critério |
|---|---------------|----------|
| 1 | Arquivo local fora do Git, cada valor uma vez | `.env.vercel` é ignorado pelo Git; o modelo é versionado, tem cada nome uma vez e nenhum nome de emulador |
| 2 | Sem opção, só mostra | Sem `--apply` e sem token, o comando lista os três projetos e os nomes, não chama a rede e sai com 0 |
| 3 | Sem exibir segredo | Nenhum valor do arquivo nem o token aparece na saída, em sucesso, recusa ou erro da API |
| 4 | Cria os que faltam com a pasta certa | Conta vazia recebe três criações com `apps/api`, `apps/app` e `apps/web`, e Node `22.x` |
| 5 | Só as variáveis que o app lê | Cada projeto recebe o conjunto da seção 5.2; `STRIPE_*` e `RESEND_*` só na `api` |
| 6 | Reaproveita e atualiza | Com os projetos existentes, zero criações e envio com `upsert=true` |
| 7 | Projeto errado não recebe segredo | Pasta raiz ou repositório diferente para o comando antes de escrever |
| 8 | Segredos sensíveis | Os 9 segredos vão com `type: "sensitive"`; as demais, com `encrypted` |
| 9 | Recusas antes da rede | Emulador, endereço local e projeto de demonstração saem com 1 e zero chamadas, na simulação e no `--apply` |
| 10 | Sem falso positivo | Os valores legítimos da seção 8 passam |
| 11 | Não envia o que é de desenvolvimento ou da Vercel | `VERCEL_PROJECT_PRODUCTION_URL` preenchida não é enviada e aparece como ignorada |
| 12 | Obrigatória vazia | É apontada com o app e o efeito, antes de qualquer envio; opcional vazia aparece na lista e não é enviada |
| 13 | Falha parcial | Com `failed` na resposta, os nomes que faltaram aparecem e a saída é 1 |
| 14 | `split` e `single` | `single` exige `APP_ZONE_URL`; `--only=app` funciona sem ela e mostra a URL |
| 15 | Chave privada | As cinco formas de escrita chegam iguais e o app as aceita; chave cortada é recusada |
| 16 | O mapa não envelhece | Acrescentar um nome a um `.env.example` sem classificá-lo faz o `turbo run test` falhar |
| 17 | Documentação | Os 14 nomes estão na seção 8, e a seção 6 descreve o comando |

## 14. O que o `/test` percorre

Não há interface, então não há browser, tema nem idioma. O `/test` usa o terminal, com valores inventados e um `fetch`
falso carregado por `NODE_OPTIONS="--import <arquivo fora do repositório>"`. Isso exercita o comando real sem acrescentar
ao produto um modo de teste.

1. Copiar o modelo e rodar sem preencher: lista de obrigatórias e saída 1.
2. Preencher o `split` e simular: conferir a lista por projeto e procurar cada valor na saída.
3. O mesmo com `--apply` contra o `fetch` falso, em conta vazia e com projetos existentes.
4. Preencher um host de emulador, um `localhost` no meio do `CORS_ORIGIN` e o projeto de demonstração, um de cada vez.
5. Percorrer o `single` nos dois passos da seção 7.
6. Fazer o `fetch` falso devolver `failed` com o valor do segredo na mensagem, e procurar esse valor na saída.
7. Passar `--token=abc` e conferir que `abc` não aparece.
8. Acrescentar um nome a um `.env.example`, rodar `pnpm turbo run test --filter=vercel-provision`, ver falhar pelo nome e
   desfazer.
9. Rodar `pnpm install --frozen-lockfile` e `pnpm turbo run lint typecheck test`.
10. Apagar o `.env.vercel` criado e conferir o `git status`.

⛔ O `/test` não usa conta real. Os itens da seção 15 ficam como não verificados, e isso não reprova a entrega.

## 15. Pendências de infraestrutura

Só uma conta real da Vercel prova o que segue. O texto vai para o item novo de `docs/PRE-PRODUCTION.md`.

- [ ] Criar um token da Vercel com acesso ao time e validade curta, e revogá-lo depois do uso.
- [ ] Instalar o aplicativo da Vercel no GitHub e liberar o repositório do fork.
- [ ] Rodar `--apply` numa conta sem os projetos: três projetos com pasta raiz, repositório e Node 22 certos.
- [ ] Rodar de novo com um valor trocado: o valor muda e nenhum projeto se duplica.
- [ ] Conferir no painel que os segredos aparecem como Secret e só nos projetos da seção 5.2.
- [ ] Conferir o que acontece com uma variável que já valia para Production e Preview juntas.
- [ ] Fazer o primeiro deploy da `api` com a chave privada enviada pelo comando.
- [ ] No `single`, conferir que a URL mostrada por `--only=app` abre o painel.

## 16. Ordem de implementação e commits

1. `rules.mjs` trazido da outra branch (ou já presente pelo merge da `main`).
2. `variables.mjs`, modelo, `package.json` do workspace, `turbo.json`, `pnpm install`, `variables.test.mjs`.
3. `plan.mjs` e o teste.
4. `vercel.mjs` e o teste.
5. `cli.mjs`, script da raiz e o teste.
6. Documentação.
7. `pnpm check` e `pnpm turbo run lint typecheck test`.

| Commit | Conteúdo |
|--------|----------|
| `feat(env-doctor): add the table of which app reads each variable` | `scripts/env-doctor/rules.mjs` |
| `feat(vercel-provision): decide what each project receives` | Workspace, modelo, `variables.mjs`, `plan.mjs`, testes, `turbo.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` |
| `feat(vercel-provision): create the projects and send their variables` | `vercel.mjs`, `cli.mjs`, testes, script da raiz |
| `docs: document vercel:provision and complete the variable reference` | Guia, `PRE-PRODUCTION.md`, `ARCHITECTURE.md`, prompt de infra, `README.md`, `CLAUDE.md` |
| `docs(features): vercel-fork-provisioning` | Artefatos da tarefa |

Confira o índice vazio antes do primeiro commit e o conteúdo depois de cada um.

## 17. Riscos

| Risco | Mitigação |
|-------|-----------|
| A #115 mudar `rules.mjs` antes do merge | O conflito aparece no merge e se resolve ficando com a versão dela. Os testes deste comando acusam nome que faltar |
| A #115 ser descartada | `rules.mjs` continua servindo a este comando, na mesma pasta |
| `.env.vercel` esquecido na máquina, com todos os segredos | Aviso no modelo, no guia e no fim do `--apply` |
| Push na `main` entre a criação do projeto e o envio das variáveis | O build falha por falta de variável; novo deploy resolve. O guia recomenda rodar o comando antes do push |
| A Vercel mudar a versão de um endpoint | As versões ficam num arquivo só, `vercel.mjs` |

## 18. Decisões tomadas sem consulta

| # | Decisão | Regra | Natureza |
|---|---------|-------|----------|
| 1 | API REST com `fetch`, sem o CLI | `least_impact` | técnica |
| 2 | Reaproveitar `rules.mjs` da PR #115, idêntico | `spec` | técnica |
| 3 | Comando `vercel:provision` e pasta `scripts/vercel-provision` | `repo_pattern` | produto (nome visível) |
| 4 | Arquivo `.env.vercel`, com modelo versionado na pasta do script | `spec` | produto (nome visível) |
| 5 | Projetos `<produto>-api`, `-app` e `-web`, por `--name` obrigatória | `repo_pattern` | produto (nome visível) |
| 6 | Simulação sem rede e sem token | `least_impact` | técnica |
| 7 | `--only` para obter `APP_ZONE_URL` em dois passos | `least_impact` | produto (escopo: opção que a spec não cita) |
| 8 | `NEXT_PUBLIC_*` nunca é sensível; nome de servidor é, salvo exceção listada | `least_impact` | técnica |
| 9 | Resend vazia impede o envio | `repo_pattern` (`docs/FORKING.md:20` e seção 8) | produto (escopo) |
| 10 | Nome desconhecido no arquivo é recusado, não ignorado | `least_impact` | técnica |
| 11 | Fixar Node 22 nos projetos criados | `repo_pattern` (`docs/FORKING.md:477`) | técnica |
| 12 | Projeto existente com pasta ou repositório diferente para o comando | `least_impact` | técnica |
| 13 | Nenhum valor na saída, nem dos legíveis | `least_impact` | técnica |
| 14 | Testes num workspace próprio, para rodarem no job `verify` | `repo_pattern` | técnica |

## Perguntas em aberto

Nenhuma impede a implementação. As recomendações já estão aplicadas no plano.

1. **O comando deve exigir a Resend?** O guia a trata como obrigatória, porque sem ela não há recuperação de senha. Um
   fork que publica antes de verificar o domínio de e-mail fica impedido de usar o comando. Recomendação: exigir, como o
   guia e a `environment-doctor`.
2. **Qual PR entra primeiro, esta ou a #115?** O código funciona nas duas ordens. Recomendação: a #115 primeiro, porque o
   `/develop` já receberia `rules.mjs` pela `main` e só esta PR resolveria os conflitos de `pnpm-workspace.yaml`,
   `pnpm-lock.yaml` e do guia.

## Referências não lidas

- O fim das páginas longas de criação de projeto, limites e visão geral da API. O OpenAPI cobriu os códigos de resposta da
  criação.
- <https://raw.githubusercontent.com/epicweb-dev/epic-stack/main/remix.init/index.mjs>, citada na spec como evidência de
  mercado. Não muda a implementação.

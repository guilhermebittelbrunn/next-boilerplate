# Setup local & variáveis de ambiente

Como subir o boilerplate do zero e o mapa **real** das variáveis de ambiente. A fonte de verdade de cada var é o `keys.ts` do pacote correspondente (validado por `@t3-oss/env-nextjs`) e o `env.ts` de cada app.

> Os `.env.example` de `apps/{api,app,web}` refletem **apenas** as vars usadas por este fork (agrupadas e comentadas). Copie o de cada app para `.env` (ou `.env.local`) e preencha. Este documento detalha **como obter/usar cada uma**. As chaves herdadas do upstream next-forge e não usadas aqui — Clerk, `DATABASE_URL`, BetterStack, Svix, Knock, Liveblocks, BaseHub, `FLAGS_SECRET` e PostHog — foram removidas.

> 🚀 **Indo para produção?** Este documento cobre o ambiente local. Os passos que só existem fora do repo — publicar as rules do Firestore, verificar o domínio de e-mail no DNS, ligar branch protection — estão em [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), em formato de checklist.

## Pré-requisitos

- Node `22.12.0` (`nvm use`) · pnpm `10.19.0`
- **JDK 21+** — para rodar os emuladores do Firebase (eles são JARs) e, por isso, também o `pnpm test`, que inclui a suíte contra emulador (`test:emulator`). `java -version` precisa dizer `21` ou mais; o `firebase-tools` recusa versões anteriores. No macOS: `brew install openjdk@21`. A fórmula é **keg-only**: o `brew` instala e não põe no `PATH`, então `java -version` continua respondendo a versão antiga (ou nenhuma) e parece que a instalação falhou. Aponte o `JAVA_HOME` na sessão antes de subir o emulador:

  ```bash
  export JAVA_HOME=/opt/homebrew/opt/openjdk@21   # Intel: /usr/local/opt/openjdk@21
  export PATH="$JAVA_HOME/bin:$PATH"
  ```

  Para não repetir a cada terminal, ponha as duas linhas no `~/.zshrc`.
- **Docker**: só para os comandos de [comparação visual](#comparação-visual-do-design-system). O resto do repositório não precisa dele.
- Contas: **Firebase** (Auth + Firestore), **Stripe**, **Resend** — necessárias **para publicar**, não para desenvolver. Para desenvolver local, os emuladores substituem o Firebase (ver [Emulador do Firebase](#emulador-do-firebase-caminho-local-padrão)). Opcional: **Arcjet** (segurança), Google Analytics/PostHog.
- [Stripe CLI](https://docs.stripe.com/stripe-cli) para webhooks locais.

```bash
nvm use            # Node 22.12.0
pnpm install
```

## Variáveis por serviço

Cada var é lida pelo `keys.ts` indicado. Copie o `.env.example` de cada app para `.env.local` (ou `.env`) e preencha **apenas** o que está abaixo.

### Firebase — Auth (Admin, server) · pacote `@repo/auth` (`packages/auth/keys.ts`)
Usado pelos **três** apps: `apps/api` (guards verificam o ID token), e `apps/app` + `apps/web` (proxy/SSR verificam a sessão **e mintam** o session cookie compartilhado + custom tokens da SSO cross-app — ver [`docs/AUTH-SSO.md`](AUTH-SSO.md)). Cada app precisa do service account.

| Var | Obrigatória | Onde obter |
|-----|-------------|-----------|
| `FIREBASE_ADMIN_PROJECT_ID` | sim* | Firebase Console → Project settings → Service accounts |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | sim | idem (gerar chave privada de service account) |
| `FIREBASE_ADMIN_PRIVATE_KEY` | sim | idem — manter `\n` escapados; o código faz `replace(/\\n/g, "\n")` |
| `FIREBASE_WEB_API_KEY` | sim | Web API key (Identity Toolkit, usada no sign-in/sign-up REST). Faz fallback p/ `NEXT_PUBLIC_FIREBASE_API_KEY` |
| `FIREBASE_STORAGE_BUCKET` | **não** | Bucket do Cloud Storage (ex.: `<project-id>.firebasestorage.app`). **Chave do upload de arquivo**: vazia, `POST /files` e `POST /attachments` respondem `STORAGE_NOT_CONFIGURED` (503), o painel mantém o campo de URL e esconde os anexos. Faz fallback p/ `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`. ⚠️ Exige plano **Blaze** — ver [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §6 |

\* `FIREBASE_ADMIN_PROJECT_ID` cai para `NEXT_PUBLIC_FIREBASE_PROJECT_ID` se omitido (mesmo projeto).

> ⛔ **A `apps/api` não sobe sem as três.** Para ela a service account não é só auth: é a credencial do **banco** (o Firestore é acessado pelo Admin SDK). `apps/api/instrumentation.ts` resolve a instância no boot: em produção, se faltar alguma, o processo imprime `[boot] <mensagem do firebase-admin>` e sai com código 1; fora de produção o erro é lançado no boot. Não há modo degradado.
>
> As três também são exigidas em **`pnpm --filter api build`**: `apps/api/env.ts` as declara como server vars
> obrigatórias e é importado por uma rota, então o build de produção falha com `Invalid environment
> variables` se elas não estiverem no ambiente de build (só `NODE_ENV=development` pula a validação).
> Considere isso ao configurar CI ou qualquer build fora da Vercel.

> ⚠️ **A service account é tudo ou nada.** `packages/auth/keys.ts` aceita o conjunto **inteiramente ausente** (um front que só precise de `FIREBASE_WEB_API_KEY`), mas rejeita um conjunto **parcial** como erro de env, nomeando as vars que faltam. Atenção ao caso de borda: como `FIREBASE_ADMIN_PROJECT_ID` cai para `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, ter essa var pública configurada já torna o conjunto "não vazio" — então `FIREBASE_ADMIN_CLIENT_EMAIL` e `FIREBASE_ADMIN_PRIVATE_KEY` passam a ser exigidas. É o comportamento desejado (os três apps precisam do service account), mas explica a mensagem se você configurar só a parte pública.

### Firebase — client (browser) · lido em `@repo/auth/client.ts` e providers
Usado por `apps/app` e `apps/web` (sign-in/sign-up no cliente, sessão).

`NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` — todos em Firebase Console → Project settings → Your apps (Web).

> ⚠️ Sem as quatro obrigatórias (`API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `APP_ID`) e sem o emulador, a app sobe e o login responde "O login não está disponível neste ambiente.", em desenvolvimento e em produção; o console lista as variáveis que faltam. Auth real exige as quatro.

> 📦 **`NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` é também o interruptor do upload de arquivo** no `apps/app`:
> preenchida, o formulário mostra o seletor de arquivo e o host do bucket entra na política de imagem;
> vazia, ele mantém o campo de URL e esconde os anexos. Anexos também exigem CORS e lifecycle no bucket
> ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §6). Deve ter o **mesmo valor** de `FIREBASE_STORAGE_BUCKET` na `apps/api`.
> Ativação, permissões da service account e custo: [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §6.

### URLs entre apps
| Var | App | Para quê |
|-----|-----|----------|
| `NEXT_PUBLIC_API_URL` | `app`, `web`, `api` | Base URL do `@repo/sdk`. Em dev: `http://localhost:3002`. **Sem isto o front não fala com a API**: o login da `app` mostra o formulário e não deixa entrar no painel (`POST /api/auth/session` responde `503` `API_NOT_CONFIGURED`), e a landing mostra o cadastro por e-mail e o contato como indisponíveis. |
| `NEXT_PUBLIC_APP_URL` | todos | URL pública do painel. Botões "Entrar"/"Criar conta" da landing no `split`, links dos e-mails de conta e **base das URLs de retorno do Stripe checkout/portal** (api). No `single`, é o domínio único. |
| `NEXT_PUBLIC_WEB_URL` | todos | URL da landing. Links do painel para contato e privacidade; no `single`, também a origem pública que as rotas de sessão do app aceitam. |
| `APP_ZONE_URL` | `web` | Só com `NEXT_PUBLIC_APP_LAYOUT=single`: URL do deploy da `app`, destino dos rewrites da landing. Só de servidor, lida no build. Em dev: `http://localhost:3000`. Vazia ou inválida: build com aviso e os caminhos do painel em 404. |
| `NEXT_PUBLIC_DOCS_URL` | `web` | Link de Documentação no header e no footer da landing, em aba nova (opcional; oculto se vazio). Com o link, a barra completa do header aparece a partir de 1280 px. |
| `CORS_ORIGIN` | `api` | **Lista de origens separada por vírgula** (`https://app.example.com,https://example.com`) autorizadas a chamar a API pelo browser. **Obrigatória em produção**: sem ela (ou com valor vazio) o processo da API imprime `[boot] CORS_ORIGIN is required in production…` e sai com código 1 (`apps/api/instrumentation.ts`). Fora de produção, vazia = `http://localhost:3000,http://localhost:3001`. **Não existe coringa.** Requisição sem header `Origin` (servidor→servidor, prefetch RSC) passa sem cabeçalho de CORS, exceto escrita (`POST`/`PUT`/`PATCH`/`DELETE`) que leva o cookie `access-token` sem `Authorization`: essa recebe `403 AUTH_FORBIDDEN_ORIGIN`. Origem fora da lista também recebe `403 AUTH_FORBIDDEN_ORIGIN`. |

> ⚠️ **Deploy só pela branch `production`**: o `git.deploymentEnabled` dos três `vercel.json` desliga o deploy
> automático de qualquer outra branch, `main` incluída. Publicar é mergear uma PR da `main` na `production`.
> Passos e motivo em [`FORKING.md`](FORKING.md#publicar).

> ⚠️ **Preview deploys** (só para quem liberar uma branch em `git.deploymentEnabled`): o domínio efêmero (`*.vercel.app`) não está em `CORS_ORIGIN` e o browser será recusado. Acrescente a origem do preview à variável do ambiente de preview — mesma armadilha dos *Authorized domains* do Firebase.

### Arranjo, cobrança e sessão · `@repo/next-config` (`packages/next-config/keys.ts`) + `@repo/auth/session`
| Var | App | Para quê |
|-----|-----|----------|
| `NEXT_PUBLIC_APP_LAYOUT` | `api`, `app`, `web` | `split` (default: landing e painel em domínios próprios) \| `single` (o domínio da landing também serve o painel, home em `/{locale}/dashboard`). Mesmo valor nos três. Ver [`docs/AUTH-SSO.md`](AUTH-SSO.md) e "Um domínio só" em [`docs/FORKING.md`](FORKING.md). |
| `NEXT_PUBLIC_PRODUCT_MODE` | `api`, `app`, `web` | Interruptor da cobrança: `subscription` (planos e checkout ligados) \| `simple` (cobrança escondida). Default `subscription`. Não muda a navegação. Ver [`docs/PAYMENTS.md`](PAYMENTS.md). |
| `NEXT_PUBLIC_PRIVACY_CONTACT` | `web` | Endereço publicado como canal de privacidade nas páginas legais. Vazio: o canal cai no formulário de `/contact`, que entrega na caixa de `NEXT_PUBLIC_APP_SUPPORT_EMAIL`. |
| `NEXT_PUBLIC_COMPANY_LEGAL_NAME`, `NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE`, `NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER`, `NEXT_PUBLIC_COMPANY_ADDRESS` | `web` | Bloco "Quem somos" da política e dos termos. Opcionais e gravadas no build. Ver "Dados da empresa nas páginas legais" em [`FORKING.md`](FORKING.md). |
| `NEXT_PUBLIC_DPO_NAME`, `NEXT_PUBLIC_DPO_CONTACT` | `web` | Bloco do encarregado de dados, só na política. Sem o nome, o bloco não aparece. |
| `NEXT_PUBLIC_PRIVACY_UPDATED_AT`, `NEXT_PUBLIC_TERMS_UPDATED_AT` | `web` | Data da última atualização de cada documento, em `AAAA-MM-DD`. Data inválida não aparece. |
| `SESSION_COOKIE_DOMAIN` | `app`, `web` | **Vazio em dev** (cookie host-only em `localhost`, compartilhado entre portas). Em prod: domínio registrável pai (`example.com`) para `app.example.com` + `example.com` compartilharem a sessão. Nunca um public suffix (`vercel.app`). |
| `SESSION_COOKIE_MAX_AGE_DAYS` | `app`, `web` | Duração da sessão em dias (Firebase: ~0.0035–14). Default 5. |
| `SESSION_ABSOLUTE_MAX_AGE_DAYS` | `app`, `web` | Teto absoluto da sessão em dias, contado da autenticação original. Enquanto a aba está aberta o cookie é renovado; passado o teto a renovação é recusada com `AUTH_SESSION_EXPIRED` e o cookie é limpo. Default 30, grampeado entre `SESSION_COOKIE_MAX_AGE_DAYS` e 90. |
| `ONBOARDING_ENABLED` | `app` | Fluxo de onboarding depois do cadastro (nome de exibição e idioma), lido em `apps/app/env.ts`. Vazio ou ausente: ligado. `"false"`: ninguém é desviado e `/onboarding` redireciona para o painel. A API continua gravando o estado inicial em perfis novos, então quem se cadastrar com a variável em `"false"` passa pelo fluxo uma vez se ela voltar a ficar vazia. |

### Marca e SEO · `@repo/next-config` (`packages/next-config/brand.ts`) + `@repo/seo`
Todas opcionais. Vazias ou ausentes, valem os padrões neutros, e valor malformado conta como ausente. São
`NEXT_PUBLIC_*`, gravadas no bundle no build: trocar pede deploy novo. Roteiro completo em
[`FORKING.md`](FORKING.md).

| Var | App | Para quê |
|-----|-----|----------|
| `NEXT_PUBLIC_APP_NAME` | `app`, `web`, `api` | Nome do produto na barra lateral, no painel de entrada, no header/footer da web, no `<title>`/Open Graph, no JSON-LD, nos e-mails e no nome do remetente. Padrão `next-boilerplate`. |
| `NEXT_PUBLIC_APP_LOGO_URL` | `app`, `web`, `api` | URL absoluta `https` e pública do logo (`http` só em `localhost`, `127.0.0.1` ou `[::1]`; qualquer outro `http` é descartado), usada no app, na web e nos e-mails. A origem entra no `img-src` da CSP. Vazia: cada superfície mostra seu ícone genérico. |
| `NEXT_PUBLIC_APP_SUPPORT_EMAIL` | `api` e `web`; `app` por simetria | Na `api`, destino do formulário de contato e linha de suporte no rodapé dos e-mails para usuários. Na `web`, decide se o formulário de `/contact` aparece. Vazia: o formulário mostra o canal como indisponível, a API responde `CONTACT_UNAVAILABLE` e os e-mails saem sem a linha. |
| `NEXT_PUBLIC_APP_AUTHOR` | `app`, `web` | Autor e `publisher` na metadata. Vazio: o nome da marca. |
| `NEXT_PUBLIC_APP_AUTHOR_URL` | `app`, `web` | URL do autor na metadata. |
| `NEXT_PUBLIC_TWITTER_HANDLE` | `app`, `web` | `twitter:creator`. |

### i18n · `@repo/internationalization`
`NEXT_PUBLIC_DEFAULT_LOCALE` (`pt-br` | `en` | `es`, default `pt-br`) — locale usado quando a URL não traz prefixo de idioma. Mesmo valor em `api`, `app` e `web`: a API o lê como idioma dos e-mails enviados a quem não tem preferência gravada.

`NEXT_PUBLIC_LAUNCH_LOCALES` (lista separada por vírgula, vazia = os três) — idiomas que o produto publica. Mesmo valor em `api`, `app` e `web`; o idioma padrão tem de estar na lista, senão o build falha. Ver [`FORKING.md`](FORKING.md) §3.4.

### Stripe — pagamentos · pacote `@repo/payments` (`packages/payments/keys.ts`)
| Var | Obrigatória | Onde obter |
|-----|-------------|-----------|
| `STRIPE_SECRET_KEY` | p/ pagamentos | Stripe Dashboard → Developers → API keys (`sk_...` ou `rk_...`) |
| `STRIPE_WEBHOOK_SECRET` | p/ webhooks | `stripe listen` imprime `whsec_...`, ou Dashboard → Webhooks |

Opcionais: vazias ou ausentes, a API sobe com a cobrança desligada (a aba billing mostra o placeholder e as
rotas de pagamento respondem `PAYMENTS_NOT_CONFIGURED`). Preencha as duas ou nenhuma; com só uma, a API avisa
no boot. Com as duas, a recuperação diária de eventos perdidos também usa `CRON_SECRET`
([`docs/PAYMENTS.md`](PAYMENTS.md), "Eventos perdidos"). Uma chave com prefixo errado (`pk_` como secret, por exemplo) falha a validação. Passo a passo em
[`docs/PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 12.

### Resend — e-mail · pacote `@repo/email` (`packages/email/keys.ts`)
`RESEND_TOKEN` (API key `re_...`) e `RESEND_FROM` (remetente verificado). `RESEND_WEBHOOK_SECRET` (`whsec_...`) é
opcional e liga a situação de entrega ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §3).

O resumo semanal do produto é opcional e nasce desligado: `WEEKLY_DIGEST_RECIPIENTS` na `apps/api`, com até 5
endereços separados por vírgula, liga. Também exige `CRON_SECRET` e `NEXT_PUBLIC_APP_URL`
([`docs/FORKING.md`](FORKING.md), "Ligar o resumo semanal").

Entrar com GitHub e com Microsoft é opcional e nasce desligado: `GITHUB_SIGN_IN_ENABLED="true"` e
`MICROSOFT_SIGN_IN_ENABLED="true"` na `apps/api` ligam cada um. Ligado, o botão aparece no login e no cadastro
da `apps/app` e a API aceita o provedor; desligado (vazio ou ausente), só o Google aparece, como sempre. Em
projeto real o provedor também precisa estar ligado no Firebase, com o app OAuth de cada um
([`docs/PRE-PRODUCTION.md`](PRE-PRODUCTION.md), "Login com GitHub e Microsoft"). Com o emulador, o popup simula
qualquer provedor sem app OAuth.

Entrar com link por e-mail é opcional e nasce desligado: `EMAIL_LINK_SIGN_IN_ENABLED="true"` na `apps/api` liga.
Exige as duas variáveis acima e `NEXT_PUBLIC_APP_URL` na API; sem elas a opção não aparece no login. Em projeto
real também exige o "Link de e-mail" ativo no Firebase e o domínio da app autorizado
([`docs/PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 15). Com o emulador, o código do link aparece em
`GET http://127.0.0.1:9099/emulator/v1/projects/demo-next-boilerplate/oobCodes`.

A recusa de senha vazada é ligada por padrão e não pede chave: a `apps/api` consulta o Pwned Passwords a cada senha nova, e `PWNED_PASSWORDS_ENABLED="false"` desliga. A lista local de senhas comuns vale sempre. Com o emulador de Auth a consulta é pulada, então uma senha vazada aceita na sua máquina pode ser recusada em produção.

A verificação em duas etapas (código de app autenticador + 10 códigos de recuperação) é opcional e nasce
desligada: `AUTH_SECOND_FACTOR_KEY` na `apps/api`, com 32 bytes em base64 (`openssl rand -base64 32`), liga.
Vazia, ausente ou malformada, a aba Segurança não mostra o painel e o login é o de sempre. A mesma chave cifra
os segredos guardados, então trocá-la invalida o fator de quem já tinha ligado
([`docs/PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 21). Em desenvolvimento, gere uma chave só para o
`.env.local` da API; o emulador basta, nada precisa ser ligado no Firebase.

### Arcjet — segurança · pacote `@repo/security` (`packages/security/keys.ts`)
`ARCJET_KEY` (opcional para dev; recomendado em produção).

Com a `ARCJET_KEY`, a landing bloqueia robôs e deixa passar quatro categorias: buscadores, prévias de link,
monitoramento e robôs de IA (`CATEGORY:AI`), para a landing poder ser lida e citada por assistentes de IA, como o
`robots.txt` já permite. Para bloquear os robôs de IA, tire `"CATEGORY:AI"` da lista em `apps/web/proxy.ts` e
acrescente as regras correspondentes ao `robots.txt`.

### CSP da landing · só na `apps/web`
`CSP_ENFORCEMENT_ENABLED` (opcional). Com `"true"` o navegador bloqueia o que a política da landing proíbe; vazia, só
relata. Os relatos vão para `<NEXT_PUBLIC_API_URL>/csp-reports` e aparecem no log da API como `csp-violation`. O
`.env.example` da `web` traz `NEXT_PUBLIC_API_URL` vazia, então a landing local não anuncia destino até você preenchê-la.
Como ler e quando ligar: [`docs/PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 10.

### Coletor de erro (opcional) · `@repo/shared` (`packages/shared/utils/helpers/errorCollector.ts`)
`SENTRY_DSN` nos três apps: DSN de um coletor compatível com o Sentry (Sentry, GlitchTip). Vazia ou ausente,
o erro de servidor fica só no stdout, como antes. Preenchida com algo que não é DSN, o envio fica desligado e
a API avisa no boot. A tela que quebra no navegador também chega ao coletor, passando pela API. `app` e `web` leem a
variável no build para saber se enviam, então ligar ou desligar o coletor exige deploy novo das duas. Passos de produção em [`docs/PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 11.

### Analytics (opcional) · `@repo/analytics`
`NEXT_PUBLIC_GA_MEASUREMENT_ID` (Google Analytics). Opcional; deixe vazio para desligar.

### Geração com IA (opcional) · só na `apps/api`
A IA liga com `AI_API_KEY` e `AI_MODEL` preenchidas. O nome do modelo vem da lista do provedor. Com uma das duas
vazia, a API responde `503 AI_NOT_CONFIGURED`, o exemplo some do `playground` e o boot avisa qual falta.

| Variável | Vazia significa |
|---|---|
| `AI_API_KEY` | IA desligada |
| `AI_MODEL` | IA desligada |
| `AI_BASE_URL` | AI Gateway da Vercel (`https://ai-gateway.vercel.sh/v1`) |
| `AI_CREDIT_COST` | não debita créditos |
| `AI_DAILY_LIMIT` | 50 gerações por pessoa por dia UTC |

**Trocar de provedor.** A API chama `POST {AI_BASE_URL}/chat/completions`, no formato Chat Completions da OpenAI,
com `max_completion_tokens` e `stream_options`. A chave vai para o host configurado: quem tem chave de outro
provedor precisa preencher `AI_BASE_URL`, senão ela é enviada ao AI Gateway. Só `https` é aceito, e `http` apenas em
`localhost`. A compatibilidade de cada provedor é com quem liga conferir; a da Anthropic, pela própria documentação,
não é recomendada para produção.

**Limites.** Cada pedido aceita 4.000 caracteres de entrada, 2.048 tokens de saída e 60 segundos. O teto diário é
por conta e conta também a tentativa que teve o crédito devolvido. A recusa por falta de saldo não conta. O teto não
impede cadastro em massa: o limite do projeto é o orçamento no painel do provedor.

**Quem vê o exemplo.** O `playground` aparece para toda conta comum, em todo ambiente. Um fork que liga a IA e mantém
a página deixa qualquer conta gerar, dentro do teto e dos créditos.

O texto digitado sai para o provedor. Atualize [`SUBPROCESSORS.md`](SUBPROCESSORS.md), [`ROPA.md`](ROPA.md) e a
política de privacidade. Para produção, [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 26.

### Conferir o ambiente

```bash
pnpm run env:doctor                # o que o Next leria em desenvolvimento
pnpm run env:doctor --production   # regras de produção
```

O comando lê os arquivos de ambiente dos três apps, lista cada problema com o app, a variável e a correção, e
mostra cada recurso opcional como ligado, desligado ou incompleto. Ele não escreve em arquivo nenhum e não
imprime valor de variável.

| Opção | O que faz |
|-------|-----------|
| `--production` | Lê `.env.production.local`, `.env.local`, `.env.production` e `.env`, exige o que é obrigatório em produção e recusa endereço local, emulador ligado e projeto `demo-` |
| `--api=`, `--app=`, `--web=` | Lê só o arquivo indicado para aquele app |
| `--connection` | Testa Firebase, Stripe e Resend com as credenciais dos arquivos, em chamadas de leitura |

O código de saída é 0 sem erro, 1 com erro (inclusive conexão recusada) e 2 para opção desconhecida ou arquivo
que não existe. Aviso não muda o código.

O diagnóstico lê só os arquivos. No Next, uma variável definida no terminal vence o arquivo; o comando avisa
quais são, pelo nome.

As regras de formato vêm dos `env.ts` e `keys.ts`. O que eles não dizem (obrigatória em produção, mesmo valor
entre apps) está em `scripts/env-doctor/rules.mjs`: variável nova precisa de uma entrada lá, e o teste falha
com o nome dela.

## Rodando

O caminho local padrão são **três comandos**, em dois terminais — sem conta no Google e sem tocar em dado real:

```bash
pnpm emulators   # terminal 1: Auth + Firestore + Storage emulados (deixe rodando)
pnpm seed        # terminal 2: popula o estado inicial
pnpm dev         # terminal 2: todos os apps (3000/3001/3002/3003)
```

Detalhes, credenciais do seed e como sair do emulador: [Emulador do Firebase](#emulador-do-firebase-caminho-local-padrão).

Isso sobe o arranjo `split` (landing em `3001`, painel em `3000`). Num fork, o `pnpm fork:setup`
([`FORKING.md`](FORKING.md), "Preparar o fork") cria os três `.env` a partir do kickoff, já no arranjo escolhido.
Para subir o `single` à mão, com a landing e o painel em `localhost:3001`, ajuste o `.env` de cada app com as
variáveis da seção "Um domínio só" do [`FORKING.md`](FORKING.md) (`NEXT_PUBLIC_APP_LAYOUT=single` nos três,
`APP_ZONE_URL=http://localhost:3000` e `NEXT_PUBLIC_API_URL=http://localhost:3002` na web,
`NEXT_PUBLIC_WEB_URL` e `NEXT_PUBLIC_APP_URL` em `http://localhost:3001` no app e `NEXT_PUBLIC_APP_URL` igual na
api) e rode `pnpm dev`. O hot reload do painel pode não passar pelo `3001`; recarregue a página se ela não
atualizar sozinha.

```bash
pnpm --filter app dev             # só um app
pnpm --filter api dev:with-stripe # API (3002) + encaminhamento de webhooks Stripe
```

Portas: `app` 3000 · `web` 3001 · `api` 3002 · `email` 3003 · emulador Auth 9099 · Firestore 8080 ·
Storage 9199 · UI do emulador 4001. O `emulators:start` também reserva **4400** (hub), **4500** e **9150** — não são
configuráveis pelo `firebase.json` e entram na conta de "porta ocupada derruba tudo".

## CI — GitHub Actions

O pipeline vive em [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). São dez jobs:

| Job | Quando roda | Executa | Teto |
|-----|-------------|---------|------|
| `verify` | toda PR e todo push em `main` | `pnpm turbo run lint typecheck test test:emulator` | 25 min |
| `secrets` | toda PR e todo push em `main` | Gitleaks `8.30.1` sobre os commits novos (ver [Varredura de segredo](#varredura-de-segredo)) | 5 min |
| `audit` | toda PR e todo push em `main` | `pnpm audit --prod --audit-level=high` (ver [Auditoria de dependências](#auditoria-de-dependências)) | 5 min |
| `changes` | toda PR e todo push em `main` | decide se o diff alcança o produto (ver abaixo) | 5 min |
| `e2e` | quando `changes` diz que sim | `pnpm e2e` (ver [Testes E2E](#testes-e2e-playwright)) | 25 min |
| `coverage` | quando `changes` diz que sim | `pnpm coverage` e o resumo por workspace no sumário do job | 25 min |
| `visual` | PR que mexe na aparência (ver [Comparação visual](#comparação-visual-do-design-system)) | `pnpm visual` e o resumo seção por variação | 25 min |
| `visual changed, see the report` | quando `visual` achou diferença | um aviso com as seções que mudaram | 5 min |
| `generator` | quando `changes` diz que sim | `pnpm crud:check`: gera recursos numa cópia e roda lint, typecheck e test | 25 min |
| `firebase-deploy` | push em `main`, com identidade configurada e `verify`, `e2e`, `secrets` e `audit` verdes | publica regras e índices do Firebase ([`FORKING.md`](FORKING.md#publicar-regras-e-índices-pelo-ci)) | 10 min |

| Item | Valor |
|------|-------|
| Dispara em | toda `pull_request` (qualquer branch alvo) e todo `push` em `main` |
| Node / pnpm | lidos do repositório: `.nvmrc` (`22.12.0`) e `packageManager` (`pnpm@10.19.0`) |
| Cache | store do pnpm, via `actions/setup-node` com chave no `pnpm-lock.yaml` (o `firebase-deploy` não usa, de propósito); no `verify` e no `e2e`, os JARs do emulador (chave no `pnpm-lock.yaml` e no `firebase.json`); no `e2e`, também o Chromium do Playwright |
| Secrets | nenhum obrigatório; `firebase-deploy` usa a identidade do fork, se houver |
| Concorrência | em PR, a execução anterior é cancelada; na `main`, a nova espera a que está rodando e substitui a que estiver na fila, então um commit intermediário pode ficar sem execução própria |
| Actions | pinadas pelo SHA do commit, com a versão em comentário (`@<sha> # v7.0.1`). O Dependabot (`.github/dependabot.yml`) atualiza SHA e comentário juntos, uma vez por semana |

O `changes` pula `e2e`, `coverage` e `generator` numa PR que só mexe em `docs/`, `specs/`, `.claude/` ou
arquivos `.md`. Qualquer outro arquivo liga os três, inclusive `packages/auth`, o `pnpm-lock.yaml` ou o `firebase.json`, que
quebram o login sem tocar `apps/`. Push em `main` roda sempre. Job pulado por `if` conta como sucesso para
check obrigatório, então exigir `e2e` não trava PR de documentação.

O `changes` também publica a saída `visual`, que liga o job `visual` só em `pull_request` e só quando o diff toca
`packages/design-system/`, o CSS ou o layout da `app`, o playground e seus textos,
`apps/app/shared/components/ui/`, a suíte visual, a config do Playwright, o `package.json` do `apps/e2e` ou o
próprio `ci.yml`. Testes em `__tests__/` e o `pnpm-lock.yaml` não ligam. Em push na `main` o job não roda.

Consequências que valem entender antes de mexer:

- **A mesma linha roda os testes de `scripts/`** (`//#test:scripts`, com `node --test`), como dependência do
  `test:emulator`. Para rodar só eles: `pnpm test:scripts`. Entre eles estão os do relatório de atualização do
  fork (`pnpm core:status`, [`docs/FORKING.md`](FORKING.md#atualizar-a-partir-do-core)).
- **Dependência sem uso reprova.** O `lint` do turbo depende do `//#unused` (`pnpm unused`, com o Knip e o
  `knip.jsonc` da raiz). Reprovam a dependência declarada que ninguém importa, o pacote ou binário usado sem
  declarar, o pacote de `devDependencies` importado por código de produção e o import que não resolve. Arquivo e
  export sem uso aparecem como aviso, porque vários são superfície para os forks. Pacote carregado pelo nome, sem
  import, entra no `knip.jsonc` com o motivo num comentário. Três usos sem declaração passam: `@repo/*` importado só
  num arquivo de teste, `server-only` em workspace que declara o `next` (o Knip o dá como fornecido pelo Next) e
  `tailwindcss` importado só por CSS.
- **O comando é o mesmo dos dois lados.** `pnpm turbo run lint typecheck test test:emulator` roda igual no
  seu terminal e no runner. Nada de lint só do diff no CI: isso reintroduz o "passa aqui, quebra lá".
- **`test:emulator` é o único gate que precisa de Java.** Por isso o `verify` instala o Temurin 21. Ele não
  entra no `build`, que depende só de `test`, então o deploy na Vercel continua sem Java.
- **`build` está fora de propósito.** `apps/api` exige `FIREBASE_ADMIN_PROJECT_ID`, `_CLIENT_EMAIL` e
  `_PRIVATE_KEY` para buildar; incluí-lo obrigaria a configurar segredos e um clone limpo deixaria de rodar
  o pipeline. O build continua sendo verificado onde ele roda de verdade: localmente e na Vercel.
- **`--frozen-lockfile` é um gate de graça.** Mexeu num `package.json` sem rodar `pnpm install`? A PR fica
  vermelha na instalação. Commite o `pnpm-lock.yaml` junto.
- **Fork privado paga o `e2e` em minutos de Actions.** O `e2e` sobe emulador, três servidores `next dev` e
  um navegador, e é o job de teto mais alto (25 min). O `verify` também sobe os emuladores de Firestore e
  Storage para o `test:emulator`, e o primeiro run baixa o JAR de rules do Storage. Repositório público não
  paga.

### Varredura de segredo

O job `secrets` baixa o binário do Gitleaks do release oficial e confere o SHA-256 contra o valor fixado no
próprio workflow, sem action de terceiro e sem chave de licença. Ele varre só os commits que a PR traz (ou
o push, na `main`), não o histórico inteiro: o histórico do repositório de referência já tem uma chave
apontada pelo secret scanning do GitHub, e uma varredura completa reprovaria o primeiro push de todo fork.
Para subir de versão, troque `GITLEAKS_VERSION` e `GITLEAKS_SHA256` juntos, com o valor do arquivo
`gitleaks_<versão>_checksums.txt` do release. O Dependabot não enxerga esse download.

Para rodar localmente antes de abrir a PR, com o binário numa pasta temporária fora do repositório. Os três
comandos usam o modo `git` do job, que só analisa linhas adicionadas; arquivo novo só aparece no diff depois
de `git add` (ou `git add -N`):

```bash
gitleaks git --redact --no-banner --log-opts="origin/main..HEAD" .   # commits da branch
gitleaks git --redact --no-banner --pre-commit --staged .            # o que está no índice
gitleaks git --redact --no-banner --pre-commit .                     # o que mudou fora do índice
```

Para um falso positivo, use o comentário `gitleaks:allow` na linha, como o token fictício de
`packages/auth/__tests__/serverErrorLogging.test.ts`. O comentário não alcança um commit que já subiu sem ele:
nesse caso, libere o valor exato no `.gitleaks.toml`, que hoje tem só valores falsos de teste.
Um `.gitleaksignore` não serve para o job: no modo `git` a impressão digital inclui o SHA do commit, que
muda no rebase e no squash do merge, e o próximo commit que tocar a linha gera outra. Um segredo de verdade não se resolve assim: revogue a chave
no provedor e reescreva a branch antes do merge.

### Auditoria de dependências

O job `audit` roda `pnpm audit --prod --audit-level=high`, que lê o `pnpm-lock.yaml` e não instala nada.
Reprova a PR com vulnerabilidade alta ou crítica numa dependência de produção. Como o comando consulta o
registro na hora, uma CVE publicada hoje pode deixar vermelha uma PR que não mexeu em dependência.

O caminho é atualizar a dependência. Quando não há versão corrigida, ou o alerta não se aplica ao uso que o
produto faz, registre a exceção em `pnpm.auditConfig.ignoreGhsas` no `package.json` da raiz, com uma chave
`audit-exception.<pacote>` no bloco `"//"` dizendo por que não se aplica e a data de revisão. O exemplo que
já está lá (`@grpc/grpc-js`) mostra o formato.

### Runbook — branch protection (ação manual no GitHub)

Workflow é arquivo versionado; **required check não é**. Um fork clona `.github/workflows/` mas nasce sem
nenhuma proteção — o CI apenas sinaliza, e nada impede um push direto em `main` ou `production`. Para que a verificação
bloqueie o merge, alguém precisa ligar isto **uma vez por repositório**:

1. Abra uma PR qualquer e deixe o workflow rodar ao menos uma vez — o GitHub só lista um check depois de
   tê-lo visto executar.
2. `Settings` → `Branches` → `Add branch ruleset` (ou `Add rule` no modelo clássico), alvos `main` e `production`.
3. Marque:
   - **Require a pull request before merging** — é o que fecha o push direto em `main`.
   - **Require status checks to pass before merging** e, na busca, selecione **`verify`**, **`e2e`**,
     **`secrets`** e **`audit`** (o `name:` de cada job). Um check só aparece na busca depois de ter rodado
     numa PR (passo 1). Não exija `changes`, `coverage`, `visual` nem `visual changed, see the report`: o primeiro só decide e os
     outros são informativos. Se aparecerem checks com nome
     parecido, confira que vieram do workflow `CI`.
   - **Require branches to be up to date before merging** (só na `main`; na `production` ela pediria trazer de
     volta o merge commit da publicação anterior) — evita o merge que passa isolado e quebra a
     `main` combinado com outro PR.
4. Deixe **Allow force pushes** e **Allow deletions** desmarcados.
5. Se o repositório usa administradores que também abrem PR, marque **Do not allow bypassing the above
   settings** — sem isso a proteção é uma sugestão.

Confira ao final abrindo uma PR com um erro deliberado (um `console.log` basta, o Biome trata como erro):
o botão de merge tem de ficar bloqueado.

> Enquanto isso não estiver ligado, a regra de nunca commitar em `main` é garantida só pelo hook local
> `.claude/hooks/block-protected-branch-write.sh`, que não existe num clone sem o ferramental de IA.

## Testes E2E (Playwright)

A suíte vive em `apps/e2e` e percorre, num Chromium de verdade e contra o emulador, os fluxos que todo fork
herda: cadastro com onboarding, login (comum, admin, senha errada, deep link com `?redirect=`), CRUD de
`entity`, troca de painel do admin, usuário comum barrado no `/admin`, o CTA de cadastro da landing, a saída
entre apps (sair na landing encerra a sessão da app, e sair na app encerra a da landing) e o fluxo da
equipe (convite, aceite, transferência de propriedade e saída do antigo dono). Membros e convites ficam ligados
(`NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"`) na `api` e na `app` da suíte inteira; o modo B2C, com a
variável vazia, fica com os testes de unidade. A suíte não tem provedor de e-mail, então o convite é gravado direto
no emulador com um token conhecido (`apps/e2e/support/firestoreEmulator.ts`) e a emissão pela tela fica com os
testes de rota. Nas
telas percorridas ela roda o axe e falha em violação `critical` ou `serious`.

A suíte tem dois projetos. O `chromium` roda tudo em desktop. O `mobile` (Chromium com o perfil do Pixel 7 e
viewport de 390 × 844) roda só os fluxos que um visitante precisa completar no celular: landing, login,
cadastro com onboarding e CRUD de `entity`. No celular, cada `expectAccessible` também reprova a rota que rola
na horizontal (`scrollWidth` do documento maior que o `clientWidth`, critério 1.4.10 da WCAG).

É rede de regressão. Ela não julga tema, alinhamento nem idioma (roda só em `pt-br`, no tema claro, e o celular
só a 390 px), então não substitui a passada com `agent-browser` numa entrega de front-end.

### Rodar local

Precisa do JDK 21 no `PATH` (ver [Pré-requisitos](#pré-requisitos)) e, na primeira vez, do navegador:

```bash
pnpm --filter e2e exec playwright install chromium
pnpm e2e                          # sobe emulador + api/app/web, roda o seed e a suíte
pnpm --filter e2e e2e --project=mobile   # só os fluxos críticos a 390 px (mais o setup)
pnpm --filter e2e e2e:report      # abre o relatório HTML da última execução
```

O `pnpm e2e` sobe tudo sozinho e derruba ao terminar. As portas 3000, 3001 e 3002 precisam estar livres: a
suíte nunca reaproveita um `app`, `web` ou `api` já de pé, porque um `pnpm dev` aberto pode estar lendo o
`.env` local. Se uma delas estiver ocupada, o erro nomeia a porta. Para rodar mesmo assim, troque as três
portas da suíte:

```bash
E2E_APP_PORT=3100 E2E_WEB_PORT=3101 E2E_API_PORT=3102 pnpm e2e
```

Sem essas variáveis, valem 3000/3001/3002. O emulador é a exceção: se já houver um no ar, a suíte usa esse.
Em qualquer caso o projeto `setup` roda o seed no começo, e o estado do emulador volta ao de
[Estado que o `pnpm seed` cria](#estado-que-o-pnpm-seed-cria).

A primeira execução é lenta: o `next dev` compila cada rota na primeira requisição, e o `setup` visita as
rotas da suíte antes dos testes para pagar esse custo uma vez só.

### Por que a suíte ignora o seu `.env`

O ambiente de cada servidor é montado a partir do `.env.example` do app (`apps/e2e/support/stackEnv.ts`).
Toda chave que só existe nos arquivos `.env*` locais vai vazia, as credenciais do Firebase e a `ARCJET_KEY`
vão vazias, e o bloco do emulador (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`,
`NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST`, project id `demo-next-boilerplate`) é forçado. Como o Next lê
`process.env` antes dos arquivos, o valor vazio vence o do `.env`. Antes de subir qualquer servidor, a config
confere o resultado com a mesma regra do seed (`apps/api/scripts/emulatorTarget.mjs`) e recusa se ele puder
alcançar um projeto real.

A suíte liga equipe e cobrança por conta própria, com chaves fictícias. Nenhum teste pode depender de uma
resposta da Stripe: os que abrem a aba de cobrança respondem o catálogo no navegador.

### Evidência no CI

O job `e2e` publica o artefato `e2e-evidence` quando falha: `playwright-report/` (relatório HTML) e
`test-results/`, com trace, vídeo e screenshot de cada teste que falhou. O trace abre em
`pnpm --filter e2e exec playwright show-trace <trace.zip>` e mostra rede e console do momento da falha.

No CI, cada teste tem uma segunda tentativa, e um teste que só passa nela reprova o job
(`failOnFlakyTests`). O relatório marca esse teste como `flaky`, o que separa "quebrou" de "passa quase
sempre". Espera fixa (`waitForTimeout`) não entra na suíte: toda espera é asserção.

### Acessibilidade e a allowlist

A allowlist está vazia: toda violação `critical` ou `serious` do axe reprova a suíte. Exceção nova só entra
para defeito dentro de biblioteca de terceiros que o repositório não consegue corrigir, com link para o
problema na origem no campo `reason`. Defeito em componente do repositório se corrige no componente.

As exceções do axe ficam em `apps/e2e/a11y/allowlist.ts`. Cada entrada tem rota, regra, um seletor CSS
escrito à mão que o elemento precisa casar e o motivo. O seletor não é o que o axe imprime: aquele é montado
a partir de classes e ids gerados e muda a cada ajuste de estilo. Uma exceção cobre só aquela regra naquele
elemento daquela rota, então um campo novo sem rótulo na mesma tela continua reprovando.

Entrada que não casa mais nada aparece como anotação `a11y-stale-exception` no relatório, sem reprovar;
remova-a. Corrigiu o componente? Tire a exceção no mesmo PR. Violação `minor` e `moderate` não reprova e fica
no anexo JSON de cada teste.

### Lighthouse da landing

```bash
pnpm --filter web build           # o comando mede só build de produção
pnpm lighthouse                   # sobe next start na 3001, mede e derruba
pnpm lighthouse --url "$WEB"      # mede um servidor já de pé (preview da Vercel, por exemplo)
```

O `pnpm lighthouse` mede home, preços e contato em `pt-br` (`--locale en` ou `es` troca o idioma) com o
Lighthouse 12.8.2 em perfil mobile, baixado pelo `npx` na primeira execução. Ele usa o Chromium do Playwright,
o mesmo do `pnpm e2e`, a menos que `CHROME_PATH` aponte para outro navegador. A tabela com o veredito de cada
métrica, nos limiares da [parte 3 da entrega](delivery/03-product-quality.md#34-desempenho-pagespeed),
sai no terminal e em `apps/e2e/lighthouse-results/summary.md`, junto dos JSON brutos (pasta fora do Git).

A medição é de visitante, que é o caso do tráfego da landing. O cabeçalho lê a sessão com uma requisição
`GET /api/auth/session` depois que a página fica ociosa; sem cookie ela responde `200 { "data": null }` sem
chamar a API, então não gera erro de console nem muda o layout.

É medição, não gate: pontuação abaixo da meta termina com código 0. O código 1 fica para erro de execução,
como página que o Lighthouse não conseguiu medir, build ausente ou porta ocupada (use `--port`). O Lighthouse
13 exige Node 22.19 ou mais novo, e o repositório fixa `22.12.0` no `.nvmrc`; por isso a versão fica em 12.8.2.

## Comparação visual do design system

O `pnpm visual` fotografa cada seção do playground (`/pt-br/playground`) e compara com as imagens versionadas em
`apps/e2e/visual/references/`. São três variações por seção: `light` (desktop claro, 1280 px), `dark` (desktop
escuro) e `mobile` (claro, 390 px). Os ids das seções vêm do `page.tsx` do playground, então uma seção nova entra
sozinha e falha até ganhar a imagem de referência.

Precisa do Docker ligado, do JDK 21 e das portas 3000, 3001, 3002 e 3030 livres (`VISUAL_BROWSER_PORT` troca a
última). O navegador roda na imagem oficial do Playwright em `linux/amd64`, a mesma no seu computador e no CI; os
servidores e emuladores rodam no host, como no `pnpm e2e`. A primeira execução baixa a imagem, de quase 1 GB.

| Comando | Faz |
|---------|-----|
| `pnpm visual` | compara |
| `pnpm visual:update` | regrava só as referências que mudaram |
| `pnpm --filter e2e visual --project=dark -g ds-button` | recorta por variação e seção |
| `pnpm --filter e2e visual:report` | abre o relatório HTML, com referência, captura e diferença |

Mudança de aparência intencional: rode `pnpm visual:update`, olhe as imagens alteradas e commite junto com o
código. Imagem gerada sem o contêiner não serve de referência.

No CI, a diferença não bloqueia o merge. O job `visual` fica verde, escreve a tabela no sumário, sobe o artefato
`visual-diff` e o check `visual changed, see the report` lista as seções. O job fica vermelho quando a suíte não
conseguiu comparar. Sem Docker, baixe o artefato e copie cada `-actual.png` para
`references/<variação>/<id>.png`.

O que a comparação não cobre: menus, diálogos e tooltips abertos, os idiomas `en` e `es`, o tema escuro em largura
de celular e o conteúdo de `panel-navbar-controls`, que sai vazia porque a suíte entra como usuário comum. Também fica
de fora seção declarada em outro arquivo que não o `page.tsx`: hoje é só a `feature-flag`, de `FeatureFlagSection.tsx`,
que nasce desligada.

O contêiner do navegador sai junto com a execução, inclusive quando ela falha, estoura o
`--global-timeout` ou é morta. Se a porta 3030 aparecer como ocupada, outra execução está usando o
contêiner (em outra worktree, por exemplo) ou ele sobrou de uma versão anterior da suíte. Ache-o com
`docker ps --filter publish=3030`. Pare com `docker stop <id>` se ninguém estiver usando, ou rode com outra
porta em `VISUAL_BROWSER_PORT`.

Fork que apagar o playground remove também `apps/e2e/visual/`, os jobs `visual` e `visual-changed`, a saída
`visual` do `changes`, os scripts `visual*`, os testes `apps/e2e/__tests__/visual*.test.ts` e a entrada `e2e#test`
do `turbo.json`.

## Cobertura

```bash
pnpm coverage                      # roda todos os workspaces numa execução só, com v8
node scripts/coverage-summary.mjs  # tabela markdown por workspace, a partir do resumo gerado
```

O `vitest.config.mts` da raiz lista os configs de `apps/*` e `packages/*` como `projects`. Relatório por
workspace não soma, então o número consolidado sai dessa execução única. A saída fica em `coverage/`
(`coverage-summary.json` e `index.html`). Arquivo que nenhum teste importa conta como 0%. `apps/e2e` roda os
próprios testes, mas fica fora da medição.

Não há limiar. O job `coverage` do CI publica a tabela no sumário da execução e o relatório como artefato,
e só falha quando um teste falha.

`@vitest/coverage-v8` está fixado em `4.0.3` porque exige exatamente a mesma versão do `vitest`. Quem
atualizar o `vitest` atualiza os dois juntos.

## Conductor (workspaces paralelos)

O repo traz [`.conductor/settings.toml`](../.conductor/settings.toml), então cada workspace novo já nasce
pronto para os agents rodarem typecheck, testes, lint e subir os apps:

| Config | Efeito |
|--------|--------|
| `file_include_globs` | Copia os gitignored necessários para o workspace: `apps/*/.env`, `.env` da raiz e os arquivos locais do Claude. **Sem os `.env`, o front não fala com a API e o Firebase não inicializa.** |
| `scripts.setup` | `pnpm install` na criação do workspace (root + `apps/*` + `packages/*`). |
| `scripts.archive` | Remove todo `node_modules` do worktree antes de arquivar (~2 GB por workspace). |
| `scripts.run_mode` | `nonconcurrent`: as portas são fixas nos scripts `dev` e os apps se referenciam por `NEXT_PUBLIC_*_URL`, então **um workspace roda de cada vez**. |
| `scripts.run.*` | Botão Run: `dev` (todos), `app`, `web`, `api`, `test`, `check`. |

⚠️ Conductor só passa a refletir o `settings.toml` **depois que ele chega à branch default no remoto**
(`origin/main`). Antes disso, para valer já: copie o arquivo para `.conductor/settings.local.toml` no
diretório raiz do repositório (`~/next-boilerplate/`) — essa cópia é pessoal, não versionada, e tem
precedência. **Apague-a depois do merge**, ou ela continuará sobrepondo o arquivo compartilhado.

Para rodar dois workspaces em paralelo seria preciso parametrizar as portas (`$CONDUCTOR_PORT`) nos
scripts `dev` **e** nas URLs cruzadas de cada `.env` — hoje não é suportado.

## Firestore

- O modelo de dados (coleções `user`, `entity`, …) é acessado **só** pela API, que se autentica com a service account via Admin SDK e por isso **ignora** as security rules. O arquivo de rules ([`firestore.rules`](../firestore.rules)) está escrito em `deny-all`. Contexto em [`docs/SECURITY.md`](SECURITY.md).
- ⛔ **Escrito no arquivo ≠ publicado.** Enquanto o `deploy` abaixo não rodar, qualquer pessoa com a chave pública do projeto lê e grava a base direto, ignorando os guards da API. Publicar é obrigatório em todo ambiente, inclusive dev.
- Provisione o Firestore no Firebase Console (modo de produção) e publique rules **e** índices. ⛔ Os índices levam junto a retenção: em base que já tem dados, a primeira publicação apaga o que já venceu, sem volta. Leia antes [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §1.15. O CI faz isso a cada merge na `main` quando há
  identidade configurada ([`FORKING.md`](FORKING.md#publicar-regras-e-índices-pelo-ci)). À mão:

```bash
npx -y firebase-tools@latest deploy --only firestore:rules
npx -y firebase-tools@latest deploy --only firestore:indexes   # projeto com faturamento
npx -y firebase-tools@latest deploy --only storage             # só com Storage ativado
```

As regras vão primeiro e sozinhas: no mesmo comando, um erro nos índices impede a ativação das regras novas. Sem
faturamento, troque a segunda linha por `pnpm firestore:indexes:free-plan --project <id>`.

- Os índices compostos das consultas atuais estão em [`firestore.indexes.json`](../firestore.indexes.json). Sem eles, as listagens paginadas respondem 503 `PAGINATION_INDEX_MISSING` ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §1.1). O arquivo também declara a retenção, em `fieldOverrides`. Para consulta nova, `pnpm --filter api test` já imprime a entrada que falta no arquivo. Se mesmo assim o projeto responder `FAILED_PRECONDITION … requires an index`, a mensagem do Firestore nomeia o índice exato: acrescente a entrada ao arquivo e republique.

### Projeto alvo — `.firebaserc` é versionado

O [`.firebaserc`](../.firebaserc) na raiz é **versionado** e seu `default` aponta para o projeto de referência deste boilerplate. Isso encurta os comandos (sem `--project`) e mantém o project id num lugar só.

**Um fork não deve rodar `firebase use <id>`**: esse comando **reescreve um arquivo versionado**, deixando o `git status` sujo para sempre ou forçando um commit do id próprio por cima. Use uma das duas saídas:

- `npx -y firebase-tools@latest deploy --project <id-do-fork> --only firestore:rules` e depois o mesmo com `--only firestore:indexes`. O flag **sobrepõe** o `default` sem tocar no arquivo. **Recomendado.**
- `npx -y firebase-tools@latest use --add` — grava um **alias** nomeado ao lado do `default`, o que ao menos torna a mudança intencional e revisável no diff.

## Emulador do Firebase (caminho local padrão)

Os `.env.example` já vêm apontados para os emuladores. Copiando-os, o stack inteiro roda **local, offline,
sem conta no Google e sem tocar em dado real** — o service account do Firebase só é necessário para publicar.

```bash
cp apps/api/.env.example apps/api/.env
cp apps/app/.env.example apps/app/.env
cp apps/web/.env.example apps/web/.env

pnpm emulators   # terminal 1 — deixe rodando; Ctrl+C encerra e descarta o estado
pnpm seed        # terminal 2
pnpm dev         # terminal 2
```

### Estado que o `pnpm seed` cria

Todas as contas usam a senha **`demo1234`**.

| e-mail | papel | o que mostra |
|--------|-------|--------------|
| `admin@example.com` | admin | área `/admin`, com o resumo de cobrança preenchido |
| `user@example.com` | comum | 4 `entity` (um de cada tipo + um desabilitado) e 25 notificações |
| `user2@example.com` | comum | 2 `entity` de outro dono, sem notificações. Servem para testar posse: abrir um registro deles logado como `user@example.com` tem de dar 404 |
| `billing-active@example.com` | comum | assinatura ativa do plano Pro |
| `billing-past-due@example.com` | comum | plano Starter com o aviso de pagamento pendente |
| `billing-trial@example.com` | comum | plano Pro em teste grátis por mais 10 dias |
| `billing-canceled@example.com` | comum | assinatura encerrada, de volta à lista de planos |
| `credits@example.com` | comum | 85 créditos, o extrato, um pacote pago e outro estornado |
| `team-owner@example.com` | comum | dono de uma equipe com um membro e um convite pendente |
| `team-member@example.com` | comum | membro dessa equipe |

O convite pendente é para `invited@example.com`, que não tem conta. Ele aparece para o dono e pode ser
cancelado, mas não pode ser aceito, porque o seed descarta o token. As contas de cobrança e de equipe só
mostram o que a tabela diz depois do passo abaixo.

**`pnpm seed` apaga e repovoa**: reset e seed são o mesmo comando, então rodá-lo duas vezes devolve
exatamente o mesmo estado, sem duplicata. O estado vive **só** nos emuladores e morre com o processo —
não há `--import`/`--export-on-exit` de propósito, para que o ponto de partida seja sempre o mesmo.

Essas credenciais são seguras porque não existem fora daqui: o seed **recusa rodar** se os hosts do
emulador não estiverem preenchidos, ou se o project id não começar com `demo-`.

### Ligar cobrança e equipe com as contas do seed

Cobrança e equipe vêm desligadas. Para ver as contas nesses estados sem conta na Stripe, preencha:

```bash
# apps/api/.env
STRIPE_SECRET_KEY="sk_test_emulator_only"
STRIPE_WEBHOOK_SECRET="whsec_emulator_only"
NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"

# apps/app/.env
NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"
```

Reinicie o `pnpm dev`. Com `NEXT_PUBLIC_PRODUCT_MODE="simple"` a cobrança continua escondida.

⛔ Use esses dois valores só com o emulador, nunca no `.env.example`, num preview ou em produção. A Stripe recusa
a `sk_test_emulator_only`, mas a `whsec_emulator_only` funciona: a API aceita qualquer evento de webhook assinado
com ela. Como o valor é público, num ambiente publicado qualquer pessoa poderia se dar assinatura e créditos. O
`pnpm run env:doctor --connection` acusa a primeira; nenhum comando confere a segunda.

O que depende da Stripe continua vazio ou falha:

| Onde | O que acontece |
|------|----------------|
| Planos e pacotes à venda na aba de cobrança | não carregam |
| Nome do plano no cartão da assinatura | aparece "Plano contratado" |
| Checkout e portal de cobrança | falham |
| Webhook | a Stripe não envia nenhum evento |
| `/pricing` da landing | sem catálogo |
| Excluir uma conta com assinatura vigente | a API tenta cancelar na Stripe e a exclusão não se completa |

Com chaves de teste de verdade, compre com `user@example.com` ou `user2@example.com`. As contas de cobrança e a
`credits@example.com` apontam para clientes que não existem na Stripe, então checkout e portal falham nelas.

### Por que `demo-next-boilerplate`

Os emuladores aceitam qualquer project id prefixado com `demo-` sem credencial nenhuma, e o Google nunca
emite um — é esse par que permite rodar sem conta. O id vai **na linha de comando** (`pnpm emulators` já
passa `--project`), nunca no [`.firebaserc`](../.firebaserc), que é versionado (ver a seção acima).

### Voltar para um projeto Firebase real

**Esvazie o bloco do emulador** nos três `.env` (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`,
`FIREBASE_STORAGE_EMULATOR_HOST`, `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST`,
`NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`) e preencha o service account
e as `NEXT_PUBLIC_FIREBASE_*`. Sem nenhuma dessas variáveis, o comportamento é exatamente o de antes de os
emuladores existirem — o código não tem default algum, quem é opinativo é o `.env.example`.

> ⚠️ **Trate o bloco como unidade.** Preencher metade — servidor emulado e navegador não, ou o contrário —
> coloca os dois lados em projetos Firebase diferentes: o login "funciona" e o perfil não é encontrado.
> É a falha mais provável de um fork.

### Armadilhas

- **A primeira execução precisa de internet.** O `firebase-tools` baixa os JARs dos emuladores na primeira
  vez (para `~/.cache/firebase/emulators/`). Da segunda em diante, funciona offline de verdade.
- **Precisa de JDK 21+.** Com Java 17 o `firebase-tools` recusa com `no longer supports Java version before 21`.
  Se você instalou pelo `brew`, a fórmula é keg-only e não entra no `PATH` sozinha: exporte `JAVA_HOME` e
  `PATH` antes de rodar `pnpm emulators` (ver [Pré-requisitos](#pré-requisitos)). Sem isso o `java -version`
  aponta para o JDK antigo e a mensagem sugere, erradamente, que o 21 não está instalado.
- **Porta ocupada derruba tudo.** Se a porta da UI (4001) ou qualquer outra estiver em uso, o
  `emulators:start` aborta inteiro, inclusive Auth e Firestore. O erro nomeia a porta; mude-a no bloco
  `emulators` do [`firebase.json`](../firebase.json).
- **`pnpm --filter api build` não funciona sob o emulador** — `apps/api/env.ts` exige os três
  `FIREBASE_ADMIN_*` fora de `development`. O caminho local é `pnpm dev`; o build continua exigindo
  service account, como já documentado acima.
- **O upload vai para o emulador de Storage.** Com `FIREBASE_STORAGE_EMULATOR_HOST` preenchido, a API grava
  no bucket `demo-next-boilerplate.appspot.com` do emulador, qualquer que seja o `FIREBASE_STORAGE_BUCKET`,
  e devolve links `http://127.0.0.1:9199/...` sem assinatura (o emulador não confere assinatura). O
  `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST` do `apps/app` mostra o seletor de arquivo e libera esse host
  na política de imagem. Um `.env` copiado antes dessas variáveis continua com o comportamento anterior:
  Auth ou Firestore emulados sem o host de Storage deixam o upload desligado (`STORAGE_NOT_CONFIGURED`),
  porque um bucket real receberia objetos de verdade. Assinatura V4 e expiração do link só se provam
  contra um bucket real.
- **`pnpm emulators` antigo de pé quebra o `pnpm test`.** A suíte `test:emulator` reaproveita os emuladores
  que já estão rodando, mas só se Firestore (8080) **e** Storage (9199) responderem. Um `pnpm emulators`
  iniciado antes do Storage entrar no script responde só no 8080, e a suíte recusa com uma mensagem pedindo
  para reiniciá-lo. Com nenhum dos dois de pé, ela sobe os próprios emuladores e os derruba no fim.

## Primeiro admin (bootstrap de desenvolvimento)

O cadastro público cria sempre um usuário **comum**, e a rota que cria admin exige um admin autenticado —
então o primeiro admin de um ambiente novo não nasce pelo produto.

**No emulador** o `pnpm seed` já entrega `admin@example.com`, e não é preciso mais nada. Para criar outro,
ou para um projeto real:

```bash
# contra o emulador — não precisa de service account nem de flag
pnpm --filter api create-dev-admin <email> <senha>

# contra um projeto Firebase REAL — exige o service account e consentimento explícito
DEV_ADMIN_EMAIL=... DEV_ADMIN_PASSWORD=... pnpm --filter api create-dev-admin --allow-real-project
```

O script cria (ou reaproveita) o usuário no Firebase Auth e grava/promove o documento correspondente na
coleção `user` com `type: "admin"`. A senha vem por argumento ou variável de ambiente e **nunca** é gravada
em arquivo nem impressa pelo script.

É **idempotente e serve para recuperar acesso**: se o e-mail já existir, o script define a senha informada
nessa conta e promove o perfil a admin. Rodar de novo é a forma de voltar a entrar quando a senha se perdeu.

> Prefira a forma com variável de ambiente: o `pnpm` ecoa a linha de comando que executa, então a senha
> passada por argumento aparece no terminal e no histórico do shell.

> ⚠️ **Sem nenhum host de emulador configurado, o script recusa rodar** e explica como prosseguir. Criar um
> administrador com senha conhecida num projeto real é irreversível, então isso exige `--allow-real-project`
> (ou `DEV_ADMIN_ALLOW_REAL_PROJECT=1`) escrito à mão.

## Pendências de higiene (recomendadas)

- Os `.env.example` já não trazem chaves do projeto de origem (Clerk, `DATABASE_URL`, BetterStack, Svix, Knock, Liveblocks, BaseHub). O que sobrou dele está descrito em [`FORKING.md`](FORKING.md), seção "Resíduos do projeto de origem".

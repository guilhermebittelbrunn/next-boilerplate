# Autenticação unificada cross-front-end (SSO web ↔ app)

Como uma única sessão autenticada é compartilhada entre `apps/web` (landing/CTA) e
`apps/app` (painel). Base de auth em `@repo/auth` (Firebase Auth + Admin SDK). Segurança
geral em [`docs/SECURITY.md`](SECURITY.md).

## Modelo

Quem loga/cadastra num front-end segue autenticado no outro. O mecanismo é um **session
cookie do Firebase** compartilhado (não o ID token cru), porque a persistência do client
SDK do Firebase é **por origem** (IndexedDB) e não cruza `web` ↔ `app`.

Dois tipos de credencial, desambiguados pelo transporte:

| Credencial | Transporte | Onde | Verificação |
|---|---|---|---|
| **ID token** (curto, ~1h) | `Authorization: Bearer` | client → API | `verifyIdToken` |
| **Session cookie** (dias, revogável) | cookie `access-token` | proxy/SSR + SSO | `verifySessionCookie` |

Peças (todas genéricas em `@repo/auth`):
- `createSessionCookie` / `getUserFromSessionCookie` / `revokeUserSessions` ([packages/auth/server.ts](../packages/auth/server.ts)).
- Helper de cookie + CSRF same-origin ([packages/auth/session.ts](../packages/auth/session.ts)) e os handlers de rota ([packages/auth/session-routes.ts](../packages/auth/session-routes.ts)), re-expostos por cada app em `app/api/auth/{session,custom-token}/route.ts`.
- **Bootstrap por custom token** no provider ([packages/auth/provider.tsx](../packages/auth/provider.tsx)): ao abrir o 2º app com cookie válido mas sem sessão de client, ele busca `POST /api/auth/custom-token` → `signInWithCustomToken` → o client passa a emitir ID tokens. Sem redirect.
- **Leitura da sessão sem Firebase** (`GET /api/auth/session`, `sessionSummaryGET`): a landing pergunta quem está logado depois que a página fica ociosa, sem carregar o client SDK. A rota passa pela mesma checagem de origem, lê o cookie e, só se ele existir, pergunta à API por `GET /auth/me` (papel e e-mail) e `GET /account` (nome e avatar), com o cookie como Bearer ([packages/sdk/src/client/sessionSummary.ts](../packages/sdk/src/client/sessionSummary.ts)). Visitante, cookie recusado ou API fora do ar respondem `200 { "data": null }`, nunca 401, para não gerar erro no console de quem só visita. Toda resposta sai com `Cache-Control: private, no-store` e `Vary: Cookie`, e a leitura nunca apaga o cookie.
- API aceita as duas credenciais via `resolveApiActor` ([apps/api/(shared)/lib/resolve-api-actor.ts](<../apps/api/(shared)/lib/resolve-api-actor.ts>)).

## Cookie: dev vs prod

Regra única, controlada por env:
- **Dev:** deixe `SESSION_COOKIE_DOMAIN` **vazio**. O cookie fica host-only em `localhost` e o browser **ignora a porta**, então `localhost:3000` e `localhost:3001` já compartilham.
- **Prod:** `SESSION_COOKIE_DOMAIN=<domínio registrável>` (ex.: `example.com`) → `example.com` + `app.example.com` compartilham. Atributos: `HttpOnly; Secure; SameSite=Lax; Path=/`. Vida útil via `SESSION_COOKIE_MAX_AGE_DAYS` (default 5; 5min–14 dias).
- **Prod com `NEXT_PUBLIC_APP_LAYOUT=single`:** os dois apps respondem no mesmo domínio, então `SESSION_COOKIE_DOMAIN` pode ficar vazio (cookie host-only no domínio público). Preencher com o domínio registrável também funciona.

## Renovação e teto absoluto

Quem está usando o produto não é derrubado no prazo do cookie. A cada refresh de ID token
(aproximadamente de hora em hora) o provider chama `POST /api/auth/session/refresh`; passada
metade da vida do cookie, o servidor regrava o cookie com vida cheia. Antes disso responde
`{ refreshed: false }` sem consultar o Firebase — é esse escalonamento que também serve de
limite de frequência da rota.

A renovação não é infinita. `SESSION_ABSOLUTE_MAX_AGE_DAYS` (default 30, grampeada entre a vida
do cookie e 90 dias) é contada da autenticação original e é imposta dentro de `mintSessionCookie`
— ou seja, vale também para `POST /api/auth/session`, não só para a rota de renovação. Estourado
o teto, a resposta é 401 `AUTH_SESSION_EXPIRED`, o cookie é limpo e o provider leva a pessoa ao
sign-in preservando o caminho em `?redirect=`.

`signInWithCustomToken` é uma autenticação nova e reescreve `auth_time`, então o bootstrap de SSO
carregaria a janela junto com a sessão. Para evitar isso, `POST /api/auth/custom-token` repassa o
instante original na claim `sessionAuthTime`, e é ela que a verificação do teto lê primeiro.

⚠️ **Vercel preview:** `*.vercel.app` está na Public Suffix List — browsers recusam um cookie com `Domain=vercel.app`. Sessão **compartilhada** entre previews só com **domínio custom** (`*.preview.example.com`). Cada preview funciona standalone; produção usa subdomínios custom (onde funciona).

## Logout

`DELETE /api/auth/session` encerra **só a sessão deste navegador**. A rota pede à API
`DELETE /auth/session`, que marca a sessão como encerrada na coleção `session`, e limpa o cookie
compartilhado (com o mesmo `Domain`). Os outros aparelhos da conta continuam conectados. Se a API não
responder, o cookie é limpo do mesmo jeito. O `signOut` do provider só dispara o DELETE: nunca
limpamos o cookie passivamente, ou o 2º app deslogaria o usuário ao abrir.

O outro front-end aberto no mesmo navegador conta como a mesma sessão, porque herdou o login pela
claim `sessionAuthTime`. O cliente Firebase dele continua logado até tentar gravar o cookie de novo (na
próxima carga da página ou na renovação do ID token, de hora em hora). Antes de gravar, as rotas
`/api/auth/session`, `/api/auth/session/refresh` e `/api/auth/custom-token` dos dois front-ends perguntam à
API (`GET /auth/session`) se a sessão segue ativa. Para uma sessão encerrada a resposta é
`401 AUTH_SESSION_REVOKED`, o cookie é limpo e o provider faz logout local com o aviso "Esta sessão foi
encerrada". Se a API não responder, o cookie é gravado como antes, e a API recusa a credencial quando
voltar.

O proxy da `apps/app` faz a mesma pergunta quando alguém com cookie válido no Firebase abre uma rota
pública (sign-in, sign-up). Sessão encerrada: o proxy apaga o cookie e serve a página, em vez de mandar
para a home. Sem isso, o layout recusaria a sessão e devolveria a pessoa ao sign-in, num loop.

Com o cadastro restrito (`SIGNUP_ACCESS_MODE`), a API também encerra a sessão de uma conta sem perfil que ela
recusou, pelo mesmo motivo.

A aba Segurança da conta lista as sessões ativas e encerra uma específica ou todas as outras. O
Firebase não revoga refresh token de uma sessão só (`revokeRefreshTokens` derruba todas), então a
recusa acontece na API, nos dois transportes (ID token e cookie). O aparelho encerrado ainda tem um
refresh token válido no Firebase; o que ele perde é a API e o cookie. Para cortar no Firebase também,
o titular usa "Sair de todos os dispositivos", que segue chamando `revokeRefreshTokens`, ou troca a
senha. Fork que queira o logout antigo (sair de todos) chama `POST /account/sessions/revoke` antes do
`signOut`.

A sessão é identificada pelo segundo do login, e o "encerrar as outras" guarda o instante em
milissegundos. Um login no mesmo segundo do clique é recusado mesmo que tenha vindo depois dele, porque
a API não distingue os dois casos: a pessoa entra de novo, e nenhuma sessão aberta antes do clique escapa.

## Sessão pendente do segundo fator

Com `AUTH_SECOND_FACTOR_KEY` na API e o fator ligado na conta, o primeiro fator produz um usuário Firebase no
navegador, mas a API grava a sessão como pendente e responde `401 AUTH_SECOND_FACTOR_REQUIRED` no
`GET /auth/session`. `sessionPOST` repassa esse código sem gravar e sem apagar cookie. A `apps/app` passa
`secondFactorPath` ao `AuthProvider` e leva a pessoa a `/<locale>/sign-in/second-factor`, que chama
`POST /auth/second-factor/verify` com o ID token e só então grava o cookie (`completeSecondFactor`). A
`apps/web` não passa a prop: o provider desfaz o login e avisa para entrar pelo painel. O custom token do SSO
só sai de um cookie, e o cookie só existe depois do segundo fator, então a outra front-end herda a sessão já
liberada.

## Arranjo dos apps (`split` × `single`)

`NEXT_PUBLIC_APP_LAYOUT` (`split` | `single`, default `split`, mesmo valor em `api`, `app` e `web`) e
`getAppLayout()`/`isSingleLayout()` ([packages/next-config/app-layout.ts](../packages/next-config/app-layout.ts))
decidem como a landing e o painel dividem a barra de endereço. Qualquer valor diferente de `single`, inclusive vazio,
vale `split`.

| | `split` | `single` |
|---|---|---|
| Domínios | landing e painel, cada um no seu | um só, o da landing |
| Home do usuário comum | `/{locale}` no painel | `/{locale}/dashboard` |
| Sign-in e sign-up da landing | os da `apps/web` | os da `apps/app` (o rewrite sombreia os da web) |
| Links da landing para o painel | `next/link` com `NEXT_PUBLIC_APP_URL` | `<a>` com caminho relativo (`ZoneLink`) |
| Build files do painel | `/_next/*` no domínio do painel | `/app-static/_next/*` no domínio único |
| Navegação da área comum | barra lateral + `Navbar` | cabeçalho de site (`TopNavbar`); o `/admin` mantém a barra lateral nos dois |
| Cabeçalho da landing com sessão | `GET /api/auth/session` da `apps/web` | o mesmo caminho, respondido pela `apps/app` através do rewrite |
| Link do painel para o site | "Ver o site", em aba nova | "Voltar ao site", na mesma aba |

No `single`, a `apps/web` é a zona principal (multi-zones do Next) e reescreve em `beforeFiles` para `APP_ZONE_URL`,
variável só de servidor lida no build: os segmentos de `APP_ZONE_LOCALE_SEGMENTS` depois do locale
(`dashboard`, `entities`, `account`, `organization`, `playground`, `admin`, `onboarding`, `confirm-email`,
`sign-in`, `sign-up`, `forgot-password`, `reset-password`, `verify-email`, `invite`), `/api/auth/*`,
`/app-static/*` e os ícones da raiz. O resto (`/{locale}`, preços, contato, páginas legais, `robots.txt`,
`sitemap.xml`, qualquer caminho desconhecido) continua na web. O proxy da web deixa os caminhos da zona do app
passarem sem cabeçalho, cookie de idioma nem Arcjet; quem responde é o proxy do app, com os cabeçalhos e o
`noindex` dele.

O que muda na sessão:

- **Cookie.** A resposta reescrita grava o `access-token` no domínio público. Com `SESSION_COOKIE_DOMAIN` vazio ele
  fica host-only nesse domínio; com o domínio registrável preenchido, também funciona.
- **Origem das rotas de sessão.** Atrás do rewrite, o header `Host` que o app recebe é o endereço do deploy dele, e o
  `Origin` do navegador é o domínio público. No `single`, `isSameOriginRequest` aceita também o host de
  `NEXT_PUBLIC_WEB_URL`. A origem aceita sai da configuração do servidor; nenhum header da requisição entra na
  decisão. No `split` a comparação continua sendo só `Origin` × `Host`.
- **Custom token.** O login e o painel ficam na mesma origem, então o IndexedDB do Firebase é o mesmo. O bootstrap
  por `custom-token` continua existindo e só roda quando o cliente perde a sessão com o cookie ainda válido.
- **Segundo fator.** Todo login passa pela `apps/app`, que é quem trata o segundo fator.

Os pré-requisitos de infra e o passo a passo estão em [FORKING.md](FORKING.md), seção "Um domínio só".

`NEXT_PUBLIC_PRODUCT_MODE` não participa disso: é só o interruptor da cobrança (`simple` esconde planos e
checkout). Ver [PAYMENTS.md](PAYMENTS.md).

## Fallback: domínios registráveis distintos

Se um fork colocar os apps em **domínios diferentes** (ex.: `marketing.com` + `myapp.io`), o
cookie compartilhado é impossível. Use **token hand-off**: app A faz `verifySessionCookie` →
`createCustomToken` → redireciona para app B com um código de uso único → app B faz
`signInWithCustomToken` e cria o próprio cookie. (`createCustomToken` já existe.)

## Como validar o fluxo completo (precisa de Firebase)

A SSO real precisa de Firebase configurado (`.env.local` por app com `NEXT_PUBLIC_FIREBASE_*`
e `FIREBASE_ADMIN_*`). Com os apps no ar (`pnpm dev`):
1. Logar na **web** (`:3001`) → conferir o cookie `access-token` **sem `Domain`** (host-only).
2. Abrir o **app** (`:3000`) → proxy autentica via cookie; o provider faz o bootstrap por custom token; chamadas client→API funcionam.
3. Logar no app e voltar à web → também autenticado. **Logout num** → o outro desloga na próxima
   carga ou renovação de token, com o aviso de sessão encerrada; um segundo navegador continua logado.

Sem Firebase, as rotas respondem corretamente mesmo assim: `custom-token` com `Origin` do próprio host →
401 `AUTH_NO_SESSION`, `session` POST com `Origin` do próprio host e sem corpo → 400, de outra origem ou sem
`Origin` nem `Sec-Fetch-Site: same-origin` → 403 `AUTH_FORBIDDEN_ORIGIN`, app protegido sem sessão →
redirect a `sign-in`. As quatro rotas de sessão (`session` POST e DELETE, `session/refresh`, `custom-token`)
fazem a mesma checagem de origem antes de ler corpo ou cookie.

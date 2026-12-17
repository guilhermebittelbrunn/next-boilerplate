# Plano: Landing que reconhece a sessão e caminho de volta ao site

- **Spec:** [`landing-session-awareness`](../spec.md)
  (o `/spec --close` move para `../spec.md` na entrega).
- **Rodada:** passo 2 do `/cycle`, autônoma, na branch `feat/app-layout-single-domain`. As decisões que a spec não
  tomou estão em "Perguntas em aberto", cada uma com a opção adotada, a descartada e o motivo.
- **Herança:** `NEXT_PUBLIC_APP_LAYOUT`, `isSingleLayout()`, `commonHomePath`, `APP_ZONE_LOCALE_SEGMENTS`, os rewrites
  `beforeFiles` e o `ZoneLink` vêm de [`app-layout-single-domain`](../../app-layout-single-domain/analyze/plan.md); o
  `TopNavbar` e o lugar reservado para o "Voltar ao site" (seção 5.6) vêm de
  [`single-layout-top-navigation`](../../single-layout-top-navigation/analyze/plan.md). As duas estão commitadas nesta
  branch.
- **Decisão do usuário que este plano não reabre** (protótipo validado em 2026-12-17): logado, a pessoa pode sempre
  voltar à landing, nos dois modos. No `split` o site original abre em outra aba; no `single` a landing abre na mesma
  aba, com os menus de sempre, e continua mostrando que a pessoa está logada; uma opção da área logada leva de volta à
  home logada.
- **Fontes externas:** nenhuma. A spec não aponta link; o protótipo foi descrito em texto.

---

# Etapa 1: Análise

## 1. Contexto

### Problema e valor

A landing é estática e não sabe da sessão. Quem volta a ela logado vê "Entrar" e "Cadastrar" como um visitante, e do
painel o único caminho para o site é o "Ajuda e contato" do menu do avatar, que abre a página de contato
(`ProfileDropdown.tsx:95-101`). A feature dá à landing um cabeçalho que reconhece a sessão e dá ao painel um link de
volta ao site, sem tirar da landing a estaticidade nem a meta de performance.

### Corte de MVP (o da spec, com duas ressalvas registradas)

1. Logado, o cabeçalho da landing mostra o avatar no lugar de "Entrar" e "Cadastrar", e um botão para a área da
   pessoa: "Ir para o painel" no `split`, "Minha área" no `single`, "Área admin" para o admin nos dois.
2. O menu do avatar na landing tem a área da pessoa, as configurações da conta e sair.
3. A landing descobre a sessão no navegador, depois da página pronta, sem carregar o Firebase e sem deixar de ser
   estática. Enquanto a resposta não chega, o cabeçalho de visitante continua na tela.
4. No `split`, o painel comum e o admin têm "Ver o site" no fim da barra lateral e no menu do avatar, e o link abre a
   landing numa nova aba.
5. No `single`, a área comum e o admin têm "Voltar ao site", que abre a landing na mesma aba.
6. Sair pela landing encerra a sessão nos dois apps, pelo mesmo `DELETE /api/auth/session` que o painel usa.
7. Textos novos nos três idiomas.

Ressalvas, detalhadas nas perguntas 1 e 3:

- **"Ir para o painel volta para a aba do painel" não tem como ser cumprido sem afrouxar uma proteção.** Os dois apps
  mandam `Cross-Origin-Opener-Policy: same-origin-allow-popups` (`packages/security/middleware.ts:66-70`). Quando o
  painel abre a landing (outra origem) numa aba nova, o navegador põe a landing num grupo de abas separado, e nenhum
  `target` com nome de janela, `window.opener` ou `BroadcastChannel` alcança a aba do painel a partir dela. O plano
  adota: "Ir para o painel" abre o painel na própria aba da landing. Não abre uma aba a mais.
- **Configurações da conta** leva à tela de conta da área (`/account` ou `/admin/account`), que está dentro da área
  logada. O botão da área leva à home logada (`/{locale}/dashboard`, `/{locale}` do painel ou `/{locale}/admin`).

### Fora de escopo

- Conteúdo personalizado na landing (saudação, números). Só o cabeçalho muda.
- Sessão na landing quando landing e painel estão em domínios registráveis diferentes ou em previews `*.vercel.app`: o
  cookie não chega ao host da landing (`docs/AUTH-SSO.md`, seções "Cookie: dev vs prod" e "Fallback: domínios
  registráveis distintos"). A landing segue mostrando o cabeçalho de visitante, como hoje.
- Levar o sign-out do painel para a landing. O destino continua o de hoje (pergunta 13 de `app-layout-single-domain`).
- Atualizar o cabeçalho da landing quando a sessão termina em outra aba sem recarregar a página (pergunta 7).
- Limpar os cookies de painel do admin (`bp:panel-request-role`, `bp:impersonate-firebase-uid`) no sign-out feito pela
  landing (pergunta 9).

### Apps impactados

| Camada | Impacto |
|--------|---------|
| `packages/auth` | handler genérico `sessionSummaryGET` e os tipos `SessionSummary` e `SessionSummaryReader` |
| `packages/sdk` | `createSessionSummaryReader`, o leitor do lado do servidor (padrão de `createSessionAuthority`); nenhum endpoint, DTO ou action novos |
| `apps/api` | nenhum. A leitura usa `GET /auth/me` e `GET /account`, que já existem |
| `apps/web` | `GET` na rota de sessão, estado de sessão no cabeçalho, links e sign-out, `img-src` do avatar na CSP |
| `apps/app` | `GET` na rota de sessão (responde à landing no `single`), "Ver o site"/"Voltar ao site" na barra lateral, no `TopNavbar` e no menu do avatar, saída da impersonação ao ir para o site |
| `packages/internationalization` | `components.header.session` e `apps.app.shared.siteLink`, nos 3 idiomas |
| Docs | `AUTH-SSO.md` (rota de leitura da sessão), `AUTH-PANEL.md` §5 (regra nova da impersonação), `SETUP.md` (Lighthouse com a checagem) |
| Infra/env | nenhuma |

- **Área do painel:** comum e admin. O admin personificando aparece na área comum (`(common)/layout.tsx:50-56`).
- **Modos:** `NEXT_PUBLIC_APP_LAYOUT` decide rótulo, destino e aba de cada link. `NEXT_PUBLIC_PRODUCT_MODE` não
  participa.
- **Assinatura/plano:** não depende.
- **Genérico × específico:** o handler e o tipo ficam em `@repo/auth`, junto das outras rotas de sessão
  (`session-routes.ts`); o leitor fica no SDK, como `createSessionAuthority` (`packages/sdk/src/client/sessionAuthority.ts:49-64`);
  cabeçalho, links e cópia ficam nos apps.
- **Contrato das zonas:** nenhuma rota de página nova. A leitura entra em `/api/auth/session`, que já está em
  `APP_ZONE_PATH_PREFIXES` (`packages/next-config/app-layout.ts:59-62`). `appZoneContract.test.ts` não muda.

## 1.1 Fontes

| Fonte | Lida? | O que trouxe |
|-------|-------|--------------|
| Spec `landing-session-awareness` (versão da auditoria desta rodada) | sim | corte, fora do corte, duas perguntas em aberto |
| Plano, handoff e STATE de `app-layout-single-domain` | sim | rewrites, `ZoneLink`, origem pública em `isSameOriginRequest`, destino do sign-out |
| Plano, handoff e STATE de `single-layout-top-navigation` | sim | anatomia e largura do `TopNavbar`, seção 5.6 |
| `docs/AUTH-SSO.md`, `docs/AUTH-PANEL.md` §4 e §5, `docs/DESIGN.md`, `docs/SETUP.md` (Lighthouse) | sim | cookie por domínio, logout entre apps, regras da impersonação, contrato visual |
| Protótipo de 2026-12-17 | descrito pelo orquestrador | comportamento por modo, resumido no cabeçalho deste plano |

Referências não lidas: nenhuma.

## 1.2 O que já existe (evidência)

| Peça | Onde | Uso aqui |
|------|------|----------|
| Cabeçalho da landing, CTAs de visitante | `apps/web/app/[locale]/components/header/index.tsx:62-64` (destino), `:215-244` (barra), `:295-308` (painel móvel) | ganha o estado logado no mesmo cluster |
| Firebase só no sign-in e sign-up da landing | `apps/web/app/[locale]/clientLayout.tsx:28-31` | a leitura da sessão não importa `@repo/auth/provider` nem `firebase` |
| Cookie de sessão HttpOnly, `SameSite=Lax`, `Domain` por env | `packages/auth/session.ts:15,61-72` | o navegador não deixa o JS ler; só uma rota no mesmo host consegue |
| Checagem de origem das rotas de sessão | `packages/auth/session.ts:100-112` (`isSameOriginRequest`), `session-routes.ts:51-55` | aplicada também ao `GET` |
| `DELETE /api/auth/session` encerra a sessão deste navegador e limpa o cookie com o mesmo `Domain` | `session-routes.ts:183-197`; `docs/AUTH-SSO.md` "Logout" | é o sign-out da landing |
| Rotas de sessão chamadas por `fetch` da própria origem | `packages/auth/provider.tsx:180,295,312,341` | precedente: são rotas do front-end, não a `apps/api`, e o SDK não as cobre |
| O papel (admin × comum) está no Firestore, não no cookie | `apps/app/proxy.ts:285-289` | a leitura precisa da API para saber se mostra "Área admin" |
| Cliente do SDK por requisição com o cookie como Bearer | `apps/app/lib/server/apiServerClient.ts:15-31`; `createSessionAuthority` | mesmo padrão no leitor |
| `GET /auth/me` (aceita cookie; devolve `type`, `email`; não exige e-mail confirmado) | `apps/api/app/(routes)/auth/me/route.ts:13-27` | fonte de "está logado" e do papel |
| `GET /account` (nome e `avatarUrl` resolvido; `requireOwnAccountApi`, aceita o admin sem personificação, exige e-mail confirmado por padrão) | `account/route.ts:113-121`; `(guards)/common-panel.ts:61,94-97,211-215` | fonte de nome e avatar, quando responde |
| Destino "ir para o painel" por modo | `apps/web/shared/lib/pricingCta.ts:63-74` (`resolvePanelHomeHref`) | generalizado para `/admin` e `/account` |
| `<a>` para caminho da zona do app no `single` | `apps/web/shared/components/ZoneLink.tsx:14-20` | todos os links novos da landing |
| URL do site a partir do painel | `apps/app/shared/lib/contactPageUrl.ts:8-15` | mesmo formato em `siteHomeUrl` |
| Menu do avatar do painel | `ProfileDropdown.tsx:46-53` (nunca mostra o admin quando personifica), `:95-101` (`<a target="_blank">`) | recebe o item do site |
| Barra lateral sem rodapé | `shared/components/ui/Sidebar.tsx:48-51` (props), `:190-281` | ganha `footer` opcional |
| Cluster da direita do `TopNavbar` | `TopNavbar.tsx:274-281` | recebe o link entre o idioma e o avatar |
| Admin personificando é mandado para a área comum | `(admin)/admin/layout.tsx:47-49` | por isso ir ao site encerra a impersonação (pergunta 4) |
| Troca de ambiente | `AuthRequestPanelContext.tsx:206-235` (`setPanelEnvironment`) | reaproveitada no `split` |
| Cookies de painel gravados por `document.cookie`, síncronos | `apps/app/shared/lib/panelState.ts:140-148` | permitem encerrar a impersonação antes de a página descarregar |
| Aviso de formulário alterado ao sair da página | `apps/app/shared/hooks/useUnsavedChangesGuard.ts:20-30` (`beforeunload`) | cobre o `<a>` do `single`; o diálogo do `UnsavedChangesProvider` só vale para `next/link` (`UnsavedChangesProvider.tsx:199-215`) |
| COOP dos dois apps | `packages/security/middleware.ts:66-70` | impede voltar à aba do painel (pergunta 1) |
| E2E de logout entre apps | `apps/e2e/tests/crossAppSignOut.spec.ts` | ganha o caso inverso (sair pela landing) |

**Lacuna:** nenhuma rota responde "quem está logado" sem o Firebase do cliente; a landing não tem estado de sessão; a
barra lateral, o `TopNavbar` e o menu do avatar não têm link para o site.

### Como a landing descobre a sessão, por modo

| Modo | Quem responde `GET /api/auth/session` | O cookie chega? |
|------|---------------------------------------|-----------------|
| `single` | a rota da `apps/app`, atrás do rewrite de `/api/auth/*` | sim, é o mesmo host |
| `split` em dev | a rota da `apps/web` | sim: cookie host-only em `localhost` vale para as duas portas (`docs/AUTH-SSO.md`, "Cookie: dev vs prod") |
| `split` em produção com subdomínios e `SESSION_COOKIE_DOMAIN` preenchida | a rota da `apps/web` | sim: o cookie tem `Domain` do domínio registrável |
| `split` com domínios registráveis distintos ou preview `*.vercel.app` | a rota da `apps/web` | não; responde visitante (fora do corte) |

Isso responde à primeira pergunta em aberto da spec: a SSO atual já cobre quem entrou só pelo painel, porque o cookie
compartilhado é o mesmo. Não é preciso ler a sessão "com o cookie do painel" pela API; o navegador nem manda o cookie
de um host para outro fora desse arranjo. `SESSION_COOKIE_DOMAIN` já é obrigatória com subdomínios
(`docs/PRE-PRODUCTION.md:574`).

## 2. Dados (Firestore)

N/A. Nenhuma coleção, campo, consulta, índice ou regra muda.

## 3. Contrato `@repo/sdk`

Nenhum endpoint, DTO nem action novos. Entra um módulo de servidor ao lado de `sessionAuthority.ts`:

- `packages/sdk/src/client/sessionSummary.ts`: `createSessionSummaryReader(url, project)` devolve um
  `SessionSummaryReader` (tipo de `@repo/auth/types`). A cada leitura cria um `Client` novo com o cookie no
  `Authorization` e o `User-Agent` do navegador, como `createSessionAuthority` faz, e chama `authApi.me()` e
  `account.me()` em paralelo (`Promise.allSettled`).
  - `authApi.me()` rejeitou ou veio sem `uid` → `null` (visitante).
  - `authApi.me()` ok → `{ kind, email, displayName, avatarUrl }`, com `kind` de `type` (`admin` ou `common`, mesma
    regra de `mapMeTypeToProfileKind`) e `displayName`/`avatarUrl` de `account.me()` quando ele responde, senão `null`.
    O caso de `account.me()` falhar é a conta comum sem e-mail confirmado (`common-panel.ts:94-97`): a landing mostra o
    avatar com as iniciais do e-mail e "Minha área", e o painel leva a pessoa à confirmação, como hoje.
  - Sem `url` → `null` sem chamar nada.

Ninguém quebra: nenhum tipo existente muda.

## 4. Rotas de sessão dos front-ends

Não há rota nova na `apps/api`. A leitura é um `GET` acrescentado a `app/api/auth/session/route.ts` nos dois
front-ends, que hoje só têm `POST` e `DELETE`.

### 4.1 `sessionSummaryGET` (em `packages/auth/session-routes.ts`)

Ordem, pensada para o visitante anônimo não custar nada além da própria invocação:

1. `refuseForeignOrigin(request)`; fora da origem → `403 AUTH_FORBIDDEN_ORIGIN` (código existente). Um `fetch` `GET`
   da mesma origem não manda `Origin`, mas manda `Sec-Fetch-Site: same-origin`, que `isSameOriginRequest` já aceita
   (`session.ts:101-104`). No `single`, a origem pública já é aceita (`session.ts:79-92`).
2. `readSessionCookie()`; sem cookie → `200 { data: null }`, sem tocar no Firebase nem na API.
3. `reader.read(cookie, userAgent)`; `null` → `200 { data: null }`. O cookie **não** é apagado: a SSO nunca limpa o
   cookie passivamente (`docs/AUTH-SSO.md`, "Logout"), e uma API fora do ar não pode deslogar ninguém.
4. Senão → `200 { data: SessionSummary }`.

Visitante responde **200 com `data: null`**, não 401: um 401 vira erro no console do navegador, e o Lighthouse conta
erro de console em "Best Practices".

Toda resposta, inclusive a 403, sai com `Cache-Control: private, no-store` e `Vary: Cookie`. A rota lê `cookies()`,
então o Next a trata como dinâmica; os cabeçalhos garantem que nenhuma CDN nem o cache HTTP guardem nome, e-mail ou
avatar.

Validação Zod: N/A (`GET` sem corpo nem parâmetro).

### 4.2 Montagem

- `apps/web/app/api/auth/session/route.ts`: `export function GET(request) { return sessionSummaryGET(request, sessionSummaryReader); }`,
  com `sessionSummaryReader` em `apps/web/shared/lib/sessionSummaryReader.ts`
  (`createSessionSummaryReader(process.env.NEXT_PUBLIC_API_URL, "web")`), irmão de `sessionAuthority.ts`.
- `apps/app/app/api/auth/session/route.ts`: o mesmo, com `apps/app/lib/server/sessionSummaryReader.ts` e projeto
  `"app"`. No `single` é ela que responde à landing.

### 4.3 Rate limit

Nenhum limite novo. O caminho anônimo termina no passo 2, sem rede. O autenticado faz duas chamadas à API, que passam
pelo limite do `apps/api/proxy.ts:246-252`. As outras rotas de sessão dos front-ends também não têm limite próprio; o
`/api/*` da web nem passa pelo Arcjet (`apps/web/proxy.ts:136-140`).

### 4.4 Erros

| Situação | Status | Corpo |
|----------|--------|-------|
| visitante (sem cookie), sessão inválida, revogada ou API fora | 200 | `{ "data": null }` |
| logado | 200 | `{ "data": { … } }` |
| outra origem, ou sem `Origin` e sem `Sec-Fetch-Site: same-origin` | 403 | `{ "error": { "code": "AUTH_FORBIDDEN_ORIGIN" } }` |

Nenhum `error.code` novo, nenhuma entrada nova em `apiErrors`. A landing trata a 403 como visitante e não mostra nada.

## 5. Front-end

### 5.1 Landing: estado de sessão no cabeçalho

**Leitura.** `apps/web/shared/lib/landingSession.ts` (sem import de `@repo/auth/provider`, `@repo/auth/client` nem
`firebase`) exporta:

- `fetchLandingSession(signal)`: `fetch("/api/auth/session", { method: "GET", credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal })`.
  Resposta não ok, JSON inválido ou rede caída → `null`.
- `endLandingSession()`: `fetch("/api/auth/session", { method: "DELETE", credentials: "same-origin" })`; devolve
  `true` se `ok`.
- `resolveSessionLinks({ kind, locale, appUrl })`, função pura: o destino e a chave de rótulo do botão da área e o
  destino de "Configurações da conta".

| `kind` | modo | Botão da área | Configurações da conta |
|--------|------|---------------|------------------------|
| `common` | `single` | "Minha área" → `/{locale}/dashboard` | `/{locale}/account` |
| `common` | `split` | "Ir para o painel" → `{APP_URL}/{locale}` | `{APP_URL}/{locale}/account` |
| `admin` | `single` | "Área admin" → `/{locale}/admin` | `/{locale}/admin/account` |
| `admin` | `split` | "Área admin" → `{APP_URL}/{locale}/admin` | `{APP_URL}/{locale}/admin/account` |
| qualquer | `split` sem `NEXT_PUBLIC_APP_URL` | sem botão | sem item |

O caminho por modo sai de uma generalização de `resolvePanelHomeHref` (`pricingCta.ts:63-74`):
`resolvePanelHref({ appUrl, locale, path })`, que devolve `/{locale}{path}` no `single` e `{origem}/{locale}{path}` no
`split`. `resolvePanelHomeHref` passa a chamar essa função com `commonHomeSuffix()`, e o comportamento dela não muda
(`pricingCta.test.ts` fixa).

**Hook.** `apps/web/app/[locale]/components/header/useLandingSession.ts`, `"use client"`. Estado
`{ status: "unknown" } | { status: "guest" } | { status: "signed-in", summary }`. No efeito de montagem agenda a
leitura com `requestIdleCallback` (com `timeout: 2000`; sem a API, `setTimeout(…, 0)`), cancela no desmonte com
`AbortController` e volta a ler em `pageshow` com `persisted` (página restaurada do bfcache). `signOut()` chama
`endLandingSession()`; sucesso → `guest`; falha → mantém o estado e mostra `errorAlert` com a cópia
`signOutFailed` (`useAlert`, já usado na landing em `contact-form-client.tsx`).

O cabeçalho é montado uma vez por documento (layout `[locale]`), então há uma leitura por carga de página, e outra
quando a troca de idioma remonta o layout.

**Cabeçalho.** Em `header/index.tsx`, o cluster da direita (`:220-243`) vira um `SessionSlot`:

- `unknown` e `guest`: exatamente o markup de hoje (Entrar a partir de `md`, Cadastrar ou Entrar na lista).
- `signed-in`: a partir de `md`, o botão da área (`buttonVariants({ size: "sm" })`, a ação primária do cabeçalho) e o
  gatilho do avatar; abaixo de `md`, só o gatilho do avatar. O botão e os links são `ZoneLink`.
- O gatilho do avatar é um `Button variant="ghost"` redondo com `Avatar size-8` (imagem de `avatarUrl`, iniciais do
  nome ou do e-mail como no `ProfileDropdown.tsx:54-55`), `aria-label` = `"{menuLabel}: {nome ou e-mail}"`. Abre um
  `DropdownMenu` do design system com: nome e e-mail no topo (truncados), o botão da área, "Configurações da conta",
  separador, "Sair". Sair fica `disabled` enquanto o `DELETE` corre (duplo clique não dispara dois).
- No painel móvel (`:295-308`), logado, o botão "Entrar" (`md:hidden`) vira o botão da área, com o mesmo
  `followPanelLink`.
- `prelaunch`: o estado logado vence o CTA da lista de espera; o visitante continua vendo "Entrar na lista".

**Sem salto de layout.** O slot é uma célula de grade com os dois estados empilhados na mesma área
(`grid` + `[grid-area:1/1]` nos filhos). O estado de visitante continua no fluxo como medidor, com `invisible`,
`aria-hidden` e `inert` quando há sessão, e o logado fica alinhado à direita por cima. A largura do slot fica no máximo
dos dois, então o idioma e o tema à esquerda não se mexem quando a resposta chega, desde que o logado não seja mais
largo que o visitante. Por isso o nome não aparece no gatilho: aparece no topo do menu e no `aria-label`, e o gatilho
tem largura fixa (36 px). Abaixo de `md`, visitante = "Cadastrar" (~90 px) e logado = avatar (36 px). A partir de `md`,
visitante = "Entrar" + "Cadastrar" e logado = botão da área + avatar, larguras parecidas; o `/test` mede o CLS (seção
8). A altura do cabeçalho é fixa (`min-h-16`), então nada abaixo dele se mexe.

**Movimento.** O estado logado entra com opacidade de 0 a 1 em `--duration-*` curto (150 ms), só `opacity`. Com
`prefers-reduced-motion`, o `globals.css` já mantém só opacidade curta. Nada mais anima.

**Sair.** Depois do `DELETE` ok, o slot volta ao visitante e o foco vai para o link "Entrar" (ou para o `#main-content`
abaixo de `md`, onde "Entrar" fica no painel móvel), para o teclado não cair no `<body>` quando o gatilho desmonta.

**CSP.** `apps/web/proxy.ts:42-54` acrescenta ao `imgSrc` a origem dos avatares do Google
(`https://lh3.googleusercontent.com`) e, com Storage configurado, `https://storage.googleapis.com` e a origem do
emulador, como o `apps/app/proxy.ts:52-58`. A política da web está em `REPORT_ONLY`, então hoje nada seria bloqueado,
mas o avatar geraria relatório no console.

### 5.2 Painel: "Ver o site" e "Voltar ao site"

**URL.** `apps/app/shared/lib/siteHomeUrl.ts`, irmão de `contactPageUrl.ts`: `single` → `/{locale}`; `split` →
`{NEXT_PUBLIC_WEB_URL}/{locale}`, ou `null` sem a variável (o link some, como o "Ajuda e contato").

**Hook.** `apps/app/shared/hooks/useSiteLink.ts` devolve `null` (sem URL) ou:

```ts
{
    href: string;
    label: string;             // split: "Ver o site"; single: "Voltar ao site"
    opensInNewTab: boolean;    // split: true
    newTabHint: string;        // "(abre em nova aba)", em sr-only, só no split
    anchorProps: { target?: "_blank"; rel?: "noopener noreferrer" };
    onClick: () => void;       // encerra a impersonação, se houver (pergunta 4)
}
```

`onClick` com `isImpersonating`:

- `split`: `setPanelEnvironment(UserRoleLevel.ADMIN)`. O `<a target="_blank">` abre a landing numa aba nova e a aba do
  painel vai para `/{locale}/admin`, como quando o admin escolhe "Administração" no seletor.
- `single`: `leaveImpersonation()`, função nova do `useAuthRequestPanel` que só faz
  `store.getState().setPanelRequestRole(UserRoleLevel.ADMIN)`. A gravação dos cookies é síncrona
  (`panelState.ts:140-148`), e o `<a>` segue com a navegação de documento para a landing. Sem `router.push` nem
  `resetQueries`, que brigariam com a navegação.

Sem impersonação, `onClick` não faz nada.

**Onde entra:**

| Lugar | Modo | Markup |
|-------|------|--------|
| Menu do avatar (`ProfileDropdown`), os dois cabeçalhos do painel | ambos | `DropdownMenuItem asChild` com `<a>` + `GlobeIcon`, logo acima de "Ajuda e contato" |
| Rodapé da barra lateral (comum no `split`, admin nos dois) | ambos | `GlobalSidebar` ganha `footer?: ReactNode`, desenhado num `SidebarFooter`; `SidebarCommon` e `SidebarAdmin` passam `<SidebarSiteLink />` (`SidebarMenuButton asChild tooltip={label}` com `<a>` + `GlobeIcon`) |
| `TopNavbar` (área comum no `single`) | `single` | botão de ícone (`size-9`, mesmo `ICON_BUTTON_PROPS`) com `GlobeIcon`, `aria-label` e `Tooltip` com o rótulo, entre o idioma e o avatar, visível a partir do breakpoint da barra cheia (`fullBar.nav`) |
| `Sheet` do `TopNavbar` | `single` | link com ícone e rótulo no fim da lista, `min-h-11`, mesmo `SHEET_LINK_CLASS` |

No `split`, o link leva `ExternalLinkIcon` pequeno no fim (`aria-hidden`) e o `newTabHint` em `sr-only`.

O `TopNavbar` desenha o link por conta própria, como já faz com `PanelNavbarControls` e `ProfileDropdown`: o "Voltar
ao site" vale para toda área comum do `single` e não varia por página, então uma prop nova só empurraria a mesma
chamada para `TopNavigationCommon`. A seção 5.6 do plano anterior previa o acréscimo a partir de `TopNavigationCommon`;
a mudança está na pergunta 6.

Ícone e não texto na barra porque o plano anterior estimou ~920 px para o cabeçalho comum a 1024 px
(`single-layout-top-navigation/analyze/plan.md`, seção 5.3); o rótulo "Voltar ao site" somaria ~110 px e passaria de
1024. O ícone soma 36 px mais o espaçamento.

**Formulário alterado.** O link do site é `<a>` (atravessa zona no `single`, abre aba no `split`), então não passa pelo
`useGuardedLinkNavigate`. No `single`, sair da página com formulário alterado dispara o aviso nativo do navegador pelo
`beforeunload` de `useUnsavedChangesGuard.ts:20-30`. No `split` a aba do painel continua aberta e nada se perde.

### 5.3 Estados

| Estado | Landing | Painel |
|--------|---------|--------|
| Antes da resposta | cabeçalho de visitante, sem esqueleto | N/A |
| Visitante | cabeçalho de hoje | N/A |
| Logado sem nome nem avatar | iniciais do e-mail; topo do menu só com o e-mail | igual ao de hoje |
| Nome longo | truncado no topo do menu (`truncate`, `max-w`), o gatilho não muda de largura | N/A |
| Conta comum sem e-mail confirmado | avatar com iniciais do e-mail e "Minha área" | o painel leva à confirmação, como hoje |
| API fora ou sessão revogada | visitante | N/A |
| Sign-out falhou | mantém logado, toast de erro | N/A |
| `split` sem `NEXT_PUBLIC_APP_URL` | avatar com o menu só com "Sair" | N/A |
| `split` sem `NEXT_PUBLIC_WEB_URL` no painel | N/A | sem "Ver o site", como o "Ajuda e contato" |
| Admin personificando | mostra o admin (a leitura não manda os cabeçalhos de impersonação) e "Área admin" | o link encerra a impersonação |

### 5.4 Acessibilidade

- Gatilho do avatar com nome acessível que inclui o nome da pessoa; menu do Radix com teclado, Escape e foco devolvido.
- Link que abre aba nova anuncia isso (`sr-only`).
- Botão de ícone do `TopNavbar` com `aria-label` e tooltip; o tooltip não substitui o rótulo.
- Estado de visitante oculto com `inert` e `aria-hidden` quando logado, para Tab e leitor de tela não pegarem botões
  invisíveis.
- Foco depois do sign-out definido (seção 5.1).
- Foco visível do design system em tudo (`DESIGN.md` §4); `pressable` em todo clicável novo.

### 5.5 Decisões das skills de design

| Skill | Decisão |
|-------|---------|
| `brainstorming` | o gate de design foi o protótipo validado pelo usuário em 2026-12-17; a rodada autônoma não reabriu a forma |
| `frontend-design` / `ui-ux-pro-max` | landing é superfície de persuasão: o estado logado fica no canto do cabeçalho e não compete com o hero; o botão da área é a única ação primária do cabeçalho, como o "Cadastrar" é hoje |
| `design-taste-frontend-v1` (lida por `Read`) | mostradores da landing (`DESIGN.md` §2): variação 6, movimento 4, densidade 3; nada de animação de `width`; `z-index` só o da barra que já existe |
| `find-animation-opportunities` | anima só a entrada do estado logado (opacidade, 150 ms); a troca de menu usa a entrada do `DropdownMenu`; nada mais |
| `pick-ui-library` (lida por `Read`) | nenhuma lib nova: `DropdownMenu`, `Avatar`, `Tooltip`, `SidebarFooter` já estão em `packages/design-system/components/ui/` |
| `ask-sonner` | um toast só, erro no sign-out, por `useAlert()` |
| `thinkui` | pulada, sem chave do MCP nesta sessão |

Componentes **novos** para o `/develop` passar pela `hallmark` (escopo de componente): `SessionSlot` (cabeçalho da
landing) e `SidebarSiteLink`. Telas que o `/test` audita com `/impeccable audit`: home da landing logada (comum e
admin, nos dois modos) e o painel com o link novo (área comum do `single` e do `split`, admin).

## 5.6 i18n

Nos três idiomas (seção 10.7):

- `components.header.session`: `menuLabel`, `goToPanel`, `myArea`, `adminArea`, `accountSettings`, `signOut`,
  `signOutFailed`.
- `apps.app.shared.siteLink`: `viewSite`, `backToSite`, `opensInNewTab`.

O `/develop` roda `/i18n-sync`; o teste de paridade cobre as chaves.

## 6. Autorização e segurança

- **Nenhum endpoint sem guarda.** O `GET` novo checa a origem antes de ler o cookie e responde só sobre o dono do
  cookie. O dado vem da API com o cookie como credencial, pelos guards de sempre (`resolveApiActor`,
  `requireOwnAccountApi`).
- **CSRF:** o `GET` não muda estado. A checagem de origem fica pelo mesmo critério das outras rotas de sessão e
  porque a resposta tem dado pessoal; sem `Access-Control-Allow-Origin`, outro site não lê a resposta de qualquer
  jeito. O `DELETE` da landing é o existente, com a checagem existente.
- **Cache:** `private, no-store` + `Vary: Cookie` em toda resposta. Nenhum dado de sessão entra em HTML, RSC ou
  página estática da landing: o estado vive só no cliente.
- **Dado mínimo:** nome, e-mail, URL do avatar e papel. Nada de uid, token ou preferência.
- **Impersonação:** a leitura não manda `x-panel-request-role` nem o alvo, então a landing sempre mostra o admin como
  ele mesmo, nunca a pessoa personificada. Ir ao site encerra a impersonação (pergunta 4), em linha com
  `docs/AUTH-PANEL.md` §5, regra 4 ("Voltar para o painel admin limpa o alvo"). Sem isso, o "Área admin" da landing
  levaria a `/admin`, que devolve o admin personificando para a área comum (`(admin)/admin/layout.tsx:47-49`).
- **Sair pela landing** usa `sessionDELETE`, que pede à API para marcar a sessão como encerrada e limpa o cookie com o
  mesmo `Domain` (`session-routes.ts:183-197`). O outro front-end aberto no navegador perde a sessão na próxima carga
  ou renovação, com o aviso "Esta sessão foi encerrada" (`docs/AUTH-SSO.md`, "Logout"). No `single` o IndexedDB do
  Firebase é o mesmo da landing, então o aviso aparece uma vez na próxima visita ao sign-in ou ao painel.
- **`rel="noopener noreferrer"`** no link do `split`; nenhum `rel="opener"` (ver pergunta 1).
- `security-audit` no `/review`, em modo de orientação, sobre a rota nova e a CSP.

## 7. Testes (Vitest, nível mais barato)

| # | Arquivo | Nível | O que prova |
|---|---------|-------|-------------|
| T1 | `packages/auth/__tests__/sessionSummaryRoute.test.ts` (novo) | handler com `next/headers` mockado (padrão de `sessionRoutesAuthority.test.ts`) | outra origem → 403 `AUTH_FORBIDDEN_ORIGIN`; `Sec-Fetch-Site: same-origin` sem `Origin` passa; sem cookie → 200 `{ data: null }` e o leitor não é chamado; leitor `null` → 200 `{ data: null }` e nenhum `cookies().set`; leitor com resumo → 200 com o resumo; `User-Agent` repassado; `Cache-Control: private, no-store` e `Vary: Cookie` em todos os ramos, inclusive o 403 |
| T2 | `packages/sdk/__tests__/sessionSummary.test.ts` (novo) | módulo com `axios` mockado (padrão de `sessionAuthority.test.ts`) | `me` + `account` ok → resumo completo; `type: "admin"` → `kind: "admin"`; `account` rejeita com 403 → resumo com nome e avatar `null`; `me` rejeita → `null`; sem `url` → `null` sem requisição; o `Authorization` leva o cookie e cada leitura usa um cliente novo |
| T3 | `apps/web/__tests__/landingSessionLinks.test.ts` (novo, `node`) | função pura com `vi.stubEnv` | a tabela da seção 5.1 inteira; `resolvePanelHref` nos dois modos e sem barra dupla com `APP_URL` terminado em `/` |
| T4 | `apps/web/__tests__/pricingCta.test.ts` (sem mudança) | já existe | `resolvePanelHomeHref` igual depois de passar a usar `resolvePanelHref` |
| T5 | `apps/web/__tests__/headerSession.test.tsx` (novo, `// @vitest-environment jsdom`) | componente com `fetch` mockado e `vi.mock("@repo/auth/provider", () => { throw … })` | o cabeçalho monta sem carregar o provider do Firebase; nenhuma leitura síncrona na montagem (só depois do `setTimeout`/idle, com timers falsos); `{ data: null }`, 403 e rede caída → visitante; resumo → gatilho com `aria-label` com o nome, botão "Minha área" como `<a href="/pt-br/dashboard">` no `single` e "Ir para o painel" com `APP_URL` no `split`; admin → "Área admin"; estado de visitante com `inert` e `aria-hidden` quando logado; "Sair" chama `DELETE`, volta ao visitante e move o foco para "Entrar"; falha no `DELETE` mantém logado e chama `errorAlert`; duplo clique em "Sair" faz um `DELETE` só |
| T6 | `apps/web/__tests__/securityHeaders.test.ts` ou `securityPolicySources.test.ts` (estender) | política | `img-src` da web inclui `https://lh3.googleusercontent.com`, e o Storage quando configurado |
| T7 | `apps/app/__tests__/siteHomeUrl.test.ts` (novo, `node`) | função pura com `vi.stubEnv` | `single` → `/pt-br`; `split` com `NEXT_PUBLIC_WEB_URL` → `{url}/pt-br`; `split` sem → `null` |
| T8 | `apps/app/__tests__/profileDropdownSiteLink.test.tsx` (novo, `jsdom`) | componente (padrão de `profileDropdownHelpLink.test.tsx`) | `split`: `<a target="_blank" rel="noopener noreferrer">` "Ver o site" com o aviso em `sr-only`; `single`: `<a href="/pt-br">` "Voltar ao site" sem `target`; `split` sem URL → item ausente; personificando no `split` → clique chama `setPanelEnvironment(ADMIN)`; personificando no `single` → `leaveImpersonation` e não `setPanelEnvironment`; sem impersonação → nenhum dos dois |
| T9 | `apps/app/__tests__/sidebarSiteLink.test.tsx` (novo, `jsdom`) | componente | `GlobalSidebar` com `footer` desenha o rodapé; sem `footer`, nada (barras existentes iguais); `SidebarCommon` e `SidebarAdmin` passam o link com o rótulo do modo |
| T10 | `apps/app/__tests__/topNavbar.test.tsx` (estender) | componente | botão de ícone com `aria-label` "Voltar ao site" e `href="/pt-br"` entre idioma e avatar, com a classe de `fullBar.nav`; o `Sheet` tem o link; sem `NEXT_PUBLIC_WEB_URL` no `single` o link continua (caminho relativo) |
| T11 | `apps/app/__tests__/authRequestPanel.test.tsx` (estender) | hook | `leaveImpersonation` grava papel `admin`, limpa o alvo nos cookies e não chama `router.push` nem `router.refresh` |
| T12 | `apps/e2e/tests/crossAppSignOut.spec.ts` (estender) | E2E no `split`, contra emulador e os três apps | entrar pelo app, abrir a landing, ver o gatilho do avatar, sair pelo menu da landing (`DELETE` em `WEB_URL/api/auth/session` ok), e o app mandar para o sign-in na próxima carga |

T12 é o único teste com processo externo. Ele prova o que os unitários não provam: o cookie real, gravado pelo app,
chega à rota da web, e o `DELETE` da web derruba a sessão do app pelo cookie compartilhado e pela marcação na API. Roda
no job `e2e` do CI (`pnpm e2e`), no `split`, como o resto da suíte.

Os três testes de cabeçalho existentes (`headerMobileMenu`, `headerMenuButton`, `headerInteractiveNesting`) passam a
montar o hook. A leitura é adiada e engole erro de rede, então eles devem continuar verdes sem mudança; se algum
reclamar de `fetch` pendente, o ajuste é um `vi.stubGlobal("fetch", …)` devolvendo `{ data: null }`, sem mexer em
asserção.

## 8. O que o `/test` percorre

**Ambiente.** `split`: `pnpm dev` com emulador e seed (`docs/SETUP.md`). `single`: `.env.local` por app como em
`docs/FORKING.md`, seção "Um domínio só", navegando por `localhost:3001`. Credenciais em
`.claude/dev-credentials.local.md`, nunca no relatório.

**Matriz:** claro e escuro, 390 px e 1440 px (1024 e 1280 px no `TopNavbar`), pt-br, en e es.

Fluxos nomeados:

1. **Comum, `split`.** No painel, "Ver o site" na barra lateral e no menu do avatar: abre a landing numa aba nova; o
   painel continua na aba de origem. Na landing, o gatilho do avatar aparece; o menu mostra nome, e-mail, "Ir para o
   painel", "Configurações da conta" e "Sair". "Ir para o painel" abre o painel na própria aba da landing (seção 1,
   ressalva). "Configurações da conta" abre `/{locale}/account` do painel.
2. **Comum, `single`.** No cabeçalho da área comum, o ícone do site (1280 px) e o item no menu recolhido (390 px):
   mesma aba, landing com o menu de sempre e o avatar. "Minha área" volta a `/{locale}/dashboard`. Voltar do
   navegador depois disso não quebra nenhuma das duas telas.
3. **Admin.** No `/admin` (barra lateral) dos dois modos, o link do site no rodapé da barra e no menu do avatar. Na
   landing, "Área admin" leva a `/{locale}/admin` e "Configurações da conta" a `/{locale}/admin/account`.
4. **Admin personificando.** No `single`: escolher uma pessoa no seletor, clicar em "Voltar ao site", ver a landing
   com o avatar do admin (não da pessoa), clicar em "Área admin" e cair no `/admin` com barra lateral, sem
   impersonação. No `split`: "Ver o site" abre a landing numa aba nova e a aba do painel vai para o `/admin`.
5. **Sair pela landing.** Nos dois modos: "Sair" no menu da landing volta o cabeçalho ao visitante, o foco fica em
   "Entrar" (ou no conteúdo, no celular), e abrir o painel leva ao sign-in. No `split`, a aba do painel que estava
   aberta perde a sessão na próxima carga, com o aviso de sessão encerrada.
6. **Visitante.** Sem sessão, o cabeçalho é idêntico ao de hoje nas larguras da matriz.
7. **Formulário alterado, `single`.** Editar uma entidade e clicar em "Voltar ao site": aparece o aviso nativo do
   navegador.

**Medições:**

- **Requisição.** No DevTools ou com `curl`: `GET /api/auth/session` com `Sec-Fetch-Site: same-origin` e sem cookie →
  200 `{"data":null}`; com cookie → 200 com o resumo; sem `Origin` nem `Sec-Fetch-Site` → 403. Todas com
  `cache-control: private, no-store` e `vary: Cookie`. No `single`, a mesma rota pela porta 3001 responde pelo app.
- **Firebase fora da landing.** Na aba de rede da home logada, nenhum chunk do Firebase nem chamada a
  `identitytoolkit`/`securetoken`.
- **Estaticidade.** `pnpm --filter web build` continua listando as páginas da landing como estáticas (○ ou ●), sem
  virarem dinâmicas (ƒ).
- **CLS da troca.** Na home logada, `PerformanceObserver` de `layout-shift` (com `buffered: true`) via `agent-browser
  eval`, somado até 3 s depois do load: alvo **< 0,01**, em 390 e 1440 px, nos três idiomas.
- **Lighthouse.** O `/develop` roda `pnpm --filter web build && pnpm lighthouse` **antes** de mudar código e anota no
  handoff a tabela de `apps/e2e/lighthouse-results/summary.md` (pasta fora do Git). O `/test` roda de novo com o código
  novo. O Lighthouse mede visitante, que é o caso do tráfego da landing: a única diferença esperada é uma requisição a
  mais de ~20 bytes depois do idle. Critério: CLS igual, "Best Practices" igual, sem erro novo no console, performance
  dentro da variação da ferramenta (±3 pontos, TBT ±50 ms). Diferença maior vira achado.
- **Largura do `TopNavbar`.** `scrollWidth <= clientWidth` a 1024 px (comum) e 1280 px (admin personificando) nos três
  idiomas, com o ícone novo.

Gate de 6 perguntas (`DESIGN.md` §5) e `/impeccable audit` nas telas da seção 5.5.

**O que depende de infra externa (🔒):** a sessão entre subdomínios em produção (`SESSION_COOKIE_DOMAIN` com domínio
real). Em dev o cookie host-only de `localhost` cobre o mesmo caminho de código.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Landing mostra a sessão no cabeçalho**
  Com sessão válida, a landing troca "Entrar" e "Cadastrar" pelo gatilho do avatar e, a partir de 768 px, pelo botão
  da área. Abaixo de 768 px aparece só o avatar, e o botão da área fica no menu do avatar e no painel móvel. Sem
  sessão, com sessão revogada ou com a API fora do ar, o cabeçalho é idêntico ao de hoje, inclusive o "Entrar na lista"
  do modo de pré-lançamento.

- [ ] **Rótulo e destino do botão da área por modo e papel**
  Usuário comum vê "Ir para o painel" no `split`, levando a `{NEXT_PUBLIC_APP_URL}/{locale}`, e "Minha área" no
  `single`, levando a `/{locale}/dashboard`. O admin vê "Área admin" nos dois, levando ao `/admin` do painel. No
  `split` sem `NEXT_PUBLIC_APP_URL`, o botão não aparece e o menu fica só com "Sair".

- [ ] **Menu do avatar da landing**
  O menu mostra nome e e-mail no topo (e-mail só, quando não há nome), o botão da área, "Configurações da conta" e
  "Sair". "Configurações da conta" leva a `/{locale}/account` para o usuário comum e a `/{locale}/admin/account` para o
  admin. Nome com 60 caracteres fica truncado no menu e não muda a largura do gatilho. Sem foto, aparecem as iniciais
  do nome ou do e-mail.

- [ ] **Links da landing para o painel no `single`**
  No `single`, o botão da área e os itens do menu são `<a>` com caminho relativo, carregam um documento novo e não
  tentam transição do roteador da landing. Voltar do navegador depois de ir para a área logada devolve a landing com o
  cabeçalho logado, sem erro.

- [ ] **"Ir para o painel" no `split` não abre aba nova**
  No `split`, "Ir para o painel" abre o painel na própria aba da landing. A aba do painel de onde a pessoa veio
  continua aberta. O link não usa `target`, e a CSP e a política de opener dos dois apps continuam as mesmas.

- [ ] **Sessão descoberta sem Firebase e depois da página pronta**
  A home, os preços e o contato da landing não carregam nenhum chunk do Firebase nem chamam `identitytoolkit` ou
  `securetoken` quando a pessoa está logada. A requisição `GET /api/auth/session` só sai depois do carregamento, e até
  ela responder o cabeçalho de visitante fica na tela. O build continua gerando as páginas da landing como estáticas.

- [ ] **Rota de leitura da sessão**
  `GET /api/auth/session` com `Sec-Fetch-Site: same-origin` ou `Origin` do próprio host responde 200 `{ "data": null }`
  sem cookie e 200 com `displayName`, `email`, `avatarUrl` e `kind` com cookie válido. De outra origem, ou sem `Origin`
  e sem `Sec-Fetch-Site: same-origin`, responde 403 com `error.code` `AUTH_FORBIDDEN_ORIGIN`. Um cookie inválido não é
  apagado pela leitura. No `single`, a mesma rota no domínio público é respondida pelo app.

- [ ] **Nada de sessão em cache**
  Toda resposta da rota de leitura, inclusive a 403, sai com `Cache-Control: private, no-store` e `Vary: Cookie`.
  Nenhuma página da landing traz nome, e-mail ou avatar no HTML servido. Duas pessoas em navegadores diferentes nunca
  veem o cabeçalho uma da outra.

- [ ] **Sem salto de layout na troca**
  Quando a resposta chega, idioma, tema e o resto do cabeçalho não se mexem e o conteúdo abaixo não desce. O CLS medido
  na home logada até 3 s depois do load fica abaixo de 0,01 em 390 e 1440 px, nos três idiomas.

- [ ] **Lighthouse da landing não piora**
  `pnpm lighthouse` depois da mudança dá o mesmo CLS e a mesma nota de "Best Practices" que a medição anterior, sem erro
  novo no console, com a performance dentro de ±3 pontos e o TBT dentro de ±50 ms. O visitante anônimo recebe 200 na
  leitura, nunca 401, para não gerar erro de console.

- [ ] **Sair pela landing encerra a sessão nos dois apps**
  "Sair" no menu da landing chama `DELETE /api/auth/session`, volta o cabeçalho ao visitante e leva o foco a "Entrar"
  (ou ao conteúdo, abaixo de 768 px). Abrir o painel em seguida leva ao sign-in. No `split`, a aba do painel já aberta
  perde a sessão na próxima carga ou renovação, com o aviso de sessão encerrada. Duplo clique em "Sair" faz um único
  `DELETE`; se ele falhar, o cabeçalho continua logado e aparece um toast de erro traduzido.

- [ ] **"Ver o site" no `split`**
  No `split`, o painel comum e o admin têm "Ver o site" no fim da barra lateral (com tooltip quando a barra está
  recolhida) e no menu do avatar. O link abre `{NEXT_PUBLIC_WEB_URL}/{locale}` numa aba nova, com
  `rel="noopener noreferrer"`, e o leitor de tela anuncia que abre em nova aba. Sem `NEXT_PUBLIC_WEB_URL`, o item não
  aparece em lugar nenhum.

- [ ] **"Voltar ao site" no `single`**
  No `single`, a área comum mostra o ícone do site com `aria-label` "Voltar ao site" entre o idioma e o avatar a partir
  de 1024 px (1280 px com o seletor do admin), o item no menu recolhido abaixo disso e o item no menu do avatar. O
  `/admin` tem o link no rodapé da barra lateral e no menu do avatar. Todos levam a `/{locale}` na mesma aba, com o menu
  original da landing.

- [ ] **Cabeçalho do `single` cabe com o ícone novo**
  Com o ícone do site, a 1024 px (usuário comum) e a 1280 px (admin personificando), nos três idiomas, a página não
  ganha rolagem horizontal e o avatar não sai da tela. Abaixo dos breakpoints, o ícone sai da barra e o link aparece no
  menu recolhido.

- [ ] **Ir ao site encerra a impersonação**
  Um admin personificando que clica no link do site deixa de personificar: no `single`, a landing abre na mesma aba e
  "Área admin" leva ao `/admin` com barra lateral, sem voltar para a área comum; no `split`, a landing abre numa aba
  nova e a aba do painel vai para o `/admin`. A landing mostra o nome e o avatar do admin, nunca os da pessoa
  personificada. Usuário comum e admin sem impersonação seguem o link sem nenhum outro efeito.

- [ ] **Formulário alterado ao sair para o site**
  No `single`, com um formulário alterado, clicar em "Voltar ao site" dispara o aviso nativo do navegador de saída da
  página; cancelar mantém o formulário com o que foi digitado. No `split` o link abre outra aba e o formulário fica
  como estava.

- [ ] **`split` e visitante sem regressão**
  Sem sessão, a landing não muda em nenhuma largura nem idioma. No painel do `split`, a barra lateral, o `Navbar` e o
  menu do avatar continuam iguais, com o item novo a mais. A suíte E2E roda no `split` e passa, com o caso novo de
  sair pela landing.

- [ ] **Três idiomas em paridade**
  "Abrir menu da conta", "Ir para o painel", "Minha área", "Área admin", "Configurações da conta", "Sair", a mensagem de
  falha ao sair, "Ver o site", "Voltar ao site" e "(abre em nova aba)" existem em pt-br, en e es, e o teste de paridade
  passa. Nenhum desses textos, inclusive `aria-label` e tooltip, fica fixo no JSX.

- [ ] **Tema claro e escuro**
  Em claro e escuro, o gatilho do avatar, o menu da landing, o ícone do `TopNavbar` e o item da barra lateral usam só
  tokens, o texto passa 4,5:1 e o anel de foco passa 3:1. Nenhuma cor nova aparece; o botão da área usa o `--primary`
  como o "Cadastrar" de hoje.

---

# Etapa 2: Blueprint técnico

## 10.1 Contrato

`packages/auth/types.ts`:

```ts
export type SessionSummary = {
    displayName: string | null;
    email: string | null;
    avatarUrl: string | null;
    kind: "admin" | "common";
};

export type SessionSummaryReader = {
    read: (credential: string, userAgent: string | null) => Promise<SessionSummary | null>;
};
```

`packages/sdk/src/client/sessionSummary.ts`:

```ts
export function createSessionSummaryReader(url: string | undefined, project: Project): SessionSummaryReader {
    return {
        async read(credential, userAgent) {
            if (!url) {
                return null;
            }
            const client = new Client({ url, project, context: "common" });
            client.setAuthorizationHeader(credential);
            if (userAgent) {
                client.setHeader("User-Agent", userAgent);
            }
            const [me, account] = await Promise.allSettled([client.authApi.me(), client.account.me()]);
            if (me.status !== "fulfilled" || typeof me.value.uid !== "string") {
                return null;
            }
            const profile = account.status === "fulfilled" ? account.value : null;
            return {
                kind: me.value.type === UserType.ADMIN ? "admin" : "common",
                email: me.value.email ?? null,
                displayName: profile?.displayName ?? null,
                avatarUrl: profile?.avatarUrl ?? null,
            };
        },
    };
}
```

## 10.2 Handler

`packages/auth/session-routes.ts`:

```ts
const NO_STORE_HEADERS = { "Cache-Control": "private, no-store", Vary: "Cookie" } as const;

/**
 * GET /api/auth/session: who is signed in, for a page that does not load the Firebase
 * client. A visitor gets `data: null` with 200: a 401 would surface as a console error.
 */
export async function sessionSummaryGET(request: Request, reader: SessionSummaryReader): Promise<Response> {
    if (!isSameOriginRequest(request)) {
        return Response.json({ error: { code: "AUTH_FORBIDDEN_ORIGIN" } }, { status: HTTP_STATUS.FORBIDDEN, headers: NO_STORE_HEADERS });
    }
    const credential = await readSessionCookie();
    const summary = credential ? await reader.read(credential, request.headers.get("user-agent")) : null;
    return Response.json({ data: summary }, { headers: NO_STORE_HEADERS });
}
```

`refuseForeignOrigin` devolve a resposta sem os cabeçalhos de cache; o `GET` monta a própria 403 para levá-los, ou
`refuseForeignOrigin` passa a aceitar `headers` opcionais. O `/develop` escolhe a forma que não mexe nas respostas das
outras rotas (T1 e `sessionRoutesAuthority.test.ts` fixam).

## 10.3 Payload e resposta de exemplo

```http
GET /api/auth/session
Sec-Fetch-Site: same-origin
Cookie: access-token=…
```

```json
{ "data": { "displayName": "Ana Souza", "email": "ana@example.com", "avatarUrl": null, "kind": "common" } }
```

Visitante: `{ "data": null }`. Outra origem: `403 { "error": { "code": "AUTH_FORBIDDEN_ORIGIN" } }`.

## 10.4 Persistência

N/A.

## 10.5 Árvore de arquivos

```
packages/auth/
  types.ts                                   ← SessionSummary, SessionSummaryReader (editar)
  session-routes.ts                          ← sessionSummaryGET (editar)
  __tests__/sessionSummaryRoute.test.ts      ← T1 (novo)
packages/sdk/
  src/client/sessionSummary.ts               ← createSessionSummaryReader (novo)
  __tests__/sessionSummary.test.ts           ← T2 (novo)
apps/web/
  app/api/auth/session/route.ts              ← GET (editar)
  shared/lib/sessionSummaryReader.ts         ← instância do leitor (novo)
  shared/lib/landingSession.ts               ← fetchLandingSession, endLandingSession, resolveSessionLinks (novo)
  shared/lib/pricingCta.ts                   ← resolvePanelHref; resolvePanelHomeHref passa a usá-la (editar)
  app/[locale]/components/header/
    index.tsx                                ← SessionSlot no cluster e no painel móvel (editar)
    sessionSlot.tsx                          ← SessionSlot + menu do avatar (novo, "use client")
    useLandingSession.ts                     ← hook (novo)
  proxy.ts                                   ← imgSrc do avatar (editar)
  __tests__/landingSessionLinks.test.ts      ← T3 (novo)
  __tests__/headerSession.test.tsx           ← T5 (novo)
  __tests__/securityHeaders.test.ts          ← T6 (estender)
apps/app/
  app/api/auth/session/route.ts              ← GET (editar)
  lib/server/sessionSummaryReader.ts         ← instância do leitor (novo)
  shared/lib/siteHomeUrl.ts                  ← (novo)
  shared/hooks/useSiteLink.ts                ← (novo)
  shared/providers/AuthRequestPanelContext.tsx ← leaveImpersonation (editar)
  shared/components/ui/ProfileDropdown.tsx   ← item do site (editar)
  shared/components/ui/Sidebar.tsx           ← prop footer + SidebarFooter (editar)
  shared/components/ui/SidebarSiteLink.tsx   ← (novo)
  shared/components/ui/TopNavbar.tsx         ← ícone no cluster + item no Sheet (editar)
  app/[locale]/(authenticated)/(common)/sidebar.tsx        ← footer (editar)
  app/[locale]/(authenticated)/(admin)/admin/sidebar.tsx   ← footer (editar)
  __tests__/siteHomeUrl.test.ts              ← T7 (novo)
  __tests__/profileDropdownSiteLink.test.tsx ← T8 (novo)
  __tests__/sidebarSiteLink.test.tsx         ← T9 (novo)
  __tests__/topNavbar.test.tsx               ← T10 (estender)
  __tests__/authRequestPanel.test.tsx        ← T11 (estender)
apps/e2e/tests/crossAppSignOut.spec.ts       ← T12 (estender)
packages/internationalization/translations/
  components/header/index.ts                 ← session (editar)
  apps/app/shared/siteLink.ts                ← bloco novo
  apps/app/shared/index.ts                   ← registrar siteLink (editar)
docs/
  AUTH-SSO.md · AUTH-PANEL.md · SETUP.md
```

Arquivos que **não** mudam: `apps/web/app/[locale]/clientLayout.tsx`, `ZoneLink.tsx`, `packages/next-config/app-layout.ts`,
`packages/security/middleware.ts`, `Navbar.tsx`, `PanelNavbarControls.tsx`, `(common)/topNavigation.tsx`,
`(common)/layout.tsx`, `(admin)/admin/layout.tsx`, `contactPageUrl.ts`, toda a `apps/api`.

## 10.6 Pseudo-diffs

`apps/web/app/api/auth/session/route.ts` (o da `apps/app` igual, com o leitor dela):

```diff
-import { sessionDELETE, sessionPOST } from "@repo/auth/session-routes";
+import { sessionDELETE, sessionPOST, sessionSummaryGET } from "@repo/auth/session-routes";
 import { sessionAuthority } from "@/shared/lib/sessionAuthority";
+import { sessionSummaryReader } from "@/shared/lib/sessionSummaryReader";
+
+export function GET(request: Request) {
+    return sessionSummaryGET(request, sessionSummaryReader);
+}
```

`apps/web/shared/lib/pricingCta.ts`:

```diff
+export function resolvePanelHref({ appUrl, locale, path }: { appUrl: string | undefined; locale: string; path: string }): string | null {
+    if (isSingleLayout()) {
+        return `/${locale}${path}`;
+    }
+    return appUrl ? `${panelOrigin(appUrl)}/${locale}${path}` : null;
+}
+
 export function resolvePanelHomeHref({ appUrl, locale }: { appUrl: string | undefined; locale: string }): string | null {
-    if (isSingleLayout()) {
-        return `/${locale}${commonHomeSuffix()}`;
-    }
-    return appUrl ? `${panelOrigin(appUrl)}/${locale}` : null;
+    return resolvePanelHref({ appUrl, locale, path: commonHomeSuffix() });
 }
```

`apps/web/app/[locale]/components/header/index.tsx`:

```diff
+    const session = useLandingSession();
 …
-                    <div className="flex flex-row items-center gap-2">
-                        <ZoneLink …>{headerCopy.signIn}</ZoneLink>
-                        <ZoneLink …>{prelaunch ? headerCopy.joinWaitlist : headerCopy.signUp}</ZoneLink>
-                    </div>
+                    <SessionSlot
+                        guest={/* os dois ZoneLink de hoje, sem mudança */}
+                        session={session}
+                    />
 …
-                                <ZoneLink className=… href={`/${locale}/sign-in`} onClick={followPanelLink(`/${locale}/sign-in`)}>
-                                    {headerCopy.signIn}
-                                </ZoneLink>
+                                {/* signed-in → ZoneLink do botão da área; senão o Entrar de hoje */}
```

`apps/web/app/[locale]/components/header/sessionSlot.tsx` (esqueleto):

```tsx
"use client";

export function SessionSlot({ guest, session }: { guest: ReactNode; session: LandingSession }) {
    const signedIn = session.state.status === "signed-in";
    return (
        <div className="grid items-center justify-items-end *:[grid-area:1/1]">
            <div aria-hidden={signedIn || undefined} className={cn("flex items-center gap-2", signedIn && "invisible")} inert={signedIn}>
                {guest}
            </div>
            {signedIn ? (
                <div className="fade-in-0 flex animate-in items-center gap-2 duration-150">
                    {/* ZoneLink botão da área: hidden md:inline-flex, buttonVariants({ size: "sm" }) */}
                    {/* DropdownMenu: gatilho Avatar size-8; conteúdo: nome/e-mail, área, conta, separador, Sair */}
                </div>
            ) : null}
        </div>
    );
}
```

`apps/app/shared/providers/AuthRequestPanelContext.tsx`:

```diff
 export type AuthRequestPanelContextValue = {
 …
+    /** Drops impersonation without navigating: the caller is about to leave the document. */
+    leaveImpersonation: () => void;
 };
 …
+    const leaveImpersonation = useCallback(() => {
+        store.getState().setPanelRequestRole(UserRoleLevel.ADMIN);
+    }, [store]);
 …
     return {
 …
+        leaveImpersonation,
     };
```

`apps/app/shared/lib/siteHomeUrl.ts`:

```ts
export const siteHomeUrl = (locale: string): string | null => {
    if (isSingleLayout()) {
        return `/${locale}`;
    }
    return env.NEXT_PUBLIC_WEB_URL ? `${env.NEXT_PUBLIC_WEB_URL}/${locale}` : null;
};
```

`apps/app/shared/hooks/useSiteLink.ts`:

```ts
export function useSiteLink() {
    const { dictionary, locale } = getDictionary();
    const siteLinkCopy = dictionary.apps.app.shared.siteLink;
    const { isImpersonating, setPanelEnvironment, leaveImpersonation } = useAuthRequestPanel();
    const href = siteHomeUrl(locale);
    if (!href) {
        return null;
    }
    const sameTab = isSingleLayout();
    return {
        href,
        label: sameTab ? siteLinkCopy.backToSite : siteLinkCopy.viewSite,
        opensInNewTab: !sameTab,
        newTabHint: siteLinkCopy.opensInNewTab,
        anchorProps: sameTab ? {} : ({ target: "_blank", rel: "noopener noreferrer" } as const),
        onClick: () => {
            if (!isImpersonating) {
                return;
            }
            if (sameTab) {
                leaveImpersonation();
                return;
            }
            setPanelEnvironment(UserRoleLevel.ADMIN);
        },
    };
}
```

`ProfileDropdown.tsx`:

```diff
+    const siteLink = useSiteLink();
 …
+                    {siteLink && (
+                        <DropdownMenuItem asChild>
+                            <a href={siteLink.href} onClick={siteLink.onClick} {...siteLink.anchorProps}>
+                                <GlobeIcon className="text-muted-foreground" />
+                                <span>{siteLink.label}</span>
+                                {siteLink.opensInNewTab && <span className="sr-only">{siteLink.newTabHint}</span>}
+                            </a>
+                        </DropdownMenuItem>
+                    )}
                     {helpHref && (
```

`Sidebar.tsx`:

```diff
 type GlobalSidebarProperties = {
     readonly children: ReactNode;
     readonly routes: NavItem[];
+    readonly footer?: ReactNode;
 };
 …
                 </SidebarContent>
+                {footer ? <SidebarFooter>{footer}</SidebarFooter> : null}
             </Sidebar>
```

`(common)/sidebar.tsx` e `(admin)/admin/sidebar.tsx`:

```diff
-    return <GlobalSidebar routes={routes}>{children}</GlobalSidebar>;
+    return <GlobalSidebar footer={<SidebarSiteLink />} routes={routes}>{children}</GlobalSidebar>;
```

`TopNavbar.tsx`:

```diff
+    const siteLink = useSiteLink();
 …
                 <div className="hidden sm:flex">
                     <LanguageSwitcher icon triggerProps={ICON_BUTTON_PROPS} />
                 </div>
+                {siteLink ? (
+                    <Tooltip>
+                        <TooltipTrigger asChild>
+                            <a aria-label={siteLink.label} className={cn(buttonVariants({ size: "icon", variant: "ghost" }), ICON_BUTTON_PROPS.className, "hidden", fullBar.nav)} href={siteLink.href} onClick={siteLink.onClick}>
+                                <GlobeIcon aria-hidden="true" />
+                            </a>
+                        </TooltipTrigger>
+                        <TooltipContent>{siteLink.label}</TooltipContent>
+                    </Tooltip>
+                ) : null}
                 <ProfileDropdown />
 …
+                        {/* no Sheet, depois do <nav>: <a className={SHEET_LINK_CLASS} …><GlobeIcon />{siteLink.label}</a> */}
```

`fullBar.nav` é `lg:flex`/`xl:flex`; com o `hidden` antes, o ícone aparece só com a barra cheia, como o `<nav>`.

`apps/web/proxy.ts`:

```diff
+const GOOGLE_AVATAR_ORIGIN = "https://lh3.googleusercontent.com";
 …
-    imgSrc: brandLogoOrigin ? [brandLogoOrigin] : [],
+    imgSrc: [
+        GOOGLE_AVATAR_ORIGIN,
+        ...(isStorageConfigured ? [STORAGE_ORIGIN] : []),
+        ...(storageEmulatorOrigin ? [storageEmulatorOrigin] : []),
+        ...(brandLogoOrigin ? [brandLogoOrigin] : []),
+    ],
```

`isStorageConfigured` e `storageEmulatorOrigin` seguem a mesma leitura de env do `apps/app/proxy.ts`. Se a web não
tiver as variáveis de Storage no `env.ts`, fica só o Google e o Storage de produção (`STORAGE_ORIGIN` fixo); o
`/develop` confere sem acrescentar env nova.

Docs:

- `docs/AUTH-SSO.md`: em "Modelo", a peça nova (`GET /api/auth/session`, quem responde em cada modo, 200 com
  `data: null` para visitante, `no-store`); na tabela "Arranjo dos apps", uma linha "Cabeçalho da landing com sessão |
  rota da web | rota do app, pelo rewrite".
- `docs/AUTH-PANEL.md` §5: regra 10, "Ir ao site encerra a impersonação", com o porquê
  (`(admin)/admin/layout.tsx:47-49`).
- `docs/SETUP.md`, "Lighthouse da landing": a medição é de visitante; a leitura de sessão é uma requisição a mais
  depois do idle.

## 10.7 i18n

`components/header/index.ts`, dentro de cada idioma:

```ts
session: {
    menuLabel: "Abrir menu da conta",        // en "Open account menu"        · es "Abrir menú de la cuenta"
    goToPanel: "Ir para o painel",           // en "Go to dashboard"          · es "Ir al panel"
    myArea: "Minha área",                    // en "My area"                  · es "Mi área"
    adminArea: "Área admin",                 // en "Admin area"               · es "Área de administración"
    accountSettings: "Configurações da conta", // en "Account settings"       · es "Configuración de la cuenta"
    signOut: "Sair",                         // en "Sign out"                 · es "Salir"
    signOutFailed: "Não foi possível sair. Tente de novo.", // en "Could not sign out. Try again." · es "No se pudo salir. Inténtalo de nuevo."
},
```

`apps/app/shared/siteLink.ts` (novo) e registro em `shared/index.ts` como `siteLink: siteLinkTranslations[locale]`,
igual a `topNavigation`:

```ts
export const siteLinkTranslations = {
    "pt-br": { viewSite: "Ver o site", backToSite: "Voltar ao site", opensInNewTab: "(abre em nova aba)" },
    en: { viewSite: "View site", backToSite: "Back to site", opensInNewTab: "(opens in a new tab)" },
    es: { viewSite: "Ver el sitio", backToSite: "Volver al sitio", opensInNewTab: "(se abre en una pestaña nueva)" },
};
```

Nenhuma entrada em `apiErrors`.

## 10.8 Ordem de implementação e de commits

Um commit por pacote e por unidade, na ordem de dependência:

1. `feat(auth): session summary route for pages without the Firebase client`: `types.ts`, `session-routes.ts`, T1.
2. `feat(sdk): server-side session summary reader`: `sessionSummary.ts`, T2.
3. `feat(web): read the session in the landing header`: rota, leitor, `landingSession.ts`, `pricingCta.ts`,
   `useLandingSession.ts`, `sessionSlot.tsx`, `header/index.tsx`, T3, T5.
4. `feat(web): allow account avatars in the landing image policy`: `proxy.ts`, T6.
5. `feat(app): answer the session summary behind the landing rewrite`: rota e leitor do app.
6. `feat(app): link back to the site from the panel`: `siteHomeUrl.ts`, `useSiteLink.ts`, `leaveImpersonation`,
   `ProfileDropdown.tsx`, `Sidebar.tsx`, `SidebarSiteLink.tsx`, as duas `sidebar.tsx`, `TopNavbar.tsx`, T7 a T11.
7. `test(e2e): sign out from the landing ends the panel session`: T12.
8. `feat(internationalization): landing session and site link labels`.
9. `docs: describe the landing session check`: os três documentos.
10. `docs(features): landing-session-awareness`: artefatos do fluxo, por último.

Os commits 3 e 6 importam chaves que só chegam no 8; o build e o typecheck rodam no estado final. Se o `/review`
quiser cada commit verde sozinho, o 8 sobe para antes do 3, como no plano anterior.

## 10.9 Env nova

Nenhuma. A landing usa `NEXT_PUBLIC_API_URL` e `NEXT_PUBLIC_APP_URL`, o painel usa `NEXT_PUBLIC_WEB_URL`, todas já
existentes.

## 11. Pré-requisitos manuais de infra

Nenhum novo. No `split` em produção com subdomínios, a landing só reconhece a sessão com `SESSION_COOKIE_DOMAIN`
preenchida, que a SSO já exige e que já está em `docs/PRE-PRODUCTION.md:574`. Nada novo entra em
`docs/PRE-PRODUCTION.md` por esta feature.

## 12. Riscos para o `/develop`

| Risco | Mitigação |
|-------|-----------|
| O header passa a importar algo que puxa o Firebase | `landingSession.ts` só com `fetch`; T5 mocka `@repo/auth/provider` lançando erro; o `/test` confere a aba de rede |
| A rota de leitura vira cache em alguma camada | `no-store` + `Vary: Cookie` em todo ramo (T1); a rota lê `cookies()`; o `/test` confere com `curl` |
| O anônimo passa a custar chamada à API ou ao Firebase | o handler sai no passo 2 sem cookie (T1 prova que o leitor não é chamado) |
| Salto de layout quando o estado logado é mais largo que o de visitante em algum idioma | gatilho sem nome e de largura fixa, slot empilhado; o `/test` mede CLS nos três idiomas |
| O `TopNavbar` estoura a largura com o ícone | ícone (36 px) em vez de texto; o `/test` mede `scrollWidth` a 1024 e 1280 px |
| `leaveImpersonation` re-renderiza a área comum como admin antes de a página sair | a navegação de documento começa no mesmo clique; não há `resetQueries` nem `router.*`; T11 |
| Os testes de cabeçalho existentes reclamam do `fetch` | leitura adiada e com erro engolido; se preciso, `vi.stubGlobal("fetch")` sem mudar asserção |
| Aviso "Esta sessão foi encerrada" depois de sair pela landing, no `single` | comportamento documentado da SSO para o outro front-end; o `/test` registra que aparece uma vez e não entra em laço |

---

## Perguntas em aberto

Todas já têm opção adotada, porque a rodada é autônoma. O usuário confirma ou inverte no relatório do `/cycle`.

1. **"Ir para o painel" no `split`: voltar para a aba do painel.** **Adotado:** abrir o painel na própria aba da
   landing, sem `target`. **Descartado:** (a) `target` com nome de janela, gravando `window.name` na aba do painel e
   abrindo a landing com `rel="opener"`; (b) fechar a aba da landing com `window.close()` quando ela tem uma entrada só
   no histórico; (c) trocar o COOP da landing para `unsafe-none`. **Por quê:** os dois apps mandam
   `same-origin-allow-popups` (`packages/security/middleware.ts:66-70`), e o navegador separa em grupos diferentes uma
   aba de outra origem aberta a partir do painel, o que quebra (a). (b) só funciona se a pessoa não navegou na landing
   e depende de regra de cada navegador. (c) afrouxa uma proteção do baseline de segurança por uma conveniência. A
   opção adotada atende ao "não abrir outra aba" da spec; voltar exatamente à aba anterior fica sem solução nesta
   arquitetura.
2. **Fonte da sessão no `split` para quem entrou só pelo painel (pergunta da spec).** **Adotado:** o cookie
   compartilhado, lido por um `GET` na rota de sessão da própria landing, que pergunta à API. **Descartado:** uma leitura
   "com o cookie do painel" direto na API. **Por quê:** com subdomínios e `SESSION_COOKIE_DOMAIN`, o cookie já chega à
   landing (`session.ts:61-72`); fora disso o navegador não manda o cookie de um host para outro, e nenhuma rota
   resolveria. O caso de domínios distintos fica fora do corte, como a spec já dizia.
3. **"Qualquer opção da área logada leva de volta à home logada".** **Adotado:** o botão da área leva à home logada
   (`/{locale}/dashboard`, `/{locale}` do painel ou `/{locale}/admin`); "Configurações da conta" leva à tela de conta
   daquela área. **Descartado:** mandar as duas opções para a home. **Por quê:** a spec lista "configurações da conta"
   como item do menu; mandá-lo para a home tornaria o item igual ao botão.
4. **Impersonação ao ir para o site (pergunta da spec).** **Adotado:** encerra, nos dois modos, com o mesmo efeito de
   escolher "Administração" no seletor (no `split` a aba do painel vai para o `/admin`; no `single` a landing abre na
   mesma aba). A landing mostra sempre o admin como ele mesmo. **Descartado:** manter a impersonação, ou esconder o
   link enquanto o admin personifica. **Por quê:** é a recomendação da spec e segue `docs/AUTH-PANEL.md` §5, regra 4.
   Mantendo, o "Área admin" da landing levaria ao `/admin`, que devolve quem personifica para a área comum
   (`(admin)/admin/layout.tsx:47-49`). Esconder o link contraria "o usuário pode sempre voltar à landing".
5. **Fonte do nome e do avatar.** **Adotado:** `GET /auth/me` (papel, e-mail) e `GET /account` (nome, avatar) em
   paralelo, pelo SDK, do servidor do front-end. **Descartado:** o registro do Firebase (`displayName`, `photoURL`) lido
   com o Admin SDK, ou um endpoint novo na API. **Por quê:** o avatar enviado pela conta fica no Firestore e não no
   Firebase, e o nome do Firebase fica velho até o token renovar (`ProfileDropdown.tsx:46-48`); o papel também está no
   Firestore (`apps/app/proxy.ts:285-289`). Um endpoint novo seria contrato a mais para dois campos que os existentes já
   devolvem.
6. **Onde o `TopNavbar` desenha o "Voltar ao site".** **Adotado:** o próprio `TopNavbar` chama `useSiteLink()`, como já
   faz com `PanelNavbarControls` e `ProfileDropdown`, com ícone entre o idioma e o avatar. **Descartado:** prop nova
   passada por `TopNavigationCommon`, como a seção 5.6 do plano anterior sugeria, ou rótulo em texto na barra. **Por
   quê:** o link não varia por página, então a prop só moveria a mesma chamada; texto passaria de 1024 px na conta de
   largura do plano anterior.
7. **Cabeçalho da landing desatualizado depois de sair em outra aba.** **Adotado:** lê na carga do documento e quando a
   página volta do bfcache. **Descartado:** reler a cada `visibilitychange`. **Por quê:** cada releitura logada custa
   duas chamadas à API; um link velho só leva ao sign-in, que é o comportamento certo.
8. **Nome no gatilho do avatar da landing.** **Adotado:** só o avatar no gatilho; nome e e-mail no topo do menu e no
   `aria-label`. **Descartado:** avatar com o primeiro nome, como o `ProfileDropdown` faz a partir de `md`. **Por quê:**
   a largura do nome é desconhecida até a resposta chegar e moveria o idioma e o tema (CLS). A spec diz "avatar com o
   nome"; o nome continua visível ao abrir o menu. Inverter é trocar a largura fixa do gatilho e aceitar algum CLS.
9. **Cookies de painel no sign-out pela landing.** **Adotado:** não mexer. **Descartado:** a rota `DELETE` do app
   apagar `bp:panel-request-role` e `bp:impersonate-firebase-uid`. **Por quê:** com a pergunta 4, quem veio do painel já
   saiu da impersonação; o que sobra é o mesmo estado de quando a sessão expira hoje, que a normalização trata
   (`docs/AUTH-PANEL.md` §5, regra 5). No `split` a web nem alcança esses cookies, que são do host do painel.
10. **Teste E2E.** **Adotado:** estender `crossAppSignOut.spec.ts` com o caso de sair pela landing. **Descartado:** só
    unitários. **Por quê:** é o único jeito barato de provar que o cookie real do app chega à rota da web e que o
    `DELETE` da web derruba o app; a suíte já sobe tudo no CI.
11. **Status da spec no `BACKLOG.md`.** **Adotado:** só o frontmatter e o resumo da spec vão para `in-progress`, com
    `feature: landing-session-awareness`; a linha do backlog fica como está até o próximo `/spec --sync` ou o
    `/spec --close`. **Descartado:** reescrever o `BACKLOG.md` agora. **Por quê:** o `BACKLOG.md` tem mudanças não
    commitadas da auditoria desta rodada, e quem reescreve a fila é o `/spec`.

# Plano: caminho sem idioma respeita o cookie `x-locale`

Tarefa direta 9 da fila de `specs/reference/AUDIT.md` (achado "A raiz da landing ignora o idioma escolhido"). Sem spec.
Branch em uso: `fix/cycle-backlog-2026-12-02`, que já altera `apps/web/proxy.ts` em outro pacote.

## 1. Contexto e objetivo

Quem escolhe inglês ou espanhol na landing e volta pela raiz cai em português, e a escolha some do cookie.
O `route()` de `apps/web/proxy.ts:140-158`, quando o primeiro segmento não é um idioma, redireciona para
`/${defaultLocale}${pathname}` e grava `x-locale` com o padrão (`:156-157`). O cookie que a mesma função grava
em `:161` nunca é lido. O `/test` da rodada mediu: depois de `GET /en`, `GET /` responde `location: /pt-br/`.

O proxy da app tem o mesmo trecho em `apps/app/proxy.ts:239-251`, e lá o cookie pesa mais: ele também é
gravado pela preferência de idioma da conta (`AccountPreferencesForm.tsx:94`), pelo onboarding
(`OnboardingClient.tsx:63`) e depois do login (`shared/lib/postLoginNavigation.ts:53`). Um link sem idioma
(`/entities`, `/account?tab=billing`) leva o usuário ao português e apaga a preferência que a conta acabou de gravar.

**Pronto quando:**

- caminho sem idioma redireciona para o idioma do cookie `x-locale` se ele for `pt-br`, `en` ou `es`; senão, para o padrão;
- o cookie só é regravado com o idioma do destino;
- o teste do proxy cobre cookie válido, inválido e ausente.

**Fora de escopo:**

- `Accept-Language`. O descarte de 2026-11-29 (`AUDIT.md:132`) trata de detectar o idioma na primeira visita;
  aqui a regra é respeitar uma escolha já gravada. As duas não colidem: sem cookie, o comportamento continua
  o de hoje (idioma padrão).
- `rewriteToDefaultLocale` (`apps/web/proxy.ts:128-138`), que serve o 404 de `/favicon.ico` e `/api` no idioma
  padrão e não toca no cookie. O idioma do 404 dessas duas rotas não é o defeito relatado.
- Extrair o nome `"x-locale"` para uma constante compartilhada. `packages/internationalization/client.ts:13` e
  `server.ts:13` têm cópias locais e os proxies usam o literal; unificar é refatoração fora da tarefa.

**Corte de MVP:** a mesma regra nos dois proxies, duas linhas de lógica em cada um, testes unitários.

## 2. Apps impactados

| App | Muda? | Por quê |
|-----|-------|---------|
| `apps/web` | sim | `route()` do proxy + `__tests__/proxyLocale.test.ts` |
| `apps/app` | sim | mesmo trecho em `route()` + `__tests__/proxy.test.ts` (decisão na seção 9) |
| `apps/api`, `packages/*` | não | `resolveLocale` já existe em `packages/internationalization/utils.ts:27-38` |

Sem dado no Firestore, sem contrato do SDK, sem rota da API, sem i18n nova, sem UI nova. Modo de produto e
plano não interferem.

## 3. Regra

```
destino = resolveLocale(request.cookies.get("x-locale")?.value)
redirect para /${destino}${pathname}[${search} na app]
cookie x-locale = destino
```

`resolveLocale` devolve o valor se ele for um dos três idiomas e, se não for, o padrão de
`getDefaultLocale()` validado (com `locales[0]` como último recurso). Isso cobre cookie ausente, vazio e
forjado (`x-locale=fr`, `x-locale=../`) sem código novo.

Efeito colateral aceito: se `NEXT_PUBLIC_DEFAULT_LOCALE` tiver um valor fora da lista, hoje o redirect vai
para `/<valor-inválido>/...`, que de novo não tem idioma válido e redireciona em cadeia. Com `resolveLocale`
o destino passa a ser `locales[0]`. Fica registrado porque muda comportamento, mesmo que para melhor.

O valor do cookie só escolhe entre três strings fixas, então não vira open redirect nem injeção no
`location`.

## 4. Segurança e impersonação

O cookie é preferência, não credencial. Na app a checagem de sessão continua acontecendo na requisição
seguinte, já com o idioma no caminho (`apps/app/proxy.ts:256-270`). Impersonação não lê nem grava
`x-locale`. N/A além disso.

## 5. Testes (nível: unitário, Vitest, sem processo externo)

Os dois arquivos já chamam `proxy()` com um `NextRequest` falso e `cookies()` de `next/headers` mockado.
Falta o falso `request.cookies.get` devolver o `x-locale`.

**`apps/web/__tests__/proxyLocale.test.ts`**

- `makeRequest` ganha um 4º parâmetro opcional `localeCookie?: string`; `cookies.get(name)` devolve
  `{ value: localeCookie }` quando `name === "x-locale"` e ele foi passado.
- Novo `describe("web proxy locale from cookie")`:
  - cookie `en`, `GET /` → `location` termina em `/en/`; `cookieSetMock` chamado uma vez com `["x-locale", "en", ...]`.
  - cookie `es`, `GET /pricing` → `/es/pricing`.
  - cookie `fr` (inválido) → `/pt-br/...` e cookie regravado com `pt-br`.
  - sem cookie → `/pt-br/...` (os testes atuais em `:93-98` e `:102-110` já cobrem; manter).
  - cookie `en` em caminho com idioma (`/es/pricing`) → o caminho vence: forwarded `es`, cookie `es`.

**`apps/app/__tests__/proxy.test.ts`**

- `makeRequest` ganha `locale?: string` em `options`; `cookies.get` passa a responder também a `"x-locale"`.
- Em `describe("proxy locale")`: cookie `en` + `/entities` → `/en/entities`; cookie `es` +
  `/account?tab=billing` → `/es/account?tab=billing` (a query continua); cookie `fr` → `/pt-br/entities`;
  sem cookie continua coberto por `:128-132`.

Os testes existentes que esperam `pt-br` no redirect continuam válidos, porque não mandam cookie.

## 6. O que o `/test` mede

Sem superfície visual nova: é redirect, e `curl` no build basta. Não precisa de `agent-browser`.

Com a landing servindo (`pnpm --filter web build && pnpm --filter web start`, porta 3001):

```bash
curl -s -D - -o /dev/null -b 'x-locale=en' http://localhost:3001/          # location: /en/   set-cookie: x-locale=en
curl -s -D - -o /dev/null -b 'x-locale=es' http://localhost:3001/pricing   # location: /es/pricing
curl -s -D - -o /dev/null -b 'x-locale=fr' http://localhost:3001/          # location: /pt-br/  set-cookie: x-locale=pt-br
curl -s -D - -o /dev/null http://localhost:3001/                            # location: /pt-br/
# repro do achado, que deve deixar de reproduzir:
curl -s -c jar -b jar -o /dev/null http://localhost:3001/en && curl -s -D - -o /dev/null -c jar -b jar http://localhost:3001/   # location: /en/
```

Na app (porta 3000), anônimo: `curl -s -D - -o /dev/null -b 'x-locale=es' 'http://localhost:3000/sign-in?x=1'`
→ `location: /es/sign-in?x=1`. Mais `pnpm --filter web test` e `pnpm --filter app test`.

## 7. i18n, front, API

N/A.

## 8. Blueprint

### `apps/web/proxy.ts` (hunk só dentro de `route()`, longe das mudanças de `ROOT_NOT_FOUND_PATHS`/`isApiPath`/matcher)

```diff
 import {
-    getDefaultLocale,
     LOCALE_REQUEST_HEADER,
     locales,
+    resolveLocale,
 } from "@repo/internationalization/utils";
```

`getDefaultLocale` continua usado em `rewriteToDefaultLocale` (`:131`), então o import fica:
`getDefaultLocale, LOCALE_REQUEST_HEADER, locales, resolveLocale`.

```diff
 async function route(request: NextRequest) {
     const { pathname } = request.nextUrl;
     const cookieStore = await cookies();
-
-    const defaultLocale = getDefaultLocale();
     const localeCookie = preferenceCookieOptions(request.nextUrl.protocol);
 
     const currentLocale = pathname.split("/")[1];
 
-    // If pathname doesn't have a locale, redirect to default locale
     if (
         !(
             currentLocale &&
             locales.includes(currentLocale as "pt-br" | "en" | "es")
         )
     ) {
-        const newUrl = new URL(`/${defaultLocale}${pathname}`, request.url);
-        cookieStore.set("x-locale", defaultLocale, localeCookie);
+        const targetLocale = resolveLocale(
+            request.cookies.get("x-locale")?.value
+        );
+        const newUrl = new URL(`/${targetLocale}${pathname}`, request.url);
+        cookieStore.set("x-locale", targetLocale, localeCookie);
         return NextResponse.redirect(newUrl);
     }
```

### `apps/app/proxy.ts` (`:236-252`)

Mesma troca: `defaultLocale` sai de `route()`, `targetLocale = resolveLocale(request.cookies.get("x-locale")?.value)`
entra no `new URL(\`/${targetLocale}${pathname}${search}\`)` e no `cookieStore.set`. O único uso de
`getDefaultLocale` no arquivo é `:235`, então o import (`:5`) troca `getDefaultLocale` por `resolveLocale`.

### Ordem de commit

1. `fix(web): redirect unlocalized paths to the locale cookie` (proxy + teste), em hunk separado das mudanças
   do pacote `web-not-found-and-hygiene` no mesmo arquivo (`git add -p`).
2. `fix(app): redirect unlocalized paths to the locale cookie` (proxy + teste).
3. `docs(features): web-root-locale-from-cookie`.

Env nova: nenhuma.

## 9. Decisões tomadas (rodada autônoma)

- **A app entra no mesmo passo.** A alternativa era só a landing, como o título da tarefa sugere. Adotei os
  dois porque o defeito é o mesmo trecho, a correção é a mesma e na app ele apaga uma preferência que o
  próprio produto grava em três lugares; deixar só um proxy corrigido seria a inconsistência óbvia que a
  tarefa pede para evitar. O raio continua pequeno: duas funções e dois testes, sem pacote compartilhado.
- **Usar `resolveLocale` em vez de checar `locales.includes` à mão.** É o helper que já existe para "narrow
  any candidate (cookie, URL segment...)" (`utils.ts:26`) e resolve o fallback.
- **Não ler `Accept-Language`**, por instrução da tarefa e pelo descarte de 2026-11-29.

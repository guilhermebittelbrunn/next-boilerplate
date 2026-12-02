# Relatório de QA: caminho sem idioma respeita o cookie `x-locale`

Branch `fix/cycle-backlog-2026-12-02` (não protegida). Nenhum teste novo criado; nenhum arquivo de código
alterado nesta etapa.

## Superfície e por que não houve `agent-browser`

O diff muda só o redirect de caminho sem idioma em `apps/web/proxy.ts` e `apps/app/proxy.ts`. Não há tela,
componente, copy nem estado visual novo: o que importa é o status, o `location` e o `set-cookie` da resposta.
`curl` contra o build de produção mede isso diretamente. Tema, responsivo e idiomas da interface não mudaram,
então o browser não acrescentaria informação.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter web test` | 42 arquivos, 392 testes passaram |
| `pnpm --filter app test` | 192 arquivos, 1736 testes passaram |
| `pnpm test` (raiz, com `JAVA_HOME` do `openjdk@21`, sem `--force`) | 15 tasks, 12 do cache, saída 0. `api:test` 2595, `api:test:emulator` 348, `web:test` 392, `app:test` 1736 |
| `pnpm --filter web build` / `pnpm --filter app build` | ambos sem erro |

`pnpm check`, typecheck e paridade de i18n não foram repetidos: o `/review` mediu os dois primeiros e esta
etapa não tocou em código. i18n não mudou.

## Decisões de custo de teste

- `apps/web/proxy.ts`: os 6 casos de `describe("web proxy locale from cookie")` em
  `apps/web/__tests__/proxyLocale.test.ts` já cobrem a escolha do destino. Nada novo.
- `apps/app/proxy.ts`: os 3 casos de `describe("proxy locale")` em `apps/app/__tests__/proxy.test.ts` já
  cobrem. Nada novo.
- Nenhum teste da faixa cara. A única coisa que o unitário não prova (o `request.cookies` real do Next
  entregar o cookie do cliente) foi medida com `curl` no build, abaixo.

## Verificar no `/test`

Medido contra `next start` (web na 3001, app na 3000), cookie enviado com `curl -b`.

| Caso | Esperado pelo review | Medido | Veredito |
|------|----------------------|--------|----------|
| web `x-locale=en` em `/` | `/en/` + `x-locale=en` | 307, `location: /en/`, `set-cookie: x-locale=en` | ✅ confirmado |
| web `x-locale=es` em `/pricing` | `/es/pricing` | 307, `location: /es/pricing`, `set-cookie: x-locale=es` | ✅ confirmado |
| web `x-locale=fr` em `/` | `/pt-br/` + `pt-br` | 307, `location: /pt-br/`, `set-cookie: x-locale=pt-br` | ✅ confirmado |
| web `x-locale=../` em `/pricing` | `/pt-br/pricing` | 307, `location: /pt-br/pricing`, `set-cookie: x-locale=pt-br` | ✅ confirmado |
| web sem cookie em `/` | `/pt-br/` | 307, `location: /pt-br/` | ✅ confirmado |
| repro do achado: `GET /en`, depois `GET /` com o mesmo jar | `/en/` | `/en` respondeu 200 e gravou `x-locale=en` no jar; `/` respondeu 307 para `/en/` | ✅ confirmado |
| app `x-locale=es` em `/sign-in?x=1` | `/es/sign-in?x=1` | 307, `location: /es/sign-in?x=1`, `set-cookie: x-locale=es` | ✅ confirmado |
| app anônima `x-locale=en` em `/entities` | `/en/entities`, depois `/en/sign-in?redirect=%2Fen%2Fentities` | 307 para `/en/entities`; o salto seguinte, 307 para `/en/sign-in?redirect=%2Fen%2Fentities`. Com `-L`: 200 em `/en/sign-in?redirect=%2Fen%2Fentities`, 2 saltos, `<html lang="en">` | ✅ confirmado |

Casos extras medidos na mesma passada:

- web `x-locale=` (vazio) em `/`: 307 para `/pt-br/`, cookie regravado `pt-br`.
- web `x-locale=en` em `/es/pricing`: 200 sem redirect, `set-cookie: x-locale=es`. O caminho vence.
- web `x-locale=es` em `/` com `-L`: 200 em `/es` após 2 saltos (o segundo é a barra final).
- app `x-locale=fr` e sem cookie em `/entities`: 307 para `/pt-br/entities`.
- app `x-locale=%2F%2Fevil.com` em `/entities`: 307 para `/pt-br/entities`. O valor não chega à URL.
- app `x-locale=en` em `/account?tab=billing`: 307 para `/en/account?tab=billing`.

## Critérios de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Landing redireciona a raiz para o idioma do cookie | ✅ aprovado | unit + curl no build |
| Cookie inválido ou vazio cai no idioma padrão | ✅ aprovado | unit + curl (`fr`, `""`, `../`, `//evil.com`) |
| Sem cookie, o comportamento anterior se mantém | ✅ aprovado | curl |
| Idioma do caminho vence o cookie | ✅ aprovado | unit + curl |
| Quem escolheu outro idioma volta a ele pela raiz | ✅ aprovado | curl com cookie jar |
| App preserva a query no redirect por idioma | ✅ aprovado | unit + curl |
| Regra de acesso da app não muda | ✅ aprovado | curl anônimo, cadeia completa |
| Sem laço de redirect | ✅ aprovado | curl `-L` |

## Lacunas herdadas

- `NEXT_PUBLIC_DEFAULT_LOCALE` fora da lista (handoff e review): continua aberta. O caminho é de
  `resolveLocale`, não dos proxies, e o build medido usa o padrão `pt-br`. Um teste em
  `packages/internationalization` fecharia.
- `../` e `""` no proxy da app (review): fechada por medição. `fr` e `//evil.com` caíram em `pt-br` no build
  da app. A função é a mesma da landing, onde `""` e `../` também foram medidos.
- 404 de `/favicon.ico` e `/api` no idioma padrão mesmo com cookie válido (nit do review): fora de escopo
  pelo plano. Não medido.

## Ambiente do e2e

Todas as portas (3000, 3001, 3002, 3003, 9099, 8080, 4001) estavam livres antes. Subi `pnpm --filter web
start` e `pnpm --filter app start`. A API não subiu porque o redirect do proxy não depende dela. No
teardown, matei os PIDs do `pnpm` e depois os dois `next-server` filhos que continuavam presos às portas.
3000 e 3001 conferidas vazias com `lsof` ao final. O emulador usado pelo `test:emulator` da raiz foi aberto
e fechado pelo próprio script.

## Estado de dev alterado

Nenhum. Não houve login, conta criada nem dado gravado. As builds de produção (`.next/`) de web e app foram
regeneradas a partir do working tree atual.

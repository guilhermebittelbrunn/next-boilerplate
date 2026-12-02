# Handoff de desenvolvimento: caminho sem idioma respeita o cookie `x-locale`

Implementação do `analyze/plan.md` sem desvio de comportamento. Nenhum contrato, rota de API, chave de
i18n ou tela mudou.

## Blueprint → arquivos

| Item do blueprint | Arquivo | O que mudou |
|-------------------|---------|-------------|
| Proxy da landing | `apps/web/proxy.ts` | Import ganha `resolveLocale` (`getDefaultLocale` fica, `rewriteToDefaultLocale` usa). Em `route()`, a variável `defaultLocale` e o comentário "redirect to default locale" saem; o redirect de caminho sem idioma usa `resolveLocale(request.cookies.get("x-locale")?.value)` no destino e no cookie. |
| Proxy da app | `apps/app/proxy.ts` | Import troca `getDefaultLocale` por `resolveLocale`. Mesma troca em `route()`, mantendo `${search}` no destino. |
| Teste da landing | `apps/web/__tests__/proxyLocale.test.ts` | `makeRequest` ganha o 4º parâmetro `localeCookie`; `cookies.get("x-locale")` passa a devolvê-lo. Novo `describe("web proxy locale from cookie")` com 6 casos: `en` na raiz, `es` em `/pricing`, cookie `fr`, `""` e `../` caindo em `pt-br`, e idioma do caminho vencendo o cookie. |
| Teste da app | `apps/app/__tests__/proxy.test.ts` | `makeRequest` ganha `options.locale`; o falso `cookies.get` responde a `access-token` e `x-locale` a partir de um mapa. Três casos novos em `describe("proxy locale")`: `en` em `/entities`, `es` em `/account?tab=billing` (query preservada) e `fr` caindo em `pt-br`. |

## Contrato

Nenhum DTO nem action do SDK foi tocado. `resolveLocale` já existia em
`packages/internationalization/utils.ts` e não mudou.

## Códigos de erro novos

Nenhum.

## Desvios em relação ao plano

- Os casos de cookie inválido na landing cobrem também `""` e `../`, além de `fr`, porque o plano cita os
  três como entradas que `resolveLocale` absorve.
- O caso "idioma no caminho vence o cookie" também confere que `x-locale=en` não é gravado, além de checar
  que `es` é gravado.

## Separação de hunks em `apps/web/proxy.ts` e no teste

O arquivo já tinha mudanças do pacote `web-not-found-and-hygiene`. As desta tarefa ficam em dois pontos:

- o import (`resolveLocale`), num hunk próprio no topo do arquivo;
- o corpo de `route()`. No `git diff` padrão esse trecho sai **no mesmo hunk** que a função nova
  `rewriteToDefaultLocale` do outro pacote, porque as duas mudanças estão a poucas linhas uma da outra.
  Há linhas inalteradas entre elas (`async function route(...)`, `const { pathname } ...`,
  `const cookieStore ...`), então o `s` do `git add -p` separa os dois.

No teste, os hunks desta tarefa são o `makeRequest` (linhas 34-55) e o `describe` novo depois de
`"web proxy locale cookie"`; os do outro pacote estão no fim do arquivo (`"web proxy matcher"` e
`"web proxy root not found"`), sem sobreposição.

## Decisões em aberto / bloqueios

Nenhuma.

## Validação

| Gate | Comando | Resultado |
|------|---------|-----------|
| Teste do proxy da landing | `pnpm exec vitest run __tests__/proxyLocale.test.ts` (em `apps/web`) | 36 passaram |
| Teste do proxy da app | `pnpm exec vitest run __tests__/proxy.test.ts` (em `apps/app`) | 42 passaram |
| Os testes pegam a regressão | troca temporária de `request.cookies.get("x-locale")?.value` por `undefined` nos dois proxies, depois restaurada | 2 falhas na landing ("sends the root…", "keeps the rest of the path") e 2 na app ("…with the one in the cookie", "keeps the query…") |
| Suíte da landing | `pnpm --filter web test` | 42 arquivos, 392 testes passaram |
| Suíte da app | `pnpm --filter app test` | 192 arquivos, 1736 testes passaram |
| Typecheck | `pnpm --filter web typecheck` e `pnpm --filter app typecheck` | sem erro |
| Lint | `pnpm check` | 1348 arquivos, nenhum problema |

i18n não mudou, então a paridade não foi rodada.

## A verificar no `/test`

Nada aqui foi medido contra um servidor de pé. Os comandos da seção 6 do plano continuam sendo o roteiro:

- landing (`pnpm --filter web build && pnpm --filter web start`, porta 3001):
  `curl -s -D - -o /dev/null -b 'x-locale=en' http://localhost:3001/` deve responder `location: /en/` com
  `set-cookie: x-locale=en`; `-b 'x-locale=fr'` deve ir para `/pt-br/` e regravar `pt-br`;
- o repro do achado (`GET /en` e depois `GET /` com o mesmo cookie jar) deve responder `location: /en/`;
- app (porta 3000), anônimo: `curl -s -D - -o /dev/null -b 'x-locale=es' 'http://localhost:3000/sign-in?x=1'`
  deve responder `location: /es/sign-in?x=1`.

O teste unitário prova a escolha do destino com um `NextRequest` falso. Só o servidor real confirma que o
`request.cookies` do Next entrega o cookie vindo do navegador do mesmo jeito.

## Lacunas de teste conhecidas

- Não há teste para `NEXT_PUBLIC_DEFAULT_LOCALE` com valor fora da lista. Com `resolveLocale` o destino
  passa a ser `locales[0]`, e não mais o valor inválido em cadeia (efeito registrado na seção 3 do plano).
  Esse caminho é de `resolveLocale` e não dos proxies.

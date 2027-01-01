# Handoff: erros do navegador no mesmo coletor

## Blueprint → arquivos

| Item | Arquivos |
|------|----------|
| B1 `packages/shared` | `utils/helpers/errorFrames.ts` (novo), `utils/helpers/clientErrorReport.ts` (novo), `utils/helpers/errorCollector.ts` |
| B2 `packages/sdk` | `src/actions/client-error/action.ts` (novo), `src/client/index.ts` |
| B3 `apps/api` | `app/(routes)/client-errors/route.ts`, `(shared)/validation/client-error.schema.ts`, `(shared)/lib/client-error.ts`, `(shared)/lib/mask-path.ts` (novos); `(shared)/lib/csp-violation.ts`, `(shared)/lib/log-budget.ts` (só o comentário), `proxy.ts` |
| B4 `apps/app` | `next.config.ts`, `shared/lib/reportClientError.ts` (novo), `app/global-error.tsx`, `shared/components/ui/PageRenderError.tsx`, os dois `(pages)/error.tsx` |
| B4 `apps/web` | `next.config.ts`, `shared/lib/reportClientError.ts` (novo), `app/global-error.tsx` |
| B4 raiz | `turbo.json` (`SENTRY_DSN` no `env` do `build`) |
| B5 docs | `SETUP`, `SECURITY`, `PRE-PRODUCTION`, `ROPA`, `SUBPROCESSORS`, `FORKING`, três `.env.example` |
| B6 testes | `shared`: `errorCollector`, `clientErrorReport`; `sdk`: `clientErrorAction`; `api`: `clientError`, `clientErrorsRoute`, `proxyCspReports`; `app`: `reportClientError`, `pageRenderErrorReport`, `globalErrorDictionary`, `nextConfigImages`, `containerRetry`; `web`: `globalErrorDictionary`, `nextConfigRewrites` |

## Contrato

Só acréscimo: `apiClient.clientError.report({ page, type, frames })`, que envia `app` a partir de `config.project`. Quem
consome são os `reportClientError` de `app` e `web`. `POST /client-errors` responde 204; recusas usam `VALIDATION_FAILED`
(400 e 413), que já existe.

Nenhum `error.code` novo e nenhum texto de interface novo.

## Desvios do plano

1. **Stack V8 sem nenhum frame.** A regra "formato do Firefox só quando não há linha `at `" deixava passar uma mensagem
   de duas linhas num stack V8 sem frames: `joao@https://x.com/y:1:2` virava frame. `browserFrames` agora também trata
   como V8 o stack que começa com `String(error)`, quando há mensagem. O teste "with no frame at all" cobre o caso.
2. **Query cortada no navegador.** O plano limpava o nome do arquivo só na API. Um frame de script inline aponta para o
   documento, cuja URL pode ter `?oobCode=`, e o critério de aceite pede que a requisição não leve o token. O cliente
   corta `?` e `#` do `filename`; a API continua limpando por conta própria.
3. `captureRequestError` e `captureClientError` dividem um `sendEvent` interno, sem mudança de comportamento no servidor
   (os casos antigos de `errorCollector.test.ts` passam sem edição).
4. `SECURITY.md` dizia 50 handlers com `parseRequestJson`; a contagem atual é 56
   (`grep -rhE "await parseRequestJson" "apps/api/app/(routes)" | wc -l`), já com a rota nova.
5. O commit 1 do plano (extrair os frames) e o 2 viram um só: os dois mexem em `errorCollector.ts`.

## Atalhos deliberados

- Teto e deduplicação por instância, em memória (`createLogBudget`). Rever se o coletor receber volume que o teto não
  segure com várias instâncias.
- `reportClientError` repetido em `app` e `web`, porque cada um tem o seu `apiClient`.
- Um relato perdido (rede, `ChunkLoadError` no import do SDK) não é reenviado: a falha já está marcada.

## Skills de design

Nenhuma tela ou componente novo e nenhuma mudança de JSX, classe ou texto: nos componentes entraram um `useEffect` e a
prop `error`. Por isso não rodaram `anti-ui-slop`, `emil-design-eng`, `break-ui`, `web-design-guidelines`,
`thinkui-anti-slop`, as de movimento nem `hallmark` (sem `sloplint`).

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter {@repo/shared,@repo/sdk,api,app,web} typecheck` | 0 erros nos cinco |
| `pnpm check` | 2189 arquivos, sem apontamento |
| `pnpm turbo run lint test:scripts` | 3 de 3 tasks |
| `pnpm test:changed` | passou em `sdk`, `shared`, `api`, `app`, `web` e `scripts/`; consumidores de pacotes ficam para o CI |
| `pnpm test:scripts` | 235 de 235 |
| `pnpm unused` | saída 0 |
| `vitest run` em `shared` / `sdk` | 197 / 77 testes |
| `loadConfig` do Next (`phase-production-build`) em `app` e `web` | DSN válido dá `"true"`, vazio dá `"false"` |

A paridade de i18n não rodou: o diff não toca em `@repo/internationalization`.

## A verificar no `/test`

Nenhum app subiu nesta etapa. O roteiro do plano (seção "Verificar no `/test`", com servidor de captura e sonda) continua
valendo inteiro:

1. O erro da sonda chega sem `digest` à página comum, à do admin e ao layout raiz.
2. O Turbopack embute o indicador no cliente, e o DSN não aparece em `.next/static` de `app` e `web`.
3. Sonda em Server Component: um evento, do servidor, sem chamada a `/client-errors`.
4. Componente cliente que lança no SSR e no navegador: o plano espera dois eventos.
5. Envio entre origens: preflight e `POST` 204, sem violação de CSP no painel.
6. Nomes de chunk reais do Turbopack sobrevivem ao corte por `/_next/static/`, e os nomes de função minificados passam
   pela regra de `function`.
7. Frames de Firefox e Safari só têm prova unitária com amostras escritas à mão.
8. O SDK não entra na carga inicial da home da landing.
9. Telas de erro iguais em claro, escuro e 390 px nos três idiomas.
10. Com a API desligada ou respondendo 429, os botões funcionam e o console não mostra promessa rejeitada.

## Lacunas de teste

- O `reportClientError` da `web` não tem teste próprio; o corpo é igual ao da `app`, e o teste do `global-error` cobre a
  ligação.
- Nenhum teste percorre navegador → proxy → rota.

## Pendências de infraestrutura do fork

- `SENTRY_DSN` nos três projetos da Vercel, disponível no build de `app` e `web`, com deploy novo.
- `NEXT_PUBLIC_API_URL` nos dois fronts e as duas origens em `CORS_ORIGIN` (já eram obrigatórias).
- `ARCJET_KEY` na API para haver limite por IP.

# Handoff: receber os relatos da política de segurança do navegador

## Blueprint → arquivos

| Item | Arquivos |
|------|----------|
| B1 `packages/security` | `csp-report.ts` (novo), `middleware.ts` (`reportUrl` em `applySecurityHeaders`), `__tests__/csp.test.ts`, `__tests__/cspReport.test.ts` (novo) |
| B2 `packages/analytics` | `policy-sources.ts` (novo), `keys.ts` (`toGaMeasurementId`), `__tests__/policySources.test.ts` (novo) |
| B3 `apps/api` | `app/(routes)/csp-reports/route.ts`, `(shared)/validation/csp-report.schema.ts`, `(shared)/lib/csp-violation.ts`, `(shared)/lib/log-budget.ts` (novos), `proxy.ts`; testes `cspReportsRoute`, `cspViolation`, `logBudget`, `proxyCspReports` |
| B4 `apps/app` | `proxy.ts`; `__tests__/securityHeaders.test.ts`, `securityPolicySources.test.ts` |
| B5 `apps/web` | `proxy.ts`, `env.ts`, `.env.example`; os dois testes de cabeçalho e política |
| B6 ambiente | `scripts/env-doctor/rules.mjs`, `scripts/vercel-provision/{variables.mjs,.env.example,__tests__/variables.test.mjs}` |
| B7 docs | `PRE-PRODUCTION.md` (item 10), `SECURITY.md`, `SETUP.md`, `FORKING.md`, `ROPA.md`, `delivery/02-infra-hardening.md` |

## Contrato

Sem SDK: quem envia é o navegador. Rota nova `POST /csp-reports`, sem guard. 204 sem corpo, 400 ou 413 com
`VALIDATION_FAILED`. Nenhum `error.code` novo e nenhum texto de UI, então i18n não muda.

`applySecurityHeaders` ganhou a flag opcional `reportUrl`. Os três proxies a usam ou a ignoram: `app` e `web` passam,
`api` não.

## Desvios do plano

- `scripts/vercel-provision/__tests__/variables.test.mjs`: o plano não citava. `SENDABLE_COUNT` passou de 70 para 71.
- `proxy.ts` da API: `subjectFor` é `async` e recebe o orçamento. O comportamento é o do plano.
- `docs/SECURITY.md`: a contagem de rotas passou a 102, com 74 sob guard e 28 sem (o plano só pedia para refazer). A de
  handlers com `parseRequestJson` passou a 50.
- `docs/ROPA.md`: troquei a referência `apps/api/proxy.ts:122-134` pelo nome da função, porque a edição do proxy moveu as
  linhas.

## Atalhos deliberados

- O teto de log é um contador em memória por instância. Numa instalação com muitas instâncias o total de linhas cresce
  com elas; se a retenção de log apertar, agrupar no coletor.
- Sem contagem de repetições na linha.
- O emulador do Storage continua fora da política da landing (fora do corte).

## Tela nova, skills de design

Nenhuma tela ou componente mudou, então `hallmark` e as skills de design não rodaram. Rodaram `ponytail` (full) e
`humanizer`.

## Decisões em aberto

Nenhuma.

## Pendências de infraestrutura do fork

- `NEXT_PUBLIC_API_URL` no projeto da landing e as origens da landing e do painel em `CORS_ORIGIN`.
- `CSP_ENFORCEMENT_ENABLED="true"` na landing, depois de ler os relatos.
- `ARCJET_KEY` na API, para haver limite por IP.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter {app,web,api,@repo/security,@repo/analytics} typecheck` | sem erro |
| `pnpm check` | 1979 arquivos, sem erro |
| `pnpm test:changed` (antes das edições de docs) | passou em `@repo/analytics`, `@repo/security`, `api`, `app`, `web` e nos pacotes de `scripts/` |
| `pnpm test:scripts` | 225 passam, 0 falham |
| `pnpm turbo run test --filter=api --filter=app --filter=web` | 10 de 13 tarefas; `web#test` falhou, ver abaixo |
| `vitest run` na `apps/web`, sozinho, duas vezes | 595 de 600 e 597 de 600 |

**Suítes inteiras, uma de cada vez, depois da implementação.** `api` passou (249 arquivos de 249) e `web` também (65 de
65). Na `app`, 263 de 264 arquivos passaram: falhou um caso de `__tests__/entitiesListSelection.test.tsx`, com a máquina
em load acima de 100, e o arquivo sozinho passa (11 de 11).

**Instabilidade sob carga.** Nas rodadas anteriores, com load entre 20 e 30, `apps/web/__tests__/headerSession.test.tsx`
falhou em casos diferentes a cada vez, sem achar o botão do menu a tempo. Não medi na base sem a mudança.

**Smoke.** `next dev` da `web` na porta 3001 com `NEXT_PUBLIC_API_URL=http://localhost:3002`, depois derrubado.
`curl -sI /pt-br` respondeu 200 com `content-security-policy-report-only` terminando em
`report-uri http://localhost:3002/csp-reports; report-to csp-endpoint;` e
`reporting-endpoints: csp-endpoint="http://localhost:3002/csp-reports"`. A API não foi subida.

## Verificar no /test

Para o fluxo, preencher `NEXT_PUBLIC_API_URL="http://localhost:3002"` na `web`. A mesma combinação de diretiva, origem
e app só gera linha uma vez a cada 10 minutos: trocar o host por rodada ou reiniciar a API.

1. Formato novo: `new Image().src = "https://example.org/a.png"` na landing. Preflight 204, `POST` 204, uma linha.
   Anotar `Origin` e `Content-Type` recebidos. No Chromium o envio pode demorar.
2. Se o Chromium aceita destino em `http://localhost`. Se nada chegar, repetir com a API atrás de HTTPS.
3. Formato antigo (página só com `report-uri` e `Referrer-Policy: no-referrer`): qual `Origin` chega.
4. Painel: a imagem não carrega e a linha traz `disposition=enforce`; em `/entities/edit/<id>`, `page` termina em `/edit/*`.
5. Landing com `CSP_ENFORCEMENT_ENABLED="true"`: a imagem não carrega, o relato chega, e home, preços, contato,
   cadastro, login, blog, política e 404 (três idiomas, claro, escuro, 390 px) sem `Refused to` no console.
6. Token na query (`/email-preferences/unsubscribe?token=…`): a linha não contém o valor.
7. Google Analytics com bloqueio ligado e consentimento aceito, na landing e no painel. Sem propriedade real, o
   recebimento fica sem prova.
8. Sem URL da API: `curl -sI` sem `reporting-endpoints`, `report-uri` e `report-to` (hoje só provado em teste unitário).
9. Na API de pé: JSON quebrado, 200 KiB, corpo vazio e `{}` respondem 400, 413, 400 e 400.
10. 200 `POST` com hosts diferentes: 50 linhas `csp-violation` e uma `csp-violation-limit`.
11. Extensão real, se o navegador carregar uma.

## Lacunas de teste

O limite do Arcjet em `/csp-reports` e o `Origin` que o navegador manda só têm prova com mock. Nenhum teste liga o
proxy à rota num servidor real.

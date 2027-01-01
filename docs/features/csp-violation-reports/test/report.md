# QA: receber os relatos da política de segurança do navegador

Branch `feat/csp-violation-reports`, 2026-12-30. Nenhum teste falhou e o corte de MVP funciona no navegador. Ficam dois
achados de documentação e ruído de log, sem bloqueio, e o limite do Arcjet sem verificação.

## Testes

| Comando | Resultado |
|---------|-----------|
| `vitest run __tests__/cspReportsRoute.test.ts __tests__/cspViolation.test.ts` | 49 passam |
| `pnpm test:changed --dry-run` | 41 arquivos desde `origin/main`: `@repo/analytics`, `@repo/security`, `api`, `app`, `web` e `scripts/` |
| `pnpm test:changed` | passou: analytics 10, security 42, api 165, app 101, web 359; scripts 47, 72 e 48, sem falha |
| `pnpm --filter {api,app,web} typecheck` | sem erro nos três |
| `pnpm check` | 1979 arquivos, sem erro |
| `vitest run __tests__/headerSession.test.tsx` (`web`) | 11 de 11 |
| `vitest run __tests__/entitiesListSelection.test.tsx` (`app`) | 11 de 11 |

Ficou para o CI: a suíte completa, `coverage`, `pnpm e2e`, o `build` pelo turbo e os consumidores dos pacotes alterados
(`--consumers`, que aqui equivaleria a rodar as três suítes inteiras).

### Testes criados

- `apps/api/__tests__/cspReportsRoute.test.ts`: um valor barrado com quebra de linha não forja outra linha no log.
- `apps/api/__tests__/cspViolation.test.ts`: o `chrome-extension` sem `://`, que é o que o Chromium manda, é descartado.

Os dois são unitários. Nenhum teste precisou de emulador: a mudança não toca Firestore, regras nem sessão. O que já
cobria o resto: `proxyCspReports`, `logBudget`, `csp`, `cspReport`, `policySources` e os testes de cabeçalho e política de
`app` e `web`.

## Itens de "Verificar no /test"

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | O relato chega | confirmado, com página em HTTPS | preflight 204 e `POST` 204 com `Origin: https://localhost:3506`, `Content-Type: application/reports+json`, `access-control-request-headers: content-type`; linha gravada |
| 2 | Destino em `http://localhost` | derrubado: nada chega | página `http` com destino `http`: nenhum `POST` em mais de 70 s; repetido em 40 s; página `http` com destino `https`: nenhum em 25 s |
| 3 | Formato antigo e `Origin` | `Origin: null` derrubado no Chromium | `POST` 204, `Sec-Fetch-Mode: no-cors`, `application/csp-report`, `Origin` real (`http://localhost:3501`), sem `Referer`, sem cookie, com `disposition`; igual com destino em `127.0.0.1`. Firefox e Safari: impossível aqui |
| 4 | Painel bloqueia e mascara | confirmado | `blocked=https://edit1.example.org page=…/pt-br/entities/edit/* disposition=enforce` |
| 5 | Landing com bloqueio | confirmado, com ruído | 27 endereços em três idiomas; só `blocked=eval` em contato, cadastro e login |
| 6 | Token na query | confirmado | `page=…/email-preferences/unsubscribe`; zero ocorrências do valor no log da API |
| 7 | Google Analytics com bloqueio | envio confirmado; recebimento impossível sem conta | `gtag.js` 200 e `g/collect` 204 na landing e no painel, sem violação do Google |
| 8 | Sem URL da API | confirmado | `next dev` de `web` e `app` com a variável vazia: política presente, sem `report-uri`, `report-to` e `reporting-endpoints` |
| 9 | Corpos ruins | confirmado | 400, 413 (também em `chunked`), 400 e 400; lista vazia 204 |
| 10 | Enxurrada | confirmado | 200 respostas 204, 50 linhas `csp-violation` e uma `csp-violation-limit lines=50` |
| 11 | Suítes instáveis | os dois arquivos passam sozinhos | 11 de 11 cada, o segundo com load acima de 40; não medi na base |
| handoff 11 | Extensão real | confirmado | extensão de teste carregada: o relato com `sourceFile=chrome-extension` não foi gravado; a imagem injetada sem `sourceFile` foi |

Também por `curl` na API: `Origin: null` recebe 204 sem `Access-Control-Allow-Origin`; cookie sem `Origin`, 204; origem
estranha, 403 `AUTH_FORBIDDEN_ORIGIN`, com uma linha para oito recusas; `Origin: null` em `/contact`, 403; `GET`, 405.
Nenhum 500 no log.

## Achados

Nenhum bloqueia.

### 🟡 Toda página com formulário gera um relato `blocked=eval`

Onde: `docs/PRE-PRODUCTION.md`, item 10 (passos 2, 4 e 5), que não menciona o caso.

Reprodução: com o bloqueio ligado, abrir `/pt-br/sign-in` na landing, ou o login e a edição de entidade no painel. O log
grava `csp-violation directive=script-src blocked=eval`. A origem é o Zod 4, que testa `Function("")` dentro de um
`try`: a linha 53 do chunk apontado pelo relato contém esse teste. O formulário funciona, porque o Zod cai no caminho sem
`eval`. Pelo mesmo motivo o relato deve aparecer também em modo de observação (não medi essa combinação).

Efeito: o fork que seguir o roteiro vai ver `eval` todos os dias e pode responder incluindo `'unsafe-eval'` na política. No
painel o comportamento já existia e agora fica visível. Correção possível: `z.config({ jitless: true })` no cliente dos
dois front-ends, ou um aviso no item 10.

### 🟡 `docs/SETUP.md` sugere que o relato chega na landing local

Onde: `docs/SETUP.md:162-166`.

O texto diz que os relatos aparecem no log da API e que a landing local não anuncia destino até `NEXT_PUBLIC_API_URL` ser
preenchida. Preenchida, o cabeçalho sai, mas no Chromium nada chega em `http://localhost` (item 2 acima). Falta dizer que a
prova do canal pede HTTPS. O passo 3 do item 10 já fala em landing publicada.

## Como o ambiente foi montado

Subi, em portas livres: emuladores de Auth (9599) e Firestore (8580) com configuração própria fora do repositório; `api`
em `next dev` (3503); landing em `build` e `start` (3504) e painel em `build` e `start` (3500), ambos com id fictício do
Google Analytics; `next dev` de `web` (3510) e `app` (3511) sem URL da API.

Na frente deles pus três intermediários de teste:

- um gravador de cabeçalhos diante da API (3502 em HTTP, 3505 em HTTPS);
- um intermediário diante da landing e do painel (3501 em HTTP, 3506 e 3507 em HTTPS, certificado descartável), que
  trocava o endereço do destino do relato ou tirava o `report-to`, conforme o caso;
- o navegador rodou com `--short-reporting-delay` e `--ignore-certificate-errors`.

Um primeiro ajuste desse intermediário trocava também a URL da API em `connect-src`, o que barrou chamadas do painel.
Corrigi e refiz o painel; as linhas `connect-src blocked=http://localhost:3502` daquela rodada são do arranjo de teste. A
passada pela landing usou o ajuste antigo, sem nenhuma violação de `connect-src`.

As portas 8080, 9099, 9199, 4001 e 3110/3112 estavam em uso por outras sessões; não as usei nem derrubei. Ao terminar,
encerrei por PID só o que subi, fechei as minhas sessões do `agent-browser` e conferi as portas livres. Um daemon do
navegador meu travou no meio e foi morto por PID. Removi os `.next` que os builds criaram. Não havia `.env` local e nenhum
foi criado.

Contas usadas: as do seed do emulador, que somem com o processo. Nada foi criado em projeto Firebase real. O navegador fez
requisições ao Google com o id fictício.

## Evidências

Capturas em `test/e2e/`, descartadas pelo `.gitignore`: home com bloqueio em tema claro, escuro e a 390 px
(`scrollWidth` 390), preços a 390 px no escuro e a página de contato com "Canal de contato indisponível". A branch não muda
layout, e nada visual quebrou com o bloqueio ligado nas telas capturadas. Não capturei todas as combinações de tema,
largura e idioma. `/impeccable` não se aplica: nenhum componente mudou.

## Lacunas

| Lacuna herdada | Situação |
|----------------|----------|
| `Origin` real do navegador | fechada para Chromium; aberta para Firefox e Safari |
| Proxy e rota juntos num servidor real | fechada por medição; sem teste automatizado, e não vale criar um |
| Limite do Arcjet em `/csp-reports` | continua aberta: pede chave |
| `disposition` ausente | o Chromium envia nos dois formatos; aberta para os outros |
| Instabilidade de `headerSession` e `entitiesListSelection` | passam sozinhos; a comparação com a base continua aberta |
| Recebimento no Google Analytics e host `region1` | aberta: pede propriedade real |

Também não exercitei o envio dos formulários de cadastro e contato com o bloqueio ligado, nem concluí o login pelo popup.
`/blog` responde 404 neste ambiente, então o blog não foi percorrido.

## Pendências de infraestrutura

- `NEXT_PUBLIC_API_URL` nos projetos da landing e do painel, e as duas origens em `CORS_ORIGIN` na API.
- `CSP_ENFORCEMENT_ENABLED="true"` na landing, depois de ler os relatos.
- `ARCJET_KEY` na API, para haver limite por IP.
- Conferir no produto publicado que um relato de teste chega ao log (item 10, passo 3).

## Sugestões fora do escopo

- O emulador do Storage continua fora da política da landing (`apps/web/proxy.ts`), como o plano registrou.

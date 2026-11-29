# Revisão: observabilidade, fatia 2

Rodada autônoma do `/cycle`, 2026-11-28. Escopo: o diff da fatia 2 (coletor opt-in, `[request] aborted`,
alerta no webhook) mais as docs que ele tocou. A auditoria do backlog que está no mesmo working tree foi
lida só para montar o plano de commits.

## Branch

- Branch anterior: `guilhermebittelbrunn/chore-cycle-remaining-specs`, fora do padrão (prefixo de usuário,
  `chore-` dentro do título). Sem commit à frente de `origin/main` e sem upstream.
- Criada `feat/cycle-remaining-specs` a partir do HEAD (`ebd8e54`) com `git switch -c`, levando o working
  tree inteiro. Nada foi descartado. A branch antiga continua existindo, sem commit próprio.
- Sem prefixo de projeto porque a rodada leva cinco specs na mesma branch, com mudança em vários apps e
  pacotes. É a forma sem prefixo que a regra aceita.
- Regex de validação: `branch OK: feat/cycle-remaining-specs`.
- Índice vazio antes do plano (`git diff --cached --stat` sem saída).

## Revisão — observability-logging (fatia 2)

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `packages/shared/utils/helpers/errorCollector.ts:79-82` (antes da correção): `decodeURIComponent` sobre o
  usuário e a senha do DSN lança `URIError` quando a chave tem um `%` sem dois hexadecimais depois
  (`new URL("https://a%zz@h/1").username` devolve `a%zz`, e o decode lança; conferido com `node -e`). O
  erro escapava de `collectorDsnState`, chamado no `prepareServer` da API (derruba o boot), e de
  `parseCollectorDsn`, chamado dentro do `catch` do webhook (a rota deixava de responder
  `500 PAYMENTS_WEBHOOK_HANDLER_FAILED`). Contradiz a regra do próprio módulo: valor ilegível desliga o
  envio. **Corrigido**: o decode foi para um `try` e a falha devolve `malformed`.
- `docs/SUBPROCESSORS.md:41`: a linha 10 dizia que nunca sai "identificador de usuário". O caminho vai no
  `transaction` do evento, e a API tem rotas com id de perfil no caminho (`apps/api/app/(routes)/users/[id]`,
  `organization/members/[id]`). **Corrigido** o texto: o caminho pode levar o id do registro pedido,
  inclusive de um perfil; o que nunca sai é a identidade de quem fez a requisição. Trocar o id por um
  marcador no código fica como decisão em aberto.
- `docs/ROPA.md`: o `SUBPROCESSORS.md` ("Ao adicionar uma integração", item 2) exige registro no ROPA para
  todo provedor novo, e o develop deixou a pendência. **Corrigido**: registro 12 "Coletor de erro de
  servidor (opcional)", no formato dos outros e com os mesmos dados da linha 10. O bloco `[FORK]` do domínio
  passou a ser o 13. A lista de quem tem acesso a console ganhou "e do coletor de erro". Nenhum documento
  vivo cita o registro 12 pelo número; as menções estão em artefatos antigos de `docs/features/`.

### 🟢 Sugestão / nit

- `packages/shared/utils/helpers/requestErrorReporter.ts:43`: `AbortError` entra na lista de desconexão do
  cliente. Um `AbortController` do próprio código do servidor que aborta e não trata o erro também produz
  `AbortError`, e passa a sair como `[request] aborted`, sem stack e sem ir ao coletor. Foi decisão do plano
  (corte, item 3). Não mexi; está em "Decisões em aberto".
- `errorCollector.ts`, `alertEvent`: `buildMessageEnvelope` roda fora de `try`, diferente de
  `captureRequestError`. Com campos primitivos (`LogFields`) o `JSON.stringify` não lança, então não há
  risco medido. Fica registrado.

### ✅ OK

- Nada de domínio de produto em `@repo/shared`: o coletor é genérico e o único chamador específico é o
  webhook, dentro da `apps/api`.
- Nenhuma dependência nova: só `fetch`, `crypto.randomUUID`, `TextEncoder` e `AbortSignal.timeout`.
- A mensagem do erro não entra no envelope. `stackFrames` só aceita linhas que casam com `at …`, e
  `errorType` usa só `error.name`.
- Query removida por `pathWithoutQuery` antes do evento, e cabeçalhos ficam de fora; só o `x-request-id`
  sai, como tag.
- O aviso de DSN malformado não repete o valor (`apps/api/instrumentation.ts:54-60`) e segue o padrão do
  aviso do `ARCJET_KEY`.
- Recursão impossível: `collector-failed` passa por `logEvent`, que só escreve no stdout.
- O Next aguarda a promessa do gancho: `next@16.4.6/dist/server/base-server.js:439` faz
  `await this.instrumentation.onRequestError(...)` dentro de `try`, e o `catch` loga
  `Error in instrumentation.onRequestError:`. Isso fecha a lacuna "não reli o arquivo" do handoff. Se a
  resposta ao cliente espera esse `await` é outra pergunta, e está na lista do `/test`.
- Contrato: `reportRequestError` deixou de existir; `git grep` mostra só os três `instrumentation.ts`
  como consumidores, todos alterados. `@repo/sdk` não muda. Nenhum `error.code` novo e nenhuma chave de
  i18n.
- Comentários no código explicam o porquê (DSN opcional, ordem dos frames, por que o gancho aguarda o
  envio) e nenhum cita o fluxo.
- Referências de linha do `SUBPROCESSORS.md` conferidas: `requestErrorReporter.ts:97` e `route.ts:327`
  batem; a do envio mudou para `errorCollector.ts:258` com a correção e foi atualizada.
- Corte da spec: os itens 1 a 5 da §1.3 do plano estão no código. O "❌ alerta no webhook" da spec passa a
  ter implementação; a confirmação contra um coletor real fica 🔒 (§11 do plano).
- Artefatos: `fatia-1/` tem conteúdo idêntico byte a byte aos arquivos removidos (`review/review.md`,
  `test/criterios-aceite.md`, `test/report.md`, conferido com `diff`), então o commit de artefatos vira
  rename. Varredura por senha, token, chave e e-mail real em `docs/features/observability-logging/`: nada.
  O único DSN nos artefatos é o de exemplo (`qa-public-key@127.0.0.1`).

### 👁 Verificar no `/test`

Em ordem de risco. A primeira sustenta o corte da feature.

1. **O envelope é aceito por algo que lê o formato.** O unitário confere o JSON montado aqui, não a
   leitura. Repro: servidor HTTP em `127.0.0.1:9999` que imprime método, caminho, cabeçalhos e corpo;
   `SENTRY_DSN=http://qa-public-key@127.0.0.1:9999/1`; rota-sonda temporária que lança (apagar no fim).
   Esperado: `POST /api/1/envelope/`, `x-sentry-auth` com `sentry_key=qa-public-key`, três linhas JSON e
   quebra final, `length` do item igual aos bytes da terceira linha, sem a mensagem e sem a query.
2. **A resposta ao cliente não espera o coletor.** O Next aguarda o gancho, mas falta medir se o
   `await` fica antes ou depois da resposta. Repro: mesmo servidor, com 1,9 s de atraso antes de responder;
   cronometrar a sonda com `curl -w '%{time_total}'` com e sem `SENTRY_DSN`. Se a diferença chegar perto
   de 2 s, registrar como achado.
3. **Coletor fora do ar.** Mesma sonda, servidor desligado: resposta da sonda idêntica e
   `[request] collector-failed reason=network` no log.
4. **Webhook espera até 2 s com coletor lento.** `alertEvent` roda com `await` dentro do `catch` antes do
   `500`. O teste de rota cobre o caminho; medir o tempo com o servidor de captura atrasando, para
   confirmar que o teto é o `AbortSignal.timeout(2000)` (`reason=timeout`).
5. **DSN com `%` inválido.** Correção desta revisão, ainda sem teste. Repro unitário:
   `collectorDsnState("https://a%zz@h/1")` deve devolver `"malformed"` sem lançar; no boot da API, uma
   linha `error reporting is DISABLED` e nenhuma exceção.
6. **Desconexão real na `app`.** `pnpm e2e` (ou `curl --max-time 0.05` numa rota de render): 0 linhas
   `[request] failed` com `destination stream`, e linhas `[request] aborted`.
7. **Gancho no runtime edge** da `app` e da `web`: nenhum erro de edge foi medido.
8. **Build e start da `api` sem `SENTRY_DSN`** num checkout com `.env.local`: boot sem linha de coletor e
   `[request] failed app=api …` num erro provocado. O develop não conseguiu medir por falta de service
   account.
9. **Coletor real (Sentry ou GlitchTip):** 🔒, depende de conta.

## Raio de impacto

- `createRequestErrorReporter` substitui `reportRequestError`. Consumidores: `apps/api/instrumentation.ts`,
  `apps/app/instrumentation.ts`, `apps/web/instrumentation.ts`.
- A linha `[request] failed` ganhou `app=` como primeiro campo. Quem filtra log por regex com
  `[request] failed method=` precisa ajustar; dentro do repo, só os testes dos três apps, já atualizados.
- `alertEvent` tem um chamador (webhook de pagamento). `errorCollector.ts` fica fora do barrel de
  `@repo/shared/utils`, importado por caminho, como `log` e `request-id`.

## Lacunas de teste

| lacuna | veredito |
|---|---|
| Nenhum teste prova que o Next aguarda a promessa do gancho (handoff) | **fechada por leitura** (`base-server.js:439`); o efeito sobre o tempo de resposta está no item 2 do `/test` |
| Frames com `eval`, `<anonymous>` ou `native` caem fora da regex sem teste (handoff) | **aberta**. O frame é descartado e o evento sai com os outros frames; vale um caso em `errorCollector.test.ts` |
| DSN com codificação percentual inválida (nova, desta revisão) | **aberta**. Um caso em `errorCollector.test.ts` para `collectorDsnState` e `parseCollectorDsn` |
| `AbortError` de código do servidor tratado como desconexão (nova) | **aberta**, depende da decisão abaixo |

## Decisões em aberto

1. **Caminho com id no evento.** O `transaction` leva `GET /users/<id>`. Recomendação: manter nesta fatia.
   O id é pseudônimo, o stdout da plataforma já carrega o mesmo caminho, e trocar segmento por marcador
   exige conhecer as rotas de cada app. A doc agora diz isso (SUBPROCESSORS linha 10, ROPA registro 12).
2. **`AbortError` como desconexão.** Recomendação: manter, como o plano decidiu. Se o `/test` (item 6)
   mostrar que só as duas mensagens do React e o `ResponseAborted` aparecem na desconexão real, tirar
   `AbortError` da lista numa próxima passada.
3. **Branch antiga** `guilhermebittelbrunn/chore-cycle-remaining-specs` ficou sem commit próprio.
   Recomendação: apagar depois do primeiro commit na branch nova (`git branch -d`).

## Correções aplicadas

| arquivo | o que mudou |
|---|---|
| `packages/shared/utils/helpers/errorCollector.ts:75-82` | `decodeURIComponent` do usuário e da senha do DSN dentro de `try`; falha devolve `malformed` |
| `docs/SUBPROCESSORS.md:41` | linha 10: o caminho pode levar id de registro ou perfil; referência do envio `:251` → `:258` |
| `docs/ROPA.md:197-210`, `:235` | registro 12 do coletor; bloco do domínio renumerado para 13; coletor na lista de acesso a console |

## Gates

| gate | resultado |
|---|---|
| `pnpm --filter @repo/shared typecheck` | passou (única correção de código foi neste pacote) |
| `pnpm check` | `Checked 1227 files`, `No fixes applied` |
| typecheck de `api`, `app`, `web` | não remedido: nenhum arquivo desses apps mudou nesta revisão e a assinatura exportada de `@repo/shared` é a mesma. Número do handoff: 17/17 tarefas de `typecheck test` |
| testes | não rodados aqui (são do `/test`). Handoff: `@repo/shared` 117, `api` 2075, `app` 1502, `web` 347 |
| paridade de i18n | não se aplica: o diff não toca `@repo/internationalization` |

## Plano de commits

Ordem: `packages/shared` → `apps/api` → `apps/app` → `apps/web` → `docs` → `docs(specs)` → artefatos.
Branch: `feat/cycle-remaining-specs`.

1. `feat(shared): add opt-in Sentry-compatible error collector`
   - `packages/shared/utils/helpers/errorCollector.ts`
   - `packages/shared/__tests__/errorCollector.test.ts`
2. `feat(shared): report request errors per app and log client disconnects as aborted`
   - `packages/shared/utils/helpers/requestErrorReporter.ts`
   - `packages/shared/__tests__/requestErrorReporter.test.ts`
3. `feat(api): send request errors to the collector and warn on malformed SENTRY_DSN`
   - `apps/api/instrumentation.ts`
   - `apps/api/__tests__/instrumentation.test.ts`
   - `apps/api/.env.example`
4. `feat(api): alert the collector when payment webhook processing fails`
   - `apps/api/app/(routes)/webhooks/payments/route.ts`
   - `apps/api/__tests__/paymentsWebhookRoute.test.ts`
5. `feat(app): send request errors to the collector`
   - `apps/app/instrumentation.ts`
   - `apps/app/__tests__/instrumentationRequestError.test.ts`
   - `apps/app/.env.example`
6. `feat(web): send request errors to the collector`
   - `apps/web/instrumentation.ts`
   - `apps/web/__tests__/instrumentationRequestError.test.ts`
   - `apps/web/.env.example`
7. `docs: document SENTRY_DSN and register the error collector as a subprocessor`
   - `docs/PRE-PRODUCTION.md`
   - `docs/SETUP.md`
   - `docs/SUBPROCESSORS.md`
   - `docs/ROPA.md`
8. `docs(specs): audit backlog for the remaining-specs round`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
   - `specs/features/account-security-mfa.md`
   - `specs/features/international-billing.md`
   - `specs/features/observability-logging.md`
   - `specs/features/one-time-purchase.md`
   - `specs/features/social-sign-in-providers.md`
   - `docs/features/signup-email-verification/spec.md`
9. `docs(features): observability-logging`
   - `git add -A docs/features/observability-logging/` (pega o rename para `fatia-1/` e o
     `review/review.md` novo)
   - `docs/features/observability-logging/STATE.md`
   - `docs/features/observability-logging/analyze/plan.md`
   - `docs/features/observability-logging/develop/handoff.md`
   - `docs/features/observability-logging/review/review.md`
   - `docs/features/observability-logging/test/criterios-aceite.md` (removido aqui, está em `fatia-1/`)
   - `docs/features/observability-logging/test/report.md` (removido aqui, está em `fatia-1/`)
   - `docs/features/observability-logging/fatia-1/` (seis arquivos)

PR sugerida: `feat: cycle the remaining specs` (vários apps, sem escopo).

### Commits realizados

(preenchido pelo orquestrador)

# Revisão: erros do navegador no mesmo coletor

Escopo: `origin/main...HEAD` (48 arquivos). Nenhum bloqueante; o corte de MVP está no código.

## Branch

`feat/client-error-reporting`, nomeada pelo board e reutilizada. O nome passa no regex do padrão, na forma sem projeto.

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `packages/shared/utils/helpers/clientErrorReport.ts:25` | A leitura do stack aceitava qualquer `stack` preenchido, sem conferir se é texto, e `stack.startsWith` lança se não for. Como a chamada roda no efeito do `global-error`, a exceção derrubaria a própria tela de erro. O leitor do servidor já conferia o tipo. | Corrigido |
| 🟡 | `apps/api/app/(routes)/client-errors/route.ts:37` | A página entra na chave de repetição. Um componente compartilhado que quebra em 20 páginas ocupa as 20 vagas da janela e esconde outra falha por até 10 minutos. A rota da CSP deixa o caminho fora da chave. | Mantido e documentado (D1) |
| 🟡 | `apps/api/app/(routes)/client-errors/route.ts:15` | Vinte relatos inventados calam os relatos reais daquela instância até a janela virar. `SECURITY.md` dizia que o relato é falsificável, mas não isso. | Aceito e documentado (D2) |
| 🟡 | `docs/SUBPROCESSORS.md:38`, `docs/ROPA.md:75` | A linha `client-failed` grava app, página e tipo no log da plataforma, e os dois documentos só citavam o relato da CSP. | Corrigido |
| 🟢 | `apps/app/__tests__/pageRenderErrorReport.test.tsx` | `cleanup()` repetido; o `vitest.setup.ts` já faz isso depois de cada teste. | Corrigido |
| 🟢 | `docs/SECURITY.md`, "Erros do navegador" | Dizia que o tipo fora do formato é omitido. Ele vira `Error`. | Corrigido |
| 🟢 | `docs/SUBPROCESSORS.md:33,35,41`, `docs/SECURITY.md:299,340`, `docs/ROPA.md:54,100` | Números de linha de `apps/api/proxy.ts` e `apps/app/next.config.ts` errados. Já estavam errados em `main`, e este diff os deslocou mais. | Corrigido |

## Antes e depois

| Área | Situação |
|------|----------|
| Erro de servidor | `stackFrames`, `errorType` e a expressão do V8 mudaram de arquivo sem mudar de corpo. `captureRequestError` passou a usar `sendEvent`, com a mesma ordem: sem DSN sai sem montar nada, falha ao montar grava `collector-failed reason=build`, e a promessa não rejeita. `runtimeAttributes` devolve os mesmos campos. |
| `alertEvent` | Não mudou. |
| Relato da CSP | `maskPath` mudou de arquivo com a mesma expressão e o mesmo corte de 200. O envio com `Origin: null` continua só no `POST /csp-reports`. |
| Limite de linhas de recusa no proxy | O contador era de 5 linhas só da CSP e agora é de 10 para as duas rotas. Existem 5 motivos de recusa (`origin`, `missing-origin`, `rate-limit`, `bot`, `denied`), então cada rota cabe inteira e uma não tira vaga da outra. |
| Tela de erro | Ganhou um `useEffect`. Marcação, classes e textos são os mesmos; por isso `web-design-guidelines` não rodou. |

## Raio de impacto

- `errorCollector`: usado pelo `instrumentation` dos três apps, pelos webhooks, pelo cron de pagamentos e, agora, pelos
  dois `next.config.ts`. Nenhum export saiu.
- `@repo/sdk`: só a action `clientError`. Nenhum contrato existente mudou.
- `PageRenderError`: `error` passou a ser obrigatória; os únicos usos são os dois `error.tsx`, já ajustados.
- `turbo.json`: `SENTRY_DSN` entra na chave de cache do `build`. Trocar o valor refaz o build dos workspaces.

## Segurança

Passada da `security-audit` em modo de orientação, só no diff. Nenhuma vulnerabilidade confirmada.

- **Corpo.** 32 KiB, contados durante a leitura, e 50 frames. O Zod descarta campo não declarado, inclusive o `in_app` do cliente.
- **Origem.** Origem fora de `CORS_ORIGIN` recebe 403, e `Origin: null` também. Sem `Origin` a requisição passa, como em
  toda a API: quem usa `curl` consegue relatar.
- **Dado pessoal.** A mensagem não sai do navegador. A página vai sem query e chega mascarada ao log e ao coletor. O id do
  caminho aparece só na requisição à própria API.
- **Injeção.** Página, tipo e nome de função passam por expressão ancorada. O envelope sai de `JSON.stringify`, e
  `logEvent` troca espaço e quebra de linha por `_`.
- **Memória.** A API guarda no máximo 20 chaves por janela, de campos já cortados. O `Set` do navegador dura uma carga de página.
- **DSN.** O `next.config.ts` publica só `"true"` ou `"false"`. Falta conferir no bundle real (item 2 abaixo).
- **Limite.** O balde tem sujeito fixo `client-error`, que quem chama não troca. Sem `ARCJET_KEY` não há limite por IP.

## Corte de MVP

| Item | Situação | Onde |
|------|----------|------|
| Erro da tela global chega ao coletor, com app e página sem query | atendido no código | `apps/{app,web}/app/global-error.tsx`, `client-error.ts`, `errorCollector.ts` (`buildClientErrorEnvelope`) |
| Sem coletor, nada é enviado | atendido no código | `apps/{app,web}/shared/lib/reportClientError.ts:4`, `errorCollector.ts` (`sendEvent`) |
| DSN fora do bundle, limite de taxa e tamanho | atendido no código | os dois `next.config.ts`, `client-errors/route.ts:11-18`, `apps/api/proxy.ts:42` |
| Erros iguais não geram um envio por renderização | atendido no código | `clientErrorReport.ts` (`reported`), `client-errors/route.ts:37` |
| Os dois `error.tsx` da app | atendido no código | `PageRenderError.tsx` |

## Decisões

| # | Decisão | Alternativa descartada | Regra |
|---|---------|------------------------|-------|
| D1 | A página continua na chave de repetição da API | Tirar, como na CSP. Erro lançado dentro do React tem o mesmo frame em qualquer página, e duas falhas diferentes virariam uma sem aviso. Com a página na chave, o excesso grava `client-failed-limit`. | `spec`: o erro é identificado por app e página |
| D2 | Teto único por instância, sem reserva por app ou IP | Um contador por IP em memória, que em serverless não limita quem troca de endereço | `repo_pattern`: a rota da CSP aceita o mesmo risco |
| D3 | Referência a `proxy.ts` por nome de símbolo em `SECURITY.md` e `ROPA.md` | Atualizar o número, que volta a envelhecer | `repo_pattern` |

Nenhuma é de produto.

## Verificar no `/test`

Builds de produção de `app` e `web`, com `SENTRY_DSN` apontando para um servidor de captura local. O roteiro com a sonda está no plano.

1. **O erro do navegador chega sem `digest`** à página comum, à do admin e ao layout raiz. Componente cliente que lança só
   depois da hidratação; esperar um `POST /client-errors` 204 e um evento por lugar. É a afirmação que sustenta o corte.
2. **O indicador entra no bundle e o DSN não.** Buscar a chave pública e o host do coletor em `.next/static` das duas; esperar zero.
   Repetir o build com a variável vazia e conferir que a tela de erro não chama a API.
3. **Erro de Server Component não se repete.** Esperar um evento, do servidor, e nenhuma chamada a `/client-errors`.
4. **Componente que falha no SSR e no navegador.** O plano espera dois eventos, e só o segundo com `runtime=browser`.
5. **Envio entre origens.** Preflight e `POST` 204, sem violação de CSP no console do painel e da landing.
6. **Frames reais.** O evento tem frames com `/_next/static/…` e nome de função; nada de origem ou query.
7. **Repetição.** Três cliques em "Tentar de novo" dão uma requisição. Dez recargas dão dez 204 e um evento em dez minutos.
8. **API desligada ou em 429.** Os dois botões funcionam, e o console não mostra promessa rejeitada.
9. **Peso da landing.** O chunk do SDK não aparece na carga inicial da home.
10. **Tela de erro igual** em claro, escuro e 390 px, nos três idiomas.
11. **Firefox e Safari.** Só há prova unitária, com stacks escritos à mão. Sem outro motor no ambiente, fica não verificado.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| `reportClientError` da `web` sem teste próprio (handoff) | continua aberta, risco baixo: arquivo idêntico ao da `app` |
| Navegador, proxy e rota juntos (handoff) | continua aberta; itens 1 e 5 acima medem |
| Erro com `stack` que não é texto | nova, criada pela correção desta etapa; cabe em `clientErrorReport.test.ts` |
| Falha ao montar o evento (`collector-failed reason=build`) no caminho do navegador | fora de escopo: é o mesmo `sendEvent` do servidor |

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run typecheck` em `@repo/shared`, `@repo/sdk`, `api`, `app` e `web` | 5 de 5 |
| `pnpm check` | 2189 arquivos, sem apontamento |
| Paridade de i18n | não se aplica: o diff não toca em `@repo/internationalization` |

Medido de novo para conferir os documentos: 113 rotas, 33 sem guard e 56 handlers com `parseRequestJson`.

## Plano de commits

1. `fix(shared): ignore an error stack that is not text`: `packages/shared/utils/helpers/clientErrorReport.ts`
2. `test(app): drop a repeated cleanup`: `apps/app/__tests__/pageRenderErrorReport.test.tsx`
3. `docs: describe the browser error log line and its ceiling`: `docs/ROPA.md`, `docs/SECURITY.md`, `docs/SUBPROCESSORS.md`
4. `docs(features): review client-error-reporting`: `docs/features/client-error-reporting/STATE.md`, `docs/features/client-error-reporting/review/review.md`

Commits realizados:

- `4ffffb04` fix(shared): ignore an error stack that is not text
- `6054b5e0` test(app): drop a repeated cleanup
- `5a0a771b` docs: describe the browser error log line and its ceiling

O commit deste arquivo fecha a lista. Os quatro foram enviados para `origin/feat/client-error-reporting`.

Depois das correções, `pageRenderErrorReport.test.tsx` (2 testes) e `clientErrorReport.test.ts` (9 testes) passaram.

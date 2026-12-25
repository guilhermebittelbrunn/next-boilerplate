# Plano: base opcional para recursos de IA generativa

Spec de origem: `specs/features/ai-provider-toolkit.md`. Branch: `feat/ai-provider-toolkit`.
Problema, evidência e corte de MVP vêm da spec e não foram rediscutidos aqui.

# Etapa 1: análise

## 1. Contexto

**Em uma frase:** com chave e modelo em variável de ambiente, a API gera texto por um provedor de IA, transmite a
resposta aos poucos, limita e cobra o uso, e o `playground` mostra isso funcionando.

**Entra**

- Rota `POST /ai/generations` com sessão, limite de taxa, limite de entrada, teto de saída e débito em créditos.
- Transporte de streaming dentro do `@repo/sdk`.
- Exemplo no `playground`, com botão de parar.
- Log com modelo, tokens e duração.
- Um teto diário por pessoa, que vale sem Stripe e sem Arcjet. É a resposta ao segundo risco da spec.

**Fica fora:** histórico de conversas, RAG, agentes, imagem, cobrança por token (tudo isso já está em "Fora do corte"),
e também prompt de sistema configurável, escolha de modelo na tela, renderização de markdown, nova tentativa automática
e troca automática de provedor.

| Pergunta do guia | Resposta |
|---|---|
| Apps | `apps/api`, `apps/app`, `packages/sdk`, `packages/shared`, `packages/internationalization`. `apps/web`: N/A |
| Área do painel | comum (`(common)/(pages)/playground`) |
| Modo de produto | funciona em `simple` e `subscription`. O débito só existe com a cobrança ligada (`credits.ts:20`) |
| Arranjo dos apps | nenhuma rota nova no painel, então o contrato das zonas não muda |
| Plano ativo | não exige |
| Dependência nova | nenhuma |
| Env nova | `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, `AI_CREDIT_COST`, `AI_DAILY_LIMIT`, todas opcionais e só na `apps/api` |
| Genérico ou de produto | leitor de SSE em `packages/shared`; provedor, rota e exemplo em `apps/*` |

### 1.1 Fontes lidas (2026-12-23)

| Fonte | O que sustenta |
|---|---|
| [AI Gateway, Chat Completions](https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-chat-completions) e subpáginas `/chat-completions` e `/streaming` | base `https://ai-gateway.vercel.sh/v1`, `POST /chat/completions`, `Authorization: Bearer`, eventos `data:` com `choices[0].delta.content` e `finish_reason`, fim em `data: [DONE]`, comentários iniciados por `:`, `max_completion_tokens` aceito, erro `{ error: { message, type, param, code } }` |
| [Compatibilidade OpenAI da Anthropic](https://platform.claude.com/docs/en/api/openai-sdk) | base `https://api.anthropic.com/v1/`, `stream_options` e `max_completion_tokens` aceitos. A página diz que a camada não é considerada solução de longo prazo nem de produção |
| [Streaming nativo da Anthropic](https://platform.claude.com/docs/en/build-with-claude/streaming) | formato próprio de eventos, que exigiria um leitor só dela |
| [Functions API](https://vercel.com/docs/functions/functions-api-reference) | cancelamento é opcional por `supportsCancellation`, só no runtime Node; ao desconectar, a invocação pode ser encerrada, e o trabalho de limpeza precisa de `waitUntil`/`after`. Para App Router, sugere uma chave como `app/api/**/route.ts` |
| [Lista de erros da Vercel](https://vercel.com/docs/errors/error-list) | contradiz a linha acima: em Next.js, `functions` só aceitaria `memory` e `maxDuration`. Também tem a entrada "Unmatched function pattern", sem dizer se o build falha |
| [Duração](https://vercel.com/docs/functions/configuring-functions/duration) | `export const maxDuration` no arquivo da rota; padrão de 300 s com Fluid |
| [Streaming functions](https://vercel.com/docs/functions/streaming-functions) | status e cabeçalhos ficam fixos antes do primeiro pedaço; pedaço não coincide com registro; UTF-8 pode vir cortado |
| [vercel.json](https://vercel.com/docs/project-configuration/vercel-json) | chaves de `functions` são padrões glob |

**Referências não lidas.** A sessão não teve permissão para abrir `platform.openai.com`, `ai.google.dev`,
`console.groq.com`, `openrouter.ai` e `ai-sdk.dev`, nem para usar a busca. Este plano não afirma nada sobre esses
provedores. A compatibilidade de cada um precisa ser conferida por quem for usá-lo.

### 1.2 O que foi medido fora do repositório

Duas sondas descartáveis, já apagadas. Nenhuma rodou na Vercel, em navegador ou dentro da `apps/api` real.

| Sonda | Resultado |
|---|---|
| axios 1.21.1 com `adapter: "fetch"` e `responseType: "stream"`, Node 22 | os pedaços chegam aos poucos; os cabeçalhos padrão vão junto; o interceptor de resposta roda; abortar fecha a conexão no servidor em 5 ms |
| idem, resposta de erro | `error.response.data` é um `ReadableStream`, não o JSON. Sem tratamento, `FormattedError` perde o `error.code` |
| idem, cabeçalhos | o adaptador acrescenta `user-agent: axios/1.21.1`, que não está em `ALLOWED_HEADERS` (`cors.ts:13-19`). `"User-Agent": false` na requisição remove |
| Next 16.4.6 (`build --webpack` e `start`) com proxy | o SSE atravessa o proxy sem acumular e sem `content-encoding` com `cache-control: no-store, no-transform` |
| idem, cliente que aborta | `req.signal` aborta e o `cancel()` do stream roda. Abortar antes do primeiro texto deixa a promessa entregue a `after()` terminar |

## 2. Dados (Firestore)

Uma coleção nova, `aiUsage`, com um documento por pessoa. O id é o do perfil (`ctx.subjectProfile.id`).

| Campo | Tipo | Uso |
|---|---|---|
| `userId` | string | dono; igual ao id do documento |
| `day` | string `YYYY-MM-DD`, UTC | dia que `count` descreve; dia diferente zera a contagem |
| `count` | inteiro | tentativas aceitas no dia |
| `createdAt`, `updatedAt`, `deletedAt: null` | padrão | `BaseRepository` |

- Leitura e escrita por id, em transação. Não precisa de índice nem de paginação.
- `firestore.rules` já nega tudo ao cliente (`firestore.rules:32`). Nenhuma regra nova.
- Sem dado existente para migrar. Documento ausente equivale a zero.
- Precedente: `emailVerificationCode`, que guarda janelas de envio no próprio documento e decide em transação
  (`email-verification-code.repository.ts:78-118`).
- Exclusão de conta: o documento sai no passo `profile`, junto do token de descadastro
  (`account-erasure.ts`, `eraseData`). Não cria passo novo, então o contrato de `ErasureStepName` não muda.
- Exportação: fica fora, como o `emailVerificationCode`. É contador técnico, sem conteúdo.
- O texto enviado e a resposta não são gravados em lugar nenhum.

O débito usa `creditBalance` e `creditEntry` como estão. O motivo novo é `aiGeneration`.

## 3. Contrato: `@repo/sdk`

- Recurso novo `ai`, contexto comum, com `availability()` e `generate()`.
- `BaseClient` ganha `requestStream`. O `request` atual (`base.ts:77`) não muda, então nenhum consumidor quebra.
- O SDK interpreta os eventos e entrega texto ao app. O app não conhece SSE.
- `setInterceptorError` (`base.ts:81`) não tem chamador hoje. O interceptor também vale para `requestStream`, mas o
  corpo do erro 401 chegaria a ele como stream. Por isso a restauração do JSON fica documentada como passo do
  `requestStream`, e quem registrar o interceptor no futuro precisa saber disso.
- Token expirado: igual ao resto do painel. `AuthRequestPanelContext` reescreve o bearer quando ele muda e não há nova
  tentativa em 401.

## 4. API (`apps/api`)

### 4.1 Rota e guard

`/ai/generations`, com `requireCommonPanelApi` nos dois métodos.

- O saldo de créditos é da pessoa, não da organização, então o guard de organização não se aplica.
- Admin sem personificação recebe `COMMON_PANEL_FORBIDDEN` (`common-panel.ts:53-57`).
- Personificando, o `POST` recebe 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`
  (`impersonation-read-only.ts:21-34`). O crédito da pessoa não é gasto pelo suporte. O `GET` continua aberto.

Ordem no `POST`, do mais barato para o mais caro:

1. guard;
2. configuração: sem ela, 503 `AI_NOT_CONFIGURED`;
3. validação: 400 `VALIDATION_FAILED` (413 acima de 100 KiB, em `parse-request-json.ts`);
4. teto diário: 429 `AI_DAILY_LIMIT_REACHED` com `Retry-After`;
5. débito: 402 `CREDITS_INSUFFICIENT`;
6. provedor: 503 `AI_PROVIDER_FAILED` se falhar antes do primeiro texto.

O teto vem antes do débito para que uma recusa por limite não deixe um par de débito e devolução no extrato. O preço
dessa escolha: tentativa recusada por falta de saldo também conta no teto.

### 4.2 Quando o débito vale

`chargeCredits` devolve o crédito quando a ação lança ou responde `null` (`credits.ts:49-62`). A função não precisa
mudar. A ação passada a ela só resolve depois do primeiro texto não vazio do provedor:

| Situação | Débito |
|---|---|
| provedor recusa, demora mais de 60 s ou encerra sem texto | devolvido |
| pessoa interrompe antes do primeiro texto | devolvido |
| pessoa interrompe depois do primeiro texto | mantido |
| provedor cai ou estoura o prazo depois do primeiro texto | mantido, com aviso de resposta interrompida |
| resposta cortada pelo teto de saída | mantido, com aviso de resposta cortada |

"Primeiro texto" quer dizer que ele chegou à API. Se a conexão cair no instante entre a API receber o texto e a pessoa
vê-lo, a cobrança pode ficar. A API confere `signal.aborted` logo depois do primeiro texto para estreitar essa janela;
fechá-la exigiria confirmação do cliente.

Com o cancelamento ligado, a Vercel pode encerrar a invocação quando o cliente desconecta. A promessa do débito é registrada em `after()`
antes de ser aguardada, para a devolução terminar. O repositório já usa `after()` em `waitlist/route.ts:65`.

**Limite na Vercel.** Sem `supportsCancellation`, a desconexão pode não chegar à função. O provedor segue até terminar,
bater no teto de saída ou no prazo de 60 s, e uma interrupção antes do primeiro texto pode ser cobrada. As demais
linhas da tabela não dependem disso.

O `vercel.json` **não muda neste corte**. A documentação da Vercel se contradiz sobre aceitar `supportsCancellation` em
Next.js e não diz se um padrão que não casa derruba o build. O arquivo vale para todo fork, com ou sem IA, e o erro só
apareceria no deploy. O ajuste fica em `docs/PRE-PRODUCTION.md`, para testar em preview antes de adotar. O código já
trata o abort, então ligar a opção depois não exige outra mudança.

### 4.3 Provedor

Um único formato, Chat Completions, por `fetch` nativo. `AI_BASE_URL` vazia usa o AI Gateway da Vercel, o único
endpoint desse formato que foi conferido em documentação oficial e que não traz ressalva de produção. Outro provedor
compatível entra trocando a base.

- A IA só liga com `AI_API_KEY` e `AI_MODEL` preenchidas. Só uma delas gera aviso no boot, sem mostrar o valor.
- Nenhum nome de modelo aparece no código, no `.env.example` ou na documentação. O texto aponta para a lista do
  provedor.
- A chave vai para o host configurado. Quem tem chave de outro provedor precisa preencher `AI_BASE_URL`; sem isso, a
  chave iria para o AI Gateway. O `.env.example` diz isso com todas as letras.
- O corpo leva `model`, `messages` (só a mensagem da pessoa), `stream: true`,
  `stream_options: { include_usage: true }` e `max_completion_tokens`. Não leva `temperature`, porque a documentação da
  Anthropic avisa que modelos novos podem recusá-la.
- A página do AI Gateway não lista `stream_options` na tabela de parâmetros. Então `usage` pode não vir, e o código
  trata a ausência como normal.
- Um modelo que raciocina antes de responder gasta parte do teto de saída com isso e pode terminar sem texto. O caso
  cai em "encerra sem texto": 503 e crédito devolvido.

### 4.4 Fork com chave de IA, sem Stripe e sem Arcjet

Entrada de 4.000 caracteres e saída de 2.048 tokens limitam cada chamada, não o total. O teto diário por pessoa limita
o total por conta: 50 tentativas por dia por padrão, ajustável em `AI_DAILY_LIMIT`. Valor vazio ou malformado volta ao
padrão, nunca desliga.

Tentativas devolvidas também contam. Sem isso, alguém poderia iniciar e cancelar em sequência e gerar custo no
provedor sem pagar.

O teto não protege contra muitas contas criadas pela mesma pessoa. O limite total do projeto é o orçamento configurado
no painel do provedor, registrado como pendência de infraestrutura.

### 4.5 Limite de taxa

`/ai/generations` entra em `STRICT_RATE_LIMITED_PATHS` (`proxy.ts:88`) e em `STRICT_RATE_LIMITED_METHODS` só com `POST`,
porque o `GET` roda ao abrir o `playground`. São 30 caminhos hoje e passam a ser 31. `docs/SECURITY.md:215` diz 27: já
faltavam `/waitlist`, `/waitlist/leave` e `/email-preferences/unsubscribe`. O número e a lista serão corrigidos no mesmo
parágrafo que receberá o caminho novo.

### 4.6 Erros

| `error.code` | Status | Novo | Quando |
|---|---|---|---|
| `AI_NOT_CONFIGURED` | 503 | sim | falta chave ou modelo |
| `AI_PROVIDER_FAILED` | 503 | sim | falha antes do primeiro texto |
| `AI_DAILY_LIMIT_REACHED` | 429 + `Retry-After` | sim | teto diário |
| `AI_RESPONSE_INTERRUPTED` | evento no stream | sim | falha depois do primeiro texto; o status 200 já saiu |
| `VALIDATION_FAILED` | 400 / 413 | não | texto vazio, só espaços ou longo demais |
| `CREDITS_INSUFFICIENT` | 402 | não | saldo menor que o custo |
| `AUTH_RATE_LIMITED` | 429 | não | orçamento estrito |

503 segue os códigos `*_NOT_CONFIGURED` e `*_PROVIDER_UNAVAILABLE` existentes. `HTTP_STATUS` não tem 502.
`Retry-After` já está exposto pelo CORS (`cors.ts:62`) e `FormattedError` já o lê.

### 4.7 Log

Uma linha por chamada ao provedor, com escopo novo `ai` em `LogScope` (`log.ts:5-16`):

```
[ai] generation status=completed model=<AI_MODEL> inputTokens=12 outputTokens=340 durationMs=4120 requestId=<id>
```

`status` é `completed`, `truncated`, `cancelled`, `timeout`, `interrupted` ou `failed`. Falha antes do texto inclui
`providerStatus`. O corpo de erro do provedor não é lido para o log, porque pode repetir o texto da pessoa. Campo
ausente é omitido (`log.ts:40-42`), então a falta de `usage` não quebra a linha.

## 5. Front-end (`apps/app`)

### 5.1 Visibilidade

O `playground` aparece para toda conta comum, em todo ambiente, sem flag (`(common)/routes.tsx:24-31`). Isso inclui
produção. Num fork que ligar a IA e mantiver a página, qualquer conta comum poderá usar o exemplo, dentro do teto e dos
créditos. O plano não muda a visibilidade da página; a documentação avisa.

O app pergunta à API com `GET /ai/generations`, no molde de `GET /auth/sign-in/email-link`. Enquanto a resposta não
chega, se ela falha ou se `enabled` é `false`, nem a seção nem o item de navegação existem. Não há esqueleto, para que
o fork sem IA veja a página de hoje.

### 5.2 Direção visual

Propósito: operar. O elemento que vence a tela é a resposta; a ação principal é "Gerar". A seção usa o
`PlaygroundSection` existente, com formulário em cima e resposta embaixo, uma coluna em qualquer largura.

| Estado | Tela |
|---|---|
| inicial | formulário e uma linha dizendo onde a resposta aparece |
| esperando o primeiro texto | botão "Parar", texto "Gerando…", campo travado |
| recebendo | texto crescendo, botão "Parar" |
| concluída | texto completo, botão "Gerar" de volta |
| cortada pelo teto | texto e nota de que a resposta foi cortada |
| parada pela pessoa | texto parcial mantido e nota neutra; sem texto, volta ao inicial |
| interrompida | texto parcial mantido e `Alert` de erro |
| falha antes do texto | `Alert` de erro; o texto digitado continua no campo |
| sem créditos | `Alert` com link para `/account?tab=billing` |
| personificando | botão desabilitado e nota explicando |

- Erro fica em `Alert` dentro da seção, não em toast. A mensagem se refere a um conteúdo que está na tela e precisa
  continuar ao lado dele.
- Texto puro com `whitespace-pre-wrap break-words`. Nenhum HTML do modelo é interpretado.
- Nenhuma animação. O texto que chega já é o movimento, e a pessoa está lendo. A página não rola sozinha.
- Uma dica no campo avisa que o texto é enviado a um provedor de IA e que não deve conter dado pessoal.

**Skills.** `find-animation-opportunities` foi lida e levou à decisão de não animar. `design-taste-frontend-v1`,
`brainstorming`, `frontend-design` e `ui-ux-pro-max` não foram usadas: a seção reaproveita a composição do `playground` e
`docs/DESIGN.md` já decide o resto. Não há biblioteca nova nem toast, então `pick-ui-library` e `ask-sonner` não se
aplicam. `AiExample` é componente novo: o `/develop` passa a `hallmark` nele, e o `/test` audita a tela `/playground` com
`/impeccable audit`.

### 5.3 Acessibilidade

- A região da resposta tem `aria-busy` durante a geração e não é `aria-live`; cada pedaço seria lido em voz alta.
- Um `role="status"` visualmente oculto anuncia só "Gerando", "Resposta concluída", "Resposta cortada" e "Geração
  interrompida por você". Erros já são anunciados pelo `role="alert"` do `Alert`.
- "Gerar" e "Parar" ocupam o mesmo lugar. O foco vai para "Parar" ao iniciar e volta para "Gerar" ao fim, mas só se
  estava no botão que sumiu.

## 6. Autorização e segurança

- Sessão exigida na API; esconder o exemplo não é a proteção.
- Não há recurso por id, então não existe acesso a dado de outra pessoa pela rota.
- A chave fica só na `apps/api` e nunca vai para log, erro ou resposta.
- `AI_BASE_URL` vem do operador, não da requisição. Não há como a pessoa apontar a API para outro host. Exige `https`,
  com exceção de `localhost` para teste.
- O `fetch` usa `redirect: "error"`, para a chave não seguir redirecionamento.
- O texto da pessoa sai para o provedor. `docs/SUBPROCESSORS.md`, `docs/ROPA.md` e a política do fork precisam dizer
  isso.

## 7. Testes (Vitest)

| Teste | Nível | Prova |
|---|---|---|
| `packages/shared/__tests__/serverSentEvents.test.ts` | unitário | evento partido em qualquer byte, UTF-8 cortado, CRLF, comentário, `data:` sem espaço, fim sem linha em branco |
| `packages/sdk/__tests__/aiAction.test.ts` | unitário com servidor HTTP local em memória | texto em ordem, `truncated`, erro HTTP com `error.code` legível, erro no meio, fim sem `done`, abort, ausência de `User-Agent` |
| `apps/api/__tests__/aiConfig.test.ts` | unitário | combinações de env, base padrão, custo e teto malformados |
| `apps/api/__tests__/aiProvider.test.ts` | unitário com `fetch` simulado | corpo enviado, `usage` ausente, `finish_reason: "length"`, erro no stream, fim sem terminador |
| `apps/api/__tests__/aiGeneration.test.ts` | unitário | primeiro texto, prazo, cancelamento, uma linha de log por chamada, log sem o texto |
| `apps/api/__tests__/aiGenerationsRoute.test.ts` | rota com mocks | ordem das recusas, débito mantido ou devolvido em cada linha da tabela 4.2, provedor não chamado sem saldo |
| `apps/api/__tests__/corsOrigin.test.ts` | existente, caso novo | `POST` no orçamento estrito e `GET` fora dele |
| `apps/api/__tests__/instrumentation.test.ts` | existente, casos novos | aviso de configuração pela metade, sem o valor |
| `apps/api/__tests__/accountErasure.test.ts` | existente | mock do repositório novo e apagamento antes do perfil |
| `apps/api/__tests__/aiUsage.emulator.test.ts` | emulador | duas chamadas simultâneas na última vaga: só uma passa. O unitário não prova a transação |
| `apps/app/__tests__/aiGenerationHook.test.tsx` | hook | parar, desmontar, invalidar créditos, ignorar pedaço de geração anterior |
| `apps/app/__tests__/aiExample.test.tsx` | componente | estados da tabela 5.2, link de cobrança, personificação, foco |

A paridade dos três idiomas já tem teste (`packages/internationalization/__tests__/parity.test.ts`).

## 8. O que o `/test` vai percorrer

Para produzir os estados sem conta em provedor, o QA sobe um provedor falso temporário fora do repositório, com
`AI_BASE_URL=http://localhost:<porta>/v1`, e o remove no fim. Ele precisa saber: responder devagar, falhar com 500,
encerrar sem texto, cair no meio, terminar com `finish_reason: "length"` e omitir `usage`.

1. IA ligada: enviar texto, ver a resposta crescer, concluir.
2. Parar antes do primeiro texto e parar no meio, conferindo saldo e extrato em cada caso.
3. Saldo zerado: recusa, link para a cobrança e nenhuma chamada no provedor falso.
4. Falha antes do texto, queda no meio e resposta cortada.
5. Teto diário com `AI_DAILY_LIMIT=2`.
6. Personificando: exemplo visível e desabilitado.
7. IA desligada: `playground` igual ao de hoje e API com `AI_NOT_CONFIGURED`.
8. Trocar de página durante a geração: a conexão fecha no provedor falso.

Claro, escuro e 390 px de largura; os três idiomas. Pior caso de conteúdo: palavra sem espaço com 500 caracteres e
resposta com muitas linhas.

**Medir em navegador:** a requisição de streaming passa pelo preflight sem `User-Agent` em
`Access-Control-Request-Headers`. As sondas rodaram em Node. Firefox e Safari são os casos de interesse, porque a API de
`fetch` permite que o script defina esse cabeçalho; se o ambiente só tiver Chromium, registrar como não medido.

**Não dá para observar localmente:** cancelamento na Vercel, provedor real e bloqueio do Arcjet.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **A resposta aparece aos poucos**
  Com chave e modelo configurados, uma conta comum envia um texto no `playground` e vê a resposta crescer antes de ela
  terminar. Ao fim, o botão "Gerar" volta e a região deixa de estar ocupada. Acentos e emojis partidos entre pedaços
  aparecem inteiros.

- [ ] **Parar antes do primeiro texto devolve o crédito**
  Com cobrança ligada e `AI_CREDIT_COST=1`, a pessoa clica em "Parar" enquanto a tela mostra "Gerando…". O saldo volta ao
  valor anterior e o extrato mostra o débito e a devolução. A tela volta ao estado inicial, sem mensagem de erro. Vale
  onde a desconexão chega ao servidor (`next start`, por exemplo); na Vercel, depende da opção descrita na seção 4.2.

- [ ] **Parar depois do primeiro texto mantém a cobrança**
  O texto recebido até ali continua na tela, com nota de que a pessoa interrompeu. O extrato mostra um débito e nenhuma
  devolução. A conexão com o provedor é encerrada.

- [ ] **Sem saldo, o provedor não é chamado**
  A API responde 402 `CREDITS_INSUFFICIENT` e a seção mostra o aviso com link para a aba de cobrança. O saldo não fica
  negativo. Com duas requisições simultâneas e saldo para uma, só uma chega ao provedor.

- [ ] **Falha antes do texto devolve o crédito**
  Erro do provedor, prazo de 60 s vencido ou resposta sem texto resultam em 503 `AI_PROVIDER_FAILED`. O débito é
  devolvido e o texto digitado permanece no campo. A mensagem não traz detalhe do provedor.

- [ ] **Queda no meio é diferente de fim**
  Se o provedor cai depois do primeiro texto, o conteúdo parcial fica e o aviso de `AI_RESPONSE_INTERRUPTED` aparece. O
  mesmo vale quando a conexão termina sem evento final. O débito é mantido.

- [ ] **Resposta cortada pelo teto é avisada**
  Quando o provedor informa que parou por tamanho, a tela mantém o texto e diz que a resposta foi cortada. Isso não é
  tratado como erro. O log registra `status=truncated`.

- [ ] **Entrada validada na tela e na API**
  Texto vazio ou só com espaços mostra erro no campo e não envia. Com 4.000 caracteres o envio funciona; com 4.001 é
  recusado. Chamando a API direto, os casos inválidos recebem 400 `VALIDATION_FAILED`, sem débito e sem contar no teto.

- [ ] **Teto diário vale sem Stripe e sem Arcjet**
  Com `AI_DAILY_LIMIT=2`, a terceira tentativa do dia UTC recebe 429 `AI_DAILY_LIMIT_REACHED` com `Retry-After` e não
  chega ao provedor. Tentativas com crédito devolvido contam. Valor vazio, `0`, negativo ou texto usa 50.

- [ ] **Sem chave, tudo fica como hoje**
  Sem `AI_API_KEY` ou sem `AI_MODEL`, a seção e o item de navegação não aparecem. `GET /ai/generations` responde
  `{ "data": { "enabled": false } }` e o `POST` responde 503 `AI_NOT_CONFIGURED`. Build e testes passam com as variáveis
  vazias. Só uma das duas preenchida gera um aviso no boot, sem o valor.

- [ ] **Autorização na API**
  Sem sessão, o `POST` é recusado com o código atual do guard. Admin sem personificação recebe 403
  `COMMON_PANEL_FORBIDDEN`. Admin personificando vê o exemplo desabilitado, e o `POST` direto recebe 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, sem gastar crédito nem cota da pessoa.

- [ ] **Cobrança desligada ou custo vazio não debita**
  Com `AI_CREDIT_COST` vazia ou malformada, ou no modo `simple`, a geração funciona e nenhum lançamento é criado. O teto
  diário continua valendo. O extrato de quem paga mostra "Geração com IA" nos três idiomas.

- [ ] **O log não guarda conteúdo**
  Cada chamada ao provedor gera uma linha `[ai] generation` com modelo e duração, e tokens quando informados. Um texto
  marcador enviado pela pessoa ou devolvido pelo provedor não aparece em nenhuma linha. A falta de `usage` não gera erro.

- [ ] **Clique repetido e saída da página**
  Dois cliques em "Gerar" criam uma única requisição. Sair da página durante a geração encerra a conexão. Uma geração
  nova não recebe pedaço da anterior.

- [ ] **Exclusão de conta apaga o contador**
  Depois da exclusão, `aiUsage/{id do perfil}` não existe. A exclusão de quem nunca usou IA também funciona, sem o
  documento.

- [ ] **Leitor de tela, teclado, tema e largura**
  O leitor anuncia início e fim, sem ler cada pedaço. O foco não se perde na troca entre "Gerar" e "Parar". A seção é
  legível em claro, escuro e 390 px, e uma palavra sem espaço não cria rolagem horizontal. Textos e erros aparecem nos
  três idiomas.

# Etapa 2: blueprint técnico

## 10.1 Contrato do SDK

```ts
// packages/sdk/src/types/ai/index.ts
export const AI_PROMPT_MAX_LENGTH = 4000;
export const AI_RESPONSE_INTERRUPTED = "AI_RESPONSE_INTERRUPTED";

export type AiAvailabilityDTO = { enabled: boolean };
export type AiGenerationRequest = { prompt: string };

export type AiGenerationEvent =
    | { type: "text"; text: string }
    | { type: "done"; truncated: boolean }
    | { type: "error"; error: { code: string } };

export type AiGenerationOptions = {
    signal: AbortSignal;
    onText: (text: string) => void;
};
export type AiGenerationOutcome = { truncated: boolean };
```

```ts
// packages/sdk/src/client/base.ts
async requestStream(
    config: AxiosRequestConfig
): Promise<AxiosResponse<ReadableStream<Uint8Array>>> {
    try {
        return await this.restClient.request({
            ...config,
            adapter: "fetch",
            responseType: "stream",
            // O adaptador fetch acrescenta User-Agent, que o CORS da API não libera.
            headers: { ...config.headers, "User-Agent": false },
        });
    } catch (error) {
        await restoreJsonErrorBody(error);
        throw error;
    }
}
```

`restoreJsonErrorBody` lê `error.response.data` quando ele é um `ReadableStream`, tenta `JSON.parse` e grava o resultado
de volta. Corpo que não é JSON vira `undefined`, e `FormattedError` cai no texto genérico. O comentário do código vai em
inglês, como o resto do arquivo.

```ts
// packages/sdk/src/actions/ai/action.ts
availability(): Promise<AiAvailabilityDTO>
generate(body: AiGenerationRequest, options: AiGenerationOptions): Promise<AiGenerationOutcome>
```

`generate` percorre os eventos e chama `onText`. Em `done`, resolve. Em `error`, ou se a conexão acaba ou quebra sem
`done`, lança um `AxiosError` com `response.data = { error: { code } }`, preservando os cabeçalhos da resposta original.
Assim `FormattedError` e `apiErrorCodeOf` funcionam sem mudança. Se `signal` abortou, propaga o cancelamento.

```ts
// packages/shared/utils/helpers/serverSentEvents.ts
export async function* readServerSentData(
    body: ReadableStream<Uint8Array>
): AsyncGenerator<string>
```

Usa `TextDecoder` com `stream: true`, corta em linha em branco, ignora comentários e campos que não são `data`, e
cancela o leitor quando o consumidor para. Serve à API (provedor) e ao SDK (nossa rota).

## 10.2 Requisição e resposta

```http
POST /ai/generations
Authorization: Bearer <token>
Content-Type: application/json

{ "prompt": "Explique o que é um webhook em duas frases." }
```

```
HTTP/1.1 200 OK
content-type: text/event-stream; charset=utf-8
cache-control: no-store, no-transform

data: {"type":"text","text":"Um webhook é"}

data: {"type":"text","text":" uma chamada HTTP..."}

data: {"type":"done","truncated":false}
```

```json
{ "error": { "code": "CREDITS_INSUFFICIENT" } }
```

## 10.3 API

```ts
// apps/api/(shared)/lib/ai-config.ts
const DEFAULT_BASE_URL = "https://ai-gateway.vercel.sh/v1";
const DEFAULT_DAILY_LIMIT = 50;

export type AiConfig = { apiKey: string; model: string; baseUrl: string };
export function resolveAiConfig(): AiConfig | null;   // null sem chave, sem modelo ou com base inválida
export function aiCreditCost(): number | null;        // mesmo formato de entityCreditCost
export function aiDailyLimit(): number;               // inteiro > 0; senão, o padrão
```

```ts
// apps/api/(shared)/lib/ai-provider.ts: único arquivo que conhece Chat Completions
export type AiUsage = { inputTokens: number | null; outputTokens: number | null };
export type AiProviderEvent =
    | { type: "text"; text: string }
    | { type: "end"; truncated: boolean; usage: AiUsage | null };

export class AiProviderError extends Error {
    constructor(readonly providerStatus: number | null) { ... }
}

export async function* streamChatCompletion(
    config: AiConfig,
    prompt: string,
    signal: AbortSignal
): AsyncGenerator<AiProviderEvent>
```

Regras do leitor: `finish_reason: "length"` marca `truncated`; `usage` é lido de qualquer evento que o traga; JSON
inválido, objeto `error` num evento ou fim sem `finish_reason` nem `[DONE]` viram `AiProviderError`. A mensagem do erro
não inclui o corpo do provedor.

```ts
// apps/api/(shared)/lib/ai-generation.ts
const GENERATION_TIMEOUT_MS = 60_000;

export type AiGeneration = {
    body: ReadableStream<Uint8Array>;
    finished: Promise<void>;
};

/** Só resolve depois do primeiro texto; antes disso, qualquer fim é exceção. */
export async function openAiGeneration(input: {
    config: AiConfig;
    prompt: string;
    requestSignal: AbortSignal;
    requestId: string | null;
}): Promise<AiGeneration>
```

- O sinal é `AbortSignal.any([requestSignal, controller.signal, AbortSignal.timeout(GENERATION_TIMEOUT_MS)])`.
- Depois do primeiro texto, confere `signal.aborted` e lança se já abortou.
- `pull()` pede o próximo evento; `cancel()` aborta o controlador.
- Uma função `finish(status)` que só age na primeira chamada grava o log e resolve `finished`. Ela também roda no evento
  `abort` do sinal. Um cliente lento que para de ler não dispara `pull()`, e sem isso `finished` ficaria pendente.

```ts
// apps/api/app/(routes)/ai/generations/route.ts
export const dynamic = "force-dynamic";
export const maxDuration = 90;

export const GET = requireCommonPanelApi(async () =>
    Response.json({ data: { enabled: resolveAiConfig() !== null } })
);

export const POST = requireCommonPanelApi(async (req, ctx) => {
    const config = resolveAiConfig();
    if (!config) return aiNotConfigured();

    const json = await parseRequestJson(req);
    if (!json.ok) return json.response;
    const parsed = parseAiGeneration(json.value);
    if (!parsed.ok) return parsed.response;

    const userId = ctx.subjectProfile.id;
    const usage = await aiUsageRepository.consume({
        userId, limit: aiDailyLimit(), now: new Date(),
    });
    if (!usage.ok) return aiDailyLimitReached(usage.retryAfterSeconds);

    const work = chargeCredits(
        userId,
        creditChargeOf(aiCreditCost(), "aiGeneration"),
        () => openAiGeneration({
            config,
            prompt: parsed.value.prompt,
            requestSignal: req.signal,
            requestId: requestIdFrom(req),
        })
    );
    // Se a pessoa desconectar, a plataforma pode encerrar a invocação antes da devolução.
    after(work.then(noop, noop));

    try {
        const charged = await work;
        if (!charged.ok) return insufficientCredits();
        if (!charged.value) return aiProviderFailed();
        after(charged.value.finished);
        return new Response(charged.value.body, { headers: STREAM_HEADERS });
    } catch (error) {
        if (error instanceof AiProviderError || req.signal.aborted) return aiProviderFailed();
        throw error;
    }
});
```

O prazo de 60 s vira `AiProviderError` dentro de `openAiGeneration`. `maxDuration` de 90 s deixa folga para o débito e
para a devolução. O formato exato das exportações segue `entities/route.ts`.

```ts
// apps/api/(shared)/repositories/ai-usage.repository.ts
class AiUsageRepository extends BaseRepository<AiUsageRecord> {
    consume(input: { userId: string; limit: number; now: Date }):
        Promise<{ ok: true } | { ok: false; retryAfterSeconds: number }>;
    purgeByUserId(userId: string): Promise<void>;
}
```

`consume` roda em transação: lê o documento, zera se `day` mudou, recusa quando `count >= limit` com os segundos até a
próxima meia-noite UTC, e senão grava `count + 1`.

```diff
 // apps/api/proxy.ts
     "/payments/portal",
+    "/ai/generations",
 ];
     ["/waitlist", ["POST"]],
+    ["/ai/generations", ["POST"]],
```

`apps/api/vercel.json` fica como está. O trecho a testar em preview, que vai para `docs/PRE-PRODUCTION.md`:

```json
{
  "functions": {
    "app/**/ai/generations/route.ts": { "supportsCancellation": true }
  }
}
```

```diff
 // apps/api/(shared)/lib/account-erasure.ts
         await runStep("profile", async () => {
             await emailUnsubscribeTokenRepository.purgeByUserId(profileId);
+            await aiUsageRepository.purgeByUserId(profileId);
             await userRepository.purgeProfile(profileId);
```

## 10.4 Variáveis de ambiente (`apps/api`)

| Variável | Vazia significa |
|---|---|
| `AI_API_KEY` | IA desligada |
| `AI_MODEL` | IA desligada |
| `AI_BASE_URL` | AI Gateway da Vercel |
| `AI_CREDIT_COST` | não debita |
| `AI_DAILY_LIMIT` | 50 por pessoa por dia UTC |

Em `env.ts`, `z.string().optional()` com `|| undefined` em `runtimeEnv`, como `ENTITY_CREDIT_COST` (`env.ts:53,110`). Em
`.env.example`, valores vazios e comentário em inglês. `instrumentation.ts` ganha `warnOnHalfConfiguredAi` ao lado dos
avisos existentes, cobrindo também `AI_BASE_URL` inválida.

## 10.5 App

```
apps/app/app/[locale]/(authenticated)/(common)/(pages)/playground/
  page.tsx                              (edita: seção e grupo de navegação condicionais)
  (components)/AiExample.tsx
  (hooks)/useFindAiAvailability.tsx
  (hooks)/useAiGeneration.tsx
  (validations)/aiExampleFormSchema.ts
apps/app/shared/lib/queryKeys.ts        (edita: ai.availability)
```

- `useFindAiAvailability`: `useAuthorizedQuery`, `staleTime` de 300.000 ms e `retry: false`.
- `useAiGeneration`: `{ status, text, truncated, error, start, stop }`. Guarda o `AbortController` em `ref`, aborta ao
  desmontar e invalida `queryKeys.payments.credits()` ao terminar, em qualquer desfecho. Essa chave também cobre o
  extrato.
- Formulário com um campo, `prompt`, em `HookFormTextarea`. O limite de `AI_PROMPT_MAX_LENGTH` fica no
  esquema, sem `maxLength` nativo, que cortaria texto colado sem avisar. Segue
  `InviteMemberForm.tsx`: `useForm`, `zodResolver`, esquema em fábrica com o dicionário.
- O `Footer` compartilhado não tem o par "Gerar"/"Parar". A seção usa `Button` do design system.
- Com a IA ligada, a navegação passa de três para quatro grupos: `sm:grid-cols-2 lg:grid-cols-4`. Desligada, mantém
  `sm:grid-cols-3`.
- `playgroundCopy.test.ts` proíbe texto solto em `page.tsx`; o arquivo novo segue a mesma regra.

## 10.6 i18n

`translations/apps/app/pages/common/playground.ts`, igual nos três idiomas:

```
nav.integrations
ai.title
ai.description
ai.promptLabel
ai.promptPlaceholder
ai.promptHint
ai.promptRequired
ai.promptTooLong
ai.generate
ai.stop
ai.responseLabel
ai.empty
ai.readOnly
ai.buyCredits
ai.errorTitle
ai.status.{generating,done,truncated,stopped}
```

`translations/apps/app/pages/common/account.ts`, em `billing.credits.reasons`, ao lado de `entityCreate`
(linhas 432, 915 e 1403):

| Chave | pt-br | en | es |
|---|---|---|---|
| `aiGeneration` | Geração com IA | AI generation | Generación con IA |

`translations/packages/shared/utils.ts`, em `apiErrors`:

| Código | pt-br | en | es |
|---|---|---|---|
| `AI_NOT_CONFIGURED` | A geração com IA não está disponível. | AI generation is not available. | La generación con IA no está disponible. |
| `AI_PROVIDER_FAILED` | Não foi possível gerar a resposta agora. Tente de novo em instantes. | We could not generate a response right now. Try again in a moment. | No pudimos generar la respuesta ahora. Inténtalo de nuevo en unos instantes. |
| `AI_DAILY_LIMIT_REACHED` | Você atingiu o limite de gerações de hoje. Tente de novo amanhã. | You have reached today's generation limit. Try again tomorrow. | Alcanzaste el límite de generaciones de hoy. Inténtalo de nuevo mañana. |
| `AI_RESPONSE_INTERRUPTED` | A resposta foi interrompida antes do fim. O texto recebido continua na tela. | The response was cut off before it finished. The text received so far is still on screen. | La respuesta se interrumpió antes de terminar. El texto recibido sigue en pantalla. |

## 10.7 Documentação

| Arquivo | Mudança |
|---|---|
| `docs/SETUP.md` | seção do serviço: ligar, trocar de provedor, limites, aviso de que o `playground` é visível a toda conta comum |
| `docs/PAYMENTS.md` | débito de `aiGeneration` na seção de créditos e quando ele é devolvido |
| `docs/SECURITY.md` | lista estrita com 31 caminhos, incluindo os três que faltavam; teto diário |
| `docs/SUBPROCESSORS.md` | linha opcional do provedor nas duas tabelas, `aiUsage` na linha do Firestore e a contagem da linha 27 |
| `docs/ROPA.md` | registro opcional novo e `aiUsage` |
| `docs/PRE-PRODUCTION.md` | item 26, só se o fork liga a IA: chave, orçamento e teste do cancelamento em preview, com o trecho da seção 10.3 e o efeito de não ligar |
| `docs/INCIDENT-RESPONSE.md` | escopo `ai` na linha 65 |

`CHANGELOG.md`, `specs/` e o arquivamento da spec ficam com o `/spec --close`.

## 10.8 Ordem de implementação e commits

| # | Commit | Conteúdo |
|---|---|---|
| 1 | `feat(shared): add server-sent events reader and ai log scope` | leitor, escopo e testes |
| 2 | `feat(sdk): add ai generation with streaming transport` | tipos, `requestStream`, ação, registro no `Client`, testes |
| 3 | `feat(api): add optional ai provider configuration` | env, `.env.example`, `ai-config`, `ai-provider`, aviso no boot, testes |
| 4 | `feat(api): cap daily ai usage per person` | repositório, mapper, exclusão de conta, testes |
| 5 | `feat(api): add ai generation route with credit charge` | `ai-generation`, esquema, rota, proxy, testes |
| 6 | `feat(app): add ai example to the playground` | hooks, esquema, componente, página, testes |
| 7 | `feat(internationalization): add ai copy and error codes` | três idiomas |
| 8 | `docs: document the optional ai provider` | arquivos da tabela 10.7 |
| 9 | `docs(features): ai-provider-toolkit` | artefatos do fluxo |

A regra do repositório põe i18n depois do app, então o commit 6 só passa no typecheck com o 7. Ao desenvolver, escreva as
chaves antes do componente; os gates rodam sobre o conjunto.

## 11. Decisões tomadas sem pergunta

Regras: `policy` (`.claude/cycle-policy.md`), `spec`, `repo_pattern`, `least_impact`.

| # | Decisão | Regra | Alternativa descartada | Produto |
|---|---|---|---|---|
| 1 | Sem dependência nova: `fetch` nativo e leitor de SSE próprio. Trocar depois afeta só `ai-provider.ts` | `policy` §2 | AI SDK, que a spec recomenda | sim |
| 2 | Quem interrompe paga se algum texto já chegou; antes disso, devolve | `spec` | cobrar sempre, ou nunca cobrar interrupção | sim |
| 3 | Custo fixo por geração em `AI_CREDIT_COST`; vazio não cobra | `spec` + `repo_pattern` | custo por token, fora do corte | sim |
| 4 | Formato Chat Completions, com AI Gateway da Vercel como base padrão | `least_impact` | exigir `AI_BASE_URL`; API nativa de um provedor, que prende o código a ele | sim |
| 5 | Teto diário por pessoa, sempre ativo, 50 por padrão | `least_impact` | só avisar no boot, o que deixa o gasto sem limite | sim |
| 6 | Tentativa devolvida conta no teto | `least_impact` | contar só sucesso, o que permite gerar custo cancelando em sequência | sim |
| 7 | Visibilidade do `playground` não muda | `least_impact` | esconder em produção ou só para admin | sim |
| 8 | Personificando, não gera | `repo_pattern` | liberar para suporte, gastando crédito alheio | não |
| 9 | Disponibilidade lida da API | `repo_pattern` | variável `NEXT_PUBLIC_*`, que duplica a configuração e exige novo build | não |
| 10 | Entrada de 4.000 caracteres, saída de 2.048 tokens e prazo de 60 s como constantes | `least_impact` | mais três variáveis de ambiente | sim |
| 11 | Adaptador `fetch` do axios dentro do SDK | `repo_pattern` | `fetch` solto no SDK, que perderia cabeçalhos e erro no formato atual | não |
| 12 | Teto antes do débito | `least_impact` | teto dentro da ação, como em `entity`, que polui o extrato | não |
| 13 | `aiUsage` fora da exportação de conta | `repo_pattern` | incluir o contador | não |
| 14 | Erro na própria seção, em `Alert` | `least_impact` | toast | não |
| 15 | `vercel.json` não muda; na Vercel, parar antes do primeiro texto pode ser cobrado até o fork testar e ligar o cancelamento | `least_impact` | incluir `supportsCancellation` agora, com risco de quebrar o deploy de todo fork | sim |

## 12. Pendências de infraestrutura

- Criar a chave no provedor e preencher `AI_API_KEY` e `AI_MODEL` no projeto `api` da Vercel.
- Definir orçamento máximo no painel do provedor. O teto do código é por pessoa, não por projeto.
- Testar em deploy de preview o trecho de `supportsCancellation` da seção 10.3: o build passa, a função recebe a opção e
  desconectar encerra a chamada ao provedor.
- Definir `ARCJET_KEY` para o limite de taxa existir.
- Atualizar a política de privacidade e a lista de suboperadores do fork com o provedor escolhido.

## 13. Riscos

- **Cancelamento na Vercel.** Sem a opção ligada, "Parar" encerra a leitura na tela, mas o provedor pode seguir gerando
  até 2.048 tokens, e a parada antes do primeiro texto pode ser cobrada. O custo por chamada continua limitado.
- **CORS do streaming.** A remoção do `User-Agent` foi medida em Node, não em navegador.
- **Provedor que não aceita `max_completion_tokens`.** Responderia erro, e o exemplo mostraria `AI_PROVIDER_FAILED`. A
  troca é de uma linha em `ai-provider.ts`, mas não é configurável por env.
- **`usage` ausente.** O log sai sem tokens. O sexto item do corte depende do provedor nessa parte.
- **Muitas contas.** O teto por pessoa não impede cadastro em massa; só o orçamento no provedor impede.

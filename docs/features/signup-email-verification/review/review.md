# Revisão: confirmação do e-mail por código no cadastro

Rodada autônoma do `/cycle`. A revisão leu o diff desta tarefa (o working tree carrega outras quatro), rodou os
gates estáticos e aplicou duas correções. Nada foi commitado e nenhuma branch foi criada.

## Branch

- Atual: `guilhermebittelbrunn/claude-feat-cycle-backlog`. O regex do padrão recusa (`BRANCH INVALIDA`): o
  prefixo não é um projeto e falta o `type`.
- Proposta: `feat/signup-email-verification`. O regex aceita (`OK`). Sem prefixo de projeto porque a tarefa
  atravessa `api`, `app` e `web`, além de quatro pacotes.
- Base: a branch atual, no momento dos commits. Não foi criada agora, como manda a política do `/cycle`.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `apps/api/app/(routes)/auth/email-verification/code/confirm/route.ts:91` | Quando o Firebase falha ao marcar a conta, a rota do código respondia `AUTH_EMAIL_VERIFICATION_FAILED`, cujo texto manda pedir "um novo link". Na tela do código não existe link, e o desafio continua válido: a pessoa só precisa mandar o mesmo código de novo (V7 do handoff). | Corrigido: código novo `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED` (503), com texto nos 3 idiomas. A rota do link continua com o código antigo. |
| 🟡 | `docs/PRE-PRODUCTION.md` §3 | A spec (pergunta 5) pede registrar no `PRE-PRODUCTION.md` o destino das contas que nunca confirmam, com a contagem pelo console. O documento não falava disso nem das contas antigas não confirmadas, que caem na tela do código quando o fork liga a Resend. | Corrigido: parágrafo novo logo depois do aviso sobre o domínio verificado. |
| 🟡 | `docs/ROPA.md` §4 | A coleção `emailVerificationCode` (hash do endereço, hash e salt do código, contadores) e o e-mail com o código não aparecem no registro de tratamento. | Não corrigido: as linhas 92 e 97 estão dentro de um hunk de `docs-truth-sweep`, e editar agora obrigaria a separar à mão. Ver "Decisões em aberto". |
| 🟢 | `apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx:25` | `CODE_TTL_MINUTES = 10` repete `VERIFICATION_CODE_TTL_MINUTES` de `apps/api/(shared)/lib/email-verification-code.ts:12`. Se um mudar sem o outro, a tela mostra um prazo e o e-mail outro. | Mantido. Lacuna de teste aberta (abaixo). |
| 🟢 | `apps/api/(shared)/lib/email-verification-code.ts:13-15` | 5 tentativas por código e 5 envios por hora dão 25 palpites por hora, sem teto diário: cerca de 600 por dia, ou 1 chance em 1.700 por dia num espaço de um milhão, para quem se cadastra com o e-mail de outra pessoa. Cada envio vai para a caixa da vítima (até 120 por dia). Dentro do corte da spec. | Mantido. Ver "Decisões em aberto". |
| 🟢 | `apps/api/(shared)/lib/account-erasure.ts:238` | O expurgo do desafio está no mesmo passo `authAccount`, antes de `deleteUser`. Se o Firestore falhar ali, a conta de Auth não é apagada naquela rodada. Só acontece se o documento ainda existir, ou seja, se o expurgo depois da confirmação também tiver falhado; o passo sai como `failed` no relatório, então não fica silencioso. | Mantido. |
| 🟢 | `apps/api/app/(routes)/users/[id]/route.ts:185` | A exclusão pelo admin arquiva o perfil e desativa a conta, mas não apaga `emailVerificationCode/{uid}`. O documento guarda só hashes e contadores. | Mantido, registrado. |
| ✅ | `email-verification-code.ts:55-80` | Código de 6 dígitos com `randomInt`, salt de 16 bytes, SHA-256 de `salt:código`, comparação com `timingSafeEqual` e checagem de tamanho. | OK |
| ✅ | `email-verification-code.repository.ts:78-176` | `issue`, `releaseAfterFailedSend` e `attempt` em `runTransaction`; o envio novo sobrescreve o anterior e zera as tentativas. | OK |
| ✅ | rotas, `email-verification-code-delivery.ts`, `sign-up/route.ts` | O código não aparece em resposta nem em log: os quatro `logEvent` levam só `requestId` e motivo, e `sendEmail` registra só id do template, motivo e idioma (`packages/email/index.ts:44-53`). Nenhuma rota recebe endereço no corpo, então nenhuma responde se um e-mail tem conta. | OK |
| ✅ | `apps/api/app/(guards)/common-panel.ts:65-106` | A recusa lê o `UserRecord` buscado a cada requisição, não o claim do token. Admin passa (`type`), admin personificando passa (`!isImpersonating`), e uma conta comum não consegue se passar por personificação (`auth-request-context.ts:41-53`). `requireOwnAccountApi` e `requireOrganizationApi` herdam a recusa por composição. | OK |
| ✅ | modo degradado | Com `RESEND_*` ausente ou `""` (o `keys()` do `@repo/email` converte vazio em ausente): `/auth/me` devolve `emailVerificationRequired: false`, o guard não recusa, o cadastro não emite código, o `GET` do código responde `required: false`, os dois `POST` respondem `503 EMAIL_NOT_CONFIGURED`, e a página `/confirm-email` redireciona. Nenhum caminho lido leva a 500. | OK |
| ✅ | `packages/design-system/__tests__/hookformInputOtp.test.tsx:47-53`, `hookformAria.test.tsx` | A espera de 80 ms no `afterEach` não afrouxa asserção. O `input-otp` 1.4.2 agenda `setTimeout` de 0, 10 e 50 ms a cada mudança e não os cancela ao desmontar; com `pushPasswordManagerStrategy="none"` os timers de 2 a 6 s e o `setInterval` não nascem. Um timer de 80 ms criado depois do `cleanup` vence por último na fila do Node, então a espera é determinística. | OK |
| 👁 | `docs/SECURITY.md:18-21` | A contagem de rotas (`56`→`58`, `dezoito`→`vinte`) está nas mesmas linhas em que `docs-truth-sweep` trocou a data da medição e o `grep`. | Estratégia no plano de commits. |

## Desvios 1 a 3 do handoff

1. **`isEmailEnabled` em `packages/email/enabled.ts`.** É a correção. O `packages/email/index.ts:1` importa
   `server-only`, e o guard e o `user.mapper` são importados por suítes que rodam fora do Next. O módulo novo
   só lê `keys()`; o `index.ts:79` reexporta por cima, e quem já usava continua igual.
2. **Tipo no mapper, envio e ator em arquivos próprios.** É a correção. O repositório importa as regras de
   `email-verification-code.ts`; se as regras importassem o repositório, haveria ciclo. Do jeito que ficou,
   `email-verification-code.ts` importa só o tipo do mapper, e quem importa o repositório são o envio e o ator.
3. **Ordem do `evaluateAttempt`.** É a correção. Ao bloquear, o repositório limpa `codeHash`
   (`repository.ts:165-171`). Com "sem `codeHash`" testado antes de "esgotado", a sexta tentativa leria
   `EXPIRED`. Com "esgotado" antes, ela lê `LOCKED` até um código novo zerar `failedAttempts`. Endereço
   diferente e documento ausente continuam em `EXPIRED`.

## Correções aplicadas

- `apps/api/app/(routes)/auth/email-verification/code/confirm/route.ts:91`: `AUTH_EMAIL_VERIFICATION_FAILED`
  passou a ser `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED`.
- `apps/api/__tests__/authEmailVerificationCodeRoute.test.ts:417`: a asserção acompanha o código novo. O teste
  continua exigindo 503, desafio mantido e nenhuma auditoria.
- `packages/internationalization/translations/packages/shared/utils.ts`: `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED`
  nos 3 idiomas, depois de `EMAIL_VERIFICATION_CODE_SEND_LIMIT`. Texto em pt-br: "Não foi possível confirmar
  o e-mail agora. Digite o mesmo código de novo em instantes."
- `docs/PRE-PRODUCTION.md` §3: parágrafo sobre contas antigas não confirmadas, a exportação e a exclusão
  bloqueadas até confirmar e a decisão do fork sobre contas que nunca confirmam.

## Raio de impacto

- `AuthMePayload.emailVerificationRequired` (obrigatório): produzido só por `toSessionUser`, que atende
  `/auth/me`, `/auth/sign-in` e `/auth/sign-in/google`. Consumidores: `apps/app/lib/server/authSession.ts`,
  `lib/server/emailVerification.ts` e a página `/confirm-email`. A `apps/web` não lê o campo.
- `AuthAccountCreated.emailVerificationRequired`: lido pela landing (`sign-up-form-client.tsx:59`).
- `POST /auth/email-verification/send` e `authApi.sendEmailVerification` ficaram sem chamador no front (pergunta
  5 do plano).
- `requireCommonPanelApi`, e por composição `requireOwnAccountApi` e `requireOrganizationApi`: todas as rotas
  de `apps/api/app/(routes)` que usam um dos três passam a recusar a conta comum não confirmada quando a Resend está
  configurada, inclusive `/account/export` e `/account/deletion`.
- Chaves de i18n removidas: `emailVerification.notice.resend` e `emailVerification.messages.resent`. O
  `typecheck` da `app` passa, então não sobrou referência.

## Verificar no `/test`

Receita do desafio no emulador: seção "A verificar no `/test`" do `develop/handoff.md`.

| Item | Veredito por leitura | Repro sugerido |
|---|---|---|
| Suíte da API depois da correção | não rodada aqui (a revisão não roda suíte) | `pnpm --filter api test -- authEmailVerificationCodeRoute`: o caso "keeps the challenge when the provider fails" tem de passar com `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED`. |
| V1. `updateUser({ emailVerified: true })` não derruba a sessão | vai para o `/test` | Confirmar o código e chamar uma rota do painel comum com o mesmo cookie e o mesmo ID token: 200, sem novo login. |
| V2. O aviso do painel não pisca depois da confirmação | vai para o `/test` | Confirmar e observar o topo do painel no primeiro render. |
| V3. Landing: o `window.location.assign` vence o `router.push` | vai para o `/test` | Pela leitura, `return null` (`sign-up-form-client.tsx:110`) não desmonta o componente e o `useEffect` faz só navegação de cliente para `/${locale}`; a navegação completa deveria vencer. Medir: cadastro pela landing com Resend de placeholder termina em `<app>/<locale>/confirm-email`. |
| V4. `autocomplete="one-time-code"` e preenchimento no mobile | atributo confirmado (`hookformInputOtp.tsx:63-64`); o preenchimento só no aparelho | Abrir `/confirm-email` a 390 px e conferir teclado numérico e sugestão do sistema. |
| V5. Tela em claro, escuro, 390 px e 1440 px, 3 idiomas, gate de 6 perguntas | vai para o `/test` | Inclui endereço longo no texto mascarado e o contador "Reenviar em {seconds} s". |
| V6. Os 12 fluxos da seção 9 do plano | vai para o `/test` | Prioridade: convite (`/invite?token=…` → código → volta ao convite e aceita) e admin personificando conta não confirmada. |
| V7. Texto de `AUTH_EMAIL_VERIFICATION_FAILED` na tela do código | fechado aqui (código novo) | Forçar `updateUser` a falhar não é simples no emulador: o teste de rota cobre. |
| Conta antiga não confirmada ao ligar a Resend | vai para o `/test` | Criar no emulador uma conta comum com `emailVerified: false` e sem documento de desafio; entrar: cai em `/confirm-email` com "Enviar código"; enviar cria o desafio. |
| Modo degradado de ponta a ponta | leitura sem 500 | Com `RESEND_*=""`: cadastro pela app e pela landing vai ao painel, `/confirm-email` redireciona, o aviso aparece sem botão. |

## Lacunas de teste

- Entrega real do e-mail pela Resend: **continua aberta**, não verificável sem domínio verificado.
- Prazo de 10 min em dois lugares (API e `ConfirmEmailClient`): **continua aberta**. Ver "Decisões em aberto".
- Navegação da landing para a app (V3) só com `signIn` falso: **continua aberta**, vai para o `/test`.
- Resposta `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED` na tela (alerta, código mantido no campo): **aberta**,
  criada pela correção desta revisão. O `confirmEmailClient.test.tsx` cobre `errorAlert` no código esgotado e no
  envio recusado, não na confirmação que falha no provedor.

## Decisões em aberto

1. **ROPA §4 sem a coleção do código.** Recomendação: depois do commit de `docs-truth-sweep`, acrescentar ao
   registro 4 do `docs/ROPA.md` o e-mail com o código e a coleção `emailVerificationCode` (só hashes e
   contadores, apagada na confirmação e na exclusão da conta), num commit `docs` desta tarefa.
2. **Exportação e exclusão bloqueadas até confirmar.** A conta não confirmada não alcança `/account/export`
   nem `/account/deletion`. O plano aceitou isso como risco. Recomendação: manter no MVP e abrir item no backlog
   para liberar as duas rotas de direitos do titular no guard.
3. **Teto de palpites e de envios.** Recomendação: item de backlog para um teto diário por conta (por exemplo,
   20 envios em 24 h), que corta o palpite acumulado e o volume na caixa de quem teve o e-mail usado.
4. **Prazo duplicado.** Recomendação: mover o prazo para `@repo/shared`, como as constantes de
   `passwordPolicy.ts`, e ler de lá na API e na tela.
5. **Rota do link sem chamador** (pergunta 5 do plano). Recomendação: item de backlog, sem remover agora.

## Gates

- `pnpm check`: `Checked 1221 files in 757ms. No fixes applied.`
- `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/internationalization`: 3/3.
  `design-system`, `email`, `sdk` e `web` não foram tocados pela revisão; vale o número do handoff (20/20).
- `pnpm --filter @repo/internationalization test`: 7 arquivos, 67 testes, paridade incluída.
- Varredura de segredo em `docs/features/signup-email-verification/`: nada. O plano usa `<senha>` e
  `qa-signup-code@example.com` como marcadores.

## Volta 2 (depois do `/test`)

O `test/report.md` apontou dois defeitos desta tarefa. O terceiro (a tela de troca de e-mail parada em
"Confirmando o novo e-mail…") está com outro revisor, em `packages/auth/provider.tsx`, e esta volta não mexeu
no provider nem em `verify-email`.

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `ConfirmEmailClient.tsx`, os dois parágrafos que mostram `{email}` | `maskEmail` mantém o domínio inteiro. Com `q•••3@alunos.universidadefederaldoriograndedosul.edu.br` a 390 px, o texto saía do cartão e a página rolava na horizontal (`scrollWidth` 417, medido pelo QA). | Corrigido: `[overflow-wrap:anywhere]` nos dois parágrafos, o mesmo recurso do `MetricStrip` e do `NotificationItem`. A tabela de excesso do `docs/DESIGN.md` cita `break-words`; `anywhere` foi escolhido porque também reduz a largura mínima do texto, e `break-word` não. |
| 🟡 | `ConfirmEmailClient.tsx`, rótulo do reenvio | No teto de 5 envios por hora a tela mostrava "Reenviar em 2997 s" contando por quase uma hora, e o texto de `EMAIL_VERIFICATION_CODE_SEND_LIMIT` nunca aparecia (a API responde 429 certo). | Corrigido: espera acima de 60 s vira minutos (chave nova `code.resendInMinutes`, "Reenviar em {minutes} min", nos 3 idiomas), e o texto do teto aparece logo abaixo do botão, nos estados com e sem código. Até 60 s, segue a contagem em segundos e sem o texto do teto. |

O limite de 60 s no cliente repete o intervalo de reenvio da API: uma espera maior que um minuto só pode ser o
teto por hora. Isso aumenta a dívida da decisão em aberto 4 (prazos duplicados entre API e tela). O texto do
teto é a própria mensagem de `apiErrors`, sem chave nova.

Testes novos em `apps/app/__tests__/confirmEmailClient.test.tsx`, todos no jsdom:

- o parágrafo com endereço longo leva `[overflow-wrap:anywhere]`, com código e sem código (2 casos);
- com `resendAvailableAt` a 2997 s, o botão desabilitado se chama "Reenviar em 50 min" e o texto do teto
  aparece, com código e sem código (2 casos);
- com a espera de um minuto, a contagem segue em segundos e o texto do teto não aparece (1 caso).

Medido: com a correção, o arquivo passa 16 de 16. Numa cópia sem os dois ajustes, 4 falham (os dois do
endereço e os dois do teto) e o caso de um minuto passa, como esperado. O arquivo corrigido foi restaurado e
conferido com `cmp`.

O jsdom não calcula layout. Os testes do endereço provam a classe no parágrafo, não que a página deixou de
rolar; essa medida volta para o `/test`.

Gates da volta 2: `pnpm check` com 1221 arquivos sem correção; `pnpm --filter app typecheck` sem erro;
`pnpm turbo run test --filter=app --filter=@repo/internationalization`: `app` com 166 arquivos e 1486 testes,
`internationalization` com 7 arquivos e 67 testes (paridade incluída). A primeira rodada do `typecheck` da `app`
falhou com `TS6053` em dois arquivos `zzScratch*` que outro revisor criou e apagou durante a rodada; a segunda
rodada e o `tsc` direto passaram.

### Verificar no `/test` (volta 2)

| Item | Repro |
|---|---|
| Endereço longo cabe a 390 px | Mesmo repro do defeito 1: `/pt-br/confirm-email` a 390 × 844 com o endereço sem ponto de quebra. `document.documentElement.scrollWidth` tem de ser 390, nos estados com e sem código, e o endereço não pode ficar ilegível a 1440 px. |
| Teto por hora | Desafio com `sendsInWindow: 5` e `sendWindowStartedAt` de 10 min atrás: botão "Reenviar em 50 min" (ou próximo), desabilitado, com "Você pediu códigos demais na última hora…" abaixo, nos 3 idiomas, claro e escuro. Quando faltar 1 minuto, volta a contar em segundos e o texto some. |
| Intervalo de 60 s | Logo depois de um envio: "Reenviar em 60 s" contando, sem o texto do teto. |
| Itens da volta 1 | Os que o `test/report.md` ainda deixa abertos continuam valendo. |

## Volta 3 (teste instável)

O QA de outra tarefa viu "offers to send a code when none is live, naming the masked address", de
`apps/app/__tests__/confirmEmailClient.test.tsx`, falhar uma vez no `pnpm test` da raiz com carga em torno de 16.
O `findByRole` do botão "Enviar código" esgotou o prazo padrão de 1 s. Isolado, passou.

Causa: todo teste do arquivo renderizava a tela com o cache vazio e esperava o `statusMock` resolver pela
consulta do cliente antes de achar qualquer coisa. A promessa já vem resolvida, então o tempo até o botão é só
React Query e renderização, e com a CPU disputada isso passou de 1 s. Em produção a tela não passa por esse
caminho: a `page.tsx` busca o status no servidor e hidrata o cache, e o `QueryProvider` da app usa `staleTime`
maior que zero, então o corpo sai no primeiro render, sem consulta no cliente.

Correção, só no teste:

- `prefetchStatus(status)` grava o status no cache do `QueryClient` do teste, como a hidratação faz, e deixa o
  mesmo valor no `statusMock` para as leituras seguintes. O cliente de teste usa
  `staleTime: Number.POSITIVE_INFINITY`, para a montagem não refazer a consulta.
- As 12 buscas que aconteciam logo depois do render passaram de `findBy*` para `getBy*`. Agora o elemento tem de
  estar lá no primeiro render, sem espera. É uma exigência mais forte que a anterior, não mais fraca.
- O teste do código bloqueado passou a ter o status pendente no cache e o `statusMock` com o status sem código,
  que é o que a invalidação lê depois do 429.
- No teste da falha do provedor, `expect(statusMock).toHaveBeenCalledTimes(1)` virou
  `expect(statusMock).not.toHaveBeenCalled()`: continua provando que a falha não invalida o status, agora sem a
  leitura inicial no meio.
- "offers to try again when the status cannot be read" continua com o cache vazio, porque é ele que prova o
  caminho da consulta no cliente (erro, tentar de novo, corpo).
- Nenhum prazo foi aumentado. Os seis `findBy*` que sobraram esperam algo de fato assíncrono: o retorno de uma
  mutação ou a nova consulta depois de "Tentar de novo".
- Quatro funções de teste (duas delas em `it.each`) ficaram sem `await` e perderam o `async`, porque o Biome (`useAwait`) recusa.

Medido:

- 10 rodadas seguidas do arquivo: 10 de 10 verdes, 16 testes cada.
- Duas rodadas com 8 cópias do arquivo em paralelo (carga entre 6 e 9 na amostra do `uptime`), mais uma depois
  do ajuste do `async`: 24 de 24 verdes.
- Os 4 testes da volta 2 continuam falhando numa cópia sem os dois ajustes de layout e texto (4 falham, 12
  passam). O arquivo corrigido foi restaurado e conferido com `cmp`.
- A falha original não foi reproduzida aqui com a versão antiga do teste: o arquivo não é versionado e não guardei
  a versão anterior. A medida acima mostra a versão nova estável sob carga parecida, não a antiga instável.
- `pnpm check`: 1224 arquivos sem erro. `pnpm --filter app typecheck` sem erro.

## Plano de commits

Antes do primeiro commit, `git diff --cached --stat` tem de sair vazio; depois de cada um,
`git show --stat --oneline HEAD` conferido contra a lista. A ordem segue o pedido do `/cycle`. Os commits de
`sdk` a `web` não compilam sozinhos até `email` e `internationalization` entrarem (a API importa
`@repo/email/enabled` e o template, que lê o dicionário), como já acontece com o i18n por último neste repo.

1. `feat(sdk): add the email verification code contract`
   - `packages/sdk/src/actions/auth/action.ts`
2. `feat(api): store email verification code challenges`
   - `apps/api/(shared)/lib/email-verification-code.ts`
   - `apps/api/(shared)/mappers/email-verification-code.mapper.ts`
   - `apps/api/(shared)/repositories/email-verification-code.repository.ts`
   - `apps/api/__tests__/emailVerificationCode.test.ts`
   - `apps/api/__tests__/emailVerificationCodeMapper.test.ts`
   - `apps/api/__tests__/emailVerificationCode.emulator.test.ts`
3. `feat(api): add routes to send and confirm the email verification code`
   - `apps/api/(shared)/lib/email-verification-code-delivery.ts`
   - `apps/api/(shared)/lib/email-verification-code-actor.ts`
   - `apps/api/(shared)/validation/auth.schema.ts`
   - `apps/api/app/(routes)/auth/email-verification/code/route.ts`
   - `apps/api/app/(routes)/auth/email-verification/code/confirm/route.ts`
   - `apps/api/__tests__/authEmailVerificationCodeRoute.test.ts`
4. `feat(api): send the first verification code on sign-up`
   - `apps/api/app/(routes)/auth/sign-up/route.ts`
   - `apps/api/__tests__/authSignUpVerificationCode.test.ts`
   - `apps/api/__tests__/signUpProfile.test.ts`
5. `feat(api): refuse unconfirmed accounts in the common panel guard`
   - `apps/api/app/(guards)/common-panel.ts`
   - `apps/api/(shared)/mappers/user.mapper.ts`
   - `apps/api/__tests__/commonPanelEmailVerification.test.ts`
   - `apps/api/__tests__/userProfileSerialization.test.ts`
   - `apps/api/__tests__/authMeRoute.test.ts`
   - `apps/api/__tests__/authSignInRoute.test.ts`
   - `apps/api/__tests__/authSignInGoogleRoute.test.ts`
   - `apps/api/__tests__/mergedUserPayload.test.ts`
6. `feat(api): count the verification code routes in the strict rate limit`
   - `apps/api/proxy.ts`
   - `apps/api/__tests__/corsOrigin.test.ts`
7. `feat(api): erase the verification code challenge with the account`
   - `apps/api/(shared)/lib/account-erasure.ts`
   - `apps/api/__tests__/accountErasure.test.ts`
8. `feat(design-system): add HookFormInputOTP`
   - `packages/design-system/components/form/hookform/hookformInputOtp.tsx`
   - `packages/design-system/components/form/hookform/index.ts`
   - `packages/design-system/__tests__/hookformInputOtp.test.tsx`
   - `packages/design-system/__tests__/hookformAria.test.tsx`
9. `refactor(email): read whether email is enabled without the server-only sender`
   - `packages/email/enabled.ts`
   - `packages/email/index.ts`
10. `feat(email): add the verification code template`
    - `packages/email/templates/verification-code.tsx`
    - `packages/email/templates/previews/verification-code.en.tsx`
    - `packages/email/templates/previews/verification-code.es.tsx`
    - `packages/email/preview-data.ts`
    - `packages/email/__tests__/emailCopy.test.ts`
    - `packages/email/__tests__/previews.test.tsx`
    - `packages/email/__tests__/templates.test.tsx`
11. `feat(app): add the email confirmation screen` (a volta 2 só mexeu em arquivos já listados aqui)
    - `apps/app/app/[locale]/(authenticated)/confirm-email/` (os 5 arquivos)
    - `apps/app/shared/lib/emailVerification.ts`
    - `apps/app/shared/lib/queryKeys.ts`
    - `apps/app/__tests__/confirmEmailClient.test.tsx`
    - `apps/app/__tests__/confirmEmailCodeSchema.test.ts`
    - `apps/app/__tests__/emailVerificationPaths.test.ts`
12. `feat(app): send unconfirmed accounts to the confirmation screen`
    - `apps/app/lib/server/emailVerification.ts`
    - `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx`
    - `apps/app/app/[locale]/(authenticated)/onboarding/page.tsx`
    - `apps/app/app/[locale]/(unauthenticated)/invite/page.tsx`
    - `apps/app/__tests__/emailVerificationRedirect.test.ts`
    - `apps/app/__tests__/panelLayoutEmailGate.test.ts`
13. `feat(app): drop the verification link from sign-up and the pending notice`
    - `apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx`
    - `apps/app/shared/components/ui/EmailNotVerifiedNotice.tsx`
    - `apps/app/shared/hooks/useEmailVerification.ts`
    - `apps/app/__tests__/signUpFormApi.test.tsx`
    - `apps/app/__tests__/emailNotVerifiedNotice.test.tsx`
    - `apps/app/__tests__/useEmailVerification.test.tsx`
14. `feat(web): take new accounts to the confirmation screen after sign-up`
    - `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx`
    - `apps/web/__tests__/signUpVerificationCode.test.tsx`
    - `apps/web/__tests__/signUpFormApi.test.tsx`
15. `feat(internationalization): add copy for the email verification code`
    - `packages/internationalization/translations/apps/app/pages/emailVerification/index.ts` (inclui
      `code.resendInMinutes`, da volta 2)
    - `packages/internationalization/translations/packages/email/index.ts`
    - `packages/internationalization/translations/packages/shared/utils.ts`, só os hunks desta tarefa. Se o
      commit de `METHOD_NOT_ALLOWED` (`small-runtime-fixes`) ainda não entrou, o arquivo tem 6 hunks
      alternados, e os desta tarefa são o 2º, o 4º e o 6º: `printf 'n\ny\nn\ny\nn\ny\n' | git add -p <arquivo>`.
      Se já entrou, `git add` no arquivo inteiro.
16. `docs: document the sign-up verification code`
    - `docs/PRE-PRODUCTION.md`: hunks 1, 3 e 4 (o 2º, em torno da linha 658, é de `docs-truth-sweep`):
      `printf 'y\nn\ny\ny\n' | git add -p docs/PRE-PRODUCTION.md`.
    - `docs/SECURITY.md`: o que sobrar depois do commit de `docs-truth-sweep`. Para isso, o commit
      `docs: describe email link sign-in and the own-account guard` daquela tarefa precisa entrar antes, com
      `git add -p docs/SECURITY.md` assim: hunk 1 → `s`; sub-hunks das linhas 7 e 12 → `y`; sub-hunk das linhas
      18-21 → `e`, deixando nas linhas `+` os números antigos (`**56**` e `**dezoito**`) e só a data e o `grep`
      novos; sub-hunk da tabela `/auth/*` → `n`; hunk 2 (cinco guards, `requireOwnAccountApi`) → `y`; hunk 3
      (lista estrita e parágrafo do código) → `n`. Depois, aqui, `git add docs/SECURITY.md` leva o restante:
      `56`→`58`, `dezoito`→`vinte`, a linha da tabela, a lista estrita e o parágrafo do código. Se a edição
      manual não for feita, a contagem entra inteira no commit de `docs-truth-sweep` e a mensagem dele tem de
      dizer que os números já incluem as duas rotas do código.
17. `docs(specs): close signup-email-verification`, que fica para o `/spec --close` depois do `/test`.
18. `docs(features): signup-email-verification`
    - `docs/features/signup-email-verification/STATE.md`
    - `docs/features/signup-email-verification/analyze/plan.md`
    - `docs/features/signup-email-verification/develop/handoff.md`
    - `docs/features/signup-email-verification/review/review.md`
    - `docs/features/signup-email-verification/test/criterios-aceite.md`
    - `docs/features/signup-email-verification/test/report.md`
    - `test/e2e/` fica fora: o `.gitignore` descarta (`docs/features/**/test/e2e/`)

Fora deste plano, de outras tarefas: `apps/api/(shared)/lib/user-merge.ts`,
`apps/api/__tests__/userMergeArchivedProfile.test.ts`, `apps/web/__tests__/signUpAnalytics.test.tsx` e
`packages/auth/provider.tsx` (`auth-session-hygiene`).

Título de PR sugerido: `feat: confirm the sign-up email with a code`.

Commits realizados: _(preenchido pelo orquestrador)_

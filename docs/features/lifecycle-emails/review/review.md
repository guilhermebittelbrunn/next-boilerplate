# Revisão — lifecycle-emails

Rodada autônoma do `/cycle`. A revisão foi por leitura de código mais os gates estáticos. Nenhum app subiu e
nenhuma suíte de teste rodou. O working tree também tem `prelaunch-waitlist`, `plan-usage-limits`,
`conversion-funnel-metrics`, os dois `kickoff-*` e `specs/*`, e nada disso foi revisado aqui.

## Branch

- Atual: `guilhermebittelbrunn/spec-passive-income-systems`, reaproveitada. Por ordem do orquestrador, não
  criei nem troquei de branch.
- Regex de validação do nome: **inválida**. O prefixo `guilhermebittelbrunn/` não é projeto e falta o `type`.
- Não renomeei, também por ordem do orquestrador. Ver "Decisões em aberto".

## Achados

| Sev. | Arquivo:linha | Problema | Ação |
|---|---|---|---|
| 🟡 | `apps/api/(shared)/lib/lifecycle-email-delivery.ts:175,203` | O teto de 50 contava só envios com sucesso. Com a Resend fora do ar ou com a cota estourada, o job percorria todos os candidatos da janela de 7 dias. Cada candidato custava uma transação, um documento de token órfão e uma escrita de devolução, até o `maxDuration = 60` cortar a execução. | Corrigido: o teto passou a contar tentativas (`sent + failed`). |
| 🟢 | `apps/api/(shared)/lib/lifecycle-emails.ts:82` | `isCronAuthorized` comparava os buffers crus e retornava antes quando os tamanhos diferiam. Não lançava exceção (o `timingSafeEqual` estava protegido pela checagem de tamanho), mas o tempo de resposta revelava o tamanho do segredo. | Corrigido: os dois lados passam por SHA-256 antes do `timingSafeEqual`, então os tamanhos sempre batem. |
| 🟢 | `apps/web/app/[locale]/email-preferences/unsubscribe/unsubscribe-emails-client.tsx` | Em erro diferente de 404, a mensagem aparece duas vezes, no toast (`errorAlert`) e no `<p role="alert">`. Um leitor de tela pode anunciar as duas. A página `waitlist/leave` faz o mesmo. | Mantido, porque segue o padrão já entregue. |
| 🟢 | `packages/internationalization/translations/apps/app/pages/common/account.ts` | O rótulo "Re-engagement emails" (en) é jargão de marketing num switch que o usuário final vê. | Mantido. Fica a sugestão de trocar por "Reminder emails" na rodada de copy. |
| 🟢 | `apps/app/.../account/(components)/AccountPreferencesForm.tsx` | Com o switch escondido (job desligado), o PUT continua mandando `reengagementEmails` com o valor carregado. Se a pessoa se descadastrou pelo link com a aba aberta, salvar o tema religa a opção. | Mantido: a janela é estreita e o efeito some na próxima carga. |

Nada bloqueante.

### OK, conferido no código

- **Segredo do cron**: a ordem é 503 sem segredo, 401 com cabeçalho errado e só então o 503 do job desligado,
  então quem não tem o segredo não descobre se o job está ligado (`cron/reengagement/route.ts`).
- **Descadastro público**: só `POST`, sem `GET` (um scanner de link de e-mail não desliga nada). O token é
  credencial de 256 bits, guardado só como hash SHA-256 no id do documento. O corpo passa por Zod `.strict()`
  com teto de 128 caracteres, e a rota está em `STRICT_RATE_LIMITED_PATHS` (`proxy.ts`), valendo para todo
  método. Com um token desse tamanho, a diferença entre 404 e 200 não abre enumeração. A coleção
  `emailUnsubscribeToken` cai na negação padrão de `firestore.rules:32-33`.
- **Token fora da URL**: `history.replaceState` remove o token da barra, o `Referrer-Policy` é `no-referrer`
  (`packages/security`) e a página sai do sitemap com `indexable: false`.
- **Envio único**: o boas-vindas e o retorno são marcados por transação antes do envio, e uma falha devolve a
  marca. `sendEmail` não lança exceção (devolve `{ sent: false }`), e o `.catch` do retorno cobre a exceção
  que `issue` do token pode lançar. O boas-vindas só sai com `welcome === "pending"`, marca que só
  `createDefaultUserProfile` grava. Perfil antigo e conta criada pelo admin ficam de fora.
- **`after()` no login**: `deliverWelcomeEmailOnce` engole qualquer erro e só registra `welcome-failed`. A
  resposta das três rotas de auth sai antes e não depende do envio. Na rota de login social, o `after` só é
  agendado com `welcome === "pending"`, então os logins seguintes não abrem transação.
- **Índice**: `where deletedAt ==` + faixa e `orderBy` em `lastAccessAt` + `orderBy(documentId)` ascendente é
  o formato que o índice `(deletedAt ASC, lastAccessAt ASC)` de `firestore.indexes.json:47-52` atende, porque o
  `__name__` implícito herda a direção do último campo. O cursor de `startAfter` usa `Date` (o mapper converte
  `lastAccessAt`) e o id, na mesma ordem dos `orderBy`.
- **LGPD**: a exclusão apaga os tokens antes do perfil, no passo `profile` (`account-erasure.ts`). O registro 14
  da ROPA descreve dados, finalidade, retenção e as duas hipóteses legais, com a escolha marcada `[FORK]`.
  `lifecycleEmails` entra no `GET /account` e na exportação de dados.
- **Preferências**: `mergePreferences` remonta o mapa inteiro antes do `update`, e `setReengagementEmails` usa
  caminho com ponto. Nenhum dos dois apaga o resto das preferências.

## Correções aplicadas

- `apps/api/(shared)/lib/lifecycle-email-delivery.ts`: helper `attempts(summary)` e o teto de 50 passa a
  contar `sent + failed` no laço de páginas e no laço por perfil.
- `apps/api/(shared)/lib/lifecycle-emails.ts`: `isCronAuthorized` compara os digests SHA-256 do valor recebido
  e do segredo. O comentário de `REENGAGEMENT_MAX_SENDS_PER_RUN` agora diz que falhas contam.

## Raio de impacto

- `AccountDTO.preferences` passou a `ResolvedUserPreferences`, e `AccountDTO.reengagementEmailsAvailable` é
  obrigatório. Quem consome é a `apps/app` (aba de preferências; o resto do painel só lê `theme`/`locale`). O
  typecheck da `app` passa.
- `UserDTO.lifecycleEmails` é opcional e aditivo.
- `apiClient.account.unsubscribeEmails` é novo e só a `web` consome.
- `apps/api/vercel.json` agora agenda um cron em todo fork que faz deploy da `api` na Vercel (ver "Decisões em
  aberto").
- A `lifecycle-emails` usa `env.NEXT_PUBLIC_WEB_URL`, que a `prelaunch-waitlist` acrescentou em
  `apps/api/env.ts`. As duas features dividem hunks em `paths.ts`, `sitemap.test.ts`, `ROPA.md` (o registro 14
  vem logo depois do 13, da waitlist) e `proxy.ts`. Por isso a waitlist precisa ser commitada antes.

## Verificar no `/test`

1. **Índice em Firestore de verdade.** A consulta de `listReengagementCandidates` só foi exercitada com mock.
   Repro: emulador com dois perfis, `deletedAt: null`, `lastAccessAt` entre 31 e 37 dias atrás e
   `emailVerified: true` no Auth. Rodar `curl -H "Authorization: Bearer $CRON_SECRET" localhost:3002/cron/reengagement`
   e conferir que não aparece erro `FAILED_PRECONDITION` de índice.
2. **Envio único do retorno.** Repetir o `curl` logo em seguida. O esperado é `sent: 0` e `skipped: 2`.
3. **Teto contando falhas** (correção desta revisão). Repro: `RESEND_TOKEN` inválido e mais de 50 candidatos
   semeados. O esperado é `failed: 50` e `sent: 0`, e `reengagementSentAt` de volta ao valor anterior nos 50.
4. **Segredo do cron.** Sem cabeçalho → `401 CRON_UNAUTHORIZED`. Com `Bearer` e um segredo de outro tamanho →
   401, sem 500. Sem `CRON_SECRET` → `503 CRON_NOT_CONFIGURED`.
5. **Boas-vindas uma vez.** Cadastro novo, confirmação por código, depois repetir o `POST` de confirmação. Deve
   aparecer um log `[email]` de `welcome` e nenhum segundo. Conta Google nova: primeiro login envia, segundo não.
   O login responde normalmente com a Resend desligada.
6. **Descadastro.** `/pt-br/email-preferences/unsubscribe?token=…`: o token some da barra antes de qualquer
   page view de analytics com consentimento dado, o clique desliga, e a aba de preferências da mesma conta mostra
   desligado. Sem token, e com token inventado (estado "link não vale mais"). Light, dark, 375 px, 3 idiomas.
7. **Aba de preferências.** Com o job ligado o switch aparece e persiste. Com a env vazia some. Sob personificação
   o `Footer` fica desabilitado.

## Lacunas de teste

Vereditos sobre a lista do handoff e o que esta revisão acrescentou:

- Corrida real de duas execuções do cron (só com transação falsa): **continua aberta**. O item 2 acima cobre a
  execução sequencial, não a concorrente.
- Envio real pela Resend e disparo pela Vercel: **fora de escopo** (infra, `PRE-PRODUCTION.md` §23).
- E-mails de cobrança da Stripe: **fora de escopo** (só no modo live).
- **Nova**: nenhum teste cobre o teto contando falhas. `lifecycleEmailDelivery.test.ts` só testa 50 envios com
  sucesso. Caso sugerido: 60 candidatos com `sendEmail` devolvendo `{ sent: false }` deve dar `failed: 50` e 50
  chamadas.
- **Nova**: `isCronAuthorized` com segredo de outro tamanho e com caractere multibyte. Os casos atuais só cobrem
  prefixo e valor errados.

## Decisões em aberto

1. **Nome da branch.** `guilhermebittelbrunn/spec-passive-income-systems` reprova no regex, e o working tree mistura
   seis features. Recomendação: commitar numa branch nova criada a partir da atual, `feat/lifecycle-emails` (o
   diff toca `api`, `app` e `web`, então sem projeto), ou numa branch única para a rodada, `feat/cycle-backlog-2026-12-03`,
   se as seis features forem juntas numa PR só, como nas rodadas anteriores (#88, #89).
2. **Cron com 503 diário em todo fork.** O `vercel.json` agenda a rota em todo deploy, e sem `CRON_SECRET` ela
   responde 503 todo dia. Recomendação: manter. A alternativa (200 sem fazer nada quando não configurado) esconde
   um job esquecido, e a Vercel não alerta por falha de cron no plano gratuito. O comportamento está documentado
   no `PRE-PRODUCTION.md` §23.
3. **Base legal.** A ausência da opção conta como inscrito (legítimo interesse). Recomendação: manter, com o
   `[FORK]` da ROPA, que já descreve como trocar para consentimento.
4. **Ordem dos commits entre features.** A `prelaunch-waitlist` precisa ir antes desta (`NEXT_PUBLIC_WEB_URL` em
   `env.ts` e os hunks compartilhados acima).

## Gates estáticos

| Gate | Comando | Resultado |
|---|---|---|
| Typecheck | `pnpm turbo run typecheck --filter=api --filter=app --filter=web --filter=@repo/email --filter=@repo/sdk` | 5/5 sem erro |
| Lint/format | `pnpm check` | 1454 arquivos, sem erro |
| Paridade i18n | `pnpm --filter @repo/internationalization test` | 74/74 |

`security-audit`, `web-design-guidelines` e `/code-review` foram aplicados por leitura, em modo de orientação
e focados no diff, sem carregar a skill. O resultado está nos achados e na seção "OK". O handoff lista o
`sloplint` com 0 FAIL nos dois `.tsx` novos e justifica as skills de design que pulou. Não há animação no diff.

## Rodada 2 (depois do `/test`)

O `/test` bloqueou a feature com dois achados medidos. Os dois foram corrigidos nesta rodada.

### ❌ Boas-vindas sempre em pt-br

`sendWelcome` lia o idioma de `preferences.locale`, mas nenhum caminho de cadastro grava esse campo, então
`resolvePreferences` sempre caía no padrão. O cadastro por e-mail recebia o `locale` no corpo e só o usava para o
código de verificação. O login social nem recebia `locale`.

A hipótese do QA era gravar `preferences.locale` na criação do perfil. Não segui, por causa do efeito colateral.
`applyAccountPreferences` (`apps/app/shared/lib/postLoginNavigation.ts`) lê `preferences.locale` depois de todo
login, grava o cookie `x-locale` e leva a pessoa para esse idioma. Gravar o campo no cadastro faria o idioma da tela
de cadastro virar escolha permanente da conta: quem se cadastrou em `/en` e depois trocou para pt-br pelo seletor
voltaria para `/en` em cada login. Hoje só o onboarding e a aba de preferências gravam esse campo, e só quando a
pessoa escolhe.

O que mudou:

- O idioma da tela de cadastro fica em `lifecycleEmails.locale`, ao lado do marcador `welcome`. Esse campo só
  existe para os e-mails, e nenhuma tela lê.
- `createDefaultUserProfile` aceita `locale` nas opções. `POST /auth/sign-up` repassa o `locale` do corpo, que já
  era validado.
- Login social: `socialSignInSchema` aceita `locale` opcional (enum dos três idiomas). `getMergedUserByUid` repassa
  para a criação do perfil, e `signInWithProviderViaApi` (`apps/app`) manda `getDictionary().locale`.
  `SocialSignInRequest` no SDK ganhou o campo opcional.
- `lifecycleEmailLocale(profile)` (`apps/api/(shared)/lib/lifecycle-emails.ts`) escolhe o idioma dos dois e-mails,
  na ordem `preferences.locale` → `lifecycleEmails.locale` → padrão. O e-mail de retorno usa a mesma regra, então
  quem nunca abriu o onboarding também recebe o lembrete no idioma do cadastro.
- Conta antiga, sem nenhum dos dois campos, continua em pt-br. Isso só alcança o e-mail de retorno, porque
  boas-vindas não sai para perfil antigo.

### Token de descadastro órfão a cada envio que falha

`sendReminder` emitia o token antes de enviar, e a falha só devolvia o claim. Cada tentativa que falhava deixava um
documento em `emailUnsubscribeToken` que nenhum e-mail carregava: o QA contou 53 documentos para 3 envios. Agora
`remind` emite o token, tenta o envio e, se falhar, apaga o token (`emailUnsubscribeTokenRepository.revoke`) antes
de devolver o claim. Se o `revoke` falhar, o job registra `unsubscribe-token-revoke-failed` e devolve o claim do
mesmo jeito. Se a falha for na emissão do token, não há nada a apagar e nenhum e-mail sai.

### Testes desta rodada

- `apps/api/__tests__/welcomeEmailLocale.test.ts` (novo): sobe as rotas reais de cadastro, as duas de confirmação
  e a de login social, com repositório e Auth em memória, e confere o `locale` que chega ao `sendEmail`. Cobre
  cadastro em `en` com confirmação por código, cadastro em `es` com confirmação por link, primeiro login Google em
  `en` (o segundo login, em `es`, não envia nada) e cadastro sem idioma (cai em `pt-br`).
- `lifecycleEmailDelivery.test.ts`: ordem de precedência do idioma no boas-vindas e no retorno, `revoke` chamado
  uma vez por envio falho (50 vezes no teste do teto), nenhum `revoke` quando o envio dá certo ou quando a emissão
  falha, e claim devolvido mesmo com o `revoke` falhando.
- `signUpProfile.test.ts`: o perfil nasce com `lifecycleEmails: { welcome: "pending", locale: "en" }` e sem
  `preferences`.
- `authSignInProviderRoute.test.ts`: o `locale` do corpo chega ao `getMergedUserByUid`, e `fr` dá 400.
- `apps/app/__tests__/socialSignInApi.test.ts`: o idioma da tela vai no corpo do login social.
- `docs/ROPA.md`, registro 14: o idioma da tela de cadastro entrou em "Dados pessoais".

### Gates da rodada 2

| Gate | Resultado |
|---|---|
| `pnpm check` | 1456 arquivos, sem erro |
| Typecheck `api`, `app`, `@repo/sdk` | 3/3 sem erro |
| `pnpm turbo run test --filter=api` | 181 arquivos, 2792 testes |
| Suíte da `app` (`vitest run`) | 205 arquivos, 1865 testes |

### Remedir no `/test`

1. Cadastro em `/en/sign-up`, confirmação por código: boas-vindas com `lang="en"` e botão para `/en`. Repetir em
   `/es` com confirmação por link.
2. `POST /auth/sign-up` com `locale: "es"` e confirmação: boas-vindas em es.
3. Primeiro login Google a partir de `/en/sign-in`: boas-vindas em en. No emulador, o perfil tem
   `lifecycleEmails.locale: "en"` e não tem `preferences`. No segundo login, a pessoa continua no idioma da URL,
   sem redirecionar.
4. Job de retorno com `RESEND_TOKEN` inválido e 3 candidatos: `failed: 3`, e nenhum documento novo em
   `emailUnsubscribeToken`.

## Plano de commits

Arquivos marcados com **(-p)** têm hunks de outras features. Os marcados com **(-p, e)** têm um hunk só,
misturado com a `prelaunch-waitlist`, e pedem edição manual do hunk ou que a waitlist seja commitada antes.

1. `feat(sdk): add lifecycle email preferences and unsubscribe contract`
   - `packages/sdk/src/types/user/user.ts`
   - `packages/sdk/src/actions/auth/action.ts`
   - `packages/sdk/src/types/account/account.ts`
   - `packages/sdk/src/actions/account/action.ts`
2. `feat(api): store lifecycle email state and sign-up language on user profiles`
   - `apps/api/(shared)/mappers/user.mapper.ts`
   - `apps/api/(shared)/lib/user-merge.ts`
   - `apps/api/(shared)/repositories/user.repository.ts` **(-p: fica fora o `countCreatedBetween`, da `conversion-funnel-metrics`)**
   - `apps/api/__tests__/userRepositoryLifecycleEmails.test.ts`
   - `apps/api/__tests__/signUpProfile.test.ts`
   - `apps/api/__tests__/usersRoute.test.ts`
3. `feat(api): add lifecycle email rules and delivery`
   - `apps/api/(shared)/lib/lifecycle-emails.ts`
   - `apps/api/(shared)/lib/lifecycle-email-delivery.ts`
   - `apps/api/(shared)/repositories/email-unsubscribe-token.repository.ts`
   - `apps/api/__tests__/lifecycleEmails.test.ts`
   - `apps/api/__tests__/lifecycleEmailDelivery.test.ts`
4. `feat(api): send the welcome email after confirmation and first social sign-in`
   - `apps/api/app/(routes)/auth/sign-up/route.ts`
   - `apps/api/(shared)/validation/auth.schema.ts`
   - `apps/api/app/(routes)/auth/email-verification/code/confirm/route.ts`
   - `apps/api/app/(routes)/auth/email-verification/confirm/route.ts`
   - `apps/api/app/(routes)/auth/sign-in/provider/route.ts`
   - `apps/api/__tests__/authEmailVerificationCodeRoute.test.ts`
   - `apps/api/__tests__/authEmailVerification.test.ts`
   - `apps/api/__tests__/authSignInProviderRoute.test.ts`
   - `apps/api/__tests__/welcomeEmailLocale.test.ts`
5. `feat(api): add daily re-engagement cron route`
   - `apps/api/app/(routes)/cron/reengagement/route.ts`
   - `apps/api/__tests__/cronReengagementRoute.test.ts`
   - `apps/api/vercel.json`
   - `apps/api/env.ts` **(-p: só `CRON_SECRET`, `REENGAGEMENT_EMAILS_ENABLED`, `REENGAGEMENT_INACTIVE_DAYS`)**
   - `apps/api/.env.example` **(-p: só o bloco "Re-engagement email")**
6. `feat(api): add public email unsubscribe route`
   - `apps/api/app/(routes)/email-preferences/unsubscribe/route.ts`
   - `apps/api/(shared)/validation/email-preferences.schema.ts`
   - `apps/api/__tests__/emailUnsubscribeRoute.test.ts`
   - `apps/api/proxy.ts` **(-p, e: uma linha no comentário e uma em `STRICT_RATE_LIMITED_PATHS`)**
7. `feat(api): expose the re-engagement preference on the account`
   - `apps/api/(shared)/lib/account-avatar.ts`
   - `apps/api/(shared)/validation/account.schema.ts`
   - `apps/api/app/(routes)/account/route.ts`
   - `apps/api/__tests__/accountAvatar.test.ts`
   - `apps/api/__tests__/accountRoute.test.ts`
8. `feat(api): purge unsubscribe tokens on account erasure`
   - `apps/api/(shared)/lib/account-erasure.ts`
   - `apps/api/__tests__/accountErasure.test.ts`
9. `feat(app): send the screen language on social sign-in`
   - `apps/app/shared/lib/socialSignInApi.ts`
   - `apps/app/__tests__/socialSignInApi.test.ts`
10. `feat(app): add re-engagement email switch to account preferences`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(validations)/accountFormSchema.ts`
   - `apps/app/__tests__/accountPreferencesForm.test.tsx`
   - `apps/app/__tests__/accountFormSchema.test.ts`
11. `feat(web): add email unsubscribe page`
    - `apps/web/app/[locale]/email-preferences/unsubscribe/page.tsx`
    - `apps/web/app/[locale]/email-preferences/unsubscribe/unsubscribe-emails-client.tsx`
    - `apps/web/__tests__/unsubscribeEmails.test.tsx`
    - `apps/web/app/[locale]/paths.ts` **(-p, e: só `emailUnsubscribe`)**
    - `apps/web/__tests__/sitemap.test.ts` **(-p, e: só a rota de descadastro)**
12. `feat(internationalization): add lifecycle email and unsubscribe copy`
    - `packages/internationalization/translations/apps/web/pages/emailPreferences/` (novo)
    - `packages/internationalization/translations/apps/app/pages/common/account.ts`
    - `packages/internationalization/translations/apps/web/pages/index.ts` **(-p)**
    - `packages/internationalization/translations/packages/email/index.ts` **(-p)**
    - `packages/internationalization/translations/packages/shared/utils.ts` **(-p: os quatro códigos depois de `WAITLIST_UNAVAILABLE`)**
13. `feat(email): add re-engagement email template`
    - `packages/email/templates/reengagement.tsx`
    - `packages/email/templates/previews/reengagement.en.tsx`
    - `packages/email/templates/previews/reengagement.es.tsx`
    - `packages/email/preview-data.ts` **(-p)**
    - `packages/email/__tests__/templates.test.tsx` **(-p)**
    - `packages/email/__tests__/previews.test.tsx` **(-p)**
14. `docs: document lifecycle emails setup, ROPA record and Stripe emails`
    - `docs/FORKING.md` **(-p)**
    - `docs/PRE-PRODUCTION.md` **(-p)**
    - `docs/ROPA.md` **(-p, e: registro 14 e a renumeração do `[FORK]` para 15, no mesmo hunk do registro 13)**
    - `docs/PAYMENTS.md` **(-p)**
15. `docs(features): lifecycle-emails`
    - `docs/features/lifecycle-emails/` (varrido: sem senha, token, chave nem e-mail real)

`specs/features/lifecycle-emails.md` fica fora: quem move a spec é o `/spec --close`.

Os commits 3 a 8 importam o template do commit 12 e a copy do commit 11, então os commits intermediários não
compilam sozinhos. A ordem segue a convenção do repo (i18n e e-mail depois dos apps).

PR sugerida: `feat: lifecycle emails with welcome, re-engagement and unsubscribe`.

### Commits realizados

<!-- preenchido pelo orquestrador -->

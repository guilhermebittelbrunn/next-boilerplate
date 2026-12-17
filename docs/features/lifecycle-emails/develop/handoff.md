# Handoff do `/develop` — lifecycle-emails

Plano: [`analyze/plan.md`](../analyze/plan.md). Rodada autônoma (`/cycle`). Nada foi commitado e nenhuma branch
foi criada.

## Blueprint → arquivos

| Item do plano | Arquivos |
|---|---|
| 10.1 Contrato | `packages/sdk/src/types/user/user.ts` (`reengagementEmails?`, `ResolvedUserPreferences`, `LifecycleEmailsState`, `UserDTO.lifecycleEmails`), `packages/sdk/src/types/account/account.ts` (`preferences: ResolvedUserPreferences`, `reengagementEmailsAvailable`, omissão no export, `UnsubscribeEmailsRequest`, `EmailsUnsubscribed`), `packages/sdk/src/actions/account/action.ts` (`unsubscribeEmails`) |
| 5.4 Template | `packages/email/templates/reengagement.tsx`, `templates/previews/reengagement.{en,es}.tsx`, `preview-data.ts` (`reengagementPreviewData`) |
| 10.2 Lib da API | `apps/api/(shared)/lib/lifecycle-emails.ts` (regras puras e config), `apps/api/(shared)/lib/lifecycle-email-delivery.ts` (boas-vindas e laço do job) |
| 4.4 Persistência | `apps/api/(shared)/repositories/user.repository.ts` (seis métodos novos), `apps/api/(shared)/repositories/email-unsubscribe-token.repository.ts` (novo), `apps/api/(shared)/mappers/user.mapper.ts` (`lifecycleEmails.reengagementSentAt` como instante), `apps/api/(shared)/lib/user-merge.ts` (marcador `"pending"`) |
| 10.3 Cron | `apps/api/app/(routes)/cron/reengagement/route.ts`, `apps/api/vercel.json` |
| 10.4 Descadastro | `apps/api/app/(routes)/email-preferences/unsubscribe/route.ts`, `apps/api/(shared)/validation/email-preferences.schema.ts`, `apps/api/proxy.ts` (rate limit estrito) |
| Boas-vindas nas rotas de auth | `auth/email-verification/code/confirm/route.ts`, `auth/email-verification/confirm/route.ts`, `auth/sign-in/provider/route.ts` (todas com `after()`) |
| Conta | `apps/api/(shared)/lib/account-avatar.ts` (`resolvePreferences` devolve `reengagementEmails`), `apps/api/(shared)/validation/account.schema.ts`, `apps/api/app/(routes)/account/route.ts` (`reengagementEmailsAvailable`), `apps/api/(shared)/lib/account-erasure.ts` |
| Env | `apps/api/env.ts`, `apps/api/.env.example` |
| 5.1 Aba de preferências | `apps/app/.../account/(components)/AccountPreferencesForm.tsx`, `apps/app/.../account/(validations)/accountFormSchema.ts` |
| 5.2 Página de descadastro | `apps/web/app/[locale]/email-preferences/unsubscribe/page.tsx`, `unsubscribe-emails-client.tsx`, `apps/web/app/[locale]/paths.ts` |
| 10.6 i18n | `translations/packages/email/index.ts` (`reengagement`), `translations/apps/web/pages/emailPreferences/index.ts` (novo) e `translations/apps/web/pages/index.ts`, `translations/apps/app/pages/common/account.ts` (`preferences`), `translations/packages/shared/utils.ts` (`apiErrors`) |
| 10.8 Docs | `docs/FORKING.md`, `docs/PRE-PRODUCTION.md`, `docs/ROPA.md`, `docs/PAYMENTS.md` |

## Contrato e quem consome

- `AccountDTO.preferences` passou a `ResolvedUserPreferences` (sempre com `reengagementEmails`). Consumidores:
  `AccountPreferencesForm` (lê o campo novo) e o resto do painel, que só lê `theme`/`locale`.
- `AccountDTO.reengagementEmailsAvailable` (obrigatório). Consumido só pelo `AccountPreferencesForm`.
- `UserDTO.lifecycleEmails` (opcional). Aparece no `GET /account` e na exportação de dados, como o plano previu.
- `apiClient.account.unsubscribeEmails` (novo), consumido pela página da `web`. `packages/sdk/src/client/index.ts`
  não foi tocado.

## Códigos de erro novos

`CRON_NOT_CONFIGURED` (503), `CRON_UNAUTHORIZED` (401), `REENGAGEMENT_UNAVAILABLE` (503) e
`EMAIL_UNSUBSCRIBE_LINK_INVALID` (404). Os quatro estão em `apiErrors` nos três idiomas; o teste de paridade passa
(`pnpm --filter @repo/internationalization test` → 74/74).

## Desvios do plano

1. **Lib dividida em dois arquivos.** `lifecycle-emails.ts` ficou com as regras puras e a leitura de env;
   `lifecycle-email-delivery.ts` ficou com o que chama Auth, repositório e Resend. Segue o par
   `email-verification-code.ts` / `-delivery.ts`. Com um arquivo só, o repositório importaria a lib, a lib
   importaria o repositório, e todo teste que carrega `user.repository` passaria a carregar `@/env` (que puxa
   `server-only`): 10 arquivos de teste quebraram na primeira tentativa.
2. **`claimReengagementEmail(id, now, isDue)`** recebe a regra como parâmetro, como `advanceOnboarding(id, decide)`,
   pelo mesmo motivo do item 1. Devolve `{ previous }` ou `false`.
3. **Purga dos tokens dentro do passo `profile` da exclusão**, não num passo `unsubscribeTokens` novo. O relatório
   de passos (`ErasureStepName`) é verificado por `accountErasure.test.ts`, `accountDeletionRoute.test.ts` e
   `organizationOwnerExitArchivedMember.test.ts`; um passo novo mudaria o contrato do log e três suítes para
   ganho nenhum. Mesma forma do passo `authAccount`, que já agrupa várias purgas. A frase sobre a exclusão em
   `PRE-PRODUCTION.md` ("Declaração — até onde a exclusão de conta alcança") foi ajustada.
4. **Descrição da seção de preferências mantida.** O título virou "Preferências"/"Preferences"/"Preferencias",
   mas a descrição continua falando só de tema e idioma, porque o switch some quando o job está desligado e a
   frase com "e-mails" mentiria nesse caso. O switch tem a própria dica, visível.
5. **Página de descadastro trata o 404 como estado da tela** ("Este link não vale mais", sem botão), em vez de
   alerta com o texto do `apiErrors`. O plano já previa o texto `expired`; ele só ficou como estado, não toast.
   Outros erros seguem `handleClientError` com `role="alert"` e o botão de novo.
6. **Copy em inglês sem apóstrofo** em `unsubscribeNote` e `footerNote` ("Rather not get…", "have not signed
   in"): o render do React Email escapa `'` como `&#x27;` e o teste de template não achava a frase.
7. **Nome dos testes.** `welcomeEmail.test.ts` e a parte do laço de `cronReengagementRoute.test.ts` viraram um
   arquivo só, `lifecycleEmailDelivery.test.ts`; a rota ficou em `cronReengagementRoute.test.ts` com o job
   mockado. Somei `userRepositoryLifecycleEmails.test.ts` para as transações.
8. **Sem a frase "Vercel Cron é legado"** no `PRE-PRODUCTION.md`: não achei fonte para ela. Ficou só que a rota
   aceita qualquer agendador que mande o cabeçalho.

## Atalhos deliberados

- `REENGAGEMENT_MAX_SENDS_PER_RUN = 50` é constante, não env. Limite: a cota gratuita da Resend. Atualizar quando
  um fork pagar a Resend ou pedir o ajuste duas vezes.
- A CTA do e-mail de retorno aponta para `NEXT_PUBLIC_APP_URL/<idioma>` também no modo `simple`. Limite: nesse
  modo o painel é só do admin. Atualizar quando algum fork `simple` ligar o job (anotado no `FORKING.md`).
- Sem `List-Unsubscribe` de um clique. Limite: Gmail e Yahoo exigem de remetente de alto volume. Atualizar quando
  o volume diário passar de alguns milhares (anotado no `PRE-PRODUCTION.md` §23).

## Arquivos que outra feature também tocou (meus hunks)

- `apps/api/env.ts`: três chaves em `server` depois de `ENTITY_FREE_LIMIT` e três linhas em `runtimeEnv`.
- `apps/api/.env.example`: bloco "Re-engagement email" logo depois do bloco da waitlist.
- `apps/api/proxy.ts`: `"/email-preferences/unsubscribe"` depois de `"/waitlist/leave"` e uma frase no comentário.
- `apps/api/(shared)/repositories/user.repository.ts`: import de `FieldPath` e os seis métodos antes de
  `purgeProfile`.
- `apps/api/(shared)/lib/account-erasure.ts`: import do repositório de token e o passo `profile`.
- `packages/sdk/src/types/account/account.ts` e `packages/sdk/src/actions/account/action.ts`: só os tipos e o
  método novos.
- `packages/internationalization/translations/packages/shared/utils.ts`: quatro códigos logo depois de
  `WAITLIST_UNAVAILABLE` nos três idiomas.
- `packages/internationalization/translations/packages/email/index.ts`: bloco `reengagement` depois de
  `waitlistConfirmation`.
- `packages/internationalization/translations/apps/web/pages/index.ts`: `emailPreferences` depois de `waitlist`.
- `apps/web/__tests__/sitemap.test.ts`: a página nova na lista de não indexáveis.
- `docs/FORKING.md`: parágrafo no fim da §7.1, passo 6 na §7.2, três linhas na tabela de e-mail da §8 e a
  subseção "Ligar o e-mail de retorno a inativos" antes de "Avisar o usuário".
- `docs/PRE-PRODUCTION.md`: item na §12, §23 nova depois da §22 (waitlist) e uma frase na declaração da exclusão.
- `docs/ROPA.md`: registro 14 novo; o `[FORK]` passou de 14 para 15 (a waitlist ficou no 13).
- `docs/PAYMENTS.md`: um item em "Checkout, portal e erros".

## Tela e componente novos (`hallmark`)

Escolhas: a página de descadastro repete o cartão de `waitlist/leave` (`pageContainer`, `max-w-lg`,
`bg-card shadow-card`, título `text-2xl`). Um acento só, o `Button` padrão (não `destructive`: desligar um
e-mail não destrói nada). Sem animação. O switch entra no formulário existente, dentro do mesmo `FormContainer`.

`sloplint` (sem `--render`):

- `unsubscribe-emails-client.tsx` + `page.tsx` (`--scope app`): primeira passada 1 FAIL (26a, sem
  `:focus-visible`), corrigido com `focus-visible:ring-[3px] focus-visible:ring-ring/40` no título que recebe
  foco. Saída final: 0 FAIL, 2 REFLEX (26b, sem `:active` e `:disabled` no arquivo). Dispensados: o único
  controle é o `Button` do design system, que já traz `pressable` e estado desabilitado.
- `AccountPreferencesForm.tsx` (`--scope component`): limpo, 0/0/0.

## Skills de design

- `hallmark` (lint estático): rodou, resultado acima.
- `anti-ui-slop`, `emil-design-eng`, `break-ui`, `web-design-guidelines`, `thinkui-anti-slop`, `mobile-native`:
  não carregadas como skill nesta rodada. Apliquei por leitura os pontos que cabem: estado vazio (sem token),
  carregando (`loading` no botão + trava por `ref`), erro (`role="alert"`) e sucesso com foco no título; botão
  `w-full` no mobile; dica do switch visível. O gate de 6 perguntas fica para o `/test`, que renderiza.
- `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`: puladas, a página copia um layout já entregue.
- Movimento (`find-animation-opportunities`, `animate`, `review-animations` e as demais): puladas, não há
  animação no diff.
- `ask-sonner`: pulada, nenhum toast novo além do `errorAlert` que o padrão da waitlist já usa.
- `pick-ui-library`: pulada, nenhuma lib nova.

## Validação

| Gate | Comando | Resultado |
|---|---|---|
| Typecheck | `pnpm turbo run typecheck --filter=api --filter=app --filter=web` | 3/3 sem erro |
| Lint/format | `pnpm check` | 1454 arquivos, sem erro |
| Testes api | `pnpm turbo run test --filter=api` | 180 arquivos, 2773 testes passando |
| Testes app | idem `--filter=app` | 205 arquivos, 1863 passando |
| Testes web | idem `--filter=web` | 50 arquivos, 457 passando |
| Testes email | idem `--filter=@repo/email` | 260 passando |
| Paridade i18n | idem `--filter=@repo/internationalization` | 74 passando |

Testes novos: `lifecycleEmails.test.ts` (config, janela, regra de período, segredo, disponibilidade),
`lifecycleEmailDelivery.test.ts` (boas-vindas uma vez, admin e perfil sem marcador de fora, falha libera o claim;
laço do job com teto de 50, paginação, não confirmado/desabilitado/admin/preferência desligada de fora, falha
conta `failed` e devolve o claim), `cronReengagementRoute.test.ts` (503/401/503/503 na ordem do plano e o caminho
feliz), `emailUnsubscribeRoute.test.ts`, `userRepositoryLifecycleEmails.test.ts` (transações com Firestore falso),
`apps/web/__tests__/unsubscribeEmails.test.tsx`. Casos somados em `authEmailVerificationCodeRoute`,
`authEmailVerification`, `authSignInProviderRoute`, `accountRoute`, `accountErasure`, `usersRoute`,
`accountPreferencesForm`, `accountFormSchema`, `packages/email` (`templates`, `previews`). Fixtures ajustadas
para o `reengagementEmails: true` que `resolvePreferences` passa a devolver (`accountAvatar`, `accountRoute`,
`signUpProfile`).

Sem teste de emulador: a corrida do claim foi testada com transação falsa, como `advanceOnboarding`. Nenhum
processo foi subido, a 8080 não foi tocada, e não houve smoke em browser.

## A verificar no `/test`

- Boas-vindas sai de verdade depois de confirmar por código no emulador (log `[email]` ou painel da Resend de
  teste) e não sai de novo num segundo envio. Repro: cadastro novo, confirmar, repetir o POST do código.
- Conta Google nova recebe um boas-vindas no primeiro login e não no segundo.
- Cron por `curl` contra a API local: sem header → 401; com `CRON_SECRET` → contadores; sem `CRON_SECRET` → 503;
  segunda chamada → `sent: 0`. Precisa de perfil semeado com `lastAccessAt` entre 31 e 37 dias atrás,
  `emailVerified: true`.
- A consulta `listReengagementCandidates` (igualdade em `deletedAt`, faixa e `orderBy` em `lastAccessAt`,
  `orderBy` no id do documento, `startAfter` com dois valores) é servida pelo índice
  `(deletedAt, lastAccessAt)` existente. Só medi com mock; o emulador ou o Firestore real dirão se pede índice.
- Página `/pt-br/email-preferences/unsubscribe?token=…`: token some da barra, clique desliga, aba de preferências
  da mesma conta mostra desligado. Sem token e token inventado. Light, dark, 375 px, 3 idiomas. Token de dev:
  documento `emailUnsubscribeToken/<sha256 do token em hex>` com `userId` gravado à mão no emulador.
- Aba de preferências com `REENGAGEMENT_EMAILS_ENABLED=true`, Resend e as duas URLs: switch aparece, desligar e
  salvar persiste; com a env vazia o switch some. Sob personificação o `Footer` fica desabilitado.
- O e-mail de retorno renderizado no preview (`pnpm --filter email dev`, porta 3003) nos três idiomas.

## Lacunas de teste conhecidas

- Corrida real de duas execuções do cron (só transação falsa).
- Envio real pela Resend e disparo pela Vercel (exigem infra; vão como 🔒).
- E-mails de cobrança da Stripe (só modo live).

## Decisões em aberto

Nenhuma nova além das dez do plano. As que pesam mais para o usuário continuam lá: a base legal (ausência conta
como inscrito) e o cron no `vercel.json` de todo fork, que dá 503 diário até alguém definir `CRON_SECRET`.

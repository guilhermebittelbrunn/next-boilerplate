# Handoff do `/develop`: verificação em duas etapas (TOTP) com códigos de recuperação

Plano: [`analyze/plan.md`](../analyze/plan.md). Rodada autônoma do `/cycle`, sem perguntas ao usuário. As oito
perguntas em aberto foram seguidas com a opção adotada no plano. Nada foi commitado nem adicionado ao índice,
e nenhuma branch foi criada. O índice já tinha `git mv`/`git rm` de outra feature e continua como estava.

## Blueprint → arquivos

| Item do plano | Arquivos |
|---|---|
| Contrato do SDK (§3, §10.1) | `packages/sdk/src/types/account/account.ts` (`AccountSecondFactorStatusDTO`, `AccountSecondFactorSetupDTO`, `AccountSecondFactorCodeRequest`, `AccountRecoveryCodesDTO`, `AccountSecondFactorDisabled`), `packages/sdk/src/actions/account/action.ts` (5 ações), `packages/sdk/src/actions/auth/action.ts` (`AuthSecondFactorVerifyRequest`, `verifySecondFactor`), `packages/sdk/src/types/audit/audit.ts` (4 `AuditAction`) |
| Standing novo (§3, §5.1) | `packages/sdk/src/client/sessionAuthority.ts` (`isSecondFactorRequiredError`), `packages/auth/types.ts` (`SessionStanding`, `SECOND_FACTOR_REQUIRED_CODE`), `packages/auth/session-routes.ts` (`refuseRevokedSession` virou `refuseUnusableSession`) |
| Provider (§5.1) | `packages/auth/provider.tsx` (`secondFactorPath`, `establishSession` com resultado tipado, `completeSignIn`, `completeSecondFactor`), `packages/design-system/index.tsx` (repassa a prop) |
| Peças puras (§4.1) | `apps/api/(shared)/lib/totp.ts`, `.../lib/second-factor-key.ts`, `.../lib/recovery-codes.ts`, `.../lib/second-factor.ts` |
| Dados (§2) | `apps/api/(shared)/mappers/user-second-factor.mapper.ts`, `.../repositories/user-second-factor.repository.ts`, `.../mappers/session.mapper.ts` (3 campos, motivo `second-factor`), `.../repositories/session.repository.ts` (`secondFactorRequired` no `createSeen`, `findInTransaction`, `markSecondFactorVerified(In)`, `recordSecondFactorFailureIn`) |
| Sessão pendente (§4.2) | `apps/api/(shared)/lib/session-tracker.ts` (`accountOwesSecondFactor`), `.../lib/resolve-api-actor.ts` |
| Rotas (§4.3) | `apps/api/app/(routes)/auth/session/route.ts`, `.../auth/second-factor/verify/route.ts`, `.../account/second-factor/route.ts`, `.../setup/route.ts`, `.../enable/route.ts`, `.../disable/route.ts`, `.../recovery-codes/route.ts`, `apps/api/(shared)/lib/second-factor-account.ts` (respostas e auditoria comuns) |
| Validação (§4.4) | `apps/api/(shared)/validation/second-factor.schema.ts` |
| Auditoria (§4.6) | `apps/api/(shared)/lib/audit-level.ts` (as 4 como `sensitive`) |
| Exclusão de conta (§2.5) | `apps/api/(shared)/lib/account-erasure.ts` (purga no passo `authAccount`). `account-export.ts` monta a exportação por lista explícita de coleções, então não mudou |
| Rate limit (§6.2) | `apps/api/proxy.ts` (verify, enable, disable e recovery-codes na lista estrita) |
| Env (§10.9) | `apps/api/env.ts`, `apps/api/.env.example` |
| Entradas da app (§5.2) | `apps/app/shared/providers/AppDesignProvider.tsx`, `apps/app/shared/lib/secondFactorNavigation.ts`, `apps/app/shared/lib/socialSignInApi.ts` (`SecondFactorRequiredError`), `apps/app/shared/hooks/useSignedInRedirect.ts`, `sign-in/components/SignInForm.tsx`, `sign-up/components/SignUpFormClient.tsx` |
| Tela de desafio (§5.2) | `apps/app/app/[locale]/(unauthenticated)/sign-in/second-factor/page.tsx`, `.../components/SecondFactorChallenge.tsx`, `.../validations/secondFactorSchema.ts` |
| Painel na aba Segurança (§5.2) | `account/(components)/AccountSecondFactorPanel.tsx`, `AccountSecondFactorSetupDialog.tsx`, `AccountSecondFactorCodeDialog.tsx`, `AccountRecoveryCodes.tsx`, `AccountSecurityForm.tsx`; `account/(hooks)/useFindAccountSecondFactor.tsx`, `useAccountSecondFactorMutations.tsx`; `account/(validations)/secondFactorCodeSchema.ts`; `apps/app/shared/lib/queryKeys.ts` (`account.secondFactor`), `apps/app/shared/lib/downloadTextFile.ts` |
| i18n (§5.4, §10.6) | `translations/apps/app/pages/signIn/index.ts` (`secondFactor.*`), `translations/apps/app/pages/common/account.ts` (`security.secondFactor.*`), `translations/packages/auth/index.ts` (`session.secondFactorElsewhere`), `translations/packages/shared/utils.ts` (7 `apiErrors`), `translations/apps/app/pages/admin/auditTrail.ts` (4 rótulos) |
| Docs (§10.7), só acréscimos | `docs/PRE-PRODUCTION.md` (item 21), `docs/SETUP.md`, `docs/SECURITY.md`, `docs/AUTH-SSO.md` (seção "Sessão pendente do segundo fator"), `docs/FORKING.md` (§4, passo 3) |

`apps/web` não mudou: sem `secondFactorPath`, o provider desfaz o login e mostra `secondFactorElsewhere`.

## Contrato e raio de impacto

- `SessionStanding` ganhou `"second-factor-required"`. O único `switch` sobre ele era `refuseRevokedSession`,
  ajustado. `sessionAuthority` passou a importar um valor (não só tipo) de `@repo/auth/types`.
- `ApiCredential` ganhou o status `second-factor-required`. Consumidores: `auth/session/route.ts` (ajustado),
  `auth/second-factor/verify/route.ts` (novo) e `resolveApiActor`, que continua devolvendo `null` para tudo
  que não é `active`.
- `SessionRecord` ganhou três campos obrigatórios. Os helpers de três testes que montam o registro à mão foram
  completados.
- `AuthContextType` ganhou `completeSecondFactor`. `AuthProviderProps` ganhou `secondFactorPath?: (locale) => string`.

## Códigos de erro novos

`AUTH_SECOND_FACTOR_REQUIRED` (401), `AUTH_SECOND_FACTOR_INVALID_CODE` (400),
`AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS` (401), `AUTH_SECOND_FACTOR_UNAVAILABLE` (404),
`ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED` (409), `ACCOUNT_SECOND_FACTOR_NOT_ENABLED` (409),
`ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED` (409). Os sete estão em `apiErrors` nos três idiomas; o teste de
paridade passa (67/67).

## Desvios do plano, e o porquê

1. **Trocar a chave tranca também os códigos de recuperação.** O plano (§6.3, risco 3) diz que, com a chave
   trocada, quem tinha o fator "só passa pelos códigos de recuperação". Isso não vale: os códigos são HMAC com
   subchave derivada da mesma chave, então também deixam de bater. O teste
   `userSecondFactorRepository.test.ts` ("com a chave trocada, nem o código do app nem o de recuperação
   passam") mede isso. `PRE-PRODUCTION.md` e `.env.example` descrevem o comportamento real e o destravamento
   (apagar `userSecondFactor/<uid>`).
2. **Falha fechada também quando a leitura do registro de sessão falha.** O plano só fechava a leitura do
   fator na sessão nova. Na leitura do registro, o tracker deixava a requisição passar, e com isso uma sessão
   pendente passaria durante uma instabilidade do Firestore. Agora, com a chave configurada, a falha consulta
   o fator da conta; ligado ou ilegível, a resposta é pendente. Sem a chave, nada muda.
3. **Registro pendente com a chave removida é aceito.** O plano dizia que sessões pendentes continuariam
   pendentes depois do rollback. Isso deixaria a pessoa presa na tela de desafio com o verify respondendo
   `404 AUTH_SECOND_FACTOR_UNAVAILABLE`. `owesSecondFactor` só segura o registro quando
   `isSecondFactorAvailable()`, o que bate com "remover a chave desliga a exigência".
4. **"Cancelar e sair" avisa a API pelo bearer.** O plano dizia que `signOut` já encerraria a sessão pendente
   por `DELETE /api/auth/session`. Não encerra: `sessionDELETE` só chama a API quando existe cookie, e a sessão
   pendente não tem cookie. A tela chama `apiClient.authApi.endSession()` com o ID token antes do `signOut`;
   `DELETE /auth/session` passou a revogar também a sessão pendente.
5. **Fator desligado em outro aparelho libera a sessão pendente.** Sem isso, quem desligasse o fator noutro
   navegador deixaria a sessão pendente presa para sempre. O verify, quando a conta não tem mais fator, marca a
   sessão como liberada sem pedir código (`via: "not-enabled"`).
6. **`secondFactorPath` recebe o locale.** O plano tinha `() => string`; o provider já conhece o locale, e a
   `AppDesignProvider` não, então a assinatura virou `(locale) => string`.
7. **Rate limit aplicado já aqui.** O plano deixava para o `/review` conferir. As quatro rotas que recebem
   código entraram na lista estrita do `proxy.ts`.
8. **Status sob personificação lê o titular.** `GET /account/second-factor` usa
   `ctx.authRequest.requestUserId`, como a lista de sessões. As escritas usam `ctx.user.uid` e recusam sujeito
   alheio com `403 AUTH_REQUEST_IMPERSONATION_FORBIDDEN`, além da recusa de escrita que a guarda já faz.
9. **Hash do código de recuperação amarrado ao uid.** O HMAC cobre `uid:código`, então um hash copiado para
   outra conta não serve. O plano não pedia isso; não muda contrato.
10. **Credencial sem `auth_time` no verify** responde `400 AUTH_SECOND_FACTOR_INVALID_CODE`, como o plano
    sugeria. Na prática todo ID token traz `auth_time`.

## Decisões em aberto, pendências, bloqueios

- **Teste de emulador não rodou.** `apps/api/__tests__/secondFactorTransactions.emulator.test.ts` foi escrito
  (mesmo código em duas sessões concorrentes, mesmo código de recuperação em duas sessões concorrentes), mas a
  máquina tem JDK 17 e o emulador exige 21. Fica para o `/test` ou o CI.
- O risco 6.3.1 (REST do Identity Toolkit com o ID token do primeiro fator) continua aberto, como o plano
  previa, e está descrito em `PRE-PRODUCTION.md` item 21 e em `SECURITY.md`.
- Sem QR code (P3), sem desafio na web (P4), sem reset pelo admin (P5), painel só na área comum (P6).

## Validação

Medido nesta etapa, com cache, sem `--force`:

- `pnpm turbo run typecheck test --filter=api --filter=app --filter=web --filter=@repo/sdk --filter=@repo/auth --filter=@repo/design-system --filter=@repo/internationalization`:
  `Tasks: 20 successful, 20 total`. `api` 151 arquivos / 2202 testes; `app` 172 / 1551; `web` 39 / 347;
  `@repo/design-system` 15 / 245.
- `pnpm check`: `Checked 1271 files`, sem erro.
- `pnpm --filter @repo/internationalization test`: 67/67.
- Isolados: `@repo/sdk` `sessionAuthority.test.ts` 10/10; `@repo/auth` `sessionRoutesAuthority.test.ts` 15/15.

Testes novos e o que provam:

| Arquivo | O que prova |
|---|---|
| `apps/api/__tests__/totp.test.ts` | os 6 vetores SHA-1 do RFC 6238 (8 e 6 dígitos), janela ±1, recusa a ±2, recusa passo ≤ `lastUsedStep`, base32 do segredo do RFC, URI `otpauth://` |
| `secondFactorKey.test.ts` | chave ausente, `""`, espaço, 16 e 33 bytes, fora do alfabeto → indisponível e `sealSecret` lança; IV de 12 bytes novo a cada selagem; AAD de outro uid, texto adulterado e outra chave não abrem; HMAC estável e dependente de uid e chave; log da chave inválida sem o valor |
| `recoveryCodes.test.ts` | 10 códigos distintos `XXXXX-XXXXX` sem `0/O/1/I`; normalização |
| `secondFactorAttempt.test.ts` | regra pura: TOTP, reuso, segredo que não abre, recuperação usada e desconhecida, limite 5, expiração de 10 min |
| `userSecondFactorRepository.test.ts` | repositório com Firestore em memória: segredo e códigos nunca em claro no documento, ativação vencida, reuso do código da ativação, código de recuperação vale uma vez em qualquer formatação, 5.ª falha revoga com `second-factor`, regenerar só com TOTP, desligar apaga o documento, chave trocada tranca tudo |
| `sessionTrackerSecondFactor.test.ts` | sessão nova com fator → pendente; sem chave não lê o fator; leitura do fator falha → pendente; leitura da sessão falha com fator → pendente; registro liberado → ativo |
| `secondFactorPendingGuards.test.ts` | com `resolve-api-actor` e guardas reais: sessão pendente recusada por `requireCommonPanelApi`, `requireOwnAccountApi` e `requireAdminApi` (401, handler não chamado), inclusive na primeira requisição; sem `auth_time` com fator → pendente; `GET /auth/session` → `AUTH_SECOND_FACTOR_REQUIRED` |
| `authSecondFactorVerifyRoute.test.ts` | os códigos da tabela 4.5 da rota, idempotência, corpo inválido, auditoria do código de recuperação sem o código no evento |
| `accountSecondFactorRoutes.test.ts` | modo degradado (`undefined`, `""`, malformada): status `available: false` e escritas `404`; os hashes guardados são os dos códigos devolvidos; `revokeOthers` e liberação da sessão atual no enable; auditoria; personificação recusada |
| `authSessionRoute.test.ts` (alterado) | `GET` pendente → 401 `AUTH_SECOND_FACTOR_REQUIRED`; `DELETE` encerra a pendente |
| `accountErasure.test.ts` (alterado) | purga de `userSecondFactor` pelo uid, na ordem |
| `auditLevel.test.ts` (alterado) | contagem de ações `sensitive` de 19 para 23 |
| `packages/auth/__tests__/sessionRoutesAuthority.test.ts` (alterado) | `sessionPOST` e `customTokenPOST` não gravam nem apagam cookie para o standing novo |
| `packages/sdk/__tests__/sessionAuthority.test.ts` (alterado) | 401 `AUTH_SECOND_FACTOR_REQUIRED` → `second-factor-required` |
| `apps/app/__tests__/authProviderSecondFactor.test.tsx` | senha e link por e-mail com recusa → desafio com `redirect`, sem `logout`; sem `secondFactorPath` → `logout` + `secondFactorElsewhere`; `completeSecondFactor` grava e navega, e falha sem navegar se o cookie ainda é recusado |
| `socialSignInApi.test.ts` (alterado) | recusa de segundo fator → `SecondFactorRequiredError`, sem `signOut` |
| `useSignedInRedirect.test.tsx` (alterado) | recusa → desafio com `redirect`, sem `logout` |
| `secondFactorChallenge.test.tsx` | envio com o ID token pendente, troca para recuperação, erro no campo, excesso de tentativas sai, formato inválido não envia, cancelar chama `endSession` e sai, sem usuário volta ao login |
| `accountSecondFactorPanel.test.tsx` | `available: false` → nada no DOM; ativação nos três passos, "Concluir" só com a caixa marcada; aviso de poucos códigos; personificação desabilita; estado de erro |
| `accountSecurityForm.test.tsx` (alterado) | o painel aparece na conta comum e não com `passwordOnly` |

Smoke local: não subi app nem API. Nenhum screenshot.

## Gate de design (`docs/DESIGN.md` §5)

1. Específico: as telas reaproveitam `AuthCard`, `SettingsSection` e o diálogo do padrão da conta; não há nada
   além do fluxo TOTP. Instrumento: leitura do código.
2. Evidência: passo de referência (ThinkUI/Uizze) pulado nesta rodada.
3. Estados: carregando (skeleton), erro (`LoadErrorState`, coberto em `accountSecondFactorPanel.test.tsx`),
   indisponível (nada renderiza, coberto) e poucos códigos (coberto). Renderização real a verificar no `/test`.
4. Conteúdo: nenhum dado de exemplo no markup; o placeholder `XXXXX-XXXXX` vem do dicionário.
5. Hierarquia: o botão primário de cada passo (Ativar, Continuar, Confirmar, Concluir, Verificar) vence. A
   verificar no `/test`.
6. Limites: nada foi renderizado em browser; sem QR code; a chave em grupos de 4 pode quebrar em 375 px.

## A verificar no `/test`

- Percurso completo do §8 do plano, com `AUTH_SECOND_FACTOR_KEY` gerada só no `.env.local` da API. Código TOTP
  calculado a partir do segredo exibido com um one-liner sobre `node:crypto` (fora do repo).
- Login social pelo popup do emulador e pelo cadastro com conta existente: deve ir ao desafio sem `signOut`
  (só coberto por unitário de `socialSignInApi`; os `onError` de `SignInForm`/`SignUpFormClient` não têm teste
  de componente).
- Visitar `/sign-in` com o usuário pendente persistido no navegador → `useSignedInRedirect` leva ao desafio.
- "Cancelar e sair": a sessão deve aparecer encerrada (`revokedReason: "signed-out"`) no documento `session`.
- Ativar o fator com outra sessão aberta noutro navegador: a outra cai.
- Web com conta de fator ligado: alerta `secondFactorElsewhere` e continua deslogada.
- Diálogo de ativação a 375 px (chave longa, lista de 10 códigos em uma coluna), claro e escuro, três idiomas.
- O diálogo de ativação não fecha por Esc no passo dos códigos; confirmar por teclado.
- `secondFactorTransactions.emulator.test.ts` sob `pnpm --filter api test:emulator` (precisa de JDK 21).
- Rate limit real só com `ARCJET_KEY`: fica "não verificado" sem a chave.

## Lacunas de teste conhecidas

- A concorrência das transações só é provada pelo teste de emulador, que não rodou aqui.
- `SignInForm`/`SignUpFormClient` sem teste de componente para o `SecondFactorRequiredError`.
- `AccountSecondFactorCodeDialog` (desativar e regenerar) sem teste de componente próprio; a lógica de rota e
  repositório está coberta.

## Contas e dados de QA

Nenhuma conta ou dado criado nesta etapa.

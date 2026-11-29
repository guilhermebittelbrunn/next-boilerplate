# Revisão: segundo fator (TOTP) com códigos de recuperação (fatia 3 de `account-security-mfa`)

Rodada autônoma do `/cycle`. A revisão foi feita lendo o código e rodando os gates estáticos. Nada foi executado
contra o produto, nenhum arquivo foi adicionado ao índice e nada foi commitado. O working tree também traz
`observability-logging` e `social-sign-in-providers`; esta revisão cobre só o diff do segundo fator, e o plano de
commits diz como separar os arquivos que as features dividem.

## Branch

`feat/cycle-remaining-specs`, reutilizada. Foi criada pelo `revisor-codigo` a partir de `main` na revisão da
`observability-logging`, e é a branch desta rodada do `/cycle`. Validação pelo regex de `git-commits.md`:
`branch OK: feat/cycle-remaining-specs`. O PR junta vários apps, por isso o nome não tem prefixo de projeto.

## Revisão

### 🔴 Bloqueante

Nenhum. Não achei entrada de login que grave o cookie ou libere a API sem passar pelo fator.

### 🟡 Atenção

- **Não havia limite de tentativas por conta.** O limite de 5 era só por sessão, e a chave da sessão é o
  `auth_time` do login. Quem tem a senha fazia um login novo e ganhava mais 5 tentativas. O teto que sobrava era
  o rate limit estrito do `proxy.ts`, que conta por IP e só existe com `ARCJET_KEY`. Cada tentativa acerta com
  probabilidade 3/10⁶, então um atacante distribuído precisava, em média, de uns 67 mil logins com a senha
  certa. O NIST SP 800-63B (§5.2.2) pede limite de falhas por conta. **Corrigido**: o documento
  `userSecondFactor` ganhou `failedAttempts` e `lastFailedAt`, gravados na mesma transação do desafio e zerados
  no acerto (`user-second-factor.repository.ts:325` e `:350`). A partir da 10.ª falha somada, a próxima tentativa
  espera 15 minutos, e cada falha seguinte dobra a espera até 24 horas (`second-factor.ts:16-46`). Durante a
  espera, o verify responde `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS` sem ler o código e sem contar falha na
  sessão. O limite de 5 por sessão continua. Quem tem a senha consegue fazer o dono esperar, mas não tranca a
  conta: a espera tem teto, e a saída de verdade nesse caso é trocar a senha.
- **Chave malformada desliga o fator para todo mundo sem aviso no boot.** Pelo desvio 3, uma sessão pendente é
  liberada quando `isSecondFactorAvailable()` responde falso (`apps/api/(shared)/lib/session-tracker.ts:99-103`),
  e um login novo deixa de ser desafiado. Com a chave ausente isso é o rollback descrito no `PRE-PRODUCTION.md`.
  Com a chave presente mas quebrada por um deploy, o único sinal era um `logEvent` na primeira leitura.
  **Corrigido**: `apps/api/instrumentation.ts:32` e `:101` registram erro no boot, no mesmo padrão de
  `ARCJET_KEY` e `SENTRY_DSN`, sem ecoar o valor. A decodificação saiu para
  `apps/api/(shared)/lib/second-factor-key-format.ts`, sem `@/env`, para o boot importar sem avaliar o env.
  `second-factor-key.ts` passou a usar a mesma função; o comportamento de `readKey` é o mesmo.
- **`docs/SECURITY.md` com contagens velhas.** Dizia 58 arquivos de rota (38 com guard, 20 sem), 14 rotas no
  grupo `/auth/*` e 23 caminhos na lista estrita. Medido agora com o mesmo comando do documento: 64 arquivos, 43
  com guard, 21 sem. **Corrigido** (linhas 20-21, 27 e 214): o grupo `/auth/*` passou a 15, com
  `second-factor/verify` e o motivo de ela resolver a credencial por dentro, e a lista estrita passou a 27, com
  as quatro rotas do segundo fator.
- **Ligar e desligar sem prova recente.** `setup`, `disable` e `recovery-codes` exigiam só uma sessão ativa e o
  código. Quem roubasse o cookie de uma conta sem fator ligava um fator próprio e trancava o dono fora; com o
  fator ligado, quem roubasse o cookie e tivesse um código de recuperação desligava. **Corrigido**:
  `refuseStaleSignIn` (`second-factor-account.ts:44`) exige que a sessão tenha começado há no máximo 5 minutos,
  com o mesmo `isRecentAuthTime` de `password/set`, e responde `400 ACCOUNT_RECENT_SIGN_IN_REQUIRED` (400 porque
  o SDK desloga em todo 401). O `enable` não pede, porque só funciona dentro dos 10 minutos de um `setup` que
  pediu. A prova é o instante de login da própria sessão, e não um ID token de reautenticação como em
  `password/set`: reautenticar no navegador troca o `auth_time` do usuário do Firebase, a chave da sessão muda,
  e com o fator ligado a API seguraria a sessão nova no desafio, que é justamente o que regenerar e desligar
  precisam evitar. A tela trata o código com `AccountRecentSignInNotice`: o diálogo troca o formulário pelo
  aviso e pelo botão "Entrar de novo", que sai da conta e manda ao login com `redirect` de volta para a página.
  Código novo nos três idiomas em `apiErrors` e no dicionário da conta.
- **`enable` gravava o fator e só depois encerrava as outras sessões**, fora da transação. Se `revokeOthers`
  falhasse, a rota respondia 500 com o fator já ligado e os códigos de recuperação nunca chegavam à tela.
  **Corrigido** (`enable/route.ts:26`): a falha vira log `[auth] session-revoke-failed` com `requestId` e o nome
  do erro, e a resposta traz os códigos. As outras sessões podem continuar abertas nesse caso; a linha de log é
  o sinal para o operador.

### 🟢 Sugestão / nit

- **Corrida no desafio.** Duas requisições de verify da mesma sessão em paralelo: a segunda via a sessão já
  liberada, mas ainda contava uma falha, porque o passo do TOTP já estava gasto. Cinco dessas encerrariam uma
  sessão válida. **Corrigido** em `user-second-factor.repository.ts:306-311`: dentro da transação, sessão com
  `secondFactorVerifiedAt` responde `verified` com `via: "already-verified"` sem gastar código nem contar falha.
- **Duas sessões no mesmo segundo.** A chave da sessão é o `auth_time` em segundos (`session-key.ts:13-18`). Se
  o atacante com a senha fizer login no mesmo segundo do login do dono, as duas credenciais caem no mesmo
  registro, e a do atacante herda a liberação. A janela é de um segundo e o atacante não controla quando o dono
  entra. Fica como risco residual; o ID token do Firebase não traz outro identificador de sessão.
- **`sessionPOST` grava o cookie quando a API não responde** (`packages/auth/session-routes.ts`, o
  `refuseUnusableSession` só recusa com resposta explícita). Isso vale para a sessão pendente também. O cookie
  não abre nada: a API, de volta, lê o registro pendente e recusa. Comportamento herdado da fatia 2.
- `POST /auth/sign-in/provider` devolve o perfil para um ID token de sessão pendente. Já registrado no plano
  (§6.3, risco 2): só expõe o próprio perfil a quem passou pelo provedor.
- `apps/app/shared/lib/downloadTextFile.ts` revoga a URL do blob logo depois do `click()`. Alguns navegadores
  cancelam o download assim. Vai para o `/test`.

### ✅ OK

- **TOTP** (`apps/api/(shared)/lib/totp.ts`): HMAC-SHA1, truncamento do RFC 4226 com máscara de sinal, contador
  de 8 bytes big-endian, janela de ±1 passo. Os três candidatos são comparados com `timingSafeEqual` depois de
  o formato garantir 6 bytes dos dois lados. Passo igual ou anterior a `lastUsedStep` é recusado, e o
  `lastUsedStep` é gravado na mesma transação que libera a sessão, então o mesmo código não abre duas sessões.
- **Cifra** (`second-factor-key.ts`): AES-256-GCM, IV de 12 bytes de `randomBytes` a cada selagem, tag
  conferida, uid como AAD. Subchaves separadas por HKDF para segredo e códigos de recuperação. Falha ao abrir
  vira `null` (recusa), nunca exceção vazada.
- **Códigos de recuperação**: 10 × 50 bits de `randomInt`, guardados como HMAC-SHA256 de `uid:código`. A
  comparação percorre todos os hashes com `timingSafeEqual`; o código gasto é marcado na transação. O texto
  aparece só na resposta de `enable` e `recovery-codes`.
- **Nenhuma rota aceita a sessão pendente fora do verify.** Todo guard passa por `resolveApiActor`, que devolve
  `null` para tudo que não é `active`. As rotas sem guard que leem credencial (`auth/me`,
  `email-verification/send`, o ator do código de confirmação) também usam `resolveApiActor`. `auth/session`
  responde `AUTH_SECOND_FACTOR_REQUIRED`. Nenhuma rota da API chama `getIdTokenSession` fora disso, exceto
  `sign-in/provider` (acima).
- **Entradas de login.** Senha, social, link por e-mail e cadastro com conta existente terminam em `sessionPOST`,
  que recusa sem gravar cookie. `sessionRefreshPOST` e `customTokenPOST` recusam a sessão pendente. O custom
  token só é cunhado com o cookie de uma sessão já ativa e carrega o `sessionAuthTime` dela; sem o claim, o login
  vira sessão nova e cai no desafio. Personificação não emite token: é um cabeçalho sobre a sessão do admin.
- **Falha fechada.** Leitura do fator que falha conta como pendente; leitura do registro de sessão que falha
  também, com a chave configurada. Credencial sem `auth_time` numa conta com fator é pendente.
- **Desvio 3 do handoff aceito.** Remover a chave desliga a exigência, e manter as sessões pendentes presas
  deixaria todo mundo num desafio que responde 404. O risco era a chave quebrada passar em silêncio, e isso foi
  tratado acima.
- **Desligar e regenerar exigem prova.** `disable` aceita TOTP ou código de recuperação não usado;
  `recovery-codes` só aceita TOTP. `enable` só aceita TOTP do segredo pendente, dentro de 10 minutos. Os três
  primeiros passos agora pedem também login recente (acima).
- **Vazamento.** O documento de `userSecondFactor` nunca sai pela API (o status é outro formato), a exportação
  de dados não lê a coleção, as regras do Firestore negam tudo ao cliente, a auditoria grava ação, uid e rótulo,
  e o log da chave inválida não leva o valor. A exclusão de conta purga a coleção.
- **Personificação.** As escritas recusam sujeito alheio com 403; o status lê o titular, como a lista de sessões.
- **i18n.** Os sete códigos novos estão em `apiErrors` nos três idiomas; a UI não tem texto solto.

### 👁 Verificar no `/test`

1. **Corrida do mesmo código** (a afirmação de maior risco): `pnpm --filter api test:emulator` com
   `secondFactorTransactions.emulator.test.ts`. Precisa de JDK 21; nem o handoff nem esta revisão rodaram.
2. **Bypass por login social**: popup do Google no emulador numa conta com fator. Deve ir para
   `/sign-in/second-factor` sem cookie `access-token`; `curl -H "Authorization: Bearer <idToken>" :3002/account`
   responde 401 `AUTH_INVALID_TOKEN`.
3. **Bypass pela web**: login na `apps/web` com conta de fator ligado. Alerta `secondFactorElsewhere`, sem cookie.
4. **Limite por sessão**: cinco códigos errados → 401 `AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS` e documento
   `session` com `revokedReason: "second-factor"`.
5. **Limite da conta no emulador**: 10 erros espalhados em três logins (4 + 4 + 2). No quarto login, o código
   certo responde 401 `AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS` e a tela sai; o documento `userSecondFactor` mostra
   `failedAttempts: 10`. Coberto por unitário com Firestore em memória, não no emulador.
6. **Reuso**: o mesmo código TOTP aceito numa sessão e enviado em seguida noutra sessão nova é recusado.
7. **Login recente**: entrar, esperar mais de 5 minutos, clicar em "Ativar" → aviso com "Entrar de novo". O botão
   leva ao login com `redirect=/pt-br/account...`; depois do login (e do desafio, se a conta tem fator) a pessoa
   volta à conta e a ativação passa. Repetir para "Desativar" e "Gerar novos códigos".
8. **Chave malformada no boot**: `AUTH_SECOND_FACTOR_KEY="abc"` e subir a API. Deve aparecer
   `[auth] second factor is DISABLED ...` uma vez, sem o valor. Com a chave vazia, nada. Coberto por unitário.
9. **"Cancelar e sair"**: documento `session` com `revokedReason: "signed-out"`.
10. **Ativar com outra sessão aberta**: a outra cai; a atual continua.
11. **Download dos códigos** em Chrome, Firefox e Safari: o arquivo baixa com os 10 códigos.
12. **Visual**: diálogo de ativação e aviso de login recente a 375 px, claro e escuro, três idiomas; Esc não fecha
    no passo dos códigos.

## Lacunas de teste

- Concorrência das transações: **continua aberta** (item 1 acima).
- `SignInForm`/`SignUpFormClient` sem teste de componente para `SecondFactorRequiredError`: **continua aberta**.
- `AccountSecondFactorCodeDialog` sem teste próprio: **fechada em parte**. O caminho do login recente é coberto
  por `accountSecondFactorPanel.test.tsx`; o erro de código no campo de desligar e regenerar continua sem teste.
- `already-verified`: **fechada** (`userSecondFactorRepository.test.ts` e `authSecondFactorVerifyRoute.test.ts`).
- `warnOnMalformedSecondFactorKey`: **fechada** (`instrumentation.test.ts`, malformada, ausente, vazia e válida).
- `second-factor-key-format.ts`: **fechada** (`secondFactorKeyFormat.test.ts`).
- Limite da conta: coberto por `secondFactorAttempt.test.ts` (regra pura: 15 min na 10.ª, dobra, teto de 24 h) e
  por `userSecondFactorRepository.test.ts` (falhas somadas entre sessões, recusa com código certo, liberação
  depois da espera, zerado no acerto).
- Login recente e `enable` com revogação falhando: cobertos em `accountSecondFactorRoutes.test.ts`.

## Decisões em aberto

Nenhuma. As três que a primeira passada deixou em aberto (limite por conta, prova recente, ordem do `enable`)
foram corrigidas nesta revisão, por decisão do orquestrador do `/cycle`, com a recomendação registrada aqui.

O desligar pela tela de conta continua sem limite por conta: ele exige sessão ativa e login recente, então
quem tenta já passou pelos dois fatores há menos de 5 minutos.

## Gates

- `pnpm check`: `Checked 1274 files`, sem erro.
- `pnpm --filter api typecheck` e `pnpm --filter app typecheck`: sem erro.
- `pnpm --filter @repo/internationalization test`: 67/67 (paridade com `ACCOUNT_RECENT_SIGN_IN_REQUIRED` e
  `security.secondFactor.recentSignIn`).
- Testes dos arquivos editados, rodados isolados: `api` 17 arquivos, 235 testes; `app`
  `accountSecondFactorPanel.test.tsx` e `accountSecurityForm.test.tsx`, 26 testes. A suíte inteira não rodou.
- `web`, `@repo/sdk`, `@repo/auth` e `@repo/design-system`: não editei, vale o handoff (`Tasks: 20 successful`).

## Retorno do `/test` (rodada 1)

O `/test` voltou `blocked` com dois achados (`test/report.md`). Os dois foram corrigidos e medidos aqui; a
sugestão do QA foi tratada como hipótese e conferida com teste que falha sem a correção.

### 🔴 A1. A espera da conta trancava também o código de recuperação

Regressão da correção do limite por conta feita nesta revisão. `verifyForSession` consultava
`isAccountThrottled` antes de saber o tipo do código, então durante a espera o código de recuperação também
respondia `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS`. Quem tem só a senha chegava a 10 falhas com duas ou três
sessões e, a partir daí, renovava a espera com um palpite a cada janela. O QA mediu o dono preso por até 24 h a
cada palpite, sem saída para quem não tinha uma sessão aberta.

**Corrigido** (`apps/api/(shared)/repositories/user-second-factor.repository.ts:361` e `:289`):

- a espera só vale para o código do app. O código de recuperação tem 50 bits e é de uso único, então isentá-lo
  não reabre a adivinhação;
- o código de recuperação errado continua contando no limite de 5 da sessão, mas não alimenta o contador da
  conta, e o certo zera `failedAttempts` e `lastFailedAt` e libera a sessão;
- trocar a senha (`POST /account/password`) e redefinir pelo e-mail (`POST /auth/password/reset`) chamam
  `clearSecondFactorFailures` (`apps/api/(shared)/lib/second-factor-failures.ts`), que zera o contador. É uma
  leitura numa transação, só quando a chave do fator existe; uma falha vira log
  `[auth] second-factor-failures-reset-failed` e não muda a resposta, porque a senha já foi gravada. O
  `password/set` ficou de fora: ele só existe em conta sem senha, que não é o caso do atacante que tem a senha.

O passo de aplicar a falha saiu para `recordFailureIn`, porque `verifyForSession` passou do limite de
complexidade do Biome.

Testes: `userSecondFactorRepository.test.ts`. Durante a espera, o código do app certo responde `throttled` e o
de recuperação passa, libera a sessão e zera o contador. Recuperação errada conta na sessão e não na conta.
`clearFailedAttempts` zera e não cria documento para quem não tem fator. `secondFactorFailures.test.ts` cobre o
helper (zera, não lê sem chave, falha vira log sem a mensagem). `accountPasswordRoute.test.ts` e
`authPasswordReset.test.ts` conferem a chamada com o uid.

### 🟡 D1. O diálogo de ativação abria com o foco fora dele (WCAG 2.4.3)

No instante da abertura o diálogo mostra só o esqueleto da chave, sem nada focável, e o foco ficava no botão
"Ativar", atrás do overlay. **Corrigido** em
`apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorSetupDialog.tsx:100`
e `:240`: `onOpenAutoFocus` cancela o comportamento do Radix e manda o foco para o título do diálogo
(`tabIndex={-1}`), que é o que o leitor de tela anuncia primeiro. O passo do código continua com `autoFocus` no
campo. Não usei o padrão do "Sair de todos os dispositivos" (foco no "Cancelar"), porque aqui o "Cancelar" só
aparece depois de a chave carregar.

Teste: `accountSecondFactorPanel.test.tsx` abre o diálogo com a chave ainda carregando e confere que
`document.activeElement` está dentro do `alertdialog` e é o título. Sem o `onOpenAutoFocus`, o teste falha
(medido).

### Gates desta rodada

- `pnpm check`: `Checked 1278 files`, sem erro.
- `pnpm --filter api typecheck` e `pnpm --filter app typecheck`: sem erro.
- Testes: `api` 20 arquivos, 288 testes (os do segundo fator, sessão, instrumentação e as rotas de senha);
  `app` `accountSecondFactorPanel.test.tsx` 8 testes. A suíte inteira não rodou.
- Paridade de i18n: nenhuma chave nova nesta rodada; vale 67/67 da rodada anterior.

### O que o `/test` precisa medir de novo

1. A1 no emulador: 10 falhas de TOTP em três logins; no 4.º login, o TOTP certo responde 401 e um código de
   recuperação válido responde 200 e entra. O documento `userSecondFactor` volta a `failedAttempts: 0`.
2. Redefinir a senha pelo e-mail com a conta em `failedAttempts: 10` e espera ativa: depois, o TOTP certo entra
   na hora.
3. D1 no navegador: focar "Ativar", Enter, e `document.activeElement` fica dentro do diálogo (no título); Tab não
   sai para os botões atrás do overlay.

## Plano de commits

O índice **não está vazio**: tem os `git mv`/`git rm` da `social-sign-in-providers`. O plano daquela feature já
manda `git reset -q` antes do primeiro commit.

### Arquivos divididos com outras features

| arquivo | outra feature | como separar |
|---|---|---|
| `apps/api/proxy.ts` | social (S3) | `git add -p` com `s`: no S3 só a troca `google` → `provider` e o `STRICT_RATE_LIMITED_METHODS`; o resto entra no M6 |
| `apps/api/env.ts` | social (S3) | **misto no S3**: as três variáveis são linhas adjacentes do mesmo hunk e o `s` não separa |
| `apps/api/.env.example` | observability e social | hunk do `AUTH_SECOND_FACTOR_KEY` no fim do arquivo, separado; entra no M4 |
| `apps/api/instrumentation.ts` | observability (commit 3) | `git add -p` com `s`: os dois hunks do segundo fator (a função e a chamada antes de `warnOnDisabledRateLimit`) entram no M4 |
| `apps/api/__tests__/instrumentation.test.ts` | observability (commit 3) | `git add -p`: o bloco `describe("second factor key")` é um hunk próprio e entra no M4 |
| `apps/app/shared/lib/socialSignInApi.ts`, `SignInForm.tsx`, `SignUpFormClient.tsx`, `apps/app/__tests__/socialSignInApi.test.ts` | social (S5, S6) | **misto na social**: as linhas do segundo fator ficam dentro dos mesmos blocos reescritos (`onError`, `exchangeForApiSession`). `apps/app/shared/lib/secondFactorNavigation.ts` vai junto no S5, e o M1 tem de vir antes do S5 |
| `apps/app/shared/lib/queryKeys.ts` | social (S5) | `git add -p` com `s`: `signInProviders` no S5, `secondFactor` no M8 |
| `AccountSecurityForm.tsx`, `apps/app/__tests__/accountSecurityForm.test.tsx` | social (S7) | `git add -p`: os hunks do `AccountSecondFactorPanel` ficam para o M8 |
| `packages/sdk/src/actions/auth/action.ts` | social (S2) | `git add -p`: o S2 leva os tipos e as ações de provedor; o verify entra no M3 |
| traduções (`signIn/index.ts`, `common/account.ts`, `packages/auth/index.ts`, `packages/shared/utils.ts`) | social (S8) | **misto**: substitui o S8 por um commit só de i18n das duas features (abaixo), porque as chaves de `apiErrors` são adjacentes |
| `docs/PRE-PRODUCTION.md`, `docs/SETUP.md`, `docs/SECURITY.md`, `docs/FORKING.md` | observability e social | **misto**: entram no commit de docs misto que a social já propõe; `SECURITY.md` e `FORKING.md` saem do S9, porque o parágrafo do segundo fator está no mesmo hunk dos parágrafos sociais |

### Ordem

Commits 1 a 6 da observability → S1 a S4 → M1 a M6 → S5 a S7 → M7 e M8 → i18n misto → docs misto →
`docs(specs)` da observability → artefatos (as três pastas `docs/features/`).

- **M1** `feat(auth): hold a sign-in that owes the second factor out of the session cookie`
  - `packages/auth/types.ts`
  - `packages/auth/session-routes.ts`
  - `packages/auth/provider.tsx`
  - `packages/auth/__tests__/sessionRoutesAuthority.test.ts`
- **M2** `feat(design-system): pass the second factor challenge path to the auth provider`
  - `packages/design-system/index.tsx`
- **M3** `feat(sdk): add the second factor contract and the pending session standing`
  - `packages/sdk/src/client/sessionAuthority.ts`
  - `packages/sdk/__tests__/sessionAuthority.test.ts`
  - `packages/sdk/src/types/account/account.ts`
  - `packages/sdk/src/types/audit/audit.ts`
  - `packages/sdk/src/actions/account/action.ts`
  - `packages/sdk/src/actions/auth/action.ts` (o que sobrou depois do S2)
- **M4** `feat(api): add TOTP, sealed secrets and recovery codes behind AUTH_SECOND_FACTOR_KEY`
  - `apps/api/(shared)/lib/totp.ts`
  - `apps/api/(shared)/lib/second-factor-key.ts`
  - `apps/api/(shared)/lib/second-factor-key-format.ts`
  - `apps/api/(shared)/lib/recovery-codes.ts`
  - `apps/api/(shared)/lib/second-factor.ts`
  - `apps/api/instrumentation.ts` (só os hunks do segundo fator)
  - `apps/api/.env.example` (só o hunk `AUTH_SECOND_FACTOR_KEY`)
  - `apps/api/__tests__/totp.test.ts`
  - `apps/api/__tests__/secondFactorKey.test.ts`
  - `apps/api/__tests__/recoveryCodes.test.ts`
  - `apps/api/__tests__/secondFactorAttempt.test.ts`
  - `apps/api/__tests__/secondFactorKeyFormat.test.ts`
  - `apps/api/__tests__/instrumentation.test.ts` (só o `describe("second factor key")`, `git add -p`)
- **M5** `feat(api): keep new sessions pending until the account's second factor is answered`
  - `apps/api/(shared)/mappers/user-second-factor.mapper.ts`
  - `apps/api/(shared)/repositories/user-second-factor.repository.ts`
  - `apps/api/(shared)/mappers/session.mapper.ts`
  - `apps/api/(shared)/repositories/session.repository.ts`
  - `apps/api/(shared)/lib/session-tracker.ts`
  - `apps/api/(shared)/lib/resolve-api-actor.ts`
  - `apps/api/app/(routes)/auth/session/route.ts`
  - `apps/api/__tests__/userSecondFactorRepository.test.ts`
  - `apps/api/__tests__/sessionTrackerSecondFactor.test.ts`
  - `apps/api/__tests__/secondFactorPendingGuards.test.ts`
  - `apps/api/__tests__/secondFactorTransactions.emulator.test.ts`
  - `apps/api/__tests__/sessionTracker.test.ts`
  - `apps/api/__tests__/selectActiveSessions.test.ts`
  - `apps/api/__tests__/resolveApiActorSession.test.ts`
  - `apps/api/__tests__/accountSessionsRoute.test.ts`
  - `apps/api/__tests__/authSessionRoute.test.ts`
- **M6** `feat(api): add the second factor challenge and the account routes to manage it`
  - `apps/api/app/(routes)/auth/second-factor/verify/route.ts`
  - `apps/api/app/(routes)/account/second-factor/route.ts`
  - `apps/api/app/(routes)/account/second-factor/setup/route.ts`
  - `apps/api/app/(routes)/account/second-factor/enable/route.ts`
  - `apps/api/app/(routes)/account/second-factor/disable/route.ts`
  - `apps/api/app/(routes)/account/second-factor/recovery-codes/route.ts`
  - `apps/api/(shared)/lib/second-factor-account.ts`
  - `apps/api/(shared)/lib/second-factor-failures.ts`
  - `apps/api/app/(routes)/account/password/route.ts`
  - `apps/api/app/(routes)/auth/password/reset/route.ts`
  - `apps/api/(shared)/validation/second-factor.schema.ts`
  - `apps/api/(shared)/lib/audit-level.ts`
  - `apps/api/(shared)/lib/account-erasure.ts`
  - `apps/api/proxy.ts` (o que sobrou depois do S3)
  - `apps/api/__tests__/authSecondFactorVerifyRoute.test.ts`
  - `apps/api/__tests__/accountSecondFactorRoutes.test.ts`
  - `apps/api/__tests__/auditLevel.test.ts`
  - `apps/api/__tests__/accountErasure.test.ts`
  - `apps/api/__tests__/secondFactorFailures.test.ts`
  - `apps/api/__tests__/accountPasswordRoute.test.ts`
  - `apps/api/__tests__/authPasswordReset.test.ts`
- **M7** `feat(app): send a sign-in that owes the second factor to a challenge screen`
  - `apps/app/shared/providers/AppDesignProvider.tsx`
  - `apps/app/shared/hooks/useSignedInRedirect.ts`
  - `apps/app/app/[locale]/(unauthenticated)/sign-in/second-factor/page.tsx`
  - `apps/app/app/[locale]/(unauthenticated)/sign-in/second-factor/components/SecondFactorChallenge.tsx`
  - `apps/app/app/[locale]/(unauthenticated)/sign-in/second-factor/validations/secondFactorSchema.ts`
  - `apps/app/__tests__/secondFactorChallenge.test.tsx`
  - `apps/app/__tests__/authProviderSecondFactor.test.tsx`
  - `apps/app/__tests__/useSignedInRedirect.test.tsx`
- **M8** `feat(app): manage the second factor and recovery codes in the security tab`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorPanel.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorSetupDialog.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorCodeDialog.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountRecoveryCodes.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountRecentSignInNotice.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useFindAccountSecondFactor.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useAccountSecondFactorMutations.tsx`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(validations)/secondFactorCodeSchema.ts`
  - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecurityForm.tsx` (o que sobrou do S7)
  - `apps/app/shared/lib/queryKeys.ts` (o que sobrou do S5)
  - `apps/app/shared/lib/downloadTextFile.ts`
  - `apps/app/__tests__/accountSecondFactorPanel.test.tsx`
  - `apps/app/__tests__/accountSecurityForm.test.tsx` (o que sobrou do S7)
- **i18n misto** `feat(internationalization): add social provider and second factor copy` (substitui o S8)
  - `packages/internationalization/translations/apps/app/pages/signIn/index.ts`
  - `packages/internationalization/translations/apps/app/pages/signUp/index.ts`
  - `packages/internationalization/translations/apps/app/pages/common/account.ts`
  - `packages/internationalization/translations/apps/app/pages/admin/auditTrail.ts`
  - `packages/internationalization/translations/packages/auth/index.ts`
  - `packages/internationalization/translations/packages/shared/utils.ts`
- **docs misto** (o da social, ampliado) `docs: document the error collector, GitHub/Microsoft sign-in and the optional second factor`
  - `docs/PRE-PRODUCTION.md`, `docs/SETUP.md`, `docs/SUBPROCESSORS.md`, `docs/ROPA.md`, `docs/SECURITY.md`,
    `docs/FORKING.md`, `docs/AUTH-SSO.md`
- **Artefatos** `docs(features): account-security-mfa`
  - `docs/features/account-security-mfa/` (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`,
    `review/review.md`, a pasta `password-policy/` movida da fatia 1 e a remoção de `test/` da fatia 1, que agora
    vive em `password-policy/test/`). Varrido: sem senha, token, chave ou e-mail real; o único corpo de exemplo
    usa `example.com` e já estava no histórico.

`specs/features/account-security-mfa.md` e `specs/reference/AUDIT.md` ficam no `docs(specs)` da observability
ou no `/spec --close`.

PR sugerida: `feat: cycle the remaining specs` (a mesma das outras duas features).

### Commits realizados

(preenchido pelo orquestrador)

# Plano: excluir a conta sem precisar criar uma senha

- **Spec:** `specs/features/passwordless-account-deletion.md`. O problema e o corte de MVP vêm de lá e não são rediscutidos aqui.
- **Base lida:** `origin/main` em `3ad3f355ab2e0474d2bf7f832bd5b5c3d2e7cb50`. Todo `arquivo:linha` deste plano é dessa base.
- **Antes de implementar:** a branch `feat/passwordless-account-deletion` está 676 commits atrás da `main`. O `/develop`
  faz o merge da `main` primeiro. O merge foi simulado e não deu conflito. Sem ele, parte dos arquivos citados não existe na branch.
- **Esforço:** passa de P para **M**. A rota e o contrato continuam pequenos. O que cresce é a reautenticação isolada em
  `packages/auth`, que resolve o segundo fator, mais a tela de confirmação de e-mail e os testes que mudam.
- **Como foi verificado:** só por leitura de código, inclusive do código publicado do Firebase Auth 1.10.8 e do React
  Query 5.90.20. Nada foi executado. O que depende de execução está na seção 8.

## 1. Contexto da tarefa

**Problema.** A exclusão pede a senha atual. Quem entra só com Google, GitHub ou Microsoft não tem senha e vê um aviso no
lugar do botão (`AccountPrivacyPanel.tsx:126-137`). Para ir embora, precisa criar uma senha, o que encerra todas as
sessões, ou pedir a exclusão pelo canal de privacidade.

**O que muda.** A conta sem senha vê o mesmo botão "Excluir minha conta" e confirma entrando de novo com um provedor
vinculado. A API aceita essa prova no lugar da senha.

**Corte de MVP** (da spec):

1. Conta sem senha vê o mesmo botão que as demais.
2. O diálogo pede para confirmar com um provedor vinculado à conta e ligado no fork.
3. A API só exclui com login recente por um provedor vinculado àquela conta. Prova velha ou de outra conta é recusada sem encerrar a sessão.
4. Conta sem senha e com verificação em duas etapas consegue excluir, sem ser desconectada e sem contornar o fator.
5. Conta com senha continua confirmando pela senha, mesmo com provedor social vinculado.
6. Personificação e dono de organização com outros membros continuam recusados.
7. Sem provedor vinculado que o fork ofereça, o aviso atual continua.

**Fora de escopo** (da spec): escolher entre senha e provedor, confirmar por link no e-mail, trocar o e-mail com prova
social, prazo de arrependimento e apagar o cliente na Stripe.

| Item | Resposta |
|---|---|
| Apps | `apps/api`, `apps/app`. `apps/web`: N/A |
| Pacotes | `auth`, `sdk`, `internationalization` |
| Área | painel comum (aba Privacidade) e tela de confirmação de e-mail |
| Modo de produto | ambos; não depende de assinatura |
| Env, índice, regra, dependência nova | nenhuma |

### 1.1 Fontes

A spec foi lida por inteiro. Ela não cita print, Figma nem wiki.

**Referências não lidas:** os três links de mercado da spec (Better Auth, Apple e LGPD). Eles justificam o "porquê", que
já está decidido, e não mudam o "como".

## 2. Dados (Firestore)

N/A para coleção, campo, índice e migração. `runAccountErasure` continua igual, com uma exceção de tipo: `accountEmail`
passa a aceitar `null` (seção 4.3).

## 3. Contrato: `@repo/sdk`

`DeleteAccountRequest` (`packages/sdk/src/types/account/account.ts:188-190`) vira uma união: senha **ou** prova, nunca as
duas. O campo da prova repete o nome usado em `SetPasswordRequest`, `reauthIdToken`.

- A action `deleteAccount` (`packages/sdk/src/actions/account/action.ts:147-159`), a rota `POST /account/deletion` e a
  resposta `{ data: { confirmed: true } }` não mudam.
- **Compatibilidade:** o corpo `{ currentPassword }` continua válido. Um navegador com o bundle antigo segue funcionando para
  conta com senha.
- **Quem consome:** `useAccountDataRights.tsx` e `AccountPrivacyPanel.tsx:77-82`. Nenhum teste de `apps/e2e` toca a exclusão.
- O comentário de `account.ts:57` diz "Google sign-in", mas a prova já vale para os três provedores. Corrigir, já que o
  arquivo muda.

## 4. API (`apps/api`)

### 4.1 Rota e guard

Mesma rota, mesmo guard: `requireAccountDataRightsApi` (`common-panel.ts:222-228`). Ele aceita conta com e-mail não
confirmado e recusa sessão pendente do segundo fator com `401 AUTH_INVALID_TOKEN`. A rota já está na lista estrita de
rate limit (`apps/api/proxy.ts`).

### 4.2 Validação

`deleteAccountSchema` (`account.schema.ts:83-87`) vira `z.union` de dois objetos `.strict()`. Corpo vazio, com os dois
campos ou com campo extra responde `400 ACCOUNT_DELETION_CONFIRMATION_INVALID`, como hoje.

### 4.3 Ordem das conferências (pontos b e c)

Hoje a rota recusa a conta sem e-mail antes de olhar o provedor (`deletion/route.ts:52-58`), com um código que fala de
senha. A ordem nova:

1. Sujeito diferente do ator: `403 AUTH_REQUEST_IMPERSONATION_FORBIDDEN` (linhas 25-30, sem mudança).
2. Corpo inválido: `400 ACCOUNT_DELETION_CONFIRMATION_INVALID`.
3. Dono de organização com membros: `409 ACCOUNT_DELETION_ORGANIZATION_HAS_MEMBERS` (linhas 45-50, sem mudança).
4. **Conta com senha:** exige `currentPassword`. Se vier só a prova, `400 ACCOUNT_DELETION_CONFIRMATION_INVALID`. Sem
   e-mail, `400 ACCOUNT_PASSWORD_UNSUPPORTED`. Depois confere a senha no Identity Toolkit, como hoje.
5. **Conta sem senha:** exige `reauthIdToken`. Se vier senha, `400 ACCOUNT_DELETION_REAUTH_UNSUPPORTED`. A prova passa por
   `isRecentSocialSignIn(token, ctx.user.uid, socialProviderIdsOf(ctx.user))`; se falhar, `400 ACCOUNT_REAUTH_INVALID`.
   **Não exige e-mail.**
6. `runAccountErasure`, sem mudança nas respostas de falha.

**Qual e-mail vai para `runAccountErasure`:**

- `email` varre os convites endereçados à pessoa. Recebe o e-mail da conta só quando ele existe e está confirmado (regra
  atual, linhas 89-97). Nos demais casos, `null`.
- `accountEmail` apaga a marca de problema de entrega. Recebe `ctx.user.email` ou `null`. Com `null`, a chamada a
  `emailDeliveryIssueRepository.purgeByEmail` (`account-erasure.ts:340`) é pulada.
- O e-mail que só existe em `providerData` **não** é usado. A rota de definir senha recorre a ele
  (`password/set/route.ts:41-44`) porque precisa de um endereço para gravar a senha. Aqui ele serviria para apagar registros,
  e o comentário de `account-erasure.ts:69` promete um endereço que nenhuma outra conta tem. O e-mail do provedor não garante isso.

**Conta não verificada (ponto c).** A API funciona sem ajuste no guard. Uma conta GitHub ou Microsoft pode chegar sem
e-mail confirmado (`email-verification-code.ts:37-48`) e a prova social vale para ela. O problema está na tela, na seção 5.1.

A API não confere se o provedor está ligado no fork, como já acontece em definir senha. Quem decide isso é a tela. Um
provedor desligado no console do Firebase não emite prova.

### 4.4 Erros

Nenhum código novo.

| `error.code` | Status | Quando |
|---|---|---|
| `ACCOUNT_DELETION_CONFIRMATION_INVALID` | 400 | corpo inválido, ou conta com senha mandando só a prova |
| `ACCOUNT_DELETION_REAUTH_UNSUPPORTED` | 400 | conta sem senha mandando senha |
| `ACCOUNT_REAUTH_INVALID` | 400 | prova com mais de 300 s, de outro `uid`, de provedor não vinculado, `custom` ou que não verifica |
| `ACCOUNT_CURRENT_PASSWORD_INVALID` | 400 | senha errada |
| `ACCOUNT_PASSWORD_UNSUPPORTED` | 400 | conta com provedor de senha e sem e-mail |
| `USERS_AUTH_RATE_LIMITED` | 429 | limite do Identity Toolkit |
| `ACCOUNT_DELETION_ORGANIZATION_HAS_MEMBERS` | 409 | dono de organização com membros |
| `AUTH_REQUEST_IMPERSONATION_FORBIDDEN`, `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 | personificação |
| `ACCOUNT_DELETION_BILLING_FAILED` | 503 | a cobrança não pôde ser encerrada; nada foi apagado |
| `ACCOUNT_DELETION_FAILED` | 500 | o login não pôde ser removido |
| `AUTH_INVALID_TOKEN` | 401 | sem sessão, ou sessão pendente do segundo fator |

Prova recusada responde 400, e não 401. 401 quer dizer "sua sessão não vale", e aqui a sessão vale.

## 5. Front-end (`apps/app`)

### 5.1 Onde aparece

- **Aba Privacidade:** `AccountPrivacyPanel` recebe a conta de `GET /account`.
- **Tela de confirmação de e-mail:** `ConfirmEmailDataRights.tsx:40` passa `account={undefined}`, porque `GET /account`
  recusa conta não confirmada. `lacksPasswordProvider(undefined)` responde `false` (`signInMethods.ts:13-23`) e a conta só
  GitHub vê um campo de senha que não consegue preencher. A lista de provedores existe no usuário do Firebase:
  `useAuth().user.providerData`. A tela passa esse objeto ao painel. Enquanto o usuário carrega, vale o comportamento de hoje.
- `GET /auth/sign-in/provider`, que diz quais provedores estão ligados, é público. Funciona nas duas telas.

Nenhuma rota, prefetch ou `queryKey` nova.

### 5.2 Qual diálogo aparece

`usable` = provedores vinculados que o fork oferece, na ordem de `SOCIAL_PROVIDER_IDS`. A disponibilidade vem de
`useEnabledSocialProviders` (`useSignInProviders.ts:31-41`).

| Conta | Resultado |
|---|---|
| ainda carregando, ou com senha | diálogo de senha, como hoje |
| sem senha, disponibilidade carregando | seção de exclusão com o botão desabilitado, para o aviso não piscar |
| sem senha, consulta falhou | só o Google conta como ligado (regra que o hook já aplica) |
| sem senha, `usable` com 1 ou mais | diálogo com um botão por provedor |
| sem senha, `usable` vazio | aviso atual, com o mesmo texto |

### 5.3 Estados do diálogo com provedor

| Estado | O que a pessoa vê | Conta |
|---|---|---|
| aberto | título atual, descrição nova, "Cancelar" e "Confirmar com {provedor} e excluir"; foco em "Cancelar" | intacta |
| pop-up aberto | botão clicado em `loading`, demais botões de provedor desabilitados, "Cancelar" ativo | intacta |
| cancelou com o pop-up aberto | diálogo fecha na hora; concluir o pop-up depois não exclui | intacta |
| fechou o pop-up | o Firebase avisa em cerca de 8 a 10 s; o botão volta ao normal, sem alerta | intacta |
| pop-up bloqueado | alerta com a copy de `auth/popup-blocked` | intacta |
| entrou com outra conta do provedor | alerta com a copy de `auth/user-mismatch` | intacta, e a pessoa continua conectada |
| API recusou (400, 409, 503, 500) | alerta traduzido, diálogo aberto, foco no botão do provedor; a nova tentativa pede nova prova | intacta; no 500 o expurgo pode ter começado, como hoje |
| sucesso | alerta atual e saída da conta | excluída |
| personificação | botão da seção desabilitado, como hoje | intacta |

"Cancelar" precisa responder com o pop-up aberto porque o SDK demora a perceber que a janela fechou. Sem isso, a pessoa
ficaria presa por até 10 s.

**Duplo clique.** O botão fica desabilitado por `isPending`. Se dois cliques passarem antes do render, o segundo pop-up
cancela o primeiro com `auth/cancelled-popup-request`, que `isPopupDismissed` silencia, e o segundo `mutate` desliga o
callback do primeiro. Só uma prova chega à exclusão.

### 5.4 Direção visual

Superfície de operação, não de persuasão. O elemento que vence é o botão destrutivo. Reusa `AlertDialog`, `Button` e
`SettingsSection`, sem componente novo no design system, animação ou biblioteca. Os rótulos com nome de provedor são
longos: com mais de um provedor, os botões quebram linha no desktop e empilham em largura total no celular. ThinkUI e Uizze
não foram consultados, porque nenhuma decisão de layout dependia de referência.

- Componente **novo**: `AccountDeletionProviderConfirm.tsx` (o `/develop` passa pela `hallmark`, escopo de componente).
- Telas para `/impeccable audit` no `/test`: aba Privacidade com o diálogo aberto e confirmação de e-mail.

### 5.5 i18n

Textos em `packages/internationalization/translations/apps/app/pages/common/account.ts`, em `privacy.delete`, salvo
indicação.

**Chaves novas**

| Chave | pt-br | en | es |
|---|---|---|---|
| `providerDialogDescription` | Os seus dados serão apagados e você perde o acesso na hora. Para confirmar que é você, entre de novo com o provedor de login da conta. | Your data will be erased and you lose access right away. To confirm it is you, sign in again with the account's login provider. | Tus datos se borrarán y perderás el acceso de inmediato. Para confirmar que eres tú, vuelve a entrar con el proveedor de inicio de sesión de la cuenta. |
| `confirmWithProvider` | Confirmar com {provider} e excluir | Confirm with {provider} and delete | Confirmar con {provider} y eliminar |

**Textos que mudam**

| Chave | Por quê | pt-br | en | es |
|---|---|---|---|---|
| `security.signInMethods.unlinkDialog.passwordWarning` (117, 685, 1249) | diz que a exclusão passa pelo canal de privacidade | E-mail e senha deixam de abrir esta conta, e todas as sessões são encerradas, inclusive esta. Até você definir uma senha de novo, não dá para trocar o e-mail, e a exclusão da conta é confirmada pelo provedor de login. | Email and password will no longer open this account, and every session will be ended, this one included. Until you set a password again, the email cannot be changed and deleting the account is confirmed with your login provider. | El correo y la contraseña dejarán de abrir esta cuenta y se cerrarán todas las sesiones, incluida esta. Hasta que definas una contraseña de nuevo, no podrás cambiar el correo y la eliminación de la cuenta se confirmará con tu proveedor de inicio de sesión. |
| `apiErrors.ACCOUNT_REAUTH_INVALID` (`translations/packages/shared/utils.ts:50, 370, 692`) | fala só de Google | Não conseguimos confirmar o seu login. Entre de novo com o provedor e tente outra vez. | We could not confirm your login. Sign in with the provider again and retry. | No pudimos confirmar tu inicio de sesión. Vuelve a entrar con el proveedor e inténtalo de nuevo. |
| `apiErrors.ACCOUNT_DELETION_REAUTH_UNSUPPORTED` (`utils.ts:94, 414, 736`) | manda ao canal de privacidade | Esta conta não tem senha. Confirme a exclusão entrando com o provedor de login. | This account has no password. Confirm the deletion by signing in with your login provider. | Esta cuenta no tiene contraseña. Confirma la eliminación entrando con tu proveedor de inicio de sesión. |

**Textos que ficam:** `unsupportedTitle` e `unsupportedDescription` (538-540, 1100-1102, 1667-1669) passam a aparecer só para
a conta sem provedor disponível. Só o `AccountPrivacyPanel.tsx:128, 136` os usa. `ACCOUNT_DELETION_CONFIRMATION_INVALID`
("Informe a sua senha atual") continua certo, porque só a conta com senha chega nele. Os erros de pop-up já têm copy nos três
idiomas em `translations/packages/auth/index.ts`.

## 6. Autorização e segurança

### 6.1 O risco do segundo fator (ponto a)

**Confirmado na leitura: repetir o padrão de definir senha quebra a conta com verificação em duas etapas.** A cadeia:

1. `reauthenticateWithProvider` (`packages/auth/client.ts:262-270`) chama `reauthenticateWithPopup` no usuário principal. O
   Firebase troca os tokens desse usuário, com `auth_time` novo, e avisa os ouvintes de `onIdTokenChanged`.
2. O `AuthProvider` (`packages/auth/provider.tsx:414-448, 468-489`) guarda o token novo, e
   `AuthRequestPanelContext.tsx:138-155` o grava no header do SDK.
3. A próxima requisição com esse token passa por `resolveApiActor` (`resolve-api-actor.ts:63-106`). A chave da sessão é o
   `auth_time` (`session-key.ts:13-18`). Chave nova, sem registro: `session-tracker.ts:129-204` grava uma sessão pendente.
4. Sessão pendente não resolve ator, e o guard responde `401 AUTH_INVALID_TOKEN`.

A requisição que sai logo após o pop-up disputa uma corrida: o header só muda depois do render, e a promessa do pop-up
resolve antes. Pela leitura, a primeira tende a sair com o token antigo e passar. As seguintes saem com o novo e são
barradas. Ou seja, a exclusão poderia funcionar por sorte, e qualquer recusa depois da prova (409, 503) deixaria a pessoa
presa no desafio. A corrida não foi medida.

O cookie também entra: `sessionRefreshPOST` (`packages/auth/session-routes.ts:135-180`) confere o cookie atual e cunha o
próximo a partir do token novo. Quando o cookie passou da metade da vida, ele vira a sessão pendente, e o SSR manda a pessoa
para o login.

**Correção a uma afirmação da spec.** O SDK não desconecta a pessoa em todo 401. `setInterceptorError`
(`packages/sdk/src/client/base.ts:122-132`) não tem chamador nesta base. O 401 vira alerta de erro, e a tela para de
funcionar até a pessoa entrar de novo.

**Os fluxos existentes têm o mesmo problema?**

- **Definir senha:** sim, quando a API recusa depois do pop-up, por exemplo com `AUTH_PASSWORD_COMPROMISED`. O usuário
  principal já está com a sessão pendente. No sucesso o problema não aparece, porque todas as sessões caem e a tela sai da conta.
- **Desvincular método:** não. Não há pop-up (`useSignInMethodMutations.tsx:81-103`).
- **Vincular provedor:** `linkWithPopup` também troca os tokens do usuário principal. Se muda o `auth_time`, não se sabe pela
  leitura. Fora do escopo, registrado para medição.

### 6.2 Solução escolhida: reautenticar em uma instância isolada do Firebase Auth

`reauthenticateWithProvider` passa a fazer o pop-up em uma segunda instância de Auth no navegador, em memória, com uma cópia
do usuário. Os tokens do usuário principal, o header, o cookie e a sessão na API não mudam. A exclusão sai com a sessão
atual, que já passou pelo segundo fator, e a prova viaja só no corpo.

| Alternativa | Por que não |
|---|---|
| Pedir o código no diálogo e verificar a sessão nova em `/auth/second-factor/verify` antes de excluir | Campo a mais, e a tela precisa saber se o fator está ligado (`GET /account/second-factor` recusa conta não verificada). Quem desiste depois do pop-up fica com a sessão pendente. Cinco códigos errados encerram a sessão |
| Mandar a exclusão com o token anterior ao pop-up fixado no header | O usuário principal já foi trocado. Uma recusa depois da prova deixa a pessoa presa, e a renovação do cookie pode gravar a sessão pendente |
| `signInWithPopup` na instância isolada | Entrar com outra conta do provedor criaria uma conta nova no Firebase. A reautenticação recusa com `auth/user-mismatch` e não cria nada |
| Isentar a sessão nova do fator no servidor, ou herdar o da anterior | Abre um contorno: bastaria reautenticar para sair do desafio |

**Por que o fator não é contornado:**

- A exclusão exige uma sessão ativa. Uma sessão pendente continua recebendo 401 do guard, com ou sem prova no corpo.
- A prova sozinha não abre nada. Quem roubou só a conta Google para no segundo fator, como hoje.
- A sessão sozinha não exclui. Falta o login recente no provedor.
- A conta com senha e fator ligado já confirma a exclusão só com a senha, sem novo código. A conta social fica igual.
- `verifyIdTokenClaims`, que lê a prova (`recent-social-sign-in.ts:30`), não registra sessão.

**Efeitos colaterais:**

- Nenhuma sessão nova em "Sessões ativas", nenhum e-mail de aparelho novo, nenhuma sessão órfã no Firestore.
- O token e o refresh token da sessão atual continuam válidos.
- O `signOut` da instância isolada é local: limpa a memória e não revoga nada.
- O pop-up precisa de um iframe do Firebase por instância. No celular e no Safari, carregá-lo só no clique pode consumir o
  gesto do usuário e bloquear a janela. Por isso a instância é preparada antes: quando o diálogo com provedor abre, e quando
  o formulário de definir senha monta.
- **Definir senha muda junto**, porque usa a mesma função. É o conserto na raiz do defeito descrito acima. Dos arquivos
  desse fluxo, só o preparo em `AccountPasswordSetForm` muda.

**Risco técnico.** Ninguém mediu o pop-up com uma segunda instância. O emulador separa as instâncias por `appName`
(`handlers.js:222-264` e `widget_ui.js:23-89` do `firebase-tools` 15.30.1), o que indica suporte. O `/develop` mede isso
**primeiro**, antes do resto. Se não funcionar, o plano B é fixar o token anterior no header (segunda linha da tabela), com
a limitação declarada no handoff.

### 6.3 Limite que já existia

Quem está com a sessão aberta de outra pessoa pode vincular o próprio provedor e provar com ele. Vale hoje para definir senha
e está declarado em `docs/PRE-PRODUCTION.md:2021-2026`. A exclusão herda o mesmo limite, e a declaração passa a citá-la.

### 6.4 Demais regras

- **Propriedade:** o alvo vem do token. O `.strict()` recusa `id` ou `uid` no corpo.
- **Personificação:** recusa na API e botão desabilitado na tela, sem mudança.
- **Admin:** a própria conta segue recusada pelo guard com `COMMON_PANEL_FORBIDDEN`.
- **Log:** a prova não é registrada em log nem na trilha de auditoria.

## 7. Testes (Vitest)

Nenhum teste com emulador. O que depende do pop-up real é medido em browser no `/test`.

**Que mudam**

| Arquivo | O que muda |
|---|---|
| `apps/api/__tests__/accountDeletionRoute.test.ts` | ganha mock de `verifyIdTokenClaims`, como em `accountPasswordSetRoute.test.ts:45-60`. 214-229 (conta Google mandando senha) continua em `REAUTH_UNSUPPORTED`. 231-243 (senha sem e-mail) continua em `PASSWORD_UNSUPPORTED` |
| `apps/api/__tests__/accountSchema.test.ts:153` | casos da união |
| `apps/api/__tests__/accountErasure.test.ts:488` | caso `accountEmail: null` |
| `apps/app/__tests__/accountPrivacyPanel.test.tsx:209-245` | conta Google e Microsoft hoje esperam o aviso; passam a esperar o botão. Precisa de mock de `useSignInProviders` |
| `apps/app/__tests__/confirmEmailDataRights.test.tsx` | mock de `useAuth` e de `useSignInProviders` |
| `apps/app/__tests__/useAccountDataRights.test.tsx` | mock de `@repo/auth/client` |
| `packages/auth/__tests__/googleAccountLinking.test.ts:76-112`, `socialProvider.test.ts`, `newAccount.test.ts`, `clientEmulator.test.ts` | mocks de `firebase/auth` com os símbolos novos |
| `apps/app/__tests__/accountSignInMethodsPanel.test.tsx`, `passwordRefusalScreens.test.tsx`, `useSignInMethodMutations.test.tsx`, `accountSignInMethodsSessionsNotRevoked.test.tsx`, `accountSecurityForm*.test.tsx` | `prepareReauthentication` no mock de `@repo/auth/client`, onde montarem o formulário de definir senha |

**Novos**

| Nível | O que prova |
|---|---|
| schema | aceita só senha; aceita só prova; recusa vazio, os dois juntos, campo extra e prova acima do tamanho máximo |
| rota (repositório e guard mockados) | exclui com prova de cada um dos três provedores; recusa prova de 301 s, de outro `uid`, de provedor não vinculado, `custom` e que não verifica, sempre sem chamar `runAccountErasure`; conta com senha e Google mandando só a prova é recusada; conta social sem e-mail passa `email: null, accountEmail: null`; conta não verificada passa `email: null`; dono com membros recebe 409 antes de a prova ser lida; falha de cobrança responde 503 |
| guard (`secondFactorPendingGuards.test.ts`) | `requireAccountDataRightsApi` recusa sessão pendente com 401 |
| `packages/auth` | a reautenticação usa a cópia na instância isolada; o usuário principal não é passado ao pop-up; persistência em memória; `signOut` local também quando o pop-up falha; com emulador configurado, a segunda instância conecta nele; `prepareReauthentication` chamada duas vezes cria uma instância só |
| hook | pop-up fechado não alerta; outros erros alertam; a exclusão manda só `reauthIdToken` |
| componente | zero, um e vários provedores; provedor vinculado e desligado no fork; disponibilidade carregando; conta com senha e Google mostra só a senha; cancelar antes da prova resolver não exclui; personificação |

## 8. Verificar no `/test`

**Preparo.** Emulador de Auth e Firestore. O seed não tem conta só social: criar pelo pop-up do emulador, com endereços
`example.com`. Para o segundo fator, a API precisa de `AUTH_SECOND_FACTOR_KEY` gerada na hora e não gravada em arquivo.

**Fluxos em browser** (tema claro e escuro, desktop e 375 px, pt-br, en e es nos textos novos)

1. Conta só Google exclui até o fim. Repetir com só GitHub e só Microsoft.
2. Conta só Google **com segundo fator ativo** exclui até o fim, sem pedir código e sem cair na tela de login.
3. Mesma conta, com falha forçada depois da prova (dono de organização com membro, `409`): a pessoa continua conectada. Conferir
   que a requisição seguinte responde 200, que o header `Authorization` não mudou, que "Sessões ativas" não ganhou linha e que
   nenhum e-mail de aparelho novo saiu.
4. Definir senha, conta com segundo fator e senha comprometida: a recusa aparece e a pessoa continua conectada.
5. Fechar o pop-up: nada apagado, nenhum alerta, botão volta. Anotar o tempo.
6. Cancelar com o pop-up aberto e depois concluir o pop-up: a conta continua inteira.
7. Cancelar, reabrir o diálogo e confirmar de novo com o pop-up antigo ainda aberto: só a segunda prova exclui.
8. Duplo clique no botão do provedor: uma exclusão.
9. Entrar com outra conta do provedor: alerta de conta diferente, sessão principal intacta, nenhum usuário novo no emulador.
10. Pop-up bloqueado: alerta com instrução.
11. Conta com dois provedores: dois botões, sem quebra de layout em 375 px nos três idiomas.
12. Provedor vinculado e desligado no fork: aviso atual, sem piscar durante o carregamento.
13. Conta só GitHub não verificada, na tela de confirmação de e-mail: diálogo do provedor, não o de senha.
14. Conta com senha, e conta com senha e Google: fluxo de antes, dos dois jeitos pela senha.
15. Foco e teclado: foco inicial em "Cancelar", `Esc` fecha, foco volta ao botão do provedor depois de uma recusa.

**Por `curl`:** prova com provedor `custom`, prova de outro `uid`, os dois campos juntos, e sessão pendente com prova válida (401).

**Não dá para medir localmente**

- Prova com mais de 5 minutos de idade real: o emulador reescreve o `auth_time` na renovação. Fica com o teste de rota e com
  `recentSocialSignIn.test.ts`.
- Pop-up dos provedores reais, Safari e iOS, onde o preparo da instância importa mais.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Conta sem senha vê o botão de excluir**
  Uma conta que entra só com Google, GitHub ou Microsoft, com o provedor ligado no fork, vê a seção "Excluir minha conta" com
  o mesmo botão das demais. O aviso do canal de privacidade não aparece, nem por um instante enquanto a lista de provedores carrega.

- [ ] **Diálogo pede o provedor, não a senha**
  O diálogo mostra "Cancelar" e um botão "Confirmar com {provedor} e excluir" para cada provedor vinculado e ligado no fork. Não há
  campo de senha. Com dois ou três provedores, os botões cabem em 375 px nos três idiomas.

- [ ] **Exclusão concluída com a prova do provedor**
  Depois do login no pop-up, a conta é apagada, a pessoa vê o alerta de conta excluída e sai do painel. Funciona com cada um dos
  três provedores. Entrar de novo com o mesmo provedor cria uma conta nova e vazia, se o cadastro social estiver aberto.

- [ ] **Prova velha é recusada sem desconectar**
  Um login com mais de 300 segundos recebe `400 ACCOUNT_REAUTH_INVALID`. Nada é apagado, e a requisição seguinte da mesma
  sessão responde normalmente.

- [ ] **Prova de outra conta ou de outro provedor é recusada**
  Token de outro `uid`, de provedor que a conta não tem, com provedor `custom` ou que não verifica recebe
  `400 ACCOUNT_REAUTH_INVALID`. Na tela, escolher outra conta no pop-up mostra a copy de `auth/user-mismatch`, mantém a sessão e não
  cria usuário no Firebase.

- [ ] **Conta com verificação em duas etapas exclui sem ser desconectada**
  A conta só social com o fator ativo confirma pelo provedor e chega ao fim, sem tela de login no meio. Se a API recusar depois da
  prova (`409` ou `503`), a pessoa continua conectada, e a lista de sessões não ganha uma entrada nova.

- [ ] **Segundo fator não é contornado**
  Uma sessão que ainda não passou pelo código recebe `401 AUTH_INVALID_TOKEN` em `POST /account/deletion`, mesmo com uma prova válida
  no corpo. A prova, sozinha, não abre sessão nem autoriza outra rota.

- [ ] **Conta com senha continua confirmando pela senha**
  Com ou sem provedor social vinculado, a conta com senha vê o campo de senha e nenhum botão de provedor. Se ela mandar só a prova direto
  na API, recebe `400 ACCOUNT_DELETION_CONFIRMATION_INVALID`. Senha errada continua em `400 ACCOUNT_CURRENT_PASSWORD_INVALID`.

- [ ] **Corpo com os dois campos, vazio ou com campo extra é recusado**
  `{ currentPassword, reauthIdToken }`, `{}` e qualquer corpo com campo desconhecido recebem
  `400 ACCOUNT_DELETION_CONFIRMATION_INVALID`. Nada é apagado, e a recusa acontece antes de conferir senha ou prova.

- [ ] **Conta sem senha mandando senha é recusada**
  A API responde `400 ACCOUNT_DELETION_REAUTH_UNSUPPORTED`, com texto que manda confirmar pelo provedor. O Identity Toolkit não é chamado.

- [ ] **Conta social sem e-mail no Firebase consegue excluir**
  A falta de e-mail não impede a exclusão de quem confirma pelo provedor. Os convites e a marca de entrega não são varridos por
  endereço, porque não há endereço confirmado da conta. O e-mail do provedor não é usado no lugar.

- [ ] **Conta não verificada exclui pela tela de confirmação de e-mail**
  Uma conta só GitHub com e-mail não confirmado vê o botão do provedor nessa tela e consegue excluir. Convites pendentes enviados ao
  endereço não confirmado continuam existindo.

- [ ] **Fechar o pop-up não apaga nada nem mostra erro**
  Fechar a janela do provedor devolve o botão ao estado normal, sem alerta. O Firebase pode levar cerca de 10 segundos para perceber, e
  nesse intervalo "Cancelar" continua funcionando.

- [ ] **Cancelar vale mesmo com o pop-up aberto**
  Quem clica em "Cancelar", usa `Esc` ou sai da tela e depois conclui o login no pop-up não perde a conta. Nenhuma requisição de exclusão sai.

- [ ] **Pop-up bloqueado explica o que fazer**
  O alerta usa a copy de `auth/popup-blocked` no idioma da pessoa. O diálogo continua aberto e permite nova tentativa.

- [ ] **Múltiplos cliques geram uma exclusão**
  Durante a confirmação e o envio, os botões de provedor ficam desabilitados e o clicado mostra carregamento. Um duplo clique rápido não
  gera duas requisições nem alerta de erro.

- [ ] **Dono de organização com membros continua recusado**
  A API responde `409 ACCOUNT_DELETION_ORGANIZATION_HAS_MEMBERS` antes de ler a prova ou a senha. Nada é apagado, e a pessoa pode transferir a
  organização e tentar de novo com uma nova prova.

- [ ] **Personificação continua recusada**
  Com um admin personificando, o botão fica desabilitado. Uma chamada direta recebe 403 (`AUTH_REQUEST_IMPERSONATION_READ_ONLY` ou
  `AUTH_REQUEST_IMPERSONATION_FORBIDDEN`) e não apaga nada.

- [ ] **Falha na cobrança não deixa a conta pela metade**
  Se a assinatura não puder ser cancelada, a resposta é `503 ACCOUNT_DELETION_BILLING_FAILED` e a conta fica inteira. O diálogo continua aberto, e
  tentar de novo abre o pop-up outra vez.

- [ ] **Sem provedor disponível, o aviso atual permanece**
  Conta sem senha cujo provedor foi desligado no fork vê o aviso de hoje, com os dois caminhos. Se a consulta de provedores falhar, só o Google
  é tratado como ligado: conta Google vê o botão, e conta só GitHub vê o aviso.

- [ ] **Definir senha não desconecta quem tem segundo fator**
  Se a API recusar a senha nova depois do pop-up, por exemplo com `400 AUTH_PASSWORD_COMPROMISED`, a pessoa continua conectada e corrige o
  campo. No sucesso, todas as sessões são encerradas, como hoje.

- [ ] **Textos nos três idiomas**
  As duas chaves novas e os três textos alterados existem em pt-br, en e es, sem nome de provedor fixo. O aviso de desvincular a senha não diz
  mais que a exclusão passa pelo canal de privacidade.

## 10. Blueprint técnico (Etapa 2)

### 10.1 Ordem

1. Merge da `main`.
2. `packages/auth`: instância isolada, com a medição do pop-up no emulador antes de seguir.
3. `packages/sdk`: contrato.
4. `apps/api`: schema, tipo de `account-erasure`, rota e testes.
5. `packages/internationalization`: antes do app, porque o dicionário é tipado e o typecheck do app depende das chaves.
6. `apps/app`: hook, painel, confirmação de e-mail e preparo em definir senha.
7. Docs (seção 12).

Nos commits, vale a ordem de `git-commits.md`, com `auth` antes do `sdk`. O plano de commits é do `/review`.

### 10.2 `packages/auth/client.ts`

```ts
const REAUTHENTICATION_APP_NAME = "reauthentication";
let reauthenticationAuth: Auth | undefined;

const connectToEmulator = (auth: Auth) => {
    const origin = authEmulatorOrigin();
    if (origin) {
        connectAuthEmulator(auth, origin, { disableWarnings: true });
    }
    return auth;
};

/**
 * Reauthenticating the signed-in user would swap its tokens for a new session, which the
 * API holds until the second factor. The proof is taken on a separate in-memory instance,
 * so the session in use stays untouched. Call it before the click that opens the popup:
 * on mobile and Safari, loading it during the click gets the popup blocked.
 */
export const prepareReauthentication = (): Auth => {
    if (!reauthenticationAuth) {
        const { app } = getAuthClient();
        reauthenticationAuth = connectToEmulator(
            initializeAuth(
                initializeApp(app.options, REAUTHENTICATION_APP_NAME),
                {
                    persistence: inMemoryPersistence,
                    popupRedirectResolver: browserPopupRedirectResolver,
                }
            )
        );
    }
    return reauthenticationAuth;
};

export const reauthenticateWithProvider = async (
    providerId: SocialProviderId
): Promise<string> => {
    const user = requireCurrentUser();
    const auth = prepareReauthentication();
    await updateCurrentUser(auth, user);
    try {
        const result = await reauthenticateWithPopup(
            auth.currentUser as User,
            createFederatedProvider(providerId)
        );
        return await result.user.getIdToken();
    } finally {
        await signOut(auth).catch(() => undefined);
    }
};
```

- `getAuthClient()` vem antes de criar a segunda instância, porque `initializeOnce` usa `getApps()[0]` (`client.ts`) e o app
  padrão precisa ser o primeiro.
- `getAuthClient` passa a usar `connectToEmulator`, no lugar do bloco das linhas 183-188.
- `updateCurrentUser` copia o usuário para a outra instância. O original não muda.
- Com o Firebase não configurado, `prepareReauthentication` lança `AuthClientNotConfiguredError`. Os `useEffect` que a chamam só montam
  com uma pessoa logada, então isso não acontece em uso normal.
- Conferir no smoke se `initializeAuth` já carrega o iframe no desktop. Pela leitura, só no celular e no Safari.

### 10.3 `packages/sdk/src/types/account/account.ts`

```ts
/** The password, or a token proving a sign-in from the last minutes for an account without one. */
export type DeleteAccountRequest =
    | { currentPassword: string; reauthIdToken?: never }
    | { reauthIdToken: string; currentPassword?: never };
```

### 10.4 `apps/api`

```ts
// account.schema.ts
export const deleteAccountSchema = z.union([
    z.object({ currentPassword: existingPasswordSchema }).strict(),
    z.object({ reauthIdToken: z.string().min(1).max(REAUTH_ID_TOKEN_MAX) }).strict(),
]);

// account-erasure.ts
/** The address of the Auth account, confirmed or not; `null` when it has none. */
accountEmail: string | null;
// passo "profile":
if (input.accountEmail) {
    await emailDeliveryIssueRepository.purgeByEmail(input.accountEmail);
}
```

```ts
// deletion/route.ts, depois da checagem de organização
const refusal = hasPasswordProvider(ctx.user)
    ? await refuseWrongPassword(ctx.user.email, parsed.value)
    : await refuseStaleProof(ctx.user, parsed.value);
if (refusal) {
    return refusal;
}

const email = ctx.user.email ?? null;
const invitationEmail =
    email &&
    !requiresEmailCodeVerification({
        email,
        emailVerified: ctx.user.emailVerified,
        type: ctx.subjectProfile.type,
    })
        ? email
        : null;
```

```ts
async function refuseStaleProof(user: UserRecord, body: DeleteAccountBody) {
    if (!("reauthIdToken" in body)) {
        return errorResponse("ACCOUNT_DELETION_REAUTH_UNSUPPORTED", HTTP_STATUS.BAD_REQUEST);
    }
    const proven = await isRecentSocialSignIn(
        body.reauthIdToken,
        user.uid,
        socialProviderIdsOf(user)
    );
    return proven ? null : errorResponse("ACCOUNT_REAUTH_INVALID", HTTP_STATUS.BAD_REQUEST);
}
```

`refuseWrongPassword` recebe o bloco das linhas 52-87 de hoje, sem mudar o comportamento. Os dois helpers ficam no arquivo da rota.

Exemplos:

```http
POST /account/deletion
{ "reauthIdToken": "<ID token do Firebase>" }

200 { "data": { "confirmed": true } }
400 { "error": { "code": "ACCOUNT_REAUTH_INVALID" } }
```

### 10.5 `apps/app`

```
shared/lib/signInMethods.ts                            (linkedSocialProviders; tipo de entrada mais estreito)
(common)/(pages)/account/(hooks)/useAccountDataRights.tsx          (+ proveIdentityMutation)
(common)/(pages)/account/(components)/AccountPrivacyPanel.tsx      (escolhe o diálogo)
(common)/(pages)/account/(components)/AccountDeletionProviderConfirm.tsx   NOVO
(common)/(pages)/account/(components)/AccountPasswordSetForm.tsx   (preparo no mount)
confirm-email/(components)/ConfirmEmailDataRights.tsx              (passa o usuário do Firebase)
```

```ts
// signInMethods.ts: aceita AccountDTO e o usuário do Firebase
type SignInMethodsOwner = {
    providerData?: readonly { providerId: string }[];
};

export const linkedSocialProviders = (
    account: SignInMethodsOwner | undefined
): SocialProviderId[] =>
    SOCIAL_PROVIDER_IDS.filter((providerId) =>
        account?.providerData?.some((provider) => provider.providerId === providerId)
    );
```

```ts
// useAccountDataRights.tsx
const proveIdentityMutation = useMutation({
    mutationFn: (providerId: SocialProviderId) => reauthenticateWithProvider(providerId),
    onError: (error) => {
        if (!isPopupDismissed(error)) {
            errorAlert(formatClientError(error));
        }
    },
});
```

```tsx
// AccountPrivacyPanel.tsx
const confirmWithProvider = (providerId: SocialProviderId) =>
    proveIdentityMutation.mutate(providerId, {
        onSuccess: (reauthIdToken) => deleteAccountMutation.mutate({ reauthIdToken }),
    });

const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
        form.reset();
        proveIdentityMutation.reset();
    }
    setConfirmOpen(nextOpen);
};
```

- **A exclusão tem de ser disparada no `onSuccess` do `mutate`, não no da mutation nem dentro do `mutationFn`.** O `reset()` desliga o
  observador (`mutationObserver.ts` do React Query 5.90.20), e o callback do `mutate` não roda depois disso. Desmontar tem o mesmo
  efeito. É essa a garantia de que cancelar vale.
- `AccountDeletionProviderConfirm` recebe a lista de provedores, os rótulos, o provedor pendente e os callbacks. Chama
  `prepareReauthentication()` em um `useEffect` no mount, ou seja, quando o diálogo abre.
- Título, `AlertDialog` e botão de abertura são os mesmos nos dois modos. Descrição e rodapé mudam.
- No modo provedor, "Cancelar" é `AlertDialogCancel`, que o Radix foca ao abrir. `handleOpenAutoFocus` só vale no modo senha.
- `Button` com `loading` fica desabilitado e perde o foco. Depois de uma recusa, devolver o foco ao botão clicado.
- O `AlertDialogFooter` já empilha no celular (`alert-dialog.tsx:98`). Com mais de um provedor, acrescentar `sm:flex-wrap`.
- O painel chama `useSignInProviders().isPending` só para a conta sem senha decidir entre botão desabilitado e aviso.
- O comentário de `ConfirmEmailDataRights.tsx:13-17` fica falso. Reescrever: o painel recebe o usuário do Firebase porque `GET /account`
  recusa conta não confirmada.

## 11. Revisão pós-implementação

N/A nesta etapa.

## 12. Pós-entrega e documentação (ponto g)

Sem env, índice, regra ou webhook. Nenhuma pendência de infraestrutura.

| Documento | O que fica falso ou incompleto |
|---|---|
| `docs/SECURITY.md:16` | diz que a prova social serve para definir senha; passa a servir também para a exclusão, e é obtida em uma instância isolada |
| `docs/SECURITY.md:11` | a senha atual é conferida na exclusão só para conta com senha |
| `docs/SECURITY.md:15` | acrescentar que a prova não abre sessão na API. A frase sobre exigir login novo para ligar e desligar o fator continua certa |
| `docs/SECURITY.md:55` | acrescentar que conta sem senha confirma pelo provedor |
| `docs/PRE-PRODUCTION.md:1880` | "antes de pedir a senha" vira "antes de conferir a senha ou o login no provedor" |
| `docs/PRE-PRODUCTION.md:2015-2026` | a declaração de limites passa a citar a exclusão |
| `docs/PRE-PRODUCTION.md:602-604` | já é falso hoje: a conta não confirmada exporta e exclui pela tela de confirmação. Corrigir junto |

`docs/SECURITY.md:8`, `docs/ROPA.md` e a política da landing (`apps/web/pages/legal/index.ts`) continuam verdadeiros. As lacunas em
`specs/reference/AUDIT.md:528, 3892, 4441`, o `BACKLOG.md` e o `CHANGELOG.md` mudam no `/spec --close`.

## 13. Decisões tomadas

O plano foi feito dentro de um ciclo do board, sem ninguém para responder.

| # | Decisão | Regra | Tipo |
|---|---|---|---|
| D1 | Reautenticar em instância isolada do Firebase Auth, em vez de pedir o código ou fixar o token antigo | `least_impact` | técnica |
| D2 | Conta com segundo fator confirma só pelo provedor, sem digitar o código de novo, como a conta com senha já faz | `repo_pattern` | produto |
| D3 | A correção entra na função compartilhada e conserta também definir senha | `policy` ("Corrigir na raiz") | técnica |
| D4 | Um botão por provedor vinculado e ligado. Definir senha usa só o primeiro, mas quem perdeu o acesso a ele ficaria sem saída nesta tela | `spec` | produto |
| D5 | Corpo como união estrita, com o nome `reauthIdToken` e sem código de erro novo | `repo_pattern` | técnica |
| D6 | Conta com senha que manda só a prova é recusada na API, e não só na tela | `spec` | técnica |
| D7 | Conta social sem e-mail exclui. O e-mail do provedor não é usado para varrer registros | `least_impact` | técnica |
| D8 | A tela de confirmação de e-mail entra no escopo, porque a conta social não verificada cairia no campo de senha | `spec` (item 1 do corte) | produto |
| D9 | O texto do aviso de "não suportado" não muda | `spec` | produto |
| D10 | Os textos de `ACCOUNT_REAUTH_INVALID`, `ACCOUNT_DELETION_REAUTH_UNSUPPORTED` e do aviso de desvincular senha mudam, porque ficariam errados | `policy` ("Defeito encontrado no caminho, corrija") | produto |
| D11 | A API não confere se o provedor está ligado no fork | `repo_pattern` | técnica |
| D12 | Recusa de prova com 400 | `repo_pattern` | técnica |
| D13 | Enquanto a lista de provedores carrega, o botão aparece desabilitado | `least_impact` | produto |
| D14 | Nenhum teste com emulador; o pop-up é medido em browser no `/test` | `policy` | técnica |

## 14. Perguntas em aberto

Nenhuma impede a implementação. A decisão aplicada está em cada item.

1. **O aviso restante deve continuar sugerindo "defina uma senha"?** Definir senha também pede login pelo provedor. Se o fork o desligou no
   console do Firebase, esse caminho falha; se só tirou o botão do login, funciona. Aplicado: manter o texto, como a spec pede.
2. **Conta com segundo fator deve digitar o código para excluir?** Aplicado: não. Exigir só da conta social seria mais rígido que o fluxo por
   senha. Se a resposta for sim, deve valer para os dois e vira outra tarefa.

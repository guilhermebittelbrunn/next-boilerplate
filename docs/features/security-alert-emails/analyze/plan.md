# Avisos de segurança da conta por e-mail: análise e blueprint

Spec: `specs/features/security-alert-emails.md`. Branch: `feat/security-alert-emails`.

Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/` e `routes/` é `apps/api/app/(routes)/`.

# Etapa 1: análise

## 1. Contexto e escopo

A pessoa passa a receber um e-mail quando a senha, um método de login ou o segundo fator muda, quando um código de
recuperação é usado e quando a conta é acessada de um par navegador + sistema que ainda não apareceu nela.

**Entra:** os sete itens do corte da spec.

**Fica fora:** IP e localização, encerrar sessão pelo e-mail, bloqueio de acesso, preferência para desligar, aviso ao
gerar novos códigos de recuperação e aviso de mudança feita por admin. Também não entram as dívidas listadas em
"Achados fora do escopo".

| Área | Impacto |
|---|---|
| `packages/internationalization` | ramo `securityAlert` nos textos de e-mail, nos 3 idiomas |
| `packages/email` | um template com variações e os previews |
| `apps/api` | envio em 8 rotas, dois campos no documento `session`, verificação de dispositivo novo |
| `packages/sdk`, `apps/app`, `apps/web` | nenhum |
| Env, rules, índice | nenhum novo |

Vale igual em `subscription` e `simple`, para conta comum e admin, sem depender de plano.

## 2. O que já existe e será reaproveitado

| Peça | Onde | Uso aqui |
|---|---|---|
| `sendEmail`, que devolve resultado em vez de lançar | `packages/email/index.ts:89` | envio e log da falha do provedor, sem endereço |
| `isEmailEnabled` sem `server-only` | `packages/email/enabled.ts` (já usado em `(shared)/lib/email-verification-code.ts:7`) | decidir antes de agendar |
| Aviso estático com título, corpo e conselho | `packages/email/templates/email-change-notice.tsx` | base visual do template |
| Variações por chave na copy | `packages/email/templates/action-link.tsx` | um template para todos os eventos |
| `ActionButton` com o endereço em texto | `packages/email/components/action-button.tsx` | botão do aviso |
| `lifecycleEmailLocale(profile)` | `(shared)/lib/lifecycle-emails.ts:75` | idioma |
| `after()` e entrega que nunca lança | `(shared)/lib/lifecycle-email-delivery.ts:69`, `routes/auth/password/reset-request/route.ts:27` | enviar depois da resposta |
| Claim em transação | `(shared)/repositories/user.repository.ts:247` | enviar uma vez só |
| `requiresEmailCodeVerification` | `(shared)/lib/email-verification-code.ts:38` | não escrever a endereço nunca confirmado |
| Campo "exigido" e campo "cumprido" separados | `secondFactorRequired` e `secondFactorVerifiedAt`, `(shared)/repositories/session.repository.ts:139-143` | mesma forma para a verificação de dispositivo |
| Trilha paginada por usuário, com índice existente | `(shared)/repositories/audit-event.repository.ts:226` | reconhecer confirmação repetida de vínculo |

## 3. Inventário dos eventos

| Evento | Rota | Momento de agendar | Destinatário |
|---|---|---|---|
| Troca de senha | `routes/account/password/route.ts` | depois do `updateUser` (`:59`), antes de encerrar as sessões | `ctx.user.email` |
| Primeira senha | `routes/account/password/set/route.ts` | depois do `updateUser` (`:73`) | `email` local (`:43-45`) |
| Redefinição por link | `routes/auth/password/reset/route.ts` | depois do `identityResetPassword` (`:30`) | `email` devolvido pelo toolkit |
| Método vinculado | `routes/account/sign-in-methods/linked/route.ts` | depois da auditoria (`:46`), sem repetir (ver §6) | `ctx.user.email` |
| Método desvinculado | `routes/account/sign-in-methods/[id]/route.ts` | logo depois do `updateUser` que desvincula | `ctx.user.email` lido antes |
| Segundo fator ligado | `routes/account/second-factor/enable/route.ts` | depois do `enable` bem-sucedido (`:73-93`) | `ctx.user.email` |
| Segundo fator desligado | `routes/account/second-factor/disable/route.ts` | depois do `disable` bem-sucedido (`:40-52`) | `ctx.user.email` |
| Código de recuperação usado no login | `routes/auth/second-factor/verify/route.ts` | dentro do `via === "recovery"` (`:82`), antes de `findByReferenceId` | `credential.user.email` |
| Dispositivo novo | `(shared)/lib/session-tracker.ts` | ver §5 | Auth, lido na hora |

Três cuidados:

- Desvincular a senha faz o Firebase apagar o e-mail da conta, e a rota o repõe em seguida. Ler o endereço de novo no
  Auth depois do unlink pode devolver vazio. Use o snapshot de `ctx.user`.
- As rotas de senha e de unlink respondem erro quando a revogação das sessões falha, embora a credencial já tenha
  mudado. O aviso precisa ser agendado antes desses retornos.
- No login com código de recuperação, o código já foi gasto quando a rota lê o perfil. Se essa leitura lançar, um aviso
  agendado depois dela se perde. Agende antes e deixe `deliverSecurityAlert` ler o perfil.

**Outros caminhos verificados.** `PUT /users/[id]` só altera tipo, nome e bloqueio
(`(shared)/validation/user-admin.schema.ts`). As rotas de confirmação de e-mail e de troca de e-mail conferem o tipo do
código e não aceitam um código de redefinição. Nenhum webhook altera credencial.

**O que a API não enxerga**, e portanto não gera aviso:

- quem chama o SDK do Firebase direto do cliente (`linkWithCredential`, `updatePassword`), limite já declarado em
  `docs/PRE-PRODUCTION.md`, "o que o vínculo de métodos de login não alcança";
- o vínculo que o Firebase faz sozinho no primeiro login social de uma conta existente com o mesmo e-mail;
- o operador que apaga `userSecondFactor/<uid>` no console.

## 4. Dados (Firestore)

Coleção `session`, documento `<uid>_<auth_time>`. Dois campos novos:

| Campo | Tipo | Escrito por | Por quê |
|---|---|---|---|
| `newDeviceCheckRequired` | `true` ou ausente (DTO: `boolean`, padrão `false`) | `createSeen`, só com e-mail configurado; nunca como `false` | separa sessões criadas depois da entrega das antigas |
| `newDeviceCheckedAt` | instante ou ausente (DTO: `string \| null`) | só a transação do claim | impede segundo aviso da mesma sessão |

`createSeen` grava com `merge` e pode chegar atrasado, em paralelo com outra requisição. Por isso ele não toca em
`newDeviceCheckedAt`.

Sem coleção, índice ou rule nova. `listByUid` (`session.repository.ts:82`) usa o índice automático de campo único. O
expurgo da conta já apaga a coleção inteira. A exportação escolhe os campos da sessão por nome
(`(shared)/lib/account-export.ts:116`) e não muda: os dois campos novos são controle interno.

## 5. Dispositivo novo

### De onde vem o user agent

`packages/sdk/src/client/sessionAuthority.ts:53-64` e `sessionSummary.ts:23` repassam o user agent do navegador, a
partir de `packages/auth/session-routes.ts` e de `apps/app/proxy.ts:220-223`. As chamadas do `apiClient` feitas em RSC
chegam com o do Node, que `describeUserAgent` (`(shared)/lib/user-agent.ts:52`) reduz a `null`. A primeira requisição
de uma sessão, portanto, pode vir com ou sem dispositivo.

### Regra

A verificação é devida quando todas valem:

1. a sessão está ativa (nem encerrada, nem devendo o segundo fator);
2. a requisição atual traz dispositivo reconhecido;
3. `newDeviceCheckRequired` é `true` e `newDeviceCheckedAt` é `null`;
4. o e-mail está configurado.

Há dois pontos de disparo em `session-tracker.ts`: no fim de `recordNewSession`, se `createSeen` gravou e o resultado é
`"active"`; e no caminho de sessão conhecida de `trackSession`. O segundo cobre o dispositivo que chega depois e a
sessão liberada pelo segundo fator. A requisição só agenda; o resto roda em `after()`:

1. `claimNewDeviceCheck(uid, sessionKey, at)` numa transação. Quem perde termina ali.
2. `listByUid(uid)`, tirando a própria sessão.
3. Sobram as sessões com `browser` preenchido que chegaram a acessar a conta (`reachedAccount`, no blueprint).
   Encerradas contam.
4. Nenhuma sobrou: primeiro acesso, sem aviso.
5. Alguma tem o mesmo `browser` e o mesmo `os` (`null` igual a `null`): sem aviso. O tipo de aparelho não entra.
6. Caso contrário, lê a conta no Auth e o perfil. Não envia se a conta está desativada, sem e-mail ou com
   `requiresEmailCodeVerification` verdadeiro. Envia nos demais casos.

O horário do aviso é o do login (`sessionKey` em segundos), não o da verificação, que pode ocorrer bem depois.

### Casos

| Situação | Resultado |
|---|---|
| Primeiro acesso após o cadastro | sem aviso |
| Conta antiga, sem sessão com dispositivo | sem aviso no primeiro login |
| Conta antiga, com sessões registradas | o próximo login é comparado com elas |
| Sessão aberta antes do deploy | nunca é avaliada: falta `newDeviceCheckRequired` |
| Janela anônima ou navegador atualizado | mesmo par, sem aviso |
| Login depois de trocar ou redefinir a senha, no mesmo navegador | sem aviso; revogar não apaga o documento |
| Navegador não reconhecido | sem aviso, por ser indistinguível dos servidores do front |
| Senha certa e segundo fator pendente | sem aviso até o código ser aceito; a sessão pendente não vira "conhecida" |
| Sessão já coberta por "encerrar as outras" | sem aviso e não vira "conhecida" |
| Requisições paralelas da mesma sessão | um aviso, pela transação |
| Personificação | `trackSession` recebe o uid de quem age (`resolve-api-actor.ts:83`); o titular não recebe nada |
| Dois primeiros logins simultâneos em aparelhos diferentes | zero, um ou dois avisos; aceito |

### Garantia e custo

O claim vem antes do envio, então cada sessão gera no máximo um aviso. Se a leitura ou o envio falhar depois do claim,
o aviso se perde e fica um log. Devolver o claim faria cada requisição tentar de novo durante uma queda do provedor.

| Momento | Custo extra |
|---|---|
| Requisição de sessão já verificada | nenhum |
| Um login | 1 leitura e 1 escrita na transação, mais uma leitura por sessão da conta |
| Login que gera aviso | mais uma leitura no Auth e uma do perfil |

`listByUid` não tem limite e a coleção não expira. O tracker já paga essa leitura em todo login (`:54`); este plano
a repete uma vez, fora da resposta. Limitar a consulta poderia deixar de fora o próprio dispositivo conhecido.

## 6. Regras do envio

- **Não atrasa nem impede.** A rota chama `scheduleSecurityAlert`, que usa `after()`. Leitura de perfil, idioma,
  renderização e provedor rodam depois da resposta, com `try/catch`.
- **Idioma.** Se a leitura do perfil falhar, o aviso sai no idioma padrão.
- **Sem e-mail configurado.** `isEmailEnabled()` é consultado antes de agendar. Sem isso, `sendEmail` gravaria
  `skipped … not-configured` a cada evento.
- **Log.** Falha do provedor já é registrada por `sendEmail`. Exceção inesperada vira
  `logEvent("email", "security-alert-failed", { requestId, kind })`. Nenhum log leva endereço, nome, uid ou mensagem de
  erro.
- **Horário.** UTC, escrito como UTC, com `Intl.DateTimeFormat`. O header `x-user-timezone` é de quem agiu e pode ser o
  invasor; usá-lo revelaria a região dele, que a spec deixou fora. Ele também não existe na redefinição.
- **Links.** O botão vai para `/{locale}/account?tab=security` (admin: `/{locale}/admin/account?tab=security`), onde
  estão sessões, métodos e segundo fator. Quem não consegue mais entrar tem um link para `/{locale}/forgot-password`.
  Sem `NEXT_PUBLIC_APP_URL` o e-mail sai sem links. Nenhum link leva token.
- **Vínculo repetido.** `POST .../linked` pode ser chamado em laço e hoje audita todas as vezes. Um e-mail por chamada
  encheria a caixa do titular e gastaria a cota do Resend, que também paga os códigos de cadastro. Em `after()`, lê a
  última página da trilha da conta (50 eventos), acha o próprio evento pelo `requestId` e olha o evento de vínculo ou
  desvínculo anterior do mesmo provedor. Se for vínculo, não envia. Se a leitura falhar ou o próprio evento não
  aparecer, envia. O proxy da API gera o `requestId` (`apps/api/proxy.ts:213`), então o cliente não o controla.
- **Sem teto por conta.** Quem invade poderia esgotar o teto para calar o aviso que importa. Os outros eventos exigem
  senha atual, código válido ou login recente, e os de dispositivo são limitados pelos pares que `user-agent.ts`
  reconhece.

## 7. Autorização e segurança

Nenhuma rota nova e nenhum guard alterado. As rotas de conta já recusam personificação. O destinatário vem sempre do
Firebase Auth ou do código de redefinição, nunca do corpo da requisição. A resposta da redefinição não muda, com ou sem
conta e com ou sem e-mail. `error.code` novo: nenhum.

## 8. Front, SDK, SEO e pagamentos

N/A. A aba Segurança, o redirecionamento de login que preserva caminho e query, e a tela de recuperar senha já existem.

A única superfície visual é o e-mail. Propósito: ler e agir. O título com o que mudou vence a tela; depois vêm quando, o
conselho e o botão. Segue `email-change-notice.tsx`, sem componente novo e sem animação. Não há tela nova para a
`hallmark` nem para `/impeccable audit`.

## 9. Decisões

Não há perguntas em aberto. A coluna "Visível" marca o que a pessoa percebe.

| # | Decisão | Regra | Visível |
|---|---|---|---|
| 1 | Redefinição gera só o e-mail; a ausência na trilha vira achado. Auditar pediria ação nova no SDK, e a spec diz "nenhum" | spec | não |
| 2 | O aviso sai se a credencial mudou, mesmo que a revogação das sessões falhe | least_impact | sim |
| 3 | Um e-mail por evento. Desligar o segundo fator com código de recuperação avisa só o desligamento, como a trilha | repo_pattern | sim |
| 4 | Desvincular a senha usa o aviso de método desvinculado | spec | sim |
| 5 | Confirmação repetida do mesmo vínculo não gera novo e-mail | least_impact | sim |
| 6 | Sem teto de avisos por conta | least_impact | não |
| 7 | Dispositivo é o par navegador + sistema; tipo de aparelho e versão ficam fora | spec | sim |
| 8 | Com segundo fator, o aviso só sai depois do código aceito | repo_pattern | sim |
| 9 | No máximo um aviso por sessão; falha no envio não é repetida | least_impact | não |
| 10 | Conta com e-mail nunca confirmado não recebe aviso de dispositivo | repo_pattern | sim |
| 11 | Horário em UTC, identificado no texto | least_impact | sim |
| 12 | Botão para a aba Segurança e link para recuperar a senha | spec | sim |
| 13 | Navegador não reconhecido não gera aviso | least_impact | sim |
| 14 | Admin também recebe os avisos da própria conta | repo_pattern | sim |

## 10. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Troca, definição e redefinição de senha geram um aviso**
  Cada operação concluída envia um e-mail ao endereço da conta, com texto próprio. Senha atual errada, código de
  redefinição inválido ou `ACCOUNT_UPDATE_FAILED` não enviam nada.

- [ ] **O aviso de senha sai mesmo quando encerrar as sessões falha**
  A senha já mudou, então o titular precisa saber. A rota continua respondendo o mesmo erro de hoje e o e-mail sai uma
  vez.

- [ ] **Vincular e desvincular um método geram um aviso com o nome do método**
  O texto traz Google, GitHub, Microsoft ou Senha. Desvincular a senha envia ao endereço que a conta tinha antes. Tentar
  remover o último método (`ACCOUNT_SIGN_IN_METHOD_LAST`) não envia.

- [ ] **Repetir a confirmação do mesmo vínculo não repete o e-mail**
  Dez `POST /account/sign-in-methods/linked` seguidos, ou em paralelo, para o mesmo provedor resultam em um e-mail.
  Desvincular e vincular de novo gera avisos novos.

- [ ] **Ligar e desligar o segundo fator geram um aviso cada**
  Código errado não envia. Desligar com um código de recuperação envia só o aviso de desligamento.

- [ ] **Usar um código de recuperação no login gera um aviso**
  Entrar com o código do aplicativo não gera esse aviso. Código de recuperação inválido também não.

- [ ] **Acesso de navegador e sistema ainda não vistos gera um aviso**
  O e-mail diz o navegador e o sistema. Entrar de novo pelo mesmo par, inclusive em janela anônima ou depois de encerrar
  a sessão, não gera outro. Várias requisições paralelas no login geram um só.

- [ ] **O primeiro acesso não gera aviso**
  Vale para a conta recém-criada e para a conta antiga sem sessão com dispositivo. Sessão aberta antes da entrega segue
  em uso sem gerar aviso.

- [ ] **Segundo fator pendente não conta como acesso**
  Com a senha certa e o desafio sem resposta, nada é enviado e o par não passa a ser conhecido. Depois do código aceito,
  o aviso sai.

- [ ] **O texto diz o que mudou, quando e o que fazer, no idioma da pessoa**
  O idioma é o das preferências, depois o do cadastro, depois o padrão. O horário vem em UTC e identificado. Não há IP,
  localização, token nem marcador de texto sem preencher.

- [ ] **Os links levam à tela certa**
  O botão abre a aba Segurança da conta; deslogada, a pessoa faz login e volta para ela. O admin cai na conta do painel
  admin. O segundo link abre a recuperação de senha.

- [ ] **Provedor fora do ar não afeta a operação**
  Com o provedor respondendo erro, a rota devolve o mesmo status e corpo de antes, sem esperar o envio. O log não traz
  endereço nem nome.

- [ ] **Sem e-mail configurado, nada muda**
  As operações funcionam, nenhum envio é tentado, nenhum log novo aparece e o documento de sessão não ganha campo.

- [ ] **Personificar não avisa o titular**
  O admin que entra como outra pessoa não gera aviso para ela.

## 11. Testes

| Nível | O que prova |
|---|---|
| Unitário, `packages/email` | todas as variações nos 3 idiomas, sem marcador pendente, com e sem links, com e sem sistema, horário em UTC |
| Puro | `isUnseenDevice`: vazio, mesmo par, só navegador igual, `os` nulo, sessão pendente, sessão encerrada |
| Lib com mocks | `security-alerts`: desligado não chama `after`; perfil que falha usa o idioma padrão; link de admin; exceção não sobe; log sem dado pessoal |
| Lib com mocks | `new-device-alert`: claim perdido, primeiro acesso, conta desativada, sem e-mail, não confirmada |
| Lib com mocks | `sign-in-method-link-alert`: primeira vez, repetido, desvínculo no meio, par paralelo, leitura que falha |
| Lib com mocks | `session-tracker`: agenda na criação e no dispositivo tardio; não agenda se encerrada, pendente, antiga, já verificada ou sem dispositivo |
| Rota com mocks | cada rota agenda o evento certo no sucesso e nada nas recusas; senha e redefinição agendam com a revogação falhando |
| Emulador | só o claim: duas chamadas simultâneas têm um vencedor, e um `createSeen` atrasado não reabre a verificação. Mock não reproduz transação nem `merge` |

Testes existentes a ajustar:

- `packages/email/__tests__/emailCopy.test.ts` (conjunto de marcadores conhecidos), `previews.test.tsx`
  (`distinctiveCopy`) e `templates.test.tsx` (lista por posição; acrescente no fim).
- Em `apps/api/__tests__`, mock de `@/(shared)/lib/security-alerts` em `accountAuditTrail`, `accountPasswordRoute`,
  `accountPasswordSetRoute`, `accountSecondFactorRoutes`, `accountSignInMethodsRoute`, `authPasswordReset` e
  `authSecondFactorVerifyRoute`.
- Mock de `@/(shared)/lib/new-device-alert` em `sessionTracker`, `sessionTrackerSecondFactor`, `selectActiveSessions`,
  `resolveApiActorSession` e `secondFactorPendingGuards`.
- Campos novos nas fixtures de `SessionRecord`: `accountSessionsRoute`, `secondFactorPendingGuards`,
  `selectActiveSessions`, `sessionTracker`, `sessionTrackerSecondFactor` e `userSecondFactorRepository`.

## 12. O que o `/test` percorre

**Ambiente.** Emuladores e um servidor local no lugar da Resend, apontado por `RESEND_BASE_URL`, como em
`docs/features/lifecycle-emails/test/report.md:185`. Ele grava destinatário, assunto e HTML e responde 200 ou 401. O
token pode ser fictício. O segundo fator precisa de `AUTH_SECOND_FACTOR_KEY` gerada na hora. Nenhum desses valores vai
para o relatório.

1. Disparar os oito eventos de credencial e conferir um e-mail por evento, destinatário, assunto e idioma.
2. Cadastro e primeiro login: nenhum aviso. Outro login com o mesmo user agent: nenhum. Login com
   `agent-browser` em outro user agent: um. Repetir com o segundo: nenhum.
3. Conta com segundo fator em navegador novo: nada antes do código, um aviso depois.
4. Provedor em 401: operações concluem com o mesmo status. Comparar o tempo de resposta do login com o provedor lento.
5. Sem `RESEND_*`: nenhum envio, nenhum log, sessão sem campo novo.
6. Personificação: nenhum aviso ao titular.
7. Dez `POST .../linked` repetidos: um e-mail. O emulador do Auth permite criar o vínculo sem popup.
8. Abrir os links capturados, logado e deslogado, como comum e como admin.
9. Preview em `pnpm --filter email dev` (3003), em pt-br, en e es, com 1280 e 375 px. As variações que não têm preview
   são vistas pelo HTML capturado. O e-mail tem tema claro fixo.

Entrega numa caixa real fica fora: depende de domínio verificado.

# Etapa 2: blueprint

## 13. Textos (`packages/internationalization/translations/packages/email/index.ts`)

Mesma árvore nos 3 idiomas. Texto em pt-br; en e es seguem o tom dos vizinhos (`emailChangeNotice`).

```ts
securityAlert: {
    title: "Olá, {name}",
    occurredAt: "Quando: {when} (UTC)",
    advice: "Se foi você, não precisa fazer nada. Se não foi, revise os acessos da conta e troque sua senha agora.",
    cta: "Revisar a segurança da conta",
    lostAccess: "Não consegue entrar?",
    resetPassword: "Redefina sua senha",
    methods: {
        password: "Senha",
        google: "Google",
        github: "GitHub",
        microsoft: "Microsoft",
    },
    events: {
        passwordChanged: {
            subject: "Sua senha em {brand} foi trocada",
            preview: "A senha da sua conta em {brand} foi trocada",
            body: "A senha da sua conta foi trocada.",
        },
        passwordSet: { /* "Uma senha foi definida na sua conta em {brand}" */ },
        passwordReset: { /* "Sua senha em {brand} foi redefinida": por um link enviado a este e-mail */ },
        signInMethodLinked: { /* body com {method} */ },
        signInMethodUnlinked: { /* body com {method} */ },
        secondFactorEnabled: { /* … */ },
        secondFactorDisabled: { /* avisa que a conta volta a pedir só o primeiro passo */ },
        recoveryCodeUsed: { /* o código usado não vale mais */ },
        newDevice: {
            subject: "Novo acesso à sua conta em {brand}",
            preview: "Sua conta em {brand} foi acessada de um navegador novo",
            body: "Sua conta foi acessada pelo {browser} no {os}, uma combinação que ainda não tinha aparecido nela.",
            bodyWithoutOs: "Sua conta foi acessada pelo {browser}, que ainda não tinha aparecido nela.",
        },
    },
},
```

As três variações de senha não dizem que as sessões foram encerradas: o aviso sai mesmo quando a revogação falha.

## 14. Template (`packages/email/templates/security-alert.tsx`)

```ts
export type SecurityAlertEvent =
    | { kind: "passwordChanged" | "passwordSet" | "passwordReset" }
    | { kind: "signInMethodLinked" | "signInMethodUnlinked"; providerId: string }
    | { kind: "secondFactorEnabled" | "secondFactorDisabled" | "recoveryCodeUsed" }
    | { kind: "newDevice"; browser: string; os: string | null };

export type SecurityAlertData = {
    readonly name: string;
    readonly event: SecurityAlertEvent;
    /** ISO instant. */
    readonly occurredAt: string;
    readonly accountUrl?: string;
    readonly resetPasswordUrl?: string;
};

const formatWhen = (locale: Locale, iso: string) =>
    new Intl.DateTimeFormat(locale, {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "UTC",
    }).format(new Date(iso));
```

- `id: "security-alert"`. O `subject` usa `copy.securityAlert.events[data.event.kind].subject`.
- `password`, `google.com`, `github.com` e `microsoft.com` mapeiam para `methods`; id desconhecido aparece cru, como na
  tela de conta.
- Ordem no corpo: título, o que mudou, quando, conselho em destaque, botão e linha de recuperar senha com link.
- Arquivos: o template, `previews/security-alert.en.tsx`, `previews/security-alert.es.tsx` e
  `securityAlertPreviewData` em `preview-data.ts`, com `newDevice`, a variação mais longa.

## 15. Envio (`(shared)/lib/security-alerts.ts`)

```ts
type SecurityAlertInput = {
    uid: string | null;            // null na redefinição, até resolver pelo e-mail
    to: string | null | undefined;
    name: string | null | undefined;
    event: SecurityAlertEvent;
    occurredAt?: Date;
    /** Perfil já carregado pela rota; sem ele, é lido depois da resposta. */
    profile?: UserDTO | null;
    requestId: string | null;
};

export async function deliverSecurityAlert(input: SecurityAlertInput): Promise<void>; // nunca lança
export function scheduleSecurityAlert(input: SecurityAlertInput): void {
    if (!(isEmailEnabled() && input.to)) return;
    const occurredAt = input.occurredAt ?? new Date();
    after(() => deliverSecurityAlert({ ...input, occurredAt }));
}
```

`deliverSecurityAlert` resolve o perfil (`userRepository.findByReferenceId(uid)`, com falha virando `null`), escolhe o
idioma, monta os links por `profile.type` e chama `sendEmail`. `name` cai para o endereço, como nas boas-vindas.

Na redefinição a rota só tem o e-mail. `deliverSecurityAlert` com `uid: null` faz `getUserByEmail(to)` para obter nome e
uid; se falhar, envia no idioma padrão com o endereço no lugar do nome. A rota agenda logo após o
`identityResetPassword` e o bloco que revoga as sessões fica como está.

## 16. Vínculo sem repetição (`(shared)/lib/sign-in-method-link-alert.ts`)

```ts
/** Eventos do mais novo para o mais antigo. */
export function isRepeatedLink(events: AuditEventDTO[], providerId: string, requestId: string): boolean {
    const sameMethod = events.filter(
        (event) =>
            (event.action === AuditAction.ACCOUNT_SIGN_IN_METHOD_LINK ||
                event.action === AuditAction.ACCOUNT_SIGN_IN_METHOD_UNLINK) &&
            event.changedFields.includes(providerId)
    );
    const own = sameMethod.findIndex((event) => event.requestId === requestId);
    return (
        own !== -1 &&
        sameMethod[own + 1]?.action === AuditAction.ACCOUNT_SIGN_IN_METHOD_LINK
    );
}
```

`scheduleSignInMethodLinkedAlert(input)` consulta `isEmailEnabled()` e `to`, e em `after()` chama
`auditEventRepository.listPage({ userId: profile.id }, { limit: 50, cursorId: null })` antes de
`deliverSecurityAlert`. Olhar só o evento anterior ao próprio faz
chamadas paralelas resultarem em um envio. Consultar a trilha antes de gravar não garantiria isso.

## 17. Sessão e dispositivo

`(shared)/mappers/session.mapper.ts`: os dois campos em `SessionRecord`, `toDTO` e na lista de `toPersistence`.

`(shared)/repositories/session.repository.ts`:

```ts
// SessionSeenInput
newDeviceCheckRequired: boolean;

// createSeen, ao lado de secondFactorRequired
...(input.newDeviceCheckRequired ? { newDeviceCheckRequired: true } : {}),

claimNewDeviceCheck(uid: string, sessionKey: string, at: Date): Promise<boolean> {
    return this.db.runTransaction(async (tx) => {
        const session = await this.findInTransaction(tx, uid, sessionKey);
        if (!session?.newDeviceCheckRequired || session.newDeviceCheckedAt || session.revokedAt) {
            return false;
        }
        tx.update(this.ref(uid, sessionKey), { newDeviceCheckedAt: at });
        return true;
    });
}
```

`(shared)/lib/new-device-alert.ts`:

```ts
function reachedAccount(session: SessionRecord): boolean {
    if (session.newDeviceCheckedAt !== null) return true;
    const owesSecondFactor =
        session.secondFactorRequired && session.secondFactorVerifiedAt === null;
    return !(session.newDeviceCheckRequired || owesSecondFactor);
}

export function isUnseenDevice(device: DeviceDescription, others: SessionRecord[]): boolean {
    const known = others.filter((s) => s.browser !== null && reachedAccount(s));
    return (
        known.length > 0 &&
        !known.some((s) => s.browser === device.browser && s.os === device.os)
    );
}

export function scheduleNewDeviceCheck(input: {
    uid: string;
    sessionKey: string;
    device: DeviceDescription;
    requestId: string | null;
}): void; // isEmailEnabled() e after(); falha vira logEvent("email", "new-device-check-failed", { requestId })
```

`(shared)/lib/session-tracker.ts`:

- `SessionTrackInput` ganha `requestId?: string | null`, preenchido em `resolve-api-actor.ts:83` com
  `requestIdFrom(req)`.
- `recordNewSession` passa `newDeviceCheckRequired: isEmailEnabled()` (de `@repo/email/enabled`) e agenda se o
  `createSeen` gravou, `device` não é nulo e o resultado é `"active"`.
- `trackSession`, na sessão conhecida, agenda se `device` não é nulo e
  `record.newDeviceCheckRequired && !record.newDeviceCheckedAt`. O dispositivo comparado é o da requisição, porque um
  `createSeen` atrasado pode ter gravado `null` no documento.

O caminho quente continua com uma leitura. O agendamento não muda o retorno de `trackSession`.

## 18. Mudança nas rotas

```ts
// routes/account/password/route.ts, logo depois do updateUser
scheduleSecurityAlert({
    uid: ctx.user.uid,
    to: ctx.user.email,
    name: ctx.user.displayName,
    profile: ctx.subjectProfile,
    event: { kind: "passwordChanged" },
    requestId: requestIdFrom(req),
});
```

As demais rotas de conta seguem a mesma forma, no ponto indicado na §3. `requireOwnAccountApi` (senha e segundo fator,
aberto ao admin) e `requireCommonPanelApi` (métodos de login) entregam o mesmo `ctx.user` e `ctx.subjectProfile`
(`apps/api/app/(guards)/common-panel.ts:21`). Payload, resposta e status não mudam.

## 19. Documentação

| Arquivo | Mudança |
|---|---|
| `docs/SECURITY.md` | item novo depois de "Troca de e-mail": eventos, regra do dispositivo, UTC, ausência de token e limites da §3 e da §5 |
| `docs/ROPA.md` §2 | os dois campos da sessão e a finalidade de comparar navegador e sistema para avisar o titular |
| `docs/ROPA.md` §4 | avisos de segurança entre os e-mails de conta: navegador, sistema, método e horário no corpo |
| `docs/SUBPROCESSORS.md` (linha da Resend) | avisos de segurança na lista de conteúdos e o novo ponto de chamada |
| `docs/PRE-PRODUCTION.md` §3 | conferir um aviso real no ciclo de entrega e contar os avisos na cota |
| `docs/PRE-PRODUCTION.md`, declaração do vínculo | o caminho fora do produto também não gera aviso por e-mail |
| `docs/FORKING.md` §7.1 | com a Resend configurada, os avisos ficam ligados, sem variável própria |

Não editar agora: `specs/reference/AUDIT.md:4429`, que lista o tema como descartado, e o `CHANGELOG`. Os dois são do
`/spec --close`. Só testes fixam a quantidade de templates; nenhum documento faz isso.

## 20. Ordem e commits

O template depende dos textos, então a tradução vem primeiro, ao contrário da ordem usual.

| # | Commit | Conteúdo |
|---|---|---|
| 1 | `feat(internationalization): add security alert email copy` | textos nos 3 idiomas |
| 2 | `feat(email): add security alert template` | template, previews, dados de preview, testes do pacote |
| 3 | `feat(api): add security alert delivery` | `security-alerts.ts` e teste |
| 4 | `feat(api): notify password changes by email` | troca, definição e redefinição, com testes |
| 5 | `feat(api): notify sign-in method changes by email` | `linked`, `[id]`, `sign-in-method-link-alert.ts`, testes |
| 6 | `feat(api): notify second factor changes by email` | ligar, desligar, verificar, testes |
| 7 | `feat(api): notify sign-ins from an unseen browser and system` | mapper, repositório, tracker, `new-device-alert.ts`, `resolve-api-actor.ts`, testes e emulador |
| 8 | `docs: describe account security alert emails` | os arquivos da §19 |
| 9 | `docs(features): security-alert-emails` | artefatos |

Gates: `pnpm turbo run lint typecheck test test:emulator` (o último pede JDK 21). Os comentários do código não citam
este plano nem a spec.

## 21. Infraestrutura

Nada novo é obrigatório. Para os avisos saírem em produção valem os itens que já existem: Resend com domínio verificado
(`PRE-PRODUCTION.md` §3), `NEXT_PUBLIC_APP_URL` na `api` para os links e o índice composto de `auditEvent` publicado.
Sem o índice, a trilha não pode ser lida e a confirmação repetida de vínculo volta a gerar e-mail.

## 22. Achados fora do escopo

1. Redefinir a senha por link não entra na trilha de auditoria.
2. `createSeen` em paralelo pode gravar dispositivo nulo sobre um já registrado (`session.repository.ts:127-147`).
3. A coleção `session` não expira e `listByUid` não tem limite; o custo do login cresce com o histórico da conta.
4. `POST /account/sign-in-methods/linked` grava um evento de auditoria a cada repetição.

## 23. Onde o código difere da spec

- A spec diz que requisições feitas pelos servidores do front não trazem o dispositivo. Isso só vale para as chamadas do
  `apiClient` em RSC. A conferência de sessão e o proxy repassam o user agent do navegador (§5). O comentário em
  `session-tracker.ts:63` tem a mesma imprecisão. O desenho cobre os dois casos.
- A spec trata conta antiga sem dispositivo registrado como primeiro acesso, e o plano segue isso. Conta antiga com
  sessões já registradas é comparada com elas desde o primeiro login.

## Referências não lidas

As páginas do Clerk e do Supabase citadas na spec não foram abertas. O plano não depende delas.

# Plano: teto de e-mails de acesso por conta

Spec: [`specs/features/auth-email-send-cap.md`](../../../../specs/features/auth-email-send-cap.md) (aprovada no board). Branch:
`feat/auth-email-send-cap`. Tamanho: M.

Todos os caminhos sem prefixo abaixo partem de `apps/api/`.

## 1. Contexto

Três rotas enviam link de acesso por e-mail e nenhuma limita quantos envios uma conta recebe:

| Envio | Rota | Quem chama | Onde o envio acontece hoje |
|---|---|---|---|
| Redefinição de senha | `app/(routes)/auth/password/reset-request/route.ts:52-77` | qualquer visitante | em `after()`, `:22-50` |
| Login por link | `app/(routes)/auth/sign-in/email-link/request/route.ts:45-80` | qualquer visitante, com `EMAIL_LINK_SIGN_IN_ENABLED` | em `after()`, `:21-43` |
| Confirmação por link | `app/(routes)/auth/email-verification/send/route.ts:14-83` | a própria conta, com sessão | antes da resposta, `:47-71` |

O código de confirmação do cadastro já tem o limite que falta aqui: 60 s entre envios, 5 por hora e 20 em 24 horas,
decididos em transação (`(shared)/lib/email-verification-code.ts:139-207`,
`(shared)/repositories/email-verification-code.repository.ts:78-118`). A tarefa leva esse limite aos três links.

### Objetivos (corte de MVP da spec)

1. Contador por conta e por tipo de envio, com intervalo de 60 s, 5 envios por hora e 20 em 24 horas.
2. O limite vale sem `ARCJET_KEY` e resiste a pedidos simultâneos.
3. Resposta pública idêntica com ou sem envio.
4. Reenvio autenticado acima do limite responde `429` com código traduzido nos 3 idiomas e `Retry-After`.
5. Uma linha de log por corte, com o tipo de envio e sem o endereço.
6. Contador sem endereço em claro, apagado na exclusão pela pessoa e pelo admin.

### Fora de escopo

O que a spec já exclui: tela para o reenvio por link, remoção da rota de reenvio, troca de e-mail (`POST /account/email`),
limite por IP sem Arcjet, contato, cadastro, rotas `/api/*` da landing e captcha. Também ficam fora a política de TTL na
coleção nova e qualquer mudança nos limites do código de confirmação.

### Apps e pacotes

| Área | Impacto |
|---|---|
| `apps/api` | repositório, mapper e duas bibliotecas novas; três rotas; dois caminhos de exclusão; testes |
| `packages/internationalization` | um código em `apiErrors`, 3 idiomas |
| `docs/` | `ROPA.md`, `SECURITY.md`, `PRE-PRODUCTION.md` |
| `packages/sdk`, `apps/app`, `apps/web` | nenhum. Assinaturas e corpos de sucesso não mudam |

Não depende de plano, de `NEXT_PUBLIC_PRODUCT_MODE` nem de `NEXT_PUBLIC_APP_LAYOUT`. Sem env nova.

### Referências não lidas

As ferramentas de web desta sessão recusaram acesso (`WebFetch` e `WebSearch` sem permissão). Não reabri a página de
limites do Firebase, o guia de links do Admin SDK nem a cheat sheet da OWASP. O que depende delas está marcado como não
confirmado na seção 4.

## 2. Como a contagem funciona

### 2.1 Ordem dos passos

```
rotas públicas (tudo dentro do after):
  achar a conta e conferir elegibilidade → reservar o envio → gerar o link → enviar

reenvio autenticado (antes da resposta):
  sessão → configuração → e-mail já confirmado? → corpo → reservar o envio → gerar o link → enviar
```

- Endereço sem conta e conta inelegível para login por link param no primeiro passo. Nenhum dos dois cria documento.
- A reserva vem antes da geração. Um pedido cortado não chama `generatePasswordResetLink`, então não gasta cota do
  Firebase caso ela valha para o Admin SDK.
- No reenvio, corpo inválido responde `400` antes da reserva e não gasta o teto.
- No reenvio, a conta já veio da sessão (`resolveApiActor` devolve o `UserRecord`), então a busca por e-mail que
  `buildAuthActionLink` faz hoje deixa de ser necessária nessa rota.

### 2.2 `buildAuthActionLink` se divide em duas funções

Hoje ela busca a conta (`(shared)/lib/auth-action-links.ts:91-100`), aplica a elegibilidade (`:102-105`) e gera o link
(`:107-121`) numa chamada só. A reserva precisa entrar no meio e precisa do uid. Os três chamadores são exatamente as três
rotas desta tarefa (`reset-request/route.ts:29`, `email-link/request/route.ts:28`, `email-verification/send/route.ts:47`),
então a função pode sair sem deixar versão antiga:

- `findAuthActionAccount(kind, email)`: busca e elegibilidade. Devolve o `UserRecord` ou `null`.
- `mintAuthActionLink(kind, email, locale)`: geração. Devolve a URL ou `null`.

`buildEmailChangeLink` (`:154-192`) não muda.

### 2.3 Falha depois da reserva

O código do cadastro, quando a Resend recusa, zera `lastSentAt` e mantém as contagens por hora e por dia
(`email-verification-code.repository.ts:120-140`). Os links fazem igual: link recusado, exceção na geração ou e-mail não
aceito liberam os 60 s, e o envio continua contando nos dois tetos.

Nas rotas públicas isso pesa mais, porque a pessoa não fica sabendo da falha. Sem liberar o intervalo, a segunda tentativa
dela seria descartada em silêncio.

A liberação só age se `lastSentAt` ainda for o instante daquela reserva, para não apagar o intervalo de um envio posterior.
Se a própria liberação falhar, a API registra uma linha de log e o resultado original não muda.

Se a reserva falhar (Firestore fora do ar), nada é enviado. Nas rotas públicas o `catch` do `after()` registra a falha, como
hoje; no reenvio a exceção sobe, como já sobe na rota do código. Enviar sem conseguir contar abriria o teto.

### 2.4 Conta desativada e troca de e-mail

Conta desativada continua recebendo o link e consome o contador como qualquer outra. O login por link decidiu isso (D2 de
`docs/features/magic-link-sign-in/analyze/plan.md:854`) e há teste cobrindo
(`__tests__/authActionLinks.test.ts`, "mints a link for a disabled account").

Na troca de e-mail o uid não muda, então o contador acompanha a conta. O endereço novo herda o intervalo e o que já foi
gasto. Trocar de endereço não zera o teto.

## 3. Dados (Firestore)

Coleção nova `authEmailSend`, um documento por conta e tipo de envio, com id `<uid>_<tipo>`.

| Campo | Tipo gravado | No registro | Observação |
|---|---|---|---|
| `lastSentAt` | `Timestamp` ou `null` | `string \| null` | `null` depois de uma falha de envio |
| `sendWindowStartedAt` | `Timestamp` | `string \| null` | início da janela de 1 h |
| `sendsInWindow` | número | `number` | envios nessa janela |
| `dailyWindowStartedAt` | `Timestamp` | `string \| null` | início da janela de 24 h |
| `sendsInDailyWindow` | número | `number` | envios nessa janela |
| `createdAt`, `updatedAt`, `deletedAt` | padrão | padrão | `deletedAt` sempre `null`; a remoção é definitiva |

Os nomes repetem os do código de confirmação, o que deixa a mesma função pura avaliar os dois. O documento não guarda
endereço, nem em hash: o uid basta como chave.

### Por que um documento por conta e tipo

| Critério | Um documento por conta, um campo por tipo | Um documento por conta e tipo (escolhido) |
|---|---|---|
| Exclusão | um `delete` por uid | três `delete` com ids conhecidos, sem consulta |
| Contenção | os três tipos disputam a mesma trava de transação; uma rajada de redefinição atrasa ou derruba o login por link da vítima | cada tipo disputa só o próprio documento |
| Forma | mapa aninhado, mapper e `set` com `merge` | plana, igual ao registro que `evaluateIssue` já lê |

A contenção decide: a spec exige que o teto de um tipo não impeça o outro, e o ataque descrito é justamente uma rajada.

Leitura e escrita são por id, então não há índice novo. `firestore.rules` já nega tudo a clientes
(`match /{document=**}`). Não há documento antigo nem backfill.

## 4. O que a spec mandou conferir

| Pergunta | Resultado | Fonte |
|---|---|---|
| Qual a validade do link de redefinição e do de login? | Não confirmado. O core não define validade: `generatePasswordResetLink(email)` e `generateSignInWithEmailLink` são chamados sem prazo, e a tipagem do Admin SDK não menciona nenhum. O e-mail diz só que o link "tem prazo de validade" | `(shared)/lib/auth-action-links.ts:52-70`; `firebase-admin@13.10.0`, `lib/auth/base-auth.d.ts:384-432`; `packages/internationalization/translations/packages/email/index.ts:33` |
| Um pedido novo invalida os links anteriores? | Não confirmado em produção. No emulador, não: cada pedido acrescenta um código, e só o uso remove aquele código | `firebase-tools`, `lib/emulator/auth/state.js:320-338` e `operations.js:615-643` |
| O emulador expira o link? | Não. Ele procura o código sem conferir prazo, então não serve para medir a validade | `state.js:333-335` |
| A cota diária de links vale para o Admin SDK? | Não confirmado. O comentário em `email-verification/send/route.ts:49-51` afirma que o provedor limita a geração por projeto, sem citar fonte. O SDK tem o erro genérico `quota-exceeded`, que não prova a regra | `firebase-admin@13.10.0`, `lib/utils/error.js:696-698` |

Consequência: o plano não conta com "a pessoa usa o último link recebido" como saída garantida para a vítima de um
ataque. A medição num projeto real vira item do `PRE-PRODUCTION.md` (seção 7).

## 5. Contrato da API

`packages/sdk` não muda. `requestPasswordReset`, `requestEmailLinkSignIn` e `sendEmailVerification` mantêm corpo e retorno
(`packages/sdk/src/actions/auth/action.ts:178-243`).

### Reenvio autenticado

| Situação | Status | Corpo |
|---|---|---|
| Sem sessão | 401 | `AUTH_INVALID_TOKEN` |
| Sem Resend ou `NEXT_PUBLIC_APP_URL` | 503 | `EMAIL_NOT_CONFIGURED` |
| E-mail já confirmado ou conta sem e-mail | 200 | `{ "data": { "requested": true } }`, sem contar |
| Corpo inválido | 400 | `VALIDATION_FAILED`, sem contar |
| Dentro dos 60 s, 5 na hora ou 20 no dia | **429** | `{ "error": { "code": "AUTH_EMAIL_VERIFICATION_SEND_LIMIT" } }` + `Retry-After: <segundos>` |
| Link não gerado ou e-mail não aceito | 503 | `EMAIL_SEND_FAILED` |
| Enviado | 200 | `{ "data": { "requested": true } }` |

O CORS já expõe `Retry-After` (`(shared)/lib/cors.ts:62`) e o `FormattedError` já lê o cabeçalho
(`packages/shared/utils/helpers/formattedError.ts:91-108`).

### Rotas públicas

Status e corpos ficam como estão: `200 { "data": { "requested": true } }` para conta existente, inexistente e acima do teto.
Nada sobre a conta é consultado antes da resposta.

### Código de erro novo

Os textos existentes não servem. `EMAIL_VERIFICATION_CODE_RECENTLY_SENT` e `EMAIL_VERIFICATION_CODE_SEND_LIMIT` falam em
"código" (`packages/internationalization/translations/packages/shared/utils.ts:182-185`), e esta rota manda link.
`AUTH_RATE_LIMITED` (`:148`) é o limite por IP e manda aguardar "um instante", o que é falso para uma espera de horas.

Um código só cobre o intervalo e os dois tetos, porque a spec pede um código e o tempo de espera vai no cabeçalho:

| Idioma | `AUTH_EMAIL_VERIFICATION_SEND_LIMIT` |
|---|---|
| pt-br | "Ainda não dá para pedir outro link de confirmação. Tente de novo mais tarde." |
| en | "You can't request another confirmation link yet. Try again later." |
| es | "Todavía no puedes pedir otro enlace de confirmación. Inténtalo de nuevo más tarde." |

Inserir depois de `AUTH_EMAIL_VERIFICATION_REQUIRED` em cada bloco de idioma de `utils.ts`.

### Log

```
[auth-action-link] capped kind=reset-password reason=limit-reached requestId=...
[auth-action-link] capped kind=sign-in reason=recently-sent requestId=...
[auth-action-link] interval-release-failed kind=verify-email requestId=...
[auth] admin-user-delete-email-send-purge-failed requestId=...
```

O escopo `auth-action-link` já existe e já registra `refused kind=... code=...` (`auth-action-links.ts:38-40`,
`packages/shared/utils/helpers/log.ts:10`). Nenhuma linha leva endereço nem uid.

## 6. Blueprint por arquivo

### 6.1 `(shared)/lib/send-limits.ts` (novo)

Recebe, sem mudar a lógica, o que hoje está em `email-verification-code.ts:85-207`: `instant`, `secondsUntil`, `SendWindow`,
`windowEndsAt`, `windowIsOpen`, `windowIsFull`, `nextWindow` e o corpo de `evaluateIssue`. A diferença é que os limites
entram por parâmetro.

```ts
export type SendCounter = {
    lastSentAt: string | null;
    sendWindowStartedAt: string | null;
    sendsInWindow: number;
    dailyWindowStartedAt: string | null;
    sendsInDailyWindow: number;
};

export type SendLimits = {
    cooldownSeconds: number;
    perHour: number;
    perDay: number;
};

export type SendRefusal =
    | { status: "recently-sent"; retryAfterSeconds: number }
    | { status: "limit-reached"; retryAfterSeconds: number };

export type SendDecision =
    | {
          status: "allowed";
          sendWindowStartedAt: Date;
          sendsInWindow: number;
          dailyWindowStartedAt: Date;
          sendsInDailyWindow: number;
      }
    | SendRefusal;

export function evaluateSend(
    counter: SendCounter | null,
    limits: SendLimits,
    now: Date
): SendDecision;
```

Extrair é a menor mudança que evita duas cópias de uma regra de segurança, e o segundo uso já existe. Importar
`evaluateIssue` direto seria um diff menor, mas amarraria o teto dos links às constantes `VERIFICATION_CODE_*`: quem
ajustasse o teto do código no fork mudaria o da redefinição sem perceber.

### 6.2 `(shared)/lib/email-verification-code.ts`

- `evaluateIssue(record, now)` continua exportada e passa a chamar `evaluateSend` com `VERIFICATION_CODE_SENDS_PER_HOUR`,
  `VERIFICATION_CODE_SENDS_PER_DAY` e o intervalo de `@repo/shared`.
- `IssueDecision` vira alias de `SendDecision`.
- `evaluateAttempt` e `describeVerificationCode` importam `instant` do arquivo novo.
- Constantes e assinaturas exportadas não mudam. Os testes de `__tests__/emailVerificationCode.test.ts` precisam passar sem
  edição: são a prova de que a extração preservou o comportamento.

### 6.3 `(shared)/mappers/auth-email-send.mapper.ts` (novo)

`AuthEmailSendRecord = SendCounter & { id; createdAt; updatedAt; deletedAt }`, no molde de
`email-verification-code.mapper.ts`. `sendWindowStartedAt` usa `instantOrNull`. Os helpers `instantOrNull` e `countOf` são
locais em cada mapper do repo (`session.mapper.ts:55-59`, `user-second-factor.mapper.ts:33-55`); seguir o padrão em vez de
centralizá-los aqui.

### 6.4 `(shared)/repositories/auth-email-send.repository.ts` (novo)

```ts
export const AUTH_EMAIL_KINDS = [
    "reset-password",
    "sign-in",
    "verify-email",
] as const;
export type AuthEmailKind = (typeof AUTH_EMAIL_KINDS)[number];

const AUTH_EMAIL_LIMITS: SendLimits = {
    cooldownSeconds: 60,
    perHour: 5,
    perDay: 20,
};

class AuthEmailSendRepository extends BaseRepository<AuthEmailSendRecord> {
    constructor() {
        super(db, "authEmailSend", authEmailSendMapper);
    }

    private ref(uid: string, kind: AuthEmailKind) {
        return this.db.collection(this.table).doc(`${uid}_${kind}`);
    }

    reserve(input: { uid: string; kind: AuthEmailKind; now: Date }):
        Promise<{ status: "reserved" } | SendRefusal>;

    releaseInterval(input: { uid: string; kind: AuthEmailKind; reservedAt: Date }):
        Promise<void>;

    async purgeByUid(uid: string): Promise<void> {
        await Promise.all(
            AUTH_EMAIL_KINDS.map((kind) => this.purge(`${uid}_${kind}`))
        );
    }
}
```

- `reserve`: `runTransaction` com `tx.get`, `evaluateSend` e `tx.set` do documento inteiro, preservando `createdAt`, como
  `issue()` faz em `:83-117`. Recusa não escreve.
- `releaseInterval`: transação que só grava `lastSentAt: null` e `updatedAt` quando o `lastSentAt` lido, normalizado pelo
  mapper, é igual a `reservedAt.toISOString()`. Documento ausente é no-op.
- Exporta uma instância, como os demais.

### 6.5 `(shared)/lib/auth-action-links.ts`

```ts
export async function findAuthActionAccount(
    kind: AuthEmailKind,
    email: string
): Promise<UserRecord | null>;

export async function mintAuthActionLink(
    kind: AuthEmailKind,
    email: string,
    locale: Locale
): Promise<string | null>;
```

Corpo de cada uma: linhas `91-105` e `107-121` atuais, sem mudança de regra. O comentário sobre a busca vir antes do gerador
(`:88-90`) fica com `findAuthActionAccount`. `buildAuthActionLink` sai.
Importar `AuthEmailKind` com `import type`: um import de valor traria o repositório e o Firestore para dentro de
`authActionLinks.test.ts`.

### 6.6 `(shared)/lib/auth-action-email.ts` (novo)

Mesmo papel de `email-verification-code-delivery.ts`: reserva, gera, envia, libera em caso de falha. As três rotas passam
por ela.

```ts
export type AuthActionEmailDelivery =
    | { status: "sent" }
    | SendRefusal
    | { status: "send-failed" };

const EMAIL_ACTION_BY_KIND = {
    "reset-password": "resetPassword",
    "sign-in": "confirmAccess",
    "verify-email": "verifyEmail",
} as const;

export async function sendAuthActionEmail(input: {
    kind: AuthEmailKind;
    uid: string;
    email: string;
    name: string;
    locale: Locale;
    requestId: string | null;
}): Promise<AuthActionEmailDelivery> {
    const now = new Date();
    const reservation = await authEmailSendRepository.reserve({
        uid: input.uid,
        kind: input.kind,
        now,
    });
    if (reservation.status !== "reserved") {
        logEvent("auth-action-link", "capped", {
            kind: input.kind,
            reason: reservation.status,
            requestId: input.requestId,
        });
        return reservation;
    }

    let sent = false;
    try {
        sent = await mintAndSend(input);
    } finally {
        if (!sent) {
            await releaseIntervalQuietly(input, now);
        }
    }
    return { status: sent ? "sent" : "send-failed" };
}
```

`mintAndSend` devolve `false` quando não há URL ou quando `sendEmail` responde `sent: false`. O `finally` libera o intervalo
também quando a geração lança, sem esconder a exceção. `releaseIntervalQuietly` captura a própria falha e registra
`interval-release-failed`.

### 6.7 Rotas

`auth/password/reset-request/route.ts` e `auth/sign-in/email-link/request/route.ts`, dentro do `try` que já existe no
`after()`:

```ts
const account = await findAuthActionAccount("reset-password", email);
if (!account) {
    return;
}
await sendAuthActionEmail({
    kind: "reset-password",
    uid: account.uid,
    email,
    name: email,
    locale,
    requestId,
});
```

O `catch` e os eventos atuais (`reset-request-delivery-failed`, `email-link-delivery-failed`) ficam. Os comentários que
explicam o `after()` listam o que uma conta existente custa; acrescentar a transação do contador a eles.

`auth/email-verification/send/route.ts`: troca as linhas `46-80` por `sendAuthActionEmail` com `actor.uid`, `actor.email` e
`actor.displayName ?? actor.email`, e um `switch` no status. `recently-sent` e `limit-reached` caem no mesmo `429`. O
comentário `:49-54` afirma sem fonte que o provedor limita a geração por projeto; ao mover o trecho, manter só o motivo de
responder `EMAIL_SEND_FAILED`.

### 6.8 `(shared)/lib/too-many-requests.ts` (novo)

A função `tooManyRequests(code, retryAfterSeconds)` sai de `auth/email-verification/code/route.ts:19-27` para cá, e as duas
rotas importam. Sem mudança de comportamento.

### 6.9 Exclusão da conta

- Pela pessoa, `(shared)/lib/account-erasure.ts:254-259`: `await authEmailSendRepository.purgeByUid(input.uid)` no passo
  `authAccount`, depois de `userSecondFactorRepository.purgeByUid`. O passo não ganha nome novo e o relatório mantém o
  formato. Se a remoção falhar, `authAccount` falha, a conta continua viva e o pedido pode ser refeito, como já ocorre com
  as outras duas coleções por uid.
- Pelo admin, `app/(routes)/users/[id]/route.ts:250-260`: mais um `purgeByUid(profile.reference_id)` com `.catch` próprio
  e o evento `admin-user-delete-email-send-purge-failed`.

Corrida na exclusão pela pessoa: um pedido público que achou a conta antes do `deleteUser` e gravou a reserva depois do
`purgeByUid` deixa um documento com uid e contagens. O uid já não corresponde a ninguém, não há endereço no documento e
cada exclusão deixa no máximo um por tipo. O código de confirmação e o segundo fator têm a mesma janela. O plano aceita o
resíduo e o registra na `ROPA.md`.

A exclusão pelo admin não apaga a conta no Firebase Auth, só a desativa (`(shared)/lib/account-access.ts:12-15`). Um pedido
público posterior para o mesmo endereço encontra a conta desativada, envia o link (seção 2.4) e cria um contador novo. A
exclusão remove os contadores que existem naquele momento, e a `ROPA.md` precisa dizer isso.

A exportação de dados (`(shared)/lib/account-export.ts`) lista as coleções uma a uma e já não inclui `emailVerificationCode`
nem `userSecondFactor`. O contador segue o mesmo critério e não entra.

## 7. Documentação

| Arquivo | Mudança |
|---|---|
| `docs/ROPA.md:92-96` (registro 4) | Dados pessoais: coleção `authEmailSend`, id com uid e tipo, campos de contagem, sem endereço. Compartilhamento: Cloud Firestore também para ela. Segurança: os limites dos links e que valem sem `ARCJET_KEY`. Armazenamento: apagada na exclusão pela pessoa e pelo admin, sem TTL, com os dois resíduos da seção 6.9. Observações: caminho do repositório |
| `docs/SECURITY.md`, depois do parágrafo "Código de confirmação do cadastro" (`:217`) | Parágrafo "Links de acesso por e-mail": limites, contagem por conta e tipo, recusa silenciosa nas rotas públicas e `429` no reenvio, liberação do intervalo em falha, log `capped`, virada de janela fixa (até 39 envios em pouco mais de 7 horas, como no código) e o risco de um terceiro esgotar o teto da vítima |
| `docs/PRE-PRODUCTION.md:1139-1159` (§8) | Tirar "sem limite, os dois viram gerador gratuito de e-mail". Dizer que o teto por conta vale sem a chave e que, sem ela, continua sem limite por IP: um script ainda alcança muitas contas, 20 envios por tipo em cada uma. Acrescentar o item: medir num projeto real a validade dos links e se um pedido novo invalida os anteriores |
| `docs/PRE-PRODUCTION.md:883-887` | "envia e-mail sem teto, como a recuperação de senha" deixa de ser verdade; trocar por "sem limite por IP; o teto por conta continua valendo" |

`specs/` e `BACKLOG.md` são do `/spec`.

## 8. Autorização e segurança

- As rotas públicas seguem sem sessão. O reenvio segue com `resolveApiActor`, que devolve o ator real: um admin
  personificando gasta o próprio contador e nunca manda e-mail à pessoa personificada (`send/route.ts:15-17`).
- O uid vem do Firebase, nunca do corpo.
- Enumeração: corpo, status e tempo da resposta pública não dependem da conta. O `429` só existe na rota autenticada.
- Um terceiro pode gastar os 20 envios diários de redefinição de uma vítima em pouco mais de três horas. Ver D8.
- Custo: cada pedido público para uma conta existente passa a custar uma transação, inclusive os recusados.

## 9. Testes

### Suítes que quebram

| Arquivo em `__tests__/` | Por quê | O que fazer |
|---|---|---|
| `authPasswordReset.test.ts` | mocka `buildAuthActionLink` e afirma sobre `sendEmail` na rota | mockar `findAuthActionAccount` e `sendAuthActionEmail`; idioma, template e falha de envio passam para `authActionEmail.test.ts` |
| `authEmailLinkSignInRoute.test.ts` | idem, com `importOriginal` | idem |
| `authEmailVerification.test.ts` (bloco do `send`) | idem | mockar `sendAuthActionEmail`; acrescentar os casos de `429` |
| `authActionLinks.test.ts` | chama `buildAuthActionLink` em quase todos os casos | separar entre `findAuthActionAccount` (conta ausente, erro que sobe, elegibilidade, desativada) e `mintAuthActionLink` (URL, idioma, recusa do gerador, log) |
| `accountErasure.test.ts` | ordem das chamadas (`:357-377`) e import de repositório sem mock | mock novo e `"emailSends"` depois de `"secondFactor"` |
| `usersAdminArchiveAccess.test.ts` | import sem mock | mock novo; casos de remoção e de falha na remoção |
| `usersAdminAuditTrail.test.ts`, `usersAdminDeleteBilling.test.ts`, `mergedUserPayload.test.ts`, `organizationOwnerExitArchivedMember.test.ts` | importam `users/[id]/route` ou o expurgo e mockam cada repositório por uid | acrescentar o mock de `auth-email-send.repository` |

`accountErasureStorage.emulator.test.ts` não mocka o repositório do código e roda contra o emulador; deve passar sem edição.
`authEmailVerificationCodeRoute.test.ts` e os testes de `evaluateIssue` também.

`apps/e2e` não quebra: nenhuma spec, suporte ou captura chama redefinição, login por link ou reenvio (busca por
`reset-request`, `email-link`, `email-verification/send`, `forgotPassword` e `resetPassword` em `tests/`, `support/` e
`showcase/` sem resultado).

### Testes novos

| Arquivo | Nível | O que prova |
|---|---|---|
| `sendLimits.test.ts` | unitário puro | os limites vêm do parâmetro (com `perDay` diferente a recusa muda de ponto). O resto já está coberto por `emailVerificationCode.test.ts` |
| `authEmailSendMapper.test.ts` | unitário puro | `Timestamp` vira ISO; ausente vira `null` ou zero |
| `authActionEmail.test.ts` | unitário, repositório e links mockados | ordem reserva, geração, envio; recusa não gera link nem envia; log de corte com `kind` e sem endereço; liberação quando o link vem nulo, quando a geração lança (exceção preservada) e quando o envio falha; nenhuma liberação no sucesso; falha da liberação só gera log; template e `data.action` por tipo e idioma |
| `authPasswordReset`, `authEmailLinkSignInRoute` | rota | nada é consultado antes da resposta; resposta igual para conta existente, ausente e acima do teto; conta ausente não chama a reserva |
| `authEmailVerification` | rota | `429` com código e `Retry-After` nos dois motivos; corpo inválido e e-mail confirmado não reservam |
| `authEmailSend.emulator.test.ts` | emulador do Firestore | dez reservas simultâneas resultam em uma aceita e nove `recently-sent`; com 4 envios na hora e intervalo livre, duas simultâneas deixam a contagem em 5; tetos por tipo independentes; `Timestamp` gravado; liberação só com o instante certo; `purgeByUid` remove os três e nada de outro uid; documento sem endereço |

O teste de emulador se justifica porque a serialização das transações e a comparação do `Timestamp` são o objeto do teste,
e um mock não prova nenhuma das duas.

Paridade dos 3 idiomas: `pnpm --filter @repo/internationalization test`.

## 10. O que o `/test` percorre

O diff não toca tela, então não há passada de browser obrigatória (`.claude/cycle-policy.md` §3.1). Recomendo uma rodada por
HTTP, com emuladores, a API de pé, `RESEND_FROM` e `RESEND_TOKEN` fictícios e `RESEND_BASE_URL` apontando para um servidor
local que imita a Resend, como no `/test` de `email-code-daily-cap` (`test/report.md:75`):

1. Conta semeada, 10 `POST /auth/password/reset-request` seguidos sem `ARCJET_KEY`: 10 respostas iguais, 1 e-mail no
   servidor local, 9 linhas `capped`.
2. Mesmo endereço em `/auth/sign-in/email-link/request`, com a flag ligada: 1 e-mail, apesar do passo 1.
3. Endereço sem conta: mesma resposta e nenhum documento em `authEmailSend`.
4. Teto por hora e diário: gravar o documento no emulador com 5 e com 20 envios, para não esperar.
5. Conta não confirmada em `/auth/email-verification/send`, duas vezes: `200` e `429` com `Retry-After` de até 60.
6. Servidor local respondendo erro: o pedido seguinte passa sem esperar 60 s e a contagem por hora sobe.
7. Excluir a conta pela pessoa e outra pelo admin: nenhum documento com o uid.

Não dá para observar localmente a validade real dos links, o efeito de um pedido novo sobre os anteriores e a cota do
Firebase. Registrar como não verificado.

# Critérios de Aceite (Checklist)

- [ ] **Intervalo de 60 segundos entre envios do mesmo tipo**
  O segundo pedido de redefinição para a mesma conta dentro de 60 s não gera link nem e-mail. Passados os 60 s, o pedido
  volta a enviar. Vale igual para o login por link e para a confirmação por link, cada um com o próprio intervalo.

- [ ] **Teto de 5 envios por hora**
  Com 5 envios na janela aberta, o sexto é recusado mesmo com o intervalo vencido. A janela é fixa e abre no primeiro envio
  dela; o envio volta a passar no instante em que ela completa uma hora.

- [ ] **Teto de 20 envios em 24 horas**
  Com 20 envios na janela diária, o próximo é recusado ainda que a janela por hora esteja livre. O tempo de espera informado
  vai até o fim da janela cheia que mais demora a fechar.

- [ ] **Contadores independentes por tipo**
  Uma conta no teto de redefinição continua recebendo o link de login, e o contrário também. Nenhum dos dois altera o
  contador da confirmação por link nem o do código de 6 dígitos.

- [ ] **Limite válido sem `ARCJET_KEY`**
  Com a chave ausente, pedidos repetidos param no teto por conta. O limite por IP continua desligado nesse caso, e a
  documentação diz isso.

- [ ] **Pedidos simultâneos não furam o teto**
  Dez pedidos ao mesmo tempo para a mesma conta e tipo resultam em um envio. Com 4 envios na hora e o intervalo livre, dois
  pedidos simultâneos deixam a contagem em 5.

- [ ] **Resposta pública idêntica**
  `POST /auth/password/reset-request` e `POST /auth/sign-in/email-link/request` respondem `200` com
  `{ "data": { "requested": true } }` para conta existente, inexistente, inelegível, desativada e acima do teto. Nenhuma
  busca de conta nem transação acontece antes da resposta.

- [ ] **Só conta existente e elegível ganha contador**
  Pedidos para endereço sem conta não criam documento em `authEmailSend`. No login por link, conta só com Google ou com
  e-mail não confirmado também não cria.

- [ ] **Reenvio autenticado recusa com código e tempo de espera**
  Acima do limite, `POST /auth/email-verification/send` responde `429` com `AUTH_EMAIL_VERIFICATION_SEND_LIMIT` e
  `Retry-After` em segundos, maior que zero. O código tem texto em pt-br, en e es.

- [ ] **Pedido que não envia por regra não gasta o teto**
  No reenvio, sessão ausente (`401`), e-mail já confirmado (`200`), corpo inválido (`400`) e e-mail não configurado (`503`)
  não criam nem alteram contador.

- [ ] **Falha de envio libera o intervalo e conta no teto**
  Se o Firebase recusa o link ou a Resend recusa o e-mail, o pedido seguinte não espera os 60 s. A tentativa que falhou
  continua somada nas janelas de 1 h e de 24 h. No reenvio, a resposta da falha é `503 EMAIL_SEND_FAILED`.

- [ ] **Todo corte gera uma linha de log**
  Cada pedido recusado registra `[auth-action-link] capped` com `kind`, `reason` e `requestId`. A linha não contém o endereço
  nem o uid.

- [ ] **Contador sem endereço**
  O documento guarda instantes e contagens, e o id leva o uid e o tipo. Nenhum campo tem o e-mail, em claro ou em hash.
  Trocar o e-mail da conta não zera o contador.

- [ ] **Exclusão remove os contadores**
  `POST /account/deletion` e `DELETE /users/[id]` apagam os três documentos do uid e nenhum de outra conta. Na exclusão pelo
  admin, falha nessa remoção vira log e a resposta continua `204`; na exclusão pela pessoa, o passo `authAccount` falha e o
  pedido pode ser refeito.

- [ ] **Admin personificando não envia pela pessoa**
  O reenvio usa a conta do admin, inclusive para contar. O contador da pessoa personificada não muda.

- [ ] **Código de confirmação do cadastro inalterado**
  Limites, códigos de erro e `Retry-After` de `/auth/email-verification/code` seguem iguais, com os testes de `evaluateIssue`
  passando sem edição.

- [ ] **Documentação corrigida**
  `ROPA.md` descreve a coleção e quando ela é apagada, `SECURITY.md` descreve os limites e o risco sobre a vítima, e o
  `PRE-PRODUCTION.md` deixa de dizer que redefinição e reenvio ficam sem limite sem a chave do Arcjet.

## 11. Ordem de implementação e commits

1. `refactor(api): extract send windows from the verification code` (`send-limits.ts`, `email-verification-code.ts`,
   `sendLimits.test.ts`).
2. `feat(api): count access emails per account and kind` (mapper, repositório, testes unitário e de emulador).
3. `feat(api): cap password reset, sign-in link and verification emails` (`auth-action-links.ts`, `auth-action-email.ts`,
   `too-many-requests.ts`, rotas, testes).
4. `feat(api): erase access email counters with the account` (expurgo, rota do admin, testes).
5. `feat(internationalization): add the verification link limit message`.
6. `docs: describe the per-account access email cap`.
7. `docs(features): auth-email-send-cap`.

A troca de `buildAuthActionLink` e das três rotas precisa entrar no mesmo commit para o typecheck passar.

Deploy sem passo manual obrigatório: a coleção nasce no primeiro envio. Para reverter, basta reverter o código; os
documentos ficam sem uso e podem ser apagados pelo console.

## 12. Decisões tomadas sem perguntar

| # | Decisão | Alternativa descartada | Regra | Produto |
|---|---|---|---|---|
| D1 | Contar dentro do `after()` nas rotas públicas e antes da geração do link nas três | contar antes de responder, que revela quem tem conta pelo tempo | spec | não |
| D2 | Dividir `buildAuthActionLink` em busca e geração, com uma função de envio comum às três rotas | passar um callback de reserva para `buildAuthActionLink` | repo_pattern | não |
| D3 | Um documento por conta e tipo em `authEmailSend/<uid>_<tipo>` | um documento por conta com mapa por tipo | spec | não |
| D4 | Falha depois da reserva libera os 60 s e mantém a contagem | devolver o envio inteiro; não liberar nada | repo_pattern | não |
| D5 | Extrair a avaliação das janelas para `send-limits.ts`, com limites por parâmetro | importar `evaluateIssue` com as constantes do código; duplicar a lógica | repo_pattern | não |
| D6 | Um código só, `AUTH_EMAIL_VERIFICATION_SEND_LIMIT`, com o texto da seção 5 | reaproveitar os códigos do cadastro, que falam em "código"; criar dois códigos | spec | sim |
| D7 | Falha ao gravar o contador impede o envio | enviar sem contar | least_impact | não |
| D8 | Manter 20 envios em 24 h também para a redefinição | sem teto diário na redefinição (até 120 por dia); teto diário maior | spec | sim |
| D9 | Conta desativada segue recebendo link, agora com teto; depois da exclusão pelo admin, um pedido novo recria o contador | não enviar para conta desativada | repo_pattern | sim |
| D10 | Aceitar o resíduo da corrida entre pedido em voo e exclusão pela pessoa | segunda remoção depois do `deleteUser`; TTL na coleção | least_impact | não |
| D11 | Contadores fora da exportação de dados | incluir na exportação | repo_pattern | não |

## 13. Perguntas em aberto

Nenhuma impede a implementação. Duas merecem revisão de quem decide o produto:

1. **Teto diário da redefinição (D8).** Um terceiro consegue deixar a vítima sem link novo pelo resto das 24 horas com 20
   pedidos. Recomendação: manter 20, como a spec pede. A alternativa mais simples é subir só o `perDay` desse tipo, e a
   assinatura de `evaluateSend` já permite limites por tipo.
2. **Link para conta excluída pelo admin (D9).** O e-mail sai e o link não serve para nada. Recomendação: manter agora e
   tratar numa tarefa própria, porque muda uma decisão da entrega do login por link.

## 14. Achados fora do escopo

- `docs/PRE-PRODUCTION.md:466-468` diz que a conta não confirmada não alcança exportação nem exclusão. O
  `requireAccountDataRightsApi` deixa as duas passarem (`docs/SECURITY.md:40`).
- `docs/PRE-PRODUCTION.md:1463` fala em nove passos no expurgo; `STEPS_AFTER_BILLING` tem dez, mais `billing`
  (`(shared)/lib/account-erasure.ts:210-221`).
- `DELETE /users/[id]` mantém a conta no Firebase Auth, então o endereço excluído pelo admin ainda recebe links de
  redefinição.

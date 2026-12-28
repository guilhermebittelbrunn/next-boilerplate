# Saber quando o e-mail não chegou: análise e blueprint

Spec: `specs/features/email-delivery-status.md` (o corte de MVP dela vale inteiro). Branch: `feat/email-delivery-status`.

Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/` e `routes/` é `apps/api/app/(routes)/`. As linhas foram
conferidas em `0d2debe7`, que já traz a `main` de 2026-12-28.

# Etapa 1: análise

## 1. Contexto e escopo

Hoje `sendEmail` devolve `{ sent: true, id }` quando o Resend aceita a mensagem (`packages/email/index.ts:132`). O que
acontece depois não volta para o produto. Esta feature recebe os eventos do Resend, guarda a situação do endereço e usa
esse dado em quatro lugares: aviso no painel, lista de convites, lista de usuários do admin e lembrete a inativos.

**Entra:** os oito itens do corte da spec.

**Fica fora:** o que a spec lista em "Fora do corte". Este plano acrescenta: bloquear envio transacional para endereço
marcado (seção 4.6), mudar o resumo semanal, filtro por situação de e-mail na lista do admin, notificação ao admin e
aviso na tela que pede o código de confirmação.

| Área | Impacto |
|---|---|
| `packages/sdk` | tipo `EmailDeliveryIssueDTO`; campo opcional na conta, no usuário do admin e na exportação; `deliveryFailed` no convite |
| `packages/email` | variável `RESEND_WEBHOOK_SECRET`, `isEmailWebhookConfigured()` e `verifyEmailWebhook()` |
| `apps/api` | `POST /webhooks/email`, coleção `emailDeliveryIssue`, leitura em conta, usuários, convites, exportação e lembrete, remoção na exclusão |
| `apps/app` | componente `EmailDeliveryNotice`, selo na lista de usuários e na de convites |
| `packages/internationalization` | textos do aviso e dos selos, um `apiErrors`, nos 3 idiomas |
| `apps/web` | nenhum |
| Firestore | uma política de TTL nova; nenhuma rule e nenhum índice composto |
| Env | `RESEND_WEBHOOK_SECRET`, opcional, só na `apps/api` |

Vale em `subscription` e `simple`, e nos dois layouts (`split` e `single`). Nenhuma dependência nova.

## 2. O que já existe e será reaproveitado

| Peça | Onde | Uso aqui |
|---|---|---|
| Webhook com assinatura, 503 sem configuração e 500 na falha | `routes/webhooks/payments/route.ts:263` | molde da rota |
| `resend.webhooks.verify`, já na versão instalada (6.2.2) | `node_modules/resend/dist/index.mjs:441` | conferir a assinatura |
| Leitura do corpo com teto | `(shared)/lib/read-capped-body.ts` | corpo cru do webhook |
| Isenção de rate limit | `apps/api/proxy.ts:142` | não perder evento em rajada |
| Id de documento por SHA-256 do endereço | `(shared)/lib/waitlist.ts:23`, `(shared)/lib/weekly-digest.ts:95` | chave da coleção |
| Leitura em lote com `db.getAll` | `(shared)/repositories/plan-label.repository.ts:44` | listas sem N+1 |
| Campos calculados na resposta da conta | `routes/account/route.ts:29` | situação do e-mail |
| `useMyAccount`, que já roda em todo o painel | `apps/app/shared/hooks/useMyAccount.ts` | dado do aviso, sem requisição nova |
| Faixa de aviso com `role="region"` e link guardado | `apps/app/shared/components/announcements/AnnouncementBanner.tsx:90`, `:174` | molde visual do aviso |
| `lacksPasswordProvider` | `apps/app/shared/lib/signInMethods.ts` | rótulo do link em conta social |
| `Badge variant="warning"` | `OrganizationInvitationsTable.tsx:60` | selos |
| Teste que exige TTL e linha na ROPA | `apps/api/__tests__/firestoreRetention.test.ts` | cobra a política nova |

## 3. Quem envia e-mail hoje

Todos os envios têm um destinatário por mensagem. A coluna da direita diz o que muda.

| Envio | Onde | Com o endereço marcado |
|---|---|---|
| Lembrete a inativos | `(shared)/lib/lifecycle-email-delivery.ts:60` | **pula** e conta em `skipped` |
| Convite de organização | `(shared)/lib/organization-invitation.ts:136` | envia; passa a guardar o id da mensagem |
| Resumo semanal | `(shared)/lib/weekly-digest-delivery.ts:137` | envia |
| Boas-vindas | `(shared)/lib/welcome-email.ts:55` | envia (acontece uma vez) |
| Confirmação da lista de espera | `(shared)/lib/waitlist-confirmation.ts:58` | envia (acontece uma vez) |
| Alertas de segurança | `(shared)/lib/security-alerts.ts:69` | envia |
| Código e link de confirmação | `(shared)/lib/email-verification-code-delivery.ts:40`, `routes/auth/email-verification/send/route.ts:62` | envia |
| Redefinição de senha | `routes/auth/password/reset-request/route.ts:38` | envia |
| Entrar com link | `routes/auth/sign-in/email-link/request/route.ts:33` | envia |
| Troca de e-mail (aviso ao atual e link ao novo) | `routes/account/email/route.ts:147`, `:157` | envia |
| Feedback e contato | `(shared)/lib/feedback-notice.ts:21`, `routes/contact/route.ts:31` | envia (vai para a caixa do suporte) |

## 4. Decisões técnicas

### 4.1 O que conta como problema de entrega

| Evento | Efeito |
|---|---|
| `email.bounced` com `bounce.type` igual a `Permanent` (sem diferenciar maiúsculas) | marca `bounced` |
| `email.bounced` com outro tipo, ou sem tipo | nada |
| `email.suppressed` | marca `suppressed` |
| `email.complained` | marca `complained` |
| `email.delivered` | tira a marca, se já existir documento para o endereço |
| qualquer outro | responde 200 e ignora |

`email.delivered` não está no corte da spec. Entra porque a spec manda retirar o endereço da supressão no painel do
Resend, e sem esse evento o aviso ficaria preso até a marca vencer. Quem não quiser o volume pode deixar de assiná-lo no
Resend: o resto funciona igual, e a marca sai pela troca de e-mail ou pelo prazo.

### 4.2 Chave e conteúdo do documento

Coleção `emailDeliveryIssue`. O id é o SHA-256 do e-mail em minúsculas e sem espaços, a mesma forma de id de
`waitlistEntry` e `weeklyDigest`. O endereço não aparece em campo nenhum.

Um hash sem chave pode ser testado contra uma lista de endereços por quem obtiver o banco. HMAC com chave derivada do
segredo do webhook evitaria isso, mas trocar o segredo deixaria documentos órfãos, que a exclusão de conta não
alcançaria. Como a exclusão precisa funcionar sempre, inclusive com o segredo removido, fica o SHA-256, e a ROPA trata o
documento como dado pessoal.

### 4.3 Repetição e ordem

O Resend repete a entrega e não garante a ordem. A gravação é uma transação sobre um documento por endereço:

- a marca só muda quando o evento é mais novo que `lastEventAt`;
- o id da mensagem que falhou entra em `failedMessageIds` se ainda não estiver lá, em qualquer ordem;
- quando nada muda, nada é gravado.

O mesmo evento duas vezes deixa o documento igual, então não é preciso uma coleção de eventos processados como a
`paymentEvent`. Resta um caso: a devolução antiga que chega depois da entrega mais nova, para um endereço que ainda não
tinha documento. Ela marca o endereço, e a próxima entrega corrige.

### 4.4 Convite sem expor o endereço

O dono da organização só pode saber do convite que ele mandou. Mostrar a ele a marca do endereço contaria algo sobre uma
pessoa que talvez nem tenha conta, vindo de outra organização ou de outro produto na mesma conta do Resend.

Por isso o convite guarda `emailMessageId`, o id que o Resend devolveu, e `deliveryFailed` só é verdadeiro quando esse id
está em `failedMessageIds`. O desenho resolve estes casos:

| Situação | Resultado |
|---|---|
| Evento chega antes de o id ser gravado no convite | aparece na próxima leitura, porque a comparação é feita ao ler |
| Convite reenviado | `issue` reescreve o documento (`organization-invitation.repository.ts:166`), o id novo substitui o antigo e o selo some até o novo envio falhar |
| Endereço já suprimido antes do convite | o próprio envio gera `email.suppressed` com o id novo, e o selo aparece |
| Convite enviado antes desta feature | sem id, sem selo |
| A pessoa marcou o convite como spam | sem selo: o convite chegou, e a reclamação não é assunto do dono |

### 4.5 Leitura

Uma função em lote, `readEmailDeliveryIssues(emails)`, atende todos os usos. Ela devolve um mapa vazio sem ir ao
Firestore quando falta configuração, e um mapa vazio com log quando a leitura falha. Conta, lista de usuários e lembrete
não podem cair por causa de um dado auxiliar.

Na conta, a rota certa é `GET /account`, que responde pelo titular mesmo sob impersonação. `/auth/me` responde pelo ator
e é chamada em toda navegação, então fica como está. O `PUT /account` passa pela mesma função e também devolve o campo;
sem isso, salvar o perfil apagaria o aviso da tela.

Na lista do admin, a rota carrega todos os usuários de uma vez (`routes/users/route.ts:42`). Entra um `getAll` a mais,
com um documento por conta.

### 4.6 Transacional não é bloqueado

Código, redefinição de senha e convite continuam sendo enviados para endereço marcado. O Resend já segura o envio do lado
dele. Um bloqueio nosso tornaria permanente uma marca errada, porque nenhum envio novo aconteceria para corrigi-la, e
mudaria a resposta de rotas públicas conforme a situação do endereço.

O resumo semanal também continua: os destinatários vêm de uma variável do próprio operador, e a spec só pede o lembrete.

### 4.7 Prazo

365 dias a partir da última gravação, por TTL do Firestore em `expiresAt`. A leitura trata documento vencido como ausente,
porque o Firestore não apaga na hora. Quando a marca vence, o próximo envio gera `email.suppressed` e a refaz.

## 5. Regras de negócio e casos

- **Troca de e-mail:** a marca é buscada pelo e-mail atual da conta. Quando a troca é confirmada, o e-mail novo tem outro
  id e o aviso some sem nenhuma limpeza. O documento do endereço antigo fica até vencer, porque o endereço continua
  inválido e outra pessoa pode tê-lo digitado.
- **Conta só com login social:** não há senha, e a troca de e-mail exige senha (`routes/account/email/route.ts:102`). O
  aviso aparece e o link muda de "Trocar e-mail" para "Ver e-mail da conta". A seção de perfil já explica que é preciso
  definir uma senha antes (`emailChange.unsupported`).
- **Impersonação:** o aviso é do titular, então aparece para o admin que está vendo a conta. O botão de trocar o e-mail já
  fica desabilitado nesse modo e a API recusa a troca (`routes/account/email/route.ts:70`). Nada muda aí.
- **Admin:** o painel do admin não tem o aviso, porque lá não há troca de e-mail. As contas de admin aparecem marcadas na
  lista de usuários como qualquer outra.
- **Quem não consegue entrar** não vê o aviso. A tela do código continua igual.
- **Convivência com outros avisos:** `EmailNotVerifiedNotice` só aparece quando o fork não envia e-mail
  (`EmailNotVerifiedNotice.tsx:15`), e o aviso novo exige envio ligado, então os dois não coincidem. O aviso do admin pode
  aparecer junto; ele fica em cima.
- **Reclamação:** o Gmail não informa esse evento. Nenhum texto apresenta o número como completo.

## 6. Segurança e privacidade

- A assinatura é conferida sobre os bytes crus, antes de qualquer parse. Cabeçalho ausente, assinatura errada ou
  horário com mais de 5 minutos respondem `400 VALIDATION_FAILED`. Medido nesta análise contra a versão instalada: corpo
  alterado dá "No matching signature found" e horário antigo dá "Message timestamp too old".
- Teto de 256 KiB no corpo, com `413 VALIDATION_FAILED` e `connection: close`, como o `parseRequestJson`.
- A rota fica fora do rate limit, pelo mesmo motivo da rota da Stripe. O custo de abuso é um HMAC por chamada.
- O proxy aceita chamada sem `Origin` e sem cookie, que é o caso do Resend. Nenhuma mudança além da isenção.
- Log e alerta nunca levam endereço, assunto nem id de mensagem. Só o tipo do evento e o `requestId`.
- `firestore.rules` nega tudo por padrão, então a coleção já nasce fechada ao cliente.
- **Exclusão de conta:** o passo `profile` apaga o documento do e-mail da conta, mesmo sem o segredo configurado.
- **Exportação:** leva a situação do e-mail quando houver marca.
- **Conta do Resend dividida entre produtos:** o webhook recebe eventos de todos eles, e o hash do endereço de uma pessoa
  de outro produto pode ser guardado aqui. A documentação passa a recomendar uma conta por fork.

## 7. Interface

Direção: superfície de operação, segue `docs/DESIGN.md`. O aviso repete a forma do aviso do admin, sem componente visual
novo no design system. Consultei `design-taste-frontend-v1` (os três mostradores ficam no mínimo: é uma faixa dentro de um
painel que já existe) e `find-animation-opportunities` (o aviso está na tela desde a carga e é visto várias vezes ao dia,
então não anima). Não usei ThinkUI nem Uizze.

- **`EmailDeliveryNotice`** (componente novo, passa pela `hallmark` no `/develop`): `Alert` com `role="region"` e nome
  acessível, ícone `MailWarningIcon` em `text-warning`, título, uma frase com o endereço e um link. Não fecha e não
  bloqueia o uso. O título cabe em uma linha a 390 px, porque `AlertTitle` corta com `line-clamp-1`.
- **Estados:** carregando, erro e conta sem marca não mostram nada. A faixa entra quando a conta carrega; o `/test` mede
  se o deslocamento incomoda.
- **Lista de usuários:** selo `warning` abaixo do e-mail, na mesma coluna, com o motivo. Coluna nova alargaria uma tabela
  que já é larga.
- **Lista de convites:** selo `warning` "Não entregue" abaixo do e-mail. Convive com o selo "Expirado", que fica em outra
  coluna.

O `/test` audita com `/impeccable audit` a tela inicial do painel com o aviso, `/organization` e `/admin/users`.

## 8. O que o `/test` percorre

| Fluxo | Como produzir o estado sem o Resend |
|---|---|
| Aviso no painel | emulador; `RESEND_TOKEN="re_local"`, `RESEND_FROM="hi@example.com"` e um `RESEND_WEBHOOK_SECRET` gerado na hora; evento assinado por script (abaixo) para `user@example.com` |
| Motivos diferentes | o mesmo script com `email.suppressed` e `email.complained` |
| Marca sai com a entrega | script com `email.delivered` e `created_at` posterior |
| Convite não entregue | `RESEND_BASE_URL` (lida pelo SDK, `dist/index.mjs:456`) apontando para um servidor local que responde `{"id":"msg-1"}`; criar o convite e mandar `email.bounced` com `email_id` igual a `msg-1` |
| Convite reenviado | mudar o servidor local para `msg-2` e reenviar depois de 60 s |
| Conta só social | conta criada no emulador do Auth só com provedor Google |
| Impersonação | entrar como `admin@example.com` e ver a conta marcada |
| Troca de e-mail | com o servidor local de envio, pedir a troca e abrir o link que ele recebeu |
| Modo degradado | remover só `RESEND_WEBHOOK_SECRET` com a marca já gravada |

Temas claro e escuro, 390 e 1440 px, 3 idiomas, com e sem o aviso do admin ao mesmo tempo. O segredo e o script ficam fora
do repositório.

```js
// node send-event.mjs <type> <endereço> <email_id>, com SECRET no ambiente
import { createHmac, randomUUID } from "node:crypto";
const [type, to, emailId] = process.argv.slice(2);
const body = JSON.stringify({
    type,
    created_at: new Date().toISOString(),
    data: { email_id: emailId, to: [to], ...(type === "email.bounced" ? { bounce: { type: "Permanent" } } : {}) },
});
const id = `msg_${randomUUID()}`;
const timestamp = String(Math.floor(Date.now() / 1000));
const key = Buffer.from(process.env.SECRET.replace("whsec_", ""), "base64");
const signature = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64");
const response = await fetch("http://localhost:3002/webhooks/email", {
    method: "POST",
    headers: { "svix-id": id, "svix-timestamp": timestamp, "svix-signature": `v1,${signature}` },
    body,
});
console.log(response.status, await response.text());
```

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Devolução permanente marca o endereço**
  Um `email.bounced` assinado, com `bounce.type` `Permanent`, responde `200 {"ok":true}` e cria um documento em
  `emailDeliveryIssue` com motivo `bounced`. O documento não contém o endereço em nenhum campo nem no id.

- [ ] **Defeito temporário não marca**
  Um `email.bounced` com tipo `Transient`, `Undetermined` ou sem o bloco `bounce` responde 200 e não grava nada. A conta
  continua sem aviso.

- [ ] **Supressão e reclamação marcam**
  `email.suppressed` grava o motivo `suppressed` e `email.complained` grava `complained`. Os dois fazem o aviso aparecer no
  painel.

- [ ] **Assinatura errada é recusada**
  Corpo alterado, cabeçalho ausente, segredo diferente ou horário com mais de 5 minutos respondem
  `400 VALIDATION_FAILED`. Nenhum documento muda, e o log não traz endereço.

- [ ] **Evento repetido deixa um registro só**
  O mesmo evento enviado duas vezes responde 200 nas duas. O documento fica igual, com o id da mensagem uma única vez em
  `failedMessageIds` e o mesmo `expiresAt`.

- [ ] **Evento fora de ordem não desfaz o mais novo**
  Um `email.delivered` com data anterior à da reclamação não tira a marca. Com data posterior, tira, e o aviso some na
  próxima leitura da conta.

- [ ] **Falha ao gravar pede nova tentativa**
  Com o Firestore fora, a rota responde `500 EMAIL_WEBHOOK_HANDLER_FAILED` e dispara um alerta. Evento assinado com formato
  inesperado responde 200 com alerta, porque repetir não corrige o formato.

- [ ] **Aviso no painel com caminho para trocar o e-mail**
  A pessoa com e-mail marcado vê o aviso em todas as telas do painel comum, nos dois layouts, com o endereço e um link para
  o perfil. O aviso não bloqueia nada, não tem botão de fechar, e com formulário alterado o link pede a confirmação de
  saída.

- [ ] **Conta sem senha**
  Quem entra só com provedor social vê o aviso com o link "Ver e-mail da conta". A tela de perfil explica que é preciso
  definir uma senha para trocar o e-mail.

- [ ] **Trocar o e-mail tira o aviso**
  Depois que o link enviado ao novo endereço é aberto e a pessoa entra de novo, o aviso não aparece. Pedir a troca sem
  abrir o link não muda nada.

- [ ] **Salvar o perfil não esconde o aviso**
  A resposta do `PUT /account` traz a mesma situação do `GET`. O aviso continua na tela depois de salvar nome ou telefone.

- [ ] **Impersonação**
  O admin que vê a conta de outra pessoa vê o aviso dela, não o da própria. O botão de trocar o e-mail continua
  desabilitado e a API continua recusando a troca.

- [ ] **Convite não entregue**
  Quando a mensagem daquele convite falha, a lista de convites mostra "Não entregue" ao lado do endereço. O reenvio tira o
  selo, que volta se a nova mensagem também falhar.

- [ ] **O dono não descobre nada de fora**
  Um endereço marcado por outra organização, por outro e-mail do produto ou por reclamação não muda a lista de convites. A
  resposta traz só `deliveryFailed`, sem motivo nem data.

- [ ] **Lista de usuários do admin**
  A conta marcada mostra o selo com o motivo na coluna de e-mail. Contas sem marca não mostram nada, e a lista faz uma
  leitura em lote, não uma por conta.

- [ ] **Lembrete a inativos pula**
  A conta marcada soma em `skipped` no resumo da execução, não recebe e-mail e não tem a data do último lembrete alterada.
  Se a leitura da situação falhar, o lembrete segue como hoje.

- [ ] **Sem o segredo, o produto funciona como hoje**
  Sem `RESEND_WEBHOOK_SECRET`, vazio ou ausente, a rota responde `503 EMAIL_NOT_CONFIGURED`, nenhuma resposta ganha campo
  novo preenchido e nenhuma leitura extra acontece. Vale também com marcas já gravadas.

- [ ] **Exclusão e exportação**
  Excluir a conta apaga o documento do e-mail dela, mesmo sem o segredo. A exportação traz motivo e data quando há marca.

- [ ] **Prazo**
  O documento grava `expiresAt` 365 dias depois da última gravação, há política de TTL em `firestore.indexes.json` e a ROPA traz a
  mesma linha. Documento vencido e ainda não apagado conta como ausente.

- [ ] **Três idiomas, dois temas, celular**
  Aviso e selos aparecem em pt-br, en e es, em claro e escuro, sem corte do título e sem rolagem horizontal a 390 px,
  inclusive com um endereço longo.

# Etapa 2: blueprint

## 10. Contrato (`packages/sdk`)

```ts
// src/types/user/user.ts
export type EmailDeliveryIssueReason = "bounced" | "complained" | "suppressed";

export type EmailDeliveryIssueDTO = {
    reason: EmailDeliveryIssueReason;
    reportedAt: string;
};

export type UserWithAuthDTO = UserDTO & {
    // ...
    /** Absent when the address has no known problem or this deployment does not track delivery. */
    emailDeliveryIssue?: EmailDeliveryIssueDTO;
};

// src/types/organization/members.ts
export type OrganizationInvitationDTO = {
    // ...
    /** The provider reported that this invitation's own email did not arrive. */
    deliveryFailed: boolean;
};

// src/types/account/account.ts, em AccountDataExportDTO
emailDeliveryIssue?: EmailDeliveryIssueDTO;
```

`AccountDTO` herda o campo de `UserWithAuthDTO`. Nenhuma action nova: o webhook não é chamado pelo front. Quem quebra no
typecheck: os testes e fixtures que montam `OrganizationInvitationDTO` à mão.

## 11. `packages/email`

```ts
// keys.ts
const optionalWebhookSecret = z.preprocess(
    emptyToUndefined,
    z.string().startsWith("whsec_").optional()
);

// enabled.ts
/** Whether the provider can report back what happened to an email after accepting it. */
export const isEmailWebhookConfigured = (): boolean =>
    isEmailEnabled() && Boolean(keys().RESEND_WEBHOOK_SECRET);

// index.ts
/** The signed event, or null when the signature does not hold or the webhook is not configured. */
export const verifyEmailWebhook = (payload: string, headers: Headers): unknown => {
    const { RESEND_TOKEN, RESEND_WEBHOOK_SECRET: webhookSecret } = keys();
    const client = getResendClient(RESEND_TOKEN);
    const id = headers.get("svix-id");
    const timestamp = headers.get("svix-timestamp");
    const signature = headers.get("svix-signature");
    if (!(client && webhookSecret && id && timestamp && signature)) {
        return null;
    }
    try {
        return client.webhooks.verify({
            payload,
            headers: { id, timestamp, signature },
            webhookSecret,
        });
    } catch {
        return null;
    }
};
```

O `catch` pega tudo de propósito: um segredo com base64 inválido lança um erro comum, não `WebhookVerificationError`
(medido). Nesse caso todo evento responde 400, e o painel do Resend mostra as falhas. `apps/api/env.ts` não muda, porque
`keys()` chama `createEnv` sozinho, como em `packages/payments/keys.ts:16`.

## 12. Rota `POST /webhooks/email`

| Situação | Status | `error.code` |
|---|---|---|
| Sem `RESEND_TOKEN`, `RESEND_FROM` ou `RESEND_WEBHOOK_SECRET` | 503 | `EMAIL_NOT_CONFIGURED` (já existe) |
| Corpo acima de 256 KiB | 413 | `VALIDATION_FAILED` (já existe) |
| Assinatura ausente ou inválida | 400 | `VALIDATION_FAILED` |
| Falha ao gravar | 500 | `EMAIL_WEBHOOK_HANDLER_FAILED` (novo) |
| Evento aplicado, repetido ou ignorado | 200 | `{ "ok": true }` |

```ts
export const POST = async (request: Request): Promise<Response> => {
    if (!isEmailWebhookConfigured()) {
        return notConfigured();
    }
    const requestId = requestIdFrom(request);
    const body = request.body
        ? await readCappedBody(request.body, WEBHOOK_MAX_BYTES)
        : Buffer.alloc(0);
    if (!body) {
        return tooLarge();
    }

    const event = verifyEmailWebhook(body.toString("utf8"), request.headers);
    if (!event) {
        logEvent("email", "webhook-failed", { requestId });
        return signatureRejected();
    }

    const parsed = parseEmailEvent(event);
    if (parsed.status === "malformed") {
        await alertEvent("email", "webhook-malformed", { requestId });
        return ok();
    }
    if (parsed.status === "ignored") {
        return ok();
    }

    try {
        await emailDeliveryIssueRepository.apply(parsed.address, parsed.change);
    } catch {
        await alertEvent("email", "webhook-handler-failed", { requestId });
        return handlerFailed();
    }
    return ok();
};
```

Payload de exemplo:

```json
{
  "type": "email.bounced",
  "created_at": "2026-12-28T12:00:00.000Z",
  "data": {
    "email_id": "msg-1",
    "to": ["user@example.com"],
    "bounce": { "type": "Permanent", "subType": "General", "message": "..." }
  }
}
```

`parseEmailEvent` fica em `(shared)/validation/email-event.schema.ts`. Primeiro lê só `type`; tipo não tratado é
`ignored` sem validar o resto. Para os quatro tratados, valida `created_at` (`z.coerce.date()`), `data.email_id` e
`data.to`. Mais de um destinatário é `ignored`: o evento não diz qual deles falhou, e nenhum envio do core faz isso.

## 13. Persistência

```ts
// (shared)/lib/email-delivery.ts
export const emailDeliveryIssueId = (email: string): string =>
    createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

export type EmailDeliveryChange = {
    outcome: "delivered" | EmailDeliveryIssueReason;
    messageId: string;
    occurredAt: Date;
};

export type EmailDeliveryState = {
    reason: EmailDeliveryIssueReason | null;
    lastEventAt: Date;
    failedMessageIds: string[];
};

/** Null when the event changes nothing: a repeated delivery, or one for an address never marked. */
export function nextEmailDeliveryState(
    current: EmailDeliveryState | null,
    { outcome, messageId, occurredAt }: EmailDeliveryChange
): EmailDeliveryState | null {
    if (!current && outcome === "delivered") {
        return null;
    }
    const known = current?.failedMessageIds ?? [];
    const didNotArrive = outcome === "bounced" || outcome === "suppressed";
    const isNewFailure = didNotArrive && !known.includes(messageId);
    const isNewer = !current || occurredAt > current.lastEventAt;
    if (!(isNewer || isNewFailure)) {
        return null;
    }
    const reason = outcome === "delivered" ? null : outcome;
    return {
        reason: isNewer ? reason : current.reason,
        lastEventAt: isNewer ? occurredAt : current.lastEventAt,
        failedMessageIds: isNewFailure
            ? [...known, messageId].slice(-FAILED_MESSAGES_MAX)
            : known,
    };
}
```

`FAILED_MESSAGES_MAX = 20`.

Documento `emailDeliveryIssue/<sha256>`:

| Campo | Tipo | Observação |
|---|---|---|
| `reason` | `"bounced"`, `"complained"`, `"suppressed"` ou `null` | `null` depois de uma entrega |
| `lastEventAt` | Timestamp | `created_at` do evento, não a hora da chegada |
| `failedMessageIds` | `string[]` | até 20, só devolução e supressão |
| `expiresAt` | Timestamp | gravação + 365 dias; lido pela TTL |
| `createdAt`, `updatedAt` | Timestamp | |

`(shared)/repositories/email-delivery-issue.repository.ts` estende `BaseRepository` com
`super(db, "emailDeliveryIssue", emailDeliveryIssueMapper)`, para o teste de retenção achar o nome da coleção, e declara
`const RETENTION_DAYS = 365;`. Métodos:

- `apply(address, change)`: transação com `get`, `nextEmailDeliveryState` e `set`.
- `findByEmails(emails)`: `getAll` sobre ids únicos, `Map` por id, sem os vencidos. Lista vazia não vai ao banco.
- `purgeByEmail(email)`: `delete` direto; documento inexistente não é erro.

O mapper normaliza `Timestamp` para ISO e descarta `reason` desconhecido como `null`.

```ts
// (shared)/lib/email-delivery-issues.ts
export async function readEmailDeliveryIssues(
    emails: (string | null | undefined)[]
): Promise<EmailDeliveryIssues> // { issueOf(email), failedMessage(email, messageId) }
```

`issueOf` devolve `EmailDeliveryIssueDTO | undefined`. `failedMessage` devolve booleano e atende só o convite. Sem
configuração ou com erro de leitura (registrado como `email delivery-issues-read-failed`), os dois respondem vazio. O
arquivo é separado de `email-delivery.ts` para o repositório não importar quem o importa.

## 14. Código existente a adaptar

```diff
 // routes/account/route.ts:29 (GET e PUT passam por aqui)
-): Promise<AccountDTO> => ({
-    ...(await withAvatarUrl(merged)),
-    ...
-});
+): Promise<AccountDTO> => {
+    const account = await withAvatarUrl(merged);
+    const issues = await readEmailDeliveryIssues([account.email]);
+    const emailDeliveryIssue = issues.issueOf(account.email);
+    return {
+        ...account,
+        ...(emailDeliveryIssue ? { emailDeliveryIssue } : {}),
+        planAccess: toPlanAccess(merged),
+        reengagementEmailsAvailable: reengagementEmailsAvailable(),
+    };
+};
```

```diff
 // (shared)/lib/lifecycle-email-delivery.ts, remindPage
     const accounts = await resolveAccounts(due);
+    const issues = await readEmailDeliveryIssues(
+        due.map((profile) => accounts.get(profile.reference_id)?.email)
+    );
 ...
-        const outcome = canReceive(account)
+        const outcome =
+            canReceive(account) && !issues.issueOf(account.email)
             ? await remind(profile, account, now)
             : "skipped";
```

```diff
 // (shared)/lib/organization-invitation.ts, deliverInvitation
-): Promise<OrganizationInvitationDelivery> {
+): Promise<{ delivery: OrganizationInvitationDelivery; messageId: string | null }> {
 // routes/organization/invitations/route.ts, depois do envio
+            if (messageId && isEmailWebhookConfigured()) {
+                await organizationInvitationRepository
+                    .update({ id: outcome.invitation.id, emailMessageId: messageId })
+                    .catch(() => logEvent("organization", "invitation-message-id-failed", { requestId }));
+            }
```

| Arquivo | Mudança |
|---|---|
| `routes/users/route.ts:42` | lê a situação de todos os e-mails da lista em um lote e acrescenta o campo a quem tem marca |
| `(shared)/mappers/organization-invitation.mapper.ts` | `emailMessageId: string \| null` no record e na lista de `toPersistence`; `toOrganizationInvitationDTO` recebe `deliveryFailed`, com padrão `false` |
| `(shared)/repositories/organization-invitation.repository.ts:151` | `emailMessageId: null` no documento de `issue` |
| `routes/organization/invitations/route.ts:29` | lê em lote os e-mails da lista e passa `issues.failedMessage(email, emailMessageId)`; o POST responde `false` |
| `(shared)/lib/account-erasure.ts:281` | `purgeByEmail(input.email)` no fim do passo `profile`, se houver e-mail |
| `(shared)/lib/account-export.ts:171` | lê a situação e inclui o campo quando houver marca |
| `apps/api/proxy.ts:142` | `/webhooks/email` em `RATE_LIMIT_EXEMPT_PATHS`; o comentário passa a falar dos dois provedores |
| `firestore.indexes.json` | `fieldOverrides` com `emailDeliveryIssue`, `expiresAt`, `ttl: true`, `indexes: []` |

`deliverInvitation` só tem um chamador, então o retorno pode mudar sem compatibilidade.

## 15. Front (`apps/app`)

```
shared/components/ui/EmailDeliveryNotice.tsx                               novo
app/[locale]/(authenticated)/(common)/layout.tsx                           aviso nos dois layouts, depois de EmailNotVerifiedNotice (:95 e :109)
.../(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx:118     selo na coluna de e-mail
.../(common)/(pages)/organization/(components)/OrganizationInvitationsTable.tsx:39   selo na coluna de e-mail
```

```tsx
export function EmailDeliveryNotice() {
    const { dictionary, locale } = getDictionary();
    const { data: account } = useMyAccount();
    const guardNavigation = useGuardedLinkNavigate();

    if (!account?.emailDeliveryIssue) {
        return null;
    }

    const copy = dictionary.apps.app.shared.emailDelivery;
    const profileUrl = COMMON_ROUTES(dictionary, locale).account.profile.url;
    // div px-4 pt-4 > Alert role="region" aria-label={copy.regionLabel}
    //   MailWarningIcon aria-hidden, AlertTitle, <p> com {email}, <Link onClick={guardNavigation(profileUrl)}>
}
```

O link usa as mesmas classes de `LINK_CLASS` do aviso do admin. Exporte a constante de lá se couber sem mexer em mais
nada; se não, repita a string. Sem `queryKey` nova, sem formulário, sem prefetch.

## 16. Textos

`packages/internationalization/translations/apps/app/shared/emailDelivery.ts`, registrado em `shared/index.ts`:

| Chave | pt-br | en | es |
|---|---|---|---|
| `regionLabel` | Problema com o seu e-mail | Problem with your email | Problema con tu correo |
| `title` | Nossos e-mails não chegam até você | Our emails are not reaching you | Nuestros correos no te llegan |
| `description` | As mensagens para {email} não estão sendo entregues. Troque o e-mail da conta para voltar a receber códigos e avisos. | Messages to {email} are not being delivered. Change your account email to receive codes and notices again. | Los mensajes a {email} no se están entregando. Cambia el correo de la cuenta para volver a recibir códigos y avisos. |
| `changeEmail` | Trocar e-mail | Change email | Cambiar correo |
| `viewEmail` | Ver e-mail da conta | View account email | Ver correo de la cuenta |

`pages/admin/users.ts`, em `list.emailDeliveryIssue`:

| Chave | pt-br | en | es |
|---|---|---|---|
| `bounced` | E-mail devolvido | Email bounced | Correo devuelto |
| `complained` | Marcou como spam | Marked as spam | Marcó como spam |
| `suppressed` | Envio suspenso | Sending suspended | Envío suspendido |

`pages/common/organization.ts`, em `invitations.notDelivered`: "Não entregue", "Not delivered", "No entregado".

`packages/shared/utils.ts`, em `apiErrors.EMAIL_WEBHOOK_HANDLER_FAILED`, ao lado de `PAYMENTS_WEBHOOK_HANDLER_FAILED`
(:118, :395, :675) e com o mesmo tom. Em espanhol, as telas vizinhas usam "correo".

## 17. Testes

Todos no nível unitário, com o setup que já existe. Nenhum exige emulador: a ordem e a repetição são provadas na função
pura, e a transação só a envolve.

| Arquivo | O que prova |
|---|---|
| `packages/email/__tests__/webhook.test.ts` (novo) | assinatura válida, corpo alterado, horário antigo, cabeçalho ausente, segredo ausente ou com base64 inválido |
| `packages/email/__tests__/credentials.test.ts` | segredo vazio é ausência; prefixo errado falha |
| `apps/api/__tests__/emailDelivery.test.ts` (novo) | `nextEmailDeliveryState`: repetição, ordem, entrega sem documento, reclamação sem id de falha, teto de 20; id igual para maiúsculas e espaços |
| `apps/api/__tests__/emailEventSchema.test.ts` (novo) | tipos tratados, devolução temporária, sem `bounce`, dois destinatários, formato inesperado |
| `apps/api/__tests__/emailWebhookRoute.test.ts` (novo) | tabela de status da seção 12, sem gravação em 400, 413 e 503 |
| `apps/api/__tests__/emailDeliveryIssues.test.ts` (novo) | sem configuração não lê; erro vira vazio; vencido conta como ausente |
| `lifecycleEmailDelivery.test.ts` | endereço marcado soma em `skipped` e não faz claim |
| `accountRoute.test.ts` | campo no GET e no PUT, e ausente sem marca |
| `usersRoute.test.ts` | uma leitura em lote para a lista inteira |
| `organizationInvitationsRoute.test.ts` | `deliveryFailed` só com o id daquele convite; id gravado só com o webhook configurado; falha ao gravar o id não derruba o POST |
| `accountErasure.test.ts`, `accountExportRoute.test.ts` | remoção sem o segredo; campo na exportação |
| `proxy*.test.ts` | `/webhooks/email` sem orçamento |
| `firestoreRetention.test.ts` | já cobra a TTL e a ROPA; não editar |
| `apps/app/__tests__/emailDeliveryNotice.test.tsx` (novo) | sem marca, com marca, conta social, endereço no texto |
| `organizationTeamPage.test.tsx`, `usersListLastAccess.test.tsx` | selo presente e ausente |

## 18. Env, diagnóstico e documentação

| Arquivo | Mudança |
|---|---|
| `apps/api/.env.example:52` | `RESEND_WEBHOOK_SECRET=""` com comentário: opcional, sem ele a rota responde 503 |
| `scripts/env-doctor/rules.mjs:114` | entrada opcional com `apps: API`, fora do `each` das obrigatórias |
| `scripts/env-doctor/features.mjs:134` | item "Situação de entrega do e-mail", que exige também `RESEND` |
| `scripts/vercel-provision/.env.example:44` e `__tests__/` | variável nova; é segredo, então não entra na lista de legíveis de `variables.mjs:27` |
| `docs/PRE-PRODUCTION.md` | §1.15 (:442, :462) passa a cinco coleções; §3 ganha o cadastro do endpoint, com caixa desmarcada |
| `docs/SECURITY.md` | contagem de rotas (102 no total, 28 sem guard; meça de novo), linha na tabela de rotas públicas, na de rate limit e no parágrafo do corpo cru |
| `docs/ROPA.md` | registro 4 e registro do convite citam a coleção e o id da mensagem; linha na tabela de prazos |
| `docs/SUBPROCESSORS.md` | o Resend passa a devolver eventos de entrega |
| `docs/FORKING.md:718`, `:907` e `docs/SETUP.md:124` | variável opcional, passo do endpoint e aviso sobre dividir a conta do Resend |
| `docs/delivery/02-infra-hardening.md:122` | cinco políticas de TTL |
| `docs/INCIDENT-RESPONSE.md:54` | segredo novo na lista de rotação |

A linha da ROPA precisa ter esta forma exata, porque o teste a lê:

```
| `emailDeliveryIssue` | `expiresAt` | 365 dias | `RETENTION_DAYS` em `apps/api/(shared)/repositories/email-delivery-issue.repository.ts` |
```

`turbo.json`, `readiness.ts`, `connection.mjs` e `apps/api/env.ts` não mudam. `CHANGELOG.md` e `specs/BACKLOG.md` ficam
para o fechamento da spec.

## 19. Infraestrutura (vai para o `PRE-PRODUCTION.md`)

1. Cadastrar no Resend o endpoint `https://<domínio da api>/webhooks/email` com `email.bounced`, `email.complained`,
   `email.suppressed` e `email.delivered`. O plano gratuito inclui um endpoint.
2. Gravar o segredo do endpoint em `RESEND_WEBHOOK_SECRET`, no projeto da `api` na Vercel, e republicar.
3. Publicar `firestore.indexes.json` para criar a TTL. Exige o plano Blaze, como as outras.
4. Enviar para um endereço de teste de devolução do Resend e conferir a marca em `/admin/users`.
5. Com um endereço suprimido, pedir a troca de e-mail e conferir que o link chega ao novo (seção 21).

## 20. Ordem de implementação e commits

Implemente os textos antes do app, porque o typecheck do app depende deles. Os commits seguem a ordem do repositório:

1. `feat(sdk): add email delivery issue to account, user and invitation types`
2. `feat(email): verify provider webhook signatures`
3. `feat(api): record undeliverable addresses from the email webhook` (coleção, rota, proxy, TTL e linha da ROPA, que o
   teste de retenção cobra junto)
4. `feat(api): expose email delivery issues to the account holder and admins`
5. `feat(api): skip undeliverable addresses in re-engagement emails`
6. `feat(api): flag undelivered organization invitations`
7. `feat(api): erase and export email delivery issues`
8. `feat(app): warn the account holder when emails do not arrive`
9. `feat(app): mark undeliverable addresses in users and invitations`
10. `feat(internationalization): add email delivery copy`
11. `chore: declare the email webhook secret in env tooling`
12. `docs: describe the email delivery webhook setup`
13. `docs(features): email-delivery-status`

## 21. O que não foi confirmado

A sessão não teve acesso à documentação do Resend. Estes pontos vêm da spec (consultada em 2026-12-23) ou de
conhecimento anterior, e o `/develop` deve conferi-los se tiver acesso:

| Ponto | Se estiver errado |
|---|---|
| Formato do payload: `data.email_id`, `data.to` como lista e `data.bounce.type` igual a `Permanent` | o evento cai em `malformed` (alerta) ou é ignorado; ajuste só em `email-event.schema.ts` |
| `email.suppressed` existe como evento de webhook e traz o `email_id` do envio | a marca dependeria só da devolução original, e o convite a endereço já suprimido não teria selo |
| A API do Resend aceita o envio para endereço suprimido e avisa depois | se recusasse na hora, a troca de e-mail travaria: a rota só manda o link quando o aviso ao endereço atual é aceito (`routes/account/email/route.ts:147`) |

O terceiro ponto importa mais, porque a troca de e-mail é a saída que o aviso oferece. A existência de
`email.suppressed` com `email_id`, segundo a spec, indica que o Resend aceita o envio e suspende depois, mas isso não foi
medido. Por isso `routes/account/email/route.ts` não muda nesta entrega: o aviso ao endereço atual protege contra troca
feita com sessão roubada, e não vale afrouxar essa regra por suposição.

Se o `/develop` ou o item 5 da seção 19 mostrar que o Resend recusa na hora, a correção é pequena: a rota continua
tentando o aviso e só segue sem ele quando `readEmailDeliveryIssues([email])` traz marca para o endereço atual. Sem marca,
a falha do aviso continua respondendo `EMAIL_SEND_FAILED`. Cubra os dois casos em teste da rota.

Páginas a conferir: <https://resend.com/docs/webhooks/emails/bounced>,
<https://resend.com/docs/webhooks/emails/suppressed>, <https://resend.com/docs/webhooks/emails/complained>,
<https://resend.com/docs/webhooks/verify-webhooks-requests>,
<https://resend.com/docs/dashboard/emails/suppression-list>.

## 22. Perguntas em aberto

Nenhuma muda o que será construído. A spec já decidiu que o aviso não bloqueia, e as escolhas técnicas estão na seção 4
com a alternativa descartada.

Uma escolha passa do texto do corte e pode ser revista por quem aprovar o plano: tratar `email.delivered` para tirar a
marca (seção 4.1).

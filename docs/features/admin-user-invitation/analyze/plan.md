# Admin convida o usuário em vez de criar a senha dele

- Spec: `specs/features/admin-user-invitation.md` (lida inteira; o corte dela não muda aqui)
- Branch: `feat/admin-user-invitation`, base `origin/main` em `10dca926`
- Projetos: `sdk`, `api`, `email`, `app`, `analytics`, `internationalization`
- Nada foi executado nesta etapa. As afirmações sobre o código vêm de leitura; o que depende de execução está na
  §8.3, "Verificar no `/test`".

Abreviações de caminho usadas abaixo:

| Sigla | Caminho |
|-------|---------|
| `API` | `apps/api/(shared)` |
| `ROTAS` | `apps/api/app/(routes)` |
| `USERS` | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users` |
| `PUB` | `apps/app/app/[locale]/(unauthenticated)` |
| `I18N` | `packages/internationalization/translations` |

## 0. Resumo das oito escolhas

| # | Pergunta | Escolha | Visível ou de produto |
|---|----------|---------|-----------------------|
| 1 | A conta nasce quando? | Só no aceite. O pendente mora na coleção nova `userInvitation` | sim |
| 2 | Como reaproveitar o convite de organização? | Extrair token, hash, prazo, espera e envio para `API/lib/invitation.ts`, usado pelos dois convites | não |
| 3 | Como a app sabe se há e-mail? | `GET /users/invitations` devolve `{ enabled, items }`; a API recusa a combinação errada nas duas direções | não |
| 4 | Página pública | `/{locale}/invite/account?token=`, um código só (`USER_INVITATION_INVALID`), três caminhos novos na lista estrita, medição desligada em URL com token | sim |
| 5 | Uso único e corridas | A transação do aceite apaga o convite antes de criar a conta; falha tratada devolve o convite | não |
| 6 | E-mail já cadastrado | 409 no convite e no aceite; nenhuma conta muda | sim |
| 7 | E-mail confirmado e entrada | Confirmado no aceite; a app entra com a senha recém-definida, como no cadastro | sim |
| 8 | Falha de entrega | 201 com `delivery: "failed"`, convite gravado, aviso na tela | sim |

## 1. Contexto, objetivo e corte

Hoje `POST /users` recebe a senha digitada pelo admin (`ROTAS/users/route.ts:52`, `:69`;
`API/validation/user-admin.schema.ts:10`) e o formulário pede a senha duas vezes (`USERS/(components)/UserFormFields.tsx:49-69`).
O admin fica sabendo a senha da pessoa e precisa entregá-la por fora do produto.

Com e-mail configurado, o admin passa a informar nome, e-mail e tipo, e a pessoa recebe um link para escolher a
própria senha. Sem e-mail, nada muda.

**Corte (os sete itens da spec, numerados para rastreio):**

| Item | Texto |
|------|-------|
| M1 | O cadastro pede nome, e-mail e tipo e envia o convite; os campos de senha saem quando há e-mail |
| M2 | A pessoa abre o link, define a senha dentro da política e entra |
| M3 | O link vale 7 dias e serve uma vez só |
| M4 | A lista mostra quem não aceitou, com reenviar e cancelar |
| M5 | Reenviar invalida o link anterior |
| M6 | Convite e aceite ficam na trilha de auditoria |
| M7 | Sem e-mail, o cadastro com senha continua como hoje |

**Fora:** convite em massa, fechar o cadastro público, aceitar com login social e redefinir a senha de quem já usa o
produto (spec, "Fora do corte"). Este plano também não audita o cancelamento, não mostra ao convidado quem o convidou
na página e não manda e-mail de boas-vindas depois do aceite.

- Área: admin do painel e uma página pública da `apps/app`. `apps/web`: N/A.
- Modo de produto: os dois (`subscription` e `simple`). Sem dependência de plano ou assinatura.
- Layouts `single` e `split`: `invite` já é segmento da zona da app (`packages/next-config/app-layout.ts:42-57`).

### 1.1 Fontes

Spec e código. Sem card, print ou Figma. As duas URLs públicas da spec (OWASP ASVS 5.0.0 e Clerk) foram consultadas
por quem escreveu a spec e não foram reabertas.

### 1.2 As referências da spec conferidas contra o código atual

Todas as linhas citadas em "O que já existe no repo" continuam válidas depois do merge de `origin/main`:
`users/route.ts:46` e `:69`, `user-admin.schema.ts:10` e `:12`, `UserFormFields.tsx:49-69` e `:70-80`,
`organization-invitation.ts:14-49`, `organization/invitations/route.ts:155-178`, `auth-action-links.ts:28` e
`organization-members.ts:5`.

A mudança da base que toca a tarefa é a divisão dos dicionários do cliente: o layout raiz manda só a fatia da app e o
idioma da página (`apps/app/app/layout.tsx:88-91`). Textos novos em `apps.app.pages.*` e `packages.shared` já entram nela.

## 2. Dados (Firestore)

### 2.1 Escolha 1: a conta nasce no aceite

O pendente é um documento próprio. Não há usuário no Firebase Auth nem perfil em `user` até a pessoa definir a senha.

| Área | O que acontece com o pendente | Evidência |
|------|-------------------------------|-----------|
| Endereço | Livre no Firebase Auth. Cancelar ou deixar vencer não deixa conta órfã | uma conta arquivada, ao contrário, segura o endereço: arquivar desativa, não apaga (`ROTAS/users/[id]/route.ts`) |
| Contagens do admin | Não entram. `summary`, `activitySummary` e o funil contam documentos `user` | `API/repositories/user.repository.ts:370-381`, `:384`, `:398` |
| `GET /users` | Sem mudança de contrato. O seletor de personificação, os filtros da auditoria e as contas de feature flag seguem recebendo só contas | `apps/app/shared/hooks/useListUsers.ts`, consumido por essas telas |
| Lista, busca e paginação | A tela junta os pendentes às contas. A busca e a paginação da `Table` são em memória, então valem para os dois | `USERS/(pages)/(home)/UsersListClient.tsx:265-279` |
| Cadastro próprio com o mesmo e-mail | Continua possível, como conta comum. O convite deixa de valer no aceite (§4.7) | `ROTAS/auth/sign-up/route.ts:66-88` |
| "Esqueci minha senha" e link mágico | Não mandam nada: o endereço não tem conta. A resposta continua neutra | `API/lib/auth-action-links.ts:81-122` |
| Login social | Cria conta comum, como hoje. Não herda o tipo do convite | `ROTAS/auth/sign-in/provider/route.ts:67` |
| Desativar, editar, personificar | Não se aplicam: a linha pendente não tem `Switch`, edição nem "Ver conta" | §5.3 |
| E-mails de ciclo de vida | Sem boas-vindas, igual à conta criada pelo admin hoje. O idioma da tela de aceite fica gravado para os e-mails seguintes | `API/lib/welcome-email.ts:30-34`; `packages/sdk/src/types/user/user.ts:21-27` |
| Onboarding | Não aparece, igual à conta criada pelo admin hoje | `ROTAS/users/route.ts:81-84` |
| Exclusão e retenção | TTL apaga o vencido; a exclusão de conta também limpa convites daquele e-mail | §2.4 |
| Trilha | O envio não leva o e-mail do convidado; o aceite leva, porque aí já existe perfil | §6.2 |

**Alternativa descartada:** criar usuário e perfil no convite, com uma marca de pendente. O endereço ficaria ocupado, as
três contagens precisariam de filtro novo e o login com Google entraria na conta já existente, herdando o tipo (até
admin) sem passar pelo convite. "Esqueci minha senha" também pularia o prazo e o uso único. Cancelar viraria apagar conta.

**Custo aceito:** a lista passa a ter linhas que não são contas. Elas são marcadas e vêm de outra rota, então nenhum outro
consumidor de `GET /users` precisa saber delas.

### 2.2 Documento `userInvitation`

`id` = `sha256("user:" + e-mail normalizado)`, um por endereço.

| Campo | Tipo | Nulo | Para quê |
|-------|------|------|----------|
| `email` | string | não | Normalizado (`trim` + minúsculas) |
| `displayName` | string | sim | Nome que a conta recebe no aceite |
| `type` | `admin` ou `common` | não | Tipo que a conta recebe no aceite |
| `tokenHash` | string | não | `sha256` do token; o token em si não é gravado |
| `expiresAt` | timestamp | não | Envio + 7 dias; campo da política de TTL |
| `lastSentAt` | timestamp | não | Espera de 60 s entre envios |
| `createdAt`, `updatedAt`, `deletedAt` | timestamp | só `deletedAt` | Padrão do `BaseRepository` |

Não há `acceptedAt`: aceitar apaga o documento (§4.6). Não há id nem e-mail de quem convidou, porque nada os leria. A
trilha guarda quem enviou.

**Por que não usar a coleção `organizationInvitation`:** o aceite dela é outra transação, com organização e vínculo
(`API/repositories/organization-invitation.repository.ts:292-351`). Uma coleção só obrigaria cada consulta a filtrar a
espécie, e um esquecimento deixaria um token de equipe abrir conta de admin.

### 2.3 Consultas

- Por `tokenHash` com igualdade e `limit(1)`, dentro da transação. Índice de campo único, automático.
- Lista completa para o admin, sem paginação, como `GET /users` (`user.repository.ts:351-362`). O TTL mantém a coleção
  pequena: um convite vencido some em até 24 h depois do vencimento.
- Nenhuma consulta filtra por `expiresAt`; `firestoreRetention.test.ts` proíbe.

Índice composto: nenhum. `firestore.rules` já nega tudo ao cliente (`firestore.rules:33-34`).

### 2.4 Retenção e exclusão

- `firestore.indexes.json`: política de TTL em `userInvitation.expiresAt`, igual à de `organizationInvitation` (`:144-147`).
- `API/lib/account-erasure.ts:173-181`: ao excluir a conta, apagar também `userInvitation` daquele e-mail. Cobre quem foi
  convidado, se cadastrou sozinho e depois pediu exclusão.
- `docs/ROPA.md`: linha na tabela de retenção (`:309` é o modelo) e menção no registro de contas. O teste
  `firestoreRetention.test.ts` falha sem a linha e sem a política.

Dados existentes: nada a migrar.

## 3. Contrato `@repo/sdk`

Arquivo novo `packages/sdk/src/types/user/invitation.ts`, exportado pelo índice de tipos:

```ts
export type UserInvitationStatus = "pending" | "expired";

/** The token never leaves the server: the invitation only travels by email. */
export type UserInvitationDTO = {
    id: string;
    email: string;
    displayName: string | null;
    type: UserType;
    status: UserInvitationStatus;
    expiresAt: string;
    lastSentAt: string;
    createdAt: string;
};

export type UserInvitationsDTO = {
    /** Whether this deployment can email the link. When false, accounts are created with a password. */
    enabled: boolean;
    items: UserInvitationDTO[];
};

export type CreateUserInvitationRequest = {
    email: string;
    type: UserType;
    displayName?: string;
    /** Language of the invitation email and of the link inside it. */
    locale?: UserPreferences["locale"];
};

export type UserInvitationDelivery = "sent" | "failed";

export type CreateUserInvitationResponse = {
    invitation: UserInvitationDTO;
    delivery: UserInvitationDelivery;
};

export type UserInvitationPreviewDTO = { email: string; expiresAt: string };

export type AcceptUserInvitationRequest = {
    token: string;
    password: string;
    locale?: UserPreferences["locale"];
};

export type AcceptUserInvitationResponse = { email: string };
```

Em `packages/sdk/src/actions/user/user/action.ts`, cinco métodos no formato dos que já existem (`:23-90`):
`listInvitations`, `invite`, `cancelInvitation(id)`, `previewInvitation(token)` e `acceptInvitation(body)`.

Em `packages/sdk/src/types/audit/audit.ts`: `USER_INVITATION_SEND = "user.invitation.send"` e
`USER_INVITATION_ACCEPT = "user.invitation.accept"`.

`AdminCreateUserRequest` (`user.ts:90-95`) e `UserWithAuthDTO` não mudam. Quem quebra no typecheck com as ações novas:
`API/lib/audit-level.ts:12` (`Record<AuditAction, …>`) e as frases de atividade da conta
(`accountActivityCopy.ts:3-4`, `accountActivityCopy.test.ts:19`).

## 4. API

### 4.1 Escolha 2: um mecanismo só de convite

`API/lib/organization-invitation.ts` mistura o que é de qualquer convite (`:14-61`, `:117-148`) com o que é de
organização (`:15`, `:63-115`). A parte geral vai para `API/lib/invitation.ts`:

```ts
/** Every invitation email says "7 days" in its copy; change both together. */
export const INVITATION_TTL_DAYS = 7;
export const INVITATION_RESEND_COOLDOWN_SECONDS = 60;

export const generateInvitationToken: () => string;
export const hashInvitationToken: (token: string) => string;
export const normalizeInvitationEmail: (email: string) => string;
export const invitationDocumentId: (scope: string, normalizedEmail: string) => string;
export const invitationExpiry: (now: Date) => Date;
export const invitationResendNotBefore: (now: Date) => Date;
export const isInvitationOpen: (data: DocumentData | undefined, now: Date) => boolean;
export const isInvitationRecentlySent: (
    data: DocumentData | undefined, now: Date, resendNotBefore: Date
) => boolean;

export function deliverInvitation(input: {
    to: string; token: string; inviterEmail: string | null; locale: Locale;
    path: "invite" | "invite/account";
    action: "organizationInvitation" | "userInvitation";
}): Promise<"sent" | "failed">;
```

`organization-invitation.ts` fica com `ORGANIZATION_PENDING_INVITATIONS_MAX`, `isMemberOfOrganization` e
`isOrganizationActive`. O id dos documentos de organização não muda: a fórmula é a mesma e o escopo dela segue sendo o
`organizationId`. As constantes não têm uso fora desse arquivo e de documentos (`docs/ROPA.md:309`,
`docs/PRE-PRODUCTION.md:1042`), que mudam junto.

As rotas do convite de usuário não passam por `whenOrganizationMembersEnabled` (`organization-members.ts:5-28`), então
funcionam no fork com membros desligados.

**Descartado:** importar direto de `organization-invitation.ts` (funciona, mas prende o convite de usuário a um módulo que
um fork B2C pode apagar) e usar o link de redefinição do Firebase (validade curta do provedor e exige conta criada).

### 4.2 Rotas

| Método e caminho | Guard | Sucesso | Limite |
|------------------|-------|---------|--------|
| `GET /users/invitations` | `requireAdminApi` | 200 `{ enabled, items }` | padrão |
| `POST /users/invitations` | `requireAdminApi` | 201 `{ invitation, delivery }` | estrito, só `POST` |
| `DELETE /users/invitations/[id]` | `requireAdminApi` | 204 | padrão |
| `POST /users/invitations/preview` | nenhum, por definição | 200 `{ email, expiresAt }` | estrito |
| `POST /users/invitations/accept` | nenhum, por definição | 201 `{ email }` | estrito |
| `POST /users` (existente) | `requireAdminApi` | igual a hoje | padrão |

Segmento estático vence dinâmico no App Router, então `/users/invitations` não cai em `users/[id]`; já é assim com
`/users/summary`. Dentro de `invitations`, `preview` e `accept` só têm `POST` e `[id]` só tem `DELETE`.

Reenviar é repetir o `POST` com os dados da linha, como faz a tabela de organização
(`OrganizationInvitationsTable.tsx:87-91`). O id é o mesmo e o hash é trocado, então o link anterior morre (M5).
**Descartado:** `POST /users/invitations/[id]/resend`. A lista estrita casa por igualdade exata
(`apps/api/proxy.ts:95-129`), e um caminho com id ficaria fora dela sem mexer no casador.

### 4.3 Escolha 3: saber antes de montar o formulário

`canSendAuthActionLink()` já responde o que interessa: e-mail ligado e endereço da app conhecido
(`API/lib/auth-action-links.ts:28-30`). `GET /users/invitations` o expõe em `enabled`, atrás do guard de admin.

A API recusa as duas combinações erradas:

- `POST /users` com e-mail configurado: 409 `USER_INVITATION_REQUIRED`, antes de ler o corpo.
- `POST /users/invitations` sem e-mail: 503 `EMAIL_NOT_CONFIGURED`, antes de ler o corpo, como em
  `organization/invitations/route.ts:55-60`.

Nenhum outro cliente do repositório cria usuário por `POST /users`: a única chamada é `USERS/(hooks)/useUserCrud.tsx:40`.

**Descartado:** variável `NEXT_PUBLIC_*` na app (duas fontes para o mesmo fato, e a spec diz "nenhuma variável nova");
rota só de disponibilidade (mais um caminho para o que a lista já precisa carregar); deixar `POST /users` aberto com
e-mail ligado (a regra viveria só na tela).

### 4.4 Validação (Zod), em `API/validation/user-invitation.schema.ts`

- `parseCreateUserInvitation`: `email` (e-mail, até 320), `type`, `displayName` opcional até 120, com `trim` e vazio virando
  ausente, `locale` opcional. Mesmos limites de `user-admin.schema.ts:8-13`.
- `parseUserInvitationToken`: `token` não vazio, com o mesmo teto de `parseInvitationToken` (`organization.schema.ts`).
- `parseAcceptUserInvitation`: token, `password: newPasswordSchema` (`password.schema.ts:10`) e `locale`. Senha curta responde
  `AUTH_PASSWORD_TOO_SHORT` antes de procurar o token, então a resposta não diz nada sobre ele.

### 4.5 Erros

| `error.code` | Status | Onde | Em `apiErrors` |
|--------------|--------|------|----------------|
| `USER_INVITATION_REQUIRED` | 409 | `POST /users` com e-mail ligado | novo |
| `USER_INVITATION_RECENTLY_SENT` | 429 | reenvio antes de 60 s | novo |
| `USER_INVITATION_NOT_FOUND` | 404 | cancelar o que já foi aceito, cancelado ou apagado pelo TTL | novo |
| `USER_INVITATION_INVALID` | 400 | preview e accept: inexistente, vencido, usado, cancelado ou substituído | novo |
| `USER_INVITATION_FAILED` | 503 (convite), 500 (aceite) | Firebase Auth indisponível | novo |
| `USERS_AUTH_EMAIL_ALREADY_IN_USE` | 409 | convite e aceite para e-mail com conta | existe |
| `EMAIL_NOT_CONFIGURED` | 503 | convite sem e-mail | existe |
| `AUTH_PASSWORD_TOO_SHORT` | 400 | aceite | existe |
| `USERS_AUTH_WEAK_PASSWORD` | 400 | aceite, recusa do Firebase | existe |
| `USERS_AUTH_RATE_LIMITED` | 429 | aceite, cota do Firebase | existe |
| `USERS_PROFILE_CREATE_FAILED` | 500 | aceite | existe |
| `VALIDATION_FAILED` | 400 | corpo malformado | existe |

### 4.6 Escolha 5: uso único e corridas

A transação do aceite acha o documento pelo hash, confere o prazo e apaga. Só quem apagou segue para criar a conta. Usado,
cancelado, substituído e inexistente viram a mesma coisa no banco, o que também garante a resposta única da escolha 4.

| Corrida ou falha | Resultado |
|------------------|-----------|
| Dois aceites ao mesmo tempo | Uma transação apaga; a outra relê, não acha e responde `USER_INVITATION_INVALID` |
| Cancelar durante o aceite | Cancelar também é transação. Se o aceite apagou antes, o admin recebe 404 e a lista é relida. Se o cancelamento veio antes, o aceite recebe INVALID |
| Reenviar durante o aceite | Pode gravar um convite para um endereço que acabou de ganhar conta. O aceite dele dá 409, e a lista esconde a linha (§5.3) |
| `createUser` recusa por senha fraca, cota ou erro | O convite volta como estava, se ninguém gravou outro no lugar. A pessoa tenta de novo com o mesmo link |
| `createUser` recusa por e-mail existente | O convite fica apagado: ele nunca mais serviria |
| Perfil falha depois do usuário criado | `deleteUser`, convite devolvido, 500 `USERS_PROFILE_CREATE_FAILED` |
| `deleteUser` também falha | Registro `user-invitation-rollback-failed`, sem devolver o convite. O usuário sem perfil ganha perfil comum ao entrar (`user-merge.ts:41-60`) |
| Processo morre entre apagar e criar | O convite se perde e some da lista. O admin convida de novo |
| Processo morre entre criar usuário e perfil | A pessoa entra com a senha escolhida e recebe perfil comum, nunca admin |

As duas últimas são o risco residual. A degradação perde um convite ou um privilégio, e não concede nenhum.

**Descartado:** marcar `claimedAt` e soltar depois de um tempo. Resolve a morte do processo, mas pede prazo de posse, um
estado a mais na lista e uma resposta para "em uso". **Também descartado:** guardar `acceptedAt`, como a organização. Isso
manteria e-mail e hash gravados sem uso.

### 4.7 Escolha 6: e-mail que já tem conta

- **No convite:** `getUserByEmail` antes de gravar. Achou, 409 `USERS_AUTH_EMAIL_ALREADY_IN_USE`, sem convite e sem e-mail.
  Vale também para conta desativada ou arquivada, cujo endereço segue ocupado; o texto do arquivamento já avisa isso
  (`I18N/apps/app/pages/admin/users.ts:36-37`). O admin já vê todos os e-mails, então a resposta não revela nada novo a ele.
- **No aceite:** quem decide é o `createUser`, que recusa e-mail repetido de forma atômica. A resposta é 409 e a página leva
  ao login e ao "Esqueci minha senha". O tipo, o nome e a senha da conta existente não mudam.

### 4.8 Escolha 7: confirmação, entrada e segundo fator

- A conta nasce com `emailVerified: true`. O token só viaja por e-mail, com 256 bits (`organization-invitation.ts:20-21`), e
  quem o apresenta provou acesso à caixa. Sem isso, a pessoa cairia na tela de código logo depois de provar o mesmo fato
  (`email-verification-code.ts:38-49`).
- A resposta não abre sessão. A app chama `signIn.mutate({ email, password })`, como o cadastro
  (`SignUpFormClient.tsx:96-108`). O caminho pós-login resolve painel comum ou admin e faz carga completa.
- Política de senha: `newPasswordSchema` no servidor e `PASSWORD_MIN_LENGTH` no formulário, os mesmos do cadastro.
- Segundo fator: `accountOwesSecondFactor` olha a conta (`session-tracker.ts:88`), e uma conta nova não tem. Não achei
  exigência de segundo fator por papel, então um admin convidado entra sem ele, igual a hoje.

**Descartado:** devolver token de sessão ou gravar cookie no aceite. Seria outro caminho de login a manter.

### 4.9 Escolha 8: falha de entrega

O convite é gravado, o e-mail sai em seguida, e a falha volta como 201 com `delivery: "failed"`, igual a
`organization/invitations/route.ts:153-178`. A tela mostra um aviso (não um erro) e a linha fica na lista para reenvio. O
log `invitation-delivery-failed` não leva o endereço. A espera de 60 s vale também depois de uma falha, como na
organização.

### 4.10 `apps/api/proxy.ts`

Acrescentar `/users/invitations`, `/users/invitations/preview` e `/users/invitations/accept` a
`STRICT_RATE_LIMITED_PATHS` (`:95-129`, de 33 para 36) e `["/users/invitations", ["POST"]]` a `STRICT_RATE_LIMITED_METHODS`
(`:132-139`), com a justificativa no comentário que já explica as entradas (`:39-94`). As três estão em
`contends_on` da spec: conflito provável com PR que mexa na mesma lista.

## 5. App

### 5.1 Rotas e renderização

| Rota | Mudança |
|------|---------|
| `/{locale}/admin/users` | `page.tsx` também pré-carrega os convites, dentro do `if (!(await isImpersonating()))` que já existe (`:21-29`) |
| `/{locale}/admin/users/create` | `page.tsx` vira Server Component com prefetch e metadata; o cliente vai para `CreateUserClient.tsx`; o `layout.tsx` irmão, que só existia pela metadata (`create/layout.tsx:4`), sai |
| `/{locale}/invite/account` | página pública nova |

A página pública não pede mudança no `apps/app/proxy.ts`: `/invite` está em `PUBLIC_PATHS` e `OOB_ACTION_PATHS` com
casamento por prefixo (`:97-121`), então ela abre sem sessão e não manda embora quem já está logado. Ela também não usa
`isOrganizationMembersEnabled()`, que fica só em `invite/page.tsx:42-44`; não há `layout.tsx` em `invite/` que imponha
esse 404.

### 5.2 Dados

`queryKeys.users.invitations()` = `["users", "invitations"]`. Fica dentro de `users.all`, então toda invalidação de usuários
já relê os convites. `queryKeys.userInvitation.preview(token)` fica à parte, para a página pública.

| Arquivo | Conteúdo |
|---------|----------|
| `USERS/(hooks)/useListUserInvitations.ts` | `fetchUserInvitationsList` + `useListUserInvitations` com `useAuthorizedQuery` |
| `USERS/(hooks)/useUserInvitationActions.ts` | `inviteUserMutation` (com `isResend` para escolher o texto) e `cancelInvitationMutation`, no molde de `useOrganizationActions.tsx:27-56` |
| `PUB/invite/account/hooks/useUserInvitation.ts` | `previewUserInvitation` + `useUserInvitationPreview` (`retry: false`) e `useAcceptUserInvitation` |

Erros que mudam a tela: `USER_INVITATION_REQUIRED` em `createUserMutation` e `EMAIL_NOT_CONFIGURED` em
`inviteUserMutation` invalidam `users.invitations()`, e o formulário troca de versão sem recarregar a página.
`USER_INVITATION_NOT_FOUND` no cancelamento invalida `users.all`.

### 5.3 Telas

**Direção visual** (`docs/DESIGN.md`, §2): superfícies de operação, variação 3, movimento 3, densidade 6. As
telas reaproveitam peças que já existem e nenhuma biblioteca entra. Referência de produto real: não consultada, porque a
sessão não tem chave do ThinkUI nem do Uizze.

**Cadastro.** O elemento que vence é o botão "Enviar convite".

- Enquanto `enabled` não chega: `Container` com `loading` e `FormSkeleton`. Falha ao carregar: `loadError` com "Tentar de
  novo". Nenhum dos dois formulários aparece por suposição.
- `enabled: true`: nome (opcional), e-mail e tipo, com uma frase explicando que a pessoa vai receber um link de 7 dias.
- `enabled: false`: o formulário atual, sem alteração.
- `UserFormFields` ganha o modo `"invite"`: e-mail habilitado, sem senha, com `displayName`.

**Lista.** Uma função pura, `buildUserListRows(users, invitations)`, em `USERS/(pages)/(home)/userListRows.ts`, devolve
`{ kind: "account" | "invitation" }` com `id`, `email`, `displayName`, `photoURL` e `type` no topo, para a busca seguir
funcionando.

- Convites vêm primeiro, do envio mais recente ao mais antigo. A página tem 10 linhas, e no fim da lista ninguém os
  acharia.
- Convite cujo e-mail já é de um usuário listado não aparece.
- Coluna "Ativo": no lugar do `Switch`, `Badge` "Convite pendente" (`secondary`) ou "Convite vencido" (`warning`).
- Coluna "Último acesso": "Vale até {data}", em texto apagado; no vencido, "—".
- Ações: "Reenviar convite" em `items` e "Cancelar convite" em `onDelete` com `deleteLabels`, o que já dá a confirmação e o
  retorno do foco (`action-menu.tsx:97-162`). Com `enabled: false`, "Reenviar" não aparece e "Cancelar" fica.
- Os botões da confirmação do `ActionsMenu` têm texto fixo no dicionário (`action-menu.tsx:252`, `:260`), "Sim" para
  confirmar. O título precisa ser uma pergunta ("Cancelar este convite?") para a resposta não ficar ambígua.
- Falha só nos convites: as contas continuam na tela e um `LoadErrorState` com "Tentar de novo" aparece acima da tabela.
- Atualizar relê as duas listas.

**Aceite público.** Tela nova, dentro do `AuthCard`. O elemento que vence é "Criar senha e entrar".

| Estado | O que mostra |
|--------|--------------|
| Sem `token`, `USER_INVITATION_INVALID` ou `VALIDATION_FAILED` | Um cartão só: "Este convite não vale mais", pedir outro a quem convidou, link para o login |
| Carregando | `AuthPending` |
| Sem `error.code` (rede) | Cartão com "Tentar de novo", como em `InvitationAcceptance.tsx:57-78` |
| Já logado | "Você está conectado como {e-mail}" e o botão "Sair e aceitar o convite" |
| Válido | E-mail convidado, validade, senha e confirmação |
| Enviando | Botão com `loading`; um `ref` barra o segundo envio |
| 409 e-mail em uso | Cartão com "Entrar" e "Esqueci minha senha" |
| Outro erro no aceite | `errorAlert`; o formulário fica, porque o convite foi devolvido |
| Conta criada, login automático falhou | Cartão de sucesso com link para o login |

O estado de sucesso é testado antes do de preview: reler o preview depois do aceite responderia "inválido" e trocaria o
cartão no meio do login.

Quem está logado, inclusive com a conta de outro endereço, precisa sair: o aceite cria uma conta e termina em login, o que
trocaria a sessão sem aviso. A página decide isso no servidor com `getAppSessionUser()`, como `invite/page.tsx:55-60`. A API
ignora sessão nessa rota. O `signOut` do provider navega para o login; por isso o retorno ao convite usa
`window.location.assign`.

**Movimento** (roteiro de `find-animation-opportunities`): nada novo. A troca do formulário e a chegada das linhas são
frequentes ou fazem parte da leitura; o pressionar dos botões e a entrada do diálogo já vêm do design system. **Toast:** só
por `useAlert()`: sucesso no envio e no cancelamento, aviso em `delivery: "failed"`.

Telas ou componentes novos para a `hallmark`: `UserInvitationAcceptance`. As telas para `/impeccable audit` são o aceite, o
cadastro em modo convite e a lista com pendentes.

### 5.4 Token fora de log, medição e Referer

| Canal | Situação |
|-------|----------|
| Log da API | O token vai no corpo; o proxy registra só o caminho |
| Registro de erro da app | A query é cortada antes de gravar (`packages/shared/utils/helpers/requestErrorReporter.ts`, `pathWithoutQuery`) |
| Referer | `no-referrer` nos dois apps (`apps/app/__tests__/securityHeaders.test.ts:169`) |
| Google Analytics e Vercel Analytics | **Vaza hoje** para qualquer link com token: as tags entram sem filtro de URL (`packages/analytics/provider.tsx:167-170`) |
| Log de acesso da hospedagem | A URL da página carrega `?token=`, como em `/invite` e `/reset-password`. Fica como risco aceito: o token vale uma vez e por 7 dias |

A correção da medição entra aqui porque a página nova dependeria dela, e na raiz ela também cobre os outros links. As duas
tags passam para um componente que não renderiza nada quando a query tem `token` ou `oobCode`:

```tsx
const CREDENTIAL_IN_QUERY = /(?:^|[?&]|%3F|%26)(?:token|oobCode)(?:=|%3D)/i;

function MeasurementTags({ gaMeasurementId }: { readonly gaMeasurementId: string | null }) {
    const searchParams = useSearchParams();
    // Both tags report the full address, and these parameters open an account by themselves.
    if (CREDENTIAL_IN_QUERY.test(searchParams?.toString() ?? "")) {
        return null;
    }
    return (
        <>
            <VercelAnalytics />
            {gaMeasurementId && <GoogleAnalytics gaId={gaMeasurementId} />}
        </>
    );
}

{measuring && (
    <Suspense fallback={null}>
        <MeasurementTags gaMeasurementId={gaMeasurementId} />
    </Suspense>
)}
```

O `Suspense` existe porque a landing tem páginas estáticas e `useSearchParams` sem ele derruba o build. A expressão também
pega o token dentro de `?redirect=`, que o convite de organização usa (`InvitationAcceptance.tsx:126-130`). Quem abre um
desses links chega por carga completa, então a tag ainda não estava na página.

**Descartado:** `beforeSend` da Vercel (resolve só uma das duas; o componente do Google não aceita `page_location`),
`history.replaceState` para limpar a barra (corre contra o carregamento da tag, e recarregar a página perderia o convite) e
token em `#fragmento` (o fragmento não chega ao servidor, mas a URL lida pelas tags o inclui, e o resto do produto usa
query).

### 5.5 Textos

Árvore nova, nos três idiomas:

```
apps.app.pages.admin.users
  form.invite: { hint, submit }
  list.invitation: { pending, expired, validUntil, resend, cancel, cancelConfirmTitle, cancelConfirmDescription }
  messages: + invited, inviteResent, inviteCanceled, inviteDeliveryFailed, invitationsLoadError
apps.app.pages.userInvitation            (arquivo novo, registrado em pages/index.ts)
  meta: { title, description }
  title, description, loading, expiresAt
  form: { password, confirmPassword, passwordPlaceholder, submit }
  validation: { passwordMin, passwordsDoNotMatch }
  signedIn: { body, signOut }
  invalid: { title, body }
  loadError: { title, body }
  emailInUse: { title, body, signIn, forgotPassword }
  accepted: { title, body, signIn }
apps.app.pages.admin.auditTrail … actionLabels: "user.invitation.send", "user.invitation.accept"
apps.app.pages.common.account.security.activity.actions: as mesmas duas chaves
packages.shared … apiErrors: os cinco códigos novos da §4.5
packages.email.actionLink: + inviteeFooterNote; actions.userInvitation { subject, preview, title, body, cta }
```

Copy pt-br de referência (tom de produto; en e es seguem o sentido):

| Chave | Texto |
|-------|-------|
| `form.invite.hint` | A pessoa recebe um link por e-mail e escolhe a própria senha. O link vale 7 dias. |
| `form.invite.submit` | Enviar convite |
| `list.invitation.cancelConfirmDescription` | O link enviado para {email} deixa de funcionar na hora. |
| `messages.inviteDeliveryFailed` | O convite foi criado, mas o e-mail não saiu. Reenvie pela lista em um minuto. |
| `userInvitation.title` | Crie sua senha |
| `userInvitation.form.submit` | Criar senha e entrar |
| `userInvitation.invalid.title` | Este convite não vale mais |
| `userInvitation.invalid.body` | O link pode ter vencido, já ter sido usado ou ter sido cancelado. Peça um convite novo a quem convidou você. |
| `USER_INVITATION_REQUIRED` | Este produto envia convites por e-mail. Cadastre a pessoa pelo convite, sem senha. |
| `USER_INVITATION_RECENTLY_SENT` | Este convite acabou de ser enviado. Espere um minuto para reenviar. |

O e-mail cita `name` = e-mail de quem convidou, ou a marca, como o de organização (`organization-invitation.ts:124-127`),
e diz "7 dias" e "uma vez". O rodapé padrão afirma "porque tem uma conta em {brand}"
(`I18N/packages/email/index.ts:5-6`), falso para o convidado; `EmailLayout` já aceita `footerNote` para esse caso
(`packages/email/components/layout.tsx:24-29`).

Acessibilidade: `h1` único pelo `AuthCard`, campos com rótulo, erro ligado ao campo pelo `HookForm*`, `Badge` sempre com texto,
`autoComplete="new-password"` e o e-mail da conta num campo `autoComplete="username"` escondido visualmente, para o
gerenciador de senhas gravar o par certo.

## 6. Autorização e segurança

### 6.1 Acesso

- Rotas de gestão: `requireAdminApi`. A personificação é somente leitura (`impersonation-read-only.ts:19-31`), então convidar,
  reenviar e cancelar respondem 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.
- Com o contexto no painel comum, `GET /users/invitations` devolve só convites de tipo comum, a mesma regra de `GET /users`
  (`users/route.ts:33-44`).
- Todo admin vê e cancela convite de qualquer admin: não há dono por registro nesta área.
- Convite de quem deixou de ser admin continua valendo até vencer ou ser cancelado. Não piora o quadro: hoje o mesmo admin
  cria uma conta admin definitiva na hora.
- Rotas públicas: token de 256 bits procurado por hash, limite estrito por IP, corpo limitado por `parseRequestJson`. O
  preview devolve só o e-mail convidado e a validade.
- O preview e o aceite dão o mesmo status e o mesmo corpo para vencido, usado, cancelado, substituído e inexistente. O 409
  de e-mail em uso só aparece para quem tem um token válido.

### 6.2 Auditoria

| Ação | Quando | Ator | Alvo | Nível |
|------|--------|------|------|-------|
| `user.invitation.send` | convite gravado, inclusive reenvio e entrega falha | admin | tipo `USER`, id e rótulo nulos | sensível |
| `user.invitation.accept` | conta e perfil criados | a própria pessoa | o próprio perfil, rótulo com o e-mail | sensível |

O envio não leva o endereço pelo motivo já registrado em `organization/invitations/route.ts:140-151`: a exclusão limpa rótulos
por id de perfil (`account-erasure.ts:263`), e quem não aceitou não tem perfil. **Limite a saber:** a trilha mostra quem
convidou e quem entrou, mas não liga um ao outro. Gravar o e-mail com hash foi descartado: o hash de um endereço conhecido é
reversível por tentativa.

## 7. Testes

Tudo em Vitest, no nível mais barato. Os arquivos ficam em `__tests__/` de cada workspace.

| Arquivo | Nível | Prova |
|---------|-------|-------|
| `apps/api/__tests__/userInvitationSchema.test.ts` | schema | limites, nome vazio vira ausente, senha curta |
| `apps/api/__tests__/userInvitationMapper.test.ts` | mapper | `Timestamp` para ISO, `pending` e `expired`, sem `tokenHash` no DTO |
| `apps/api/__tests__/userInvitationsRoute.test.ts` | rota com mocks | lista, `enabled` nos dois valores, recorte por contexto comum, 503 sem gravar, 409, 429, `delivery: "failed"` com convite gravado, trilha sem endereço, 404 no cancelamento, funciona com membros desligados |
| `apps/api/__tests__/userInvitationsPublicRoutes.test.ts` | rota com mocks | corpo idêntico para vencido e inexistente, senha curta sem tocar no repositório, `emailVerified: true`, tipo e nome do convite, devolução do convite em cada falha, não devolução no 409, rollback, trilha |
| `apps/api/__tests__/usersRoute.test.ts` (editar) | rota com mocks | 409 `USER_INVITATION_REQUIRED` com e-mail; os casos atuais rodam sem e-mail |
| `apps/api/__tests__/proxyUserInvitationBudget.test.ts` | proxy com mock | `POST` estrito, `GET` padrão, preview e accept estritos (molde: `proxyWaitlistBudget.test.ts`) |
| `auditLevel.test.ts`, `accountErasure.test.ts`, `firestoreRetention.test.ts` | unidade | contagem de ações sensíveis, limpeza por e-mail, TTL e linha do ROPA |
| `apps/api/__tests__/userInvitation.emulator.test.ts` | **emulador** | dois aceites paralelos com um vencedor, cancelar contra aceitar, reemissão mata o hash anterior, devolução não sobrescreve um convite mais novo |
| `packages/email/__tests__/templates.test.tsx` (editar) | render | título, link e rodapé próprios nos três idiomas |
| `apps/app/__tests__/userListRows.test.ts` | função pura | ordem, e-mail já cadastrado escondido, busca por nome e e-mail |
| `apps/app/__tests__/createUserForm.test.tsx` | componente | convite sem senha, senha sem e-mail, carregando, erro, troca de versão no `USER_INVITATION_REQUIRED` |
| `apps/app/__tests__/usersListInvitations.test.tsx` | componente | selo, menu, confirmação, sem `Switch`, sem "Reenviar" com `enabled: false`, falha parcial |
| `apps/app/__tests__/userInvitationAcceptance.test.tsx` | componente | todos os estados da §5.3, envio duplo, login chamado com a senha definida |
| `apps/app/__tests__/analyticsConsentProvider.test.tsx` (editar) | componente | tags ausentes com `token`, `oobCode` e token dentro de `redirect`; presentes sem eles |

O teste de emulador é o único que pede processo externo. Ele prova que a transação do Firestore serializa a leitura por
`tokenHash` e a exclusão; um repositório com mock passaria mesmo sem transação nenhuma. O precedente é
`organizationInvitation.emulator.test.ts`.

E2E em Playwright: não entra nesta fatia. A suíte roda sem provedor de e-mail (`docs/SETUP.md`, "Testes E2E"), que é o modo com
senha, e o fluxo fica coberto pelos testes acima e pela passada do `/test`.

## 8. O que o `/test` percorre

### 8.1 Preparo

- Emulador do Firebase, `api` em 3002 e `app` em 3000.
- **Modo com e-mail:** `RESEND_FROM` e um `RESEND_TOKEN` fictício com prefixo `re_` só no ambiente do processo da `api`. O
  formato basta para `isEmailEnabled()` (`packages/email/enabled.ts`, `keys.ts`), e o envio real falha, o que produz
  `delivery: "failed"`.
- **Token conhecido:** o banco guarda só o hash. Para abrir a página, grave `tokenHash = sha256(<token escolhido>)` no
  documento do emulador, como faz `apps/e2e/support/firestoreEmulator.ts:110`.
- **Modo sem e-mail:** as duas variáveis vazias.
- Contas `qa-user-invitation-*@example.com`. Senhas de teste não entram no relatório.

### 8.2 Fluxos

| # | Fluxo | Como produzir o estado |
|---|-------|------------------------|
| F1 | Convidar e ver o pendente na lista, com o aviso de entrega | modo com e-mail |
| F2 | Aceitar como comum e como admin e cair no painel certo | token conhecido; sessão limpa |
| F3 | Reabrir o link usado; abrir vencido, cancelado, substituído e inventado | mudar `expiresAt` no emulador, cancelar, reenviar |
| F4 | Reenviar antes e depois de 60 s | esperar ou recuar `lastSentAt` |
| F5 | Cancelar pelo menu, com teclado, e conferir o foco | |
| F6 | Abrir o link logado com outra conta, sair e aceitar | |
| F7 | Convidar e-mail de conta existente; cadastrar-se sozinho entre o convite e o aceite | `/sign-up` com o mesmo e-mail |
| F8 | Cadastro com senha | modo sem e-mail |
| F9 | F1 e F2 com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` vazio | |
| F10 | Auditoria: envio e aceite nos três idiomas | `/admin/audit` |

Telas de aceite, cadastro e lista em claro e escuro, em 390 px e 1440 px, em pt-br, en e es. Pior caso (`break-ui`): nome de
120 caracteres, e-mail longo sem quebra, 15 convites pendentes. `/impeccable audit` nas três telas.

### 8.3 Verificar no `/test`

| # | Hipótese | Repro |
|---|----------|-------|
| V1 | `useSearchParams` com `Suspense` não quebra o build das páginas estáticas da landing | `pnpm --filter web build` |
| V2 | Com consentimento aceito e `NEXT_PUBLIC_GA_MEASUREMENT_ID` definido, a página com `?token=` não carrega `gtag` nem o script da Vercel; `/sign-in` carrega | aceitar o banner, abrir as duas URLs e olhar a aba de rede |
| V3 | "Sair e aceitar" volta ao convite, sem parar no login | F6; o `signOut` do provider também navega |
| V4 | Depois do aceite, o cartão "não vale mais" não pisca antes do painel | F2 com rede lenta |
| V5 | Dois cliques rápidos no envio criam uma conta só | F2 com duplo clique |
| V6 | O gerenciador de senhas associa a senha ao e-mail convidado | F2 com o preenchimento do navegador |
| V7 | A conta criada no aceite não passa pela tela de código nem recebe alerta de aparelho novo | F2 no modo com e-mail |
| V8 | A rota dinâmica `[id]` não captura `preview` e `accept`, e `GET` neles não cai em outra rota | `curl` nos dois caminhos |
| V9 | Trocar a configuração de e-mail com o formulário aberto troca a versão no envio | abrir em um modo, reiniciar a `api` no outro, enviar |

## 9. Critérios de aceite

Cada critério cita o item do corte (M1 a M7) ou o sinal de pronto (S1 a S5, na ordem da spec).

# Critérios de Aceite (Checklist)

- [ ] **Cadastro por convite, sem senha (M1, S1)**
  Com e-mail configurado, `/admin/users/create` mostra nome, e-mail e tipo, e nenhum campo de senha. Enviar com e-mail
  válido responde 201, volta para a lista e mostra o convite pendente. O nome é opcional: em branco, o convite é gravado com
  `displayName: null`. E-mail inválido fica no campo, sem chamada à API.

- [ ] **O formulário não adivinha a configuração (M1, M7)**
  Enquanto `GET /users/invitations` não responde, a tela mostra o esqueleto, e nenhum dos dois formulários aparece antes. Se
  a leitura falhar, aparece o erro com "Tentar de novo". Um clique nele refaz a leitura e monta o formulário certo.

- [ ] **A API recusa a combinação errada (M1, M7)**
  Com e-mail configurado, `POST /users` com senha responde 409 `USER_INVITATION_REQUIRED` e não cria conta. Sem e-mail,
  `POST /users/invitations` responde 503 `EMAIL_NOT_CONFIGURED` e não grava convite. Nos dois casos a tela relê a
  configuração e troca de formulário.

- [ ] **Cadastro com senha intacto sem e-mail (M7, S4)**
  Com o envio desligado, o formulário mostra e-mail, senha, confirmação e tipo, como antes. A conta nasce na hora e a pessoa
  entra com a senha digitada. Convites que já existiam continuam na lista, sem "Reenviar" e com "Cancelar".

- [ ] **A pessoa define a senha e entra (M2, S1)**
  O link válido mostra o e-mail convidado e a validade, e pede senha e confirmação. Ao enviar, a conta é criada com o tipo e
  o nome do convite, com o e-mail confirmado, e a pessoa cai no painel do tipo dela. O admin não vê nem recebe a senha em
  nenhum momento.

- [ ] **Política de senha (M2)**
  Senha abaixo do mínimo é barrada no campo; pela API, responde 400 `AUTH_PASSWORD_TOO_SHORT`, com token válido ou não.
  Confirmação diferente mostra o erro no campo e não chama a API. Uma recusa do Firebase por senha fraca mantém o convite
  utilizável no mesmo link.

- [ ] **Validade de 7 dias (M3)**
  `expiresAt` é o instante do envio mais 7 dias. No instante do vencimento o link já é recusado, e a lista mostra "Convite
  vencido" até o TTL apagar o documento. Reenviar um vencido abre um prazo novo de 7 dias.

- [ ] **Uso único (M3, S2)**
  Abrir de novo um link já aceito mostra "Este convite não vale mais". Dois aceites simultâneos criam uma conta só, e o
  segundo recebe 400 `USER_INVITATION_INVALID`. Um duplo clique no botão envia um pedido só.

- [ ] **Resposta idêntica para todo link sem valor (M3)**
  Inexistente, vencido, usado, cancelado e substituído respondem 400 `USER_INVITATION_INVALID`, com o mesmo corpo, no preview e
  no aceite. A página mostra o mesmo cartão nos cinco casos. URL sem `token` ou com `token` vazio mostra esse cartão sem
  chamar a API.

- [ ] **Pendentes na lista (M4)**
  Convites aparecem antes das contas, com "Convite pendente" ou "Convite vencido" e a validade. A linha não tem `Switch`,
  edição nem "Ver conta". A busca por nome e e-mail acha convites e contas, e a paginação conta os dois.

- [ ] **Contagens inalteradas (M4)**
  Um convite pendente não muda o total de usuários, os números por tipo, a atividade nem o funil do painel. O seletor de
  personificação, os filtros da auditoria e a escolha de contas nas feature flags não o oferecem. Tudo isso passa a contar
  a pessoa depois do aceite.

- [ ] **Falha parcial da lista (M4)**
  Se só os convites falharem, as contas continuam visíveis e um aviso com "Tentar de novo" aparece acima da tabela. Se a
  leitura das contas falhar, vale o erro de página inteira de hoje. O botão de atualizar relê as duas listas.

- [ ] **Reenvio (M5)**
  Reenviar troca o token e o prazo, e o link anterior passa a responder `USER_INVITATION_INVALID`. Antes de 60 segundos do
  último envio, a API responde 429 `USER_INVITATION_RECENTLY_SENT` e o link atual continua valendo. Convidar o mesmo e-mail pelo
  formulário tem o mesmo efeito e atualiza nome e tipo.

- [ ] **Cancelamento imediato (M4, S3)**
  "Cancelar convite" pede confirmação, some com a linha e o link deixa de funcionar na hora. Se a pessoa aceitou um instante
  antes, a resposta é 404 `USER_INVITATION_NOT_FOUND` e a lista relida mostra a conta. O foco do teclado vai para a ação da
  linha vizinha.

- [ ] **Falha de entrega (M1)**
  Se o provedor recusar o e-mail, a resposta é 201 com `delivery: "failed"` e o convite fica na lista. A tela mostra um aviso
  pedindo o reenvio, não uma mensagem de sucesso. O log registra a falha sem o endereço.

- [ ] **E-mail que já tem conta (M1, M2)**
  Convidar um endereço com conta, ativa, desativada ou arquivada, responde 409 `USERS_AUTH_EMAIL_ALREADY_IN_USE` e não envia
  nada. Se a pessoa se cadastrar sozinha entre o convite e o aceite, o aceite responde 409 e a página leva ao login. A conta
  dela não muda de tipo, nome nem senha, e o convite some da lista.

- [ ] **Visitante já conectado (M2)**
  Quem abre o link com uma sessão ativa vê com qual conta está e precisa sair antes de aceitar. O botão encerra a sessão e
  volta ao mesmo convite. A sessão aberta nunca é trocada sem essa ação.

- [ ] **Falha no meio do aceite (M3)**
  Se o usuário for criado e o perfil falhar, o usuário é desfeito, a resposta é 500 `USERS_PROFILE_CREATE_FAILED` e o mesmo
  link funciona de novo. Se a conta foi criada e só o login automático falhou, a página mostra o sucesso com link para o
  login. Um erro de rede no preview oferece "Tentar de novo" e não chama o convite de inválido.

- [ ] **Trilha de auditoria (M6)**
  Cada envio e reenvio grava `user.invitation.send` com o admin como ator e sem o endereço do convidado. O aceite grava
  `user.invitation.accept` com a pessoa como ator e alvo. As duas ações têm rótulo nos três idiomas, na trilha do admin e na
  atividade da conta.

- [ ] **Permissões**
  Usuário comum e visitante sem sessão recebem recusa nas três rotas de gestão. Um admin personificando não convida, não
  reenvia e não cancela (403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`), e no contexto comum só lê convites de tipo comum. As rotas
  públicas passam pelo limite estrito de requisições.

- [ ] **Independente dos membros de organização (S5)**
  Com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` vazio, convidar, reenviar, cancelar e aceitar funcionam. `/invite` continua 404
  nesse modo e `/invite/account` abre. O convite de organização se comporta como antes quando os membros estão ligados.

- [ ] **O token não sai da página**
  Com medição consentida, nenhuma requisição a Google Analytics ou Vercel Analytics sai de uma URL com `token` ou `oobCode`.
  Os logs da API e da app não contêm o token. Nas demais páginas a medição segue igual.

- [ ] **Retenção e exclusão**
  `userInvitation` tem política de TTL em `expiresAt` e linha no ROPA. Aceitar ou cancelar apaga o documento na hora. Excluir a
  conta apaga também um convite pendente para aquele e-mail.

- [ ] **Textos, temas e telas pequenas**
  Todas as telas e o e-mail existem em pt-br, en e es, sem chave faltando. Aceite, cadastro e lista funcionam em claro e
  escuro, em 390 px e 1440 px, sem rolagem horizontal da página. O e-mail não afirma que o convidado já tem conta.

## 10. Blueprint

### 10.1 Árvore

```
packages/sdk/src/
  types/user/invitation.ts                       novo
  types/audit/audit.ts                           + 2 ações
  actions/user/user/action.ts                    + 5 métodos
apps/api/
  (shared)/lib/invitation.ts                     novo (extraído)
  (shared)/lib/organization-invitation.ts        só o que é de organização
  (shared)/lib/accept-user-invitation.ts         novo
  (shared)/lib/audit-level.ts, account-erasure.ts
  (shared)/validation/user-invitation.schema.ts  novo
  (shared)/mappers/user-invitation.mapper.ts     novo
  (shared)/repositories/user-invitation.repository.ts  novo
  app/(routes)/users/route.ts                    guarda no POST
  app/(routes)/users/invitations/route.ts        GET, POST
  app/(routes)/users/invitations/[id]/route.ts   DELETE
  app/(routes)/users/invitations/preview/route.ts
  app/(routes)/users/invitations/accept/route.ts
  proxy.ts
firestore.indexes.json
packages/email/templates/action-link.tsx, preview-data.ts
packages/analytics/provider.tsx
apps/app/
  shared/lib/queryKeys.ts
  app/[locale]/(unauthenticated)/invite/account/
    page.tsx
    components/UserInvitationAcceptance.tsx
    hooks/useUserInvitation.ts
    validations/acceptUserInvitationSchema.ts
  …/users/(components)/UserFormFields.tsx
  …/users/(hooks)/useListUserInvitations.ts, useUserInvitationActions.ts, useUserCrud.tsx
  …/users/(validations)/userFormSchema.ts        + buildInviteUserFormSchema
  …/users/(pages)/create/page.tsx, CreateUserClient.tsx   (layout.tsx sai)
  …/users/(pages)/(home)/page.tsx, UsersListClient.tsx, userListRows.ts
packages/internationalization/translations/…     §5.5
docs/ROPA.md, SECURITY.md, PRE-PRODUCTION.md, ARCHITECTURE.md, delivery/02-infra-hardening.md
```

### 10.2 Repositório

```ts
class UserInvitationRepository extends BaseRepository<UserInvitationRecord> {
    constructor() {
        super(db, "userInvitation", userInvitationMapper);
    }

    issue(input: IssueUserInvitationInput): Promise<IssueUserInvitationOutcome> {
        const ref = this.db.collection(this.table).doc(input.id);
        return this.db.runTransaction(async (tx) => {
            const current = (await tx.get(ref)).data();
            if (isInvitationRecentlySent(current, input.now, input.resendNotBefore)) {
                return { status: "recently-sent" };
            }
            const document = { /* §2.2 */ };
            tx.set(ref, document);
            return { status: "issued", invitation: this.toDTO(input.id, document) };
        });
    }

    findByTokenHash(tokenHash: string): Promise<UserInvitationRecord | null>;

    /** Deleting is what spends the invitation: of two people racing, only one finds it. */
    consumeByTokenHash(tokenHash: string, now: Date): Promise<UserInvitationRecord | null> {
        return this.db.runTransaction(async (tx) => {
            const found = (await tx.get(this.byTokenHash(tokenHash))).docs[0];
            if (!(found && isInvitationOpen(found.data(), now))) {
                return null;
            }
            tx.delete(found.ref);
            return this.toDTO(found.id, found.data());
        });
    }

    /** Skipped when a newer invitation took the place: that one holds the link just sent. */
    restore(invitation: UserInvitationRecord): Promise<void>;   // tx: set só se !exists

    cancel(id: string): Promise<boolean>;                       // tx: false se não existe
    purgeByEmail(email: string): Promise<number>;
}
```

`restore` grava as datas de volta como `Date`, não como a string ISO do registro: o TTL ignora campo que não é timestamp.
O nome da tabela fica como literal no `super`, porque `firestoreRetention.test.ts` o lê dali.

### 10.3 Handlers

```ts
// users/route.ts, no início do POST
if (canSendAuthActionLink()) {
    return Response.json(
        { error: { code: "USER_INVITATION_REQUIRED" } },
        { status: HTTP_STATUS.CONFLICT }
    );
}

// users/invitations/route.ts
export const GET = requireAdminApi(async (_req, ctx) => {
    const now = new Date();
    const scopedToCommon = ctx.authRequest.requestRole === UserRoleLevel.COMMON;
    const invitations = await userInvitationRepository.findAll();
    return Response.json({
        data: {
            enabled: canSendAuthActionLink(),
            items: invitations
                .filter(({ type }) => !scopedToCommon || type === UserType.COMMON)
                .map((invitation) => toUserInvitationDTO(invitation, now))
                .sort((a, b) => b.lastSentAt.localeCompare(a.lastSentAt)),
        },
    });
});

export const POST = requireAdminApi(async (req, ctx) => {
    // 1. canSendAuthActionLink → 503    2. corpo + Zod → 400
    // 3. hasAuthAccount(email) → 409; falha do Auth → 503 USER_INVITATION_FAILED
    // 4. issue → 429 se recente         5. auditoria sem endereço
    // 6. deliverInvitation({ path: "invite/account", action: "userInvitation", … })
    // 7. 201 { invitation, delivery }
});
```

```ts
// lib/accept-user-invitation.ts
export async function acceptUserInvitation(input: AcceptInput): Promise<AcceptOutcome> {
    const invitation = await userInvitationRepository.consumeByTokenHash(
        hashInvitationToken(input.token), new Date()
    );
    if (!invitation) return { status: "invalid" };

    let uid: string;
    try {
        ({ uid } = await getAuthInstance().createUser({
            email: invitation.email,
            password: input.password,
            emailVerified: true,
            ...(invitation.displayName ? { displayName: invitation.displayName } : {}),
        }));
    } catch (error) {
        const code = mapAdminCreateUserErrorToCode(error);
        if (code === "USERS_AUTH_EMAIL_ALREADY_IN_USE") return { status: "email-in-use" };
        await restoreInvitation(invitation, input.requestId);
        return { status: "auth-refused", code };
    }

    let profile: UserDTO;
    try {
        profile = await userRepository.create({
            reference_id: uid,
            type: invitation.type,
            lifecycleEmails: { locale: input.locale },
        });
    } catch {
        // deleteUser; se desfez, restoreInvitation; se não, só log
        return { status: "profile-failed" };
    }

    await recordAuditEvent({ action: AuditAction.USER_INVITATION_ACCEPT, /* ator = alvo = profile */ });
    return { status: "accepted", email: invitation.email };
}
```

`restoreInvitation` captura e registra a própria falha: um erro ali não pode esconder a resposta original.

### 10.4 Exemplos

```jsonc
// POST /users/invitations
{ "email": "pessoa@example.com", "type": "common", "displayName": "Pessoa Exemplo", "locale": "pt-br" }
// 201
{ "data": { "invitation": { "id": "9f2c…", "email": "pessoa@example.com", "displayName": "Pessoa Exemplo",
    "type": "common", "status": "pending", "expiresAt": "2027-01-01T12:00:00.000Z",
    "lastSentAt": "2026-12-25T12:00:00.000Z", "createdAt": "2026-12-25T12:00:00.000Z" }, "delivery": "sent" } }

// POST /users/invitations/accept
{ "token": "<43 caracteres base64url>", "password": "<senha>", "locale": "pt-br" }
// 201
{ "data": { "email": "pessoa@example.com" } }
// 400, para qualquer link sem valor
{ "error": { "code": "USER_INVITATION_INVALID" } }
```

### 10.5 App

```tsx
// create/CreateUserClient.tsx
const invitations = useListUserInvitations();
<Container contentOnly header={…} width="narrow"
    loading={invitations.isLoading}
    loadError={invitations.error ? adminUsers.messages.invitationsLoadError : null}
    onRetry={() => invitations.refetch()} retrying={invitations.isFetching}>
    {invitations.data?.enabled ? <InviteUserForm /> : <PasswordUserForm />}
</Container>
```

`PasswordUserForm` é o corpo atual de `create/page.tsx:36-89`, movido sem alteração de comportamento. Os dois são componentes
separados porque cada um tem o próprio `useForm` e schema.

```tsx
// invite/account: envio
acceptMutation.mutate({ token, password, locale }, {
    onSuccess: ({ email }) => signIn.mutate({ email, password }),
    onError: (error) => { /* INVALID e 409 trocam o cartão; o resto vai para errorAlert */ },
});
```

### 10.6 Documentos que mudam com o código

| Documento | O quê |
|-----------|-------|
| `docs/ROPA.md` | linha de `userInvitation` na retenção; a de `organizationInvitation` (`:309`) aponta para `INVITATION_TTL_DAYS` em `apps/api/(shared)/lib/invitation.ts`; registro de contas e Resend citam o convite |
| `docs/SECURITY.md` | duas rotas públicas na tabela (`:34` é o modelo); recontar as rotas guardadas (`:39`); lista estrita de 33 para 36 (`:250`) |
| `docs/PRE-PRODUCTION.md` | §1.15, "Quatro coleções" vira cinco (`:442`, `:462`); constante renomeada (`:1042`) |
| `docs/delivery/02-infra-hardening.md` | "quatro políticas" vira cinco (`:122`) |
| `docs/ARCHITECTURE.md` | o convite de usuário ao lado do de organização (`:90`) |

### 10.7 Ordem de commits

Um por unidade, testes junto do que cobrem:

1. `feat(sdk): add user invitation contract`
2. `refactor(api): share invitation token and delivery helpers`
3. `feat(api): store and manage user invitations` (schema, mapper, repositório, rotas de gestão, TTL, ROPA, exclusão)
4. `feat(api): accept user invitations from a public link` (preview, accept, proxy)
5. `feat(api): require an invitation when email is configured` (`POST /users`)
6. `feat(email): add user invitation action`
7. `fix(analytics): keep credential links out of page measurement`
8. `feat(app): invite users from the admin form`
9. `feat(app): list pending user invitations`
10. `feat(app): add user invitation acceptance page`
11. `feat(internationalization): add user invitation copy`
12. `docs: describe user invitations`

O typecheck só fecha depois do commit 11, porque o dicionário tipa os rótulos de auditoria e a ação do e-mail. Rode os gates
no conjunto.

### 10.8 Ambiente e infraestrutura

Nenhuma variável nova. Pendências para quem publica:

- Publicar a política de TTL de `userInvitation` com `firebase deploy --only firestore:indexes` e conferir `TTL(ACTIVE)`
  (`docs/PRE-PRODUCTION.md` §1.15). Sem ela o convite vencido continua recusado, mas o e-mail fica gravado.
- `RESEND_FROM`, `RESEND_TOKEN` e `NEXT_PUBLIC_APP_URL` na `api`. Sem os três, o produto fica no cadastro com senha.
- `ARCJET_KEY` na `api`, para o limite das rotas públicas valer.

## 11. Decisões tomadas sem perguntar

| Decisão | Regra | Produto | Alternativa descartada |
|---------|-------|---------|------------------------|
| A conta nasce só no aceite | `least_impact` | sim | criar conta pendente no convite (§2.1) |
| Coleção própria `userInvitation` | `least_impact` | não | reusar `organizationInvitation` com um campo de espécie |
| Token, prazo, espera e envio num módulo comum | `spec` | não | importar do módulo de organização, ou duplicar |
| `enabled` vem de `GET /users/invitations` | `least_impact` | não | variável pública na app |
| Com e-mail ligado, `POST /users` com senha é recusado | `spec` | sim | manter os dois caminhos abertos na API |
| Página em `/invite/account` | `repo_pattern` | sim | segmento novo na raiz, que pede mudança em proxy e zonas |
| Um código e um cartão para todo link sem valor | `spec` | sim | separar vencido, como na organização |
| Aceitar apaga o convite | `least_impact` | não | `acceptedAt`, ou posse com prazo |
| E-mail em uso responde 409 e leva ao login | `spec` | sim | aplicar o tipo do convite à conta existente |
| E-mail confirmado no aceite | `least_impact` | sim | pedir o código depois |
| Login automático com a senha definida | `repo_pattern` | sim | parar no login depois de criar a senha |
| Falha de entrega mantém o convite | `repo_pattern` | sim | desfazer o convite |
| Reenvio é o mesmo `POST` | `repo_pattern` | não | rota `resend` |
| Pendentes no topo da mesma lista | `spec` (na lista), `least_impact` (no topo) | sim | aba ou tabela separada |
| Nome opcional no convite | `repo_pattern` (`user-admin.schema.ts:12`) | sim | nome obrigatório |
| Conta convidada sem boas-vindas nem onboarding | `repo_pattern` | sim | tratar como cadastro próprio |
| Visitante logado precisa sair para aceitar | `least_impact` | sim | trocar a sessão em silêncio |
| Página não mostra quem convidou | `least_impact` | sim | gravar e mostrar o e-mail do admin, que já vai no e-mail |
| Trilha sem o endereço no envio | `repo_pattern` | sim | gravar o endereço, que a exclusão não alcançaria |
| Cancelamento não entra na trilha | `spec` | sim | terceira ação de auditoria |
| Convite de ex-admin segue válido | `least_impact` | sim | revogar ao rebaixar ou arquivar o admin |
| Medição desligada em URL com credencial | `policy` ("corrigir na raiz") | não | corrigir só a página nova |
| Sem teste E2E novo | `least_impact` | não | ligar provedor falso na suíte |

## 12. Perguntas em aberto

Nenhuma segura o desenvolvimento. O padrão entre parênteses já está no plano.

1. O nome deve ser obrigatório no convite? (Não: a API o aceita como opcional hoje.)
2. O cancelamento deve entrar na trilha? (Não: o corte pede convite e aceite.)
3. A pessoa convidada deve passar pelo onboarding e receber as boas-vindas? (Não: igual à conta criada pelo admin hoje.)
4. Rebaixar ou arquivar um admin deve cancelar os convites dele? (Não: o convite aparece na lista e qualquer admin cancela.)

## 13. Defeitos já existentes, fora deste corte

- O e-mail de convite de organização diz ao convidado que ele "tem uma conta" (`I18N/packages/email/index.ts:5-6`, sem
  `footerNote` em `packages/email/templates/action-link.tsx:31-36`).
- Revogar convite de organização busca e depois apaga, sem transação (`ROTAS/organization/invitations/[id]/route.ts:16-29`):
  um aceite entre os dois passos entra na equipe e o dono recebe sucesso.

## Referências não lidas

Nenhuma fonte de requisito ficou sem leitura. As telas de referência do ThinkUI e do Uizze não foram consultadas, por falta
de chave.

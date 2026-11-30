# Exportar e excluir a conta sem ter confirmado o e-mail

Tarefa direta, sem spec: item 1 de "Tarefas diretas" em `specs/BACKLOG.md`. Evidência no achado 🟡 "Exportar e
excluir a conta ficam bloqueados até confirmar o e-mail" dos Achados da PR #81 em `specs/reference/AUDIT.md`,
reconferido como aberto nas auditorias das PRs #83, #84 e #85.

## Etapa 1: análise

### 1. Contexto

Com a Resend configurada, uma conta comum que nunca confirmou o endereço é barrada em duas camadas:

1. **API.** As duas rotas de direitos do titular usam `requireCommonPanelApi`
   (`apps/api/app/(routes)/account/export/route.ts:9`, `apps/api/app/(routes)/account/deletion/route.ts:20`). O guard
   recusa com `403 AUTH_EMAIL_VERIFICATION_REQUIRED` quem não é personificação e cai em
   `requiresEmailCodeVerification` (`apps/api/app/(guards)/common-panel.ts:88-103`). A regra está em
   `apps/api/(shared)/lib/email-verification-code.ts:35-46`: conta `COMMON`, com e-mail, `emailVerified !== true` e
   e-mail ligado no fork.
2. **App.** O layout do painel comum redireciona essa conta para `/confirm-email` antes de renderizar qualquer página
   (`apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:58-64`). A aba de privacidade da conta
   (`AccountPrivacyPanel`) fica atrás desse redirecionamento, então nem a tela existe para essa pessoa.

Quem errou o e-mail no cadastro não recebe o código, não consegue confirmar e também não consegue apagar a conta nem
levar os dados. Exportar (art. 18, V) e eliminar (art. 18, VI) são direitos do titular na LGPD, e o bloqueio os
condiciona a uma etapa que a pessoa pode não ter como cumprir.

**Objetivo.** A conta comum não confirmada consegue exportar os dados e excluir a conta, pela API e pela tela de
`/confirm-email`, sem que nenhuma outra rota do painel comum deixe de exigir a confirmação.

**Corte de MVP.**

- Um guard novo na API, irmão de `requireCommonPanelApi`, que aplica tudo menos a recusa por e-mail não confirmado; as
  duas rotas passam a usá-lo.
- Na exclusão por conta não confirmada, a varredura de convites por e-mail é pulada (ver §6).
- Na tela `/confirm-email`, uma seção recolhida "Seus dados" que reutiliza o `AccountPrivacyPanel` (exportar e
  excluir com senha).

**Fora de escopo.**

- Liberar qualquer outra rota de conta (perfil, sessões, segundo fator, troca de e-mail). A troca de e-mail para quem
  digitou errado já tem caminho: "Sair e usar outro e-mail" na própria tela.
- Prazo de arrependimento na exclusão (descartado no `AUDIT.md`, linha "Exclusão de conta com prazo de
  arrependimento").
- Mudar a reautenticação da exclusão. Continua exigindo a senha atual (`deletion/route.ts:66-83`); conta sem senha
  continua recebendo `ACCOUNT_DELETION_REAUTH_UNSUPPORTED`.
- Os itens 2 a 7 das tarefas diretas.

**Apps impactados.** `apps/api` (guard + duas rotas + testes) e `apps/app` (tela `/confirm-email`).
`packages/internationalization` ganha duas chaves. `packages/sdk` não muda: `exportData` e `deleteAccount` já existem
(`packages/sdk/src/actions/account/action.ts:115`, `:131`). `apps/web` não muda.

**Área.** Painel comum, fora do layout `(common)`. Vale nos dois modos de produto (`subscription` e `simple`); não
depende de assinatura. Se a conta não confirmada tiver assinatura ativa, a exclusão já cancela na Stripe
(`account-erasure.ts`, passo `billing`), sem mudança.

### 1.1 Fontes

`specs/BACKLOG.md` (Tarefas diretas, item 1) e `specs/reference/AUDIT.md` (Achados das PRs #81, #83, #84, #85). Sem
card, wiki, print ou Figma. Nenhuma referência não lida.

### 2. Dados (Firestore)

N/A. Nenhuma coleção, campo ou consulta nova. A exclusão segue usando `runAccountErasure`; a única diferença é o
valor de `email` passado a ela em um caso (§4.3).

### 3. Contrato `@repo/sdk`

Sem mudança. `AccountDataExportDTO`, `DeleteAccountRequest` e `AccountConfirmation` continuam iguais. Ninguém quebra.

### 4. API

#### 4.1 Guard

Hoje `guardSubject(acceptsSubject, handler)` (`common-panel.ts:108-190`) chama `resolveSubject`, que faz a recusa por
e-mail (`:88-103`). O plano acrescenta uma opção interna `requireConfirmedEmail` (padrão `true`) a `guardSubject` e
`resolveSubject`, e exporta um terceiro guard:

```ts
export function requireAccountDataRightsApi<
    TRouteContext extends RouteContext = undefined,
>(handler: CommonPanelHandler<TRouteContext>) {
    return guardSubject(acceptsCommonSubject, handler, {
        requireConfirmedEmail: false,
    });
}
```

Tudo o mais continua: token válido (401), perfil do ator (403), contexto de personificação, recusa de escrita sob
personificação (`assertReadOnlyWhileImpersonating`), sujeito `COMMON` (403 `COMMON_PANEL_FORBIDDEN`), registro de
atividade e de sessão de personificação. `requireCommonPanelApi` e `requireOwnAccountApi` mantêm o comportamento atual
porque o padrão da opção é `true`.

| rota | método | guard hoje | guard depois |
|------|--------|-----------|--------------|
| `/account/export` | GET | `requireCommonPanelApi` | `requireAccountDataRightsApi` |
| `/account/deletion` | POST | `requireCommonPanelApi` | `requireAccountDataRightsApi` |

O `acceptsCommonSubject` se mantém: o admin não usa essas rotas hoje e continua sem usar.

#### 4.2 Validação

Sem mudança. `parseDeleteAccount` continua exigindo `currentPassword`.

#### 4.3 Persistência: a varredura de convites

`runAccountErasure` recebe `email` e, quando não é `null`, apaga todos os convites de organização enviados para
aquele endereço (`apps/api/(shared)/lib/account-erasure.ts:49`, `:149-152`). Para uma conta que não provou ser dona do
endereço, isso deixa alguém criar conta com o e-mail de outra pessoa e, ao se excluir, apagar os convites pendentes
dessa pessoa. A rota passa `email: null` nesse caso:

```ts
const invitationEmail = requiresEmailCodeVerification({
    email,
    emailVerified: ctx.user.emailVerified,
    type: ctx.subjectProfile.type,
})
    ? null
    : email;
```

O `email` continua sendo usado na reautenticação (`identitySignInWithPassword`), que é do Firebase e não depende de
confirmação. Com o e-mail desligado no fork, `requiresEmailCodeVerification` é `false` e nada muda: ali a conta não
confirmada já usa o painel inteiro, aceita convites e tem os convites varridos na exclusão, como hoje.

#### 4.4 Erros

Nenhum `error.code` novo. A conta não confirmada passa a receber os códigos que a confirmada já recebe:

| `error.code` | status | quando |
|--------------|--------|--------|
| `AUTH_INVALID_TOKEN` | 401 | sem sessão |
| `COMMON_PANEL_FORBIDDEN` | 403 | sem perfil ou sujeito não comum |
| `ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` | 403 | exportar sob personificação |
| `ACCOUNT_EXPORT_FAILED` | 500 | falha ao montar o arquivo |
| `ACCOUNT_CURRENT_PASSWORD_INVALID` | 400/401 (via `statusForAuthErrorCode`) | senha errada |
| `ACCOUNT_DELETION_REAUTH_UNSUPPORTED` | 400 | conta sem senha |
| `ACCOUNT_DELETION_ORGANIZATION_HAS_MEMBERS` | 409 | dona de equipe com membros |
| `ACCOUNT_DELETION_BILLING_FAILED` | 503 | Stripe falhou |
| `ACCOUNT_DELETION_FAILED` | 500 | conta do Firebase não removida |

Todos já estão em `apiErrors` nos três idiomas.

### 5. Front-end

#### 5.1 Rotas e renderização

A tela é `apps/app/app/[locale]/(authenticated)/confirm-email/page.tsx`, fora do grupo `(common)` e do redirecionamento
dele. A página só renderiza para quem tem `emailVerificationRequired` (`page.tsx:53-56`).

`ConfirmEmailClient` monta o `<main>` inteiro (`ConfirmEmailClient.tsx:248-268`). Para não mexer no teste dele
(`apps/app/__tests__/confirmEmailClient.test.tsx`, que não mocka o hook de dados da conta), o componente ganha uma
prop opcional `dataRights?: ReactNode`, renderizada entre o cartão e o botão "Sair e usar outro e-mail". A página
passa `<ConfirmEmailDataRights />`.

`ConfirmEmailDataRights` (novo, `"use client"`, em `confirm-email/(components)/`) é um `Collapsible` do design system
(`packages/design-system/components/ui/collapsible.tsx`) fechado por padrão, com um gatilho `variant="ghost"`
"Exportar dados ou excluir a conta" e, aberto, um `Card` com o `AccountPrivacyPanel` (import cruzado de rota, como já
faz `AdminAccountClient.tsx:5` com `AccountTabs`).

O painel é usado com `account={undefined}`. Isso evita chamar `GET /account`, que usa `requireOwnAccountApi` e
recusaria essa conta. Com `account` indefinido, `hasSignInMethod` devolve `true` (`apps/app/shared/lib/signInMethods.ts:11-17`),
então `lacksPasswordProvider` é `false` e o painel mostra o diálogo de exclusão com senha. Uma conta sem senha recebe
`ACCOUNT_DELETION_REAUTH_UNSUPPORTED` em toast, traduzido. O `useAuthRequestPanel` que o painel usa vem do
`clientLayout.tsx` da raiz do locale, então está disponível nessa tela.

**Direção visual** (`docs/DESIGN.md`). Propósito da tela: operar uma coisa só, confirmar o código. O elemento que vence
continua sendo o cartão do código. A seção de dados é saída secundária, recolhida, abaixo do cartão, com o mesmo peso
do link de sair. O vermelho da exclusão só aparece com a seção aberta. Estados: os do próprio painel (carregando no
botão de exportar, `loading` na confirmação, erro por toast via `useAlert`); sem dado a listar, não há estado vazio.

#### 5.2 Dados

Sem `queryKey` nova. `useAccountDataRights` (`account/(hooks)/useAccountDataRights.tsx:43-74`) já faz as duas mutations;
na exclusão, chama `signOut`, que tira a pessoa da tela. Sem prefetch novo.

#### 5.3 Formulários e listas

Reaproveita o formulário de senha do `AccountPrivacyPanel` (`HookFormInputPassword`, schema `buildAccountDeletionSchema`).
Nada novo.

#### 5.4 i18n

Duas chaves em `apps.app.pages.emailVerification.code.dataRights`, em `packages/internationalization/translations/apps/app/pages/emailVerification/index.ts`
(pt-br, en, es). O conteúdo do painel já vem de `pages.common.account.privacy`.

### 6. Autorização e segurança

- **A recusa continua no servidor para todo o resto.** Só as duas rotas trocam de guard. Um teste na suíte do guard
  garante que `requireCommonPanelApi` segue recusando a conta não confirmada.
- **Exportação.** O arquivo traz só o que a conta guardou (perfil, registros, eventos, sessões, notificações, vínculo,
  compras, `account-export.ts:142-200`). Quem tem a senha já vê esses dados no painel quando o e-mail está desligado;
  a confirmação não protege nada de terceiro aqui. Sob personificação segue recusada (`export/route.ts:12-17`).
- **Exclusão.** Continua exigindo a senha atual, checada no Identity Toolkit, e continua recusando sujeito diferente do
  ator (`deletion/route.ts:24-29`). A varredura de convites por e-mail fica de fora para conta não confirmada (§4.3).
- **Personificação.** Nada muda: o guard já pulava a checagem de e-mail sob personificação; exportar é recusado e
  excluir é escrita, recusada por `assertReadOnlyWhileImpersonating`. A tela `/confirm-email` não abre para o admin.
- **Rate limit.** Nenhum ajuste; os limites existentes valem igual.
- Nenhum PII novo em log ou resposta.

### 7. Testes (Vitest)

Todos no nível de rota ou de componente, sem emulador.

| arquivo | nível | casos |
|---------|-------|-------|
| `apps/api/__tests__/commonPanelEmailVerification.test.ts` | guard | `requireAccountDataRightsApi` deixa passar a conta comum não confirmada com e-mail ligado; continua recusando admin (`COMMON_PANEL_FORBIDDEN`), sem token (401) e escrita sob personificação; `requireCommonPanelApi` segue recusando a mesma conta (controle) |
| `apps/api/__tests__/accountExportRoute.test.ts` | rota | conta não confirmada com e-mail ligado recebe 200 e o arquivo |
| `apps/api/__tests__/accountDeletionRoute.test.ts` | rota | conta não confirmada com e-mail ligado e senha certa: 200 e `runAccountErasure` chamado com `email: null`; senha errada: recusa e nada apagado; conta confirmada com e-mail ligado: `email` preenchido (regressão) |
| `apps/app/__tests__/confirmEmailDataRights.test.tsx` | componente | fechado por padrão; ao abrir mostra exportar e excluir; mocka `useAccountDataRights` |
| `apps/app/__tests__/confirmEmailClient.test.tsx` | componente | renderiza o nó passado em `dataRights` |

Os testes de rota da API já usam o guard real com `resolveApiActor` mockado, então o caso novo entra com
`vi.stubEnv("RESEND_FROM"/"RESEND_TOKEN")` e `emailVerified: false`, como faz `commonPanelEmailVerification.test.ts:87-90`.

### 8. O que o `/test` vai percorrer

Pré-condição: e-mail ligado no ambiente local (`RESEND_FROM` e `RESEND_TOKEN` preenchidos, mesmo com valor de teste)
e uma conta nova com senha que não confirmou o código.

1. Entrar com a conta não confirmada: cai em `/confirm-email`; a seção "Exportar dados ou excluir a conta" está
   fechada.
2. Abrir a seção e exportar: baixa o JSON, toast de sucesso, a conta continua na tela.
3. Excluir com senha errada: toast de senha inválida, foco volta ao campo.
4. Excluir com a senha certa: toast de conta excluída, sessão encerrada, volta ao login; entrar de novo falha.
5. Controle: com a mesma conta não confirmada, `GET /account` (ou abrir `/account` na app) continua recusado ou
   redirecionado.

Light, dark e 375 px na tela `/confirm-email` com a seção aberta, nos três idiomas.

### 9. Critérios de aceite (rascunho)

1. Conta comum não confirmada, com e-mail ligado, recebe 200 em `GET /account/export`.
2. A mesma conta exclui a conta por `POST /account/deletion` com a senha atual; com senha errada é recusada e nada é
   apagado.
3. Na exclusão dessa conta, os convites endereçados ao e-mail dela não são apagados.
4. Toda outra rota sob `requireCommonPanelApi` e `requireOwnAccountApi` continua respondendo
   `403 AUTH_EMAIL_VERIFICATION_REQUIRED` para essa conta.
5. Na tela `/confirm-email` existe uma seção recolhida que permite exportar e excluir, com textos nos três idiomas.
6. Conta confirmada e fork com e-mail desligado mantêm o comportamento atual nas duas rotas (inclusive a varredura de
   convites).
7. Sob personificação, exportar e excluir continuam recusados.

## Etapa 2: blueprint técnico

### Pseudo-diffs

`apps/api/app/(guards)/common-panel.ts`

```diff
+type GuardOptions = { requireConfirmedEmail: boolean };
+const DEFAULT_GUARD_OPTIONS: GuardOptions = { requireConfirmedEmail: true };

 async function resolveSubject(
     acceptsSubject: SubjectCheck,
     userRecord: UserRecord,
-    authRequest: ResolvedAuthRequestContext
+    authRequest: ResolvedAuthRequestContext,
+    { requireConfirmedEmail }: GuardOptions
 ) {
     ...
     if (
+        requireConfirmedEmail &&
         !authRequest.isImpersonating &&
         requiresEmailCodeVerification({...})
     ) {

 function guardSubject<TRouteContext extends RouteContext>(
     acceptsSubject: SubjectCheck,
-    handler: CommonPanelHandler<TRouteContext>
+    handler: CommonPanelHandler<TRouteContext>,
+    options: GuardOptions = DEFAULT_GUARD_OPTIONS
 ) {
     ...
-        const subject = await resolveSubject(acceptsSubject, userRecord, resolved.data);
+        const subject = await resolveSubject(acceptsSubject, userRecord, resolved.data, options);

+/**
+ * Export and erasure are the data subject's rights, so an account that never confirmed its
+ * address (a mistyped one never gets the code) still reaches them. Everything else in the
+ * common panel guard applies.
+ */
+export function requireAccountDataRightsApi<TRouteContext extends RouteContext = undefined>(
+    handler: CommonPanelHandler<TRouteContext>
+) {
+    return guardSubject(acceptsCommonSubject, handler, { requireConfirmedEmail: false });
+}
```

`apps/api/app/(routes)/account/export/route.ts`

```diff
-import { requireCommonPanelApi } from "@/app/(guards)/common-panel";
+import { requireAccountDataRightsApi } from "@/app/(guards)/common-panel";
-export const GET = requireCommonPanelApi(async (req, ctx) => {
+export const GET = requireAccountDataRightsApi(async (req, ctx) => {
```

`apps/api/app/(routes)/account/deletion/route.ts`

```diff
+import { requiresEmailCodeVerification } from "@/(shared)/lib/email-verification-code";
-import { requireCommonPanelApi } from "@/app/(guards)/common-panel";
+import { requireAccountDataRightsApi } from "@/app/(guards)/common-panel";
-export const POST = requireCommonPanelApi(async (req, ctx) => {
+export const POST = requireAccountDataRightsApi(async (req, ctx) => {
 ...
+    // Invitations are addressed to an e-mail; an account that never proved it owns that
+    // address must not be able to wipe someone else's pending invitations by deleting itself.
+    const invitationEmail = requiresEmailCodeVerification({
+        email,
+        emailVerified: ctx.user.emailVerified,
+        type: ctx.subjectProfile.type,
+    })
+        ? null
+        : email;
     const report = await runAccountErasure({
         profile: ctx.subjectProfile,
         uid: ctx.user.uid,
-        email,
+        email: invitationEmail,
         requestId,
     });
```

`apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx`

```diff
 type ConfirmEmailClientProps = {
     maskedEmail: string;
     destination: string;
+    dataRights?: ReactNode;
 };
 ...
                 <Card className="gap-6 p-6 sm:p-8">{renderBody()}</Card>
+                {dataRights}
                 <Button ... variant="link">{codeCopy.signOut}</Button>
```

`apps/app/app/[locale]/(authenticated)/confirm-email/page.tsx`

```diff
+import { ConfirmEmailDataRights } from "./(components)/ConfirmEmailDataRights";
 ...
             <ConfirmEmailClient
+                dataRights={<ConfirmEmailDataRights />}
                 destination={destination}
                 maskedEmail={maskEmail(sessionUser.email)}
             />
```

### Árvore de arquivos do front

```
apps/app/app/[locale]/(authenticated)/confirm-email/
  (components)/
    ConfirmEmailClient.tsx        (prop dataRights)
    ConfirmEmailDataRights.tsx    (novo: Collapsible + Card + AccountPrivacyPanel account={undefined})
  page.tsx                        (passa o nó)
```

Esqueleto de `ConfirmEmailDataRights.tsx`:

```tsx
"use client";

export function ConfirmEmailDataRights() {
    const { dictionary } = getDictionary();
    const dataRightsCopy = dictionary.apps.app.pages.emailVerification.code.dataRights;

    return (
        <Collapsible className="flex flex-col gap-3">
            <CollapsibleTrigger asChild>
                <Button className="self-center" type="button" variant="ghost" size="sm">
                    {dataRightsCopy.toggle}
                </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
                <Card className="gap-4 p-6 sm:p-8">
                    <p className="text-pretty text-muted-foreground text-sm">{dataRightsCopy.description}</p>
                    <AccountPrivacyPanel account={undefined} />
                </Card>
            </CollapsibleContent>
        </Collapsible>
    );
}
```

O gatilho usa `aria-expanded` do próprio Radix. Sem animação de abertura além da que o `Collapsible` já tiver (nada
de `transition-all`).

### Chaves de i18n

`apps.app.pages.emailVerification.code.dataRights`:

| chave | pt-br | en | es |
|-------|-------|----|----|
| `toggle` | Exportar dados ou excluir a conta | Export data or delete the account | Exportar datos o eliminar la cuenta |
| `description` | Você pode levar seus dados ou excluir a conta mesmo sem confirmar o e-mail. | You can take your data or delete the account without confirming your email. | Puedes llevarte tus datos o eliminar la cuenta sin confirmar el correo. |

(Duas chaves. O título da seção fica no próprio gatilho; não há terceira.)

### Ordem de implementação e commits

1. `api`: guard novo + troca nas duas rotas + `invitationEmail` na exclusão + testes do guard e das rotas.
2. `app`: `ConfirmEmailDataRights`, prop em `ConfirmEmailClient`, página + testes de componente.
3. `internationalization`: as chaves `dataRights` nos três idiomas (rodar a paridade do `/i18n-sync`).
4. `docs(features)`: esta pasta.

Sem commit de `sdk`: o contrato não muda.

### Env nova

Nenhuma.

## Raio de impacto

- `requireCommonPanelApi` e `requireOwnAccountApi`: só a assinatura interna de `guardSubject`/`resolveSubject` ganha
  um parâmetro com padrão igual ao comportamento atual. Todas as rotas que usam os dois seguem idênticas.
- Duas rotas mudam de guard. Para conta confirmada ou fork sem e-mail, a resposta delas não muda.
- `runAccountErasure` não muda; só o valor de `email` passado pela rota muda em um caso.
- A tela `/confirm-email` ganha uma seção recolhida. O restante da tela e o teste dela ficam iguais.
- `docs/ROPA.md` e `docs/SECURITY.md`: nada a atualizar; nenhum tratamento novo de dado.

## Pré-requisitos manuais de infra

Nenhum.

## Perguntas em aberto

1. **Onde liberar na API: guard novo ou flag no handler?**
   Opções: (a) guard nomeado `requireAccountDataRightsApi`; (b) opção `{ allowUnconfirmedEmail: true }` em
   `requireCommonPanelApi`; (c) checagem dentro de cada rota.
   **Adotada: (a).** Segue o precedente de `requireOwnAccountApi` (guard nomeado por finalidade sobre o mesmo
   `guardSubject`), aparece num `grep` e não abre a opção para qualquer rota que alguém queira afrouxar depois. (b)
   espalha uma flag de segurança pela base; (c) não é possível, porque a recusa acontece antes do handler.

2. **Como a pessoa chega às ações na app.**
   Opções: (a) seção recolhida em `/confirm-email` reutilizando o `AccountPrivacyPanel`; (b) liberar `/account` no
   layout `(common)` para não confirmados; (c) só a API, sem tela.
   **Adotada: (a).** (b) carrega a página de conta, cujas outras chamadas (`GET /account`, sessões, segundo fator)
   continuariam recusadas, e mexe no redirecionamento de todo o painel. (c) deixa o direito existir só para quem
   chama a API à mão.

3. **Varredura de convites por e-mail na exclusão de conta não confirmada.**
   Opções: (a) pular (`email: null`) quando `requiresEmailCodeVerification` é verdadeiro; (b) manter como hoje.
   **Adotada: (a).** Sem ela, liberar a exclusão abre um caminho para apagar convites de terceiros cadastrando o
   endereço deles. Só vale com e-mail ligado, então fork sem e-mail mantém o comportamento atual.

4. **Conta não confirmada sem senha (provedor social com e-mail não verificado).**
   Opções: (a) mostrar o diálogo de senha e deixar a API responder `ACCOUNT_DELETION_REAUTH_UNSUPPORTED`; (b) ler os
   provedores e mostrar o texto "fale com o canal de privacidade", como a aba de conta faz.
   **Adotada: (a).** (b) exige expor `providerData` em `/auth/me` ou liberar `GET /account`. O caso é raro (Google e
   link por e-mail já chegam confirmados) e o toast traduzido diz o que houve. Registrar como achado 🟢 se o `/test`
   alcançar o caso.

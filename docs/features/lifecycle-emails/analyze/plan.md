# Plano — E-mails de boas-vindas e de reengajamento, com descadastro

Spec de origem: [`specs/features/lifecycle-emails.md`](../spec.md) (`approved`, triagem de 2026-12-04).
Rodada autônoma (`/cycle`): as decisões que a spec não tomou foram adotadas pela escada
spec → padrão do repo → menor raio de impacto e estão em "Perguntas em aberto", com a alternativa descartada.

Estado do working tree considerado: as features `prelaunch-waitlist`, `plan-usage-limits`,
`conversion-funnel-metrics`, `kickoff-dossier-import` e `kickoff-market-fields` estão aplicadas e não
commitadas. Este plano usa o que a `prelaunch-waitlist` trouxe (`NEXT_PUBLIC_WEB_URL` em `apps/api/env.ts`,
o par token/hash de `apps/api/(shared)/lib/waitlist.ts`, a página de saída em `apps/web`) e evita
`packages/sdk/src/client/index.ts`, o webhook de pagamentos e `billing.ts`, que a próxima spec da fila
(`usage-credits`) vai mexer.

---

## Etapa 1 — Análise

### 1. Contexto

**Resumo.** A pessoa recebe um e-mail de boas-vindas, uma vez, quando a conta dela fica confirmada. Um job
diário, desligado por padrão, manda um e-mail de retorno a quem passou do limite de inatividade, no máximo
uma vez por período, com link de descadastro que funciona sem login. A documentação manda ligar os e-mails
de cobrança que a Stripe já envia.

**Objetivos (corte de MVP da spec, sem alteração):**

1. Boas-vindas no idioma da pessoa, uma vez, depois de confirmar a conta. Conta criada pelo admin não recebe.
2. Job diário, desligado por padrão, que manda o e-mail de retorno a quem passou do limite, no máximo uma vez
   por período de inatividade, e registra o envio.
3. Todo e-mail de retorno tem link de descadastro sem login; a aba de preferências da conta mostra e altera a
   mesma opção.
4. A rota do job só aceita chamada com o segredo do cron; sem segredo configurado, responde indisponível.
5. `docs/FORKING.md` e `docs/PRE-PRODUCTION.md` mandam ligar os e-mails de cobrança da Stripe e apontar o
   link deles para o Customer Portal; `docs/ROPA.md` registra o reengajamento e a preferência.

**Fora de escopo (da spec):** e-mail próprio de pagamento falho ou de fim de trial; sequência de onboarding
com vários e-mails, segmentação, A/B; reengajamento para quem nunca confirmou a conta; newsletter e campanha
manual; rastreio de abertura e clique.

**Fora de escopo (decidido aqui, ver Perguntas em aberto):** cabeçalho `List-Unsubscribe` de um clique
(RFC 8058); boas-vindas para conta que entra por link de e-mail; envio em lote pela API de batch da Resend.

**Apps impactados.**

| Camada | O que muda |
|--------|------------|
| `packages/sdk` | `UserPreferences.reengagementEmails`, `UserDTO.lifecycleEmails`, `AccountDTO.reengagementEmailsAvailable`, tipos do descadastro, método `account.unsubscribeEmails` |
| `apps/api` | envio do boas-vindas em três rotas de auth, rota `GET /cron/reengagement`, rota pública `POST /email-preferences/unsubscribe`, repositório de token de descadastro, campo novo no schema de preferências, purga na exclusão de conta, `vercel.json` com o cron |
| `apps/app` | `HookFormSwitch` na aba de preferências da conta |
| `apps/web` | página `/[locale]/email-preferences/unsubscribe` |
| `packages/email` | template `reengagement` + previews |
| `packages/internationalization` | textos do template, da página de descadastro, do switch e quatro `apiErrors` |
| `docs` | `FORKING.md`, `PRE-PRODUCTION.md`, `ROPA.md`, `PAYMENTS.md` |

**Área do painel:** comum (aba de preferências da conta). O admin não ganha tela.

**Modo de produto.** O boas-vindas e o job valem para `subscription` e `simple`. No `simple` a pessoa comum não
abre o painel (`docs/AUTH-SSO.md`), então a aba de preferências não está ao alcance dela; o link do e-mail é a
via de descadastro nesse modo. A CTA do e-mail de retorno aponta para `NEXT_PUBLIC_APP_URL` nos dois modos
(ver pergunta 9).

**Plano/assinatura:** não depende.

**Dependências externas:** Resend (já usada), Vercel Cron (grátis no Hobby, uma execução por dia por job,
conforme a fonte da spec). Nenhuma dependência npm nova. Nenhum serviço pago novo.

**Genérico × específico:** genérico. O template e os helpers ficam em `packages/email` (pacote de integração);
a lógica de envio fica em `apps/api`.

### 1.1 Fontes

- Spec lida por completo. Links externos da spec (Stripe customer emails, Vercel cron pricing, LGPD) já estão
  resumidos na seção "Evidência de mercado" dela; não foram reabertos.
- Referências não lidas: nenhuma.

### 1.2 Precedentes usados

| Precedente | Onde | O que reaproveita |
|------------|------|-------------------|
| Lista de espera (token de saída sem login) | `apps/api/(shared)/lib/waitlist.ts:16-42`, `apps/api/app/(routes)/waitlist/leave/route.ts`, `apps/web/app/[locale]/waitlist/leave/` | token de 256 bits, só o hash guardado, página que tira o token da barra de endereço e pede um clique antes de agir |
| Código de verificação (envio que não derruba a operação) | `apps/api/(shared)/lib/email-verification-code-delivery.ts:28-66` | `sendEmail` devolve decisão em vez de lançar; nome cai para o e-mail quando não há `displayName` |
| Transação de decisão + escrita no perfil | `apps/api/(shared)/repositories/user.repository.ts` (`advanceOnboarding`, `applySubscriptionState`) | claim atômico de "já enviado" |
| Escrita sem estampar `updatedAt` | `user.repository.ts:234` (`touchLastAccess`) | registrar o envio não é edição do perfil |
| Faixas de inatividade | `apps/api/(shared)/lib/activity-windows.ts:14` (`INACTIVE_AFTER_DAYS = 30`) e `user.repository.ts` (`activitySummary`) | limite padrão e a consulta por faixa de `lastAccessAt` |

### 1.3 Origem de cada dado exigido

| Elemento | Origem hoje | Precisa de |
|----------|-------------|------------|
| Template de boas-vindas | `packages/email/templates/welcome.tsx:50`, traduzido; nenhum código de produção envia | só a chamada |
| Nome na saudação | `UserRecord.displayName` do Firebase Auth | fallback para o e-mail, como `email-verification-code-delivery.ts:45` |
| Idioma do e-mail | `preferences.locale` do perfil (`packages/sdk/src/types/user/user.ts:12-15`), resolvido por `resolvePreferences` (`apps/api/(shared)/lib/account-avatar.ts:15`) | nada |
| "Conta confirmada" | `emailVerified` do Firebase Auth; virado em `auth/email-verification/code/confirm/route.ts` (código) e `auth/email-verification/confirm/route.ts` (link `oobCode`); contas Google/GitHub/Microsoft chegam verificadas (`email-verification-code.ts:33-36`) | marcador "elegível a boas-vindas" no perfil |
| "Conta criada pelo admin" | `POST /users` cria o perfil direto com `userRepository.create` (`apps/api/app/(routes)/users/route.ts:81`), sem passar por `createDefaultUserProfile` (`apps/api/(shared)/lib/user-merge.ts:62`) | o marcador nasce só em `createDefaultUserProfile`, então a conta do admin nunca o tem |
| Inatividade | `lastAccessAt` (`user.ts:62`), estampado no máximo a cada 15 min | nada; índice `(deletedAt, lastAccessAt)` já existe em `firestore.indexes.json` |
| Registro de envio do retorno | não existe | `lifecycleEmails.reengagementSentAt` no perfil |
| Preferência de e-mail | não existe; `UserPreferences` só tem `theme` e `locale` | `preferences.reengagementEmails` |
| Token de descadastro | não existe | coleção `emailUnsubscribeToken`, id = hash do token |
| Link da CTA | `NEXT_PUBLIC_APP_URL` (`apps/api/env.ts`, client) | nada |
| Link de descadastro | `NEXT_PUBLIC_WEB_URL` (`apps/api/env.ts`, trazido pela `prelaunch-waitlist`) | nada |
| Segredo do cron | não existe | `CRON_SECRET` |

### 2. Dados (Firestore)

#### 2.1 Campos novos no perfil (`user`)

| Campo | Tipo | Default | Ausente significa | Justificativa |
|-------|------|---------|-------------------|---------------|
| `preferences.reengagementEmails` | `boolean` | ausente = `true` | recebe (modelo de descadastro) | a spec põe o job desligado no fork e o descadastro em todo envio; ver pergunta 1 |
| `lifecycleEmails.welcome` | `"pending" \| "sent"` | `"pending"` gravado por `createDefaultUserProfile` | não recebe boas-vindas (perfil anterior à feature ou criado pelo admin) | o marcador é o que separa auto-cadastro de conta do admin, e o `"sent"` garante o "uma vez" |
| `lifecycleEmails.reengagementSentAt` | `Date` (Timestamp) | ausente | nunca recebeu | "uma vez por período": novo envio só quando `lastAccessAt > reengagementSentAt` |

Nomes considerados: `lifecycleEmails` × `emailLifecycle` × `emails`. `lifecycleEmails` segue o nome da spec.
Para a preferência: `reengagementEmails` × `marketingEmails` × `emailReengagement`. "Marketing" promete mais
do que o core manda; ficou `reengagementEmails`.

Os dois campos de estado são do próprio titular e inofensivos de expor: `GET /account` e a exportação de
dados espalham o perfil inteiro (`account/route.ts:28-33`, `account-export.ts:84`) e vão mostrá-los. É por
isso que o token **não** mora no perfil.

#### 2.2 Coleção nova: `emailUnsubscribeToken`

```
emailUnsubscribeToken/{sha256(token) em hex}
  userId: string          // id do perfil
  purpose: "reengagement"
  createdAt: Timestamp    // estampado pelo BaseRepository
  updatedAt: Timestamp
  deletedAt: null
```

- Escopo: da pessoa (`userId`). Só a API lê e escreve; as rules já negam tudo ao cliente por padrão.
- Um documento por envio. Links antigos continuam válidos, o que importa para LGPD (art. 8º, § 5º): revogar
  tem de funcionar com qualquer e-mail que a pessoa ainda tenha.
- Consulta: `doc(hash).get()`, sem índice. Purga na exclusão de conta: `where("userId", "==", id)`, campo
  único, índice automático.
- Sem mapper: recurso simples, `super(db, "emailUnsubscribeToken")`, como `organization`.

#### 2.3 Consultas do job

```
user
  .where("deletedAt", "==", null)
  .where("lastAccessAt", ">=", now - (inactiveDays + LOOKBACK_DAYS))
  .where("lastAccessAt", "<",  now - inactiveDays)
  .orderBy("lastAccessAt")
  .select("type", "reference_id", "preferences", "lifecycleEmails", "lastAccessAt")
  .limit(SCAN_PAGE)            // páginas com startAfter
```

- Usa o índice `(deletedAt ASC, lastAccessAt ASC)` que já existe (`firestore.indexes.json`, terceiro índice de
  `user`) e que a §1.7 do `PRE-PRODUCTION.md` já manda publicar. Nenhum índice novo.
- A janela tem piso: só entra quem cruzou o limite nos últimos `LOOKBACK_DAYS = 7` dias. Sem o piso, quem está
  inativo há anos (e já recebeu) seria relido todo dia, e a leitura cresceria sem limite. O piso também cobre
  até seis execuções perdidas do cron. Efeito colateral aceito: quem já estava inativo antes do fork ligar o
  job não recebe nada. Isso protege a reputação do domínio de envio (risco da spec).
- Filtros em memória, depois da consulta: `type === "common"`, `preferences.reengagementEmails !== false`,
  `reengagementSentAt` ausente ou anterior a `lastAccessAt`. Em seguida, um `getAuthInstance().getUsers()` por
  página (até 100 uids por chamada) para exigir `email`, `emailVerified === true` e `disabled === false`.
- Perfil sem `lastAccessAt` (nunca estampado) não aparece na faixa. Fica fora, como já acontece no resumo de
  atividade do admin.
- Limite por execução: `REENGAGEMENT_MAX_SENDS_PER_RUN = 50`. A Resend gratuita permite 100 e-mails por dia e o
  mesmo domínio manda os códigos de login; 50 deixa folga. Quem sobra fica para o dia seguinte, enquanto ainda
  estiver na janela de 7 dias. Ver pergunta 4.

#### 2.4 Dados existentes

- Perfil sem `preferences.reengagementEmails` → recebe (resolvido no código, sem backfill).
- Perfil sem `lifecycleEmails` → não recebe boas-vindas; para o retorno, "nunca recebeu".
- Nenhum backfill.

### 3. Contrato `@repo/sdk`

- `UserPreferences` ganha `reengagementEmails?: boolean` (opcional no tipo cru do perfil).
- `UserDTO` ganha `lifecycleEmails?: LifecycleEmailsState | null`.
- `AccountDTO.preferences` passa a ser `ResolvedUserPreferences` (com `reengagementEmails: boolean` sempre
  presente) e `AccountDTO` ganha `reengagementEmailsAvailable: boolean`, calculado a cada requisição, como
  `planAccess`. `AccountDataExportDTO.account` passa a omitir também `reengagementEmailsAvailable`.
- `UpdateAccountRequest.preferences` aceita `reengagementEmails`.
- Action: `apiClient.account.unsubscribeEmails({ token })` → `{ unsubscribed: true }`. Fica na action de
  `account` existente para não tocar em `packages/sdk/src/client/index.ts`, que a waitlist já alterou e a
  `usage-credits` vai alterar.
- Quem quebra: nenhum consumidor. `ResolvedUserPreferences` é superconjunto de `UserPreferences`; o
  `AccountPreferencesForm` lê `account.preferences.theme/locale`, que continuam lá. `members.ts`,
  `purchase.ts` e `payments.ts` só usam `UserPreferences["locale"]`.

### 4. API

#### 4.1 Rotas

| Método e path | Guard | Papel |
|---------------|-------|-------|
| `GET /cron/reengagement` | nenhum de sessão; `Authorization: Bearer <CRON_SECRET>` comparado com `timingSafeEqual` | roda uma execução do job. GET porque a Vercel chama cron com GET |
| `POST /email-preferences/unsubscribe` | público; o token é a credencial | desliga `preferences.reengagementEmails` |
| `PUT /account` (existente) | `requireOwnAccountApi` | passa a aceitar `preferences.reengagementEmails` |
| `GET /account` (existente) | idem | passa a devolver `reengagementEmailsAvailable` |
| `POST /auth/email-verification/code/confirm` (existente) | ator real | dispara o boas-vindas depois de marcar a conta |
| `POST /auth/email-verification/confirm` (existente) | público com `oobCode` | idem |
| `POST /auth/sign-in/provider` (existente) | token do provedor | idem, para conta que chega verificada |

Rate limit: `/email-preferences/unsubscribe` entra em `STRICT_RATE_LIMITED_PATHS` (`apps/api/proxy.ts:111`,
ao lado de `/waitlist/leave`), pelo mesmo motivo: público e consome token. `/cron/reengagement` é GET, então
não conta em nenhum orçamento (`proxy.ts`, `rateLimitBudgetFor`). Nenhum header novo, CORS intocado.

#### 4.2 Ordem das checagens do cron

1. `CRON_SECRET` vazio ou ausente → 503 `CRON_NOT_CONFIGURED`.
2. `Authorization` ausente ou diferente → 401 `CRON_UNAUTHORIZED`.
3. `REENGAGEMENT_EMAILS_ENABLED !== "true"` ou falta `NEXT_PUBLIC_APP_URL`/`NEXT_PUBLIC_WEB_URL` → 503
   `REENGAGEMENT_UNAVAILABLE`. Sem a URL da web não há link de descadastro, e e-mail de retorno sem
   descadastro não sai.
4. Resend sem `RESEND_TOKEN`/`RESEND_FROM` → 503 `EMAIL_NOT_CONFIGURED` (código já existe).
5. Executa. Qualquer falha de envio individual é contada, nunca vira 500.

A checagem do segredo vem antes da do flag para que um chamador sem segredo não descubra se o job está ligado.

#### 4.3 Validação (Zod)

- `apps/api/(shared)/validation/email-preferences.schema.ts`: `unsubscribeEmailsSchema = z.object({ token:
  z.string().min(1).max(TOKEN_MAX) }).strict()` + `parseUnsubscribeEmails` no formato discriminado. Mesmo
  tamanho máximo do schema da waitlist.
- `account.schema.ts:21`: `preferencesSchema` ganha `reengagementEmails: z.boolean()`; continua `.strict().partial()`.

#### 4.4 Persistência

- `userRepository`:
  - `claimWelcomeEmail(id): Promise<boolean>`: transação; só passa de `"pending"` para `"sent"`. Devolve
    `true` para quem ganhou a corrida.
  - `releaseWelcomeEmail(id)`: volta para `"pending"` quando o envio falha, para a próxima confirmação ou
    login social tentar de novo.
  - `listReengagementCandidates({ from, to, startAfter, limit })`: a consulta da §2.3.
  - `claimReengagementEmail(id, now): Promise<boolean>`: transação que relê o perfil e repete a regra de
    elegibilidade (preferência, `reengagementSentAt < lastAccessAt`) antes de gravar
    `lifecycleEmails.reengagementSentAt = now` com caminho pontilhado e sem `updatedAt`. Duas execuções
    simultâneas do cron não mandam dois e-mails.
  - `releaseReengagementEmail(id, previous)`: restaura o valor anterior quando o envio falha.
  - `setReengagementEmails(id, enabled)`: `update({ "preferences.reengagementEmails": enabled, updatedAt })`
    com caminho pontilhado, para não sobrescrever `theme`/`locale` (o merge raso que `account/route.ts`
    comenta em `mergePreferences`).
- `user.mapper.ts`: `NESTED_INSTANTS` ganha `lifecycleEmails: ["reengagementSentAt"]`.
- `emailUnsubscribeTokenRepository` (novo): `issue(userId)` → devolve o token em claro e grava o hash como
  id; `findUserIdByToken(token)`; `purgeByUserId(userId)`.
- `user-merge.ts:62` (`createDefaultUserProfile`): `defaultProps` ganha `lifecycleEmails: { welcome: "pending" }`.
- `account-erasure.ts:243`: novo `runStep("unsubscribeTokens", …)` antes do passo `profile`.

#### 4.5 Erros novos

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `CRON_NOT_CONFIGURED` | 503 | `CRON_SECRET` ausente ou vazio |
| `CRON_UNAUTHORIZED` | 401 | segredo ausente ou errado na requisição |
| `REENGAGEMENT_UNAVAILABLE` | 503 | job desligado, ou sem `NEXT_PUBLIC_APP_URL`/`NEXT_PUBLIC_WEB_URL` |
| `EMAIL_UNSUBSCRIBE_LINK_INVALID` | 404 | token desconhecido no descadastro |

Os quatro entram em `apiErrors` nos três idiomas. `EMAIL_NOT_CONFIGURED` e `VALIDATION_FAILED` já existem.

Diferente da waitlist, token desconhecido **não** recebe a mesma resposta de sucesso: lá, token desconhecido
quer dizer "já saiu"; aqui os tokens nunca são apagados enquanto a conta existe, então um token desconhecido
é link cortado ou conta excluída, e dizer "pronto" seria mentir sobre a revogação. A página orienta a
desligar pela aba de preferências. Adivinhar um token de 256 bits continua fora de alcance.

### 5. Front-end

#### 5.1 `apps/app` — aba de preferências

- `AccountPreferencesForm.tsx` ganha um `HookFormSwitch` `reengagementEmails`, renderizado só quando
  `account.reengagementEmailsAvailable`. Fica no mesmo `SettingsSection` e no mesmo submit; o `Footer`
  continua desabilitado sob personificação.
- `accountFormSchema.ts`: `buildAccountPreferencesSchema` ganha `reengagementEmails: z.boolean()`;
  `AccountPreferencesFormValues` idem; `defaultValues` e `form.reset` passam a incluir o campo.
- `onSubmit` manda `values` como já manda; nada muda no cookie de tema/idioma.
- O título da seção hoje é "Tema e idioma". Com o switch, vira "Preferências" (pt-br), "Preferences",
  "Preferencias"; a descrição ganha meia frase sobre e-mails. Ver pergunta 8.
- Sem rota, `queryKey` ou hook novos: `useAccountMutations().updatePreferencesMutation` já atualiza a conta.

#### 5.2 `apps/web` — página de descadastro

- `apps/web/app/[locale]/email-preferences/unsubscribe/page.tsx` + `unsubscribe-emails-client.tsx`, copiando a
  estrutura de `waitlist/leave/` (RSC lê `searchParams.token`, client tira o token da barra de endereço, pede
  um clique antes de agir para que scanner de link do provedor de e-mail não descadastre ninguém, foca o
  título no sucesso, `role="alert"` no erro).
- Estados: sem token ("link incompleto"), pronto para confirmar, enviando (`loading` no botão, trava de
  duplo clique por `ref`), sucesso, erro (`EMAIL_UNSUBSCRIBE_LINK_INVALID` com texto que manda abrir a aba de
  preferências; erro genérico via `handleClientError`).
- `WEB_PATHS.emailUnsubscribe = "/email-preferences/unsubscribe"`, `indexable: false`, fora do sitemap.
- Botão `variant="default"`, não `destructive`: desligar um e-mail não destrói nada.

#### 5.3 Design

Nenhuma superfície nova de produto com direção visual própria: um switch num formulário existente e uma
página que repete um layout já entregue (`leave-waitlist-client.tsx`). Por isso não houve rodada de
`brainstorming`, `frontend-design`, `ui-ux-pro-max` nem `design-taste-frontend-v1`. Para `find-animation-opportunities`, a
decisão é **nenhuma animação nova**: o `Switch` do design system já tem a transição dele, e a troca de estado
da página é troca de conteúdo (DESIGN.md proíbe animar ação de teclado e `transition-all`).

- Propósito: aba de preferências = operar; página de descadastro = confirmar uma ação. O elemento que vence a
  tela da web é o botão de confirmar.
- Nova para a `hallmark` (escopo tela): `apps/web/app/[locale]/email-preferences/unsubscribe/`.
- Auditoria `/impeccable audit` no `/test`: a página de descadastro e a aba de preferências.

### 5.4 Template de e-mail

`packages/email/templates/reengagement.tsx`, no formato de `waitlist-confirmation.tsx`:

- `ReengagementData = { name: string; appUrl: string; unsubscribeUrl: string }`.
- Título com o nome, corpo curto, CTA "Voltar para {brand}" (`ActionButton` para `appUrl`), parágrafo e link
  de descadastro visíveis no corpo (não só no rodapé), `footerNote` próprio dizendo por que a pessoa recebe.
- Previews `templates/previews/reengagement.en.tsx` e `.es.tsx` + `reengagementPreviewData` em `preview-data.ts`.

Boas-vindas: usa `welcomeEmail` sem mudar o template; `data.url = ${NEXT_PUBLIC_APP_URL}/${locale}` quando a
URL existe, sem botão quando não existe (o template já trata `url` opcional).

### 5.5 i18n

Árvore no blueprint (§10.6). Três idiomas, mesma estrutura, `/i18n-sync` para paridade.

### 6. Autorização e segurança

- Cron: segredo comparado em tempo constante; segredo ausente nunca libera a rota. O handler não loga o
  header nem e-mails; o log fica nos contadores (`logEvent("email", "reengagement-run", { scanned, sent,
  failed, skipped })`).
- Descadastro: o token é a credencial, guardado só como hash (vazamento do banco não entrega links). O corpo é
  `.strict()`. A resposta não revela de quem é o token.
- `PUT /account`: o campo novo passa pelo `.strict()` existente; personificação continua só leitura
  (`requireOwnAccountApi` + `Footer` desabilitado).
- Boas-vindas: o destinatário vem sempre do `UserRecord` do Firebase, nunca do corpo. Sob personificação não
  há caminho: as três rotas usam o ator real.
- Conta desabilitada ou arquivada (`deletedAt`) não recebe retorno.
- Envio fora da resposta: as três rotas de auth agendam o boas-vindas com `after()` (padrão de
  `waitlist/route.ts`), então a ida à Resend não atrasa a confirmação e falha de envio nunca vira erro da
  confirmação.
- Exportação: os tokens não entram (outra coleção); `lifecycleEmails` entra, é dado do titular.
- Exclusão: tokens purgados; o perfil já é purgado.
- Rules do Firestore: sem mudança (negação padrão cobre a coleção nova).

### 7. Testes

Todos unitários com `vi.mock`; nenhum exige emulador. O claim em transação é a única peça que um emulador
provaria melhor (corrida real), mas o padrão do repo já testa `advanceOnboarding` com mock de transação, e a
corrida do cron é improvável (uma execução por dia). Fica sem teste de emulador.

| Arquivo | Nível | Prova |
|---------|-------|-------|
| `apps/api/__tests__/lifecycleEmails.test.ts` | lógica pura | `resolveReengagementConfig` (env vazio = desligado; dias inválidos caem para 30; `"0"` e negativo recusados), `isReengagementDue` (preferência `false`, nunca enviado, enviado antes/depois do último acesso), janela `from/to`, montagem dos links |
| `apps/api/__tests__/cronReengagementRoute.test.ts` | rota com repo, Auth e `sendEmail` mockados | 503 sem segredo; 401 com segredo errado e sem header; 503 `REENGAGEMENT_UNAVAILABLE` desligado e sem `NEXT_PUBLIC_WEB_URL`; 503 `EMAIL_NOT_CONFIGURED`; caminho feliz manda 1 e grava; segunda execução com `reengagementSentAt` gravado manda 0; não confirmado, desabilitado, admin e preferência `false` ficam fora; falha de envio libera o claim e conta `failed`; teto de 50 |
| `apps/api/__tests__/emailUnsubscribeRoute.test.ts` | rota | token válido grava `false` e responde 200; repetido responde 200; desconhecido 404 `EMAIL_UNSUBSCRIBE_LINK_INVALID`; corpo inválido/extra 400 |
| `apps/api/__tests__/welcomeEmail.test.ts` | helper | `"pending"` envia uma vez; `"sent"` não envia; ausente (admin ou perfil antigo) não envia; não verificado não envia; admin (`type`) não envia; falha libera |
| `authEmailVerificationCodeRoute.test.ts`, `authEmailVerification.test.ts`, `authSignInProviderRoute.test.ts` (existentes) | rota | um caso cada: a confirmação agenda o boas-vindas; a resposta não muda |
| `accountRoute.test.ts` (existente) | rota | `PUT` aceita `reengagementEmails`; `GET` devolve `reengagementEmailsAvailable` nas duas situações |
| `accountErasure.test.ts` (existente) | lib | o passo novo purga os tokens |
| `packages/email/__tests__/templates.test.tsx`, `previews.test.tsx` (existentes) | render | o retorno renderiza CTA e link de descadastro nos 3 idiomas |
| `apps/app/__tests__/accountPreferencesForm.test.tsx` | componente | switch some sem `reengagementEmailsAvailable`; aparece e envia o valor quando disponível |
| `apps/web/__tests__/unsubscribeEmails.test.tsx` | componente, no molde de `leaveWaitlist.test.tsx` | sem token, sucesso, erro 404 com o texto da aba de preferências, duplo clique |
| `packages/internationalization` parity (existente) | paridade | chaves novas nos 3 idiomas |

### 8. O que o `/test` vai percorrer

1. **Aba de preferências, job ligado na API** (`REENGAGEMENT_EMAILS_ENABLED=true`, Resend de dev,
   `NEXT_PUBLIC_WEB_URL` definido): o switch aparece ligado; desligar e salvar; recarregar mostra desligado.
   Light, dark, mobile (375 px), 3 idiomas.
2. **Aba de preferências, job desligado**: o switch não aparece; o resto da aba igual ao de antes.
3. **Admin personificando**: o switch aparece e o `Footer` fica desabilitado.
4. **Página de descadastro** (`/pt-br/email-preferences/unsubscribe?token=…`): o token some da barra; clicar
   confirma; a aba de preferências da mesma conta mostra desligado. Sem token: tela de link incompleto. Token
   inventado: mensagem de link inválido apontando para a aba. Light, dark, mobile, 3 idiomas.
   - Para obter um token de dev: rodar uma execução do cron contra o emulador com um perfil semeado
     (`lastAccessAt` há 31 dias, `emailVerified: true`) e ler o link no log da Resend de teste, ou gravar um
     documento `emailUnsubscribeToken` à mão no emulador com o hash de um token conhecido.
5. **Cron por `curl`**: sem header → 401; com segredo → contadores; segunda chamada → `sent: 0`; sem
   `CRON_SECRET` → 503.
6. **Boas-vindas**: cadastro novo com código no emulador → um e-mail `welcome` sai (log `[email]` ou painel da
   Resend de teste); reenviar a confirmação (duplo clique) não manda outro.

🔒 Sem infra externa, não dá para observar: a entrega real na caixa de entrada (precisa de domínio verificado
na Resend), o disparo diário pela Vercel e os e-mails da Stripe (só em modo live).

### 9. Critérios de aceite (rascunho para o `/test`)

- Confirmar conta nova (código ou link) entrega um boas-vindas no idioma das preferências; confirmar de novo
  não entrega outro.
- Conta criada por `POST /users` (admin) e depois confirmada não recebe boas-vindas.
- Conta Google nova recebe um boas-vindas no primeiro login; logins seguintes não.
- Sem Resend configurada, a confirmação continua respondendo como antes e nenhum e-mail é tentado.
- `GET /cron/reengagement`: 503 `CRON_NOT_CONFIGURED` sem segredo; 401 `CRON_UNAUTHORIZED` com segredo errado;
  503 `REENGAGEMENT_UNAVAILABLE` com o job desligado; 503 `EMAIL_NOT_CONFIGURED` sem Resend; nunca 500.
- Com o job ligado e um perfil inativo há 31 dias, confirmado: a primeira execução manda um e-mail e grava
  `reengagementSentAt`; a segunda não manda. Se a pessoa entra e some de novo por 31 dias, recebe outro.
- Inativo não confirmado, desabilitado, admin ou com preferência desligada não recebe.
- Todo e-mail de retorno tem CTA para o painel e link de descadastro.
- O link de descadastro, sem login, desliga a preferência; clicar de novo continua respondendo 200; token
  desconhecido responde 404 `EMAIL_UNSUBSCRIBE_LINK_INVALID` com texto traduzido.
- A aba de preferências mostra o estado gravado pelo link e permite religar.
- Excluir a conta apaga os tokens de descadastro.

---

## Etapa 2 — Blueprint técnico

### 10.1 Contrato (`packages/sdk`)

```ts
// packages/sdk/src/types/user/user.ts
export type UserPreferences = {
    theme: "light" | "dark" | "system";
    locale: "pt-br" | "en" | "es";
    /** Absent counts as subscribed: the fork records the legal basis in its ROPA. */
    reengagementEmails?: boolean;
};

export type ResolvedUserPreferences = Required<UserPreferences>;

export type LifecycleEmailsState = {
    /** Written only by self sign-up; an account without it never gets the welcome email. */
    welcome?: "pending" | "sent";
    reengagementSentAt?: Date | null;
};

export type UserDTO = {
    // ...existente
    lifecycleEmails?: LifecycleEmailsState | null;
};
```

```ts
// packages/sdk/src/types/account/account.ts
export type AccountDTO = Omit<UserWithAuthDTO, "subscription" | "entitlements" | "checkoutPayment" | "purchaseAccess"> & {
    // ...
    preferences: ResolvedUserPreferences;
    /** Computed on every request: the fork sends re-engagement emails and they can carry an unsubscribe link. */
    reengagementEmailsAvailable: boolean;
};

export type AccountDataExportDTO = {
    // ...
    account: Omit<AccountDTO, "avatarUrl" | "planAccess" | "reengagementEmailsAvailable">;
};

export type UnsubscribeEmailsRequest = { token: string };
export type EmailsUnsubscribed = { unsubscribed: true };
```

```ts
// packages/sdk/src/actions/account/action.ts
/** Public: the token from the email is the credential, no session needed. */
async unsubscribeEmails(body: UnsubscribeEmailsRequest): Promise<EmailsUnsubscribed> {
    const { data } = await this.client.request<Response<EmailsUnsubscribed>>({
        url: "/email-preferences/unsubscribe",
        method: "POST",
        data: body,
    });
    return data.data;
}
```

Atenção: conferir no `/develop` se o `Client` do SDK manda o header de contexto/sessão numa chamada da `web`
sem login sem quebrar; `apiClient.waitlist.leave` já faz o mesmo da `web`, então deve funcionar igual.

### 10.2 Lib da API

```ts
// apps/api/(shared)/lib/lifecycle-emails.ts
export const REENGAGEMENT_LOOKBACK_DAYS = 7;
export const REENGAGEMENT_MAX_SENDS_PER_RUN = 50;
export const REENGAGEMENT_SCAN_PAGE = 100;   // = teto do getUsers do Admin SDK

export function resolveReengagementConfig(): { enabled: boolean; inactiveDays: number };
//  enabled: env.REENGAGEMENT_EMAILS_ENABLED?.trim().toLowerCase() === "true"
//  inactiveDays: inteiro >= 1 de REENGAGEMENT_INACTIVE_DAYS, senão INACTIVE_AFTER_DAYS (30)

export function reengagementWindow(now: Date, inactiveDays: number): { from: Date; to: Date };
export function isReengagementDue(profile: Pick<UserDTO, "preferences" | "lifecycleEmails" | "lastAccessAt">): boolean;

export function isCronAuthorized(header: string | null, secret: string): boolean;   // timingSafeEqual

export function reengagementEmailsAvailable(): boolean;
//  resolveReengagementConfig().enabled && isEmailEnabled() && Boolean(env.NEXT_PUBLIC_APP_URL && env.NEXT_PUBLIC_WEB_URL)

/** Never throws: the confirmation already happened, and a missed email must not undo it. */
export async function deliverWelcomeEmailOnce(input: { uid: string; requestId: string | null }): Promise<void>;
//  1. isEmailEnabled() senão return
//  2. getAuthInstance().getUser(uid) → exige email && emailVerified
//  3. userRepository.findByReferenceId(uid) → exige type === COMMON && lifecycleEmails?.welcome === "pending"
//  4. userRepository.claimWelcomeEmail(profile.id) → false = outra requisição já mandou
//  5. sendEmail(welcomeEmail, { name: displayName ?? email, url: appUrl(locale) })
//  6. !sent → releaseWelcomeEmail + logEvent("email", "welcome-failed", { requestId })

export async function runReengagementJob(now: Date): Promise<ReengagementRunSummary>;
//  { scanned, sent, failed, skipped }
```

Chamada nas três rotas, sempre depois do sucesso e dentro de `after()`:

```ts
// auth/email-verification/code/confirm/route.ts, antes do `return confirmed();` da linha 110
after(() => deliverWelcomeEmailOnce({ uid: actor.user.uid, requestId }));

// auth/email-verification/confirm/route.ts, depois do purge do código
if (applied.localId) {
    after(() => deliverWelcomeEmailOnce({ uid: applied.localId, requestId }));
}

// auth/sign-in/provider/route.ts, depois de getMergedUserByUid
if (user.lifecycleEmails?.welcome === "pending") {
    after(() => deliverWelcomeEmailOnce({ uid: session.user.uid, requestId: requestIdFrom(req) }));
}
```

No login social o `if` evita abrir transação em todo login: só o primeiro login de uma conta nova chega com
`"pending"`.

### 10.3 Rota do cron

```ts
// apps/api/app/(routes)/cron/reengagement/route.ts
export const maxDuration = 60;

export async function GET(req: Request) {
    const secret = env.CRON_SECRET;
    if (!secret) return error("CRON_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    if (!isCronAuthorized(req.headers.get("authorization"), secret)) {
        return error("CRON_UNAUTHORIZED", HTTP_STATUS.UNAUTHORIZED);
    }
    const { enabled } = resolveReengagementConfig();
    if (!(enabled && env.NEXT_PUBLIC_APP_URL && env.NEXT_PUBLIC_WEB_URL)) {
        return error("REENGAGEMENT_UNAVAILABLE", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
    if (!isEmailEnabled()) {
        return error("EMAIL_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
    const summary = await runReengagementJob(new Date());
    logEvent("email", "reengagement-run", summary);
    return Response.json({ data: summary });
}
```

Laço do job, em pseudocódigo:

```
window = reengagementWindow(now, inactiveDays)
cursor = null
while sent < MAX_SENDS_PER_RUN:
    page = userRepository.listReengagementCandidates({ ...window, startAfter: cursor, limit: SCAN_PAGE })
    if page vazio: break
    scanned += page.length
    due = page.filter(p => p.type === COMMON && isReengagementDue(p))
    auth = getAuthInstance().getUsers(due.map(p => ({ uid: p.reference_id })))
    for p in due:
        user = auth[p.reference_id]
        if !(user?.email && user.emailVerified && !user.disabled): skipped++; continue
        if !(await userRepository.claimReengagementEmail(p.id, now)): skipped++; continue
        token = await emailUnsubscribeTokenRepository.issue(p.id)
        result = await sendEmail({ template: reengagementEmail, to: user.email, locale, data: { name, appUrl, unsubscribeUrl } })
        if result.sent: sent++ else { failed++; releaseReengagementEmail(p.id, previous) }
        if sent == MAX: break
    cursor = last(page)
```

Resposta de exemplo:

```json
{ "data": { "scanned": 12, "sent": 3, "failed": 0, "skipped": 9 } }
```

### 10.4 Rota de descadastro

```ts
// apps/api/app/(routes)/email-preferences/unsubscribe/route.ts
export async function POST(req: Request) {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = parseUnsubscribeEmails(parsedBody.value);
    if (!parsed.ok) return parsed.response;

    const userId = await emailUnsubscribeTokenRepository.findUserIdByToken(parsed.value.token);
    const profile = userId ? await userRepository.findById(userId) : null;
    if (!profile || profile.deletedAt) {
        return error("EMAIL_UNSUBSCRIBE_LINK_INVALID", HTTP_STATUS.NOT_FOUND);
    }
    await userRepository.setReengagementEmails(profile.id, false);
    return Response.json({ data: { unsubscribed: true } });
}
```

Payload: `{ "token": "q3Zk…" }` → `200 { "data": { "unsubscribed": true } }`.
Aberta mesmo com o job desligado: quem recebeu um e-mail mantém o direito de sair depois que o fork desliga.

### 10.5 Tabela de erros

| `error.code` | Status | Rota |
|--------------|--------|------|
| `CRON_NOT_CONFIGURED` | 503 | `GET /cron/reengagement` |
| `CRON_UNAUTHORIZED` | 401 | `GET /cron/reengagement` |
| `REENGAGEMENT_UNAVAILABLE` | 503 | `GET /cron/reengagement` |
| `EMAIL_NOT_CONFIGURED` (existente) | 503 | `GET /cron/reengagement` |
| `EMAIL_UNSUBSCRIBE_LINK_INVALID` | 404 | `POST /email-preferences/unsubscribe` |
| `VALIDATION_FAILED` (existente) | 400 | `POST /email-preferences/unsubscribe`, `PUT /account` |

Cuidado com o 401: o SDK encerra a sessão em todo 401 (comentário em `auth/sign-in/provider/route.ts:30-33`).
`CRON_UNAUTHORIZED` só é respondido ao agendador, que não usa o SDK, então não há efeito no app.

### 10.6 i18n

```
packages/email (translations/packages/email/index.ts), nos 3 idiomas:
  reengagement:
    subject        "Sentimos sua falta em {brand}"
    preview        "Sua conta em {brand} continua aqui"
    title          "Olá, {name}"
    body           "Faz um tempo que você não entra em {brand}. Sua conta e seus dados continuam do jeito que você deixou."
    cta            "Voltar para {brand}"
    unsubscribeNote "Não quer mais receber lembretes como este?"
    unsubscribeLink "Parar de receber"
    footerNote     "Você recebeu este e-mail porque tem uma conta em {brand} e não entra há algum tempo."

apps.app.pages.common.account.preferences (3 idiomas):
  title                      "Preferências"            (era "Tema e idioma")
  description                "Tema, idioma e e-mails acompanham a sua conta em qualquer dispositivo."
  reengagementEmails         "E-mails de retorno"
  reengagementEmailsHint     "Um lembrete por e-mail quando você passa um tempo sem entrar."

apps.web.pages.emailPreferences.unsubscribe (arquivo novo translations/apps/web/pages/emailPreferences/index.ts):
  meta.title / meta.description
  title / description / button
  done.title / done.description           ("Você não vai mais receber e-mails de retorno. Dá para religar nas preferências da conta.")
  invalid.title / invalid.description     (sem token)
  expired.title / expired.description     (404: "abra as preferências da conta para desligar por lá")

apiErrors (translations/packages/shared/utils.ts), 3 idiomas:
  CRON_NOT_CONFIGURED, CRON_UNAUTHORIZED, REENGAGEMENT_UNAVAILABLE, EMAIL_UNSUBSCRIBE_LINK_INVALID
```

Textos finais em en/es traduzidos no `/develop` com a mesma estrutura. A copy acima é rascunho em pt-br; o
`/develop` pode ajustar o tom, sem mudar a estrutura.

### 10.7 Arquivos

Novos:

```
apps/api/(shared)/lib/lifecycle-emails.ts
apps/api/(shared)/repositories/email-unsubscribe-token.repository.ts
apps/api/(shared)/validation/email-preferences.schema.ts
apps/api/app/(routes)/cron/reengagement/route.ts
apps/api/app/(routes)/email-preferences/unsubscribe/route.ts
apps/api/__tests__/lifecycleEmails.test.ts
apps/api/__tests__/cronReengagementRoute.test.ts
apps/api/__tests__/emailUnsubscribeRoute.test.ts
apps/api/__tests__/welcomeEmail.test.ts
packages/email/templates/reengagement.tsx
packages/email/templates/previews/reengagement.en.tsx
packages/email/templates/previews/reengagement.es.tsx
apps/web/app/[locale]/email-preferences/unsubscribe/page.tsx
apps/web/app/[locale]/email-preferences/unsubscribe/unsubscribe-emails-client.tsx
apps/web/__tests__/unsubscribeEmails.test.tsx
apps/app/__tests__/accountPreferencesForm.test.tsx
packages/internationalization/translations/apps/web/pages/emailPreferences/index.ts
```

Alterados (pseudo-diff):

```diff
# apps/api/env.ts
 server: {
+    // Shared secret the scheduler sends as "Authorization: Bearer <secret>". Empty keeps
+    // every scheduled route answering 503 CRON_NOT_CONFIGURED.
+    CRON_SECRET: z.string().optional(),
+    // "true" lets the daily job email people past the inactivity limit. Anything else keeps it off.
+    REENGAGEMENT_EMAILS_ENABLED: z.string().optional(),
+    // Whole number of days without signing in before the reminder. Empty or malformed means 30.
+    REENGAGEMENT_INACTIVE_DAYS: z.string().optional(),
 }
 runtimeEnv: {
+    CRON_SECRET: process.env.CRON_SECRET || undefined,
+    REENGAGEMENT_EMAILS_ENABLED: process.env.REENGAGEMENT_EMAILS_ENABLED || undefined,
+    REENGAGEMENT_INACTIVE_DAYS: process.env.REENGAGEMENT_INACTIVE_DAYS || undefined,
 }

# apps/api/.env.example (bloco novo, depois do da waitlist)
+# Re-engagement email. OPTIONAL, off by default. ...
+CRON_SECRET=""
+REENGAGEMENT_EMAILS_ENABLED=""
+REENGAGEMENT_INACTIVE_DAYS=""

# apps/api/vercel.json
 {
   "$schema": "https://openapi.vercel.sh/vercel.json",
-  "ignoreCommand": "node scripts/skip-ci.js"
+  "ignoreCommand": "node scripts/skip-ci.js",
+  "crons": [{ "path": "/cron/reengagement", "schedule": "0 12 * * *" }]
 }

# apps/api/proxy.ts (lista estrita, ao lado de /waitlist/leave, e uma frase no comentário do bloco)
     "/waitlist/leave",
+    "/email-preferences/unsubscribe",

# apps/api/(shared)/lib/user-merge.ts — createDefaultUserProfile
     onboarding: initialOnboardingState(),
+    lifecycleEmails: { welcome: "pending" },
     ...dto,

# apps/api/(shared)/lib/account-avatar.ts — resolvePreferences devolve ResolvedUserPreferences
+    reengagementEmails: stored.reengagementEmails !== false,

# apps/api/(shared)/validation/account.schema.ts
 const preferencesSchema = z.object({
     theme: themeSchema,
     locale: localeSchema,
+    reengagementEmails: z.boolean(),
 }).strict().partial();

# apps/api/app/(routes)/account/route.ts — toAccountResponse
     planAccess: toPlanAccess(merged),
+    reengagementEmailsAvailable: reengagementEmailsAvailable(),

# apps/api/(shared)/lib/account-export.ts — sem mudança de código; o tipo de AccountDataExportDTO já omite o campo calculado

# apps/api/(shared)/lib/account-erasure.ts
+    await runStep("unsubscribeTokens", () => emailUnsubscribeTokenRepository.purgeByUserId(profileId));
     await runStep("profile", () => userRepository.purgeProfile(profileId)),

# apps/api/(shared)/mappers/user.mapper.ts
 const NESTED_INSTANTS = {
     onboarding: ["completedAt"],
+    lifecycleEmails: ["reengagementSentAt"],

# apps/api/(shared)/repositories/user.repository.ts
+    claimWelcomeEmail / releaseWelcomeEmail / listReengagementCandidates /
+    claimReengagementEmail / releaseReengagementEmail / setReengagementEmails

# apps/web/app/[locale]/paths.ts
     waitlistLeave: "/waitlist/leave",
+    emailUnsubscribe: "/email-preferences/unsubscribe",
```

Pontos de atenção:

- `resolvePreferences` também é usado na exportação (`account-export.ts:87`) e no `mergePreferences` do `PUT
  /account`. Os dois passam a carregar `reengagementEmails`; o `PUT` grava o valor resolvido junto, o que é
  correto.
- `user-merge.ts` é chamado pelo `sign-up` com rollback se lançar: o campo novo é só mais uma chave no
  `create`, sem chamada nova que possa falhar.
- O `vercel.json` vale em todo fork que faz deploy da `api` na Vercel. Sem `CRON_SECRET`, a Vercel chama a rota
  todo dia e recebe 503; o log da Vercel registra isso como falha do cron. É o "responde indisponível" que a
  spec pede; documentar no `PRE-PRODUCTION.md` para ninguém tratar como bug.

### 10.8 Documentação

- `docs/FORKING.md` §7.1 (Resend): parágrafo do e-mail de retorno (off por padrão, três envs, teto de 50 por
  execução contra a cota da Resend gratuita). §7.2 (Stripe): passo novo "ligar os e-mails de cobrança no
  Dashboard (Settings → Billing → Customer emails: pagamento falho, fim de trial 7 dias antes, renovação, cartão
  vencendo) e apontar o link deles para o Customer Portal"; aviso de que a sandbox só manda para membros do
  time. §8: linhas de `CRON_SECRET`, `REENGAGEMENT_EMAILS_ENABLED`, `REENGAGEMENT_INACTIVE_DAYS`.
- `docs/PRE-PRODUCTION.md`: §12 (Stripe) ganha o passo dos e-mails de cobrança; seção nova "### 23. E-mail de
  retorno a inativos — só se o fork liga", com o `curl` de verificação (sem header → 401; com segredo →
  contadores), o aviso do 503 diário enquanto `CRON_SECRET` não existe, e o lembrete de que Vercel Cron é
  marcado como legado (a rota aceita qualquer agendador que mande o header).
- `docs/ROPA.md`: registro novo "### 14. E-mails de ciclo de vida (boas-vindas e retorno)", renumerando o
  `[FORK]` para 15. Finalidade, dados (e-mail, nome, idioma, último acesso, data do último envio, hash do
  token), hipótese legal `[FORK]` (consentimento, art. 7º I, ou legítimo interesse, art. 7º IX, este com
  teste de balanceamento registrado; a spec deixa como não confirmado), revogação pelo link e pela aba (art.
  8º § 5º, art. 18 § 2º), retenção (tokens até a exclusão da conta), transferência (Resend, EUA).
- `docs/PAYMENTS.md`: uma frase em "Checkout, portal e erros" dizendo que pagamento falho e fim de trial são
  avisados pelos e-mails da Stripe, com link para o passo do FORKING.

### 10.9 Ordem de implementação e de commit

1. `packages/sdk`: tipos + `account.unsubscribeEmails`.
2. `packages/email`: template `reengagement` + previews + `preview-data`.
3. `apps/api`: (a) env, `.env.example`, lib, repositório de token, schema, rota de descadastro, proxy;
   (b) boas-vindas (`user-merge`, três rotas de auth, mapper, repo); (c) cron (rota, `vercel.json`);
   (d) `account` (`resolvePreferences`, schema, `toAccountResponse`) e erasure. Testes no commit da peça.
4. `apps/app`: switch da aba de preferências + teste.
5. `apps/web`: página de descadastro + `paths` + teste.
6. `packages/internationalization`: textos e `apiErrors`.
7. `docs`: FORKING, PRE-PRODUCTION, ROPA, PAYMENTS.
8. `docs(features): lifecycle-emails`.

Como `packages/email` lê as chaves de `packages/internationalization`, o typecheck do template só passa com os
textos no lugar. O `/develop` escreve as chaves cedo; a ordem acima vale para os commits.

### 10.10 Env nova

| Variável | App | Obrigatória | Sem ela |
|----------|-----|-------------|---------|
| `CRON_SECRET` | api | não | `GET /cron/reengagement` responde 503 `CRON_NOT_CONFIGURED` |
| `REENGAGEMENT_EMAILS_ENABLED` | api | não | job responde 503 `REENGAGEMENT_UNAVAILABLE`; switch some da aba |
| `REENGAGEMENT_INACTIVE_DAYS` | api | não | 30 dias |

Usa também, sem mudança: `RESEND_TOKEN`, `RESEND_FROM`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_WEB_URL`.

### 10.11 Infra manual (vai para `docs/PRE-PRODUCTION.md`, não para o código)

- Gerar `CRON_SECRET` (`openssl rand -hex 32`) e cadastrar na `api` da Vercel. A Vercel manda o header sozinha
  quando a variável existe.
- Ligar `REENGAGEMENT_EMAILS_ENABLED=true` só depois de registrar a base legal na ROPA e olhar o volume de
  inativos no admin.
- Domínio verificado na Resend (já é a §3 do `PRE-PRODUCTION.md`).
- Stripe Dashboard: e-mails de cobrança e link para o Customer Portal (só têm efeito em modo live).
- Índice `(deletedAt, lastAccessAt)` publicado: já é a §1.7.

### 10.12 Modo degradado

| Falta | App sobe? | O que acontece |
|-------|-----------|----------------|
| Resend | sim | boas-vindas não é tentado (`isEmailEnabled()`); cron 503 `EMAIL_NOT_CONFIGURED`; switch some |
| `CRON_SECRET` | sim | cron 503 `CRON_NOT_CONFIGURED` |
| `REENGAGEMENT_EMAILS_ENABLED` | sim | cron 503 `REENGAGEMENT_UNAVAILABLE`; switch some |
| `NEXT_PUBLIC_WEB_URL` | sim | cron 503 `REENGAGEMENT_UNAVAILABLE` (nunca sai retorno sem descadastro) |
| `NEXT_PUBLIC_APP_URL` | sim | cron 503 `REENGAGEMENT_UNAVAILABLE`; boas-vindas sai sem botão |
| `REENGAGEMENT_INACTIVE_DAYS` malformado | sim | 30 dias |

Em todos os casos o `env.ts` aceita vazio (`|| undefined`), seguindo a regra de `.claude/cycle-policy.md` §3.

### 10.13 Rollback

Reverter os commits. Ficam no Firestore os campos `lifecycleEmails` e `preferences.reengagementEmails` nos
perfis e a coleção `emailUnsubscribeToken`; nada lê esses dados depois do revert. A coleção pode ser apagada
à mão. O cron no `vercel.json` sai junto com o revert.

---

## Perguntas em aberto

Cada item traz a decisão adotada nesta rodada autônoma e a alternativa descartada.

1. **Quem ainda não escolheu recebe o e-mail de retorno?**
   Opções: (a) sim, ausência conta como inscrito e a pessoa sai pelo link (modelo de descadastro, compatível
   com legítimo interesse); (b) não, só quem liga na aba (modelo de consentimento).
   **Adotada: (a).** Com (b), quem já está inativo quase nunca abriu a aba para ligar, e o job manda e-mail a
   quase ninguém. A spec deixa a base legal para o fork registrar na ROPA e entrega o job desligado. Se o fork
   escolher consentimento, troca uma linha em `resolvePreferences` (`!== false` → `=== true`). A ROPA vai dizer isso.

2. **Boas-vindas para conta que chega verificada pelo provedor (Google, GitHub, Microsoft).**
   A spec fala em "depois de confirmar a conta"; essas contas não passam por tela de confirmação.
   **Adotada: recebem no primeiro login social**, pelo mesmo helper idempotente. Descartada: só as duas rotas
   de confirmação, que deixaria todo cadastro social sem boas-vindas. Conta por link de e-mail fica de fora
   do corte, porque o perfil dela nasce em `/auth/me`, caminho quente que não deve ganhar efeito colateral.

3. **Onde guardar o token de descadastro.**
   Opções: (a) coleção própria, um documento por envio, id = hash; (b) hash no perfil; (c) HMAC do id do
   perfil com um segredo.
   **Adotada: (a).** (b) vazaria pelo `GET /account`, que espalha o perfil inteiro, e só manteria o último
   link válido. (c) exige env nova ou acopla ao `CRON_SECRET`, cuja troca invalidaria todos os links antigos.

4. **Teto de envios por execução.**
   **Adotado: 50 por execução, constante no código**, por causa dos 100 e-mails por dia da Resend gratuita,
   divididos com os códigos de login. Descartado: env `REENGAGEMENT_MAX_SENDS_PER_RUN`. O fork que pagar a
   Resend troca a constante; vira env quando alguém pedir duas vezes.

5. **Quem já estava inativo antes de o fork ligar o job.**
   **Adotado: não recebe.** A janela só pega quem cruzou o limite nos últimos 7 dias. Descartado: varrer
   todos os inativos, que leria a base inteira todo dia e mandaria a primeira leva para endereços frios,
   justamente o risco de reputação que a spec cita.

6. **Cabeçalho `List-Unsubscribe` (um clique, RFC 8058).**
   **Adotado: fora do MVP.** Exige mudar a assinatura de `sendEmail` em `packages/email` e criar um POST de
   um clique na API. A exigência do Gmail e do Yahoo vale para quem manda mais de 5.000 e-mails por dia, longe
   do teto de 50. Fica registrado no `PRE-PRODUCTION.md` como passo para quando o volume crescer.

7. **O cron no `vercel.json` de todo fork.**
   **Adotado: incluído**, como a spec pede (`contends_on: apps/api/vercel.json`). Sem `CRON_SECRET`, a Vercel
   recebe 503 uma vez por dia. Descartado: deixar o fork adicionar o cron à mão, o que somaria mais um passo
   manual para quem quer o recurso.

8. **Título da seção de preferências.**
   **Adotado: "Tema e idioma" vira "Preferências"** quando o switch entra, e a descrição cita e-mails.
   Descartado: uma seção separada "E-mails" na aba, com formulário e botão de salvar próprios, que pesaria
   mais na tela para um único switch.

9. **Destino da CTA do e-mail de retorno no modo `simple`.**
   **Adotado: `NEXT_PUBLIC_APP_URL/<locale>` nos dois modos.** No `simple` o painel é só do admin; o fork que
   usar `simple` e ligar o job deve trocar o link para a `web`. Fica anotado no FORKING. Descartado: ramificar
   por `NEXT_PUBLIC_PRODUCT_MODE` na API, que hoje não lê essa variável.

10. **Página de descadastro na `web` ou no `app`.**
    **Adotada: `web`**, repetindo o precedente da lista de espera e usando o `NEXT_PUBLIC_WEB_URL` que a API já
    declara. Descartado: rota pública no `app`, cujo grupo de rotas é autenticado e exigiria abrir uma exceção
    no proxy de sessão.

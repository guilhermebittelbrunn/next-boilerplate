# Plano: lista de espera na landing (`prelaunch-waitlist`)

Fonte: [`specs/features/prelaunch-waitlist.md`](../spec.md) (status `approved`,
triagem de 2026-12-04). O problema, a evidência de mercado e o corte de MVP vêm da spec e não são rediscutidos aqui.
Este plano trata do como. Rodada autônoma do `/cycle`: as ambiguidades foram decididas pela escada spec, padrão do
repo e menor raio de impacto, e cada decisão está em "Perguntas em aberto" com a alternativa descartada.

## Etapa 1. Análise

### 1. Contexto

Em uma frase: com uma variável de ambiente ligada, a landing troca o chamado "Criar conta" por um formulário de lista
de espera que grava o e-mail com prova de consentimento, manda um e-mail com link de saída e alimenta uma contagem e
uma exportação CSV na home do admin.

Objetivos (o corte de MVP da spec, item a item):

1. Modo de pré-lançamento ligado: home e `/pricing` mostram o formulário (e-mail e caixa de consentimento desmarcada
   com link para a política de privacidade), nos três idiomas. Desligado, a landing fica como hoje.
2. A API grava e-mail, idioma, data, versão do texto aceito e origem; aceita o mesmo e-mail duas vezes sem duplicar e
   sem revelar que ele já estava na lista; passa pelo rate limit público.
3. E-mail de confirmação com link para sair; sair apaga o registro.
4. O envio aceito dispara `generate_lead`, sem dado pessoal.
5. Home do admin com total e últimos 7 dias; exportação CSV (e-mail, idioma, data).
6. `docs/FORKING.md` explica o Payment Link da Stripe para quem quer pré-venda.
7. `docs/ROPA.md` ganha a entrada da lista de espera.

Fora de escopo (da spec, mantido): pré-venda com checkout, aprovação de inscritos e conversão em conta, ranking e
indicação, confirmação dupla obrigatória, envio de campanha pelo admin. Também ficam fora, por decisão deste plano:
botão de apagar a lista inteira no admin, registro na trilha de auditoria da exportação e captcha (ver Perguntas em
aberto).

Apps impactados:

| Onde | O quê |
|------|-------|
| `packages/sdk` | recurso `waitlist`: `join`, `leave`, `summary`, `export` |
| `apps/api` | `POST /waitlist`, `POST /waitlist/leave`, `GET /waitlist/summary`, `GET /waitlist/export`; coleção `waitlistEntry`; duas linhas no proxy |
| `apps/web` | formulário, troca dos chamados no modo de pré-lançamento, página `/[locale]/waitlist/leave` |
| `apps/app` | seção da lista de espera na home do admin, com exportação CSV |
| `packages/email` | template `waitlist-confirmation` |
| `packages/internationalization` | textos da web, do admin e do e-mail; um código em `apiErrors` |
| `docs` | `FORKING.md`, `ROPA.md`, `PRE-PRODUCTION.md`, `.env.example` da api e da web |

`packages/analytics` não muda: o evento `generate_lead` já existe (`packages/analytics/events.ts:3`).

Área do painel: só admin (`(admin)/admin`). O usuário comum não vê nada.

Modo de produto: o comportamento é o mesmo em `subscription` e `simple`. A lista de espera é da landing, e a home do
admin existe nos dois modos (`apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/page.tsx:12-42`).

Assinatura: não depende.

Dependências externas: Firestore (grava), Resend (e-mail de confirmação, opcional), Arcjet (rate limit, opcional).
Nenhuma dependência nova de pacote nem serviço pago.

Genérico ou específico: genérico. Todo fork do portfólio faz a mesma lista do mesmo jeito (argumento da spec). O código
fica em `apps/*` e no pacote de integração `@repo/email`, que é a exceção permitida pela regra mestra.

#### 1.1 Fontes

Lidas: a spec e a nota de pesquisa citada por ela. Não há card, wiki, print nem Figma. Referências não lidas: nenhuma.

### 2. Dados (Firestore)

#### 2.1 Coleção `waitlistEntry` (nova)

O registro é da pessoa inscrita, não de uma organização nem de um usuário do painel: não há `organizationId` nem
`userId`.

| Campo | Tipo | Default | `null`? | Justificativa |
|-------|------|---------|---------|---------------|
| id do documento | `sha256(email normalizado)` em hex | derivado | não | Deduplica sem consulta: a segunda inscrição cai no mesmo id e o `create()` falha com `ALREADY_EXISTS`. Mesmo padrão de `invitationDocumentId` (`apps/api/(shared)/lib/organization-invitation.ts:34-40`). |
| `email` | string | | não | Normalizado com `trim().toLowerCase()`, como `normalizeInvitationEmail` (`organization-invitation.ts:30-31`). |
| `locale` | `"pt-br" \| "en" \| "es"` | locale da página | não | Idioma do aviso de lançamento e do e-mail de confirmação. |
| `source` | `"home" \| "pricing"` | | não | A origem que a spec pede. Nomes alternativos considerados: `origin`, `page`. `source` é o termo de captação de lead. |
| `consentVersion` | string | `WAITLIST_CONSENT_VERSION` | não | Versão do texto de consentimento que a pessoa viu. O servidor carimba a constante dele, não aceita do cliente. |
| `tokenHash` | string (sha256 hex) | | não | Só o hash do token de saída, como em `hashInvitationToken` (`organization-invitation.ts:26-28`): um banco vazado não entrega links que funcionam. |
| `createdAt` / `updatedAt` | Timestamp | agora | não | Data da inscrição e do consentimento (são o mesmo instante). |
| `deletedAt` | `null` | `null` | sim | Gravado por coerência com o `BaseRepository` (`base.repository.ts:171-178`), mas nunca preenchido. |

Exclusão: saída e eliminação são **definitivas** (`purge`, `base.repository.ts:268-270`), não soft delete. A spec pede
"o registro é apagado", e a LGPD art. 16 pede eliminação ao fim do tratamento. Um soft delete guardaria o e-mail de
quem pediu para sair.

#### 2.2 Consultas

| Consulta | Forma | Índice |
|----------|-------|--------|
| Inscrever | `doc(id).create(...)` | nenhum |
| Sair | `where("tokenHash", "==", hash).limit(1)` e `delete` | campo único, automático |
| Total | `collection.count()` | nenhum |
| Últimos 7 dias | `where("createdAt", ">=", agora - 7d).count()` | campo único, automático |
| Exportar | `orderBy("createdAt", "desc").get()` | campo único, automático |

Como nada é apagado por soft delete, nenhuma consulta filtra `deletedAt == null`, e por isso **nenhum índice composto é
necessário**. Se filtrasse, o par `deletedAt` + `createdAt >=` exigiria um índice composto (o mesmo motivo do índice
`deletedAt` + `lastAccessAt` em `firestore.indexes.json:46-53`). `firestore.indexes.json` não muda. A spec lista
"índice por data para a contagem" em infra; o índice de campo único em `createdAt` é criado pelo Firestore por padrão.

As contagens usam `countQuery` (`base.repository.ts:154-157`), cobrado por entradas de índice e não por documento, como
`userRepository.summary` (`user.repository.ts:269-279`).

Limite do `BaseRepository`: a exportação lê a coleção inteira numa resposta. Com 10 mil inscritos são 10 mil leituras e
uma resposta perto de 1 MB, aceitável para um MVP que exporta uma vez, no lançamento. Paginar a exportação fica para
quando um fork medir uma lista maior (registrado em Perguntas em aberto).

Regras do Firestore: não mudam. A negação padrão (`firestore.rules:32-34`) já fecha a coleção nova ao cliente; só o
Admin SDK da API toca nela.

#### 2.3 Dados existentes

Coleção nova, sem backfill.

### 3. Contrato `@repo/sdk`

Tipos em `packages/sdk/src/types/waitlist/waitlist.ts`, exportados em `types/index.ts`. Action em
`packages/sdk/src/actions/waitlist/action.ts`, registrada em `packages/sdk/src/client/index.ts` como `waitlist`, ao
lado de `contact` (`client/index.ts:27`, `:41`).

- `join` e `leave` são públicas, como `ContactActions.send` (`packages/sdk/src/actions/contact/action.ts:11-21`).
- `summary` e `export` são do admin, como `user.summary` (`packages/sdk/src/actions/user/user/action.ts:35-42`), que
  também não chama `ensureIsAdminContext`.

Nenhum consumidor existente quebra: o recurso é novo. O blueprint (seção 10) traz os tipos escritos.

### 4. API

#### 4.1 Rotas e guard

| Rota | Guard | Rate limit |
|------|-------|-----------|
| `POST /waitlist` | nenhum (público, como `/contact`) | `strict`, só `POST` |
| `POST /waitlist/leave` | nenhum (o token é a credencial) | `strict` |
| `GET /waitlist/summary` | `requireAdminApi` | nenhum (GET fora da lista) |
| `GET /waitlist/export` | `requireAdminApi` | nenhum |

`apps/api/proxy.ts:83-111` ganha `/waitlist` e `/waitlist/leave` em `STRICT_RATE_LIMITED_PATHS`, e `:114-118` ganha
`["/waitlist", ["POST"]]` em `STRICT_RATE_LIMITED_METHODS`. A comparação é exata (`proxy.ts:81`), então
`/waitlist/summary` e `/waitlist/export` não entram. O comentário do bloco (`proxy.ts:39-82`) ganha um parágrafo sobre
as duas rotas: são públicas e cada inscrição aceita manda um e-mail cobrado pela Resend. Sem `ARCJET_KEY` o limite não
vale (`packages/security/index.ts:113-116`), e o honeypot e a deduplicação por id são o que resta.

Nenhum header novo: o CORS não muda.

#### 4.2 Validação (Zod)

`apps/api/(shared)/validation/waitlist.schema.ts`, no formato de `contact.schema.ts:11-37`:

- `joinWaitlistSchema`: `email` (trim, máximo 320, `.email()`, mesmo `EMAIL_MAX` de `contact.schema.ts:9`),
  `consent: z.literal(true)`, `source: z.enum(["home", "pricing"])`, `locale: z.enum(locales).optional()`,
  `website: z.string().max(200).optional()` (honeypot).
- `leaveWaitlistSchema`: `token: z.string().min(1).max(128)`.
- `parseJoinWaitlist` e `parseLeaveWaitlist` com a união discriminada e `VALIDATION_FAILED` 400.

Body lido com `parseRequestJson` (`apps/api/(shared)/lib/parse-request-json.ts`).

#### 4.3 Persistência

- `apps/api/(shared)/mappers/waitlist-entry.mapper.ts`: `toDTO` devolve `WaitlistEntryDTO` (sem `id` e sem
  `tokenHash`), normaliza `createdAt` com `normalizeFirestoreInstant` e `locale` com `resolveLocale`. Instância
  exportada, como `entityMapper`.
- `apps/api/(shared)/repositories/waitlist-entry.repository.ts` estende `BaseRepository<WaitlistEntryDTO>` com
  `super(db, "waitlistEntry", waitlistEntryMapper)` e expõe:
  - `join(input): Promise<"joined" | "already-joined">`: `doc(id).create(...)`, e `isAlreadyExistsError`
    (`apps/api/(shared)/infra/firestore-errors.ts:7-9`) vira `"already-joined"`.
  - `leaveByTokenHash(hash): Promise<boolean>`: acha pelo hash e chama `purge`.
  - `summary(now): Promise<{ total; last7Days }>`.
  - `listForExport(): Promise<WaitlistEntryDTO[]>`.
- `apps/api/(shared)/lib/waitlist.ts`: `isWaitlistEnabled()` (lê a env, mesmo formato de
  `apps/api/(shared)/lib/organization-members.ts:6`), `WAITLIST_CONSENT_VERSION`, `WAITLIST_RECENT_DAYS = 7`,
  `generateWaitlistToken`, `hashWaitlistToken`, `waitlistEntryId(email)` e `deliverWaitlistConfirmation`.

#### 4.4 Fluxo do `POST /waitlist`

1. `isWaitlistEnabled()` falso: `503 WAITLIST_UNAVAILABLE`.
2. Body e schema inválidos: `400 VALIDATION_FAILED` (inclui consentimento ausente ou `false`).
3. Honeypot preenchido: responde o mesmo `200 { data: { joined: true } }` sem gravar nem enviar.
4. Grava com `join`. Nos dois desfechos (`joined` e `already-joined`) a resposta é a mesma: `200 { data: { joined: true } }`.
   O status é 200 nos dois casos, e não 201 para o novo, para o código de status não revelar a existência.
5. Só no desfecho `joined`, o e-mail sai dentro de `after()` (`next/server`), depois da resposta. É o padrão de
   `apps/api/app/(routes)/auth/password/reset-request/route.ts:15-27`: o envio custa centenas de milissegundos, e
   fazer isso antes de responder revelaria pelo tempo se o e-mail era novo.

Na reinscrição não há reenvio do e-mail (ver Perguntas em aberto).

#### 4.5 Fluxo do `POST /waitlist/leave`

Sempre `200 { data: { left: true } }` quando o schema passa, tenha o token apagado algo ou não. A operação é
idempotente: clicar duas vezes no link dá a mesma tela. O token tem 256 bits (`organization-invitation.ts:20-24`), então
a resposta não ajuda ninguém a adivinhar. A rota funciona com o modo desligado: o fork que desliga a variável no
lançamento continua deixando as pessoas saírem (LGPD art. 8º, § 5º).

A saída é um `POST` disparado por um botão na página da web, nunca um `GET` no link do e-mail: scanners de e-mail e
pré-carregadores abrem links e apagariam a inscrição sem a pessoa pedir.

#### 4.6 Admin

- `GET /waitlist/summary` → `{ data: { enabled, total, last7Days } }`. `enabled` reflete `isWaitlistEnabled()` da API,
  como o `enabled` de `payments.summary` que esconde a seção de cobrança
  (`apps/app/.../(components)/BillingInsightsSection.tsx:45-46`).
- `GET /waitlist/export` → `{ data: WaitlistEntryDTO[] }`, mais recente primeiro. O arquivo é montado no navegador,
  pelo mesmo motivo de `apps/app/shared/lib/downloadJsonFile.ts:8-12`: o SDK autentica por header e uma navegação
  direta à API não levaria credencial.

Os dois funcionam com o modo desligado, para o fork exportar depois de abrir o app.

#### 4.7 Erros

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `WAITLIST_UNAVAILABLE` (novo) | 503 | `POST /waitlist` com o modo desligado na API |
| `VALIDATION_FAILED` | 400 / 413 | body inválido, consentimento ausente, token vazio |
| `AUTH_RATE_LIMITED` | 429 | limite do proxy (existente) |
| `AUTH_INVALID_TOKEN` / `ADMIN_FORBIDDEN` | 401 / 403 | rotas do admin (guard existente) |

`WAITLIST_UNAVAILABLE` entra em `apiErrors` nos três idiomas
(`packages/internationalization/translations/packages/shared/utils.ts`, ao lado de `CONTACT_UNAVAILABLE`, linhas 150,
374 e 607).

#### 4.8 Modo degradado

| Falta | API | Web | App |
|-------|-----|-----|-----|
| `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` na web | igual | landing como hoje | igual |
| a mesma variável na API (web ligada) | `503 WAITLIST_UNAVAILABLE` | o formulário mostra a mensagem traduzida | seção some se `total` for 0 |
| `RESEND_TOKEN`/`RESEND_FROM` na API | grava e responde 200; o e-mail é pulado e logado sem PII (`packages/email/index.ts:43-53`) | sucesso normal | contagem normal |
| `NEXT_PUBLIC_WEB_URL` na API | grava e responde 200; sem base para o link, o e-mail não sai | sucesso normal | igual |
| `NEXT_PUBLIC_API_URL` na web | | formulário mostra "indisponível", como `contact/page.tsx:25-31` | |
| `ARCJET_KEY` | sem rate limit; honeypot e deduplicação continuam | | |

Nenhum caminho responde 500 por configuração ausente. A app sobe e o build passa sem nenhuma das variáveis.

### 5. Front-end

#### 5.1 `apps/web`

Interruptor: `apps/web/shared/lib/prelaunch.ts` com `isPrelaunchMode()` (lê
`env.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED`, `"true"` liga), `WAITLIST_ANCHOR_ID = "waitlist"` e
`waitlistHref(locale)` → `/${locale}#waitlist`. A variável é declarada em `apps/web/env.ts` (cliente, com `|| undefined`
no `runtimeEnv`, como `env.ts:31-33`).

Onde o chamado de cadastro aparece hoje e o que vira com o modo ligado:

| Lugar | Hoje | Pré-lançamento |
|-------|------|----------------|
| Hero da home (`(home)/components/hero.tsx:35-52`) | botão "Criar conta" + "Falar com a equipe" | formulário de lista de espera no lugar dos dois botões, com `id="waitlist"` |
| CTA do fim da home (`(home)/components/cta.tsx:30-48`) | "Criar conta" + "Falar com a equipe" | título e descrição de pré-lançamento; botão principal "Entrar na lista" leva a `#waitlist`; "Falar com a equipe" fica |
| Header (`components/header/index.tsx:59-62`, `:231-238`) | "Criar conta" | "Entrar na lista", para `waitlistHref(locale)`. "Entrar" fica: o admin continua entrando |
| `/pricing` (`pricing/page.tsx:45-81`) | CTA de cada plano leva ao cadastro | formulário abaixo do cabeçalho com `source="pricing"`; o CTA de cada plano leva ao formulário (`#waitlist`) |

A página `/sign-up` da web continua acessível por URL. Escondê-la é bloqueio, não troca de chamado, e a spec não pede.

Componentes novos em `apps/web/app/[locale]/components/waitlist/`:

- `waitlist-form.tsx` (Server Component): decide `available = isPrelaunchMode() && Boolean(configuredApiUrl())` e
  renderiza o cliente.
- `waitlist-form-client.tsx` (`"use client"`): RHF + `zodResolver`, mutation com `apiClient.waitlist.join`, trava de
  duplo envio com `useRef` (padrão de `contact-form-client.tsx:45-75`), erro por
  `handleClientError(new FormattedError(...))` + `errorAlert`, `trackEvent(ANALYTICS_EVENT.generateLead, { form: "waitlist" })`
  no `onSuccess`, foco no título de sucesso (`contact-form-client.tsx:64-69`).
- Validação em `apps/web/app/[locale]/components/waitlist/validations/waitlist.ts`: factory
  `buildWaitlistFormSchema(dictionary)`, como `contact/validations/contact.ts:12-33`.

Campos:

| Campo | Componente | Regra |
|-------|-----------|-------|
| `email` | `HookFormInput` (`type="email"`, `autoComplete="email"`) | obrigatório, e-mail, até 320 |
| `consent` | `FormField` + `Checkbox` + `Label` do design system | precisa ser `true`; o rótulo é "antes / link da política / depois", como `sign-up-form-client.tsx:187-202` |
| `website` | `input` escondido (`aria-hidden`, `tabIndex={-1}`, `autoComplete="off"`, fora da tela por classe) | honeypot; não aparece para leitor de tela |

Não existe `HookFormCheckbox` no design system (`packages/design-system/components/form/hookform/`). O formulário monta
o campo com os primitivos `FormField` e `Checkbox` que já existem, em vez de criar um componente compartilhado para um
único uso (ver Perguntas em aberto).

Estados do formulário: pronto, enviando (`loading` no botão, que já bloqueia o duplo clique), sucesso (mensagem com foco,
igual para inscrito novo e repetido), erro de validação no campo, erro de API como `role="alert"` + toast,
indisponível.

Página de saída: `apps/web/app/[locale]/waitlist/leave/page.tsx` (Server Component, `robots: noindex`) lê o `token` da
query e renderiza `leave-waitlist-client.tsx` com um botão "Sair da lista". Estados: sem token (mensagem de link
inválido, sem botão), pronto, saindo, saiu (mensagem com foco), erro de API. O token não vai para log nem para analytics.

`WEB_PATHS` (`apps/web/app/[locale]/paths.ts:5-14`) ganha `waitlistLeave: "/waitlist/leave"`. O sitemap não muda.

#### 5.2 `apps/app` (admin)

- `queryKeys.waitlist` em `apps/app/shared/lib/queryKeys.ts`: `all`, `summary()`, `export()`.
- `(admin)/admin/(pages)/(hooks)/useWaitlistSummary.tsx`: `useWaitlistSummary` + `fetchWaitlistSummary` com
  `useAuthorizedQuery`, cópia do formato de `useUserActivitySummary.tsx`.
- `(admin)/admin/(pages)/(hooks)/useWaitlistExport.tsx`: `useMutation` que chama `apiClient.waitlist.export()`, monta o
  CSV e baixa. Não é `useQuery`: a lista não deve ficar no cache.
- `(admin)/admin/(pages)/(components)/WaitlistSection.tsx`: `MetricStrip` com "Inscritos" e "Últimos 7 dias", botão
  "Exportar CSV" e `LoadErrorState` no erro, como `UserActivitySection.tsx`. Retorna `null` quando
  `!enabled && total === 0`, para o fork que nunca ligou o modo não ver uma seção vazia.
- `AdminHomeClient.tsx:93-95`: `<WaitlistSection />` entre a faixa de métricas e `UserActivitySection`.
- `page.tsx`: prefetch de `queryKeys.waitlist.summary()` dentro do bloco `if (!(await isImpersonating()))` já existente
  (`page.tsx:15-36`).
- `apps/app/shared/lib/downloadTextFile.ts` ganha um parâmetro opcional de MIME (`text/csv;charset=utf-8`), mantendo o
  padrão atual para o chamador que já existe (`AccountRecoveryCodes.tsx`).
- `apps/app/shared/lib/buildCsv.ts`: função pura `buildCsv(header, rows)` com aspas RFC 4180 e proteção contra injeção
  de fórmula (célula que começa com `=`, `+`, `-`, `@`, tab ou CR ganha `'` na frente). O e-mail aceito pelo Zod pode
  começar com `+` ou `-`, então a proteção não é teórica. BOM UTF-8 no começo do arquivo, para o Excel abrir acentos.
- Nome do arquivo: `waitlist-AAAA-MM-DD.csv`, no formato de `buildExportFileName` (`downloadJsonFile.ts:3-5`).

Estados da seção: carregando (`MetricStrip loading`), erro (`LoadErrorState` com tentar de novo), zero inscritos com o
modo ligado (números 0 e botão de exportar desabilitado), exportando (`loading` no botão), erro na exportação (toast).

#### 5.3 i18n e a11y

Toda string nova vai para o dicionário nos três idiomas (árvore na seção 10). As colunas do CSV também, porque o admin
lê o arquivo. Variáveis com nome descritivo (`waitlistCopy`, `waitlistAdminCopy`).

Rótulo do checkbox ligado por `htmlFor`; mensagem de erro do campo ligada por `aria-describedby` (o `FormField` já faz);
título de sucesso com `tabIndex={-1}` e foco programático.

### 6. Autorização e segurança

- As rotas do admin usam `requireAdminApi` (`apps/api/app/(guards)/admin.ts`), que nega quem não é admin com 403. A UI
  só existe na área admin, e a API repete a checagem.
- Impersonação: o admin personificando vê o painel comum, onde a seção não existe. O guard de admin roda
  `assertReadOnlyWhileImpersonating`; os dois endpoints do admin são GET.
- As rotas públicas não confiam em nada do body além do que o schema aceita. A versão do consentimento vem do servidor.
- Dado pessoal: o e-mail não aparece em log, analytics nem mensagem de erro. O log do `sendEmail` já sai sem
  destinatário (`packages/email/index.ts:43`). A rota não loga o token.
- Enumeração: mesma resposta e mesmo status para inscrito novo e repetido; o e-mail sai depois da resposta.
- Custo: cada inscrição nova gasta um envio da Resend. Rate limit `strict` (20 por minuto por IP) com `ARCJET_KEY`;
  honeypot sem ele.
- Injeção de fórmula no CSV: tratada em `buildCsv`.

### 7. Testes

Todos unitários, no nível mais barato. Nenhum precisa de emulador: a única afirmação de infra ("dispensa índice
composto") não é provada pelo emulador, que não exige índices.

| Arquivo | Nível | Prova |
|---------|-------|-------|
| `apps/api/__tests__/waitlistSchema.test.ts` | schema | consentimento `false`/ausente reprova; e-mail com espaços normaliza; `source` fora da lista reprova |
| `apps/api/__tests__/waitlistRoute.test.ts` | rota com `vi.mock` do repositório, do `@repo/email` e de `next/server` `after` | modo desligado → 503 `WAITLIST_UNAVAILABLE`; novo e repetido → mesmo 200 e mesmo corpo; só o novo agenda envio; honeypot → 200 sem gravar; `consentVersion` gravada é a do servidor; e-mail normalizado no id |
| `apps/api/__tests__/waitlistLeaveRoute.test.ts` | rota | token válido apaga; desconhecido → mesmo 200; vazio → 400; funciona com o modo desligado |
| `apps/api/__tests__/waitlistAdminRoutes.test.ts` | rota com guard mockado | summary devolve `enabled`, total e 7 dias; export devolve DTO sem `tokenHash`; guard negando → 403 |
| `apps/api/__tests__/waitlistEntryMapper.test.ts` | mapper | `Timestamp` → ISO; `locale` inválido cai no padrão; `tokenHash` não vaza |
| `apps/api/__tests__/waitlistLib.test.ts` | helper | `waitlistEntryId` igual para `A@x.com ` e `a@x.com`; hash do token determinístico; `isWaitlistEnabled` aceita só `"true"` (com trim e caixa) |
| `apps/web/__tests__/prelaunch.test.ts` | helper | `isPrelaunchMode` com `""`, `"false"`, `"true"`; `waitlistHref` |
| `apps/web/__tests__/waitlistFormSchema.test.ts` | schema | mensagens vêm do dicionário dos três idiomas |
| `apps/web/__tests__/waitlistFormSubmission.test.tsx` | componente jsdom no arquivo (como `contactFormSubmission.test.tsx`) | envia `consent: true` e `source`; duplo clique manda uma requisição; `generate_lead` sem e-mail nos params; erro mostra a mensagem do código |
| `apps/web/__tests__/prelaunchCta.test.tsx` | `renderToStaticMarkup` (como `pricingPage.test.tsx`) | modo ligado: hero sem link de `/sign-up` e com o formulário; modo desligado: igual a hoje |
| `apps/web/__tests__/leaveWaitlist.test.tsx` | componente jsdom | sem token não mostra botão; clique chama `leave` uma vez |
| `apps/app/__tests__/buildCsv.test.ts` | puro | aspas, vírgula, quebra de linha, prefixo em `=`, `+`, `-`, `@`; BOM |
| `apps/app/__tests__/useWaitlistExport.test.tsx` | hook | chama o SDK, monta CSV com cabeçalho traduzido, chama o download; erro vai para `errorAlert` |
| `packages/email/__tests__/templates.test.tsx` | template (estende o existente) | renderiza nos três idiomas com o link |
| `packages/internationalization` paridade | existente | as chaves novas passam no teste de paridade |
| `apps/api/__tests__/rateLimitDegraded.test.ts` ou novo `proxyWaitlistBudget.test.ts` | proxy | `POST /waitlist` e `POST /waitlist/leave` caem no `strict`; `GET /waitlist/summary` não |

### 8. O que o `/test` percorre

Pré-condição: emulador com `pnpm dev`; `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` na `apps/web` e na `apps/api`.
Sem Resend local, o e-mail não sai: o link de saída é montado à mão a partir de um token gerado no teste (ver 🔒 abaixo).

Fluxos:

1. Home com o modo ligado: hero mostra o formulário; header diz "Entrar na lista"; o CTA do fim leva a `#waitlist`;
   nenhum link visível para `/sign-up`.
2. Inscrever `qa-waitlist@example.com` com o consentimento marcado: mensagem de sucesso com foco.
3. Tentar sem marcar o consentimento: erro no campo, nenhuma requisição.
4. E-mail inválido e só espaços: erro no campo.
5. Inscrever o mesmo e-mail de novo: a mesma mensagem; no admin, o total não sobe.
6. `/pricing` com o modo ligado: formulário abaixo do cabeçalho; CTA dos planos leva ao formulário.
7. Admin (`/admin`): seção mostra total e últimos 7 dias; "Exportar CSV" baixa o arquivo com cabeçalho no idioma da
   tela e as linhas inscritas.
8. Página de saída com token válido: botão, "saiu"; recarregar e clicar de novo dá a mesma tela; o total no admin cai.
9. Página de saída sem token: mensagem de link inválido.
10. Modo desligado na web: landing igual a hoje (comparar com `main`).
11. Modo ligado na web e desligado na API: o envio mostra a mensagem de `WAITLIST_UNAVAILABLE` traduzida.
12. Modo desligado nos dois, com inscritos: a seção do admin continua visível e exporta.

Combinações: claro e escuro; 390 px e 1440 px; pt-br, en e es nos fluxos 1, 2, 7 e 8. Gate de 6 perguntas de
`docs/DESIGN.md` §5 no hero com formulário e na seção do admin. `/impeccable audit` no hero da home, no `/pricing`, na
página de saída e na seção do admin.

Não observável sem infra externa (vira 🔒): a entrega real do e-mail e o clique no link dentro da caixa de entrada; o
`generate_lead` chegando ao GA4; o rate limit de 20 por minuto (exige `ARCJET_KEY`).

Dados de QA a listar no relatório para limpeza: os documentos `waitlistEntry` criados com `qa-waitlist*@example.com`.

### 9. Critérios de aceite

O `/test` escreve o quadro no formato §9.1. Os casos que este plano exige: consentimento ausente e `false`; e-mail com
espaços e caixa diferente deduplica; reinscrição com mesma resposta; honeypot; token desconhecido, vazio e repetido;
modo ligado e desligado em cada app; admin, comum (403 na API) e não autenticado (401); duplo clique no envio, na saída e
na exportação; CSV com e-mail que começa com `+`; os três idiomas para `WAITLIST_UNAVAILABLE`; claro, escuro e mobile.

### Direção de UI

Skills consultadas pelo roteiro de `docs/DESIGN.md` §1 e §2, aplicadas ao que é novo. ThinkUI e Uizze não foram
consultados nesta rodada (sem chave nesta execução); o passo de evidência fica para o `/develop` com `anti-ui-slop`.

- Propósito: o hero é persuasão (landing), a seção do admin é operação. Na landing, mostradores 6/4/3 (variação,
  movimento, densidade); no painel, 3/3/6 (`docs/DESIGN.md:80-84`).
- O que vence a tela: no hero, o título (`h1`) continua vencendo; o formulário substitui os botões na mesma posição e
  peso, e o botão "Entrar na lista" é a única cor de acento. Na seção do admin, o número de inscritos.
- Forma do formulário no hero: e-mail e botão na mesma linha a partir de `sm`, empilhados no celular; o consentimento
  embaixo, em `text-sm` muted, com o link sublinhado. Sem cartão em volta no hero (o hero não tem cartão hoje); no
  `/pricing`, o formulário fica num cartão `bg-card shadow-card` como o do contato (`contact-form-client.tsx:200`).
- Movimento (`find-animation-opportunities`): nada novo anima. A entrada do hero já existe (`hero-enter`, `hero.tsx:24`)
  e cobre o formulário. A troca de formulário por mensagem de sucesso é instantânea, como no contato. Press e foco vêm
  do `Button` e do `Checkbox` existentes.
- Biblioteca (`pick-ui-library`): nenhuma nova. `Checkbox`, `Form`, `Button`, `MetricStrip`, `LoadErrorState` já
  existem.
- Toast (`ask-sonner`): só o `errorAlert` de `useAlert()`, como no contato; o sucesso é inline, sem toast.
- Telas e componentes novos (o `/develop` passa pela `hallmark`): `waitlist-form-client.tsx` (componente da landing),
  página `waitlist/leave` (tela da landing), `WaitlistSection.tsx` (componente do painel).

## Etapa 2. Blueprint técnico

### 10.1 Contrato (`packages/sdk/src/types/waitlist/waitlist.ts`)

```ts
export type WaitlistSource = "home" | "pricing";

export type JoinWaitlistRequest = {
    email: string;
    consent: true;
    source: WaitlistSource;
    /** Language of the confirmation and of the launch notice. Absent falls back to the fork's default. */
    locale?: string;
    /** Left empty by people; filled by bots that complete every field. */
    website?: string;
};

export type WaitlistJoined = { joined: true };

export type LeaveWaitlistRequest = { token: string };

export type WaitlistLeft = { left: true };

export type WaitlistSummaryDTO = {
    enabled: boolean;
    total: number;
    last7Days: number;
};

export type WaitlistEntryDTO = {
    email: string;
    locale: string;
    source: WaitlistSource;
    consentVersion: string;
    createdAt: string;
};
```

Action (`packages/sdk/src/actions/waitlist/action.ts`):

```ts
export default class WaitlistActions {
    constructor(private readonly client: Client) {}

    /** Public: answers without a session. */
    async join(body: JoinWaitlistRequest): Promise<WaitlistJoined>      // POST /waitlist
    /** Public: the token from the confirmation email is the credential. */
    async leave(body: LeaveWaitlistRequest): Promise<WaitlistLeft>      // POST /waitlist/leave
    async summary(): Promise<WaitlistSummaryDTO>                        // GET /waitlist/summary
    async export(): Promise<WaitlistEntryDTO[]>                         // GET /waitlist/export
}
```

### 10.2 Rotas

```
apps/api/app/(routes)/waitlist/route.ts            POST (público)
apps/api/app/(routes)/waitlist/leave/route.ts      POST (público)
apps/api/app/(routes)/waitlist/summary/route.ts    GET  requireAdminApi
apps/api/app/(routes)/waitlist/export/route.ts     GET  requireAdminApi
```

Esqueleto do `POST /waitlist`:

```ts
const waitlistUnavailable = () =>
    Response.json(
        { error: { code: "WAITLIST_UNAVAILABLE" } },
        { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
    );

const joined = () => Response.json({ data: { joined: true } });

export async function POST(req: Request) {
    if (!isWaitlistEnabled()) return waitlistUnavailable();

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) return parsedBody.response;

    const parsed = parseJoinWaitlist(parsedBody.value);
    if (!parsed.ok) return parsed.response;

    const { email, source, locale, website } = parsed.value;
    if (website) return joined();

    const normalizedEmail = normalizeWaitlistEmail(email);
    const resolvedLocale = resolveLocale(locale);
    const token = generateWaitlistToken();

    const outcome = await waitlistEntryRepository.join({
        id: waitlistEntryId(normalizedEmail),
        email: normalizedEmail,
        locale: resolvedLocale,
        source,
        consentVersion: WAITLIST_CONSENT_VERSION,
        tokenHash: hashWaitlistToken(token),
    });

    if (outcome === "joined") {
        after(() => deliverWaitlistConfirmation({ to: normalizedEmail, token, locale: resolvedLocale }));
    }

    return joined();
}
```

`deliverWaitlistConfirmation` monta `${NEXT_PUBLIC_WEB_URL}/${locale}/waitlist/leave?token=...`; sem a base, retorna
sem enviar (mesma forma de `invitationLink`, `organization-invitation.ts:51-56`). Erro do provedor é engolido dentro do
`after` e logado pelo `sendEmail`; a inscrição já foi gravada.

Payloads de exemplo:

```http
POST /waitlist
{ "email": "qa-waitlist@example.com", "consent": true, "source": "home", "locale": "pt-br" }

200 { "data": { "joined": true } }
```

```http
POST /waitlist/leave
{ "token": "<43 caracteres base64url>" }

200 { "data": { "left": true } }
```

```http
GET /waitlist/summary
200 { "data": { "enabled": true, "total": 42, "last7Days": 9 } }
```

```http
GET /waitlist/export
200 { "data": [ { "email": "qa-waitlist@example.com", "locale": "pt-br", "source": "home",
                  "consentVersion": "2026-12-16", "createdAt": "2026-12-16T23:19:00.000Z" } ] }
```

Tabela `error.code` → status: seção 4.7.

### 10.3 Persistência

Documento `waitlistEntry/{sha256(email)}`:

```json
{
  "email": "qa-waitlist@example.com",
  "locale": "pt-br",
  "source": "home",
  "consentVersion": "2026-12-16",
  "tokenHash": "<sha256 hex>",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>",
  "deletedAt": null
}
```

Repositório:

```ts
class WaitlistEntryRepository extends BaseRepository<WaitlistEntryDTO> {
    constructor() { super(db, "waitlistEntry", waitlistEntryMapper); }

    async join(input: JoinWaitlistInput): Promise<"joined" | "already-joined">
    //  const now = new Date();
    //  try { await this.db.collection(this.table).doc(input.id).create({ ...fields, createdAt: now, updatedAt: now, deletedAt: null }); return "joined"; }
    //  catch (error) { if (isAlreadyExistsError(error)) return "already-joined"; throw error; }

    async leaveByTokenHash(tokenHash: string): Promise<boolean>
    //  where("tokenHash", "==", tokenHash).limit(1).get() → purge(doc.id)

    async summary(now = new Date()): Promise<{ total: number; last7Days: number }>
    //  countQuery(collection) + countQuery(where("createdAt", ">=", now - WAITLIST_RECENT_DAYS))

    async listForExport(): Promise<WaitlistEntryDTO[]>
    //  orderBy("createdAt", "desc").get()
}
```

O `create` do `BaseRepository` usa `add()` com id aleatório (`base.repository.ts:180`) e não serve aqui; o repositório
escreve com `doc(id).create()`, como o repositório de convites escreve com `tx.set(ref, ...)`
(`organization-invitation.repository.ts:150-167`).

### 10.4 Front: árvore de arquivos

```
apps/web/
  env.ts                                              + NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED
  shared/lib/prelaunch.ts                             novo
  app/[locale]/paths.ts                               + waitlistLeave
  app/[locale]/components/waitlist/
    waitlist-form.tsx                                 novo (server)
    waitlist-form-client.tsx                          novo (client)
    validations/waitlist.ts                           novo
  app/[locale]/(home)/components/hero.tsx             troca condicional dos botões
  app/[locale]/(home)/components/cta.tsx              troca condicional do botão e da copy
  app/[locale]/components/header/index.tsx            troca condicional do "Criar conta"
  app/[locale]/pricing/page.tsx                       formulário + CTA dos planos
  app/[locale]/waitlist/leave/page.tsx                novo
  app/[locale]/waitlist/leave/leave-waitlist-client.tsx  novo
  .env.example                                        + variável

apps/app/
  shared/lib/queryKeys.ts                             + waitlist
  shared/lib/buildCsv.ts                              novo
  shared/lib/downloadTextFile.ts                      + MIME opcional
  app/[locale]/(authenticated)/(admin)/admin/(pages)/
    page.tsx                                          + prefetch
    (hooks)/useWaitlistSummary.tsx                    novo
    (hooks)/useWaitlistExport.tsx                     novo
    (components)/WaitlistSection.tsx                  novo
    (components)/AdminHomeClient.tsx                  + <WaitlistSection />

packages/email/
  templates/waitlist-confirmation.tsx                 novo (formato de welcome.tsx)
  templates/previews/waitlist-confirmation.en.tsx     novo
  templates/previews/waitlist-confirmation.es.tsx     novo
  preview-data.ts                                     + waitlistConfirmationPreviewData
```

Pseudo-diff do hero (o CTA do fim e o header seguem a mesma ideia):

```tsx
  const ctaCopy = dictionary.apps.web.pages.cta;
+ const prelaunch = isPrelaunchMode();
  ...
- <div className="flex flex-wrap items-center gap-3">
-     <Link …>{ctaCopy.secondaryCta}</Link>
-     <Link …>{ctaCopy.primaryCta}</Link>
- </div>
+ {prelaunch ? (
+     <WaitlistForm source="home" />
+ ) : (
+     <div className="flex flex-wrap items-center gap-3">…como hoje…</div>
+ )}
```

Pseudo-diff do `/pricing`:

```tsx
+ const prelaunch = isPrelaunchMode();
  ...
  </header>
+ {prelaunch ? <WaitlistForm source="pricing" /> : null}
  ...
- ctaHref={resolvePlanCtaHref({ … })}
+ ctaHref={prelaunch ? `#${WAITLIST_ANCHOR_ID}` : resolvePlanCtaHref({ … })}
```

Pseudo-diff do proxy:

```ts
      "/contact",
+     "/waitlist",
+     "/waitlist/leave",
  ...
  ["/auth/sign-in/provider", ["POST"]],
+ ["/waitlist", ["POST"]],
```

### 10.5 i18n

```
apps.web.pages.waitlist (novo arquivo translations/apps/web/pages/waitlist/index.ts, registrado em pages/index.ts)
  form.title                     "Entre na lista de espera"
  form.description               "Avisamos por e-mail quando abrir."
  form.email                     rótulo
  form.emailPlaceholder
  form.consent.before            "Quero receber o aviso de lançamento por e-mail. Li a"
  form.consent.after             "."
  form.cta                       "Entrar na lista"
  form.sending                   "Enviando…"
  sent.title / sent.description  mesma mensagem para inscrito novo e repetido
  unavailable.title / unavailable.description
  validation.emailInvalid / validation.consentRequired
  cta.title / cta.description    bloco do fim da home no pré-lançamento
  cta.button                     "Entrar na lista"
  leave.meta.title / leave.meta.description
  leave.title / leave.description / leave.button / leave.leaving
  leave.done.title / leave.done.description
  leave.invalid.title / leave.invalid.description

components.header.joinWaitlist   "Entrar na lista"

apps.app.pages.admin.home.waitlist
  title / description
  metrics.total.label / metrics.total.hint
  metrics.last7Days.label / metrics.last7Days.hint
  export.button / export.exporting
  export.columns.email / export.columns.locale / export.columns.source / export.columns.createdAt

packages.email.waitlistConfirmation
  subject / preview / title / body / cta / leaveNote

apiErrors.WAITLIST_UNAVAILABLE
  pt-br "A lista de espera não está aberta no momento."
  en    "The waitlist is not open right now."
  es    "La lista de espera no está abierta en este momento."
```

As frases acima são rascunho de tom; a copy final passa pela skill `copywriting` no `/develop`. O texto do
consentimento tem versão: mudou `form.consent.*` nos três idiomas, muda `WAITLIST_CONSENT_VERSION` em
`apps/api/(shared)/lib/waitlist.ts` no mesmo commit. A constante leva um comentário de uma linha dizendo isso (é
restrição externa, a prova de consentimento da LGPD).

O CSV leva também `source` e `consentVersion`? A spec pede e-mail, idioma e data. O plano exporta só esses três: a
exportação serve ao aviso de lançamento, e a prova do consentimento fica no documento.

### 10.6 Documentação

- `docs/FORKING.md` §8 "Produto": linha de `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` (api, web; opcional; vazia =
  landing como hoje). Seção nova em §10, "Ligar a lista de espera", no formato de "Ligar membros e convites"
  (`docs/FORKING.md:600-619`): ligar nas duas apps, configurar Resend e `NEXT_PUBLIC_WEB_URL` na API, trocar a versão
  do consentimento junto com o texto, exportar e apagar a lista no lançamento, e o Payment Link da Stripe no lugar do
  botão para quem quer pré-venda (trocar o `href` do CTA por um Payment Link criado no painel da Stripe, sem código de
  cobrança no core).
- `docs/ROPA.md`: entrada 14, "Lista de espera da landing (opcional)", no formato da entrada 5 (`ROPA.md:99-113`):
  titulares (visitantes), dados (e-mail, idioma, origem, versão do consentimento, data), compartilhamento (Resend para o
  e-mail de confirmação), medidas (hash do token, rate limit, honeypot, sem log de e-mail, negação padrão nas rules),
  retenção (até a pessoa sair ou até o lançamento ou a desistência; a regra é apagar a coleção nesse momento),
  hipótese legal (consentimento, art. 7º, I; prova pelo `consentVersion` e `createdAt`, art. 8º, § 2º; revogação pelo
  link, § 5º). A entrada atual 13 (`[FORK]`) vira 14 ou a nova entra antes dela; o `/develop` escolhe a numeração que
  não quebra links internos.
- `docs/PRE-PRODUCTION.md`: item novo "Lista de espera, só se o fork liga" com a variável nas duas apps, Resend +
  `NEXT_PUBLIC_WEB_URL` na API, `ARCJET_KEY` recomendada e apagar a coleção no lançamento.
- `apps/api/.env.example` e `apps/web/.env.example`: a variável, vazia, com comentário.

### 10.7 Ordem de implementação e commits

1. `feat(sdk): add waitlist resource`: tipos + action + registro no client.
2. `feat(api): add public waitlist join and leave routes`: lib, schema, mapper, repositório, duas rotas, proxy, env, testes.
3. `feat(api): add admin waitlist summary and export`: duas rotas + testes.
4. `feat(email): add waitlist confirmation template`: template, previews, preview data, teste.
5. `feat(web): add waitlist form and prelaunch call to action`: env, helper, formulário, hero, CTA, header, pricing, testes.
6. `feat(web): add waitlist leave page`: página + teste.
7. `feat(app): add waitlist section and CSV export to admin home`: queryKeys, hooks, seção, `buildCsv`, download, testes.
8. `feat(internationalization): add waitlist copy and error code`: todas as chaves + `apiErrors`.
9. `docs: document prelaunch waitlist`: FORKING, ROPA, PRE-PRODUCTION, `.env.example` (os `.env.example` podem ir nos
   commits das apps).
10. `docs(features): prelaunch-waitlist`.

A tipagem do dicionário obriga as chaves a existirem antes do código da web e do app compilar; o `/develop` escreve o
i18n junto e o `/review` separa os commits.

### 10.8 Env nova

| Var | Apps | Valor | Vazia |
|-----|------|-------|-------|
| `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` | api, web | `"true"` liga | landing como hoje; `POST /waitlist` responde `503 WAITLIST_UNAVAILABLE` |

A app (`apps/app`) não precisa da variável: a seção do admin decide pelo `enabled` que a API devolve.

### 10.9 Pré-requisitos manuais de infra (não bloqueiam a entrega)

- Definir `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` na Vercel da api e da web e refazer o deploy das duas.
- Resend configurada e `NEXT_PUBLIC_WEB_URL` apontando para o domínio real da landing na api (sem isso, a inscrição
  grava mas o e-mail com o link de saída não sai).
- `ARCJET_KEY` recomendada (item 8 do `PRE-PRODUCTION.md`).
- Nenhum índice composto e nenhuma regra nova do Firestore.
- No lançamento: exportar o CSV e apagar a coleção `waitlistEntry` (console do Firebase ou
  `firebase firestore:delete waitlistEntry --recursive`).

## Perguntas em aberto

Decididas sem perguntar nesta rodada do `/cycle`. Cada uma traz as opções, a adotada e o porquê.

1. **Nome e local da variável de ambiente.** Opções: `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` lida por helper em cada
   app (api e web); `NEXT_PUBLIC_PRELAUNCH_MODE` com helper em `packages/next-config`, ao lado do `product-mode.ts`.
   Adotada: a primeira. É o padrão de `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` (`apps/api/env.ts:62`,
   `apps/app/shared/lib/organizationMembersEnabled.ts`), não mexe em pacote e fica em `apps/web/env.ts`, que é o que a
   spec lista em `contends_on`.
2. **O que a reinscrição faz.** Opções: nada (mesma resposta, sem e-mail); reenviar o e-mail com o link de saída, com
   intervalo mínimo. Adotada: nada. Reenviar abre um vetor de spam contra a caixa de terceiros e gasta cota; quem perdeu
   o link sai pelo canal de privacidade. Alternativa descartada: reenvio com intervalo de 60 s, como os convites
   (`organization-invitation.ts:16`).
3. **Inscrever sem Resend configurada.** Opções: gravar e pular o e-mail; recusar com `503` até haver e-mail. Adotada:
   gravar. O QA local roda sem Resend, e a confirmação não condiciona a inscrição (decisão da triagem). Custo: em
   produção sem Resend, o inscrito não recebe o link de saída e depende do canal de privacidade. O `PRE-PRODUCTION.md`
   marca a Resend como necessária para quem liga a lista.
4. **Saída: `GET` no link ou `POST` por botão.** Adotada: página com botão que faz `POST`. Scanners de e-mail abrem
   links e apagariam inscrições sozinhos. Custo: um clique a mais.
5. **Resposta da saída com token desconhecido.** Opções: `200` idempotente; `404 WAITLIST_TOKEN_INVALID`. Adotada:
   `200`. Mesma tela no segundo clique e um código a menos. Custo: um link digitado errado também mostra "você saiu".
6. **Apagar ou marcar como apagado.** Adotada: apagar de vez (`purge`). A spec diz "o registro é apagado" e guardar o
   e-mail de quem saiu contraria o pedido. Efeito colateral bom: dispensa índice composto.
7. **Versão do consentimento: quem carimba.** Opções: o servidor carimba a constante dele; o cliente manda a versão que
   viu. Adotada: servidor. Web e API saem do mesmo commit, e aceitar a versão do cliente seria confiar no body.
8. **Honeypot.** A spec cita como mitigação nos riscos, não no corte. Adotada: incluir (um campo e uma linha na rota).
   Captcha fica fora, por arrastar serviço externo.
9. **Checkbox de consentimento.** Opções: compor com `FormField` + `Checkbox` no formulário; criar `HookFormCheckbox` no
   design system. Adotada: compor. É o primeiro uso; o componente compartilhado espera o segundo caso.
10. **Header no pré-lançamento.** A spec cita home e `/pricing`. Adotada: trocar também o "Criar conta" do header por
    "Entrar na lista", porque o sinal de pronto da spec é "o cadastro some do chamado" e o header é o chamado mais
    visível. "Entrar" fica para o admin. A página `/sign-up` continua acessível por URL.
11. **Seção do admin com o modo desligado.** Adotada: aparece se a API diz `enabled` ou se há inscritos; some se os dois
    forem falsos. O fork que nunca ligou não vê seção vazia, e o que desligou no lançamento ainda exporta.
12. **Colunas do CSV.** Adotada: e-mail, idioma, origem e data. A spec pede e-mail, idioma e data; a origem custa uma
    coluna e ajuda a ver qual página converteu. `consentVersion` fica fora do CSV e dentro do documento.
13. **Parâmetro no `generate_lead`.** Adotada: `{ form: "waitlist" }`, para separar do contato no GA4. Não é dado
    pessoal (`packages/analytics/events.ts:6`). Alternativa descartada: evento sem parâmetro, indistinguível do contato.
14. **Template de e-mail.** Opções: template novo; reusar `actionLinkEmail` com um slug novo. Adotada: template novo. O
    `actionLink` fecha com "Se você não pediu isso, ignore este e-mail, nada será alterado", que é falso aqui: quem
    ignora continua na lista.
15. **Fora do MVP, para outra rodada se um fork pedir:** botão de apagar a lista inteira no admin (hoje a regra fica na
    ROPA e o procedimento no `FORKING.md`); evento de auditoria na exportação (exige `AuditAction` novo, rótulos e
    nível); exportação paginada para listas acima de dezenas de milhares; menção à lista de espera no texto da política
    de privacidade (`translations/apps/web/pages/legal`), que é texto `[FORK]` de cada produto.

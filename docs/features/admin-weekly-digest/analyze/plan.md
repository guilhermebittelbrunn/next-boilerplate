# Resumo semanal do produto por e-mail: análise e blueprint

Spec: `specs/features/admin-weekly-digest.md` (o corte de MVP dela vale inteiro). Branch: `feat/admin-weekly-digest`.

Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/` e `routes/` é `apps/api/app/(routes)/`. As linhas foram
conferidas no código depois do merge de `origin/main` (`e6d22c2e`).

# Etapa 1: análise

## 1. Contexto e escopo

Toda segunda-feira, cada endereço de `WEEKLY_DIGEST_RECIPIENTS` recebe um e-mail com os números da semana que acabou de
fechar, cada um ao lado do número da semana anterior. O leitor é o dono do produto, que muitas vezes tem vários forks e
não abre o admin de cada um.

**Entra:** os nove itens do corte da spec.

**Fica fora:** o que a spec lista em "Fora do corte". Este plano acrescenta à lista: porcentagem de variação, registro da
falha em `/admin/jobs` e tela para reenviar.

| Área | Impacto |
|---|---|
| `packages/internationalization` | ramo `weeklyDigest` nos textos de e-mail e um `apiErrors` novo, nos 3 idiomas |
| `packages/email` | template `weekly-digest`, dois previews, dependência de `@repo/shared` |
| `apps/api` | rota `GET /cron/weekly-digest`, coleção `weeklyDigest`, contagem da lista de espera por intervalo, env e cron |
| `packages/sdk`, `apps/app`, `apps/web` | nenhum |
| Rules e índices do Firestore | nenhum novo |
| Env | `WEEKLY_DIGEST_RECIPIENTS`; a `apps/api` também passa a documentar `NEXT_PUBLIC_DEFAULT_LOCALE` |

Vale em `subscription` e `simple`; no `simple` a seção de cobrança não aparece. Não há sessão, painel, impersonação nem
CRUD, então as seções 3 e 5 do guia são N/A.

## 2. O que já existe e será reaproveitado

| Peça | Onde | Uso aqui |
|---|---|---|
| Rota de cron com segredo, `maxDuration` e contadores | `routes/cron/reengagement/route.ts:22` | molde da rota nova |
| `isCronAuthorized`, em tempo constante | `(shared)/lib/lifecycle-emails.ts:105` | conferir o segredo |
| Reserva em transação e devolução quando o envio falha | `(shared)/repositories/user.repository.ts:299`, `:324` | molde da marca por semana |
| Contagem de cadastros, assinaturas e compras num intervalo | `(shared)/lib/billing-summary.ts:44` | as duas semanas, com a cobrança ligada |
| Cadastros num intervalo | `(shared)/repositories/user.repository.ts:384` | as duas semanas, com a cobrança desligada |
| Faturas pagas num intervalo, já sem imposto | `(shared)/repositories/paid-invoice.repository.ts:69`, `:27` | receita |
| Soma por moeda, sem converter | `(shared)/lib/billing-summary.ts:67` | receita |
| `isBillingEnabled()` | `(shared)/lib/billing.ts:28` | mostrar ou não a cobrança |
| `isWaitlistEnabled()` | `(shared)/lib/waitlist.ts:16` | mostrar ou não a lista de espera |
| `sendEmail`, que devolve resultado e aceita `idempotencyKey` | `packages/email/index.ts:89` | envio |
| `formatPlanPrice`, com o expoente da própria moeda | `packages/shared/utils/helpers/formatPlanPrice.ts:38` | valores em dinheiro |
| `resolveLocale(undefined)` | `packages/internationalization/utils.ts` | idioma padrão do produto |
| `EmailLayout` com `footerNote` próprio e `ActionButton` | `packages/email/components/` | corpo do e-mail |

## 3. Divergências entre a spec e o código atual

1. A spec não menciona a fila de tarefas em segundo plano, que não estava na branch em que foi escrita: ela entrou com o
   commit `8470a27f` (#106), em `routes/cron/jobs` e na coleção `job`. A seção 4 explica por que o resumo não usa a fila.
2. A spec cita um cron em `apps/api/vercel.json`. São dois: `/cron/reengagement` às 12h e `/cron/jobs` às 13h UTC.
3. A linha da contagem de cadastros mudou de `398` para `384` em `user.repository.ts`.
4. O idioma padrão vem de `NEXT_PUBLIC_DEFAULT_LOCALE`, mas a documentação lista a variável só para `app` e `web`
   (`docs/FORKING.md:685`) e ela não está em `apps/api/.env.example`. Um fork em inglês que siga a documentação receberia o
   resumo em português. O plano documenta a variável na API.
5. `docs/SECURITY.md:22` fala em 86 arquivos de rota, 61 com guard e 25 sem. Medido hoje, com os comandos do próprio
   documento: 95, 69 e 26. A tabela também não tem `/cron/jobs`.

## 4. Marca de envio por semana

**Escolha:** coleção própria `weeklyDigest`, com um documento por destinatário e a última semana enviada dentro dele.

| Requisito | Fila `job` como está | Registro próprio |
|---|---|---|
| Rodar duas vezes não repete | Não atende. Com `dedupeKey`, a tarefa concluída recomeça (`(shared)/repositories/job.repository.ts:73`), e a segunda chamada mandaria outro e-mail | `sentWeek` igual à semana: pula |
| Falha não marca como enviada | Atende | A reserva é devolvida, e `sentWeek` só muda depois do aceite do provedor |
| Falha parcial | Atende, com uma tarefa por destinatário | Atende: cada destinatário tem o seu documento |
| Execuções concorrentes | Atende, pela reserva em transação | Atende, com a mesma técnica |
| Processo morto no meio do envio | Atende: a reserva vence em 15 minutos | Atende: a reserva vence em 5 minutos e a execução seguinte repete |
| Chamada da segunda que a Vercel não entrega | Não atende: ninguém enfileira | Atende: a execução do dia seguinte calcula a mesma semana |
| Raio da mudança | `JobType` no SDK, rótulo em `/admin/jobs` nos 3 idiomas e uma regra nova em `enqueue` | Só `apps/api` |

A nova tentativa da fila cobriria parte do problema no plano Hobby. Uma falha às 11h de segunda venceria em 5 minutos e
seria repetida pelo `/cron/jobs` das 13h no mesmo dia, e depois uma vez por dia. Isso exige que a primeira chamada tenha
acontecido e que `enqueue` ganhe a noção de "nunca recomeçar". O registro próprio também é o que a tabela de impacto da
spec prevê ("registro da semana já enviada", SDK e app sem mudança).

Um documento por destinatário, sobrescrito a cada semana, não cresce com o tempo e dispensa rotina de limpeza. O id é o
SHA-256 do endereço normalizado, então o banco não guarda o e-mail legível.

**Caso que pode duplicar:** o provedor aceita o e-mail e o processo morre, ou o Firestore falha, antes de gravar
`sentWeek`. A execução seguinte envia de novo. A `idempotencyKey` cobre a repetição próxima com o mesmo conteúdo; a janela
de 24 horas registrada em `docs/FORKING.md:872` não cobre com segurança a execução do dia seguinte. Entre repetir e perder o e-mail, o
plano repete, como o boas-vindas já faz (`(shared)/lib/welcome-email.ts:30`).

## 5. Agendamento

**Escolha:** entrada própria e diária, `{ "path": "/cron/weekly-digest", "schedule": "0 11 * * *" }`.

- A Vercel não repete uma chamada que falhou e avisa que a entrega pode falhar ou acontecer em dobro. A recomendação dela é
  que cada execução processe o que ficou pendente
  ([gestão de cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs), página de 2026-12-11). Com `0 11 * * 1`, uma
  segunda perdida só teria outra chance sete dias depois, já com outra semana.
- O Hobby aceita 100 crons por projeto, cada um até uma vez por dia, dentro da hora marcada em UTC
  ([limites](https://vercel.com/docs/cron-jobs/usage-and-pricing), página de 2026-11-05). A terceira entrada cabe.
- `0 11 * * 1-3` limitaria as repetições a terça e quarta, mas as páginas de cron da Vercel não documentam intervalo no
  dia da semana. Uma expressão recusada derruba o deploy de todo fork, então fica fora.
- Às 11h (8h em Brasília) o resumo sai antes do lembrete a inativos das 12h, que pode gastar 50 dos 100 envios diários da
  Resend gratuita (`(shared)/lib/lifecycle-emails.ts:26`).
- Aproveitar `/cron/jobs` ou `/cron/reengagement` misturaria orçamento de tempo e respostas: o segundo recusa com 503
  quando o reengajamento está desligado.

Na segunda, a primeira execução envia. De terça a domingo, a rota lê até 5 documentos, vê que a semana saiu e termina sem
contar nada. Se segunda falhou, terça envia a mesma semana.

Quem preenche a variável no meio da semana recebe a última semana fechada na execução seguinte e entra no ritmo de segunda
depois. O mesmo vale para um destinatário acrescentado. Isso confirma a configuração sem esperar dias.

## 6. Respostas da rota

A ordem das checagens é a da tabela. `CRON_SECRET` definido sempre é conferido primeiro, então quem não tem o segredo não
descobre se o recurso está ligado.

| # | Situação | Status | Corpo | Na Vercel |
|---|---|---|---|---|
| 1 | Segredo definido, cabeçalho ausente ou errado | 401 | `{ "error": { "code": "CRON_UNAUTHORIZED" } }` | falha |
| 2 | Sem destinatários (ausente, `""`, só espaços ou vírgulas), com ou sem `CRON_SECRET` | 200 | `{ "data": { "enabled": false } }` | sucesso |
| 3 | Com destinatários, sem `CRON_SECRET` | 503 | `{ "error": { "code": "CRON_NOT_CONFIGURED" } }` | falha |
| 4 | Com destinatários, nenhum endereço válido ou sem `NEXT_PUBLIC_APP_URL` | 503 | `{ "error": { "code": "WEEKLY_DIGEST_UNAVAILABLE" } }` | falha |
| 5 | Com destinatários, sem `RESEND_TOKEN` ou `RESEND_FROM` | 503 | `{ "error": { "code": "EMAIL_NOT_CONFIGURED" } }` | falha |
| 6 | Execução normal | 200 | `{ "data": { "enabled": true, "week": "2026-12-14", "sent": 2, "failed": 0, "skipped": 0 } }` | sucesso |

O caso 2 sem segredo responde a qualquer pessoa, mas só informa que o recurso está desligado e não lê o banco nem envia
nada. O fork que não usa o resumo deixa de acumular falhas. Quem preencheu os destinatários e esqueceu o resto continua
vendo a falha no painel da Vercel, porque ali a ausência do e-mail é problema de configuração.

Falha do provedor conta em `failed` com status 200, como no reengajamento. Erro inesperado nas contagens vira 500 pelo
Next, antes de qualquer reserva, e a execução do dia seguinte refaz.

## 7. Semana fechada

`closedUtcWeek(now)` é pura: acha a segunda 00:00 UTC mais recente e devolve os dois intervalos `[início, fim)` anteriores.
UTC não tem horário de verão, então somar 7 dias em milissegundos é exato.

| `now` (UTC) | Semana | Anterior |
|---|---|---|
| 2026-12-21 11:30 (segunda) | 14/12 a 21/12 | 07/12 a 14/12 |
| 2026-12-21 00:00:00.000 | 14/12 a 21/12 | 07/12 a 14/12 |
| 2026-12-20 23:59:59.999 (domingo) | 07/12 a 14/12 | 30/11 a 07/12 |
| 2026-12-23 11:00 (quarta, atrasada) | 14/12 a 21/12 | 07/12 a 14/12 |
| 2027-01-04 11:00 | 28/12/2026 a 04/01/2027 | 21/12 a 28/12 |
| 2028-03-06 11:00 | 28/02 a 06/03, com o dia 29 | 21/02 a 28/02 |

A chave da semana é a data do início (`2026-12-14`). O número da semana ISO traria a dúvida do ano na virada.

## 8. Números e seções

**Cobrança.** Aparece quando `isBillingEnabled()` é verdadeiro: modo `subscription`, as duas chaves da Stripe e
`NEXT_PUBLIC_APP_URL`. É a regra de `routes/payments/summary/route.ts:13`. Desligada, a API nem consulta assinatura,
compra ou fatura.

**Lista de espera.** Aparece quando `isWaitlistEnabled()` é verdadeiro. O painel do admin também a mostra depois de fechada,
enquanto houver inscritos (`WaitlistSection.tsx`), por causa da exportação. No e-mail vale o corte: seção desligada não
aparece.

**Contagem por intervalo.** `waitlistEntryRepository.countCreatedBetween(start, end)` filtra só `createdAt`, com início
incluído e fim excluído. O índice automático de campo único atende, e `firestore.indexes.json` não tem exceção em
`fieldOverrides`. Nenhum índice novo.

**Receita.**

| Caso | O que o e-mail mostra |
|---|---|
| Nenhuma fatura nas duas semanas | `0` e `0`, sem símbolo, porque nenhuma moeda foi usada |
| Uma moeda nas duas | `R$ 5.800,00` e `R$ 4.100,00` |
| Moeda só em uma das semanas | a linha aparece, com zero formatado naquela moeda na outra |
| Várias moedas | uma linha por moeda, sem total: maior valor atual primeiro, depois o anterior, depois o código |
| Moeda sem casas decimais | `1250` em `jpy` vira `¥1,250` em inglês |
| Moeda que o `Intl` recusa | valor cru e código em maiúsculas, como em `BillingRevenueCard.tsx` |

Três limites vão para a documentação, não para o e-mail: a contagem da lista de espera pode cair de uma semana para outra
quando alguém sai; perfis excluídos continuam em cadastros; e uma fatura que o webhook entrega depois do envio só aparece
na coluna "semana anterior" do e-mail seguinte.

## 9. Destinatários

`WEEKLY_DIGEST_RECIPIENTS`, endereços separados por vírgula, como `CORS_ORIGIN`.

- Cada item passa por `trim` e minúsculas; repetidos contam uma vez.
- Endereço inválido sai da lista e os outros continuam. O formato `Nome <endereço>` conta como inválido.
- O limite é 5. O excedente é ignorado na ordem em que foi escrito.
- Quando algo é descartado, a rota registra `weekly-digest-recipients-dropped` com as quantidades, nunca o endereço.
- Vazia, só espaços ou só vírgulas é ausência (caso 2). Preenchida sem nenhum endereço válido é erro de configuração
  (caso 4).
- Cada destinatário recebe a própria mensagem: ninguém vê o endereço dos outros, e a falha de um não atinge o resto.

A validação fica na rota e não em `env.ts`: um erro de digitação numa variável opcional não pode impedir a API de subir.

## 10. Segurança e privacidade

- A resposta e o log trazem contadores e a semana, sem endereço, assunto ou valor.
- O e-mail só leva agregados. O tipo `WeeklyDigestData` não tem campo de nome, e-mail ou id de cliente.
- O link vai para `/{idioma}/admin`, que exige login de admin. Não há token na URL.
- A coleção nova fica fechada ao cliente pela negação padrão de `firestore.rules:32`.
- `GET` não entra no orçamento padrão de `apps/api/proxy.ts`, igual aos outros dois crons. Sem segredo e com destinatários,
  a rota recusa antes de ler o banco.

## 11. Design do e-mail

Superfície de leitura: a pessoa abre no celular, compara os números e fecha. O elemento principal é o número da semana. O
template usa o layout, a paleta em hex e o botão dos outros oito e-mails (`packages/email/brand.ts`), sem componente
interativo, movimento ou biblioteca nova; por isso as skills de tela e de animação não se aplicam.

A tabela tem duas colunas, "Na semana" e "Semana anterior", e o rótulo de cada métrica ocupa a linha de cima. Em 320 px
sobram cerca de 224 px de conteúdo. Uma terceira coluna para o rótulo apertaria valores como `R$ 1.234.567,89`.

O pacote não tem variante escura: as cores são literais e o `Head` não declara `color-scheme`. O que muda no escuro é a
inversão que alguns clientes aplicam sozinhos, e é isso que o `/test` simula.

# Etapa 2: blueprint técnico

## 12. Arquivos

```
packages/internationalization/translations/packages/email/index.ts      weeklyDigest (3 idiomas)
packages/internationalization/translations/packages/shared/utils.ts     WEEKLY_DIGEST_UNAVAILABLE (3 idiomas)
packages/email/package.json, pnpm-lock.yaml                             "@repo/shared": "workspace:*"
packages/email/vitest.config.mts                                        alias "@repo", como em packages/auth
packages/email/preview-data.ts                                          weeklyDigestPreviewData
packages/email/templates/weekly-digest.tsx                              novo
packages/email/templates/previews/weekly-digest.{en,es}.tsx             novos
packages/email/__tests__/{templates,previews,emailCopy}.test            entradas novas
packages/email/__tests__/weeklyDigest.test.tsx                          novo
apps/api/env.ts, apps/api/.env.example, apps/api/vercel.json
apps/api/(shared)/lib/billing-summary.ts                                exporta countFunnelPeriod
apps/api/(shared)/lib/weekly-digest.ts                                  novo: semana, destinatários, receita
apps/api/(shared)/lib/weekly-digest-delivery.ts                         novo: contagens e envio
apps/api/(shared)/repositories/waitlist-entry.repository.ts             countCreatedBetween
apps/api/(shared)/repositories/weekly-digest.repository.ts              novo
apps/api/app/(routes)/cron/weekly-digest/route.ts                       novo
apps/api/__tests__/                                                     ver seção 18
```

`@repo/shared` depende só de `@repo/internationalization`, então a dependência nova em `@repo/email` não cria ciclo. O
import é `@repo/shared/utils/helpers/formatPlanPrice`, e não o barril, que traria axios. O `exports` do pacote não lista
esse caminho; o alias do Vitest resolve isso, como já faz `packages/auth/vitest.config.mts`. Um bundle de teste com esbuild
a partir de `packages/email` resolveu o import e formatou as três línguas. Rode `pnpm install` para atualizar o lockfile,
porque o CI usa `--frozen-lockfile`.

## 13. Lógica pura: `(shared)/lib/weekly-digest.ts`

```ts
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
const DAYS_SINCE_MONDAY_OFFSET = 6;
const EMAIL_MAX = 254;
export const WEEKLY_DIGEST_MAX_RECIPIENTS = 5;

export type DateRange = { start: Date; end: Date };
export type DigestWeek = { key: string; current: DateRange; previous: DateRange };

/** Weeks run from Monday 00:00 to Monday 00:00, in UTC. */
export function closedUtcWeek(now: Date): DigestWeek {
    const sinceMonday = (now.getUTCDay() + DAYS_SINCE_MONDAY_OFFSET) % 7;
    const end = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - sinceMonday
    );
    const start = new Date(end - WEEK_MS);
    return {
        key: start.toISOString().slice(0, 10),
        current: { start, end: new Date(end) },
        previous: { start: new Date(end - 2 * WEEK_MS), end: start },
    };
}

export type DigestRecipients = {
    configured: boolean;
    recipients: string[];
    invalid: number;
    overLimit: number;
};

export function parseDigestRecipients(raw: string | undefined): DigestRecipients;

/** `unitAmount` stays in the smallest unit of each currency. */
export function compareRevenue(
    current: BillingRevenueByCurrencyDTO[],
    previous: BillingRevenueByCurrencyDTO[]
): WeeklyDigestRevenue[];
```

`parseDigestRecipients` separa por vírgula, normaliza, descarta vazios, marca `configured` se sobrou algum item, remove
repetidos, valida com `z.string().max(EMAIL_MAX).email()` e corta no limite. O Biome cobra constante nomeada para número
solto; siga o que `pnpm check` pedir.

## 14. Persistência: `weeklyDigest/{sha256(endereço)}`

```jsonc
{
  "sentWeek": "2026-12-14",   // última semana aceita pelo provedor
  "sentAt": "<Timestamp>",
  "claimedUntil": null,       // Timestamp enquanto uma execução está enviando
  "updatedAt": "<Timestamp>"
}
```

O registro nunca sai da API, então não tem DTO nem mapper, como `emailUnsubscribeToken` e `paidInvoice`.

```ts
// Longer than the function may run, so only a dead run ever loses its claim.
const CLAIM_MS = 5 * 60_000;

class WeeklyDigestRepository extends BaseRepository<WeeklyDigestRecord> {
    constructor() { super(db, "weeklyDigest"); }

    /** Keeps the order it received. */
    async filterUnsent(recipients: string[], week: string): Promise<string[]>;

    /** `false` when the week already went out or another run is sending it. */
    claim(recipient: string, week: string, now: Date): Promise<boolean> {
        const ref = this.ref(recipient);
        return this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            const claimedUntil = snapshot.get("claimedUntil")?.toDate() ?? null;
            if (
                snapshot.get("sentWeek") === week ||
                (claimedUntil && claimedUntil > now)
            ) {
                return false;
            }
            tx.set(
                ref,
                { claimedUntil: new Date(now.getTime() + CLAIM_MS), updatedAt: now },
                { merge: true }
            );
            return true;
        });
    }

    markSent(recipient: string, week: string, now: Date): Promise<void>;
    release(recipient: string): Promise<void>;
}
```

`filterUnsent` usa `this.db.getAll(...)`, como `plan-label.repository.ts:52`. `markSent` grava `sentWeek`, `sentAt` e
`claimedUntil: null`; `release` grava só `claimedUntil: null`.

## 15. Envio: `(shared)/lib/weekly-digest-delivery.ts`

Em `billing-summary.ts`, renomeie `countFunnelMonth` para `countFunnelPeriod` e exporte. A função já aceita qualquer
intervalo e só é usada naquele arquivo.

```ts
export async function runWeeklyDigest(now: Date, recipients: string[]) {
    const week = closedUtcWeek(now);
    const pending = await weeklyDigestRepository.filterUnsent(recipients, week.key);
    const summary = {
        week: week.key,
        sent: 0,
        failed: 0,
        skipped: recipients.length - pending.length,
    };
    if (pending.length === 0) {
        return summary;
    }

    const locale = resolveLocale(undefined);
    const data = await buildWeeklyDigest(week, locale);
    for (const recipient of pending) {
        summary[await deliver(recipient, { week: week.key, locale, data })] += 1;
    }
    return summary;
}
```

- `buildWeeklyDigest` roda antes de qualquer reserva. Lê as duas semanas em paralelo, só das seções ligadas, e monta
  `adminUrl` com `${env.NEXT_PUBLIC_APP_URL}/${locale}/admin`, o mesmo caminho de `(shared)/lib/security-alerts.ts:47`.
- `deliver` reserva, envia e grava o resultado. Reserva recusada conta como `skipped`; erro ao reservar ou envio recusado,
  como `failed`, sem parar os outros. Depois de envio recusado chama `release`; depois de aceito, `markSent`. Falha dessas
  duas gravações vira `logEvent("email", "weekly-digest-release-failed" | "weekly-digest-mark-failed")`.
- `idempotencyKey`: `weekly-digest/<semana>/<sha256 do endereço>/<sha256 de [locale, data]>`. O conteúdo entra pelo motivo
  de `welcome-email.ts:23`: o provedor recusa a chave repetida com outro corpo.

## 16. Rota: `routes/cron/weekly-digest/route.ts`

```ts
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET because that is how Vercel Cron calls a route. A fork that never filled the
 * recipients answers 200 even without the secret, so its scheduler records no failure.
 */
export async function GET(req: Request) {
    const secret = env.CRON_SECRET;
    if (secret && !isCronAuthorized(req.headers.get("authorization"), secret)) {
        return refuse("CRON_UNAUTHORIZED", HTTP_STATUS.UNAUTHORIZED);
    }
    const { configured, recipients, invalid, overLimit } =
        parseDigestRecipients(env.WEEKLY_DIGEST_RECIPIENTS);
    if (!configured) {
        return Response.json({ data: { enabled: false } });
    }
    if (!secret) {
        return refuse("CRON_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
    if (invalid + overLimit > 0) {
        logEvent("email", "weekly-digest-recipients-dropped", { invalid, overLimit });
    }
    if (recipients.length === 0 || !env.NEXT_PUBLIC_APP_URL) {
        return refuse("WEEKLY_DIGEST_UNAVAILABLE", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
    if (!isEmailEnabled()) {
        return refuse("EMAIL_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }

    const summary = await runWeeklyDigest(new Date(), recipients);
    logEvent("email", "weekly-digest-run", summary);
    return Response.json({ data: { enabled: true, ...summary } });
}
```

`env.ts` ganha `WEEKLY_DIGEST_RECIPIENTS: z.string().optional()` e, em `runtimeEnv`,
`process.env.WEEKLY_DIGEST_RECIPIENTS || undefined`.

## 17. Template e textos

```ts
export type WeeklyDigestMetric = { readonly current: number; readonly previous: number };
export type WeeklyDigestRevenue = WeeklyDigestMetric & { readonly currency: string };

export type WeeklyDigestData = {
    /** ISO instants; `weekEnd` is the Monday the week closed on, not part of it. */
    readonly weekStart: string;
    readonly weekEnd: string;
    readonly adminUrl: string;
    readonly signUps: WeeklyDigestMetric;
    /** `null` hides the section. */
    readonly billing: {
        readonly newSubscriptions: WeeklyDigestMetric;
        readonly oneTimePurchases: WeeklyDigestMetric;
        readonly revenue: readonly WeeklyDigestRevenue[];
    } | null;
    readonly waitlistEntries: WeeklyDigestMetric | null;
};
```

- Tabela HTML de dados: `<th scope="col">` nas duas colunas e `<th scope="row" colSpan={2}>` em cada rótulo. Com várias
  moedas, um rótulo e uma linha de valores por moeda.
- Contagem com `Intl.NumberFormat(locale)`. Dinheiro com
  `` formatPlanPrice(valor, moeda, locale) ?? `${valor} ${moeda.toUpperCase()}`.trim() ``.
- Período com `Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).formatRange(início, fim menos 1 ms)`:
  "14 – 20 de dezembro de 2026", "December 14 – 20, 2026", "14–20 de diciembre de 2026". A saída usa espaços especiais em
  volta do traço; nos testes, compare com o mesmo formatador ou normalize os espaços.
- `utcNote` sempre aparece; `revenueNote`, só com a cobrança.
- O assunto não leva a data, porque `EmailTemplate.subject` não recebe o idioma (`packages/email/template.ts`). O período
  fica no preview e no corpo.
- `weeklyDigestPreviewData` traz as três seções e duas moedas, `brl` e `jpy`.

| Chave | pt-br | en | es |
|---|---|---|---|
| `subject` | {brand}: resumo da semana | {brand}: weekly summary | {brand}: resumen de la semana |
| `preview` | {brand} de {period} | {brand}, {period} | {brand}, {period} |
| `title` | Resumo da semana | Weekly summary | Resumen de la semana |
| `columns.current` | Na semana | This week | En la semana |
| `columns.previous` | Semana anterior | Week before | Semana anterior |
| `metrics.signUps` | Cadastros | Sign-ups | Registros |
| `metrics.newSubscriptions` | Novas assinaturas | New subscriptions | Nuevas suscripciones |
| `metrics.oneTimePurchases` | Compras avulsas | One-off purchases | Compras únicas |
| `metrics.revenue` | Receita de assinaturas | Subscription revenue | Ingresos por suscripciones |
| `metrics.waitlistEntries` | Entradas na lista de espera | Waitlist sign-ups | Altas en la lista de espera |
| `cta` | Abrir o painel do admin | Open the admin panel | Abrir el panel de administración |
| `utcNote` | A semana fecha em UTC, de segunda 00:00 a segunda 00:00. | Weeks close in UTC, from Monday 00:00 to Monday 00:00. | La semana cierra en UTC, de lunes 00:00 a lunes 00:00. |
| `revenueNote` | A receita soma as faturas de assinatura pagas, sem impostos, e não inclui compras avulsas. | Revenue adds up paid subscription invoices, excluding tax, and leaves out one-off purchases. | Los ingresos suman las facturas de suscripción pagadas, sin impuestos, y no incluyen compras únicas. |
| `footerNote` | Você recebeu este e-mail porque este endereço está na lista do resumo semanal de {brand}. Para deixar de receber, fale com quem administra o produto. | You received this email because this address is on the {brand} weekly summary list. To stop receiving it, contact whoever runs the product. | Recibiste este correo porque esta dirección está en la lista del resumen semanal de {brand}. Para dejar de recibirlo, habla con quien administra el producto. |

O período aparece como linha própria sob o título, sem chave: é só o texto formatado. Cadastros, novas assinaturas e compras
avulsas usam os mesmos termos do funil do admin (`translations/apps/app/pages/admin/home.ts:90`).

`apiErrors.WEEKLY_DIGEST_UNAVAILABLE`: "O resumo semanal não está configurado neste ambiente." · "The weekly summary is not
configured in this environment." · "El resumen semanal no está configurado en este entorno."

## 18. Testes

| Arquivo | Nível | O que prova |
|---|---|---|
| `apps/api/__tests__/weeklyDigest.test.ts` | puro | a tabela da seção 7; destinatários (separador, repetido, inválido, limite, vazio, só vírgulas); `compareRevenue` com zero, várias moedas e moeda em uma semana só |
| `apps/api/__tests__/weeklyDigestDelivery.test.ts` | unit, repositórios e `sendEmail` com mock | semana já enviada não conta nem envia; falha de um não afeta o outro e devolve a reserva; erro na contagem não reserva; seções desligadas não consultam; idioma padrão; chave de idempotência; falha ao gravar o envio não vira `failed` |
| `apps/api/__tests__/cronWeeklyDigestRoute.test.ts` | rota com mock | as seis linhas da seção 6, com status e corpo; log sem endereço |
| `apps/api/__tests__/funnelCountRepositories.test.ts` | unit | linha nova para a lista de espera: intervalo `[início, fim)` em campo único com `count()` |
| `apps/api/__tests__/weeklyDigestClaim.emulator.test.ts` | emulador | duas reservas simultâneas têm um vencedor; depois de `release` dá para reservar; depois de `markSent`, não. A transação é o objeto do teste, e um mock não disputa documento. Precedente: `newDeviceClaim.emulator.test.ts` |
| `packages/email/__tests__/weeklyDigest.test.tsx` | render | seções ausentes, zeros, várias moedas, `jpy`, moeda inválida, link, notas e período na virada do ano |
| `packages/email/__tests__/templates.test.tsx`, `previews.test.tsx`, `emailCopy.test.ts` | render | template novo nas três listas; `period` entre os placeholders conhecidos |

A paridade dos 3 idiomas já é coberta por `packages/internationalization/__tests__/parity.test.ts`.

## 19. O que o `/test` percorre

**Render, sem enviar nada.** `pnpm --filter email dev` abre `http://localhost:3003` com o template em pt-br e os previews em
inglês e espanhol. Para as variantes, um script temporário fora do repositório chama `render()` com outros dados, grava HTML
e o `agent-browser` abre por `file://`, como em `docs/features/security-alert-emails/test/report.md`.

| Variante | Conferir |
|---|---|
| Completa, nos 3 idiomas | números, moedas e datas no formato do idioma; nenhum `{...}`, `undefined` ou `null` |
| Tudo zero | zeros visíveis, receita `0` |
| Sem cobrança | nenhuma menção a assinatura, compra ou receita, nem a nota de receita |
| Sem lista de espera | a métrica some |
| Pior caso | nome de marca longo, `R$ 1.234.567,89` nas duas colunas, três moedas |

Cada variante em 1280, 375 e 320 px, sem rolagem horizontal. No escuro, repita com `prefers-color-scheme: dark`, em que nada
deve mudar, e com a inversão automática do Chrome (`--enable-features=WebContentsForceDark`), conferindo se os números
continuam legíveis. `/impeccable audit` não se aplica: não há tela de app.

**Rota com emulador e provedor falso.** Suba os emuladores e a API com `RESEND_BASE_URL` apontando para um servidor local que
grava os pedidos, `RESEND_TOKEN` fictício com prefixo `re_`, `CRON_SECRET` gerado na hora e destinatários `@example.com`. É o
método de `docs/features/lifecycle-emails/test/report.md:185`. Grave perfis, faturas, assinaturas, compras e inscrições
dentro, fora e no limite exato da semana.

1. As seis respostas da seção 6, por `curl`.
2. Primeira chamada envia um pedido por destinatário, e os totais batem com os documentos gravados.
3. Segunda chamada responde `sent: 0` e o servidor falso não recebe nada.
4. Provedor recusando um de dois endereços: `sent: 1, failed: 1`; a chamada seguinte só envia ao que faltou.
5. Duas chamadas simultâneas: um pedido por destinatário no total.
6. `NEXT_PUBLIC_DEFAULT_LOCALE=en`: assunto, corpo e link em inglês. A variável pode ser gravada no build, então reinicie ou
   refaça o build depois de mudar.
7. Nenhum endereço no log da API nem em `weeklyDigest`.

**Sem infra não dá para observar:** o disparo pela Vercel, a entrega numa caixa de entrada real e a inversão de cores de cada
cliente de e-mail.

## 20. Documentação

| Arquivo | Mudança |
|---|---|
| `apps/api/.env.example` | `WEEKLY_DIGEST_RECIPIENTS=""` junto de `CRON_SECRET`, com separador, limite, dependências e o comportamento vazio; `NEXT_PUBLIC_DEFAULT_LOCALE=""` com a nota de que é o idioma dos e-mails sem preferência gravada |
| `docs/FORKING.md` | linha da variável na tabela; `CRON_SECRET` passa a citar três rotas e a exceção do resumo sem destinatários; `NEXT_PUBLIC_DEFAULT_LOCALE` em `api, app, web`; seção "Ligar o resumo semanal", com horário, repetição diária, envio no meio da semana ao ligar e os três limites da seção 8 |
| `docs/SETUP.md` | na seção da Resend, um parágrafo com a variável; na de i18n, que a `apps/api` usa o idioma padrão nos e-mails |
| `docs/PRE-PRODUCTION.md` | item 28, "só se o fork liga": segredo, Resend, `NEXT_PUBLIC_APP_URL`, destinatários, idioma, conferência por `curl` e no painel da Vercel. O item 23 diz que há um outro cron; agora são dois |
| `docs/SECURITY.md` | linhas de `/cron/jobs` e `/cron/weekly-digest` na tabela sem guard; totais 96, 69 e 27 e a lista por grupo |
| `docs/ROPA.md` | registro 4: destinatários do resumo (endereço na variável, hash e data do envio em `weeklyDigest`), finalidade, retenção até apagar o documento e caminhos no código |
| `docs/SUBPROCESSORS.md` | linha da Resend: endereço do destinatário e números agregados do produto, mais a chamada nova |

Grupos com guard medidos hoje, para corrigir o parágrafo do `SECURITY.md`: `account` 19, `payments` 9, `entities` 8,
`organization` 7, `announcements`, `feature-flags`, `notifications` e `users` 4 cada, `attachments`, `jobs` e `waitlist` 2
cada, `ai`, `audit-events`, `files` e `invitations` 1 cada. Meça de novo antes de gravar.

`turbo.json` não muda: `envMode` é `loose`, `test` e `typecheck` usam `env: []`, e as outras variáveis da API também não
entram em `build.env`. A linha do `CHANGELOG.md` é do `/spec --close`, que deve registrar o cron novo e a variável em passos
manuais.

## 21. Decisões

| # | Decisão | Regra | Produto | Alternativa descartada |
|---|---|---|---|---|
| 1 | Marca em coleção própria, um documento por destinatário | `spec` | não | fila `job`: a tarefa concluída recomeça e exige SDK e app |
| 2 | Cron diário às 11h UTC, que só envia a semana pendente | `least_impact` | sim | só às segundas: uma falha perde a semana |
| 3 | Quem liga o recurso no meio da semana recebe a última semana fechada no dia seguinte | `least_impact` | sim | esperar a próxima segunda, com uma trava de dia |
| 4 | Sem destinatários, 200 com `enabled: false`, mesmo sem `CRON_SECRET` | `spec` | não | 503, como no reengajamento |
| 5 | Com destinatários e configuração incompleta, 503 | `repo_pattern` | não | 200 silencioso |
| 6 | Código novo `WEEKLY_DIGEST_UNAVAILABLE` | `repo_pattern` | não | tratar erro de digitação como recurso desligado |
| 7 | Limite de 5 destinatários, com o excedente ignorado e registrado no log | `least_impact` | sim | recusar a execução inteira |
| 8 | Endereço inválido não derruba os outros | `repo_pattern` | não | falhar no boot |
| 9 | Uma mensagem por destinatário | `spec` | não | todos no mesmo `Para` |
| 10 | Receita zero nas duas semanas sai como `0`, sem moeda | `least_impact` | sim | supor uma moeda do produto, que o core não guarda |
| 11 | Lista de espera some do e-mail quando está fechada, mesmo com inscritos | `spec` | sim | seguir o painel do admin |
| 12 | Assunto `{brand}: resumo da semana`, sem data | `least_impact` | sim | mudar o contrato de `EmailTemplate.subject` |
| 13 | Dinheiro formatado no template com `@repo/shared` | `repo_pattern` | não | formatar na API, o que deixaria os previews num idioma só |
| 14 | Falha do provedor responde 200 com `failed` | `repo_pattern` | não | 502, que apareceria como falha na Vercel |

`.claude/cycle-policy.md` pesou em três pontos: string vazia é ausência, modo degradado testado e nenhum serviço novo.

## 22. Commits

1. `feat(internationalization): add weekly digest email copy and error code`
2. `feat(email): add weekly digest template` (dependência, alias, lockfile, previews e testes)
3. `feat(api): count waitlist entries by interval`
4. `feat(api): track the weekly digest sent to each recipient` (repositório e teste de emulador)
5. `feat(api): send the weekly digest on a schedule` (libs, rota, env, `.env.example`, `vercel.json` e testes)
6. `docs: document the weekly digest`
7. `docs(features): admin-weekly-digest`

Os textos vêm antes do template porque ele não passa no `typecheck` sem eles. Entre os commits 1 e 2, o teste
`emailCopy.test.ts` recusa o placeholder `{period}`; suba os dois juntos.

## 23. Riscos e pontos não confirmados

- A página da Resend sobre chave de idempotência não pôde ser lida nesta análise. As 24 horas vêm de
  `docs/FORKING.md:872`, que também não sabe se um pedido recusado devolve a mesma recusa dentro da janela. No Hobby,
  duas execuções podem ficar a pouco mais de 23 horas uma da outra, então a repetição de terça pode falhar por isso; a de quarta já cai fora da janela do pedido de segunda.
- O limite de pedidos por segundo da Resend não foi conferido. São no máximo 5 envios em sequência; o que for recusado sai
  na execução do dia seguinte.
- A Vercel trata Cron Jobs como recurso legado. A entrada nova entra na mesma migração futura das outras duas.
- Remover um endereço da variável não apaga o documento dele em `weeklyDigest`. Resta um hash e uma data, e o passo manual
  fica no `FORKING.md`.

**Infra de cada fork, só para ligar:** `WEEKLY_DIGEST_RECIPIENTS`, `CRON_SECRET`, Resend com domínio verificado,
`NEXT_PUBLIC_APP_URL` e, se o produto não for em português, `NEXT_PUBLIC_DEFAULT_LOCALE` na `apps/api`.

**Rollback:** reverter os commits. A coleção `weeklyDigest` pode ficar ou ser apagada; nada mais a lê.

## Perguntas em aberto

Nenhuma. As decisões de produto da seção 21 seguem para revisão no board.

## Referências não lidas

`https://resend.com/docs/dashboard/emails/idempotency-keys`: acesso negado na sessão.

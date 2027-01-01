# Aviso antes de bater no limite do plano: análise e blueprint

Spec: `specs/features/usage-limit-warnings.md` (o corte de MVP e a seção "Decisões" valem inteiros).
Branch: `feat/usage-limit-warnings`.

Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/`, `routes/` é `apps/api/app/(routes)/` e `common/` é
`apps/app/app/[locale]/(authenticated)/(common)/(pages)/`. As linhas foram conferidas em `a2c07b96`, depois do merge
de `origin/main`.

# Etapa 1: análise

## 1. Contexto e escopo

A pessoa descobre o limite do plano, ou que os créditos acabaram, quando a API recusa a ação. Esta tarefa avisa antes,
na tela e no sino, com o caminho para a aba de cobrança.

**Entra:** os quatro itens do corte da spec.

**Fica fora:** o que a spec lista em "Fora do corte". Também ficam fora: aviso na página de importação e no formulário
de criação, contagem regressiva no texto da notificação e aviso quando um estorno derruba o saldo.

| Área | Impacto |
|---|---|
| `packages/sdk` | dois tipos de notificação, `isNearPlanLimit` e o campo `low` em `CreditBalanceDTO` |
| `apps/api` | contagem devolvida pelas transações, dois avisos, env opcional, `low` em `GET /payments/credits` |
| `apps/app` | aviso na listagem de `entity`, dica de saldo na aba de cobrança, destino e nível das notificações |
| `packages/internationalization` | textos nos 3 idiomas; nenhum `apiErrors` novo |
| `apps/web` | nenhum |
| Firestore | nenhuma coleção, regra ou índice novo; um campo em `organizationMember` e um em `creditBalance` |
| Env | `CREDITS_LOW_BALANCE`, opcional, só na `apps/api` |

Área do painel: comum. Só existe no modo `subscription` com a cobrança ligada.

## 2. O que já existe e será reaproveitado

| Peça | Onde | Uso aqui |
|---|---|---|
| Contagem dentro da transação de criar | `(shared)/repositories/base.repository.ts:317-335` | total exato, sem leitura nova |
| Contagem dentro da transação de restaurar | `base.repository.ts:341-366` | idem |
| Contagem dentro da transação de importar | `base.repository.ts:372-414` | idem |
| Contagem na restauração em lote | `(shared)/repositories/entity.repository.ts:301-347` | idem |
| Limite da pessoa, `null` quando não há | `(shared)/lib/plan-limits.ts:59-64` | nada acontece com `null` |
| Débito com o saldo lido na transação | `(shared)/repositories/credit.repository.ts:99-141` | saldo depois do débito |
| Ponto único que grava o saldo | `credit.repository.ts:72-93` | onde o aviso volta a valer |
| Emissão que não derruba quem chamou | `(shared)/lib/notifications.ts:39-51` | gravar a notificação |
| Vínculo pessoa e organização, id = perfil | `(shared)/repositories/organization-member.repository.ts:47-60` | guarda o estado do aviso de 80% |
| Regra compartilhada em função no SDK | `packages/sdk/src/types/payments/plan-access.ts:41` | molde de `isNearPlanLimit` |
| Convite para mudar de plano | `apps/app/shared/components/ui/PlanGate.tsx:61-86` | continua no limite atingido |
| `Alert` com link para a cobrança | `common/entities/(components)/import/EntityImportQuotaNotice.tsx:98-121` | molde visual do aviso |
| Dica de saldo negativo | `common/account/(components)/AccountCreditsSection.tsx:111-115` | molde da dica de saldo baixo |

## 3. Divergências entre a spec e o código atual

1. `EntitiesListClient.tsx` andou: `atLimit` está em `:157` (era `:51`), os botões travados em `:296` e `:307` (era
   `:186`) e o convite em `:332-334` (era `:209`). O botão de importar também trava no limite.
2. `routes/entities/usage/route.ts` agora tem 28 linhas e devolve também `creditCost`.
3. O débito está em `credit.repository.ts:99-141`, dividido entre `stageDebit` (transação de quem chama) e `debit`.
4. A spec diz que o débito vem antes da ação e é devolvido se ela falhar. Isso vale para `chargeCredits`
   (`(shared)/lib/credits.ts:35-63`), usado em criar `entity` e em gerar com IA. Na importação o débito e os registros
   entram juntos (`entity.repository.ts:225-235`), sem devolução.
5. A spec cita criar e restaurar. Hoje quatro rotas aumentam o uso: `routes/entities/route.ts:149-155`,
   `routes/entities/import/route.ts:48-62`, `routes/entities/[id]/restore/route.ts:47-54` e
   `routes/entities/bulk/restore/route.ts:17-21`.
6. Três rotas debitam: `entities/route.ts:145-156`, `entities/import/route.ts:60` e `ai/generations/route.ts:83-90`.
7. `docs/ROPA.md:175` fala em quatro tipos de notificação e o contrato tem dez. O plano corrige o texto.

As demais âncoras (`PlanGate.tsx:61-86`, `notifications.ts:20-51`, `notification.ts:1-12`) continuam certas. A busca por
`nearLimit` e `lowBalance` em `apps` e `packages` não achou nenhuma ocorrência.

## 4. Regra do aviso de 80%

### 4.1 Quando o uso está perto do limite

`limit >= 5` e `used * 100 >= limit * 80`. A conta é feita com inteiros, porque `0.8 * limit` pode errar por fração
binária.

| Limite | Avisa a partir de |
|---|---|
| 0 a 4 | nunca |
| 5 | 4 |
| 10 | 8 |
| 12 | 10 |
| 35 | 28 |

### 4.2 De onde vem a contagem

As quatro transações já contam os registros ativos quando há limite. Cada uma passa a devolver `total`, a contagem
depois da gravação. `total - adicionados` dá o uso anterior, então uma importação que salta de 70% para 100% é um
cruzamento só e gera um aviso.

Contar de novo depois da gravação custaria uma agregação a mais e perderia o cruzamento: duas criações simultâneas
poderiam ler o mesmo total final, e nenhuma veria o uso abaixo de 80%.

`total` é `null` quando nada foi contado: plano ilimitado, cobrança desligada, modo `simple`, registro que já estava
ativo ou lote repetido que não criou nada.

### 4.3 Por que `dedupeKey` não basta

`emitOnce` usa a chave como id do documento (`notification.repository.ts:131-166`). A chave impede repetição só enquanto
o documento existe. A TTL apaga a notificação 90 dias depois (`notifications.ts:8`, `firestore.indexes.json:138-142`), e
o expurgo da conta apaga antes.

Além disso, nenhuma chave diz se o uso caiu ou se o limite mudou:

- chave com o limite, sem o mês: não avisa de novo depois de uma queda e volta a avisar sem motivo após a TTL;
- chave com o mês e o limite: permite dois avisos no mesmo mês quando o limite muda;
- só o cruzamento, sem estado: não avisa quem muda de 20 para 10 já com 9 registros.

### 4.4 Estado mínimo

Um campo no documento `organizationMember/{profileId}`:

```ts
planLimitNotices: {
    entity: { limit: 10, notifiedAt: Timestamp, rearmed?: true }
}
```

O documento representa a pessoa dentro de uma organização, que é o par da regra: a contagem é da organização e o
limite é do plano de quem cria. Sair da organização apaga o documento (`organization-member.repository.ts:142-159`), e
a exclusão da conta também. O mapper tem lista fechada de campos (`organization-member.mapper.ts:36-52`), então o
campo não aparece em nenhuma resposta da API.

A decisão roda numa transação sobre esse documento, só quando o uso está em 80% ou mais:

| Estado gravado | Situação | Resultado |
|---|---|---|
| nenhum | uso em 80% ou mais | avisa |
| há aviso, mesmo limite, sem cruzamento nem `rearmed` | nada mudou | não avisa |
| há aviso, e o uso cruzou, `rearmed` é verdadeiro ou o limite é outro; 30 dias ou mais | voltou a valer | avisa e grava o novo estado |
| há aviso, e o uso cruzou; menos de 30 dias | voltou a valer, dentro do mês | não avisa e grava `rearmed: true` |
| há aviso e o limite é outro; menos de 30 dias | voltou a valer, dentro do mês | não avisa; o limite gravado continua o antigo, então a mudança segue visível |

"No máximo uma vez por mês" vira 30 dias corridos desde o último aviso. Com mês de calendário sairiam avisos em 31 de
janeiro e 1º de fevereiro.

A primeira linha cobre três casos que o cruzamento puro perderia: fork que liga o limite com gente já em 90%, membro
cujo plano é menor que o do colega que cruzou a marca, e contas existentes no dia da publicação. Cada pessoa recebe um
aviso ao criar o próximo item.

### 4.5 Corrida e falha

- Duas criações simultâneas disputam a transação do vínculo. A segunda encontra o estado gravado e não avisa.
- Primeiro grava-se o estado, depois a notificação. Se a notificação falhar, o aviso se perde e fica no log
  (`emit-failed`). A tela continua mostrando o estado.
- Falha ao gravar o estado é capturada e vai para o log. A criação já terminou e responde 201.
- Caso raro aceito: se a criação que cruzou gravar o estado depois da seguinte, sobra `rearmed: true` sem queda real, e
  pode sair um aviso extra depois de 30 dias. O teto mensal continua valendo.
- Limite conhecido: se um item for apagado e outro membro repuser a contagem, a pessoa não registra essa queda.
  Observar isso exigiria trabalho em toda exclusão, para cada membro.
- Limite conhecido: quem é avisado com limite 10, assina um plano sem limite e depois volta ao limite 10 não registra a
  mudança, porque o plano sem limite não grava estado. O aviso só volta a valer se o uso cair abaixo de 80%. A listagem
  continua mostrando o estado certo.

## 5. Regra do saldo baixo

### 5.1 Quando avisa

Um débito que valeu deixa o saldo abaixo de `CREDITS_LOW_BALANCE`, e ainda não houve aviso desde a última vez em que o
saldo esteve no mínimo ou acima.

Comparar só o saldo antes e depois do próprio débito falha com ações simultâneas. Exemplo com mínimo 10 e saldo 12: a
geração A debita 4 (12 para 8) e fica esperando; a criação B debita 4 (8 para 4) e termina; A falha e é devolvida. A
cruzou e não valeu, B valeu e não cruzou, e ninguém avisaria. Por isso a decisão usa um campo no documento de saldo.

### 5.2 Estado

`creditBalance/{profileId}.lowBalanceNoticeBelow`: o mínimo em vigor quando o aviso saiu, ou `null`.

- **Marca:** `creditRepository.claimLowBalanceNotice(userId, minimum)` relê o saldo numa transação. Se o saldo atual está
  abaixo do mínimo e o campo não tem número, grava o mínimo e responde `true`.
- **Volta a valer:** `stageEntry`, por onde passa toda mudança de saldo, grava `null` quando o saldo resultante alcança
  o número guardado. Compra pequena que não alcança o mínimo não libera outro aviso.

`stageEntry` passa a receber o snapshot do saldo no lugar de `currentBalance`. Os três chamadores já têm esse snapshot
(`credit.repository.ts:111`, `:164`; `purchase.repository.ts:169-171`), então não há leitura nova e nenhum chamador pode
esquecer a regra. O repositório também não precisa ler a env, o que obrigaria muitos testes a simulá-la.

### 5.3 Onde ficam os ganchos

| Caminho | Gancho |
|---|---|
| `chargeCredits` | depois de `action()` responder um valor diferente de `null`, em `credits.ts:49-54`. Débito devolvido nunca chega lá |
| Importação | em `routes/entities/import/route.ts`, depois de `outcome.ok`, com `created > 0` e cobrança ativa |

Na geração com IA, `chargeCredits` resolve no primeiro texto recebido, que é quando o débito passa a valer
(`docs/PAYMENTS.md`, "Geração com IA").

Como a marca relê o saldo, uma compra que chegou durante a ação cancela o aviso.

Estorno que derruba o saldo não avisa na hora, porque não é débito. A aba de cobrança mostra o estado, e o próximo
débito aceito avisa.

## 6. Autorização, segurança e modo degradado

- **Impersonação.** Escrita feita como outra pessoa volta 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes do handler
  (`(shared)/lib/impersonation-read-only.ts:19-31`). Nenhum aviso nasce de um admin personificando. O admin vê na tela o
  mesmo estado que a pessoa vê, sem poder agir.
- **Quem recebe.** Sempre `ctx.subjectProfile.id`, resolvido no servidor. Na organização, é quem criou, restaurou ou
  importou, e não o dono.
- **Quem não pode mudar de plano.** O plano é da pessoa, então membro e dono têm a própria aba de cobrança. Quem já
  está no maior plano não tem para onde subir; por isso o texto do aviso conta quanto falta e não promete plano maior.
- **Cobrança desligada ou `simple`.** `resolvePlanLimit` responde `null` (`plan-limits.ts:29-31`) e `lowCreditBalance()`
  responde `null`. Nenhuma leitura, notificação ou elemento novo.
- **Env vazia.** `CREDITS_LOW_BALANCE=""` é ausência. Valor malformado, zero ou negativo também desliga.
- **Fork sem créditos.** A seção de créditos já não é montada sem pacote, saldo ou extrato
  (`AccountCreditsSection.tsx:147-152`).
- **Nenhum dado pessoal novo na notificação.** Os dois tipos não têm parâmetros.
- **Erros.** Nenhum `error.code` novo.

## 7. Tela

Superfície de operação. A tabela continua sendo o elemento principal; o aviso é secundário e não compete com ela.

### 7.1 Listagem

Três estados que não se misturam:

| Estado | O que aparece |
|---|---|
| abaixo de 80%, limite menor que 5 ou sem limite | o que já existe, "2 de 10 entidades no seu plano" no cabeçalho |
| de 80% até faltar 1 | `Alert` com ícone de atenção, quantos itens faltam e link "Ver planos"; botões ativos |
| limite atingido | `PlanGateInvite`, como hoje, com criar e importar travados |

O aviso ocupa o lugar do convite (`EntitiesListClient.tsx:332-334`) e nunca aparece junto com ele. É um `Alert`, mais
leve que o `Card` do convite, com `role="status"`, porque já está na página ao carregar e não deve interromper o leitor
de tela. O link usa `buttonVariants({ size: "sm", variant: "outline" })`, igual ao aviso da importação. Sem animação.

O uso já é pré-carregado no servidor (`common/entities/(pages)/(home)/page.tsx:38-41`), então o aviso não empurra a
tabela depois do carregamento. Criar, restaurar, excluir, importar e as ações em lote já invalidam o uso
(`useEntityCrud.tsx:100-102`, `:238-240`, `:261-263`; `useEntityImport.tsx:148-155`; `useEntityBulkActions.tsx:54-55`).

Se a leitura do uso falhar, o aviso não aparece e a listagem funciona, como já acontece com o convite.

A quota da importação não muda. Ela trata do arquivo em revisão ("cabem 3 das 10 linhas") e já leva à cobrança.

### 7.2 Aba de cobrança

Abaixo do saldo, uma linha em `text-warning`, no formato da dica de saldo negativo. Os pacotes à venda ficam logo
abaixo, na mesma seção. O saldo negativo continua com a dica atual e prevalece sobre a de saldo baixo.

A dica aparece para quem tem saldo diferente de zero ou algum lançamento. Quem nunca teve créditos vê os pacotes, sem a
frase de que o saldo está acabando.

### 7.3 Sino

Os dois tipos usam o nível `warning` e levam a `/account?tab=billing`. O contador do sino consulta a API a cada 2
minutos, na volta à aba e na troca de rota quando o número tem mais de 30 segundos
(`useUnreadNotificationsCount.ts:49-72`, `pagination.ts:27`). O aviso pode demorar isso para aparecer; não há mudança
nesse mecanismo.

Skills: a `/develop` roda o `sloplint` da `hallmark` em `PlanGate.tsx`. Não há tela nova nem biblioteca nova.
Consulta a telas reais (ThinkUI ou Uizze) não foi feita; a decisão visual veio de componentes que já existem no painel.

# Etapa 2: blueprint técnico

## 8. Contrato (`packages/sdk`)

`packages/sdk/src/types/notification/notification.ts:1-12` e `:22-33`:

```ts
"planLimitNear",
"creditBalanceLow",
// ...
planLimitNear: Record<string, never>;
creditBalanceLow: Record<string, never>;
```

`packages/sdk/src/types/payments/plan-limit.ts`:

```ts
/** Below this limit, 80% would only be reached together with the limit itself. */
const NEAR_LIMIT_MIN_LIMIT = 5;
const NEAR_LIMIT_PERCENT = 80;

export function isNearPlanLimit({ limit, used }: PlanUsageDTO): boolean {
    return (
        limit !== null &&
        limit >= NEAR_LIMIT_MIN_LIMIT &&
        used * 100 >= limit * NEAR_LIMIT_PERCENT
    );
}
```

A função é verdadeira também no limite atingido. Se o TypeScript não estreitar a união depois do destructuring, receba
`usage` inteiro e estreite por `usage.limit`.

`packages/sdk/src/types/payments/credits.ts:10-13`:

```ts
export type CreditBalanceDTO = {
    balance: number;
    /** The balance is under the minimum this product warns about; `false` when it declares none. */
    low: boolean;
};
```

A API devolve a resposta pronta em vez do número mínimo: a regra fica num lugar só, e a copy não cita o valor. `low` é
obrigatório; quem monta o DTO à mão num fork precisa acrescentar o campo.

Nenhuma action nova. `getCreditBalance` e `entity.usage` já entregam os dois DTOs.

## 9. API

### 9.1 Contagem nas transações

`(shared)/repositories/base.repository.ts`:

```ts
/** `total` is the scope's count after the write. */
export type CreatedWithinLimit<DTO> = { record: DTO; total: number };

export type RestoreOutcome =
    /** `total` is `null` when the record was already active and nothing was counted. */
    | { status: "restored"; total: number | null }
    | { status: "limit-reached" }
    | { status: "not-found" };

export type CreateManyOutcome =
    | { ok: true; created: number; existing: number; total: number | null }
    | { ok: false; reason: "limit-reached" | "charge-refused" };
```

- `createWithinLimit` (`:317`): a transação responde `count + 1` ou `null`; o método devolve `{ record, total }`.
- `restoreWithinLimit` (`:341`): `total: count + 1` no caminho que grava.
- `createManyOnce` (`:372`): `total: count + missing.length` com limite, `null` sem limite ou sem nada a gravar.
- `feedbackRepository.createForToday` (`feedback.repository.ts:23-36`) também usa `createWithinLimit`: passa a
  devolver `(await this.createWithinLimit(...))?.record ?? null` e mantém a própria assinatura.

`(shared)/repositories/entity.repository.ts`:

- `createInOrganizationWithinLimit` (`:183`) e `restoreInOrganizationWithinLimit` (`:239`) repassam os tipos novos.
- `writeBulk` (`:301`) devolve `{ result: BulkEntityResultDTO; total: number | null }`. `deleteBulkInOrganization` e
  `setEnabledBulkInOrganization` continuam devolvendo só `result`. `restoreBulkInOrganization` devolve os dois.
  `total` não pode entrar em `BulkEntityResultDTO`, que é a resposta HTTP.

### 9.2 Estado do aviso de 80%

`(shared)/lib/plan-limit-notice-state.ts`, função pura:

```ts
const NOTICE_INTERVAL_MS = 30 * 86_400_000;

export type PlanLimitNoticeState = {
    limit: number;
    notifiedAt: Date;
    rearmed: boolean;
};

export function decidePlanLimitNotice(
    stored: PlanLimitNoticeState | null,
    { limit, crossed, now }: { limit: number; crossed: boolean; now: Date }
): "notify" | "rearm" | "skip" {
    if (!stored) {
        return "notify";
    }
    const valid = crossed || stored.rearmed || stored.limit !== limit;
    if (!valid) {
        return "skip";
    }
    if (now.getTime() - stored.notifiedAt.getTime() >= NOTICE_INTERVAL_MS) {
        return "notify";
    }
    return crossed && !stored.rearmed ? "rearm" : "skip";
}
```

`organizationMemberRepository.claimPlanLimitNotice({ userId, organizationId, resource, limit, crossed, now })`:

1. lê `organizationMember/{userId}` na transação;
2. responde `false` se o documento não existe ou a organização é outra;
3. lê `planLimitNotices.<resource>`; estado ilegível conta como ausente;
4. `notify`: grava `{ limit, notifiedAt: now }` com caminho pontilhado e responde `true`;
5. `rearm`: grava `planLimitNotices.<resource>.rearmed = true` e responde `false`.

Sem `updatedAt`, como `clearLegacyClaim` (`organization-member.repository.ts:103-108`).

`(shared)/lib/plan-limit-notice.ts`:

```ts
export async function notifyPlanLimitQuietly(input: {
    userId: string;
    organizationId: string;
    resource: PlanLimitedResource;
    limit: number | null;
    total: number | null;
    added: number;
}): Promise<void> {
    const { limit, total, added } = input;
    if (limit === null || total === null || added === 0) {
        return;
    }
    if (!isNearPlanLimit({ limit, used: total })) {
        return;
    }
    // claim em try/catch -> logEvent("notifications", "plan-limit-claim-failed", { reason })
    // claim true -> emitNotificationQuietly({ userId, type: "planLimitNear", params: {} })
}
```

`crossed = !isNearPlanLimit({ limit, used: total - added })`. Sem `dedupeKey`: quem impede a repetição é a transação.
O log leva só o nome do erro, como em `notifications.ts:44-49`.

### 9.3 Rotas

`routes/entities/route.ts:145-184`:

```ts
async () =>
    limit === null
        ? { record: await entityRepository.create(record), total: null }
        : entityRepository.createInOrganizationWithinLimit(record, limit)
// ...
const created = charged.value;
if (!created) { /* PLAN_LIMIT_REACHED, como hoje */ }
await discardCheckedAttachments(organizationId, addIds);
await notifyPlanLimitQuietly({
    userId: ctx.subjectProfile.id, organizationId, resource: "entity",
    limit, total: created.total, added: 1,
});
return Response.json({ data: await withPhotoUrl(created.record) }, { status: STATUS_CREATED });
```

`routes/entities/[id]/restore/route.ts:23-63`: compara `outcome.status`; `restoreWithoutLimit` devolve
`{ status, total: null }`. O aviso usa `added: 1`.

`routes/entities/bulk/restore/route.ts:17-22`: guarda o limite numa variável, avisa com
`added: result.changedIds.length` e responde `{ data: result }`, sem `total`.

`routes/entities/import/route.ts:59-79`: guarda `limit` e `charge` em variáveis. Depois de `outcome.ok`, avisa o limite
com `added: outcome.created`; com `charge` e `created > 0`, chama `notifyLowCreditsQuietly(userId)`. A resposta não
muda.

Os avisos são aguardados com `await`, como nas rotas de organização. Abaixo de 80% e com o saldo acima do mínimo não há
espera.

### 9.4 Créditos

`(shared)/lib/credits.ts`:

```ts
/** `null` when billing is off or the product declares no minimum. */
export function lowCreditBalance(): number | null {
    const parsed = Number(env.CREDITS_LOW_BALANCE);
    const declared = Number.isInteger(parsed) && parsed > 0;
    return declared && isBillingEnabled() ? parsed : null;
}

export async function notifyLowCreditsQuietly(
    userId: string,
    balance?: number
): Promise<void> {
    const minimum = lowCreditBalance();
    if (minimum === null || (balance !== undefined && balance >= minimum)) {
        return;
    }
    // claimLowBalanceNotice em try/catch -> logEvent("payments", "low-balance-claim-failed", { reason })
    // claim true -> emitNotificationQuietly({ userId, type: "creditBalanceLow", params: {} })
}
```

Em `chargeCredits`, depois do `if (value === null)`: `else { await notifyLowCreditsQuietly(userId, debited.balance); }`.
A função captura os próprios erros. Isso é obrigatório: um erro ali cairia no `catch` de `:55` e devolveria um débito
que valeu.

`(shared)/repositories/credit.repository.ts`: `StagedCreditEntry` troca `currentBalance` por
`balanceSnap: DocumentSnapshot | null`; `stageEntry` calcula o saldo e grava `lowBalanceNoticeBelow: null` quando o
número guardado existe e `balanceAfter` o alcança. Método novo `claimLowBalanceNotice`.

`routes/payments/credits/route.ts`:

```ts
const minimum = lowCreditBalance();
return Response.json({
    data: { balance, low: minimum !== null && balance < minimum } satisfies CreditBalanceDTO,
});
```

Resposta de exemplo: `{ "data": { "balance": 8, "low": true } }`.

### 9.5 Custo de leitura

| Situação | A mais por ação |
|---|---|
| Uso abaixo de 80%, sem limite ou limite menor que 5 | nada |
| Uso em 80% ou mais | 1 leitura; 1 gravação quando avisa ou grava `rearmed`; 1 notificação quando avisa |
| Débito com saldo no mínimo ou acima | nada |
| Débito com saldo abaixo do mínimo | 1 leitura; 1 gravação e 1 notificação só no primeiro |
| Pedaço de importação cobrado, com mínimo declarado | 1 leitura do saldo |

### 9.6 Env

`CREDITS_LOW_BALANCE` em `apps/api/env.ts` (schema perto de `:53`, `runtimeEnv` perto de `:124` com `|| undefined`). A
convenção vem de `ENTITY_CREDIT_COST`. O número deve ser pelo menos o custo da ação mais cara: com custo 5 e mínimo 3,
quem tem 4 créditos é recusado sem ter sido avisado.

A mesma variável entra em:

- `apps/api/.env.example`, depois de `:155`;
- `scripts/env-doctor/rules.mjs:249-259`;
- `scripts/vercel-provision/variables.mjs:40-47`, na lista de legíveis;
- `scripts/vercel-provision/.env.example`, perto de `:84`.

Os testes `rules.test.mjs` e `variables.test.mjs` cruzam essas listas. O segundo tem a contagem fixa `SENDABLE_COUNT = 70`
(`scripts/vercel-provision/__tests__/variables.test.mjs:9`), que sobe para 71. O diagnóstico de valor malformado não entra,
como já acontece com `AI_CREDIT_COST`.

## 10. App

`apps/app/shared/lib/notifications.ts:19-42`: os dois tipos com `level: "warning"` e `href: () => BILLING_TAB_PATH`.

`apps/app/shared/components/ui/PlanGate.tsx`, ao lado de `PlanGateInvite`:

```tsx
export function PlanNearLimitNotice({ remaining }: { remaining: number }) {
    const { dictionary, locale } = getDictionary();
    const { nearLimit, viewPlans } = dictionary.apps.app.shared.planGate;
    // Alert role="status" > TriangleAlertIcon aria-hidden className="text-warning!"
    // AlertTitle: nearLimit.title
    // AlertDescription: <p> one | other com {count} em Intl.NumberFormat(locale)
    // Link buttonVariants({ size: "sm", variant: "outline" }) -> /account?tab=billing
}
```

O `AlertTitle` corta em uma linha (`alert.tsx`, `line-clamp-1`), por isso o número vai na descrição.

`EntitiesListClient.tsx:157` e `:332`:

```tsx
const remaining =
    usage?.limit != null && !atLimit && isNearPlanLimit(usage)
        ? usage.limit - usage.used
        : null;
// ...
{remaining === null ? null : <PlanNearLimitNotice remaining={remaining} />}
```

O componente já é grande. Se o Biome acusar complexidade, extraia uma função no molde de `formatUsage` (`:56-68`).

`AccountCreditsSection.tsx`: `CreditBalance` recebe `low`; o pai passa
`low={Boolean(balance.data?.low) && (balanceValue !== 0 || entries.data.length > 0)}`. A dica nova só aparece quando
`!negative`.

Nenhuma `queryKey` nova.

## 11. Textos

`packages/internationalization/translations/apps/app/shared/index.ts`, em `planGate` (`:17`, `:49`, `:81`):

| Chave | pt-br | en | es |
|---|---|---|---|
| `nearLimit.title` | Perto do limite do plano | Close to your plan limit | Cerca del límite de tu plan |
| `nearLimit.remaining.one` | Falta 1 item para chegar ao máximo do seu plano. | 1 item left before you reach your plan's maximum. | Falta 1 elemento para llegar al máximo de tu plan. |
| `nearLimit.remaining.other` | Faltam {count} itens para chegar ao máximo do seu plano. | {count} items left before you reach your plan's maximum. | Faltan {count} elementos para llegar al máximo de tu plan. |

O link reaproveita `planGate.viewPlans`.

`packages/internationalization/translations/apps/app/shared/notifications.ts`, em `types`:

| Chave | pt-br | en | es |
|---|---|---|---|
| `planLimitNear.title` | Pouco espaço no seu plano | Your plan is filling up | Poco espacio en tu plan |
| `planLimitNear.body` | Você já usa 80% ou mais do que o seu plano permite. Veja os planos na aba de cobrança. | You are using 80% or more of what your plan allows. See the plans in the billing tab. | Ya usas el 80% o más de lo que permite tu plan. Mira los planes en la pestaña de facturación. |
| `creditBalanceLow.title` | Saldo de créditos baixo | Low credit balance | Saldo de créditos bajo |
| `creditBalanceLow.body` | Os seus créditos estão acabando. Você pode comprar mais na aba de cobrança. | You are running low on credits. You can buy more in the billing tab. | Te quedan pocos créditos. Puedes comprar más en la pestaña de facturación. |

O corpo de `planLimitNear` vale também para a importação que foi direto a 100%. Sem parâmetros, não há plural a tratar,
e `notificationCopy.test.ts:30`, que recusa `{` no corpo, continua válido.

`packages/internationalization/translations/apps/app/pages/common/account.ts`, em `billing.credits` (`:412`, `:902` e o
bloco `es`):

| Chave | pt-br | en | es |
|---|---|---|---|
| `lowHint` | Seu saldo está baixo. Compre um pacote para não ficar sem créditos. | Your balance is low. Buy a pack so you don't run out of credits. | Tu saldo está bajo. Compra un paquete para no quedarte sin créditos. |

## 12. Documentação

| Arquivo | Mudança |
|---|---|
| `docs/PAYMENTS.md`, "Limites por plano" (`:560`) | aviso a partir de 80%, limite mínimo de 5, regra de repetição e quem recebe |
| `docs/PAYMENTS.md`, "Créditos por uso" (`:622`) | `CREDITS_LOW_BALANCE`, `low` na leitura, regra de repetição; quem usa `stageDebit` chama `notifyLowCreditsQuietly` depois do commit |
| `docs/PRE-PRODUCTION.md`, item 24 (`:1187`) | item opcional para `CREDITS_LOW_BALANCE` |
| `docs/FORKING.md:888` | linha da variável na tabela |
| `docs/FORKING.md`, "Avisar o usuário" | "dez tipos" vira doze, com os dois de uso |
| `docs/ROPA.md:78` | `creditBalance` guarda também a marca do aviso de saldo baixo |
| `docs/ROPA.md:175` | tipos atuais e os que têm parâmetro |
| `docs/ROPA.md:190` | `organizationMember` guarda também limite e data do último aviso |

O `CHANGELOG.md` recebe a linha no `/spec --close` (regra em `CHANGELOG.md:26`). Textos para "O que o fork precisa
fazer": variável nova e opcional `CREDITS_LOW_BALANCE` na `apps/api`; `CreditBalanceDTO` ganhou o campo obrigatório
`low`; `createWithinLimit` e `restoreWithinLimit`, do `BaseRepository`, devolvem objeto com `total`.

Lugares que tratam notificações e não mudam: exportação (`account-export.ts:194`) e expurgo
(`account-erasure.ts:269-271`), que não filtram por tipo; o mapper, que aceita qualquer tipo; e o seed do emulador, que
grava dois exemplos fixos.

## 13. Testes

| Arquivo | Nível | Prova |
|---|---|---|
| `packages/sdk/__tests__/planLimit.test.ts` (novo) | unitário | limites 0, 4, 5, 10, 12, 35 e `null`, um item antes e no ponto de 80% |
| `apps/api/__tests__/planLimitNoticeState.test.ts` (novo) | unitário | cada linha da tabela da seção 4.4, com 29 e 30 dias |
| `apps/api/__tests__/planLimitNotice.test.ts` (novo) | unitário | salto de 70% para 100%, `total` nulo, limite 3, falha da marca não lança e vai para o log |
| `apps/api/__tests__/credits.test.ts` | unitário | avisa só depois da ação concluída; `null` e exceção não avisam; falha do aviso não devolve o débito; env vazia, `0`, `abc`; cobrança desligada |
| `entitiesRoutePlanLimit`, `entitiesRouteRestore`, `entitiesRouteBulk`, `entitiesImportRoute` | rota | argumentos do aviso; resposta sem `total`; recusa não avisa |
| `entitiesImportRoute` | rota | crédito: avisa com `created > 0`, não avisa em lote repetido nem sem cobrança |
| `paymentsCreditsRoute.test.ts` | rota | `low` abaixo, no mínimo exato, negativo e sem env |
| `creditTransactions.emulator.test.ts` | emulador | dois pedidos simultâneos da marca: só um `true`; volta a valer por compra e por devolução; compra pequena não libera |
| `entityPlanLimit.emulator.test.ts` | emulador | duas criações simultâneas devolvem totais diferentes e em sequência; duas marcas simultâneas: só uma avisa |
| `entityImport.emulator.test.ts` e `entityBulk.emulator.test.ts` | emulador | `total` depois do lote |
| `apps/app/__tests__/notificationCopy.test.ts` | unitário | destino e nível dos dois tipos |
| `apps/app/__tests__/planGate.test.tsx` | componente | singular, plural e link de `PlanNearLimitNotice` |
| `apps/app/__tests__/entitiesListReadOnly.test.tsx` ou arquivo próprio | componente | 7, 8, 9 e 10 de 10; 2 de 3; sem limite; aviso e convite nunca juntos |
| `apps/app/__tests__/accountCreditsSection.test.tsx` | componente | baixo, negativo, sem env e quem nunca teve créditos |

O emulador se justifica nas corridas: um dublê da transação não reproduz a contenção do Firestore.

Testes existentes que precisam de ajuste:

- **Forma da resposta.** Os dublês de `createInOrganizationWithinLimit` passam a devolver `{ record, total }`
  (`entitiesRoutePlanLimit`, `entitiesRouteCredits`, `attachmentRoutes`); os de restauração devolvem objeto com `status`
  (`entitiesRouteRestore`) ou `{ result, total }` (`entitiesRouteBulk`). No emulador, `entityPlanLimit`, `entityBulk` e
  `entityImport` leem os formatos antigos.
- **Módulos novos carregados.** As rotas passam a alcançar `notification.repository` e
  `organization-member.repository`, que abrem o Firebase Admin. Simule `@/(shared)/lib/plan-limit-notice` nos testes das
  quatro rotas de `entity` e `@/(shared)/lib/notifications` nos que carregam `lib/credits` de verdade, entre eles
  `aiGenerationsRoute`, `entitiesUsageRoute` e `credits`. O `credits.test.ts` e o `paymentsCreditsRoute.test.ts` também
  precisam simular `@/env`; o segundo, `@/(shared)/lib/billing`.

A lista veio de busca nos testes, sem executá-los. O typecheck e a suíte mostram o que faltar.

## 14. Fatias de implementação

Cada fatia compila sozinha depois que a primeira entra.

| # | Fatia | Arquivos principais | Commits |
|---|---|---|---|
| 1 | Contrato, textos e destino das notificações | `packages/sdk`, `packages/internationalization`, `apps/app/shared/lib/notifications.ts`, `notificationCopy.test.ts` | `sdk`, `internationalization`, `app` |
| 2 | Transações devolvem `total` | `base.repository.ts`, `entity.repository.ts`, `feedback.repository.ts`, as quatro rotas e testes | `api` |
| 3 | Aviso de 80% na API | `plan-limit-notice-state.ts`, `plan-limit-notice.ts`, `organization-member.repository.ts`, as quatro rotas e testes | `api` |
| 4 | Saldo baixo na API | `env.ts`, `credits.ts`, `credit.repository.ts`, `purchase.repository.ts`, rota de saldo, importação e testes | `api` |
| 5 | Aviso na listagem | `PlanGate.tsx`, `EntitiesListClient.tsx` e testes | `app` |
| 6 | Dica na aba de cobrança | `AccountCreditsSection.tsx` e testes | `app` |
| 7 | Env nas ferramentas e documentação | `.env.example`, `scripts/env-doctor`, `scripts/vercel-provision`, `docs/` | `api`, `chore`, `docs` |

O campo `low` do SDK é obrigatório, mas a rota só ganha `satisfies` na fatia 4, então a fatia 1 não quebra o typecheck
da API. Os textos novos entram na fatia 1 porque `notificationPresentation` e o teste de paridade exigem os tipos e a
copy juntos.

## 15. O que o `/test` precisa percorrer

**Preparação.** Emulador, modo `subscription`, chaves da Stripe de teste preenchidas para `isBillingEnabled()` responder
verdadeiro, `ENTITY_FREE_LIMIT=10`, `ENTITY_CREDIT_COST=5`, `CREDITS_LOW_BALANCE=10`. O saldo se produz gravando
`creditBalance/{profileId}` no emulador. Para os 30 dias, recue `planLimitNotices.entity.notifiedAt`.

| Fluxo | Como produzir | O que observar |
|---|---|---|
| Listagem de 7 a 10 itens | criar um por vez | nada em 7; "Faltam 2" em 8; "Falta 1" em 9; convite em 10 |
| Sino | oitavo e nono itens | uma notificação só; o clique abre a aba de cobrança |
| Desfazer exclusão | excluir de 8 para 7 e desfazer | tela volta ao aviso; sino não repete |
| Importar 3 linhas com 7 itens | CSV | um aviso, e a tela vai para o convite |
| Saldo | 17 créditos, criar três itens | 12 sem aviso; 7 com aviso; 2 sem outro |
| Limite 3 | `ENTITY_FREE_LIMIT=3` | nenhum aviso antes do convite |
| Modo `simple` | `NEXT_PUBLIC_PRODUCT_MODE=simple` | nenhuma diferença |
| Personificação | admin abre a conta | estado visível, botões travados, nenhuma notificação nova |

Veja a listagem com aviso, a aba de cobrança com saldo baixo e o sino em claro e escuro, em 390 px e 1440 px, nos três
idiomas. Rode `/impeccable audit` na listagem e na aba de cobrança.

**Sem infra não dá para verificar:** compra real de pacote que faz o aviso voltar a valer, assinatura real que remove o
teto e geração com IA de um provedor real. O emulador e os testes de rota cobrem a regra; o fluxo com a Stripe fica como
não verificado.

## 16. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Aviso na listagem a partir de 80%**
  Num plano com limite 10, a listagem não mostra aviso com 7 itens. Com 8, mostra que faltam 2 itens e o link "Ver
  planos"; com 9, mostra "Falta 1 item", no singular. Criar e importar continuam disponíveis nos dois casos.

- [ ] **Convite no limite atingido**
  Com 10 de 10, o aviso some e o convite atual aparece com criar e importar travados. Os dois nunca aparecem juntos. A
  API continua respondendo 403 `PLAN_LIMIT_REACHED` a quem tentar criar.

- [ ] **Uma notificação ao cruzar**
  O oitavo item de um limite 10 gera uma notificação para quem o criou. O nono e o décimo não geram outra, e recarregar
  a página ou repetir a requisição de listagem também não.

- [ ] **Restaurar conta como criar**
  Restaurar um item, sozinho ou em lote, que leve o uso de 7 para 8 gera o aviso se a pessoa ainda não foi avisada.
  Restaurar um item que já está ativo não gera nada. A resposta do lote continua só com `applied` e `changedIds`.

- [ ] **Importação que salta a faixa**
  Importar linhas que levam o uso de 70% a 100% gera uma notificação. Reenviar o mesmo pedaço, com o mesmo `importId`,
  não gera outra. Um arquivo recusado por limite ou por créditos não gera nada.

- [ ] **Volta a valer depois de uma queda**
  Com o último aviso há 30 dias ou mais, cair para 7 itens e voltar a 8 gera um novo aviso. Dentro dos 30 dias não gera,
  e a queda fica registrada: o primeiro item criado com uso em 80% ou mais, depois de completar 30 dias, avisa.

- [ ] **Volta a valer depois de o limite mudar**
  Quem foi avisado com limite 20 e passa a ter limite 10 recebe um novo aviso ao criar um item em 80% ou mais, desde que
  o último aviso tenha 30 dias. Antes disso, só a tela mostra o estado.

- [ ] **Limite menor que 5**
  Com limite 3, a listagem e o sino não mostram aviso com 1, 2 ou 3 itens. O único elemento é o convite de limite
  atingido. O mesmo vale para limites 0, 1 e 4.

- [ ] **Sem limite, sem cobrança e modo `simple`**
  Assinante sem teto, fork com `ENTITY_FREE_LIMIT` vazia, cobrança desligada e modo `simple` não veem aviso nem recebem
  notificação. As respostas de criar, restaurar e importar são as mesmas de antes.

- [ ] **Membros com planos diferentes**
  Na mesma organização com 8 itens, o membro de limite 10 é avisado ao criar, e o assinante sem limite não é. O dono não
  recebe o aviso de outro membro. A notificação de uma pessoa nunca aparece para outra.

- [ ] **Saldo baixo ao debitar**
  Com mínimo 10, o débito que leva o saldo de 12 para 7 gera uma notificação. O débito seguinte não gera outra. Saldo
  exatamente igual a 10 não conta como baixo.

- [ ] **Débito devolvido não avisa**
  Se a ação falha ou responde que não aconteceu, o débito volta e nenhuma notificação sai, inclusive quando a geração com
  IA falha antes do primeiro texto. Uma ação que valeu ao mesmo tempo e deixou o saldo baixo ainda avisa.

- [ ] **Saldo baixo na importação**
  A importação que debita dentro da própria transação também avisa quando deixa o saldo abaixo do mínimo. Lote repetido
  sem registro novo não avisa.

- [ ] **Saldo volta a valer**
  Depois de uma compra que leva o saldo ao mínimo ou acima dele, o próximo cruzamento avisa de novo. Uma compra que ainda
  deixa o saldo abaixo do mínimo não libera outro aviso.

- [ ] **Aba de cobrança**
  Com saldo baixo, a seção de créditos mostra a dica acima dos pacotes. Com saldo negativo, mostra só a dica atual. Quem
  nunca teve créditos não vê a dica, mesmo com saldo 0.

- [ ] **Variável vazia ou inválida**
  `CREDITS_LOW_BALANCE` vazia, `0`, negativa, `2.5` ou `abc` desliga o aviso de créditos. A API sobe normalmente, e
  `GET /payments/credits` responde `low: false`.

- [ ] **Falha ao avisar**
  Se o Firestore recusar a marca ou a notificação, criar responde 201, restaurar e importar respondem 200 e o débito não
  é devolvido. O erro aparece no log só com o nome, sem caminho de documento nem conteúdo.

- [ ] **Criações simultâneas**
  Duas criações que saem de 7 itens ao mesmo tempo geram uma notificação, qualquer que seja a ordem. Duplo clique no
  botão de salvar não gera dois avisos.

- [ ] **Destino da notificação**
  Clicar em qualquer um dos dois avisos abre `/{locale}/account?tab=billing` no idioma atual. O aviso aparece com ícone
  de atenção.

- [ ] **Personificação**
  O admin personificando vê na listagem e na aba de cobrança o mesmo estado da pessoa. Tentar criar responde 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, sem gerar notificação para ninguém.

- [ ] **Idiomas, temas e tela estreita**
  Aviso, dica e notificações aparecem em português, inglês e espanhol, com singular e plural certos. Em 390 px o texto
  não corta e o link continua clicável, nos temas claro e escuro.

- [ ] **Falha ao ler o uso ou o saldo**
  Se `GET /entities/usage` falhar, a listagem funciona sem aviso. Se `GET /payments/credits` falhar, a seção mostra o
  erro de saldo com "Tentar de novo" e não mostra a dica.

## 17. Decisões tomadas

Nenhuma linha de `.claude/cycle-policy.md` cobre essas escolhas, fora a de string vazia.

| # | Decisão | Regra | Produto | Alternativa descartada |
|---|---|---|---|---|
| 1 | "Uma vez por mês" são 30 dias desde o último aviso, por pessoa, organização e recurso | spec | sim | mês de calendário: permite avisos em dias seguidos na virada |
| 2 | O teto mensal vale também quando o limite muda | spec | sim | avisar na hora a cada mudança de limite |
| 3 | Quem já está em 80% ou mais e nunca foi avisado recebe o aviso no próximo item criado | least_impact | sim | só avisar no cruzamento exato |
| 4 | Estado do aviso de 80% em `organizationMember` | least_impact | não | coleção nova, que pediria passo de expurgo; `dedupeKey`, que some com a TTL |
| 5 | As transações devolvem a contagem | repo_pattern | não | contar de novo depois da gravação |
| 6 | O aviso de créditos olha o saldo atual e uma marca no documento de saldo | spec | não | comparar antes e depois do débito, que perde aviso em ações simultâneas |
| 7 | Env `CREDITS_LOW_BALANCE`, inteiro a partir de 1; vazia ou malformada desliga | policy | não | recusar o boot com valor malformado |
| 8 | O DTO leva `low: boolean`, e a tela não mostra o mínimo | least_impact | não | enviar o número e repetir a regra no app |
| 9 | Notificações sem parâmetros, com "80% ou mais" no texto | least_impact | sim | "8 de 10", que envelhece no sino e pede plural nos 3 idiomas |
| 10 | Aviso da listagem é um `Alert`, no lugar do convite | repo_pattern | sim | reaproveitar o cartão do convite, que se confundiria com o bloqueio |
| 11 | Quem nunca teve créditos não vê a dica de saldo baixo | least_impact | sim | mostrar para todo saldo abaixo do mínimo |
| 12 | Estorno que derruba o saldo não gera notificação | spec | sim | avisar também no webhook de estorno |
| 13 | Fork é orientado a usar mínimo igual ou maior que a ação mais cara | least_impact | não | validar a relação entre as variáveis |

## 18. Riscos

- `createWithinLimit` e `restoreWithinLimit` mudam de retorno. Fork com repositório próprio sobre eles vê erro de
  typecheck, e o changelog precisa avisar.
- `chargeCredits` passa a gravar depois da ação. Se o aviso lançasse erro, o débito seria devolvido; há teste para isso.
- Na geração com IA, o primeiro débito que deixa o saldo baixo espera a gravação do aviso antes de abrir o stream. O
  atraso não foi medido.
- Com `CREDITS_LOW_BALANCE` desligada e religada, a marca antiga pode suprimir um aviso até o saldo voltar ao mínimo.

## 19. Infraestrutura

- Opcional: definir `CREDITS_LOW_BALANCE` na `apps/api` da Vercel para ligar o aviso de créditos.
- Nenhum índice, regra, webhook, cron ou backfill. O aviso de 80% funciona com o limite que o fork já declara.
- Reverter é desfazer o commit. Os dois campos gravados ficam sem uso e não atrapalham.

## Perguntas em aberto

Nenhuma que impeça a implementação. As linhas de produto da seção 17 podem ser revistas; a de maior efeito é a 3, que
manda um aviso a quem já estava em 80% ou mais quando o recurso entrar no ar.

## Referências não lidas

As páginas da Vercel e da Stripe citadas na spec não foram abertas. A spec já as usa como evidência de mercado, e nada
neste plano depende delas.

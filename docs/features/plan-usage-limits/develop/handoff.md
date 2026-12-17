# Handoff do develop: limites numéricos por plano

Plano: `analyze/plan.md`. Rodada autônoma (`/cycle`). Nada commitado, nenhuma branch criada.

## Blueprint → arquivos

| Item | Arquivos |
|------|----------|
| 10.1 Contrato | novo `packages/sdk/src/types/payments/plan-limit.ts` (`PlanUsageDTO`, `PLAN_LIMIT_REACHED`); `types/payments/index.ts` (+1 linha); `actions/entity/action.ts` (`usage()`) |
| 4.1 Mapa e resolvedor | novo `apps/api/(shared)/lib/plan-limits.ts` (`ResourceLimits`, `planLimits`, `planLimitFor`, `resolvePlanLimit`); `plan-access.ts` exporta `PlanHolder` |
| 4.2 Env da demonstração | `apps/api/env.ts` (`ENTITY_FREE_LIMIT` em `server` + `runtimeEnv` com `\|\| undefined`); `entity-plan.ts` (`entityFreeLimit`); `apps/api/.env.example` |
| 4.3 Repositório | `base.repository.ts` (`stampNew`, `toCreatedDTO` extraídos do `create`; `createWithinLimit`, `restoreWithinLimit` protegidos); `entity.repository.ts` (`countActiveInOrganization`, `createInOrganizationWithinLimit`, `restoreInOrganizationWithinLimit`, escopo privado `activeInOrganization`) |
| 4.4 Rotas | `entities/route.ts` (POST com teto), `entities/[id]/restore/route.ts`, nova `entities/usage/route.ts` |
| 5.1 Dados (app) | `queryKeys.ts` (`entities.usage`); novo `(hooks)/useEntityUsage.tsx`; `useEntityCrud.tsx` (invalida `usage` em criar, restaurar, excluir); `(home)/page.tsx` (prefetch do uso no mesmo `Promise.all` da lista) |
| 5.2 / 5.3 Lista e convite | `EntitiesListClient.tsx` (descrição "x de y", `AddButton` desabilitado no teto, `PlanGateInvite`); `PlanGate.tsx` (exporta `PlanGateInvite`, aceita `PLAN_LIMIT_REACHED`) |
| 5.5 i18n | `translations/apps/app/shared/index.ts` (`planGate.limitReached`), `translations/apps/app/pages/common/entities.ts` (`list.usage`), `translations/packages/shared/utils.ts` (`apiErrors.PLAN_LIMIT_REACHED`) |
| 10.5 Documentação | `docs/PAYMENTS.md` (seção "Limites por plano", linha da tabela de peças, "Fora do corte"); `docs/PRE-PRODUCTION.md` (item opcional da demonstração) |
| 7 Testes | novos `apps/api/__tests__/planLimits.test.ts`, `entitiesRoutePlanLimit.test.ts`, `entitiesUsageRoute.test.ts`, `entityPlanLimit.emulator.test.ts`; ampliados `entityPlanEnv.test.ts`, `entitiesRouteRestore.test.ts`, `apps/app/__tests__/entitiesListReadOnly.test.tsx` |

## Contrato

- `PlanUsageDTO` e `PLAN_LIMIT_REACHED` novos, exportados pelo barril `@repo/sdk/src/types`. Consumidores: a
  rota `GET /entities/usage`, as rotas de criar e restaurar `entity`, o `useEntityUsage`, o
  `EntitiesListClient` e o `PlanGate`.
- `EntityActions.usage()` novo. O `Client` não mudou (a action já estava registrada).
- `PlanHolder` passou a ser exportado de `plan-access.ts`. Nenhum consumidor existente muda.
- `BaseRepository.create` foi reescrito em cima de `stampNew`/`toCreatedDTO`, sem mudar o resultado. Todo
  repositório que herda dele passa por ali; a suíte de emulador inteira passou depois da mudança (ver Validação).

## Códigos de erro novos

`PLAN_LIMIT_REACHED` (403), em `apiErrors` nos três idiomas. Paridade conferida pelo teste do pacote.

## Desvios em relação ao plano

1. **Teste de componente no arquivo existente.** O plano previa `apps/app/__tests__/entitiesListUsage.test.tsx`.
   Os cenários entraram como um `describe` novo em `entitiesListReadOnly.test.tsx`, que já monta o
   `EntitiesListClient` com os mesmos mocks (~120 linhas). Esse arquivo precisava de qualquer forma do mock do
   `useEntityUsage`, senão quebrava sem `QueryClient`.
2. **Restore: registro já ativo responde antes de olhar o teto.** O blueprint calculava o teto antes do
   `if (existing.deletedAt !== null)`; aqui o retorno 200 do registro ativo vem primeiro, então o teto (e a
   leitura do perfil) só é resolvido quando há algo a restaurar. O comportamento externo é o mesmo.
3. **Mutação no teste de emulador.** Não estava no plano. Para conferir que o teste de corrida pega a falha,
   troquei por um momento `tx.get(scope.count())` por `scope.count().get()` (contagem fora da transação): o
   teste caiu na rodada 0 com as duas criações aceitas. O arquivo foi restaurado e `grep -c
   "tx.get(scope.count())"` devolveu 2. O plano B (`tx.get(scope.select())`) não foi necessário.

Nenhuma decisão consolidada do plano foi reaberta.

## Atalhos deliberados

- **Contagem por agregação a cada criação com teto.** Uma agregação `count()` a mais por criação, dentro da
  transação. Vale enquanto a criação não for frequente num escopo grande; o gatilho para um documento-contador
  está escrito no `PAYMENTS.md`.
- **`/entities/create` não é bloqueada antes do envio.** Quem abre a URL direto preenche o formulário e recebe
  o 403 traduzido no toast. Atualizar se o `/test` achar o caminho relevante (pergunta 5 do plano).

## Tela ou componente novo

Nenhum. A mudança reaproveita `PageHeader`, `AddButton` e o `Card` do `PlanGate`, então o `hallmark` não
rodou, como o plano previa. `sloplint` rodou mesmo assim nos dois `.tsx` alterados:

```
node .claude/skills/hallmark/scripts/sloplint.mjs EntitiesListClient.tsx PlanGate.tsx --scope component
sloplint: clean. 0 FAIL, 0 REFLEX, 0 WARN across 2 file(s).
```

## Skills de design

- `ponytail` (full): carregada. Deu o reaproveitamento do `countQuery`, do `PlanGate` e do arquivo de teste
  existente.
- `i18n-sync`: carregada; quatro chaves nos três idiomas.
- `hallmark`: não rodou, não há tela nem componente novo. Só o `sloplint`, acima.
- `anti-ui-slop`, `emil-design-eng`, `break-ui`, `web-design-guidelines`, `thinkui-anti-slop`: **não foram
  carregadas** nesta rodada autônoma. Conferi à mão o que elas cobrariam no diff: os números do uso vão em
  `tabular-nums`; o texto em es ("3 de 3 entidades en tu plan") cabe no `max-w-2xl text-pretty` da descrição
  do `PageHeader`; depois de um rebaixamento o uso pode passar do teto ("100 de 3"), e a regra `used >= limit`
  mostra o convite. Nenhuma dessas conferências tem medição. O `/test` precisa medir em 390 px.
- Movimento (`find-animation-opportunities`, `animate` e as demais): puladas, porque o diff não tem animação.
- `ask-sonner`: pulada, nenhum toast novo. O 403 sai pelo `errorAlert` que já existe.
- `pick-ui-library`, `mobile-native`: puladas, sem biblioteca nova e sem gesto ou toque novo.

## Arquivos que outras features da rodada também tocaram

Edições localizadas, somadas às que já estavam no working tree:

- `apps/api/env.ts`: só a entrada `ENTITY_FREE_LIMIT` (bloco `server` e `runtimeEnv`). As entradas
  `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED`/`NEXT_PUBLIC_WEB_URL` são da `prelaunch-waitlist`.
- `apps/api/.env.example`: o bloco `ENTITY_FREE_LIMIT`, logo depois de `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE`.
- `apps/app/shared/lib/queryKeys.ts`: a linha `entities.usage`. O bloco `waitlist` é da outra feature.
- `packages/internationalization/translations/packages/shared/utils.ts`: as três linhas
  `PLAN_LIMIT_REACHED`, depois de `PLAN_FEATURE_REQUIRED`.
- `docs/PRE-PRODUCTION.md`: o item `ENTITY_FREE_LIMIT`, depois do item de `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE`.
- `packages/sdk/src/types/index.ts` e `packages/sdk/src/client/index.ts`: **não** foram tocados por esta feature.

Na hora de montar os commits, esses arquivos pedem `git add -p`.

## Decisões em aberto

Nenhuma bloqueou a implementação. As sete perguntas do plano seguem com as opções adotadas lá.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | `Checked 1430 files`, sem erro |
| `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/sdk` | 3/3 ok |
| `pnpm turbo run test --filter=api --filter=app` | api 174 arquivos / 2676 testes; app 203 / 1809; tudo passa |
| `pnpm --filter @repo/internationalization test` | 8 arquivos / 74 testes (paridade inclusa) |
| suíte de emulador inteira (`vitest.emulator.config.mts`) | 17 arquivos / 368 testes passam, incluindo os 4 de `entityPlanLimit.emulator.test.ts` |

Sobre o emulador: a porta 8080 estava ocupada por um emulador de outro worktree (PID 29249), que não foi
tocado. A suíte rodou por `firebase emulators:exec` com JDK 21 e um `firebase.json` temporário no scratchpad
(Firestore 8180, Storage 9299, hub 4410, logging 4510, UI desligada), mais uma config Vitest temporária que só
trocava `FIRESTORE_EMULATOR_HOST`/`FIREBASE_STORAGE_EMULATOR_HOST`. Os dois arquivos temporários e o
`firestore-debug.log` foram apagados. O `pnpm --filter api test:emulator` padrão, na 8080, não foi rodado.

Não houve smoke: nenhum app foi subido.

## A verificar no `/test`

- Os fluxos 1 a 6 da seção 8 do plano. Nenhum foi percorrido. Os fluxos 1, 2, 3, 5 e 6 exigem cobrança ligada
  (chave de teste da Stripe + `NEXT_PUBLIC_APP_URL` na API) e `ENTITY_FREE_LIMIT="3"`; sem a chave, ficam 🔒.
- Fluxo 4, modo degradado: `GET /entities/usage` com a env vazia responde `{ limit: null, used: null }`.
  Medido só em teste de rota com mock (`entitiesUsageRoute.test.ts`); falta a chamada real
  (`curl -i localhost:3002/entities/usage` com cookie de sessão).
- O texto em es no cabeçalho, a 390 px, sem quebra feia; o convite acima da tabela em light e dark.
- A recusa de `/entities/create` aberta pela URL no teto: o toast traduzido de `PLAN_LIMIT_REACHED` nos três
  idiomas.
- O prefetch RSC do uso: a descrição "x de y" aparece sem piscar no primeiro paint (instrumento: HTML do SSR
  contém o texto).
- Excluir no teto e desfazer pelo toast: volta a "3 de 3" (fluxo 5). A invalidação do `usage` em criar,
  excluir e restaurar só foi conferida lendo o código.

## Lacunas de teste conhecidas

- O `useEntityUsage` e a invalidação no `useEntityCrud` não têm teste próprio; a lista mocka o hook.
- `(home)/page.tsx` (prefetch) sem teste, como antes.
- O emulador prova a corrida criar × criar e criar × restaurar. Restaurar × restaurar não tem teste; usa o
  mesmo `tx.get(scope.count())`.

# Aviso antes de bater no limite do plano: handoff do develop

As sete fatias do plano estão implementadas. Nada foi commitado.

## Blueprint e arquivos

`A/` é `apps/api/`, `P/` é `apps/app/app/[locale]/(authenticated)/(common)/(pages)/`.

| Fatia | Arquivos |
|---|---|
| 1. Contrato | `packages/sdk/src/types/notification/notification.ts`, `types/payments/{plan-limit,credits}.ts`, `packages/sdk/__tests__/planLimit.test.ts` (novo) |
| 1. Textos | `packages/internationalization/translations/apps/app/{shared/index,shared/notifications,pages/common/account}.ts` |
| 1. Destino das notificações | `apps/app/shared/lib/notifications.ts`, `apps/app/__tests__/notificationCopy.test.ts` |
| 2. Transações devolvem `total` | `A/(shared)/repositories/{base,entity,feedback}.repository.ts` e as quatro rotas de `entity` |
| 3. Aviso de 80% | `A/(shared)/lib/{plan-limit-notice,plan-limit-notice-state}.ts` (novos), `repositories/organization-member.repository.ts`, rotas `entities`, `[id]/restore`, `bulk/restore`, `import` |
| 4. Saldo baixo | `A/env.ts`, `(shared)/lib/credits.ts`, `repositories/{credit,purchase}.repository.ts`, rotas `payments/credits` e `entities/import` |
| 5. Aviso na listagem | `apps/app/shared/components/ui/PlanGate.tsx`, `P/entities/(pages)/(home)/EntitiesListClient.tsx` |
| 6. Dica na cobrança | `P/account/(components)/AccountCreditsSection.tsx` |
| 7. Env e documentação | `A/.env.example`, `scripts/env-doctor/rules.mjs`, `scripts/vercel-provision/{variables.mjs,.env.example,__tests__/variables.test.mjs}`, `docs/{PAYMENTS,FORKING,PRE-PRODUCTION,ROPA}.md` |

Testes novos na API: `planLimitNotice.test.ts` e `planLimitNoticeState.test.ts`. Os demais arquivos em
`A/__tests__` e `apps/app/__tests__` foram ajustados.

## Contrato

- `NOTIFICATION_TYPES` ganhou `planLimitNear` e `creditBalanceLow`, sem parâmetros.
- `isNearPlanLimit(usage)` novo no SDK; consome a API (`plan-limit-notice.ts`) e a listagem.
- `CreditBalanceDTO.low` é obrigatório; só `GET /payments/credits` monta o DTO.
- `createWithinLimit` devolve `{ record, total } | null` e `restoreWithinLimit` devolve `{ status, total? }`.
  `feedbackRepository.createForToday` manteve a assinatura.
- `restoreBulkInOrganization` devolve `{ result, total }`; a resposta HTTP não mudou.
- `StagedCreditEntry.currentBalance` virou `balanceSnap`.

Nenhum `error.code` novo, então `apiErrors` não mudou.

O `CHANGELOG.md` (no `/spec --close`) precisa avisar o fork sobre três coisas: a variável opcional
`CREDITS_LOW_BALANCE`, o campo obrigatório `low` e o novo retorno de `createWithinLimit` e
`restoreWithinLimit`.

## Desvios e decisões

| Decisão | Regra | Visível |
|---|---|---|
| A listagem calcula o restante em `itemsLeftNearLimit` e esconde o aviso quando ele é zero ou menos | padrão do repo | não |
| O link do aviso ganhou `hit-area`, porque o botão `sm` tem 32 px de altura | padrão do repo | não (só alvo de toque) |
| `claimLowBalanceNotice` recusa quando o documento de saldo não existe, para não recriar o de uma conta expurgada | menor impacto | não |
| O teste de recusa em `attachmentRoutes` passou a usar o caminho com limite, o único em que o repositório real responde `null` | menor impacto | não |
| Os testes de emulador rodaram nas portas 18461 e 18462, porque outro processo ocupava a 8080 | menor impacto | não |

As decisões de produto são as da seção 17 do plano, sem mudança.

## Atalhos deliberados

Nenhum além dos limites já descritos no plano:

- A queda de uso só é registrada quando a própria pessoa cria ou restaura.
- Quem passa por um plano sem teto e volta ao mesmo limite não registra a mudança.
- Desligar e religar `CREDITS_LOW_BALANCE` pode segurar um aviso até o saldo voltar ao mínimo.
- Duas criações fora de ordem podem deixar `rearmed: true` sem queda real, o que rende um aviso extra depois de
  30 dias.

## Componente novo (hallmark, escopo de componente)

`PlanNearLimitNotice`, com `docs/DESIGN.md` como sistema travado.

- Forma: `Alert` com `role="status"`, o mesmo molde do aviso da importação.
- Ícone: `TriangleAlertIcon` em `text-warning`.
- Ação: um link `outline` `sm` para a aba de cobrança.
- Movimento: nenhum.
- `sloplint`: 0 FAIL, 0 REFLEX, 0 WARN nos três `.tsx` tocados (escopo `component`, sem `--render`).

## Skills de design

| Skill | O que houve |
|---|---|
| `hallmark` | rodou; resultado acima |
| `anti-ui-slop` | lido o `SKILL.md`, sem os playbooks; nada mudou |
| `thinkui-anti-slop` | lido o `SKILL.md`; sem chave, o passo de evidência foi pulado |
| `web-design-guidelines` | regras conferidas por leitura nos três arquivos; nada mudou |
| `emil-design-eng` | conferido só o estado de press, que `buttonVariants` já traz (`pressable`) |
| `break-ui` | pior caso avaliado por leitura, sem o toggle de dados; nada mudou |
| `mobile-native` | não carregada; o alvo de toque foi tratado com `hit-area` |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | puladas: a forma veio de componentes existentes, sem direção visual a explorar |
| `thinkui` | pulada: sem chave |
| skills de movimento | puladas: o diff não anima nada |
| `ask-sonner`, `pick-ui-library` | puladas: sem toast novo e sem biblioteca nova |

Gate da seção 5 do `DESIGN.md`:

1. Específico: o texto fala do limite do plano deste produto; o formato é o `Alert` do painel (leitura).
2. Evidência: nenhuma tela externa consultada.
3. Estados: faixas 7 a 10 e saldo baixo, negativo e sem histórico cobertos por teste de componente; nada visto
   renderizado.
4. Conteúdo: nenhum nome ou número de exemplo no markup (leitura).
5. Hierarquia: a tabela continua sendo o elemento principal; a verificar no `/test`.
6. Limites: nada foi renderizado.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm check` | 1966 arquivos, sem erro |
| `pnpm --filter <api, app, web, @repo/sdk, @repo/internationalization> typecheck` | sem erro |
| `pnpm --filter api test` | 247 arquivos, 3531 testes |
| `pnpm --filter app test` | 264 arquivos, 2280 testes; depois do `hit-area`, `planGate` e `entitiesListReadOnly` de novo (31) |
| `pnpm --filter @repo/sdk test` | 16 arquivos, 74 testes |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |
| `pnpm test:scripts` | 205 testes |
| Emulador (JDK 21, `firebase emulators:exec`, config temporária já removida) | 29 arquivos, 569 testes |

Não rodaram: a linha única do CI (`pnpm turbo run lint typecheck test test:emulator`), o build, o `env:doctor` e
smoke no navegador.

## A verificar no `/test`

Preparação e roteiro na seção 15 do plano. Nada abaixo foi medido no app rodando.

- Limite 10: nada em 7, "Faltam 2" em 8, "Falta 1" em 9, convite em 10.
- Uma notificação só no sino entre o oitavo e o nono item, e o clique abre a aba de cobrança.
- Desfazer exclusão e importar um CSV que salte de 7 para 10.
- Saldo 17 e custo 5: sem aviso em 12, aviso em 7, nada de novo em 2.
- A dica da aba de cobrança aparece sem recarregar depois de criar um item. O `useEntityCrud` invalida
  `payments.credits()`; os caminhos de importação e de IA não foram conferidos.
- Limite 3, modo `simple` e personificação sem diferença ou escrita nova.
- Claro e escuro, 390 px e 1440 px, três idiomas: contraste de `text-warning`, título em espanhol sem corte pelo
  `line-clamp-1` e alvo de toque do link.
- `/impeccable audit` na listagem e na aba de cobrança.

## Pendências e lacunas

- Infra, opcional: `CREDITS_LOW_BALANCE` na `apps/api` da Vercel. Sem ela só o aviso de 80% funciona.
- A exportação da conta não leva `planLimitNotices` nem `lowBalanceNoticeBelow` (leitura de `account-export.ts`).
  O `ROPA.md` passou a citar os dois campos; incluir ou não na exportação fica para o `/review`.
- Compra real na Stripe, assinatura que remove o teto e geração com IA de provedor real não têm como ser
  verificadas sem infra.

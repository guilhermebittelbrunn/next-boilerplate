# Aviso antes de bater no limite do plano: revisão

Veredito: aprovada com correções. Nenhum achado bloqueante. As correções são duas passagens de `docs/PAYMENTS.md`; o
código de produção não mudou nesta etapa.

Escopo: `git diff origin/main...HEAD` (63 arquivos), por leitura. O app não subiu e a suíte da API e da app não rodou.

## Branch

`feat/usage-limit-warnings`, definida pelo board e reutilizada. O nome passa no regex de validação. Sem `project`
porque o diff toca vários apps. Base: `origin/main`, já integrada, sem commit novo na `main` no momento da revisão.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `docs/PAYMENTS.md:614` | O texto dizia que a listagem "troca o convite por um aviso". O convite continua no teto; quem ganha aviso é a faixa de 80% até ele (`EntitiesListClient.tsx:346-351`) | corrigido |
| 🟡 | `apps/api/(shared)/repositories/credit.repository.ts:155` | A marca lê o saldo do momento, que inclui débitos ainda em andamento. Saldo 14, mínimo 10: a geração com IA reserva 5, um item de custo 1 deixa 8 e avisa, a geração falha e o saldo volta a 13. O débito devolvido não avisa por conta própria, mas pesou no aviso do outro, e a volta a 13 libera um segundo aviso | documentado em `PAYMENTS.md`; corrigir exigiria rastrear reservas em aberto |
| 🟢 | `credit.repository.ts:163` | A marca guarda o mínimo da época. Fork que baixa `CREDITS_LOW_BALANCE` de 50 para 10 não avisa quem já foi avisado até o saldo alcançar 50 | documentado em `PAYMENTS.md` |
| 🟢 | `apps/api/(shared)/lib/plan-limit-notice-state.ts:28` | Duas criações simultâneas saindo de 7, com a marca da segunda chegando antes, gravam `rearmed: true` sem queda real. Sai um aviso extra depois de 30 dias; o teto mensal continua valendo | aceito, já estava no handoff |
| 🟢 | `plan-limit-notice.ts:48`, `credits.ts:61` | A marca é gravada antes da notificação. Se só a segunda gravação falhar, o aviso se perde até a regra permitir outro. A ordem inversa poderia repetir o aviso | aceito |
| 🟢 | `scripts/env-doctor/diagnose.mjs:88-96` | O `env:doctor` confere o formato de `ENTITY_FREE_LIMIT` e `ENTITY_CREDIT_COST`, mas não o de `CREDITS_LOW_BALANCE`. Um valor como `10 créditos` desliga o aviso sem que ninguém note. `AI_CREDIT_COST` e `AI_DAILY_LIMIT` têm a mesma lacuna | aberto; cabe numa tarefa que cubra as três |

## O que foi conferido

- `createWithinLimit` devolve a contagem lida na própria transação mais um; `restoreWithinLimit` devolve `null` quando o
  registro já estava ativo; o lote usa `changedIds.length`, e a importação usa `created`. Em todos, `total - added` é o uso
  anterior, então saltos como 7 para 10 contam como cruzamento.
- Toda leitura vem antes da primeira escrita: `base.repository.ts` (`createManyOnce` chama `charge` depois de `getAll` e
  da contagem), `writeBulk`, `stageDebit`, `reverseDebit`, `applyTransition` e as duas marcas novas.
- Limite abaixo de 5 e limite nulo saem antes de qualquer leitura extra. O mesmo vale para `CREDITS_LOW_BALANCE` vazia
  e para cobrança desligada, o que inclui o modo `simple`.
- `notifyPlanLimitQuietly` roda depois do commit e fora do `chargeCredits`; `notifyLowCreditsQuietly` roda dentro dele e
  captura o erro da marca e o da notificação. Nenhum dos dois devolve débito nem muda o status da rota.
- `null` ou erro na ação devolve o débito sem chamar o aviso.
- `feedbackRepository.createForToday` manteve a assinatura. `updateWithAttachments` não foi tocado.
- Corte de MVP da spec: os quatro itens estão no código, e nada de "Fora do corte" entrou.
- O handoff deixou em aberto se a importação e a IA atualizam o saldo na tela. Atualizam: `useEntityImport.tsx:152` e
  `useAiGeneration.tsx:90` invalidam `payments.credits()`.
- O handoff responde o gate de 6 perguntas do `DESIGN.md`.

### Segurança

Skill `security-audit` em modo de orientação, restrita ao diff. Nenhum achado.

- O destinatário é sempre `ctx.subjectProfile.id`, resolvido no guard. Nenhum id vem do corpo da requisição.
- A marca de 80% confere `organizationId` dentro da transação. Quem trocou de organização no meio do caminho não recebe
  aviso da antiga, e o aceite de convite recria o documento sem a marca.
- Sob personificação, o guard recusa a escrita antes do handler, então nada é marcado nem notificado.
- O log leva só o nome do erro. `planLimitNotices` não passa pelo mapper, logo não chega a nenhum DTO.
- A exclusão da conta apaga os dois documentos, e `claimLowBalanceNotice` não recria o saldo de uma conta expurgada.

### Interface

`web-design-guidelines` e a seção 5.1 do checklist nos três `.tsx`: nenhum achado. O `sloplint` (escopo `component`)
deu 0 FAIL, 0 REFLEX e 0 WARN. O diff não tem movimento.

## Correções aplicadas

- `docs/PAYMENTS.md`, "Aviso antes do teto": descreve o aviso e o convite como estados diferentes da listagem.
- `docs/PAYMENTS.md`, "Saldo baixo": registra o efeito de uma ação em andamento e o de baixar o mínimo.

Nenhum teste precisou de ajuste.

## Raio de impacto

| Contrato | Consumidores |
|---|---|
| `createWithinLimit`, `restoreWithinLimit`, `createManyOnce` | `entity.repository.ts` e `feedback.repository.ts`. Todos ajustados. O gerador do `pnpm crud` não usa nenhum dos três |
| `restoreBulkInOrganization` | só a rota `entities/bulk/restore`; a resposta HTTP é a mesma |
| `StagedCreditEntry.balanceSnap` | `credit.repository.ts` e `purchase.repository.ts` |
| `CreditBalanceDTO.low` | `useFindCreditBalance` e `AccountCreditsSection`. API antiga com app nova responde sem o campo, e a tela trata como falso |
| `NOTIFICATION_TYPES` | `notificationPresentation` e a copy nos três idiomas. App antiga usa o texto de reserva |

Fork com repositório próprio sobre `createWithinLimit` ou `restoreWithinLimit` quebra no typecheck. O `CHANGELOG.md`
precisa avisar no `/spec --close`.

## Decisões

| Decisão | Regra | Produto |
|---|---|---|
| A exportação da conta não leva `planLimitNotices` nem `lowBalanceNoticeBelow`. As notificações, com tipo e data, já saem no arquivo, e marcas internas como `legacyClaimPending` e `weeklyDigest` também ficam de fora | `repo_pattern` | sim (privacidade) |
| Manter a leitura do saldo do momento na marca de saldo baixo e documentar o caso da ação em andamento | `least_impact` | não |
| Não incluir `CREDITS_LOW_BALANCE` na conferência de formato do `env:doctor` | `least_impact` | não |

## Verificar no `/test`

1. O oitavo item de um limite 10 gera uma notificação e o nono não gera outra. Repro: `ENTITY_FREE_LIMIT=10`, criar de 7
   a 10 e contar os documentos `planLimitNear` em `notification` a cada passo. O sino atualiza por intervalo, foco da
   janela ou navegação, então confira o documento antes de concluir que faltou aviso.
2. Débito que vale avisa e débito devolvido não. Repro: `CREDITS_LOW_BALANCE=10`, `ENTITY_CREDIT_COST=5`, saldo 17, três
   criações: nada em 12, aviso em 7, nada em 2. Depois, saldo 12 com a organização no teto: a criação é recusada, o saldo
   volta a 12 e nenhum aviso sai.
3. Importar três linhas com 7 itens gera um aviso só, e reenviar o mesmo `importId` não gera outro.
4. Excluir de 8 para 7 e desfazer não repete o aviso e grava `planLimitNotices.entity.rearmed: true`. Recuar
   `notifiedAt` 30 dias e criar mais um item avisa de novo.
5. A dica de saldo baixo aparece na aba de cobrança sem recarregar, depois de criar e depois de importar.
6. Limite 3, modo `simple` e personificação: nenhuma diferença na tela, nenhum documento novo em `notification` e nenhum
   campo novo em `organizationMember`.
7. Aviso e dica em claro e escuro, 390 px e 1440 px, nos três idiomas: contraste de `text-warning`, título inteiro
   apesar do `line-clamp-1` do `AlertTitle`, área de toque do link.
8. A tabela continua sendo o elemento principal da listagem com o aviso na tela (`/impeccable audit`).
9. Os números da suíte do handoff (API, app, SDK, scripts e emulador) não foram remedidos aqui.

## Lacunas de teste

O handoff não listava lacunas de teste. Abertas, as duas pequenas:

- `claimPlanLimitNotice` com o vínculo ausente ou de outra organização responde `false` e não grava. Nível: emulador, no
  `entityPlanLimit.emulator.test.ts`.
- `claimLowBalanceNotice` sem documento de saldo responde `false` e não cria o documento. Nível: emulador, no
  `creditTransactions.emulator.test.ts`.

## Gates

| Gate | Resultado |
|---|---|
| `pnpm --filter <api, app, web, @repo/sdk, @repo/internationalization> typecheck` | sem erro nos cinco |
| `pnpm check` | 1966 arquivos, sem erro |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |

Não rodaram: suítes da API, da app e do SDK, emulador, `test:scripts`, build e E2E. As skills `/code-review` e
`vercel-react-best-practices` também não rodaram; a leitura do diff foi feita à mão.

Varredura de segredo na pasta da feature: nenhuma senha, token, chave ou e-mail.

## Pendências

- Infra, opcional: `CREDITS_LOW_BALANCE` na `apps/api` da Vercel. Sem ela, só o aviso de 80% funciona.
- Compra real na Stripe, assinatura que remove o teto e geração com IA de provedor real continuam sem verificação.
- `specs/BACKLOG.md` ainda não cita esta spec. Fica para o `/spec --close`.

## Plano de commits

| # | Mensagem | Arquivos |
|---|---|---|
| 1 | `docs: clarify usage limit and low balance warnings` | `docs/PAYMENTS.md` |
| 2 | `docs(features): review usage-limit-warnings` | `docs/features/usage-limit-warnings/review/review.md`, `docs/features/usage-limit-warnings/STATE.md` |

Commits realizados:

- `57260ba9` `docs: clarify usage limit and low balance warnings`
- `docs(features): review usage-limit-warnings`, que contém este arquivo

Os dois vão para `origin/feat/usage-limit-warnings` no mesmo push, no fim desta etapa.

# Handoff: reagir quando o cliente contesta a cobrança no cartão

Implementado conforme `analyze/plan.md`. Nada foi commitado. Não houve smoke local nem renderização.

## Blueprint e arquivos

| Item | Arquivos |
|------|----------|
| 4.1 SDK | `packages/sdk/src/types/payments/purchase.ts`, `packages/sdk/src/types/notification/notification.ts` |
| 4.2 Eventos | `packages/payments/account-setup.ts` |
| 4.3 Estado puro | `apps/api/(shared)/lib/dispute-state.ts` (novo), `apps/api/(shared)/lib/purchase-state.ts` |
| 4.4 Repositório | `apps/api/(shared)/repositories/purchase.repository.ts` (`applyDispute`, `markDisputeNoticed`, coleção `purchaseDispute`), `user.repository.ts` (`listActiveAdminIds`) |
| 4.5 Handler | `apps/api/(shared)/lib/disputes.ts` (novo), `apps/api/(shared)/lib/payment-events.ts` |
| 4.6 Guard | as quatro rotas de `apps/api/app/(routes)/notifications/`, `apps/api/app/(guards)/common-panel.ts` (só o JSDoc) |
| 4.7 App | `shared/lib/billingStatus.ts`, `shared/lib/stripeDashboard.ts` (novo), `shared/lib/notifications.ts`, `shared/components/notifications/NotificationItem.tsx`, `app/[locale]/(authenticated)/(admin)/admin/layout.tsx` |
| 4.8 i18n | `translations/apps/app/pages/common/account.ts`, `translations/apps/app/shared/notifications.ts` |
| 4.9 Docs | `docs/PAYMENTS.md`, `PRE-PRODUCTION.md`, `FORKING.md`, `AUTH-PANEL.md`, `SECURITY.md`, `ROPA.md`, `review-checklist.md`, `apps/api/CLAUDE.md` |

## Contrato

- `PurchaseStatus` ganha `disputed`. Consomem: `purchase-state.ts`, `purchase.repository.ts`, `PURCHASE_STATUS_BADGE` e o
  dicionário `account.purchases.status`.
- `NotificationType` ganha `paymentDisputeOpened` e `paymentInquiryOpened`, com `amount`, `currency`, `respondBy`,
  `paymentId` e `livemode`. Consomem: `disputes.ts` e `apps/app/shared/lib/notifications.ts`.
- `describeNotification` passou a exigir um terceiro argumento, `{ locale, formatDateTime }`. O único chamador fora dos
  testes é `NotificationItem`.
- Nenhuma action do SDK mudou. Nenhum `error.code` novo, então `apiErrors` não mudou. Sem env nem dependência nova.

## Desvios do plano

- `PaymentDisputeParams` não é exportado: só é usado no próprio arquivo, e o `pnpm unused` o listava.
- `toDisputeSnapshot` devolve `null` quando a disputa não tem `payment_intent` nem `charge`; `reconcileDispute` registra
  `webhook-dispute-without-payment` e retorna.
- O título do item de aviso passou para `renderTitle`, com as classes do link em `TITLE_LINK_CLASSES`.

## Decisões tomadas aqui

Nenhuma de produto. Os valores `amount` e `deadline` são calculados em `describeNotification` para todo tipo de aviso;
os textos dos outros tipos não usam esses marcadores (`notificationCopy.test.ts`, 3 idiomas).

## Atalhos deliberados

- `markDisputeNoticed` grava fora da transação da disputa. Duas entregas simultâneas podem tentar o mesmo aviso, e o
  `dedupeKey` impede o segundo. Numa corrida entre consulta e disputa, a marca `inquiry` pode sobrescrever `dispute`; um
  evento posterior tentaria avisar de novo e o `dedupeKey` só o segura pelos 90 dias de retenção.
- Se a gravação do aviso falhar e a disputa encerrar antes da reentrega, o admin que faltou não é avisado: o evento antigo
  é ignorado e o status final não avisa.
- `listActiveAdminIds` não pagina. São N leituras e N escritas por disputa. Rever se o fork tiver dezenas de admins.

## Tela nova e design

Nenhuma tela nem componente novo, então `hallmark` não desenhou nada. Rodei só o `sloplint --scope component` em
`NotificationItem.tsx` e no layout do admin: 1 `FAIL` (26a) e 2 `REFLEX` (26b).

- 26a dispensado: o `focus-visible:ring-[3px]` existe, mas está na constante `TITLE_LINK_CLASSES`, que o lint não lê. A
  versão de `HEAD` do arquivo dá 0 `FAIL` com as mesmas classes escritas no JSX.
- 26b (`:active`, `:disabled`) já saía na versão de `HEAD`.

| Skill | Efeito |
|-------|--------|
| `ponytail` | nenhum componente, guard ou helper novo além dos do plano |
| `write-tests`, `i18n-sync` | testes e chaves descritos abaixo |
| `anti-ui-slop`, `emil-design-eng`, `mobile-native` | nenhuma mudança: o link novo repete o molde do link interno |
| `web-design-guidelines` | li `references/command.md` contra `NotificationItem.tsx`; nenhum achado que pedisse mudança |
| `break-ui` | usada como roteiro: valor e prazo ficam no começo do corpo, antes do `line-clamp-3`. O corte não foi medido |
| `thinkui-anti-slop` | sem chave, a etapa de evidência foi pulada. Gate abaixo |
| `humanizer` | este arquivo |

Puladas: as de animação (o diff não tem movimento), `ask-sonner` (sem toast), `pick-ui-library` (sem lib),
`frontend-design`, `ui-ux-pro-max` e `design-taste-frontend-v1` (sem tela nova).

Gate do `thinkui-anti-slop`: específico (o aviso traz valor, prazo e o link do pagamento); evidência (pulada); estados
(vazio, carregando e erro já são os de `NotificationsList`, não vistos); conteúdo (sem placeholder no markup); hierarquia
(o título do aviso; o ícone separa erro de atenção); limites (nada foi renderizado).

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run typecheck --filter=api --filter=app --filter=web --filter=@repo/sdk --filter=@repo/payments --filter=@repo/internationalization` | 6 de 6 |
| `pnpm check` | 2197 arquivos, sem erro |
| `pnpm unused` | saída 0 |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |
| `pnpm test:changed` (JDK 21) | saída 0; `api` 144 arquivos e 2397 testes, `app` 15 e 235, emulador relacionado 15 e 74 |
| `pnpm --filter api test:emulator` (JDK 21) | 37 arquivos, 680 testes |
| `sloplint` | ver acima |

O `java` padrão desta máquina é o 17, e o emulador recusa. Rodei com
`JAVA_HOME=$(/usr/libexec/java_home -v 21)`.

Não rodei `pnpm build`, `pnpm e2e`, `pnpm visual` nem os testes dos consumidores dos pacotes (`--consumers`).

## Comportamento e o teste que o mede

| Afirmação | Instrumento |
|-----------|-------------|
| Disputa aberta mantém acesso, `paidAt` e `createdAt`; ganha volta a `paid`; perdida vira `refunded` | `purchaseRepository.test.ts`, bloco `applyDispute` (fake em memória) |
| Disputa antes da compra, compra `pending` e duas disputas | mesmo bloco |
| Perder um pacote debita uma vez, inclusive na reentrega | `pacote: perder debita uma vez só` |
| Pagamento e perda simultâneos terminam `refunded` com saldo 0 | `purchaseTransactions.emulator.test.ts` |
| Os três eventos chegam a `applyDispute`; falha de aviso responde 500 sem marcar o evento | `paymentsWebhookRoute.test.ts` |
| Um aviso por admin, sem id nem valor no log | `disputes.test.ts` |
| Admin sem personificar lê e marca os próprios; 404 no de outro dono | `notificationsRoute.test.ts` |
| Personificação continua como antes | `notificationsRouteImpersonation.test.ts`, sem alteração, passou |
| Link externo com `target`, `rel` e texto de aba nova; id inválido vira texto | `notificationsBell.test.tsx`, `stripeDashboard.test.ts` |
| O layout do admin entrega o sino à `Navbar` | `adminAccountNavigation.test.tsx` |

## A verificar no `/test`

Estados sem Stripe: emulador, o pacote do seed (`pi_seed_pack_<créditos>`) e evento assinado localmente, como no §6 do
plano.

- Sino no `/admin` e em `/admin/users/[id]`: contagem, lista, "Carregar mais", marcar uma e todas.
- Selo "Em contestação" em `/account?tab=billing`, personificando e em `/admin/users/[id]`, claro e escuro.
- Valor e prazo antes do corte de três linhas em 360 px, nos três idiomas.
- Título com o ícone de link externo quebrando em duas linhas no popover estreito.
- Opção de desistir some com a compra `disputed` e o `POST /payments/withdrawals` responde 409
  `PAYMENTS_WITHDRAWAL_UNAVAILABLE`. Nenhum teste novo cobre; `listWithdrawable` filtra só `paid`.
- Comprar de novo o produto em disputa responde 409 `PAYMENTS_PURCHASE_ALREADY_OWNED`.
- Sair da personificação devolve a lista de avisos do admin, sem item da pessoa no cache.
- `/impeccable audit` no popover do sino no painel admin.

## Pendências

- Infra: marcar os três `charge.dispute.*` no endpoint de webhook existente e publicar a `apps/app` antes da `apps/api`
  (ou juntas). Está no item 12 do `PRE-PRODUCTION.md`.
- Sandbox da Stripe: roteiro no mesmo item. O formato do link do Dashboard, o evento da escalada de consulta e o efeito de
  `prevented` continuam sem confirmação.
- Lacuna de teste: desistência com compra `disputed` pela rota.

## Unidades de commit

1. `feat(sdk)`: os dois arquivos de tipos.
2. `feat(payments)`: `account-setup.ts`.
3. `feat(api)` acesso em disputa: `dispute-state.ts`, `purchase-state.ts`, `purchase.repository.ts`,
   `disputeState.test.ts`, `purchaseState.test.ts`, `purchaseRepository.test.ts`,
   `purchaseTransactions.emulator.test.ts`.
4. `feat(api)` reconciliação e aviso: `disputes.ts`, `payment-events.ts`, `user.repository.ts`, `disputes.test.ts`,
   `paymentsWebhookRoute.test.ts`.
5. `feat(api)` avisos do admin: quatro rotas, `common-panel.ts`, `notificationsRoute.test.ts`.
6. `feat(app)` selo e aviso: `billingStatus.ts`, `stripeDashboard.ts`, `notifications.ts`, `NotificationItem.tsx`,
   `notificationCopy.test.ts`, `notificationsBell.test.tsx`, `stripeDashboard.test.ts`,
   `accountPurchasesSection.test.tsx`, `userOverviewBlocks.test.tsx`.
7. `feat(app)` sino no admin: `admin/layout.tsx`, `adminAccountNavigation.test.tsx`.
8. `feat(internationalization)`: os dois dicionários.
9. `docs`: os oito arquivos do item 4.9.
10. `docs(features)`: `docs/features/payment-dispute-handling/`.

## Retrabalho: sino sobre o seletor de ambiente

Uma mudança, em `apps/app/shared/components/ui/PanelNavbarControls.tsx`: o `Button` do gatilho ganhou `min-w-0 shrink`.
O `shrink` substitui o `shrink-0` da base do `Button` no `twMerge`. Os pais flex já tinham `min-w-0`. A mesma classe vale
para a variante `compact` da `TopNavbar`.

### Como foi medido

Um teste temporário renderizou o `Navbar`, o `PanelNavbarControls` e o `Button` reais. Compilei o `styles.css` do app e
medi com `getBoundingClientRect` no Chromium do `agent-browser`. Seletor de idioma, tema, perfil e sino entraram como
blocos de 36 px. O teste e os arquivos gerados foram apagados. Não foi o app de pé.

| Largura | Admin, antes | Admin, depois | Rótulo visível (de 95 px) | Personificando, antes | Personificando, depois |
|---------|--------------|---------------|---------------------------|-----------------------|------------------------|
| 320 | -91 | 8 | 0 | -100 | 8 |
| 360 | -51 | 8 | 36 | -82 | 8 |
| 375 | -36 | 8 | 51 | -75 | 8 |
| 390 | -21 | 8 | 66 | -68 | 8 |
| 414 | 3 | 8 | 90 | -58 | 8 |
| 767 | 336 | 336 | 95 | 173 | 173 |

Os valores são a folga em px entre o gatilho (incluindo o conteúdo) e o sino; negativo é sobreposição. Os de "antes"
ficam a no máximo 1 px do que o `/test` mediu no app. O perfil termina 12 px antes da borda em todas as larguras, sem
rolagem horizontal. Em 320 px aparecem só os ícones.

O `Button` envolve os filhos num `div`, e testei também `*:min-w-0` para esse `div`. No Chromium os números saíram
iguais, então a classe ficou de fora.

Não escrevi teste: o jsdom não calcula layout, e conferir o nome da classe não prova a folga.

### Gates

- `pnpm --filter app typecheck`: sem erro.
- `pnpm check`: 2216 arquivos, sem erro.
- `pnpm test:changed` (JDK 21): na primeira execução, 4 testes e 2 suítes do emulador de Storage falharam com
  `ECONNREFUSED 127.0.0.1:9199`, com outro processo Java ouvindo em 8080 e 9150. Na segunda, tudo passou (emulador: 16
  arquivos).
- `sloplint --scope component`: 1 `FAIL` (26a, sem `focus-visible`) e 2 `REFLEX` (26b), dispensados. O lint não enxerga os
  estados que vêm da base do `Button`.

Skills de design: só o `sloplint`. A mudança são duas classes de layout, sem tela, componente ou animação nova.

### A verificar no `/test`

- `/pt-br/admin` em 320, 360, 375 e 390 px, nos três idiomas, claro e escuro, no app de pé.
- O painel comum com admin personificando um usuário de nome longo, nas mesmas larguras.
- WebKit (Safari no iOS): não medido, porque o navegador não está instalado. Se o conteúdo do botão vazar ali, o próximo
  passo é `*:min-w-0` no mesmo `Button`.
- Layout `top` (`NEXT_PUBLIC_APP_LAYOUT`), que usa a variante `compact`: não medido.

## Segundo retrabalho: sino sobre o seletor em 768 px

Uma mudança, em `apps/app/shared/components/ui/PanelNavbarControls.tsx`: no layout a partir de `md`, o seletor de
ambiente troca `shrink-0` por `min-w-0 shrink` quando o seletor de usuário não está na barra, que é o caso do painel
admin. No painel comum personificando, as classes continuam as de antes.

O merge de `origin/main` manteve a correção anterior (o gatilho abaixo de `md` segue com `min-w-0 shrink`) e o
`<NotificationsBell />` no layout do admin, conferido lendo os dois arquivos.

A folga de 8 px em 768 px é a que o `/test` mediu no DOM antes do merge, com `w-[11rem] min-w-0 shrink`
(`test/report.md`). Não medi de novo.

### O painel comum ficou de fora

O estouro ali não vem desta branch: `git show origin/main:` do layout comum já mostra o sino na `Navbar`. O merge trocou
o segundo `Select` pelo `UserPicker`, cujo gatilho é um `Button` e herda o `shrink-0` da base (lido em `button.tsx`; o
`triggerClassName` não o sobrescreve). São 176 px + 240 px sem encolher. Pelas posições do relatório, sobram cerca de
150 px para os controles em 768 px, então só acrescentar `shrink` espremeria os dois seletores. É uma conta, não uma
medição, e as medidas de 26 a 67 px do relatório são do componente anterior.

**Sugestão de tarefa:** "Controles de painel estouram a barra em tablet ao personificar". Em
`apps/app/shared/components/ui/PanelNavbarControls.tsx` (`userPicker("w-[15rem] max-w-[45vw]")`), os dois seletores
ocupam mais que a barra a partir de 768 px com a barra lateral aberta e cobrem os botões da direita, inclusive o sino.
Caminho provável: usar o popover até `lg` e conferir 1024 px, onde 424 px de seletores ainda podem não caber.

### Atalhos deliberados

A classe do seletor de ambiente depende de o seletor de usuário estar na barra. Quando a tarefa acima for feita, o
ternário sai.

### Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter app typecheck` | sem erro |
| `pnpm check` | 2224 arquivos, sem erro |
| `pnpm --filter app exec vitest run __tests__/panelNavbarControls.test.tsx` | 22 de 22 |

Não rodei `pnpm test:changed`, `sloplint` nem skills de design: a mudança é de classe de layout, sem tela, componente ou
animação nova. Nenhum teste novo, porque o jsdom não calcula layout.

### A verificar no `/test`

- `/pt-br/admin` com a barra lateral aberta em 768, 780, 790 e 800 px, três idiomas, claro e escuro: folga até o sino,
  chevron clicável e quanto do rótulo aparece.
- 1280 px no admin: seletor com os 176 px de antes.
- 320 a 414 px no admin e personificando: sem regressão.
- Layout `top` (`NEXT_PUBLIC_APP_LAYOUT=single`): usa a variante `compact`, que não renderiza esse `Select`.
- Painel comum personificando em 768 px: igual ao de `origin/main`.

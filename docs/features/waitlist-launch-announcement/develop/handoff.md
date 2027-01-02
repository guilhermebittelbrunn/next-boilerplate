# Handoff: aviso de lançamento para a lista de espera

Nada foi commitado e o índice do git está vazio (`git diff --cached --stat` sem saída).

## Blueprint → arquivos

Os caminhos da API são relativos a `apps/api`. `(admin)` abrevia `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)`.

| Item | Arquivos |
|---|---|
| Contrato | `packages/sdk/src/types/waitlist/waitlist.ts`, `.../types/audit/audit.ts`, `.../actions/waitlist/action.ts` |
| Estado e política do envio | `(shared)/lib/launch-notice.ts`, `(shared)/repositories/waitlist-launch-notice.repository.ts`, `waitlist-entry.repository.ts`, `job.repository.ts`, `(shared)/mappers/waitlist-entry.mapper.ts`, `(shared)/lib/waitlist-confirmation.ts` |
| Envio em lotes | `(shared)/lib/launch-notice-delivery.ts`, `app/(routes)/cron/waitlist-launch-notice/route.ts`, `vercel.json` (`0 14 * * *`) |
| Rotas do admin | `app/(routes)/waitlist/launch-notice/{route,preview/route,test/route}.ts`, `waitlist/summary/route.ts`, `waitlist/route.ts` (`DELETE`), `(shared)/validation/waitlist.schema.ts`, `(shared)/lib/audit-level.ts`, `proxy.ts` |
| E-mail | `packages/email/templates/waitlist-launch.tsx` e previews `en`/`es`, `index.ts` (`SendResult.status`, `renderEmail`), `preview-data.ts` |
| Painel | `(admin)/(components)/{WaitlistSection,WaitlistActions,LaunchNoticeStatus,SendLaunchNoticeDialog,DeleteWaitlistDialog}.tsx`, `(admin)/(hooks)/{useLaunchNotice,useLaunchNoticePreview,useWaitlistSummary,useWaitlistExport}.tsx`, `apps/app/shared/lib/queryKeys.ts`, `shared/components/ui/LanguageSwitcher.tsx` (exporta `languages`) |
| i18n | `translations/packages/email/index.ts`, `packages/shared/utils.ts`, `apps/app/pages/admin/{home,auditTrail}.ts`, `apps/app/pages/common/account.ts` |
| Docs | `docs/{FORKING,PRE-PRODUCTION,ROPA,SECURITY}.md`, `apps/api/.env.example`, comentário do `CRON_SECRET` em `apps/api/env.ts` |
| Testes novos | `apps/api/__tests__/{launchNoticePolicy,launchNoticeRun,launchNoticeRoutes,cronLaunchNoticeRoute}.test.ts`, `launchNotice.emulator.test.ts`, `packages/email/__tests__/renderEmail.test.ts` |
| Testes ampliados | API: `auditLevel`, `proxyWaitlistBudget`, `waitlistAdminRoutes`, `waitlistConfirmation`, `waitlistLib`, `waitlistRoutes`. App: `waitlistSection`. E-mail: `previews`, `sendEmail`, `templates` |

## Contrato

- `WaitlistSummaryDTO.launchNotice` traz o andamento. `WaitlistEntryDTO.launchNotice` é `"sent" | "failed" | "unconfirmed" | null`.
- Ações novas: `launchNoticePreview`, `sendLaunchNoticeTest`, `startLaunchNotice`, `deleteAll`.
- Auditoria: `waitlist.launchNotice.start` e `waitlist.delete`, alvo `AuditTargetType.WAITLIST`, as duas sensíveis.
- Quem consome: só a home do admin no `apps/app` (seção da lista de espera e exportação CSV) e a trilha de auditoria.

## Códigos de erro novos

`WAITLIST_EMPTY`, `WAITLIST_LAUNCH_NOTICE_STARTED`, `WAITLIST_LAUNCH_NOTICE_UNAVAILABLE`, `WAITLIST_LAUNCH_NOTICE_IN_PROGRESS` e `WAITLIST_DELETE_INCOMPLETE`, todos em `apiErrors` nos três idiomas. A paridade passou (108 testes em `@repo/internationalization`).

## Desvios do plano

- `settle()` não recebe `leaseId`. A idempotência vem do status do inscrito, que já impede fechar duas vezes.
- `WaitlistActions.tsx` saiu de `WaitlistSection` porque o Biome reprovou a complexidade.
- Um inscrito parado em `sending` aparece como `unconfirmed` no DTO e no CSV.
- O botão "Enviar aviso" só fica desabilitado com a lista vazia ou sem `NEXT_PUBLIC_APP_URL`/`NEXT_PUBLIC_WEB_URL`. Se ele travasse com qualquer pendência, a pré-visualização e o teste ficariam inacessíveis. A confirmação trava com qualquer pendência, o teste trava sem o provedor de e-mail, e o diálogo lista o que falta.
- A chave `delete.deleted` não existe: o estado usa `situation.deleted` e o toast usa `delete.success`.
- O seletor de idioma é um `ToggleGroup` com a lista `languages` do `LanguageSwitcher`.
- O diálogo de remoção ganhou altura máxima e rolagem. A estimativa some quando `estimatedDays` é 0.

## Decisões

As 19 decisões de "Perguntas em aberto" do plano foram mantidas. As de 1 a 9 são de produto, escopo ou texto visível. As tomadas durante a implementação:

| Decisão | Produto? | Regra |
|---|---|---|
| Habilitar o disparo do diálogo separado da confirmação (ver desvios) | sim | spec (pré-visualização e teste precisam ser alcançáveis) |
| Toast próprio de remoção concluída | sim | repo_pattern |
| `sending` exibido como "sem confirmação" | sim | spec (na dúvida, não repetir) |
| `settle()` sem `leaseId` | não | least_impact |
| Componente `WaitlistActions` | não | repo_pattern |
| `ToggleGroup` para o idioma | não | repo_pattern |
| Rolagem no diálogo de remoção | não | least_impact |

## Atalhos deliberados

- A pré-visualização mostra o link de cadastro sem parâmetro de origem. Atualizar quando alguém quiser medir o aviso.
- Lote de 50 por janela de 16 h e orçamento de 40 s por execução, em constante. Uma lista de 500 leva cerca de 10 dias. Rever quando o fork contratar um plano maior no provedor.
- `DELETE` lê quantos faltam e só depois abre a transação de remoção. Só o lease ativo é conferido dentro dela.
- Quem falhou fica como `failed`, sem botão de repetir.
- A diferença de relógio entre instâncias é coberta apenas pela sobreposição de 60 s no cursor.

## Tela e componentes (`hallmark`)

Escolhas: tela de app (home do admin, seção da lista de espera), `docs/DESIGN.md` travado, sem sorteio de tema, scaffold, carimbo ou log. Estados de carregando, vazio, erro, completo e os do aviso (parado, enviando, concluído, removendo, removido). O elemento de destaque é a faixa com os três números do envio. Um botão primário, "Enviar aviso". Nenhuma animação nova.

`sloplint --scope component` nos cinco `.tsx` da seção: 1 `FAIL`, 2 `REFLEX`, 0 `WARN`.

- `FAIL 26a` (`WaitlistSection.tsx`, sem `:focus-visible`), dispensado: o anel de foco vem do `Button` do design system e o arquivo não estiliza controle próprio.
- `REFLEX 26b` (`:active` e `:disabled`), dispensados pelo mesmo motivo.

No template de e-mail: 0 `FAIL`, 0 `REFLEX`, 0 `WARN`.

## Skills de design

Nada disto foi visto renderizado na aplicação; as conclusões vêm da leitura do código.

| Skill | Efeito |
|---|---|
| `anti-ui-slop` | reaproveitou `MetricStrip`, `LoadErrorState` e `AlertDialog` e cobriu os estados |
| `emil-design-eng` | nenhuma mudança: o toque nos botões já vem do design system |
| `break-ui` | quebra de linha para assunto e nomes de variável longos, botões que quebram, rolagem no diálogo de remoção. O alternador de pior caso não foi montado |
| `mobile-native` | altura em `dvh` e `overscroll-contain`. O `ToggleGroupItem` tem 36 px, conferir em aparelho |
| `web-design-guidelines` | `overscroll-contain`, `aria-live`, ícones com `aria-hidden` |
| `thinkui-anti-slop` | gate respondido pelo código; a etapa de evidência foi pulada por falta de chave |
| `design-taste-frontend-v1` | busca por emoji, roxo e preto puro sem achado. O `bg-white` do `iframe` é de propósito, porque o e-mail é branco |

Puladas: `frontend-design` e `ui-ux-pro-max` (direção já fixada pelo plano e pelo `DESIGN.md`), as de movimento (não há animação no diff), `ask-sonner` (toasts só via `useAlert`), `pick-ui-library` (nenhuma lib nova).

As skills `new-api-route`, `i18n-sync` e `write-tests` não foram invocadas; o código seguiu os padrões existentes do repositório.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm check` | 2196 arquivos, sem correções |
| `pnpm unused` | saída 0; há avisos de export sem uso, que não reprovam |
| `pnpm turbo run typecheck` com `sdk`, `email`, `internationalization`, `api`, `app`, `web` | 6 de 6 |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |
| `pnpm test:changed` (JDK 21) | saída 0: `email` 347, `internationalization` 48, `sdk` 30, `api` 2582, `app` 1124, emulador 60 |

A primeira execução do `test:changed` teve 2 falhas em `withdrawalTransactions.emulator.test.ts`. Outro worktree estava com emuladores nas mesmas portas; com elas livres, o arquivo passou isolado (3 de 3) e a suíte inteira passou.

`iframe sandbox="" srcdoc` sob CSP `frame-src 'none'`: medido com `agent-browser` num arquivo `file://` com a política em `meta`. O `srcdoc` renderizou, um `iframe src` externo de controle foi bloqueado e a única violação registrada foi a do controle. Falta repetir na aplicação, com os headers reais.

Não houve smoke da tela: o worktree não tem `.env`.

## Pendências de infra

- Publicar a `api` para a Vercel registrar o cron novo.
- Na `apps/api`, configurar `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_WEB_URL` e o Resend com domínio verificado.
- Nenhum índice, regra, backfill ou variável nova.

## A verificar no `/test`

Os roteiros estão na seção 8 do plano.

- A seção na aplicação em pt-br, en e es, claro e escuro, em 390 e 1440 px.
- Pré-visualização sem erro de CSP no console da aplicação real.
- Confirmar o envio e ver o lote sair no `after()`.
- Chamar o cron por `curl` com o segredo.
- Com 60 inscritos: 50 enviados e 10 restantes.
- Provedor falso via `RESEND_BASE_URL`: 429, 403, 422 e envio interrompido.
- Links do e-mail, inclusive o de sair da lista.
- `DELETE` durante o envio responde 409.
- Dois `POST` simultâneos por `curl`.
- Ambiente sem cada uma das variáveis exigidas.
- Admin em impersonação recebe 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` nas escritas.
- Para onde o foco volta depois dos diálogos, já que o botão que abriu o envio some quando ele começa.
- `/impeccable audit` em `/admin`.

## Lacunas de teste

- Nenhum teste novo cobre a recusa em impersonação nas quatro rotas.
- Os componentes só foram testados em `jsdom`: layout, tema e foco ficam sem cobertura.
- A Resend real não foi exercitada, e a documentação dela não foi lida.

## Achados fora de escopo

- A exclusão de conta não apaga a entrada da lista de espera (`account-erasure.ts`).
- `GET /waitlist/export` não gera evento de auditoria.
- O link de cadastro do aviso não leva UTM.

# Handoff: enviar feedback de dentro do painel

O corte de MVP do plano está implementado. Nada foi commitado.

## Blueprint → arquivos

| Item | Arquivos |
|---|---|
| Limites e chave liga/desliga | `packages/shared/utils/helpers/feedback.ts` (+ barril), escopo `feedback` em `log.ts` |
| Contrato | `packages/sdk/src/types/feedback/`, `src/actions/feedback/action.ts`, `client/index.ts`, `types/index.ts`, `types/account/account.ts` |
| Armazenamento | `apps/api/(shared)/`: `mappers/feedback.mapper.ts`, `repositories/feedback.repository.ts`, `validation/feedback.schema.ts`, `lib/feedback-quota.ts`, `lib/feedback-senders.ts`, `lib/feedback-notice.ts` |
| Rotas | `apps/api/app/(routes)/feedback/route.ts` e `[id]/route.ts`; `proxy.ts` (estrito, só `POST`); `firestore.indexes.json` |
| Exportação e exclusão | `lib/account-export.ts`, `lib/account-erasure.ts` (passo `feedback` depois de `notifications`) |
| E-mail | `packages/email/templates/contact.tsx` (campo opcional `feedback`) |
| Painel comum | `shared/components/ui/FeedbackDialog.tsx`, `ProfileDropdown.tsx`, `shared/hooks/useSendFeedback.ts`, `shared/lib/feedbackPage.ts`, `feedbackSchema.ts` |
| Admin | `(admin)/admin/(pages)/feedback/` (2 hooks, `FeedbackMessage`, `page`, `loading`, `FeedbackListClient`), `paths.ts`, `routes.tsx`, `panelTitles.ts`, `queryKeys.ts`, `pagination.ts` |
| Textos | `apps/app/shared/feedback.ts`, `apps/app/pages/admin/feedback.ts`, `profileDropdown.sendFeedback`, rota admin, `contact.feedback` do e-mail, `apiErrors` |
| Docs | `ROPA.md` (registro 15, domínio virou 16), `PRE-PRODUCTION.md` (§1.13, tabela da §1.8, exclusão de conta), `SECURITY.md`, `SUBPROCESSORS.md`, `FORKING.md` |

## Contrato

`apiClient.feedback.create` é usado pela app comum; `list` e `updateStatus`, pelo admin. `AccountDataExportDTO` ganhou
`feedback: { items, truncated }`, sempre presente, e `format.version` continua 1.

## Códigos de erro novos

`FEEDBACK_UNAVAILABLE`, `FEEDBACK_LIMIT_REACHED` e `FEEDBACK_NOT_FOUND`, nos três idiomas
(`pnpm --filter @repo/internationalization test`: 74 de 74).

## Desvios e decisões novas

| Decisão | Regra |
|---|---|
| Os testes de schema, cota e mapper ficaram num arquivo só, `feedbackRules.test.ts` | menor impacto |
| O link de suporte do diálogo ganhou `focus-visible`, `pressable` e hover; o diálogo ganhou `overscroll-contain` | padrão do repo |
| O mapper lê tipo desconhecido como `other` e situação desconhecida como `open` | menor impacto |
| `feedback.ts` do SDK usa `biome-ignore-all lint/style/noEnum`, como `audit.ts` | padrão do repo |
| O `FORKING.md` ganhou o helper no mapa da §12 e a seção "Desligar o feedback do painel" | plano |
| `SECURITY.md`: a lista estrita passou a 31 caminhos (contados no `proxy.ts`), com os três que faltavam no texto | plano |
| `SECURITY.md`: a tabela de rotas sem guard não foi refeita. Hoje são 80 arquivos de rota e 25 sem guard (`find` + `grep -L`), contra 69 e 21 no texto, datado de 2026-12-01. O parágrafo novo só cita as duas rotas de feedback | menor impacto; fica para o `/review` decidir |

## Atalhos deliberados

- `FeedbackMessage` mede o corte em 3 linhas ao montar e ao recolher, não ao redimensionar a janela. Se "Ver mais"
  aparecer ou sumir errado depois de um resize, trocar por `ResizeObserver`.
- O `loading` da ação de linha segue só a última mutação. Dois cliques seguidos em linhas diferentes mostram o
  indicador apenas na segunda.
- O filtro de situação não vai para a URL, como na auditoria.
- A busca da tabela cobre só as páginas carregadas.
- O limite é por dia UTC (janela fixa), então a virada permite 20 envios em sequência.

## Design

`hallmark` (componente e tela de app, com `docs/DESIGN.md` travado):

- Forma: diálogo de formulário (`AlertDialog` + `HookForm*`) e tela de lista no molde da auditoria.
- Tema, navegação e tipografia: os do painel. Sem sorteio, scaffold, carimbo, log ou render.
- O que vence: o campo de mensagem no diálogo, a coluna de mensagem na tela.

`sloplint` estático, depois das correções:

- `--scope component` (`FeedbackDialog`, `ProfileDropdown`): 0 `FAIL`, 2 `REFLEX` (`:active` e `:disabled`).
- `--scope app` (4 arquivos do admin): 2 `FAIL` (26a) e 4 `REFLEX`, todos em `FeedbackMessage` e `FeedbackListClient`.
- Dispensa dos `FAIL` e dos `REFLEX`: os controles desses arquivos são `Button` e `Select` do design system, que já
  trazem foco visível, press e desabilitado. O lint lê só o arquivo.
- Corrigido: o `FAIL` 26a do `FeedbackDialog`, pelo link cru.

| Skill | O que mudou |
|---|---|
| `hallmark` | rodada acima |
| `web-design-guidelines` (regras lidas de `references/command.md`) | `overscroll-contain` no diálogo, `translate="no"` no e-mail, `tabular-nums` na data, foco no link |
| `anti-ui-slop` (`SKILL.md` lido) | nada; o contrato e os estados já vinham do plano. Sem render |
| `emil-design-eng` (só o trecho de press e entrada) | `pressable` no link; nenhuma animação nova |
| `thinkui-anti-slop` | gate da seção 5 do `DESIGN.md`, respondido abaixo |
| `break-ui` | parcial: as quebras de linha longa estão no código (`overflow-wrap`, `line-clamp`); o pior caso renderizado fica para o `/test` |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | não acionadas: a análise já tinha fixado a direção (§5.4 do plano) |
| Skills de movimento | puladas: não há animação no diff |
| `ask-sonner`, `pick-ui-library` | puladas: toast por `useAlert()` e nenhuma lib nova |
| `mobile-native` | não acionada; 390 px fica para o `/test` |
| `thinkui` | pulada: sem chave |

Gate, uma linha por pergunta:

1. Específico: a tela mostra pessoa, página de origem e situação do envio (colunas em `FeedbackListClient.tsx`).
2. Evidência: passo pulado, sem chave de ThinkUI ou Uizze; o molde foi a tela de auditoria do repo.
3. Estados: a verificar no `/test`.
4. Conteúdo: nenhum nome ou número de exemplo no markup (leitura dos arquivos).
5. Hierarquia: a verificar no `/test`.
6. Limites: nada foi renderizado.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm check` | 1550 arquivos, sem erro |
| `pnpm turbo run typecheck test` | 29 de 29 tarefas; api 2860 testes, app 2020, web 502, design-system 311, auth 282, email 261, shared 128, sdk 43 |
| `pnpm --filter @repo/internationalization test` | 74 de 74 |

Não rodaram: `test:emulator` (a máquina tem JDK 17 e a suíte exige 21), `build`, `pnpm e2e` e smoke local.

## Comportamentos medidos por teste

| Comportamento | Teste |
|---|---|
| `201`, `429` com `Retry-After`, `503` desligado, `404` e reabertura no `PUT`, 400 de cursor, 503 de índice, e-mail só com caixa de suporte | `apps/api/__tests__/feedbackRoutes.test.ts` (mocks) |
| Chave diária, teto de 10, lista sem filtro de `deletedAt` | `feedbackRepository.test.ts` (Firestore falso) |
| `POST` no limite estrito, `GET` fora, `PUT` no padrão | `proxyFeedbackBudget.test.ts` |
| Rascunho mantido no erro e ao fechar, limpo no sucesso, botão desabilitado personificando | `apps/app/__tests__/feedbackDialog.test.tsx` (jsdom) |
| Quem vê o item do menu | `profileDropdownFeedback.test.tsx` |

## A verificar no `/test`

1. Foco: abrir o item pelo teclado; o foco deve ir para a mensagem e voltar ao botão do menu ao cancelar, no Esc e
   depois de enviar. Conferir também que a página continua clicável depois de fechar (menu do Radix seguido de diálogo).
2. Primeiro clique: o diálogo é carregado por `next/dynamic`; ver se há atraso ou perda de foco.
3. De `/entities?x=1#y`, o documento gravado tem `page: "/entities"`. Repetir com `NEXT_PUBLIC_APP_LAYOUT=single`.
4. Onze envios no emulador: o 11º é recusado e não grava.
5. Sem variável de e-mail: `201` e o registro em `/admin/feedback`.
6. Admin: filtro, resolver, reabrir, "Ver mais", "carregar mais" com mais de 20 registros; prefetch sem erro no servidor.
7. Personificando: aviso, botão desabilitado e `403` na chamada direta (a recusa é do guard, não há teste novo de rota).
8. Duplo clique no botão de envio grava um documento só.
9. Exportar com um envio e excluir a conta; o documento some e o log mostra o passo `feedback`.
10. `isFeedbackEnabled` em `false`, provisoriamente: menus, 404 da tela, 503 do `POST`.
11. Mensagem de 2.000 caracteres sem espaço, e-mail longo e página de 512, a 390 px, claro e escuro, três idiomas.

## Lacunas de teste

- `page.tsx` do admin (`notFound` e prefetch) e o item condicional do `routes.tsx` não têm teste próprio.
- A exportação com envios reais só tem o caso vazio em `accountExportRoute.test.ts`.
- `FeedbackMessage` não é testado: o jsdom não mede altura.

## Pendências de infraestrutura

- Publicar o índice `feedback(status, createdAt)` no projeto de referência e em cada fork.
- Prazo de guarda do feedback: decisão do fork, a registrar na `ROPA.md`.

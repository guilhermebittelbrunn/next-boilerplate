---
id: unsaved-changes-guard
title: Aviso de alterações não salvas nos formulários
status: done
value: médio
effort: P
audience: produto
area: [apps/app, packages/design-system, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/app/shared/components/ui/Sidebar.tsx, packages/design-system/components/ui/index.ts]
feature: unsaved-changes-guard
updated: 2026-11-30
---

# Aviso de alterações não salvas nos formulários

> **Resumo**
> - **O quê:** quem editou um formulário e tenta sair (link do menu, fechar a aba, recarregar) recebe um aviso de que
>   vai perder as alterações, e escolhe ficar ou sair.
> - **Por quê:** hoje um clique no menu lateral no meio de uma edição descarta tudo sem aviso; é perda de trabalho
>   da pessoa, e todo formulário do fork herda o problema.
> - **Status:** `done` (2026-11-30, em `main` pela PR #85, `cd94753`) · valor médio · esforço P · produto
> - **Próximo passo:** nenhum

## Problema

A pessoa preenche metade do cadastro de um registro, ou edita o perfil, e clica num item do menu para conferir outra
coisa. O app navega e o que foi digitado some. Nada no core observa se o formulário tem alterações. O caso piora no
celular, onde o menu lateral cobre a tela e o toque errado é mais comum.

## O que já existe no repo

- Busca por `isDirty`, `beforeunload` e `unsaved` em `apps/app` e `packages/design-system`: 0 ocorrências fora de
  testes.
- `apps/app/shared/components/ui/Sidebar.tsx:110`, `:194`: os links do menu usam `next/link`.
- Os formulários do app usam React Hook Form pelos `HookForm*` do design system (regra de ouro 7), então o estado
  "alterado" já existe em cada formulário, só não é lido.
- Formulários afetados no core: criar e editar `entity`, perfil e preferências da conta, onboarding.
- **Lacuna:** nenhum aviso ao sair de formulário alterado.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../../../specs/reference/research/end-user-experience-gaps.md)
- Prevalência: 0 de 4 starters lidos mencionam. A sustentação vem da documentação: o Next.js tem uma seção "Blocking
  navigation" no `Link` cujo exemplo é exatamente formulário com alterações (`onNavigate`, desde a 15.3.0), e o MDN
  descreve o `beforeunload` para evitar perda de dado não salvo, recomendando registrá-lo só enquanto houver
  alteração.
- Fontes: <https://nextjs.org/docs/app/api-reference/components/link> (atualizada em 2026-11-18) ·
  <https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event>

## Proposta — corte de MVP

- [ ] Com um formulário alterado e não enviado, clicar num link do menu abre um diálogo do design system ("Sair sem
      salvar?") com ficar e sair.
- [ ] Fechar a aba ou recarregar com alterações mostra o aviso nativo do navegador.
- [ ] Depois de salvar, ou com o formulário sem alterações, nenhum aviso aparece.
- [ ] O formulário liga o aviso com uma linha; o `entity` e a conta usam, e o fork copia.

### Fora do corte

- Salvar rascunho automaticamente.
- Bloquear o botão voltar do navegador: o App Router não oferece forma suportada de interceptar, e o MDN registra
  que o `beforeunload` falha em celular.
- Navegação por `router.push` disparada por código: o `/analyze` decide se cobre.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | links do menu e do cabeçalho passam a consultar o bloqueio; formulários do core ligam o aviso |
| `apps/web` | N/A (formulários da landing são curtos) |
| `packages/*` | design system: peça reaproveitável de bloqueio e o diálogo; i18n do diálogo |
| Infra/env | nenhum |

## Riscos e trade-offs

- Aviso falso: formulário que se marca alterado ao carregar valores iniciais mostraria o diálogo sem motivo. O
  `/test` precisa medir em cada formulário do core.
- Diálogo em excesso cansa (a mesma observação da NN/g sobre confirmações); por isso só com alteração real.

## Sinais de pronto

- Editar o nome de uma `entity` e clicar em outro item do menu abre o diálogo; "ficar" mantém o texto.
- Salvar e clicar no menu não mostra diálogo.
- Recarregar com alterações mostra o aviso do navegador; sem alterações, não.

## Perguntas em aberto

- Cobrir também o onboarding? — **recomendação:** não; o onboarding não tem menu para sair, e fechar a aba no meio
  dele não perde nada que importe.

## Conferência da entrega

Conferida em 2026-11-30 no working tree da branch `guilhermebittelbrunn/claude-cycle-sequential-specs`, depois do
`/test`. Os quatro itens do corte estão no código. Os caminhos que não começam por `packages/` são relativos a `apps/app/`; `(admin)/...` fica sob
`app/[locale]/(authenticated)/` e `entities/...` sob `app/[locale]/(authenticated)/(common)/(pages)/`:

| item do corte | evidência |
|---------------|-----------|
| link do menu com formulário alterado abre "Sair sem salvar?" com ficar e sair | `shared/providers/UnsavedChangesProvider.tsx:136-150` (`useGuardedLinkNavigate` cancela a navegação e pede o diálogo) e `:92-127` (diálogo montado com o `AlertDialog` do design system, sair em `destructive`); `onNavigate` em `shared/components/ui/Sidebar.tsx:119` e `:207`, `shared/components/ui/ProfileDropdown.tsx:83` e `shared/components/notifications/NotificationItem.tsx:101`; provider nos layouts `app/[locale]/(authenticated)/(common)/layout.tsx:73` e `(admin)/admin/layout.tsx:52`; texto em `packages/internationalization/translations/apps/app/shared/unsavedChanges.ts:3`, `:10` e `:17` |
| fechar a aba ou recarregar com alterações mostra o aviso nativo | `shared/hooks/useUnsavedChangesGuard.ts:18-30` (`beforeunload` registrado só enquanto há alteração, com `preventDefault` e `returnValue`) |
| sem alteração, ou depois de salvar, nenhum aviso | `useUnsavedChangesGuard.ts:13-16` (o formulário se registra com o próprio `isDirty` e se solta ao desmontar) e `:19-21`; `UnsavedChangesProvider.tsx:144` (só bloqueia com algum formulário alterado) |
| o formulário liga o aviso com uma linha, e `entity` e conta usam | `app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountProfileForm.tsx:62`, `AccountPreferencesForm.tsx:64`, `entities/(pages)/create/page.tsx:60` e `entities/(pages)/edit/[id]/EditEntityClient.tsx:64` |

**`/test`:** 12 itens, 11 aprovados, 0 reprovados e 1 não verificado. O não verificado é a caixa nativa do
`beforeunload`: o `agent-browser` aceita o aviso sozinho, então a caixa não aparece na automação. O mecanismo foi
medido com um listener registrado depois do da página: recarregar com alteração deu `defaultPrevented: true`, sem
alteração deu `false`, e o clique no breadcrumb (navegação completa) com alteração deu `true`. O item pertence ao
corte, mas não impede o fechamento: a parte do código é cancelar o evento, e isso foi medido; desenhar a caixa é
do navegador. Os testes novos (`unsavedChangesGuard.test.tsx`, 10 casos; `entityFormUnsavedGuard.test.tsx`, 4;
`accountFormsUnsavedGuard.test.tsx`, 6) passam, e `pnpm test` fechou 15/15 tasks.

**Deriva em relação à spec**, as duas decididas no plano:

- A peça de bloqueio ficou em `apps/app` (provider, hook e diálogo), e não no design system como a spec sugeria em
  "Impacto por camada" (decisão D1). O `packages/design-system` não declara `next` e o bloqueio precisa de
  `useRouter`; o diálogo reaproveita o `AlertDialog` que já existe. Com isso o `packages/design-system` não mudou e
  o barril `components/ui/index.ts` saiu da contenção. O fork copia o padrão de `apps/app`, não importa de um pacote.
- A troca de idioma com formulário alterado navega sem aviso e perde a edição (decisão D4: `router.push` por código
  fica fora do corte, como a spec deixou para o `/analyze` decidir). O `/test` mediu esse comportamento. A exceção
  é o "Voltar" dos formulários de `entity`, que passou a pedir confirmação.

**Achados de fora do corte**, registrados pelo `/test` e sem bloqueio: o `Sheet` do menu lateral no celular não
fecha ao navegar, com ou sem formulário alterado, comportamento anterior a esta feature; e o foco vai para o `body`
quando o diálogo abre a partir de um item que some ao fechar, como o "Minha conta" do menu do perfil.

**Infra:** nenhuma pendência; nada foi acrescentado ao `docs/PRE-PRODUCTION.md`.

**Branch:** `guilhermebittelbrunn/claude-cycle-sequential-specs`, ainda sem commits da feature.

**PR:** PR #85 (`feat/cycle-backlog-2026-11-30` → `main`), mergeada em 2026-11-30 às 14:38 UTC como `cd94753`; CI do merge verde nos seis jobs (`gh run 46441304314`).

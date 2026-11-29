---
id: unsaved-changes-guard
title: Aviso de alterações não salvas nos formulários
status: approved
value: médio
effort: P
audience: produto
area: [apps/app, packages/design-system, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/app/shared/components/ui/Sidebar.tsx, packages/design-system/components/ui/index.ts]
feature: -
updated: 2026-11-29
---

# Aviso de alterações não salvas nos formulários

> **Resumo**
> - **O quê:** quem editou um formulário e tenta sair (link do menu, fechar a aba, recarregar) recebe um aviso de que
>   vai perder as alterações, e escolhe ficar ou sair.
> - **Por quê:** hoje um clique no menu lateral no meio de uma edição descarta tudo sem aviso; é perda de trabalho
>   da pessoa, e todo formulário do fork herda o problema.
> - **Status:** `approved` · valor médio · esforço P · produto
> - **Próximo passo:** `/analyze unsaved-changes-guard`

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

- Nota: [`reference/research/end-user-experience-gaps.md`](../reference/research/end-user-experience-gaps.md)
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

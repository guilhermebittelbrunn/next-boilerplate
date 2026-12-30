---
id: list-column-sorting
title: Ordenação por coluna nas listagens
status: deferred
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/design-system, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/design-system/components/ui/table.tsx, apps/api/(shared)/repositories/base.repository.ts, firestore.indexes.json]
feature: "-"
updated: 2026-11-30
---

# Ordenação por coluna nas listagens

> **Resumo**
> - **O quê:** a pessoa clica no cabeçalho de uma coluna da listagem de `entity` (nome, data de criação) e a lista
>   inteira passa a vir ordenada por ela, crescente ou decrescente.
> - **Por quê:** hoje toda listagem vem só pela mais recente; achar um registro pelo nome numa lista longa obriga a
>   carregar página por página.
> - **Status:** `deferred` · valor médio · esforço M · produto
> - **Próximo passo:** adiada na triagem de 2026-11-29. A primeira condição para voltar já se cumpriu: `undo-delete`
>   entrou em `main` pela PR #85 (2026-11-30). Falta a decisão sobre `firestore-data-migrations`

## Problema

As listagens do app vêm sempre da mais recente para a mais antiga, com "carregar mais". A busca filtra só o que já
foi carregado. Quem tem cem registros e quer o que começa com "M" não tem como pedir isso. Ordenar no cliente o que
já foi carregado engana, porque a ordem muda a cada página trazida. Como o `entity` é o molde dos recursos de cada
fork, a falta se repete em toda listagem de produto.

## O que já existe no repo

- `apps/api/(shared)/repositories/base.repository.ts:105-106`: a paginação por cursor ordena fixo por `createdAt`
  desc e id.
- `packages/design-system/components/ui/table.tsx:52-62`: as props do `Table` não têm ordenação; desde a PR #79 ele é
  HTML próprio, sem o `sorter` do antd.
- `firestore.indexes.json:11-37`: os três índices de `entity` por organização, um deles por `createdAt`.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx:212-224`:
  listagem com carregar mais e busca em memória.
- **Lacuna:** nem a API nem o `Table` aceitam escolher a ordem.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../reference/research/end-user-experience-gaps.md)
- Prevalência: 0 de 4 starters medidos, porque eles não trazem CRUD de domínio. O guia de Data Table do shadcn/ui,
  base do design system, tem ordenação como uma das cinco seções (paginação, ordenação, filtro, visibilidade,
  seleção).
- Fontes: <https://ui.shadcn.com/docs/components/data-table> ·
  <https://firebase.google.com/docs/firestore/query-data/order-limit-data>

A auditoria registrou "ordenação da coluna de último acesso pelo servidor" para reavaliar quando a fila drenasse.
Esta spec trata o caso geral no recurso de referência; a coluna do admin pode seguir o mesmo mecanismo depois.

## Proposta — corte de MVP

- [ ] Na listagem de `entity`, os cabeçalhos de nome e de data de criação são clicáveis e alternam entre crescente e
      decrescente, com o estado anunciado ao leitor de tela.
- [ ] A ordem vale para a lista inteira: "carregar mais" continua na mesma ordem, sem repetir nem pular registro.
- [ ] A ordenação de texto ignora maiúsculas e acentos ("Ágata" antes de "Bruno").
- [ ] A API aceita só campos de ordenação de uma lista permitida por recurso; campo fora dela responde erro por
      código.
- [ ] Sem escolha, a lista vem como hoje.

### Fora do corte

- Ordenar por várias colunas ao mesmo tempo.
- Guardar a ordem escolhida entre visitas.
- Ordenar combinando com a busca textual no servidor (E7, estacionada).
- Aplicar à listagem de usuários do admin: depende de migrá-la para o cursor, que segue na fila de achados.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | parâmetros de ordenação na listagem de `entity` |
| `apps/api` | cursor com ordem variável no repositório base; lista permitida no recurso de referência |
| `apps/app` | cabeçalhos clicáveis na listagem de `entity` |
| `apps/web` | N/A |
| `packages/*` | `Table` com cabeçalho ordenável e `aria-sort`; i18n dos rótulos de ordem |
| Infra/env | um índice composto novo por campo ordenável por organização, no `firestore.indexes.json` |

## Riscos e trade-offs

- O Firestore deixa de fora da consulta os documentos sem o campo ordenado. Registro antigo sem o campo some da lista
  ordenada; o `/analyze` precisa garantir o campo em todos os documentos.
- Ordenação por texto no Firestore diferencia maiúsculas e acentos ("Ágata" vem depois de "Zeca"). Ordenar certo pede
  um campo normalizado gravado junto, o que mexe no mapper e exige preencher os documentos existentes.
- Cada índice novo é passo de deploy do fork; esquecer quebra a listagem em produção com erro de índice.
- Mexe em `base.repository.ts`, que `undo-delete` alterou na PR #85 (`findByIdIncludingDeleted` e `restore`). A
  disputa de arquivo acabou com o merge; o `/analyze` desta spec parte do repositório base já com os dois métodos.

## Sinais de pronto

- Com 60 registros, ordenar por nome e carregar todas as páginas traz os 60 em ordem alfabética, sem repetição.
- "Ágata" vem antes de "Bruno".
- Pedir ordenação por um campo fora da lista responde erro por código.

## Decisões da triagem (2026-11-29)

- **Adiada.** O esforço é M: um índice composto por campo ordenável, mais um campo normalizado com preenchimento dos
  documentos existentes. A spec disputa `base.repository.ts` com `undo-delete`, aprovada, e o preenchimento combina
  com `firestore-data-migrations`, ainda `proposed`.
- Quando voltar, a ordenação ignora maiúsculas e acentos, ao custo do campo normalizado.

## Perguntas em aberto

Nenhuma.

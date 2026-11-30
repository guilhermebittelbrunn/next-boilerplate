---
id: undo-delete
title: Desfazer exclusão no recurso de referência
status: done
value: médio
effort: P
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/design-system, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/api/(shared)/repositories/base.repository.ts, packages/design-system/hooks/useAlert.ts, "apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud.tsx"]
feature: undo-delete
updated: 2026-11-30
---

# Desfazer exclusão no recurso de referência

> **Resumo**
> - **O quê:** depois de excluir um registro, a pessoa vê no aviso um botão "Desfazer" por alguns segundos, e o
>   registro volta como estava.
> - **Por quê:** a exclusão errada hoje é definitiva para quem usa, mesmo o banco guardando o registro; e o `entity`
>   é o molde que todo fork copia, então o padrão se espalha para todos os recursos do produto.
> - **Status:** `done` (2026-11-30, em `main` pela PR #85, `cd94753`) · valor médio · esforço P · produto
> - **Próximo passo:** nenhum

## Problema

Excluir um registro no app pede confirmação e depois mostra "excluído". Se a pessoa clicou no item errado, não há
volta pela interface: ela precisa recriar o registro ou pedir ao suporte. O repositório já faz exclusão lógica, então
o dado continua lá; falta só o caminho de volta. Como cada fork copia o `entity` para os próprios recursos, a ausência
se repete em todo CRUD de todo produto.

## O que já existe no repo

- `apps/api/(shared)/repositories/base.repository.ts:231-233`: `delete()` só grava `deletedAt`; `:86` as leituras
  filtram `deletedAt == null`; `:240` e `:249` a exclusão definitiva fica para quem tem direito (exclusão de conta).
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud.tsx:186-201`: a mutação de
  exclusão termina num aviso de sucesso sem ação.
- `packages/design-system/hooks/useAlert.ts:7-9`: o aviso aceita só a mensagem; o Sonner por baixo aceita botão de
  ação, mas o hook não repassa.
- **Lacuna:** nenhuma rota restaura um registro, e o aviso não oferece ação.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../../../specs/reference/research/end-user-experience-gaps.md)
- Prevalência: 0 de 4 starters lidos, porque eles não trazem CRUD de domínio. A sustentação vem de guia de interface:
  a NN/g recomenda desfazer acima de confirmação e diz que confirmação demais é ignorada.
- Fontes: <https://www.nngroup.com/articles/confirmation-dialog/> (revisado em 2026-08-07)

Reabertura com argumento novo. Em 2026-10-16 a lixeira foi descartada como "decisão de produto de cada fork sobre o
próprio recurso". Esta spec não é lixeira (tela de itens excluídos, restauração tardia): é só a janela curta de
desfazer, que não pede decisão de produto, e vive no recurso que os forks copiam.

## Proposta — corte de MVP

- [x] Ao excluir uma `entity`, o aviso de sucesso mostra "Desfazer" por 8 segundos; clicar devolve o registro à
      lista, com os mesmos dados.
- [x] A restauração passa pela API, com a mesma regra de acesso da exclusão (dono ou organização).
- [x] Restaurar um registro já excluído de vez, ou de outra organização, responde erro por código, traduzido.
- [x] O aviso com ação fica disponível no design system para qualquer recurso do fork.

### Fora do corte

- Tela de lixeira e restauração depois que o aviso some: segue com o fork.
- Desfazer edição: pede guardar a versão anterior.
- Remover a confirmação da exclusão: fica para o `/analyze` avaliar, mas o corte mantém o diálogo.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | ação de restaurar no recurso `entity` |
| `apps/api` | restauração no repositório base e rota no recurso de referência |
| `apps/app` | botão de desfazer no aviso de exclusão do `entity` |
| `apps/web` | N/A |
| `packages/*` | `useAlert` com ação opcional; i18n do botão e do erro |
| Infra/env | nenhum |

## Riscos e trade-offs

- Arquivo vinculado (foto do `entity`): se a exclusão apagar o arquivo, desfazer devolve o registro sem foto. O
  `/analyze` confere o que a exclusão faz com a foto hoje.
- Contagens: o resumo do dashboard precisa voltar a contar o registro restaurado.
- Pessoa com leitor de tela: o botão do aviso precisa ser alcançável por teclado antes de o aviso sumir (WCAG 2.2.1);
  por isso o aviso com ação fica 8 segundos, mais que o padrão do Sonner.

## Sinais de pronto

- Excluir e clicar em "Desfazer": o registro volta à lista e ao contador do dashboard.
- Chamar a restauração com o id de outra organização responde erro por código.
- O botão do aviso é alcançável por teclado.

## Decisões da triagem (2026-11-29)

- O botão "Desfazer" fica 8 segundos no aviso, para dar tempo de alcançá-lo pelo teclado. O `/test` mede se o tempo
  basta.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Conferida em 2026-11-30 no working tree da branch `guilhermebittelbrunn/claude-cycle-sequential-specs`, depois do
`/test`. Os quatro itens do corte estão no código:

| item do corte | evidência |
|---------------|-----------|
| "Desfazer" por 8 s no aviso de exclusão, e o registro volta com os mesmos dados | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud.tsx:218-222` (ação no aviso de exclusão) e `:186-198` (mutação que restaura e invalida lista, detalhe e resumo); `packages/sdk/src/actions/entity/action.ts:74-76` (`restore`); `packages/design-system/hooks/useAlert.ts:14` (8000 ms quando há ação) |
| restauração pela API com a mesma regra de acesso da exclusão | `apps/api/app/(routes)/entities/[id]/restore/route.ts:15-36`, com o mesmo `requireOrganizationApi` do `DELETE` em `apps/api/app/(routes)/entities/[id]/route.ts:110`; `apps/api/(shared)/repositories/entity.repository.ts:62-71` (escopo da organização); `apps/api/(shared)/repositories/base.repository.ts:172` e `:248` (`findByIdIncludingDeleted` e `restore`) |
| registro apagado de vez ou de outra organização responde erro por código, traduzido | `restore/route.ts:9-13`, `:24-33` (`ENTITY_NOT_FOUND`, 404); tradução em `packages/internationalization/translations/packages/shared/utils.ts:139`, `:363` e `:593` |
| aviso com ação disponível no design system | `packages/design-system/hooks/useAlert.ts:7-10` (`AlertOptions` com `action` e `duration`) e `:27-30`; foco visível no botão de ação em `packages/design-system/components/ui/sonner.tsx:48`; texto do botão em `packages/internationalization/translations/apps/app/pages/common/entities.ts:82`, `:166` e `:250` |

**`/test`:** 22 critérios, 18 aprovados, 0 reprovados e 4 não verificados, em duas rodadas. A rodada 1 reprovou o foco
invisível no "Desfazer"; o `/review` corrigiu e a rodada 2 aprovou (anel de foco com contraste de 6,88:1 no escuro e
6,44:1 no claro). O tempo de 8 s foi medido (8 010 ms), e o foco e o mouse pausam o aviso. Os quatro não verificados
ficam fora do corte: o item "Excluir" escondido sob personificação é comportamento anterior à feature (a recusa da
API, 403, foi medida); vários avisos empilhados e movimento reduzido dependem do Sonner, e a feature não criou
animação; restaurar com plano vencido decorre de a rota não ter gate de plano, decisão D4 do plano.

**Deriva:** nenhuma. Restaurar um registro ativo responde 200 sem gravar nada, comportamento que o corte não pedia e
que não muda o que ele promete.

**Infra:** nenhuma pendência; nada foi acrescentado ao `docs/PRE-PRODUCTION.md`.

**Branch:** `guilhermebittelbrunn/claude-cycle-sequential-specs`, ainda sem commits da feature.

**PR:** PR #85 (`feat/cycle-backlog-2026-11-30` → `main`), mergeada em 2026-11-30 às 14:38 UTC como `cd94753`; CI do merge verde nos seis jobs (`gh run 46441304314`).

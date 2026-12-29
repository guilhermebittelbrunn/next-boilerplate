---
id: list-bulk-actions
title: Seleção múltipla e ações em lote nas listagens
status: done
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/design-system, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/design-system/components/ui/table.tsx, apps/api/(shared)/repositories/base.repository.ts, apps/api/(shared)/repositories/entity.repository.ts]
feature: list-bulk-actions
updated: 2026-12-23
---

# Seleção múltipla e ações em lote nas listagens

> **Resumo**
> - **O quê:** marcar várias linhas de uma listagem e excluir, ativar ou desativar todas de uma vez.
> - **Por quê:** arrumar 30 registros hoje exige repetir a mesma ação 30 vezes.
> - **Status:** `done` · valor médio · esforço M · produto
> - **Próximo passo:** nenhum; entregue na branch `feat/list-bulk-actions`, aguardando merge

## Problema

Quem administra registros precisa limpar cadastros de teste, desativar itens antigos ou desfazer uma carga errada. As
listagens só agem em uma linha por vez, pelo menu de ações ou pelo interruptor, e cada exclusão pede a própria
confirmação. A importação por CSV, proposta em outro card (`list-csv-import-export`), aumentaria o problema: uma planilha
errada criaria centenas de registros para apagar um a um.

## O que já existe no repo

- `packages/design-system/components/ui/table.tsx:52-74`: o contrato do `Table` não tem seleção de linha.
- `packages/design-system/components/ui/checkbox.tsx:20-25`: o `Checkbox` existe, mas desenha o mesmo ícone de marcado
  em qualquer estado. Falta a aparência do estado parcial.
- `packages/design-system/components/ui/action-menu.tsx:228`: a exclusão de uma linha pede confirmação num diálogo.
- `apps/api/(shared)/repositories/base.repository.ts:360-362`: `deleteBulk` existe, mas nenhuma rota o chama. Ele dispara
  uma exclusão por id, sem teto e sem conferir a organização, então não pode ser exposto como está.
- `apps/api/(shared)/repositories/entity.repository.ts:52-61`: `findInOrganization` mostra a regra de posse a respeitar.
- `apps/api/app/(routes)/entities/[id]/restore/route.ts`: restaura um registro e confere o limite do plano. Foi entregue
  por [`undo-delete`](../../features/undo-delete/spec.md).
- `packages/design-system/hooks/useAlert.ts:14`: o aviso com "Desfazer" fica 8 segundos na tela.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx:132-137` e
  `:160-164`: durante a personificação, o interruptor fica desabilitado e excluir some do menu. Na API, o guard de
  organização já recusa a escrita (`apps/api/app/(guards)/organization.ts:37-43`).
- **Lacuna:** seleção no componente, rota em lote e barra de ações.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../../../specs/reference/research/end-user-experience-gaps.md), que
  registra a seleção como parte do guia de tabela do shadcn/ui, base do design system deste repo.
- Prevalência: baixa entre starters. Na descoberta de 2026-12-23, as páginas do Makerkit, do Supastarter e do Achromatic
  não listavam ações em lote. A documentação do Achromatic cita exclusão em lote de até 100 linhas na tela de
  notificações do admin. O valor é médio por isso.
- Fontes, lidas na descoberta e não reabertas ao gravar esta spec: <https://ui.shadcn.com/docs/components/data-table> ·
  <https://www.achromatic.dev/docs/starter-kits/pro-nextjs-prisma/admin-panel/notifications>

**Reabertura.** Em 2026-10-16 o tema foi descartado e deixado para cada fork
([registro de auditoria](../../../specs/reference/AUDIT.md)). Até então, o `Table` repassava a seleção do antd sem código novo. O antd
saiu na PR #79, e hoje cada fork teria de construir seleção, acessibilidade e rota por conta própria.

## Proposta — corte de MVP

- [x] O `Table` aceita seleção opcional: caixa por linha, caixa no cabeçalho para as linhas visíveis e estado parcial.
- [x] Ao marcar linhas em `entity`, aparece uma barra com a contagem e as ações excluir, ativar, desativar e limpar
      seleção.
- [x] Excluir em lote pede uma única confirmação, que diz quantos registros serão excluídos.
- [x] A exclusão em lote oferece desfazer pela mesma janela de 8 segundos da exclusão simples.
- [x] Cada lote aceita até 100 registros. Acima disso, a barra avisa e bloqueia as ações, e a API recusa com erro por
      código.
- [x] A API não altera registro de outra organização e responde quantos foram aplicados.
- [x] A tela diz quando só parte do lote funcionou, tanto na ação quanto no desfazer.
- [x] Durante a personificação não há seleção nem barra de ações.
- [x] Teclado e leitor de tela operam a seleção, com nome acessível por linha e contagem anunciada.

### Fora do corte

- "Selecionar todos os 3.000 resultados", inclusive os não carregados: pede tarefa em segundo plano, assunto de
  `background-job-queue`, em andamento em outro card.
- Edição em lote de outros campos: depende do domínio.
- Ações em lote em usuários no admin: envolvem revogar sessão e travas próprias.
- Registro na trilha de auditoria: hoje nenhuma ação em `entity` é auditada, nem a individual. Auditar só o lote criaria
  uma regra diferente para a mesma exclusão.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | ações em lote de `entity`, inclusive restaurar |
| `apps/api` | operações em lote com o guard de organização que já existe, teto e contagem dos aplicados |
| `apps/app` | barra de ações e seleção na listagem de `entity` |
| `apps/web` | N/A |
| `packages/*` | seleção opcional no `Table`; estado parcial no `Checkbox`; textos com singular e plural e `apiErrors` nos três idiomas |
| Infra/env | nenhum |

## Riscos e trade-offs

- A restauração em lote precisa respeitar o limite do plano, que a restauração simples já confere
  (`entity.repository.ts:97-107`). Uma pessoa pode excluir 10, criar 10 e tentar desfazer. Nesse caso voltam os que
  cabem, e a tela diz quantos ficaram de fora. Esses não voltam mais pela tela depois que o aviso some.
- A contagem da API não deve dizer por que um id foi ignorado. Separar "de outra organização" de "não existe"
  confirmaria a existência do registro alheio.
- A seleção deve ser limpa quando a busca muda, para ninguém excluir uma linha que não está vendo. "Carregar mais"
  mantém a seleção.
- Em 390 px a coluna extra disputa espaço com o avatar e o nome. O `/test` precisa medir.
- Cada registro do lote custa ao menos uma escrita no Firestore, com efeito na cota gratuita do fork.
- `server-side-list-search`, proposta em outro card, e [`list-column-sorting`](../../../specs/features/list-column-sorting.md), adiada, também
  alteram o `Table` e o repositório base. Não devem rodar em paralelo com esta.
- O fork que não liga a seleção não vê mudança na tabela.

## Sinais de pronto

- Marcar cinco registros, excluir e desfazer devolve os cinco à lista e às contagens do dashboard.
- Um lote com um id de outra organização não altera esse registro, e a resposta conta só os aplicados.
- Um lote de 101 registros é recusado pela API, e nada é alterado.
- Com o plano quase cheio, desfazer devolve só os que cabem, e a tela informa quantos não voltaram.
- Sem a opção de seleção, as outras listagens continuam iguais.

## Perguntas em aberto

Nenhuma. O teto de 100 por lote segue a recomendação da proposta aceita: é o mesmo da maior página da API
(`apps/api/(shared)/validation/pagination.schema.ts:6`).

## Conferência da entrega

Conferida em 2026-12-23 no working tree da branch `feat/list-bulk-actions`, depois do `/test` com `test = done`.
PR: pendente de merge.

| item do corte | situação | evidência |
|---------------|----------|-----------|
| Seleção opcional no `Table`, com estado parcial | implementado | prop `selection` em `packages/design-system/components/ui/table.tsx:84`, estado do cabeçalho em `:257-269`, caixas em `:407-411` e `:500-512`; traço do estado parcial em `packages/design-system/components/ui/checkbox.tsx:24-25` |
| Barra com contagem, excluir, ativar, desativar e limpar | implementado | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(components)/EntitySelectionBar.tsx:94-168`, montada em `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx:189-192` |
| Uma confirmação para a exclusão, com a quantidade | implementado | `EntitySelectionBar.tsx:106` abre o diálogo e `:202-219` mostra a contagem e confirma |
| Desfazer na mesma janela de 8 segundos | implementado | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityBulkActions.tsx:72-82`; duração em `packages/design-system/hooks/useAlert.ts:14` |
| Teto de 100 por lote, na tela e na API | implementado | `EntitySelectionBar.tsx:65`; `apps/api/(shared)/validation/entity.schema.ts:72` e `:132` (`BULK_LIMIT_EXCEEDED`) |
| Nada de outra organização, com contagem dos aplicados | implementado | `apps/api/(shared)/repositories/entity.repository.ts:175-222`; as três rotas em `apps/api/app/(routes)/entities/bulk/` usam `requireOrganizationApi` |
| Resultado parcial informado na ação e no desfazer | implementado | `useEntityBulkActions.tsx:57-61` e `:134-143` |
| Sem seleção nem barra na personificação | implementado | `EntitiesListClient.tsx:190` e `:243-244` |
| Teclado, nome acessível por linha e contagem anunciada | implementado | nome por linha em `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntitySelection.ts:96`, contagem em `:41-62`, região de anúncio em `EntitiesListClient.tsx:222-224` |

**Placar do `/test`:** 24 critérios aprovados, nenhum reprovado e 3 não verificados (leitor de tela real, toque em
aparelho e rate limit sem `ARCJET_KEY`). `pnpm test` 15 de 15, com o emulador; `pnpm e2e` não rodou. Há um achado P2:
com a página no fim, no desktop, o aviso cobre 12 px do topo dos botões da barra. Detalhe em
[`test/report.md`](test/report.md).

**Deriva:** nenhuma no corte.

**Pendências de infra:** nenhuma. Sem variável, índice, regra nem backfill.

**Branch:** `feat/list-bulk-actions`.

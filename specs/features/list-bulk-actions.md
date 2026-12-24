---
id: list-bulk-actions
title: Seleção múltipla e ações em lote nas listagens
status: in-progress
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
> - **Status:** `in-progress` · valor médio · esforço M · produto
> - **Próximo passo:** `/develop`, com o plano em `docs/features/list-bulk-actions/analyze/plan.md`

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
  por [`undo-delete`](../../docs/features/undo-delete/spec.md).
- `packages/design-system/hooks/useAlert.ts:14`: o aviso com "Desfazer" fica 8 segundos na tela.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx:132-137` e
  `:160-164`: durante a personificação, o interruptor fica desabilitado e excluir some do menu. Na API, o guard de
  organização já recusa a escrita (`apps/api/app/(guards)/organization.ts:37-43`).
- **Lacuna:** seleção no componente, rota em lote e barra de ações.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../reference/research/end-user-experience-gaps.md), que
  registra a seleção como parte do guia de tabela do shadcn/ui, base do design system deste repo.
- Prevalência: baixa entre starters. Na descoberta de 2026-12-23, as páginas do Makerkit, do Supastarter e do Achromatic
  não listavam ações em lote. A documentação do Achromatic cita exclusão em lote de até 100 linhas na tela de
  notificações do admin. O valor é médio por isso.
- Fontes, lidas na descoberta e não reabertas ao gravar esta spec: <https://ui.shadcn.com/docs/components/data-table> ·
  <https://www.achromatic.dev/docs/starter-kits/pro-nextjs-prisma/admin-panel/notifications>

**Reabertura.** Em 2026-10-16 o tema foi descartado e deixado para cada fork
([registro de auditoria](../reference/AUDIT.md)). Até então, o `Table` repassava a seleção do antd sem código novo. O antd
saiu na PR #79, e hoje cada fork teria de construir seleção, acessibilidade e rota por conta própria.

## Proposta — corte de MVP

- [ ] O `Table` aceita seleção opcional: caixa por linha, caixa no cabeçalho para as linhas visíveis e estado parcial.
- [ ] Ao marcar linhas em `entity`, aparece uma barra com a contagem e as ações excluir, ativar, desativar e limpar
      seleção.
- [ ] Excluir em lote pede uma única confirmação, que diz quantos registros serão excluídos.
- [ ] A exclusão em lote oferece desfazer pela mesma janela de 8 segundos da exclusão simples.
- [ ] Cada lote aceita até 100 registros. Acima disso, a barra avisa e bloqueia as ações, e a API recusa com erro por
      código.
- [ ] A API não altera registro de outra organização e responde quantos foram aplicados.
- [ ] A tela diz quando só parte do lote funcionou, tanto na ação quanto no desfazer.
- [ ] Durante a personificação não há seleção nem barra de ações.
- [ ] Teclado e leitor de tela operam a seleção, com nome acessível por linha e contagem anunciada.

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
- `server-side-list-search`, proposta em outro card, e [`list-column-sorting`](list-column-sorting.md), adiada, também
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

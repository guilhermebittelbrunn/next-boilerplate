# Handoff: seleção múltipla e ações em lote

Implementado o blueprint do [`plan.md`](../analyze/plan.md) inteiro. Nada foi commitado. Nenhum app subiu e nada foi
visto em navegador: tudo que depende de tela renderizada está em "A verificar no `/test`".

## Blueprint → arquivos

| Item | Arquivos |
|------|----------|
| SDK (§8.1) | `packages/sdk/src/types/entity/entity.ts`, `src/actions/entity/action.ts`, `__tests__/entityBulkAction.test.ts` |
| Validação (§8.2) | `apps/api/(shared)/validation/entity.schema.ts` (`parseBulkEntity`, `parseBulkEntityStatus`) |
| Rotas (§8.2) | `apps/api/app/(routes)/entities/bulk/{delete,restore,status}/route.ts` |
| Repositório (§8.3) | `apps/api/(shared)/repositories/entity.repository.ts` (`deleteBulkInOrganization`, `restoreBulkInOrganization`, `setEnabledBulkInOrganization`, `writeBulk` privado) |
| Testes da API | `__tests__/entitiesRouteBulk.test.ts`, `entityBulk.emulator.test.ts`, `entitiesRouteImpersonation.test.ts` |
| `Table` e `Checkbox` (§9.1) | `packages/design-system/components/ui/table.tsx`, `checkbox.tsx`, `__tests__/tableSelection.test.tsx`, `shadcnDivergences.test.ts` |
| Hooks (§9.2) | `entities/(hooks)/useEntityBulkActions.tsx`, `useEntitySelection.ts` |
| Barra e lista (§9.2) | `entities/(components)/EntitySelectionBar.tsx`, `(pages)/(home)/EntitiesListClient.tsx` |
| Testes do app | `apps/app/__tests__/useEntityBulkActions.test.tsx`, `entitiesListSelection.test.tsx`, `entitiesListReadOnly.test.tsx` |
| i18n (§7) | `translations/apps/app/pages/common/entities.ts`, `components/ui/table.ts`, `packages/shared/utils.ts` |
| Docs (§9.3) | `apps/app/CLAUDE.md`, `packages/CLAUDE.md`, `docs/SECURITY.md`, `docs/PAYMENTS.md` |

## Contrato

`apiClient.entity.deleteBulk(ids)`, `restoreBulk(ids)` e `updateStatusBulk(ids, enabled)` respondem
`BulkEntityResultDTO` (`{ applied, changedIds }`). `ENTITY_BULK_MAX_IDS = 100` vem do SDK e vale para a API e para a
barra. Só há adições; o único consumidor é a lista de `entity`. `Table` ganhou a prop opcional `selection`.

Código de erro novo: `BULK_LIMIT_EXCEEDED` (400), com entrada em `apiErrors` em pt-br, en e es.

## Desvios do plano

| Desvio | Motivo | Regra | Afeta o que a pessoa vê |
|--------|--------|-------|-------------------------|
| Os botões da barra ganham texto quando a própria barra passa de 672 px (`@2xl` de container), no lugar do `sm` de 640 px de tela (D9) | Pela conta das larguras, em 768 px com a sidebar aberta os quatro rótulos em espanhol não cabem em uma linha. A conta não foi medida em tela | `least_impact` | sim |
| Botões da barra têm `title` | Só com ícone, o mouse não tinha como saber o que cada um faz | `least_impact` | sim |
| Estado da seleção em `useEntitySelection.ts`, fora do `EntitiesListClient` | O Biome recusa o componente com complexidade 25 (máximo 15) | `repo_pattern` | não |
| Região de anúncio é `<output>` e não `<p role="status">` | `useSemanticElements` do Biome; o papel implícito é o mesmo | `repo_pattern` | não |
| A barra move o foco quando sai da página (`useLayoutEffect`), o mesmo recurso do `ActionsMenu` | O recarregamento pode desmontar a barra antes do callback do `mutate` | `repo_pattern` | não |
| Restauração em curso também bloqueia a barra | Evita excluir e restaurar os mesmos registros ao mesmo tempo | `least_impact` | sim |

## Atalhos deliberados

- `focusTable` acha a caixa do cabeçalho e a busca por `document.querySelector`. Vale com uma tabela por página; com
  duas, passe a buscar a partir de um `ref`.
- Mudar a prop `pagination.pageSize` em tempo de execução não limpa a seleção (a troca pelo seletor limpa). Nenhuma tela
  faz isso hoje.
- O interruptor das linhas fica desabilitado durante ativar, desativar e excluir em lote, mas não durante o desfazer.
  Nesse intervalo as linhas ainda não voltaram à lista.
- O bloqueio de clique repetido depende do re-render que o `isPending` provoca. Dois cliques no mesmo tick passariam.
- `writeBulk` mora no `EntityRepository`. Quando um segundo recurso precisar de lote, suba para o `BaseRepository`.

## Skills de design

| Skill | O que aconteceu |
|-------|-----------------|
| `hallmark` (componente) | Sistema travado em `docs/DESIGN.md`: sem tema, scaffold, `tokens.css`, carimbo ou log. Dispensado também o preview de oito estados, porque os estados são do `Button`. Picks: barra no `footer` do `Container`; contagem à esquerda em `font-medium tabular-nums`; `outline` para ativar, desativar e excluir (excluir com texto `text-destructive`); `ghost` para limpar; sem animação |
| `anti-ui-slop` | Propósito e contrato curto já estavam no plano §6.3. Nada mudou. Sem MCP do Uizze |
| `emil-design-eng` | Lida a checklist de revisão: press vem do `pressable` do `Button`, sem transição nova. Nada mudou |
| `break-ui` | Aplicada só por leitura, sem o toggle de fixtures. Daí saíram a função no `replace` do nome da linha (nome com `$&`) e o risco de 320 px abaixo |
| `web-design-guidelines` | Regras de `references/command.md` conferidas por leitura nos arquivos tocados: botão só com ícone tem nome, ícone decorativo com `aria-hidden`, exclusão com confirmação e desfazer, número por `Intl` |
| `thinkui-anti-slop` | Gate abaixo. Sem chave do ThinkUI |

Puladas: `frontend-design`, `ui-ux-pro-max` e `design-taste-frontend-v1`, porque a direção visual já estava decidida no
plano; `mobile-native`, que fica para a medição em 390 px; as de movimento, porque o diff não anima nada; `ask-sonner` e
`pick-ui-library`, porque não há toast de tipo novo nem biblioteca nova.

`sloplint` estático:

- `EntitySelectionBar.tsx --scope component`: 1 `FAIL` (26a) e 2 `REFLEX` (26b), todos dispensados. O lint não segue as
  classes de `:focus-visible`, `:active` e `:disabled` que moram no `Button`.
- `EntitiesListClient.tsx`, `table.tsx`, `checkbox.tsx --scope app`: 1 `FAIL` (27, `animate-spin` em `table.tsx:118`),
  linha anterior a este diff, e 1 `REFLEX` (26b). Dispensados.

Gate:

1. Específico: não muito. É o padrão de lote para o recurso de exemplo do boilerplate; o que é deste repo é o teto, o
   desfazer com limite de plano e a leitura durante personificação.
2. Evidência: passo pulado, sem chave.
3. Estados: esqueleto, vazio e excesso cobertos por teste de componente; nenhum visto em tela.
4. Conteúdo: nenhum nome ou número de exemplo no markup.
5. Hierarquia: na barra, a contagem; na tela, o título continua.
6. Limites: nada renderizado.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1528 arquivos, sem erro |
| `pnpm turbo run typecheck` (sdk, api, app, web, design-system, internationalization) | passou nos seis |
| `pnpm turbo run test` (sdk, api, app, web, design-system e dependências) | 13 tarefas ok; api 185 arquivos, app 224, web 55, design-system 24, sdk 8 |
| `pnpm --filter @repo/internationalization test` | 74 testes em 8 arquivos |
| `vitest` de emulador: `entityBulk`, `entityPlanLimit`, `organizationScope` | 16 testes em 3 arquivos |

O emulador rodou só com o Firestore, na porta 8591 e com JDK 21, por uma config temporária já apagada: a 8080 estava
ocupada por outro processo, sem Storage, e não foi derrubado. O `pnpm --filter api test:emulator` completo não rodou.

## A verificar no `/test`

Nada disto foi medido. O roteiro completo é a §10.2 do plano.

- 390 px: a barra cabe em uma linha e fica em até 80 px, inclusive em espanhol com mais de 100 marcadas; avatar e nome
  aparecem sem rolar; o aviso do Sonner não cobre a barra. Em 320 px, pela conta das larguras, a contagem quebra linha.
- 768 px e 1024 px: conferir onde os rótulos aparecem (container `@2xl`) e se a barra continua em uma linha.
- Claro e escuro: fundo e traço do estado parcial, linha marcada (`bg-accent/60`), texto destrutivo do botão "Excluir".
- Foco no navegador real, nas cinco linhas da tabela da §6.3. No jsdom passaram limpar, ativar/desativar, excluir,
  cancelar e falha ao excluir. Repro: marcar com espaço, Tab até a barra, acionar e ler `document.activeElement`.
- Foco permanece no botão acionado quando ativar ou desativar falha (sem teste). Repro: derrubar a API e acionar.
- Duplo clique rápido em ativar, desativar e confirmar exclusão dispara uma requisição só (aba Network).
- Desfazer depois de navegar para outra tela, e desfazer parcial com o plano cheio (`ENTITY_FREE_LIMIT`).
- `curl` nas três rotas: 101 ids dá 400 `BULK_LIMIT_EXCEEDED`; id de outra organização fica intacto; personificando, 403.
- Rate limit com `ARCJET_KEY`: as rotas novas caem no orçamento padrão.

## Lacunas de teste

- Sem teste de componente para "marcar mais linhas enquanto a requisição corre" e para a falha de ativar ou desativar.
- Sem teste do bloqueio do interruptor durante o lote.
- Sem spec nova no Playwright.

## Decisões em aberto e pendências

Nenhuma decisão bloqueia a entrega e não há pendência de infraestrutura. O achado do plano sobre o texto "não poderá ser
recuperado" na exclusão individual continua aberto e fora do escopo.

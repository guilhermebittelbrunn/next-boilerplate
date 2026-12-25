# Revisão: seleção múltipla e ações em lote

Revisão de `git diff origin/main...HEAD` (33 arquivos) contra `docs/review-checklist.md`, em 2026-12-23. Nenhum achado
bloqueante. Quatro correções pequenas, todas em `apps/app`, entraram em commits próprios. Nenhum app subiu e nenhuma
suíte rodou além da paridade de i18n.

## Branch

| Item | Valor |
|------|-------|
| Nome | `feat/list-bulk-actions`, definido pelo board e reutilizado |
| Base | `origin/main` |
| Validação do nome | passou na regex. Sem `project`, porque o diff toca vários apps e pacotes |

## Achados

Os caminhos de `entities/` ficam em `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/`.

| Severidade | Onde | Problema | Ação |
|------------|------|----------|------|
| 🟡 | `entities/(hooks)/useEntityBulkActions.tsx:87-143` | Ativar ou desativar gravava no cache só os `changedIds`. Se um colega já tinha desativado um registro que a tela mostrava ativo, o aviso dizia "2 entidades desativadas" e a linha continuava ativa até alguém recarregar. O teste do hook afirmava esse resultado | corrigido, com o teste |
| 🟡 | `entities/(pages)/(home)/EntitiesListClient.tsx:188-194` | O `Container` mantém o `footer` com `loadError`. Marcar linhas e recarregar com falha trocava a tabela pelo erro e deixava a barra, com "Excluir" agindo sobre linhas fora da tela | corrigido |
| 🟢 | `entities/(components)/EntitySelectionBar.tsx:113-114` | `has-[>svg]:px-0` e `@2xl:has-[>svg]:px-3` nunca casavam: o `Button` põe os filhos num `<div>` (`button.tsx`), então o SVG não é filho direto. O botão de 36 px ficava com 16 px de respiro de cada lado e o ícone transbordava a área útil | corrigido |
| 🟢 | `apps/app/__tests__/entitiesListSelection.test.tsx` | `afterEach(cleanup)` repetia o que `vitest.setup.ts` já faz (checklist §6) | corrigido |
| 🟢 | `entities/(hooks)/useEntityCrud.tsx:169-175` | O interruptor de uma linha não marcada continua livre durante o lote. Se ele falhar depois de o lote terminar, a reversão devolve a foto da lista inteira e a tela volta ao estado antigo das linhas do lote. O servidor fica certo. A causa é a reversão por foto, anterior a este diff (§14 do plano) | registrado |
| 🟢 | `entities/(hooks)/useEntitySelection.ts:26-29` | A seleção cruza com a lista carregada, não com as linhas filtradas. Com uma busca ativa, se um recarregamento trouxer uma linha marcada com nome novo que não casa mais com o termo, ela some da tela e segue na contagem | registrado |
| 🟢 | `specs/BACKLOG.md` | "Em andamento" diz "Nenhuma", e a spec está `in-progress` | fica para o fechamento da spec |

Conferido e sem problema:

| Tema | Evidência |
|------|-----------|
| Posse | `writeBulk` (`entity.repository.ts`) compara o `organizationId` gravado com o do contexto dentro da transação e recusa organização vazia. O id de organização vem do guard, nunca do corpo |
| Existência de id alheio | inexistente, malformado e de outra organização ficam fora de `applied` e de `changedIds`, sem distinção |
| Personificação | as três rotas usam `requireOrganizationApi`. O guard comum que ele compõe recusa escrita antes de o handler ler o corpo |
| Teto | `max(100)` roda antes do `transform` que tira repetidos; `parseRequestJson` corta em 100 KiB antes do Zod |
| Limite do plano | contagem e escrita na mesma transação, com a contagem antes do primeiro `update`; mesmo `resolvePlanLimit` da restauração individual |
| Transação | até 100 escritas e uma agregação; leituras antes das escritas |
| Papel e plano | mesma exigência das rotas individuais de excluir, editar e restaurar |
| `Table` sem `selection` | nenhuma célula nova, mesmo `colSpan`, `data-state` ausente |
| Limpeza da seleção | busca, botão de limpar busca, troca de página e de tamanho de página chamam `onChange([])`; "carregar mais" não |
| Acessibilidade por leitura | nome por linha e no cabeçalho, `aria-checked="mixed"` pelo Radix, região de anúncio montada fora da barra, botões de ícone com nome |
| i18n | chaves nos três idiomas e `BULK_LIMIT_EXCEEDED` em `apiErrors` |

A `security-audit` rodou em modo de orientação sobre as fronteiras acima e não confirmou nenhuma vulnerabilidade. O
volume de escrita (6.000 documentos por minuto por pessoa, na própria organização) já está em `docs/SECURITY.md`. A
`/code-review` nativa não rodou à parte; a leitura do diff foi feita nesta revisão.

O `sloplint` repetiu os três resultados de `EntitySelectionBar.tsx` e o `FAIL` de `table.tsx:118` que o handoff já
dispensa. A dispensa procede: foco, press e desabilitado moram no `Button`, e o `animate-spin` é anterior ao diff.

## Corte de MVP

Os nove itens da spec têm código correspondente. Não há item de "Fora do corte" implementado. As divergências em
relação ao plano são as seis que o handoff lista.

## Correções aplicadas

| Arquivo | O que mudou |
|---------|-------------|
| `useEntityBulkActions.tsx` | lote completo grava o estado em todos os ids enviados; lote parcial continua gravando só os alterados e recarrega. O resumo segue somando `changedIds.length` |
| `useEntityBulkActions.test.tsx` | o caso com `applied: 2` e um só alterado espera as duas linhas desativadas, e o título do teste diz isso |
| `EntitiesListClient.tsx` | a barra não aparece com erro de carga. A seleção é mantida e volta com a tabela |
| `EntitySelectionBar.tsx` | `px-0` e `@2xl:px-3` no lugar das classes que não casavam |
| `entitiesListSelection.test.tsx` | `cleanup` repetido removido |

O teste alterado não foi executado aqui.

## Decisões tomadas

| Decisão | Alternativa descartada | Regra | Produto |
|---------|------------------------|-------|---------|
| Lote completo grava todos os ids no cache | recarregar a lista sempre que `changedIds` for menor que o lote, o que contraria a regra do interruptor | `repo_pattern` | não |
| Esconder a barra com erro de carga e manter a seleção | limpar a seleção no erro; mudar o `Container` para todas as telas | `spec` | sim |
| Não mexer na reversão do interruptor individual | desabilitar todos os interruptores durante o lote | `policy` (mudança mínima; dívida vizinha vira achado) | não |
| Deixar o `BACKLOG.md` para o fechamento da spec | editar agora, com risco de conflito entre cards paralelos | `least_impact` | não |

## Raio de impacto

- `Table`: usado em usuários e auditoria do admin, membros, convites, sessões, atividade, créditos, compras e
  playground. Só a lista de `entity` passa `selection`.
- `Checkbox`: também aparece em `AccountRecoveryCodes`, no playground e na lista de espera da landing. Os três passam
  booleano, e a raiz ganhou apenas a classe `group` e as de estado parcial.
- SDK: só adições.
- E2E: `entityCrud.spec.ts` localiza linhas por texto e botões por nome, e não depende da posição da coluna.

## Verificar no `/test`

1. Suíte de `apps/app`, por causa das correções. Repro: `pnpm --filter app test`.
2. Estado desatualizado. Repro: abrir a lista, desativar um registro pela API em outra sessão, marcar esse e outro ativo
   e acionar "Desativar". As duas linhas têm de aparecer desativadas sem recarregar.
3. Barra com erro de carga. Repro: marcar linhas, derrubar a API e clicar em "Atualizar". A barra some com a tabela; ao
   tentar de novo com a API de pé, as marcas voltam.
4. Barra em 390 px, nos três idiomas e com mais de 100 marcadas: uma linha, até 80 px, ícones centrados. Conferir 320 px.
5. Rótulos da barra em 768 px e 1024 px, com a sidebar aberta. O respiro lateral diminuiu nesta revisão, então a conta do
   handoff mudou.
6. Foco no navegador, nas cinco linhas da tabela da §6.3 do plano, inclusive falha ao ativar ou desativar. Repro: acionar
   por teclado e ler `document.activeElement`.
7. Clique duplo rápido em ativar, desativar e confirmar exclusão gera uma requisição só. Repro: contar na aba Network.
8. Desfazer depois de sair da tela, e desfazer parcial com `ENTITY_FREE_LIMIT` quase cheio.
9. Aviso do Sonner não cobre a barra, e a caixa focada na última linha não fica atrás dela.
10. Contraste em claro e escuro: estado parcial, linha marcada e texto de "Excluir", inclusive com o mouse em cima.
11. `curl` nas três rotas: 101 ids dá 400 `BULK_LIMIT_EXCEEDED`; id de outra organização fica intacto; personificando, 403.
12. `pnpm --filter api test:emulator` completo. O handoff rodou três arquivos, só com o Firestore.
13. Uma tela com `Table` sem seleção (membros, por exemplo) continua igual.
14. 429 nas rotas novas com `ARCJET_KEY`. Sem a chave, registrar como não verificado.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| Marcar mais linhas enquanto a requisição corre | aberta, herdada |
| Falha ao ativar ou desativar: aviso, seleção mantida e foco | aberta, herdada |
| Interruptor da linha bloqueado durante o lote | aberta, herdada |
| Sem spec nova no Playwright | fora de escopo; a §10.1 do plano justifica |
| Barra escondida com `error` na lista | aberta, criada pela correção desta revisão |
| Lote completo com registro já no estado pedido | fechada pelo ajuste no teste do hook |

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1528 arquivos, sem erro |
| `pnpm turbo run typecheck` (api, app, web, sdk, design-system, internationalization) | 6 de 6 |
| `pnpm --filter @repo/internationalization test` | 74 testes em 8 arquivos |

Nenhuma pendência de infraestrutura. A varredura dos artefatos não achou senha, token nem e-mail.

## Commits

| # | Mensagem | Arquivos | Commit |
|---|----------|----------|--------|
| 1 | `fix(app): show the new status on every record of a full batch` | `useEntityBulkActions.tsx`, `useEntityBulkActions.test.tsx` | `6696207c` |
| 2 | `fix(app): hide the bulk bar while the list fails to load` | `EntitiesListClient.tsx` | `6a6b5c68` |
| 3 | `fix(app): apply the icon padding in the bulk action bar` | `EntitySelectionBar.tsx` | `c517b04f` |
| 4 | `test(app): rely on the shared cleanup in the selection suite` | `entitiesListSelection.test.tsx` | `8153d028` |
| 5 | `docs(features): list-bulk-actions` | `review/review.md`, `STATE.md` | este commit |

Os cinco vão para `origin/feat/list-bulk-actions` no mesmo push.

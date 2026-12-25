# Revisão: gerador de CRUD (`pnpm crud`)

Escopo: `git diff origin/main...HEAD` (57 arquivos). Nenhum bloqueante. Encontrei dez defeitos, corrigi todos.
Nada exige reimplementação.

## Branch

`feat/crud-code-generator`, reutilizada. O board deu o nome e ela está em dia com `origin/main`. O regex de
`.claude/agents/revisor-codigo.md` aceita o nome (forma sem `project`, para mudança em vários apps).

## Achados

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção (corrigidos)

| # | Onde | Problema | Ação |
|---|---|---|---|
| 1 | `scripts/crud-check.mjs:83` | O script gerava `product` e `category` com esses nomes. Num fork que já criou um `product`, o exemplo da documentação, a primeira geração é recusada e o job `generator` falha em toda PR | As respostas passam a usar `trialProduct` e `trialCategory` |
| 2 | `apps/api/__tests__/organizationRecords.test.ts:20` | A regex só casava `super(db, "x"` numa linha. Com nome a partir de uns 26 caracteres (o limite é 40), o Biome quebra a chamada e o teste procura o índice de `undefined`. Reproduzi com um nome de 40 | A regex aceita quebra de linha |
| 3 | `turbo/generators/crud/names.ts:29` | Campos `constructor` e `toString` geravam código que não passa no `typecheck` (reproduzido). O React Hook Form descarta o erro de um campo `root` antes de enviar. `actions` repetia a chave da coluna do menu | Os três casos viraram nomes reservados |
| 4 | `turbo/generators/crud/usedNames.ts:24` | Coleção declarada em constante não contava como usada. `purchaseRefund` era aceito e gravaria na coleção dos estornos | A busca também lê constantes `_TABLE` e `_COLLECTION`; recusa conferida |
| 5 | `turbo/generators/crud/templates/app.ts:178,180` | Texto longo e data obrigatórios saíam sem o asterisco no rótulo | O template passa `required` |
| 6 | `turbo/generators/crud/templates/app.ts:469` | Coluna de texto secundária usava `overflow-wrap: anywhere` sem largura mínima. Em tela estreita ela pode encolher até uma letra por linha | `min-w-32 max-w-md`. O `product` de exemplo não tem esse caso |
| 7 | `turbo/generators/crud/templates/app.ts:537` | A lista arredondava o número para três casas, e o formulário e a API aceitam mais: `0,0004` aparecia como `0` | `maximumFractionDigits: 20` |
| 8 | `turbo/generators/crud/writePlan.ts:102` | Uma escrita interrompida (disco cheio) deixava o arquivo pela metade, porque o destino só entrava na lista do rollback depois de gravado | O destino entra na lista antes; arquivo que já existe continua intocado |
| 9 | `turbo/generators/turbo.json` (novo) | Os testes do gerador leem arquivos de outros workspaces que não entravam no hash do turbo. Mudar `queryKeys.ts` devolvia o resultado antigo em cache; o CI não usa esse cache | `inputs` explícitos. O `--dry=json` lista 187 arquivos de fora do workspace |
| 10 | `docs/SETUP.md:207`, `docs/FORKING.md:214` | Os textos sobre o `changes` e a lista de jobs não citavam `generator` | Incluído |

### 🟡 Atenção (em aberto)

- `turbo/generators/crud/templates/app.ts:270`: dois switches acionados em sequência, com falha no primeiro, voltam a
  lista inteira ao estado anterior aos dois. O segundo aparece desligado até recarregar, embora a API o tenha salvo.
  `useEntityCrud.tsx` tem o mesmo comportamento. Ver a decisão 1.
- O handoff não responde ao gate de 6 perguntas da `docs/DESIGN.md`. Rodei o `sloplint` nos 26 `.tsx` de dois recursos
  gerados: 0 FAIL, 0 REFLEX, 0 WARN. O resto depende de renderizar.

### 🟢 Sugestão

- `turbo/generators/crud/prompts.ts:66`: os nomes só são validados no fim das perguntas. Um erro no primeiro perde tudo o
  que foi digitado. Ver a decisão 2.
- `scripts/crud-check.mjs`: a segunda geração é conferida só pelo código de saída 1 e pelos hashes, então outra falha com
  saída 1 também passaria. `runCrud.test.ts` cobre a mensagem.
- `scripts/crud-check.mjs`: interromper o comando pula o `finally` e deixa a cópia na pasta temporária.
- Rótulo com `${...}` sai escapado, mas o Biome o recusa (`noTemplateCurlyInString`). Aspas, crase, barra invertida,
  quebra de linha, U+2028 e emoji passaram.
- `usedNames.ts` (`titleConflicts`): só o rótulo do plural é comparado. Dois recursos com o mesmo rótulo no singular
  repetem "Criar X" e reprovam em `panelTitles.test.ts`.

### ✅ OK

- **Exclusão de conta:** cada recurso registrado é apagado por organização de que a pessoa é dona, incluindo o que está
  em soft delete. Organização de outro dono não é consultada. Uma falha não impede a etapa seguinte, e repetir o expurgo
  é seguro. Cobrança recusada marca as etapas como `skipped`.
- **Exportação:** traz só o que a pessoa criou, como em `entity`, e propaga `truncated`. O tipo do registro sai do
  contrato do SDK, então coleção declarada e não registrada não compila.
- **API gerada:** todo handler passa por `requireOrganizationApi`, e todo id é lido pelo predicado da organização, com
  404 para o que é de outra. A organização e o autor vêm do contexto, e o Zod descarta chave desconhecida do corpo.
- **Injeção e caminho:** identificadores são limitados por regex e rótulos entram por `JSON.stringify`. Não achei como
  sair da pasta do repositório pelo nome.
- **CI:** o job herda `contents: read`, não usa segredo e tem as actions fixadas por SHA. O filtro de caminho cobre
  `turbo/` e `scripts/`.
- **Corte da spec:** os oito itens têm código. O registro em `apps/api` desvia do "nenhum no core" da spec, e o plano já
  registrava isso (D3).

## Raio de impacto

- `ErasureStepName` ganhou `RegisteredRecordKey`, que no core é vazio: exclusão e exportação respondem como antes.
- O SDK e o design system do core não mudaram.
- `turbo/generators` agora é workspace, e seus testes entram em `pnpm test` e no `verify`.

## Verificar no `/test`

1. Telas geradas nunca foram abertas. Gerar `product` numa cópia, subir emuladores, `api` e `app`, e percorrer lista,
   criar, editar, alternar, excluir e desfazer, em claro, escuro, celular e nos três idiomas.
2. Exclusão e exportação de conta com recurso gerado. Duas pessoas, um registro em cada organização e um criado na
   organização da outra. Conferir a coleção no emulador e `records.products` no arquivo.
3. As correções 5, 6 e 7 na tela. Gerar um recurso com `textarea` e `date` obrigatórios, um segundo `text` opcional e um
   `number`; gravar `0,0004` e abrir a lista em 375 px.
4. Perguntas do terminal com seleção, opções e switch, comparando a saída com a do arquivo equivalente
   (`diff -r` entre duas cópias). Cancelar no meio não pode mudar arquivo.
5. `pnpm turbo run test:emulator` no worktree (JDK 21): um dos testes alterados é de emulador e não rodou em nenhuma
   etapa.
6. `pnpm turbo run lint typecheck test` no worktree sem recurso gerado. O handoff registra que essa execução foi
   interrompida.
7. Tempo do job `generator` no GitHub Actions. O teto é 15 minutos, e aqui o comando levou 7min29s sob carga alta.
8. Data `2026-01-01` com fuso de São Paulo: a lista tem de mostrar o mesmo dia.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| Recurso gerado sem teste de emulador nem E2E (handoff) | aberta; item 2 acima cobre uma vez, à mão |
| `pnpm build` com recurso gerado (handoff) | aberta |
| `sloplint` nos `.tsx` gerados (handoff) | fechada aqui |
| Campos `root`, `actions` e `constructor` recusados | aberta; caso a mais em `answers.test.ts` |
| `purchaseRefund` recusado | aberta; caso a mais em `usedNames.test.ts` |
| Nome de 40 caracteres e rótulos com aspas, crase e quebra de linha | aberta; conferi à mão numa cópia |
| Rollback de arquivo novo gravado pela metade | aberta; só existe o caso do arquivo somente leitura |

## Decisões em aberto

1. **Rollback do switch.** Recomendo manter o gerado igual a `entity` nesta PR e corrigir os dois juntos depois,
   restaurando só os campos da linha que falhou.
2. **Validação durante as perguntas.** Recomendo deixar para depois. O arquivo de respostas é o caminho da skill, e o erro
   no fim lista todos os problemas.
3. **`generator` como check obrigatório.** Recomendo exigir no core, onde o template envelhece quando `entity` muda, e
   deixar opcional no fork, que paga os minutos. A lista de `docs/SETUP.md` não foi alterada.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1548 arquivos, sem erro |
| `turbo run typecheck` em `@repo/generators`, `api`, `app` e `@repo/sdk` | 4 de 4 |
| `pnpm crud:check`, já com as correções de código | saiu 0 em 7min29s; 32 de 32 tarefas na cópia, sem cache (190 arquivos de teste na `api`, 226 na `app`) |
| Cópia com nome de 40 caracteres e recurso com todos os tipos | `typecheck` limpo; lint acusa só o rótulo com `${...}` |

Não alterei tradução no core. A paridade rodou dentro do `crud:check`, com dois recursos gerados, e passou.

## Plano de commits

1. `test(api): match the collection name when the constructor call wraps`
   - `apps/api/__tests__/organizationRecords.test.ts`
2. `fix(generators): refuse field and collection names that break the generated code`
   - `turbo/generators/crud/names.ts`
   - `turbo/generators/crud/usedNames.ts`
3. `fix(generators): mark required fields and keep number and text columns readable`
   - `turbo/generators/crud/templates/app.ts`
4. `fix(generators): remove a half-written file when the generation fails`
   - `turbo/generators/crud/writePlan.ts`
5. `fix(generators): invalidate the test cache when a registry file changes`
   - `turbo/generators/turbo.json`
6. `ci: run the generator check under names a fork would not take`
   - `scripts/crud-check.mjs`
7. `docs: list the generator job among the ones a docs-only change skips`
   - `docs/SETUP.md`
   - `docs/FORKING.md`
8. `docs(features): crud-code-generator review`
   - `docs/features/crud-code-generator/review/review.md`
   - `docs/features/crud-code-generator/STATE.md`

## Commits realizados

- `9ab39643` test(api): match the collection name when the constructor call wraps
- `e0e85c0f` fix(generators): refuse field and collection names that break the generated code
- `49565878` fix(generators): mark required fields and keep number and text columns readable
- `de69fc1f` fix(generators): remove a half-written file when the generation fails
- `977cf44f` fix(generators): invalidate the test cache when a registry file changes
- `672e5c5d` ci: run the generator check under names a fork would not take
- `8eadcae2` docs: list the generator job among the ones a docs-only change skips

O commit deste relatório vem em seguida. Todos vão para `origin/feat/crud-code-generator` no mesmo push.

A revisão rodou em modo board. As três decisões em aberto ficaram com a recomendação: nenhuma mudou código.

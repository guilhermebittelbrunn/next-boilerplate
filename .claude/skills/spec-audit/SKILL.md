---
name: spec-audit
description: Reconcilia o backlog de specs (specs/features/) com a realidade do código e do pipeline — confere no código se o corte de MVP de cada spec foi entregue, cruza com docs/features/*/STATE.md, corrige os status, detecta deriva, move as specs entregues para docs/features/<slug>/spec.md, regrava a fila em specs/BACKLOG.md e a evidência em specs/reference/AUDIT.md. Também fecha uma única spec na branch da feature, depois do /test (§4.2). Use no /spec --sync, no /spec --close, ou quando desconfiar que o backlog está mentindo.
---

# Auditoria do backlog de specs

O `status` gravado numa spec é **uma afirmação, não um fato**. Esta skill verifica cada afirmação contra o
código e fecha o loop `/spec → /analyze → /develop → /review → /test → /spec --close`.

Ela tem dois modos:

| modo | onde roda | o que faz |
|------|-----------|-----------|
| `--close` | na branch da feature, depois do `/test` | confere e arquiva **só a spec daquela feature** (§4.2) |
| `--sync` | a partir de `main` atualizada | audita o backlog inteiro (§1 a §8) e confirma o merge das specs já fechadas (§3.1) |

No `--close`, siga só o §4.2; ele cita os trechos do §2, §4.1 e §5 que usa.

Regra que governa tudo: **o código é a verdade.** Se o frontmatter diz `proposed` e a capacidade está
implementada, o frontmatter está errado.

## 1. Levante o material

**Antes de tudo, meça o quanto o backlog está defasado.** O `specs/reference/AUDIT.md` registra a data e a PR da
última auditoria; compare com o que já entrou em `main`:

```bash
git fetch origin --quiet
git log origin/main --oneline -5          # o que mergeou desde a última auditoria
grep -n "Última rodada" specs/reference/AUDIT.md
```

Se mergeou PR depois da auditoria registrada, **essas entregas ainda não foram reconciliadas** — é o
trabalho óbvio desta rodada, e começar por ele evita auditar uma fila que já mudou. Já aconteceu de o
`BACKLOG.md` dizer "pós-PR #19" com a #20 mergeada, e o desvio só foi pego na mão.

```bash
ls specs/features/*.md
ls docs/features/*/spec.md 2>/dev/null    # specs já entregues e arquivadas
grep -l '' docs/features/*/STATE.md 2>/dev/null
```

Para cada spec, leia o frontmatter (`id`, `status`, `feature`, `depends_on`) e a seção
**"Proposta — corte de MVP"** (a lista de capacidades é o que você vai verificar).

Contrato do backlog e valores válidos de `status`: [`specs/README.md`](../../../specs/README.md).

## 2. Verifique cada spec no código

Audite **tudo que ainda está em `specs/`**, exceto `rejected` (esse, só sob suspeita de regressão — §5).
Isso inclui três casos que é fácil deixar de fora:

- **`done` ainda em `specs/`** — é um estado inconsistente por definição: entregue deveria ter sido
  arquivado. Confirme no código; se bater, **arquive agora** (§4.1); se não bater, é **regressão** (§5).
  Sem esta linha o loop teria um estado absorvente — o `/analyze` detecta essa spec e não tem quem a
  resolva.
- **`deferred`** — adiar não impede que outra tarefa entregue o escopo por tabela. Verifique.
- **`superseded`** — confirme que a spec que a absorveu existe e ainda está viva.

Para **cada item do corte de MVP**, procure a evidência de implementação nas camadas que a spec declarou em
"Impacto por camada":

| Camada | Onde procurar a evidência |
|--------|---------------------------|
| Contrato | `packages/sdk/src/actions/**`, `packages/sdk/src/types/**` |
| API | `apps/api/app/(routes)/**`, `(shared)/repositories`, `(shared)/validation`, `(guards)` |
| App | `apps/app/app/[locale]/**`, `shared/hooks`, `shared/components` |
| Landing | `apps/web/app/[locale]/**` |
| Packages | `packages/<nome>/**` (exports reais no `package.json` **e** arquivo no disco) |
| i18n | `packages/internationalization/translations/**` |
| Infra | `firestore.rules`, `firestore.indexes.json`, `turbo.json`, `.github/workflows`, `env.ts`/`keys.ts` |

Classifique cada item em: **implementado** · **parcial** · **ausente**.

### Cuidados que evitam falso positivo

- **Export declarado ≠ arquivo existente.** Confira o disco, não só o `package.json`.
- **Código morto conta como ausente.** Função que ninguém chama, `keys.ts` sem a env, handler com corpo
  vazio ou `// TODO` não é entrega.
- **Documentação não é evidência.** Um `docs/*.md` descrevendo o recurso como pronto vale zero — se houver
  divergência entre doc e código, **registre-a**: é achado de auditoria.
- **Teste não é entrega**, mas entrega sem teste vira nota no relatório.

## 3. Cruze com o pipeline

Para cada `docs/features/*/STATE.md`:

- Leia o frontmatter (`slug`, `spec`, `branch`) e a tabela de etapas.
- Feature com `spec: <id>` e todas as etapas até `test` em `done` → forte indício de spec entregue (mas
  ainda **confirme no código**, §2).
- Feature em andamento → a spec correspondente deve estar `in-progress`.
- Feature sem `spec:` cujo escopo casa com uma spec → o vínculo faltou; proponha preenchê-lo nos dois
  lados.

### 3.1 Specs fechadas na branch antes do merge

O fechamento na branch (§4.2) arquiva a spec antes de a PR entrar em `main`. Cabe ao `--sync` confirmar o
que ficou pendente. Para cada `docs/features/*/spec.md` cuja seção "Conferência da entrega" diz
`PR: pendente de merge`, ou cuja linha em "Entregues" do `BACKLOG.md` está `(aguardando merge)`:

- confirme que o commit está em `origin/main` e que o CI passou no SHA de merge (`gh pr view`,
  `gh run list`);
- se passou, troque o `pendente de merge` pelo número da PR e pelo SHA, tire o `(aguardando merge)` do
  `BACKLOG.md` e escreva a linha detalhada em "Entregues" do `reference/AUDIT.md`;
- se o merge saiu com CI vermelho, ou o código da entrega não está mais em `main`, é achado bloqueante
  (§5, regressão). Não reabra a spec em silêncio.

Spec que está em `specs/` como `in-progress` em `main`, com a feature ainda em branch aberta, não é
regressão: o fechamento está na branch e chega junto com o merge.

## 4. Aplique as transições

| Achado | Transição | Observação |
|--------|-----------|------------|
| Todos os itens do MVP implementados | → `done` + **arquive** (§ 4.1) | preencha `feature: <slug>` e a data |
| Parte implementada, feature em andamento | → `in-progress` | liste os itens que faltam; **não** arquive |
| Parte implementada, **nenhuma** feature ativa | mantenha o status | **entrega parcial órfã** — sinalize alto |
| Nada implementado | mantenha | - |
| Escopo absorvido por outra spec | → `superseded` | aponte o `id` que a absorveu; **fica em `specs/`** |
| Tornou-se irrelevante | **proponha** `rejected` | ⚠️ **não aplique** — decisão do usuário |

### 4.1 Arquivar a spec entregue (o movimento)

Uma spec `done` **sai de `specs/`** e passa a viver junto da feature que a implementou. É isso que mantém
`specs/` como "o que falta" em vez de virar um arquivo morto crescente.

1. Descubra o `<slug>` da feature: pelo `feature:` do frontmatter, ou pelo `docs/features/*/STATE.md` que
   traz `spec: <id>`. **Sem slug identificado, não mova** — reporte e peça a decisão.
2. Confirme que `docs/features/<slug>/` existe. Se não existir, algo está errado (spec entregue sem
   feature registrada): reporte em vez de criar a pasta.
3. **Se `docs/features/<slug>/spec.md` já existir, PARE.** Não sobrescreva e **nunca** use `git mv -f`:
   ou a spec já foi arquivada (e a que está em `specs/` é duplicata a investigar), ou duas specs
   diferentes apontam para a mesma feature. Reporte a colisão com os dois caminhos e peça decisão.
4. Atualize o frontmatter **antes** de mover: `status: done`, `feature: <slug>`, `updated` de hoje.
5. Mova preservando o histórico do arquivo:

   ```bash
   git mv specs/features/<id>.md docs/features/<slug>/spec.md
   ```

   Se o arquivo ainda não estiver rastreado pelo git, use `mv` simples — mas prefira `git mv` sempre que
   possível, porque a rastreabilidade do arquivo é metade do valor de guardar a spec.
6. No `BACKLOG.md`, tire a spec da fila e registre-a na seção **Entregues** (uma linha: id, data, link para o
   novo caminho). O detalhe da conferência (itens do corte, PRs, `/test`, derivas) vai para a seção **Entregues**
   do `reference/AUDIT.md`. **O id nunca some do índice** — some da fila.
7. Se o `docs/features/<slug>/STATE.md` ainda não citar a spec, acrescente `spec: <id>` ao frontmatter.
8. **Conserte os links que o movimento quebrou.** Toda spec que citava `](<id>.md)` agora aponta para
   nada — as specs restantes se referenciam entre si o tempo todo (`depends_on`, "bloqueada por",
   comparações de esforço). Varra e corrija:

   ```bash
   grep -rn "](<id>.md)\|features/<id>.md\|specs/<id>.md" specs/ docs/
   ```

   O alvo novo é `](../../docs/features/<slug>/spec.md)` a partir de `specs/features/` e de `specs/reference/`, e
   `](../docs/features/<slug>/spec.md)` a partir do `specs/BACKLOG.md`. De dentro de `docs/features/<slug>/<etapa>/`
   (o `analyze/plan.md` e o `review/review.md` citam a spec no cabeçalho), o alvo novo é `](../spec.md)`; de outra pasta
   de `docs/features/`, como a de uma fatia sem `spec.md` próprio, é `](../../<slug>/spec.md)`. Os artefatos antigos
   citam a spec como `specs/<id>.md`, sem `features/`, e é por isso que o `grep` acima procura os dois.
   Reescreva também os links de **saída** da spec movida: `../reference/research/*.md` vira
   `../../../specs/reference/research/*.md`, spec viva vira `../../../specs/features/<id>.md`, e
   `../../docs/...` vira `../../...`. Três specs ficaram com link morto por uma rodada inteira porque este
   passo não existia.
9. **Quando quem arquiva é o `--sync`** (a spec foi entregue e ninguém rodou o `--close`), escreva a linha
   no `CHANGELOG.md` pelo passo 6 do §4.2, com as mesmas regras: só no core, nada se o id já estiver no
   arquivo, sem subir versão, e uma falha aqui não para a auditoria. Sem branch aberta, as linhas de "O
   que o fork precisa fazer" saem do diff da PR que entregou a feature (o merge citado no `STATE.md` ou
   achado no `git log`) e das pendências da feature no `docs/PRE-PRODUCTION.md`. Sem esse passo, a spec
   que ninguém fechou nunca entra no `CHANGELOG.md`.

**Nunca apague uma spec.** `done` é movida; `rejected` e `superseded` ficam em `specs/features/` como memória
institucional — é o que impede o `/spec` de repropor a mesma coisa na rodada seguinte.

> **Commit:** o caminho normal é o fechamento na própria branch da feature (§4.2), que gera o commit
> `docs(specs): close <id>`. Quando o `--sync` acha uma spec entregue que ninguém fechou, o arquivamento
> vira, junto com a linha do `CHANGELOG.md`, um commit `docs(specs)` da rodada de auditoria. Nos dois
> casos, não commite por conta própria: [`git-commits.md`](../../rules/git-commits.md) exige aprovação
> explícita.

### 4.2 Fechar a spec na branch da feature (`/spec --close`)

O arquivamento pertence à branch que entregou a feature. Se ele esperar o `--sync` da rodada seguinte, a
próxima branch nasce de uma `main` em que a spec entregue ainda está em `specs/` como `in-progress`, e quem
pega a próxima tarefa tem de reconstruir o que foi feito. Fechando na mesma branch, a spec, o `BACKLOG.md`
e o código entram juntos na PR: depois do merge, a próxima tarefa já encontra o backlog atualizado.

**Quando:** depois do `/test` com `test = done`, na branch da feature, para uma feature cujo `STATE.md` tem
`spec: <id>`. Tarefa direta (sem spec) não tem o que fechar.

**Escopo:** só a spec daquela feature. O fechamento não é auditoria: não reconfere as outras specs, não
remede gate, não recalcula lote paralelo e não acrescenta conteúdo ao `reference/AUDIT.md`. É isso que
permite cada branch fechar a própria spec sem brigar com as outras branches pelo mesmo arquivo. Fora da
spec e do `BACKLOG.md`, só duas edições são permitidas: acrescentar a linha da spec no `CHANGELOG.md` da
raiz (passo 6, só no core) e trocar o alvo dos links que o movimento quebrou, em qualquer arquivo, inclusive no
`AUDIT.md`: link morto não espera o `--sync`.

1. **Pré-condições.** Pare e reporte se qualquer uma falhar:
   - a branch atual não é protegida (`git rev-parse --abbrev-ref HEAD`);
   - o `STATE.md` da feature tem `spec: <id>` e `test = done`;
   - `specs/features/<id>.md` existe e `docs/features/<slug>/spec.md` não existe (colisão: §4.1, passo 3).
2. **Confira o corte no código do working tree**, com as mesmas regras do §2: cada item com evidência
   `arquivo:linha`. Use também o `test/report.md` da feature, mas como pista, não como prova. Item que
   depende de infra externa conta como entregue quando o código e o modo degradado existem e a pendência
   está no `docs/PRE-PRODUCTION.md`.
   - Corte incompleto: **não feche**. A spec continua `in-progress`; liste o que falta e pare.
   - Deriva: aplique o §5 só a esta spec.
3. **Registre a conferência no próprio arquivo da spec**, numa seção final `## Conferência da entrega`:
   os itens do corte com `arquivo:linha`, o placar do `/test` (aprovados, não verificados), a deriva, as
   pendências de infra e a branch. Escreva `PR: pendente de merge`. É essa seção que a próxima tarefa lê
   para entender o que foi entregue sem reabrir o diff.
4. **Arquive** pelos passos 4, 5, 7 e 8 do §4.1: frontmatter (`status: done`, `feature: <slug>`,
   `updated`), `git mv` para `docs/features/<slug>/spec.md` e links corrigidos.
5. **Edite o `BACKLOG.md` só nas linhas desta spec**, sem regravar o arquivo:
   - tire a linha da "Ordem recomendada" (renumere as que sobram) ou de "Em andamento";
   - nas specs cujo `depends_on` cita este `id`, atualize a observação de bloqueio, que deixou de valer;
   - acrescente a linha em "Entregues" com a data e o link novo, marcada `(aguardando merge)`;
   - ajuste os contadores por `status`.
6. **Acrescente a entrada no `CHANGELOG.md` da raiz**, em `## [Não lançado]`:
   - Só no core: se o `name` do `package.json` da raiz não é `next-forge`, o repositório é um fork e o
     `CHANGELOG.md` é o do core, que o fork não edita. Pule o passo e diga isso no relato.
   - Se o `id` já aparece no arquivo como ``[`<id>`]``, não escreva de novo. Isso torna o passo seguro
     para repetir e cobre a spec que já entrou numa versão cortada.
   - Uma linha no subtítulo do tipo da mudança (`### Adicionado`, `### Alterado`, `### Corrigido` ou
     `### Removido`; crie o subtítulo se faltar):
     ``- <title da spec> ([`<id>`](docs/features/<slug>/spec.md))``.
   - Se a "Conferência da entrega" lista pendência de infra, ou o diff da branch traz variável nova em
     `.env.example`, índice em `firestore.indexes.json`, mudança em `firestore.rules`/`storage.rules`,
     migração nova em `apps/api/migrations` ou export/campo removido ou renomeado em `packages/sdk/src`, acrescente em
     `### O que o fork precisa fazer` uma linha por passo, começando pelo `id` e apontando a seção do
     `docs/PRE-PRODUCTION.md`. Remoção ou renomeação no SDK é quebra: diga isso na linha.
   - Não suba a versão nem crie tag. Cortar a versão é manual (cabeçalho do `CHANGELOG.md`).
   - Duas branches que fecham em paralelo no mesmo subtítulo acrescentam no mesmo ponto, e a segunda
     PR conflita aqui. A resolução é manter as duas linhas; não há reordenação a fazer.
   - Se a linha não puder ser escrita (arquivo ausente, sem `## [Não lançado]`), o fechamento segue e o
     motivo entra no relato. Este passo não é critério de parada.
7. **Relate** ao orquestrador: o que foi conferido, para onde a spec foi, as linhas do `BACKLOG.md` e do
   `CHANGELOG.md` que mudaram e o commit proposto, `docs(specs): close <id>`, que entra antes do
   `docs(features): <slug>` e leva o rename, o `BACKLOG.md`, o `CHANGELOG.md` e os links corrigidos.

Se a PR não for mergeada, nada vaza: a `main` continua com a spec em `specs/` e o fechamento fica na branch
abandonada. Quem confirma o merge e o CI verde é o `--sync` seguinte (§3.1).

## 5. Detecte deriva

**Deriva** = o corte de MVP foi implementado, mas **diferente** do especificado (outro modelo de dados,
outra área do painel, capacidade extra, capacidade silenciosamente cortada).

Deriva não é erro — é informação. Para cada caso, diga qual das duas ocorreu:

- **a spec estava errada** → atualize a spec para refletir a realidade, com uma linha de nota;
- **a implementação desviou** → registre como achado para o usuário decidir.

Verifique também **regressão**: spec `done` cuja capacidade não está mais no código (removida num refactor).
Isso é achado bloqueante — reporte, não rebaixe o status em silêncio.

## 6. Compute os lotes paralelos

Depois que os status estão reconciliados — e **só depois**, porque o cálculo lê o `status` corrigido, não o
gravado —, monte os **lotes paralelizáveis**: conjuntos de specs que podem ser executadas ao mesmo tempo,
em workspaces diferentes, sem brigar pelo mesmo arquivo.

Isto é o que o `depends_on` **não** resolve. Ele modela ordem lógica ("A precisa de B"), não contenção de
arquivo: duas specs com `depends_on: []` podem alterar as duas o mesmo
`apps/api/(shared)/repositories/base.repository.ts`. Quem modela isso é o `contends_on`
([contrato](../../../specs/README.md#depends_on--contends_on)).

### O algoritmo

1. **Filtre as elegíveis.** `status` em `proposed`/`approved`, **e** `depends_on` **satisfeito** (toda
   dependência entregue e arquivada). Exclua `deferred`, `rejected`, `superseded` e `in-progress`.
   > Spec entregue mas **ainda não mergeada** conta como `in-progress`: o código dela não está em `main`, e
   > quem depender dela vai ramificar de uma base que não a contém.
2. **Ordene pela prioridade do backlog** — a ordem da seção "Ordem recomendada", não a alfabética.
3. **Monte gulosamente.** Percorra a lista em ordem; a spec entra no lote atual se seu `contends_on` for
   **disjunto** do de **todas** as specs já no lote. Senão, tenta a próxima; o que sobrar abre lote novo.
4. **Teto de 3 specs por lote.** Acima disso, o custo de token e a revisão humana no dia seguinte deixam de
   compensar. Registre isso como **decisão**, não como limite técnico — se um dia a revisão deixar de ser o
   gargalo, o teto sobe.

Leia o `contends_on` do frontmatter **do disco**; não o reconstrua de memória nem o deduza do `area:`.

### O que escrever no `reference/AUDIT.md`

Seção **"Lotes paralelos"** do `reference/AUDIT.md`, contendo:

- a **tabela dos lotes** — lote · specs · o que cada uma toca · por que não colidem;
- **por que uma spec ficou de fora do lote 1, nominalmente** — é a parte que se consulta de verdade
  (ex.: "`audit-log` não entra com `cursor-pagination`: as duas alteram `base.repository.ts`"). Diga também
  quando a spec ficou de fora **sem colisão**, barrada só pelo teto de 3: é informação diferente;
- a **nota de processo**: só **um** workspace roda a auditoria (`--audit-only`); os demais usam
  `--no-audit`. Sem isso, o `BACKLOG.md` é reescrito por 3 agents ao mesmo tempo;
- a **ressalva honesta**: lote disjunto em `contends_on` **reduz** conflito, não elimina. Duas features
  ainda podem brigar num arquivo que nenhuma das duas previu.

## 7. Regrave o `BACKLOG.md` e o `reference/AUDIT.md`

São dois arquivos com leitores diferentes, e a separação é o que mantém o backlog legível.

**`specs/BACKLOG.md` é para o usuário decidir.** Cabe numa tela e não traz evidência de auditoria: nada de âncora
`arquivo:linha`, gate, deriva ou achado. Seções, nesta ordem:

1. **Ordem recomendada**: tabela com `#`, spec (link), o quê (uma linha), status, valor e esforço, e o próximo
   comando. Só `approved`, ordenadas por prioridade (`value` alto e `effort` baixo primeiro), respeitando
   `depends_on`. Spec `approved` cujo `depends_on` aponta para spec não-`done` **não** pode ser recomendada como
   próxima; sinalize o bloqueio na linha.
2. **Em andamento** (`in-progress`), **Aguardando triagem** (`proposed`) e **Adiadas e rejeitadas**
   (`deferred`, `rejected`, `superseded`, com o motivo em uma linha).
3. **Tarefas diretas**: as poucas que vêm a seguir, em uma linha cada, com link para o achado no `AUDIT.md`.
4. **Precisam de decisão**: só as abertas, com a recomendação.
5. **Entregues**: uma linha por spec arquivada (id, data, link para `docs/features/<slug>/spec.md`). O índice é a
   única visão que mostra entregue e pendente lado a lado.
6. Contadores por `status` e a data da última auditoria, numa linha, com link para o `AUDIT.md`.

**`specs/reference/AUDIT.md` é a evidência.** Regrave o cabeçalho "Última rodada" e as seções que a rodada
tocou: entregas conferidas, tarefas diretas entregues, gates, lotes paralelos (§6), decisões estacionadas,
dependências, a tabela detalhada de Entregues, contradições doc × código, deriva, achados e pendências.
Preserve o que a rodada não tocou.

**Bloco Resumo das specs.** Toda spec em `specs/features/` abre com o bloco **Resumo** (ver
[`TEMPLATE.md`](../../../specs/reference/TEMPLATE.md)). Spec cujo status, valor, esforço ou próximo passo mudou
nesta rodada tem o Resumo atualizado junto. Spec sem Resumo ganha um.

## 8. Relatório

```markdown
## Auditoria do backlog — <YYYY-MM-DD>

**Verificadas:** N specs · **transições aplicadas:** N · **precisam de decisão:** N

### Transições aplicadas
| id | de → para | evidência (arquivo:linha) | arquivada em | CHANGELOG (linha escrita ou motivo do pulo) |

### Precisam de decisão
| id | recomendação | por quê |

### Deriva
| id | especificado | implementado | leitura |

### Lotes paralelos
| lote | specs | fora do lote 1 e por quê |

### Achados
- Entrega parcial órfã: <id> — <itens implementados sem feature ativa>
- Divergência doc × código: <arquivo> afirma X, código mostra Y
- Regressão: <id> — capacidade ausente no código
```

## Limites

- **Escreve em `specs/`** (`BACKLOG.md`, `features/`, `reference/AUDIT.md`) e, **só para arquivar a spec entregue**, cria `docs/features/<slug>/spec.md` e
  acrescenta o campo `spec:` ao `STATE.md` daquela feature. Nada além disso em `docs/features/**`. Ao
  arquivar, no `--close` ou no `--sync`, acrescenta também a linha da spec no `CHANGELOG.md` da raiz (só no
  core, passo 6 do §4.2).
- **No `--close`, o raio é uma spec só**: o arquivo dela, as linhas dela no `BACKLOG.md`, a linha dela no
  `CHANGELOG.md` e os links que o movimento quebrou, onde quer que estejam. No `reference/AUDIT.md`, só a troca do alvo desses links.
- **Nunca toque em `apps/**` ou `packages/**`.**
- **Nunca aplique `rejected`** por conta própria — proponha.
- **Nunca apague uma spec.** Entregue é **movida**; `superseded` e `rejected` ficam em `specs/`.
- **Nunca arquive sem verificar o código.** Mover uma spec por acreditar no `status` gravado destrói
  exatamente a garantia que esta skill existe para dar.
- **Não commite.** Ver [`git-commits.md`](../../rules/git-commits.md).
- Datas absolutas via `date '+%Y-%m-%d'`.

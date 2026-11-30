# Plano: versão do core, changelog próprio e roteiro de atualização dos forks

- **Spec de origem:** `specs/features/core-versioning-fork-updates.md` (status `approved` na entrada)
- **Rodada:** `/cycle` autônomo, sem perguntas ao usuário. As decisões tomadas sem confirmação estão em
  "Perguntas em aberto", cada uma com a opção adotada, a descartada e o motivo.
- **Precedente:** não há feature análoga. O mecanismo que esta tarefa altera é o fechamento de spec
  (`.claude/skills/spec-audit/SKILL.md` §4.2, `.claude/commands/spec.md` Passo 2.1,
  `.claude/commands/cycle.md` Passo 5.1).
- **Restrições da rodada:** o ciclo não cria tag, não faz push e não publica release. A tag `v1.0.0` é passo
  manual seu, depois do merge (decisão D3 do `specs/reference/AUDIT.md:901`).

---

## Etapa 1: Análise

### 1. Contexto

O repositório existe para gerar forks, mas não tem versão própria. O `CHANGELOG.md` da raiz tem 4.873 linhas
do next-forge, abre com `# v5.2.3 (Tue Nov 25 2025)` (`CHANGELOG.md:1`) e não cita nenhuma entrega do core. O
`package.json:9` diz `"version": "5.2.3"`, `git tag` volta vazio, e o roteiro de atualização é uma linha em
`docs/FORKING.md:88-89` (`git fetch upstream && git merge upstream/main`). Quem derivou um fork não sabe de
qual estado partiu, o que mudou depois, nem quais entregas pedem passo manual.

**Valor:** quem mantém um fork lê, numa página, o que chegou do core entre a versão de partida e a atual, e o
que precisa fazer à mão. O registro passa a nascer no fechamento da spec, sem depender de memória.

**Corte de MVP (da spec, não relitigado):**

1. Versão própria do core com regra escrita de quando sobe cada parte; cada versão vira uma tag.
2. `CHANGELOG.md` da raiz com as entregas por versão e uma seção "O que o fork precisa fazer".
3. O fork registra de qual versão partiu; o roteiro mostra como ver o que mudou desde ela.
4. O `/spec --close` acrescenta a entrada do changelog.
5. O histórico do next-forge sai do changelog principal sem se perder.

**Fora de escopo:** comando próprio de atualização; publicação em registro de pacotes; ferramenta de release
(changesets, semantic-release, auto-it); registro automático de tarefas diretas (sem spec) no changelog;
criar a tag ou dar push.

**Apps impactados:** nenhum app nem pacote. Mudam arquivos da raiz (`package.json`, `CHANGELOG.md`,
`.autorc`), documentação (`docs/FORKING.md`, `docs/SETUP.md`, `docs/TASK-PIPELINE.md`,
`docs/AI-WORKFLOW.md`, `specs/README.md`) e o ferramental do pipeline (`.claude/`). Área do painel, modo de
produto e plano: N/A.

#### 1.1 Fontes

- Spec completa e a nota `specs/reference/research/fork-upgrades-and-data-operations.md` (3 de 3 starters
  publicam changelog e documentam a atualização).
- `specs/BACKLOG.md:85-145`: a lista de entregues tem 52 linhas, 48 já em `main` (até a PR #84, `554d832`) e
  4 marcadas `(aguardando merge)`, fechadas nesta mesma branch.
- `specs/reference/AUDIT.md:1005` ("Entregues"): detalhe de cada entrega, com os passos manuais por fork.
- `docs/PRE-PRODUCTION.md`: a lista de passos manuais de infra (índices §1, backfills §1.4 e §1.12, Stripe
  §12 etc.).
- Nenhuma referência externa deixou de ser lida.

#### 1.2 O que existe e o que falta, por item do corte

| item | o que existe | o que falta |
|------|--------------|-------------|
| 1. versão própria | `package.json:9` com `5.2.3` herdado | `version: 1.0.0`, regra de semver escrita, tag (manual) |
| 2. changelog | `CHANGELOG.md` do next-forge, gerado pelo auto-it | arquivo novo do core com `1.0.0` e "O que o fork precisa fazer" |
| 3. versão de partida no fork | nada | convenção de onde ler a versão, e o roteiro com os comandos |
| 4. fechamento escreve | `spec-audit` §4.2 move a spec e edita o `BACKLOG.md` | passo novo que acrescenta a linha em `## [Não lançado]` |
| 5. histórico do next-forge | o próprio `CHANGELOG.md` | mover para `docs/NEXT-FORGE-CHANGELOG.md` |

#### 1.3 Risco apontado pela spec: o auto-it ainda está configurado

Conferido. `.autorc` existe na raiz com `"owner": "vercel"`, `"repo": "next-forge"` e os plugins `npm`,
`first-time-contributor` e `released`. O `package.json:38` declara `@auto-it/first-time-contributor` como
devDependency, mas o CLI `auto` não está instalado (`node_modules/.bin/auto` não existe), nenhum script o
chama e o `.github/workflows/ci.yml` não roda release. Hoje ele não dispara sozinho, mas quem rodar
`npx auto shipit` reescreve o `CHANGELOG.md` com o formato do next-forge e tenta publicar no npm.

Decisão: apagar o `.autorc` nesta tarefa. Sem ele, `auto` não sabe para onde publicar e falha antes de
escrever. A devDependency órfã fica (ver P4): removê-la mexe no `pnpm-lock.yaml`, fora do raio desta spec.

#### 1.4 Onde o fork guarda a versão de partida

O `version` do `package.json` da raiz passa a ser **a versão do core**. O fork não edita esse campo. Como o
core só muda essa linha ao cortar uma versão, cada `git merge upstream/main` (ou de uma tag) atualiza o
número sozinho, sem conflito. A versão que o fork lê no próprio `package.json` é sempre a do último core que
ele incorporou.

Dois cuidados para essa linha não conflitar no merge:

- O `docs/FORKING.md:98` manda o fork trocar o `name` e remover `bin` e `files`. Hoje `name` está na linha 8
  e `version` na 9: o git trata alteração em linhas adjacentes como conflito, então todo corte de versão
  conflitaria com um fork que renomeou o pacote. O core passa a ter `"private": true` entre `name` e
  `version`, uma linha que nenhum dos dois lados muda.
- `bin` e `files` (`package.json:10-15`) descrevem um CLI que não existe aqui (`tsup.config.ts` aponta para
  `scripts/index.ts`, que não existe). O core os remove agora. Um fork que já removeu não conflita (os dois
  lados apagaram as mesmas linhas), e um que não removeu recebe a remoção.

`"private": true` também impede `pnpm publish` acidental da raiz, coerente com "os pacotes são
`private: true`" do "Fora do corte".

Fork derivado antes desta versão lê `5.2.3`. O roteiro trata esse número como "anterior à 1.0.0" e usa o
`git merge-base` como ponto de partida.

### 2. Dados (Firestore)

N/A. Nenhuma coleção, campo, índice ou regra.

### 3. Contrato `@repo/sdk`

N/A no código. O changelog passa a citar mudanças de contrato do SDK na seção do fork, a partir da próxima
versão. A `1.0.0` é a linha de base e não lista quebras.

### 4. API

N/A.

### 5. Front

N/A. Nenhuma tela, rota, hook ou formulário.

### 6. i18n

N/A. O changelog e a documentação são em português, como o resto de `docs/`. Não é texto de UI.

### 7. Autorização e segurança

- O `CHANGELOG.md` é versionado e vai para todo fork. Não pode citar segredo, e-mail real nem URL de projeto
  Firebase. Ele só aponta para seções de `docs/PRE-PRODUCTION.md` e scripts do repo.
- Apagar o `.autorc` remove o caminho em que um `auto shipit` acidental publicaria um pacote no npm em nome
  do repositório de origem.
- Impersonação: N/A.

### 8. Testes

Nenhum teste Vitest. Não há código executável novo: as mudanças são JSON de configuração, Markdown e
instruções do pipeline. Um teste que compare o `version` do `package.json` com o primeiro cabeçalho
versionado do `CHANGELOG.md` seria barato, mas criaria um gate novo no `pnpm test`, que a spec pede para
evitar. Fica como pergunta (P5).

O que prova cada item, no nível mais barato:

| item | prova |
|------|-------|
| 1 | `node -p "require('./package.json').version"` → `1.0.0`; `pnpm install --frozen-lockfile` passa (o lockfile não muda) |
| 2 | contagem de ids no `CHANGELOG.md` contra as linhas de "Entregues" do `BACKLOG.md` (53 = 52 + esta spec); todo link `docs/features/*/spec.md` existe no disco |
| 3 | simulação de fork num clone descartável (§9, F1) |
| 4 | leitura do `spec-audit` §4.2 e, no fim desta rodada, o próprio `/spec --close` desta spec (que deve **não** duplicar a linha, §10.4) |
| 5 | `docs/NEXT-FORGE-CHANGELOG.md` com as 4.873 linhas originais mais o cabeçalho; `git diff --stat` |

Gates estáticos: `pnpm check` (o Biome formata `package.json`) e `pnpm turbo run typecheck` não devem
mudar de número, porque nenhum `.ts` muda.

### 9. O que o `/test` vai percorrer

Sem superfície de runtime: nada de subir app, `agent-browser`, temas ou viewports (cycle-policy §3.1).
Fluxos:

- **F1, fork de teste (sinal de pronto 3).** Num clone descartável dentro do scratchpad (nunca no
  workspace, nunca com push, e o diretório é apagado no fim):
  1. `git clone` do workspace para o scratchpad; no clone, crie um commit "core 1.0.0" com o estado do
     working tree desta feature e a tag local `v1.0.0`.
  2. Crie a branch `fork` a partir dela, troque o `name` do `package.json` por `meu-produto` e commite.
  3. Volte ao "core", troque `version` para `1.1.0`, acrescente uma linha em `## [Não lançado]` e corte a
     versão (`## [1.1.0]`), commite e crie a tag local `v1.1.0`.
  4. Na branch `fork`, siga o roteiro novo do `docs/FORKING.md` palavra por palavra: ler a versão de
     partida, ver o que mudou (`git log`, `git diff` do `CHANGELOG.md`) e fazer o merge da tag.
  5. Esperado: merge sem conflito no `package.json`, `version` vira `1.1.0`, `name` continua
     `meu-produto`. Registre também o caso de controle, com `name` e `version` adjacentes, para medir que a
     linha `"private": true` é o que evita o conflito.
- **F2, fork anterior à 1.0.0.** No mesmo clone, uma branch a partir do commit pai do "core 1.0.0" (versão
  `5.2.3`): o comando de `merge-base` do roteiro devolve o ponto de partida certo.
- **F3, changelog.** Conferir contagem e links (§8, item 2); conferir que a seção "O que o fork precisa
  fazer" da `1.0.0` cita os dois backfills (`pnpm --filter api backfill-instants`,
  `pnpm --filter api backfill-audit-levels`) e os índices (sinal de pronto 2).
- **F4, fechamento.** Ler o §4.2 novo e conferir que um fechamento hipotético produz a linha no formato
  definido, sem novo critério de parada (a spec proíbe gate novo).

---

## Etapa 2: Blueprint técnico

### 10.1 `package.json` da raiz

```diff
   "name": "next-forge",
-  "version": "5.2.3",
-  "bin": {
-    "next-forge": "dist/index.js"
-  },
-  "files": [
-    "dist/index.js"
-  ],
+  "private": true,
+  "version": "1.0.0",
   "scripts": {
```

O `name` fica como está (P3). Nada muda em `dependencies` nem `devDependencies`, então o `pnpm-lock.yaml`
não muda. Confirme com `pnpm install --frozen-lockfile`.

Apagar `.autorc` (§1.3).

### 10.2 Histórico do next-forge

```bash
git mv CHANGELOG.md docs/NEXT-FORGE-CHANGELOG.md
```

Acrescente no topo do arquivo movido, antes de `# v5.2.3`:

```markdown
# Histórico do next-forge

Changelog do projeto de origem, gerado pelo auto-it da Vercel até a v5.2.3 (2025-11-25). O core deste
repositório derivou dessa versão. As versões do core estão no [`CHANGELOG.md`](../CHANGELOG.md) da raiz.

---
```

Depois crie o `CHANGELOG.md` novo (§10.3). O git pode mostrar o par como "modificado + novo" em vez de
rename; tudo bem, o conteúdo integral está em `docs/NEXT-FORGE-CHANGELOG.md`.

### 10.3 `CHANGELOG.md` novo

Formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), sem ferramenta. Esqueleto:

```markdown
# Changelog do core

As versões do boilerplate. Cada versão tem uma tag `vX.Y.Z` no Git. O fork lê de qual versão partiu no
`version` do `package.json` da raiz, que ele não edita, e segue o roteiro de atualização em
[`docs/FORKING.md`](docs/FORKING.md#atualizar-a-partir-do-core).

O core derivou do next-forge 5.2.3. O histórico daquele projeto está em
[`docs/NEXT-FORGE-CHANGELOG.md`](docs/NEXT-FORGE-CHANGELOG.md).

## Como a versão sobe

- **Major** (`2.0.0`): o fork precisa mudar código próprio para continuar funcionando. Exemplos: export,
  ação ou campo do `@repo/sdk` removido ou renomeado; rota da API removida; campo de documento renomeado;
  variável de ambiente nova sem a qual a app não sobe.
- **Minor** (`1.1.0`): funcionalidade nova que não quebra o fork, inclusive quando pede passo manual
  (índice, regra, backfill, variável opcional). É o caso normal de uma spec entregue.
- **Patch** (`1.0.1`): correção ou documentação, sem passo manual.

## Como cortar uma versão

1. Numa branch, renomeie `## [Não lançado]` para `## [X.Y.Z] - AAAA-MM-DD`, abra um `## [Não lançado]`
   vazio acima e suba o `version` do `package.json` da raiz.
2. Depois do merge, crie a tag no commit de merge e publique só a tag:
   `git tag -a vX.Y.Z <sha-do-merge> -m "vX.Y.Z"` e `git push origin vX.Y.Z`.

O `/spec --close` acrescenta a linha de cada spec entregue em `## [Não lançado]`. Cortar a versão e criar a
tag é sempre manual.

## [Não lançado]

## [1.0.0] - 2026-11-30

Primeira versão do core. Reúne as 53 specs entregues até aqui, agrupadas por área; o detalhe de cada uma
(itens do corte, PRs, resultado do `/test`, derivas) está em
[Entregues no registro de auditoria](specs/reference/AUDIT.md#entregues). Tarefas diretas (correções sem
spec) não são listadas uma a uma; estão em
[Tarefas diretas entregues](specs/reference/AUDIT.md#tarefas-diretas-entregues-sem-spec).

### Adicionado

#### Autenticação e sessão
- <título da spec> ([`<id>`](docs/features/<id>/spec.md))
...

### O que o fork precisa fazer

Para um fork derivado antes da 1.0.0 (o `package.json` dele diz `5.2.3`):
...
```

**Agrupamento das 53 entradas.** O título de cada linha é o `title:` do frontmatter de
`docs/features/<id>/spec.md` (o slug da feature é igual ao id em todas as 52). Grupos:

| grupo | ids |
|-------|-----|
| Autenticação e sessão | `auth-recovery-verification`, `session-refresh`, `magic-link-sign-in`, `linked-sign-in-methods`, `signup-email-verification`, `social-sign-in-providers`, `account-security-mfa` |
| Conta | `account-settings`, `account-email-change`, `admin-own-account`, `data-rights-lgpd`, `onboarding-flow`, `user-activity-tracking`, `account-activity-history` |
| Organizações | `teams-organizations`, `organization-ownership-transfer`, `organization-event-notifications` |
| Cobrança | `billing-subscription`, `plan-entitlements`, `pricing-page-catalog`, `international-billing`, `one-time-purchase`, `checkout-return-sync`, `checkout-trial-promotion-codes` |
| Painel e admin | `dashboard-home`, `admin-analytics-dashboard`, `admin-billing-insights`, `in-app-notifications`, `contact-support-channel`, `app-internal-ux-polish`, `app-form-layout-centered`, `undo-delete`, `unsaved-changes-guard` |
| Dados e API | `firestore-admin-access`, `api-hardening`, `cursor-pagination`, `audit-log`, `audit-log-levels`, `file-upload-storage`, `transactional-emails` |
| Qualidade e operação | `ci-pipeline`, `firebase-emulator-seed`, `e2e-testing`, `storage-emulator-rules-tests`, `accessibility-conformance`, `observability-logging` |
| Fork, marca e entrega | `brand-config`, `cookie-consent`, `compliance-docs-kit`, `delivery-security-review`, `delivery-infra-hardening`, `delivery-product-quality`, `core-versioning-fork-updates` |

Soma: 7 + 7 + 3 + 7 + 9 + 7 + 6 + 7 = 53. Confira com script antes de concluir (§8, item 2).

A linha de `core-versioning-fork-updates` aponta para a pasta `docs/features/core-versioning-fork-updates/`,
não para `spec.md`: o arquivo só existe depois do `/spec --close` desta spec. As outras quatro da branch
(`organization-event-notifications`, `undo-delete`, `unsaved-changes-guard`, `account-activity-history`) já
têm `spec.md` no disco.

**Seção "O que o fork precisa fazer" da 1.0.0.** Só ponteiros, sem copiar o `PRE-PRODUCTION.md`:

- Ler o `version` do `package.json` depois do merge; deve dizer `1.0.0`. Se o fork tinha trocado o campo,
  voltar para o do core.
- Publicar regras e índices do Firestore: `docs/PRE-PRODUCTION.md` §1 (inclui §1.2, que a
  `account-activity-history` passou a usar também).
- Em base que já tem dados: `pnpm --filter api backfill-instants` (§1.4) e
  `pnpm --filter api backfill-audit-levels` (§1.12).
- Variáveis de ambiente novas: comparar os `.env.example` (`git diff <partida> v1.0.0 -- '*.env.example'`)
  com a referência de `docs/FORKING.md` §8.
- Serviços opt-in (Stripe §12, link por e-mail §15, membros §16, GitHub e Microsoft §20, TOTP §21): só se o
  fork liga.
- Apagar o `.autorc` e o `bin`/`files` do `package.json`, se ainda estiverem lá (o merge já os remove).
- Contrato do SDK: a 1.0.0 é a linha de base; quebras passam a ser listadas a partir da próxima versão.

Antes de gravar, o `/develop` confere cada número de seção acima contra os títulos atuais do
`docs/PRE-PRODUCTION.md` (§1.2 `:85`, §1.4 `:147`, §1.12 `:392`, §12 `:633`, §15 `:867`, §16 `:901`, §20
`:947`, §21 `:982`).

**Por que as quatro specs da branch entram na 1.0.0 e não em "Não lançado":** as cinco specs desta rodada
estão na mesma branch (`guilhermebittelbrunn/claude-cycle-sequential-specs`) e entram em `main` pela mesma
PR. A tag `v1.0.0` é criada depois desse merge (D3), então no commit marcado as quatro já estão em `main`.
Deixá-las em "Não lançado" exigiria uma `1.0.1` ou `1.1.0` logo em seguida só para movê-las.

### 10.4 Fechamento de spec escreve a entrada

Mudança pequena, sem critério de parada novo: se a linha não puder ser escrita, o fechamento segue e o
motivo entra no relato.

**`.claude/skills/spec-audit/SKILL.md` §4.2**, passo novo entre o 5 (BACKLOG) e o 6 (relato):

```markdown
6. **Acrescente a entrada no `CHANGELOG.md` da raiz**, em `## [Não lançado]`:
   - Se o `id` já aparece no arquivo, não escreva de novo.
   - Uma linha no subtítulo do tipo da mudança (`### Adicionado`, `### Alterado`, `### Corrigido` ou
     `### Removido`; crie o subtítulo se faltar): `- <title da spec> ([`<id>`](docs/features/<slug>/spec.md))`.
   - Se a "Conferência da entrega" lista pendência de infra, ou o diff da branch traz variável nova em
     `.env.example`, índice em `firestore.indexes.json`, mudança em `firestore.rules`/`storage.rules`,
     script novo de backfill ou export/campo removido ou renomeado em `packages/sdk/src`, acrescente em
     `### O que o fork precisa fazer` uma linha por passo, começando pelo `id` e apontando a seção do
     `docs/PRE-PRODUCTION.md`. Remoção ou renomeação no SDK é quebra: diga isso na linha.
   - Não suba a versão nem crie tag. Cortar a versão é manual (cabeçalho do `CHANGELOG.md`).
```

O passo 6 atual vira 7 e passa a citar o `CHANGELOG.md` entre os arquivos do commit
`docs(specs): close <id>`.

Na seção "Limites" da mesma skill, ajuste a linha do `--close`: "o arquivo dela, as linhas dela no
`BACKLOG.md`, a linha dela no `CHANGELOG.md` e os links que o movimento quebrou". A linha "Escreve em
`specs/`…" ganha "e, no `--close`, acrescenta a linha da spec no `CHANGELOG.md` da raiz".

**`.claude/commands/spec.md`**, Passo 2.1, item 5: "commite só o rename, o `BACKLOG.md`, a linha do
`CHANGELOG.md` e os links corrigidos". Tabela de modos (`:33`): acrescente "e a linha do `CHANGELOG.md`".

**`.claude/commands/cycle.md`**, Passo 5.1 (`:222-227`): na lista do que o fechamento faz, "editar só as
linhas dela no `BACKLOG.md` e acrescentar a linha dela no `CHANGELOG.md`".

**Docs que descrevem o fechamento**, uma oração cada:

- `docs/TASK-PIPELINE.md:41` (tabela) e `:24-25`;
- `docs/AI-WORKFLOW.md:268-271`;
- `specs/README.md:45-47`.

`CLAUDE.md`, `GLOSSARY.md` e `commands.md` citam o `--close` sem listar arquivos; ficam como estão.

**Compatibilidade com o pipeline em uso:** nenhuma etapa desta rodada depende da mudança. O único
fechamento depois dela é o desta spec, e a regra "se o `id` já aparece, não escreva" faz esse fechamento não
tocar no `CHANGELOG.md`, porque a 1.0.0 já lista `core-versioning-fork-updates`.

### 10.5 `docs/FORKING.md`

**§1, `:88-89`.** Troque a linha solta por uma subseção nova, logo depois do bloco de clone:

````markdown
### Atualizar a partir do core

O `version` do `package.json` da raiz é a versão do core que o fork incorporou por último. Não edite esse
campo: cada merge do core atualiza o número sozinho. Se o produto precisa de versão própria, use o
`package.json` de uma app.

1. Traga as versões do core:

   ```bash
   git fetch upstream --tags
   node -p "require('./package.json').version"   # versão de partida
   git tag -l 'v*' --sort=-v:refname | head -1   # última versão do core
   ```

   Se a versão de partida é `5.2.3`, o fork nasceu antes da 1.0.0. Use o ponto em comum com o core:
   `git merge-base HEAD upstream/main`, e troque `v<partida>` por esse SHA nos passos abaixo.

2. Leia o que mudou antes de mergear:

   ```bash
   git diff v<partida> v<nova> -- CHANGELOG.md   # as entregas e "O que o fork precisa fazer"
   git log --oneline v<partida>..v<nova>
   git diff --stat v<partida> v<nova>            # cruze com os arquivos que o fork personalizou
   ```

3. Faça o merge numa branch, a partir da tag e não da `main` do core, que pode ter trabalho em
   "Não lançado":

   ```bash
   git switch -c chore/core-v<nova>
   git merge v<nova>
   pnpm install
   pnpm turbo run lint typecheck test test:emulator
   ```

4. Faça cada item de "O que o fork precisa fazer" das versões entre a de partida e a nova, e abra a PR.

Atualize com frequência: cada versão pulada acumula conflito nos arquivos que o fork personalizou.
````

**§1, "Resíduos do projeto de origem" (`:96-101`):**

- linha `package.json`: tirar `bin` e `files` da lista (o core já removeu) e acrescentar "não mude
  `version`: é a versão do core (veja Atualizar a partir do core)";
- linha `.autorc`: remover (o arquivo saiu do core);
- linha `CHANGELOG.md`: trocar por "Changelog do core. Mantenha sem editar: é onde o fork lê o que chegou
  em cada versão" e tirar o arquivo da tabela de resíduos (vira linha própria, ou nota logo abaixo da
  tabela).

**§12, mapa (`:631`):** a linha `tsup.config.ts`, `.autorc`, `CHANGELOG.md` vira só `tsup.config.ts`.

**`docs/SETUP.md:547`:** tirar `.autorc` e `CHANGELOG.md` da lista de resíduos.

O `docs/FORKING.md` já tem alterações de outra feature desta branch (`:569-593`,
`organization-event-notifications`). As desta tarefa ficam em hunks separados (`:86-101` e `:631`); o
`/review` separa com `git add -p` ou ordena os commits.

### 10.6 Árvore de arquivos

```
package.json                          (M) private, version 1.0.0, sem bin/files
.autorc                               (D)
CHANGELOG.md                          (novo conteúdo) changelog do core
docs/NEXT-FORGE-CHANGELOG.md          (A, via git mv) histórico do next-forge + cabeçalho
docs/FORKING.md                       (M) §1 atualizar a partir do core, resíduos, §12
docs/SETUP.md                         (M) :547
docs/TASK-PIPELINE.md                 (M) fechamento escreve o changelog
docs/AI-WORKFLOW.md                   (M) idem
specs/README.md                       (M) idem
.claude/skills/spec-audit/SKILL.md    (M) §4.2 passo 6, Limites
.claude/commands/spec.md              (M) Passo 2.1, tabela de modos
.claude/commands/cycle.md             (M) Passo 5.1
```

### 10.7 Ordem de implementação e commits

Não há SDK, API, app nem i18n. Ordem por dependência:

1. `chore: set the core version to 1.0.0 and drop the next-forge release config` (`package.json`,
   `.autorc`).
2. `docs: start the core changelog at 1.0.0 and keep the next-forge history` (`CHANGELOG.md`,
   `docs/NEXT-FORGE-CHANGELOG.md`).
3. `docs: fork update guide based on core versions` (`docs/FORKING.md` só nos hunks desta tarefa,
   `docs/SETUP.md`).
4. `feat(claude): spec close appends the changelog entry` (`.claude/skills/spec-audit/SKILL.md`,
   `.claude/commands/spec.md`, `.claude/commands/cycle.md`, `docs/TASK-PIPELINE.md`,
   `docs/AI-WORKFLOW.md`).
5. `docs(specs): describe the changelog step in the spec lifecycle` (`specs/README.md`). Pode ir junto do
   `docs(specs): close core-versioning-fork-updates`, que o fechamento gera.
6. `docs(features): core-versioning-fork-updates`, sempre o último.

As outras quatro features da branch vêm antes, no plano de commits do `/review`. Este conjunto entra por
último porque o `CHANGELOG.md` cita as quatro.

### 10.8 Env e infra

Nenhuma variável nova. Nenhum item novo no `docs/PRE-PRODUCTION.md`: a tag não é infra de produção, é passo
de release, e está em "Pré-requisitos manuais" abaixo.

### 10.9 Pré-requisitos manuais (seus, fora do ciclo)

1. Depois do merge da PR desta branch em `main`:
   `git fetch origin && git tag -a v1.0.0 <sha-do-merge> -m "v1.0.0" && git push origin v1.0.0`.
   Use o SHA do commit de merge em `main`, não um commit da branch: o squash descarta os commits da branch
   e a tag ficaria fora do histórico de `main`.
2. Opcional: um release no GitHub apontando para a tag, com o texto da seção `## [1.0.0]`.
3. Se a data do merge não for 2026-11-30, não precisa editar o changelog: a data registrada é a do corte da
   versão no repositório.

---

## Perguntas em aberto

Decisões tomadas sem perguntar, pela escada spec → padrão do repo → menor raio.

- **P1. As quatro specs da branch entram na 1.0.0 ou em "Não lançado"?** Adotado: entram na `1.0.0`. As
  cinco specs saem na mesma PR, e a tag é criada depois do merge (D3), então o commit da `v1.0.0` já as
  contém. Descartado: "Não lançado", que pediria uma versão nova só para movê-las e deixaria a 1.0.0
  descrevendo um estado que nunca existiu numa tag.
- **P2. Onde o fork lê a versão de partida?** Adotado: o `version` do `package.json` da raiz, que o fork
  não edita, com `"private": true` entre `name` e `version` para o merge não conflitar. Descartados: um
  arquivo próprio (`.core-version`), que duplicaria a fonte da versão; e deduzir só pela tag
  (`git describe` sobre o `merge-base`), que depende de o fork ter buscado as tags e não deixa registro no
  fork. A medição do conflito fica no `/test` (F1). Se o caso de controle mostrar que linhas adjacentes não
  conflitam, a linha `"private": true` continua valendo pelo bloqueio de `pnpm publish`.
- **P3. Renomear o `name` do core (`next-forge`)?** Adotado: não. A spec não pede, e o fork já troca o
  nome. Recomendação para depois: `next-boilerplate`, numa tarefa direta.
- **P4. Remover a devDependency `@auto-it/first-time-contributor` e as dependências do CLI
  (`@clack/prompts`, `commander`, `tsup`)?** Adotado: não nesta spec; mexeria no `pnpm-lock.yaml` e foge do
  versionamento. Sem o `.autorc` e sem o CLI `auto` instalado, o plugin não faz nada. Recomendação: tarefa
  direta de higiene, que resolve também o `tsup.config.ts`.
- **P5. Teste que trave `version` do `package.json` contra o primeiro cabeçalho versionado do
  `CHANGELOG.md`?** Adotado: não; seria gate novo no `pnpm test`, e a spec pede para não criar gate.
  Recomendação: reavaliar depois de duas ou três versões cortadas, se a deriva aparecer.
- **P6. Tarefas diretas (correções sem spec) entram no changelog?** Adotado: não automaticamente; o corte
  da spec liga o registro só ao fechamento de spec. Na 1.0.0 elas aparecem por um link para o `AUDIT.md`.
  Recomendação: se as correções pesarem, o `/review` pode acrescentar a linha em "Não lançado" ao montar o
  plano de commits de uma tarefa direta.
- **P7. Quem lembra de cortar a versão?** Adotado: ninguém automaticamente; o processo está no cabeçalho do
  `CHANGELOG.md`. Recomendação para uma rodada futura: o `/spec --sync` avisar quando "Não lançado" tiver
  entradas já em `main`, sem bloquear nada.
- **P8. Formato.** Adotado: Keep a Changelog em português, com cabeçalhos `### Adicionado` / `Alterado` /
  `Corrigido` / `Removido` e a seção própria `### O que o fork precisa fazer`. Descartado: o formato do
  auto-it, que é gerado por PR e autor e não tem lugar para passo manual.

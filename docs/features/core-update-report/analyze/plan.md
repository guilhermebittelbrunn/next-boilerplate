# Plano: relatório de atualização do core para o fork

- **Spec de origem:** `specs/features/core-update-report.md`, tratada como `approved` (aprovada no board).
- **Rodada:** modo board dentro de um ciclo, sem perguntas. As decisões estão na seção 11, com a regra usada.
- **Slice `entity`:** não se aplica. Não há SDK, API, app nem i18n nesta tarefa.
- **Precedentes:** `scripts/coverage-summary.mjs` (script único sem dependência, saída em Markdown, erro com
  código 1) e `scripts/kickoff/__tests__/` (`node --test`).

---

## Etapa 1: análise

### 1. Contexto e escopo

Quem mantém um fork roda `pnpm core:status` e vê, numa saída só, de qual versão partiu, o que chegou no core, o
que precisa fazer à mão e quais arquivos vão conflitar. Hoje isso são seis comandos do roteiro em
`docs/FORKING.md:129-165`, mais a comparação de cabeça com os arquivos que o produto personalizou.

O corte de MVP são os oito itens da spec, sem mudança. Ficam fora: aplicar merge, criar branch, resolver
conflito, abrir PR, juntar vários forks numa visão e publicar tag.

Impacto: um script na raiz, `package.json`, um passo no CI e documentação. Dados, contrato do SDK, API, front,
i18n, impersonação, modo de produto e variáveis de ambiente: N/A.

### 2. O que existe e o que falta

| Item do corte | O que existe | O que falta |
|---------------|--------------|-------------|
| Partida, última e distância | `version` em `package.json`; tags previstas em `CHANGELOG.md:21-27`, nenhuma publicada | ler e comparar |
| Entregas e passos manuais | seções `## [X.Y.Z]` e `### O que o fork precisa fazer` no `CHANGELOG.md` | extrair só o intervalo |
| Conflitos previstos | nada | `git merge-tree` |
| Não alterar o fork | nada | não gravar em arquivo, branch, índice nem tag |
| Falta de remoto ou de tag | o git falha com mensagem genérica | mensagem com o que fazer |
| Fork anterior à 1.0.0 | parágrafo em `docs/FORKING.md:145-150` | detectar e orientar |
| Automação | nada | `--exit-code` |
| Guia começa pelo comando | roteiro manual | reescrever os passos 1 e 2 |

### 3. Medições

Feitas em 2026-12-24 com git 2.50.1 e repetidas em parte com o 2.47.0 do Homebrew, em clones descartáveis fora
do repositório, já apagados. O "core" era um clone desta branch com `v1.0.0` em `cd94753`, `v1.1.0` (o conteúdo
atual de "Não lançado") e `v1.2.0` (uma entrega sem passos manuais, um arquivo renomeado e um apagado). As
saídas da seção 7 vêm de um protótipo rodado nesses clones; depois dele, ajustei só a frase da contagem de itens
já presentes e o ponteiro do aviso de squash.

#### 3.1 Previsão de conflito

Comando: `git merge-tree --write-tree --name-only --no-messages -z HEAD <alvo>`.

| Situação | Código | Saída |
|----------|--------|-------|
| Merge limpo | 0 | só o OID da árvore |
| Com conflito | 1 | OID e um caminho por conflito, separados por NUL |
| Alvo inexistente | **1** | stdout vazio, erro no stderr |
| Históricos sem relação | 128 | `refusing to merge unrelated histories` |

O manual diz que erro devolve algo diferente de 0 e 1, mas o alvo inexistente devolveu 1. **O código sozinho
não separa conflito de erro: o script precisa conferir se veio o OID.** Sem `-z`, caminho com acento sai
escapado (`"new/a\303\247\303\243o x"`).

Versão mínima: 2.38. A documentação do git na tag `v2.37.0` só tem a forma antiga
(`<base-tree> <branch1> <branch2>`); a da `v2.38.0` já traz `--write-tree`, `--name-only`, `-z` e
`--[no-]messages`.

A lista prevista contra `git merge` seguido de `git diff --name-only --diff-filter=U`:

| Fork | Previsto | Merge real |
|------|----------|------------|
| Duas versões atrás, com modify/delete nos dois sentidos | `README.md`, `license.md`, `tsup.config.ts` | igual |
| Clonado entre versões | `README.md` | igual |
| Squash da 1.1.0 | `CHANGELOG.md`, `README.md`, `package.json` | igual |
| Depois de registrar o merge (3.5) | `README.md` | igual |
| Anterior à 1.0.0, sem `CHANGELOG.md` | `CHANGELOG.md`, `package.json` | igual |
| `version` editado | `package.json` | igual |
| Arquivo renomeado nos dois lados e pasta renomeada | `both`, `both-core`, `both-fork`, `new/ação x`, `new/f4` | igual |
| O mesmo, com `merge.renames=false` | `old/f1` | igual |

O comando grava objetos no banco do git: 6 objetos soltos no caso maior. Eles não aparecem em `git status` e o
`gc` os recolhe. O `git fetch` da mesma execução já grava objetos. Isolar com `GIT_OBJECT_DIRECTORY` não
ajudaria nenhum critério (decisão D3).

A previsão usa o último commit. Mudança não commitada não entra, e o relatório diz isso.

#### 3.2 Mudaram nos dois lados, sem conflito

Interseção de `git diff --name-only --no-renames -z <base> HEAD` com `<base> <alvo>`, menos os conflitos e
menos o que já está idêntico (`HEAD` contra `<alvo>`). As duas opções importam:

- Sem `--no-renames`, um arquivo renomeado pelo core e editado pelo fork aparece com nomes diferentes em cada
  lado e some da interseção.
- Sem o filtro dos idênticos, o fork que atualizou por squash lista 1.353 arquivos a mais.

#### 3.3 Tags do core

| Comando | Resultado |
|---------|-----------|
| `git fetch upstream --tags` num fork com `v1.1.0` próprio | `! [rejected] v1.1.0 (would clobber existing tag)`, código 1 |
| `git tag -l 'v*' --sort=-v:refname` num fork com `v9.0.0` próprio | devolve `v9.0.0` como última versão do core |
| Mesma ordenação com `v1.3.0` e `v1.3.0-rc.1` | põe a `rc.1` acima da final |
| `git fetch upstream '+refs/tags/v*:refs/core/v*'` | grava em `refs/core/`, mas também cria tags em `refs/tags/` |
| O mesmo com `--no-tags --no-write-fetch-head` | só `refs/core/v*`; `FETCH_HEAD` não é criado |
| O mesmo com `--prune`, depois de apagar uma tag e uma branch no core | remove a ref da tag; `refs/remotes/upstream/*` fica como estava |
| Remoto sem tag | código 0, nenhuma ref |
| Remoto inacessível ou sem rede | código 128, mensagem do git no stderr |

`core/v1.2.0` resolve para `refs/core/v1.2.0` em qualquer comando do git, e `git merge core/v1.2.0` gera a
mensagem `Merge tag 'core/v1.2.0'`. `git push` de uma branch não leva essas refs. O custo é que
`git log --all` passa a mostrá-las.

#### 3.4 Fork clonado entre duas versões

Clone de `863e390`: `version` 1.0.0, com 14 entregas e 13 passos da futura 1.1.0. Comparar o texto de cada item
com o `CHANGELOG.md` do `HEAD` do fork reconheceu os 14 e os 13 como já presentes, e sobrou só a 1.2.0.

O arquivo do `HEAD` serve melhor que o do merge-base: o fork não edita o `CHANGELOG.md`
(`docs/FORKING.md:184-186`), e no fork que atualizou por squash só o `HEAD` tem o conteúdo novo. Se o fork
apagou o arquivo ou o core reescreveu o item, ele aparece como novo. O erro cai para o lado de mostrar demais.

#### 3.5 Atualização por squash

Depois de `git merge --squash` da 1.1.0, o `version` diz 1.1.0 e o merge-base continua em `cd94753` (1.0.0). O
merge da 1.2.0 conflita em três arquivos, dois deles já resolvidos. `git merge -s ours core/v1.1.0` registra o
merge sem mudar a árvore (o hash de `HEAD^{tree}` ficou igual), e a previsão cai para um arquivo.

O relatório detecta o caso quando a versão no merge-base é diferente da versão de partida, avisa e aponta para
o guia. O guia hoje não diz para usar merge commit, e a PR de atualização com "Squash and merge" cria esse
problema.

#### 3.6 Partida, clone raso e histórico

A versão de partida é a maior entre o `version` do `HEAD` e o do merge-base, contando só as que são versão do
core. Antes disso, se a última tag já é ancestral do `HEAD`, não há novidade e a conta termina.

| Fork | `HEAD` | merge-base | Partida e aviso |
|------|--------|------------|-----------------|
| Normal | 1.0.0 | 1.0.0 | 1.0.0 |
| Squash | 1.1.0 | 1.0.0 | 1.1.0, avisa do squash |
| `version` trocado pelo produto | 0.3.1 | 1.0.0 | 1.0.0, pede para restaurar o campo |
| Conflito do `package.json` resolvido com o número antigo | 1.0.0 | 1.1.0 | 1.1.0, pede para restaurar o campo |
| Anterior à 1.0.0 | 5.2.3 | 5.2.3 | nenhuma: lista desde a 1.0.0 e orienta |
| Clonado depois do corte e antes da tag | 1.2.0 | (não chega aqui) | "Sem versão nova" |

"Ser versão do core" significa ter tag ou seção no changelog da última tag. Isso evita comparar 5.2.3 com 1.0.0.
Se um dia o core publicar uma 5.2.3, a regra confunde os dois; até lá, nenhum fork anterior à 1.0.0 deve restar.

Clone raso (`--depth 1`) e fork sem histórico em comum dão o mesmo sintoma, `git merge-base` vazio.
`git rev-parse --is-shallow-repository` separa os dois.

#### 3.7 Código de saída

Exceção não tratada e argumento desconhecido no Node saem com 1. `pnpm <script>` repassa o código do processo
(testado com 2). Por isso "há versão nova" precisa ser diferente de 1. `pnpm core:status -- --exit-code` falha,
porque o pnpm repassa o `--`; a forma certa é `pnpm core:status --exit-code`.

#### 3.8 Testes de `scripts/` no CI

`kickoff:test` não está em gate nenhum: `ci.yml` só roda `pnpm turbo run lint typecheck test test:emulator`, o
`turbo.json` não o cita, e `specs/BACKLOG.md:128` (item 26) registra a falta. Os 68 testes dele passam em 0,3 s.
Um teste novo em `scripts/` nasceria órfão do mesmo jeito.

### 4. Autorização e segurança

O script chama o git por `spawnSync` com lista de argumentos, sem shell. A leitura do core usa a credencial que
a pessoa já tem. Nada é executado a partir do conteúdo baixado: o changelog é só impresso.

---

## Etapa 2: blueprint

### 5. Arquivos

| Arquivo | Mudança |
|---------|---------|
| `scripts/core-status.mjs` | novo, cerca de 250 linhas depois do formatador |
| `scripts/__tests__/core-status.test.mjs` | novo |
| `package.json` | scripts `core:status` e `core:status:test`, depois de `kickoff:test` |
| `.github/workflows/ci.yml` | um passo no fim do job `verify` |
| `docs/FORKING.md` | seção "Atualizar a partir do core" |
| `docs/SETUP.md` | linha do `verify` na tabela de jobs (`:190`) e o item "O comando é o mesmo dos dois lados" |
| `README.md` | `scripts/` na árvore (`:205`) e o comando no bloco "Verificar" |
| `CLAUDE.md` | o comando em "Comandos essenciais" e a frase "O CI roda exatamente essa linha" |

O `CHANGELOG.md` não entra aqui: quem acrescenta a linha é o fechamento da spec.

```diff
     "kickoff:test": "node --test scripts/kickoff/__tests__/*.test.mjs",
+    "core:status": "node scripts/core-status.mjs",
+    "core:status:test": "node --test scripts/__tests__/*.test.mjs",
```

```diff
       - run: pnpm turbo run lint typecheck test test:emulator
+
+      - run: pnpm core:status:test
```

### 6. `scripts/core-status.mjs`

Só `node:child_process` e `node:util`. Trabalha no diretório atual (`process.cwd()`, que o pnpm põe na raiz) e
não a partir de `import.meta.dirname`: assim os testes apontam para um repositório temporário, e um fork que
ainda não tem o arquivo consegue rodar a cópia do core. O script não exporta nada.

```js
const REMOTE = "upstream";
const MIN_GIT = "2.38.0";
const UPDATE_AVAILABLE = 2;
const TAG_REF = /^refs\/core\/v(\d+\.\d+\.\d+)$/;
const VERSION_HEADING = /^## \[(\d+\.\d+\.\d+)\]/;
const FORK_STEPS_HEADING = "### O que o fork precisa fazer";
```

| Função | Papel |
|--------|-------|
| `fail(...lines): never` | escreve no stderr e sai com 1 |
| `tryGit(...args): { status, stdout, stderr }` | `spawnSync("git", args)`, UTF-8, `maxBuffer` de 64 MB |
| `git(...args): string` | `tryGit` que chama `fail` com o stderr quando o código não é 0 |
| `compareVersions(a, b): number` | comparação numérica dos três campos |
| `fileAt(commit, file): string` | `git show <commit>:<file>`, vazio se o arquivo não existe |
| `versionAt(commit): string \| undefined` | `version` do `package.json` naquele commit |
| `changedPaths(from, to): string[]` | `git diff --name-only --no-renames -z` |
| `toBlocks(lines): string[]` | junta cada item com as linhas de continuação |
| `parseChangelog(text): Map<version, { deliveries, steps }>` | seções por versão |
| `describeBlocks(blocks, owned, { whenEmpty, whenOwned }): string` | itens novos e a contagem dos já presentes |
| `report(latest): void` | calcula e imprime |

Sequência:

1. `parseArgs` estrito com `exit-code` booleano.
2. `git version` contra `MIN_GIT`.
3. `git remote get-url upstream`; código diferente de 0 é "sem remoto".
4. `git fetch --quiet --prune --no-tags --no-write-fetch-head upstream "+refs/tags/v*:refs/core/v*"`.
5. `git for-each-ref --format=%(refname) refs/core`, filtrado por `TAG_REF` e ordenado por `compareVersions`. O
   último é a versão mais nova. Lista vazia é "sem tag".
6. `git merge-base --is-ancestor core/v<última> HEAD` com código 0: "Sem versão nova".
7. `git merge-base HEAD core/v<última>`. Vazio é clone raso ou falta de histórico em comum.
8. Partida conforme 3.6. Se for igual à última, "Sem versão nova", com o aviso de squash.
9. Versões do intervalo: tags e seções do changelog, maiores que a partida e até a última. Uma versão cortada
   sem tag chega junto com a seguinte e entra na lista.
10. Conflitos (3.1), mudanças dos dois lados (3.2), changelog lido de `core/v<última>:CHANGELOG.md`, impressão.
11. Com `--exit-code` e versão nova, `process.exitCode = 2`. Não use `process.exit` depois de escrever no
    stdout: num pipe, a saída pode ser cortada.

Trechos em que é fácil errar, já exercitados no protótipo:

```js
const toBlocks = (lines) => {
    const blocks = [];
    let startsBlock = true;
    for (const line of lines) {
        if (line.trim() === "" || line.startsWith("####")) {
            startsBlock = true;
            continue;
        }
        const isParagraph = startsBlock && !STARTS_WITH_SPACE.test(line);
        if (line.startsWith("- ") || isParagraph || blocks.length === 0) {
            blocks.push(line);
        } else {
            blocks.push(`${blocks.pop()}\n${line}`);
        }
        startsBlock = false;
    }
    return blocks;
};
```

- Em `parseChangelog`, toda linha `## ` abre seção nova, inclusive `## [Não lançado]` e as de texto, para o
  conteúdo delas não vazar para a versão anterior. Só as que casam com `VERSION_HEADING` contam como versão.
- `deliveries` guarda só blocos que começam com `- `, de todos os `###` que não são os passos do fork. `steps`
  guarda também parágrafo, porque a 1.0.0 abre os passos com uma frase de contexto.
- `const [tree, ...conflicts] = paths(merge.stdout)`; sem `tree`, é erro, mesmo com código 1.
- Código 1 com `tree` e lista vazia é possível segundo o manual (renome de pasta): imprimir "O git prevê
  conflito, mas não aponta o arquivo."

O Biome do repositório reprova número solto, regex dentro de função e `if` sem chaves; o tamanho do SHA curto e
o `maxBuffer` viram constante.

### 7. Saídas

Em português, em Markdown, no stdout. Erro vai para o stderr. Os itens longos foram cortados aqui com `[...]`;
o script imprime o texto inteiro.

**Com novidade** (fork na 1.0.0, última 1.2.0), código 0, ou 2 com `--exit-code`:

```markdown
# Atualização do core

- Versão deste fork: 1.0.0
- Última versão do core: 1.2.0
- Versões novas: 2 (1.1.0, 1.2.0)

## O que chegou

### 1.1.0

- Indicação do último método de login usado ([`last-used-sign-in-method`](docs/features/last-used-sign-in-method/spec.md))
- [...]

### 1.2.0

- Coisa nova ([`x`](y))

## Passos manuais

### 1.1.0

- O cadastro da landing virou página estática: defina `NEXT_PUBLIC_API_URL` no ambiente do build da `web`,
  senão a página sai com o aviso de cadastro indisponível no lugar do formulário.
- [...]

### 1.2.0

Não informado no changelog.

## Arquivos que vão conflitar (3)

- README.md
- license.md
- tsup.config.ts

## Mudaram nos dois lados, sem conflito (3)

- docs/GLOSSARY.md
- package.json
- turbo.json

## Próximo passo

Nada foi mudado no fork. A previsão vale para o último commit. Para atualizar, siga docs/FORKING.md, seção "Atualizar a partir do core", com `git merge core/v1.2.0`.
```

Lista vazia imprime `Nenhum.`. Versão sem entregas imprime `Nenhuma entrega listada no changelog.`.

**Itens que o fork já tem**, no lugar deles:

```text
Já no `CHANGELOG.md` deste fork: 14.
Já no `CHANGELOG.md` deste fork, confira se foram feitos: 13.
```

**Avisos**, logo depois do cabeçalho (ou depois da frase de "Sem versão nova"):

```text
O `version` 5.2.3 não é uma versão do core: este fork nasceu antes da 1.0.0. A comparação parte do ponto em comum, 554d832, e a lista da 1.0.0 pode citar o que o fork já tem. Antes do merge, leia "Fork anterior à 1.0.0" em docs/FORKING.md.

O `version` do package.json diz 0.3.1, mas o fork contém o core 1.0.0. Volte o campo para 1.0.0: é por ele que o fork sabe de onde partiu.

Atenção: o histórico do git só registra o core até cd94753 (versão 1.0.0). Uma atualização entrou por squash, rebase ou cópia, e o próximo merge vai conflitar de novo no que já foi resolvido. Como corrigir: "Se a atualização entrou por squash" em docs/FORKING.md.
```

No fork anterior à 1.0.0, a primeira linha da lista é `- Versão deste fork: anterior à 1.0.0 (5.2.3)`.

**Atualizado**, código 0 com ou sem `--exit-code`:

```text
Sem versão nova: este fork já contém a 1.2.0, a última versão do core.
```

**Erros**, todos com código 1:

```text
Este comando precisa do git 2.38.0 ou mais novo; o instalado é o 2.34.1.
Versões anteriores não calculam o merge sem tocar nos arquivos. Atualize o git e rode de novo.
```

```text
Este repositório não tem o remoto `upstream`, que aponta para o core.

  git remote add upstream <url-do-boilerplate>

Se o core já está em outro remoto, renomeie: git remote rename <nome> upstream
No próprio core não há o que comparar: o relatório serve aos forks.
```

```text
O comando `git fetch` falhou:

fatal: unable to access 'https://host.invalid/x.git/': Could not resolve host: host.invalid
```

```text
O remoto `upstream` não tem nenhuma versão publicada (tag vX.Y.Z), então não há com o que comparar.

Confira se ele aponta para o core: git remote get-url upstream
Se aponta, falta quem mantém o core publicar a tag: CHANGELOG.md, seção "Como cortar uma versão".
```

```text
Este clone é raso e não alcança o ponto em comum com o core.

  git fetch --unshallow origin

No GitHub Actions, use `fetch-depth: 0` no actions/checkout.
```

```text
Este repositório não tem histórico em comum com o core, então o git não calcula o merge.
Isso acontece quando o fork nasceu de uma cópia dos arquivos, sem o histórico.

As versões do core já foram baixadas; compare à mão: git diff core/v<partida> core/v1.2.0
```

```text
O git não conseguiu simular o merge:

<stderr do git>
```

### 8. `docs/FORKING.md`, "Atualizar a partir do core"

O parágrafo sobre o `version` e a frase final ("Atualize com frequência") ficam. O resto da seção vira:

````markdown
1. Veja o que mudou e quanto custa:

   ```bash
   pnpm core:status
   ```

   O comando busca as versões do core e mostra as entregas desde a sua, os passos manuais de cada versão e os
   arquivos que vão conflitar. Ele não muda arquivo, branch nem índice; só guarda as tags do core em
   `refs/core/`, separadas das tags do produto. Precisa do git 2.38 ou mais novo.

   Se o fork ainda não tem o comando, rode a cópia do core a partir da raiz do fork:

   ```bash
   git fetch upstream
   git show upstream/main:scripts/core-status.mjs > /tmp/core-status.mjs
   node /tmp/core-status.mjs
   ```

2. Faça o merge numa branch, a partir da tag e não da `main` do core, que pode ter trabalho em
   "Não lançado":

   ```bash
   git switch -c chore/core-update-<nova-com-hifens>   # ex.: chore/core-update-1-1-0
   git merge core/v<nova>
   pnpm install
   pnpm turbo run lint typecheck test test:emulator
   ```

3. Faça cada item de "Passos manuais" do relatório e abra a PR. Onde o changelog citar a tag `v1.0.0`, use
   `core/v1.0.0`.

4. Feche a PR com **merge commit**, sem squash nem rebase. É o merge commit que registra no histórico qual
   versão do core entrou; sem ele, a próxima atualização conflita de novo no que você já resolveu.

#### Fork anterior à 1.0.0

O `version` do fork diz `5.2.3`. O relatório usa o ponto em comum com o core no lugar da versão de partida.
Nesse primeiro merge o `package.json` da raiz pode conflitar no topo: fique com o `name` do fork e com o
`"private": true` e o `version` do core. Se o fork apagou ou reescreveu o `CHANGELOG.md` seguindo a tabela de
resíduos antiga, fique com o do core (`git checkout core/v<nova> -- CHANGELOG.md`); se reescreveu o `.autorc`,
apague (`git rm .autorc`).

#### Se a atualização entrou por squash

O relatório avisa quando o `version` subiu mas o histórico não tem o merge. Numa branch, registre a versão que
o fork já contém, sem mudar nenhum arquivo:

```bash
git merge -s ours core/v<version-do-package.json>
```

Use só a versão que o `version` do fork já mostra. Com uma versão mais nova, o git marcaria como incorporado
um código que o fork não tem. Essa PR também precisa de merge commit.

#### Avisar quando sair versão nova

`node scripts/core-status.mjs --exit-code` sai com 2 quando há versão nova, 0 quando não há e 1 quando não
conseguiu verificar. No GitHub Actions, use `fetch-depth: 0` no checkout e adicione o remoto `upstream` antes,
com uma credencial que leia o core.
````

A âncora `#atualizar-a-partir-do-core` continua valendo: `CHANGELOG.md:5` e `docs/FORKING.md:179` apontam para
ela.

### 9. Testes

`scripts/__tests__/core-status.test.mjs`, com `node:test`, no molde de `server.test.mjs`: roda o script como
processo e confere código, stdout e stderr. Cada caso monta "core" e "fork" pequenos com `git init` num
`mkdtemp` e apaga no fim. O git de verdade é necessário porque o objeto do teste é o que ele responde; são
repositórios de poucos arquivos, sem rede.

Ambiente do processo: `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_CONFIG_NOSYSTEM=1`, `GIT_AUTHOR_*` e
`GIT_COMMITTER_*` fixos, sem `GIT_DIR` nem `GIT_INDEX_FILE` herdados, e `git init -b main`. O teste não lê o
`CHANGELOG.md` nem o `package.json` do repositório, para o CI do fork não depender do que ele mudou.

| Caso | O que confere |
|------|---------------|
| Duas versões atrás | entregas das duas, item de várias linhas inteiro, `####` fora, versão sem passos como "Não informado"; lista de conflitos igual à de um `git merge` feito em seguida, com modify/delete, renome e nome com acento |
| Não altera o fork | `git status --porcelain=v2`, refs fora de `refs/core`, hash do índice e do `HEAD` iguais antes e depois, com arquivo sujo e arquivo no índice |
| Tags próprias do fork | `v1.1.0` e `v9.0.0` do fork continuam iguais e não viram "última versão" |
| Ordenação | `1.10.0` depois de `1.9.0`; `v2.0.0-rc.1` ignorada |
| Atualizado | "Sem versão nova", 0 com `--exit-code` |
| Entre duas versões | itens já presentes viram contagem |
| Squash | aviso; idênticos fora da lista dos dois lados; sem aviso depois de `merge -s ours` |
| Anterior à 1.0.0 | orientação, SHA do ponto em comum e versões desde a 1.0.0 |
| `version` trocado | partida pelo merge-base e aviso |
| `--exit-code` | 2 com versão nova; 0 sem a opção |
| Erros | git antigo (um `git` falso no `PATH` que responde 2.34.1), sem remoto, sem tag, remoto inacessível, clone raso, sem histórico em comum: código 1 e a frase principal |

**Para o `/test`:** não há tela, então não sobe app nem browser. Rodar `pnpm core:status:test`, `pnpm check` e
repetir num clone descartável deste repositório, com `v1.0.0` em `cd94753` e uma `v1.1.0` cortada, os três
sinais de pronto da spec. Executar também, palavra por palavra, os comandos do guia novo, inclusive o do fork
sem o comando e o `merge -s ours`. Nunca criar tag neste repositório.

### 10. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Partida, última versão e distância**
  Num fork na 1.0.0 com o core na 1.2.0, a saída mostra as duas versões e "Versões novas: 2 (1.1.0, 1.2.0)". A
  ordem é numérica (1.10.0 depois de 1.9.0), e tag de pré-release não conta.

- [ ] **Entregas e passos manuais por versão**
  Cada versão do intervalo lista suas entregas e, numa seção própria, os passos manuais com o texto inteiro.
  Versão sem a seção, ou com ela vazia, aparece como "Não informado no changelog.". O texto vem do
  `CHANGELOG.md` da última tag, não do arquivo local.

- [ ] **A previsão bate com o merge**
  A lista de conflitos é igual à de `git diff --name-only --diff-filter=U` depois de um merge real da mesma
  tag, com conflito de conteúdo, arquivo apagado de um lado e renome. Arquivo que mudou nos dois lados e junta
  sozinho aparece à parte; arquivo já idêntico nos dois não aparece.

- [ ] **Nada muda no fork**
  `git status`, índice, `HEAD`, branches, tags e arquivos são iguais antes e depois, inclusive com mudanças não
  commitadas. A única escrita visível são as refs em `refs/core/`.

- [ ] **Tags do fork não interferem**
  Um fork com tags `v*` próprias, uma delas com o nome de uma versão do core, recebe o mesmo relatório. As tags
  dele ficam como estavam.

- [ ] **Falta de remoto, de tag ou de acesso**
  Sem o remoto `upstream`, sem tag publicada ou sem rede, o comando sai com 1 e diz no stderr o que falta e o
  comando que resolve. Ele nunca mostra um relatório com dados de uma busca anterior.

- [ ] **Git antigo, clone raso e histórico separado**
  Cada caso tem mensagem própria e código 1. Clone raso manda usar `git fetch --unshallow`; fork sem histórico
  em comum recebe a explicação e o `git diff` manual.

- [ ] **Fork anterior à 1.0.0**
  Com `version` 5.2.3, o relatório não diz que o fork está à frente. Ele informa o ponto em comum, lista desde a
  1.0.0 e aponta para "Fork anterior à 1.0.0" no guia, que funciona num fork que ainda não tem o comando.

- [ ] **Fork entre duas versões e fork com squash**
  O fork que já tem parte da próxima versão vê esses itens como contagem, sem repeti-los. O fork que atualizou
  por squash recebe o aviso, e a receita do guia faz o aviso sumir sem mudar arquivo.

- [ ] **Opção para automação**
  `--exit-code` devolve 2 com versão nova, 0 sem versão nova e 1 em erro. Sem a opção, relatório pronto devolve
  0. Opção desconhecida devolve 1.

- [ ] **Fork atualizado**
  A saída diz "Sem versão nova" e nomeia a última versão. Vale também para o fork clonado da `main` depois do
  corte e antes da tag.

- [ ] **Guia e CI**
  "Atualizar a partir do core" começa por `pnpm core:status` e manda fechar a PR com merge commit. O job
  `verify` roda `pnpm core:status:test`, e `docs/SETUP.md` e `CLAUDE.md` descrevem esse passo.

### 11. Decisões

Produto = decisão de produto, escopo ou nome visível, para o board mostrar em "Para revisar".

| # | Adotada | Descartada | Motivo | Regra | Produto |
|---|---------|------------|--------|-------|---------|
| D1 | Nome `pnpm core:status`, arquivo `scripts/core-status.mjs` | `core:update`, `core:report` | "update" sugere que aplica; "status" é leitura, como no git, e o prefixo segue `kickoff:*` | least_impact | sim |
| D2 | Saída em português, em Markdown | inglês, como `coverage-summary.mjs`; JSON | a saída reproduz o changelog, que é em português, e o CLI do kickoff já fala português (`server.mjs:330`); Markdown serve ao terminal e ao resumo do Actions | repo_pattern | sim |
| D3 | `git merge-tree`, git 2.38 ou mais novo, sem isolar os objetos | worktree temporária com merge real; `GIT_OBJECT_DIRECTORY` | não toca em arquivo nem índice; os objetos são invisíveis e o `fetch` já grava outros | spec | não |
| D4 | O comando busca as tags sozinho, em `refs/core/v*`; falha de rede é erro | `fetch --tags`; opção offline | `--tags` colide com tag do fork (medido); dado velho apresentado como atual engana | spec | não |
| D5 | Remoto fixo `upstream`; outro nome vira mensagem com o `rename` | opção `--remote`; adivinhar pela URL | é a convenção do guia (`docs/FORKING.md:118-125`) | repo_pattern | não |
| D6 | No próprio core, a mesma mensagem de "sem remoto", com uma linha a mais | detectar o core pelo `name` | o `name` depende de o fork ter trocado o campo | least_impact | não |
| D7 | Reconhecer o que o fork já tem pelo texto dos itens no `CHANGELOG.md` do `HEAD` | `CHANGELOG.md` do merge-base | cobre clone entre versões e squash; o merge-base só cobre o primeiro | spec | não |
| D8 | Passo manual já presente vira contagem com "confira se foram feitos" | esconder; repetir inteiro | esconder pareceria "nada a fazer" | spec | sim |
| D9 | Partida = maior versão do core entre `HEAD` e merge-base | só o `version` do `package.json` | cobre campo editado, conflito mal resolvido e 5.2.3 | least_impact | não |
| D10 | Squash: aviso no relatório, merge commit no guia e receita com `merge -s ours` | só avisar | sem a receita, quem já caiu no caso não sai dele | least_impact | sim |
| D11 | Tag de pré-release ignorada | ordenar pré-release conforme o semver | o processo do core só publica `vX.Y.Z` (`CHANGELOG.md:21-27`), e o fork não deve ser empurrado para uma prévia | repo_pattern | sim |
| D12 | `--exit-code`: 0, 1 para erro, 2 para versão nova | 1 para versão nova | exceção do Node e argumento inválido já saem com 1 | least_impact | não |
| D13 | Clone raso e histórico separado param com erro | relatório parcial, sem conflitos | a lista de conflitos é item do corte; metade dela passaria por completa | spec | não |
| D14 | Passo `pnpm core:status:test` no `verify` | dependência do `test` no turbo; teste dentro de um workspace Vitest | o `build` depende de `test`, então a primeira levaria o teste para o build da Vercel; na segunda, o cache não enxerga `scripts/` | least_impact | não |
| D15 | Não ligar o `kickoff:test` junto | uma tarefa só para `scripts/` | é o item 26 do backlog, e `appLayout.test.mjs` lê arquivos do repositório; o efeito num fork não foi medido | policy | não |
| D16 | O guia ensina a rodar a cópia do core por `git show` | manter os comandos manuais ao lado | nenhum fork existente tem o script, inclusive os anteriores à 1.0.0 | spec | não |

### 12. Ordem e plano de commits

Um commit por bloco, em inglês, na branch `feat/core-update-report`:

1. `feat: add core:status report for forks`: `scripts/core-status.mjs`, `scripts/__tests__/core-status.test.mjs`,
   `package.json`.
2. `ci: run core:status tests in verify`: `.github/workflows/ci.yml`, `docs/SETUP.md`.
3. `docs: start the fork update guide with core:status`: `docs/FORKING.md`, `README.md`, `CLAUDE.md`.
4. `docs(features): core-update-report`: `docs/features/core-update-report/`.

Outras branches do ciclo também mexem no bloco `scripts` do `package.json`. Conflito ali se resolve mantendo as
duas linhas.

### 13. Pendências e o que não foi medido

- **Pendência de infra:** publicar `v1.0.0` em `cd94753` (decisão E23 do `specs/reference/AUDIT.md`). Sem ela, o
  comando responde "não tem nenhuma versão publicada" em todo fork. Quem partiu da 1.0.0 só vê novidade depois
  do corte da 1.1.0.
- O git abaixo de 2.38 foi simulado com um executável que responde `2.34.1`; a versão mínima vem da
  documentação, não de execução.
- Não medi: o passo no GitHub Actions; "Squash and merge" pelo GitHub (usei `git merge --squash`); busca por
  HTTPS num core privado; Windows; mais de um merge-base; e o conflito sem arquivo, que só conheço pelo manual.

### Perguntas em aberto

Nenhuma. As decisões marcadas como produto (D1, D2, D8, D10 e D11) ficam para revisão no board.

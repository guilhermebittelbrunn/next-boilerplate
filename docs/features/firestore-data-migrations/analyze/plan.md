# Migrações de dados versionadas para o Firestore: análise e blueprint

Spec: [`specs/features/firestore-data-migrations.md`](../../../../specs/features/firestore-data-migrations.md). Nota:
[`fork-upgrades-and-data-operations.md`](../../../../specs/reference/research/fork-upgrades-and-data-operations.md).

O blueprint da seção 10 foi escrito, executado contra o emulador e apagado. O que foi medido está na seção 9.

# Etapa 1: análise

## 1. Contexto e escopo

Cada entrega que muda a forma de um documento trouxe um script avulso, sem registro de execução. O fork que atualiza
meses depois não sabe quais rodar, em que ordem, nem o que já rodou. A tarefa cria um comando único,
`pnpm --filter api migrate`, uma pasta de migrações e um registro no próprio banco.

**Corte de MVP:** os cinco itens da spec, sem mudança. **Fora do corte:** desfazer uma migração e rodar no deploy.

| Área | Impacto |
|---|---|
| `apps/api` | comando novo, pasta `migrations/`, três scripts e dois patches removidos, testes |
| Raiz | uma linha no `knip.jsonc` |
| `docs/`, `.claude/`, `CHANGELOG.md` | roteiros que citam os backfills |
| Firestore | uma coleção nova, `dataMigration`. Nenhum índice, nenhuma regra |
| `packages/*`, `apps/app`, `apps/web`, i18n, env | nenhum |

É uma tarefa sem rota, sem UI, sem contrato de SDK e sem texto traduzido. As seções 3, 5, 6 e 7 do guia são N/A, e não há
sessão nem impersonação envolvida. O `/test` não precisa de navegador.

## 2. Divergências entre a spec e o código

1. **São três backfills.** `apps/api/package.json:14-16` tem também o `backfill-search-terms`, que entrou com
   `server-side-list-search` depois de a spec ser escrita. Os três viram migrações. Onde a spec diz "lista as duas
   migrações pendentes", o resultado correto hoje é três.
2. **O `backfill-instants` não serve como está.** Ele exige `--collection` (`backfill-instants.mjs:38-40`) e carrega a
   coleção inteira na memória (`:109`). A spec pede paginação.
3. **Há uma trava furada para o emulador pela metade.** `isRealProjectTarget` (`emulatorTarget.mjs:51-52`) só responde
   "real" quando nenhum dos dois hosts está preenchido. Com apenas `FIREBASE_AUTH_EMULATOR_HOST`, os backfills anunciam
   "emulated project" e o cliente do Firestore fica sem emulador, apontado para o Google. O comando novo decide o alvo só
   pelo `FIRESTORE_EMULATOR_HOST`.

## 3. Decisões de desenho

### 3.1 Formato do arquivo

`apps/api/migrations/<AAAAMMDDHHmm>-<descricao-em-kebab>.mjs`, com dois exports:

- `collections`: nomes das coleções a percorrer;
- `patch(data, collection)`: recebe o documento e devolve os campos a gravar, ou `null` se ele já está certo.

O comando cuida de paginar, contar, gravar e registrar. A migração não recebe o banco, então a simulação não tem como
escrever. O teste dela é o de uma função pura. Renomear ou remover campo cabe no contrato, com `FieldValue.delete()`.
Criar documento ou mover dado entre coleções não cabe. Nenhuma das três migrações precisa disso, e o contrato pode crescer
quando aparecer o primeiro caso.

`.mjs`, como os outros scripts: `tsc`, Vitest e Node já importam `.mjs` de `(shared)/lib` sem flag
(`backfill-search-terms.mjs:3-4`, `searchTerms.test.ts`).

### 3.2 Numeração entre core e fork

O número é a data e hora de criação. Com `0001`, `0002`, o fork criaria a própria `0004` e o core traria outra `0004` na
atualização seguinte. O Git não acusaria, porque os nomes de arquivo seriam diferentes. Com data e hora as duas séries
convivem na mesma pasta.

- **Identidade:** o nome inteiro do arquivo, sem extensão. É também o id no registro. Renomear um arquivo aplicado faz a
  migração rodar de novo, o que é inofensivo por ser idempotente.
- **Ordem:** alfabética, que com 12 dígitos é a cronológica.
- **Número repetido:** é aceito, com desempate pelo resto do nome. Recusar travaria o fork por um arquivo do core que ele
  não pode renomear.
- **Nome fora do padrão ou export faltando:** o comando recusa tudo antes de ler o banco. Ignorar em silêncio deixaria uma
  migração sem rodar para sempre. Só arquivo que começa com ponto é ignorado (`.DS_Store`). O teste que carrega a pasta
  real pega o erro no CI, também no fork.
- **`collections` vazio:** é aceito, e a migração é registrada com 0 lidos. O fork que remove o `entity` de exemplo
  (`docs/FORKING.md:1040`) fica com `SEARCHABLE_FIELDS = {}`, e a migração de termos passa a não cobrir coleção nenhuma.
  Recusar a lista vazia travaria o comando inteiro nesse fork.
- **Pendente com número menor que a última aplicada:** roda. É o caso normal de um fork que atualiza depois de criar as
  próprias migrações. Por isso uma migração não pode depender de outra que não seja da mesma origem.
- **Registro sem arquivo:** o comando avisa quantos faltam e segue. Costuma ser uma branch atrás do que já rodou.

### 3.3 Quando rodar

Sempre depois do deploy da API. O `backfill-search-terms` já exige isso e os outros dois toleram: a API antiga continua gravando a forma
antiga até sair do ar, e o que ela gravasse depois da migração ficaria de fora, com a migração já registrada. A regra só
funciona se o código novo lê a forma antiga, o que o guia já cobra (`docs/feature-analysis-guide.md:101-102`) e os mappers
fazem. Ordem da atualização: índices, API, app, migrações.

### 3.4 Rodar de novo uma migração registrada

"Não roda de novo" é o padrão. Há dois casos em que é preciso repetir, e o roteiro atual já prevê o primeiro
(`docs/PRE-PRODUCTION.md:423-425`):

- a API voltou para a versão anterior e gravou documentos na forma antiga. Vale para as três migrações;
- o fork mudou `SEARCHABLE_FIELDS` e a coleção já tinha registros.

`--rerun=<migração>` roda uma que já está registrada, com a mesma simulação por padrão. Ele substitui o
`backfill-search-terms` como ferramenta de manutenção, e por isso os três scripts podem sair. Um id que não está
registrado ou não existe na pasta termina com saída 1.

### 3.5 Coleções da migração de instantes

`entity` e `user`. O defeito que gravava instante como texto estava em `BaseRepository.update` e foi corrigido no mesmo
commit que trouxe o backfill (`c36e0842`). No commit anterior só existiam esses dois repositórios
(`git ls-tree c36e0842~1`), e os dois eram atualizados por `update`. Os outros 27 repositórios nasceram depois da correção.

`listCollections()` cobriria as coleções do fork sozinho, mas gravaria `deletedAt: null` e converteria texto em coleção que
o core não conhece. O fork que criou um CRUD próprio antes da 1.0.0 escreve uma migração de duas linhas:

```js
export { patch } from "./202609162335-normalize-instants.mjs";
export const collections = ["client"];
```

### 3.6 Interface e confirmação

| Comando | Efeito |
|---|---|
| `pnpm --filter api migrate` | lista as pendentes e simula cada uma |
| `… migrate --apply` | aplica, no emulador |
| `… migrate --apply --project=<id>` | aplica, num projeto real |
| `… migrate --rerun=<migração>` | simula uma já registrada; aceita `--apply` |

Num projeto real, `--apply` sozinho é recusado. A pessoa precisa escrever o id do projeto que ela acha que é o alvo, e o
comando compara com o do ambiente. Se o `.env` aponta para outro lugar, os ids divergem e nada é lido. `--project` também é
conferido na simulação, quando informado. Não há prompt, então o comportamento sem TTY é o mesmo.

O alvo:

| Ambiente | Resultado |
|---|---|
| `FIRESTORE_EMULATOR_HOST` preenchido | emulador, com ou sem o host do Auth |
| só `FIREBASE_AUTH_EMULATOR_HOST` | recusa |
| nenhum dos dois | projeto real; exige as três `FIREBASE_ADMIN_*` |
| emulador sem id de projeto | recusa |

Argumento desconhecido é erro, como nos outros scripts.

### 3.7 Registro

Coleção `dataMigration`, um documento por migração aplicada, com o id igual ao nome do arquivo:

```json
{ "appliedAt": "<Timestamp>", "scanned": 250, "changed": 30 }
```

Só existe registro de migração concluída. Falha não grava nada: queda de processo também não teria como gravar, e um estado
"falhou" que às vezes falta confunde mais do que ajuda. Sem registro, a migração está pendente.

- **Queda entre o último lote e o registro:** ela continua pendente. A próxima execução lê tudo, muda 0 e registra.
  `changed` conta só a execução que terminou.
- **Duas pessoas ao mesmo tempo:** cada escrita leva a versão do documento lido (`lastUpdateTime`). Quem chega depois
  falha naquela página, sem regravar, e repete o comando. O pior caso no registro é `changed: 0` por cima da contagem do
  primeiro.
- **`--rerun`** sobrescreve o documento com a data e as contagens novas. Se falhar, o registro anterior fica.

Foram conferidos os inventários de coleção do repo. Nenhum pede mudança:

| Inventário | Por quê |
|---|---|
| `firestore.rules:33-35` | a negação geral já cobre |
| `firestore.indexes.json`, `firestoreIndexes.test.ts` | a leitura é por id ou da coleção inteira; o teste só varre repositórios |
| `firestoreRetention.test.ts` | só varre `(shared)/repositories`, e o registro não expira |
| Exportação e exclusão de conta, `ROPA.md`, `SUBPROCESSORS.md` | não há dado de pessoa no registro |
| Backup | o registro volta junto com os dados e continua coerente com eles |

O registro não ganha repositório: a API não o lê.

### 3.8 Falha no meio

O comando para na primeira migração que falha, não começa as seguintes e sai com 1. A mensagem traz a migração, a coleção,
o último documento da última página concluída e quantos já foram lidos e alterados. Cada página de 100 é um lote atômico.
Repetir recomeça a migração do início. O que já foi convertido é lido e não é regravado, e nada se duplica, porque o
comando só atualiza documento existente.

Um documento editado ou apagado entre a leitura e a escrita faz a página inteira falhar. Hoje isso passa em silêncio e
deixa termo de busca antigo, e o roteiro manda repetir a simulação até dar 0. Com o registro, esse documento ficaria errado
para sempre. Falhar e repetir é mais seguro.

### 3.9 Simulação com mais de uma pendente

A simulação lê o banco como está. Se uma migração depende do efeito da anterior, a contagem dela sai diferente da real. O
comando avisa isso no fim. Com as três de hoje a contagem é exata: elas mexem em campos diferentes.

### 3.10 Volume e cota

- O tamanho de cada coleção aparece antes de ela ser lida, por `count()`, inclusive com `--apply`.
- A simulação termina com o total de leituras e de escritas que a aplicação fará.
- Páginas de 100, o valor que o `backfill-search-terms` já usava por causa do número de entradas de índice por documento
  (`backfill-search-terms.mjs:8-9`). Um tamanho só para todas evita mais um export no contrato.
- A cota gratuita é de 50.000 leituras e 20.000 escritas por dia
  (`specs/reference/research/audit-log-levels.md:78`). Simular e aplicar leem tudo duas vezes, e `entity` entra em duas
  das três migrações.
- Base maior que a cota diária de leitura não termina no plano Spark, porque cada tentativa recomeça do início. O roteiro
  manda ligar o faturamento antes. Retomar de um ponto salvo exigiria gravar progresso a cada página.

### 3.11 Banco já em uso, banco novo, emulador

- **Fork que rodou os backfills à mão:** as três aparecem como pendentes, mudam 0 e são registradas.
- **Banco vazio:** idem, com 0 lidos. Vale rodar uma vez no lançamento, para não reler a base meses depois.
- **Emulador, seed e e2e:** nada muda. O seed já grava a forma atual e o estado do emulador morre a cada reinício.

## 4. O que sai

- `apps/api/scripts/backfill-instants.mjs`, `backfill-audit-levels.mjs`, `backfill-search-terms.mjs`,
  `auditLevelPatch.mjs` e `searchTermsPatch.mjs`: 534 linhas, contra 334 do comando e das três migrações.
- As três entradas `backfill-*` do `package.json`, sem alias. Um alias rodaria sem gravar registro, que é o problema que a
  tarefa resolve.
- `auditLevelBackfill.test.ts`, `searchTermsBackfill.test.ts` e `searchTermsBackfillScript.test.ts`. Os casos vão para os
  testes novos (seção 7).

`readServiceAccount` e `initializeTarget` estavam em quatro scripts. Sobram o `create-dev-admin.mjs:49-64` e o comando novo,
que trata o alvo de outro jeito. Não vale extrair. `recover-payment-events.mjs` não duplica: ele chama a rota por HTTP. Dele
vem o formato do comando (função exportada que devolve o código de saída, `:88` e `:148`).

`emulatorTarget.mjs` não muda. `isRealProjectTarget` continua em uso no `create-dev-admin`.

## 5. Segurança

- O comando usa a service account que a API já usa. Nenhuma credencial nova.
- A saída traz nome de coleção, id de documento e contagem, nunca conteúdo. Mensagem de erro do SDK é repassada.
- `updatedAt` não é tocado, então a proteção de edição simultânea (`updateIfUnchanged`) não acusa conflito falso, e a
  ordem das listagens não muda.
- Quem aplica em produção fica sem rastro nominal. O registro guarda data e contagem. Guardar quem rodou traria dado de
  pessoa para a coleção.

## 6. Documentação

| Arquivo | Mudança |
|---|---|
| `docs/FORKING.md:162-202` | passo 5 em "Atualizar a partir do core": depois de publicar, rodar as pendentes (simular, aplicar com `--project`). Dizer que o fork põe as próprias migrações na mesma pasta |
| `docs/FORKING.md:1033` | ao declarar campo de busca em coleção que já tem registros, `--rerun` da migração de termos |
| `docs/PRE-PRODUCTION.md` §1.4 | vira a seção canônica, "Migrações de dados": comandos, alvo, confirmação, cota, ordem, banco novo, falha, volta de versão. Mantém o número, que o CHANGELOG da 1.0.0 cita |
| `docs/PRE-PRODUCTION.md` §1.12 e §1.13 | ficam com o porquê e o efeito de não rodar; o comando aponta para a §1.4. Na §1.13 a ordem continua: índice, API, app, migração |
| `docs/BACKUP.md:138-147` | depois de restaurar, rodar `migrate`: o registro volta com a data do backup |
| `docs/feature-analysis-guide.md:70` | "Não há migrations" deixa de ser verdade |
| `docs/feature-analysis-guide.md:103` | "script de backfill" vira "migração em `apps/api/migrations`" |
| `apps/api/CLAUDE.md` | seção curta "Migrações de dados": nome, os dois exports, patch idempotente, código novo lê a forma antiga, `updatedAt` intocado, teste do patch |
| `apps/api/(shared)/lib/searchable-fields.mjs:1-5` | o comentário ganha o `--rerun` |
| `.claude/skills/spec-audit/SKILL.md:229` | "script novo de backfill" vira "migração nova em `apps/api/migrations`" |
| `CHANGELOG.md:16` | "backfill" vira "migração de dados" |
| `CHANGELOG.md:128-132` | o item de `server-side-list-search`, ainda em "Não lançado", troca o comando |
| `CHANGELOG.md`, "O que o fork precisa fazer" de "Não lançado" | item novo de `firestore-data-migrations`: rodar as pendentes depois do deploy; os `backfill-*` saíram e isto substitui o passo da 1.0.0 |

A entrada da 1.0.0 (`CHANGELOG.md:329-330`) não é reescrita. O `pnpm core:status` imprime a seção "O que o fork precisa
fazer" de cada versão (`scripts/core-status.mjs:16`), então quem pula da 5.2.3 para a próxima vê o passo antigo e o item
que o substitui. Nada no `core-status` cita backfill. A linha em "Adicionado" é do `/spec --close`, e `specs/` não é
editado aqui. Os textos de `docs/delivery/` e o gerador `pnpm crud` não citam os backfills; uma coleção gerada nasce vazia e
na forma atual.

## 7. Testes

| Nível | Arquivo | Comportamentos |
|---|---|---|
| unit | `dataMigrationPatches.test.ts` | **instantes:** texto vira `Timestamp`; `deletedAt` ausente vira `null`; texto que não é data fica como está; documento certo devolve `null`; segunda passada devolve `null`. **nível:** os quatro casos de `auditLevelBackfill.test.ts`. **termos:** os quatro de `searchTermsBackfill.test.ts`, com `entity` como coleção |
| unit | `migrateCommand.test.ts`, carregamento | a pasta real carrega e as três do core vêm na ordem, sem falhar se o fork tiver outras; nome fora do padrão e export faltando são recusados; `collections` vazio é aceito; `.DS_Store` é ignorado; mesmo número ordena pelo nome |
| unit | `migrateCommand.test.ts`, alvo e argumentos | as quatro linhas da tabela da 3.6; `\n` escapado na chave; `--apply` em projeto real sem `--project` é recusado; `--project` divergente é recusado, também na simulação; argumento desconhecido é recusado |
| unit, Firestore falso | `migrateCommand.test.ts`, execução | simular não grava documento nem registro; aplicar grava em lotes de 100, 100 e 50 e registra; a segunda vez diz "No pending migrations."; falha na segunda página para a fila, sai com 1, diz o último documento, registra as anteriores e não a que falhou; repetir termina só com o que faltava; pendente mais antiga que a aplicada roda; coleção vazia e migração sem coleção registram com 0; `--rerun` roda registrada, recusa pendente e inexistente; registro sem arquivo gera aviso |
| emulador | `dataMigrations.emulator.test.ts` | o documento editado entre a leitura e a escrita não é sobrescrito; depois da migração de instantes, `where("deletedAt", "==", null)` passa a achar o documento e `createdAt` ordena junto com os outros |

O teste de emulador prova o que o falso não prova: a precondição `lastUpdateTime` e a regra do Firestore de não casar campo
ausente com `null`. Ele usa coleção e id de migração próprios, com prefixo aleatório, e apaga os dois no fim, porque a suíte
divide o mesmo emulador (`vitest.emulator.config.mts:15-16`).

O Firestore falso parte do de `searchTermsBackfillScript.test.ts:16-64`, com `count()`, `doc().set()` e coleções separadas.
Ele é passado por argumento, sem `vi.mock`.

## 8. O que o `/test` percorre

Sem navegador, tema ou idioma. No emulador, com documentos na forma antiga em `entity`, `user` e `auditEvent`:

1. `migrate` lista três, mostra o tamanho das coleções e não grava nada.
2. `migrate --apply` registra três; a segunda vez diz que não há pendentes.
3. Interromper com Ctrl-C numa base de alguns milhares e repetir: mesmo número de documentos, todos convertidos.
4. Só o host do Auth preenchido: recusa. Credencial inventada com `--apply` e com `--project` errado: recusa sem rede.
5. `--rerun` depois de apagar `searchTerms` de um registro: 1 alterado.

A execução contra um projeto real fica como pendência de infra.

## 9. Medido nesta análise

Com o código da seção 10, no emulador do Firestore (JDK 21):

| O quê | Resultado |
|---|---|
| Simulação com 250 `entity` e 30 `auditEvent` na forma antiga | 250, 30 e 250 a alterar; registro vazio |
| Erro provocado no registro 120 da terceira migração | saída 1, "after document e099 (100 read, 100 changed)"; só as duas primeiras registradas |
| Repetição | 250 lidos, 150 alterados, registrada; 250 documentos no fim |
| Terceira execução | "No pending migrations.", saída 0 |
| Registro editado entre a leitura e a escrita | `FAILED_PRECONDITION`, nada sobrescrito; ao repetir, 1 alterado com o nome novo |
| `--rerun` inexistente, registro sem arquivo | saída 1; aviso e saída 0 |
| Sem credencial, só host do Auth, `--apply` sem `--project`, `--project` errado, argumento desconhecido | saída 1, sem tocar no Firestore |
| Vitest importando a pasta por `import()` de URL de arquivo | passa |
| `tsc --noEmit` da `apps/api`, Biome nos quatro arquivos | sem erro; nome começando por dígito é aceito |
| `pnpm unused` | exit 0. Sem a linha no `knip.jsonc`, as três migrações aparecem como "Unused files"; com ela, somem e nada mais muda |

Depois dessas medições mudaram duas mensagens de texto do comando, conferidas pelo Biome, e a validação de `collections`,
que passou a aceitar lista vazia. Essa última mudança não foi executada; o teste unitário da seção 7 a cobre.

Não medido: projeto real, tempo em base grande e o comportamento do SDK ao estourar a cota.

# Etapa 2: blueprint técnico

## 10. Código

### 10.1 `apps/api/scripts/migrate.mjs`

```js
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { cert, initializeApp } from "firebase-admin/app";
import { FieldPath, getFirestore } from "firebase-admin/firestore";
import { readEmulatorTarget } from "./emulatorTarget.mjs";

export const REGISTRY = "dataMigration";
export const MIGRATIONS_DIR = path.resolve(
    import.meta.dirname,
    "../migrations"
);

// A document can carry hundreds of index entries, and a commit has a size ceiling.
const PAGE_SIZE = 100;
const FILE_NAME = /^\d{12}-[a-z0-9]+(?:-[a-z0-9]+)*\.mjs$/;

export const USAGE = `Usage: pnpm --filter api migrate [--apply] [--project=<id>] [--rerun=<migration>]

Lists the data migrations of apps/api/migrations that this Firebase project has not run yet
and simulates them. Nothing is written without --apply, which a real project only accepts
together with --project=<id>.

--rerun=<migration> runs one that is already registered, for instance after a rollback.`;

/** Every visible file has to be a migration: one skipped in silence would never run. */
export async function loadMigrations(directory) {
    const files = readdirSync(directory)
        .filter((file) => !file.startsWith("."))
        .sort();
    const migrations = [];

    for (const file of files) {
        if (!FILE_NAME.test(file)) {
            throw new Error(
                `${file} is not named <YYYYMMDDHHmm>-<kebab-case-description>.mjs`
            );
        }
        const { collections, patch } = await import(
            pathToFileURL(path.join(directory, file)).href
        );
        if (!(Array.isArray(collections) && typeof patch === "function")) {
            throw new Error(`${file} must export "collections" and "patch"`);
        }
        migrations.push({ id: path.parse(file).name, collections, patch });
    }

    return migrations;
}

/** Only the Firestore host decides where the writes go, whatever the Auth one says. */
export function resolveTarget(env) {
    const { firestoreHost, authHost, projectId } = readEmulatorTarget(env);

    if (firestoreHost) {
        return projectId
            ? { projectId, real: false }
            : { error: "No project id. Set NEXT_PUBLIC_FIREBASE_PROJECT_ID." };
    }
    if (authHost) {
        return {
            error: "FIREBASE_AUTH_EMULATOR_HOST is set and FIRESTORE_EMULATOR_HOST is not. Fill in both for the emulator, or empty both for a real project.",
        };
    }

    const clientEmail = env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const privateKey = env.FIREBASE_ADMIN_PRIVATE_KEY;
    if (!(env.FIREBASE_ADMIN_PROJECT_ID && clientEmail && privateKey)) {
        return {
            error: "A real project needs FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY (apps/api/.env).",
        };
    }
    return {
        projectId,
        real: true,
        serviceAccount: {
            projectId,
            clientEmail,
            // Env files carry the key with escaped newlines; the Admin SDK needs the real ones.
            privateKey: privateKey.replace(/\\n/g, "\n"),
        },
    };
}

export function readArgs(argv, target) {
    let values;
    try {
        ({ values } = parseArgs({
            args: argv.filter((arg) => arg !== "--"),
            options: {
                apply: { type: "boolean", default: false },
                project: { type: "string" },
                rerun: { type: "string" },
            },
        }));
    } catch (error) {
        return { error: `${error.message}\n\n${USAGE}` };
    }

    const { apply, project, rerun } = values;
    if (project !== undefined && project !== target.projectId) {
        return {
            error: `--project is "${project}", but the environment points at "${target.projectId}". Nothing was read.`,
        };
    }
    if (apply && target.real && project === undefined) {
        return {
            error: `"${target.projectId}" is a REAL project. To write to it, pass its id in --project as well.`,
        };
    }
    return { apply, rerun };
}

async function runPage({ db, docs, collection, patch, apply }) {
    const batch = db.batch();
    let changed = 0;
    for (const doc of docs) {
        const changes = patch(doc.data(), collection);
        if (changes) {
            // Refuses the page when someone edited the document after it was read.
            batch.update(doc.ref, changes, { lastUpdateTime: doc.updateTime });
            changed++;
        }
    }
    if (apply && changed > 0) {
        await batch.commit();
    }
    return changed;
}

async function runCollection({ db, collection, patch, apply, print }) {
    const source = db.collection(collection);
    const ordered = source.orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
    const total = (await source.count().get()).data().count;
    print(`  ${collection}: ${total} documents`);

    let last = null;
    let scanned = 0;
    let changed = 0;
    try {
        for (;;) {
            const { docs } = await (last
                ? ordered.startAfter(last)
                : ordered
            ).get();
            changed += await runPage({ db, docs, collection, patch, apply });
            scanned += docs.length;
            if (docs.length < PAGE_SIZE) {
                return { scanned, changed };
            }
            last = docs.at(-1);
        }
    } catch (error) {
        const where = last ? `after document ${last.id}` : "at the first page";
        throw new Error(
            `${collection}, ${where} (${scanned} read, ${changed} ${apply ? "changed" : "to change"}): ${error?.message ?? error}`
        );
    }
}

async function runMigration({ db, migration, apply, print }) {
    const { id, collections, patch } = migration;
    print(`\n${id}`);

    const result = { scanned: 0, changed: 0 };
    for (const collection of collections) {
        const done = await runCollection({
            db,
            collection,
            patch,
            apply,
            print,
        });
        result.scanned += done.scanned;
        result.changed += done.changed;
    }
    if (apply) {
        await db
            .collection(REGISTRY)
            .doc(id)
            .set({ appliedAt: new Date(), ...result });
    }

    print(
        `  ${result.scanned} read, ${result.changed} ${apply ? "changed" : "would change"}`
    );
    return result;
}

async function planQueue({ db, migrations, rerun, print }) {
    const { docs } = await db.collection(REGISTRY).get();
    const registered = new Set(docs.map(({ id }) => id));
    const pending = migrations.filter(({ id }) => !registered.has(id));
    const known = migrations.filter(({ id }) => registered.has(id));

    if (registered.size > known.length) {
        print(
            `${registered.size - known.length} registered migration(s) missing from this checkout. Is the branch behind what ran on this project?`
        );
    }
    return rerun === undefined
        ? pending
        : known.filter(({ id }) => id === rerun);
}

/** Returns the exit code. */
export async function runMigrations({ db, migrations, apply, rerun, print }) {
    const queue = await planQueue({ db, migrations, rerun, print });
    if (queue.length === 0) {
        print(
            rerun === undefined
                ? "No pending migrations."
                : `"${rerun}" is not registered on this project, so there is nothing to run again.`
        );
        return rerun === undefined ? 0 : 1;
    }
    print(`To run:\n${queue.map(({ id }) => `  ${id}`).join("\n")}`);

    let reads = 0;
    let writes = 0;
    for (const migration of queue) {
        try {
            const done = await runMigration({ db, migration, apply, print });
            reads += done.scanned;
            writes += done.changed;
        } catch (error) {
            print(
                `\nStopped at ${migration.id}: ${error.message}\nThis run was not registered and the next ones did not start. Fix the cause and repeat the command: what was already converted is left alone.`
            );
            return 1;
        }
    }

    if (!apply) {
        print(
            `\nNothing was written. Applying reads the ${reads} documents again and writes ${writes}.\nThe counts look at the data as it is now: a migration can change what the next one finds.`
        );
    }
    return 0;
}

async function main(print) {
    const target = resolveTarget(process.env);
    if (target.error) {
        print(`${target.error}\n\n${USAGE}`);
        return 1;
    }
    const args = readArgs(process.argv.slice(2), target);
    if (args.error) {
        print(args.error);
        return 1;
    }

    print(
        `${args.apply ? "Applying to" : "Simulating against"} the ${target.real ? "REAL" : "emulated"} project "${target.projectId}".`
    );
    const migrations = await loadMigrations(MIGRATIONS_DIR);
    initializeApp(
        target.real
            ? { credential: cert(target.serviceAccount) }
            : { projectId: target.projectId }
    );
    return runMigrations({ db: getFirestore(), migrations, print, ...args });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    try {
        process.exitCode = await main((message) =>
            process.stdout.write(`${message}\n`)
        );
    } catch (error) {
        process.stderr.write(`Migration failed: ${error?.message ?? error}\n`);
        process.exitCode = 1;
    }
}
```

### 10.2 `apps/api/migrations/202609162335-normalize-instants.mjs`

Os números são a data e hora do commit que trouxe cada backfill (`c36e0842`, `6943ce96`, `3f5df01b`).

```js
import { Timestamp } from "firebase-admin/firestore";

const INSTANT_FIELDS = ["createdAt", "updatedAt", "deletedAt"];

export const collections = ["entity", "user"];

/**
 * An instant stored as text sorts apart from the Timestamps, and a missing `deletedAt`
 * matches no query for `deletedAt == null`.
 * @param {Record<string, unknown>} data
 */
export function patch(data) {
    /** @type {Record<string, unknown>} */
    const changes = {};

    for (const field of INSTANT_FIELDS) {
        const value = data[field];
        const instant = typeof value === "string" ? new Date(value) : null;
        if (instant && !Number.isNaN(instant.getTime())) {
            changes[field] = Timestamp.fromDate(instant);
        }
    }
    if (data.deletedAt === undefined) {
        changes.deletedAt = null;
    }

    return Object.keys(changes).length > 0 ? changes : null;
}
```

### 10.3 `apps/api/migrations/202611271636-fill-audit-levels.mjs`

```js
export const collections = ["auditEvent"];

/**
 * Every event written before levels existed is a sensitive action.
 * @param {Record<string, unknown>} data
 */
export function patch(data) {
    return typeof data.level === "string" && data.level.length > 0
        ? null
        : { level: "sensitive" };
}
```

### 10.4 `apps/api/migrations/202612251339-fill-search-terms.mjs`

```js
import {
    buildSearchTerms,
    SEARCH_TERMS_FIELD,
} from "../(shared)/lib/search-terms.mjs";
import { SEARCHABLE_FIELDS } from "../(shared)/lib/searchable-fields.mjs";

export const collections = Object.keys(SEARCHABLE_FIELDS);

/** @param {Record<string, unknown>} data @param {string} collection */
export function patch(data, collection) {
    const expected = buildSearchTerms(data, SEARCHABLE_FIELDS[collection]);
    const stored = data[SEARCH_TERMS_FIELD];
    const upToDate =
        Array.isArray(stored) &&
        stored.length === expected.length &&
        expected.every((term, index) => stored[index] === term);

    return upToDate ? null : { [SEARCH_TERMS_FIELD]: expected };
}
```

As coleções vêm de `SEARCHABLE_FIELDS`, como no script atual, e os termos usam a mesma função da API.

### 10.5 Arquivos existentes

```diff
 // apps/api/package.json
-    "backfill-instants": "node --env-file-if-exists=.env scripts/backfill-instants.mjs",
-    "backfill-audit-levels": "node --env-file-if-exists=.env scripts/backfill-audit-levels.mjs",
-    "backfill-search-terms": "node --env-file-if-exists=.env scripts/backfill-search-terms.mjs",
+    "migrate": "node --env-file-if-exists=.env scripts/migrate.mjs",

 // knip.jsonc, workspace "apps/api"
+      // Carregadas pelo nome do arquivo em scripts/migrate.mjs.
+      "entry": ["migrations/*.mjs"],
```

### 10.6 Árvore

```
apps/api/
  migrations/202609162335-normalize-instants.mjs     novo
  migrations/202611271636-fill-audit-levels.mjs      novo
  migrations/202612251339-fill-search-terms.mjs      novo
  scripts/migrate.mjs                                novo
  scripts/backfill-*.mjs (3), auditLevelPatch.mjs, searchTermsPatch.mjs       remover
  __tests__/migrateCommand.test.ts                   novo
  __tests__/dataMigrationPatches.test.ts             novo
  __tests__/dataMigrations.emulator.test.ts          novo
  __tests__/auditLevelBackfill.test.ts, searchTermsBackfill.test.ts, searchTermsBackfillScript.test.ts   remover
  package.json, CLAUDE.md, (shared)/lib/searchable-fields.mjs                 editar
knip.jsonc                                           editar
```

## 11. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **O comando lista e simula as pendentes do projeto apontado**
  Contra um emulador sem registro, `pnpm --filter api migrate` lista as três migrações em ordem cronológica. Para cada uma
  mostra o tamanho das coleções, quantos documentos leu e quantos mudariam. Nenhum documento muda e `dataMigration` continua
  vazia.

- [ ] **Só grava com confirmação explícita**
  No emulador basta `--apply`. Num projeto real, `--apply` sem `--project` termina com saída 1, e um `--project` diferente do
  id do ambiente também, sem ler o banco. O resultado é igual com e sem terminal interativo.

- [ ] **Emulador configurado pela metade é recusado**
  Com `FIREBASE_AUTH_EMULATOR_HOST` preenchido e `FIRESTORE_EMULATOR_HOST` vazio, o comando sai com 1 e diz qual variável
  falta. Com o host do Firestore preenchido e o do Auth vazio, ele segue no emulador.

- [ ] **Migração aplicada fica registrada e não roda de novo**
  Cada uma vira um documento em `dataMigration` com `appliedAt`, `scanned` e `changed`. A segunda execução com `--apply`
  responde "No pending migrations." com saída 0 e não altera nenhum documento.

- [ ] **Falha no meio para a fila e diz onde parou**
  Se um documento faz a migração lançar, as seguintes não começam e a saída é 1. A mensagem traz a migração, a coleção, o
  último documento da página concluída e as contagens. As migrações anteriores ficam registradas e a que falhou não.

- [ ] **Repetir depois de uma interrupção termina sem duplicar**
  Depois de uma falha, ou de Ctrl-C, a repetição altera só o que faltava e registra. O número de documentos é o mesmo de
  antes. Se a queda foi entre o último lote e o registro, a repetição altera 0 e registra.

- [ ] **Edição simultânea não é sobrescrita**
  Um documento editado depois de lido e antes de gravado faz a página falhar com saída 1. O valor editado permanece, e a
  repetição calcula o patch a partir dele.

- [ ] **Base em que os backfills já rodaram à mão**
  As três aparecem como pendentes, mudam 0 documentos e são registradas. Com o banco vazio o resultado é o mesmo, com 0
  lidos.

- [ ] **Os três backfills viraram migrações com o mesmo efeito**
  Instante em texto vira `Timestamp` e `deletedAt` ausente vira `null` em `entity` e `user`. Evento sem nível recebe
  `"sensitive"`. Registro de coleção pesquisável recebe os termos atuais, inclusive o excluído. `updatedAt` só muda quando
  era texto, e então vira o mesmo instante.

- [ ] **Migração do fork convive com as do core**
  Um arquivo do fork na mesma pasta entra na ordem pela data. Uma migração do core que chega depois, com data anterior à
  última aplicada, aparece como pendente e roda. Nome fora do padrão ou sem os dois exports faz o comando recusar tudo.
  No fork que esvaziou `SEARCHABLE_FIELDS`, a migração de termos é registrada com 0 lidos e as outras rodam.

- [ ] **Dá para repetir uma migração registrada**
  `--rerun=<migração>` simula, e com `--apply` grava e atualiza o registro. Um id pendente ou inexistente termina com saída 1
  e não roda nada.

- [ ] **O roteiro de atualização manda rodar as pendentes**
  `docs/FORKING.md` tem o passo depois da publicação. Nenhum documento fora de `docs/features/`, `specs/` e da entrada da
  1.0.0 no `CHANGELOG.md` cita um comando `backfill-*` como algo a rodar.

## 12. Ordem de implementação e commits

1. `feat(api): add versioned data migrations for Firestore`: `migrate.mjs`, entrada no `package.json` e
   `migrateCommand.test.ts`, menos o caso da pasta real.
2. `refactor(api): turn the backfill scripts into migrations`: as três migrações, a remoção dos scripts, patches e testes
   antigos, `dataMigrationPatches.test.ts`, o teste de emulador, o caso da pasta real, `searchable-fields.mjs` e
   `apps/api/CLAUDE.md`.
3. `chore: let knip find the data migrations`: `knip.jsonc`.
4. `docs: run the pending data migrations when updating a fork`: `FORKING`, `PRE-PRODUCTION`, `BACKUP`, guia e `CHANGELOG`.
5. `chore(claude): point the spec audit at data migrations`: `spec-audit/SKILL.md`.
6. `docs(features): firestore-data-migrations`.

Gates: `pnpm check`, `pnpm unused`, `pnpm --filter api typecheck`, `pnpm test:changed`. O de emulador exige JDK 21.

## 13. Decisões tomadas sem você

| # | Decisão | Regra | Produto | Alternativa descartada |
|---|---|---|---|---|
| 1 | Escrever o mínimo no repo, sem fireway | `spec` | não | depender de projeto arquivado |
| 2 | `backfill-search-terms` vira a terceira migração | `spec` | sim | deixar fora: o fork continuaria com um script sem registro, o problema que a spec descreve |
| 3 | Número é data e hora; id é o nome do arquivo | `least_impact` | sim | sequência `0001`: core e fork criariam o mesmo número; pasta separada para o fork: duas ordens para conciliar |
| 4 | Migração exporta `collections` e `patch`, sem acesso ao banco | `least_impact` | não | `up(db)` livre: cada autor cuidaria de paginar, simular e não duplicar |
| 5 | Nome do comando: `migrate`; simula por padrão, aplica com `--apply` | `repo_pattern` | sim | `--dry-run` opcional: um esquecimento grava em produção |
| 6 | Projeto real exige `--project=<id>` | `spec` | sim | prompt: não funciona sem TTY; `--allow-real-project` do `create-dev-admin`: não pega `.env` apontando para o projeto errado |
| 7 | Remover os três comandos `backfill-*`, sem alias | `spec` | sim | alias: rodaria sem registrar |
| 8 | `--rerun=<migração>` | `repo_pattern` | sim | manter o `backfill-search-terms`: não serve às outras duas depois de uma volta de versão; apagar o registro à mão no console |
| 9 | Instantes em `entity` e `user` | `least_impact` | não | `listCollections()`: escreveria em coleção que o core não conhece; só `entity`: `user` passou pelo mesmo defeito |
| 10 | Migração roda depois do deploy da API | `repo_pattern` | não | antes: a API antiga gravaria a forma velha depois do registro |
| 11 | Falha não grava registro | `least_impact` | não | estado `failed`: queda de processo não o gravaria |
| 12 | Precondição `lastUpdateTime` em cada escrita | `repo_pattern` | não | gravar sem conferir, como hoje: deixaria valor antigo sem ninguém voltar a olhar |
| 13 | Sem trava de execução simultânea e sem ponto de retomada | `least_impact` | não | trava: exige expirar e destravar; retomada: uma escrita a mais por página |
| 14 | Coleção `dataMigration`, sem quem aplicou | `repo_pattern` | não | guardar o e-mail: dado de pessoa numa coleção técnica |
| 15 | Entrada da 1.0.0 no changelog fica como está | `repo_pattern` | não | reescrever histórico lançado |

## 14. Pendências de infraestrutura

- No projeto de referência e em cada fork em produção, depois do deploy: rodar `pnpm --filter api migrate`, conferir o
  projeto e as contagens, e repetir com `--apply --project=<id>`. Exige a service account e os índices publicados.

## 15. Riscos e pontos não confirmados

- **Projeto real não testado.** O emulador confirmou consulta, `count()`, lote e precondição. Permissão da service account
  e cota só aparecem num projeto de verdade.
- **Patch que não é idempotente.** O comando não tem como garantir; a regra está no `CLAUDE.md` e no teste do patch. Uma
  falha no meio seguida de repetição aplicaria a mudança duas vezes.
- **Base com escrita constante.** Um documento editado dentro da janela de uma página derruba a execução. Repetir resolve;
  numa base muito ativa, rode em horário de pouco uso.
- **Coleção pesquisável com o índice ainda em construção.** A migração não usa o índice, mas a busca só funciona com ele.
- **O comando mostra o id do projeto na recusa.** Quem copiar sem ler confirma o alvo errado. A mensagem não entrega a linha
  pronta.
- A cota veio da nota do repo, não da página do provedor: a leitura da web não estava liberada nesta sessão. O limite de
  tamanho de um lote também não foi relido; o valor 100 é o que o repo já usa.
- `contends_on`: `apps/api/package.json` e `docs/FORKING.md`. O `CHANGELOG.md` também conflita com qualquer spec que feche ao
  mesmo tempo.

## 16. Achados fora do escopo

1. `create-dev-admin` tem a mesma trava furada da seção 2. Com só um host de emulador preenchido, `isRealProjectTarget`
   (`apps/api/scripts/emulatorTarget.mjs:51-52`) devolve `false`, e o script segue sem pedir `--allow-real-project`
   (`create-dev-admin.mjs:120-124`). Só chega ao projeto real se a máquina tiver credencial padrão do Google. Lido no código,
   não reproduzido.
2. Referências erradas na documentação: o item `declared-data-retention` do `CHANGELOG.md:135` manda ler a §1.13 sobre TTL,
   que é a §1.15; o do feedback (`CHANGELOG.md:193`) cita a §1.13, e é a §1.14; `docs/PRE-PRODUCTION.md:442` fala em seis
   coleções e a `:462` em cinco; o parágrafo do `pnpm crud` (`:396`) está dentro da §1.12, sobre níveis da trilha.

## Perguntas em aberto

Nenhuma bloqueia. As decisões 2, 3, 5, 6, 7 e 8 têm efeito visível e estão marcadas para revisão na seção 13.

## Referências não lidas

- Página de cotas e de preços do Firestore (`firebase.google.com/docs/firestore/quotas` e `/pricing`): a ferramenta de
  leitura da web foi recusada nesta sessão.

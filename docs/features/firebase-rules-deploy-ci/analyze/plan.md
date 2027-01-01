# Plano: publicar regras e índices do Firebase pelo CI, opt-in

Spec de origem: [`specs/features/firebase-rules-deploy-ci.md`](../../../../specs/features/firebase-rules-deploy-ci.md).
Problema, evidência e corte de MVP vêm dela.

Medido em 2027-01-01 com `firebase-tools@15.30.1` (a versão fixada no `package.json:57`), Node 22.13.0 e pnpm 10.19.0.
Nenhuma chamada saiu para um projeto real. Onde o texto diz **simulação**, a CLI do repositório rodou de verdade contra
um servidor HTTP local que respondia no lugar das APIs do Google, com um arquivo `external_account` falso no formato que a
`google-github-actions/auth` grava. Nada do blueprint está aplicado aqui: o `/develop` implementa.

## Etapa 1: análise

### 1. Contexto e corte

O corte são os quatro itens da spec. Ficam de fora homologação separada e remoção de índice que saiu do arquivo.

O slice `entity` não se aplica: a tarefa não toca SDK, API, painel, landing, tradução nem documento do Firestore. As
seções 2 a 6 do guia são N/A, exceto segurança (seção 5 abaixo).

**O que a spec diz e já mudou**, sem efeito no corte:

| spec | hoje |
|------|------|
| `PRE-PRODUCTION.md:40-44`, um comando com regras e índices juntos | `:43-48`, comandos separados, regras primeiro |
| `PRE-PRODUCTION.md:541-545` (Storage) | `:643-647` |
| `delivery/02-infra-hardening.md:102`, três alvos num comando só | `:119-123`, três comandos |
| `SECURITY.md:83-84` e `FORKING.md:357-358` | `SECURITY.md:95-100` e `FORKING.md:517-524` |
| "a CLI pergunta" antes de apagar índice | no CI ela não pergunta e não apaga (seção 2.4) |
| índices são só índices | o arquivo também declara a retenção de seis coleções, e publicar liga a TTL (seção 2.5) |

`firebase.json:2-8`, `ci.yml:11-12` e `ci.yml:19-53` continuam corretos.

### 2. O que a investigação mostrou

#### 2.1 Papel mínimo no Google Cloud (a pergunta aberta da spec)

Quatro papéis predefinidos, dados a uma conta de serviço só para isso:

| papel | o que o deploy usa | sem ele |
|-------|--------------------|---------|
| `roles/firebaserules.admin` | `firebaserules.*`: testar, criar ruleset, listar e atualizar release. Vale para Firestore e Storage | 403 ao compilar as regras |
| `roles/datastore.indexAdmin` | `datastore.databases.getMetadata` e `datastore.schemas.*`, nome novo de `datastore.indexes.*`. Cobre os índices e as políticas de TTL (`datastore.indexes.update`) | 403 ao listar os índices. O deploy só de regras ignora a falha ao ler o banco (`deploy/firestore/prepare.js:71-76`) |
| `roles/serviceusage.serviceUsageConsumer` | `serviceusage.services.get`, para conferir se a API está ligada, e `serviceusage.services.use`, porque a CLI manda `x-goog-user-project` (`ensureApiEnabled.js:31`) | 403 logo no começo; na simulação o deploy parou aí |
| `roles/firebasestorage.viewer` (beta) | `firebasestorage.defaultBucket.get`, para descobrir o bucket. Só quem usa Storage | 403 no alvo `storage` |

Comparação com as alternativas:

- `roles/firebase.admin`, `roles/editor` e `roles/owner` publicam, mas abrem dados, Auth e faturamento. Ficam fora do
  roteiro.
- `roles/serviceusage.serviceUsageViewer` não tem `services.use`, então não serve.
- `roles/firebasestorage.admin` só acrescenta criar e remover bucket do Firebase.
- Um papel customizado com as permissões exatas é mais estreito e mais frágil: a CLI muda o que chama entre versões. A
  documentação do Firebase sugere papel customizado com `firebaserules.*`, que é o conteúdo do `firebaserules.admin`.

Detalhes que saem do código da CLI e da simulação:

- A conferência de permissões do começo do `deploy` (`testIamPermissions`, que inclui `firebase.projects.get`) não
  bloqueia: o erro é lançado dentro do próprio `try` e vira log de debug (`requirePermissions.js:22-26`). Por isso
  `firebase.viewer` não é necessário. Na simulação, com a resposta "nenhuma permissão", o deploy seguiu.
- Se o banco Firestore não existe, a CLI tenta **criá-lo** em `nam5`, região que não se troca depois
  (`deploy/firestore/prepare.js:75-80`). O `datastore.indexAdmin` não tem `datastore.databases.create`, então o deploy
  falha em vez de criar. É mais um motivo para não usar papel amplo.
- A permissão entre serviços das regras do Storage não entra: `storage.rules` não usa `firestore.get` nem
  `firestore.exists`, e em modo não interativo a CLI pula essa checagem (`rulesDeploy.js:65`).

**Confirmado por documentação e código:** a lista de chamadas e o papel que tem cada permissão.
**Só um projeto real prova:** que os quatro papéis bastam de ponta a ponta. Vira pendência no `PRE-PRODUCTION.md`.

Esses papéis ainda permitem publicar uma regra que abre a base. Quem limita isso é a condição da federação (seção 5).

#### 2.2 A CLI aceita Workload Identity Federation

Aceita, com e sem conta de serviço. A CLI usa o `google-auth-library` (9.15.1 no lockfile) sobre Application Default
Credentials (`requireAuth.js:34-40`). Na simulação, o arquivo `external_account` produziu o token da conta de serviço
com a impersonação e o token federado sem ela, e o `deploy` terminou com exit 0 nos dois casos. A documentação do
Firebase recomenda ADC em CI. O aviso do README da action de que a opção não é suportada vale para o Firebase Admin SDK,
que o job não usa.

**Escolha: com conta de serviço.** A lista do Google de produtos que aceitam identidade federada direto traz Firestore,
Datastore e Resource Manager, mas não o Firebase Security Rules nem o Firebase Storage. Com a impersonação, quem chama a
API é uma conta de serviço comum.

O 401 citado na spec (issue 5650) não apareceu. A troca de token real só acontece no GitHub, então a prova final também
fica para o projeto real.

#### 2.3 Projeto de destino

O id não vem do `.firebaserc`, que num fork pode continuar apontando para o projeto do core, nem de uma variável própria.
A `google-github-actions/auth` extrai o id do e-mail da conta de serviço (ou do JSON) e o exporta em
`GOOGLE_CLOUD_PROJECT` (`src/main.ts:217-224` na v3.1.0). O job usa esse valor em `--project`. Identidade e destino não
têm como divergir.

Cuidado medido: `--project ""` **cai em silêncio no `.firebaserc`** (`command.js:234-236`; na simulação, imprimiu
`Deploying to 'next-boilerplate-576d0'`). Por isso o comando usa `"${GOOGLE_CLOUD_PROJECT:?}"`, que aborta quando vazio.

#### 2.4 Índice que saiu do arquivo

Com `--non-interactive` e sem `--force`, a CLI avisa, não apaga e termina com exit 0. Vale para índice composto e para
`fieldOverrides`. No código: `firestore/api.js:87-101` e `:124-138` perguntam com `default: false`, e `prompt.js:29`
devolve o default em modo não interativo. Na simulação com um índice e uma isenção a mais no projeto, nenhum `DELETE` saiu;
com `--force`, os dois foram removidos.

Mensagem literal: `there are 1 indexes defined in your project that are not present in your firestore indexes file. To
delete them, run this command with the --force flag.`

#### 2.5 Retenção, plano e Storage: três formas de falhar

Tudo abaixo foi visto na simulação, menos a recusa de TTL sem faturamento, que o `PRE-PRODUCTION.md` §1.15 já registra e
que a simulação só imitou:

| situação | o que acontece |
|----------|----------------|
| os três alvos num comando, sem bucket | falha na fase de preparo, **nada** é publicado, nem as regras do Firestore |
| os três alvos num comando, índice ou TTL recusado | as regras sobem como ruleset e **não são ativadas**, porque a ativação vem depois |
| `storage` sozinho, sem bucket | exit 1: `Firebase Storage has not been set up on project ...` |
| índices em projeto sem faturamento | os índices são criados e o comando falha na primeira política de TTL |

Consequências no desenho: um comando por alvo; regras do Firestore primeiro; Storage por último, para que a falha mais
provável não segure o resto; duas variáveis para desligar Storage e TTL. A de TTL reaproveita o
`pnpm firestore:indexes:free-plan` (`package.json:20`), que existe para isso.

⛔ A primeira publicação de índices numa base com dados apaga o que já venceu, sem volta (§1.15). Com o job ligado, isso
acontece no primeiro merge. O roteiro põe essa leitura **antes** de criar as variáveis.

#### 2.6 Como o job pula e ainda explica

`secrets` não existe em `jobs.<id>.if`; `vars`, `needs` e `github` existem (tabela "Context availability" do GitHub). Um
job pulado também não roda nenhum passo, então não consegue escrever mensagem.

A solução segue o precedente do job `changes`: ele ganha um passo que só roda na `main`, decide se há identidade e
publica a saída `firebase`. Quando falta configuração, o mesmo passo emite um `::notice` com o motivo, que aparece no
resumo da execução. O `firebase-deploy` lê a saída no `if` e aparece como pulado. Em PR o passo não roda, para não
repetir o aviso em toda PR.

#### 2.7 "Com CI verde"

`needs: [changes, verify, e2e, secrets, audit]`. São os quatro checks que o repositório já trata como obrigatórios
(`PRE-PRODUCTION.md:1453`), mais o `changes` pela saída. Sem função de status no `if`, job de `needs` que falha **ou é
pulado** faz o dependente ser pulado. Em push na `main` o `changes` sempre liga o `e2e` (`ci.yml:135-136`), então ele
nunca chega pulado. `visual` e `visual-changed` não podem entrar: são sempre pulados em push e travariam o deploy.
`coverage` é informativo, e `generator` testa o gerador, não o produto.

Efeito aceito: um alerta novo no `audit` segura a publicação até ser resolvido. O CI fica vermelho e a pessoa vê.

#### 2.8 `concurrency`

Hoje um push na `main` cancela a execução anterior inteira, inclusive um deploy no meio. Aconteceu hoje: entre 15:59 e
16:01 UTC, seis execuções seguidas na `main` foram canceladas (`gh run list`). `concurrency` só no job não protege, porque
o cancelamento é do workflow.

Troca de uma linha: `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`. PR continua cancelando. Na `main`
uma execução roda e a mais nova espera; a que estava na fila é substituída, e o commit novo contém o dela. Custo: cada
execução iniciada na `main` termina (cerca de 9 minutos hoje), e a seguinte espera.

A fila atende por ordem de chegada, e o GitHub avisa que isso não é garantia. Com push sequencial e uma vaga só na fila, a
publicação mais nova é a última. Sobra o **re-run**: reexecutar um run antigo recolocaria as regras daquele commit. Um
passo que só roda a partir da segunda tentativa compara o commit com a ponta da `main` e falha com mensagem se ela andou.

### 3. Estados do job

| situação | `firebase-deploy` |
|----------|-------------------|
| PR, de branch ou de fork | pulado, sem aviso |
| push na `main` sem configuração (o core hoje) | pulado, com aviso no `changes` |
| só uma das duas variáveis da federação | pulado, com o mesmo aviso |
| federação completa, ou só a chave JSON | publica |
| federação completa e chave esquecida | publica com a federação |
| algum check obrigatório vermelho | pulado |
| identidade errada, papel faltando ou bucket inexistente | vermelho, com a mensagem da CLI |

### 4. Configuração nova no GitHub

| nome | tipo | valor |
|------|------|-------|
| `FIREBASE_DEPLOY_WORKLOAD_IDENTITY_PROVIDER` | variável | `projects/<número>/locations/global/workloadIdentityPools/github/providers/github-main` |
| `FIREBASE_DEPLOY_SERVICE_ACCOUNT` | variável | e-mail da conta de serviço, criada no projeto de destino |
| `FIREBASE_DEPLOY_CREDENTIALS_JSON` | segredo | só na alternativa com chave |
| `FIREBASE_DEPLOY_STORAGE` | variável | `false` em projeto sem Storage |
| `FIREBASE_DEPLOY_TTL` | variável | `false` em projeto sem faturamento |

Nada disso é variável de app: não entra em `env.ts`, `.env.example` nem no `env:doctor`.

### 5. Segurança

- `id-token: write` fica só no `firebase-deploy`. Permite pedir um token OIDC e não dá escrita no repositório. O
  comentário do topo (`ci.yml:8-10`) continua verdadeiro e ganha uma linha.
- PR nunca chega ao deploy: `github.ref` é `refs/pull/<n>/merge`. Mesmo que uma PR edite o workflow, o Google recusa o
  token, porque a condição do provedor exige o repositório e a `main`.
- A condição usa `repository_id`, número que o GitHub não reaproveita, em vez do nome. A documentação da action recomenda
  isso contra quem registra um nome abandonado. Também não depende do formato do `sub`, que mudou para repositórios
  criados depois de 2026-07-15.
- A chave JSON é a alternativa menos segura: não vence, e quem tem escrita no repositório consegue lê-la com um workflow
  em qualquer branch. A federação vence nos dois pontos.
- `persist-credentials: false` no checkout do job. A CLI vem do lockfile, não de `npx ...@latest`, e a instalação usa
  `--ignore-scripts` (medido numa cópia: instala em 9,6 s e `pnpm exec firebase --version` responde `15.30.1`).
- A conta de serviço é nova. A do Admin SDK, que lê e grava a base, não vai para o GitHub.

### 6. Riscos

| risco | tratamento |
|-------|------------|
| primeiro merge apaga documentos vencidos | leitura da §1.15 antes de criar as variáveis; decisão marcada como de produto |
| reverter `firestore.rules` na `main` republica a regra antiga sozinho | aviso em `SECURITY.md`, junto de "Ordem e rollback" |
| a `main` publica as regras antes de a `production` publicar a API | para índices, é a ordem certa. Regras `deny-all` não dependem da API. Um fork que libere coleção ao cliente precisa pensar na ordem; entra no aviso de `SECURITY.md` |
| índice criado antes da API usá-lo | sem efeito, e evita o 503 de índice ausente |
| Dependabot atualiza a action | já cobre actions (`.github/dependabot.yml`) |

### 7. Testes

- **Novo**, em `apps/e2e/__tests__/firebaseDeployGate.test.ts`, ao lado do `visualCiFilter.test.ts`, que já lê o
  `ci.yml`. Extrai o passo do workflow e roda com `bash` em sete combinações de provedor, conta e chave, e confere que `--force` não
  aparece. É o teste do modo sem configuração, exigido pela política do ciclo. O `turbo.json:81` já invalida o cache
  dessa suíte quando o `ci.yml` muda. Protótipo rodado numa cópia: 8 testes verdes.
- Não há script novo: a lógica são cinco linhas de shell no YAML.
- `actionlint` 1.7.12 não está instalado no repositório. O `/test` roda o binário avulso ou a imagem
  `rhysd/actionlint`, que também traz o shellcheck. O blueprint passou nos dois. Ignore `label "ubuntu-26.04" is
  unknown`: já ocorre no workflow atual.
- O `--dry-run` da CLI exige credencial e não valida índices nem papel, então não vira passo do job.

O `/test` não sobe app nem usa browser: o diff não tem superfície de runtime.

## Etapa 2: blueprint

### 8. `.github/workflows/ci.yml`

Topo (`:8-16`):

```diff
 # repository or the organization grants, which a fork does not inherit.
+# `firebase-deploy` adds an identity token of its own, still without write access.
 permissions:
   contents: read

+# A new push cancels the run of its pull request. On main the runs wait in line, so a
+# merge never interrupts a deploy halfway.
 concurrency:
   group: ${{ github.workflow }}-${{ github.ref }}
-  cancel-in-progress: true
+  cancel-in-progress: ${{ github.event_name == 'pull_request' }}
```

Job `changes`, nova saída depois da `:124` e novo passo depois da `:150`:

```yaml
      firebase: ${{ steps.firebase.outputs.ready }}
```

```yaml
      # A job condition cannot read secrets, so whether the repository has a Google Cloud
      # identity is decided here, along with the reason `firebase-deploy` is skipped.
      - id: firebase
        if: github.ref == 'refs/heads/main'
        env:
          PROVIDER: ${{ vars.FIREBASE_DEPLOY_WORKLOAD_IDENTITY_PROVIDER }}
          ACCOUNT: ${{ vars.FIREBASE_DEPLOY_SERVICE_ACCOUNT }}
          HAS_KEY: ${{ secrets.FIREBASE_DEPLOY_CREDENTIALS_JSON != '' }}
        run: |
          if [ -n "$PROVIDER" ] && [ -n "$ACCOUNT" ]; then
            echo "ready=true" >> "$GITHUB_OUTPUT"
          elif [ -z "$PROVIDER$ACCOUNT" ] && [ "$HAS_KEY" = "true" ]; then
            echo "ready=true" >> "$GITHUB_OUTPUT"
          else
            echo "ready=false" >> "$GITHUB_OUTPUT"
            echo "::notice title=Firebase deploy skipped::Rules and indexes were not published. Set FIREBASE_DEPLOY_WORKLOAD_IDENTITY_PROVIDER and FIREBASE_DEPLOY_SERVICE_ACCOUNT to publish them from here (docs/FORKING.md, section 4)."
          fi
```

Job novo, no fim do arquivo:

```yaml
  # Publishes to the project the identity belongs to, never to the .firebaserc default,
  # which a fork may still have pointing at the reference project.
  firebase-deploy:
    name: firebase-deploy
    needs: [changes, verify, e2e, secrets, audit]
    if: github.ref == 'refs/heads/main' && needs.changes.outputs.firebase == 'true'
    runs-on: ubuntu-26.04
    timeout-minutes: 10
    permissions:
      contents: read
      id-token: write
    steps:
      # Re-running an old run would put its older rules back in production.
      - if: github.run_attempt > 1
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          tip=$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)
          if [ "$tip" != "$GITHUB_SHA" ]; then
            echo "::error::main has moved on since this run. Re-run the latest one instead."
            exit 1
          fi

      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1

      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version-file: .nvmrc
          cache: pnpm

      - run: pnpm install --frozen-lockfile --ignore-scripts

      - uses: google-github-actions/auth@9f7340860df7cdfaba9f643d21e26ff0024a5e77 # v3.1.0
        with:
          workload_identity_provider: ${{ vars.FIREBASE_DEPLOY_WORKLOAD_IDENTITY_PROVIDER }}
          service_account: ${{ vars.FIREBASE_DEPLOY_SERVICE_ACCOUNT }}
          credentials_json: ${{ vars.FIREBASE_DEPLOY_WORKLOAD_IDENTITY_PROVIDER == '' && secrets.FIREBASE_DEPLOY_CREDENTIALS_JSON || '' }}

      # One command per target: in a single one, a failure in the indexes or in Storage
      # leaves the new Firestore rules uploaded and inactive. Never add --force, which
      # deletes the indexes that are not in the file.
      - run: pnpm exec firebase deploy --only firestore:rules --project "${GOOGLE_CLOUD_PROJECT:?}" --non-interactive

      - if: vars.FIREBASE_DEPLOY_TTL != 'false'
        run: pnpm exec firebase deploy --only firestore:indexes --project "${GOOGLE_CLOUD_PROJECT:?}" --non-interactive

      # TTL policies need billing, so a project without it publishes the indexes alone.
      - if: vars.FIREBASE_DEPLOY_TTL == 'false'
        run: pnpm firestore:indexes:free-plan --project "${GOOGLE_CLOUD_PROJECT:?}" --non-interactive

      - if: vars.FIREBASE_DEPLOY_STORAGE != 'false'
        run: pnpm exec firebase deploy --only storage --project "${GOOGLE_CLOUD_PROJECT:?}" --non-interactive
```

A action recusa federação e chave juntas; a expressão de `credentials_json` só passa a chave quando não há provedor. O
SHA é o da tag `v3.1.0`, conferido com `git ls-remote` em 2027-01-01.

O teste que procura `--force` precisa olhar as linhas de comando, e não o comentário acima: a expressão
`/firebase.*--force/` passa porque a palavra "firebase" não está na mesma linha. As expressões regulares do teste ficam no
topo do módulo (regra `useTopLevelRegex` do Biome).

### 9. Roteiro do fork: `docs/FORKING.md`

**Seção nova `### Publicar regras e índices pelo CI`**, no fim da seção 4, antes de `## 5`. Conteúdo:

1. O que o job faz, e que sem configuração ele aparece pulado com um aviso no `changes`.
2. ⛔ Antes de criar as variáveis: API no ar com o Admin SDK, banco Firestore criado e
   [`PRE-PRODUCTION.md`](../../../PRE-PRODUCTION.md) §1.15 lida. O primeiro merge liga a retenção.
3. Os comandos:

```bash
PROJECT=<id-do-projeto>
REPO=<dono>/<repositorio>
NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
REPO_ID=$(gh api "repos/$REPO" --jq .id)
ACCOUNT="github-firebase-deploy@$PROJECT.iam.gserviceaccount.com"

gcloud services enable iam.googleapis.com cloudresourcemanager.googleapis.com \
  iamcredentials.googleapis.com sts.googleapis.com serviceusage.googleapis.com --project "$PROJECT"

gcloud iam service-accounts create github-firebase-deploy --project "$PROJECT"
for role in firebaserules.admin datastore.indexAdmin serviceusage.serviceUsageConsumer firebasestorage.viewer; do
  gcloud projects add-iam-policy-binding "$PROJECT" \
    --member="serviceAccount:$ACCOUNT" --role="roles/$role" --condition=None
done

gcloud iam workload-identity-pools create github --location=global --project "$PROJECT"
gcloud iam workload-identity-pools providers create-oidc github-main \
  --location=global --workload-identity-pool=github --project "$PROJECT" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id,attribute.ref=assertion.ref" \
  --attribute-condition="assertion.repository_id == '$REPO_ID' && assertion.ref == 'refs/heads/main'"

gcloud iam service-accounts add-iam-policy-binding "$ACCOUNT" --project "$PROJECT" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPO_ID"

gh variable set FIREBASE_DEPLOY_WORKLOAD_IDENTITY_PROVIDER --repo "$REPO" \
  --body "projects/$NUMBER/locations/global/workloadIdentityPools/github/providers/github-main"
gh variable set FIREBASE_DEPLOY_SERVICE_ACCOUNT --repo "$REPO" --body "$ACCOUNT"
```

4. Tabela dos quatro papéis e o porquê de cada um (seção 2.1). Não usar Editor, Owner nem Firebase Admin.
5. Sem Storage: `gh variable set FIREBASE_DEPLOY_STORAGE --body false` e tirar `firebasestorage.viewer` da lista. Sem
   faturamento: `gh variable set FIREBASE_DEPLOY_TTL --body false`, e as duas ao mesmo tempo, porque Storage exige Blaze.
6. Alternativa menos segura: chave JSON da mesma conta em `FIREBASE_DEPLOY_CREDENTIALS_JSON`, sem as duas variáveis da
   federação. Dizer os dois motivos da seção 5 e mandar apagar o arquivo local.
7. Como conferir: o job aparece verde, e `npx -y firebase-tools@latest firestore:indexes --pretty` mostra os índices. A
   propagação do IAM pode levar 5 minutos; se o primeiro run falhar na autenticação, reexecute.
8. Índice removido do arquivo continua no projeto. Apagar é manual.

**Ajustes pontuais** no mesmo arquivo: item 9 da seção 4 (`:514-533`) ganha a linha do Storage
(`deploy --project <id> --only storage`, só para quem usa) e aponta a seção nova; `:277` troca "não precisa de segredo" por
"não precisa de segredo para rodar", e cita o job opcional; `:1031` troca "Publicar continua manual" por "o job do CI
publica no merge, se configurado; sem ele, `deploy --only firestore:indexes`".

### 10. Os outros documentos

| arquivo:linha | mudança |
|---------------|---------|
| `docs/PRE-PRODUCTION.md:40-52` (§1) | parágrafo antes do bloco: com a identidade configurada, o CI publica a cada merge na `main` (link para a seção nova); o bloco é a alternativa manual. Acrescentar `deploy --only storage` ao bloco, com "só com Storage ativado" |
| `docs/PRE-PRODUCTION.md:336-339` (§1.10) | completar: no CI a CLI não pergunta nem apaga |
| `docs/PRE-PRODUCTION.md:437-474` (§1.15) | dizer que o primeiro merge com o job ligado também ativa a retenção, e que `FIREBASE_DEPLOY_TTL=false` a deixa de fora |
| `docs/PRE-PRODUCTION.md`, depois da §1.16 | nova §1.17, seção 12 abaixo |
| `docs/PRE-PRODUCTION.md:643-647` (§6, passo 4) | citar o job |
| `docs/SECURITY.md:93-107` | citar o job, incluir o Storage no bloco e completar "Ordem e rollback": com o job ligado, reverter a regra na `main` já a republica |
| `docs/SETUP.md:268-290` | dez jobs; linha do `firebase-deploy`; "Secrets" passa a "nenhum obrigatório; `firebase-deploy` usa a identidade do fork, se houver"; "Concorrência" passa a "em PR, a execução anterior é cancelada; na `main`, a nova espera" |
| `docs/SETUP.md:585-605` | citar o job e incluir o Storage |
| `docs/delivery/02-infra-hardening.md:113-128` | citar o job; o bloco já tem os três alvos |

No caminho, um erro barato de corrigir nos trechos tocados: `PRE-PRODUCTION.md:462` e `02-infra-hardening.md:125` falam em
cinco políticas de TTL, e o `firestore.indexes.json` tem seis.

**O que não muda**, com o motivo:

- As repetições do comando de índices nas §1.1 a §1.14 e na `:1260` do `PRE-PRODUCTION.md`: são a alternativa manual, e a
  §1 passa a falar por todas.
- `firestore.rules:20` e `storage.rules:24`: comentário dentro do arquivo publicado. Mudá-lo geraria um ruleset novo em
  todo fork, sem mudar regra nenhuma.
- `turbo/generators/crud/runCrud.ts:24`: o aviso serve a quem não ligou o job.
- `package.json:20`, `CHANGELOG.md` (a linha entra no `/spec --close`), `specs/` e `docs/features/`.
- `.claude/`, `scripts/` (kickoff, `fork-setup`, `env-doctor`) e `docs/templates/`: o grep não achou instrução de
  publicar à mão. O `fork:setup --firebase-project` continua trocando o `default` do `.firebaserc`, que o job ignora.

### 11. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Sem identidade, o job pula e explica**
  Num push na `main` sem as variáveis, `firebase-deploy` aparece como pulado e a execução fica verde. O job `changes`
  mostra um aviso com os nomes das variáveis e a seção do `docs/FORKING.md`. O mesmo vale com só uma das duas variáveis da
  federação.

- [ ] **PR nunca publica**
  Em `pull_request`, de branch do repositório ou de fork, o job é pulado e o `changes` não emite o aviso. Nenhum outro job
  do workflow recebe `id-token: write`.

- [ ] **Com identidade e CI verde, os três alvos são publicados**
  Em push na `main`, o job espera `verify`, `e2e`, `secrets` e `audit`; se um falhar, ele é pulado. Regras do Firestore,
  índices e regras do Storage saem em comandos separados, nessa ordem, para o projeto da conta de serviço. Sem id de
  projeto, o comando aborta em vez de usar o `.firebaserc`.

- [ ] **Índice fora do arquivo não é apagado**
  Nenhum comando do job usa `--force`. Com índice ou isenção a mais no projeto, a CLI avisa, mantém e termina com sucesso.

- [ ] **Fork sem Storage ou sem faturamento fica verde**
  `FIREBASE_DEPLOY_STORAGE=false` pula o passo de Storage. `FIREBASE_DEPLOY_TTL=false` publica os índices pelo caminho do
  plano gratuito, sem políticas de TTL. Sem essas variáveis o job falha com a mensagem da CLI, e as regras do Firestore já
  estão ativas.

- [ ] **Um push novo não interrompe um deploy**
  Dois pushes seguidos na `main` rodam em sequência, e em PR o push novo continua cancelando a execução anterior.
  Reexecutar um run antigo, com a `main` já em outro commit, falha no primeiro passo do job sem publicar nada.

- [ ] **O roteiro cria a identidade com o menor papel**
  O `docs/FORKING.md` traz os comandos da federação com a condição por repositório e `main`, os quatro papéis com o motivo
  e a chave JSON marcada como menos segura. O aviso sobre a retenção vem antes dos comandos.

- [ ] **Os documentos citam o job e mantêm o caminho manual**
  `PRE-PRODUCTION.md`, `SECURITY.md`, `SETUP.md`, `FORKING.md` e a etapa de entrega citam o job, e o comando manual inclui
  o Storage. A tabela de jobs e a linha de concorrência do `SETUP.md` batem com o workflow.

**Verificar no `/test`:** `actionlint` no `ci.yml`; o teste do gate; os três comandos contra um servidor local, se quiser
repetir a simulação (a CLI aceita `FIRESTORE_URL`, `FIREBASE_RULES_URL`, `FIREBASE_FIREBASESTORAGE_URL`,
`FIREBASE_SERVICE_USAGE_URL` e `FIREBASE_RESOURCEMANAGER_URL`; isole `HOME` e `XDG_CONFIG_HOME` para não usar um login da
máquina). "Aparece como pulado no core" só se vê no primeiro push na `main` depois do merge.

### 12. Pendências de infra

Nova §1.17 do `PRE-PRODUCTION.md`, "Publicação pelo CI: provar num projeto real":

- [ ] Federação criada pelo roteiro, com o job verde num projeto com faturamento e Storage.
- [ ] Os quatro papéis bastam: nenhum 403 nas regras, nos índices, na TTL ou no bucket padrão.
- [ ] O merge de um índice novo aparece no console.
- [ ] Token recusado fora da `main`: um workflow noutra branch falha na autenticação.
- [ ] Job verde num projeto sem faturamento com as duas variáveis em `false`. Não foi confirmado se o Google Cloud deixa
      criar o pool de identidade sem faturamento.
- [ ] No core, depois do merge: o job aparece pulado, com o aviso.

### 13. Commits

1. `ci: publish firebase rules and indexes from main` (`.github/workflows/ci.yml` e o teste do gate)
2. `docs: describe the firebase deploy job and its identity` (os cinco documentos)
3. `docs(features): firebase-rules-deploy-ci`

O fechamento da spec vai em commit próprio, no `/spec --close`.

## Decisões tomadas

| # | decisão | regra | tipo |
|---|---------|-------|------|
| 1 | Com o job ligado, os índices levam a TTL junto; quem não quer desliga com `FIREBASE_DEPLOY_TTL=false` | spec (publica o arquivo de índices) | **produto** |
| 2 | Storage entra por padrão; fork sem bucket desliga com `FIREBASE_DEPLOY_STORAGE=false` e, se esquecer, o job fica vermelho com a mensagem da CLI | spec | **produto** |
| 3 | Federação com conta de serviço; chave JSON como alternativa menos segura | spec (triagem) | técnica |
| 4 | Quatro papéis predefinidos, sem papel customizado | menor impacto | técnica |
| 5 | Projeto de destino sai da identidade, não do `.firebaserc` nem de variável própria | menor impacto | técnica |
| 6 | O aviso e a decisão ficam num passo do job `changes` | padrão do repo | técnica |
| 7 | `needs` nos quatro checks obrigatórios | padrão do repo | técnica |
| 8 | Na `main`, a execução nova espera em vez de cancelar | menor impacto | técnica |
| 9 | Re-run de commit antigo falha sem publicar | menor impacto | técnica |
| 10 | Um comando por alvo, com a CLI do lockfile | padrão do repo (`SECURITY.md:102`) | técnica |
| 11 | Um teste do gate na suíte do `apps/e2e` | política do ciclo (modo sem configuração testado) | técnica |
| 12 | Corrigir "cinco políticas" para seis nos trechos tocados | política do ciclo (corrigir documento medido) | técnica |

## Perguntas em aberto

Nenhuma bloqueia. As duas de produto seguem a recomendação até alguém dizer o contrário:

1. **O job deve ligar a retenção sozinho?** Adotado: sim. É o mesmo arquivo e o mesmo efeito do comando manual, e o
   roteiro avisa antes. A alternativa é publicar sem TTL por padrão e exigir `FIREBASE_DEPLOY_TTL=true`. Protege quem não
   leu, mas deixa o prazo de retenção sem cumprir em silêncio.
2. **Fork sem Storage deve ficar vermelho até avisar?** Adotado: sim, na primeira execução. A alternativa, pular em
   silêncio, esconde uma regra que não foi publicada, que é o problema que a spec quer resolver.

## Fontes

Consultadas em 2027-01-01.

- Papéis: <https://docs.cloud.google.com/iam/docs/roles-permissions/firebaserules> ·
  <https://docs.cloud.google.com/iam/docs/roles-permissions/firestore> ·
  <https://docs.cloud.google.com/iam/docs/roles-permissions/firebasestorage> ·
  <https://docs.cloud.google.com/iam/docs/roles-permissions/serviceusage> ·
  <https://firebase.google.com/docs/projects/iam/roles-predefined-product>
- Permissão por método do Firestore: <https://cloud.google.com/firestore/native/docs/security/iam>
- Permissões de TTL: <https://docs.cloud.google.com/firestore/native/docs/ttl>
- CLI em CI: <https://firebase.google.com/docs/cli>
- Produtos que aceitam identidade federada:
  <https://docs.cloud.google.com/iam/docs/federated-identity-supported-services>
- Federação com GitHub Actions:
  <https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines>
- Action v3.1.0: <https://github.com/google-github-actions/auth> (README, `docs/SECURITY_CONSIDERATIONS.md`,
  `src/main.ts`, `src/utils.ts`)
- GitHub: <https://docs.github.com/en/actions/reference/workflows-and-actions/contexts> ·
  <https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax> ·
  <https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency> ·
  <https://docs.github.com/en/actions/reference/security/oidc>
- Código da CLI: `node_modules/firebase-tools/lib` na 15.30.1

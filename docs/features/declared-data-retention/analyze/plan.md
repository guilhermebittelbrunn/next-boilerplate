# Plano: prazos de retenção que valem de verdade

Spec de origem: [`declared-data-retention`](../../../../specs/features/declared-data-retention.md), aprovada no board
em 2026-12-23. Esforço P. Planejado em 2026-12-24, dentro de um ciclo do agent-board.

Resumo do formato escolhido: as quatro políticas entram em `firestore.indexes.json` com `ttl: true`, e o comando de
sempre publica tudo. Para projeto sem faturamento, um script pequeno gera, a cada uso, uma cópia do mesmo arquivo sem a
chave `ttl` e publica essa cópia. As regras passam a ser publicadas antes, num comando próprio, em todos os roteiros.

---

## Etapa 1: análise

### 1. Contexto, objetivo e corte

O core grava `expiresAt` em quatro coleções e promete prazos na `docs/ROPA.md`, mas quem apaga é a política de TTL do
Firestore. Hoje ela depende de quatro comandos `gcloud` por projeto (`docs/PRE-PRODUCTION.md:124`, `:316`, `:776`,
`:931`). Quem esquece não recebe erro nenhum e guarda dados além do prazo declarado.

O corte é o da spec, sem mudança: declarar as quatro políticas, publicar com o comando que já existe, manter um caminho
para projeto sem faturamento, criar um teste que cobre a omissão e corrigir `PRE-PRODUCTION`, `BACKUP` e `ROPA`.

Continuam fora: prazo dos eventos sensíveis da auditoria (E5), lista de espera, coleção `session`, `paidInvoice`,
`subscriptionActivation` e a publicação pelo CI.

### 2. Impacto

| Camada | Impacto |
|--------|---------|
| Infra | `firestore.indexes.json`: `fieldOverrides` deixa de ser vazio |
| Raiz | `scripts/firestore-free-plan.mjs` e um script no `package.json` |
| `apps/api` | um teste, um `turbo.json` para o cache do teste e a correção de um comentário |
| `docs/` e cabeçalho de `firestore.rules` | roteiros de publicação e declaração de prazos |
| SDK, rota, guard, UI, i18n, env, modo de produto, impersonação | N/A; o slice `entity` não serve de modelo aqui |

### 3. Dados: quem expira

Levantamento de 2026-12-24 por `git grep` e por uma varredura dos repositórios e dos mappers que eles importam.

| Coleção | Prazo no código | TTL |
|---------|-----------------|-----|
| `auditEvent` | `AUDIT_INFO_RETENTION_DAYS = 365` (`apps/api/(shared)/lib/audit-level.ts:3`), só nível `info` | sim |
| `notification` | `NOTIFICATION_RETENTION_DAYS = 90` (`apps/api/(shared)/lib/notifications.ts:8`) | sim |
| `organizationInvitation` | `ORGANIZATION_INVITATION_TTL_DAYS = 7` (`apps/api/(shared)/lib/organization-invitation.ts:14`) | sim |
| `paymentEvent` | `RETENTION_DAYS = 30` (`apps/api/(shared)/repositories/payment-event.repository.ts:6`) | sim |
| `emailVerificationCode` | grava `expiresAt` (`email-verification-code.repository.ts:98`) | não: o documento guarda os limites de envio |
| `user` | `checkoutPayment.expiresAt` (`user.mapper.ts:134`) | não: o que vence é um campo dentro do perfil |
| `userSecondFactor` | só devolve `expiresAt` na resposta (`user-second-factor.repository.ts:183`); grava `pendingCreatedAt` (`:169`) | não: nada a vencer no documento |

Evento sensível sai sem o campo (`audit-level.ts:54-59`). O `field.proto` da API Admin diz que campo ausente ou de outro
tipo "will disable expiration for the individual document", então a política não o alcança.

Nenhuma consulta filtra ou ordena por `expiresAt` em `apps/`, `packages/` ou `scripts/`. As chamadas `where`/`orderBy`
com o campo na linha seguinte também foram lidas (`audit-event.repository.ts:233`, `entity.repository.ts:75`): usam
`involvedUserIds` e `deletedAt`. Desligar os índices simples do campo não quebra consulta do core.

### 4. O que decide o formato

#### 4.1 Medido

A CLI fixada (`firebase-tools` 15.30.1) rodou inteira, com os binários reais, contra um servidor HTTP falso em
`127.0.0.1`. `HOME` temporário, token fictício e bloqueio de qualquer conexão para fora da máquina. O servidor imita a
semântica dos protos da API Admin; as recusas são simuladas, não vieram do Google.

| Cenário | Saída | Efeito no projeto falso |
|---------|-------|-------------------------|
| Arquivo com `ttl: true`, com faturamento, base nova | 0 | 12 índices, 4 políticas, regras ativas |
| Republicar o mesmo arquivo, com e sem `--force` | 0 | nenhum `PATCH`, nenhuma remoção, nenhuma pergunta |
| Arquivo com `ttl: true`, recusa simulada, `--only firestore:rules,firestore:indexes` | 1 | 12 índices criados, conjunto de regras enviado mas **não ativado**, nenhuma política; repetir dá o mesmo resultado |
| Regras num comando, índices em outro, recusa simulada no segundo | 0 e 1 | regras ativas; os 12 índices criados; erro no fim |
| Cópia sem a chave `ttl`, sem faturamento | 0 | 12 índices, 4 isenções de índice simples, nenhuma política |
| Republicar a cópia com `--force` | 0 | nenhuma mudança |
| Projeto vira pago e passa a usar o arquivo com `ttl: true` | 0 | 4 `PATCH`, 4 políticas; republicar não muda nada |
| Projeto com políticas ativas publica a cópia sem `ttl`, com `--force` | 0 | políticas preservadas; a CLI avisa que "The TTL policy won't be deleted" |
| Projeto com políticas ativas volta ao plano gratuito e publica o arquivo com `ttl: true` | 0 | nenhum `PATCH`, porque a CLI considera que já existe |
| TTL ligada à mão, primeira publicação do arquivo com `ttl: true`, com `--force` | 0 | política mantida; o `PATCH` só desliga os índices simples |
| Arquivo atual (`fieldOverrides: []`) com `--force` sobre TTL ligada à mão | 0 | **remove as 4 políticas**; é o defeito de hoje |
| `ttl: false` sobre políticas ativas | 0 | remove as 4 políticas |
| `--dry-run` com recusa simulada | 0 | não detecta nada: a fase de publicação não roda |
| `firestore:indexes --pretty` | 0 | uma linha por política: `[auditEvent.expiresAt] -- (no indexes) TTL(ACTIVE)` |

O cache do turbo também foi medido. `turbo run test --filter=api --dry=json` dá o mesmo hash com o
`firestore.indexes.json` alterado: o arquivo fica fora do pacote e não é entrada da task. Remover uma política e rodar
`pnpm test` devolveria o resultado antigo, verde. Um `apps/api/turbo.json` com os arquivos em `inputs` muda o hash.

O teste e o script da Etapa 2 foram prototipados, executados e desfeitos: 11 casos verdes; removida a política de
`notification`, a suíte falha; trocado o prazo na ROPA de 90 para 60 dias, falha só o caso dos prazos.

#### 4.2 Lido

- `lib/deploy/index.js:193-197`: as fases são `prepare`, `deploy` e `release`, em sequência, e uma exceção interrompe tudo.
- `lib/deploy/firestore/deploy.js:49-51` envia o conjunto de regras e depois os índices; `release.js:5-18` é quem ativa.
- `lib/firestore/api.js:106-115` cria os compostos antes; `:143-153` aplica as políticas uma a uma.
- `api.js:73-84`: para oferecer remoção, a CLI compara só coleção e campo. A entrada basta para proteger a política.
- `api.js:429-461` (`fieldMatchesSpec`): "já existe" exige mesma coleção, mesmo campo, a mesma presença de `ttlConfig` (se
  `ttl` está no arquivo) e os mesmos modos de índice simples, na mesma quantidade. O estado da política não é comparado.
- `api.js:316-349` (`patchField`): com `ttl` declarado, o `PATCH` sai sem máscara e leva índice e TTL; sem a chave, sai com
  `updateMask=indexConfig` e não toca na TTL.
- `field.proto` e `firestore_admin.proto` do `@google-cloud/firestore` instalado: a atualização devolve uma operação
  longa, e a política passa por `CREATING`, `ACTIVE` ou `NEEDS_REPAIR`. A CLI não acompanha essa operação, então a mensagem
  de sucesso não prova que a política ficou ativa. Por isso o roteiro manda conferir.
- `docs/PRE-PRODUCTION.md:130` e `:320`: o repositório já registra que o plano gratuito recusa o `gcloud ... --enable-ttl`.

#### 4.3 Não verificado

- **Se o plano gratuito recusa o `PATCH` com `ttlConfig`.** Só dá para medir publicando num projeto real, e a política do
  ciclo (§1) proíbe. A recusa também pode chegar dentro da operação longa, e aí o comando termina com sucesso.
- **Se o plano gratuito aceita a isenção de índice simples** que a cópia sem `ttl` publica. Se recusar, a saída é a cópia
  levar `fieldOverrides: []` quando o projeto nunca teve política.
- **O que o Google faz com políticas ativas** quando o projeto perde o faturamento.
- **As páginas oficiais atuais.** As ferramentas de web e de busca na documentação foram negadas nesta sessão. Tudo o que
  o plano atribui à documentação pública (prazo de 24 horas, cobrança da remoção, `ttl?: boolean`) vem da spec, lida em
  2026-12-23, ou do texto que já está no repositório.
- Se o `firebase-tools@latest` dos roteiros se comporta como a 15.30.1.

### 5. Alternativas

| Formato | (a) pago: um comando | (b) gratuito sem erro | (c) republicar não remove | (d) sem arquivos divergentes |
|---------|:---:|:---:|:---:|:---:|
| 1. Só `ttl: true` no arquivo principal, regras em comando separado | sim | não: índices saem, mas o comando termina com erro 1 | sim | sim |
| 2. Retenção em comando e arquivo próprios (texto da spec) | não | sim | não: um arquivo só de retenção oferece remover os índices compostos | não |
| 3. Dois arquivos versionados, com teste de igualdade | sim | sim | sim | sim, mas todo índice novo é escrito duas vezes |
| **4. `ttl: true` no principal e cópia gerada sem `ttl`** | sim | sim | sim | sim: só existe um arquivo mantido à mão |

Escolha: 4. A spec diz que, havendo recusa, a retenção vai para um comando próprio. Aqui quem ganha comando próprio é o
projeto sem faturamento. O motivo é o segundo item do corte ("o comando que já publica os índices publica também a
retenção"), que a separação literal descumpriria. O objetivo declarado pela spec, nunca bloquear regras e índices,
continua atendido e não depende da resposta do plano gratuito. Se a medição mostrar que ele aceita, o comando extra vira
sobra inofensiva e pode sair depois.

### 6. Casos de fork

- **Sai do gratuito para o pago:** passa a usar o comando normal. As entradas já existem sem TTL, a CLI vê a diferença e
  liga as quatro. É a primeira ativação, com exclusão em massa do que venceu.
- **Volta para o gratuito:** qualquer um dos dois comandos termina sem erro no servidor falso, e nenhum remove política.
- **Já ligou a TTL à mão:** a publicação só desliga os índices simples do campo. Nada a desfazer.
- **Tem política ou isenção própria no projeto e fora do arquivo:** a CLI continua perguntando, e `--force` remove. O fork
  copia a entrada de `npx -y firebase-tools@latest firestore:indexes` para o arquivo antes de publicar.
- **Já está em produção e puxa esta versão:** a próxima publicação de índices, feita por qualquer motivo, liga a TTL. O
  aviso precisa estar no `CHANGELOG.md`.

### 7. Segurança e privacidade

O risco de segurança é a ordem de publicação: com regras e índices juntos, qualquer erro na fase de índices deixa as
regras novas enviadas e inativas, e um projeto novo nasce aberto. Separar os comandos, com as regras primeiro, resolve
para qualquer falha. Não há mudança em guard, ownership ou `error.code`.

### 8. Riscos

| Risco | Tratamento |
|-------|------------|
| Primeira ativação apaga tudo o que venceu, sem volta e com cobrança | aviso antes do comando no `PRE-PRODUCTION.md` §1.13 e linha no `CHANGELOG.md` |
| Fork sem faturamento usa o comando normal | regras já estão ativas; os índices são criados e o erro aparece no fim. O roteiro aponta o comando do plano gratuito |
| Política presa em `NEEDS_REPAIR` | republicar não tenta de novo; o roteiro manda conferir o estado, não só a existência |
| Consulta futura por `expiresAt` funciona no emulador e falha no projeto real | um caso do teste recusa `where`/`orderBy` nesse campo |
| Coleção nova que vence com campo de outro nome (`purgeAt`) ou que grava fora de repositório | o teste não vê. Limite aceito: a regra 5 do `CLAUDE.md` obriga repositório e mapper, e o `FORKING.md` passa a citar o campo |
| O fork muda um prazo e esquece a ROPA | o teste reprova, de propósito |
| A mudança no cabeçalho de `firestore.rules` faz o arquivo divergir do publicado | só comentário; a próxima publicação alinha |
| `firebase-rules-deploy-ci` vai automatizar a publicação | em fork sem faturamento, o job precisa do comando do plano gratuito. Registrar naquela spec é decisão de quem mantém o backlog |

### 9. Critérios de aceite

- [ ] **As quatro coleções têm política declarada**
  `firestore.indexes.json` tem uma entrada por coleção (`auditEvent`, `notification`, `organizationInvitation`,
  `paymentEvent`) com `fieldPath: "expiresAt"`, `ttl: true` e `indexes: []`. Os 12 índices compostos continuam iguais, e
  nenhuma outra coleção ganhou TTL.

- [ ] **O comando normal publica índices e retenção**
  Contra o servidor falso com faturamento, `deploy --only firestore:indexes` termina com 0, cria os índices e envia quatro
  `PATCH` com `ttlConfig`. A prova no projeto real fica como não verificada até a pessoa publicar.

- [ ] **Sem faturamento, regras e índices saem sem erro**
  Contra o servidor falso que recusa `ttlConfig`, `deploy --only firestore:rules` e depois
  `pnpm firestore:indexes:free-plan --project <id>` terminam com 0. As regras ficam ativas, os 12 índices existem e nenhum
  `PATCH` leva `ttlConfig`. Sem `--project`, o comando falha antes de publicar.

- [ ] **Republicar não remove nada**
  Repetir cada um dos dois comandos, com e sem `--force`, não gera `PATCH` nem `DELETE` e não faz pergunta. Vale também
  para a cópia do plano gratuito publicada sobre um projeto que já tem as políticas.

- [ ] **Remover uma política derruba o teste**
  Apagar qualquer uma das quatro entradas faz `firestoreRetention.test.ts` falhar citando a coleção. O mesmo acontece pelo
  `pnpm turbo run test --filter=api` logo depois de uma execução verde, sem resultado vindo do cache.

- [ ] **Coleção nova com vencimento é descoberta sozinha**
  Um repositório novo com `expiresAt` nele ou no mapper, sem política e sem exceção, reprova o teste sem que ninguém edite
  uma lista. Exceção que deixou de fazer sentido também reprova.

- [ ] **A ROPA lista os prazos que o código aplica**
  A tabela nova traz as quatro coleções com 365, 90, 7 e 30 dias e aponta a constante de cada uma. Trocar um número só na
  tabela ou só no código reprova o teste. Os registros 3, 7, 10 e 11 deixam de tratar a política como opcional.

- [ ] **O roteiro tem um passo de retenção**
  `docs/PRE-PRODUCTION.md` não contém mais `fields ttls update`. A §1.13 traz, nesta ordem, o aviso da primeira ativação, o
  comando para cada caso e a conferência do estado. As seções que tinham comando próprio apontam para ela.

- [ ] **A restauração manda republicar**
  `docs/BACKUP.md` cita as quatro políticas pelo passo único, e não por nome de coleção, nos dois trechos.

- [ ] **Nenhum roteiro junta regras e índices**
  `git grep "firestore:rules,firestore:indexes" -- docs firestore.rules ':!docs/features'` não acha nada. As regras vêm
  primeiro em `PRE-PRODUCTION`, `SETUP`, `FORKING`, `SECURITY`, `delivery/02-infra-hardening` e no cabeçalho das regras.

### 10. Testes e o que o `/test` percorre

Teste novo: `apps/api/__tests__/firestoreRetention.test.ts`, nível unitário, sem emulador, sem mock. O
`firestoreIndexes.test.ts` continua cuidando dos índices compostos e não muda. O emulador não aplica TTL, então uma suíte
contra ele não provaria nada a mais.

Sem superfície de UI: o `/test` não sobe app nem usa browser. Ele roda a suíte da `api`, as mutações dos critérios, a
prova do cache do turbo e repete os cenários de §4.1 com a CLI contra um servidor falso. As variáveis que apontam a CLI
para o servidor local são `FIRESTORE_URL`, `FIREBASE_RULES_URL`, `FIREBASE_SERVICE_USAGE_URL`,
`FIREBASE_RESOURCEMANAGER_URL`, `FIREBASE_API_URL`, `FIREBASE_AUTHPROXY_URL` e `FIREBASE_TOKEN_URL`, com `HOME` temporário,
`FIREBASE_TOKEN` fictício, id de projeto inventado e bloqueio de conexão externa. ⛔ Nenhuma etapa publica em projeto real.

---

## Etapa 2: blueprint

### 1. `firestore.indexes.json`

```json
  "fieldOverrides": [
    {
      "collectionGroup": "auditEvent",
      "fieldPath": "expiresAt",
      "ttl": true,
      "indexes": []
    },
    {
      "collectionGroup": "notification",
      "fieldPath": "expiresAt",
      "ttl": true,
      "indexes": []
    },
    {
      "collectionGroup": "organizationInvitation",
      "fieldPath": "expiresAt",
      "ttl": true,
      "indexes": []
    },
    {
      "collectionGroup": "paymentEvent",
      "fieldPath": "expiresAt",
      "ttl": true,
      "indexes": []
    }
  ]
```

`indexes` é obrigatório (`api.js:287`). Vazio desliga os índices simples: nenhuma consulta usa o campo, e cada escrita
deixa de atualizar índice dele. O efeito colateral é que, depois da primeira publicação, não dá mais para filtrar
por `expiresAt` no console; a contagem do que será apagado tem de vir antes.

### 2. `scripts/firestore-free-plan.mjs` e `package.json`

```js
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const outputDir = path.resolve(
    process.argv[2] ?? path.join(repoRoot, ".firebase", "free-plan")
);
const INDEXES_FILE = "firestore.indexes.json";

const spec = JSON.parse(
    readFileSync(path.join(repoRoot, INDEXES_FILE), "utf8")
);

// Without the key, the CLI leaves a policy already on the project alone; `ttl: false`
// would turn it off.
const withoutTtl = JSON.stringify(
    spec,
    (key, value) => (key === "ttl" ? undefined : value),
    2
);

mkdirSync(outputDir, { recursive: true });
writeFileSync(path.join(outputDir, INDEXES_FILE), withoutTtl);
writeFileSync(
    path.join(outputDir, "firebase.json"),
    JSON.stringify({ firestore: { indexes: INDEXES_FILE } })
);
```

```json
"firestore:indexes:free-plan": "node scripts/firestore-free-plan.mjs && firebase deploy --config .firebase/free-plan/firebase.json --only firestore:indexes",
```

- `.firebase/` já está no `.gitignore:326`. A cópia é refeita a cada uso e nunca é versionada.
- O `pnpm` repassa `--project <id>` ao `firebase`. O `.firebaserc` da raiz não vale para o `--config` em outra pasta, então
  o id é obrigatório, o que evita publicar por engano no projeto de referência.
- O comando usa a CLI fixada no `package.json`, a versão em que o comportamento da chave ausente foi medido.

### 3. `apps/api/__tests__/firestoreRetention.test.ts`

Partes que decidem o comportamento (o protótipo passou no Biome e no `tsc`):

```ts
const TABLE = /super\(\s*db,\s*"(\w+)"/;
const MAPPER_IMPORT = /from "(\.\.\/mappers\/[^"]+)"/g;
const EXPIRY_FIELD = /\bexpir\w*At\b/;
const EXPIRY_QUERY = /(?:where|orderBy)\(\s*"expir\w*At"/;
const ROPA_ROW =
    /^\| `(\w+)` \| `expiresAt` \| (\d+) dias \| `(\w+)` em `([^`]+)` \|$/gm;

const WITHOUT_TTL: Record<string, string> = {
    emailVerificationCode:
        "the same document holds the send limits, which must outlive the code",
    user: "only `checkoutPayment`, inside the profile, expires; the profile does not",
    userSecondFactor:
        "`expiresAt` is only in the answer; the document stores `pendingCreatedAt`",
};

type RepositorySource = { file: string; code: string; mappers: string[] };

function expiringCollections(sources: RepositorySource[]): string[] {
    return sources
        .filter(({ code, mappers }) =>
            [code, ...mappers].some((text) => EXPIRY_FIELD.test(text))
        )
        .map(({ file, code }) => code.match(TABLE)?.[1] ?? file)
        .sort();
}

function retentionGaps(
    sources: RepositorySource[],
    overrides: FieldOverride[]
) {
    const expiring = expiringCollections(sources);
    const declared = overrides
        .filter((override) => override.ttl)
        .map((override) => override.collectionGroup);
    const excused = Object.keys(WITHOUT_TTL);
    return {
        missing: expiring.filter(
            (name) => !(declared.includes(name) || excused.includes(name))
        ),
        unexpected: declared.filter(
            (name) => !expiring.includes(name) || excused.includes(name)
        ),
        staleExceptions: excused.filter((name) => !expiring.includes(name)),
    };
}
```

As fontes vêm de `readdirSync` em `apps/api/(shared)/repositories`, todo `*.repository.ts` menos o `base`, cada um com os
mappers que importa. O mapper entra porque a regra do repositório obriga a normalizar `Timestamp` nele: um repositório que
grava `...record` ainda é pego. A varredura erra para o lado do aviso, e cada falso positivo vira exceção com motivo.

| Caso | Prova |
|------|-------|
| todo repositório tem nome de coleção legível | a varredura não pula arquivo em silêncio |
| `retentionGaps` do repositório real é vazio | nenhuma coleção sem política, nenhuma política sobrando, nenhuma exceção velha |
| `it.each` das políticas: sem ela, `missing` é aquela coleção | a prova de falha roda em toda execução |
| fonte fictícia `coupon` com `expiresAt` só no mapper | a coleção nova é descoberta |
| cada entrada é exatamente `{collectionGroup, fieldPath, ttl: true, indexes: []}` | a forma que a CLI reconhece como publicada |
| nenhum repositório consulta `expir*At` | o índice simples desligado não quebra consulta |
| linhas da ROPA iguais às políticas, e `const X = N;` presente no arquivo citado | prazos da ROPA iguais aos do código |
| script do plano gratuito, gravando em pasta temporária | a cópia só perde a chave `ttl` |

Ler a constante como texto evita importar `notifications.ts` e `organization-invitation.ts`, que puxam banco, e-mail e env.

### 4. `apps/api/turbo.json` (novo)

```json
{
  "extends": ["//"],
  "tasks": {
    "test": {
      "inputs": [
        "$TURBO_DEFAULT$",
        "$TURBO_ROOT$/firestore.indexes.json",
        "$TURBO_ROOT$/docs/ROPA.md",
        "$TURBO_ROOT$/scripts/firestore-free-plan.mjs"
      ]
    }
  }
}
```

`dependsOn` e `env` da raiz foram mantidos no `--dry=json`. O CI não restaura cache do turbo e já pegaria a falha; o
arquivo fecha o buraco no terminal e no build da Vercel.

### 5. `payment-event.repository.ts:16-19`

O comentário deixa de chamar a política de opcional:

```diff
- * was handled. `expiresAt` is there for an optional Firestore TTL policy.
+ * was handled. `expiresAt` is what the Firestore TTL policy reads.
```

### 6. Documentação

**`docs/PRE-PRODUCTION.md`**

- §1 (`:40-44`): separar os comandos e explicar o plano gratuito.

  ````markdown
  ```bash
  npx -y firebase-tools@latest login
  npx -y firebase-tools@latest deploy --only firestore:rules --dry-run   # valida a sintaxe
  npx -y firebase-tools@latest deploy --only firestore:rules
  npx -y firebase-tools@latest deploy --only firestore:indexes           # projeto com faturamento; leia a §1.13 antes
  ```

  Publique as regras primeiro, sozinhas. No mesmo comando, um erro nos índices impede a ativação das regras novas. Em
  projeto **sem faturamento**, troque a última linha por `pnpm firestore:indexes:free-plan --project <project-id>`, aqui e
  em todo passo deste arquivo que publica índices.
  ````

- §1.3 (`:119-140`): fica a decisão sobre os eventos sensíveis e o prazo dos informativos. Saem o checkbox da TTL, o bloco
  `gcloud`, o parágrafo do plano Spark e a conferência. Entra: "A política que apaga os vencidos está declarada no
  repositório e sobe com os índices (§1.13)." Mantém o parágrafo que diz que a política ignora documento sem `expiresAt`.
- §1.9 (`:288` e `:312-328`): sai o checkbox e o bloco `gcloud`. Entra: "Cada notificação nasce com `expiresAt` em 90 dias,
  e a política da §1.13 apaga a vencida. Sem ela, a notificação fica até a exclusão da conta."
- Item 12 (`:658` e passo 6, `:773-782`): sai o comando. O passo vira "**TTL.** `paymentEvent` é apagado pela política da
  §1.13." O parágrafo que proíbe TTL em `paidInvoice` e `subscriptionActivation` fica, e o checkbox passa a ser "Nenhuma TTL
  em outra coleção de cobrança além de `paymentEvent`". A numeração dos passos não muda.
- Item 16 (`:927-937`): sai o checkbox com o bloco `gcloud`. Fica o parágrafo do convite vencido, com link para a §1.13.
- §1.13 nova, depois da §1.12:

  ````markdown
  #### 1.13 Retenção: publicar e conferir as políticas de TTL

  - [ ] políticas de TTL publicadas e ativas no projeto de referência
  - [ ] políticas de TTL publicadas e ativas **no projeto do seu fork** (exige faturamento ativo)

  Quatro coleções gravam `expiresAt`, e o Firestore apaga o documento vencido: `auditEvent` (só eventos informativos, 365
  dias), `notification` (90), `organizationInvitation` (7) e `paymentEvent` (30). As políticas estão em
  [`firestore.indexes.json`](../firestore.indexes.json), em `fieldOverrides`, e sobem com os índices.

  ⛔ **A primeira ativação apaga em massa tudo o que já venceu.** Não dá para desfazer, e cada remoção é cobrada como
  exclusão. Vale também para a base que já tem dados e vai publicar índices por outro motivo. Antes da primeira
  publicação, confira no console do Firestore quantos documentos de cada coleção têm `expiresAt` no passado, e faça um
  backup se algum deles ainda interessa ([`BACKUP.md`](BACKUP.md)). Depois de publicar, o console não filtra mais por esse
  campo, porque os índices simples dele são desligados.

  ```bash
  npx -y firebase-tools@latest deploy --only firestore:indexes
  ```

  **Confira o estado, não só o fim do comando.** A CLI não espera a ativação terminar:

  ```bash
  npx -y firebase-tools@latest firestore:indexes --pretty
  ```

  A saída precisa ter uma linha `[<coleção>.expiresAt] -- (no indexes) TTL(ACTIVE)` para cada uma das quatro. `CREATING`
  quer dizer que o Firestore ainda percorre os documentos existentes: espere e repita. Em `NEEDS_REPAIR`, publicar de novo
  não adianta, porque a CLI só confere se a política existe; trate pelo console do Firestore. A remoção costuma acontecer
  em até 24 horas depois do vencimento, então não dá para observá-la num teste curto.

  **Projeto sem faturamento.** A TTL exige faturamento ativo. Publique os índices com
  `pnpm firestore:indexes:free-plan --project <project-id>`, que usa o mesmo arquivo sem as políticas. Os vencidos ficam
  guardados até a exclusão da conta ou a remoção manual, e o prazo da [`ROPA.md`](ROPA.md) não é cumprido até o projeto
  passar para o Blaze e rodar o comando normal. O `--dry-run` não acusa a falta de faturamento.

  **Quem já ligou a TTL à mão** não precisa desfazer nada. Política ou isenção de índice que exista no projeto e não esteja
  no arquivo é removida por `--force`: copie a entrada para `fieldOverrides` antes.
  ````

**`docs/BACKUP.md`**

- `:46-48`: "**Políticas de TTL.** Não vão no backup. Elas estão declaradas em `firestore.indexes.json`; se o banco
  restaurado virar o banco em uso, publique e confira de novo pelo passo de
  [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §1.13."
- `:135-136`: "Nesse caminho, publique de novo os índices e as políticas de TTL, com o mesmo comando, e confira os dois
  como em [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §1.13. A ativação apaga o que venceu desde a data do backup."

**`docs/ROPA.md`**

- Seção nova antes de "Medidas que valem para todos os registros". O teste lê o formato das linhas:

  ```markdown
  ## Prazos de retenção declarados

  O Firestore apaga o documento depois da data em `expiresAt`, em geral em até 24 horas. As políticas estão em
  `firestore.indexes.json` e valem no projeto depois de publicadas e conferidas ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md)
  §1.13), o que exige faturamento ativo. Mudou um prazo? Altere a constante e esta tabela juntas; um teste compara as duas.

  | Coleção | Campo | Prazo | Onde está no código |
  |---------|-------|-------|---------------------|
  | `auditEvent` | `expiresAt` | 365 dias | `AUDIT_INFO_RETENTION_DAYS` em `apps/api/(shared)/lib/audit-level.ts` |
  | `notification` | `expiresAt` | 90 dias | `NOTIFICATION_RETENTION_DAYS` em `apps/api/(shared)/lib/notifications.ts` |
  | `organizationInvitation` | `expiresAt` | 7 dias | `ORGANIZATION_INVITATION_TTL_DAYS` em `apps/api/(shared)/lib/organization-invitation.ts` |
  | `paymentEvent` | `expiresAt` | 30 dias | `RETENTION_DAYS` em `apps/api/(shared)/repositories/payment-event.repository.ts` |

  Em `auditEvent`, só os eventos informativos têm a data; os sensíveis não vencem. `emailVerificationCode` também grava
  `expiresAt`, mas não tem política: o documento guarda os limites de envio.
  ```

- `:81`: "`paymentEvent`: 30 dias." no lugar de "TTL opcional ... passo 5".
- `:137`: tirar "quando ligada".
- `:138`: "Eventos informativos: 365 dias a partir do registro." O resto do campo fica.
- `:178`: "90 dias a partir da criação, lida ou não. A exclusão da conta apaga antes, num passo próprio (`notifications`)."
  O trecho do backup e o `[FORK]` ficam.
- `:193`: "Um convite vencido ou aceito sai 7 dias depois do último envio, ou antes, se for revogado ou apagado com a
  organização."
  O reenvio regrava o documento com `expiresAt` novo (`organization-invitation.repository.ts:151-165`).
- As quatro linhas citam "ver Prazos de retenção declarados" em vez de repetir a condição do faturamento.

**Demais arquivos**

| Arquivo | Mudança |
|---------|---------|
| `docs/SETUP.md:442` e `:453` | dois comandos, regras primeiro; linha para o plano gratuito com `pnpm firestore:indexes:free-plan --project <id>` |
| `docs/SETUP.md:445` | corrigir a frase que diz que as consultas de hoje funcionam sem os índices compostos: as listagens paginadas respondem 503 `PAGINATION_INDEX_MISSING` sem eles (`PRE-PRODUCTION.md` §1.1). Dizer que o arquivo também declara a retenção |
| `docs/FORKING.md:356-358` | dois comandos com `--project`, regras primeiro; o do plano gratuito logo abaixo; link para a §1.13 |
| `docs/FORKING.md:705-706` | item novo: coleção que vence grava `expiresAt` no repositório e ganha entrada em `fieldOverrides`; o teste cobra política ou exceção. Prazo novo entra na tabela da ROPA |
| `docs/FORKING.md:855` | "Índices e retenção das coleções novas do produto" |
| `docs/SECURITY.md:82-84` | dois comandos, regras primeiro, com uma frase sobre o motivo |
| `docs/delivery/02-infra-hardening.md:102` | `--only firestore:rules,storage` e depois `--only firestore:indexes`; na verificação, conferir `TTL(ACTIVE)` pela §1.13 |
| `docs/PAYMENTS.md:138` | "(30 dias depois, lido pela política de TTL)" no lugar de "opcional" |
| `firestore.rules:20` | `--only firestore:rules`, com "publique antes dos índices" |
| `scripts/kickoff/documents.mjs:117` | nada: o texto continua correto |
| `CHANGELOG.md` | não é do `/develop`; o fechamento da spec escreve |

Texto para o fechamento usar em `### O que o fork precisa fazer`:

> `declared-data-retention`: `firestore.indexes.json` passou a declarar a TTL de `auditEvent`, `notification`,
> `organizationInvitation` e `paymentEvent`. A próxima publicação de índices liga as políticas e apaga em massa o que já
> venceu, sem volta e com cobrança. Leia `docs/PRE-PRODUCTION.md` §1.13 antes de publicar. Projeto sem faturamento usa
> `pnpm firestore:indexes:free-plan --project <id>`.

### 7. Ordem e commits

1. `feat(api): declare the retention policies next to the indexes`: `firestore.indexes.json`, script, `package.json`,
   teste, `apps/api/turbo.json`, comentário do repositório e a tabela da ROPA, que o teste lê.
2. `docs: publish rules before indexes and retention in one step`: os demais documentos e o cabeçalho das regras.
3. `docs(features): declared-data-retention`.

Env nova: nenhuma. Dependência nova: nenhuma.

---

## Infra pendente para a pessoa

1. Num projeto descartável **sem faturamento**, publicar o arquivo com `ttl: true` e anotar se há recusa, com que mensagem
   e se ela vem no comando ou só no estado da política. No mesmo projeto, rodar
   `pnpm firestore:indexes:free-plan --project <id>` e confirmar que termina sem erro (prova a isenção de índice simples).
2. No projeto real **com faturamento**, ler o aviso da §1.13, publicar e conferir as quatro linhas `TTL(ACTIVE)`. Publicar de
   novo e confirmar que a CLI não pergunta nada.

## Decisões tomadas sem você

| # | Decisão | Regra | Produto? |
|---|---------|-------|----------|
| 1 | O comando próprio é o do plano gratuito, não o da retenção. Diverge do texto da spec para cumprir o corte dela | spec | sim, escopo |
| 2 | Não medir a recusa em projeto real; o formato funciona com as duas respostas | policy (§1) | não |
| 3 | Cópia gerada na hora, em vez de segundo arquivo versionado | least_impact | não |
| 4 | Nome do comando: `firestore:indexes:free-plan` | least_impact | sim, nome visível a quem faz fork |
| 5 | Regras publicadas antes, em comando separado, em todos os roteiros | least_impact | sim, muda o passo a passo do fork |
| 6 | `indexes: []` no campo: nenhuma consulta o usa. Custo: o console deixa de filtrar por `expiresAt` | spec | não |
| 7 | Teste em arquivo próprio, e não no `firestoreIndexes.test.ts` que a spec sugere: ele varre repositórios e ROPA, outro assunto, e evita conflito com specs que mexem em índice | least_impact | não |
| 8 | `userSecondFactor` entra nas exceções do teste. A spec diz que ele não grava vencimento, e é esse o motivo escrito na exceção; a varredura por texto não distingue resposta de documento | least_impact | não |
| 9 | `apps/api/turbo.json`, sem o qual o cache esconde a remoção de uma política | spec (sinal de pronto) | não |
| 10 | Prazos da ROPA conferidos por teste. Fork que mudar um prazo é obrigado a atualizar a tabela | spec | não |
| 11 | Corrigir a frase falsa do `SETUP.md:445` ao passar por ela | policy (§4) | não |

## Perguntas em aberto

Nenhuma impede o `/develop`.

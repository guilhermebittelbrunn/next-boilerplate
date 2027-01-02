# Antes de entrar em produção

Passos que **não são código** e que nenhum teste, lint ou CI consegue cobrar. Cada um exige console de
provedor, DNS ou painel do GitHub — e todos já estão implementados do lado do repositório, esperando
configuração.

> **Por que este arquivo existe.** O repo sobe, os testes passam e a UI funciona com quase todos estes
> itens pendentes. É exatamente isso que os torna perigosos: a ausência não aparece em lugar nenhum até
> alguém ser prejudicado por ela em produção. Um fork que herda este boilerplate herda esta lista.

Marque o que fizer. O que estiver desmarcado aqui é o que falta para o deploy ser honesto.

---

## ⛔ Bloqueadores

Sem estes, ou o produto está **inseguro**, ou uma funcionalidade central **não existe** para o usuário.

### 1. Publicar as rules e os índices do Firestore

- [x] `firestore.rules` publicado no projeto de referência (`next-boilerplate-576d0`)
- [ ] `firestore.rules` publicado **no projeto do seu fork**

**Estado hoje: a base do projeto de referência está fechada.** O `deny-all` de
[`firestore.rules`](../firestore.rules) **está publicado e em vigor** — medido em **2026-09-11** (o `curl`
de [`SECURITY.md`](SECURITY.md#verificar-que-o-furo-está-fechado) devolveu **403**) e reconferido em
**2026-09-14** lendo as rules publicadas direto do projeto, que batem com o arquivo versionado. Reconferido pela terceira vez em **2026-09-23**, pelo `curl` desta seção: **403** em `entity`, `user` e `auditEvent`.

> ⚠️ **Versões anteriores deste documento afirmavam o contrário** ("nunca foi publicado", "a base está
> aberta") e tratavam isso como a pendência #1 de segurança. **Era falso.** Se você leu aquela versão, não
> republique nada por engano: a ordem errada de publicação/rollback é justamente o que **reexpõe** a base
> (ver o aviso no fim desta seção).

**Isto não isenta um fork.** Um fork roda em **outro projeto Firebase**, onde nada foi publicado ainda — lá
a base nasce aberta e o passo abaixo é obrigatório. O runbook continua aqui por isso: ele é o procedimento
para **ambiente novo**, não dívida em aberto do projeto de referência.

⛔ **O comando de índices também liga a retenção.** Em base que já tem dados, a primeira publicação apaga em massa, sem
volta, o que já venceu. Vale para todo passo deste arquivo que publica índices: leia a §1.15 antes.

A `apps/api` acessa o Firestore pelo Admin SDK e **ignora** as rules, então publicar não quebra a API.

Com uma identidade do Google Cloud configurada no repositório, o CI publica regras e índices a cada merge na `main`
([`FORKING.md`](FORKING.md#publicar-regras-e-índices-pelo-ci)). Sem ela, publique à mão:

```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest deploy --only firestore:rules --dry-run   # valida a sintaxe
npx -y firebase-tools@latest deploy --only firestore:rules
npx -y firebase-tools@latest deploy --only firestore:indexes           # projeto com faturamento; leia a §1.15 antes
npx -y firebase-tools@latest deploy --only storage                     # só com Storage ativado
```

Publique as regras primeiro, sozinhas. No mesmo comando, um erro nos índices impede a ativação das regras novas. Em
projeto **sem faturamento**, troque a última linha por `pnpm firestore:indexes:free-plan --project <project-id>`, aqui e
em todo passo deste arquivo que publica índices.

Conferir depois de publicar — uma leitura direta com a chave pública deve devolver **403
`PERMISSION_DENIED`**; se devolver **200 com os dados**, as rules não pegaram. O roteiro está em
[`SECURITY.md`](SECURITY.md#publicar-rules-e-índices). Não salve o corpo da resposta: ele traz dados reais.

⛔ **Ordem e rollback.** Publique as rules **depois** de a API estar rodando no Admin SDK — o inverso deixa
a API sem acesso. E o rollback correto é **reverter o código da API primeiro**: republicar rules
permissivas sem reverter reexpõe a base inteira, o que não é rollback, é o incidente de novo.

> 📌 **Testado no emulador não é publicado.** `firestore.rules` e `storage.rules` têm teste contra os
> emuladores (`pnpm --filter api test:emulator`, dentro do `pnpm test` e do job `verify`): cliente anônimo e
> autenticado são recusados em leitura, listagem, escrita e remoção, e trocar a negação por
> `allow read, write: if true` quebra a suíte. Isso prova o arquivo, não o projeto: enquanto o `deploy`
> acima não rodar, o projeto real segue com as rules que tiver. `storage.rules` também continua sem
> publicação (§ abaixo).

#### 1.1 Índice composto da listagem paginada de `entity`

- [ ] índice de `entity` publicado no projeto de referência
- [ ] índice de `entity` publicado **no projeto do seu fork**

`GET /entities` consulta `organizationId` + `deletedAt` com ordenação por `createdAt`, e o Firestore recusa
essa combinação enquanto o índice composto não existir. Num fork que já está em produção, publique este índice
e os dois de §1.5 **antes** de subir a API que escopa `entity` por organização (§1.10). A declaração está em
[`firestore.indexes.json`](../firestore.indexes.json); publicar é o mesmo comando de sempre:

```bash
npx -y firebase-tools@latest deploy --only firestore:indexes   # leia a §1.15 antes
```

**Enquanto não rodar, a listagem responde `503 PAGINATION_INDEX_MISSING`** e a tela mostra o estado de
erro traduzido. O painel continua navegável e a app sobe — a degradação é intencional, para o fork não
descobrir isso como um 500. Em coleção grande a construção do índice leva alguns minutos, e até terminar a
consulta continua recusada.

⚠️ **O emulador não cobra índice composto**: ele serve a consulta de qualquer jeito. Rodar contra
`pnpm emulators` prova ordenação e cursor, mas não prova que a entrada existe. O gate automatizado é
`apps/api/__tests__/firestoreIndexes.test.ts`, que confere cada consulta dos repositórios contra o arquivo
versionado. Ele pega a entrada que falta no arquivo, não o índice não publicado.

#### 1.2 Índice composto do filtro por usuário da trilha de auditoria e da atividade da conta

- [ ] índice de `auditEvent` publicado no projeto de referência
- [ ] índice de `auditEvent` publicado **no projeto do seu fork**

Duas telas consultam `involvedUserIds array-contains` ordenando por `createdAt` decrescente: o filtro por
usuário de `/admin/audit` e o bloco "Atividade da conta", no fim da aba Segurança da conta, que lista os
eventos da própria pessoa (`GET /account/activity`). Essa combinação exige índice composto; a declaração está
em [`firestore.indexes.json`](../firestore.indexes.json) e sobe no mesmo comando do item anterior.

**Sem o índice, só essas duas consultas falham.** Em `/admin/audit` a tela abre, a listagem completa
funciona e o filtro de período também, porque os dois usam índice de campo único; escolher um usuário
responde `503 PAGINATION_INDEX_MISSING`. Na conta, o bloco "Atividade da conta" troca a tabela pelo estado
de erro com "tentar de novo", e o resto da aba Segurança segue funcionando. Nos dois casos a mensagem é "A
listagem está indisponível no momento. Tente de novo em instantes." nos três idiomas. Nenhuma resposta é 500.

Para conferir depois de publicar: `npx -y firebase-tools@latest firestore:indexes` lista a entrada de
`auditEvent`; na tela, escolher um usuário no filtro devolve a lista em vez do alerta. Vale o mesmo aviso
do índice de `entity` — o emulador serve a consulta indexada ou não, então nenhum gate local pega a falta.

#### 1.3 Retenção da coleção `auditEvent`

- [ ] prazo de retenção decidido e expurgo configurado

A trilha só cresce: nenhuma rota edita ou apaga evento, por desenho. Cada documento é pequeno e nada
quebra sem esta configuração, mas o armazenamento é herdado por todo fork.

Os eventos sensíveis não têm campo `expiresAt`, então a TTL policy nativa do Firestore não os alcança: o
expurgo deles é manual ou por job do fork, e o prazo continua sendo decisão sua. Para contar o que já
existe, use a contagem de documentos de `auditEvent` no console do Firestore.

**Eventos informativos têm prazo próprio.** Os eventos de nível `info` (cadastro, e-mail confirmado,
onboarding concluído e os quatro de assinatura) nascem com `expiresAt` 365 dias depois de `createdAt`. O
prazo está na constante `AUDIT_INFO_RETENTION_DAYS`, em `apps/api/(shared)/lib/audit-level.ts`, e o fork
ajusta ali. A política que apaga os vencidos está declarada no repositório e sobe com os índices (§1.15).

A política é por campo e ignora documento sem `expiresAt`. Com ela ativa, só os eventos informativos
vencidos saem; os sensíveis continuam intocados. A remoção roda no servidor do Firestore, fora da API: a
regra "nenhuma rota edita ou apaga evento" continua valendo, mas a trilha deixa de ser só crescente para
os informativos.

⚠️ **Não existe prazo legal para trilha de auditoria de negócio no Brasil.** O Decreto 8.771/2016, art. 13
§2º aponta no sentido oposto: reter a menor quantidade possível de dado pessoal e excluir assim que a
finalidade for atingida. O prazo é decisão de cada fork, com finalidade declarada — "a lei exige 6 meses"
é generalização falsa e vem da confusão com o registro de acesso a aplicações (§11), que é outra coisa.

#### 1.4 Migrações de dados

- [ ] migrações aplicadas no projeto de referência
- [ ] migrações aplicadas **no projeto do seu fork**

Uma entrega que muda a forma de um documento traz um arquivo em `apps/api/migrations`. Um comando roda os que
o projeto ainda não rodou, em ordem de data, e registra cada um na coleção `dataMigration`.

| comando | efeito |
|---------|--------|
| `pnpm --filter api migrate` | lista as pendentes e simula cada uma, sem gravar |
| `pnpm --filter api migrate --apply` | aplica, no emulador |
| `pnpm --filter api migrate --apply --project=<id>` | aplica, num projeto real |
| `pnpm --filter api migrate --rerun=<migração>` | simula uma já registrada; aceita `--apply` |

| migração | o que faz |
|----------|-----------|
| `202609162335-normalize-instants` | em `entity` e `user`, converte instante gravado como texto para `Timestamp` e grava `deletedAt: null` onde falta |
| `202611271636-fill-audit-levels` | grava `level: "sensitive"` nos eventos da trilha sem nível (§1.12) |
| `202612251339-fill-search-terms` | grava os termos de busca das coleções pesquisáveis (§1.13) |

**Alvo.** Com `FIRESTORE_EMULATOR_HOST` preenchido, o comando vai no emulador. Com os dois hosts de emulador
vazios, usa a service account de `apps/api/.env` num projeto real. Só o host do Auth preenchido é recusado.
O cabeçalho da saída diz qual é o projeto. Para gravar num projeto real, escreva em `--project` o id do
projeto que você quer atingir: se o `.env` aponta para outro, o comando recusa sem ler o banco.

**Ordem.** Índices, API, app e só então as migrações. Antes disso, a API antiga continuaria gravando a forma
antiga depois de a migração já estar registrada.

**Banco já em uso ou novo.** Quem já rodou os antigos `backfill-*` vê as três como pendentes. Elas mudam 0
documentos, salvo em `user`, que o roteiro antigo de instantes não cobria, e ficam registradas. Num banco
vazio acontece o mesmo, com 0 lidos; vale rodar uma vez no lançamento. No emulador não é preciso, porque o
estado morre a cada reinício.

**Coleção própria do fork.** A migração de instantes cobre só `entity` e `user`. Um fork que criou um CRUD
antes da versão 1.0.0 do core acrescenta um arquivo de duas linhas, com a data de hoje no nome:

```js
export { patch } from "./202609162335-normalize-instants.mjs";
export const collections = ["client"];
```

**Cota.** Cada migração lê inteiras as coleções dela, na simulação e de novo ao aplicar. A cota gratuita do
Firestore é de 50.000 leituras e 20.000 escritas por dia. A simulação termina com o total de leituras e de
escritas. Se a base passa da cota de leitura, ligue o faturamento antes: cada tentativa recomeça do início.

**Falha no meio.** O comando para, não começa as seguintes e sai com 1, dizendo a coleção e o último documento
da última página concluída. Corrija a causa e repita: o que já foi convertido é lido e não é regravado. Um
documento editado entre a leitura e a escrita derruba a página em vez de ser sobrescrito; repetir resolve.

**Volta de versão.** Se a API voltou para a versão anterior e gravou documentos na forma antiga, rode a
migração de novo com `--rerun` quando subir a versão nova.

#### 1.5 Índices compostos dos resumos da home

- [ ] os três índices publicados no projeto de referência
- [ ] os três índices publicados **no projeto do seu fork**

As duas homes do painel contam registros no servidor em vez de trazer a lista inteira para o navegador.
Cada contagem é uma agregação com filtro de igualdade em mais de um campo, e o Firestore cobra índice
composto por isso — agregação não escapa da regra. São três entradas novas em
[`firestore.indexes.json`](../firestore.indexes.json), publicadas pelo mesmo comando das anteriores:

| coleção | campos | serve |
|---------|--------|-------|
| `entity` | `organizationId` + `deletedAt` + `enabled` | cartão "ativas" da home comum |
| `entity` | `organizationId` + `deletedAt` + `type` | as três barras do gráfico por tipo |
| `user` | `deletedAt` + `type` | cartão de administradores da home admin |

```bash
npx -y firebase-tools@latest deploy --only firestore:indexes   # leia a §1.15 antes
```

**Sem eles, `GET /entities/summary` e `GET /users/summary` respondem `503 SUMMARY_INDEX_MISSING`** e os
widgets mostram o erro traduzido nos três idiomas. A saudação continua na tela, o painel continua
navegável e nenhuma resposta é 500 — a degradação é intencional. Enquanto o índice está sendo construído,
a recusa persiste.

Para conferir depois de publicar: `npx -y firebase-tools@latest firestore:indexes` lista as três entradas;
na tela, os cartões mostram números em vez do alerta. Vale o mesmo aviso dos índices anteriores — **o
emulador serve a consulta com ou sem índice**, então `pnpm emulators` não prova que a entrada existe.
`apps/api/__tests__/firestoreIndexes.test.ts` confere cada consulta contra o arquivo versionado, o que pega a
entrada que falta nele e não o índice não publicado.

#### 1.6 Índice composto da busca de perfil por `reference_id`

- [ ] índice de `user` publicado no projeto de referência
- [ ] índice de `user` publicado **no projeto do seu fork**

`userRepository.findByReferenceId(uid)` casa `reference_id` e `deletedAt` na mesma consulta, e é ela que
todo guard roda para transformar o UID do Firebase Auth no documento de perfil. A entrada está declarada em
[`firestore.indexes.json`](../firestore.indexes.json) e é coberta por
`apps/api/__tests__/firestoreIndexes.test.ts`.

| coleção | campos | serve |
|---------|--------|-------|
| `user` | `reference_id` + `deletedAt` | resolução do perfil a partir do UID, em todo request autenticado |

Este item **faltava nesta lista até 2026-09-17**: o arquivo versionado declarava seis entradas e o checklist
descrevia cinco. Quem seguisse só o documento publicaria cinco e descobriria a sexta pelo comportamento — e,
diferente das outras, esta não tem degradação traduzida, porque ninguém a previu como podendo faltar.

#### 1.7 Índice composto das faixas de recência de acesso

- [ ] índice de `user` publicado no projeto de referência
- [ ] índice de `user` publicado **no projeto do seu fork**

O bloco de atividade da home do admin distribui os perfis em faixas de último acesso. Cada faixa é uma
agregação que combina igualdade em `deletedAt` com um intervalo em `lastAccessAt`, e o Firestore cobra
índice composto por isso. A entrada está declarada em
[`firestore.indexes.json`](../firestore.indexes.json) e é coberta por
`apps/api/__tests__/firestoreIndexes.test.ts`.

| coleção | campos | serve |
|---------|--------|-------|
| `user` | `deletedAt` + `lastAccessAt` | as quatro contagens por faixa de `GET /users/activity-summary` |

```bash
npx -y firebase-tools@latest deploy --only firestore:indexes   # leia a §1.15 antes
```

**Sem ele, `GET /users/activity-summary` responde `503 SUMMARY_INDEX_MISSING`.** O bloco de atividade
mostra a mensagem traduzida nos três idiomas; os três cartões de contagem, a saudação e a navegação
continuam funcionando, porque o agregado de atividade é uma rota separada da de `GET /users/summary`.
Nenhuma resposta é 500. Enquanto o índice está sendo construído, a recusa persiste.

Para conferir depois de publicar: `npx -y firebase-tools@latest firestore:indexes` lista a entrada de
`user` com `lastAccessAt`; na tela, os dois cartões e o gráfico mostram números em vez do alerta. Vale o
mesmo aviso das outras entradas — **o emulador serve a consulta com ou sem índice**, então `pnpm emulators`
não prova que ela existe.

#### 1.8 Quais das sete entradas já estão publicadas

Medido em **2026-09-23** neste workspace, com `npx -y firebase-tools@latest firestore:indexes --project
next-boilerplate-576d0`, contra as **7** entradas que
[`firestore.indexes.json`](../firestore.indexes.json) declarava naquela data. Desde 2026-10-20 o arquivo
declara **9**: as duas de `notification` (§1.9) entraram depois da medição e ninguém conferiu se estão
publicadas. Em 2026-10-22 as três de `entity` trocaram `userId` por `organizationId` (§1.10); as novas também
nunca foram medidas. Em 2026-11-26 entraram as duas de `auditEvent` por `level` (§1.11), e o arquivo passou
a declarar **11**. A tabela não contava a de `creditEntry`, que também está no arquivo, a busca por nome
somou mais uma em `entity` (§1.13), o filtro por situação do feedback outra (§1.14), e há ainda a de `job`: eram **15**. A lista de usuários do admin somou duas em `user` (§1.18), e são **17**. Contam como pendentes até alguém rodar o comando de novo.

| coleção | campos | publicado no projeto de referência |
|---------|--------|-----------------------------------|
| `user` | `reference_id` + `deletedAt` | **sim** |
| `entity` | `organizationId` + `deletedAt` + `createdAt` | não medido (substituiu `userId`, que não estava publicado) |
| `entity` | `organizationId` + `deletedAt` + `enabled` | não medido (substituiu `userId`, que não estava publicado) |
| `entity` | `organizationId` + `deletedAt` + `type` | não medido (substituiu `userId`, que não estava publicado) |
| `entity` | `organizationId` + `deletedAt` + `searchTerms` + `createdAt` | não medido (entrada posterior, §1.13) |
| `creditEntry` | `userId` + `createdAt` | não medido |
| `user` | `deletedAt` + `type` | não |
| `user` | `deletedAt` + `lastAccessAt` | não |
| `user` | `deletedAt` + `createdAt` | não medido (entrada posterior, §1.18) |
| `user` | `deletedAt` + `type` + `createdAt` | não medido (entrada posterior, §1.18) |
| `auditEvent` | `involvedUserIds` + `createdAt` | não |
| `auditEvent` | `level` + `createdAt` | não medido (entrada posterior, §1.11) |
| `auditEvent` | `involvedUserIds` + `level` + `createdAt` | não medido (entrada posterior, §1.11) |
| `notification` | `userId` + `createdAt` | não medido (entrada posterior) |
| `notification` | `userId` + `readAt` | não medido (entrada posterior) |
| `job` | `status` + `createdAt` | não medido (entrada posterior) |
| `feedback` | `status` + `createdAt` | não medido (entrada posterior, §1.14) |

**Uma de sete.** As subseções acima marcam cada índice como pendente uma a uma, o que estava certo em
substância e escondia que a de `reference_id` já tinha subido — provavelmente junto com a publicação das
rules. Publicar as restantes é o mesmo comando único, e ele é idempotente para a que já existe.

⛔ **Não leia esta tabela como estado do seu fork.** Ela descreve o projeto de referência
(`next-boilerplate-576d0`). Um fork roda em outro projeto Firebase, onde **nenhuma** das dezessete existe.

Uma consulta que esta entrega acrescentou **não** entrou nessa fila, de propósito: o expurgo da trilha
ordena por `FieldPath.documentId()` sobre um `array-contains`, e todo índice de campo único termina em
`__name__`. Sondada em leitura contra o projeto real em 2026-09-23, com e sem cursor: nenhuma
`FAILED_PRECONDITION`.

#### 1.9 Índices e retenção da central de notificações

- [ ] índices de `notification` publicados no projeto de referência
- [ ] índices de `notification` publicados **no projeto do seu fork**

O sino dos painéis comum e admin lê duas consultas que pedem índice composto. As duas estão declaradas em
[`firestore.indexes.json`](../firestore.indexes.json) e cobertas por
`apps/api/__tests__/firestoreIndexes.test.ts`.

| coleção | campos | serve |
|---------|--------|-------|
| `notification` | `userId` + `createdAt` (desc) | a lista paginada de `GET /notifications` |
| `notification` | `userId` + `readAt` | a contagem de `GET /notifications/unread-count` e o lote de `POST /notifications/read-all` |

```bash
npx -y firebase-tools@latest deploy --only firestore:indexes   # leia a §1.15 antes
```

**Sem os índices, nada responde 500.** A lista responde `503 PAGINATION_INDEX_MISSING`, e a contagem e o
"marcar todas" respondem `503 NOTIFICATIONS_INDEX_MISSING`. O sino fica sem número (o erro da contagem não
vira alerta, porque a consulta se repete a cada dois minutos), o popover mostra o erro traduzido e o resto
do painel segue navegável. A contagem só usa igualdades, e a documentação do Firestore diz que esse tipo de
consulta pode ser servido por *index merging* sem índice composto. Se isso acontecer no seu projeto, a
contagem funciona antes do deploy, mas o índice continua declarado para manter o custo da agregação preso
às não lidas do dono. Mesmo aviso das outras entradas: o emulador serve as duas consultas com ou sem
índice.

**Retenção.** Cada notificação nasce com `expiresAt` em 90 dias, e a política da §1.15 apaga a vencida. Sem ela, a
notificação fica até a exclusão da conta.

#### 1.10 `entity` escopado por organização: índices antes do deploy

- [ ] os três índices de `entity` por `organizationId` publicados e prontos **antes** do deploy da API
- [ ] (opcional, depois do deploy) os três índices antigos de `entity` por `userId` removidos do projeto

A listagem e os resumos de `entity` filtram por `organizationId` desde 2026-10-22. As três entradas estão em
[`firestore.indexes.json`](../firestore.indexes.json) (§1.1 e §1.5) e cobertas por
`apps/api/__tests__/firestoreIndexes.test.ts`. Uma entrada de `entity` por `userId`, que nenhuma consulta usa,
aparece como aviso no log do teste.

```bash
npx -y firebase-tools@latest deploy --only firestore:indexes   # leia a §1.15 antes
```

**A ordem importa num fork em produção.** Se a API nova subir antes de o índice ficar pronto, a lista responde
`503 PAGINATION_INDEX_MISSING` e a home responde `503 SUMMARY_INDEX_MISSING` até a construção terminar. Nada
responde 500 e nenhum dado se perde, mas o painel fica sem registros nesse intervalo.

**Os registros antigos migram sozinhos.** O primeiro pedido de cada pessoa à API nova cria a organização dela e
carimba com `organizationId` os `entity` que ela criou antes, sem mexer em `updatedAt`. Não há script nem janela
de manutenção. A consulta dessa migração usa só `userId ==`, que o índice automático de campo único atende. Quem
nunca volta ao produto fica com registros sem carimbo: nenhuma consulta escopada os alcança, e a exclusão da conta
dessa pessoa os apaga mesmo assim. Falha na migração aparece no log como `[organization] legacy-claim-failed`, e o
pedido seguinte tenta de novo.

**Os índices antigos.** O arquivo não declara mais os três índices de `entity` por `userId`. Um `firebase deploy`
pergunta antes de apagar índice publicado que não está no arquivo, e a resposta padrão é não. No CI ela não
pergunta: avisa, mantém o índice e termina com sucesso. Mantenha-os até ter
certeza de que não vai reverter o deploy: o código anterior consulta por `userId` e precisa deles. Sem removê-los,
nada quebra; o projeto só paga a gravação de entradas de índice que ninguém lê.

Para conferir: `npx -y firebase-tools@latest firestore:indexes` lista as três entradas de `entity` com
`organizationId`. Na tela, a lista e a home de um usuário existente mostram os registros dele depois do primeiro
acesso. O emulador serve as consultas com ou sem índice, então `pnpm emulators` não prova a publicação.

#### 1.11 Índices do filtro por nível da trilha de auditoria

- [ ] os dois índices de `auditEvent` por `level` publicados no projeto de referência
- [ ] os dois índices de `auditEvent` por `level` publicados **no projeto do seu fork**

A tela `/admin/audit` filtra por nível (sensível ou informativo), sozinho ou junto do usuário, sempre
ordenando por `createdAt` decrescente. As duas combinações pedem índice composto. Estão declaradas em
[`firestore.indexes.json`](../firestore.indexes.json) e cobertas por
`apps/api/__tests__/firestoreIndexes.test.ts`.

| coleção | campos | serve |
|---------|--------|-------|
| `auditEvent` | `level` + `createdAt` (desc) | filtro por nível, com ou sem período |
| `auditEvent` | `involvedUserIds` (contains) + `level` + `createdAt` (desc) | filtro por usuário e nível juntos |

```bash
npx -y firebase-tools@latest deploy --only firestore:indexes   # leia a §1.15 antes
```

**Sem os índices, só o filtro por nível falha.** Escolher "Sensível" ou "Informativo" responde
`503 PAGINATION_INDEX_MISSING`, e a tela mostra "A listagem está indisponível no momento. Tente de novo em
instantes." nos três idiomas, com os filtros ainda visíveis para desfazer a escolha. "Todos os níveis", o
filtro por usuário (§1.2) e o de período seguem funcionando. Nenhuma resposta é 500.

Para conferir depois de publicar: `npx -y firebase-tools@latest firestore:indexes` lista as duas entradas
de `auditEvent` com `level`; na tela, escolher um nível devolve a lista em vez do alerta. O emulador serve a
consulta com ou sem índice, então nenhum gate local pega a falta.

#### 1.12 Nível em trilha que já tem eventos

- [ ] migração `202611271636-fill-audit-levels` aplicada, ou confirmada como desnecessária

Só para quem já tem eventos gravados antes de a trilha ter níveis. Esses documentos não têm o campo
`level`. Na listagem "Todos os níveis" eles aparecem como "Sensível", porque a API lê a ausência assim (todas
as ações daquela época eram sensíveis). O filtro "Sensível", porém, não os encontra: o Firestore não casa
igualdade contra campo ausente.

A migração grava só `level: "sensitive"` nos documentos sem nível e não mexe em `updatedAt` nem em
`expiresAt`. Comandos em §1.4. Sem ela, nada quebra: os eventos antigos só ficam de fora do filtro "Sensível".

Cada recurso criado com `pnpm crud` acrescenta um índice a `firestore.indexes.json`. Publique-o no fork antes
de subir a API; sem ele a listagem responde `503 PAGINATION_INDEX_MISSING`.

#### 1.13 Índice e termos da busca por nome em `entity`

- [ ] índice com `searchTerms` publicado no projeto do seu fork, **antes** do deploy
- [ ] API e app atualizadas, a API primeiro
- [ ] migração `202612251339-fill-search-terms` aplicada

A busca da listagem consulta o campo `searchTerms`, que a API grava ao criar um registro e ao trocar o nome.
Faça nesta ordem:

1. `npx -y firebase-tools@latest deploy --only firestore:indexes`, e espere o índice ficar pronto.
2. Deploy da API, depois do app.
3. Aplique as migrações pendentes (§1.4).

A API vai antes do app porque a API antiga ignora o parâmetro `search` e o app novo mostraria a listagem
inteira como resultado. A migração vem depois do código porque um registro criado pela API antiga nasce sem
termos. Ela grava só `searchTerms`, inclui os registros excluídos (que podem ser restaurados) e não mexe em
`updatedAt`.

Sem o índice, só a busca responde `503 PAGINATION_INDEX_MISSING`; a listagem continua. Sem a migração, o
registro antigo aparece na lista e não na busca, sem erro nenhum. Depois de um rollback, rode-a de novo com
`--rerun` ao subir: edições feitas pela versão antiga deixam termos desatualizados. O emulador serve a consulta
sem índice.

#### 1.14 Índice do filtro por situação do feedback

- [ ] índice `feedback` (`status` + `createdAt` desc) publicado no projeto de referência
- [ ] índice publicado **no projeto do seu fork**

`npx -y firebase-tools@latest deploy --only firestore:indexes`. Sem ele, a lista "Todas" de `/admin/feedback`
funciona e só os filtros "Abertas" e "Resolvidas" respondem `503 PAGINATION_INDEX_MISSING`. O emulador serve a
consulta sem índice. Para conferir: `npx -y firebase-tools@latest firestore:indexes` lista a entrada de `feedback`.


#### 1.15 Retenção: publicar e conferir as políticas de TTL

- [ ] políticas de TTL publicadas e ativas no projeto de referência
- [ ] políticas de TTL publicadas e ativas **no projeto do seu fork** (exige faturamento ativo)

Seis coleções gravam `expiresAt`, e o Firestore apaga o documento vencido: `emailDeliveryIssue` (365 dias), `auditEvent` (só eventos informativos, 365
dias), `notification` (90), `organizationInvitation` (7), `userInvitation` (7) e `paymentEvent` (30). As políticas estão em
[`firestore.indexes.json`](../firestore.indexes.json), em `fieldOverrides`, e sobem com os índices.

⛔ **A primeira ativação apaga em massa tudo o que já venceu.** Não dá para desfazer, e cada remoção é cobrada como
exclusão. Vale também para a base que já tem dados e vai publicar índices por outro motivo, e para o primeiro merge
com o job `firebase-deploy` ligado (`FIREBASE_DEPLOY_TTL=false` deixa a retenção de fora). Antes da primeira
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

A saída precisa ter uma linha `[<coleção>.expiresAt] -- (no indexes) TTL(ACTIVE)` para cada uma das seis. `CREATING`
quer dizer que o Firestore ainda percorre os documentos existentes: espere e repita. Em `NEEDS_REPAIR`, publicar de novo
não adianta, porque a CLI só confere se a política existe; trate pelo console do Firestore. A remoção costuma acontecer
em até 24 horas depois do vencimento, então não dá para observá-la num teste curto.

**Projeto sem faturamento.** A TTL exige faturamento ativo. Publique os índices com
`pnpm firestore:indexes:free-plan --project <project-id>`, que usa o mesmo arquivo sem as políticas. Os vencidos ficam
guardados, e o prazo da [`ROPA.md`](ROPA.md) não é cumprido até o projeto passar para o Blaze e rodar o comando normal. A
exclusão da conta apaga as notificações e os convites; em `auditEvent` ela só tira os rótulos pessoais, e em
`paymentEvent` não mexe. O `--dry-run` não acusa a falta de faturamento.

**Quem já ligou a TTL à mão** não precisa desfazer nada. Política ou isenção de índice que exista no projeto e não esteja
no arquivo é removida por `--force`: copie a entrada para `fieldOverrides` antes.

#### 1.16 Duas consultas sem índice próprio a conferir num projeto real

- [ ] `GET /entities/usage` e a criação de `entity` com limite de plano respondem sem `FAILED_PRECONDITION`
- [ ] a segunda página de `GET /account/activity` responde 200

Duas consultas rodam sem índice composto declarado, como exceção escrita em
`apps/api/__tests__/firestoreIndexExemptions.ts`. Nenhuma foi medida contra um projeto real, e o emulador aceita
as duas:

| coleção | consulta | se o Firestore recusar |
|---------|----------|------------------------|
| `entity` | contagem por `organizationId` + `deletedAt` | erro genérico em `GET /entities/usage` e, com limite de plano, ao criar, importar e restaurar: essas rotas não traduzem a falta de índice. `GET /entities/summary` responde `503 SUMMARY_INDEX_MISSING` |
| `auditEvent` | busca da âncora da página por `involvedUserIds` (array-contains) + `createdAt` igual | `503 PAGINATION_INDEX_MISSING` na segunda página |

Se alguma for recusada, mova o bloco da exceção para `firestore.indexes.json`, apague a exceção e publique. Leia a
§1.15 antes: publicar os índices também liga a retenção.

#### 1.17 Publicação pelo CI: provar num projeto real

Só para quem liga o `firebase-deploy` ([`FORKING.md`](FORKING.md#publicar-regras-e-índices-pelo-ci)). Os quatro papéis
e a troca de token ainda não foram exercitados contra um projeto real.

- [ ] federação criada pelo roteiro, com o job verde num projeto com faturamento e Storage
- [ ] os quatro papéis bastam: nenhum 403 nas regras, nos índices, na TTL ou no bucket padrão
- [ ] o merge de um índice novo aparece no console
- [ ] o token é recusado fora da `main`: um workflow noutra branch falha na autenticação
- [ ] job verde num projeto sem faturamento com as duas variáveis em `false` (não foi confirmado se o Google Cloud
      deixa criar o pool de identidade sem faturamento)
- [ ] no repositório do core, depois do merge, o job aparece pulado, com o aviso

#### 1.18 Índices da lista de usuários do admin

- [ ] `user` (`deletedAt` + `createdAt`) e `user` (`deletedAt` + `type` + `createdAt`) publicados no projeto de referência, **antes** do deploy
- [ ] os dois publicados no projeto do seu fork, **antes** do deploy
- [ ] API e app publicadas juntas
- [ ] perfis sem `createdAt` conferidos

```bash
npx -y firebase-tools@latest deploy --only firestore:indexes   # leia a §1.15 antes: também liga a retenção
```

`GET /users` responde em páginas, ordenadas por `createdAt`. Sem os índices, a lista de usuários, o seletor do
topo e a ida do admin ao painel comum falham com `503 PAGINATION_INDEX_MISSING`. O emulador serve a consulta
sem índice. API e app sobem juntas porque o formato da resposta mudou.

O job `firebase-deploy` (§1.17) não garante a ordem: ele publica os índices depois do merge, no mesmo push que dispara o
deploy da Vercel, e o Firestore ainda leva um tempo para construí-los. Publique à mão antes do merge, mesmo com o job ligado.

Um perfil sem `createdAt`, importado por fora da API, some da lista (a busca por e-mail ainda o encontra). Um
perfil com `createdAt` em texto aparece no topo. Confira no console e converta os textos com o script de
instantes, que também preenche `deletedAt` ausente; ele não cria `createdAt`:

```bash
pnpm --filter api backfill-instants --collection=user           # dry-run: confira o projeto no cabeçalho
pnpm --filter api backfill-instants --collection=user --apply
```

### 2. Service account do Firebase Admin

- [ ] `FIREBASE_ADMIN_PROJECT_ID` · `FIREBASE_ADMIN_CLIENT_EMAIL` · `FIREBASE_ADMIN_PRIVATE_KEY`

Firebase Console → Project settings → Service accounts → gerar chave privada. Mantenha os `\n` escapados
na private key (o código faz `replace(/\\n/g, "\n")`).

⚠️ **É requisito de _build_, não só de runtime.** `apps/api/env.ts` valida as três de forma eager, então
`pnpm --filter api build` **falha** sem elas — a pipeline de deploy quebra antes de subir, não no boot. É
também por isso que `turbo build` não está no CI.

⚠️ **A service account é tudo ou nada.** `packages/auth/keys.ts` aceita o conjunto inteiramente ausente,
mas rejeita um conjunto **parcial**. Caso de borda: `FIREBASE_ADMIN_PROJECT_ID` cai para
`NEXT_PUBLIC_FIREBASE_PROJECT_ID`, então ter só a parte pública configurada já torna o conjunto "não
vazio" e passa a exigir as outras duas. Detalhes em [`SETUP.md`](SETUP.md).

### 3. Domínio de e-mail verificado (SPF + DKIM)

- [ ] `RESEND_TOKEN` · `RESEND_FROM` com domínio verificado no provedor

**Sem isto, quem esquece a senha perde a conta.** A recuperação de senha, a verificação de e-mail e a troca
de e-mail do titular dependem de entrega real; sem credencial, o pedido de redefinição e o pedido de troca
de e-mail respondem `EMAIL_NOT_CONFIGURED` (503) em vez de fingir que enviaram. O erro é honesto, mas a
funcionalidade não existe. O formulário de contato da landing também depende disso: sem a Resend, o envio
responde `CONTACT_UNAVAILABLE` (503) e a pessoa vê o aviso de canal indisponível.

⛔ **Nunca foi provado de ponta a ponta.** Toda a validação da base de e-mail e da recuperação de senha foi
feita com preview local e placeholder — **nenhuma mensagem saiu de verdade**, porque isso exige o passo de
DNS, que não tem contorno. Depois de configurar, rode o ciclo real uma vez: pedir redefinição → receber →
definir a senha nova → entrar.
Nesse mesmo ciclo, confira que o aviso de senha redefinida chega. Os avisos de segurança da conta saem a cada
mudança de credencial e a cada navegador novo, e contam na cota de envio da Resend.

Rode também o ciclo da troca de e-mail: na aba Perfil, pedir a troca → receber o aviso no endereço antigo
e o link no novo → abrir o link → entrar com o endereço novo e ver a sessão antiga cair. Com
`NEXT_PUBLIC_APP_SUPPORT_EMAIL` vazia (§13), o aviso sai sem a linha de suporte, que é o canal para
contestar a troca. O comportamento do Firebase de produção nesse fluxo nunca foi medido: o desenho se apoia
no emulador para três pontos (conferir o código sem gastá-lo, o link pendente deixar de valer depois que
outro é aplicado, e o gerador recusar endereço em uso).

Com a Resend configurada, **o cadastro passa a depender da entrega**: a conta comum criada com senha só
entra no painel depois de digitar o código de 6 dígitos que chega por e-mail. Uma chave da Resend com o
domínio ainda não verificado só entrega para o endereço do dono da conta Resend, e qualquer outra pessoa fica
presa na tela do código. A ordem é verificar o domínio e só então preencher `RESEND_FROM` e `RESEND_TOKEN` no
ambiente de produção. Sem as duas variáveis o cadastro funciona como antes, sem código. Depois de configurar,
rode o ciclo uma vez: cadastrar → receber o código → digitar → entrar no painel. A entrega real do código
nunca foi medida; o fluxo foi validado no emulador com o desafio gravado direto no Firestore.

Ligar a Resend vale também para as contas que já existem: toda conta comum com o e-mail ainda não
confirmado, inclusive as criadas pelo admin, cai na tela do código no próximo acesso e pede um código por lá.
Enquanto não confirma, a conta não alcança a exportação nem a exclusão pela área de conta, que rodam atrás do
mesmo guard. Conta que nunca confirma não é apagada sozinha: decida no fork se o admin vai excluí-las pela
área admin, e conte quantas são no console do Firebase Authentication antes de ligar a Resend.

#### Situação de entrega do e-mail (opcional)

Sem este passo o produto funciona como antes, mas não fica sabendo que um e-mail não chegou. O código está pronto; o
cadastro é feito à mão, e a entrega de um evento real ainda não rodou em nenhum ambiente.

- [ ] endpoint `https://<domínio da api>/webhooks/email` cadastrado no Resend com `email.bounced`, `email.complained`,
      `email.suppressed` e `email.delivered`
- [ ] segredo do endpoint (`whsec_...`) gravado em `RESEND_WEBHOOK_SECRET`, só no projeto da `api`, e `api`
      republicada
- [ ] `firestore.indexes.json` publicado, para criar a TTL de `emailDeliveryIssue` (§1.15, exige o plano Blaze)
- [ ] envio para um endereço de teste de devolução do Resend conferido como marcado em `/admin/users`
- [ ] com um endereço suprimido, pedido de troca de e-mail conferido: o link chega ao endereço novo

O webhook recebe os eventos de toda a conta do Resend. Use uma conta por fork: numa conta dividida, o hash do endereço
de uma pessoa de outro produto pode ser guardado aqui.

### 4. As chaves que os links de ação carregam

- [ ] `FIREBASE_WEB_API_KEY` — a API confirma a redefinição de senha, a verificação de e-mail e a troca de
      e-mail pelos endpoints REST do Identity Toolkit. Project settings → General → Web API Key.
- [ ] `NEXT_PUBLIC_APP_URL` **na `apps/api`** apontando para o host real da `apps/app` — é a base dos links
      enviados nos e-mails de ação. Valor errado gera link que não resolve; valor ausente faz o pedido de
      redefinição e o de troca de e-mail responderem `EMAIL_NOT_CONFIGURED`.

### 5. `CORS_ORIGIN`

- [ ] Lista de origens do browser autorizadas a chamar a API, separada por vírgula. **Não há wildcard.**

Obrigatória em produção: sem ela, vazia ou só com vírgulas, `apps/api/instrumentation.ts` imprime
`[boot] CORS_ORIGIN is required in production…` e encerra o processo com código 1. A credencial do
Firestore ausente tem o mesmo efeito, com a mensagem do `firebase-admin` na linha `[boot]`. O build não
exige a variável: `next build` sem ela passa.

🔒 **Na Vercel o encerramento não foi medido.** Localmente, `next start` sai com código 1 e libera a porta.
Numa função serverless, o esperado é a invocação falhar a cada cold start; confira no primeiro deploy de
preview sem a variável que a função responde erro, e não 200.

### 6. Cloud Storage — **só se o fork usa upload de arquivo**

- [ ] Serviço de Storage ativado no projeto (exige plano **Blaze**)
- [ ] `FIREBASE_STORAGE_BUCKET` (`apps/api`) e `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` (`apps/app`), local **e** na Vercel
- [ ] `roles/storage.objectAdmin` concedido à service account
- [ ] `storage.rules` publicado
- [ ] Verificado que o objeto **não** abre sem assinatura
- [ ] Verificado que a exclusão de conta apaga os objetos sob `uploads/<profileId>/` e `uploads/org-<organizationId>/`
- [ ] **Anexos:** CORS do bucket liberando `POST` para a origem do app, em cada ambiente
- [ ] **Anexos:** regra de lifecycle de [`storage.lifecycle.json`](../storage.lifecycle.json) aplicada
- [ ] **Anexos:** retenção por soft delete do bucket conferida
- [ ] **Anexos:** provas em bucket real feitas (lista abaixo)
- [ ] **Anexos:** item 9 da [`ROPA.md`](ROPA.md) e política de privacidade revisados antes de aceitar documento de cliente

**Este item é pulável, e pular é uma escolha legítima.** A capacidade é opt-in por env: sem as variáveis o
app sobe, o build passa e o fork **continua no plano Spark, sem cartão**. Só siga adiante se o produto
precisa de upload.

**São quatro os consumidores hoje** — pulando o item, os quatro degradam e nada quebra:

| Consumidor | Sem Storage |
|---|---|
| Foto da entidade de exemplo (`entities`) | O campo volta a ser uma caixa de URL de texto, que aceita só foto do Google (`https://lh3.googleusercontent.com/...`). Outra URL volta com o erro traduzido `ENTITY_PHOTO_INVALID`. |
| **Anexos da entidade de exemplo** (`POST /attachments`) | A seção "Documentos" não aparece no formulário e as rotas de anexo respondem `STORAGE_NOT_CONFIGURED`. Um registro que já tinha anexos os mantém ao ser editado. |
| **Foto de perfil na área de conta** (`/account`, aba Perfil) | O campo de avatar vira uma caixa de URL de texto com a mesma regra (outra URL recebe `ACCOUNT_AVATAR_INVALID`); o resto da aba (nome, telefone) funciona normalmente. |
| **Exclusão de conta pelo titular** (`POST /account/deletion`) | O passo `storage` do expurgo reporta `skipped: storage-not-configured`. Sem bucket não há objeto para deixar para trás; o que fica pendente é conferir esse passo **depois** de ativar o Storage. A permissão que ele exige (listar e apagar por prefixo) já vem de `roles/storage.objectAdmin`, acima. |

Se as variáveis estiverem preenchidas mas o serviço **não** estiver ativado, o upload responde **503 com
`error.code` traduzido** — nunca 500, e nunca uma tela quebrada.

⛔ **O que ninguém avisa: storage exige plano Blaze — ou seja, cartão de crédito.** Desde **2026-02-03** um
projeto no Spark **não tem acesso a bucket nenhum**; as chamadas voltam **402/403**. O gasto real continua
**$0,00/mês** no cenário de um MVP (a faixa "Always Free" do GCS cobre folgado), mas a **forma de pagamento
passou a ser obrigatória** — e isso contraria a leitura ingênua de "começar de graça". Os números, o
comparativo com S3/R2 e o veredito estão em
[`specs/reference/research/object-storage-costs.md`](../specs/reference/research/object-storage-costs.md).

⚠️ **Escolha a região do bucket com cuidado — é o erro caro deste passo.** A franquia "Always Free" do
Cloud Storage só existe em **`us-central1`, `us-east1` e `us-west1`**. Criar o bucket em
`southamerica-east1` por reflexo de latência **cancela a franquia inteira** e passa a cobrar desde o
primeiro byte.

**Passo a passo:**

1. **Ativar.** Firebase Console → Build → Storage → *Get started*. O console vai exigir o upgrade para
   Blaze e um método de pagamento. Escolha uma das três regiões acima. Anote o nome do bucket — algo como
   `<project-id>.firebasestorage.app`.
2. **Preencher as duas variáveis**, com o **mesmo** valor, em **dois lugares** (o `.env` local e o painel da
   Vercel de cada app — esquecer a Vercel é o modo de falha mais comum aqui):
   - `apps/api` → `FIREBASE_STORAGE_BUCKET`
   - `apps/app` → `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
3. **Dar permissão à service account.** A mesma do item 2 precisa ler, gravar e apagar objetos:
   ```bash
   gcloud storage buckets add-iam-policy-binding gs://<bucket> \
     --member="serviceAccount:<FIREBASE_ADMIN_CLIENT_EMAIL>" \
     --role="roles/storage.objectAdmin"
   ```
   ⛔ **Nunca conceda `allUsers` nem `allAuthenticatedUsers`**, em nenhum papel. Isso torna o bucket
   público e anula todo o desenho de acesso — a URL deixa de precisar de assinatura e nunca expira.
4. **Publicar as rules do bucket** (com ensaio antes, como nas do Firestore). O job `firebase-deploy`, se ligado,
   já faz isso a cada merge na `main`:
   ```bash
   npx -y firebase-tools@latest deploy --only storage --dry-run   # valida a sintaxe
   npx -y firebase-tools@latest deploy --only storage
   ```
5. **Verificar que o furo está fechado.** Pegue o caminho de um objeto que você acabou de subir e tente
   baixá-lo **sem** assinatura:
   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' "https://storage.googleapis.com/<bucket>/<objeto>"
   ```
   Esperado **403**. Se devolver **200**, o bucket está público — revise o passo 3. A URL assinada que a
   API emite, essa sim, deve devolver 200 enquanto não expirar (15 min).

**CORS no bucket: obrigatório para anexos.** O navegador envia o anexo direto a
`https://storage.googleapis.com/<bucket>/`, e o acompanhamento de progresso força um preflight. Sem a regra,
**todo envio falha** com o código `ATTACHMENT_UPLOAD_BLOCKED` na tela. A foto e o avatar não dependem disso:
atravessam a `apps/api`. Salve em `cors.json`, com a origem real do app de cada ambiente:

```json
[{ "origin": ["https://app.example.com"], "method": ["POST"], "responseHeader": ["Content-Type"], "maxAgeSeconds": 3600 }]
```

```bash
gcloud storage buckets update gs://<bucket> --cors-file=cors.json
curl -i -X OPTIONS "https://storage.googleapis.com/<bucket>/" \
  -H "Origin: https://app.example.com" -H "Access-Control-Request-Method: POST"
```

A resposta tem de trazer `access-control-allow-origin`. A CSP do painel já libera só o caminho deste bucket,
lido de `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, então esse valor precisa ser igual ao da `api`.

**Lifecycle para envios abandonados.** Arquivo enviado e nunca ligado a um registro termina em `.pending`. Sem
a regra ele fica no bucket, sem link para ninguém, até a exclusão da conta:

```bash
gcloud storage buckets describe gs://<bucket> --format="json(lifecycle_config)"
gcloud storage buckets update gs://<bucket> --lifecycle-file=storage.lifecycle.json
```

⚠️ `--lifecycle-file` **substitui** a configuração inteira. Se o `describe` mostrar regras, junte-as no
arquivo antes de aplicar.

**Soft delete.** Enquanto a retenção por soft delete do bucket durar, um objeto apagado ainda pode ser
restaurado, inclusive depois da exclusão da conta. Confira o valor e, se a política de privacidade promete
remoção imediata, ajuste com `gcloud storage buckets update gs://<bucket> --soft-delete-duration=0`.

**Provas que só um bucket real dá.** O emulador não confere assinatura, tamanho, validade nem precondição de
geração, e ignora o nome no download. Antes de produção, confirme:

1. arquivo acima do teto é recusado pelo bucket;
2. policy vencida e assinatura alterada são recusadas;
3. o CORS deixa o envio passar, em Chrome, Safari e Firefox;
4. a segunda cópia para o mesmo destino responde 412;
5. o download sai com o nome original, com acento e emoji, e o Safari não bloqueia a aba;
6. um `.pending` some depois de um dia;
7. o tempo da conferência de uma imagem no teto cabe nos 60 segundos da função.

⚠️ **Duas camadas diferentes, e só uma é `storage.rules`.** As rules governam
`firebasestorage.googleapis.com` (a API do Firebase). Quem fecha `storage.googleapis.com` — de onde saem as
URLs assinadas — é a **ausência de IAM público** no bucket (passo 3). Publicar as rules e deixar `allUsers`
no IAM deixa o bucket aberto. O cabeçalho de [`storage.rules`](../storage.rules) detalha.

**O que acontece sem configurar (comportamento projetado, não bug):** o app sobe e o build passa;
`POST /files` responde **503 `STORAGE_NOT_CONFIGURED`**; o formulário de `entities` **não** mostra o seletor
de arquivo e mantém o campo de URL de imagem que já existia. Nada quebra — a funcionalidade apenas não
existe, e diz isso em voz alta em vez de fingir.

### 7. Consentimento de cookies — o texto legal e o domínio

- [ ] Reescrever a política de privacidade com os dados reais do fork
- [ ] Acrescentar à seção de cookies os que o fork gravar além dos do core
- [ ] `NEXT_PUBLIC_PRIVACY_CONTACT` com o endereço do fork (vazio: o canal cai no formulário de `/contact`)
- [ ] No projeto da `web`, as variáveis `NEXT_PUBLIC_COMPANY_*`, `NEXT_PUBLIC_DPO_*` e
      `NEXT_PUBLIC_*_UPDATED_AT` de produção, seguidas de um deploy novo
      (["Dados da empresa nas páginas legais"](FORKING.md#dados-da-empresa-nas-páginas-legais))
- [ ] Listar na política de privacidade os subprocessadores que o fork liga, a partir de [`SUBPROCESSORS.md`](SUBPROCESSORS.md)
- [ ] `SESSION_COOKIE_DOMAIN` definida em produção, **se** `web` e `app` rodam em subdomínios distintos
- [ ] Conferir no painel do Google que o Consent Mode chega como esperado

O banner de consentimento e o Consent Mode v2 já funcionam sem nenhum destes passos: o visitante escolhe,
a escolha é respeitada e nenhuma tag carrega antes dela. O que falta é tudo **texto e domínio**, e é o tipo
de pendência que um fork carrega sem perceber porque a tela parece pronta.

**A política de privacidade em [`apps/web`](../apps/web) é um modelo**, e diz isso no próprio corpo. Um
fork que sobe com ela fica em posição pior do que se não tivesse banner nenhum: o banner afirma ao visitante
que existe uma política, e a política não descreve o tratamento real. Quem responde por isso é o fork, não o
boilerplate.

**A declaração de cookies é parte desse texto, e o modelo já a carrega.** A política em `apps/web` tem uma
seção "Cookies que usamos" nos 3 idiomas, com os dez nomes abaixo; o teste
`packages/internationalization/__tests__/legalSections.test.ts` falha se um deles sumir de algum idioma. O
que o fork acrescenta é o que ele mesmo gravar.

Recontado no código em 2026-12-02: a contagem de 2026-09-16 dizia "sete", e o `x-timezone` não constava
nem aqui nem na política. Em 2026-12-23 entrou o `bp:dismissed-announcements`. São **dez gravados pelo
próprio repositório**, mais dois do Google:

| cookie | onde | categoria |
|--------|------|-----------|
| `access-token` | `packages/auth/session.ts:14` | estritamente necessário (sessão) |
| `bp:panel-request-role` | `apps/app/shared/lib/panelState.ts:19` | estritamente necessário (estado de painel) |
| `bp:impersonate-firebase-uid` | `apps/app/shared/lib/panelState.ts:20` | estritamente necessário (estado de painel) |
| `bp:cookie-consent` | `packages/analytics/consent.ts:1` | estritamente necessário (a própria escolha) |
| `x-locale` | `packages/internationalization/server.ts:13` · `apps/app/proxy.ts:251,255` · `apps/web/proxy.ts:158,162` | preferência |
| `x-theme` | `apps/app/shared/lib/themePreference.ts:10` · `apps/app/app/layout.tsx:28` | preferência |
| `x-timezone` | `apps/app/shared/lib/displayTimeZone.ts:3` · `apps/app/shared/providers/DisplayTimeZoneProvider.tsx:46` | preferência |
| `sidebar_state` | `packages/design-system/components/ui/sidebar.tsx:29` | preferência |
| `bp:last-sign-in-method` | `packages/auth/last-sign-in-method.ts:7` | preferência (sem dado pessoal: só o método, nunca o e-mail) |
| `bp:dismissed-announcements` | `apps/app/shared/lib/dismissedAnnouncements.ts:1` | preferência (sem dado pessoal: só as chaves dos avisos fechados, até dez) |
| `_ga` · `_ga_<id>` | Google Analytics | medição — só depois do consentimento |

Um fork que acrescente ferramenta acrescenta cookie, e a lista precisa acompanhar. Conte no código antes de
escrever o número: esta é a terceira contagem de cookies do repositório a sair errada.

**`SESSION_COOKIE_DOMAIN` só importa em subdomínio.** Ela já existe para o SSO entre `web` e `app`; o
consentimento reaproveita o mesmo valor. Em `localhost` os dois apps compartilham o cookie sem configuração
nenhuma, então **este é um caso que não aparece em desenvolvimento**: a falha só surge em produção, com
`site.com` e `app.site.com`, na forma de um visitante que aceita na landing e recebe o banner de novo ao
entrar no app.

**O Consent Mode do lado do Google não é verificável daqui.** Os quatro sinais são emitidos e chegam à
requisição de coleta como `gcs=G101` — isso foi medido. Como o Google os interpreta só aparece numa
propriedade real, depois de tráfego.

**O que acontece sem configurar:** o app sobe, o build passa, o banner aparece e é respeitado. Sem
`NEXT_PUBLIC_GA_MEASUREMENT_ID` e fora da Vercel, o banner **nem aparece** — não há o que consentir, e
nenhuma tag é montada.

**Como verificar** que o consentimento está de pé, com o app servindo:

```bash
curl -s -L http://localhost:3001/pt-br | grep -c googletagmanager
# 0 — antes da decisão, o HTML não cita o Google

curl -s -L -H 'Cookie: bp:cookie-consent=v1:analytics=granted' http://localhost:3001/pt-br \
  | grep -o '"analytics_storage":"[a-z]*"'
# "analytics_storage":"granted" — a escolha já nasce no primeiro script, sem esperar update
```

### 12. Stripe — só se o fork cobra assinatura

Numerado depois dos recomendados para não mudar a numeração que outros documentos citam. É bloqueador
para quem vende assinatura; quem não vende pula inteiro.

- [ ] `CRON_SECRET` (`openssl rand -hex 32`) na `apps/api` da Vercel. Sem ele, `GET /cron/payment-events`
      responde 503 todo dia e nenhum evento perdido é recuperado.
- [ ] Depois do deploy, `pnpm --filter api recover-payment-events --api-url=https://<api>` responde sem erro
      ([`PAYMENTS.md`](PAYMENTS.md), "Eventos perdidos"). Chave restrita precisa ler eventos, assinaturas e
      faturas.
- [ ] 🔒 Medir na sandbox: desativar o endpoint, cancelar uma assinatura de teste, reativar e rodar o comando
      sem `--apply`; o evento tem de aparecer. Anotar se `delivery_success=false` o devolve, a `api_version`
      dele e o tempo de uma página de 100 eventos.
- [ ] `pnpm --filter api stripe-setup --apply` rodado na conta de teste e na real (ou o cadastro à mão do passo a
      passo abaixo), com o segredo do webhook em `STRIPE_WEBHOOK_SECRET` na Vercel
- [ ] Produtos e preços **recorrentes** na conta Stripe
- [ ] Customer Portal configurado (cancelamento, troca de plano, cartão)
- [ ] Eventos `refund.created`, `refund.updated` e `refund.failed` no endpoint (o `stripe-setup` só relata a falta em endpoint existente)
- [ ] Eventos `charge.dispute.created`, `charge.dispute.updated` e `charge.dispute.closed` no endpoint já existente (o `stripe-setup` só relata a falta). Publique a `apps/app` antes da `apps/api`, ou as duas juntas: a app antiga não tem o texto do status `disputed`. Com o agendamento ligado, a primeira execução de `GET /cron/payment-events` depois do deploy aplica também as disputas dos últimos 30 dias que não tinham chegado ao endpoint: avisa os admins e retira o acesso e os créditos das já perdidas. Antes dela, `pnpm --filter api recover-payment-events --api-url=https://<api>`, sem `--apply`, lista esses eventos
- [ ] 🔒 Sandbox de disputas, com os cartões de <https://docs.stripe.com/testing>. `4000000000000259` (fraude): aviso ao admin, selo "Em contestação" e link; encerre com `losing_evidence` e com `winning_evidence` em `uncategorized_text`. `4000000000001976` (consulta): escale com `escalate_inquiry_evidence` e anote qual evento chega e se o id da disputa é o mesmo. `4000000404000079`: várias disputas no mesmo pagamento. `4000000001000050`: estornada e depois contestada. `4000000404004816`: anote se `charge.refunded` chega junto com `prevented`; se não chegar, a compra fica `paid` com o dinheiro devolvido. Meça também uma disputa em fatura de assinatura e abra o link nos modos de teste e de produção (o formato `dashboard.stripe.com[/test]/payments/<id>` não foi confirmado)
- [ ] Chave restrita: escrita em reembolsos, assinaturas e itens de fatura; leitura em faturas
- [ ] Desistência da compra: decidir `BILLING_WITHDRAWAL_DAYS` (7; União Europeia pede 14), preencher `NEXT_PUBLIC_APP_SUPPORT_EMAIL` na `apps/app` (novo build), `CRON_SECRET` com o agendamento de `/cron/jobs`, e revisão jurídica do prazo, da regra de créditos e dos termos
- [ ] 🔒 Sandbox da desistência: cartão, Pix e boleto nos três tipos de compra; `refund.failed`; trocar de plano, desistir e conferir o ciclo seguinte sem fatura
- [ ] Pergunta de motivo do cancelamento ligada no portal, em sandbox e em live (passo 2)
- [ ] 🔒 Medir na sandbox o roteiro de cancelamento (passo 2)
- [ ] E-mails de cobrança da Stripe ligados em Settings → Billing → Customer emails (pagamento falho, fim de
      teste grátis 7 dias antes, renovação, cartão vencendo), com o link apontando para o Customer Portal. O core
      não manda e-mail próprio para esses casos. Só têm efeito em modo live: na sandbox a Stripe envia apenas para
      membros do time
- [ ] Endpoint `https://<api>/webhooks/payments` registrado na versão `2025-09-30.clover`, com os eventos de
      [`packages/payments/account-setup.ts`](../packages/payments/account-setup.ts)
- [ ] Recursos (Product catalog → Features) cadastrados com o `lookup_key` que o código do fork pede e ligados
      aos produtos que os incluem, se o fork usa gate por recurso
- [ ] Tela de preços do admin: se a chave da `apps/api` for restrita, dar escrita em preços (`plan_write`),
      produtos (`product_write`) e portal (`customer_portal_write`). Chave `sk_` já pode tudo
- [ ] 🔒 Medir na sandbox a troca de preço pela tela: arquivar depois de trocar o `default_price`; transferência
      da `lookup_key`; `update` parcial do portal preservando `enabled`, `default_allowed_updates` e
      `proration_behavior`; portal com preço arquivado, inclusive para quem assina o antigo; Checkout Session
      aberta antes da troca; chave sem cada uma das permissões; assinatura existente renovando no valor antigo;
      valor recusado pela Stripe seguido de outro valor no mesmo plano, que não pode esbarrar na chave de
      idempotência da recusa
- [ ] Conferir na conta Stripe se o Entitlements tem custo: a documentação lida em 2026-09-30 não fala em preço
- [ ] Opcional, só para ver a demonstração do gate: `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` com o mesmo valor na
      `apps/api` e na `apps/app`
- [ ] Opcional, só para ver a demonstração do limite por plano: `ENTITY_FREE_LIMIT` na `apps/api` (ex.: `3`). É
      demonstração; o fork declara os tetos reais em `planLimits()`, em `apps/api/(shared)/lib/plan-limits.ts`
- [ ] `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` na `apps/api` (Vercel)
- [ ] `NEXT_PUBLIC_APP_URL` na `apps/api` e na `apps/web`; `NEXT_PUBLIC_PRODUCT_MODE` igual nos três apps
- [ ] Nenhuma TTL em outra coleção de cobrança além de `paymentEvent`
- [ ] Antes do release, decidir se o checkout passa a consultar a Stripe contra assinatura duplicada (ver
      "Risco aceito" abaixo)
- [ ] Opcional, Boleto/Pix: métodos ligados em Settings → Payment methods, elegibilidade do Pix conferida,
      e-mail do voucher e prazo do boleto configurados, histórico de faturas habilitado no Customer Portal
      (passo 7)
- [ ] Opcional, moeda por região: moedas acrescentadas em cada preço e `BILLING_CURRENCY_BY_COUNTRY` /
      `BILLING_CURRENCY_BY_LOCALE` na `apps/api` (passo 8)
- [ ] Opcional, Stripe Tax (só empresa em país atendido; o Brasil não é): registro fiscal, código fiscal do
      produto e `BILLING_AUTOMATIC_TAX_ENABLED="true"` na `apps/api` (passo 9)
- [ ] 🔒 Medir na sandbox o roteiro de pagamento assíncrono (passo 10) antes de anunciar Boleto ou Pix
- [ ] Opcional, compra avulsa: preço **One-off** e Features ligadas ao produto, `charge.refunded` no endpoint
      os `refund.*` e preços avulsos que não são para venda arquivados (passo 11); 🔒 roteiro de sandbox do passo 11
- [ ] 🔒 Medir na sandbox o roteiro F1–F3 da confirmação na volta do checkout
      ([`checkout-return-sync/test/criterios-aceite.md`](features/checkout-return-sync/test/criterios-aceite.md)):
      plano ativo na volta sem `stripe listen`, uma só `subscription.activate` na trilha com o webhook ligado e
      compra avulsa `paid` sem listener. No network, o `POST /payments/checkout/confirm` sai com `Authorization` e status 200
- [ ] Opcional, teste grátis e código promocional: `trial_period_days` no metadado do preço recorrente,
      cupom e código promocional no Dashboard e `BILLING_PROMOTION_CODES_ENABLED="true"` na `apps/api`
      (passo 12); antes de anunciar, ler as regras das bandeiras de cartão para teste e promoção
- [ ] 🔒 Medir na sandbox o roteiro do passo 12 (teste no Checkout, sem segundo teste depois de cancelar,
      desconto na fatura)

**Por que existe.** O código de assinatura está pronto, mas catálogo, portal e endpoint de webhook vivem na
conta Stripe de cada fork, e nenhum teste alcança essa conta.

**O que acontece sem ela (comportamento projetado, não bug).** O app sobe e o build passa. A aba
`/account?tab=billing` mostra o placeholder "Cobrança em breve", `GET /payments/plans` responde
`{ "enabled": false, "plans": [] }`, checkout e portal respondem 503 `PAYMENTS_NOT_CONFIGURED`, e o webhook
responde 503 com o mesmo código. Com só uma das duas chaves, a API loga no boot
`[payments] billing is DISABLED (no <chave que falta>)` e continua desligada. Sem catálogo mas com as
chaves, a aba diz que não há planos. Em qualquer desses casos, a `/pricing` da landing mostra o estado vazio
"Planos em breve", sem preço, ao lado do card de contato; `GET /payments/catalog` responde o mesmo
`{ "enabled": false, "plans": [] }` sem sessão. Com a cobrança ligada, um preço novo ou arquivado leva até
uma hora para mudar na landing, que lê o catálogo por um cache em memória da API. Com o endpoint numa
versão de API anterior a 2025-03-31, a assinatura é gravada mas sem data de renovação
(`currentPeriodEnd: null`).

Na home do admin, com a cobrança desligada ou no modo `simple`, a seção de cobrança não aparece e
`GET /payments/summary` responde 200 `{ "data": { "enabled": false } }` sem ler as coleções de cobrança. Com a cobrança
ligada mas sem `invoice.paid` no endpoint, a assinatura continua sendo gravada no perfil, mas a receita do mês
e as contratações recentes ficam vazias; havendo assinatura vigente, a seção mostra um aviso para conferir o
evento. Um fork que já vendia começa receita e contratações do zero no dia em que `invoice.paid` for
cadastrado, porque faturas antigas não são importadas. Os nomes de plano aparecem conforme os eventos de cada
preço chegam, o que leva até um ciclo de cobrança; até lá o gráfico mostra "Plano sem nome".

Sem `entitlements.active_entitlement_summary.updated` no endpoint, ou sem recursos cadastrados na Stripe,
nenhum perfil recebe a lista de recursos. O gate por status (requisito `{}` no `requirePlanApi` ou no `plan` do
`requireOrganizationApi`, que nenhuma rota do core usa) funciona; o gate por recurso responde 403
`PLAN_FEATURE_REQUIRED` a todo assinante. Com a cobrança desligada, nenhum dos dois bloqueia: `planAccess.enforced`
vem `false`. Com `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` vazia, a criação de `entity` não tem gate nenhum.

**Risco aceito: assinatura duplicada.** O checkout só recusa com 409 `PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE`
quando o perfil já tem uma assinatura viva gravada (`apps/api/app/(routes)/payments/checkout/route.ts:48`).
Se a pessoa abrir o checkout em duas abas e pagar nas duas antes de o primeiro webhook chegar, a Stripe cria
duas assinaturas. O perfil fica com a mais recente (`decideSubscriptionWrite`,
`apps/api/(shared)/lib/billing-state.ts:262-268`) e tanto a exclusão de conta quanto o arquivamento pelo admin cancelam só essa
(`apps/api/(shared)/lib/account-erasure.ts:201`, `apps/api/app/(routes)/users/[id]/route.ts`). A outra segue cobrando sem vínculo com o perfil. Para o MVP
a sobrescrita foi aceita. Quem precisar fechar o caso antes do release:

1. Em `POST /payments/checkout`, quando o perfil já tem `stripeCustomerId`, chamar
   `stripe.subscriptions.list({ customer: stripeCustomerId })` antes de criar a sessão. Sem filtro de
   status, a Stripe omite as canceladas.
2. Se alguma estiver num dos `LIVE_SUBSCRIPTION_STATUSES` (`packages/sdk/src/types/payments/payments.ts:20`),
   responder 409 `PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE`, o mesmo código que a rota já usa.
3. Acrescentar em `apps/api/__tests__/paymentsCheckoutRoute.test.ts` o caso "perfil sem assinatura gravada,
   Stripe com uma viva".

O custo é uma chamada a mais à Stripe por checkout. Para saber se já aconteceu numa conta em produção,
`stripe subscriptions list --status active --limit 100` na Stripe CLI e procurar `customer` repetido.

A janela do boleto está coberta: enquanto um pagamento assíncrono está pendente e não expirado, ou a
assinatura está `incomplete`, o checkout recusa com 409 `PAYMENTS_CHECKOUT_PAYMENT_PENDING` (ver
`docs/PAYMENTS.md`, "Pagamento assíncrono"). O risco acima continua valendo para duas abas pagas com cartão.

**Passo a passo:**

Os passos 1 a 3 têm um atalho. `pnpm --filter api stripe-setup` cria catálogo, webhook e portal a partir do
`kickoff.json` ([`PAYMENTS.md`](PAYMENTS.md), "Cadastro na Stripe pelo kickoff"). Quem montou o catálogo à mão
precisa ler aquela seção antes de rodar o comando, para não criar planos repetidos.

1. **Catálogo.** Dashboard → Product catalog → *Add product*, com preço **recorrente** (mensal, anual…). A
   aba lista os preços recorrentes ativos cujo produto está ativo, do mais barato ao mais caro; nome,
   descrição e *marketing features* do produto aparecem no card, no idioma em que foram escritos. Preço
   avulso (**One-off**) ativo aparece na seção "Compras avulsas", abaixo dos planos (passo 11).
2. **Customer Portal.** Dashboard → Settings → Billing → Customer portal. Habilite cancelamento, atualização
   de forma de pagamento e troca de plano (adicione os produtos à lista). O portal não reembolsa: a
   desistência no prazo legal é feita na aba de cobrança do produto. Habilite também a edição do e-mail em *Customer
   information*: a troca de e-mail na conta não atualiza o `customer` da Stripe, e o portal é o caminho
   do titular para mudar o endereço de cobrança.

   Em *Cancellations*, ligue a pergunta de motivo (em sandbox e em live). Sem ela, todo pedido aparece como
   "Não informado" na home do admin. A documentação da Stripe se contradiz sobre o padrão, então confira.

   **🔒 Roteiro de sandbox dos cancelamentos.** Nada disto foi medido com uma conta Stripe. (a) Cancelar
   pelo portal escolhendo "muito caro": soma um nesse grupo e a aba de cobrança mostra "termina em".
   (b) Anotar o formato do agendamento (`cancel_at_period_end` ou `cancel_at`), se `cancel_at` é igual ao
   `current_period_end` do item e se `reason` e `canceled_at` já vêm no agendamento. (c) Ver se o motivo chega
   no mesmo evento ou num posterior. (d) Excluir uma conta com assinatura e conferir se o
   `customer.subscription.deleted` traz `cancellation_details.comment = "account_closed_by_product"` e se o
   `feedback` anterior continua. (e) Ver que valor um motivo personalizado do portal traz.
3. **Endpoint do webhook.** Dashboard → Developers → Webhooks → *Add endpoint*:
   - URL: `https://<host-da-api>/webhooks/payments`
   - Versão de API: **`2025-09-30.clover`** (a mesma de `packages/payments/client.ts`)
   - Eventos: os de [`packages/payments/account-setup.ts`](../packages/payments/account-setup.ts)

   Num endpoint que já existe, edite-o e acrescente o que faltar. `invoice.paid` alimenta a receita e as
   contratações recentes da home do admin; `entitlements.active_entitlement_summary.updated` grava no perfil
   os recursos do plano, que o gate por recurso consulta.

   Copie o *Signing secret* (`whsec_…`).
4. **Variáveis**, no painel da Vercel de cada app:
   - `apps/api` → `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` (passo 3). Em Production, `sk_live_…` ou
     `rk_live_…`: com chave de teste a API sobe e não vende, a menos que
     `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"` (só para demonstração). Em Preview, só chave de teste:
     com chave real a API não sobe
   - `apps/api` e `apps/web` → `NEXT_PUBLIC_APP_URL` com o host real da `apps/app`
   - `NEXT_PUBLIC_PRODUCT_MODE` com o mesmo valor em `apps/api`, `apps/app` e `apps/web` (ausente vale
     `subscription`)
   - Opcional: `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` com o mesmo `lookup_key` em `apps/api` e `apps/app`,
     para a criação de `entity` exigir aquele recurso. Na `apps/app` o valor entra no build: mudar pede
     novo deploy.

   - [ ] Variáveis de sistema da Vercel habilitadas no projeto da `apps/api`. Sem `VERCEL_ENV`, o ambiente não
     é conferido.
   - [ ] `FIREBASE_PRODUCTION_PROJECT_ID` declarada no ambiente Preview da `apps/api`, com o id do projeto de
     produção.

   Uma chave com o prefixo errado (`pk_` no lugar de `sk_` ou `rk_`) derruba o `next build` da API com
   `Invalid environment variables`. `apps/app` e `apps/web` não leem as chaves da Stripe.
5. **Recursos do plano (só para gate por recurso).** Dashboard → Product catalog → Features → *Create
   feature*, com o `lookup_key` exato que o código pede (até 80 caracteres). Depois, em cada produto que
   inclui o recurso, acrescente-o em *Features*. Quem já assina recebe o recurso só a partir do próximo
   ciclo, segundo a documentação de Entitlements da Stripe.
6. **TTL.** `paymentEvent` é apagado pela política da §1.15.

   Não aplique TTL em `paidInvoice`, `subscriptionActivation` nem `subscriptionCancellation`. São o livro
   de faturas pagas, a data da primeira cobrança de cada assinatura e os cancelamentos; a home do admin lê os
   números deles, e um documento expirado some sem aviso.
7. **Boleto e Pix (opcional).** Settings → Payment methods: ligue os métodos. A Stripe lista o Pix como
   "invite only" para empresa no Brasil, então confira a elegibilidade da conta. Configure o e-mail do
   voucher do boleto e o prazo de vencimento. No Customer Portal, habilite o histórico de faturas: é o
   destino do botão "Ver faturas" do card "Pagamento pendente". Sem os eventos `async_payment_*` no
   endpoint, um boleto pago não sai do estado pendente até o prazo de sete dias vencer.
8. **Moeda por região (opcional).** Em cada preço recorrente, *Add currency* com as moedas vendidas
   (`currency_options`). Na `apps/api`, `BILLING_CURRENCY_BY_COUNTRY="BR:brl,US:usd"` e/ou
   `BILLING_CURRENCY_BY_LOCALE="pt-br:brl,en:usd,es:eur"`. O país vem do header `x-vercel-ip-country`; fora
   da Vercel a escolha cai no idioma. Decida se o Adaptive Pricing fica desligado: com ele ligado, landing e
   Checkout podem mostrar moedas diferentes. Vazias, todo preço segue na moeda padrão, como antes.
9. **Stripe Tax (opcional).** Só para empresa sediada em país que a Stripe Tax atende. Em Settings → Tax:
   registro fiscal onde o fork recolhe, código fiscal do produto e o comportamento de imposto do preço
   (incluso ou por fora; não muda depois de definido). Custo de 0,5% por transação, segundo a spec. Na
   `apps/api`, `BILLING_AUTOMATIC_TAX_ENABLED="true"`. O Checkout passa a pedir endereço de cobrança e ID
   fiscal, gravados só no cliente da Stripe (ver `docs/ROPA.md`).
10. **🔒 Roteiro de sandbox para pagamento assíncrono.** Nada disto foi medido no desenvolvimento; os testes
    da suíte usam payloads montados. Com a conta em modo de teste e `pnpm --filter api dev:with-stripe`:
    - Boleto pago na hora, pago com atraso e vencido, usando os e-mails de teste que a documentação de
      Boleto da Stripe indica para cada desfecho. Anote, para cada um, o status com que a assinatura nasce
      (`incomplete` ou `active`), o `payment_status` do `checkout.session.completed` e qual
      `async_payment_*` chega.
    - Confira se o payload de `customer.subscription.*` traz `price.currency_options` e se o Checkout sem
      `currency` localiza sozinho um preço com `currency_options`.
    - Com o Stripe Tax ligado, confira a linha de imposto no Checkout e o `total_taxes` da fatura paga.
    - Se o fork ligar SEPA Debit ou ACH Direct Debit, meça quanto tempo passa entre o
      `checkout.session.completed` e o `async_payment_*` e com que status a assinatura nasce. O pendente
      expira em sete dias (`PENDING_CHECKOUT_PAYMENT_TTL_DAYS`); se o débito demorar mais, o checkout volta a
      aceitar antes da confirmação e a pessoa pode abrir uma segunda assinatura. Nesse caso, aumente o prazo.
    Se a assinatura nascer `active` com Boleto ou Pix, o acesso é liberado antes da compensação; registre a
    decisão do fork.
11. **Compra avulsa (opcional).** Product catalog → produto com preço **One-off**, produto e preço ativos.
    Em *Features* do produto, ligue as features que a compra libera, com as mesmas lookup keys que o fork
    pede no `requirePlanApi` ou em `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE`. Sem feature ligada, a compra é
    registrada mas não libera nada. A lista vai nos metadados da sessão e não passa de 500 caracteres; acima
    disso o checkout responde 503. Acrescente `charge.refunded`, os três `refund.*` e os três `charge.dispute.*` ao endpoint (passo 3). Arquive todo preço
    avulso ativo que não seja para venda (taxa antiga, teste): ele passa a aparecer na aba. Não há variável
    de ambiente.
    - **Risco aceito:** um Boleto de compra que compense depois do expurgo da conta não acha o perfil
      (`webhook-profile-not-found`). O dinheiro entra sem acesso e o reembolso é manual, pelo painel.
    - **🔒 Roteiro de sandbox.** Nada disto foi medido no desenvolvimento. (a) Cartão `4242 4242 4242 4242`
      em `mode: "payment"`: o `checkout.session.completed` chega com `payment_status: "paid"` e a compra
      aparece `paid`. (b) Boleto de teste: `unpaid` no `completed`, `paid` no `async_payment_succeeded`.
      (c) Estorno total e parcial pelo painel: só o total chega com `refunded: true` e retira o acesso.
      (d) `products.listFeatures` devolve as features ligadas ao produto. Confira também se o Entitlements
      cria entitlement para a compra avulsa; o código não depende disso.
12. **Teste grátis e código promocional (opcional).** Sem nenhum dos dois, o checkout é o de antes.
    - **Teste grátis, por plano.** Product catalog → preço recorrente → *Metadata*, chave
      `trial_period_days` com um inteiro de `1` a `730` (ex.: `14`). Valor fora disso, decimal ou texto é
      ignorado: o plano é vendido sem teste e o checkout não dá erro. Só quem nunca teve assinatura recebe o
      teste: perfil com assinatura gravada em qualquer status, ou cliente Stripe com qualquer assinatura no
      histórico (`incomplete_expired` incluído), paga no primeiro dia. Uma pessoa com outro e-mail ganha
      outro teste; barrar isso fica fora do core.
    - **Código promocional.** Product catalog → *Coupons*: crie o cupom e pelo menos um código promocional
      ativo. Depois, `BILLING_PROMOTION_CODES_ENABLED="true"` na `apps/api`. Qualquer outro valor, vazio
      incluído, esconde o campo. Vale só para assinatura; a compra avulsa não mostra o campo.
    - **Lembrete (opcional).** Settings → Billing → Subscriptions and emails: o e-mail que a Stripe manda
      antes de o teste acabar. O core não envia aviso próprio.
    - **Antes de vender.** Leia a página de conformidade das bandeiras de cartão que a documentação de free
      trials da Stripe aponta. Ninguém leu essas regras durante o desenvolvimento.
    - **🔒 Roteiro de sandbox.** Nada disto foi medido no desenvolvimento. (a) Preço com
      `trial_period_days=14`, conta nova, cartão `4242 4242 4242 4242`: o Checkout anuncia os 14 dias, a
      assinatura nasce `trialing` e a aba mostra "Teste grátis até <data>". (b) Cancelar essa assinatura no
      portal, esperar o `customer.subscription.deleted` e assinar de novo: o Checkout cobra no primeiro dia.
      (c) Com a variável ligada e um código ativo, o campo aparece, o desconto reduz o total e a fatura mostra
      o desconto; com a variável vazia, o campo some. Observe também se Boleto e Pix somem do Checkout numa
      sessão com teste.

**Como verificar**, com a API publicada:

```bash
# sem sessão: o guard responde antes da Stripe
curl -s -o /dev/null -w '%{http_code}\n' https://<api>/payments/plans      # 401
curl -s -o /dev/null -w '%{http_code}\n' https://<api>/payments/summary    # 401

# catálogo público, sem sessão: 200 com os planos que a landing mostra ("enabled": true quando ligada)
curl -s https://<api>/payments/catalog

# webhook sem assinatura: a configuração está lida (sem chaves seria 503)
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://<api>/webhooks/payments -d '{}'   # 400
```

Daqui em diante a API publicada precisa da chave de teste, do segredo de webhook de teste e de
`BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"`. Sem essa variável, o evento de teste volta com
`{"ok":true,"ignored":true}` e o checkout responde 503. Ao terminar, volte aos valores reais e esvazie a variável.

Com a Stripe CLI logada na conta de teste, `stripe trigger customer.subscription.created` cria um cliente e
uma assinatura de teste; em Developers → Webhooks → endpoint, a entrega aparece com resposta 200 (nenhum
perfil tem aquele cliente, então a API registra `webhook-profile-not-found`). A resposta de sucesso é só
`{"ok":true}`; o webhook não devolve o evento recebido. Depois, com um usuário de
teste, assine um plano com o cartão `4242 4242 4242 4242`: de volta ao app, a aba chama `POST /payments/checkout/confirm`
e troca para o card "Plano atual" sem esperar o webhook; se a confirmação falhar, ela mostra "Confirmando o
pagamento" até o webhook chegar. Aberta depois disso, a home do admin
mostra o valor em "Recebido em <mês>" e a contratação na lista. Se `GET /payments/summary` responder 503
`SUMMARY_INDEX_MISSING` num projeto real, alguma consulta precisou de índice; nenhuma foi desenhada para
precisar, então isso é defeito a reportar, não índice a publicar.

### 15. Entrar com link por e-mail — só se o fork liga

Numerado depois dos demais pelo mesmo motivo do item 12. Só é bloqueador para o fork que define
`EMAIL_LINK_SIGN_IN_ENABLED="true"` na `apps/api`; com a variável vazia, a tela de login fica como sempre foi.

- [ ] Firebase console › Authentication › Sign-in method: provedor "E-mail/senha" ativo **e** a opção "Link de
      e-mail (login sem senha)" ativa. O emulador não confere isso.
- [ ] Firebase console › Authentication › Settings › Domínios autorizados: o host de `NEXT_PUBLIC_APP_URL` da
      `apps/api`. Projeto criado depois de 28/04/2025 não traz `localhost` na lista.
- [ ] Itens 3 (Resend com domínio verificado), 4 (`NEXT_PUBLIC_APP_URL` na `apps/api`) e 8 (`ARCJET_KEY`)
      resolvidos. Sem o 3 ou o 4, a opção não aparece na tela de login e `POST /auth/sign-in/email-link/request`
      responde `EMAIL_NOT_CONFIGURED` (503). Sem o 8, o pedido de link não tem limite por IP, e o teto por
      conta continua valendo.
- [ ] `EMAIL_LINK_SIGN_IN_ENABLED="true"` na `apps/api` do ambiente que quer o recurso. Só `"true"` liga
      (maiúsculas e espaços não importam); qualquer outro valor deixa desligado.

**O que dá errado em silêncio.** Se o provedor de link estiver desligado no console ou o domínio não estiver
autorizado, o pedido continua respondendo `200` e a tela mostra "Confira seu e-mail", mas nenhum e-mail sai: a
API registra `[auth-action-link] refused kind=sign-in code=auth/operation-not-allowed` (ou
`auth/unauthorized-continue-uri`) no log. Procure essa linha depois de ligar.

**Quem recebe o link.** Só conta com senha e e-mail confirmado. Conta que entra só pelo Google e conta que nunca
confirmou o e-mail recebem a mesma resposta e nenhum e-mail (log `code=not-eligible`). O motivo é a documentação
do Firebase: concluir o login por link remove a senha de uma conta não verificada e acrescenta um provedor de
senha sem senha a uma conta só Google, e a área de conta passaria a pedir uma senha que não existe.

**Desligar com links já enviados.** Voltar a variável para vazio esconde a opção e recusa pedidos novos com
`AUTH_EMAIL_LINK_DISABLED` (404), mas um link já enviado continua concluindo até expirar. Para cortar na hora,
desligue "Link de e-mail" no console.

⛔ **Nunca foi provado de ponta a ponta fora do emulador.** Rode o ciclo uma vez depois de configurar: pedir o
link na tela de login → receber → abrir no mesmo navegador → cair no painel. O prazo de validade do link é do
Firebase e não está documentado.

### 16. Membros e convites da organização — só se o fork liga

Numerado depois dos demais pelo mesmo motivo do item 12. Só é bloqueador para o fork B2B que define
`NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"`. Com a variável vazia, que é como o `.env.example` vem, nenhuma
tela nova aparece e as rotas `/organization/*` e `/invitations/*` respondem `404 ORGANIZATION_MEMBERS_DISABLED`.
A organização implícita de cada conta existe nos dois casos (§1.10).

- [ ] `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"` na `apps/api` **e** na `apps/app` (os dois projetos da
      Vercel), seguido de um deploy novo de cada um: a variável é `NEXT_PUBLIC_*` e entra no build. Só `"true"`
      liga (maiúsculas e espaços não importam). Ligada só na `app`, a página da equipe abre e mostra o erro
      traduzido de `ORGANIZATION_MEMBERS_DISABLED`; ligada só na `api`, as rotas respondem e nenhuma tela as chama.
- [ ] Itens 3 (Resend com domínio verificado) e 4 (`NEXT_PUBLIC_APP_URL` na `apps/api`) resolvidos. Sem eles,
      convidar responde `503 EMAIL_NOT_CONFIGURED` e nada é gravado. Com a Resend recusando o envio, o convite é
      gravado, a resposta é `201` com `delivery: "failed"`, a tela avisa e quem convidou pode reenviar; o log registra
      `[organization] invitation-delivery-failed` com o `requestId`, sem endereço.
- [ ] Item 8 (`ARCJET_KEY`). Sem ele, `/organization/invitations`, `/invitations/preview` e `/invitations/accept`
      ficam sem limite por IP. O teto de 20 convites pendentes por organização e o intervalo de 60 s entre reenvios
      para o mesmo endereço continuam valendo.

O convite vencido é apagado pela política da §1.15: ele sai da lista de convites pendentes, e o link passa a responder
`ORGANIZATION_INVITATION_INVALID` no lugar de `ORGANIZATION_INVITATION_EXPIRED`. Sem ela nada quebra: o convite
continua inútil, porque a validade é conferida no código, e fica no banco até ser revogado, reenviado (o documento é
reaproveitado) ou apagado na exclusão da conta do dono. Há no máximo um documento por organização e endereço.

**O que o convite guarda.** O endereço convidado, o e-mail de quem convidou e o hash `sha256` do token. O token
só existe no link do e-mail; um vazamento do banco não entrega links que funcionam. A validade de 7 dias é a
constante `INVITATION_TTL_DAYS` em `apps/api/(shared)/lib/invitation.ts`, e a cópia do
e-mail diz "7 dias" nos três idiomas: mudar uma exige mudar a outra.

**Desligar depois de ter membros não desfaz a equipe.** Os vínculos continuam, os membros seguem vendo os
registros da organização e ninguém consegue gerenciar: as rotas de membros e convites passam a responder 404.
Para separar as pessoas, remova os membros antes de desligar.

**Para conferir depois de ligar**, num ambiente com Resend: entre como dono, abra "Equipe", convide um endereço
seu, abra o link recebido deslogado, crie a conta com esse endereço e aceite. A equipe passa a listar duas
pessoas, e um registro criado por uma aparece para a outra. No menu da linha do membro, escolha "Tornar
administrador da organização" e confira que ele passa a ver o formulário de convite e os convites
pendentes; desfaça com "Tornar membro comum". Depois, no mesmo menu, escolha "Tornar dono" e confirme: a linha
dele passa a "Dono", a sua a "Membro", e o botão "Sair da equipe" aparece para você.
⛔ Esse ciclo com e-mail real ainda não rodou em nenhum ambiente: a validação feita até aqui usou o emulador, sem
caixa de entrada.

### 20. Login com GitHub e Microsoft — só se o fork liga

Numerado depois dos demais pelo mesmo motivo do item 12. Só é bloqueador para o fork que define
`GITHUB_SIGN_IN_ENABLED="true"` ou `MICROSOFT_SIGN_IN_ENABLED="true"` na `apps/api`; com as duas vazias, o login
e o cadastro mostram só o Google, como sempre. O emulador simula os dois provedores sem app OAuth, então nada
aqui é necessário para desenvolver.

- [ ] **GitHub:** GitHub › Settings › Developer settings › OAuth Apps › New OAuth App, com a callback
      `https://<authDomain>/__/auth/handler` (o `authDomain` é o de `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`). Anote o
      Client ID e gere um Client secret.
- [ ] **Microsoft:** portal do Azure › Microsoft Entra ID › App registrations › New registration, com "Accounts
      in any organizational directory and personal Microsoft accounts" e a mesma URI de redirecionamento. Crie um
      client secret e anote a validade: ele expira, e o login pela Microsoft para de funcionar no dia em que
      expirar, até alguém gerar outro e colar no Firebase.
- [ ] Firebase console › Authentication › Sign-in method: ligue GitHub e/ou Microsoft, colando o ID e o segredo
      de cada um. Nunca ponha esses valores em variável de ambiente do repositório.
- [ ] Firebase console › Authentication › Settings › Domínios autorizados: o host do painel (o mesmo passo do
      Google, `docs/FORKING.md` §4, passo 4).
- [ ] Firebase console › Authentication › Settings › User account linking: mantenha "uma conta por e-mail" (o
      padrão). Com a outra opção, o mesmo e-mail no Google e no GitHub vira duas contas.
- [ ] `GITHUB_SIGN_IN_ENABLED="true"` e/ou `MICROSOFT_SIGN_IN_ENABLED="true"` na `apps/api` de cada ambiente.
      Só `"true"` liga (maiúsculas e espaços não importam).

**Ligue os dois lados juntos.** A variável vazia esconde o botão e faz a API recusar o login com
`AUTH_SIGN_IN_PROVIDER_DISABLED` (404), mas a recusa chega depois do popup, que já criou a conta no Firebase
Auth. Com o provedor ligado no console e a variável vazia, quem conclui o popup por fora das telas tem um ID
token válido: a rota de sessão da app (`POST /api/auth/session`) não confere o provedor, e o primeiro
`GET /auth/me` cria o perfil. A variável controla as telas, não o acesso. Para desligar de verdade, desligue
no console.

**E-mail já usado por outro método.** Com "uma conta por e-mail", o popup do GitHub ou da Microsoft com o
e-mail de uma conta que já existe falha no navegador com `auth/account-exists-with-different-credential`, e a
tela orienta a entrar pelo método de sempre e vincular o provedor na aba Segurança. O Google é tratado de outro
jeito pelo Firebase, como provedor confiável (`docs/FORKING.md` §4, passo 3).

### 21. Verificação em duas etapas (TOTP) — só se o fork liga

Só vale para o fork que define `AUTH_SECOND_FACTOR_KEY` na `apps/api`. Vazia, ausente ou malformada, a aba
Segurança fica sem o painel, nenhum login pede código e as rotas `/account/second-factor/*` e
`/auth/second-factor/verify` respondem `404 AUTH_SECOND_FACTOR_UNAVAILABLE` (o `GET /account/second-factor`
responde `200` com `available: false`). Nada aqui depende do Identity Platform: o segredo e os códigos de
recuperação ficam na coleção `userSecondFactor`, e o emulador roda tudo.

- [ ] Gere uma chave por ambiente com `openssl rand -base64 32` e guarde num cofre. Nunca no repositório.
- [ ] Defina `AUTH_SECOND_FACTOR_KEY` na `apps/api` de cada ambiente. Uma chave malformada conta como ausente
      e desliga o fator para todo mundo: a API registra no boot `[auth] second factor is DISABLED
      (AUTH_SECOND_FACTOR_KEY is set but is not 32 bytes of base64)` e, na primeira leitura,
      `[auth] second-factor-key-invalid`. Procure as duas linhas depois do deploy.
- [ ] Confira que o `ARCJET_KEY` de produção está definido (item 8): `POST /auth/second-factor/verify` e as
      rotas de ativar, desativar e regenerar estão na lista estrita de rate limit da API. Sem a chave da
      Arcjet ainda valem o limite de 5 tentativas por sessão e o da conta: depois de 10 falhas somadas, cada
      tentativa com o código do app espera 15 minutos, dobrando até 24 horas. O código de recuperação passa
      mesmo durante a espera, e trocar ou redefinir a senha zera o contador.

**A chave não se troca como as outras.** Ela cifra o segredo TOTP de cada conta (AES-256-GCM) e assina o
hash de cada código de recuperação (HMAC). Trocar ou perder a chave tranca do lado de fora todo usuário que
tinha o fator ligado: nem o código do app nem os códigos de recuperação passam. Para destrancar uma conta,
o operador apaga o documento `userSecondFactor/<uid codificado>` no console, e a pessoa entra só com o
primeiro fator e liga de novo. Remover a chave desliga a exigência para todo mundo; sessões que estavam
esperando o código também passam a ser aceitas.

**Perda do celular e dos códigos.** Não há reset pelo admin nesta versão. O caminho é o mesmo: confirmar a
identidade da pessoa por fora e apagar o documento dela em `userSecondFactor`.

**Risco que fica.** O primeiro fator já rende um ID token do Firebase. Com ele, quem tem só a senha não lê
nenhum dado (Firestore e Storage negam cliente, a API recusa a sessão pendente), mas consegue chamar a REST do
Identity Toolkit direto (`accounts:update`, `accounts:delete`) e trocar a senha ou apagar o registro de login.
Fechar isso exige o TOTP nativo do Identity Platform ou blocking functions; avalie se o fork guarda algo que
justifique o upgrade.

### 22. Lista de espera da landing — só se o fork liga

Numerado depois dos demais pelo mesmo motivo do item 12. Só é bloqueador para o fork que define
`NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"`. Com a variável vazia, que é como o `.env.example` vem, a landing
fica como antes e `POST /waitlist` responde `503 WAITLIST_UNAVAILABLE`.

- [ ] `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` na `apps/api` **e** na `apps/web`, seguido de um deploy novo
      de cada uma: a variável é `NEXT_PUBLIC_*` e entra no build. Ligada só na `web`, o formulário aparece e o envio
      mostra o erro traduzido de `WAITLIST_UNAVAILABLE`.
- [ ] Itens 3 (Resend com domínio verificado) e `NEXT_PUBLIC_WEB_URL` na `apps/api`, com o domínio real da
      landing. Sem eles, a inscrição é gravada e respondida com sucesso, mas o e-mail com o link de saída não sai, e
      quem quiser sair depende do canal de privacidade.
- [ ] Item 8 (`ARCJET_KEY`). Sem ele, `POST /waitlist` e `POST /waitlist/leave` ficam sem limite por IP, e cada
      inscrição nova gasta um envio da Resend. O campo-isca do formulário e o id por e-mail continuam valendo.
- [ ] No lançamento: exportar o CSV na home do admin, mandar o aviso e apagar a coleção `waitlistEntry`
      (`firebase firestore:delete waitlistEntry --recursive --project=<project-id>`). É a regra de retenção do
      registro 13 da [`ROPA.md`](ROPA.md).

Nenhum índice composto nem regra nova do Firestore: as contagens e a exportação usam índices de campo único, e a
coleção fica fechada ao cliente pela negação padrão. ⛔ O envio real do e-mail de confirmação e o clique no link
dentro de uma caixa de entrada ainda não rodaram em nenhum ambiente.

### 23. E-mail de retorno a inativos — só se o fork liga

Numerado depois dos demais pelo mesmo motivo do item 12. O `apps/api/vercel.json` agenda `GET /cron/reengagement`
uma vez por dia em todo fork que faz deploy da `api` na Vercel (os outros três são `GET /cron/jobs` e
`GET /cron/weekly-digest`, nos itens 27 e 30, e `GET /cron/payment-events`, no item 12).
Enquanto `CRON_SECRET` não existe, a rota responde
`503 CRON_NOT_CONFIGURED` e o painel da Vercel registra o cron como falho todo dia. É o comportamento esperado,
não bug. Passo a passo em [`FORKING.md`](FORKING.md), "Ligar o e-mail de retorno a inativos".

- [ ] Base legal registrada no registro 14 da [`ROPA.md`](ROPA.md) antes de ligar.
- [ ] `CRON_SECRET` (`openssl rand -hex 32`) na `apps/api` da Vercel.
- [ ] Item 3 (domínio verificado na Resend), `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` na `apps/api`.
- [ ] Índice composto `user (deletedAt ASC, lastAccessAt ASC)` publicado. Já está em `firestore.indexes.json` e é o
      mesmo do resumo de atividade do admin; nenhum índice novo.
- [ ] `REENGAGEMENT_EMAILS_ENABLED="true"` na `apps/api`, depois de olhar o volume de inativos na home do admin.
- [ ] Conferir por `curl` depois do deploy: sem cabeçalho, `401 CRON_UNAUTHORIZED`; com
      `-H "Authorization: Bearer <segredo>"`, `200` com `{ "data": { "scanned", "sent", "failed", "skipped" } }`.
- [ ] Quando o volume passar de alguns milhares de e-mails por dia: cabeçalho `List-Unsubscribe` de um clique
      (RFC 8058), que Gmail e Yahoo exigem de remetentes de volume alto. Hoje o descadastro é só pelo link no corpo.

Nenhuma regra nova do Firestore: a coleção `emailUnsubscribeToken` fica fechada ao cliente pela negação padrão.
⛔ O envio real do boas-vindas e do lembrete para uma caixa de entrada e o disparo pela Vercel ainda não rodaram em
nenhum ambiente.

### 24. Créditos por uso — só se o fork vende pacote de créditos

Numerado depois dos demais pelo mesmo motivo do item 12. Sem produto com a metadata `credits` na Stripe, a aba de
cobrança fica como antes e `GET /payments/credits` responde saldo 0. Com `ENTITY_CREDIT_COST` vazia, criar `entity`
não debita nada. Detalhes em [`PAYMENTS.md`](PAYMENTS.md), "Créditos por uso".

- [ ] Item 12 (Stripe) pronto, com os eventos da compra avulsa assinados no webhook (`checkout.session.completed`,
      `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`,
      `refund.created`, `refund.updated`, `refund.failed`, `charge.dispute.created`, `charge.dispute.updated`,
      `charge.dispute.closed`).
- [ ] Opcional: `CREDITS_LOW_BALANCE` na `apps/api`, para avisar a pessoa quando o saldo cair abaixo desse número.
- [ ] Produto com preço One-off e Metadata `credits` = inteiro de 1 a 1 000 000 no Dashboard. Valor que não é
      inteiro tira o produto do catálogo em vez de vendê-lo como compra comum.
- [ ] Índice composto `creditEntry (userId ASC, createdAt DESC)` publicado
      (`npx -y firebase-tools@latest deploy --only firestore:indexes`; leia a §1.15 antes). Sem ele, o extrato responde
      `503 PAGINATION_INDEX_MISSING` e a seção mostra o erro; o saldo continua aparecendo. O emulador não cobra o
      índice. `firestoreIndexes.test.ts` pega a entrada que falta no arquivo, mas nenhum teste local vê se ela foi
      publicada.
- [ ] Termos de uso com a regra de reembolso e de validade dos créditos. O core não expira crédito, e o estorno
      total pode deixar o saldo negativo. Se o enquadramento de crédito pré-pago de uso interno pede algo além disso
      na regulação brasileira, não foi confirmado.

Nenhuma regra nova do Firestore: `creditBalance` e `creditEntry` ficam fechadas ao cliente pela negação padrão.
⛔ Compra real de pacote, reentrega de evento e estorno pelo Dashboard ainda não rodaram contra uma conta Stripe de
teste; o que roda hoje é o emulador do Firestore.

### 25. Um domínio só — só se o fork usa `NEXT_PUBLIC_APP_LAYOUT=single`

Numerado depois dos demais pelo mesmo motivo do item 12. No `split`, que é o padrão, nada aqui se aplica. No
`single`, a `apps/web` atende o domínio público e repassa por rewrite os caminhos do painel e do admin para a
`apps/app`. O contrato das duas zonas e o passo a passo local estão em [`FORKING.md`](FORKING.md), "Um domínio só".

O que acontece sem estes itens: com `NEXT_PUBLIC_APP_LAYOUT=single` e sem `APP_ZONE_URL`, a web sobe sem rewrite e
os caminhos do painel (`/{locale}/dashboard`, `/{locale}/entities`, `/{locale}/admin`) respondem 404. É o modo
degradado, conferido em build: a landing funciona e ninguém chega ao painel.

- [ ] Dois projetos na Vercel, um para a `apps/web` e outro para a `apps/app`, como no `split`.
- [ ] O domínio público aponta só para o projeto da web. O projeto do app fica sem domínio público, ou com um
      domínio que ninguém divulga.
- [ ] `APP_ZONE_URL` no projeto da web, com a URL de produção estável do projeto do app (não a URL de um deploy
      específico, que muda a cada push). A variável é lida no build: trocar o valor exige deploy novo da web. Se ela
      existir só no runtime, o proxy da web passa a tratar os caminhos do painel como da landing.
- [ ] Deployment Protection (Vercel Authentication) desligada na produção do projeto do app, ou com bypass para o
      rewrite. Ligada, o rewrite devolve a tela de login da Vercel no lugar do painel.
- [ ] `NEXT_PUBLIC_APP_LAYOUT=single` nos três projetos (web, app, api), seguido de deploy novo de cada um: a
      variável é `NEXT_PUBLIC_*` e entra no build.
- [ ] `NEXT_PUBLIC_APP_URL` (api e app) e `NEXT_PUBLIC_WEB_URL` (os três) com o domínio público. As duas apontam
      para o mesmo endereço no `single`.
- [ ] `CORS_ORIGIN` na api com o domínio público (item 5).
- [ ] `SESSION_COOKIE_DOMAIN` vazia, que deixa o cookie preso ao domínio público, ou com o domínio registrável. As
      duas formas funcionam.
- [ ] O domínio público na lista de domínios autorizados do Firebase Auth. O login com Google e o link de login
      por e-mail dependem disso.
- [ ] Item 8 (`ARCJET_KEY`) e a conferência do IP: no teste local, o rewrite do Next repassa a requisição sem
      `x-forwarded-for`, e o app pode enxergar o IP do servidor da web em vez do visitante. Se o mesmo acontecer na
      Vercel, o limite por IP das rotas do app agrupa todos os visitantes num só. Para verificar, dispare requisições
      de duas redes diferentes contra uma rota do painel e compare o `ip.src` das decisões no painel do Arcjet. Os
      dois IPs têm de aparecer.

Como verificar o conjunto depois do deploy: abra `https://<domínio>/pt-br/sign-in`, entre com uma conta e confira
que a barra de endereço termina em `/pt-br/dashboard` sem trocar de domínio. Depois, `curl -sI
https://<domínio>/pt-br/dashboard` sem cookie tem de responder com redirect para o sign-in, e não com 404 nem com a
tela de login da Vercel.

⛔ O rewrite na borda da Vercel, o cookie num domínio real e o desafio do segundo fator atrás do rewrite ainda não
rodaram em nenhum ambiente. O que rodou foi `build && start` das duas zonas em `localhost`.

### 26. Geração com IA — só se o fork liga

Sem `AI_API_KEY` e `AI_MODEL`, nada aqui se aplica: o exemplo não aparece e `POST /ai/generations` responde
`503 AI_NOT_CONFIGURED`. Configuração em [`SETUP.md`](SETUP.md).

- [ ] `AI_API_KEY` e `AI_MODEL` no projeto `api` da Vercel. Com chave de outro provedor que não o AI Gateway,
      também `AI_BASE_URL`.
- [ ] Orçamento máximo no painel do provedor. O teto do código é por pessoa, não por projeto.
- [ ] `ARCJET_KEY` (item 8), para o limite de taxa existir.
- [ ] Política de privacidade e lista de suboperadores do fork com o provedor escolhido.
- [ ] Testar num deploy de preview o cancelamento da função. Sem a opção abaixo, "Parar" encerra a leitura na tela,
      mas o provedor pode seguir gerando até 2.048 tokens, e uma parada antes do primeiro texto pode ser cobrada.
      Ela não vem ligada porque a documentação da Vercel se contradiz sobre aceitá-la em Next.js. Acrescente ao
      `apps/api/vercel.json` e confirme que o build passa, que a função recebe a opção e que desconectar encerra a
      chamada ao provedor:

```json
{
  "functions": {
    "app/**/ai/generations/route.ts": { "supportsCancellation": true }
  }
}
```

⛔ Provedor real, cancelamento na Vercel e a requisição de streaming em Firefox e Safari ainda não rodaram em nenhum
ambiente.

### 27. Tarefas em segundo plano

Numerado depois dos demais pelo mesmo motivo do item 12. Vale para todo fork com Resend configurada: a confirmação
da lista de espera e o boas-vindas passam pela fila. O `apps/api/vercel.json` agenda `GET /cron/jobs` uma vez por
dia. Detalhes em [`FORKING.md`](FORKING.md), "Tarefas em segundo plano".

- [ ] `CRON_SECRET` na `apps/api` da Vercel. Sem ele há só a primeira tentativa: o envio que o provedor
      recusou fica pendente, ninguém repete, e `/admin/jobs` não mostra, porque lista só os falhos. Os concluídos
      também não são apagados.
- [ ] Publicar o índice composto `job (status ASC, createdAt DESC)`, já em `firestore.indexes.json`, antes de abrir
      `/admin/jobs` em produção. Sem ele só essa lista responde `503 PAGINATION_INDEX_MISSING`.
- [ ] Opcional: trocar `crons` por `schedules` para repetir de hora em hora.
- [ ] Opcional: TTL em `job.expiresAt` (exige Blaze). Só faz falta para quem não configura o cron, e apaga concluídos e
      falhos; os pendentes não têm data de expiração. Ligue pelo console, sem desligar os índices do campo, que o cron
      usa. Uma política ligada à mão sai no próximo `--force` se não for copiada para `fieldOverrides` (§1.15).
- [ ] Conferir por `curl` depois do deploy: sem cabeçalho, `401 CRON_UNAUTHORIZED`; com o segredo, `200` com
      `{ "data": { "due", "done", "retried", "failed", "skipped", "purged" } }`. Conferir também o cron no painel
      da Vercel.

⛔ O envio real pela fila e o disparo pela Vercel não rodaram em nenhum ambiente.


### 30. Idiomas publicados — só se o fork desliga algum idioma

Sem `NEXT_PUBLIC_LAUNCH_LOCALES`, `pt-br`, `en` e `es` ficam no ar e nada aqui se aplica.

- [ ] `NEXT_PUBLIC_LAUNCH_LOCALES` com o mesmo valor nos projetos de `api`, `app` e `web`.
- [ ] `NEXT_PUBLIC_DEFAULT_LOCALE` nos três, inclusive na `api`, quando a lista não tiver `pt-br`.
- [ ] Deploy novo dos três. As duas variáveis entram no build.
- [ ] Reenviar o `sitemap.xml` no Search Console se um idioma já indexado foi desligado.


### 31. Resumo semanal do produto — só se o fork liga

Numerado depois dos demais pelo mesmo motivo do item 12. O `apps/api/vercel.json` agenda
`GET /cron/weekly-digest` todo dia às 11h UTC. Sem destinatários a rota responde 200 e nada sai, então o fork que
não usa não acumula falha no painel. Passo a passo em [`FORKING.md`](FORKING.md), "Ligar o resumo semanal".

- [ ] `WEEKLY_DIGEST_RECIPIENTS` na `apps/api` da Vercel, até 5 endereços.
- [ ] `CRON_SECRET`, item 3 (domínio verificado na Resend) e `NEXT_PUBLIC_APP_URL` na `apps/api`.
- [ ] `NEXT_PUBLIC_DEFAULT_LOCALE` na `apps/api`, se o produto não é em português.
- [ ] Destinatários registrados no registro 4 da [`ROPA.md`](ROPA.md).
- [ ] Conferir por `curl` depois do deploy: sem cabeçalho, `401 CRON_UNAUTHORIZED`; com o segredo, `200` com
      `{ "data": { "enabled": true, "week", "sent", "failed", "skipped" } }`. A primeira chamada envia de
      verdade. Conferir também o cron no painel da Vercel.

Nenhum índice e nenhuma regra nova do Firestore: a coleção `weeklyDigest` fica fechada ao cliente pela negação
padrão. ⛔ A entrega numa caixa de entrada real, a inversão de cores de cada cliente de e-mail no modo escuro e o
disparo pela Vercel não rodaram em nenhum ambiente.

---

## ⚠️ Fortemente recomendados

Não impedem o deploy. Cada um é uma conta que chega depois.

### 8. `ARCJET_KEY`

- [ ] Definida em produção, com o prefixo `ajkey_`

Sem ela o `@repo/security` degrada para **no-op** e a API avisa uma vez, no boot. O pedido de redefinição de
senha, o link de acesso e o reenvio de verificação continuam com o teto por conta (60 segundos entre envios,
5 por hora e 20 em 24 horas por tipo, [`SECURITY.md`](SECURITY.md), "Links de acesso por e-mail"), mas ficam
sem limite por IP. Um script que conheça muitos endereços ainda manda, a cada conta, até 20 e-mails de
redefinição por janela de 24 horas, e outros 20 de link de acesso se o fork ligou essa opção. O reenvio de
verificação exige sessão. A fatura do provedor é do fork.

O formulário de contato (`POST /contact`) entra na mesma conta. A rota é pública e cada envio aceito vai para
a caixa de suporte do fork; sem a chave, qualquer script enche essa caixa e gasta a cota da Resend.

O cadastro também fica sem trava. `POST /auth/sign-up` cria a conta pelo Admin SDK, que não passa pelo
limite do Firebase de 100 contas por hora por IP (esse limite vale para a criação pelo cliente). Sem
`ARCJET_KEY`, um script cria contas pela API até o Firebase recusar por cota do projeto.

O código de confirmação do cadastro não depende da chave: o intervalo de 60 segundos entre envios, os tetos de
5 envios por hora e 20 em 24 horas e as 5 tentativas por código moram no documento do desafio. A chave só soma o limite por
IP. Cada cadastro, porém, manda um e-mail com o código, então o cadastro sem trava também gasta cota da
Resend.

Uma chave sem o prefixo `ajkey_` tem efeito diferente em cada app. Na `api` ela conta como ausente: o limite
vira no-op e o boot registra um `console.error`, sem imprimir o valor. Em `app` e `web` o build falha em
"Collecting page data" com `Invalid environment variables`, e na Vercel o deploy anterior continua no ar.

Sem a chave, o no-op cobre também o orçamento padrão: todo `POST`, `PUT`, `PATCH` e `DELETE` da API fica sem
limite, não só as rotas de autenticação, e o aviso do boot diz isso.

- [ ] Medir num projeto Firebase real por quanto tempo valem o link de redefinição e o de acesso, e se um pedido
      novo invalida os anteriores. No emulador o link não expira e os antigos continuam valendo, então nada
      disso foi confirmado. Importa para quem teve o teto diário esgotado por um terceiro: só resta usar um link
      já recebido.
- [ ] Conferir o plano do Arcjet contra o volume novo

Com a chave, o orçamento padrão consulta o Arcjet em toda requisição mutável da API, além das 23 rotas da
lista estrita. A landing também passa a consultar o Arcjet em toda página que serve, para o bloqueio de bot
do proxy. A cota do plano gratuito não foi medida; confira no painel do Arcjet se as escritas do fork **e o
tráfego da landing** cabem nela antes de ligar a chave em produção.

- [ ] Depois de uma semana em produção, decidir o modo do Shield da API

Os dois orçamentos da API levam a regra `shield` do Arcjet em `DRY_RUN` (`API_SHIELD_MODE` em
`packages/security/index.ts`): ela registra no painel as requisições com padrão de ataque e não recusa nada.
Leia as decisões dessa semana no painel. Sem falso positivo em escrita legítima, troque a constante para
`"LIVE"` e faça o deploy; a recusa sai como `429 AUTH_RATE_LIMITED`. Com falso positivo, deixe em `DRY_RUN` e
registre o motivo aqui.

### 9. Branch protection na `main` e na `production`

- [ ] Criar a branch `production` a partir da `main` (`git push origin main:production`)
- [ ] Na Vercel, trocar a branch de produção dos três projetos de `main` para `production` (Settings →
      Environments → Production → Branch Tracking). **Faça antes de mergear o `vercel.json` que limita o
      deploy**: enquanto a Vercel publicar a `main`, nada mais vai ao ar
- [ ] Incluir as duas branches no mesmo ruleset

- [ ] Exigir os checks `verify`, `e2e`, `secrets` e `audit` do CI antes do merge
- [ ] Ligar, em Settings → Code security, Dependabot alerts, Dependabot security updates, secret scanning e
      push protection

O `.github/dependabot.yml` só cobre as atualizações de versão semanais. Os alertas e as atualizações de
segurança são configuração do repositório, e um fork nasce sem eles. `secrets` (Gitleaks sobre os commits
novos) e `audit` (`pnpm audit --prod --audit-level=high`) só aparecem na busca do ruleset depois de rodar
numa PR, como o `e2e`.

O CI **sinaliza e não bloqueia**: uma PR vermelha pode ser mergeada hoje (`gh api …/branches/main/protection`
→ **404**, rulesets → `[]`, remedido em 2026-09-24). Ligar exigindo os quatro checks acima fecha isto.
O `e2e` é o job da suíte Playwright; ele só aparece na busca do ruleset depois de ter rodado numa PR, e é
pulado (o que conta como sucesso) em PR que só mexe em documentação. `coverage` é informativo e não entra.
Passo a passo no runbook de [`docs/SETUP.md`](SETUP.md#runbook--branch-protection-ação-manual-no-github).

✅ **O segundo pré-requisito também caiu, e este item não tem mais nenhum.** A auditoria de 2026-09-19
acrescentou uma condição que não existia antes: exigir o check do CI com um teste instável no repositório
transformaria um defeito de milissegundo em merge bloqueado ao acaso, e a reação previsível seria desligar
a proteção de novo. O teste era
`apps/api/__tests__/baseRepository.test.ts:477`, que afirmava `created.updatedAt === created.createdAt`
enquanto o `create()` produzia os dois instantes com duas chamadas separadas a `new Date()`. Ele derrubou o
CI da PR #21 e estava latente desde a PR #4.

A PR #22 corrigiu: `apps/api/(shared)/repositories/base.repository.ts:151` agora usa um `const createdAt`
único para os dois carimbos. Reconferido no código em **2026-09-23**, com o `HEAD` em `03498ae`, e o estado
da proteção remedido no mesmo dia (`protection` → **404**, `rulesets` → `[]`, **22** PRs mergeadas).

Não há mais nada técnico entre hoje e ligar a proteção. O que falta é a decisão, e ela é do dono do
repositório.

✅ **O pré-requisito que segurava este item caiu.** Entre 2026-09-14 e 2026-09-15 este documento tratava o
`testTimeout` ausente como bloqueante — o gate tinha falhado de verdade, `app#test` estourando o teto de 5 s
do Vitest em `apps/app/__tests__/accountSecurityForm.test.tsx`, com taxa de falha observada de 1 em 2. A PR
**#13** declarou `testTimeout: 20_000` nas **9** configs que existiam então.

Remedido em **2026-09-30**, com o `HEAD` em `c7aa4d9` (PR #34 já mergeada), sem mudança de código no working
tree. Os números de tasks e arquivos abaixo são dessa medição. A contagem da suíte foi remedida depois, na
mesma data, depois da PR #35 e com os testes novos da `ARCJET_KEY` malformada:

| medição | comando | resultado |
|---------|---------|-----------|
| configs com `testTimeout` | `grep -rl testTimeout --include=vitest.config.* .` | **13 de 13** configs de workspace (`apps/api`, `apps/app`, `apps/e2e`, `apps/web`, `packages/analytics`, `packages/auth`, `packages/design-system`, `packages/email`, `packages/internationalization`, `packages/next-config`, `packages/payments`, `packages/security`, `packages/shared`); a de `packages/next-config` entrou em 2026-09-27, com a marca configurável, e a de `packages/design-system` na PR #32. O `vitest.config.mts` da raiz só agrega a cobertura e não roda teste |
| gate completo, sem cache | `pnpm turbo run lint typecheck test test:emulator --force`, com JDK 21 | ✅ **29/29 tasks** (as 28 de `lint typecheck test` mais `api#test:emulator`), 0 em cache, **1 min 6,3 s** |
| lint/format | `pnpm check` | **806 arquivos**, 0 correções |
| suíte | `pnpm turbo run test`, 13 tasks de teste | **2485 testes em 227 arquivos**. A suíte contra emulador (`api#test:emulator`, 170 testes em 4 arquivos) fica fora desta contagem: ela roda no `pnpm test` e no `verify`, com JDK 21 |

Distribuição da suíte, medida em 2026-09-25 com `--force`: `apps/api` 894 em 73 arquivos, `apps/app` 608 em
78, `@repo/email` 137 em 7, `@repo/auth` 101 em 8, `@repo/internationalization` 59 em 6, `@repo/shared` 44
em 4, `apps/web` 44 em 9, `@repo/analytics` 34 em 2, `@repo/security` 31 em 3, `@repo/payments` 22 em 4,
`apps/e2e` (Vitest) 16 em 2.

Dois destes números mudam a cada entrega. A PR #16 acrescentou o workspace `@repo/analytics` à suíte; a #17
somou 53 testes em 5 arquivos de paginação; a #18 somou 136 testes em 12 arquivos; a home do painel somou
49 testes em 6 arquivos e 18 arquivos ao alcance do `pnpm check`; a renovação de sessão somou 49 testes em
4 arquivos (2 em `packages/auth`, 2 em `apps/app`) e 6 arquivos ao `pnpm check`. Da PR #21 à #24, a suíte
foi de 1325 para 1615 testes e o `pnpm check`, de 607 para 666 arquivos; a PR #25 somou 202 testes em 16
arquivos e 33 arquivos ao `pnpm check`; a PR #32 somou 59 testes em 8 arquivos, 10 arquivos ao `pnpm check`
e a task `@repo/design-system#test`, que levou as tasks de 27 para 28 e as configs de 12 para 13; a PR #33
somou 156 testes em 6 arquivos e 14 arquivos ao `pnpm check`, e a #34 só trouxe documentação.
**Remedir antes de citar** — nenhum destes números é estável, nem a contagem de tasks e de configs, que
mudou na PR #32. Cada uma das oito últimas auditorias encontrou a contagem de testes e de arquivos defasada, sempre pelo mesmo mecanismo: eles
são medidos corretamente e invalidados pela entrega seguinte. Leia-os como "medido em tal data", nunca como
fato corrente.

O tempo do gate já foi medido em 1 min 30 s, 30,6 s, 1 min 16,6 s, 1 min 12,4 s, 1 min 2,7 s, 56,7 s, 47,8 s, 1 min 5,8 s e agora 1 min 6,3 s (esta última já com `test:emulator` na linha), com a
suíte sempre maior. A variação é contenção da máquina no momento, não ganho ou perda de suíte. Não use este número para
dimensionar CI.

O teste que estourava roda hoje em **1273 ms** dentro do arquivo de 3322 ms — folga de mais de 15× contra o
teto novo. Nada impede mais tornar o check `verify` obrigatório na `main`.

O que **continua** valendo do diagnóstico antigo: o teto do Vitest é medido sob contenção do turbo, e o
runner do GitHub é mais lento que uma máquina local. Um teste de componente que espere por interação e
passe a encostar em 20 s é sinal de problema no teste, não motivo para subir o teto de novo.

### 10. CSP bloqueante na `apps/web`

- [ ] Ler os relatos de violação e ligar `CSP_ENFORCEMENT_ENABLED` na landing

Na `apps/app` e na `apps/api` a CSP já bloqueia. Na landing ela só relata (`Content-Security-Policy-Report-Only`) até
`CSP_ENFORCEMENT_ENABLED="true"`. O navegador manda cada violação da landing e do painel para `POST /csp-reports`, na
API, que grava uma linha de log.

1. **Pré-requisitos.** `NEXT_PUBLIC_API_URL` preenchida no projeto da `web` e a origem da landing em `CORS_ORIGIN`.
   Sem a primeira, nenhum destino é anunciado. Sem a segunda, a API recusa o relato e grava
   `[security] blocked reason=origin path=/csp-reports`.
2. **Ler.** No log da API, filtre por `csp-violation`:

   ```
   [security] csp-violation directive=img-src blocked=https://img.example.net page=https://example.com/pt-br/invite disposition=report
   ```

   `directive` é a regra violada. `blocked` é a origem barrada, ou `inline`, `eval`, `data`, `blob` e afins. `page` é a
   página sem query, com `*` no lugar de cada trecho que não parece palavra. `disposition` diz se o navegador só
   relatou (`report`) ou bloqueou (`enforce`). Cada combinação de disposição, diretiva, origem barrada e app sai uma vez
   a cada 10 minutos por instância, então o número de linhas não é o número de violações. A linha
   `csp-violation-limit` avisa que chegaram mais combinações do que as 50 que cabem na janela.
3. **Provar que o canal funciona antes de confiar no silêncio.** Abra a landing publicada, rode
   `new Image().src = "https://example.org/x.png"` no console e ache a linha no log. O navegador pode demorar alguns
   minutos para enviar.
4. **Decidir.** Confira de quem é cada origem antes de incluí-la na política: qualquer pessoa pode enviar um relato
   falso. Uma extensão que injeta script sem se identificar aparece como `inline`.
5. **Virar a chave** depois de sete dias de tráfego real sem origem legítima nova, com o consentimento de analítica
   aceito em parte das visitas e sem linha `csp-violation-limit`, que indica relato descartado. Se a plataforma guarda o
   log por menos de sete dias (item 11), leia os relatos dentro da janela dela ou exporte o log. Defina
   `CSP_ENFORCEMENT_ENABLED="true"` na `web`, faça o deploy e percorra home, preços, contato, cadastro, login e blog.
6. **Voltar atrás:** esvazie a variável e faça o deploy.

### 11. Fechar o circuito de observabilidade

A API passou a carimbar `x-request-id` em toda resposta, a emitir log estruturado de uma linha e a expor
`/health/ready`, e envia erro de servidor e de tela a um coletor quando `SENTRY_DSN` existe. Isso cria a trilha; não
cria quem a vigia. Os três passos abertos abaixo são de console de provedor e nenhum deles é código — o
quarto, já resolvido, era.

- [ ] **Apontar o health check da plataforma para `/health/ready`.** `/health` responde enquanto o processo
      estiver de pé, mesmo com o Firestore fora do ar — serve como liveness e nada mais. Quem decide tirar
      uma instância de rotação precisa consultar `/health/ready`, que responde `503` quando o banco não
      atende em 2 segundos.
- [ ] **Definir `SENTRY_DSN` nos três projetos (`api`, `app`, `web`).** O envio já está no código: com a
      variável, todo erro que chega ao `onRequestError`, toda tela que quebra no navegador e toda falha de
      processamento do webhook de pagamento viram evento num coletor compatível com o Sentry. Sem ela, nada sai do processo e o erro fica só no
      stdout. Passos:
      1. Criar conta num coletor compatível (Sentry com plano gratuito, ou GlitchTip hospedado ou próprio)
         e um projeto. Um DSN serve aos três apps, porque o evento leva a tag `app`; um projeto por app
         também funciona.
      2. Definir `SENTRY_DSN` como variável de servidor (sem `NEXT_PUBLIC_`) nos três projetos da
         plataforma e fazer redeploy. Um valor preenchido que não é DSN desliga o envio, e a API avisa no
         boot. `app` e `web` leem a variável no build: ela precisa estar disponível ali, e trocar o valor
         pede deploy novo. O erro de navegador só chega ao coletor com a variável no front e na `api`. Só
         no front, a API grava `[request] client-failed` e nada sai; só na `api`, o navegador não envia.
      3. Criar a regra de alerta no coletor (e-mail ou Slack em issue nova). Sem ela o evento fica
         registrado e ninguém é avisado.
      4. Registrar região e DPA do coletor em [`SUBPROCESSORS.md`](SUBPROCESSORS.md), linha 10.
      5. Opcional: enviar os source maps no build (exige `sentry-cli`) para os frames apontarem para o
         código-fonte em vez do chunk compilado.

      O evento de servidor leva tipo do erro, frames, método, caminho sem query, `x-request-id`, `digest` e
      nome do app. A mensagem do erro não vai, porque pode carregar dado pessoal: ela fica no log da
      plataforma, e o `x-request-id` liga um ao outro. O evento de navegador leva app, página com ids
      mascarados, tipo e frames. Cada instância da API envia a mesma falha de navegador uma vez a cada 10
      minutos, então a contagem de eventos não é número de pessoas afetadas. Se o coletor tiver limite
      por chave, configure: a rota é pública e o relato é falsificável.
- [ ] **Conferir a retenção de log da plataforma de deploy.** No free tier a janela costuma ser curta o
      bastante para servir a um incidente em andamento e não a um post-mortem do dia seguinte. O número
      exato precisa ser lido no painel do provedor.

      **Há um piso normativo no Brasil, e ele vale para o log de acesso, não para a trilha de auditoria.**
      Provedor de aplicações de internet constituído como pessoa jurídica com fins econômicos deve guardar
      os registros de acesso a aplicações por **6 meses** (Marco Civil, Lei 12.965/2014, art. 15). Registro
      de acesso a aplicação é a data e a hora de uso a partir de um determinado IP (art. 5º, VIII), e desde
      o Decreto 12.975/2026 o IP guardado precisa incluir a porta lógica de origem.

      Três distinções que costumam ser confundidas: o art. 13 (1 ano) é **registro de conexão**, obrigação
      de provedor de acesso, não sua; a **trilha de auditoria** de `/admin/audit` é registro de ação de
      negócio e não tem prazo legal (§1.3); e o log de acesso é responsabilidade de **infra**, resolvida na
      retenção do bucket do provedor, não em código da aplicação. No GCP, o bucket `_Default` retém 30
      dias, insuficiente para os 6 meses.
- [x] ~~**Decidir o destino do cron órfão.**~~ Resolvido em **2026-09-16**: o bloco `crons` de
      `apps/api/vercel.json` agendava `/cron/keep-alive` às 01:00 e a rota nunca existiu — nem no commit
      que introduziu o agendamento (`665a4cc`), nem em nenhum outro. A entrada foi removida. Apontá-la
      para `/health` chegou a ser considerado e foi descartado: um ping diário não mantém uma função
      serverless aquecida, então a chamada existiria só para justificar a linha.

### 13. Marca do produto

- [ ] `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_LOGO_URL` e `NEXT_PUBLIC_APP_SUPPORT_EMAIL` definidas nos
      projetos `app`, `web` e `api` da Vercel, seguidas de um deploy novo de cada um
- [ ] Logo hospedado numa URL `https` pública e estável, num CDN ou bucket com leitura pública (a web não
      serve arquivo solto: o proxy dela redireciona para o prefixo de idioma todo caminho sem ele)
- [ ] Ícones do app (`apps/app/app/`) e da web (`apps/web/app/[locale]/`) trocados pelos do produto

Sem as variáveis, o produto sobe normalmente e o cliente vê `next-boilerplate` no painel, na landing, no
título da aba e nos e-mails. Sem `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, o formulário de contato da landing mostra
o canal como indisponível e a API recusa o envio com `CONTACT_UNAVAILABLE`: é essa caixa que recebe as
mensagens, e alguém precisa lê-la, porque o core não guarda cópia. As variáveis são `NEXT_PUBLIC_*`, então
defini-las sem refazer o deploy não muda nada. Passo a passo em [`FORKING.md`](FORKING.md), passo 1.

### 14. Documentos de conformidade

- [ ] Registro de operações completo nas lacunas `[FORK]`: [`ROPA.md`](ROPA.md)
- [ ] Papéis do runbook preenchidos e o runbook lido por quem decide: [`INCIDENT-RESPONSE.md`](INCIDENT-RESPONSE.md)
- [ ] Lista de subprocessadores cortada para as integrações que o fork liga, e o DPA de cada uma aceito na conta do provedor: [`SUBPROCESSORS.md`](SUBPROCESSORS.md)
- [ ] Backup decidido (Blaze com agendamento, ou operação sem backup registrada no `ROPA.md`) e uma restauração testada: [`BACKUP.md`](BACKUP.md)

São obrigações de quem opera o fork, não recursos do produto: a LGPD cobra o registro de operações (art.
37) e a comunicação de incidente (art. 48, regulamentado pela Res. CD/ANPD 15/2024), e nenhum teste deste repositório confere nada
disso. O boilerplate entrega os quatro modelos preenchidos com o que o código faz; o preenchimento e a
decisão jurídica são do fork. `grep -n "\[FORK\]" docs/*.md` lista o que falta.

Dois achados dos modelos pedem atenção antes do primeiro cliente: o DPA da Vercel só vale nos planos Pro e
Enterprise, e no plano Spark do Firebase o Firestore não tem backup de nenhum tipo.

### 17. Restringir as chaves do Firebase

- [ ] Chave do navegador (`NEXT_PUBLIC_FIREBASE_API_KEY`) com restrição por referenciador HTTP
      (`https://<landing>/*`, `https://<painel>/*`, `https://<projeto>.firebaseapp.com/*`) e restrição de API
      (Identity Toolkit API, Token Service API e o que mais o produto usar no cliente)
- [ ] Chave separada para `FIREBASE_WEB_API_KEY`, só com restrição de API

A chave do navegador é pública por desenho, e o Firebase só a trata como "não secreta" quando está
restrita. Sem restrição, qualquer pessoa a usa de qualquer lugar contra qualquer API ligada no projeto. A
chave do servidor não pode ter restrição de referenciador, porque a API chama o Identity Toolkit sem o
cabeçalho `Referer`: com a mesma chave das duas formas, a redefinição de senha e a verificação de e-mail
quebram. Onde clicar: Google Cloud Console → APIs e serviços → Credenciais
([`FORKING.md`](FORKING.md), §4, passo 8).

Como verificar, sem `Referer`:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'Content-Type: application/json' -d '{}' \
  "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=<CHAVE_DO_NAVEGADOR>"
```

A chave restrita responde **403**. Uma resposta **400** quer dizer que ela aceita chamada de qualquer origem.
Depois, confira que o login continua funcionando no domínio de produção. Detalhe na
[etapa de entrega](delivery/02-infra-hardening.md), item 2.3.

### 18. Imagem de compartilhamento e indexação

- [ ] `NEXT_PUBLIC_WEB_URL` definida no projeto `web` da Vercel com o domínio público da landing
- [ ] A landing publicada conferida num validador de Open Graph (opengraph.xyz, Sharing Debugger da Meta,
      Post Inspector do LinkedIn)
- [ ] O cabeçalho `x-robots-tag: noindex` conferido numa preview da landing
- [ ] Se o fork já esteve no ar antes, remoção das URLs do painel e da API pedida no Google Search Console

A imagem que aparece quando alguém cola o link da landing é gerada no build a partir da marca (nome, logo ou
monograma e a frase da home, em cada idioma). A `og:image` é uma URL absoluta montada com
`NEXT_PUBLIC_WEB_URL`. Sem a variável, ela aponta para `localhost` e o cartão sai sem imagem em toda rede
social. O validador é o único jeito de ver o cartão como as redes veem, e exige o domínio público. Ao trocar
a marca depois, peça uma nova coleta no validador, porque a URL da imagem não muda e as redes guardam a
versão antiga em cache.

O painel (`app`) e a API mandam `x-robots-tag: noindex` em toda resposta. A landing não manda, de propósito,
para continuar indexável em produção. Por isso a preview da landing depende da Vercel para ficar fora do
índice. Confira com `curl -sI <URL da preview> | grep -i x-robots-tag`; se não vier nada, proteja as
previews no projeto da Vercel (Deployment Protection). O `noindex` só tira do índice o que o Google voltar a
visitar, então URLs do painel indexadas antes desta mudança podem levar semanas para sair sem o pedido de
remoção no Search Console.

Como verificar: `curl -s https://<landing>/pt-br | grep -o '<meta property="og:image"[^>]*>'` mostra a URL
no domínio de produção, e abri-la responde um PNG de 1200 × 630.

### 19. Eventos de conversão no GA4 — só se o fork usa Google Analytics

- [ ] Propriedade GA4 criada e o id dela (`G-…`) em `NEXT_PUBLIC_GA_MEASUREMENT_ID` nos projetos `web` e
      `app` da Vercel, em produção
- [ ] `sign_up` e `generate_lead` recebidos pelo menos uma vez e marcados como eventos principais (key
      events) na propriedade
- [ ] Se o fork vende (modo `subscription` com a Stripe configurada): `begin_checkout` e `purchase`
      recebidos, `purchase` marcado como evento principal (o GA4 costuma trazê-lo marcado; confira) e uma
      compra de teste conferida no DebugView com `transaction_id`, `value` e `currency`
- [ ] Eventos de conversão do próprio produto, se o fork criou algum, marcados da mesma forma

O core já dispara os dois eventos, e só com o consentimento do visitante: `sign_up` (parâmetro `method`,
`email` ou `google`) quando uma conta é criada pela app ou pela landing, e `generate_lead` quando a API aceita
uma mensagem do formulário de contato. Com a cobrança ligada, saem mais dois: `begin_checkout` quando a
sessão de checkout da Stripe é criada e `purchase` quando a volta do checkout confirma o pagamento (detalhes
em [`PAYMENTS.md`](PAYMENTS.md), "Métricas do funil"). O que falta é do lado do Google. Sem marcar os eventos como
principais, o GA4 os guarda como eventos comuns, e os relatórios de conversão e as campanhas não os
enxergam. É o passo 4 do item 3.8 da [etapa de entrega](delivery/03-product-quality.md).

**Passo a passo.**

1. Em [analytics.google.com](https://analytics.google.com): Administrador → Criar → Propriedade, depois um
   fluxo de dados **Web** com o domínio da landing. O id do fluxo é o `G-…`.
2. Na Vercel, em cada um dos dois projetos (`web` e `app`): Settings → Environment Variables →
   `NEXT_PUBLIC_GA_MEASUREMENT_ID` = `G-…` em Production. A variável é embutida no build, então faça um novo
   deploy depois de salvar.
3. Gere um evento de cada: aceite o banner de cookies, crie uma conta de teste e envie uma mensagem pelo
   formulário de contato (este exige o item 3 e `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, senão o formulário nem
   aparece).
4. No GA4: Administrador → Exibição de dados → Eventos. Quando `sign_up` e `generate_lead` aparecerem na
   lista, o que pode levar horas, ligue "Marcar como evento principal" em cada um. Para não esperar, crie
   os dois pelo nome em Administrador → Exibição de dados → Eventos principais → Novo evento principal,
   digitando o nome exato.

**O que acontece sem configurar.** Nada quebra. Sem `NEXT_PUBLIC_GA_MEASUREMENT_ID`, ou com o valor vazio que
o `.env.example` publica, ou sem o prefixo `G-`, a variável é descartada (`packages/analytics/keys.ts`): fora
da Vercel o banner nem aparece, o `useAnalyticsEvent()` não faz nada, e cadastro e contato funcionam como
antes. Na Vercel sem o id, o banner aparece por causa do Vercel Analytics, mas nenhum evento sai, porque não
há tag do Google para recebê-lo. Com o id configurado e os eventos sem marcar, eles chegam, mas não contam
como conversão.

**Como verificar.** No navegador, com o app servindo e o banner aceito, faça a ação e leia a fila no console:

```js
JSON.stringify(window.dataLayer.map((entry) => Array.from(entry)))
// [..., ["event","sign_up",{"method":"email"}]]
```

Para a compra, assine um plano com o cartão de teste `4242 4242 4242 4242` (exige `stripe listen` ou o
webhook de staging) e leia a fila na página de volta, `/account?tab=billing&checkout=success`: deve haver um
`["event","purchase",{"transaction_id":"cs_test_…","value":…,"currency":"BRL",…}]`. Recarregar a página não
gera um segundo. O `begin_checkout` sai logo antes da navegação para a Stripe, que zera a fila; para ele,
use o DebugView.

Recusando o banner, a entrada não aparece. O cadastro na app termina num carregamento completo da página,
que zera a fila: ali, confira pelo DebugView do GA4. Na propriedade, Relatórios → Tempo real mostra os
eventos chegando, e Administrador → Eventos mostra a chave "evento principal" ligada nos dois.

---

### 28. Provar o `vercel:provision` numa conta real — só se o fork usa o comando

O comando foi testado só com respostas simuladas da API. **Ele ainda não rodou contra uma conta real da
Vercel**, e a documentação da API não responde tudo. Na primeira vez:

- [ ] Criar um token com acesso ao time e validade curta, e revogá-lo depois do uso.
- [ ] Instalar o aplicativo da Vercel no GitHub e liberar o repositório do fork.
- [ ] Rodar `--apply` numa conta sem os projetos e conferir os três: pasta raiz, repositório e Node 22.
- [ ] Rodar de novo com um valor trocado: o valor muda e nenhum projeto se duplica.
- [ ] Conferir no painel que os segredos aparecem como Secret e só nos projetos que os usam.
- [ ] Conferir o que acontece com uma variável que já valia para Production e Preview juntas.
- [ ] Fazer o primeiro deploy da `api` com a chave privada enviada pelo comando.
- [ ] No `single`, conferir que a URL mostrada por `--only=app` abre o painel.

Passo a passo: [`FORKING.md`](FORKING.md#6-vercel).

### 29. Conferir o produto publicado com o comando

- [ ] `pnpm --silent run production:smoke` rodado contra os endereços publicados, com `--firebase-project` e
      `--firebase-key`, depois do deploy

O comando está em [`delivery/README.md`](delivery/README.md#conferência-do-produto-no-ar). Ele foi medido contra os três
apps em `localhost`. Falta ver, num produto publicado, se a Arcjet deixa as requisições dele passarem, se o
redirecionamento para HTTPS aparece como aprovado e se a recusa do Firestore de produção é reconhecida como vinda das
regras. Item que sair como não verificado se confere pelo roteiro antes da entrega.

---

## 🧹 Higiene

### Declaração — até onde a exclusão de conta alcança

Não é pendência de configuração: é o que o fork precisa saber antes de prometer ao titular que a conta
some inteira.

`runAccountErasure` (`apps/api/(shared)/lib/account-erasure.ts`) roda os passos nomeados e devolve o
estado de cada um (contados no `STEPS_AFTER_BILLING` do arquivo, mais o `billing`, em 2026-10-22). Oito
apagam de verdade no boilerplate como ele vem: os registros de `entity` da organização de casa do titular e
os dele ainda sem carimbo de organização (`entities`), o vínculo dele, os vínculos, os convites e o documento da
organização de casa e os convites enviados ao e-mail dele, e apagam o e-mail dele dos convites que enviou por outra organização (`organization`), os rótulos pessoais na trilha de auditoria (`auditTrail`), os registros de
sessão (`sessions`), as notificações do sino (`notifications`), os envios de feedback (`feedback`), o documento de perfil e os links de descadastro de e-mail
(`profile`) e a conta no
Firebase Auth (`authAccount`), que é o que libera o e-mail para um novo cadastro. Os outros dois dependem de
infra do fork:

| Passo | Estado no boilerplate | O que destrava |
|---|---|---|
| `billing` | Roda **primeiro**. Antes de tudo completa as desistências com reembolso em aberto; se não conseguir, para como uma falha de cancelamento. `skipped: no-subscription` para quem não tem assinatura viva nem `incomplete`; com assinatura viva ou `incomplete` (um boleto compensado depois a ativaria), cancela na Stripe (imediato, sem reembolso proporcional) e reporta `done`. | Configurar a Stripe (item 12). Se o cancelamento falhar, ou se a Stripe estiver desligada e o perfil tiver assinatura viva gravada, o expurgo **para antes de apagar qualquer coisa**: os outros passos saem como `skipped: billing-failed` e a rota responde 503 `ACCOUNT_DELETION_BILLING_FAILED`. Apagar o perfil com a assinatura ativa deixaria a pessoa sendo cobrada sem vínculo para descobrir de quem é a assinatura. O cliente Stripe (e-mail e histórico de faturas) **continua** na Stripe: apagá-lo é decisão fiscal e jurídica de cada fork. As coleções `paidInvoice` e `subscriptionActivation` também ficam: guardam só ids da Stripe, valor, moeda e datas, sem perfil, nome ou e-mail. Depois do expurgo, a contratação aparece na home do admin como "Usuário removido" e o valor pago continua na receita. |
| `storage` | `skipped: storage-not-configured` | Ativar o Cloud Storage (item 6). Sem bucket não existe objeto para apagar. Com bucket, varre o prefixo pessoal (`uploads/<profileId>/`) e o da organização de casa (`uploads/org-<organizationId>/`), anexos e pendentes incluídos. |

**O que fica com a organização.** Os registros que o titular criou como membro da organização de outra pessoa
ficam lá, com as fotos: são dados daquela organização, e o `userId` deles passa a apontar para um perfil que não
existe mais. O dono de uma organização que ainda tem outros membros não exclui a conta: a rota recusa com
`409 ACCOUNT_DELETION_ORGANIZATION_HAS_MEMBERS` antes de pedir a senha. Antes, ele transfere a propriedade a um
membro ou remove os membros. Quem é dono de mais de uma organização (a de casa e uma recebida por transferência)
perde todas na exclusão, e a recusa vale se qualquer uma delas tiver membro vivo.

O relatório inteiro vai para o log estruturado como `[account] erasure-step`, uma linha por passo,
correlacionada por `requestId`, com nome do passo, estado e contagem — nunca valores. Ele não volta na
resposta: quem pediu a exclusão não precisa da operação, e a resposta é `{ "confirmed": true }`.

**A exclusão não tem janela de arrependimento.** É imediata e irreversível, e sem backup do Firestore não
há de onde restaurar. Com o backup agendado ligado ([`BACKUP.md`](BACKUP.md)), o perfil e os registros
apagados ficam nos backups até o fim da retenção deles, e esse prazo entra no que se declara ao titular.

### Pendência — no modo `simple` o titular não alcança a aba de privacidade

**Fechada em 2026-09-25 e sem premissa desde 2026-12-17.** A pendência partia de que o modo `simple` restringia o
painel comum a administradores. Isso nunca existiu no código, e a tabela do `docs/AUTH-SSO.md` que descrevia essa
restrição foi removida quando o `NEXT_PUBLIC_APP_LAYOUT` entrou. Hoje `NEXT_PUBLIC_PRODUCT_MODE=simple` só esconde a
cobrança (`packages/next-config/product-mode.ts`), e o usuário comum alcança a aba de privacidade em qualquer modo.
Nos dois layouts, `split` e `single`, a aba fica em `/{locale}/account?tab=privacy`.

Reabra só se algum modo voltar a tirar o usuário comum do painel. Nesse caso, as saídas são: levar a aba de
privacidade para uma rota fora do painel, exigir que o fork publique um `NEXT_PUBLIC_PRIVACY_CONTACT` monitorado,
ou declarar que o modo atende só uso interno.

### Declaração — por quanto tempo uma sessão pode ser renovada

`SESSION_ABSOLUTE_MAX_AGE_DAYS` (nos `.env.example` da `apps/app` e da `apps/web`) define o teto absoluto
da sessão, contado a partir do login original. Vazia ou ausente, vale **30 dias**; o valor é grampeado
entre a vida do cookie e **90 dias** (`packages/auth/session.ts:28-29`, `:97-108`). Nada quebra se o fork
não definir: ele só herda uma política de sessão que talvez nunca tenha lido.

**O teto pode ser ultrapassado por até metade da vida do cookie.** A renovação só é tentada depois de o
cookie cumprir metade da vida (`session.ts:30`, `:138-140`), e é nessa tentativa que o teto é conferido (`:155`).
Com os padrões (cookie de 5 dias, teto de 30), uma sessão pode seguir válida até cerca de 32,5 dias depois
do login: ela não é renovada além do teto, mas o último cookie emitido vive até expirar sozinho. Conferir o
teto a cada navegação custaria uma chamada ao provedor em toda requisição, e por isso ficou assim de
propósito.

**Como decidir:** se o produto precisa de um corte rígido (conta compartilhada, dado sensível), reduza
`SESSION_COOKIE_MAX_AGE_DAYS` junto com o teto, porque a folga é proporcional à vida do cookie.

### Declaração — o que encerrar uma sessão pela lista não corta

Não é pendência que bloqueie deploy: é o limite do que a lista de sessões da aba Segurança garante.

O Firebase só revoga refresh token da conta inteira (`revokeRefreshTokens`), nunca de uma sessão. Por isso,
encerrar uma sessão ou "todas as outras" grava a recusa na coleção `session`, e a API passa a recusar a
credencial daquela sessão, por ID token ou por cookie. O aparelho encerrado perde a API e o cookie, mas
**continua com um refresh token válido no Firebase**: consegue emitir ID tokens e chamar o Identity Toolkit
direto com a chave pública. Firestore e Storage negam todo cliente (`firestore.rules`, `storage.rules`), e
trocar senha, e-mail ou excluir a conta pelo Identity Toolkit exige login recente, ou seja, a senha. Para
cortar também no Firebase, o titular usa "Sair de todos os dispositivos" ou troca a senha.

O botão "Sair" passou a encerrar só a sessão do navegador atual. Fork que queira o comportamento antigo
(sair de todos) chama `POST /account/sessions/revoke` antes do `signOut`.

**Paridade de `SESSION_ABSOLUTE_MAX_AGE_DAYS`.** A API lê a mesma variável para esconder da lista as sessões
além do teto absoluto. Se o fork mudou o valor na `apps/app` e na `apps/web`, precisa repetir o valor na
`apps/api` (está no `.env.example` dela). Sem isso, a lista esconde sessões ainda vivas ou mostra sessões já
vencidas, conforme o lado para que o valor mudou.

**Não configure TTL na coleção `session`.** Apagar o documento de uma sessão encerrada a faria voltar a
valer para um cliente Firebase que ainda tem o refresh token. Os documentos saem na exclusão da conta.

### Declaração — o campo `lastAccessAt` do perfil

Não é pendência: é o que o fork precisa saber sobre um dado pessoal que ele herda ligado.

**Para que serve.** Medir uso do produto para operar a base — identificar conta parada, decidir contato.
Dois consumidores hoje: a listagem do admin, que mostra o instante por pessoa, e o bloco de atividade da
home do admin, que só publica contagens agregadas. Nada de perfilamento, nada de decisão automatizada.

**O que o campo guarda.** Data e hora, e só. Sem IP, sem user-agent, sem dispositivo, sem localização.
Isso importa juridicamente: o Marco Civil (art. 5º, VIII) define registro de acesso como data e hora de
uso **a partir de um determinado endereço IP**, então o prazo de 6 meses do art. 15 não alcança este
campo. Vale o regime finalístico da LGPD (arts. 15, 16 e 6º, III), sem prazo fixo, com o Decreto
8.771/2016 (art. 13, § 2º) mandando reter o mínimo.

**Retenção.** Enquanto a conta existir. O campo é estado atual, não série histórica: cada gravação
substitui a anterior, e não há segundo lugar guardando o valor antigo.

**Onde ele mora.** Chave de primeiro nível no documento da coleção `user`. Sem coleção própria, sem
subcoleção, sem espelho na trilha de auditoria, sem derivado gravado. Um export do documento de perfil
já leva o campo junto; uma exclusão do documento já o apaga.

**O que é verdade, e por qual caminho.** São dois sentidos de "excluir", e eles não fazem a mesma coisa.
A exclusão pedida pelo titular (`POST /account/deletion`, aba Privacidade de `/account`) apaga o documento
de perfil de fato, e o `lastAccessAt` vai junto. O `DELETE /users/[id]` do admin continua sendo soft
delete: carimba `deletedAt` e mantém o documento, com o campo dentro. Um fork que prometa "apagamos seu
último acesso ao excluir a conta" acerta sobre o primeiro caminho e erra sobre o segundo.

**Precisão.** `ACTIVITY_WINDOW_MINUTES` vale **15**, em
`apps/api/(shared)/lib/activity-windows.ts`. Esse número é o erro máximo do campo: o valor exibido pode
estar até 15 minutos atrás do acesso real. Qualquer métrica derivada herda essa precisão. Um fork que
precise de mais resolução paga em escritas no Firestore.

**Custo de escrita.** Uma escrita por usuário por janela no caso normal. Requisições simultâneas do mesmo
usuário que cheguem antes da primeira escrita da janela leem o perfil ainda sem carimbo e gravam cada uma
— o desenho não usa transação, então o piso é uma escrita por janela e o teto é o paralelismo do momento.
Medido em 2026-09-17 contra o emulador: 110 requisições autenticadas em duas janelas produziram 3
escritas, das quais 2 vieram de um par concorrente na abertura da primeira janela.

### Declaração — o que a política de senha não alcança

Não é pendência que bloqueie deploy: é o limite do que o boilerplate garante sem custo.

A regra de 8 a 1024 caracteres vale em toda rota da `apps/api` que define senha. Os formulários das duas
front-ends aplicam o mínimo de 8 antes de enviar; o teto de 1024 só a API confere. O cadastro pelo produto
passa por `POST /auth/sign-up`, então a regra vale ali também.

**O caminho que fica aberto.** A chave web do Firebase é pública por desenho. Quem chamar
`identitytoolkit.googleapis.com/v1/accounts:signUp?key=<chave>` direto, fora do produto, ainda cria conta
com senha de 6 ou 7 caracteres, porque o mínimo do Firebase é 6. O prejuízo fica com quem faz isso: é a
própria conta dele que nasce com senha fraca. As contas criadas antes da política também podem ter senha de
6 ou 7, e o login continua aceitando essas senhas; o servidor não sabe o tamanho delas e não força troca.

A recusa de senha comum ou vazada também vive só na API. A chamada direta a `accounts:signUp`, ou `updatePassword` feito por quem já tem sessão, grava a senha sem passar por ela. Contas criadas antes continuam com a senha que têm, porque o login não a confere.

**Como fechar, se o fork precisar.** As duas saídas exigem o upgrade para Firebase Authentication with
Identity Platform:

1. Password policy em modo `ENFORCE` com mínimo 8, aplicada pelo próprio Firebase a qualquer cliente.
2. Desligar o cadastro pelo cliente, e aí só o Admin SDK (a rota da API) cria conta.

O upgrade impõe teto de 3.000 usuários ativos por dia no plano Spark, ou exige cartão no Blaze (50 mil MAU
sem custo, depois US$ 0,0025 a 0,0055 por MAU, segundo `firebase.google.com/docs/auth`, consultado em
2026-09-26).

**Como verificar:** com a política ligada, a chamada REST acima com senha de 7 caracteres tem de ser
recusada em vez de criar a conta.

### Declaração — o que o vínculo de métodos de login não alcança

Não é pendência que bloqueie deploy: é o limite do que a aba Segurança garante sem custo.

Na tela, definir a primeira senha passa pela API, que exige um login dos últimos 5 minutos por um provedor
social já vinculado à conta (Google, GitHub ou Microsoft), aplica a política de senha, encerra as sessões e
grava `account.password.set` na trilha. Desvincular também passa pela API, que recusa o último método.
Vincular um provedor social acontece no navegador, e a API só grava o evento depois que o Firebase lista o
provedor na conta.

**O caminho que fica aberto.** O SDK do Firebase no cliente oferece `linkWithCredential`, `linkWithPopup` e
`updatePassword` a quem tem um ID token da conta (para operações sensíveis o Firebase pode pedir um login
recente, que a própria pessoa consegue fazer). Quem tem a sessão aberta consegue, fora do produto,
ligar um Google ou uma senha à conta sem passar pela API: sem a janela de 5 minutos, sem a política de senha
e sem evento na trilha. É a mesma classe de limite da política de senha acima. O Firebase não oferece gancho
de servidor no vínculo do plano gratuito. Se as blocking functions do Identity Platform cobrem o vínculo,
ninguém verificou.

O que é feito por esse caminho também não gera o aviso de segurança por e-mail, que sai das rotas da API.
O mesmo vale para o vínculo que o Firebase cria sozinho no primeiro login social de uma conta existente.

**Configuração que o fork decide.** O "User account linking" do projeto (uma conta por e-mail ou uma por
provedor) muda o que acontece no primeiro login com Google de uma conta com senha. Explicação em
[`FORKING.md`](FORKING.md), §4, passo 3.

**Como verificar o fluxo da tela num projeto real:** o popup do Google só abre em domínio autorizado
(Authentication → Settings → Authorized domains). Num domínio fora da lista, "Vincular conta Google" e
"Definir senha" mostram a mensagem traduzida de `auth/unauthorized-domain`, e nenhuma rota responde 500.

- [ ] **Contas de QA acumuladas** no projeto Firebase de desenvolvimento (`next-boilerplate-576d0`).
      Todas `example.com`, sem PII real e sem senha em arquivo. Limpar em Authentication **e** o doc `user`
      no Firestore. Nenhuma existe no projeto de produção; a limpeza é para o ambiente de dev não virar
      lixão.
      - Ciclos anteriores: `qa-admin@`, `qa-common@`, `qa-review-common@`, `qa-ci-admin@`,
        `qa-review-ci@`, `qa-common-ci@`, `qa-api-hardening@`, `review-api-hardening@` e as descartáveis da
        recuperação de senha.
      - Da PR #11 (`file-upload-storage`): `qa-test-upload@`, `qa-test-upload-b@`.
      - **Da PR #12 (`account-settings`) — 5 contas, acrescentadas na auditoria de 2026-09-15 porque a
        entrega não as registrou aqui:** `rv-a@`, `rv-b@` (criadas pelo `/review`),
        `qa-account-settings-a@`, `qa-account-settings-b@`, `qa-account-settings-b2@` (criadas pelo
        `/test`). ⚠️ `qa-account-settings-b@` ficou **inutilizável** — a senha não foi registrada e o
        `sign-in` devolve 500; apagar em vez de tentar reusar.

      - **Da PR #13 (`firebase-emulator-seed`): nenhuma.** Conferido na auditoria de 2026-09-16 contra
        `docs/features/firebase-emulator-seed/test/report.md:131-135`: as contas do ciclo
        (`admin@`, `user@`, `user2@`, `qa-emulator-seed@`) existiram **só no emulador** e morreram com o
        processo; `qa-trap@` nunca chegou a ser criada, porque a trava de
        `apps/api/scripts/emulatorTarget.mjs` recusou antes da escrita. É o primeiro ciclo que não engorda
        esta lista, e é exatamente o efeito que a PR #13 existia para produzir.
      - **Da PR #14:** nenhuma — a PR não tocou em código de aplicação.
      - **Do ciclo `observability-logging`: nenhuma.** `qa-observability@example.com` aparece nos
        formulários do `/develop` e do `/review`, mas nenhuma conta com esse endereço chegou a existir: o
        `/forgot-password` para no `EMAIL_NOT_CONFIGURED` antes de consultar o Authentication, e as
        tentativas de `sign-in` falharam por credencial inválida. Nada a apagar.
      - **Da tarefa `disabled-account-revocation`: nenhuma sobrou.** O `/test` de 2026-09-30 criou
        `qa-disabled-revocation@example.com` pelo `POST /auth/sign-up`, desativou e reativou a conta, e
        apagou no fim o usuário do Authentication, o doc `user` e os 2 eventos `auditEvent` que o `PUT`
        gravou. Usou `qa-admin@` como ator por token customizado, sem senha; ela continua existindo e
        ganhou só um `lastAccessAt` novo.

      > **Padrão a corrigir no processo, não na lista:** esta seção é atualizada por quem entrega, e em
      > 2026-09-15 a entrega anterior não a atualizou. Foram **15 contas** acumuladas em 12 PRs, todas
      > anteriores ao emulador. Se o `/review` e o `/test` não escreverem aqui, a auditoria descobre tarde
      > — e descobriu. Com o emulador como caminho local padrão, a tendência é a lista parar de crescer.
- [ ] **Branches mergeadas ainda vivas no remoto** — as PRs são mergeadas por squash e as branches ficam.

---

## Passo manual que não é pendência, é rotina

Quem for a produção pela primeira vez deve conferir, na ordem: **service account** → **build passa** →
**`CORS_ORIGIN`** → **deploy da API** → **publicar as rules** → **domínio de e-mail** → **ciclo real de
recuperação de senha** → **storage, se o fork usa upload**. Os quatro últimos são os que ninguém lembra, e
são os que o usuário final sente. Depois disso, a restauração do backup é testada na frequência que o fork
anotou em [`BACKUP.md`](BACKUP.md): backup que nunca foi restaurado não conta como backup.

Referências: [`SETUP.md`](SETUP.md) (variáveis, uma a uma) · [`SECURITY.md`](SECURITY.md) (postura e
comandos) · [`ARCHITECTURE.md`](ARCHITECTURE.md).

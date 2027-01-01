# Critérios de Aceite (Checklist)

Status: ✅ aprovado · ❌ reprovado · 🔒 não verificado. A medição de cada item está em [`report.md`](report.md).

Os critérios de autorização, ownership, modo de produto, idiomas, tema e responsivo não se aplicam. A entrega só tem
testes e documentação, sem rota, tela ou texto de interface.

- [x] ✅ **Remover um índice em uso reprova a suíte e nomeia a consulta**
  Apagar de `firestore.indexes.json` qualquer um dos 15 índices faz `firestoreIndexes.test.ts` falhar. A mensagem traz
  `repositorio.metodo` e um bloco JSON pronto para colar. Quando dois métodos usam o mesmo índice, os dois aparecem.

- [x] ✅ **Consulta nova com filtro e paginação e sem índice falha sem cadastro no teste**
  Um método público novo num repositório é chamado pela varredura, sem ninguém editar o teste. Colar o bloco impresso
  em `indexes` faz a suíte passar.

- [x] ✅ **O índice de `creditEntry` tem cobertura**
  A lista escrita à mão não incluía esse índice. Sem ele, o teste falha com `creditRepository.listPageByUserId`.

- [x] ✅ **Nenhum índice que a lista manual conferia perdeu cobertura**
  Os 14 índices da lista antiga e o de `creditEntry` reprovam quando removidos. A checagem antiga de "nenhum índice de
  `entity` por autor" agora gera aviso, como a spec pede para índice sem uso.

- [x] ✅ **Recurso gerado por `pnpm crud` já nasce coberto**
  Numa cópia do repositório, o recurso gerado passa sem edição no teste. Sem o índice que o gerador escreveu, o teste
  falha com o `listByOrganization` do recurso novo.

- [x] ✅ **Filtro opcional é conferido também desligado**
  Um método com `status?: string` é chamado com e sem o filtro. Declarar só o índice da forma filtrada reprova e pede o
  índice da forma sem filtro.

- [x] ✅ **Exceção cobre só igualdades e `array-contains`, salvo `ordered: true`**
  A exceção de `entity` não cala `deletedAt != null` nem `orderBy("deletedAt")`. A de `auditEvent` não cala
  `orderBy("createdAt", "asc")`. A mensagem pede `ordered: true` quando a consulta ordena ou usa intervalo.

- [x] ✅ **Exceção exige motivo e exceção sem uso avisa**
  Motivo vazio ou só com espaços reprova. Uma exceção que nenhuma consulta usa aparece no log e a suíte passa.

- [x] ✅ **Índice sem uso avisa sem reprovar**
  Um índice que nenhuma consulta usa aparece no log com coleção e campos. O caso do critério seguinte é a exceção a
  essa regra.

- [ ] ❌ **Índice redundante, equivalente a outro já declarado, só avisa**
  Declarar um segundo índice com as mesmas igualdades em outra ordem deveria gerar só o aviso. Hoje o caso "fails when
  any index in use is removed" falha com `expected [ Array(1) ] to deeply equal []`, porque o segundo índice atende a
  consulta quando o primeiro sai. Severidade baixa: o arquivo entregue não tem índice redundante.

- [x] ✅ **Soma, média e formas que a regra não lê reprovam**
  `sum`, `avg`, `OR`, busca vetorial e operador desconhecido não passam como consulta atendida. A saída é a exceção por
  nome, com motivo.

- [x] ✅ **Campo sem índice simples é detectado**
  Com `indexes: []` em `job.expiresAt`, o teste falha em `jobRepository.purgeExpired` com mensagem própria e não sugere
  índice composto.

- [x] ✅ **A regra respeita direção de ordem e aceita igualdades em qualquer sequência**
  Inverter a direção de `createdAt` no índice de `job` reprova. Inverter a sequência dos campos de um índice só de
  igualdades passa.

- [x] ✅ **Consulta que nenhuma chamada alcançou aparece no relatório**
  O aviso traz arquivo, linha e a chamada. A suíte passa, porque a spec pede relatório e não reprovação. Um filtro
  opcional dentro de um tipo nomeado cai aqui e precisa de caso explícito.

- [x] ✅ **Sem Java, sem rede e com cache**
  O teste passa com a rede bloqueada pelo sistema. A segunda execução pelo turbo vem do cache e repete o log, e mudar
  `firestore.indexes.json` muda o hash de `api#test`.

- [x] ✅ **Mudança no transporte do SDK não passa em silêncio**
  Sem `requestStream` ou sem tráfego por ele, a suíte falha com uma mensagem que diz que o SDK mudou. Nenhum caso
  passa com zero consulta lida.

- [x] ✅ **Documentação aponta para o teste e produção não muda**
  `FORKING`, `SETUP`, o guia de análise, `apps/api/CLAUDE.md` e a skill `new-crud` citam o teste. O diff não toca
  código de produção nem `firestore.indexes.json`.

- [ ] 🔒 **As duas consultas com exceção são atendidas num projeto real**
  `GET /entities/usage`, a criação de `entity` com limite de plano e a segunda página de `GET /account/activity` têm de
  responder sem `FAILED_PRECONDITION` nem `503 PAGINATION_INDEX_MISSING`. O emulador aceita qualquer consulta, então só
  um projeto publicado responde.

## Roteiro de teste manual

Rode a partir de `apps/api`. O comando é `npx vitest run __tests__/firestoreIndexes.test`. Desfaça cada alteração antes
do passo seguinte e termine com `git status` limpo.

| # | Entrada | Resultado esperado |
|---|---------|--------------------|
| 1 | Rodar sem alterar nada | 4 testes passam e o log diz `82 of 82 query sites checked` |
| 2 | Apagar o índice de `creditEntry` de `firestore.indexes.json` | falha com `creditRepository.listPageByUserId` e o bloco do índice |
| 3 | Em `FeedbackRepository`, criar `listByCreator(userId: string, page: PageRequest)` com `this.paginate(this.byOwner(userId), page)` | falha com `feedbackRepository.listByCreator` e o bloco `userId` asc, `createdAt` desc |
| 4 | Colar o bloco do passo 3 em `indexes` | passa |
| 5 | Em `EntityRepository`, criar método com `this.inOrganization(organizationId).where("deletedAt", "!=", null).get()` | falha e pede `"ordered: true"` |
| 6 | Em `FeedbackRepository`, criar método com `.aggregate({ total: AggregateField.sum("amount") })` sobre `byOwner` | falha com "the rule cannot read a sum or an average" |
| 7 | Acrescentar um índice `entity` com `userId` asc e `createdAt` desc | passa e o log lista o índice como sem uso |
| 8 | Acrescentar a `fieldOverrides`: `job`, `expiresAt`, `indexes: []` | falha com a mensagem de índice de campo único |
| 9 | Trocar o motivo de uma exceção por `"   "` | falha em "gives a reason for every exempted query" |
| 10 | Num projeto Firebase real, com os índices publicados, abrir `GET /entities/usage` e a segunda página de `GET /account/activity` | 200 nas duas |

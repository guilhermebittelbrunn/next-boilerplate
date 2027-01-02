# Revisão: índice que falta no Firestore quebra o teste

Diff revisado: `origin/main...HEAD`, 15 arquivos, nenhum de produção. Veredito: aprovado com correções. As correções
mudaram a sonda e a regra e só passaram por typecheck e lint. O `/test` precisa rodar a suíte antes de fechar.

## Branch

`feat/firestore-index-coverage`, nomeada pelo board e reutilizada, 11 commits à frente de `origin/main` e nenhum atrás. O
nome passa no regex do padrão, na forma sem `project`.

## Achados

| Severidade | Onde | Problema | Ação |
|------------|------|----------|------|
| 🟡 | `firestoreIndexes.test.ts:227` | Uma exceção valia para qualquer consulta com os mesmos campos. A de `entity` (`organizationId` + `deletedAt`, só igualdades) também calava `organizationId ==` com `deletedAt != null` ou `orderBy("deletedAt")`, que exigem índice composto. A de `auditEvent` calava `involvedUserIds` com `orderBy("createdAt", "asc")` | corrigido |
| 🟡 | `firestoreQueryProbe.ts:282` | A varredura só chamava o método com os opcionais preenchidos. Com `status?: string`, a consulta sem o filtro nunca era conferida e nada avisava, porque o ponto de consulta contava como exercitado | corrigido |
| 🟡 | `firestoreQueryProbe.ts:90` | A sonda descartava as agregações do pedido. `sum` e `average` com filtro, que dependem também do campo somado, passavam como contagem. O repositório não usa nenhuma das duas hoje; um fork pode usar | corrigido |
| 🟢 | `firestoreIndexes.test.ts:80` | Qualquer arquivo na pasta de repositórios era importado. Um `.DS_Store` derrubaria o teste inteiro | corrigido |
| 🟢 | `docs/PRE-PRODUCTION.md` §1.16 | A tabela citava só parte das rotas atingidas se o Firestore recusar a contagem de `entity` | corrigido |
| 🟢 | `docs/FORKING.md`, seção 10 | Não dizia que consulta não alcançada só gera aviso | corrigido |
| 🟢 | `firestoreIndexes.test.ts:279` | Dois índices equivalentes no arquivo (igualdades trocadas de lugar) fazem "fails when any index in use is removed" falhar: o segundo cobre a retirada do primeiro. A spec pede só aviso para índice sobrando | não corrigido; caso raro |
| 🟢 | `firestoreIndexRules.ts:129` | `array-contains` e `orderBy` no mesmo campo viram uma ordem simples e a consulta sai como automática. Não achei fonte que diga qual índice o Firestore pede nesse caso | não corrigido; nenhum uso no repositório |

## Correções aplicadas

- `firestoreIndexExemptions.ts`: campo opcional `ordered`. Sem ele, a exceção cobre só igualdades e `array-contains`.
- `firestoreIndexRules.ts`: `isOrdered` e a recusa de `sum`/`avg` ("the rule cannot read a sum or an average").
- `firestoreQueryProbe.ts`: `argumentSets` devolve os argumentos com tudo que é opcional e sem nada (parâmetro ou
  propriedade com `?` vira `undefined`, `| null` vira `null`, booleano vira `false`). Se as duas listas são iguais, o
  método roda uma vez só. A agregação com `sum` ou `avg` chega marcada à regra.
- `firestoreIndexes.test.ts`: usa os três itens acima, ignora arquivo que não termina em `.ts`, e a mensagem de falha pede
  `ordered: true` quando a consulta ordena ou usa intervalo.
- `apps/api/CLAUDE.md`, `docs/FORKING.md`, `docs/PRE-PRODUCTION.md`: texto alinhado ao comportamento.

## Raio de impacto

Nenhum contrato, rota, tipo do SDK ou texto de UI mudou. Quem sente a mudança é quem escreve consulta em
`apps/api/(shared)/repositories`, no core e nos forks, e o job `generator` do CI, que roda este teste sobre o recurso
gerado por `pnpm crud`.

Pela leitura do gerador, o recurso novo passa sem editar o teste: `listByOrganization` usa os mesmos três campos do índice
que o gerador escreve, e as outras consultas têm um filtro só.

Nada saiu da cobertura da lista manual. Os índices que ela conferia têm consulta correspondente na varredura ou nos casos
explícitos. A checagem de `entity` por autor virou aviso, como a spec pede para índice sem uso.

O teste depende de `requestStream` e `request`, privados no `@google-cloud/firestore` 7.11.6. As consultas, as agregações
e a leitura de documentos do SDK passam por `requestStream`. Se uma das funções sumir, `installProbe` lança erro antes da
varredura; se a consulta deixar de usá-la, a consulta canário acusa. Se o formato da pilha mudar, `exercised` fica vazio e
o primeiro caso falha.

Consulta em `apps/api/instrumentation.ts`, em `packages/` ou em `scripts/*.mjs` não é conferida. Li esses lugares: hoje só
há leitura por id, ordem por id ou uma igualdade.

Segurança (skill `security-audit`, em modo de orientação, só no diff): nenhum achado. A varredura chama métodos que
apagam e gravam, mas o transporte é trocado antes, `installProbe` aborta tudo se não conseguir trocar, o projeto é
`demo-index-coverage` em `127.0.0.1:1`, o `fetch` é recusado e o Auth é um dublê. Os documentos não trazem credencial, e o
único e-mail é de `example.com`.

## Verificar no `/test`

1. Rodar `pnpm --filter api test` com as correções. Esperado: 82 de 82 pontos, duas exceções em uso, nenhum índice sem uso.
   O número do handoff é anterior às mudanças.
2. Exceção restrita: método temporário em `entity.repository.ts` com `organizationId ==` e `deletedAt != null`. Tem de
   falhar e pedir `ordered: true`.
3. Opcional desligado: método temporário em `feedback.repository.ts`, `listX(userId: string, page: PageRequest,
   status?: string)`, que filtra por `userId`, soma `status` só quando ele vem e pagina. Declarar apenas o índice
   `userId` + `status` + `createdAt` desc; tem de falhar pedindo `userId` + `createdAt` desc.
4. `sum`: método temporário com `where` e `aggregate({ total: AggregateField.sum("amount") })`. Tem de falhar dizendo que a
   regra não lê soma nem média.
5. Remover cada um dos 15 índices, um por vez. O handoff mediu 15 de 15 antes das correções.
6. `pnpm crud:check`, ou `product` numa cópia, com e sem o índice gerado. O handoff não rodou.
7. Tempo do teste contra o limite de 60 s. Era de 5 a 6 s; métodos com opcionais agora rodam duas vezes.
8. Mensagem de SDK alterado: desviar `requestStream` e conferir a falha própria (o handoff mediu 13 s).
9. Log do turbo com o prefixo `api:test:` e o aviso repetido quando a task vem do cache.

## Lacunas de teste

- `isOrdered` e a recusa de `sum`/`avg` não têm caso em `firestoreIndexRules.test.ts`: aberta, para o `/test`.
- `argumentSets` não tem teste próprio: aberta, para o `/test`.
- `array-contains` e ordem no mesmo campo: aberta, depende de medir num projeto real.
- Consulta fora de `(shared)/` e `app/`, herdada do handoff: continua aberta, sem uso hoje.
- Comparação com os índices publicados, herdada do handoff: fora do escopo da spec.

## Decisões

| Decisão | Regra | Produto |
|---------|-------|---------|
| Exceção cobre só igualdades, salvo `ordered: true` | spec: a dedução cobra e a dispensa é declarada | não |
| A varredura também chama sem os opcionais | spec: consulta nova sem índice falha antes do merge | não |
| `sum` e `avg` reprovam como consulta que a regra não lê, em vez de deduzir o índice | menor impacto | não |
| Índices equivalentes e `array-contains` ordenado ficam registrados, sem correção | política: mudança mínima | não |
| Consulta não alcançada continua como aviso | spec: "o relatório diz" | sim, já tomada na análise |

## Corte de MVP

Os sete itens da spec têm código correspondente. Ela fala em 12 índices; o arquivo tem 15.

## Gates

- `pnpm --filter api typecheck`: sem erro.
- `pnpm check`: 1965 arquivos, sem erro.
- Paridade de i18n: não se aplica.
- Suíte de testes: não rodei nesta etapa.

## Pendências de infraestrutura

Continuam as duas da §1.16 de `docs/PRE-PRODUCTION.md`: conferir num projeto real a contagem de `entity` por
`organizationId` + `deletedAt` e a segunda página de `GET /account/activity`.

## Plano de commits

1. `test(api): narrow index exemptions and sweep optional arguments`: `apps/api/__tests__/firestoreIndexExemptions.ts`,
   `firestoreIndexRules.ts`, `firestoreIndexes.test.ts`, `firestoreQueryProbe.ts`
2. `docs(api): say which optional filters need an explicit case`: `apps/api/CLAUDE.md`
3. `docs: list what the index coverage test leaves to the reader`: `docs/FORKING.md`, `docs/PRE-PRODUCTION.md`
4. `docs(features): firestore-index-coverage`: `STATE.md`, `review/review.md`

## Commits realizados

- `23466560` test(api): narrow index exemptions and sweep optional arguments
- `c6be4525` docs(api): say which optional filters need an explicit case
- `452e191a` docs: list what the index coverage test leaves to the reader

O commit `docs(features): firestore-index-coverage`, com este arquivo e o `STATE.md`, fecha a lista. Os quatro vão para
`origin/feat/firestore-index-coverage` no mesmo push.

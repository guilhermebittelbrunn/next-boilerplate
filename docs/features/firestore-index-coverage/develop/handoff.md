# Handoff: índice que falta no Firestore quebra o teste

Feito sobre `a32edf91`, com `origin/main` já mergeado. `firestore.indexes.json` tinha os 15 índices que o plano
contava e não mudou. Nenhum arquivo de produção mudou.

## Blueprint e arquivos

| Item | Arquivo (em `apps/api/__tests__/`, salvo indicação) |
|------|---------|
| Regra de dedução (`needOf`, `serves`, `verdictOf`) | `firestoreIndexRules.ts` (novo) |
| Tabela das seções 5.2 e 5.3 do plano | `firestoreIndexRules.test.ts` (novo, 28 casos) |
| Transporte trocado, leitura dos fontes, argumentos de amostra | `firestoreQueryProbe.ts` (novo) |
| Duas exceções com motivo | `firestoreIndexExemptions.ts` (novo) |
| Varredura, casos explícitos e relatório | `firestoreIndexes.test.ts` (reescrito; a lista manual saiu) |
| Documentação | `docs/FORKING.md`, `docs/PRE-PRODUCTION.md` (inclui a §1.16 nova), `docs/SETUP.md`, `docs/feature-analysis-guide.md`, `apps/api/CLAUDE.md`, `.claude/skills/new-crud/SKILL.md` |

Contrato, códigos de erro, i18n e UI: nada. Por isso nenhuma skill de design nem o `hallmark` rodaram. Sem smoke
de app.

## Medições

| O que | Instrumento | Resultado |
|-------|-------------|-----------|
| Cobertura | `npx vitest run __tests__/firestoreIndexes.test` | `82 of 82 query sites checked`, sem índice sem uso, 4 de 4 |
| Sinal de pronto | remover cada índice, um por execução (índices 0 a 14) | 15 de 15 falham, cada um com o `repositorio.metodo`; arquivo restaurado |
| Método novo sem cadastro | `listByCreator` temporário em `feedback.repository.ts` | falha e imprime o bloco; colado o bloco, 4 de 4; revertido |
| Método inalcançável | método temporário com `where(pick(), ...)` | aparece em "Queries no test ran" com `arquivo:linha` |
| Índice a mais (`entity` por `userId`) | cópia alterada do JSON | passa, com aviso |
| Direção de ordem trocada no índice de `job` | idem | falha |
| Ordem das igualdades trocada em `entity` | idem | passa |
| `job.expiresAt` com `indexes: []` | idem | falha com a mensagem de campo único (`jobRepository.purgeExpired`) |
| Motivo só com espaços; exceção sem uso | edição temporária das exceções | a primeira reprova; a segunda aparece no aviso |
| SDK deixa de usar `requestStream` | atribuição desviada temporariamente na sonda | falha com a mensagem própria em 13 s |
| Sem rede | `sandbox-exec` com `(deny network*)` | 4 de 4, 82 de 82 |
| Cache | `pnpm turbo run test --filter=api` repetido | `cache hit`, o log repete `82 of 82 query sites checked` |
| Invalidação | `--dry=json` antes e depois de mudar o JSON | hash de `api#test` muda (`936519a5…` para `151b3456…`) |

## Validação

- `pnpm --filter api typecheck`: sem erro.
- `pnpm check`: 1965 arquivos, sem erro (repetido depois das edições de documentação).
- `pnpm --filter api test`: 246 arquivos, 3513 testes, todos passam.
- `pnpm --filter api test:emulator`: não rodou. O plano não depende dele e nenhum teste de emulador mudou.
- Paridade de i18n: não se aplica.

## Desvios do plano

- `sampleOf` virou `argumentFor`: parâmetro com valor padrão recebe `undefined`. Sem isso, `now = new Date()` recebia
  `{}` e quatro pontos ficavam sem exercitar.
- O mock de `server-only` entrou no teste; a cadeia de imports dos repositórios o exige.
- Igualdade sozinha ordenada por `__name__` descendente conta como índice automático (o descendente do campo atende).
  A linha "um campo com `__name__` contrário" da seção 5.2 vale para campo ordenado e `array-contains`.
- Na `PRE-PRODUCTION.md`, a tabela da §1.8 perdeu a linha repetida de `creditEntry` e ganhou a de `job`; "treze"
  virou "quinze".

## Fontes da regra

As duas páginas que o plano não conseguiu abrir (`index-overview` e `indexing`) responderam 200 em 2026-12-28. Li o
texto extraído, filtrado por `__name__`, mesclagem e índices automáticos: `__name__` segue a direção do último campo
ordenado, a direção contrária pede índice manual, e igualdades podem ser atendidas por mesclagem. Nada ali contradiz
a tabela.

## Atalhos deliberados

- A sonda depende de `requestStream` e `request`, privados no SDK. Rever quando o canário falhar.
- A cobertura é por ponto de consulta, não por combinação de filtros. Filtro opcional novo precisa de caso
  explícito com todas as combinações.
- Com documentos presentes, os expurgos repetem a consulta até o teto de passadas. O teste levou de 5 a 6 s nesta
  máquina; limitar as respostas se passar a pesar.
- A origem de cada chamada sai da pilha do V8. Se o formato mudar, todos os pontos aparecem como não exercitados.

## Decisões tomadas sem perguntar

| Decisão | Regra | Produto ou escopo |
|---------|-------|-------------------|
| Parâmetro com padrão recebe `undefined` | menor impacto | não |
| Igualdade com `__name__` descendente é automática | padrão do repo (não cobrar índice que o Firestore já tem) | não |
| Corrigir a contagem e a tabela da §1.8 | política, seção 4 (documento errado se corrige) | não |
| P1 a P3 do plano aplicadas como estão | spec | sim |

## A verificar no `/test`

- `pnpm crud` numa cópia do repositório deixa o recurso novo coberto sem editar teste. Não rodei; o repro é criar
  `product` e rodar o teste com e sem o índice gerado.
- Tempo do teste com a máquina carregada contra o limite de 60 s.
- O log do CI mostra o aviso com o prefixo `api:test:`.

## Pendências de infraestrutura

Num projeto Firebase real, com os índices publicados (`docs/PRE-PRODUCTION.md` §1.16):

- `GET /entities/usage` e a criação de `entity` com limite de plano sem `FAILED_PRECONDITION`;
- segunda página de `GET /account/activity` com 200.

## Lacunas de teste conhecidas

- Consulta montada fora de `(shared)/` e `app/`, ou em `scripts/*.mjs`, não é conferida.
- Nenhum teste compara o arquivo com os índices publicados.

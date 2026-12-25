---
id: server-side-list-search
title: Busca que enxerga a listagem inteira
status: done
value: alto
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/design-system, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/design-system/components/ui/table.tsx, firestore.indexes.json, apps/api/(shared)/repositories/base.repository.ts]
feature: server-side-list-search
updated: 2026-12-23
---

# Busca que enxerga a listagem inteira

> **Resumo**
> - **O quê:** a busca de uma listagem consulta o servidor e encontra registros que ainda não foram carregados na tela.
> - **Por quê:** hoje a busca só vê as páginas carregadas; para achar um registro antigo, a pessoa clica em "Carregar
>   mais" até ele aparecer.
> - **Status:** `done` · valor alto · esforço M · produto
> - **Próximo passo:** abrir a PR; o que foi entregue está em [Conferência da entrega](#conferência-da-entrega)

## Problema

As listagens carregam 20 registros por vez, e o campo de busca filtra só essas linhas. Quem tem 300 registros e procura
um dos antigos lê "Nada encontrado no que já foi carregado. Carregue mais para continuar a busca." e precisa clicar em
"Carregar mais" até ele aparecer. Quando alguma linha carregada combina com o termo, a tela mostra só ela, sem avisar que
pode haver outras nas páginas seguintes. Todo fork com listagem herda o defeito, e ele só aparece quando o cliente já tem
dados de verdade.

## O que já existe no repo

- `packages/design-system/components/ui/table.tsx:166-179`: o filtro por substring roda sobre o `dataSource` carregado.
- `packages/design-system/components/ui/table.tsx:244-259`: sem resultado e com páginas pendentes, o `Table` avisa que a
  busca não terminou. O aviso evita a resposta falsa, mas não encontra o registro.
- `apps/api/(shared)/validation/pagination.schema.ts:10-13`: a consulta aceita `limit` e `cursor`, sem termo de busca.
- `apps/api/(shared)/repositories/entity.repository.ts:109-117`: `listByOrganization` pagina por organização. É o ponto
  de partida, porque o escopo da organização já está resolvido ali.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx:223`: a
  listagem de referência usa `searchFields` com nome e descrição.
- `apps/api/package.json:14-15`: há dois scripts de preenchimento de dados antigos, úteis como modelo.
- **Lacuna:** nenhuma consulta por texto na API e nenhum campo normalizado para busca nos documentos.

## Evidência de mercado

- A documentação do Firestore diz: "Text search requires a Firestore Enterprise edition database". Um fork na edição
  Standard não tem busca textual nativa. Lido em 2026-12-23; a página não informa se o recurso é prévia ou estável.
- Prevalência entre starters: não medida. Os kits comparados quase não trazem CRUD de domínio.
- Fontes: <https://firebase.google.com/docs/firestore/enterprise/text-search> ·
  <https://docs.cloud.google.com/firestore/native/docs/solutions/search>

**Reabertura.** O tema estava estacionado como E7 no [registro de auditoria](../../../specs/reference/AUDIT.md), com a recomendação de
abrir spec quando houvesse caso de uso. O argumento novo é que a limitação está na listagem de referência, a que todo
CRUD novo copia.

## Proposta: corte de MVP

- [x] Em `entity`, a busca encontra qualquer registro ativo da organização pelo começo de qualquer palavra do nome.
- [x] A busca ignora maiúsculas e acentos ("joao" encontra "João").
- [x] O resultado respeita a organização e a paginação que já existem.
- [x] A tela mostra carregando, vazio e erro durante a busca, e espera a pessoa parar de digitar antes de consultar.
- [x] Registros antigos passam a ser encontrados depois de um preenchimento que pode rodar mais de uma vez.
- [x] O mecanismo é reaproveitável: outro recurso declara quais campos entram na busca.

### Fora do corte

- Busca global entre recursos diferentes: depende das telas de cada produto.
- Tolerância a erro de digitação e ordenação por relevância: pedem serviço externo ou a edição Enterprise.
- Busca no meio da palavra e na descrição: multiplica os termos gravados por documento.
- Usuários e auditoria no admin: seguem o mesmo mecanismo numa segunda fatia.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | termo de busca opcional na listagem de `entity` |
| `apps/api` | validação do termo, consulta por termos normalizados, gravação dos termos ao criar e editar |
| `apps/app` | a listagem de `entity` passa a buscar no servidor |
| `apps/web` | N/A |
| `packages/*` | `Table` aceita busca controlada por fora, sem mudar quem usa `searchFields`; textos nos três idiomas |
| Infra/env | um índice composto novo; nenhum serviço nem variável |

## Riscos e trade-offs

- A listagem de `entity` perde duas coisas que o filtro atual faz nas linhas carregadas: achar pelo meio da palavra e
  achar pela descrição. O texto do campo de busca precisa dizer que a busca é pelo nome.
- Cada documento guarda os termos de busca, o que aumenta o tamanho e as entradas de índice. O `/analyze` precisa fixar
  um teto de termos por registro.
- Uma consulta com mais de uma palavra pede uma regra: o Firestore aceita um `array-contains` por consulta. A saída
  provável é consultar pela palavra mais longa e conferir as demais no servidor, com cuidado para não devolver página
  vazia quando ainda há resultados.
- Sem o preenchimento, registro antigo some da busca. O passo precisa entrar no roteiro de atualização do fork.
- O índice novo precisa ser publicado no projeto do fork antes do deploy; sem ele, a consulta de busca falha.
- `list-csv-import-export`, proposta em outro card, também cria registros. A importação tem de gravar os termos. O seed
  do emulador grava direto na coleção (`apps/api/scripts/seed-emulator.mjs`) e tem o mesmo cuidado.
- [`list-column-sorting`](../../../specs/features/list-column-sorting.md), adiada, altera os mesmos três arquivos compartilhados e também pede
  campo normalizado. As duas não devem rodar em paralelo.

## Sinais de pronto

- Com 60 registros e 20 carregados, buscar o mais antigo pelo nome o traz na primeira resposta.
- Uma pessoa de outra organização nunca vê o registro na busca.
- Limpar o campo devolve a listagem normal.

## Perguntas em aberto

Nenhuma. A descrição fica fora da busca neste corte, como recomendava a proposta aceita.

## Conferência da entrega

Conferido em 2026-12-23, na branch `feat/server-side-list-search`. PR: pendente de merge.

| item do corte | evidência |
|---|---|
| Começo de qualquer palavra do nome, entre os registros ativos da organização | `apps/api/(shared)/repositories/entity.repository.ts:119`, `apps/api/(shared)/repositories/base.repository.ts:168`, `apps/api/(shared)/lib/searchable-fields.mjs:6` |
| Ignora maiúsculas e acentos | `apps/api/(shared)/lib/search-terms.mjs:12` |
| Respeita organização e paginação | `apps/api/app/(routes)/entities/route.ts:31`, `apps/api/(shared)/repositories/entity.repository.ts:125` |
| Carregando, vazio, erro e espera na digitação | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx:38` e `:235` |
| Preenchimento dos registros antigos, repetível | `apps/api/scripts/backfill-search-terms.mjs:90` |
| Outro recurso declara os campos | `apps/api/(shared)/lib/searchable-fields.mjs:6`, `packages/design-system/components/ui/table.tsx:69` |

**`/test`:** 22 critérios aprovados, nenhum reprovado, 3 não verificados (índice composto e 503 reais, leitor de tela e
teclado virtual em aparelho, modo `simple`). Ficaram dois defeitos P2 e um P3, descritos no
[relatório](test/report.md#defeitos).

**Deriva:** nenhuma no corte. Há dois limites que a spec pedia ao plano: 300 termos por registro e 300 documentos lidos
por requisição de busca.

**Pendências de infra:** publicar o índice composto de `entity`, subir a API antes do app e rodar
`backfill-search-terms` ([`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md) §1.13).

# Handoff: importar e exportar listagens em CSV

Implementado sobre o recurso `entity`, na ordem SDK, API, app, i18n e docs. Nada foi commitado. Sem dependência,
env, índice ou regra nova, então não há trabalho fora do código.

## Blueprint e arquivos

Os caminhos de `entities/` abaixo são relativos a `apps/app/app/[locale]/(authenticated)/(common)/(pages)/`.

| Item | Arquivos |
|------|----------|
| Contrato | `packages/sdk/src/types/entity/entity.ts`, `packages/sdk/src/actions/entity/action.ts` |
| Teto de corpo por rota | `apps/api/(shared)/lib/parse-request-json.ts` |
| Montagem do registro, usada no POST e na importação | `apps/api/(shared)/lib/entity-record.ts` (novo), `app/(routes)/entities/route.ts` |
| Gravação em lote e débito na transação | `(shared)/repositories/{base,entity,credit}.repository.ts`, `(shared)/validation/entity.schema.ts` |
| Rotas | `app/(routes)/entities/import/route.ts` e `export/route.ts` (novas), `usage/route.ts` (`creditCost`) |
| CSV genérico | `apps/app/shared/lib/{buildCsv,parseCsv,matchCsvColumns,splitIntoBatches}.ts`, `shared/components/ui/FilePicker.tsx` |
| Conversão da entidade | `entities/(validations)/{entityCsv,entityImportFile,entityImportMappingSchema}.ts` |
| Hooks | `entities/(hooks)/{useEntityImport,useEntityExport,useEntityUsage}.tsx`, `account/(hooks)/useFindCreditBalance.tsx` |
| Tela | `entities/(pages)/import/{page,layout,loading}.tsx`, `entities/(components)/import/*.tsx`, `entities/(pages)/(home)/EntitiesListClient.tsx` |
| Registro da rota | `(common)/paths.ts`, `shared/lib/panelTitles.ts` |
| Export da lista de espera | `(admin)/.../useWaitlistExport.tsx` (usa `CSV_MIME_TYPE` de `buildCsv`) |
| i18n | `translations/apps/app/pages/common/{entities,account,routes/index}.ts`, `translations/packages/shared/utils.ts` |
| Docs | `docs/{PAYMENTS,SECURITY,AUTH-PANEL,ROPA,FORKING}.md` |

## Contrato

- `EntityActions.importBatch(body)` chama `POST /entities/import`. `exportPage(query)` chama `GET /entities/export`.
- `usage()` passou a devolver `EntityUsageDTO` (`PlanUsageDTO` mais `creditCost: number | null`). Quem consome é
  `useEntityUsage.tsx` e o prefetch em `entities/(pages)/(home)/page.tsx`.
- Constantes novas no SDK: 500 linhas por arquivo, 100 por pedaço, 1 MiB por pedaço, 5.000 na exportação.
- `parseRequestJson(req, maxBytes?)` mantém 100 KiB como padrão.
- `buildCsv(header, rows, delimiter = ",")`. Na lista de espera, que usa o padrão, valor com `;` agora sai entre aspas.

## Erros

Código novo: `ENTITY_EXPORT_IMPERSONATION_FORBIDDEN` (403), com texto em `apiErrors` nos três idiomas. O motivo de
extrato `entityImport` também está nos três.

## Desvios do plano

- `creditRepository.stageDebit` devolve `CreditDebitResult`, não boolean.
- Dois arquivos a mais, `entityImportFile.ts` e `EntityImportQuotaNotice.tsx`, para ficar no limite de complexidade
  do Biome.
- `entityImportStatus` mora no arquivo do hook.
- O cabeçalho de criação do CSV usa `entities.form.createdAt`, sem chave própria de exportação.
- Chaves de i18n além das previstas: `mapping.choose`, `review.wholeRow`, `review.back`, `result.sending`,
  `file.required`, `file.unreadable`.
- O texto de custo e saldo aparece mesmo quando o saldo basta.
- As notas previstas para `apps/app/CLAUDE.md` e `apps/api/CLAUDE.md` não foram escritas: mudar `CLAUDE.md` depende
  de você.

## Decisões novas

| Decisão | Produto |
|---------|---------|
| O arquivo de erros descarta a coluna "Erro" de uma rodada anterior e põe valores excedentes depois da nova | sim |
| Textos de UI novos, nos três idiomas | sim |
| "Exportar todas" fica desabilitado com a lista vazia | sim |
| Arquivos extras para dividir a complexidade | não |

## Atalhos deliberados

- O `importId` vive só na memória da página. Quem fecha a aba no meio e sobe o arquivo de novo duplica os registros
  já gravados. Persistir o id se isso aparecer no suporte.
- As etapas não estão na URL.
- O parse é síncrono na thread principal, com arquivo de até 10 MB. Mover para worker se o teto subir.
- `crypto.randomUUID` exige contexto seguro (https ou localhost).
- Sem arrastar e soltar.
- Cabeçalhos repetidos no arquivo aparecem com rótulos iguais no select de coluna.

## Tela nova (hallmark)

- Forma: fluxo de quatro etapas em uma rota, lista ordenada com `aria-current`, `FormSurface` estreito.
- Moldura: `Header` do painel e `PageHeader`.
- Destaque: a etapa de revisão, com `MetricStrip` e erro por linha.
- Material: só os dados do arquivo do usuário.
- `docs/DESIGN.md` como sistema travado, sem sorteio de tema, scaffold, carimbo ou log.

`sloplint --scope app` em 10 arquivos (página, loading, componentes de importação, lista e `FilePicker`): 2 `FAIL`
(26a, sem `:focus-visible`), 4 `REFLEX` (26b, sem `:active` e `:disabled`), 0 `WARN`, todos em
`EntityImportFileStep.tsx` e `FilePicker.tsx`. Dispensados: o único interativo ali é o `Button` do design system,
e `components/ui/button.tsx` tem `focus-visible:ring-[3px]`, `disabled:opacity-50` e `pressable`.

## Skills de design

| Skill | Resultado |
|-------|-----------|
| `hallmark` | revisão estática, acima |
| `web-design-guidelines` | regras de `references/command.md` aplicadas aos arquivos novos |
| `anti-ui-slop` | lida para o contrato de estados; a etapa de evidência foi pulada por falta de chave |
| `thinkui-anti-slop` | gate respondido abaixo, sem evidência de telas reais (sem chave) |
| `break-ui` | aplicada só lendo o CSS, sem o alternador de pior caso nem render |
| `emil-design-eng` | pulada: press, hover e foco vêm dos componentes existentes |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | puladas: direção travada por `DESIGN.md` e pelo plano, só com peças existentes |
| `mobile-native` | pulada: 390 px fica para o `/test` |
| skills de animação | puladas: não há animação nova |
| `ask-sonner`, `pick-ui-library` | puladas: toast só via `useAlert()`, sem biblioteca nova |

Gate de 6 perguntas:

| Pergunta | Resposta | Instrumento |
|----------|----------|-------------|
| É específica do produto? | colunas e valores da entidade, bloqueio por plano e créditos | leitura do código |
| Há evidência de telas reais? | não | sem chave ThinkUI/Uizze |
| Os estados existem? | vazio, recusa, erro e excesso | testes jsdom; aparência não vista |
| Há conteúdo de enfeite? | não | leitura do código |
| A hierarquia está clara? | título da etapa e ação primária no rodapé | a verificar no `/test` |
| Os limites foram vistos? | não | nada foi renderizado em browser |

## Validação

- `pnpm turbo run lint typecheck test`: 30 de 30 tarefas, sem cache. `api` 2858 testes, `app` 2071,
  `internationalization` 74.
- Emulador, com JDK 21: 20 arquivos de teste passaram, entre eles `entityImport.emulator.test.ts` (5 testes). Rodado em
  portas alternativas (18765 e 18766) com config temporária já removida, porque outra sessão ocupava a 8080.
- Não houve smoke no browser. O fluxo está coberto só por testes de componente.

## A verificar no `/test`

- Fluxo inteiro em claro e escuro, 390 e 1440 px, nos três idiomas.
- Só com teclado: foco no `h2` ao mudar de etapa. No envio do mapeamento com campo obrigatório vazio, conferir se o
  foco vai ao primeiro `Select` inválido (`HookFormSelect` pode não repassar a ref).
- Cabeçalho de coluna muito longo no gatilho do `Select`; nome de arquivo e nomes longos na tabela de revisão.
- Lista com três botões no cabeçalho em 390 px.
- Excel abrindo o arquivo com `;` (pt-br, es) e com `,` (en). Precisa de Excel de verdade.
- Arquivo em Windows-1252 de ponta a ponta.
- Derrubar a API no meio da importação, usar "Continuar" e contar os registros.
- `ENTITY_FREE_LIMIT=3` com cobrança ligada: o pedaço que estoura não grava nada.
- `ENTITY_CREDIT_COST` com saldo baixo, e o motivo do lançamento traduzido no extrato.
- Admin personificando: botões desabilitados, `POST /entities/import` e `GET /entities/export` diretos recusados.
- Aviso de alterações não salvas ao sair no meio do fluxo.
- Tempo de exportar 5.000 registros (não medido).
- Corpo de 1 MiB passando pelo `proxy.ts` em `next start` (só há teste unitário do helper). O limite de 4,5 MB da
  Vercel e o rate limit do Arcjet não se observam localmente.

## Lacunas de teste

Sem teste pela UI para os erros de mapeamento (coluna repetida ou obrigatória), para o download do arquivo de erros
a partir da página, para a tela de resultado interrompido e para o `FilePicker` isolado. Não há E2E novo.

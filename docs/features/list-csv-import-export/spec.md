---
id: list-csv-import-export
title: Importar e exportar listagens em CSV
status: done
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/api/(shared)/repositories/base.repository.ts]
feature: list-csv-import-export
updated: 2026-12-23
---

# Importar e exportar listagens em CSV

> **Resumo**
> - **O quê:** a pessoa importa uma planilha para uma listagem, confere os erros antes de gravar e exporta os dados.
> - **Por quê:** quem troca a planilha por um produto novo desiste se tiver de digitar tudo outra vez.
> - **Status:** `done` · valor médio · esforço M · produto
> - **Próximo passo:** nenhum; entregue, PR pendente de merge

## Problema

Muitos MVPs substituem uma planilha. O cliente chega com registros prontos, e o produto só oferece cadastro um a um. O
fundador acaba importando por script ou perdendo o cliente na entrada. Na saída, falta uma forma simples de levar a
listagem para o contador ou para um relatório.

## O que já existe no repo

- `apps/app/shared/lib/buildCsv.ts:15`: gera CSV com aspas, acentos no Excel e proteção contra fórmula.
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(hooks)/useWaitlistExport.tsx:28`: único uso do gerador
  em produção. Baixa o arquivo com `apps/app/shared/lib/downloadTextFile.ts:2`.
- `apps/api/(shared)/validation/entity.schema.ts:45`: validação de um registro, reaproveitável por linha.
- `apps/api/app/(routes)/entities/route.ts:104-126`: a criação cobra créditos e respeita o limite do plano, um registro
  por vez.
- `apps/api/(shared)/repositories/base.repository.ts:213` e `:264`: `createWithinLimit` confere o limite para um
  registro; `createBulk` grava vários, mas em escritas separadas e sem conferir limite.
- `apps/api/(shared)/lib/impersonation-read-only.ts:19`: já recusa toda escrita durante a personificação.
- `apps/api/(shared)/lib/account-export.ts:28`: a exportação da conta tem teto de 5.000 registros por tipo, precedente
  para o teto desta.
- **Lacuna:** leitura de CSV, conferência antes de gravar, criação em lote dentro do limite e exportação da listagem do
  usuário.

**Tema reaberto.** A ideia foi descartada em 2026-10-16 por falta de prevalência
([registro de auditoria](../../../specs/reference/AUDIT.md)), e a prevalência continua baixa. O que mudou: o gerador de CSV já
existe, e o pedido da descoberta que gerou esta spec é por ferramentas que os próximos forks aproveitem.

## Evidência de mercado

- Coletada em 2026-12-23, sem nota gravada em `reference/research/`.
- Prevalência: nenhum dos 3 kits lidos entrega no kit principal. O Makerkit lista importação e exportação como
  bibliotecas separadas. O [levantamento anterior](../../../specs/reference/research/saas-starter-feature-benchmark.md) achou
  exportação de dados em 0 de 10 starters. É recurso de nicho entre starters, por isso o valor é médio.
- Guias do setor convergem em mapear colunas, mostrar prévia e apontar erro por linha. Os autores vendem importadores.
- Fontes: <https://makerkit.dev/llms.txt> · <https://supastarter.dev/> · <https://docs.opensaas.sh/> ·
  <https://dromo.io/blog/5-best-practices-to-streamline-your-csv-import-process> ·
  <https://blog.csvbox.io/csv-preview-before-save/>

## Proposta — corte de MVP

- [x] A pessoa baixa um modelo de planilha com as colunas esperadas.
- [x] Ao enviar o arquivo, o sistema sugere a correspondência de colunas e permite corrigir.
- [x] A prévia mostra quantas linhas entram e o erro de cada linha recusada, com o número da linha.
- [x] A gravação só começa depois da confirmação e é validada de novo na API.
- [x] Repetir o envio por falha de rede não duplica os registros.
- [x] Limite do plano e créditos valem como no cadastro manual.
- [x] A listagem inteira do escopo da pessoa pode ser exportada, com um teto declarado.

### Fora do corte

- Atualizar registros existentes pela planilha: exige escolher uma chave de comparação.
- Arquivo do Excel (`.xlsx`): pede biblioteca própria; o Excel salva em CSV.
- Importação longa em segundo plano: o corte limita o número de linhas.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | importação e exportação no recurso `entity` |
| `apps/api` | criação em lote validada e leitura para exportação |
| `apps/app` | assistente de importação e botão de exportar na listagem |
| `apps/web` | N/A |
| `packages/*` | textos e `apiErrors` nos três idiomas |
| Infra/env | nenhuma variável; avaliar biblioteca de leitura de CSV |

## Riscos e trade-offs

- Planilha brasileira costuma vir com ponto e vírgula e codificação antiga. Sem tratar os dois, a primeira importação
  falha.
- Cada linha vira uma escrita no Firestore, com efeito na cota gratuita.
- Passar do limite do plano no meio do arquivo confunde. A conferência precisa avisar antes de gravar.
- Um arquivo com dados de terceiros traz dever de privacidade para o fork.
- A API recusa corpo JSON acima de 100 KiB (`apps/api/(shared)/lib/parse-request-json.ts:5`), e a descrição de um
  registro aceita até 10.000 caracteres. Um arquivo com 500 linhas pode passar desse teto, então o envio precisa ser
  dividido ou ter limite próprio.
- O gerador de CSV põe um apóstrofo na frente de valor que começa com `=`, `+`, `-` ou `@`. Se a importação não
  desfizer isso, o arquivo exportado volta com o apóstrofo gravado no dado.

## Sinais de pronto

- Uma planilha com linhas boas e ruins mostra os erros por linha e grava só as boas, após confirmação.
- O arquivo exportado abre no Excel com acentos corretos e pode ser importado de volta.
- Um administrador personificando a conta não consegue importar.

## Perguntas em aberto

Nenhuma impede o `/analyze`: sem outra resposta na triagem, vale a recomendação, e o corte acima já foi escrito com
ela.

- Quantas linhas por importação? **Recomendação:** 500, com mensagem clara acima disso. Afeta "Fora do corte" e
  "Riscos e trade-offs".
- Gravar só as linhas boas ou exigir tudo certo? **Recomendação:** gravar as boas e oferecer o arquivo de erros. Afeta
  "Proposta" e "Sinais de pronto".
- Quem pode exportar? **Recomendação:** qualquer membro da organização, pois ele já lê a listagem. Afeta "Proposta".

## Conferência da entrega

Conferida em 2026-12-23 no código da branch `feat/list-csv-import-export`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| Modelo de planilha | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(components)/import/EntityImportFileStep.tsx:40` |
| Sugestão e correção de colunas | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(validations)/entityCsv.ts:105`, `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(components)/import/EntityImportMappingStep.tsx:92` |
| Prévia com erro por linha | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(components)/import/EntityImportReviewStep.tsx:53` |
| Confirmação e revalidação na API | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(components)/import/EntityImportReviewStep.tsx:39`, `apps/api/app/(routes)/entities/import/route.ts:30` |
| Reenvio sem duplicar | `apps/api/(shared)/repositories/entity.repository.ts:31`, `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityImport.tsx:167` |
| Limite do plano e créditos | `apps/api/app/(routes)/entities/import/route.ts:59`, `apps/api/(shared)/repositories/entity.repository.ts:139` |
| Exportação com teto de 5.000 | `apps/api/app/(routes)/entities/export/route.ts:12`, `packages/sdk/src/types/entity/entity.ts:69` |

**Resultado do `/test`:** 19 critérios, 18 aprovados e 1 não verificado (interface: leitor de tela real e o fluxo inteiro
só pelo teclado). Excel, limite de corpo da Vercel e rate limit do Arcjet não puderam ser medidos. Ficaram três achados
P2, descritos no [relatório](test/report.md): o foco se perde depois de "Continuar", o total de linhas de fora conta
linhas que podem ter sido gravadas e a tabela de problemas corta em 390 px.

**Deriva:** nenhuma que altere o corte.

**Pendências de infra:** nenhuma.

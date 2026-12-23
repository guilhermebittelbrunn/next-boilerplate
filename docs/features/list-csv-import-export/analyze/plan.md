# Plano: Importar e exportar listagens em CSV

- **Spec:** [`list-csv-import-export`](../../../../specs/features/list-csv-import-export.md). O `/spec --close` a move para
  `../spec.md` na entrega.
- **Rodada:** autônoma, dentro de um ciclo do board. As decisões que a spec não tomou estão na seção 13, cada uma com a
  regra usada.
- **Fontes externas:** nenhuma. A spec cita links de mercado, já resumidos nela; nenhum define tela.
- **Referências não lidas:** nenhuma.

---

# Etapa 1: Análise

## 1. Contexto

### Problema e valor

O cliente chega com uma planilha e o produto só cadastra um registro por vez. Na saída, não há como levar a listagem
para o contador. A feature deixa importar a planilha com conferência antes de gravar e baixar a listagem inteira, no
recurso de referência `entity`, para os forks copiarem.

### Corte de MVP (o da spec)

1. Baixar um modelo com as colunas esperadas.
2. Enviar o arquivo, ver a correspondência de colunas sugerida e corrigi-la.
3. Ver quantas linhas entram e o erro de cada linha recusada, com o número da linha.
4. Gravar só depois de confirmar, com nova validação na API.
5. Reenviar por falha de rede sem duplicar.
6. Limite do plano e créditos como no cadastro manual.
7. Exportar a listagem inteira da organização, até um teto declarado na tela.

As três perguntas da spec ficam com a recomendação: 500 linhas por importação, gravar as boas e oferecer o arquivo de
erros, e qualquer membro exporta.

### Fora de escopo

- O que a spec já exclui: atualizar registro existente, `.xlsx` e importação em segundo plano.
- Foto na importação e na exportação (decisão D5).
- Detectar duplicata entre a planilha e o que já existe. O cadastro manual também não detecta.
- Retomar uma importação depois de recarregar ou fechar a página (seção 3.1).
- Arrastar e soltar o arquivo, separador por tabulação, UTF-16 e a linha `sep=;`.
- Assistente genérico para qualquer recurso. Só existe um caso de uso; o que já nasce reaproveitável está na seção 2.

### Apps impactados

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | tipos e constantes de importação e exportação; `importBatch` e `exportPage` em `entity`; `creditCost` no retorno de `usage` |
| `apps/api` | `POST /entities/import`, `GET /entities/export`, `creditCost` em `GET /entities/usage`; criação em lote no `BaseRepository`; débito dentro de transação alheia no repositório de créditos; teto por rota no `parseRequestJson` |
| `apps/app` | tela `/entities/import`, botões na listagem, leitor de CSV |
| `packages/internationalization` | textos, um código em `apiErrors` e um motivo de crédito, nos três idiomas |
| `apps/web`, `apps/email` | N/A |
| Infra/env | nenhuma variável, índice, regra ou dependência |

- **Área do painel:** comum. O admin só chega aqui personificando, e aí não importa nem exporta.
- **Modo de produto:** com a cobrança desligada, `resolvePlanLimit` devolve `null` (`plan-limits.ts:35`) e
  `creditChargeOf` também (`credits.ts:20`). A prévia não mostra limite nem crédito, e a transação não conta nem debita.
- **Arranjo `single`:** o segmento `entities` já está em `APP_ZONE_LOCALE_SEGMENTS`
  (`packages/next-config/app-layout.ts`). Nenhuma mudança no contrato das zonas.
- **Plano exigido:** `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` vale para importar, como vale para criar
  (`entities/route.ts:133`).

## 1.1 O que já existe

As linhas citadas na spec foram conferidas e batem.

| Peça | Onde | Uso aqui |
|------|------|----------|
| Gerador de CSV | `apps/app/shared/lib/buildCsv.ts:9-20` | ganha separador opcional e proteção reversível |
| Único uso em produção | `useWaitlistExport.tsx:28-41` | molde do hook de exportação, com trava de duplo clique (`:23,55-61`) |
| Download no navegador | `apps/app/shared/lib/downloadTextFile.ts:2` | sem mudança |
| Validação de um registro na API | `entity.schema.ts:45-53` | reaproveitada por linha |
| Validação de um registro no app, com mensagem traduzida | `entityFormSchema.ts:56-85` | reaproveitada na prévia |
| Criação manual | `entities/route.ts:66-134` | referência de defaults, limite e crédito |
| Limite numa transação | `base.repository.ts:213-231` | mesmo `tx.get(scope.count())`, agora para N registros |
| `createBulk` | `base.repository.ts:264-270` | não serve: grava em paralelo, sem limite e sem chave. Nenhum chamador no repo |
| Débito com devolução | `credits.ts:35-63` | não serve ao lote: débito e gravação ficam em transações diferentes |
| Lançamento de crédito numa transação alheia | `credit.repository.ts:71-93`; uso em `purchase.repository.ts:169-178` | precedente para debitar junto com a gravação |
| Id de documento derivado | `purchase_<sessionId>` e `reversal_<debitId>` (`purchase.repository.ts:172`, `credit.repository.ts:150`) | mecanismo de idempotência |
| `tx.getAll` | `organization-member.repository.ts:182` | precedente de leitura em lote numa transação |
| Recusa de escrita personificando | `impersonation-read-only.ts:19-31`, chamada em `common-panel.ts:149` | cobre a importação sem código novo |
| Recusa de extração personificando | `account/export/route.ts:12-18`; `docs/AUTH-PANEL.md:78-80` | precedente para a exportação |
| Teto de 5.000 registros | `account-export.ts:28` | mesmo número |
| Teto de corpo | `parse-request-json.ts:4-6,34-51` | ganha parâmetro |
| Rate limit | `packages/security/index.ts:22` (60 por minuto por endereço e pessoa) e `apps/api/proxy.ts:132-144` | contas na seção 3.3 |
| Cota na tela | `EntitiesListClient.tsx:51-58,209-211`; `useEntityUsage.tsx` | reaproveitada na prévia |
| Saldo | `useFindCreditBalance.tsx:10` | idem |
| Aviso ao sair | `useUnsavedChangesGuard.ts:7` | idem |

Não existe leitor de CSV, seletor de arquivo genérico (`image-upload-input.tsx` só trata imagem e envia na hora) nem
indicador de etapas.

**Auditoria:** a criação manual não grava evento de auditoria (`entities/route.ts:66-132`). O guard só atualiza o último
acesso (`common-panel.ts:171`). A importação faz igual e não grava evento.

## 2. O que é genérico e onde mora

A política de escopo manda ficar em `apps/*`. Nada vai para `packages/*` além do contrato do SDK e dos textos.

| Peça reaproveitável | Onde | O que o fork escreve |
|---------------------|------|----------------------|
| Decodificar, detectar separador e ler CSV | `apps/app/shared/lib/parseCsv.ts` | nada |
| Gerar CSV | `apps/app/shared/lib/buildCsv.ts` | nada |
| Sugerir correspondência de colunas | `apps/app/shared/lib/matchCsvColumns.ts` | os nomes aceitos por coluna |
| Dividir em pedaços | `apps/app/shared/lib/splitIntoBatches.ts` | nada |
| Escolher arquivo | `apps/app/shared/components/ui/FilePicker.tsx` | os textos |
| Criar vários de uma vez, uma vez só | `BaseRepository.createManyOnce` | o escopo e os ids |
| Debitar dentro de outra transação | `creditRepository.stageDebit` | o motivo |
| Teto de corpo por rota | `parseRequestJson(req, maxBytes)` | o número |

Colunas, conversão de valores e telas ficam em `entities/`.

## 3. Os pontos difíceis

### 3.1 Idempotência

O navegador gera um `importId` (UUID) quando a pessoa confirma, e congela a lista de linhas válidas. Cada linha leva um
`index` de 0 a 499, a posição dela nessa lista. A API monta o id do documento:

```
import_<32 hex de sha256(`${organizationId}:${importId}`)>_<index>
```

Dentro da transação, a API lê os ids do pedaço com `tx.getAll`, separa os que já existem e trata só os que faltam.

| Situação | Resultado |
|----------|-----------|
| O pedaço não chegou | nada existe, o reenvio grava tudo |
| O pedaço gravou e a resposta se perdeu | todos existem; responde `created: 0, existing: n`, sem contar limite nem debitar |
| Dois envios iguais ao mesmo tempo | a transação serializa; o segundo encontra os documentos |
| Pedaço 3 de 5 falhou | "Continuar" reenvia a partir do 3, com o mesmo `importId` |
| Um registro importado foi excluído antes do reenvio | o documento continua lá com `deletedAt`, conta como existente e não volta |
| Outra organização usa o mesmo `importId` | o hash leva a organização, então os ids são outros |

O limite de 500 também vale no servidor: `index` acima de 499 é recusado, e um `importId` nunca passa de 500
documentos.

Limite conhecido: o `importId` vive na memória da página. Quem fecha a aba no meio e envia o arquivo de novo começa
outra importação e duplica o que já entrou. O aviso ao sair cobre a saída acidental. Derivar o id do conteúdo do arquivo
evitaria isso, mas faria uma reimportação de propósito (excluí tudo, quero de novo) não gravar nada, sem explicação.

### 3.2 Limite do plano e créditos

Cada pedaço é **uma** transação do Firestore, que faz nesta ordem:

1. `getAll` dos ids. Se nada falta, responde e sai.
2. Com limite: conta os ativos. Se `ativos + faltantes > limite`, recusa o pedaço inteiro com `PLAN_LIMIT_REACHED`.
3. Com custo: lê o saldo. Se `saldo < custo × faltantes`, recusa com `CREDITS_INSUFFICIENT`.
4. Grava o lançamento de débito e os registros que faltam.

Registros e débito entram juntos ou não entram. Não há devolução a fazer, e uma queda no meio não deixa crédito
debitado sem registro. O extrato mostra um lançamento por pedaço, com o motivo `entityImport`.

A transação tem no máximo 100 registros mais 2 escritas de crédito. Isso fica abaixo dos 500 por lote que o repositório
adota (`base.repository.ts:44-45`) e o corpo fica em até 1 MiB.

**Concorrência.** A garantia é a mesma do `createWithinLimit`, que já tem teste de corrida no emulador. Duas
importações, ou uma importação e um cadastro manual, disputando as últimas vagas não passam do limite. O pedaço que
perder recebe a recusa, e os pedaços já gravados ficam. A tela mostra quantos entraram e põe os outros no arquivo de
erros.

**Diferença da criação manual:** com limite e saldo estourados ao mesmo tempo, o lote responde `PLAN_LIMIT_REACHED`, e a
criação manual responde `CREDITS_INSUFFICIENT` (`docs/PAYMENTS.md`, "Demonstração"). A ordem do lote evita debitar e
desfazer. Registrar no `PAYMENTS.md`.

**Aviso na prévia.** `GET /entities/usage` já devolve `limit` e `used`. Falta o custo, que hoje só existe na env da API
(`ENTITY_CREDIT_COST`), então a rota ganha `creditCost`. O saldo vem de `GET /payments/credits`. Se as linhas válidas
não couberem no limite ou no saldo, a prévia diz quantas cabem e **bloqueia** a confirmação (decisão D3). Se a leitura
da cota ou do saldo falhar, a prévia não bloqueia: a API recusa do mesmo jeito. É o critério do `PlanGate`
(`PlanGate.tsx:29-32`).

### 3.3 Tamanho do corpo e rate limit

Tamanho de uma linha em JSON, medido com nome de 255 e descrição de 10.000 caracteres:

| Conteúdo | Bytes por linha | Requisições com teto de 100 KiB | Requisições com teto de 1 MiB e 100 linhas |
|----------|-----------------|---------------------------------|---------------------------------------------|
| Linha típica (descrição de 40 caracteres) | 176 | 5 (limitado pelas 100 linhas) | 5 |
| Descrição cheia, ASCII | 10.385 | 56 | 5 |
| Descrição cheia, só acentos (2 bytes) | 20.640 | 125 | 10 |
| Descrição cheia, 3 bytes por caractere | 30.895 | 167 | 16 |
| Descrição cheia, só caractere de controle | 61.660 | 500 | 32 |

O orçamento é de 60 escritas por minuto por pessoa. Com 100 KiB, uma planilha legítima de descrições longas gasta quase
tudo (56) ou estoura (125). Com 1 MiB, o pior caso usa 32.

**Decisão:** dividir em pedaços de até 100 linhas e dar à rota um teto próprio de 1 MiB. As outras rotas continuam em
100 KiB. O valor fica abaixo dos 4,5 MB da Vercel e dos 10 MiB que o Next guarda por causa do `proxy.ts`
(`docs/SECURITY.md`, "Tamanho do corpo"). O guard roda antes da leitura do corpo, então só quem está autenticado e com
e-mail confirmado manda 1 MiB.

A rota fica no orçamento padrão. O estrito é por endereço e dividido com login e cadastro
(`packages/security/index.ts:78-89`): uma importação gastaria o orçamento de entrada do escritório inteiro.

Risco aceito: 60 requisições por minuto passam a valer até 6.000 documentos por minuto, contra 60 da rota manual. A cota
gratuita de escrita do Firestore é de 20.000 por dia. O `ENTITY_FREE_LIMIT` contém o plano gratuito. O fork sem teto
deve saber disso, e o `SECURITY.md` ganha a nota.

### 3.4 Leitura do arquivo

**Leitor próprio, sem biblioteca** (decisão D1). O arquivo tem no máximo 500 linhas e o repositório já tem o gerador. A
codificação e o número da linha seriam código nosso mesmo com biblioteca. São cerca de 80 linhas, com teste de ida e
volta contra o `buildCsv`. O `csv-parse` aparece no lockfile só como dependência transitiva.

| Assunto | Regra |
|---------|-------|
| Tamanho | recusa acima de 10 MB antes de ler. 500 linhas no máximo de caracteres, com texto em português, dão cerca de 5,3 MB |
| Codificação | `TextDecoder("utf-8", { fatal: true })`, que já descarta o BOM; se lançar, `TextDecoder("windows-1252")` |
| Arquivo que não é texto | conteúdo com `\0` é recusado com "salve como CSV". Cobre `.xlsx` e UTF-16 |
| Separador | conta `;` e `,` fora de aspas no cabeçalho e usa o mais frequente; no empate, `;` |
| Aspas | RFC 4180: `""` vira `"`, e separador e quebra de linha dentro de aspas fazem parte do valor. Aspa no meio de campo sem aspas é texto comum |
| Aspa que nunca fecha | recusa o arquivo e diz a linha em que ela abriu |
| Fim de linha | CRLF, LF ou CR |
| Número da linha | o da planilha: cabeçalho é 1, e cada registro soma 1, mesmo o que tem quebra dentro de campo. É o número que o Excel mostra |
| Linha em branco | ignorada, mas conta na numeração |
| Linha com valor além do cabeçalho | erro na linha. Um separador sem aspas deslocou as colunas, e importar gravaria dado no campo errado |
| Linha mais curta | colunas que faltam ficam vazias |

**Apóstrofo de proteção.** Hoje o `buildCsv` põe `'` antes de valor que começa com `=`, `+`, `-`, `@`, tab ou CR. Tirar
esse apóstrofo na leitura corrompe um valor que já era `'=1`: ele sai sem marca e volta como `=1`. A correção é a
proteção marcar também o valor que já começa com apóstrofos seguidos de gatilho:

```ts
const FORMULA_TRIGGER = /^'*[=+\-@\t\r]/;   // ao gerar: acrescenta um apóstrofo
const PROTECTED_CELL = /^'+[=+\-@\t\r]/;    // ao ler: tira exatamente um
```

`=1` vira `'=1` e volta `=1`. `'=1` vira `''=1` e volta `'=1`. `'oi` não muda. Conferi a ida e volta em 12 valores com
Node 22. Em arquivo de terceiros, um `'=...` perde um apóstrofo, que quase sempre é a mesma proteção.

### 3.5 Valores e idiomas

A exportação escreve o rótulo que a tela mostra, no idioma da pessoa. A importação aceita o rótulo nos três idiomas e o
valor bruto, sem diferenciar maiúscula nem acento. Assim, o arquivo exportado em português entra com a tela em inglês.
Os nomes vêm de `globalTranslations`, que o navegador já carrega (`packages/internationalization/client.ts`), sem lista
paralela.

| Coluna | Obrigatória | Exporta | Aceita | Vazio |
|--------|-------------|---------|--------|-------|
| Nome | sim | o texto | texto de 1 a 255 | erro |
| Tipo | sim | rótulo (`list.typeLabels`) | rótulo nos 3 idiomas ou `franchise`, `customer`, `collaborator` | erro |
| Descrição | não | o texto | até 10.000 caracteres | `""` |
| Gênero | não | rótulo (`form.genreOptions`) ou vazio | rótulo nos 3 idiomas ou `male`, `female`, `other` | `null` |
| Data de nascimento | não | `AAAA-MM-DD` | `AAAA-MM-DD`; em pt-br e es, `DD/MM/AAAA`; em en, `MM/DD/YYYY` | `null` |
| Ativo | não | Sim ou Não | Sim/Não nos 3 idiomas, `true`, `false` | `true`, como em `entities/route.ts:102` |
| Criado em | só na exportação | ISO, como a lista de espera | ignorada na importação | - |

Valor não reconhecido é erro na linha, nunca vira vazio em silêncio.

**Datas.** O Excel converte `1990-07-03` para o formato da máquina ao salvar, por isso a data local é aceita. Dia e mês
podem ter um dígito; o ano tem quatro. O separador pode ser `/`, `-` ou `.`. Data impossível (31/02) é erro. A ordem
segue o idioma da tela, e a prévia mostra a data com o mês por extenso, para a pessoa perceber uma troca antes de
gravar.

**Separador na exportação.** O Excel em português e na maior parte dos ambientes em espanhol espera `;` e abre um
arquivo com `,` numa coluna só. A exportação usa `;` em pt-br e es, e `,` em en. O leitor aceita os dois.

### 3.6 Exportação

- **Rota própria, paginada:** `GET /entities/export?limit&cursor`, com a mesma consulta da lista. A lista existente
  leria os mesmos dados, mas assina uma URL de foto por registro (`entities/route.ts:43`), e nela a API não distingue
  leitura de extração.
- **Por que paginar:** a Vercel recusa resposta acima de 4,5 MB. Cinco mil registros numa resposta passam disso com
  média de 900 bytes por registro.
- **Escopo:** a organização (`ctx.organization.organizationId`), sem os excluídos.
- **Teto:** 5.000 registros, os mais recentes. O navegador pede páginas de 100 até o teto. Se ainda houver
  `nextCursor`, avisa que o arquivo tem só os 5.000 mais recentes. O teto protege o navegador e a cota; não é regra de
  acesso, porque a mesma pessoa pode paginar a lista inteira.
- **Busca da tela:** não afeta. A busca do `Table` só olha as linhas carregadas (`table.tsx`, `filteredRows`). O botão
  diz "Exportar todas" e o aviso final informa a quantidade.
- **Personificando:** a API recusa com `ENTITY_EXPORT_IMPERSONATION_FORBIDDEN` (403), pelo motivo já escrito em
  `account/export/route.ts:10-11`.
- **Custo:** 5.000 leituras de registro e cerca de 200 do guard, perto de 10% da cota gratuita diária de 50.000.

### 3.7 Validação sem duplicar regra

Já existem dois schemas do mesmo registro: o da API e o do formulário. O plano não cria um terceiro.

- A prévia converte a linha para `EntityFormValues` e chama `buildEntityFormSchema(dictionary).safeParse`. As mensagens
  de nome e descrição já estão traduzidas.
- A conversão trata do que é próprio da planilha: rótulo, data e colunas a mais.
- A API valida cada linha com `createEntitySchema.omit({ photo: true })`.

Se os dois divergirem, a API devolve a linha em `rejected`, grava as outras do pedaço, e a tela mostra a recusa com o
número da linha.

## 4. Autorização e segurança

| Quem | Importar | Exportar |
|------|----------|----------|
| Não autenticado | 401 `AUTH_INVALID_TOKEN` | 401 |
| Membro ou dono | sim | sim |
| Admin personificando | 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 `ENTITY_EXPORT_IMPERSONATION_FORBIDDEN` |
| Admin no próprio painel | 403, sujeito não é comum | 403 |
| E-mail não confirmado | 403 `AUTH_EMAIL_VERIFICATION_REQUIRED` | 403 |
| Sem o plano exigido | 403 `PLAN_FEATURE_REQUIRED` ou `PLAN_SUBSCRIPTION_REQUIRED` | permitido, como a listagem |

- `organizationId` e `userId` vêm do contexto. O Zod descarta qualquer outro campo do corpo.
- `importId` tem de ser UUID, e o id do documento só usa o hash e um inteiro.
- Nenhum conteúdo de planilha vai para log.
- O arquivo é lido no navegador e não é enviado nem guardado. Só as linhas válidas chegam à API.

## 5. Interface

Propósito: operar. A direção vem de `docs/DESIGN.md` (variação 3, movimento 3, densidade 6). Nada novo anima; a barra de
progresso usa a transição que o `Progress` já tem. Não precisa de biblioteca. O MCP do ThinkUI não foi consultado.

### Listagem

`PageHeader.actions` passa a ter "Exportar todas" e "Importar planilha" (`outline`), seguidos de "Adicionar", que
continua a única ação cheia. No celular os três quebram linha (`PageHeader.tsx:23`).

- Importar: desabilitado personificando ou no teto, como "Adicionar" (`EntitiesListClient.tsx:187`).
- Exportar: desabilitado personificando ou com a lista vazia; `loading` enquanto busca as páginas.

### Tela `/entities/import`

Uma rota, quatro etapas em estado local. Um `<ol>` no topo mostra as etapas, com `aria-current="step"` na atual. Ao
trocar de etapa, o foco vai para o `h2` dela.

| Etapa | Conteúdo | Vence a tela |
|-------|----------|--------------|
| 1. Arquivo | `FilePicker`, "Baixar modelo", lista das colunas com o que cada uma aceita, limite de 500 linhas | "Escolher arquivo" |
| 2. Colunas | um `HookFormSelect` por campo, com a coluna sugerida e um exemplo do arquivo; "Não importar" nos opcionais | os selects |
| 3. Conferência | `MetricStrip` (linhas no arquivo, prontas, com erro), aviso de limite ou crédito, `Tabs` "Com erro" e "Prontas" com `Table` de 10 por página | número de prontas |
| 4. Resultado | progresso; depois, quantas entraram e quantas ficaram de fora, "Baixar linhas com erro" e "Ver entidades" | número gravado |

O modelo tem só o cabeçalho. Uma linha de exemplo acabaria importada.

O **arquivo de erros** traz as colunas originais mais "Erro", com o texto "Linha 12: Informe o nome.". Corrigido, entra
de novo sem ajuste, porque a coluna extra não corresponde a campo nenhum. Ele inclui as linhas recusadas na prévia, as
recusadas pela API e as que não foram enviadas.

### Estados

| Estado | Comportamento |
|--------|---------------|
| Carregando a tela | `loading.tsx` com `PageSkeleton width="narrow"` e `FormSurface` |
| Arquivo vazio ou só cabeçalho | mensagem no `FilePicker`; continua na etapa 1 |
| Mais de 500 linhas | diz quantas o arquivo tem e pede para dividir |
| Ilegível, grande demais ou aspa aberta | mensagem própria para cada caso |
| Campo obrigatório sem coluna, ou coluna usada duas vezes | erro no select; não avança |
| Nenhuma linha válida | confirmação desabilitada; arquivo de erros disponível |
| Não cabe no limite | `PlanGateInvite` com `PLAN_LIMIT_REACHED` e "cabem N das M linhas"; confirmação desabilitada |
| Saldo insuficiente | `Alert` com custo, saldo e link para a cobrança; confirmação desabilitada |
| Enviando | `Progress`, `role="status"` com "200 de 480", botões desabilitados |
| Interrompida | quantas já entraram, a mensagem da API e os botões "Continuar" e "Encerrar" |
| Personificando | `ImpersonationReadOnlyNotice`; escolha de arquivo desabilitada |

- **Saída:** `useUnsavedChangesGuard` fica ativo do arquivo escolhido até o resultado. Se a pessoa sair durante o envio,
  o pedaço em curso termina e os próximos não são enviados.
- **Teclado:** o input de arquivo fica escondido e fora da ordem de Tab. Só o botão recebe foco.
- **Celular:** uma coluna. As tabelas já rolam dentro do próprio cartão.
- **Largura:** `narrow` nas quatro etapas.

## 6. Testes

| Arquivo | Nível | O que prova |
|---------|-------|-------------|
| `apps/app/__tests__/parseCsv.test.ts` | helper | separador, BOM, Windows-1252, aspas, quebra em campo, linha em branco contada, aspa aberta, binário, linha larga |
| `apps/app/__tests__/buildCsv.test.ts` (ampliar) | helper | separador `;`, aspas com `;`, ida e volta com o leitor, `'=1` preservado |
| `apps/app/__tests__/matchCsvColumns.test.ts` | helper | acento, caixa, três idiomas, coluna repetida |
| `apps/app/__tests__/splitIntoBatches.test.ts` | helper | corte por linhas e por bytes |
| `apps/app/__tests__/entityCsv.test.ts` | helper, dicionário real | conversão por coluna, datas por idioma, 31/02, exportar em cada idioma e importar nos outros, nenhum nome ambíguo entre idiomas |
| `apps/app/__tests__/useEntityImport.test.tsx` | hook | mesmo `importId` no "Continuar", retomada do pedaço que falhou, linhas recusadas pela API, invalidação do cache, duplo clique |
| `apps/app/__tests__/useEntityExport.test.tsx` | hook | paginação, aviso de teto, erro, duplo clique |
| `apps/app/__tests__/entityImportPage.test.tsx` | componente | fluxo até a confirmação, bloqueio por limite e por saldo, personificando |
| `apps/app/__tests__/entitiesListReadOnly.test.tsx` (ampliar) | componente | botões desabilitados personificando |
| `apps/api/__tests__/entitiesImportRoute.test.ts` | rota com mock | validação do envelope, `rejected`, corpo acima de 1 MiB, limite, crédito, personificação, plano, organização vinda do contexto |
| `apps/api/__tests__/entitiesExportRoute.test.ts` | rota com mock | escopo, cursor, índice ausente, personificação, sem `photoUrl` |
| `apps/api/__tests__/entitiesUsageRoute.test.ts` (ajustar) | rota com mock | `creditCost` com e sem cobrança. As três comparações `toEqual` atuais mudam |
| teste existente do `parseRequestJson` (ampliar) | helper | teto padrão intacto e teto por rota |
| `apps/api/__tests__/entityImport.emulator.test.ts` | emulador | ver abaixo |

O teste de emulador existe porque a garantia é da transação do Firestore, e um mock não a prova: reenvio não duplica nem
debita de novo; dois envios iguais simultâneos debitam uma vez; importação e criação manual disputando as últimas vagas
respeitam o limite; recusa por saldo não grava nada; registro excluído não volta.

Sem E2E novo. A leitura e a rota têm cobertura mais barata, e o `/test` percorre a tela.

## 7. O que o `/test` vai percorrer

1. Listagem → baixar o modelo → preencher → importar → conferir na lista.
2. Planilha mista salva com `;` e Windows-1252: erros com o número certo, gravar as boas, baixar os erros, corrigir e
   reimportar.
3. Exportar, importar o próprio arquivo e comparar os campos.
4. Importar com a API caindo no meio: derrubar a API depois do primeiro pedaço, religar, "Continuar" e contar os
   registros no emulador.
5. Limite: `ENTITY_FREE_LIMIT=3` com a cobrança ligada. Crédito: `ENTITY_CREDIT_COST` com saldo menor que o custo.
6. Admin personificando: botões desabilitados, e `POST` e `GET` diretos recusados.
7. Tela só com teclado, do arquivo ao resultado.

Combinações: claro e escuro, 390 px e 1440 px, três idiomas. Auditar `/entities/import` com `/impeccable audit`.
Telas e componentes novos para a `hallmark`: `/entities/import` e `FilePicker`.

Não dá para observar sem ambiente externo: a abertura no Excel de verdade, o rate limit (exige `ARCJET_KEY`) e o limite
de 4,5 MB da Vercel.

## 8. Riscos

| Risco | Tratamento |
|-------|------------|
| Aba fechada no meio e arquivo reenviado duplicam | aviso ao sair; limite documentado |
| Data em inglês britânico lida como americana | mês por extenso na prévia; o modelo pede `AAAA-MM-DD` |
| Importados aparecem fora da ordem da planilha | os do mesmo pedaço têm o mesmo `createdAt`, e o id desempata. Aceito |
| 500 linhas gastam 500 leituras, 500 escritas e a contagem | 2,5% da cota gratuita diária de escrita por importação |
| `bump-ui` | nenhum arquivo de `components/ui` muda |
| `buildCsv` também serve a lista de espera | separador padrão continua `,`; só muda valor que começa com apóstrofo e gatilho ou contém `;` |
| Dado de terceiros na planilha | nota no `ROPA.md`, registro 15 |

**Rollback:** reverter os commits. Os registros importados são `entity` comuns e continuam válidos.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Baixar o modelo**
  O arquivo tem só o cabeçalho, com as seis colunas no idioma da tela. Enviado de volta sem linhas, a tela diz que não
  há linhas para importar e continua na etapa 1.

- [ ] **Sugestão de colunas**
  Cabeçalhos em pt-br, en ou es, com ou sem acento e em qualquer caixa, vêm correspondidos. A pessoa pode trocar a
  coluna. Nome e Tipo sem coluna, ou a mesma coluna em dois campos, impedem de avançar com erro no campo.

- [ ] **Separador e codificação**
  Arquivos com `;` e com `,`, em UTF-8 com BOM, UTF-8 sem BOM e Windows-1252, mostram os acentos certos. Um `.xlsx`
  renomeado para `.csv` é recusado com orientação de salvar como CSV.

- [ ] **Erro por linha com o número da planilha**
  Com uma linha em branco e um campo com quebra de linha antes do erro, o número mostrado é o que o Excel exibe. Cada
  linha recusada diz o campo e o problema.

- [ ] **Linhas boas entram, ruins ficam de fora**
  Nada é gravado antes da confirmação. Depois dela, só as linhas prontas aparecem na listagem, e o arquivo de erros traz
  as recusadas com a coluna "Erro". Corrigido, ele pode ser importado sem outro ajuste.

- [ ] **Valores-limite**
  500 linhas passam e 501 são recusadas com a contagem. Nome com 255 caracteres passa; com 256 ou só espaços é erro.
  Descrição com 10.000 passa. Data 31/02 é erro. Tipo desconhecido é erro. Ativo vazio vira ativo.

- [ ] **Validação repetida na API**
  Uma linha inválida enviada direto à API volta em `rejected` e não é gravada, e as outras do pedaço entram. Envelope
  inválido, `index` 500, `index` repetido ou 101 linhas respondem 400 `VALIDATION_FAILED`. Corpo acima de 1 MiB responde
  413.

- [ ] **Reenvio não duplica nem cobra de novo**
  Repetir um pedaço já gravado responde `created: 0` e `existing` com o total. A contagem de registros e o saldo não
  mudam. Dois envios iguais ao mesmo tempo geram um conjunto de registros e um débito.

- [ ] **Falha no meio**
  Com a rede caindo no segundo pedaço, a tela mostra quantos entraram e oferece "Continuar". Ao terminar, a quantidade
  na lista é igual à de linhas prontas.

- [ ] **Limite do plano**
  Com 2 de 3 usados e 5 linhas prontas, a prévia avisa que cabe 1 e desabilita a confirmação. Se o limite for atingido
  por outra pessoa depois da prévia, a API responde 403 `PLAN_LIMIT_REACHED` e aquele pedaço não grava nada.

- [ ] **Créditos**
  A prévia mostra o custo total e o saldo. Saldo insuficiente bloqueia a confirmação, e a API responde 402
  `CREDITS_INSUFFICIENT` sem gravar. O débito é igual ao custo vezes os registros criados, com o motivo traduzido no
  extrato.

- [ ] **Cobrança desligada**
  No modo `simple`, ou sem as variáveis, a tela não menciona limite nem crédito, e a importação funciona.

- [ ] **Exportação completa**
  O arquivo traz todos os registros ativos da organização, inclusive os de outros membros e os que a tela ainda não
  carregou, com ou sem busca digitada. Registros excluídos e de outra organização não aparecem.

- [ ] **Teto da exportação**
  Acima de 5.000 registros, o arquivo traz os 5.000 mais recentes e a tela avisa. Com 5.000 exatos, não há aviso.

- [ ] **Ida e volta**
  O arquivo exportado, importado em qualquer dos três idiomas, reproduz nome, tipo, descrição, gênero, data e ativo.
  Descrições começando com `=`, `-`, `'=` e `'oi` voltam idênticas.

- [ ] **Personificação**
  Os botões ficam desabilitados e o aviso de somente leitura aparece. `POST /entities/import` responde 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, e `GET /entities/export` responde 403
  `ENTITY_EXPORT_IMPERSONATION_FORBIDDEN`.

- [ ] **Organização vem do contexto**
  Enviar `organizationId` ou `userId` no corpo não tem efeito. Um cursor de outra organização não devolve registro dela.

- [ ] **Duplo clique e saída**
  Dois cliques em confirmar ou exportar disparam uma execução. Sair durante o envio pede confirmação.

- [ ] **Interface**
  A tela funciona em claro e escuro, 390 px e 1440 px, nos três idiomas e só com teclado. O foco vai para o título da
  etapa, e o progresso é anunciado.

---

# Etapa 2: Blueprint

## 10. Contrato e API

### 10.1 SDK

`packages/sdk/src/types/entity/entity.ts`:

```ts
export const ENTITY_IMPORT_MAX_ROWS = 500;
export const ENTITY_IMPORT_BATCH_MAX_ROWS = 100;
export const ENTITY_IMPORT_BATCH_MAX_BYTES = 1_048_576;
export const ENTITY_EXPORT_MAX_ROWS = 5000;

export type EntityImportRecord = Omit<CreateEntityRequest, "photo">;

export type ImportEntitiesRequest = {
    /** Same value on every batch and every retry of one import. */
    importId: string;
    rows: { index: number; record: EntityImportRecord }[];
};

export type ImportEntitiesResultDTO = {
    created: number;
    /** Written by an earlier attempt of the same import. */
    existing: number;
    /** `index` of each row the API refused. */
    rejected: number[];
};

export type EntityUsageDTO = PlanUsageDTO & {
    /** Credits one record costs; `null` when nothing is charged. */
    creditCost: number | null;
};
```

`packages/sdk/src/actions/entity/action.ts`:

```ts
usage(): Promise<EntityUsageDTO>
importBatch(body: ImportEntitiesRequest): Promise<ImportEntitiesResultDTO> // POST /entities/import
exportPage(query?: PageQuery): Promise<PageDTO<EntityDTO>>                 // GET /entities/export
```

Mudança aditiva. `usage()` é consumido por `useEntityUsage.tsx` e `entities/(pages)/(home)/page.tsx:32`; nenhum quebra.

### 10.2 `POST /entities/import`

```ts
export const POST = requireOrganizationApi(
    async (req, ctx) => {
        const parsedBody = await parseRequestJson(
            req,
            ENTITY_IMPORT_BATCH_MAX_BYTES
        );
        if (!parsedBody.ok) {
            return parsedBody.response;
        }
        const parsed = parseImportEntities(parsedBody.value);
        if (!parsed.ok) {
            return parsed.response;
        }
        const { importId, rows, rejected } = parsed.value;
        const { organizationId } = ctx.organization;
        const userId = ctx.subjectProfile.id;

        const outcome = await entityRepository.importInOrganization({
            organizationId,
            importId,
            rows: rows.map(({ index, input }) => ({
                index,
                data: toEntityRecord(input, {
                    organizationId,
                    userId,
                    photo: null,
                }),
            })),
            limit: resolvePlanLimit(ctx.subjectProfile, "entity"),
            charge: creditChargeOf(entityCreditCost(), "entityImport"),
            userId,
        });
        // limit-reached -> 403 PLAN_LIMIT_REACHED
        // charge-refused -> insufficientCredits()
        // ok -> 200 { data: { created, existing, rejected } }
    },
    { plan: entityPlanRequirement }
);
```

Resposta 200, e não 201, porque um reenvio pode não criar nada.

```json
{
  "importId": "7a0c1f7e-6f0e-4b8e-9a43-0d0a2f9d1c55",
  "rows": [
    { "index": 0, "record": { "name": "Padaria Central", "description": "", "type": "customer", "genre": null, "birthdate": null, "enabled": true } }
  ]
}
```

```json
{ "data": { "created": 1, "existing": 0, "rejected": [] } }
```

Schema em `entity.schema.ts`:

```ts
const importEntityRecordSchema = createEntitySchema.omit({ photo: true });

const importEntitiesSchema = z.object({
    importId: z.string().uuid(),
    rows: z
        .array(
            z.object({
                index: z.number().int().min(0).max(ENTITY_IMPORT_MAX_ROWS - 1),
                record: z.unknown(),
            })
        )
        .min(1)
        .max(ENTITY_IMPORT_BATCH_MAX_ROWS)
        .refine((rows) => new Set(rows.map((r) => r.index)).size === rows.length),
});
```

`parseImportEntities` valida o envelope e depois cada `record`: os válidos vão para `rows`, os índices dos inválidos para
`rejected`. Com todas as linhas recusadas, a rota responde 200 sem abrir transação.

`toEntityRecord` sai do corpo do `POST /entities` (`route.ts:93-103`) para `(shared)/lib/entity-record.ts`, e as duas
rotas usam. Sem isso, um campo novo do fork entraria na criação manual e faltaria na importação.

### 10.3 `GET /entities/export`

`requireOrganizationApi` sem `plan`. Recusa personificação primeiro. Depois usa `parseListQuery`,
`entityRepository.listByOrganization` e o mesmo tratamento de `PaginationCursorError` e `isMissingIndexError` da lista,
que é o padrão repetido nas cinco rotas paginadas. Responde `{ data: { items, nextCursor } }` sem `photoUrl`. O índice
composto já existe em `firestore.indexes.json`.

### 10.4 Erros

| `error.code` | Status | Novo? |
|--------------|--------|-------|
| `ENTITY_EXPORT_IMPERSONATION_FORBIDDEN` | 403 | **sim**, `apiErrors` nos 3 idiomas |
| `VALIDATION_FAILED` | 400 e 413 | não |
| `PLAN_LIMIT_REACHED` | 403 | não |
| `CREDITS_INSUFFICIENT` | 402 | não |
| `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 | não |
| `PAGINATION_CURSOR_INVALID`, `PAGINATION_INDEX_MISSING` | 400, 503 | não |
| `AUTH_RATE_LIMITED` | 429 | não |

### 10.5 Persistência

`BaseRepository`:

```ts
export type CreateManyOutcome =
    | { ok: true; created: number; existing: number }
    | { ok: false; reason: "limit-reached" | "charge-refused" };

/**
 * Writes every item or none, and skips the ids already taken, so a repeated request
 * creates nothing twice. `charge` runs after the reads and must stage its writes in `tx`.
 */
protected createManyOnce({ items, scope, limit, charge }: {
    items: { id: string; data: CreateRequest<DTO> }[];
    scope: Query;
    limit: number | null;
    charge?: (tx: Transaction, count: number) => Promise<boolean>;
}): Promise<CreateManyOutcome> {
    const collection = this.db.collection(this.table);
    return this.db.runTransaction(async (tx) => {
        const snapshots = await tx.getAll(
            ...items.map(({ id }) => collection.doc(id))
        );
        const missing = items.filter((_, i) => !snapshots[i].exists);
        const existing = items.length - missing.length;
        if (missing.length === 0) {
            return { ok: true, created: 0, existing };
        }
        if (limit !== null) {
            const counted = await tx.get(scope.count());
            if (counted.data().count + missing.length > limit) {
                return { ok: false, reason: "limit-reached" };
            }
        }
        if (charge && !(await charge(tx, missing.length))) {
            return { ok: false, reason: "charge-refused" };
        }
        for (const { id, data } of missing) {
            tx.create(collection.doc(id), this.stampNew(data));
        }
        return { ok: true, created: missing.length, existing };
    });
}
```

O Firestore recusa leitura depois de escrita na mesma transação. Por isso `charge` é a última leitura e a primeira
escrita. Os ids do lançamento de crédito são gerados fora do callback, que pode rodar mais de uma vez.

`creditRepository.stageDebit(tx, { userId, amount, reason, entryId })`: lê o saldo, devolve `false` se não cobrir, senão
chama `stageEntry`. O `debit` atual (`credit.repository.ts:96-122`) passa a usá-lo, mantendo assinatura e resultado.

`entityRepository.importInOrganization` monta os ids da seção 3.1, passa `activeInOrganization` como escopo e o débito
como `charge`. Importar `creditRepository` de outro repositório tem precedente em `purchase.repository.ts:11`.

O documento tem os mesmos campos da criação manual, com `photo: null`. Nenhum campo novo, nenhum backfill.

`parseRequestJson(req, maxBytes = REQUEST_JSON_MAX_BYTES)` repassa o teto para `exceedsDeclaredLength` e
`readCappedBody`. Os chamadores atuais não mudam.

## 11. App e textos

### 11.1 Arquivos

```
apps/app/shared/lib/
  buildCsv.ts            (editar) delimiter opcional, `;` em NEEDS_QUOTES, proteção reversível,
                         CSV_MIME_TYPE, csvDelimiterFor(locale)
  parseCsv.ts            decodeCsv(bytes), parseCsv(text)
  matchCsvColumns.ts     normalizeCsvLabel(value), matchCsvColumns(header, aliases)
  splitIntoBatches.ts    splitIntoBatches(items, { maxItems, maxBytes })
  panelTitles.ts         (editar) "/entities/import"
apps/app/shared/components/ui/FilePicker.tsx

apps/app/app/[locale]/(authenticated)/(common)/
  paths.ts               (editar) entities.import
  (pages)/entities/
    (validations)/entityCsv.ts                  colunas, nomes aceitos, linha para EntityFormValues, DTO para linha
    (validations)/entityImportMappingSchema.ts  buildEntityImportMappingSchema(dictionary)
    (hooks)/useEntityExport.tsx                 fetchEntitiesForExport + useEntityExport
    (hooks)/useEntityImport.tsx                 sendEntityImport + useEntityImport
    (components)/import/EntityImportSteps.tsx
    (components)/import/EntityImportFileStep.tsx
    (components)/import/EntityImportMappingStep.tsx
    (components)/import/EntityImportReviewStep.tsx
    (components)/import/EntityImportResultStep.tsx
    (pages)/import/{page,layout,loading}.tsx
    (pages)/(home)/EntitiesListClient.tsx       (editar) dois botões
```

`useWaitlistExport.tsx` só troca a constante local `CSV_MIME_TYPE` pela exportada.

Saída do leitor:

```ts
export type CsvRow = { line: number; cells: string[] };
export type ParsedCsv =
    | { ok: true; delimiter: ";" | ","; header: string[]; rows: CsvRow[] }
    | { ok: false; reason: "empty" | "not-text" }
    | { ok: false; reason: "unclosed-quote"; line: number };
```

### 11.2 Envio

`useEntityImport` guarda `importId`, os pedaços e o próximo a enviar. A função de envio percorre os pedaços em
sequência, soma `created + existing`, junta os `rejected` e para no primeiro erro. "Continuar" chama a mesma função a
partir do pedaço que falhou. Uma trava por `ref` evita execução dupla.

O corte usa `ENTITY_IMPORT_BATCH_MAX_BYTES - 1024`, folga para o envelope. O tamanho vem de
`new TextEncoder().encode(JSON.stringify(row)).length`.

Ao terminar ou interromper com algo gravado, invalidar `entities.list()`, `entities.summary()`, `entities.usage()` e
`payments.credits()`, as mesmas chaves da criação manual (`useEntityCrud.tsx:61-73`).

`useFindCreditBalance` ganha `enabled` opcional, para não consultar saldo quando `creditCost` é `null`. A tela pede cota
e saldo de novo ao abrir (`refetchOnMount: "always"`, como no `PlanGate`).

O arquivo e as linhas não entram no cache do React Query.

### 11.3 Textos

Em `entities.ts`, nos três idiomas:

```
entities.export: { action, fileName, success, truncated, createdAt }
entities.import:
  action
  steps:    { label, file, columns, review, result }
  file:     { title, description, choose, replace, hint, template, templateFileName,
              columnsTitle, accepts: { name, type, description, genre, birthdate, enabled },
              errors: { tooLarge, notText, empty, tooManyRows, unclosedQuote } }
  mapping:  { title, description, skip, unnamedColumn, sample, required, duplicated, continue, back }
  review:   { title, totals: { rows, ready, invalid }, tabs: { invalid, ready },
              columns: { line, field, problem }, noInvalid, noReady,
              limit, creditCost, creditInsufficient, buyCredits, confirm, downloadErrors }
  rowErrors: { type, genre, birthdate, enabled, extraColumns, refusedByServer, notSent }
  result:   { title, progress, imported, leftOut, interrupted, resume, finish, viewList,
              errorColumn, errorLine, errorsFileName }
```

Fora desse arquivo: `routes.platform.entities.import` ("Importar entidades" / "Import entities" / "Importar entidades"),
`account.billing.credits.reasons.entityImport` e `apiErrors.ENTITY_EXPORT_IMPERSONATION_FORBIDDEN`.

Cabeçalhos do CSV usam as chaves existentes de `entities.form` e `entities.list`. Textos com quantidade têm forma
singular e plural.

### 11.4 Documentação

| Arquivo | Mudança |
|---------|---------|
| `docs/PAYMENTS.md` | `creditCost` em `usage`; importação no limite e nos créditos; ordem das recusas; cobrar dentro de transação com `stageDebit` |
| `docs/SECURITY.md` | teto de 1 MiB da importação em "Tamanho do corpo"; volume de escrita sob o orçamento padrão |
| `docs/AUTH-PANEL.md` | recusa da exportação personificando, junto da exportação da conta |
| `docs/ROPA.md` | registro 15: planilha importada traz dado de terceiros |
| `docs/FORKING.md` | em "Recurso novo segue o CRUD `entity`": o que copiar para ter importação e exportação |
| `apps/app/CLAUDE.md`, `apps/api/CLAUDE.md` | os helpers da seção 2 |

`CHANGELOG.md` e `BACKLOG.md` ficam para o fechamento da spec. Nada em `docs/PRE-PRODUCTION.md`.

## 12. Ordem e commits

Os textos entram antes do app porque o dicionário é tipado, e sem as chaves o commit do app não compila.

1. `feat(sdk): add entity import and export contract`
2. `refactor(api): share the entity record builder`
3. `feat(api): allow a per-route JSON body cap`
4. `feat(api): create records in bulk once, within plan limit and credits` (repositórios e teste de emulador)
5. `feat(api): add entity import route`
6. `feat(api): add entity export route`
7. `feat(api): expose the entity credit cost in usage`
8. `feat(internationalization): add entity import and export copy`
9. `feat(app): make CSV formula protection reversible and add a delimiter`
10. `feat(app): add CSV reader, column matching and batching`
11. `feat(app): export the entity list as CSV`
12. `feat(app): map spreadsheet rows to entities`
13. `feat(app): add the entity import screen`
14. `docs: document CSV import and export`
15. `docs(features): list-csv-import-export`

Entre 1 e 7 o contrato promete um `creditCost` que a rota ainda não devolve. Compila, porque a rota confere o retorno com
`satisfies PlanUsageDTO`; o commit 7 troca por `EntityUsageDTO`.

Gates: `pnpm turbo run lint typecheck test test:emulator`.

## 13. Decisões tomadas sem você

| # | Decisão | Alternativa descartada | Regra | Produto? |
|---|---------|------------------------|-------|----------|
| D1 | Leitor de CSV próprio | `papaparse` ou `csv-parse`: dependência nova que não resolve codificação nem número da linha | `policy` | não |
| D2 | 500 linhas, gravar as boas com arquivo de erros, qualquer membro exporta | as outras opções da spec | `spec` | sim |
| D3 | Prévia bloqueia quando não cabe no limite ou no saldo | gravar só as primeiras que cabem: a pessoa não escolheria quais | `least_impact` | sim |
| D4 | Exportação recusada personificando | permitir, por ser leitura | `repo_pattern` | sim |
| D5 | Foto fora da importação e da exportação | levar o caminho do arquivo: dois registros dividiriam o mesmo objeto, e trocar a foto de um apagaria a do outro (`entities/[id]/route.ts`, `deleteObjectQuietly`) | `least_impact` | sim |
| D6 | Exportação ignora a busca da tela | exportar só o filtrado: a busca só vê as linhas carregadas | `spec` | sim |
| D7 | Teto de 5.000 na exportação, com aviso | sem teto | `repo_pattern` | sim |
| D8 | Exportar rótulos no idioma da tela e aceitar os três idiomas | exportar valores internos | `least_impact` | sim |
| D9 | `;` em pt-br e es, `,` em en | sempre `,`, que o Excel em português abre numa coluna só | `spec` | sim |
| D10 | Data local pela ordem do idioma da tela | só `AAAA-MM-DD`, que quebra a volta pelo Excel | `spec` | sim |
| D11 | Tipo obrigatório na planilha | assumir "Cliente" | `repo_pattern` | sim |
| D12 | Modelo só com cabeçalho | linha de exemplo | `least_impact` | sim |
| D13 | Nomes visíveis: "Importar planilha", "Exportar todas", "Importar entidades" | - | `least_impact` | sim |
| D14 | Id derivado de `importId` e `index` | coleção de lotes, com expurgo e regra próprios | `repo_pattern` | não |
| D15 | Transação única por pedaço, com débito dentro | `chargeCredits`, com débito e gravação separados | `repo_pattern` | não |
| D16 | Pedaços de 100 linhas e teto de 1 MiB na rota | só dividir em 100 KiB: até 167 requisições em texto legítimo | `least_impact` | não |
| D17 | Orçamento de rate limit padrão | estrito, dividido com o login | `repo_pattern` | não |
| D18 | Sem evento de auditoria | registrar a importação: a criação manual não registra | `repo_pattern` | não |
| D19 | Rota de exportação própria, paginada | reaproveitar `GET /entities`, ou responder tudo de uma vez | `spec` | não |
| D20 | `creditCost` em `GET /entities/usage` | rota nova só para a prévia | `least_impact` | não |

## 14. Perguntas em aberto

Nenhuma impede o desenvolvimento. D3, D4, D5 e D9 são as decisões de produto com mais efeito para quem usa, e as que
mais valem a revisão.

## 15. Não confirmado

- Abertura no Excel com `;` e com `,`: vem do comportamento conhecido do programa. Não foi testada.
- Preços e cotas do Firestore e o limite de resposta da Vercel não foram consultados nesta rodada. O de corpo da Vercel
  está em `docs/SECURITY.md`.
- Tempo de exportar 5.000 registros em 50 páginas sequenciais: não medido. O `/test` deve cronometrar.
- As skills de design não foram carregadas nesta rodada. A direção da seção 5 segue `docs/DESIGN.md`, e o `/develop`
  ainda passa a tela pela `hallmark`.

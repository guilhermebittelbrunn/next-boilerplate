# Critérios de Aceite (Checklist)

Legenda: ✅ verificado, ❌ reprovado, 🔒 não verificado. "e2e" é o app rodando contra o emulador; "API" é chamada HTTP
direta com o app de pé; "unit", "rota" e "emulador" são testes Vitest.

Resultado: 18 ✅, 0 ❌, 1 🔒.

- ✅ **Baixar o modelo**
  O arquivo tem só o cabeçalho, com as seis colunas no idioma da tela. Enviado de volta sem linhas, a tela diz que não
  há linhas para importar e continua na etapa 1.
  *Meio: e2e em pt-br (modelo com `Nome;Tipo;Descrição;Gênero;Data de nascimento;Ativo` e BOM; arquivo só com cabeçalho
  recusado) e unit.*

- ✅ **Sugestão de colunas**
  Cabeçalhos em pt-br, en ou es, com ou sem acento e em qualquer caixa, vêm correspondidos. A pessoa pode trocar a
  coluna. Nome e Tipo sem coluna, ou a mesma coluna em dois campos, impedem de avançar com erro no campo.
  *Meio: e2e (arquivo pt-br aberto na tela em inglês; "Esta coluna já foi usada em outro campo."; em es, "Elige la
  columna de este campo." nos dois obrigatórios) e unit para acento e caixa.*

- ✅ **Separador e codificação**
  Arquivos com `;` e com `,`, em UTF-8 com BOM, UTF-8 sem BOM e Windows-1252, mostram os acentos certos. Um `.xlsx`
  renomeado para `.csv` é recusado com orientação de salvar como CSV.
  *Meio: e2e para `;` com BOM, sem BOM e Windows-1252; unit para `,` e arquivo binário. Nenhum `.xlsx` real foi enviado;
  o e2e recusou um UTF-16 com a mesma mensagem.*

- ✅ **Erro por linha com o número da planilha**
  Com uma linha em branco e um campo com quebra de linha antes do erro, o número mostrado é o da linha na planilha. Cada
  linha recusada diz o campo e o problema.
  *Meio: e2e (erros nas linhas 6, 7, 8, 9 e 11) e unit. Não conferido num Excel de verdade.*

- ✅ **Linhas boas entram, ruins ficam de fora**
  Nada é gravado antes da confirmação. Depois dela, só as linhas prontas aparecem na listagem, e o arquivo de erros traz
  as recusadas com a coluna "Erro". Corrigido, ele pode ser importado sem outro ajuste.
  *Meio: e2e (10 linhas, 5 gravadas, 5 no arquivo de erros com acentos e valor excedente) e unit para a reimportação do
  arquivo de erros.*

- ✅ **Valores-limite**
  500 linhas passam e 501 são recusadas com a contagem. Nome com 255 caracteres passa; com 256 ou só espaços é erro.
  Descrição com 10.000 passa. Data 31/02 é erro. Tipo desconhecido é erro. Ativo vazio vira ativo.
  *Meio: unit (500, 255, 256, espaços, 10.000) e e2e (501, 31/02, tipo desconhecido, Ativo vazio).*

- ✅ **Validação repetida na API**
  Uma linha inválida enviada direto à API volta em `rejected` e não é gravada, e as outras do pedaço entram. Envelope
  inválido, `index` 500, `index` repetido ou 101 linhas respondem 400 `VALIDATION_FAILED`. Corpo acima de 1 MiB responde
  413.
  *Meio: rota (`rejected`, `index` repetido) e API (400 para `importId` ruim, 0 linhas, 101 linhas e `index` 500; 413).*

- ✅ **Reenvio não duplica nem cobra de novo**
  Repetir um pedaço já gravado responde `created: 0` e `existing` com o total. A contagem de registros e o saldo não
  mudam. Dois envios iguais ao mesmo tempo geram um conjunto de registros e um débito.
  *Meio: API (saldo 2 antes e depois, 1 lançamento) e emulador (envios simultâneos).*

- ✅ **Falha no meio**
  Com a rede caindo no segundo pedaço, a tela mostra quantos entraram e oferece "Continuar". Ao terminar, a quantidade
  na lista é igual à de linhas prontas.
  *Meio: e2e com um proxy que descartou a resposta depois de a API gravar; 250 de 250 registros, sem duplicata.*

- ✅ **Limite do plano**
  Com 2 de 3 usados, a prévia avisa que cabe 1 e desabilita a confirmação. Se o limite for atingido depois da prévia, a
  API responde 403 `PLAN_LIMIT_REACHED` e aquele pedaço não grava nada.
  *Meio: e2e (2 linhas prontas) e API (403, contagem igual).*

- ✅ **Créditos**
  A prévia mostra o custo total e o saldo. Saldo insuficiente bloqueia a confirmação, e a API responde 402
  `CREDITS_INSUFFICIENT` sem gravar. O débito é igual ao custo vezes os registros criados, com o motivo traduzido no
  extrato.
  *Meio: e2e e API ("Custo da importação: 10 créditos. Seu saldo: 2."; extrato "Uso: Importação de registros", -5).*

- ✅ **Cobrança desligada**
  Sem as variáveis, a tela não menciona limite nem crédito, e a importação funciona.
  *Meio: e2e. O modo `simple` não foi ligado; ele passa pelo mesmo `isBillingEnabled()`.*

- ✅ **Exportação completa**
  O arquivo traz todos os registros ativos da organização, inclusive os de outros membros e os que a tela ainda não
  carregou. Registros excluídos e de outra organização não aparecem.
  *Meio: e2e (5.000 registros com a lista paginada; nada da outra organização) e emulador (outro membro entra,
  excluído fica de fora). Exportar com uma busca digitada não foi medido no app.*

- ✅ **Teto da exportação**
  Acima de 5.000 registros, o arquivo traz os 5.000 mais recentes e a tela avisa. Com 5.000 exatos, não há aviso.
  *Meio: e2e com 5.001 (aviso "O arquivo tem só as 5.000 entidades mais recentes.") e unit para 5.000 exatos.*

- ✅ **Ida e volta**
  O arquivo exportado, importado em qualquer dos três idiomas, reproduz nome, tipo, descrição, gênero, data e ativo.
  Descrições começando com `=`, `-`, `'=` e `'oi` voltam idênticas.
  *Meio: e2e pt-br para en (9 de 9 iguais, com `=1`, `+55` e quebra de linha) e unit para os demais casos.*

- ✅ **Personificação**
  Os botões ficam desabilitados e o aviso de somente leitura aparece. `POST /entities/import` responde 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, e `GET /entities/export` responde 403
  `ENTITY_EXPORT_IMPERSONATION_FORBIDDEN`.
  *Meio: e2e e API.*

- ✅ **Organização vem do contexto**
  Enviar `organizationId` ou `userId` no corpo não tem efeito. Um cursor de outra organização não devolve registro dela.
  *Meio: API (corpo forjado) e emulador (cursor alheio).*

- ✅ **Duplo clique e saída**
  Dois cliques em confirmar ou exportar disparam uma execução. Sair durante o envio pede confirmação.
  *Meio: hooks (duplo clique) e e2e ("Sair sem salvar?").*

- 🔒 **Interface**
  A tela funciona em claro e escuro, 390 px e 1440 px, nos três idiomas e só com teclado. O foco vai para o título da
  etapa, e o progresso é anunciado.
  *Medido: claro, escuro, 390 e 1440 px; pt-br no fluxo inteiro, en até o resultado, es nas etapas de arquivo e colunas;
  foco no `h2`; progresso dentro de um `output`. Não medido: o fluxo inteiro só com teclado e um leitor de tela real.
  Ao usar "Continuar", o foco cai no `body` (achado A1 do relatório).*

## Roteiro de teste manual

Preparação: `pnpm emulators` (JDK 21), `pnpm seed`, `pnpm dev`. Entre com `user@example.com`, conta do emulador criada
pelo seed (senha em `docs/SETUP.md`).

1. Abra **Entidades**. Esperado: "Exportar todas", "Importar planilha" e "Novo" no cabeçalho.
2. Clique em **Importar planilha**, depois em **Baixar modelo**. Esperado: CSV só com o cabeçalho.
3. Envie o modelo sem preencher. Esperado: "O arquivo não tem linhas para importar."
4. Salve no Excel, como CSV, um arquivo com: uma linha válida com acento; uma sem nome; uma com tipo "Parceiro"; uma com
   data 31/02/2000; uma linha em branco. Envie. Esperado: etapa **Colunas**, com os seis campos já preenchidos.
5. Escolha em **Nome** a coluna de tipo e clique em **Conferir linhas**. Esperado: "Esta coluna já foi usada em outro
   campo." Desfaça.
6. Em **Conferência**, confira totais e o número de cada linha contra o Excel. Baixe as linhas com erro.
7. Clique em **Importar N linhas**. Esperado: "N linhas importadas" e os registros na lista.
8. Corrija o arquivo de erros e importe. Esperado: entra sem ajuste de coluna.
9. Importe 250 linhas e derrube a API no meio. Esperado: "A importação parou". Suba a API e clique em **Continuar**.
   A lista deve ter 250, sem repetição.
10. Repita o passo 9 e clique em **Encerrar**. Baixe o arquivo de erros. Esperado: linhas em dúvida com "O envio caiu
    antes da resposta…" e as demais com "A linha não foi enviada."
11. Durante um envio, clique em outro item do menu. Esperado: "Sair sem salvar?".
12. Em **Entidades**, clique em **Exportar todas**, troque o idioma para inglês e importe o arquivo. Esperado: mesmos
    valores.
13. Com cobrança configurada e `ENTITY_FREE_LIMIT=3`, tente importar mais do que cabe. Esperado: aviso e botão
    desabilitado.
14. Com `ENTITY_CREDIT_COST=5` e saldo menor que o custo. Esperado: "Créditos insuficientes".
15. Entre como `admin@example.com`, mude o **Ambiente** para o painel do usuário e abra a importação. Esperado: aviso de
    somente leitura e botões desabilitados.
16. Repita os passos 1 a 7 só com o teclado, num leitor de tela, em 390 px, nos temas claro e escuro.

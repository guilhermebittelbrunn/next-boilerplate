# Critérios de Aceite (Checklist)

Escopo: formulário local do kickoff (`scripts/kickoff`, porta 3010), `kickoff.json` v2 e o contrato
`kickoff.schema.json`. A ferramenta é só em pt-br e fica fora do i18n dos apps, então não há critério de três
idiomas. Também não há autorização, ownership, modo de produto nem impersonação: o servidor escuta só em
`127.0.0.1` e não tem conta de usuário.

- [x] **Etapa "Mercado e preço" coleta e salva os campos novos**
  A etapa 2 do formulário mostra os painéis Mercado, Monetização, Planos, Palavras-chave e Validação. Ao salvar,
  o `kickoff.json` guarda países em maiúsculas (`br, pt` vira `["BR","PT"]`), os idiomas de lançamento, os
  modelos marcados, cada plano com `unitAmount` inteiro na menor unidade da moeda (R$ 49,90 vira `4990`), as
  palavras-chave por idioma e o veredito com data e justificativa. O status do topo diz "Salvo às HH:MM: 5 arquivos".

- [x] **Digitação contínua entre os campos de um plano**
  Quem digita o nome de um plano e passa para o campo seguinte (Tab ou clique em Preço ou em "O que libera")
  continua com o foco nesse campo e o que digita entra no plano. O mesmo vale depois de trocar a moeda (o foco
  volta ao select e o Tab segue para Cobrança) e depois de marcar um idioma de lançamento (o Tab segue para o
  checkbox seguinte, não para o primeiro do grupo). Renomear uma entidade ou uma tela continua devolvendo o foco
  ao campo seguinte.

- [x] **Preço digitado depois de renomear o plano substitui o valor do campo**
  Num plano novo o preço começa em `0`. Quem digita o nome, aperta Tab e digita `19` tem de ver `19` no campo e
  gravar `unitAmount: 1900` (R$ 19,00), como acontece num Tab sem renomear, em que o navegador seleciona o
  conteúdo do campo e a digitação o substitui. O foco devolvido depois da re-renderização não pode deixar o
  cursor antes do `0` e transformar o valor em `190` (R$ 190,00).

- [x] **Cursor e seleção preservados quando o formulário se reconstrói**
  Renomear uma entidade, uma tela ou um plano reconstrói o formulário, e o campo que recebe o foco fica com o
  mesmo cursor ou a mesma seleção que o Tab nativo daria. Na Rota de uma tela (input de texto), o Tab seleciona o
  conteúdo e a digitação o substitui. No Papel de uma entidade (textarea), o cursor fica onde o navegador o
  deixaria: no início, se a textarea nunca foi focada, ou no último ponto em que a pessoa digitou. Enter no meio
  do nome de uma entidade reconstrói o formulário e o cursor continua no mesmo ponto do texto.

- [x] **Clique em "O que libera" depois de renomear o plano põe o cursor no ponto do clique**
  Quem edita o nome de um plano e clica no meio do texto de "O que libera" fica com o cursor onde o clique caiu,
  sem seleção, e o que digita entra ali. Arrastar para selecionar um trecho funciona igual a quando o nome não
  mudou. Clicar no preço nessa mesma situação seleciona o valor inteiro, porque o input numérico não informa onde
  o clique caiu; a seleção aparece destacada no campo antes de a pessoa digitar.

- [x] **`PRODUCT.md` ganha a seção de mercado e o `DESIGN-PROMPT.md` cita os idiomas**
  O `PRODUCT.md` tem "## Mercado e monetização" com a tabela de países e idiomas, a tabela de planos com o preço
  formatado na moeda (`R$ 49,90`, `CLP 15.000`), as palavras-chave por idioma e a linha do veredito. A aba
  Revisar mostra o mesmo texto que vai para o disco. O `DESIGN-PROMPT.md` traz "Idiomas de lançamento: pt-br
  (padrão), en".

- [x] **Arquivo v1 abre sem perder dado**
  Um `kickoff.json` sem `version`, com `pricing` e `defaultLocale: "es"`, abre no formulário, mostra o texto livre
  de cobrança na etapa nova e, ao salvar, vira `"version": 2` com `launchLocales: ["es"]`. `pricing` e
  `competitors` continuam no arquivo com o mesmo texto.

- [x] **Cobrança em texto livre aparece só enquanto tem texto**
  O campo "Cobrança (texto livre, formato antigo)" só aparece em "Mercado e preço" quando `product.pricing` tem
  conteúdo, e some depois que a pessoa apaga o texto e a etapa é desenhada de novo. A etapa Produto não mostra
  mais o campo nem o seletor de idioma padrão.

- [x] **Idioma padrão travado na lista de lançamento**
  O checkbox do idioma padrão fica marcado e desabilitado, com a dica "O idioma padrão fica sempre marcado".
  Trocar o padrão no select destrava o antigo e trava o novo. Desmarcar um idioma remove a textarea de
  palavras-chave dele, mas as palavras continuam no dado e voltam se o idioma for remarcado.

- [x] **Arquivo inválido recusado com o caminho do campo, sem gravar nada**
  Moeda fora da lista num plano (ex.: `"R$"` ou `"XYZ"`) faz o Salvar responder 400 `INVALID_KICKOFF`: o status
  vira "Não salvo: 1 campo(s) inválido(s)" e um painel `role="alert"` lista
  `monetization.plans.0.currency: valor fora da lista: "R$"`. O `kickoff.json` mantém o mesmo hash. O
  `kickoff:render` com o mesmo diretório sai com código 1 e imprime o mesmo caminho no stderr. Corpo que não é
  JSON responde 400 `INVALID_JSON`.

- [x] **Duplo clique em Salvar com erro não duplica o painel**
  Dois cliques seguidos em Salvar com o arquivo inválido deixam um único painel de issues na tela, com a mesma
  lista.

- [x] **Painel de issues some depois de uma gravação válida**
  Corrigido o campo e salvo de novo, o painel desaparece e o status volta para "Salvo às HH:MM: 5 arquivos".

- [x] **Arquivo editado à mão com moeda malformada não derruba a etapa**
  Com `"currency": "R$"` no disco, a etapa abre, o input de preço usa 2 casas (`step="0.01"`) e a
  pré-visualização mostra o preço cru (`15000 R$`). O select de moeda exibe a primeira opção válida até a pessoa
  escolher outra.

- [x] **`monetization.models` ou `plans` que não são array viram lista vazia**
  Com `"models": "subscription"` no disco, a etapa abre com nenhum modelo marcado e o próximo salvamento grava
  `"models": []`. O valor escrito à mão se perde nesse salvamento, e essa foi a escolha registrada na revisão.

- [x] **Moeda de zero casas decimais**
  Num plano em CLP, o input de preço tem `step="1"` e o valor digitado vai inteiro para `unitAmount` (15000 no
  formulário, `15000` no disco, `CLP 15.000` no `PRODUCT.md`). Trocar a moeda de BRL para CLP não converte o
  valor: `4990` passa a ser lido como `CLP 4.990`.

- [x] **Listas digitadas linha a linha**
  Em palavras-chave e em "O que libera", Enter no fim e linha em branco no meio ficam na textarea enquanto a
  pessoa digita, e o dado guarda só os itens preenchidos, sem espaço nas pontas.

- [x] **Valores-limite do contrato**
  `unitAmount` `0` é aceito; negativo e fracionário são recusados com o caminho do campo. Idioma `fr`, chave `fr`
  em `keywords`, intervalo desconhecido, modelo repetido, data fora de `AAAA-MM-DD` e `version` maior que 2 são
  recusados. Propriedade desconhecida em bloco novo é recusada, inclusive chave herdada do protótipo
  (`toString`, `constructor`); propriedade extra em bloco antigo, como `entities[].inferred`, passa. Kickoff
  vazio normalizado passa.

- [x] **Tema claro, escuro e celular**
  A etapa nova funciona nos dois temas e em 390 px sem rolagem horizontal. No celular, a alternância
  Formulário/Pré-visualização mostra os planos, os modelos, o mercado e o veredito.

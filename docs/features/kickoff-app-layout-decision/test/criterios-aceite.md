# Critérios de Aceite (Checklist)

Feature: o kickoff decide e registra o modo de uso do fork (`split` ou `single`) antes das specs. Superfícies: o
formulário do `pnpm kickoff` (`scripts/kickoff/public`), o servidor local (`scripts/kickoff/server.mjs`), o gerador de
documentos (`scripts/kickoff/documents.mjs`), o contrato `kickoff.schema.json` e a prosa do comando
`.claude/commands/kickoff.md`. O formulário é ferramenta de dev em pt-br, fora do dicionário dos apps, então não há
critério de três idiomas.

- [x] **Escolha "Como o produto roda" no formulário**
  A etapa "Recursos e regras" abre com o painel "Como o produto roda", com dois rádios: "Landing e painel separados"
  (`split`) e "Tudo num endereço só" (`single`). Cada opção traz uma linha sobre endereços, deploys e onde ficam as
  telas do usuário. Abaixo dos rádios, uma linha de texto diz "Validação: a validar no /kickoff." ou "Validado em
  <data> no /kickoff.", sem depender de cor. Arquivo novo ou da versão 2 abre com `split` marcado e "a validar".

- [x] **Cobrança renomeada pelo que faz**
  O select que grava `product.mode` se chama "Cobrança no produto", com "Ligada: planos, checkout e aba de cobrança"
  (`subscription`) e "Desligada: sem planos, checkout nem aba de cobrança" (`simple`). O painel "Monetização" não fala
  mais em navegação, e a descrição do campo no schema diz que ele não muda navegação nem endereços. As frases antigas
  ("Decide navegação", "Onde o usuário opera", "Na landing; painel só do admin") não aparecem em `scripts/`,
  `.claude/commands` nem em `docs/FORKING.md`.

- [x] **`kickoff.json` versão 3 com o bloco `appLayout`**
  O arquivo grava `version: 3` e `appLayout { value, confirmed, confirmedAt }`, obrigatório no schema. Um arquivo da
  versão 2 abre como `split` não confirmado e, ao ser salvo pelo formulário ou pelo `kickoff:render`, ganha só
  `version: 3` e o bloco `appLayout`: nenhum outro campo muda (planos, palavras-chave, veredito, entidades e telas
  continuam iguais). Um arquivo da versão 1 também migra para a 3.

- [x] **Confirmação inválida é descartada e valor fora da lista é recusado**
  `confirmed: true` com `confirmedAt` vazio vira `confirmed: false`, e o `PRODUCT.md` mostra "a validar".
  `appLayout.value` fora de `split`/`single` (ex.: `"both"`) faz o `kickoff:render` sair com código 1 e a mensagem
  `appLayout.value: valor fora da lista: "both"`, sem gravar nada. Pelo formulário, o POST volta 400
  `INVALID_KICKOFF` e o aviso "O arquivo não foi salvo. Corrija:" cita o mesmo caminho; o disco fica intacto.

- [x] **`PRODUCT.md` abre com "Como o produto roda"**
  O bloco vem antes de "## Ideia" e lista modo de uso, validação ("_a validar_ no `/kickoff`" ou "validado em
  <data>"), a recomendação do kickoff com o motivo, onde ficam as telas do usuário, a cobrança, os endereços, os
  deploys e as variáveis. Em `single`, as variáveis trazem `NEXT_PUBLIC_APP_LAYOUT=single`, `APP_ZONE_URL` na `web` e
  `NEXT_PUBLIC_APP_URL=https://example.com` (o domínio único); em `split`, `app.example.com`. A linha antiga "Modo do
  produto" não existe mais.

- [x] **Rótulo das telas conforme o modo**
  Em `single`, telas `app` aparecem como "Área do usuário (apps/app)" no `SCREENS.md`, no `DESIGN-PROMPT.md`, no select
  "Onde" da etapa Telas e na galeria. Em `split`, "Painel do usuário (apps/app)". Telas `admin` ficam "Painel do admin
  (apps/app)" nos dois modos. O `SCREENS.md` abre com a linha do modo e da validação.

- [x] **Wireframe e prompt de design sem barra lateral na área do usuário em `single`**
  Na galeria, o wireframe de uma tela `app` sem design esconde a barra lateral (`.side` com `display: none`) em
  `single`; o de uma tela `admin` continua com ela. O `DESIGN-PROMPT.md` em `single` descreve o cabeçalho de site da
  área do usuário (marca, até 4 links com o Início, menu "Mais") e mantém a barra lateral no admin; em `split`, a barra
  lateral vale para app e admin.

- [x] **Recomendação nos limites**
  Até 3 módulos na área do usuário e organizações desligadas recomendam `single`; com 4 módulos, `split`, com o motivo
  "a partir do 4º, iriam para o menu 'Mais'". Com organizações ligadas, `split`, com o motivo da vaga da Equipe. Telas
  de admin não contam como módulo e são citadas no motivo. A recomendação se atualiza na pré-visualização a cada
  mudança, sem salvar.

- [x] **Formulário aberto não apaga a confirmação gravada pelo `/kickoff`**
  Com o formulário aberto em `split`, o `/kickoff` grava `single` confirmado no disco. Um Salvar disparado pelo anexo
  de design (ou pelo botão Salvar, ou por duplo clique) mantém `single` confirmado no disco, e o formulário passa a
  mostrar `single` marcado e "Validado em <data>". Um POST que manda `confirmed: true` no corpo não forja
  confirmação: o servidor usa a do disco. POST sem `Origin` da própria página volta 403.

- [x] **Trocar o modo no formulário desfaz a confirmação**
  Trocar o rádio para o outro modo mostra "a validar" na hora; salvar grava o modo novo com `confirmed: false`.
  Voltar ao modo confirmado antes de salvar mostra "Validado em <data>" de novo. Com duas abas abertas no mesmo modo
  confirmado, a aba que troca o modo vence a que salva sem mexer, e esta redesenha no modo do disco.

- [x] **Rascunho restaurado com modo diferente do disco**
  Um rascunho do `localStorage` com outro modo entra como troca: aviso "Rascunho restaurado" e "a validar".
  "Descartar e usar o que está salvo" volta ao modo do disco com a validação. Se a pessoa salvar o rascunho sem
  descartar, o modo do rascunho vai para o disco sem confirmação, e o próximo `/kickoff` pergunta de novo (erro no
  sentido seguro, registrado como atalho).

- [x] **Teclado e foco no rádio**
  Setas trocam o modo, o foco continua no rádio marcado depois do redesenho e o anel `:focus-visible` aparece (2 px,
  com contraste de pelo menos 3:1 contra o fundo do cartão).

- [x] **Tema claro, escuro e 390 px**
  A etapa e a pré-visualização funcionam nos dois temas e em 390 px, sem rolagem horizontal da página. Um nome de
  entidade longo e sem espaço quebra dentro do cartão "Como o produto roda". O texto secundário mantém contraste de
  pelo menos 4,5:1 nos dois temas.

- [ ] **`/kickoff` recomenda, pergunta por último e bloqueia o Passo 4**
  O Passo 1 do comando lê a recomendação do bloco do `PRODUCT.md`, pergunta o modo por último com a recomendação como
  primeira opção e as consequências das duas, grava `appLayout` confirmado com a data e roda o render. Com confirmação
  gravada, não pergunta de novo. Sem confirmação, o Passo 4 para e diz por quê. No `--specs` com `.md` antigos, roda o
  render antes de perguntar. O Passo 3 lista `NEXT_PUBLIC_APP_LAYOUT`, o significado de `NEXT_PUBLIC_APP_URL` no modo
  e os deploys, e o Passo 4 passa o modo ao `estrategista-produto`. A prosa está conferida; a execução interativa do
  comando por um modelo não foi exercitada (fica não verificada).

- [x] **`FORKING.md` §0 descreve o modo de uso e o contrato v3**
  O checklist, a tabela dos documentos, o contrato (versão 3, migração da 1 e da 2) e o parágrafo "Modo de uso" com a
  regra da recomendação e a orientação para trocar o modo com specs já escritas estão no §0.

# Critérios de Aceite (Checklist)

Comando `pnpm kickoff:brand [--logo <arquivo>] [--include-defaults] [--yes]`. O status de cada item e o meio que o
provou estão em [`report.md`](report.md).

- [x] **O plano aparece antes de qualquer gravação**
  ✅ O comando imprime a cor de cada tema, o tom do texto sobre ela, a razão de cada par com o mínimo exigido, a cor dos
  e-mails, o raio e os arquivos que mudam. Sem terminal e sem `--yes`, ele sai com código 0 e não grava. No terminal,
  Enter, `n`, Ctrl-D e Ctrl-C também não gravam; só `s` e `sim` gravam.

- [x] **A cor aprovada chega aos dois temas e aos e-mails**
  ✅ Com `#c60113`, os cinco tokens de cor mudam em `:root` e em `.dark`, e `primaryColor` do e-mail recebe o hex
  escolhido. Comentários, ordem e os demais tokens de `globals.css` ficam como estavam.

- [x] **O texto sobre a cor é escolhido por contraste**
  ✅ Os tokens `*-foreground` e o `primaryTextColor` ficam com pelo menos 4,5:1. O valor que já está no arquivo fica
  quando atende; quando não atende, entra o de maior contraste entre o claro e o escuro.

- [x] **A cor reprovada é recusada com alternativa**
  ✅ Com `#facc15`, o comando sai com código 1, mostra os pares que falharam e propõe `#7a6202`. Nenhum arquivo muda, nem
  com `--yes`, nem com um logo válido junto.

- [x] **O padrão do formulário não troca o core sem querer**
  ✅ Com `#18181b` (em qualquer caixa) e `md`, o comando avisa que são os padrões e mantém cor e raio. Com
  `--include-defaults`, aplica os dois, e o raio vira `0.625rem`.

- [x] **O raio escolhido é aplicado**
  ✅ `none`, `sm` e `lg` viram `0rem`, `0.375rem` e `1rem` em `--radius`. Um valor fora da lista, como `huge`, é recusado
  com código 1 em vez de virar `md`. O raio dos botões de e-mail não muda.

- [x] **O logo quadrado gera os ícones do painel e da landing**
  ✅ Com um SVG, ou uma imagem quadrada de 192 px ou mais, o comando gera os cinco arquivos nos tamanhos atuais. O
  `favicon.ico` leva um PNG RGBA mesmo com logo cinza, e o painel continua respondendo. Sem `--logo`, os ícones ficam.
  O logo desenhado dentro das telas não muda.

- [x] **Logo inválido é recusado**
  ✅ Arquivo ausente, retangular, menor que 192 px (fora SVG) ou em formato não aceito sai com código 1 e o motivo. Nada
  é gravado, mesmo com a cor aprovada. Um SVG que aponta para arquivo ou URL externa não carrega o conteúdo.

- [x] **Rodar de novo não muda nada**
  ✅ A segunda execução com os mesmos dados diz "Nada a mudar" e não pergunta. Os sete arquivos, PNG e ICO incluídos,
  ficam com os mesmos bytes.

- [x] **Kickoff ausente ou inválido tem mensagem clara**
  ✅ Sem `docs/product/kickoff.json`, o comando manda rodar `pnpm kickoff` e sai com código 1. JSON quebrado, versão
  futura e `primaryColor` vazio, `red` ou `#fff` também saem com 1, sem stack trace; o erro de cor cita
  `brand.primaryColor`. Flag desconhecida mostra a linha de uso.

- [x] **Falha depois de gravar diz o que fazer**
  ✅ Se um dos dois testes finais falha, o comando sai com código 1, avisa que o `git restore` descarta também o que não
  estava commitado e lista os arquivos. Sem `pnpm` no `PATH`, ele diz que não encontrou o `pnpm`. Se a escrita falha no
  meio, lista o que gravou e o que faltou.

- [ ] **O `/kickoff` oferece o comando no passo de design**
  🔒 O Passo 2 manda mostrar o plano sem gravar, pedir o "sim" e só então rodar com `--yes`; cor recusada vira pergunta
  com a proposta. O texto do comando foi lido na revisão, mas ninguém executou o `/kickoff` com uma pessoa respondendo.

- [x] **A marca aparece nas telas, em claro e escuro, no desktop e no celular**
  ✅ Botão, link, anel de foco, chave ligada, contador de notificações, ícone do item ativo da barra lateral, primeira
  série do gráfico, chamada da landing e botão do e-mail usam a cor nova. Não há rolagem horizontal em 390 px. Ao fim, o
  repositório volta às cores e aos ícones do core.

## Roteiro de teste manual

Comece com `git status --short` vazio, porque o passo final usa `git restore`.

1. Sem `docs/product/kickoff.json`, rode `pnpm kickoff:brand`. Esperado: pede `pnpm kickoff`, código 1.
2. Rode `pnpm kickoff`, escolha a cor `#facc15` na etapa Marca e salve. Rode `pnpm kickoff:brand --yes`. Esperado:
   recusa, proposta `#7a6202`, código 1, `git status` sem arquivo rastreado alterado.
3. Troque a cor para `#c60113` e o raio para `lg`. Rode `pnpm kickoff:brand`. Esperado: o plano e a pergunta
   `Gravar? (s/N)`. Aperte Enter. Esperado: "Nada foi gravado".
4. Prepare um SVG quadrado e rode `pnpm kickoff:brand --logo <arquivo.svg>`. Responda `s`. Esperado: sete arquivos
   gravados e os dois testes passando.
5. Repita o comando do passo 4. Esperado: "Nada a mudar", sem pergunta.
6. Suba o ambiente (`pnpm emulators`, `pnpm seed`, `pnpm dev`).
7. Em `http://localhost:3000/pt-br/sign-in`, confira o botão, os links e o ícone da aba. Aperte Tab e veja o anel de foco
   na cor nova. Troque o tema e repita.
8. Entre com a conta comum do seed. Confira o gráfico do painel, o botão "Novo" e as chaves em Entidades, e o ícone do
   item ativo na barra lateral.
9. Abra `http://localhost:3001/pt-br` e confira "Criar conta" e o ícone da aba, em claro e escuro.
10. Abra `http://localhost:3003/preview/welcome` e confira o botão do e-mail.
11. Reduza a janela para 390 px e repita os passos 7 a 9.
12. Desfaça com
    `git restore packages/design-system/styles/globals.css packages/email/brand.ts apps/app/app 'apps/web/app/[locale]'`
    e apague o `docs/product/` criado no teste, se ele não existia antes.

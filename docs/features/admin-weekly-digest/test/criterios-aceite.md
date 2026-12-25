# Critérios de Aceite (Checklist)

Status: ✅ aprovado (medido), ❌ reprovado, 🔒 não verificável sem infra externa. Total: 22 ✅, 0 ❌, 3 🔒.

- [x] **✅ Semana fechada em UTC**
  O e-mail cobre de segunda 00:00:00.000 até antes da segunda seguinte, em UTC, e compara com os sete dias anteriores. Um registro na segunda 00:00:00.000 ou no domingo 23:59:59.999 entra na semana; um na segunda seguinte 00:00:00.000 fica fora. A execução em qualquer dia da semana calcula a mesma semana fechada.

- [x] **✅ Cinco métricas, cada uma com a semana anterior ao lado**
  O corpo traz cadastros, novas assinaturas, compras avulsas, receita de assinaturas e entradas na lista de espera. Os totais batem com os documentos gravados em cada intervalo. Os registros fora das duas semanas não somam em nenhuma coluna.

- [x] **✅ Receita por moeda, sem conversão e sem impostos**
  Cada moeda tem a sua linha, com zero na semana em que não houve fatura. Fatura com valor pago menor que o imposto conta zero, nunca negativo. Compras avulsas não entram na receita, e reembolsos não são descontados.

- [x] **✅ Assunto com o nome do produto**
  O assunto começa com o nome da marca configurada, por exemplo `Acme Produto: resumo da semana`. O remetente usa o mesmo nome. Dois forks ficam separados na caixa de entrada.

- [x] **✅ Link para o admin e nenhum dado de cliente**
  O único link é `{NEXT_PUBLIC_APP_URL}/{idioma}/admin`, repetido em texto para quem não consegue clicar no botão. O corpo só tem números agregados. Nenhum nome ou e-mail de cliente aparece.

- [x] **✅ Notas sobre UTC e receita**
  O e-mail diz que a semana fecha em UTC. Com cobrança ligada, diz também que a receita soma faturas pagas sem impostos, não desconta reembolsos e não inclui compras avulsas. Sem cobrança, a nota de receita some.

- [x] **✅ Seções desligadas não aparecem**
  Com `NEXT_PUBLIC_PRODUCT_MODE=simple` e a lista de espera desligada, o e-mail mostra só cadastros. Sem cobrança não há menção a assinatura, compra ou receita. Sem lista de espera, a métrica some.

- [x] **✅ Semana sem movimento também é enviada**
  Com o banco vazio, o e-mail sai com zero em todas as linhas. A receita aparece como `0`, sem moeda, porque não houve fatura em nenhuma das duas semanas.

- [x] **✅ Destinatários por variável opcional, até cinco**
  `WEEKLY_DIGEST_RECIPIENTS` aceita endereços separados por vírgula, ignora espaços, caixa e repetidos, descarta inválidos e envia aos cinco primeiros válidos. O log `weekly-digest-recipients-dropped` informa só as contagens. Vazia ou só com vírgulas, a feature fica desligada.

- [x] **✅ Idioma padrão do produto**
  Assunto, corpo e link seguem `NEXT_PUBLIC_DEFAULT_LOCALE` da `apps/api`, com pt-br quando a variável está vazia. Em `en`, o link aponta para `/en/admin`. O espanhol sai do mesmo jeito, com o link em `/es/admin`.

- [x] **✅ Autorização da rota**
  Com `CRON_SECRET` definido, chamada sem cabeçalho ou com segredo errado responde `401 CRON_UNAUTHORIZED`, mesmo sem destinatários. Nada é lido nem enviado.

- [x] **✅ Fork que não usa e ambiente incompleto**
  Sem destinatários, a rota responde `200 {"data":{"enabled":false}}`, com ou sem segredo. Com destinatários, falta de segredo responde `503 CRON_NOT_CONFIGURED`; só endereços inválidos ou falta de `NEXT_PUBLIC_APP_URL`, `503 WEEKLY_DIGEST_UNAVAILABLE`; falta de Resend, `503 EMAIL_NOT_CONFIGURED`.

- [x] **✅ Um e-mail por destinatário por semana**
  A segunda chamada na mesma semana responde `sent: 0` e `skipped` igual ao número de destinatários, sem pedido ao provedor. A marca fica em `weeklyDigest`, um documento por destinatário.

- [x] **✅ Chamadas simultâneas**
  Duas chamadas ao mesmo tempo geram um pedido por destinatário no total. A soma de `sent` das duas respostas é o número de destinatários.

- [x] **✅ Falha parcial do provedor**
  Se o provedor recusa um endereço, a resposta traz `sent: 1, failed: 1` e a semana fica marcada só para quem recebeu. A chamada seguinte envia apenas ao que faltou.

- [x] **✅ Reserva deixada por uma execução morta**
  Uma reserva dentro dos 5 minutos faz o destinatário ser pulado. Vencida, a execução seguinte reserva de novo e envia.

- [x] **✅ Falhas de banco durante o envio**
  Se uma contagem falha, ninguém é reservado e nada sai. Se gravar `sentWeek` ou devolver a reserva falha, os outros destinatários seguem, e o log registra o evento. Coberto por teste unitário.

- [x] **✅ Endereços fora do log e do banco**
  A saída da API e os documentos de `weeklyDigest` não contêm `@`. O documento usa o hash do endereço como id, e a chave de idempotência também.

- [x] **✅ Código de erro traduzido nos 3 idiomas**
  `WEEKLY_DIGEST_UNAVAILABLE` existe em pt-br, en e es, e o teste de paridade passa. A rota só é chamada pelo agendador, então nenhuma tela mostra o texto.

- [x] **✅ Agendamento e build**
  `apps/api/vercel.json` agenda `/cron/weekly-digest` às 11h UTC todo dia, e a rota envia só a semana pendente. O `next build` da API lista a rota.

- [x] **✅ Tema claro e escuro**
  O template não declara tema escuro, e `prefers-color-scheme: dark` não muda as cores. Com a inversão forçada do Chrome os textos continuam legíveis. No claro, o menor contraste medido nesta rodada foi 6,02:1 no texto secundário; o rodapé, medido na primeira, tem 5,76:1.

- [x] **✅ Sem rolagem horizontal em 1280, 375 e 320 px com valores grandes**
  A largura da página fica igual à da janela nos 3 idiomas, com valores de até dez dígitos inteiros, marca longa, zeros e seções desligadas, e as colunas não encostam. Em `pt-br` e `es`, o valor comum de sete dígitos quebra só entre símbolo e número. Limitação aberta (P2): em `en`, que não põe espaço depois do símbolo, o número parte no meio em 320 px, por exemplo a partir de `R$123,456.00` e `$1,234,567.00`.

- [ ] **🔒 Entrega em caixa real**
  Gmail, Outlook e Apple Mail podem inverter cores e redimensionar o conteúdo de formas que o navegador não reproduz. Precisa de domínio verificado na Resend e de um envio real.

- [ ] **🔒 Disparo pela Vercel**
  O agendamento só existe depois do deploy. Conferir no painel da Vercel e por `curl` com o segredo.

- [ ] **🔒 Janela de idempotência e limite de taxa da Resend**
  O servidor falso registra a chave enviada, mas não reproduz como a Resend trata a repetição nem o limite de pedidos por segundo.

## Roteiro de teste manual

Pré-requisitos: JDK 21, `pnpm emulators`, API na porta 3002 com `CRON_SECRET` gerado na hora, `RESEND_TOKEN` fictício com prefixo `re_`, `RESEND_BASE_URL` apontando para um servidor local que grava os pedidos, e destinatários `@example.com`. Nunca use chave real neste roteiro. Para a receita aparecer, preencha também `STRIPE_SECRET_KEY` (`sk_test_...`) e `STRIPE_WEBHOOK_SECRET` (`whsec_...`) com valores fictícios.

| # | Passo | Resultado esperado |
|---|---|---|
| 1 | Sem `WEEKLY_DIGEST_RECIPIENTS`, `GET /cron/weekly-digest` com o segredo | `200`, `enabled: false` |
| 2 | Mesmo ambiente, sem cabeçalho e com segredo errado | `401 CRON_UNAUTHORIZED` |
| 3 | Com destinatários e sem `CRON_SECRET` | `503 CRON_NOT_CONFIGURED` |
| 4 | Destinatários só inválidos (`nope`) | `503 WEEKLY_DIGEST_UNAVAILABLE` |
| 5 | Sem `RESEND_TOKEN` | `503 EMAIL_NOT_CONFIGURED` |
| 6 | Gravar cadastros, faturas, assinaturas, compras e inscrições dentro, fora e nos limites da semana; dois destinatários; chamar | `sent: 2`, um pedido por destinatário, totais iguais aos gravados |
| 7 | Chamar de novo | `sent: 0`, `skipped: 2`, nenhum pedido novo |
| 8 | Apagar `weeklyDigest` e disparar duas chamadas ao mesmo tempo | dois pedidos no total |
| 9 | Apagar `weeklyDigest`, fazer o servidor falso recusar um endereço, chamar, aceitar de novo e chamar | `sent: 1, failed: 1`, depois `sent: 1, skipped: 1` |
| 10 | Seis endereços válidos e um inválido | `sent: 5`; log com `invalid=1 overLimit=1` |
| 11 | Reiniciar com `NEXT_PUBLIC_DEFAULT_LOCALE=en`, `NEXT_PUBLIC_PRODUCT_MODE=simple` e sem lista de espera | assunto `... weekly summary`, só `Sign-ups`, link `/en/admin` |
| 12 | Gravar faturas de 123456789 em `brl`, `usd` e `clp` nas duas semanas e abrir o HTML capturado em 1280, 375 e 320 px | sem rolagem horizontal; em `pt-br` e `es`, quebra só entre símbolo e número; em `en` a 320 px, o número de `R$` e `$` parte no meio (limitação conhecida) |
| 13 | Repetir o passo 12 com `prefers-color-scheme: dark` e com o Chrome iniciado com `--enable-features=WebContentsForceDark` | cores iguais no primeiro; texto legível no segundo |

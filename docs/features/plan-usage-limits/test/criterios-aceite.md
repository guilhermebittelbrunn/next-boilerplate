# Critérios de Aceite (Checklist)

Feature: limites numéricos por plano (`plan-usage-limits`). Status medido no `/test` de 2026-12-17:
✅ verificado e correto · ❌ falhou · 🔒 não verificado (motivo no próprio critério). O meio de cada
verificação e os números estão em `report.md`.

- [x] ✅ **Lista abaixo do teto mostra o uso**
  Com cobrança ligada e `ENTITY_FREE_LIMIT="3"`, uma conta gratuita com duas entidades ativas vê "2 de 3
  entidades no seu plano" na descrição do cabeçalho, e o botão "Novo" continua ativo. Sem teto (env vazia,
  cobrança desligada ou modo `simple`), a descrição não aparece e a tela fica igual à de antes da feature.

- [x] ✅ **No teto, o botão de criar desabilita e o convite aparece**
  Quando `used >= limit`, o "Novo" fica desabilitado e um cartão "Limite do plano atingido" aparece acima
  da tabela, com o botão "Ver planos" apontando para `/<locale>/account?tab=billing`. O texto existe nos três
  idiomas ("3 de 3 entidades no seu plano", "3 of 3 entities on your plan", "3 de 3 entidades en tu plan").

- [x] ✅ **Criar pela URL no teto devolve `PLAN_LIMIT_REACHED` traduzido**
  Quem abre `/entities/create` direto e salva no teto recebe 403 com `error.code` `PLAN_LIMIT_REACHED`, e o
  toast mostra a mensagem do idioma ativo (pt-br, en, es). O formulário não é bloqueado antes do envio; a
  recusa vem da API.

- [x] ✅ **A API recusa sozinha, sem depender da UI**
  `POST /entities` acima do teto responde 403 `PLAN_LIMIT_REACHED` mesmo chamado fora do app. A contagem e o
  teto são lidos no servidor (perfil do sujeito e organização da sessão); nenhum id do cliente entra na
  conta.

- [x] ✅ **Restaurar no teto também é recusado**
  Se a vaga foi ocupada depois de uma exclusão, `POST /entities/:id/restore` responde 403
  `PLAN_LIMIT_REACHED` e o registro continua excluído. Registro de outra organização responde 404, e
  registro já ativo responde 200 sem olhar o teto.

- [x] ✅ **Excluir e desfazer atualizam o uso**
  No teto, excluir uma entidade leva a descrição a "2 de 3", reativa o "Novo" e tira o convite. Desfazer
  pelo toast restaura o registro e devolve "3 de 3", com o convite e o botão desabilitado de volta, sem
  recarregar a página.

- [ ] 🔒 **Dois envios simultâneos não passam do teto**
  Com uma vaga livre, duas criações simultâneas, ou uma criação e uma restauração, terminam com uma aceita
  e a outra recusada, e a contagem final é igual ao teto. Criar × criar e criar × restaurar estão provados
  no emulador; restaurar × restaurar não tem teste próprio (usa a mesma leitura da contagem dentro da
  transação). O comportamento no Firestore de produção não foi medido.

- [x] ✅ **Conta acima do teto depois de um rebaixamento**
  Uma conta com mais registros que o teto (quatro com teto três) vê "4 de 3", o convite e o "Novo"
  desabilitado. Os registros existentes continuam visíveis e editáveis; só a criação é barrada. Registro
  desativado (`enabled: false`) conta, porque o teto conta tudo que não foi excluído.

- [x] ✅ **Assinante não tem teto**
  Com uma assinatura viva no perfil, `GET /entities/usage` devolve `{ limit: null, used: null }`, o
  indicador some, e a criação acima de três responde 201. Medido com a assinatura gravada direto no perfil
  do emulador; o caminho pelo checkout está no critério seguinte.

- [ ] 🔒 **Assinar pelo checkout libera a criação**
  Assinar com o cartão de teste `4242…` e voltar à lista deve tirar o indicador e liberar a criação. Não há
  chave de teste da Stripe no ambiente local, então o checkout e o webhook não rodaram.

- [x] ✅ **Modo degradado: cobrança desligada**
  Sem chaves da Stripe, `GET /entities/usage` responde 200 `{ data: { limit: null, used: null } }` mesmo com
  `ENTITY_FREE_LIMIT="3"`. Criar (201), excluir (204) e restaurar (200) seguem como antes. Nenhum caminho
  responde 500 por falta de configuração.

- [x] ✅ **Env vazia ou malformada é tratada como ausente**
  `ENTITY_FREE_LIMIT` vazia, `"abc"`, `"-1"` ou `"2.5"` vira "sem teto" e a API sobe. `"0"` é um teto válido
  (nenhuma criação gratuita).

- [x] ✅ **Admin personificando vê o uso do personificado**
  O admin atuando como a conta no teto vê "3 de 3", o convite e o banner "Modo somente leitura". O "Novo" e
  os switches de ativo ficam desabilitados como já ficavam. Escrita personificada é recusada pelo guard antes
  de o teto ser olhado.

- [x] ✅ **O uso é da organização da sessão**
  Duas contas comuns do mesmo ambiente veem contagens diferentes (2 e 4), cada uma da própria organização.
  A rota de uso não aceita parâmetro de escopo.

- [x] ✅ **O uso chega no primeiro paint**
  O HTML servido pela página da lista já contém "2 de 3 entidades no seu plano", porque o uso é buscado no
  servidor junto da lista (fora da personificação). O texto não pisca depois da hidratação.

- [x] ✅ **Gate de recurso vem antes do teto**
  Quando a entidade exige um recurso do plano que a pessoa não tem, a criação responde
  `PLAN_FEATURE_REQUIRED` e o teto nem é consultado.

- [x] ✅ **Tema, mobile e contraste**
  Em 390 px, light e dark, a descrição em es cabe numa linha (358 px de largura, 20 px de altura), sem
  rolagem horizontal na página. O texto do uso, a descrição do convite e o "Ver planos" passam de 4,5:1 nos
  dois temas. O foco por teclado no "Ver planos" mostra anel de 3 px.

- [ ] 🔒 **Número grande formatado por idioma**
  Com teto de quatro dígitos, o número segue o idioma ("1.000" em pt-br, "1,000" em en). O código usa
  `Intl.NumberFormat(locale)`, mas a demonstração só tem teto de um dígito e nenhum teste cobre o
  separador.

- [ ] 🔒 **Membro assinante numa organização de dono gratuito**
  O teto usa o plano de quem cria e conta a organização inteira, então um membro assinante pode levar a
  organização acima do teto do dono. A regra está escrita no `PAYMENTS.md` e é decisão em aberto; não foi
  percorrida.

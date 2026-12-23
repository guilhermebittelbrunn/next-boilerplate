# Critérios de Aceite (Checklist)

Legenda: ✅ passou, ❌ falhou, 🔒 não verificável sem infra externa. O meio de cada verificação vai no fim do item:
"execução" é a API rodando contra os emuladores, com um servidor local no lugar da Resend.

- ✅ **Troca, definição e redefinição de senha geram um aviso**
  Cada operação concluída envia um e-mail ao endereço da conta, com texto próprio. Senha atual errada
  (`ACCOUNT_CURRENT_PASSWORD_INVALID`) e código de redefinição inválido (`AUTH_OOB_CODE_INVALID`) não enviam nada.
  Meio: execução e teste de rota.

- ✅ **O aviso de senha sai mesmo quando encerrar as sessões falha**
  A senha já mudou, então o titular precisa saber. A rota responde o mesmo erro de antes e agenda o aviso uma vez.
  Meio: teste de rota com mock. A falha de revogação não foi provocada em execução.

- ✅ **Vincular e desvincular um método geram um aviso com o nome do método**
  O texto traz Google, GitHub, Microsoft ou Senha, e um provedor desconhecido aparece pelo id. Desvincular a senha
  envia ao endereço que a conta tinha antes, e remover o último método (`ACCOUNT_SIGN_IN_METHOD_LAST`) não envia.
  Meio: execução (Google e senha) e render (demais nomes).

- ✅ **Repetir a confirmação do mesmo vínculo não repete o e-mail**
  Dez `POST /account/sign-in-methods/linked` em série ou em paralelo resultam em um e-mail. Desvincular e vincular de
  novo gera aviso novo. Meio: execução, sete rodadas de dez chamadas paralelas e uma de dez em série.

- ✅ **Ligar e desligar o segundo fator geram um aviso cada**
  Código errado não envia. Desligar com um código de recuperação envia só o aviso de desligamento. Meio: execução.

- ✅ **Usar um código de recuperação no login gera um aviso**
  Entrar com o código do aplicativo não gera esse aviso, e um código de recuperação inválido também não. Meio: execução.

- ✅ **Acesso de navegador e sistema ainda não vistos gera um aviso**
  O e-mail diz o navegador e o sistema. Entrar de novo pelo mesmo par, inclusive depois de encerrar a sessão, não gera
  outro, e oito requisições paralelas da mesma sessão geram um só. Dois logins distintos no mesmo par novo, ao mesmo
  tempo, geraram um e-mail em 6 de 8 rodadas e dois em 2, o que o plano e a revisão aceitam. Meio: execução.

- ✅ **O primeiro acesso não gera aviso**
  Vale para a conta recém-criada. Sessão criada sem o campo de verificação (o caso das anteriores à entrega) segue em
  uso sem gerar aviso, e a conta que já tem sessões com dispositivo é comparada com elas. Meio: execução.

- ✅ **Navegador não reconhecido não gera aviso**
  Uma requisição com user agent `node` não dispara nada. Quando a mesma sessão traz depois um dispositivo reconhecido e
  novo, o aviso sai. Meio: execução.

- ✅ **Segundo fator pendente não conta como acesso**
  Com a senha certa e o desafio sem resposta, nada é enviado. Depois do código aceito, a primeira requisição autenticada
  envia o aviso. Meio: execução.

- ✅ **Conta sem perfil ou com e-mail nunca confirmado não recebe aviso de dispositivo**
  Uma conta criada direto no Auth, sem perfil e com texto no nome de exibição, fez dois logins com navegadores
  diferentes e não recebeu nada. A conta comum não confirmada também não. Meio: execução e teste unitário.

- ✅ **O texto diz o que mudou, quando e o que fazer, no idioma da pessoa**
  O idioma é o das preferências, depois o do cadastro, depois o padrão. O horário vem em UTC e identificado, sem IP,
  localização, token nem marcador sem preencher. Meio: execução (pt-br, en, es) e render das onze variações nos três
  idiomas.

- ✅ **Os links levam à tela certa**
  O botão abre a aba Segurança; deslogada, a pessoa faz login e volta para `?tab=security`. O admin cai em
  `/admin/account`, e o segundo link abre "Esqueci minha senha". Meio: execução com `agent-browser`.

- ✅ **Provedor fora do ar não afeta a operação**
  Com o provedor em 401, respondendo em 8 s ou recusando conexão, a troca de senha e o login respondem 200. Os tempos
  medidos ficaram entre 38 e 53 ms com 401 e com provedor lento, e em 143 ms com conexão recusada (primeira chamada da
  conta). O log traz só template, motivo e idioma. Meio: execução.

- ✅ **Sem e-mail configurado, nada muda**
  Com `RESEND_*` vazias, troca, redefinição, segundo fator, vínculo e login funcionam, nenhum envio é tentado, nenhum
  log novo aparece e o documento de sessão não ganha campo. Meio: execução.

- ✅ **Personificar não avisa o titular**
  O admin que lê a conta de outra pessoa não gera aviso para ela, e a escrita personificada responde
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`. O admin continua recebendo os avisos da própria conta. Meio: execução.

- ✅ **O e-mail cabe na tela do celular**
  A 375 px nada rola na horizontal, com nome de exibição ou sem ele. Na primeira passagem este item falhou:
  `maria.oliveira.qa@example.com` no lugar do nome levava a página a 450 px. Com o título corrigido, endereços de 26, 29 e
  137 caracteres medem 375 de `scrollWidth` em 375 de janela, em pt-br, en e es. Meio: `agent-browser` sobre o HTML
  renderizado e sobre o HTML que o `sendEmail` entregou a um servidor local.

- ✅ **O e-mail tem aparência igual nos temas claro e escuro**
  O template tem tema claro fixo. As capturas com o navegador em modo escuro saíram iguais às do modo claro, byte a
  byte. Meio: `agent-browser`. Como cada cliente de e-mail recolore a mensagem não foi medido.

- 🔒 **O aviso chega a uma caixa de entrada real**
  Depende de domínio verificado na Resend. Também dependem de produção o `NEXT_PUBLIC_APP_URL` na `api` e o índice
  composto de `auditEvent` publicado, sem o qual a confirmação repetida de vínculo volta a enviar.

## Roteiro de teste manual

Preparação: emuladores (JDK 21), `apps/api` com `RESEND_FROM`, um `RESEND_TOKEN` fictício começando em `re_`,
`RESEND_BASE_URL` apontando para um servidor local que grave as requisições, `AUTH_SECOND_FACTOR_KEY` gerada na hora e
`NEXT_PUBLIC_APP_URL` da `app`. Nunca use chave real. Contas no padrão `qa-security-alerts-<caso>@example.com`.

1. Cadastre uma conta, confirme o e-mail e entre. Esperado: só o código de confirmação, nenhum aviso.
2. Saia e entre de novo no mesmo navegador. Esperado: nada.
3. Entre por outro navegador ou sistema. Esperado: um "Novo acesso à sua conta", com navegador, sistema e horário UTC.
4. Entre de novo por esse segundo navegador. Esperado: nada.
5. Em Conta > Segurança, troque a senha errando a atual. Esperado: erro na tela e nenhum e-mail.
6. Troque a senha corretamente. Esperado: "Sua senha em ... foi trocada".
7. Peça "Esqueci minha senha", abra o link capturado e redefina. Esperado: o e-mail do link e depois "foi redefinida".
8. Vincule o Google. Esperado: um "método de login foi adicionado" com "Google".
9. Desvincule o Google. Esperado: "método de login foi removido".
10. Numa conta criada pelo Google, defina uma senha. Esperado: "Uma senha foi definida".
11. Ligue o segundo fator. Esperado: "Verificação em duas etapas ativada".
12. Entre por um navegador novo e pare na tela do código. Esperado: nada. Informe o código. Esperado: um "Novo acesso".
13. Entre com um código de recuperação. Esperado: "Um código de recuperação foi usado".
14. Desligue o segundo fator. Esperado: "Verificação em duas etapas desativada".
15. Mude o idioma da conta para en e es e repita um evento. Esperado: assunto e corpo no idioma escolhido.
16. Abra o botão do e-mail sem sessão, faça login e confira a aba Segurança. Repita com um admin.
17. Faça o servidor de captura responder 401 e troque a senha. Esperado: sucesso na tela e uma linha
    `[email] failed template=security-alert` no log, sem endereço.
18. Reinicie a `api` sem `RESEND_*` e repita os passos 3 e 6. Esperado: nenhum envio e nenhum log de e-mail.
19. Como admin personificando outra conta, navegue pelas telas. Esperado: nenhum aviso ao titular.
20. Com uma conta sem nome de exibição, abra o e-mail capturado em 375 px e em 1280 px. Esperado: nenhuma rolagem
    horizontal, o endereço quebrando dentro do título quando não couber e o cartão com a largura dos demais e-mails.

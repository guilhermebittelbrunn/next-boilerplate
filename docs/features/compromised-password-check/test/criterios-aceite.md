# Critérios de Aceite (Checklist)

- [ ] **Senha comum recusada nos cinco pontos que gravam senha**
  Cadastro, redefinição, troca, definição da primeira senha e criação de usuário pelo admin respondem `400` com `AUTH_PASSWORD_COMPROMISED` para uma senha da lista local, como "12345678". Nenhuma chamada ao Firebase acontece antes da recusa, então ela não revela se o e-mail existe nem se a senha atual estava certa.

- [ ] **Comparação com a lista ignora só maiúsculas**
  "PASSWORD" é recusada como "password". Espaço no fim conta: "password " é outra senha. O texto digitado é gravado sem alteração.

- [ ] **Lista local não depende de rede nem da variável**
  A senha comum é recusada com o serviço externo fora do ar e com `PWNED_PASSWORDS_ENABLED="false"`. Nos dois casos nenhum pedido sai para o serviço.

- [ ] **Senha vazada fora da lista é recusada**
  Com a consulta ligada, uma senha que o Pwned Passwords conhece recebe o mesmo `400`. Só os 5 primeiros caracteres do SHA-1 saem da API, com `Add-Padding`; linha de preenchimento com contagem zero não recusa.

- [ ] **Serviço fora do ar ou lento não bloqueia**
  Erro de rede, status fora de 2xx e resposta que não termina deixam a senha passar, a última depois de 2 segundos. O log registra `pwned-password-lookup-failed` com `requestId` e o motivo.

- [ ] **Consulta desligável**
  `PWNED_PASSWORDS_ENABLED="false"`, sem distinguir maiúsculas e aparando espaços, desliga a consulta. Vazio ou ausente mantém ligada. Contra o emulador de Auth a consulta também não roda.

- [ ] **Motivo no campo, nos 3 idiomas**
  Nas seis telas o campo da senha nova fica `aria-invalid`, recebe foco com o texto selecionado e mostra a mensagem em pt-br, en ou es com o código da requisição. Nenhum toast aparece.

- [ ] **Recusa não consome o link de redefinição**
  Depois de uma ou mais recusas, o mesmo link aceita uma senha válida e o login funciona com ela.

- [ ] **Troca recusada mantém a sessão**
  A pessoa continua na aba Segurança, e recarregar a página não pede login.

- [ ] **Primeira senha em conta só com Google**
  A recusa aparece no campo depois que a janela do provedor fecha, a conta não ganha senha, e uma nova tentativa abre a janela de novo.

- [ ] **Autorização e posse inalteradas**
  Sem sessão as rotas autenticadas respondem como antes; usuário comum não cria usuário; o admin personificando não troca nem define senha de outra pessoa. Os guards rodam antes da checagem, e não há recurso com dono novo (não há caso de 404).

- [ ] **Senha antiga continua entrando**
  Conta criada antes da regra com senha comum faz login normalmente. A checagem vale só para senha nova.

- [ ] **Nada sensível no log**
  O log da API não contém senha digitada, hash completo nem prefixo consultado.

- [ ] **Lista fora do navegador**
  Nenhum bundle de `apps/app` ou `apps/web` carrega a lista de senhas.

- [ ] **Tema e tela pequena**
  A mensagem é legível em claro e escuro (contraste mínimo 4,5:1) e não causa rolagem horizontal em 390 px.

- [ ] **Saída da tela durante o envio (limite aceito)**
  Na troca, na primeira senha e na criação pelo admin, quem sai antes da resposta não recebe aviso da recusa. A conta ou a senha não são gravadas.

## Roteiro de teste manual

| # | Passo | Entrada | Resultado esperado |
|---|---|---|---|
| 1 | Cadastro em `apps/web` e `apps/app` | e-mail novo, "12345678" nos dois campos | mensagem no campo Senha, sem toast, sem conta criada |
| 2 | Repetir o passo 1 | uma frase longa e inédita | conta criada |
| 3 | Pedir redefinição e abrir o link | "12345678" duas vezes | duas recusas no campo |
| 4 | No mesmo link | senha aceita | tela "Senha alterada" e login com a senha nova |
| 5 | Conta, aba Segurança | senha atual correta, nova "12345678" | recusa no campo; recarregar mantém a sessão |
| 6 | Conta só com Google, definir senha | "12345678", escolher a conta na janela; repetir | recusa no campo; a janela abre de novo |
| 7 | Admin, Criar Usuário | "12345678" | recusa no campo; usuário não aparece na lista |
| 8 | Login de conta antiga com senha comum | credenciais antigas | entra |
| 9 | API real (sem emulador) | senha vazada fora da lista | recusa; com a variável em `false`, aceita |
| 10 | Log da API | procurar as senhas usadas | nenhuma ocorrência |

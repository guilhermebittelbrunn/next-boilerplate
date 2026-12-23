# Critérios de Aceite (Checklist)

Status: ✅ passou · ❌ falhou · 🔒 não verificado.

- [x] ✅ **Admin vê todas as chaves e escolhe entre três modos**
  A tela `/admin/feature-flags` lista cada chave com nome, descrição, data de revisão e o modo atual. Os modos são "Desligada", "Ligada para todos" e "Ligada para contas escolhidas", e uma chave nunca salva mostra o selo "Padrão do código". Medido no browser em pt-br, en e es.

- [x] ✅ **Liberação por conta vale só para a conta escolhida**
  Com a chave liberada para `user@example.com`, essa pessoa vê a seção e o item no índice do playground. `user2@example.com` não vê nenhum dos dois e recebe 403 `FEATURE_DISABLED` na chamada direta.

- [x] ✅ **A mudança vale em até um minuto, sem deploy**
  O app de uma aba aberta aplica a mudança em até 60 s e a chamada direta à API em até 15 s. Medido com uma instância da API: 1,4 s na API, 8 s a 40 s no app. O caso de várias instâncias depende do TTL de 15 s e não foi medido.

- [x] ✅ **Desligar bloqueia quem chama a API, mesmo com a tela ainda aberta**
  Com a seção ainda visível, o botão do exemplo mostra o aviso "Este recurso não está disponível para a sua conta." e a seção some na consulta seguinte. A lista de contas continua guardada para quando a chave voltar ao terceiro modo.

- [x] ✅ **O terceiro modo exige ao menos uma conta e no máximo 100**
  Sem conta, o formulário mostra "Adicione ao menos uma conta.", leva o foco ao seletor e não envia; a mensagem some ao adicionar alguém. Com 100 contas o botão "Adicionar" fica desabilitado, e a chamada direta com 101 ou com zero responde 400 `VALIDATION_FAILED`.

- [x] ✅ **Conta inexistente e chave inexistente são recusadas**
  `PUT` com organização que não existe responde 400 `FEATURE_FLAG_ACCOUNT_INVALID`. Chave fora do registro, inclusive `__proto__`, responde 404 `FEATURE_FLAG_NOT_FOUND`.

- [x] ✅ **Só o admin gerencia as chaves**
  Uma conta comum recebe 403 `ADMIN_FORBIDDEN` no `PUT`, e uma chamada sem token recebe 401. O `PUT` durante personificação é recusado pelo guard de admin, coberto pelos testes de rota.

- [x] ✅ **Personificação segue a conta personificada**
  O admin que atua como uma conta liberada vê a seção. Ao trocar para uma conta não liberada, a seção some sem recarregar a página.

- [x] ✅ **Salvar sem mudar nada não deixa rastro**
  O aviso diz "Chave salva.", o `updatedAt` do documento não muda e nenhum evento de auditoria é criado. Cada mudança real gera um evento: seis mudanças, seis eventos.

- [x] ✅ **Resposta antiga da lista não desfaz o salvamento**
  Com a resposta de `GET /feature-flags` atrasada em 10 s e um salvamento no meio, o formulário manteve o modo salvo. O teste `useUpdateFeatureFlag.test.tsx` cobre o mesmo caso.

- [ ] ❌ **Pessoa escolhida no seletor e não adicionada**
  O admin escolhe alguém e clica em "Salvar" sem "Adicionar": a tela responde "Chave salva.", o nome continua no seletor e a pessoa não recebe acesso. O esperado é incluir a pessoa ou avisar que ela ficou de fora.

- [x] ✅ **API fora do ar não derruba o painel comum**
  A aba aberta continua com o playground de pé, e a seção e o item do índice somem, que é o padrão da chave.

- [ ] 🔒 **Falha da listagem no admin mostra erro e "Tentar de novo"**
  Sem a lista, a tela não desenha formulário nem valor padrão. Só o teste de componente cobre: com a API inteira fora, a carga da página do admin termina em `ERR_TOO_MANY_REDIRECTS`, igual em `/admin/users`.

- [x] ✅ **Três idiomas**
  A tela do admin e a seção do playground aparecem traduzidas em pt-br, en e es. A paridade de chaves passa nos testes de `@repo/internationalization`.

- [x] ✅ **Mobile e tema escuro**
  Em 390 px não há rolagem horizontal, um e-mail longo sem espaços quebra dentro da lista e 100 contas rolam numa caixa de 286 px. O contraste no tema escuro foi conferido só a olho.

- [ ] 🔒 **Alvo de toque e auditoria de design**
  "Remover" mede 32 px de altura e usa `hit-area`, que só amplia o alvo em ponteiro grosso; o navegador da medição usa ponteiro fino. O `/impeccable audit` e o `critique` não rodaram por falta de tempo.

# Roteiro de teste manual

Suba os emuladores, rode o seed, a `api` e o `app`. As contas do seed estão em `docs/SETUP.md`.

| Passo | Ação | Esperado |
|---|---|---|
| 1 | Entrar como admin e abrir `/pt-br/admin/feature-flags` | uma seção "Exemplo do playground", modo "Desligada", selo "Padrão do código" |
| 2 | Em outra janela, entrar como `user@example.com` e abrir `/pt-br/playground` | sem a seção "Recurso de exemplo" |
| 3 | No admin, escolher "Ligada para contas escolhidas" e salvar sem contas | "Adicione ao menos uma conta.", foco no seletor |
| 4 | Buscar `user@`, apertar Enter, Tab e Enter em "Adicionar" | a mensagem some, a conta entra na lista, o foco volta ao seletor |
| 5 | Salvar e esperar até 60 s na janela do usuário | a seção aparece; "Chamar a rota protegida" responde "A API respondeu: o recurso está disponível." |
| 6 | Abrir o playground como `user2@example.com` | sem a seção e sem o item no índice |
| 7 | No admin, desligar e clicar logo no botão do exemplo na janela do usuário | aviso de recurso indisponível; a seção some em até 60 s |
| 8 | Ligar para todos | as duas contas passam a ver a seção |
| 9 | Salvar de novo sem mudar e abrir `/pt-br/admin/audit` | nenhuma linha nova |
| 10 | Escolher uma pessoa no seletor e salvar sem "Adicionar" | hoje: "Chave salva." e a pessoa fica de fora (defeito aberto) |
| 11 | Parar a `api` com o playground aberto | a tela continua de pé e a seção some |

# Critérios de Aceite (Checklist)

2ª rodada, 2026-12-23. Status: ✅ passou · ❌ falhou · 🔒 não verificado.

- [x] ✅ **Admin vê todas as chaves e escolhe entre três modos**
  A tela `/admin/feature-flags` lista cada chave com nome, descrição, data de revisão e o modo atual. Os modos são "Desligada", "Ligada para todos" e "Ligada para contas escolhidas", e uma chave nunca salva mostra o selo "Padrão do código". Medido no browser.

- [x] ✅ **Liberação por conta vale só para a conta escolhida**
  Com a chave liberada para `user@example.com`, essa pessoa vê a seção e o item no índice do playground. `user2@example.com` não vê nenhum dos dois, recebe `false` em `/feature-flags/decisions` e 403 `FEATURE_DISABLED` na chamada direta.

- [x] ✅ **A mudança vale em até um minuto, sem deploy**
  Numa aba aberta, a seção apareceu 29 s depois de liberar uma conta, apareceu 38 s depois de ligar para todos e sumiu 20 s depois de desligar. A API respondeu com o valor novo em cerca de 1 s. A medição usou uma instância da API.

- [ ] 🔒 **Prazo de um minuto com várias instâncias da API**
  Cada instância guarda as chaves por até 15 s, então uma instância que não recebeu o salvamento pode responder com o valor antigo nesse intervalo. Só um ambiente com mais de uma instância mede isso.

- [x] ✅ **Desligar bloqueia quem chama a API, mesmo com a tela ainda aberta**
  Com a seção ainda visível, o botão do exemplo mostra "Este recurso não está disponível para a sua conta." e a API responde 403 `FEATURE_DISABLED`. A lista de contas continua guardada no documento.

- [x] ✅ **O terceiro modo exige de 1 a 100 contas**
  Sem conta, o formulário mostra "Adicione ao menos uma conta.", leva o foco ao seletor e não envia. Com 100 contas, "Adicionar" fica desabilitado, e a chamada direta com 101 ou com zero responde 400 `VALIDATION_FAILED`.

- [x] ✅ **Pessoa escolhida e não adicionada recusa o envio**
  O admin escolhe alguém e clica em "Salvar" sem "Adicionar": nenhum `PUT` sai, aparece "Clique em Adicionar para incluir a pessoa escolhida, ou limpe a escolha." e o foco vai para o seletor. Depois de "Adicionar" ou "Limpar escolha", o envio passa. Com 100 contas, "Limpar escolha" libera o envio.

- [x] ✅ **Limpar, trocar de modo e sair com escolha pendente**
  "Limpar escolha" devolve o marcador "Busque pelo e-mail" e a mesma pessoa pode ser escolhida de novo. A escolha sobrevive à ida para "Desligada" e à volta; salvar em "Desligada" envia só `{"mode":"off"}`. Sair da tela com escolha pendente abre "Sair sem salvar?", e depois de limpar a navegação segue direto.

- [x] ✅ **Conta inexistente e chave inexistente são recusadas**
  `PUT` com organização que não existe responde 400 `FEATURE_FLAG_ACCOUNT_INVALID`. Chave fora do registro, inclusive `__proto__`, responde 404 `FEATURE_FLAG_NOT_FOUND`. Campo a mais no corpo responde 400 `VALIDATION_FAILED`.

- [x] ✅ **Só o admin gerencia as chaves**
  Uma conta comum recebe 403 `ADMIN_FORBIDDEN` no `GET` e no `PUT`, e uma chamada sem token recebe 401. O `PUT` durante personificação é recusado pelo guard, coberto pelos testes de rota.

- [x] ✅ **Personificação segue a conta personificada**
  O admin que atua como `user@example.com` (liberada) vê a seção. Ao trocar para `user2@example.com`, a seção some sem recarregar a página.

- [x] ✅ **Salvar sem mudar nada não deixa rastro**
  O aviso diz "Chave salva.", o `updatedAt` do documento não muda e nenhum evento de auditoria nasce. Três mudanças reais geraram três eventos `featureFlag.update`.

- [x] ✅ **Resposta antiga da lista não desfaz o salvamento**
  Se a releitura da lista termina depois do salvamento, o valor salvo continua na tela. Coberto por `useUpdateFeatureFlag.test.tsx`; o caso foi medido no browser na 1ª rodada, sobre o mesmo código.

- [x] ✅ **API sem responder não derruba o painel comum**
  Com `/feature-flags/decisions` respondendo 500, o playground continua de pé e a seção e o item do índice somem em 33 s. Esse é o padrão da chave.

- [x] ✅ **Carregando, vazio e erro na tela do admin**
  A navegação interna mostra o esqueleto. Sem chaves, aparece "Nenhuma chave declarada". Com a listagem falhando, a tela mostra a mensagem e "Tentar de novo", sem formulário, e o botão recupera a tela.

- [x] ✅ **Três idiomas**
  Tela do admin e seção do playground aparecem traduzidas em pt-br, en e es. Em es a data é "Revisar a más tardar el 30 jun 2027". A paridade passa nos testes de `@repo/internationalization`.

- [x] ✅ **390 px, 1440 px, claro e escuro**
  Não há rolagem horizontal, um e-mail longo sem espaços quebra dentro da lista e 100 contas rolam numa caixa de 286 px. O contraste dos textos medidos vai de 5,76:1 a 17,76:1.

- [x] ✅ **Teclado e toque**
  Setas trocam o modo, Tab percorre seletor, botões "Remover" e "Salvar" com anel de foco visível, e o foco vai para a linha seguinte depois de remover. Em ponteiro grosso, "Remover" tem 44 px de área de toque.

- [x] ✅ **Os outros usos do `Select` continuam iguais**
  Criar e editar entidade, filtros da auditoria com "Limpar" e o seletor de personificação gravaram e mostraram o valor escolhido.

- [x] ✅ **Auditoria de design das telas do diff**
  `impeccable audit` e `critique` rodaram em `/admin/feature-flags` e na seção do playground, sem achado P0 ou P1. O detalhe está no `report.md`.

# Roteiro de teste manual

Suba os emuladores, rode o seed, a `api` e o `app`. As contas do seed estão em `docs/SETUP.md`.

| Passo | Ação | Esperado |
|---|---|---|
| 1 | Entrar como admin e abrir `/pt-br/admin/feature-flags` | seção "Exemplo do playground", modo "Desligada", selo "Padrão do código" |
| 2 | Em outra janela, entrar como `user@example.com` e abrir `/pt-br/playground` | sem a seção "Recurso de exemplo" |
| 3 | No admin, escolher "Ligada para contas escolhidas" e salvar sem contas | "Adicione ao menos uma conta.", foco no seletor |
| 4 | Buscar `user@`, escolher, e clicar em "Salvar" sem "Adicionar" | mensagem de escolha pendente, nada salvo |
| 5 | Clicar em "Limpar escolha" | volta "Busque pelo e-mail" e a mensagem some |
| 6 | Escolher de novo, "Adicionar" e "Salvar" | "Chave salva." e a conta na lista |
| 7 | Esperar até 60 s na janela do usuário e clicar em "Chamar a rota protegida" | a seção aparece e responde "A API respondeu: o recurso está disponível." |
| 8 | Abrir o playground como `user2@example.com` | sem a seção e sem o item no índice |
| 9 | No admin, desligar e clicar logo no botão do exemplo na janela do usuário | aviso de recurso indisponível; a seção some em até 60 s |
| 10 | Ligar para todos | as duas contas passam a ver a seção |
| 11 | Salvar de novo sem mudar e abrir `/pt-br/admin/audit` | nenhuma linha nova |
| 12 | No admin, escolher uma pessoa e clicar em "Auditoria" no menu | "Sair sem salvar?" |
| 13 | Criar e editar uma entidade trocando o "Tipo" | o tipo escolhido é salvo |
| 14 | Parar a `api` com o playground aberto | a tela continua de pé e a seção some |

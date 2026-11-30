# Critérios de Aceite (Checklist)

Feature: desfazer exclusão no recurso de referência (`entity`). Status medido no `/test` de 2026-11-30 (rodada 2 remediu o foco do botão):
✅ aprovado, ❌ reprovado, 🔒 não verificado. O meio de cada medição está no `test/report.md`.

- [x] ✅ **Aviso de exclusão oferece "Desfazer"**
  Depois de confirmar a exclusão no menu "Mais ações" da lista, o aviso de sucesso mostra a mensagem do
  recurso e um botão de ação com o rótulo do dicionário: "Desfazer" (pt-br), "Undo" (en), "Deshacer" (es).
  O diálogo de confirmação continua antes da exclusão (D7). Sob personificação o item "Excluir" não
  aparece, então o aviso com ação também não.

- [x] ✅ **Desfazer devolve o registro como estava**
  Clicar em "Desfazer" chama `POST /entities/{id}/restore`, o registro volta à lista com nome, tipo e status
  iguais e aparece o aviso "Entidade restaurada." / "Entity restored." / "Entidad restaurada.". O documento
  grava `deletedAt: null` como campo presente, para que as consultas `deletedAt == null` voltem a enxergá-lo.

- [x] ✅ **O aviso com ação dura 8 segundos**
  Sem interação, o aviso com ação fica 8 s na tela, o dobro dos 4 s padrão do Sonner. Avisos sem ação
  continuam com a duração padrão, e uma `duration` explícita passada pelo chamador vence os 8 s.

- [x] ✅ **Passar o mouse pausa o tempo**
  Com o ponteiro sobre o aviso, ele não some. Ao tirar o ponteiro, o tempo restante volta a correr e o
  aviso fecha depois disso.

- [x] ✅ **Teclado alcança e aciona o "Desfazer", e o foco pausa o tempo**
  Alt+T leva o foco à região de avisos; Tab percorre o aviso, o botão de fechar e o "Desfazer"; Enter
  restaura. Enquanto o foco está dentro do aviso, o tempo fica pausado, o que atende ao WCAG 2.2.1
  (a pessoa pode estender o prazo).

- [x] ✅ **O foco no botão "Desfazer" é visível nos dois temas**
  O botão focado por teclado mostra um anel de 3 px na cor `--ring`, com contraste mínimo de 3:1 contra o
  fundo do aviso (WCAG 1.4.11), como pede o padrão de foco do `docs/DESIGN.md`. Medido na rodada 2: 6,88:1
  no escuro e 6,44:1 no claro. Clique de mouse não deixa anel, e o botão encolhe a 97 % enquanto está
  pressionado (`pressable`). Na rodada 1 o anel era o padrão do Sonner e reprovava.

- [x] ✅ **Contraste do botão de ação**
  O texto do botão contra o próprio fundo passa de 4,5:1 nos dois temas: 15,39:1 no escuro (texto escuro
  sobre botão claro) e 17,76:1 no claro (texto branco sobre botão escuro). O botão também se destaca do
  fundo do aviso.

- [x] ✅ **O aviso cabe em 390 px nos três idiomas**
  Em 390 px o aviso ocupa 358 px, o botão fica dentro dele e a página não ganha rolagem horizontal. O
  texto mais longo medido é o espanhol ("Entidad eliminada correctamente." com "Deshacer").

- [x] ✅ **Restaurar depois de sair da lista**
  Com o aviso aberto, a pessoa navega para outra tela do painel e clica em "Desfazer" lá: a restauração
  acontece, o aviso "Entidade restaurada." aparece e, ao voltar à lista, o registro está nela sem
  recarregar. Os callbacks ficam nas opções do `useMutation`, que rodam com o componente da lista
  desmontado.

- [x] ✅ **Contadores do painel refletem a restauração**
  A restauração invalida `list`, `detail(id)` e `summary`. O total e os ativos do painel inicial batem com
  `GET /entities/summary` depois de restaurar.

- [x] ✅ **Documento apagado de vez mostra erro traduzido**
  Se o documento sumiu do Firestore enquanto o aviso estava aberto, o "Desfazer" recebe 404
  `ENTITY_NOT_FOUND` e mostra o aviso de erro no idioma da página ("Entidade não encontrada.",
  "Entidad no encontrada."), seguido do código do erro. Nenhum stack trace chega à tela.

- [x] ✅ **Registro de outra organização responde 404 sem escrita**
  `POST /entities/{id}/restore` com id de registro excluído de outra organização responde 404
  `ENTITY_NOT_FOUND`, igual ao de id inexistente, sem revelar que o registro existe. O documento continua
  com `deletedAt` e `updatedAt` intocados.

- [x] ✅ **Id inexistente ou inválido responde 404 sem tocar o Firestore**
  Id que não existe e id que não nomeia documento (`a/b`, `__reserved__`) respondem 404
  `ENTITY_NOT_FOUND`. No repositório, `restore` com id inválido devolve `false` antes de chamar o
  Firestore.

- [x] ✅ **Personificação não restaura**
  Um admin personificando a conta lê a lista dela (200), mas `POST /entities/{id}/restore` responde 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY` e o registro continua excluído.

- [x] ✅ **Sem sessão responde 401**
  A chamada sem token responde 401 `AUTH_INVALID_TOKEN`.

- [x] ✅ **Restaurar registro ativo é idempotente**
  `POST /entities/{id}/restore` num registro ativo responde 200 `{ data: { id } }` sem escrever: o
  `updatedAt` não muda. Uma segunda restauração do mesmo registro também responde 200 sem nova escrita,
  então duplo clique ou requisição repetida não vira erro na tela (D3).

- [x] ✅ **A API não impõe prazo para restaurar**
  A janela de 8 s existe só na interface. A API restaura qualquer registro excluído da organização, a
  qualquer momento (D2).

- [x] ✅ **Avisos sem ação continuam como antes**
  `successAlert`, `infoAlert`, `warningAlert` e `errorAlert` chamados sem opções repassam só a mensagem ao
  Sonner, como antes da mudança.

- [ ] 🔒 **Sob personificação o item "Excluir" não aparece na lista**
  Comportamento anterior à feature, que impede o aviso com ação de surgir para o admin personificando. Não
  percorrido no navegador nesta rodada; a recusa da API foi medida.

- [ ] 🔒 **Vários avisos empilhados**
  Excluir dois registros em sequência deixa dois avisos com "Desfazer"; cada botão restaura o seu
  registro. Não verificado: a tentativa de medir pelo navegador não produziu resultado confiável.

- [ ] 🔒 **Movimento reduzido**
  Com `prefers-reduced-motion`, o aviso aparece sem deslocamento. A feature não criou animação; o
  comportamento é o do Sonner e não foi medido.

- [ ] 🔒 **Restaurar com plano vencido**
  A rota não tem gate de plano (D4), então quem está com plano vencido consegue desfazer. Não exercitado
  com uma conta em modo `subscription` sem plano ativo.

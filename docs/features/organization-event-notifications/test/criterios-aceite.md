# Critérios de Aceite (Checklist)

Notificações dos eventos da organização. A base são os fluxos da seção 9 do plano e os oito itens que o
`/review` deixou para medir. Status e meio de cada item estão em [`report.md`](report.md): depois da rodada 2,
16 aprovados, nenhum reprovado, nenhum sem verificação.

- [x] **Quem convidou é avisado quando o convite é aceito**
  Quando o convidado aceita pelo link e o aceite responde 200, a pessoa que enviou o convite recebe
  `organizationMemberJoined` com o próprio id de quem entrou em `params.actorUserId`. O destinatário sai do
  campo `invitedByUserId` lido no documento do convite dentro da transação do aceite, nunca do corpo da
  requisição. No sino aparece "Novo membro na organização" e o corpo "{nome} aceitou o seu convite e entrou
  na organização." Um aceite repetido (`already-accepted`) e as recusas (`invalid`, `expired`,
  `email-mismatch`, `owner-has-members` e afins) não emitem nada.

- [x] **Quem convidou e já saiu da organização não recebe o aviso**
  Antes de emitir, a rota confere se quem convidou ainda é membro da organização do convite. Se não for,
  ou se o convite não tiver `invitedByUserId`, nenhuma notificação é gravada. Se essa leitura falhar, o
  aceite continua respondendo 200 e só o aviso se perde, com log `recipient-lookup-failed` sem mensagem do
  Firestore.

- [x] **O membro removido é avisado**
  Depois de `DELETE /organization/members/:id` responder 204, o removido recebe `organizationMemberRemoved`
  com `params` vazio e nível `warning` (ícone de alerta). O texto é "Acesso à organização encerrado" / "O
  dono da organização removeu você da equipe. Você voltou para a sua própria organização." Recusas
  (`not-member`, tentar remover o dono) não emitem.

- [x] **O removido volta de fato para a própria organização**
  Na requisição seguinte, a tela `/organization` do removido mostra uma equipe em que ele é o único
  membro, com o papel de dono. O texto da notificação descreve o estado real da conta.

- [x] **O novo dono é avisado da transferência**
  Depois de `POST /organization/members/:id/ownership` responder 200, o novo dono recebe
  `organizationOwnershipReceived` com o dono anterior em `actorUserId`. O corpo diz "{nome} passou a
  propriedade da organização para você. Agora você gerencia membros e convites." Recusas não emitem, e
  uma falha ao gravar a notificação não muda a resposta 200 com `ownerUserId`.

- [x] **O dono é avisado quando um membro sai**
  Depois de `POST /organization/leave` responder 204, o dono atual (lido do documento da organização)
  recebe `organizationMemberLeft` com quem saiu em `actorUserId`. O nome aparece mesmo que a pessoa já não
  esteja na lista de membros. Organização sem documento, dono igual a quem saiu e `not-member` não emitem;
  falha ao ler o dono mantém a resposta 204.

- [x] **O nome do ator vem do `displayName`, e na falta dele do e-mail**
  `GET /notifications` devolve `actorName` em cada item, resolvido na leitura a partir de `actorUserId`:
  `displayName` da conta no Auth, ou o e-mail quando o `displayName` está vazio ou ausente. Itens sem
  `actorUserId` saem com `actorName: null`, e uma página sem nenhum ator não consulta Firestore nem Auth.

- [x] **Ator ausente vira "Um membro" nos três idiomas**
  Quando o perfil de quem agiu foi arquivado ou excluído, ou quando a busca de nomes falha, `actorName` é
  `null` e o corpo começa com "Um membro" (pt-br), "A member" (en) ou "Un miembro" (es). A falha da busca
  não derruba a lista: todos os itens saem com `actorName: null` e o endpoint responde 200.

- [x] **O título leva para a tela da equipe e marca como lido**
  Os quatro tipos novos têm `href` `/<locale>/organization`. Clicar no título navega para a tela da equipe
  e decrementa o contador de não lidas.

- [x] **Textos nos três idiomas**
  `unknownActor` e os quatro tipos existem em pt-br, en e es com a mesma estrutura, e o teste de paridade
  passa. Nenhum `error.code` novo foi criado, então `apiErrors` não muda.

- [x] **Tema claro e escuro**
  Os itens novos aparecem com o mesmo layout do sino nos dois temas: ícone de nível, ponto de não lida,
  título como link, corpo e data.

- [x] **Mobile em 390 px**
  O popover do sino cabe na largura da tela (de 12 px a 378 px) e a página não ganha rolagem horizontal.

- [x] **E-mail longo sem espaço no corpo continua legível**
  Quando o ator não tem `displayName`, o corpo traz o e-mail. Um e-mail de 80 caracteres sem espaço quebra
  dentro do item com `[overflow-wrap:anywhere]`, como o título: o parágrafo não rola na horizontal
  (`scrollWidth` igual a `clientWidth`), fica em no máximo três linhas e termina em reticências quando o
  texto passa disso. Vale em 390 px e no desktop, nos temas claro e escuro. Na primeira medição, antes da
  correção, o corpo media 499 px de `scrollWidth` para 249 px de `clientWidth` e cortava o fim do endereço.

- [x] **Admin personificando vê os avisos sem poder marcar**
  Com o admin no painel do usuário personificando o dono, o sino mostra os avisos do sujeito com os nomes
  resolvidos e os botões "Marcar todas como lidas" e "Marcar como lida" desabilitados. As quatro rotas que
  emitem são de escrita e o guard recusa escrita personificada com `AUTH_REQUEST_IMPERSONATION_READ_ONLY`,
  então nada é emitido em nome do admin.

- [x] **Membros desligados não quebram o sino**
  Com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` vazio na API e no app, `GET /notifications` responde 200
  e o sino lista os tipos antigos normalmente. Avisos de organização já gravados continuam aparecendo, mas
  o link deles leva a uma página 404, porque `/organization` deixa de existir nesse modo.

- [x] **Exportação de conta e documento gravado sem nome**
  A notificação gravada guarda só `actorUserId`, nunca nome ou e-mail. `actorName` existe apenas na
  resposta da lista (`NotificationListItemDTO`), e a exportação de conta continua usando `NotificationDTO`.

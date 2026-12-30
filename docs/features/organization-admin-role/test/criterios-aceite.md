# Critérios de Aceite (Checklist)

- [x] **✅ O dono promove e rebaixa um membro**
  Pelo menu da linha, o dono torna um membro administrador da organização e desfaz a promoção. O selo, o menu e o foco no botão da linha acompanham a troca, inclusive só pelo teclado. Meio: e2e e testes de rota.

- [x] **✅ Várias pessoas podem ser administradoras**
  Duas contas ficaram como administradoras ao mesmo tempo. Repetir o mesmo papel responde 200 sem efeito. Meio: API direta e testes.

- [ ] **🔒 O administrador convida e reenvia convites**
  O guard deixa o administrador passar e a rota para em `503 EMAIL_NOT_CONFIGURED`, porque o ambiente de QA não tem provedor de e-mail. O envio e o reenvio não foram vistos de ponta a ponta. Meio: rota com mock (verde).

- [ ] **🔒 O administrador vê e cancela convites, inclusive os do dono**
  Vimos o administrador listar os convites do dono e o próprio, com menu nas duas linhas. O clique em cancelar não foi feito na tela. Meio: e2e parcial e testes de rota.

- [x] **✅ O administrador remove só membros comuns**
  A tela oferece "Remover da equipe" apenas nas linhas de membro. `DELETE` no dono responde `409 ORGANIZATION_OWNER_CANNOT_LEAVE` e em outro administrador `403 ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN`. Meio: e2e e API direta.

- [x] **✅ O administrador não troca papéis nem transfere a propriedade**
  `PUT .../role` e `POST .../ownership` respondem `403 ORGANIZATION_FORBIDDEN`. O menu dele não tem esses itens. Meio: e2e e API direta.

- [x] **✅ O membro comum não faz nenhuma ação de gestão**
  Listar, convidar, cancelar e remover respondem `403 ORGANIZATION_ADMIN_REQUIRED`; papel e propriedade respondem `403 ORGANIZATION_FORBIDDEN`. Meio: API direta.

- [x] **✅ Recurso de outra organização responde 404**
  Remover ou trocar o papel de alguém de outra organização responde `404 ORGANIZATION_MEMBER_NOT_FOUND`. O dono não consegue mudar o próprio papel (`409 ORGANIZATION_ROLE_TARGET_OWNER`), e `role: "owner"` ou corpo vazio respondem `400`. Meio: API direta.

- [x] **✅ Sem sessão e sob personificação, nada é gravado**
  Sem token a rota responde `401`. O admin da plataforma sem o cabeçalho de personificação é barrado no painel comum (`403 COMMON_PANEL_FORBIDDEN`). A tela sob personificação e o `403` com o cabeçalho ficam cobertos só por teste. Meio: API direta e testes.

- [x] **✅ O rebaixamento vale na requisição seguinte**
  Com a tela antiga aberta, o rebaixado tentou remover: `DELETE` 403, toast com o motivo, menus e convites saíram da tela e não houve `GET /organization/invitations`. Não foi preciso novo login. Meio: e2e.

- [x] **✅ A transferência para um administrador termina com um dono só**
  A administradora virou dona, o antigo dono virou membro e ganhou a seção "Sair da equipe". Meio: e2e e emulador.

- [x] **✅ Trilha e avisos registram a troca**
  A API devolveu `organization.admin.grant` na atividade da conta e o aviso `organizationAdminGranted` para a pessoa; a transferência entrou na trilha com ator e alvo. O rótulo renderizado nas telas de trilha e atividade ficou coberto por teste. Meio: API direta e testes.

- [x] **✅ O papel na organização não abre o painel /admin**
  `GET /users` e `GET /audit-events` respondem `403 ADMIN_FORBIDDEN` para o administrador da organização. Meio: API direta.

- [ ] **🔒 Convite de administrador que excluiu a conta continua válido**
  A limpeza de `inviterEmail` tem teste (`accountErasure.test.ts`), que passou na suíte da `api`. A exclusão de conta não foi executada no app, e a tela de aceite sem remetente não foi vista.

- [x] **✅ Falha ao atualizar a equipe tem saída**
  Com `GET /organization` bloqueado, a página inteira vira erro com "Tentar de novo", que recupera as seções. O e-mail digitado no convite se perde. A revisão aceitou esse comportamento. Meio: e2e.

- [x] **✅ Textos nos três idiomas com paridade**
  A paridade passou (108 testes). Vimos a tela em pt-br, es e en. Meio: unit e e2e.

- [x] **✅ Tema claro, escuro e 390 px**
  A página não rola na horizontal em 390 px. A tabela rola por dentro, e a coluna de nome fica com 85 px em es (ver o relatório). Meio: e2e.

## Roteiro de teste manual

1. Suba emuladores, API e app com a equipe ligada (`NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED=true`). Crie dono, dois membros e um convite pendente.
2. Como dono, abra Equipe e use "Mais ações" > "Tornar administrador da organização". Esperado: selo novo, toast com o nome.
3. Em outra sessão, entre como o administrador. Esperado: formulário de convite, convites pendentes, "Sair da equipe" e menu só nas linhas de membro.
4. Convide um e-mail e depois reenvie e cancele o convite (precisa de provedor de e-mail).
5. Como administrador, abra "Remover da equipe" num membro e não confirme. Como dono, rebaixe o administrador. Confirme a remoção. Esperado: toast de recusa e controles somem.
6. Como dono, promova de novo e use "Tornar dono". Esperado: um dono só; o antigo dono vê "Membro" e o botão de sair.
7. Confira o sino, "Atividade da conta" e a trilha do admin nos três idiomas.
8. Com o administrador da organização, tente abrir `/admin`. Esperado: acesso negado.
9. Envie um convite como administrador, exclua a conta dele e abra o link. Esperado: convite válido, sem remetente.

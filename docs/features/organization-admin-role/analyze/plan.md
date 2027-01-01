# Plano: papel de administrador dentro da organização

- Spec: `specs/features/organization-admin-role.md`, aprovada no board em 2026-12-24
- Branch: `feat/organization-admin-role`
- Apps e pacotes: `packages/sdk`, `apps/api`, `apps/app`, `packages/internationalization`, `docs/`
- As linhas citadas foram abertas em 2026-12-29, com a `origin/main` já mergeada na branch.

Resumo: o vínculo ganha o papel `admin`, trocado pelo dono em `PUT /organization/members/:id/role`. O guard passa a
aceitar `role: "admin"`, que libera dono e administrador nas rotas de convite e na remoção de membro. A remoção relê
na transação o papel de quem remove e o do alvo. A tela da equipe decide pelo papel de quem olha.

---

# Etapa 1: Análise

## 1. Contexto

**Objetivo.** O dono delega convites e remoções sem entregar a propriedade.

**Corte de MVP** (o da spec, sem alteração):

1. O dono promove e rebaixa pela tabela da equipe; cabem vários administradores.
2. O administrador lista, envia, reenvia e cancela convites, inclusive os do dono, e remove membros comuns.
3. O administrador não remove o dono nem outro administrador, não troca papéis e não transfere a propriedade. Pode sair.
4. A API recusa cada ação proibida com o motivo certo.
5. A troca vai para a trilha e para o sino. O aviso de remoção deixa de citar o dono.
6. A troca vale na requisição seguinte.

**Fora de escopo:** convidar alguém já como administrador, papéis do fork, permissões por recurso, limites ao membro
comum nos registros, avisar administradores quando alguém sai.

| Item | Situação |
|---|---|
| Área do painel | comum, tela `/organization`. A área admin só ganha dois rótulos na trilha |
| `NEXT_PUBLIC_PRODUCT_MODE`, `NEXT_PUBLIC_APP_LAYOUT` | não mudam nada; nenhuma rota de página nova |
| Assinatura ou plano | N/A |
| Dependência, env, índice, regra do Firestore | nenhuma |
| Flag | `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED`, a mesma das rotas atuais |

### 1.1 Fontes

A spec não tem link externo que o plano precise abrir. Referências não lidas: nenhuma. As duas páginas citadas na
evidência de mercado (Better Auth e Clerk) não foram relidas, porque sustentam uma decisão de produto já tomada.

### 1.2 Âncoras da spec, conferidas

Todas continuam válidas, menos uma: a mensagem de `ORGANIZATION_FORBIDDEN` está em
`packages/internationalization/translations/packages/shared/utils.ts:102`, e não na linha 100.

### 1.3 O que a spec não listava

- **A ordenação da equipe quebra com três papéis.** `apps/api/(shared)/lib/organization-member-profiles.ts:67-72` devolve
  `a.role === "owner" ? -1 : 1` quando os papéis diferem. Entre `admin` e `member`, os dois sentidos da comparação
  respondem 1, e a ordem passa a depender do algoritmo de ordenação.
- **Hoje, `role: "admin"` no guard abriria a rota para todo mundo.** O guard só testa `options.role === "owner"`
  (`apps/api/app/(guards)/organization.ts:63`), e o tipo da opção é `OrganizationRole` (`:34`). Acrescentar `admin` ao
  tipo sem mudar o guard compila e não protege nada.
- **O e-mail de quem convida sobrevive à exclusão da conta.** O convite grava `inviterEmail`
  (`organization-invitation.repository.ts:157`). O expurgo apaga os convites enviados *ao* titular e os das organizações
  *dele* (`account-erasure.ts:178-198`), mas não o e-mail dele em convites de organização alheia. Isso já podia acontecer com
  um ex-dono; com administradores convidando, vira o caso comum.
- **O texto de transferência e o de saída também ficam errados.** `organization.ts:32` ("Só o dono convida e remove
  pessoas") e `:78` ("um convite novo do dono").

## 2. Dados (Firestore)

`organizationMember/{profileId}.role` passa a aceitar `"admin"`. Nenhum campo, coleção ou índice novo.

- **Documentos antigos** continuam válidos: `owner` e `member` são lidos como antes. Não há backfill.
- **Valor desconhecido** continua lido como `member` (`organization-member.mapper.ts:28-30`).
- **Rollback:** a versão anterior lê `admin` como `member`. A pessoa perde a delegação e não ganha acesso.
- **Consultas:** as transações novas leem por id. A limpeza do `inviterEmail` filtra só por `invitedByUserId`, e o
  Firestore indexa campo único sozinho.

## 3. Consumidores do papel

| Onde | O que faz hoje | Muda? |
|---|---|---|
| `packages/sdk/src/types/organization/organization.ts:5` | lista de papéis | sim, ganha `admin` |
| `packages/sdk/src/types/organization/members.ts:8,13` | `viewerRole` e `role` tipados por `OrganizationRole` | herdam |
| `packages/sdk/src/types/organization/members.ts:30` | convite sempre `"member"` | não, está fora do corte |
| `packages/sdk/src/types/organization/members.ts:44` | comentário "the owner can send it again" | sim, só o comentário |
| `apps/api/app/(guards)/organization.ts:34,63` | exigência de dono | sim (§5.1) |
| `organization/invitations/route.ts:46,180` e `invitations/[id]/route.ts:33` | `role: "owner"` | sim, `role: "admin"` |
| `organization/members/[id]/route.ts:51,62,87` | dono remove; alvo dono é recusado | sim (§5.3) |
| `organization/members/[id]/ownership/route.ts:96` | `role: "owner"` | não |
| `organization/leave/route.ts:50,58` | só o dono é barrado | não, o administrador sai como membro |
| `organization/route.ts:23` | devolve o papel de quem chama | não, já repassa |
| `organization-member.repository.ts:79` | vínculo de casa nasce `owner` | não |
| `organization-member.repository.ts:153` (`remove`) | recusa alvo dono | não; segue servindo a saída e o expurgo |
| `organization-member.repository.ts:194,215-216` (`transferOwnership`) | confere o dono, troca os papéis | não (§5.5) |
| `organization-invitation.repository.ts:154,328` | convite e aceite gravam `member` | não |
| `organization-invitation.repository.ts:264` | só um dono com membros é barrado de aceitar outro convite | não: o administrador muda de equipe como membro e perde o papel, porque o `tx.set` da `:325` regrava o vínculo |
| `organization-invitation.mapper.ts:15,48` | papel do convite fixo | não |
| `organization-member.mapper.ts:28` | `roleOf` só conhece `owner` | sim |
| `organization-membership.ts:23` | só o dono carimba registros antigos | não: o administrador está na organização de outra pessoa |
| `organization-membership.ts:108` (`ownsOrganizationWithMembers`) | conta qualquer outro vínculo | não: administrador conta como membro vivo |
| `organization-member-profiles.ts:67-72` | dono primeiro, depois por entrada | sim |
| `account-erasure.ts:182-191` | remove o vínculo de quem não é dono | o vínculo não muda; entra a limpeza do `inviterEmail` |
| `account-export.ts:228` | exporta o vínculo com o papel | não; sai `role: "admin"` sozinho |
| `invitations/accept/route.ts:30-57` | avisa quem convidou, se ainda está na equipe | não |
| `feature-flag-accounts.ts:40` | usa só o `organizationId` do vínculo | não |
| `apps/app/.../organization/OrganizationClient.tsx:32,57-62` | `isOwner` | sim |
| `apps/app/.../(components)/OrganizationMembersTable.tsx:21-133` | `isOwner`, `Badge` e menu | sim |
| `apps/app/.../(components)/OrganizationInvitationsTable.tsx:28,111,120` | tabela do dono, recarrega só convites | sim, o recarregar |
| `apps/app/.../(hooks)/useListOrganizationInvitations.tsx:12-17` | `isOwner` | sim, nome do parâmetro e comentário |
| `apps/e2e/support/firestoreEmulator.ts:128` | semeia convite `member` | não |
| `apps/e2e/tests/organizationOwnership.spec.ts:28` | selo `owner` ou `member` | não |
| `firestore.rules:35` | nega acesso direto a tudo | não |

Não existe seed que grave papel diferente de `member` nem consumidor em `apps/web`. A busca foi por `"owner"`, `"member"`,
`OrganizationRole`, `viewerRole` e `isOwner` em `apps/` e `packages/`.

## 4. Contrato `@repo/sdk`

Nada quebra em tempo de execução. O TypeScript passa a acusar `membersCopy.roles[value]`
(`OrganizationMembersTable.tsx:74`) enquanto faltar a chave `admin`, e os mapas `AUDIT_ACTION_LEVEL` e
`notificationPresentation` enquanto faltarem as entradas novas. O contrato escrito está na §10.1.

## 5. API

### 5.1 Guard: papel mínimo sem abrir rota por engano

A opção continua se chamando `role`, e o tipo passa a excluir `member`. O significado de cada exigência fica numa tabela
completa, com a lista de quem passa e o código da recusa:

| Exigência | Quem passa | Recusa |
|---|---|---|
| ausente | qualquer pessoa da organização | não há |
| `role: "admin"` | `owner`, `admin` | `403 ORGANIZATION_ADMIN_REQUIRED` (novo) |
| `role: "owner"` | `owner` | `403 ORGANIZATION_FORBIDDEN` |

Não há comparação numérica de níveis. Um papel novo no SDK quebra o typecheck da tabela até alguém decidir o que ele
exige, e não entra em nenhuma lista sozinho. `role: "member"` deixa de compilar, porque hoje é aceito e ignorado.

Resta o esquecimento: uma rota nova sem a opção fica aberta a qualquer membro, como `entities` precisa que seja. Um
teste lê os arquivos `route.ts` de `organization/**` e falha se algum par rota e método não estiver na matriz da §9.2.

### 5.2 Rota nova: `PUT /organization/members/:id/role`

`PUT` é o verbo das atualizações do repo (`entities/[id]/route.ts:128`), e o CORS já o aceita (`cors.ts:11`). A resposta é
`200 { "data": { "userId", "role" } }`. A leitura do dado basta para a tela, que recarrega a lista.

| Situação | Resposta |
|---|---|
| Papel novo diferente do atual | 200, grava, audita e avisa |
| Papel igual ao atual | 200 com o mesmo corpo, sem gravar, auditar nem avisar. Cobre clique duplo |
| `role: "owner"`, papel desconhecido, corpo vazio ou campo extra | `400 VALIDATION_FAILED` |
| Quem chama é administrador ou membro | `403 ORGANIZATION_FORBIDDEN` |
| Quem chama deixou de ser dono entre o guard e a gravação | `403 ORGANIZATION_FORBIDDEN` |
| Alvo é o dono, inclusive ele mesmo | `409 ORGANIZATION_ROLE_TARGET_OWNER` (novo) |
| Alvo de outra organização, inexistente ou id que o Firestore não aceita | `404 ORGANIZATION_MEMBER_NOT_FOUND` |
| Promover conta arquivada | `409 ORGANIZATION_ROLE_TARGET_ARCHIVED` (novo) |
| Rebaixar administrador arquivado | 200: tirar poder de uma conta desativada é sempre aceito |

A transação lê o vínculo de quem chama, o do alvo e o perfil do alvo. As recusas saem na ordem autoridade, alvo e estado,
como na transferência (`organization-member.repository.ts:165-166`): quem perdeu o papel não descobre nada sobre o alvo.

### 5.3 Remoção de membro

`remove(profileId, organizationId)` continua como está, para a saída e o expurgo, em que a pessoa remove a si mesma.
A rota `DELETE /organization/members/:id` passa a usar `removeAsManager`, que decide tudo numa transação:

| Quem remove, relido | Alvo, relido | Resultado |
|---|---|---|
| não é dono nem administrador | qualquer | `403 ORGANIZATION_ADMIN_REQUIRED` |
| dono ou administrador | fora da organização | `404 ORGANIZATION_MEMBER_NOT_FOUND` |
| dono ou administrador | dono | `409 ORGANIZATION_OWNER_CANNOT_LEAVE` |
| administrador | administrador, inclusive ele mesmo | `403 ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN` (novo) |
| dono | administrador | removido |
| dono ou administrador | membro | removido |

A leitura prévia da rota (`members/[id]/route.ts:39-53`) sai: ela repetiria as mesmas regras fora da transação. No lugar
entra `isUsableDocumentId`, como em `ownership/route.ts:56`.

`ORGANIZATION_OWNER_CANNOT_LEAVE` fica com o mesmo código e ganha um texto que também serve a quem não é o dono. O atual
manda o leitor transferir a propriedade, o que um administrador não pode fazer.

### 5.4 Concorrência

Toda decisão que importa é lida e gravada na mesma transação. Quando dois pedidos tocam o mesmo documento, o segundo
relê o que o primeiro gravou.

| Corrida | Documento em comum | Desfechos aceitos |
|---|---|---|
| dono rebaixa A × A remove M | vínculo de A | M removido e A rebaixado; ou A rebaixado, `ORGANIZATION_ADMIN_REQUIRED` e M na equipe |
| dono promove M × administrador A remove M | vínculo de M | M removido e a promoção com 404; ou M promovido e a remoção com `ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN` |
| dono promove M × dono transfere para M | vínculos do dono e de M | M dono; a promoção responde 200 (gravada antes) ou `ORGANIZATION_FORBIDDEN` (depois) |
| dono promove M × dono transfere para N | vínculo do dono | N dono; M promovido se a troca veio antes |
| dono promove M × M sai | vínculo de M | M fora; a promoção responde 200 (antes) ou 404 (depois) |

A troca de papel nunca grava `owner` nem altera um vínculo `owner`, então não cria um segundo dono nem deixa a
organização sem um.

**Convidar e cancelar convite não relêem o papel.** Um convite que passa no guard e é gravado logo depois do rebaixamento
deixa o mesmo estado que o convite gravado logo antes, que era permitido. O dono o vê na lista, a trilha registra quem
enviou e cancelar desfaz. Um cancelamento indevido se resolve convidando de novo. A remoção é diferente: tira o acesso de
alguém e depende também do papel do alvo. A janela de convite já existe hoje na transferência de propriedade.

### 5.5 Transferência e saída

- **Transferir para um administrador** já funciona: a transação exige só vínculo vivo na organização
  (`organization-member.repository.ts:199-206`) e grava `owner` por cima do papel anterior (`:216`). O antigo dono vira
  `member` (`:215`), como a spec decidiu. Os outros administradores continuam administradores. Falta só o teste.
- **Sair:** `leave/route.ts:50` barra apenas o dono. O administrador sai, volta para a organização de casa como dono dela, e
  o dono da equipe recebe `organizationMemberLeft`. Se voltar por convite, entra como membro.

### 5.6 Trilha de auditoria

Duas ações, para que a trilha diga o sentido da troca. O evento grava só nomes de campo, nunca valores
(`packages/sdk/src/types/audit/audit.ts:71-72`); com uma ação só, o admin da plataforma não saberia se alguém subiu ou
desceu. O par `account.secondFactor.enable` e `.disable` já segue esse modelo.

| Ação | Nível | Ator | Alvo |
|---|---|---|---|
| `organization.admin.grant` | `sensitive` | dono, com e-mail ou nome | `USER`, id do perfil e rótulo resolvido |
| `organization.admin.revoke` | `sensitive` | idem | idem |

`changedFields` fica vazio, como na transferência. `apps/api/__tests__/auditLevel.test.ts` conta as ações sensíveis: 28 vira
30. As frases da tela "Atividade da conta" precisam das duas chaves em `actions` e em `byOthers`; sem a segunda, quem foi
promovido leria "Outra pessoa fez uma alteração na sua conta" (`accountActivityCopy.ts:14-16`).

### 5.7 Notificação no sino

Dois tipos, porque o texto vem do tipo e a interpolação não traduz valores (`apps/app/shared/lib/notifications.ts:50-57`):

| Tipo | Destinatário | Parâmetro | Nível | Destino |
|---|---|---|---|---|
| `organizationAdminGranted` | quem foi promovido | `{ actorUserId }` | `info` | `/organization` |
| `organizationAdminRevoked` | quem foi rebaixado | `{ actorUserId }` | `warning` | `/organization` |

Sem `dedupeKey`: a mesma dupla pode repetir a troca legitimamente, regra já escrita em `docs/FORKING.md` (seção "Avisar o
usuário"). A repetição do pedido é contida pelo desfecho `unchanged`. O sino não tem preferência por tipo: a busca por
notificação em `types/user/user.ts` não achou nada.

`organizationMemberRemoved` mantém tipo e parâmetros. Só o texto muda, e vale também para os avisos já gravados, porque
o documento não guarda texto.

### 5.8 Expurgo de conta

`eraseOrganization` passa a limpar `inviterEmail` dos convites que o titular enviou e que continuam existindo. O convite
segue válido, e a prévia já trata `inviterEmail` nulo (`InvitationAcceptance.tsx:167`). O `invitedByUserId` fica, como o `userId` dos
registros criados na organização de outra pessoa.

### 5.9 Personificação, segundo fator e flag desligada

A rota nova usa os mesmos embrulhos das outras e herda tudo:

| Situação | Comportamento | Onde |
|---|---|---|
| Admin da plataforma personificando | leitura liberada com o papel do personificado; escrita recusada com `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes de resolver o vínculo | `common-panel.ts:149-155`, `impersonation-read-only.ts:19-34` |
| Segundo fator pendente | `401 AUTH_INVALID_TOKEN`, como sessão encerrada | `resolve-api-actor.ts:98-106`, `common-panel.ts:122-127` |
| E-mail não confirmado, quando exigido | `403 AUTH_EMAIL_VERIFICATION_REQUIRED` | `common-panel.ts:93-109` |
| Flag desligada | `404 ORGANIZATION_MEMBERS_DISABLED` antes de autenticar | `organization-members.ts:21-28` |
| Administrador da organização chamando rota de admin | `403 ADMIN_FORBIDDEN`: o guard só olha `profile.type` | `admin.ts:45-54` |

## 6. Front (`apps/app`)

A tela não é nova. Reaproveita `ActionsMenu`, `Badge`, `Table`, `SettingsSection` e `useAlert`. Superfície de operação;
o elemento que vence continua sendo a tabela da equipe. Nada anima além do que os componentes já fazem. Nenhum
componente novo passa pela `hallmark`, e nenhuma referência externa foi consultada.

### 6.1 O que cada papel vê

| Bloco | Dono | Administrador | Membro |
|---|---|---|---|
| Convidar pessoa | sim | sim | não |
| Convites pendentes (reenviar, revogar) | sim | sim | não |
| Sair da equipe | não | sim | sim |
| Coluna "Ações" | sim | sim | não |

| Linha da tabela | Menu do dono | Menu do administrador |
|---|---|---|
| Dono | nenhum | nenhum |
| Administrador ativo | Tornar membro comum, Tornar dono, Remover da equipe | nenhum, nem na própria linha |
| Administrador arquivado | Tornar membro comum, Remover da equipe | nenhum |
| Membro ativo | Tornar administrador da organização, Tornar dono, Remover da equipe | Remover da equipe |
| Membro arquivado | Remover da equipe | Remover da equipe |

Selo do papel: dono `default`, administrador `outline`, membro `secondary`. O texto distingue os três, então a cor não
carrega sozinha a informação.

### 6.2 Decisões de interação

- **Promover e rebaixar sem confirmação.** A troca se desfaz no mesmo menu e não apaga nada. O toast diz quem mudou e
  para qual papel, e a descrição da página explica o que o administrador faz. Transferir e remover continuam com diálogo.
- **Foco.** Sem diálogo, o `ActionsMenu` devolve o foco ao botão da linha. O menu não some durante o envio, para o foco
  não cair no `body`; um segundo clique repete um pedido que a API trata como sem efeito.
- **Cache.** O sucesso invalida `queryKeys.organization.members()`. O papel de quem clicou não muda.

### 6.3 O papel mudou com a tela aberta

O `QueryProvider` guarda dados por 1 minuto e não recarrega ao focar a janela (`QueryProvider.tsx:6,23`). Uma pessoa
rebaixada pode continuar vendo os controles. O plano trata isso com um helper `refreshTeam` em `useOrganizationActions`, que
invalida em sequência o detalhe (papel), os membros e os convites. A ordem importa: quando o papel chega como `member`, a
tabela de convites desmonta antes de alguém pedir convites sem permissão, como a transferência já faz
(`useOrganizationActions.tsx:77-81`).

`refreshTeam` roda em três momentos:

1. Depois de uma recusa 403, 404 ou 409 em convite, revogação, remoção, troca de papel ou transferência. O toast mostra o
   motivo e a tela se ajusta. Um 500 não dispara nada, para uma falha passageira não trocar a página pelo estado de erro.
2. No botão de atualizar e no "Tentar de novo" das duas tabelas. Hoje a tabela de membros mostraria o selo "Membro"
   ao lado do formulário de convite.
3. Depois de um convite enviado com sucesso, no lugar da invalidação só dos convites. O motivo está no primeiro risco da §11.

## 7. i18n

Texto pronto nos três idiomas na §10.6. O papel aparece sempre como "administrador da organização" ("organization admin",
"administrador de la organización"), nunca "administrador" sozinho. A ação inversa é "Tornar membro comum", que não
precisa repetir o nome do papel.

## 8. Autorização e segurança

- A API decide tudo: o guard barra pelo papel, e a transação relê o papel antes de gravar.
- `owner` não entra pelo corpo: o enum do Zod aceita só `admin` e `member`, e o schema é `.strict()`.
- O id do alvo vem da URL e só vale se o vínculo dele aponta para a organização de quem chama. Id alheio responde 404.
- O papel da organização e o `UserType` continuam separados. Nenhum código de `/admin` lê o vínculo.
- O administrador vê e-mails de convidados. O DTO não expõe quem convidou nem o hash do token.
- `/organization/members/:id/role` fica no limite padrão do Arcjet. Não envia e-mail nem consulta serviço pago.

## 9. Testes

### 9.1 Por nível

| Arquivo | Nível | O que prova |
|---|---|---|
| `packages/sdk/__tests__/organizationAction.test.ts` (estender) | unidade | `changeMemberRole` usa `PUT`, codifica o id e manda só `{ role }` |
| `apps/api/__tests__/organizationGuard.test.ts` (estender) | unidade | exigência × três papéis, com o código de cada recusa |
| `apps/api/__tests__/organizationRouteRoles.test.ts` (novo) | rota com mocks | a matriz da §9.2, mais a varredura de `organization/**/route.ts` |
| `apps/api/__tests__/organizationMemberRoleRoute.test.ts` (novo) | rota com mocks | cada linha da §5.2, auditoria, aviso, personificação e flag desligada |
| `apps/api/__tests__/organizationMembersRoute.test.ts` (ajustar) | rota com mocks | a remoção usa `removeAsManager` e mapeia os cinco desfechos; a flag desligada |
| `apps/api/__tests__/organizationInvitationsRoute.test.ts` (ajustar) | rota com mocks | administrador lista, convida, reenvia e revoga convite do dono; membro recebe `ORGANIZATION_ADMIN_REQUIRED` |
| `apps/api/__tests__/organizationMemberDecisions.test.ts` (novo) | repositório com banco falso | tabela de decisão de `changeRole` e `removeAsManager`: papel do ator × papel do alvo. Modelo: `organizationInvitationIssue.test.ts:3-41` |
| `apps/api/__tests__/organizationMemberMapper.test.ts` (novo) | unidade | lê `owner`, `admin`, `member`; valor desconhecido vira `member` |
| `apps/api/__tests__/organizationMemberProfiles.test.ts` (estender) | unidade | dono, administradores, membros; por entrada dentro de cada grupo |
| `apps/api/__tests__/auditLevel.test.ts` (ajustar) | unidade | 30 ações sensíveis |
| `apps/api/__tests__/accountErasure.test.ts` (estender) | unidade | o expurgo chama a limpeza do `inviterEmail`. O teste compara a ordem das chamadas (`:399`) |
| `apps/api/__tests__/organizationMemberRole.emulator.test.ts` (novo) | emulador | §9.3 |
| `apps/app/__tests__/organizationTeamPage.test.tsx` (estender) | componente | blocos e menus da §6.1 para os três papéis e sob personificação |
| `apps/app/__tests__/organizationTransferKeyboard.test.tsx` (ajustar) | componente | troca a prop `isOwner` por `viewerRole` (`:190`, `:209`) |
| `apps/app/__tests__/useOrganization.test.tsx` (estender) | hook | sucesso invalida só membros; recusa 403 recarrega na ordem detalhe, membros, convites; 500 não recarrega. O `FormattedError` falso precisa de `status` |
| `apps/app/__tests__/notificationCopy.test.ts` (estender) | unidade | os dois tipos em nome, nível e destino; a remoção não cita o dono |
| `apps/app/__tests__/accountActivityCopy.test.ts` (estender) | unidade | frase de quem agiu e de quem recebeu |
| `packages/internationalization/__tests__/parity.test.ts` | unidade | roda sem alteração |

### 9.2 Matriz rota × papel

| Rota | Dono | Administrador | Membro |
|---|---|---|---|
| `GET /organization` | passa | passa | passa |
| `GET /organization/members` | passa | passa | passa |
| `GET /organization/invitations` | passa | passa | `ORGANIZATION_ADMIN_REQUIRED` |
| `POST /organization/invitations` | passa | passa | `ORGANIZATION_ADMIN_REQUIRED` |
| `DELETE /organization/invitations/:id` | passa | passa | `ORGANIZATION_ADMIN_REQUIRED` |
| `DELETE /organization/members/:id` | passa | passa (alvo membro) | `ORGANIZATION_ADMIN_REQUIRED` |
| `PUT /organization/members/:id/role` | passa | `ORGANIZATION_FORBIDDEN` | `ORGANIZATION_FORBIDDEN` |
| `POST /organization/members/:id/ownership` | passa | `ORGANIZATION_FORBIDDEN` | `ORGANIZATION_FORBIDDEN` |
| `POST /organization/leave` | `409 ORGANIZATION_OWNER_CANNOT_LEAVE` | passa | passa |

### 9.3 O que só o emulador prova

O banco falso executa a função da transação uma vez e não tem trava nem nova tentativa. Só o emulador mostra que dois
pedidos simultâneos terminam num estado permitido. Casos, no molde de
`organizationOwnershipTransfer.emulator.test.ts:202-223`, que aceita os dois desfechos e confere a coerência:

1. Promover e rebaixar aparecem na leitura seguinte de `resolveOrganizationMembership`.
2. Rebaixar A em paralelo com A removendo M.
3. Promover M em paralelo com A removendo M.
4. Promover M em paralelo com a transferência para M: um dono só.
5. Transferir para um administrador: um dono só, o antigo como `member`, outro administrador intacto.
6. Depois de transferir, o antigo dono tenta promover e recebe `forbidden`.
7. Limpar o `inviterEmail` atinge só os convites do titular e mantém o convite.

Exige JDK 21, como a suíte atual. O E2E do Playwright não ganha cenário: a transferência já está coberta e as
combinações novas têm teste mais barato. `pnpm e2e` continua servindo de regressão.

### 9.4 O que o `/test` percorre

Preparação: flag ligada nas duas apps, emuladores, uma equipe com dono, dois administradores e dois membros. O convite
entra pelo emulador, porque o ambiente local não tem Resend. O envio real fica como não verificado.

1. Dono promove um membro: selo, toast, menu trocado, foco de volta ao botão da linha.
2. O promovido, sem sair da conta, atualiza a página: vê convidar, convites e "Sair da equipe". O sino traz o aviso com o
   nome de quem promoveu e leva à equipe.
3. Administrador revoga um convite do dono, remove um membro e não tem menu nas linhas do dono e dos administradores.
4. Chamadas diretas à API com o token do administrador: remover dono, remover administrador, trocar papel, transferir. Conferir
   o `error.code` e o texto.
5. Papel trocado com a tela aberta: rebaixar o administrador em outra sessão e, na tela antiga, tentar remover alguém. O
   toast explica, e os controles somem.
6. Transferir a um administrador; conferir um dono só.
7. Administrador sai da equipe e cai na própria conta; o dono recebe o aviso.
8. Administrador da organização abre `/admin` e é barrado.
9. Trilha do admin da plataforma e "Atividade da conta" dos dois envolvidos.
10. Personificando o dono: tudo visível, nenhuma ação.

Combinações: claro e escuro, 390 px e 1440 px, três idiomas. Pontos de atenção: o selo "Administrador da organização" não
quebra linha (`badge.tsx:7`), então a tabela rola na horizontal no celular; medir se nome e papel continuam legíveis. Auditar a
tela com `/impeccable audit` e medir o contraste do selo `outline` nos dois temas.

---

# Critérios de Aceite (Checklist)

- [ ] **Dono promove um membro a administrador**
  O menu da linha do membro oferece "Tornar administrador da organização". Ao escolher, a API responde 200, o selo muda e
  o toast cita a pessoa. A organização aceita mais de um administrador.

- [ ] **Dono desfaz a promoção**
  O menu do administrador oferece "Tornar membro comum". A pessoa volta a `member` e continua na equipe. O dono pode
  promovê-la de novo.

- [ ] **Repetir a mesma troca não tem efeito**
  Clique duplo ou pedido repetido com o papel atual responde 200. Não surge segundo evento na trilha nem segundo aviso.

- [ ] **Administrador gerencia convites**
  Ele vê os convites pendentes, convida, reenvia e revoga, inclusive os enviados pelo dono. Reenviar um convite do dono faz
  dele quem convidou, e é ele que recebe o aviso do aceite. O intervalo de 60 s e o teto de 20 continuam valendo.

- [ ] **Administrador remove um membro comum**
  A remoção responde 204, a pessoa perde o acesso na requisição seguinte e recebe o aviso. O texto do aviso não diz que foi
  o dono.

- [ ] **Administrador não remove o dono nem outro administrador**
  O menu não aparece nessas linhas. Pela API, o dono responde `409 ORGANIZATION_OWNER_CANNOT_LEAVE` e o administrador
  responde `403 ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN`, também quando o alvo é ele mesmo. Nada é gravado.

- [ ] **Administrador não troca papéis nem transfere a propriedade**
  As duas rotas respondem `403 ORGANIZATION_FORBIDDEN`, com o texto "Só o dono da equipe pode fazer isso.". A tela não
  oferece essas ações.

- [ ] **Membro comum não vê nem chama nenhuma dessas ações**
  A tela mostra a equipe e "Sair da equipe". Convites e remoção respondem `403 ORGANIZATION_ADMIN_REQUIRED`; troca de papel
  e transferência respondem `403 ORGANIZATION_FORBIDDEN`.

- [ ] **O papel `owner` nunca entra pelo corpo**
  `{ "role": "owner" }`, papel desconhecido, corpo vazio e campo extra respondem `400 VALIDATION_FAILED`. O papel do alvo não
  muda.

- [ ] **O papel do dono não é trocado**
  O dono que aponta para si mesmo recebe `409 ORGANIZATION_ROLE_TARGET_OWNER`. A organização continua com ele como dono.

- [ ] **Alvo de fora da organização responde 404**
  Id de pessoa de outra equipe, id inexistente e id com `/` codificada respondem `404 ORGANIZATION_MEMBER_NOT_FOUND`. A
  resposta não confirma que a conta existe.

- [ ] **Conta arquivada**
  Promover responde `409 ORGANIZATION_ROLE_TARGET_ARCHIVED`, e a tela não oferece a ação. Rebaixar um administrador
  arquivado funciona, assim como removê-lo.

- [ ] **A troca vale na requisição seguinte**
  O promovido usa as rotas de convite sem novo login. O rebaixado recebe `403 ORGANIZATION_ADMIN_REQUIRED` na chamada
  seguinte.

- [ ] **Papel trocado com a tela aberta**
  Quem foi rebaixado e ainda vê os controles recebe o motivo no toast ao tentar usá-los. A tela então esconde convite,
  convites pendentes e ações. O botão de atualizar da tabela tem o mesmo efeito.

- [ ] **Rebaixamento e remoção simultâneos**
  Se o rebaixamento for gravado primeiro, a remoção é recusada e o membro fica. Se a remoção for gravada primeiro, as duas
  valem.

- [ ] **Promoção e remoção simultâneas do mesmo membro**
  Se a promoção for gravada primeiro, o administrador não consegue remover a pessoa. Se a remoção vier antes, a promoção
  responde 404.

- [ ] **Transferência para um administrador**
  Quem recebe vira dono, o antigo dono vira membro e a organização termina com um dono só. Os outros administradores
  mantêm o papel.

- [ ] **Administrador sai da equipe**
  O botão "Sair da equipe" aparece para ele. A saída responde 204, leva-o à organização de casa e avisa o dono. Se voltar por
  convite, entra como membro.

- [ ] **Administrador da organização não entra em `/admin`**
  O painel barra o acesso e as rotas de admin respondem `403 ADMIN_FORBIDDEN`. O papel não aparece nos controles de painel.

- [ ] **Trilha de auditoria**
  Promover e rebaixar geram eventos distintos, nível sensível, com quem agiu e em quem. A "Atividade da conta" mostra a
  frase certa para cada um dos dois.

- [ ] **Aviso no sino**
  A pessoa recebe um aviso por troca, com o nome atual de quem agiu e destino na página da equipe. Sem nome disponível,
  aparece o rótulo genérico.

- [ ] **Personificação é somente leitura**
  O admin da plataforma vê o que o personificado vê, sem menu de ações. A troca de papel responde
  `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

- [ ] **Equipe desligada**
  Com a flag vazia, a rota nova responde `404 ORGANIZATION_MEMBERS_DISABLED` antes de autenticar. Nenhuma tela muda.

- [ ] **Exclusão da conta de quem convidou**
  O e-mail da pessoa some dos convites que ela enviou por uma organização alheia. Os convites continuam válidos.

- [ ] **Três idiomas, dois temas e celular**
  Todo texto novo existe em pt-br, en e es e diz "administrador da organização". A tabela é usável a 390 px e o selo novo passa
  no contraste nos dois temas.

---

# Etapa 2: Blueprint técnico

## 10.1 Contrato (`packages/sdk`)

```ts
// types/organization/organization.ts
/** Listed from most to least authority, which is also the order the team is shown in. */
export const ORGANIZATION_ROLES = ["owner", "admin", "member"] as const;
export type OrganizationRole = (typeof ORGANIZATION_ROLES)[number];

/** Ownership only changes hands through the transfer, so it is never assigned here. */
export const ORGANIZATION_ASSIGNABLE_ROLES = ["admin", "member"] as const;
export type AssignableOrganizationRole =
    (typeof ORGANIZATION_ASSIGNABLE_ROLES)[number];

// types/organization/members.ts
export type ChangeOrganizationMemberRoleRequest = {
    role: AssignableOrganizationRole;
};
export type ChangeOrganizationMemberRoleResponse = {
    userId: string;
    role: AssignableOrganizationRole;
};

// types/audit/audit.ts
ORGANIZATION_ADMIN_GRANT = "organization.admin.grant",
ORGANIZATION_ADMIN_REVOKE = "organization.admin.revoke",

// types/notification/notification.ts: nomes em NOTIFICATION_TYPES e parâmetros
organizationAdminGranted: { actorUserId: string };
organizationAdminRevoked: { actorUserId: string };

// actions/organization/action.ts
async changeMemberRole(
    userId: string,
    body: ChangeOrganizationMemberRoleRequest
): Promise<ChangeOrganizationMemberRoleResponse> {
    const { data } = await this.client.request<
        Response<ChangeOrganizationMemberRoleResponse>
    >({
        url: `/organization/members/${encodeURIComponent(userId)}/role`,
        method: "PUT",
        data: body,
    });
    return data.data;
}
```

O comentário de `ORGANIZATION_ROLES` acima do tipo (`organization.ts:1-4`) continua verdadeiro e fica.

## 10.2 Guard

```ts
type RestrictedRole = Exclude<OrganizationRole, "member">;

const ROLE_REQUIREMENTS: Record<
    RestrictedRole,
    { allowed: readonly OrganizationRole[]; code: string }
> = {
    owner: { allowed: ["owner"], code: "ORGANIZATION_FORBIDDEN" },
    admin: { allowed: ["owner", "admin"], code: "ORGANIZATION_ADMIN_REQUIRED" },
};

export type OrganizationGuardOptions = {
    plan?: PlanRequirementSource;
    /** Refuses whoever is below it with 403; absent lets any member through. */
    role?: RestrictedRole;
};

// no lugar da condição da linha 63
const requirement = options.role ? ROLE_REQUIREMENTS[options.role] : null;
if (requirement && !requirement.allowed.includes(membership.role)) {
    return Response.json(
        { error: { code: requirement.code } },
        { status: HTTP_STATUS.FORBIDDEN }
    );
}
```

## 10.3 Persistência

```ts
// mappers/organization-member.mapper.ts
/** An unreadable role reads as the least one: it must never grant authority. */
export function organizationRoleOf(value: unknown): OrganizationRole {
    return ORGANIZATION_ROLES.find((role) => role === value) ?? "member";
}
```

```ts
// repositories/organization-member.repository.ts
export type ManagedRemovalOutcome =
    | "removed" | "forbidden" | "not-member" | "owner" | "admin-target";

export type ChangeRoleInput = {
    organizationId: string;
    actorUserId: string;
    targetUserId: string;
    role: AssignableOrganizationRole;
    now: Date;
};

export type ChangeRoleOutcome =
    | { status: "changed"; targetReferenceId: string | null }
    | { status: "unchanged" }
    | { status: "forbidden" }
    | { status: "not-member" }
    | { status: "target-owner" }
    | { status: "target-archived" };

function roleIn(
    membership: DocumentSnapshot,
    organizationId: string
): OrganizationRole | null {
    return isLive(membership) &&
        membership.get("organizationId") === organizationId
        ? organizationRoleOf(membership.get("role"))
        : null;
}

removeAsManager({ organizationId, actorUserId, targetUserId }) {
    const members = this.db.collection(this.table);
    const targetRef = members.doc(targetUserId);

    return this.db.runTransaction(async (tx): Promise<ManagedRemovalOutcome> => {
        const [actor, target] = await Promise.all([
            tx.get(members.doc(actorUserId)),
            tx.get(targetRef),
        ]);
        const actorRole = roleIn(actor, organizationId);
        if (actorRole !== "owner" && actorRole !== "admin") {
            return "forbidden";
        }
        const targetRole = roleIn(target, organizationId);
        if (targetRole === null) {
            return "not-member";
        }
        if (targetRole === "owner") {
            return "owner";
        }
        if (targetRole === "admin" && actorRole !== "owner") {
            return "admin-target";
        }
        tx.delete(targetRef);
        return "removed";
    });
}

changeRole(input: ChangeRoleInput): Promise<ChangeRoleOutcome> {
    // lê o vínculo do ator, o do alvo e o perfil do alvo com tx.get em paralelo
    // ator !== "owner"                              -> forbidden
    // alvo fora da organização                      -> not-member
    // alvo "owner"                                  -> target-owner
    // papel do alvo === input.role                  -> unchanged
    // input.role === "admin" e perfil não vivo      -> target-archived
    // tx.update(targetRef, { role: input.role, updatedAt: input.now }) -> changed
}
```

Use `tx.get` separado, e não `tx.getAll`: ator e alvo podem ser o mesmo documento, e o comportamento do `getAll` com
referência repetida não foi conferido.

```ts
// repositories/organization-invitation.repository.ts
/** The invitation outlives the account that sent it; the address does not. */
async clearInviterEmail(profileId: string): Promise<void> {
    const sent = await this.db
        .collection(this.table)
        .where("invitedByUserId", "==", profileId)
        .get();
    // batch.update(ref, { inviterEmail: null, updatedAt: agora }) onde inviterEmail != null,
    // em lotes do tamanho que o base.repository já usa
}

// lib/account-erasure.ts, em eraseOrganization, depois do laço das organizações próprias
await organizationInvitationRepository.clearInviterEmail(profileId);
```

A chamada fica fora da contagem `removed`, que conta documentos apagados.

```ts
// lib/organization-member-profiles.ts
.sort(
    (a, b) =>
        ORGANIZATION_ROLES.indexOf(a.role) -
            ORGANIZATION_ROLES.indexOf(b.role) ||
        a.joinedAt.localeCompare(b.joinedAt)
)
```

O comentário acima da função (`:32-36`) passa a dizer dono, administradores e membros.

## 10.4 Rotas

```ts
// validation/organization.schema.ts
export const changeMemberRoleSchema = z
    .object({ role: z.enum(ORGANIZATION_ASSIGNABLE_ROLES) })
    .strict();
// parseChangeMemberRole no molde de parseCreateInvitation
```

```ts
// app/(routes)/organization/members/[id]/role/route.ts
type Refusal = Exclude<ChangeRoleOutcome["status"], "changed" | "unchanged">;

const REFUSALS: Record<Refusal, { code: string; status: number }> = {
    forbidden: { code: "ORGANIZATION_FORBIDDEN", status: HTTP_STATUS.FORBIDDEN },
    "not-member": { code: "ORGANIZATION_MEMBER_NOT_FOUND", status: HTTP_STATUS.NOT_FOUND },
    "target-owner": { code: "ORGANIZATION_ROLE_TARGET_OWNER", status: HTTP_STATUS.CONFLICT },
    "target-archived": { code: "ORGANIZATION_ROLE_TARGET_ARCHIVED", status: HTTP_STATUS.CONFLICT },
};

export const PUT = whenOrganizationMembersEnabled(
    requireOrganizationApi<RouteIdParamsContext>(
        async (req, ctx) => {
            const targetUserId = await resolveIdFromContext(ctx);
            // 1. parseRequestJson + parseChangeMemberRole -> 400
            // 2. !isUsableDocumentId(targetUserId) -> REFUSALS["not-member"]
            // 3. organizationMemberRepository.changeRole({ ... , now: new Date() })
            // 4. recusa -> REFUSALS[outcome.status]
            // 5. "changed": recordAuditEvent (GRANT ou REVOKE) e emitNotificationQuietly
            // 6. Response.json({ data: { userId: targetUserId, role } })
        },
        { role: "owner" }
    )
);
```

```diff
 // organization/members/[id]/route.ts
-const membership = await organizationMemberRepository.findInOrganization(userId, organizationId);
-if (!membership) return memberNotFound();
-if (membership.role === "owner") return ownerCannotLeave();
-const outcome = await organizationMemberRepository.remove(userId, organizationId);
+if (!isUsableDocumentId(userId)) { /* not-member */ }
+const outcome = await organizationMemberRepository.removeAsManager({
+    organizationId, actorUserId: ctx.subjectProfile.id, targetUserId: userId,
+});
+if (outcome !== "removed") { /* REFUSALS[outcome] */ }
 // auditoria e aviso sem mudança
-{ role: "owner" }
+{ role: "admin" }

 // organization/invitations/route.ts (GET e POST) e organization/invitations/[id]/route.ts
-{ role: "owner" }
+{ role: "admin" }
```

Exemplo:

```http
PUT /organization/members/abc123/role
{ "role": "admin" }

200 { "data": { "userId": "abc123", "role": "admin" } }
409 { "error": { "code": "ORGANIZATION_ROLE_TARGET_OWNER" } }
```

### `error.code` e status

| Código | Status | Novo? | Onde |
|---|---|---|---|
| `ORGANIZATION_ADMIN_REQUIRED` | 403 | sim | convites e remoção, para membro ou quem perdeu o papel |
| `ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN` | 403 | sim | administrador remove administrador |
| `ORGANIZATION_ROLE_TARGET_OWNER` | 409 | sim | trocar o papel do dono |
| `ORGANIZATION_ROLE_TARGET_ARCHIVED` | 409 | sim | promover conta arquivada |
| `ORGANIZATION_FORBIDDEN` | 403 | não | troca de papel e transferência |
| `ORGANIZATION_OWNER_CANNOT_LEAVE` | 409 | não, texto novo | remover o dono, dono sair |
| `ORGANIZATION_MEMBER_NOT_FOUND` | 404 | não | alvo fora da organização |
| `VALIDATION_FAILED` | 400 | não | corpo inválido |

## 10.5 Front

```diff
 // OrganizationClient.tsx
-const isOwner = organization?.viewerRole === "owner";
+const viewerRole = organization?.viewerRole;
+const canManageTeam = viewerRole === "owner" || viewerRole === "admin";
-{isOwner ? <InviteMemberForm /> : null}
-<OrganizationMembersTable isOwner={isOwner} />
-{isOwner ? <OrganizationInvitationsTable /> : null}
-{organization && !isOwner ? <LeaveOrganizationButton /> : null}
+{canManageTeam ? <InviteMemberForm /> : null}
+<OrganizationMembersTable viewerRole={viewerRole} />
+{canManageTeam ? <OrganizationInvitationsTable /> : null}
+{viewerRole && viewerRole !== "owner" ? <LeaveOrganizationButton /> : null}
```

```tsx
// OrganizationMembersTable.tsx
const ROLE_BADGE_VARIANT = {
    owner: "default",
    admin: "outline",
    member: "secondary",
} as const satisfies Record<OrganizationRole, string>;

const isOwner = viewerRole === "owner";
const canRemove = (record: OrganizationMemberDTO) =>
    isOwner
        ? record.role !== "owner"
        : viewerRole === "admin" && record.role === "member";
// coluna de ações: presente para owner e admin
// menu: canManage && canRemove(record)
// items, só para o dono:
//   role "admin"               -> { key: "demote", label: roleChange.demote, icon: <UserIcon /> }
//   role "member" && !archived -> { key: "promote", label: roleChange.promote, icon: <ShieldCheckIcon /> }
//   !archived                  -> { key: "transfer", ... } como hoje
// onRefresh e onRetry -> refreshTeam
```

```ts
// useOrganizationActions.tsx
/** Refusals that mean this screen no longer matches the team. */
const STALE_TEAM_STATUSES: readonly number[] = [
    HTTP_STATUS.FORBIDDEN,
    HTTP_STATUS.NOT_FOUND,
    HTTP_STATUS.CONFLICT,
];

// The role decides which sections render, so it is refetched before anything only a
// manager may read.
const refreshTeam = async () => {
    for (const queryKey of [
        queryKeys.organization.detail(),
        queryKeys.organization.members(),
        queryKeys.organization.invitations(),
    ]) {
        await queryClient.invalidateQueries({ queryKey });
    }
};

const reportTeamError = async (error: unknown) => {
    const formattedError = new FormattedError(error, locale);
    errorAlert(handleClientError(formattedError));
    if (STALE_TEAM_STATUSES.includes(formattedError.status)) {
        await refreshTeam();
    }
};

const changeMemberRoleMutation = useMutation({
    mutationFn: ({ member, role }: ChangeMemberRoleInput) =>
        apiClient.organization.changeMemberRole(member.userId, { role }),
    onSuccess: async (_result, { member, role }) => {
        await queryClient.invalidateQueries({
            queryKey: queryKeys.organization.members(),
        });
        successAlert(/* roleChange.promoted ou roleChange.demoted, com {name} */);
    },
    onError: reportTeamError,
});
// invite, revoke, remove e transfer: onError -> reportTeamError. leave continua como está.
// invite: onSuccess chama refreshTeam no lugar do invalidateQueries dos convites.
// O retorno do hook ganha changeMemberRoleMutation e refreshTeam.
```

A regra `noAwaitInLoops` está desligada no Ultracite do repo, então o laço passa no lint. Os mocks de
`useOrganizationActions` em `organizationTeamPage.test.tsx` e `organizationTransferKeyboard.test.tsx` precisam das duas chaves novas.

```ts
// shared/lib/notifications.ts
organizationAdminGranted: { level: "info", href: () => ORGANIZATION_PATH },
organizationAdminRevoked: { level: "warning", href: () => ORGANIZATION_PATH },
```

Não há `queryKeys`, página, formulário nem `loading.tsx` novos.

## 10.6 i18n: textos prontos

### `translations/apps/app/pages/common/organization.ts`

| Chave | pt-br | en | es |
|---|---|---|---|
| `description` | As pessoas da equipe veem e editam os mesmos registros. O dono e os administradores da organização convidam pessoas e removem membros. Só o dono escolhe os administradores e transfere a propriedade. | Team members see and edit the same records. The owner and the organization admins invite people and remove members. Only the owner picks the admins and transfers ownership. | Las personas del equipo ven y editan los mismos registros. El dueño y los administradores de la organización invitan a personas y quitan miembros. Solo el dueño elige a los administradores y transfiere la propiedad. |
| `members.roles.admin` | Administrador da organização | Organization admin | Administrador de la organización |
| `roleChange.promote` | Tornar administrador da organização | Make organization admin | Hacer administrador de la organización |
| `roleChange.demote` | Tornar membro comum | Make regular member | Hacer miembro común |
| `roleChange.promoted` | {name} agora é administrador da organização. | {name} is now an organization admin. | {name} ahora es administrador de la organización. |
| `roleChange.demoted` | {name} agora é membro comum da equipe. | {name} is now a regular team member. | {name} ahora es miembro común del equipo. |
| `transfer.confirmDescription` | {name} passa a ser dono da equipe, e você continua nela como membro. Só o dono escolhe os administradores da organização, e {name} pode devolver a propriedade a você. Os registros continuam com a equipe, mesmo que você saia depois. | {name} becomes the team owner and you stay on as a member. Only the owner picks the organization admins, and {name} can hand ownership back to you. Records stay with the team, even if you leave later. | {name} pasa a ser dueño del equipo y tú sigues en él como miembro. Solo el dueño elige a los administradores de la organización, y {name} puede devolverte la propiedad. Los registros siguen con el equipo, aunque salgas después. |
| `leave.confirmDescription` | Para voltar, você vai precisar de um convite novo do dono ou de um administrador da organização. | To come back, you will need a new invitation from the owner or an organization admin. | Para volver, necesitarás una nueva invitación del dueño o de un administrador de la organización. |

`roleChange` é um grupo novo ao lado de `transfer`.

### `translations/packages/shared/utils.ts`, em `apiErrors`

| Código | pt-br | en | es |
|---|---|---|---|
| `ORGANIZATION_ADMIN_REQUIRED` | Só o dono da equipe ou um administrador da organização pode fazer isso. | Only the team owner or an organization admin can do this. | Solo el dueño del equipo o un administrador de la organización puede hacer esto. |
| `ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN` | Só o dono da equipe pode remover um administrador da organização. | Only the team owner can remove an organization admin. | Solo el dueño del equipo puede quitar a un administrador de la organización. |
| `ORGANIZATION_ROLE_TARGET_OWNER` | O papel do dono só muda quando ele transfere a propriedade da equipe. | The owner's role only changes when they transfer team ownership. | El rol del dueño solo cambia cuando transfiere la propiedad del equipo. |
| `ORGANIZATION_ROLE_TARGET_ARCHIVED` | Esta conta foi desativada e não pode ser administradora da organização. | This account was deactivated and cannot be an organization admin. | Esta cuenta fue desactivada y no puede ser administradora de la organización. |
| `ORGANIZATION_OWNER_CANNOT_LEAVE` (texto novo) | O dono não pode sair nem ser removido da equipe. Antes, ele precisa transferir a propriedade a outro membro. | The owner cannot leave or be removed from the team. They must hand ownership to another member first. | El dueño no puede salir ni ser quitado del equipo. Antes debe transferir la propiedad a otro miembro. |

`ORGANIZATION_FORBIDDEN` fica como está: passa a sair só nas rotas que de fato são só do dono.

### `translations/apps/app/shared/notifications.ts`, em `types`

| Chave | pt-br | en | es |
|---|---|---|---|
| `organizationAdminGranted.title` | Você é administrador da organização | You are an organization admin | Eres administrador de la organización |
| `organizationAdminGranted.body` | {name} tornou você administrador da organização. Agora você convida pessoas e remove membros. | {name} made you an organization admin. You can now invite people and remove members. | {name} te hizo administrador de la organización. Ahora puedes invitar a personas y quitar miembros. |
| `organizationAdminRevoked.title` | Você não é mais administrador da organização | You are no longer an organization admin | Ya no eres administrador de la organización |
| `organizationAdminRevoked.body` | {name} mudou o seu papel para membro comum. Você continua na equipe, com acesso aos mesmos registros. | {name} changed your role to regular member. You are still on the team, with access to the same records. | {name} cambió tu rol a miembro común. Sigues en el equipo, con acceso a los mismos registros. |
| `organizationMemberRemoved.body` (texto novo) | Você foi removido da equipe e voltou para a sua própria organização. | You were removed from the team. You are back in your own organization. | Te quitaron del equipo. Volviste a tu propia organización. |

O corpo dos dois avisos novos começa por `{name}`, como o teste `notificationCopy.test.ts` exige dos tipos que nomeiam alguém.

### Trilha (`pages/admin/auditTrail.ts`) e atividade (`pages/common/account.ts`)

| Chave | pt-br | en | es |
|---|---|---|---|
| trilha, `organization.admin.grant` | Membro tornado administrador da organização | Member made organization admin | Miembro hecho administrador de la organización |
| trilha, `organization.admin.revoke` | Administrador da organização tornado membro comum | Organization admin made regular member | Administrador de la organización hecho miembro común |
| `actions`, `organization.admin.grant` | Você tornou alguém administrador da organização | You made someone an organization admin | Hiciste a alguien administrador de la organización |
| `actions`, `organization.admin.revoke` | Você tornou um administrador da organização membro comum | You made an organization admin a regular member | Hiciste miembro común a un administrador de la organización |
| `byOthers`, `organization.admin.grant` | Você virou administrador da organização | You became an organization admin | Te hicieron administrador de la organización |
| `byOthers`, `organization.admin.revoke` | Você deixou de ser administrador da organização | You are no longer an organization admin | Dejaste de ser administrador de la organización |

## 10.7 Documentação

| Arquivo | O que muda |
|---|---|
| `docs/ARCHITECTURE.md:82` | os três papéis; `admin` da organização não é `UserType.ADMIN` |
| `docs/ARCHITECTURE.md:89-95` | quem convida e remove, a rota de papel, dono único |
| `docs/SECURITY.md:40` | `organization/*` de ×7 para ×8 |
| `docs/SECURITY.md:50` | papéis, `role: "admin"` com `ORGANIZATION_ADMIN_REQUIRED`, `organization/*` de ×7 para ×8 |
| `docs/ROPA.md:190` | papel (`owner`/`admin`/`member`) |
| `docs/ROPA.md:193` | na exclusão, o e-mail do titular sai dos convites que ele enviou |
| `docs/FORKING.md:992` | administradores também convidam e removem |
| `docs/FORKING.md:1002-1003` | como promover, sem transferir |
| `docs/FORKING.md:1147-1149` | de dez para doze tipos; de quatro para seis da organização |
| `docs/PRE-PRODUCTION.md:1045,1051` | quem reenvia e quem vê a lista |
| `docs/PRE-PRODUCTION.md:1065-1068` | passo de promover na conferência manual |
| `docs/PRE-PRODUCTION.md:1690-1691` | limpeza do e-mail de quem convidou, no passo `organization` |
| `README.md:108,147` | administradores na lista de recursos e a rota de papel |

`CHANGELOG.md` e `specs/BACKLOG.md` são do fechamento da spec. `SECURITY.md:54`, `GLOSSARY.md` e `SUBPROCESSORS.md:33` continuam
corretos.

## 10.8 Ordem de implementação e commits

O typecheck cruza os pacotes: SDK, rótulos e mapas completos precisam existir juntos para os gates passarem. Implemente na
ordem abaixo e rode os gates no fim. Cada commit fica num assunto; os intermediários podem não compilar isolados.

| # | Commit | Conteúdo |
|---|---|---|
| 1 | `feat(sdk): add the organization admin role contract` | papéis, tipos, action, ações da trilha, tipos de notificação e teste |
| 2 | `feat(api): let the organization guard require an admin` | guard, mapper, ordenação e testes |
| 3 | `feat(api): reread both roles when removing a team member` | `removeAsManager`, rota de remoção e testes |
| 4 | `feat(api): open team invitations to organization admins` | as três rotas de convite e testes |
| 5 | `feat(api): let the owner change a member's role` | schema, `changeRole`, rota, nível da trilha, testes de rota, matriz e emulador |
| 6 | `fix(api): clear the inviter address when an account is erased` | repositório de convites, expurgo e testes |
| 7 | `feat(app): manage organization admins from the team page` | tela, hooks, apresentação do aviso e testes |
| 8 | `feat(internationalization): add organization admin copy` | textos nos 3 idiomas |
| 9 | `docs: describe the organization admin role` | §10.7 |
| 10 | `docs(features): organization-admin-role` | artefatos |

Gates: `pnpm turbo run lint typecheck test test:emulator`.

## 10.9 Env, infra e rollback

Nenhuma variável, índice, regra ou permissão nova. Publique a API antes da app: a tela nova contra a API antiga
receberia 404 da rota de papel. O rollback é reverter os commits; quem era administrador volta a ser lido como membro. O
fork com a equipe desligada não precisa fazer nada.

## 11. Riscos

- **Pessoa removida com a tela aberta.** O pedido seguinte dela resolve a organização de casa, em que ela é dona
  (`organization-membership.ts:72-84`). Um convite enviado da tela antiga sairia por essa organização. Isso antes não atingia quem convidava, porque o dono não é removido; agora atinge o administrador removido. O raio
  é pequeno: exige enviar o convite antes de recarregar, o convite aparece na lista e pode ser revogado. O
  `refreshTeam` depois do envio faz a tela mostrar a organização certa.
- **Selo longo no celular.** Medir a 390 px. Se atrapalhar a leitura, a saída é `whitespace-normal` nesse selo, e não encurtar o
  nome.
- **Convites de quem foi rebaixado continuam válidos.** É o comportamento atual do ex-dono. O dono os vê e pode revogar.

## 12. O que não foi conferido

- Nada foi executado: nem testes, nem app, nem emulador.
- O comportamento de `tx.getAll` com referência repetida. O plano evita depender dele.
- A leitura do selo a 390 px e o contraste da variante `outline`.
- As frases em inglês e espanhol não passaram por falante nativo.
- O slice `entity` não foi relido. O modelo seguido foi o próprio slice da organização, que é o precedente direto.
- Dos planos de `organization-ownership-transfer` e `organization-event-notifications`, só os títulos e trechos localizados
  por busca foram lidos.

---

# Perguntas em aberto

## (a) Produto, escopo ou nome visível

Nenhuma. A spec define quem faz o quê, e o nome "administrador da organização" vem dela.

## (b) Técnicas, já aplicadas

| # | Decisão | Alternativa descartada | Regra usada |
|---|---|---|---|
| 1 | Guard com tabela completa de quem passa, `role: "admin"` ou `"owner"` | comparação numérica de níveis, risco citado pela spec | spec |
| 2 | Código próprio para "dono ou administrador"; `ORGANIZATION_FORBIDDEN` fica só com o dono | um código com texto genérico | spec |
| 3 | `PUT /organization/members/:id/role`, idempotente | `POST` para promover e `DELETE` para rebaixar | padrão do repo |
| 4 | `removeAsManager` separado de `remove` | parâmetro opcional de ator em `remove`, que a saída e o expurgo também usam | menor impacto |
| 5 | Convite e cancelamento sem releitura do papel | releitura também neles | menor impacto |
| 6 | Duas ações na trilha e dois tipos de aviso, um por sentido | uma ação e um tipo, sem dizer se a pessoa subiu ou desceu | padrão do repo |
| 7 | Promover e rebaixar sem confirmação | diálogo, como na transferência | padrão do repo: diálogo para o que não volta atrás |
| 8 | Conta arquivada pode ser rebaixada, mas não promovida | recusar as duas | menor impacto |
| 9 | Recarregar papel, membros e convites após 403, 404 ou 409 | recarregar ao focar a janela | menor impacto |
| 10 | Limpar `inviterEmail` na exclusão da conta | registrar como dívida | política: corrigir o defeito encontrado no caminho |
| 11 | Sem cenário novo no Playwright | promover antes de transferir no E2E atual | nível de teste mais barato |

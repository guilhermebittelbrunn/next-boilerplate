# Revisão: papel de administrador dentro da organização

Revisado em 2026-12-29: `git diff origin/main...HEAD` (55 arquivos), por leitura. Nenhum app subiu.

**Veredito: aprovado, sem achado bloqueante.** As correções trocam comentários e documentação. Nenhuma muda
comportamento.

## Branch

`feat/organization-admin-role`, nomeada pelo board e reutilizada. Não é protegida, contém a `origin/main` e passou no
regex do padrão (`branch OK`).

## Achados

| Sev. | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `docs/ROPA.md:175` | O registro de tratamento dizia que o core tem quatro tipos de aviso, todos sem parâmetro. São doze, e cinco guardam o id de quem agiu, incluindo os dois desta feature. | Corrigido |
| 🟡 | `OrganizationMembersTable.tsx:194,203`, `OrganizationInvitationsTable.tsx:110,119` | "Atualizar" e "Tentar de novo" agora também releem `GET /organization`. Se essa leitura falhar, o `Container` troca a página inteira pelo estado de erro, e um e-mail digitado no convite se perde. Antes, a falha ficava dentro da tabela. | Aceito; medir no `/test` |
| 🟢 | mesmas linhas | `refreshTeam` lê o papel primeiro, e o indicador da tabela segue só a consulta dela. Numa rede lenta o clique fica sem retorno visível no começo. | Aberto; medir no `/test` |
| 🟢 | `organization-invitation.ts:65`, `organization-invitation.repository.ts:178`, `invitations/route.ts:153`, `proxy.ts:77`, `useOrganizationActions.tsx:128` | Comentários ainda diziam que só o dono vê, reenvia ou convida. | Corrigido |
| 🟢 | `docs/SECURITY.md:250`, `docs/PRE-PRODUCTION.md:1067`, `docs/ARCHITECTURE.md:82` | "Tabela de convites do dono", "passa a ver o convite" e uma linha fora da largura do arquivo. | Corrigido |
| 🟢 | `organization-invitation.repository.ts` (`clearInviterEmail`) | Se um convite for apagado entre a consulta e o `commit`, o lote inteiro falha e o e-mail fica nos outros. A conta já foi embora, então ninguém repete o passo. A janela é de milissegundos, e o convite sai pela retenção de 7 dias quando ela está ligada. | Registrado |
| 🟢 | `invitations/route.ts` (`POST`) | O papel não é relido na gravação do convite. Um pedido que passou pelo guard logo antes do rebaixamento ainda grava. O convite só dá acesso de membro. | Aceito, como no handoff |
| 🟢 | `specs/BACKLOG.md` | A spec está `in-progress` e não aparece em "Em andamento". | Fica para o `/spec --close` |

## Riscos da spec, conferidos no código

- **Guard:** `ROLE_REQUIREMENTS` lista os papéis aceitos, sem comparar níveis. Listar, enviar e
  cancelar convite e remover membro pedem `admin`; transferência e troca de papel pedem `owner`. O teste da matriz lê o diretório de rotas e falha
  se surgir um método fora dela.
- **Concorrência:** `removeAsManager` e `changeRole` leem ator e alvo na mesma transação que grava. Transferência e saída
  escrevem nos mesmos documentos, então uma das duas é refeita e vê o papel novo. `changeRole` nunca grava `owner` nem
  toca no vínculo do dono.
- **Outra organização:** `roleIn` exige o `organizationId` do guard para ator e alvo. Convite passa por
  `findPendingInOrganization`. Alvo de fora responde 404, e quem perdeu o papel recebe 403 antes de saber do alvo.
- **Transferência:** o antigo dono vira `member` e quem recebe vira `owner`, mesmo se era administrador.
- **`/admin`:** `requireAdminApi` olha só o `UserType` do perfil. O papel da organização não entra nessa conta.
- **Personificação:** o guard do painel comum recusa a escrita antes de resolver a organização. A tela esconde os menus.
- **Papel desconhecido:** é lido como `member` no mapper e dentro das transações.
- **Exclusão de conta:** apaga o vínculo e limpa `inviterEmail` dos convites enviados. A consulta usa um campo só e não
  pede índice.
- **Trilha e sino:** ação, ator, alvo e aviso corretos nos dois sentidos. Repetir o mesmo papel não registra nem avisa.
- **Aceite de convite:** quem convidou só recebe o aviso se ainda estiver na organização, o que vale para o
  administrador removido.

## Raio de impacto

`OrganizationRole` ganhou `admin`. Consumidores que o diff não tocou e continuam corretos: `organization-membership.ts:23`
(só o dono puxa registros antigos), `organization-invitation.repository.ts:267` (o administrador pode aceitar convite de
outra organização, como o membro), `leave/route.ts:50`, `account-export.ts` (exporta o papel novo) e o E2E
`organizationOwnership.spec.ts`, que usa os rótulos de dono e membro. O membro comum passa a receber
`ORGANIZATION_ADMIN_REQUIRED` em vez de `ORGANIZATION_FORBIDDEN` nas rotas de convite e remoção; nenhum código do
repositório decide por esses códigos. `ORGANIZATION_ROLES` não é usado como lista de papéis atribuíveis.

O corte de MVP da spec corresponde ao que foi implementado.

## Skills

- `security-audit`, em modo de orientação sobre o diff: nenhum achado confirmado.
- `web-design-guidelines` nos arquivos de tela: nenhum achado novo além do selo longo, que está na lista abaixo.
- `sloplint --scope app` nos três `.tsx`: 0 `FAIL`, 0 `REFLEX`, 0 `WARN`.
- A `/code-review` nativa não rodou; a leitura do diff foi manual. Sem movimento no diff, as skills de animação não se
  aplicam.

## Verificar no `/test`

1. **Rebaixado perde as ações na hora (maior risco).** Dono e administrador em duas sessões. O dono rebaixa, e o
   administrador, sem recarregar, tenta remover um membro. Esperado: `403 ORGANIZATION_ADMIN_REQUIRED`, toast com o
   motivo, controles somem e nenhum `GET /organization/invitations` com 403 no Network.
2. **Recusas por chamada direta.** Com token de administrador: `DELETE` no dono (`409 ORGANIZATION_OWNER_CANNOT_LEAVE`),
   `DELETE` em outro administrador (`403 ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN`), `PUT .../role` e `POST .../ownership`
   (`403 ORGANIZATION_FORBIDDEN`), id de outra organização (`404`). Com token de membro: tudo 403.
3. **Falha ao atualizar.** Digite um e-mail no convite, bloqueie `GET /organization` e clique em atualizar. Confirme se
   a página inteira vira erro e se "Tentar de novo" recupera. Repita com rede lenta e veja se o clique dá retorno.
4. **Promover e rebaixar pela tela.** Selo, toast com o nome, menu trocado e foco de volta ao botão da linha, também só
   com teclado.
5. **Transferir para um administrador.** Um dono só no fim; o antigo dono vê o selo "Membro" e o botão de sair.
6. **390 px em es, claro e escuro.** O selo "Administrador de la organización" usa `whitespace-nowrap`. Veja se o nome
   e o e-mail continuam legíveis, se há rolagem horizontal da página e o contraste do selo `outline`.
7. **Sino, trilha do admin e "Atividade da conta"** nos três idiomas; `/admin` barrado para o administrador da
   organização; tela sem menus sob personificação.
8. **Convite enviado por administrador** que depois exclui a conta: o convite segue válido e a tela de aceite mostra o
   texto sem remetente.
9. **Suíte completa.** `pnpm turbo run lint typecheck test test:emulator` com a porta 8080 livre. A `app` inteira não
   rodou depois do último ajuste do `/develop`.

## Lacunas de teste

- `clearInviterEmail` com mais de 500 convites: **aberta**. Dá para provar com banco falso, sem emulador.
- `PUT` de papel com corpo grande demais: **fora de escopo**. `parseRequestJson.test.ts` cobre o 413 do helper que a rota
  usa.
- Papel desconhecido gravado no ator ou no alvo de `removeAsManager` e `changeRole`: **nova, aberta**. Hoje só o mapper
  tem esse teste.
- Tela real depois do 403: **nova, aberta**. Os testes provam a ordem das invalidações, mas não que a tabela de convites
  sai da tela antes da terceira.

## Decisões

Tomadas nesta etapa: manter `refreshTeam` como está e não reler o papel ao convidar. Nenhuma decisão de produto em
aberto.

## Gates

| Comando | Resultado |
|---|---|
| `typecheck` de `api`, `app`, `@repo/sdk`, `@repo/internationalization` | sem erro |
| `pnpm check` | 1967 arquivos, sem erro |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |

## Plano de commits

1. `docs(api): stop naming only the owner in invitation comments`: `organization-invitation.ts`,
   `organization-invitation.repository.ts`, `organization/invitations/route.ts`, `proxy.ts`
2. `docs(app): describe who loses the invitations table on transfer`: `useOrganizationActions.tsx`
3. `docs: correct notification data and invitation access`: `ARCHITECTURE.md`, `PRE-PRODUCTION.md`, `ROPA.md`,
   `SECURITY.md`
4. `docs(features): organization-admin-role review`: `review/review.md`, `STATE.md`

## Commits realizados

- `f512a7a6` docs(api): stop naming only the owner in invitation comments
- `179978af` docs(app): describe who loses the invitations table on transfer
- `45b57d9e` docs: correct notification data and invitation access
- `docs(features): organization-admin-role review`, com este arquivo e o `STATE.md`

Os quatro vão para `origin/feat/organization-admin-role` no fim desta etapa.

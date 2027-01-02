# Handoff: convite de usuário pelo admin

## Blueprint para arquivos

| Item | Arquivos |
|------|----------|
| Contrato | `packages/sdk/src/types/user/invitation.ts`, `types/user/index.ts`, `types/audit/audit.ts`, `actions/user/user/action.ts` (5 métodos) |
| Mecanismo comum de convite | `apps/api/(shared)/lib/invitation.ts` (token, hash, prazo, espera), `lib/invitation-delivery.ts` (e-mail). `organization-invitation.ts`, o repositório e as 3 rotas de convite de organização passam a usar os dois |
| Dados | `validation/user-invitation.schema.ts`, `mappers/user-invitation.mapper.ts`, `repositories/user-invitation.repository.ts`, `firestore.indexes.json` (TTL), `lib/account-erasure.ts`, `lib/audit-level.ts` |
| Rotas | `users/invitations/route.ts`, `[id]`, `preview`, `accept`, `lib/accept-user-invitation.ts`, guarda em `users/route.ts` (POST), `proxy.ts` (3 caminhos estritos) |
| E-mail | `packages/email/templates/action-link.tsx` (ação `userInvitation`, rodapé de convidado) |
| Medição | `packages/analytics/provider.tsx` |
| Admin | `useListUserInvitations`, `useUserInvitationActions`, `useUserCrud`, `userFormSchema`, `UserFormFields` (modo `invite`), `create/CreateUserClient.tsx` + `page.tsx` (`layout.tsx` removido), `(home)/page.tsx`, `UsersListClient.tsx`, `userListRows.ts` |
| Página pública | `(unauthenticated)/invite/account/` (page, componente, hook, schema), `shared/lib/queryKeys.ts` |
| Textos | `apps/app/pages/userInvitation.ts` (novo), `admin/users.ts`, `admin/auditTrail.ts`, `common/account.ts`, `packages/email`, `packages/shared/utils.ts` |
| Documentos | `ROPA.md`, `SECURITY.md`, `PRE-PRODUCTION.md`, `ARCHITECTURE.md`, `delivery/02-infra-hardening.md` |

## Contrato e códigos de erro

`AdminCreateUserRequest` e `UserWithAuthDTO` não mudaram. `AuditAction` ganhou `USER_INVITATION_SEND` e
`USER_INVITATION_ACCEPT`. `POST /users` agora responde 409 quando há e-mail configurado.

Códigos novos, nos três idiomas em `apiErrors`: `USER_INVITATION_REQUIRED`, `USER_INVITATION_RECENTLY_SENT`,
`USER_INVITATION_NOT_FOUND`, `USER_INVITATION_INVALID`, `USER_INVITATION_FAILED`.

## Desvios e decisões novas

| Decisão | Visível ou de produto |
|---------|-----------------------|
| O envio ficou em `invitation-delivery.ts`. Junto do resto, os repositórios passavam a importar `env` e `@repo/email`, e 4 suítes da API quebravam ao carregar | não |
| O método do repositório é `reinstate`, porque `restore` já existe no `BaseRepository` | não |
| Enquanto o login automático roda depois do aceite, a página mostra o carregamento com "Conta criada"; o cartão com link só aparece se o login falhar | sim |
| O cartão de link sem valor e o de sucesso usam o mesmo botão "Entrar" | sim |
| A tela de cadastro decide o formulário pela presença dos dados (`isLoading` é falso enquanto o SDK não tem o token) e mostra o `FormSkeleton` até lá | não |
| "Reenviar" é ignorado enquanto outro envio está em andamento | sim |
| O token na API tem de 1 a 43 caracteres | não |

## Atalhos deliberados

- Reenviar não mostra estado de carregando na linha; o retorno é o toast. Rever se alguém reclamar de clique sem resposta.
- A lista de convites não é paginada na API (o TTL mantém a coleção pequena).

## Tela nova (`hallmark`)

Escopo de componente, `docs/DESIGN.md` travado. Escolhas: `AuthCard` existente, `HookFormInputPassword`, `Button` e
`AuthActionLink`, um ícone por estado, nenhuma animação nova.

`sloplint` estático:

- aceite (`--scope component`): 1 `FAIL` (26a) e 2 `REFLEX` (26b), dispensados. O lint lê um arquivo só, e foco,
  active e disabled vêm do `Button` e dos campos do design system.
- cadastro e lista (`--scope app`): 1 `FAIL` (19, "—" na linha 152 da lista), dispensado: é o marcador de célula vazia que
  a tabela já usa na coluna de e-mail, e o plano o pede para o convite vencido.

## Skills de design

Rodaram `hallmark` e `ponytail`. Ficaram de fora, por causa do prazo desta execução: `anti-ui-slop`,
`emil-design-eng`, `break-ui`, `web-design-guidelines`, `thinkui-anti-slop`, `frontend-design`, `ui-ux-pro-max`,
`design-taste-frontend-v1`, `mobile-native` e `ask-sonner`. O gate de 6 perguntas do `DESIGN.md` não foi respondido.
`/review` e `/test` precisam tratar essas telas como não passadas por ele.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run typecheck lint --continue` | 16 de 17; o que falhou foi `api#typecheck`, num teste novo, corrigido depois (`pnpm --filter ./apps/api typecheck` sem erro) |
| `pnpm --filter ./apps/api test` | 243 arquivos, 3430 testes |
| `pnpm --filter ./apps/app test` | 265 arquivos, 2261 testes |
| `pnpm --filter ./packages/email test` | 317 testes |
| `pnpm --filter ./packages/analytics test` | 58 testes |
| `pnpm --filter ./packages/internationalization test` | 84 testes (paridade) |
| `pnpm turbo run test --continue` | demais pacotes verdes. `web`: 3 falhas em `headerSession.test.tsx` sob carga; o arquivo sozinho passa 11 de 11 |

Depois dos commits, o orquestrador rodou `pnpm --filter ./apps/api test:emulator` com o JDK 21 (28 arquivos, 549 testes,
todos passando) e repetiu `pnpm turbo run typecheck lint` (17 de 17). Nessa passada, `web#test` falhou em 1 teste de
`headerSession.test.tsx` na rodada completa e passou 11 de 11 sozinho; o diff não altera `apps/web`.

Não rodaram `build` e `e2e`. Nenhum app foi iniciado.

## Pendências de infraestrutura

- Publicar a política de TTL de `userInvitation` (`firebase deploy --only firestore:indexes`) e conferir `TTL(ACTIVE)`.
- `RESEND_FROM`, `RESEND_TOKEN` e `NEXT_PUBLIC_APP_URL` na `api`. Sem os três, o cadastro continua com senha.
- `ARCJET_KEY` na `api`, para o limite das rotas públicas valer.

## Lacunas de teste

- `userInvitation.emulator.test.ts` não foi escrito: dois aceites paralelos, cancelar contra aceitar, reemissão que
  mata o hash anterior e devolução que não sobrescreve convite mais novo. Os testes atuais usam repositório falso e não
  provam nenhuma transação.
- `usersListInvitations.test.tsx` não foi escrito: selo, menu, confirmação, ausência de `Switch` e de "Reenviar" sem
  e-mail, falha parcial.
- A troca de formulário depois de `USER_INVITATION_REQUIRED` não tem teste.

## A verificar no `/test`

| Hipótese | Como |
|----------|------|
| O build da landing passa com `useSearchParams` sob `Suspense` | `pnpm --filter web build` |
| Com consentimento, URL com `?token=` não carrega `gtag` nem o script da Vercel | aba de rede |
| "Sair e aceitar" volta ao convite; o `signOut` também navega para o login | abrir o link logado |
| Depois do aceite a pessoa cai no painel do tipo dela, sem piscar outro cartão e sem tela de código | aceitar como comum e como admin |
| `preview` e `accept` não são capturados por `[id]` | `curl` |
| Cancelar pelo teclado devolve o foco à linha vizinha | menu de ações |
| Trocar a configuração de e-mail com o formulário aberto troca o formulário | reiniciar a `api` e enviar |
| Gerenciador de senhas grava o e-mail convidado com a senha | navegador |
| Nome de 120 caracteres, e-mail longo e 15 convites não quebram o layout em 390 px; claro, escuro, 3 idiomas | `/test` |

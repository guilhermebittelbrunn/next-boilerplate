# Revisão: convite de usuário pelo admin

Escopo: `git diff origin/main...HEAD` em `21b13e84` (76 arquivos), por leitura e gates estáticos. Nenhum app foi iniciado
e nenhuma suíte rodou, fora a paridade de i18n.

Nenhum achado bloqueante. O corte implementado corresponde aos sete itens da spec.

## Branch

`feat/admin-user-invitation`, definida pelo board e reutilizada. O nome passa no regex do padrão.

## Achados

`Aceite` = `apps/app/app/[locale]/(unauthenticated)/invite/account/components/UserInvitationAcceptance.tsx`.
As linhas são as de depois das correções.

### 🟡 Atenção

| Onde | Problema | Ação |
|------|----------|------|
| `Aceite:173`, `:300` | `VALIDATION_FAILED` no aceite virava "Este convite não vale mais". Uma senha com mais de 1024 caracteres produz esse código com o convite ainda válido (`password.schema.ts`) | Corrigido: no aceite, só `USER_INVITATION_INVALID` troca o cartão |
| `Aceite:150-155`, `:179` | Se a API recusa o cookie de sessão depois do login automático, o `AuthProvider` desconecta a pessoa e a mutation termina em sucesso (`packages/auth/provider.tsx`, `establishSession` e `onAuthSuccess`). A tela ficava em "Conta criada" com o indicador girando, sem saída | Corrigido: sem usuário depois do login, aparece o cartão com "Entrar" |
| `apps/app/shared/components/ui/LanguageSwitcher.tsx:33`, `:65` | O seletor da app descartava a query. Trocar o idioma na página do convite apagava o token e mostrava convite inválido. O e-mail sai no idioma do admin, então a troca é provável. `/invite`, `/reset-password` e `/verify-email` já tinham o mesmo defeito | Corrigido no componente: a query fica quando tem `token` ou `oobCode` |
| `Aceite:109` | O campo escondido com o e-mail não tinha nome acessível | Corrigido com `aria-hidden`; o e-mail aparece como texto logo acima |
| `apps/api/(shared)/lib/accept-user-invitation.ts:80` | Falha sem código conhecido do Firebase no aceite respondia 500 sem deixar log | Corrigido: evento `user-invitation-accept-failed`, com o código do provedor e sem o endereço |
| `docs/SECURITY.md`, "Autorização" | O texto dizia 63 rotas com guard num parágrafo e 65 em outro, sobre um total de 88. Medido: 104 arquivos, 76 com guard e 28 sem. Faltava `/cron/jobs` na tabela | Corrigido |
| `develop/handoff.md`, "Skills de design" | O gate de 6 perguntas do `DESIGN.md` ficou sem resposta | Respondido abaixo no que a leitura alcança |
| `apps/api/__tests__/` | O teste de emulador das transações de `userInvitation` não existe | Lacuna 1 |

### 🟢 Menores

| Onde | Problema | Ação |
|------|----------|------|
| `users/(components)/UserFormFields.tsx:78` | O nome acima de 120 caracteres mostrava a mensagem padrão do Zod, em inglês | Corrigido com `maxLength`; vale também para a edição |
| `translations/apps/app/pages/userInvitation.ts` | `loading` terminava em três pontos, e o contrato pede "…" | Corrigido nos três idiomas |
| `translations/apps/app/pages/common/account.ts` | As duas frases de atividade não falavam com a pessoa, como as vizinhas | Corrigido nos três idiomas |
| `apps/api/proxy.ts:80` | O comentário da lista estrita não explicava os três caminhos novos | Corrigido |
| `translations/apps/app/pages/admin/users.ts` | Cancelar um convite vencido diz que o link "deixa de funcionar na hora", embora ele já não funcione | Mantido: texto específico pede chave nova |
| `create/CreateUserClient.tsx` | Quando a configuração muda durante o envio, a troca de formulário apaga o que foi digitado | Mantido: caso raro, e a mensagem de erro explica |

`sloplint` estático: aceite com 1 `FAIL` (26a) e 2 `REFLEX` (26b); lista com 1 `FAIL` (19); cadastro e campos sem achado.
São os mesmos do handoff, e as dispensas procedem: foco, active e disabled vêm do design system, e o "—" marca célula vazia.

## Segurança

Revisão focada no diff, com a `security-audit` em modo de orientação. Nenhuma vulnerabilidade confirmada.

| Fronteira | O que o código faz |
|-----------|--------------------|
| Token | 32 bytes aleatórios, gravado só como SHA-256. Não aparece em DTO, log nem trilha, e vai no corpo das chamadas à API |
| Uso único | `consumeByTokenHash` lê e apaga na mesma transação, e a conta só é criada depois. Falta a prova no emulador |
| Resposta igual | Vencido, usado, cancelado, substituído e inexistente recebem 400 `USER_INVITATION_INVALID`, sem outro campo. Token vazio ou com mais de 43 caracteres recebe `VALIDATION_FAILED`, que depende só do formato |
| Limite de taxa | Os três caminhos estão na lista estrita (36, contados). Sem `ARCJET_KEY` sobram os 256 bits do token e a espera de 60 s |
| E-mail com conta | 409 no convite e no aceite. Tipo, nome e senha da conta existente não mudam |
| Tipo admin | Só `requireAdminApi` escolhe o tipo. O corpo do aceite não o recebe, e o mapper lê como comum qualquer valor diferente de `admin` |
| Criação com senha | `POST /users` responde 409 antes de ler o corpo quando há e-mail configurado |
| Falha parcial | Perfil que falha desfaz a conta e devolve o convite. Se desfazer também falha, o convite não volta, e a pessoa recebe perfil comum ao entrar |
| Trilha e exclusão | O envio não grava o endereço. O aceite grava com id de perfil, que a exclusão alcança. Excluir a conta apaga o convite do mesmo e-mail |
| Rules | A negação geral cobre `userInvitation` |

Riscos aceitos:

- Um cancelamento que chega durante um aceite recebe 404. Se o Firebase recusar a conta em seguida, o convite volta à
  lista e precisa ser cancelado outra vez.
- Quem se cadastra antes com o e-mail de outra pessoa impede o convite a esse endereço. O cadastro com senha já tinha o
  mesmo limite.
- A URL da página, com o token, chega ao log de acesso da hospedagem, como em `/invite` e `/reset-password`.

## Raio de impacto

- Convite de organização: a extração preserva a fórmula do id, o hash, o prazo, a espera, o caminho `/invite` e a ação do
  e-mail. `isInvitationRecentlySent` tem a mesma condição que estava dentro de `issue`.
- `@repo/sdk`: só acréscimos. Os dois mapas tipados por `AuditAction` (nível e frase de atividade) foram completados.
- `@repo/analytics`, em `app` e `web`: as tags somem em qualquer URL com `token` ou `oobCode`, inclusive dentro de
  `redirect`. Na landing, isso inclui os links com token.
- `account-erasure.ts`: a limpeza nova roda no passo `organization`, que já existia, e soma na contagem dele.
- `POST /users`: o único consumidor é `useUserCrud`.
- `LanguageSwitcher`: usado em todo o painel. Sem `token` nem `oobCode` na URL, o destino é o mesmo de antes.

## Convivência com `launch-locales`

- O link do e-mail e o idioma gravado no perfil passam por `resolveLocale`, que só devolve idioma publicado.
- Um link enviado num idioma despublicado depois é redirecionado pelo `apps/app/proxy.ts` com a query preservada.
- `/invite/account` continua pública e fora do redirecionamento de quem está logado.
- O seletor some quando há um idioma só. Com mais de um, apagava o token (corrigido acima).

## Gate do `DESIGN.md`

1. Específico: o aceite é uma tela de senha comum; o que há do produto é a marca do layout e o e-mail convidado.
2. Evidência: nenhuma referência externa foi consultada, por falta de chave.
3. Estados: carregando, vazio, erro e excesso existem no código. Ninguém os viu renderizados.
4. Conteúdo: não há nome de exemplo nem número inventado.
5. Hierarquia: "Criar senha e entrar" no aceite e "Enviar convite" no cadastro são os únicos botões primários.
6. Limites: tema, 390 px e troca de idioma dependem do `/test`.

## Verificar no `/test`

| # | Hipótese | Repro sugerido |
|---|----------|----------------|
| 1 | Dois aceites ao mesmo tempo criam uma conta só | no emulador, dois `POST /users/invitations/accept` paralelos com o mesmo token: um 201 e um 400 |
| 2 | Reenviar mata o link anterior, e cancelar vale na hora | reenviar depois de 60 s e abrir o primeiro link; cancelar e abrir o segundo |
| 3 | Trocar o idioma na página do convite mantém o convite | abrir `/pt-br/invite/account?token=…`, trocar para inglês, conferir a query e o formulário. Repetir em `/reset-password` |
| 4 | Sessão recusada depois do aceite mostra o cartão com "Entrar" | fazer `POST /api/auth/session` da app responder 500 e aceitar |
| 5 | Senha com mais de 1024 caracteres mostra erro e mantém o formulário | colar 1025 caracteres nos dois campos |
| 6 | Depois do aceite, comum e admin caem no painel certo, sem piscar outro cartão e sem tela de código | aceitar um convite de cada tipo |
| 7 | "Sair e aceitar" volta ao convite, embora o `signOut` navegue para o login | abrir o link logado |
| 8 | Com consentimento, URL com `?token=` não carrega `gtag` nem o script da Vercel | aba de rede, na app e na landing |
| 9 | O build da landing passa com `useSearchParams` sob `Suspense` | `pnpm --filter web build` |
| 10 | `preview` e `accept` não caem em `[id]` | `curl -X POST` nos dois caminhos |
| 11 | Cancelar pelo teclado devolve o foco à linha vizinha | menu de ações da lista |
| 12 | Mudar a configuração de e-mail com o formulário aberto troca o formulário | reiniciar a `api` sem as variáveis e enviar |
| 13 | O gerenciador de senhas grava o e-mail convidado com a senha, agora com `aria-hidden` no campo | navegador com gerenciador ativo |
| 14 | Nome de 120 caracteres, e-mail longo e 15 convites cabem em 390 px | claro, escuro e três idiomas |

## Lacunas de teste

| # | Lacuna | Situação |
|---|--------|----------|
| 1 | `userInvitation.emulator.test.ts`: aceites paralelos, cancelar contra aceitar, reemissão, devolução que não sobrescreve convite mais novo | Aberta e prioritária. A execução registrada no handoff (28 arquivos, 549 testes) não inclui esta coleção |
| 2 | `usersListInvitations.test.tsx`: selo, menu, confirmação, ausência de `Switch` e de "Reenviar" sem e-mail, falha parcial | Aberta |
| 3 | Troca de formulário depois de `USER_INVITATION_REQUIRED` | Aberta |
| 4 | Aceite com `VALIDATION_FAILED`, com login recusado e com sessão recusada | Nova |
| 5 | `LanguageSwitcher` mantém a query com `token` e `oobCode` e descarta as outras | Nova |
| 6 | Log `user-invitation-accept-failed` sem o endereço | Nova |

O mock de `userInvitationAcceptance.test.tsx` ganhou o export padrão de `@repo/auth/provider`, que o componente passou a
usar. A suíte não rodou depois das correções.

## Decisões

| Decisão | Regra | De produto |
|---------|-------|------------|
| O seletor de idioma mantém a query só com `token` ou `oobCode`. Manter sempre levaria um `redirect` com o idioma antigo ao login | `policy` (corrigir na raiz) e `least_impact` | sim |
| Sessão recusada depois do aceite mostra o cartão com "Entrar" que já existia | `least_impact` | sim |
| Frases de atividade: "Você convidou um usuário" e "Você aceitou o convite e criou a conta" | `repo_pattern` | sim |
| O texto de cancelar serve também ao convite vencido | `least_impact` | sim |
| Contagem de rotas do `SECURITY.md` remedida | `policy` (documento medido ao passar) | não |

Nenhuma decisão em aberto.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1970 arquivos, sem erro |
| `typecheck` em `api`, `app`, `web`, `sdk`, `analytics`, `email`, `internationalization` | saída 0 nos sete |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |

## Pendências de infraestrutura

- Publicar o TTL de `userInvitation` (`firebase deploy --only firestore:indexes`) e conferir `TTL(ACTIVE)`.
- `RESEND_FROM`, `RESEND_TOKEN` e `NEXT_PUBLIC_APP_URL` na `api`. Sem os três, vale o cadastro com senha.
- `ARCJET_KEY` na `api`, para o limite das rotas públicas valer.

## Commits realizados

Enviados para `origin/feat/admin-user-invitation`, junto com `21b13e84`, o merge de `origin/main`.

- `6d921590` fix(api): log unexpected failures when accepting a user invitation
- `7be406ae` docs(api): explain the user invitation rate limit
- `e2b3e60c` fix(app): keep single-use links when switching language
- `a62045e2` fix(app): show the right state when an invitation acceptance fails
- `69b51ab4` fix(app): cap the user name length in the admin form
- `0cb9f0bc` fix(internationalization): align user invitation copy
- `a137f23b` docs: correct the guarded route count
- docs(features): admin-user-invitation (este arquivo e o `STATE.md`)

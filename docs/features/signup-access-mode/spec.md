---
id: signup-access-mode
title: Decidir quem pode criar conta
status: done
value: alto
effort: M
audience: produto
area: [apps/api, apps/app, apps/web, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/api/env.ts, "apps/api/(shared)/lib/user-merge.ts", "apps/api/app/(routes)/auth/sign-up/route.ts"]
feature: signup-access-mode
updated: 2027-01-02
---

# Decidir quem pode criar conta

> **Resumo**
> - **O quê:** o fork escolhe se o cadastro é aberto, só com convite ou fechado, e a API faz valer a escolha.
> - **Por quê:** beta fechado, ferramenta interna e pré-lançamento precisam controlar quem entra; hoje qualquer pessoa
>   com o link cria conta.
> - **Status:** `done` · valor alto · esforço M · produto
> - **Próximo passo:** nenhum; ver "Entrega"

## Problema

Todo fork nasce com o cadastro aberto, e não há como fechar. No pré-lançamento isso aparece mais: a landing troca "Criar
conta" pela lista de espera, mas a página de cadastro continua funcionando para quem souber o endereço. Quem quer testar
com dez clientes, ou usar o produto só dentro da empresa, precisa mexer no código de autenticação, que é onde um erro
custa mais caro.

## O que já existe no repo

- `docs/FORKING.md:733-749`: "A página `/sign-up` continua no ar, só sai dos chamados."
- `apps/web/shared/lib/prelaunch.ts:6`: a chave do pré-lançamento muda só a landing. Na API, a mesma variável abre
  `POST /waitlist` (`apps/api/(shared)/lib/waitlist.ts`).
- `apps/api/app/(routes)/auth/sign-up/route.ts:55-110`: cria a conta sem consultar modo de acesso. Se o perfil falha, a
  rota já apaga a conta do Firebase (`:98-105`).
- `apps/api/(shared)/lib/user-merge.ts:59`: o primeiro login social, ou qualquer conta nova do Firebase, ganha perfil
  automaticamente. O login por senha, o login social e `GET /auth/me` passam por aqui, então a trava precisa cobrir esse
  caminho.
- `apps/api/(shared)/lib/user-merge.ts:50-57`: a conta com perfil arquivado já é recusada antes de ganhar perfil novo.
- `apps/api/(shared)/lib/auth-action-links.ts:88-105`: o login por link de e-mail só atende conta que já existe. Não é
  caminho de cadastro.
- `apps/api/app/(routes)/users/route.ts`: o admin cria a conta e o perfil por rota própria, que não usa a criação
  automática.
- `apps/api/(shared)/repositories/organization-invitation.repository.ts`: convite de organização com token guardado como
  hash e validade de 7 dias, reaproveitável como prova de convite.
- `apps/app/app/[locale]/(unauthenticated)/invite/components/InvitationAcceptance.tsx:130`: a tela do convite já leva ao
  cadastro e volta.
- `apps/api/instrumentation.ts`: a subida da API já avisa sobre configuração malformada e, no caso de `CORS_ORIGIN` em
  produção, se recusa a subir.
- **Lacuna:** nenhuma configuração decide quem pode virar usuário.

O desafio anti-bot no cadastro, removido do backlog em 2026-11-29, é outro tema. Esta spec trata de uma regra de acesso
do produto, sem CAPTCHA nem detecção de robô.

## Evidência de mercado

- Clerk: três modos de acesso, *Open* (padrão), *Invite-only* e *Waitlist*.
- Supabase: a opção "Allow new users to sign up"; desligada, só usuário existente entra.
- Prevalência medida em dois provedores de autenticação, não em starters.
- Fontes, lidas em 2026-12-24: <https://clerk.com/docs/guides/secure/restricting-access> ·
  <https://supabase.com/docs/guides/auth/general-configuration>

## Proposta: corte de MVP

- [x] Um modo por fork: aberto (padrão, como hoje), só com convite ou fechado.
- [x] No modo com convite, cria conta quem tem um convite de organização válido para aquele e-mail.
- [x] A regra vale para e-mail e senha e para os provedores sociais.
- [x] Recusa no login social não deixa conta órfã no Firebase nem perfil no banco.
- [x] A página de cadastro explica que o acesso é por convite ou está fechado e, se a lista de espera estiver ligada,
      oferece entrar nela.
- [x] Quem já tem conta entra normalmente em qualquer modo. O admin continua criando usuário pelo painel.

### Fora do corte

- Liberar por domínio de e-mail (ex.: só `@empresa.com`): próxima iteração.
- Aprovar pedido de acesso um a um no painel.
- Trocar o modo pelo admin sem novo deploy, que cabe melhor nas chaves de recurso (`runtime-feature-flags`, em outra
  branch).
- Convite de aplicação enviado pelo admin (`admin-user-invitation`, em outra branch). Quando existir, passa a valer aqui.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | leitura pública do modo de cadastro |
| `apps/api` | regra única usada pelo cadastro e pela criação automática de perfil |
| `apps/app` | página de cadastro com os estados "por convite" e "fechado"; recusa do login social explicada também na tela de login |
| `apps/web` | cadastro da landing e botões de plano com o mesmo tratamento |
| `packages/*` | textos e códigos de erro nos três idiomas |
| Infra/env | uma variável opcional na API; vazia mantém o cadastro aberto |

## Riscos e trade-offs

- A chave pública do Firebase permite criar conta direto no provedor, fora da API. A conta existiria lá, mas sem perfil e
  sem acesso ao produto. O fechamento completo depende de configuração no console do Firebase, a documentar.
- Apagar a conta recusada no login social é irreversível. A limpeza só pode atingir a conta que acabou de nascer, nunca
  a de quem já tem perfil, ativo ou arquivado.
- Valor inválido na variável: tratar como aberto expõe o beta; tratar como fechado derruba o cadastro. A API deve avisar
  na subida, e o plano escolhe entre os dois precedentes de `instrumentation.ts`: avisar e seguir, ou não subir em
  produção.
- Todo dono de organização pode convidar, e cada conta nova recebe a própria organização. No modo com convite, quem já
  entrou consegue trazer outras pessoas. O roteiro do fork precisa dizer isso; restringir quem convida fica fora do
  corte.
- A comparação é pelo e-mail digitado, sem exigir o token do convite. Com a Resend desligada não há confirmação de
  e-mail, mas o convite de organização também não sai sem ela.
- A resposta do cadastro no modo com convite revela se um e-mail foi convidado. O limite de taxa por IP em `/auth/sign-up`
  reduz a varredura e depende de `ARCJET_KEY`.
- Com membros de organização desligados no fork, o modo com convite fica sem quem convide até `admin-user-invitation`.

## Sinais de pronto

- No modo fechado, nem o formulário nem o login social criam usuário, e nada sobra no Firebase.
- No modo com convite, o e-mail convidado entra e outro e-mail recebe a explicação.
- Em qualquer modo, quem já tem conta entra por senha, por link e por provedor social.
- Sem a variável, o cadastro funciona como hoje.

## Perguntas em aberto

Nenhuma. Ligar a lista de espera não fecha o cadastro por conta própria, conforme a recomendação da proposta aceita: as
duas opções ficam independentes, e o roteiro do fork recomenda usá-las juntas.

## Entrega

Conferida no código em 2027-01-02, na branch `feat/signup-access-mode`. PR: pendente de merge.

| Item do corte | Onde está |
|---|---|
| Um modo por fork | `apps/api/(shared)/lib/signup-access-mode.ts:3-17`, `apps/api/env.ts:41` |
| Convite válido para o e-mail | `apps/api/(shared)/lib/signup-access.ts:14-38` (vale o convite de organização e o convite do admin) |
| E-mail e senha e provedores sociais | `apps/api/app/(routes)/auth/sign-up/route.ts:83`, `apps/api/(shared)/lib/user-merge.ts:101-103` |
| Recusa social sem conta órfã nem perfil | `apps/api/(shared)/lib/refused-signup.ts:32-63` |
| Página de cadastro explica e oferece a lista | `apps/app/app/[locale]/(unauthenticated)/sign-up/page.tsx:28-50`, `apps/web/app/[locale]/sign-up/page.tsx:33-53` |
| Quem já tem conta entra; o admin cria usuário | `apps/api/(shared)/lib/user-merge.ts:84-103`, `apps/api/app/(routes)/users/route.ts:151` |

Teste: 13 critérios aprovados, 0 reprovados e 3 sem verificação (dois dependem da Resend e um da Stripe). O registro
está em [`test/report.md`](test/report.md).

Um valor desconhecido em `SIGNUP_ACCESS_MODE` fecha o cadastro. Quando a recusa demora, a app deixa no navegador o
cookie `access-token` da conta apagada, que não dá acesso a nada. A configuração de produção está no item 32 de
[`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md).

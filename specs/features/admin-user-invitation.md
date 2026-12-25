---
id: admin-user-invitation
title: Admin convida o usuário em vez de criar a senha dele
status: in-progress
value: médio
effort: M
audience: confianca
area: [apps/api, apps/app, packages/sdk, packages/email, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/api/app/(routes)/users/route.ts", apps/api/proxy.ts]
feature: admin-user-invitation
updated: 2026-12-25
---

# Admin convida o usuário em vez de criar a senha dele

> **Resumo**
> - **O quê:** o cadastro pelo admin manda um convite por e-mail, e a pessoa define a própria senha.
> - **Por quê:** hoje o admin conhece a senha de quem cadastrou e precisa enviá-la por WhatsApp ou e-mail comum.
> - **Status:** `in-progress` · valor médio · esforço M · confianca
> - **Próximo passo:** `/develop`

## Problema

Para colocar alguém no sistema, o admin inventa uma senha, digita duas vezes e manda por fora do produto. Nada obriga a
pessoa a trocá-la. O admin continua sabendo a senha, ela fica no histórico de uma conversa, e ninguém confirma que o
e-mail digitado é de quem deveria ser. Quando a conta criada é de outro admin, o risco alcança o painel inteiro.

## O que já existe no repo

- `apps/api/app/(routes)/users/route.ts:46` e `:69`: a criação pelo admin recebe a senha e abre a conta com ela.
- `apps/api/(shared)/validation/user-admin.schema.ts:10`: a senha é obrigatória no pedido. O nome já é aceito, como
  opcional (`:12`).
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(components)/UserFormFields.tsx:49-69`: os dois
  campos de senha aparecem só no cadastro. O campo de nome aparece só na edição (`:70-80`).
- `apps/api/(shared)/lib/organization-invitation.ts:14-49`: o convite de organização gera um token aleatório, guarda só
  o hash, vale 7 dias e espera 60 segundos entre reenvios.
- `apps/api/app/(routes)/organization/invitations/route.ts:155-178`: a falha no envio tem resposta própria, e o convite
  continua gravado para o reenvio.
- `apps/api/(shared)/lib/auth-action-links.ts:28`: a verificação de que o fork consegue mandar links por e-mail. A mesma
  biblioteca monta os links com a página própria do produto.
- **Lacuna:** não há convite para entrar no produto. O convite de hoje só coloca alguém numa organização, e as rotas
  dele respondem 404 quando o fork não liga membros (`apps/api/(shared)/lib/organization-members.ts:5`).

## Evidência de mercado

- A OWASP ASVS 5.0.0 pede, no item 6.4.1 (nível 1), que a senha inicial gerada pelo sistema expire e não vire a senha
  definitiva. O item 6.4.6 (nível 3) pede que o admin possa iniciar a redefinição, sem escolher a senha do usuário. O
  texto trata de senha gerada e de redefinição; aplicá-lo à senha digitada no cadastro é leitura desta spec.
- O Clerk tem convite de usuário por e-mail, com link único, validade de um mês e endereço confirmado no aceite.
- O plugin de admin do Better-Auth cria o usuário com senha definida pelo admin, como este repositório. Nota:
  [`saas-starter-feature-benchmark.md`](../reference/research/saas-starter-feature-benchmark.md).
- O tema foi avaliado em 2026-10-16 e em 2026-10-27, e ficou de fora por falta de prevalência medida (registro no
  [`AUDIT.md`](../reference/AUDIT.md)). O argumento novo é o de segurança, e o mecanismo de convite que faltava já
  existe no core.
- Prevalência entre starters: não medida.
- Fontes, consultadas em 2026-12-23:
  <https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x15-V6-Authentication.md> ·
  <https://clerk.com/docs/guides/users/inviting>

## Proposta: corte de MVP

- [ ] O cadastro pelo admin pede nome, e-mail e tipo, e envia o convite. Os campos de senha saem quando há e-mail
      configurado.
- [ ] A pessoa abre o link, define a senha dentro da política do produto e entra.
- [ ] O link vale 7 dias, o mesmo prazo do convite de organização, e serve uma vez só.
- [ ] A lista de usuários mostra quem ainda não aceitou, com reenviar e cancelar no menu.
- [ ] Reenviar invalida o link anterior.
- [ ] O convite e o aceite ficam na trilha de auditoria.
- [ ] Sem e-mail configurado, o cadastro com senha continua como hoje.

### Fora do corte

- Convidar várias pessoas de uma vez.
- Fechar o cadastro público e deixar só o convite: é outra decisão de produto.
- Aceitar o convite com Google ou outro login social: pede reconciliar contas e fica para depois.
- Redefinir a senha de quem já usa o produto: a pessoa tem "Esqueci minha senha".

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | cadastro sem senha, situação do convite no usuário, reenviar, cancelar e aceitar |
| `apps/api` | criação sem senha, token do convite, rotas de reenvio, cancelamento e aceite, limite de taxa na rota pública |
| `apps/app` | formulário do admin, marca e ações na lista, página de aceite |
| `apps/web` | N/A |
| `packages/*` | `email`: texto do convite; i18n nos 3 idiomas |
| Infra/env | nenhuma variável nova; depende do e-mail e do endereço da app já configurados na API |

## Riscos e trade-offs

- Dois modelos de convite no mesmo produto envelhecem mal. Este deve reaproveitar a geração, o hash e a validade do
  convite de organização, e funcionar também no fork que deixa os membros desligados.
- O link de redefinição do Firebase tem validade própria e curta. Um convite que dura dias precisa de token do produto.
- A conta existe antes do aceite ou só depois? Criar antes ocupa o e-mail e entra nas contagens do admin; criar depois
  deixa a lista de usuários com itens que não são contas. O plano precisa escolher e corrigir as contagens.
- A app não sabe hoje se a API tem e-mail configurado: a informação só chega como erro no envio. O formulário precisa
  dela antes, para decidir se mostra os campos de senha.
- A página de aceite é pública. Token inválido, vencido e usado recebem a mesma resposta. O convite de organização
  separa o vencido do inválido, então o plano não pode copiar as respostas dele.
- Quem já se cadastrou sozinho com aquele e-mail não pode ganhar uma segunda conta nem mudar de tipo pelo convite.
- O convite de organização deixa o e-mail do convidado fora da trilha, porque quem ainda não tem perfil não é alcançado
  pela exclusão de dados. Este convite tem o mesmo problema se a conta só nascer no aceite.

## Sinais de pronto

- O admin cadastra alguém sem digitar senha, e a pessoa entra com a que ela escolheu.
- O mesmo link, aberto pela segunda vez, é recusado.
- Um convite cancelado deixa de funcionar na hora.
- Com o e-mail desligado, o formulário mostra os campos de senha e funciona.
- Com os membros de organização desligados, o convite do admin funciona do mesmo jeito.

## Perguntas em aberto

Nenhuma. O prazo do convite segue a recomendação da proposta aceita: 7 dias, como o de organização.

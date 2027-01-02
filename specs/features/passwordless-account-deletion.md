---
id: passwordless-account-deletion
title: Excluir a conta sem precisar criar uma senha
status: in-progress
value: alto
effort: P
audience: confianca
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/types/account/account.ts]
feature: passwordless-account-deletion
updated: 2027-01-02
---

# Excluir a conta sem precisar criar uma senha

> **Resumo**
> - **O quê:** quem entra só com Google, GitHub ou Microsoft exclui a própria conta confirmando o login com o provedor.
> - **Por quê:** hoje essa pessoa precisa criar uma senha só para poder ir embora, ou pedir a exclusão pelo canal de
>   privacidade.
> - **Status:** `in-progress` · valor alto · esforço P · confianca
> - **Próximo passo:** `/develop`, a partir do [plano](../../docs/features/passwordless-account-deletion/analyze/plan.md)

## Problema

A exclusão de conta pede a senha atual. Quem se cadastrou por um provedor social não tem senha, então no lugar do botão
aparece um aviso: defina uma senha na aba Segurança ou peça a exclusão pelo canal de privacidade. Definir a senha encerra
todas as sessões, e a pessoa precisa entrar de novo antes de excluir. O outro caminho vira trabalho manual para quem
opera o fork, e o core não tem ferramenta para atender esse pedido: só a rota do próprio titular chama a exclusão.

## O que já existe no repo

- `apps/api/app/(routes)/account/deletion/route.ts:60-65`: sem provedor de senha, responde
  `ACCOUNT_DELETION_REAUTH_UNSUPPORTED`.
- `apps/api/(shared)/lib/account-erasure.ts`: a exclusão em etapas (cobrança, arquivos, registros, organização, sessões
  e conta no Firebase) já funciona e não depende de como a pessoa se autenticou.
- `apps/api/(shared)/lib/recent-social-sign-in.ts:24-39`: confere um login social dos últimos 5 minutos pelo
  `sign_in_provider`, que o Firebase assina. A idade da sessão sozinha não serve de prova, porque o login pelo cookie
  compartilhado reescreve o `auth_time`.
- `apps/api/app/(routes)/account/password/set/route.ts:60-70`: usa essa prova para definir a primeira senha e recusa com
  400, para o SDK não encerrar a sessão. É o padrão a repetir.
- `packages/auth/client.ts:262-270`: abre o pop-up do provedor e devolve a prova.
- `apps/app/shared/lib/signInMethods.ts:34-45` e `apps/app/shared/hooks/useSignInProviders.ts:31`: o provedor vinculado à
  conta e os provedores ligados no fork.
- `AccountPrivacyPanel.tsx:126-137`: o aviso que substitui o botão.
- **Lacuna:** a rota de exclusão não aceita a prova social, e a tela não a oferece.

O tema estava em "Lacunas avaliadas e não especificadas", no
[registro de auditoria](../reference/AUDIT.md), porque reautenticar conta federada pedia outro fluxo. Esse fluxo foi
entregue depois, para definir senha.

## Evidência de mercado

- **Better Auth:** para excluir a conta aceita senha válida, sessão recente ou confirmação por e-mail, esta indicada para
  usuários de OAuth sem senha.
- **Apple, diretriz 5.1.1(v):** aceita confirmar a intenção da pessoa e reprova o app que dificulta a exclusão sem
  necessidade. Fora de setores muito regulados, não se deve exigir telefonema nem e-mail. Vale para o fork que publicar
  na App Store.
- **LGPD, art. 18:** o titular pede a eliminação dos dados ao controlador.
- Prevalência entre starters: não medida nesta rodada.
- Fontes, lidas em 2026-12-24: <https://better-auth.com/docs/concepts/users-accounts> ·
  <https://developer.apple.com/support/offering-account-deletion-in-your-app/> ·
  <https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/L13709compilado.htm>

## Proposta: corte de MVP

- [ ] Conta sem senha vê o mesmo botão "Excluir minha conta" que as demais.
- [ ] O diálogo pede para confirmar com um provedor vinculado à conta e ligado no fork, em vez da senha.
- [ ] A API só exclui com login recente feito por um provedor vinculado àquela conta. Prova velha ou de outra conta é
      recusada, sem encerrar a sessão.
- [ ] Conta sem senha e com verificação em duas etapas também consegue excluir, sem ser desconectada no meio e sem que o
      segundo fator seja contornado.
- [ ] Conta com senha continua confirmando pela senha, mesmo que tenha um provedor social vinculado.
- [ ] As recusas que já existem seguem valendo: personificação e dono de organização com outros membros.
- [ ] Sem provedor vinculado que o fork ainda ofereça, o aviso atual continua no lugar do botão.

### Fora do corte

- Escolher entre senha e provedor quando a conta tem os dois. Quem tem senha já consegue excluir.
- Confirmar por link no e-mail. Serve ao fork que não usa provedor social e pode vir depois.
- Trocar o e-mail da conta com a prova social. A troca tem a mesma limitação
  (`ACCOUNT_EMAIL_CHANGE_REAUTH_UNSUPPORTED`), mas é outro fluxo.
- Prazo de arrependimento antes de apagar: descartado em 2026-11-29 por exigir decisão jurídica de cada fork.
- Apagar o cliente na Stripe, que o [`ROPA.md`](../../docs/ROPA.md) deixa como decisão do fork.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | a exclusão passa a aceitar a prova social no lugar da senha |
| `apps/api` | validação do corpo e conferência da prova na rota existente |
| `apps/app` | aba de privacidade: diálogo com o botão do provedor |
| `apps/web` | N/A |
| `packages/*` | textos do diálogo nos três idiomas; o aviso de "não suportado" fica só para a conta sem provedor disponível |
| Infra/env | nenhuma |

## Riscos e trade-offs

- A exclusão é irreversível. A prova precisa ser do mesmo `uid` e recente, como a função atual já exige.
- **Verificação em duas etapas.** Reautenticar no navegador abre uma sessão nova, e a API segura a sessão nova até o
  código do segundo fator (`apps/api/(shared)/lib/second-factor-account.ts:37-43` e `session-tracker.ts:112-139`). Pela
  leitura do código, repetir o padrão de definir senha sem tratar isso faria a exclusão responder 401, e o SDK
  desconectaria a pessoa. O `/analyze` precisa escolher o tratamento e o `/test` precisa medir. É o item que pode levar
  o esforço de P para M.
- **Conta sem e-mail no Firebase.** A rota recusa essa conta antes de olhar a prova (`deletion/route.ts:52-58`), com um
  código que fala de senha. A rota de definir senha já recorre ao e-mail do provedor (`password/set/route.ts:41-51`).
- Provedor desligado no fork depois do cadastro: a pessoa não consegue reautenticar por ele. O aviso com os dois caminhos
  de hoje continua aparecendo.
- Pop-up bloqueado no celular: o erro precisa dizer o que fazer. O dicionário de `@repo/auth` já tem texto para
  `auth/popup-blocked`.

## Sinais de pronto

- Uma conta criada com Google é excluída sem que a pessoa defina senha. O mesmo vale para uma conta só GitHub ou só
  Microsoft, com o provedor dela.
- Um login de mais de 5 minutos não serve como prova: a conta continua inteira e a pessoa continua conectada.
- Fechar o pop-up do provedor não apaga nada nem mostra erro.
- Uma conta só social com verificação em duas etapas chega ao fim da exclusão.
- A conta com senha segue o fluxo de antes.

## Perguntas em aberto

Nenhuma. A escolha entre senha e provedor foi decidida pela recomendação da proposta: com senha, pede a senha.

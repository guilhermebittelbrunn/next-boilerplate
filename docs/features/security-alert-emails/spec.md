---
id: security-alert-emails
title: Avisos de segurança da conta por e-mail
status: done
value: médio
effort: P
audience: confianca
area: [apps/api, packages/email, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/api/(shared)/lib/session-tracker.ts]
feature: security-alert-emails
updated: 2026-12-23
---

# Avisos de segurança da conta por e-mail

> **Resumo**
> - **O quê:** a pessoa recebe um e-mail quando algo sensível muda na conta ou quando há acesso de dispositivo novo.
> - **Por quê:** quem tem a conta invadida precisa saber por um canal que o invasor talvez não controle.
> - **Status:** `done` · valor médio · esforço P · confianca
> - **Próximo passo:** nenhum; entregue, aguardando merge

## Problema

Hoje a senha pode ser trocada, o segundo fator desligado ou um método de acesso acrescentado sem que o titular receba
aviso. O histórico da conta mostra o que houve, mas só para quem entra e procura. Quem perdeu o acesso não consegue ver.

## O que já existe no repo

- `apps/api/app/(routes)/account/password/route.ts:74`: a troca de senha grava auditoria e não envia e-mail. O mesmo
  vale para definir a primeira senha (`account/password/set/route.ts:87`).
- `apps/api/app/(routes)/auth/password/reset/route.ts:48-60`: a redefinição por link encerra as sessões, mas não grava
  auditoria nem avisa. É o único evento do corte que ainda não passa pela trilha.
- `packages/sdk/src/types/audit/audit.ts:9-19`: ações de senha, métodos de acesso e segundo fator já nomeadas.
- `apps/api/app/(routes)/auth/second-factor/verify/route.ts:88`: uso de código de recuperação, já auditado.
- `apps/api/(shared)/lib/session-tracker.ts:112`: ponto em que uma sessão nova é registrada com o dispositivo. O
  dispositivo pode chegar depois, em `touchKnownSession` (`:64`).
- `apps/api/(shared)/lib/user-agent.ts:52`: reduz o user-agent a navegador, sistema e tipo de aparelho, sem versão. A
  atualização do navegador, portanto, não muda a combinação.
- `apps/api/(shared)/repositories/session.repository.ts:82`: lista as sessões da conta, inclusive as encerradas. É o
  histórico que permite saber se a combinação já foi vista.
- `apps/api/app/(routes)/account/email/route.ts:147`: aviso ao endereço atual na troca de e-mail, já entregue.
- `packages/email/index.ts:89`: envio que devolve o resultado em vez de lançar erro quando o provedor falha.
- `apps/api/(shared)/lib/lifecycle-emails.ts:75`: resolve o idioma da pessoa pela preferência ou pelo cadastro.
- `AccountSessionsPanel.tsx`, na tela de conta da `apps/app`: lista e encerra sessões.
- **Lacuna:** aviso para os demais eventos e para dispositivo novo.

**Tema reaberto.** O [registro de auditoria](../../../specs/reference/AUDIT.md) lista os avisos por e-mail como descartados, por serem
requisito de nível 3 da ASVS. Continuam não sendo obrigação para um MVP. O argumento novo é o custo: auditoria, sessões com
dispositivo e modelos de e-mail já existem.

## Evidência de mercado

- Aviso ao titular sobre mudança de credencial é o requisito 6.3.7 da ASVS 5.0.0, nível 3. Nota:
  [`reference/research/compliance-trust-baseline.md`](../../../specs/reference/research/compliance-trust-baseline.md).
- Dois provedores de autenticação entregam isso. O Clerk avisa sobre dispositivo novo, ligado por padrão em aplicações
  novas. O Supabase tem sete modelos, com senha, e-mail, telefone, identidade e segundo fator; a página não informa o
  padrão.
- Os dados dos provedores foram coletados em 2026-12-23, na descoberta que originou esta spec, sem nota gravada em
  `reference/research/`. As páginas não foram relidas ao gravar a spec, porque a sessão não tinha acesso à web.
- Não foi medida a prevalência entre starters.
- Fontes: <https://clerk.com/changelog/2025-03-20-sign-in-emails> ·
  <https://supabase.com/blog/introducing-seven-new-email-templates-for-auth>

## Proposta — corte de MVP

- [ ] E-mail ao trocar, definir ou redefinir a senha.
- [ ] E-mail ao vincular ou desvincular um método de acesso.
- [ ] E-mail ao ligar ou desligar o segundo fator e ao usar um código de recuperação.
- [ ] E-mail no acesso de uma combinação de navegador e sistema ainda não vista naquela conta.
- [ ] O texto diz o que mudou, quando e o que fazer se não foi a pessoa, no idioma dela.
- [ ] O primeiro acesso após o cadastro não gera aviso.
- [ ] Sem e-mail configurado, tudo funciona como hoje.

### Fora do corte

- IP e localização aproximada: mudam a natureza do dado coletado e já foram recusados no core.
- Encerrar a sessão direto pelo e-mail: exige token próprio. O link leva à tela de sessões.
- Bloqueio de acesso suspeito e preferência para desligar os avisos.
- Aviso ao gerar novos códigos de recuperação: o evento já é auditado, mas não estava na proposta aceita.
- Aviso de mudança feita por admin: o painel não altera senha nem e-mail de uma conta existente
  (`apps/api/(shared)/validation/user-admin.schema.ts:17-23`). Se um fork criar essa ação, o aviso entra junto, sem dizer
  qual admin agiu.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | envio nos eventos do corte e detecção de dispositivo novo |
| `apps/app` | nenhum; usa a tela de conta existente |
| `apps/web` | N/A |
| `packages/*` | um modelo de e-mail com variações, com textos nos três idiomas |
| Infra/env | nenhuma variável; mais envios na cota do Resend |

## Riscos e trade-offs

- Aviso demais é ignorado. Janela anônima e atualização do navegador não podem virar dispositivo novo toda vez.
- A combinação de navegador e sistema é grosseira: um invasor com o mesmo navegador e sistema do titular não gera aviso.
  O e-mail complementa a lista de sessões e não garante a detecção.
- As requisições feitas pelos servidores do front não trazem o dispositivo. O aviso espera a primeira que traga.
- Conta que já existia antes da entrega pode não ter sessão com dispositivo registrada. O primeiro acesso dela conta como
  o primeiro após o cadastro, para a atualização não disparar avisos em massa.
- O vínculo de um método de acesso acontece no navegador, direto no Firebase, e a API só sabe dele quando o front
  informa (`account/sign-in-methods/linked/route.ts:14-18`). Quem vincular por fora da interface não gera aviso.
- O envio não pode atrasar o login nem impedir a troca de senha.
- O e-mail não leva token nem link que altere a conta sem login.

## Sinais de pronto

- Trocar a senha gera um e-mail, no idioma da pessoa, com o horário e o caminho para agir.
- Redefinir a senha pelo link gera o mesmo aviso.
- Entrar por outro navegador gera um aviso; entrar de novo pelo mesmo não gera.
- Com o provedor fora do ar, a operação conclui normalmente.

## Perguntas em aberto

Nenhuma. As duas da proposta foram fechadas pela recomendação dela:

- O aviso de dispositivo novo vem ligado sempre que o e-mail estiver configurado.
- O aviso de mudança feita por admin vale para senha e e-mail, sem dizer qual admin. Como o painel não faz essas mudanças
  hoje, não há o que entregar neste corte.

## Conferência da entrega

Conferida em 2026-12-23, no código da branch `feat/security-alert-emails`. PR: pendente de merge.

Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/` e `routes/` é `apps/api/app/(routes)/`.

| Item do corte | Evidência |
|---------------|-----------|
| Trocar, definir ou redefinir a senha | `routes/account/password/route.ts:70`, `routes/account/password/set/route.ts:85`, `routes/auth/password/reset/route.ts:49` |
| Vincular ou desvincular um método de acesso | `routes/account/sign-in-methods/linked/route.ts:59`, `(shared)/lib/sign-in-method-link-alert.ts:75`, `routes/account/sign-in-methods/[id]/route.ts:96` |
| Ligar ou desligar o segundo fator e usar código de recuperação | `routes/account/second-factor/enable/route.ts:96`, `routes/account/second-factor/disable/route.ts:56`, `routes/auth/second-factor/verify/route.ts:85` |
| Acesso de navegador e sistema ainda não vistos | `(shared)/lib/session-tracker.ts:115`, `(shared)/lib/new-device-alert.ts:51-109` |
| Texto diz o que mudou, quando e o que fazer, no idioma da pessoa | `packages/email/templates/security-alert.tsx:79-124`, `(shared)/lib/security-alerts.ts:67` |
| Primeiro acesso sem aviso | `(shared)/lib/new-device-alert.ts:34-49` |
| Sem e-mail configurado, tudo como antes | `(shared)/lib/security-alerts.ts:89-92`, `(shared)/lib/new-device-alert.ts:111-114` |

**`/test`:** 18 critérios aprovados, nenhum reprovado e 1 não verificado (chegada em caixa de entrada real). Gmail e
Outlook não foram medidos. Detalhe em [`test/report.md`](test/report.md).

**Deriva:**

- O aviso de dispositivo não vai para conta sem perfil nem com endereço nunca confirmado.
- O título do e-mail é a saudação, e o que mudou vem no texto de 14 px; o plano pedia o contrário.

**Pendências de infra**, todas já cobertas por [`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md): Resend com domínio
verificado, `NEXT_PUBLIC_APP_URL` na `api` e índice composto de `auditEvent` publicado.

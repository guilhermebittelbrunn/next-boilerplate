---
id: admin-second-factor-reset
title: Admin destrava quem perdeu o segundo fator, com registro na auditoria e aviso por e-mail
status: proposed
value: médio
effort: P
audience: confianca
area: [packages/sdk, apps/api, apps/app, packages/email, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/types/audit/audit.ts, packages/sdk/src/actions/user/user/action.ts, apps/api/(shared)/lib/audit-recorder.ts]
feature: "-"
updated: 2027-01-01
---

# Admin destrava quem perdeu o segundo fator, com registro na auditoria e aviso por e-mail

> **Resumo**
> - **O quê:** o admin remove o segundo fator de uma pessoa pela ficha dela, informando o motivo. A ação fica na
>   auditoria, encerra as sessões e avisa a pessoa por e-mail.
> - **Por quê:** hoje o único jeito é apagar um documento direto no banco. Isso exige acesso de escrita à produção e não
>   deixa registro na auditoria do produto nem aviso.
> - **Status:** `proposed` · valor médio · esforço P · confianca
> - **Próximo passo:** aguardando triagem; depois, `/analyze admin-second-factor-reset`

## Problema

Alguém troca de celular, perde os códigos de recuperação e não consegue entrar. Escreve para o suporte. Quem atende
precisa pedir a uma pessoa com acesso ao console do Firebase que encontre o documento certo e o apague. Um erro de
digitação atinge outra conta. Se o pedido vier de um impostor, a pessoa dona da conta não fica sabendo.

## O que já existe no repo

Âncoras conferidas em 2027-01-01.

- `docs/PRE-PRODUCTION.md:1192`: o procedimento atual. "Não há reset pelo admin nesta versão"; o operador confirma a
  identidade por fora e apaga o documento em `userSecondFactor`. O mesmo caminho serve para quem ficou trancado depois
  de uma troca da chave do fator (`:1185-1190`).
- `apps/api/(shared)/repositories/user-second-factor.repository.ts:410`: a remoção por usuário. Ela roda quando o admin
  arquiva alguém (`apps/api/app/(routes)/users/[id]/route.ts:251`) e na exclusão de conta
  (`apps/api/(shared)/lib/account-erasure.ts:346`). A consulta de fator ligado está em `:154`.
- `packages/sdk/src/types/audit/audit.ts:16-19`: a auditoria conhece ligar, desligar, gerar códigos novos e usar código
  de recuperação. Não há evento para remoção feita por outra pessoa.
- `packages/sdk/src/types/audit/audit.ts:75`: o evento guarda só os nomes dos campos alterados, nunca os valores. Não há
  onde gravar um motivo.
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/[id]/(components)/UserAccountSection.tsx:68`:
  a ficha da pessoa mostra estado da conta, métodos de login e último acesso. Nada na área admin fala do segundo fator.
- `apps/api/(shared)/lib/security-alerts.ts:89` e `packages/email/templates/security-alert.tsx:12-24`: os avisos de
  segurança por e-mail já foram entregues, com variações para o fator ligado e desligado. O envio acontece depois da
  resposta (`security-alerts.ts:94`), então quem chamou não fica sabendo se saiu.
- `apps/api/(shared)/lib/session-revocation.ts:8`: encerra todas as sessões de uma conta e informa quando não conseguiu.
- `apps/api/app/(routes)/users/[id]/route.ts:53`: reconhece quando o alvo é a conta do próprio admin.
- **Lacuna:** a operação existe por dentro, sem porta de entrada controlada.

**Por que retomar.** O plano que entregou o segundo fator deixou o reset pelo admin fora da fatia porque ele "abre uma
superfície de engenharia social que pede desenho próprio (auditoria, confirmação por e-mail)"
(`docs/features/account-security-mfa/analyze/plan.md:781-782`). Esta spec é esse desenho. O risco de engenharia social
já existe no caminho pelo console, onde não há auditoria nem aviso.

`security-alert-emails` também previu o caso: se um dia o admin mudar a segurança da conta de alguém, o aviso entra
junto, sem dizer qual admin agiu (`docs/features/security-alert-emails/spec.md`, "Fora do corte").

## Evidência de mercado

- **Prevalência:** não medida entre starters.
- **OWASP, Multifactor Authentication Cheat Sheet:** lista, entre as formas de recuperar o acesso, o contato com o
  suporte e um processo rigoroso para verificar a identidade. Diz que não há um método definitivamente melhor e
  recomenda avisar a pessoa por outro canal quando um fator muda.
- **Fonte:** <https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html>, consultada em
  2026-12-24, na descoberta que originou esta spec. A página não foi relida ao gravar a spec, porque a sessão não tinha
  acesso à web.
- **Nota:** [`admin-mfa-and-signup-abuse`](../reference/research/admin-mfa-and-signup-abuse.md) usa a mesma fonte, mas
  trata de exigir o fator do admin. Ela não cobre a recuperação de acesso.

## Proposta — corte de MVP

- [ ] Na ficha da pessoa, o admin vê se o segundo fator está ligado.
- [ ] Com o fator ligado, o admin pode removê-lo depois de escrever o motivo e confirmar. A tela lembra que a identidade
      deve ser verificada antes, por fora do produto, e pede para não incluir dado pessoal no motivo.
- [ ] A remoção apaga o segredo e os códigos de recuperação e encerra as sessões da pessoa. Se as sessões não puderem ser
      encerradas, o admin é informado.
- [ ] A auditoria registra quem fez, em quem e o motivo, e a tela de auditoria mostra os três.
- [ ] A pessoa recebe um e-mail dizendo que o suporte removeu o segundo fator e o que fazer se não pediu. O e-mail não
      diz qual admin agiu nem traz o motivo.
- [ ] Se o e-mail não sair, a remoção continua valendo e o admin vê que a pessoa não foi avisada.
- [ ] O admin pode remover o fator de outro admin, mas não o próprio, por esse caminho.
- [ ] Textos da tela, da auditoria e do e-mail nos três idiomas.

O titular vê o evento em "Atividade da conta" como ação de um operador, no formato que a tela já usa. O motivo não
aparece ali nem na exportação de dados, pela mesma regra que hoje esconde o nome do operador
(`apps/api/(shared)/lib/account-activity.ts:25`, `apps/api/(shared)/lib/account-export.ts:110`).

### Fora do corte

- Redefinir senha ou encerrar sessões como ação avulsa do admin, já avaliado e não especificado
  (`specs/reference/AUDIT.md:212`).
- Tornar o segundo fator obrigatório para admin, removido do backlog (`specs/reference/AUDIT.md:177`).
- Ligar o segundo fator pela área admin. Hoje o painel só aparece na conta da área comum.
- Verificação de identidade dentro do produto.
- Aprovação por dois admins ou espera antes de valer.
- Filtrar a lista de usuários por quem tem o fator ligado.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | situação do fator na ficha da pessoa, ação de remover, evento de auditoria novo e campo opcional para o motivo |
| `apps/api` | rota só para admin, com validação do motivo e recusa para a própria conta |
| `apps/app` | indicação e ação na ficha; rótulo do evento e motivo na auditoria; rótulo na atividade da conta |
| `apps/web` | nenhum |
| `packages/*` | variação nova do aviso de segurança em `packages/email`; textos em `packages/internationalization` |
| Infra/env | nenhuma variável. `docs/PRE-PRODUCTION.md` passa a apontar para a tela, e a trilha de auditoria em `docs/ROPA.md` passa a citar o motivo |

## Riscos e trade-offs

- Um admin enganado, ou uma conta de admin invadida, consegue tirar a proteção de alguém. O e-mail e a auditoria não
  impedem isso, só tornam visível.
- Depois da remoção, a conta fica protegida só pelo primeiro fator até a pessoa ligar o segundo de novo.
- Sem e-mail configurado, a pessoa não é avisada por fora do produto. Por isso o admin precisa ver essa informação.
- O motivo é o primeiro texto livre da trilha, e eventos sensíveis não vencem. Mesmo com o lembrete na tela, ele pode
  receber dado pessoal. Hoje a exclusão da conta apaga os rótulos do titular na trilha; o motivo precisa sair junto.
- Num fork sem `AUTH_SECOND_FACTOR_KEY`, o recurso não existe: a ficha não mostra o fator e a rota recusa, como as outras
  rotas do segundo fator.

## Sinais de pronto

- Uma pessoa com o fator ligado, depois da remoção, entra só com a senha e consegue ligar o fator outra vez.
- A sessão que ela tinha aberta deixa de funcionar.
- O evento aparece em `/admin/audit` com autor, alvo e motivo.
- A pessoa recebe o e-mail no idioma dela. Com o envio desligado, a remoção conclui e o admin vê o aviso.
- Sem motivo preenchido, a remoção não acontece.
- Um usuário comum recebe 403 ao chamar a rota, e o admin recebe recusa para a própria conta.
- A ficha de quem não tem o fator ligado não mostra a ação, e chamar a rota para essa pessoa é recusado sem gerar evento nem
  e-mail.
- Depois que a conta é excluída, o motivo não está mais na trilha.

## Perguntas em aberto

Nenhuma. As duas da proposta foram fechadas pela recomendação dela:

- Falha no envio do e-mail não desfaz a remoção. A pessoa ficaria trancada por um problema do provedor.
- O admin pode remover o fator de outro admin. Sem isso, um admin trancado volta a depender do console.

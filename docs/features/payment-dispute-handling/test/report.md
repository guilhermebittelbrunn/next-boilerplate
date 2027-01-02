# QA: reagir quando o cliente contesta a cobrança no cartão

Branch `feat/payment-dispute-handling`, com `origin/main` já mesclada. Resultado: **bloqueado por um defeito de layout** no
painel admin em telas estreitas. O restante passou. Critérios: 20 ✅, 1 ❌, 2 🔒
([`criterios-aceite.md`](criterios-aceite.md)).

## Defeito

**O sino cobre o seletor de ambiente na barra do admin no celular.**

- Repro: entrar como admin, abrir `/pt-br/admin` em 360 px.
- Medido: o seletor vai até x=232 e o sino começa em x=180 (52 px de sobreposição). Em 375 px são 37 px, em 390 px 22 px,
  em 414 px zero (1 px em `es`). Em 320 px são 92 px. Vale para pt-br, en e es.
- Antes da branch (sino escondido no DOM), a sobreposição era de 8 px em 360 px e zero a partir de 375 px.
- Causa: `apps/app/shared/components/ui/PanelNavbarControls.tsx:207-217`. O `Button` do gatilho não encolhe
  (`max-w-[55vw]` sem `min-w-0 shrink`). O sino que a branch acrescenta em
  `apps/app/app/[locale]/(authenticated)/(admin)/admin/layout.tsx:56-59` tira o espaço que sobrava.
- Correção sugerida: `min-w-0 shrink` nesse `Button`. Testei aplicando o estilo no DOM, sem mudar código: folga de 8 px em
  320, 360 e 390 px. Em 320 px o rótulo some e fica só o ícone.
- O painel comum, com o admin personificando, já tinha o mesmo problema antes da branch (82 px em 360 px). A mesma correção
  resolve os dois.

## Verificar no `/test`

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | Derrota de pacote | confirmado | `disputed`, depois `refunded`; um `refund_cs_seed_pack_100` mesmo com reentrega; saldo de 85 para -15 |
| 2 | Vitória | confirmado | `paid`, saldo 85, extrato e `paidAt` iguais |
| 3 | Fora de ordem | confirmado | `created` antigo depois de `lost`: compra `refunded`, nenhum aviso novo |
| 4 | Estorno durante a disputa | confirmado | um débito só, saldo -15 |
| 5 | Disputa sem compra local | confirmado | 200, aviso aos dois admins |
| 6 | Sino no admin | confirmado, menos em 360 px | contagem, lista, "Carregar mais", marcar uma e todas funcionam. **Derrubado** o layout estreito (defeito acima). O painel admin não tem seletor de personificação, só o de ambiente |
| 7 | Corte de três linhas | confirmado | valor e prazo a no máximo 60 px de 63 px visíveis; título com ícone quebra em duas linhas (39 px) sem estourar |
| 8 | Personificação | confirmado | botões de marcar desabilitados; ao sair, só os avisos do admin |
| 9 | Desistência e recompra | desistência confirmada; recompra 🔒 | 409 `PAYMENTS_WITHDRAWAL_UNAVAILABLE`. A recompra para em 503 porque a rota consulta a Stripe antes |

Do "a verificar" do handoff: o selo nas três telas, o corte, o título em popover estreito, a desistência e o cache ao sair
da personificação estão confirmados. A recompra fica 🔒. O `/impeccable audit` foi feito.

## Testes

| Comando | Resultado |
|---------|-----------|
| `pnpm test:changed` (JDK 21, portas padrão livres no momento) | tudo passou: `api` 147 arquivos e 2491 testes; `app` 15 e 236; `internationalization` 7 e 39; `sdk` 1 e 2; `payments` e pacotes de `scripts/` passaram; emulador relacionado 16 e 75 |
| `pnpm --filter api typecheck` | sem erro |
| `pnpm --filter app typecheck` | sem erro |
| `pnpm check` | 2216 arquivos, sem erro |

Resumo do comando sobre o que ficou para o CI: "consumidores do que mudou em pacotes (@repo/analytics, @repo/auth,
@repo/design-system, @repo/email, @repo/sdk, @repo/shared, api, app, e2e, web)". A suíte completa, o `build`, o `pnpm e2e`
e o `pnpm visual` não foram rodados.

### Testes criados e lacunas herdadas

| Lacuna | Situação | Teste |
|--------|----------|-------|
| Desistência com compra `disputed` | fechada | linha nova na tabela de `withdrawalState.test.ts` |
| Pacote em disputa ganha não gera lançamento | fechada | `purchaseRepository.test.ts` |
| Estorno sobre `disputed` com créditos, depois `lost` | fechada | `purchaseRepository.test.ts` |
| Disputa sobre compra já `refunded` com créditos | fechada | `purchaseRepository.test.ts` |
| `warning_needs_response` sobre compra `paid` | fechada | `purchaseRepository.test.ts` |
| `listActiveAdminIds` exclui comum e apagado | fechada | `userActiveAdmins.emulator.test.ts` (novo) |

O único teste caro novo é o do emulador: ele prova a consulta real com dois `where` e `select()`, que um repositório falso
devolveria como o mock mandasse. Rotas, guard e componentes já tinham cobertura da própria branch.

## Validação no navegador

`agent-browser`, sessões `qa-dispute` (admin) e `qa-dispute-user`, em 1280 px e 360 px, claro e escuro, pt-br, en e es.

- Sino do admin: rótulos "Notificações", "Cobrança contestada", "Banco pediu informações sobre uma cobrança";
  `Valor: R$ 299,00. Prazo para responder na Stripe: 9 de jan. de 2027, 21:00.` (`due_by` de 2027-01-10T00:00Z no fuso
  local).
- Foco por teclado no título: anel de 3 px em `--ring`. Escape devolve o foco ao sino.
- Contraste em 360 px: ícone de erro 5,95 (claro) e 5,73 (escuro); ícone de atenção 5,88 e 8,70; corpo 5,62 e 6,68.
- Erro com a API parada: "Um erro inesperado aconteceu" e "Tentar de novo". Vazio: "Nenhuma notificação".
- Histórico de compras: selos certos nos três idiomas, sem overflow na página em 360 px. A tabela rola na horizontal, como já
  fazia.
- Sem animação nova no diff.

Os prints ficaram em `test/e2e/`, que o `.gitignore` descarta. Oito foram enviados ao board: sino do admin (claro e escuro),
ficha do usuário (claro e escuro), histórico de compras (claro e escuro), barra do admin em 360 px e sino em 360 px.

## Impeccable (`audit`, só leitura)

Alvo: `NotificationItem.tsx` e o layout do admin. O relatório não foi salvo em disco, porque o comando de gravação cria
arquivo no projeto.

| Dimensão | Nota | Base |
|----------|------|------|
| Acessibilidade | 3 | foco visível, rótulos e contraste medidos; alvo de marcar como lida com 32 px |
| Performance | 4 | nenhuma dependência nem animação nova |
| Tema | 4 | só tokens; claro e escuro medidos |
| Responsivo | 2 | sobreposição na barra em até 390 px |
| Integridade | 4 | repete os moldes do repo |
| Total | 17/20 | |

- P1, confirmado por medição: a sobreposição na barra.
- O `impeccable detect` nos dois arquivos rodou só por regex e não listou achado. O `sloplint` acusou `FAIL` 26a (sem
  `focus-visible`), derrubado pela medição do anel.
- `critique` não se aplica: não há tela nova.

### Sugestões de design

- P2: o corpo do aviso corta a frase final em 360 px ("Ainda não é uma contestação, mas pode virar uma") e não há como ler
  o resto. O título ainda distingue consulta de disputa.
- P3: o botão de marcar como lida tem 32 px e os botões da barra 36 px, abaixo dos 44 px recomendados e acima dos 24 px do
  WCAG AA.

## Ambiente

- Subi uma pilha própria: emuladores Auth 9599, Firestore 8580 e Storage 9699 (configuração temporária fora do repositório),
  `api` em 3112 e `app` em 3110. Nenhuma porta de outro processo foi reutilizada.
- O `test:changed` usou o emulador nas portas padrão, que estavam livres; ele mesmo subiu e derrubou.
- Derrubei tudo o que subi. 3110, 3112, 9599, 8580, 9699, 4900, 4950 e 9152 saíram vazias no `lsof`.
- Instrumento dos dados: eventos assinados com o segredo de teste do emulador. Gravei direto no Firestore do emulador: um
  segundo admin e um admin apagado, a compra avulsa `cs_qa_life` e três avisos com parâmetros ruins. Depois apaguei os
  avisos do admin para ver o estado vazio.
- Contas: as do seed (`admin@example.com`, `credits@example.com`, `user@example.com`). Tudo morreu com o emulador. Nenhuma
  conta em projeto real.

## O que falta testar

| Lacuna | Situação |
|--------|----------|
| Link do Dashboard, escalada de consulta e `prevented` na Stripe real | continua aberta (sandbox) |
| Disputa em fatura real de assinatura | continua aberta (sandbox) |
| Recompra respondendo 409 na rota real | continua aberta (precisa de preço na Stripe) |
| `checkout.session.completed` chegando depois da disputa, pela pilha | coberta por unidade e emulador; pela pilha precisa de Stripe |
| Testes dos consumidores dos pacotes e suíte completa | com o CI |

## Pendências de infra

- Marcar `charge.dispute.created`, `.updated` e `.closed` no endpoint de webhook.
- Publicar a `apps/app` antes da `apps/api`, ou as duas juntas.
- Rodar o roteiro de sandbox do item 12 do `docs/PRE-PRODUCTION.md`.

# Revisão: reagir quando o cliente contesta a cobrança no cartão

Segunda revisão, depois do retrabalho. Nenhum bloqueante. A correção do seletor de ambiente se sustenta pela leitura do
código; falta medi-la no app de pé. A única mudança desta rodada é uma frase em `docs/PRE-PRODUCTION.md`. O código de
produção não mudou nesta etapa.

Esta rodada leu o que entrou depois de `eda6e937` (a correção em `PanelNavbarControls.tsx`, os testes do QA e os dois
merges da `main`) e releu o núcleo de pagamentos, o webhook e as rotas de aviso.

## Branch

`feat/payment-dispute-handling`, reutilizada. O nome vem do board e passou no regex do padrão (forma sem `project`, aceita
quando a mudança cobre vários apps).

## Achados

### Desta rodada

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟢 | `docs/PRE-PRODUCTION.md:834` | Não dizia que a primeira execução de `/cron/payment-events` depois do deploy aplica as disputas dos últimos 30 dias, com retirada de acesso e créditos nas perdidas. O risco estava só no plano | documento corrigido |
| 🟢 | `apps/app/shared/components/ui/PanelNavbarControls.tsx:210` | `min-w-0` repete a regra global `* { min-w-0 }` de `packages/design-system/styles/globals.css:230-232`. Quem corrige é o `shrink` | aceito, sem efeito colateral |
| 🟢 | `apps/app/shared/components/ui/PanelNavbarControls.tsx:220-225` | Em 320 px o rótulo fica com largura zero, e quem enxerga vê só os ícones. O nome acessível continua sendo o texto do rótulo | aceito |

### Da primeira rodada, ainda válidos

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟢 | `packages/internationalization/translations/apps/app/shared/notifications.ts:15,101,187` | Sem valor ou com moeda inválida, o aviso saía "Valor: valor não informado." | corrigido em `8aeb1953` |
| 🟢 | `docs/PAYMENTS.md`, item "Contestação" | Dizia que a reentrega sempre completa o aviso que faltou | corrigido em `09f0e3de` |
| 🟢 | `docs/PRE-PRODUCTION.md:320` | Citava só o sino do painel comum como leitor dos índices de `notification` | corrigido em `09f0e3de` |
| 🟢 | `apps/api/(shared)/lib/dispute-state.ts:48-65` | Consulta e disputa no mesmo segundo, entregues fora de ordem: a consulta sobrescreve a disputa e o selo volta a "Paga" até o próximo evento. O acesso não muda | aceito |
| 🟢 | `apps/api/(shared)/repositories/purchase.repository.ts:475-485` | A marca `inquiry` pode sobrescrever `dispute` se as duas entregas correrem juntas. O `dedupeKey` impede o segundo aviso por 90 dias | aceito |

## A correção do seletor de ambiente

O `/test` reprovou porque o sino cobria o seletor em telas de até 390 px. Lido no código:

- A base do `Button` traz `shrink-0`. O `className` do gatilho entra depois dela no `twMerge`, e o `shrink` a substitui.
- O `Button` envolve os filhos num `div` sem classe de largura mínima. Ele encolhe porque a regra global aplica `min-w-0`
  a todo elemento. Por isso `*:min-w-0`, testado no `/develop`, não mudou nada, e a ressalva do handoff sobre o Safari
  perde força: a regra não depende do navegador.
- Os pais têm `min-w-0`, e o grupo do sino, idioma, tema e perfil é `shrink-0` (`Navbar.tsx:26-37`). O espaço que falta sai
  só do seletor.
- Os ícones não encolhem (`[&_svg]:shrink-0`), e o rótulo tem `truncate`.
- Conta em 320 px: sobram 68 px para o gatilho, e ícones, espaços e padding pedem 72 px. Os 4 px a mais ficam dentro do
  padding direito, sem chegar ao sino.
- A variante `compact`, da `TopNavbar`, usa o mesmo `Button`, e os pais dela também encolhem. O link da marca divide o
  aperto, mas o avatar é `shrink-0`.
- Acima de 768 px nada muda: ali aparecem os dois `Select`, que a correção não tocou.

O `sloplint` acusa 26a (sem `focus-visible`). É falso positivo: o anel vem da base do `Button`. `web-design-guidelines`
nesse arquivo não trouxe achado.

## Integração com a `main`

Os dois merges entraram sem conflito de conteúdo.

- **Migração de dados: não precisa.** A regra nova pede migração quando muda a forma de um documento já gravado.
  `purchaseDispute` é coleção nova, `disputed` é um valor novo de um campo que já existe e nenhuma compra antiga precisa
  de campo novo.
- **Documentação.** Nenhum documento da feature cita os scripts `backfill-*` apagados. O item 12 e as seções 1.4 e 1.9 do
  `PRE-PRODUCTION.md` continuam com o mesmo número. Os 17 eventos e os 16 tipos de aviso conferem com o código.
- **Valor do aviso.** A `main` trocou a conta de casas decimais do `formatPlanPrice`. O aviso de disputa usa essa função e
  passa a seguir a unidade da Stripe também nas moedas em que o `Intl` diverge dela.

## O que foi conferido no núcleo

A primeira revisão não achou bloqueante. Reli os arquivos sem partir dessa conclusão e cheguei ao mesmo resultado.

**Ordem e reentrega**

- O evento mais antigo é ignorado pelo `created`, por disputa. Reentrega idêntica aplica de novo, mas a compra cai em
  "duplicate" ou já é terminal, e `noticedAs` com o `dedupeKey` segura o aviso.
- Estorno antes da disputa: a compra é `refunded`, e só a disputa é gravada. Estorno durante: `disputed` vai para
  `refunded` uma vez. Estorno depois da derrota: estado terminal.
- Disputa antes da compra: o `paid` lê `purchaseDispute` na própria transação e entra como `disputed` ou `refunded`.
  `applyDispute` grava esse mesmo documento, então as duas transações não se cruzam.
- Várias disputas: uma perdida basta; senão, uma aberta mantém `disputed`.
- Falha entre gravar a disputa e avisar, ou entre avisar e marcar: 500, evento sem marca, e a nova tentativa avisa quem
  faltou.

**Créditos.** `creditDeltaOf` só gera débito ao sair de `paid` ou `disputed` para `refunded`, que é terminal. `disputed` e
`paid` trocam entre si sem lançamento. O id `refund_<sessionId>` é criado com `create`, então um segundo débito falharia em
vez de somar.

**Acesso.** O gate lê `user.purchaseAccess`, que só `toPurchaseAccess` escreve, e ela usa `grantsAccess`. Não há outro
consumidor que compare a compra com `paid` para dar acesso. A desistência compara, e recusa `disputed` de propósito.

**Transação.** Em `applyDispute`, as leituras terminam antes do primeiro `set`. A regravação da compra mantém `createdAt`,
`paidAt` e os demais campos.

**Segurança** (`security-audit`, modo de orientação, só leitura). Nenhum achado com vítima e efeito concretos.

- O webhook confere a assinatura antes de tudo, e evento de teste em produção é ignorado antes do processamento.
- O dono dos avisos vem do perfil resolvido no servidor; marcar o de outro dá 404. O guard aceita o admin só como ele
  mesmo e sem personificação. Personificando, qualquer escrita é recusada antes de o guard resolver o sujeito.
- O link externo só sai para `pi_`, `ch_` ou `py_` com caracteres de palavra, com origem fixa e `noopener noreferrer`.
- Log sem id, valor ou dado do comprador. `purchaseDispute` cai na negação padrão das regras.

**Testes do QA (`9ab364c7`).** Fazem o que dizem. O do emulador apaga o que criou e filtra pelos ids da própria rodada.

## Raio de impacto

| Contrato | Consumidores | Situação |
|----------|--------------|----------|
| `PurchaseStatus` com `disputed` | `purchase-state.ts`, `purchase.repository.ts`, `withdrawal-state.ts:91`, `PURCHASE_STATUS_BADGE`, `AccountPurchasesSection`, `UserBillingSection`, dicionário | cobertos |
| `NotificationType` com dois tipos | `disputes.ts`, `notificationPresentation`, dicionário | cobertos pelo `Record` e pelo typecheck |
| `describeNotification` com terceiro argumento | `NotificationItem` | atualizado |
| `STRIPE_WEBHOOK_EVENTS` com 17 itens | webhook, recuperação de eventos, `stripe-setup` | cobertos; ver o efeito retroativo nos achados |
| `requireOwnAccountApi` em `/notifications` | painel comum e admin | o guard não mudou, só o comentário |
| Gatilho de `PanelNavbarControls` | `Navbar` (os dois painéis), `TopNavbar`, playground | muda só quando falta largura |

O corte da spec está coberto no código. O link abre a página do pagamento, onde a Stripe recebe a resposta à disputa.

## Verificar no `/test`

1. **Seletor de ambiente e sino, o defeito que reprovou.** Como admin, `/pt-br/admin` em 320, 360, 375, 390 e 414 px, em
   pt-br, en e es, claro e escuro. Meça `sino.left - gatilho.right` com `getBoundingClientRect`, e também
   `chevron.right` contra `gatilho.right`, para pegar conteúdo vazando do botão. Esperado: folga de cerca de 8 px, chevron
   dentro do botão e nenhuma rolagem horizontal.
2. **O mesmo personificando.** Painel comum, usuário com nome longo, mesmas larguras. Antes da correção a sobreposição era
   de 82 px em 360 px.
3. **Seletor em 320 px.** O gatilho abre o popover por toque e por teclado, o anel de foco aparece, e o nome na árvore de
   acessibilidade é "Administração" (ou o nome do usuário), mesmo sem rótulo visível.
4. **Layout `top`.** Com `NEXT_PUBLIC_APP_LAYOUT=single`, personificando, em 320, 360 e 1280 px: a variante `compact` não
   encosta no sino nem no link da marca.
5. **Larguras maiores.** 768 e 1280 px com a barra lateral aberta: os dois `Select` iguais aos de antes.
6. **Regressão curta depois do merge.** Com `pi_seed_pack_100`, envie `needs_response`, `lost` e de novo o mesmo `lost`.
   Esperado: "Em contestação", "Estornada", um lançamento `refund`, um aviso por admin.
7. **Valor do aviso com o `formatPlanPrice` da `main`.** Avisos em `brl` e `jpy`. Esperado: `R$ 299,00` para 29900 e iene
   sem divisão por 100.

Os itens 1 a 5, 7 e 8 da primeira revisão e a desistência do item 9 foram confirmados no `/test`, e o código deles não
mudou. A recompra com 409 continua sem medição, porque a rota consulta o preço na Stripe antes.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| As seis da primeira revisão (desistência, vitória de pacote, estorno durante a disputa, disputa de compra estornada, consulta sobre compra paga, `listActiveAdminIds`) | fechadas em `9ab364c7` |
| Folga entre o seletor e o sino em tela estreita | aberta; o jsdom não calcula layout. Só um teste no navegador seguraria a regressão |
| Recompra respondendo 409 na rota real | aberta; precisa de preço na Stripe |
| Link do Dashboard, escalada de consulta, `prevented` e disputa em fatura de assinatura | abertas; precisam do sandbox |

## Decisões

| Decisão | Regra | Produto |
|---------|-------|---------|
| Não criar migração para `purchaseDispute` nem para `disputed` | `repo_pattern` | não |
| Manter o `min-w-0` redundante no gatilho | `least_impact` | não |
| Aceitar o seletor só com ícones em 320 px | `least_impact` | sim |
| Documentar o efeito retroativo da recuperação de eventos em vez de filtrar disputas antigas | `repo_pattern` | sim |
| Texto de valor ausente: "não informado" / "not available" / "no informado" (primeira rodada) | `least_impact` | sim |
| Não tratar consulta e disputa no mesmo segundo (primeira rodada) | `least_impact` | não |
| Manter `markDisputeNoticed` fora da transação (primeira rodada) | `repo_pattern` | não |

Nenhuma decisão em aberto.

## Fora do escopo

A desistência de assinatura não olha `purchaseDispute`. Em `apps/api/(shared)/lib/withdrawals.ts:181-204`,
`acceptSubscription` aceita o pedido mesmo com a primeira fatura em disputa. A assinatura é cancelada e depois a Stripe
recusa o reembolso. A compra avulsa já é recusada nesse caso. Fica como sugestão de outra tarefa.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 2215 arquivos, sem erro |
| `pnpm turbo run typecheck` em api, app, sdk, payments e internationalization | 5 de 5, nenhum do cache |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |

Não rodei a suíte, o emulador, `/code-review` nem `/security-review`; a leitura do diff e o `security-audit` ocuparam esse
papel. Nada foi renderizado.

Procurei segredo, token e e-mail real em `docs/features/payment-dispute-handling/`. Só há ids fictícios e contas
`example.com` do seed.

## Pendências

- Marcar os três `charge.dispute.*` no endpoint de webhook existente.
- Publicar a `apps/app` antes da `apps/api`, ou as duas juntas.
- Antes da primeira execução do cron depois do deploy, listar os eventos que ele vai recuperar.
- Sandbox da Stripe: link do pagamento, evento da escalada de consulta e se `prevented` vem com `charge.refunded`. Se não
  vier, a compra fica `paid` com o dinheiro devolvido.

## Plano de commits

1. `docs: warn that past disputes are applied on the first recovery run`: `docs/PRE-PRODUCTION.md`
2. `docs(features): payment-dispute-handling second review`: `docs/features/payment-dispute-handling/review/review.md`,
   `docs/features/payment-dispute-handling/STATE.md`

## Commits realizados

Primeira rodada: `8aeb1953`, `09f0e3de` e `eda6e937`.

Segunda rodada:

- `8ddf3580` docs: warn that past disputes are applied on the first recovery run
- Este relatório e o `STATE.md` entram no commit seguinte, `docs(features): payment-dispute-handling second review`.

Os dois são enviados para `origin/feat/payment-dispute-handling`, junto com o merge da `main` (`45d0bd0a`).

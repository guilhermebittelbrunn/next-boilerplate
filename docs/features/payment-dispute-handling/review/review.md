# Revisão: reagir quando o cliente contesta a cobrança no cartão

Terceira revisão, depois do 2º retrabalho. Nenhum bloqueante. A correção do seletor de ambiente em 768 px se sustenta pela
leitura do código e falta medi-la no app de pé. Corrigi uma frase em `docs/ROPA.md` e um comentário em
`PanelNavbarControls.tsx`; nenhum comportamento mudou nesta etapa.

Li o que entrou depois de `274994f1` (a correção `0e1585fb` e o merge `8238c9b6`) e reli o núcleo de pagamentos, o webhook,
o guard com as rotas de aviso e os tipos do SDK.

## Branch

`feat/payment-dispute-handling`, reutilizada. O nome vem do board e passou no regex do padrão (forma sem `project`, aceita
quando a mudança cobre vários apps). `origin/main` já está contida na branch.

## Achados

### Desta rodada

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟢 | `docs/ROPA.md:181` | A frase sobre os avisos de disputa entrou no meio do trecho sobre `actorUserId`. "Se essa pessoa excluir a conta" passou a parecer falar do comprador, num registro de tratamento de dados | frase movida para o fim do trecho |
| 🟢 | `apps/app/shared/components/ui/PanelNavbarControls.tsx:235` | O comentário dizia "Fixed widths", e o seletor de ambiente do admin agora encolhe. A condição também não explicava por que os dois seletores juntos não encolhem | comentário corrigido |
| 🟢 | `packages/design-system/components/ui/select/index.tsx:299` | Sem busca, a lista do `Select` tem a largura do gatilho. Em 768 px o gatilho cai para cerca de 153 px e sobram uns 79 px para o texto de cada opção; "Administração" pede 95. A opção trunca, com o nome inteiro só no `title` | aceito; item 2 do `/test` |

### Das rodadas anteriores, ainda válidos

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟢 | `apps/api/(shared)/lib/dispute-state.ts:46-61` | Consulta e disputa no mesmo segundo, entregues fora de ordem: a consulta sobrescreve a disputa e o selo volta a "Paga" até o próximo evento. O acesso não muda | aceito |
| 🟢 | `apps/api/(shared)/repositories/purchase.repository.ts`, `markDisputeNoticed` | A marca `inquiry` pode sobrescrever `dispute` se as duas entregas correrem juntas. O `dedupeKey` impede o segundo aviso por 90 dias | aceito |
| 🟢 | `PanelNavbarControls.tsx:184` | `min-w-0` repete a regra global do design system. Em 320 px o rótulo fica com largura zero, e o nome acessível continua sendo o texto dele | aceito |

Já corrigidos antes: texto de valor ausente (`8aeb1953`), reentrega do aviso e leitores dos índices (`09f0e3de`), efeito
retroativo da recuperação de eventos (`8ddf3580`).

## A correção em 768 px

O `/test` reprovou porque o sino cobria 15 px do seletor no painel admin, com a barra lateral aberta.

- O gatilho do `Select` vem com `w-full`, e o `triggerClassName` entra depois no `twMerge`. Com `w-[11rem] min-w-0 shrink`
  ele tem 176 px quando cabe e encolhe quando falta espaço.
- Os pais encolhem (`min-w-0` em `Navbar.tsx` e no grupo dos controles), e o grupo do sino é `shrink-0`. O espaço que falta
  sai só do seletor.
- O ícone e o chevron não encolhem. O rótulo está num `span` com `truncate` dentro de pais com `min-w-0`.
- Abaixo de 768 px vale o popover, com a correção anterior intacta depois do merge.
- Com o seletor de usuário na barra, as classes são as da `main`. Encolher só o de ambiente não resolveria: o de usuário tem
  240 px fixos. O painel comum da `main` já tem sino e seletores sem encolher, então esse estouro não vem desta branch.

Os 8 px de folga que o handoff cita vieram de um estilo aplicado no DOM antes do merge. Não são medição do código atual.

`web-design-guidelines` não trouxe achado. O `sloplint` acusa 26a nos dois arquivos, falso positivo: o anel de foco vem da
base do `Button` e do `SelectTrigger`, e no item de aviso está na constante `TITLE_LINK_CLASSES`.

## Integração com a `main`

O merge trouxe a listagem paginada de usuários do admin e entrou sem resolução manual.

- `listActiveAdminIds` continua necessária. `listPage` pagina e consulta o Firebase Auth para montar cada perfil; o aviso só
  precisa dos ids.
- A consulta por `deletedAt` e `type` tem índice declarado em `firestore.indexes.json`. Os índices novos da `main` não a
  afetam, e o aviso não depende da publicação deles.
- O layout do admin manteve o sino. A troca do segundo `Select` pelo `UserPicker` não alterou a correção para telas
  estreitas.
- `disputed` não pede migração: é valor novo de um campo que já existe. `purchaseDispute` é coleção nova.

Depois do merge o `/develop` rodou só um arquivo de teste da `app`. A suíte relacionada ainda não passou sobre o código
integrado (item 1 do `/test`).

## Núcleo de pagamentos

Reli sem partir da conclusão anterior e não achei caminho que dê ou tire acesso errado.

- **Ordem.** Evento mais antigo é ignorado pelo `created`, por disputa. Várias disputas: uma perdida basta; senão, uma
  aberta mantém `disputed`. Disputa antes da compra é lida pelo `paid` na própria transação.
- **Créditos.** `creditDeltaOf` só debita ao sair de `paid` ou `disputed` para `refunded`, que é terminal. `disputed` e
  `paid` trocam entre si sem lançamento.
- **Acesso.** Só `toPurchaseAccess` escreve `purchaseAccess`, e ela usa `grantsAccess`. A desistência compara com `paid` e
  recusa `disputed` de propósito.
- **Transação.** Em `applyDispute` as leituras terminam antes do primeiro `set`. A regravação mantém `createdAt` e `paidAt`.
- **Falha no aviso.** Responde 500, o evento fica sem marca e a nova tentativa avisa quem faltou.

## Segurança

`security-audit` em modo de orientação, só leitura do diff. Nenhum achado com vítima e efeito concretos.

- **Webhook.** A assinatura é conferida antes de qualquer processamento, e evento de teste em produção é ignorado antes dele.
- **Rotas de aviso.** O dono vem do perfil resolvido no servidor, e o aviso de outro dá 404. O contexto recusa admin que aponte
  para outro admin. Sob personificação, a escrita é recusada antes de o guard resolver o sujeito, e a leitura mostra os avisos
  da pessoa, como antes.
- **Link da Stripe.** Origem fixa, id conferido contra `^(pi|ch|py)_\w+$`, `noopener noreferrer`. O dado gravado não escolhe o
  destino.
- **Dados.** O log não leva id, valor nem comprador. `purchaseDispute` cai na negação padrão das regras.

## Raio de impacto

| Contrato | Consumidores | Situação |
|----------|--------------|----------|
| `PurchaseStatus` com `disputed` | `purchase-state.ts`, `purchase.repository.ts`, `withdrawal-state.ts:91`, `PURCHASE_STATUS_BADGE`, `AccountPurchasesSection`, `UserBillingSection`, dicionário | cobertos |
| `NotificationType` com dois tipos | `disputes.ts`, `notificationPresentation`, dicionário | cobertos pelo `Record` e pelo typecheck |
| `describeNotification` com terceiro argumento | `NotificationItem` | atualizado |
| `STRIPE_WEBHOOK_EVENTS` com 17 itens | webhook, recuperação de eventos, `stripe-setup` | cobertos |
| `requireOwnAccountApi` em `/notifications` | painel comum e admin | o guard não mudou, só o comentário |
| `PanelNavbarControls` | `Navbar` (os dois painéis), `TopNavbar` | a partir de 768 px muda só o painel admin, e só quando falta largura |

O corte de MVP da spec está coberto no código. O link abre a página do pagamento, onde a Stripe recebe a resposta à disputa.

## Verificar no `/test`

1. **Suíte sobre o código integrado.** `pnpm test:changed` com JDK 21. Esperado: tudo passa, inclusive
   `firestoreIndexes.test.ts` e `userActiveAdmins.emulator.test.ts`.
2. **O defeito que reprovou.** `/pt-br/admin` como admin, barra lateral aberta, em 768, 780, 790 e 800 px, três idiomas,
   claro e escuro. Meça `sino.left - gatilho.right` e use `elementFromPoint` sobre o chevron. Esperado: cerca de 8 px até
   790 px e o chevron devolvendo o seletor. Abra a lista em 768 px e confira se dá para distinguir as duas opções.
3. **Larguras maiores.** 1024 e 1280 px no admin: seletor com 176 px.
4. **Celular.** 320, 360 e 414 px no admin e personificando: folga de 8 px, sem rolagem horizontal.
5. **Painel comum personificando em 768 px.** Compare com a `main`: nenhuma piora. O estouro de lá é conhecido e está fora
   desta branch.
6. **Layout `top`** (`NEXT_PUBLIC_APP_LAYOUT=single`), 360 e 1280 px: o popover abre e não encosta no sino.
7. **Regressão curta do webhook.** Com `pi_seed_pack_100`, envie `needs_response`, `lost` e de novo o mesmo `lost`. Esperado:
   "Em contestação", "Estornada", um lançamento `refund` e um aviso por admin.

O WebKit continua sem medição em todas as rodadas.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| As seis da primeira revisão | fechadas em `9ab364c7` |
| Folga entre o seletor e o sino | aberta; o jsdom não calcula layout. Já reprovou duas vezes, e só um teste no navegador seguraria |
| Recompra respondendo 409 na rota real | coberta pela soma de dois testes; na pilha de pé continua aberta, porque precisa de preço na Stripe |
| Link do Dashboard, escalada de consulta, `prevented` e disputa em fatura de assinatura | abertas; precisam do sandbox |

## Decisões

| Decisão | Regra | Produto |
|---------|-------|---------|
| Manter a condição que só encolhe o seletor quando ele está sozinho | `least_impact` | não |
| Aceitar o rótulo truncado, no gatilho e na lista, entre 768 e cerca de 790 px | `least_impact` | sim |
| Deixar o estouro do painel comum para outra tarefa | `least_impact` | sim |
| Aceitar o seletor só com ícones em 320 px (2ª rodada) | `least_impact` | sim |
| Documentar o efeito retroativo da recuperação de eventos em vez de filtrar disputas antigas (2ª rodada) | `repo_pattern` | sim |
| Texto de valor ausente: "não informado" / "not available" / "no informado" (1ª rodada) | `least_impact` | sim |
| Não tratar consulta e disputa no mesmo segundo (1ª rodada) | `least_impact` | não |
| Manter `markDisputeNoticed` fora da transação (1ª rodada) | `repo_pattern` | não |

Nenhuma decisão em aberto.

## Fora do escopo

- `apps/app/shared/components/ui/PanelNavbarControls.tsx:257`: personificando, os dois seletores somam 424 px e não cabem na
  barra em 768 px com a barra lateral aberta. Já acontece na `main`.
- `apps/api/(shared)/lib/withdrawals.ts:181-204`: `acceptSubscription` aceita a desistência mesmo com a primeira fatura em
  disputa. A assinatura é cancelada e depois a Stripe recusa o reembolso. A compra avulsa já é recusada nesse caso.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run typecheck` em api, app, sdk, payments e internationalization | 5 de 5, nenhum do cache |
| `pnpm --filter app typecheck`, depois do ajuste no comentário | sem erro |
| `pnpm check` | 2224 arquivos, sem erro |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |

Não rodei a suíte, o emulador, `/code-review` nem `/security-review`. Nada foi renderizado.

Procurei segredo, token e e-mail real em `docs/features/payment-dispute-handling/`. Só há ids fictícios e contas
`example.com` do seed.

## Pendências

- Marcar os três `charge.dispute.*` no endpoint de webhook existente.
- Publicar a `apps/app` antes da `apps/api`, ou as duas juntas.
- Antes da primeira execução do cron depois do deploy, listar os eventos que ele vai recuperar.
- Sandbox da Stripe: link do pagamento, evento da escalada de consulta e se `prevented` vem com `charge.refunded`. Se não
  vier, a compra fica `paid` com o dinheiro devolvido.

## Plano de commits

1. `docs(app): explain when the environment switcher shrinks`: `apps/app/shared/components/ui/PanelNavbarControls.tsx`
2. `docs: keep the account deletion note next to the actor id in the processing record`: `docs/ROPA.md`
3. `docs(features): payment-dispute-handling third review`: `docs/features/payment-dispute-handling/review/review.md`,
   `docs/features/payment-dispute-handling/STATE.md`

## Commits realizados

Primeira rodada: `8aeb1953`, `09f0e3de` e `eda6e937`. Segunda: `8ddf3580` e `274994f1`.

Terceira: `95484ea8`, `d0a429f8` e o commit que traz este arquivo. Todos enviados para `origin/feat/payment-dispute-handling`.

# QA: reagir quando o cliente contesta a cobrança no cartão

## 2ª rodada (2027-01-02)

Branch `feat/payment-dispute-handling`, em dia com `origin/main`. Resultado: **bloqueado**. A sobreposição no celular, que
reprovou a 1ª rodada, está corrigida. A mesma sobreposição aparece em 768 px, largura que a 1ª rodada não mediu.
Critérios: 22 ✅, 1 ❌, 1 🔒 ([`criterios-aceite.md`](criterios-aceite.md)).

## Defeito

**O sino cobre o seletor de ambiente na barra do admin em tablet.**

- Repro: entrar como admin, abrir `/pt-br/admin` em 768 px (iPad em retrato), com a barra lateral aberta, que é o padrão.
- Medido: o seletor vai de x=333 a x=509 e o sino começa em x=494. São 15 px de sobreposição, o chevron fica embaixo do
  sino e `elementFromPoint` sobre ele devolve o sino. Igual em pt-br, en e es, claro e escuro.
- Faixa: 768 a cerca de 783 px sobrepõe (780 px: 3 px); em 790 px há 7 px de folga e em 800 px, 17 px.
- Sem o sino (escondido no DOM) sobravam 33 px. No painel admin, a sobreposição vem desta branch.
- Causa: a partir de `md` aparecem os `Select` de largura fixa, e o de ambiente tem `w-[11rem] shrink-0`
  (`apps/app/shared/components/ui/PanelNavbarControls.tsx:282`). A correção anterior só alcançou o gatilho abaixo de
  768 px.
- Correção sugerida: trocar para `w-[11rem] min-w-0 shrink`. Testei o estilo no DOM, sem mudar código: o seletor passa a ir
  até x=486 e a folga fica em 8 px.

No painel comum, com o admin personificando, os dois `Select` já estouravam a barra em 768 px antes da branch: sem o sino,
o segundo passava entre 26 e 67 px do botão de idioma, conforme o usuário escolhido. O sino aumenta o estouro. Com
`shrink` nos dois, a folga volta a 8 px, mas o de ambiente fica com 37 px de largura. Esse painel pede outra solução, como
trocar os `Select` pelo popover até `lg`.

## Verificar no `/test`

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | Seletor e sino no admin, 320 a 414 px | confirmado | folga de 8 px em 320, 360, 375, 390 e 414 px, três idiomas, dois temas; chevron dentro do botão; sem rolagem horizontal; rótulo visível de 0, 36, 51, 66 e 90 px |
| 2 | O mesmo personificando, nome longo | confirmado | mesmas larguras, idiomas e temas, folga de 8 px com nome de 51 caracteres |
| 3 | Seletor em 320 px | confirmado por teclado | anel de foco de 3 px, Enter abre o popover, Escape devolve o foco, nome acessível "Administração". Toque não foi sintetizado |
| 4 | Layout `top` (`NEXT_PUBLIC_APP_LAYOUT=single`) | confirmado | 320, 360 e 1280 px: folga de 8, 8 e 12 px até o sino, nenhum par de controles sobreposto |
| 5 | 768 e 1280 px com barra lateral | **derrubado em 768 px** | os `Select` têm o tamanho de antes, e o sino cobre o de ambiente (defeito acima). Em 1280 px está certo |
| 6 | Regressão curta depois do merge | confirmado | `disputed`, depois `refunded`; um `refund_cs_seed_pack_100` com o `lost` reenviado duas vezes; um aviso; saldo de 85 para -15 |
| 7 | Valor do aviso | confirmado | `R$ 299,00` para 29900 `brl`; `JP¥ 5.000` para 5000 `jpy` |

Do handoff do retrabalho, o WebKit (Safari no iOS) continua sem medição: o navegador não está instalado aqui.

Dos itens que a revisão deu como já confirmados, medi de novo: sino no admin, selo nas três telas, corte de três linhas,
personificação e desistência. A recompra em disputa passou a ✅ pela soma do teste de repositório (o `productId` fica no
perfil) com o teste da rota `POST /payments/purchases` (409 para produto já possuído).

## Testes

| Comando | Resultado |
|---------|-----------|
| `pnpm test:changed` (JDK 21) | tudo passou: `api` 147 arquivos e 2491 testes; `app` 19 e 287; `internationalization` 7 e 39; `sdk` 1 e 2; `payments` e pacotes de `scripts/` passaram; emulador relacionado 16 e 75 |
| `pnpm --filter app typecheck` | sem erro |
| `pnpm --filter api typecheck` | sem erro |
| `pnpm check` | 2215 arquivos, sem erro |

O comando deixou para o CI: "consumidores do que mudou em pacotes (@repo/analytics, @repo/auth, @repo/design-system,
@repo/email, @repo/sdk, @repo/shared, api, app, e2e, web)". Também ficaram para o CI a suíte completa, o `build`, o
`pnpm e2e` e o `pnpm visual`. A branch não muda lockfile, manifesto nem configuração de build ou de teste.

Nenhum teste novo nesta rodada. A lógica alterada já tem cobertura da branch e da 1ª rodada, e o defeito é de layout, que
o jsdom não calcula.

| Lacuna herdada | Situação |
|----------------|----------|
| As seis da 1ª revisão (desistência, vitória de pacote, estorno durante a disputa, disputa de compra estornada, consulta sobre compra paga, `listActiveAdminIds`) | fechadas, rodaram de novo |
| Folga entre o seletor e o sino | continua aberta; só um teste em navegador seguraria, e o defeito de 768 px mostra que faz falta |
| Recompra 409 | fechada no nível de teste; na pilha de pé continua aberta (precisa de preço na Stripe) |
| Link do Dashboard, escalada de consulta, `prevented` e disputa em fatura de assinatura | continuam abertas (sandbox) |

## Validação no navegador

`agent-browser`, sessões `qa2-admin` e `qa2-user`, de 320 a 1280 px, claro e escuro, pt-br, en e es.

- Sino do admin: "Cobrança contestada" e "Banco pediu informações sobre uma cobrança", com valor e prazo. Links para
  `https://dashboard.stripe.com/test/payments/<id>` com `target="_blank"` e `rel="noopener noreferrer"`. "Carregar mais",
  marcar uma e marcar todas funcionam.
- Contraste em 360 px: título 16,57 (claro) e 14,87 (escuro); corpo 5,62 e 6,67; ícone de erro 5,95 e 5,72.
- Popover em 360 px: de x=12 a x=348, sem rolagem horizontal. Botão de marcar como lida com 32 px.
- Barra do usuário comum, sem seletor de ambiente, em 320, 360 e 768 px: nada se sobrepõe nem rola.
- Pior caso: nome de 51 caracteres no seletor, que trunca com reticências.
- Na tela do admin, o que vence é o título "Olá"; no popover, o título de cada aviso; na ficha, o card "Cobrança".
- O diff não tem animação nova.

Os prints ficaram em `test/e2e/`, que o `.gitignore` descarta. Doze foram enviados ao board, em claro e escuro: barra do
admin em 768 px (o defeito) e em 360 px, sino no desktop e em 360 px, ficha do usuário e histórico de compras.

## Impeccable (`audit`, só leitura)

Alvo: `NotificationItem.tsx` e o layout do admin. O relatório não foi salvo em disco, porque o comando de gravação cria
arquivo no projeto.

| Dimensão | Nota | Base |
|----------|------|------|
| Acessibilidade | 3 | foco, rótulos e contraste medidos; alvo de marcar como lida com 32 px |
| Performance | 4 | nenhuma dependência nem animação nova |
| Tema | 4 | só tokens; claro e escuro medidos |
| Responsivo | 2 | sobreposição na barra em 768 px |
| Integridade | 4 | repete os moldes do repo |
| Total | 17/20 | |

- P1, confirmado por medição: a sobreposição em 768 px.
- O `impeccable detect` rodou só por regex e não listou achado.
- O `sloplint` acusou `FAIL` 26a (sem `focus-visible`) em `NotificationItem.tsx` e `PanelNavbarControls.tsx`, derrubado
  pela medição do anel de 3 px nos dois. A camada renderizada não rodou: falta o `puppeteer-core`.
- `critique` não se aplica: não há tela nova.

### Sugestões de design

- P2: o corpo do aviso corta a frase final em 360 px e não há como ler o resto. O título ainda distingue consulta de
  disputa.
- P3: o botão de marcar como lida tem 32 px e os da barra 36 px, abaixo dos 44 px recomendados e acima dos 24 px do WCAG AA.

## Ambiente

- Subi uma pilha própria: emuladores Auth 9599, Firestore 8580 e Storage 9699 (hub 4900, logging 4950, websocket 9152,
  configuração fora do repositório), `api` em 3112 e `app` em 3110. O `app` foi reiniciado duas vezes para medir o layout
  `top` e voltar.
- 3000, 3001, 3002, 8080 e 9199 estavam ocupadas por outras execuções e não foram usadas pela pilha. Quando o
  `test:changed` rodou, 8080 e 9199 já estavam livres; ele subiu e derrubou o próprio emulador nelas.
- Derrubei tudo o que subi. 3110, 3112, 9599, 8580, 9699, 4900, 4950 e 9152 saíram vazias no `lsof`.
- Dados: eventos assinados com o segredo de teste do emulador. Gravei direto no Firestore do emulador a compra
  `cs_qa_live` e troquei o nome da conta `credits@example.com` por um nome longo fictício.
- Contas do seed (`admin@example.com`, `credits@example.com`, `user@example.com`). Tudo morreu com o emulador. Nenhuma
  conta em projeto real.

## Pendências de infra

- Marcar `charge.dispute.created`, `.updated` e `.closed` no endpoint de webhook.
- Publicar a `apps/app` antes da `apps/api`, ou as duas juntas.
- Antes da primeira execução de `/cron/payment-events` depois do deploy, listar os eventos que ele vai recuperar.
- Rodar o roteiro de sandbox do item 12 do `docs/PRE-PRODUCTION.md`.

## 1ª rodada (2027-01-01)

Reprovou pelo sino sobre o seletor de ambiente em telas de até 390 px (52 px de sobreposição em 360 px). Testes, typecheck
e `check` passaram; 20 critérios ✅, 2 🔒 e 1 ❌. Os testes criados nela estão em `9ab364c7`: linhas novas em
`withdrawalState.test.ts` e `purchaseRepository.test.ts`, e `userActiveAdmins.emulator.test.ts`.

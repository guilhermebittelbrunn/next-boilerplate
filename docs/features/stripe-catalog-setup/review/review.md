# Revisão: catálogo da Stripe criado a partir do kickoff

Nenhum achado bloqueante. Dois defeitos do comando foram corrigidos aqui, e o que depende de execução está na lista
"Verificar no `/test`". A implementação corresponde ao corte de MVP da spec.

## Branch

`feat/stripe-catalog-setup`, criada pelo board e reutilizada. O nome passa no regex de validação, e `origin/main` já está
contida na branch.

## Achados

| | Onde | Problema | Ação |
|---|------|----------|------|
| 🟡 | `apps/api/scripts/stripeSetupAccount.mjs:314` | O portal da Stripe não aceita dois preços do mesmo produto e intervalo ([limitações técnicas](https://docs.stripe.com/customer-management.md)). Um catálogo feito à mão com BRL e USD no mesmo produto, adotado como o `PAYMENTS.md` ensina, passava pela simulação e falhava na última chamada do `--apply`, depois de criar preços e webhook. Rodar de novo falhava no mesmo ponto | Corrigido: a execução para antes de escrever e nomeia os dois planos |
| 🟡 | `apps/api/scripts/stripe-setup.mjs:198` | Quando os preços já existem e o arquivo não tem as chaves, a simulação dizia só `Nothing to create.`. A pessoa não aplicava, a chave não era gravada e renomear o plano depois criaria outro. O `--apply` também alterava o `kickoff.json` sem avisar | Corrigido: a simulação pede o `--apply` e a gravação aparece na saída |
| 🟢 | `apps/api/scripts/stripeSetupAccount.mjs:105` | Um preço avulso com a chave do plano ia para a lista do portal, que só aceita recorrente | Corrigido |
| 🟢 | `packages/payments/keys.ts:4` | O comentário sobre as variáveis vazias tinha ficado acima da regex, longe de `keys()` | Corrigido |
| 🟢 | `apps/api/scripts/stripe-setup.mjs:137` | Uma falha ao gravar o `kickoff.json` sai como `Stripe request failed: Error EACCES` | Aberto. A causa aparece na mensagem |
| 🟢 | `apps/api/(shared)/lib/billing.ts:401` | Depois que alguém desativa a configuração do comando, o primeiro clique em cada processo com cache responde 503. O segundo funciona | Aberto. O plano previu esse comportamento; ver "Decisões" |

## Correções aplicadas

- `apps/api/scripts/stripeSetupAccount.mjs`: `isOffered` e `portalProblemsOf`. A regra só vale quando o comando vai criar
  ou atualizar a configuração. Com o portal salvo no Dashboard, ela não interrompe nada.
- `apps/api/scripts/stripe-setup.mjs`: mensagens sobre as chaves do plano.
- `packages/payments/keys.ts`: ordem da constante, sem mudança de comportamento.
- `docs/PAYMENTS.md`: o novo motivo de parada.
- `apps/api/__tests__/stripeSetupAccount.test.ts` (3 casos) e `stripeSetupCommand.test.ts` (1 caso). Os dois
  arquivos passaram, com 42 testes. A suíte completa é do `/test`.

## Conferido por leitura

- **Simulação:** só há chamadas de listagem antes do `if (args.apply)`, e a gravação do arquivo está dentro dele.
- **Retomada:** o arquivo é gravado antes da primeira criação. O produto sem preço é achado por `kickoff_plan`, o webhook
  pela URL e o portal por `kickoff_portal`.
- **Chave transferida ou arquivada:** o preço ativo vence o arquivado de mesma chave, e o arquivado é só relatado. O
  comando não envia `transfer_lookup_key`.
- **Listagens:** até 10 `lookup_keys` por chamada, como o tipo do SDK pede. Produtos têm paginação até 1.000. Webhooks e
  configurações leem 100.
- **Limites:** 15 itens, 80 caracteres e 10 produtos são checados antes de escrever.
- **Moeda:** das 12 do schema, só CLP não tem casas decimais na Stripe. COP tem duas.
- **Segredos:** a chave é removida das mensagens de erro, o segredo do webhook sai uma vez no terminal e nada disso vai
  para arquivo ou log da API. Chave real com `--apply` exige `--allow-live-mode`. O `kickoff.json` é validado contra o
  schema antes de qualquer uso. A revisão de segurança do diff não encontrou travessia de fronteira de confiança.
- **Tipos do SDK 19.1.0:** `configurations.update` aceita `subscription_update.products` sozinho, e
  `adjustable_quantity.minimum` e `maximum` existem.

## Raio de impacto

- `@repo/payments`: só a `apps/api` lê as chaves. `getStripe()` mantém contrato e versão da API. A mudança visível é
  aceitar `rk_`.
- `POST /payments/portal`: um fork sem configuração do comando envia os mesmos parâmetros à Stripe. O custo é uma
  listagem por processo por hora. Se ela falha, a sessão abre com a configuração padrão.
- `POST /webhooks/payments`: os 11 eventos seguem os mesmos caminhos, e um evento fora da lista continua registrado como
  `webhook-unhandled-event`.
- `kickoff.json`: passa à versão 4. Uma ferramenta que só conhece a 3 recusa o arquivo.

## Verificar no `/test`

Os itens 1 a 5 não precisam de chave da Stripe.

1. Testes novos: `pnpm --filter api exec vitest run __tests__/stripeSetupAccount.test.ts __tests__/stripeSetupCommand.test.ts`.
2. Simulação sem escrita, segunda execução sem `POST` e segredo impresso uma vez. Repro: `runStripeSetup` com o cliente
   `stripe` real apontado para um servidor HTTP local. O `kickoff.json` tem de manter o mesmo `shasum` depois da simulação.
3. Aba antiga do formulário. Repro: `KICKOFF_PRODUCT_DIR` temporário, `pnpm kickoff`, abrir com um plano salvo, gravar
   `lookupKey` no arquivo por fora, voltar o foco, renomear, salvar e reler o arquivo.
4. Saídas do CLI sem rede, no Node do `.nvmrc`: sem arquivo, JSON quebrado, fora do schema, `simple`, só avulso, sem
   chave, `pk_`, e chave real com `--apply` sem `--allow-live-mode`. Conferir o código de saída e a ausência de aviso
   experimental.
5. `next build` da `apps/api`, que passou a importar `@repo/payments/account-setup` e `client`. Precisa das
   `FIREBASE_ADMIN_*`.
6. Com chave de teste: conta que nunca salvou o portal não lista configuração `is_default`. É a hipótese que mais pesa.
   Se cair, o comando não cria o portal.
7. Com chave de teste: `--apply` numa conta vazia, segunda execução com `Nothing to create.`, pagamento que ativa a
   assinatura e portal com troca de plano.
8. Com chave de teste: acrescentar um plano e aplicar. A atualização do portal tem de manter `enabled`,
   `default_allowed_updates` e `proration_behavior`, que o comando não reenvia.
9. Com chave de teste: preço arquivado aparece como `archived` na busca por `lookup_keys` com `active=false`.
10. Com chave `rk_test_` só com as quatro permissões: o cadastro completa. Configuração sem `business_profile` precisa de
    conta real para ser confirmada em modo live.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| Bloco final de `stripe-setup.mjs` (leitura e gravação reais) | Continua aberta. Os itens 2 e 4 acima cobrem à mão |
| Integração com o `assignLookupKeys` real na `apps/api` | Fora de escopo, para não ligar o cache do turbo a `scripts/kickoff/` |
| `public/app.js` sem teste automatizado | Continua aberta. O item 3 cobre à mão |

## Decisões

| Decisão | Regra | Produto? |
|---------|-------|----------|
| Dois preços do mesmo produto e intervalo param a execução antes de escrever, como o limite de 10 produtos. A alternativa era criar o catálogo e pular o portal | `repo_pattern` | não |
| Manter o 503 no primeiro clique depois de desativar a configuração, em vez de tentar de novo sem ela | `least_impact` | não |
| Manter o padrão da Stripe para quem troca de plano no portal durante o teste grátis: o teste termina e a cobrança sai na hora | `least_impact` | sim |

## Fora de escopo

- `packages/shared/utils/helpers/formatPlanPrice.ts:28` mostra COP com as casas do `Intl`.
- `admin-plan-prices` precisa decidir se atualiza a configuração do portal ao trocar um preço.
- `pnpm kickoff:test` não roda no CI.
- `specs/BACKLOG.md` não tem linha para esta spec. O `/spec --close` precisa considerar isso.

## Validação

| Verificação | Resultado |
|-------------|-----------|
| `pnpm check` | 1527 arquivos, sem erro |
| `pnpm --filter api typecheck` | 0 erros |
| `pnpm --filter @repo/payments typecheck` | 0 erros |
| Paridade de i18n | não se aplica; o diff não toca em tradução |

## Plano de commits

| # | Mensagem | Arquivos |
|---|----------|----------|
| 1 | `style(payments): keep the env note next to keys` | `packages/payments/keys.ts` |
| 2 | `fix(api): refuse portal prices sharing product and interval before writing` | `apps/api/scripts/stripeSetupAccount.mjs`, `apps/api/__tests__/stripeSetupAccount.test.ts` |
| 3 | `fix(api): report when plan keys are saved or still missing` | `apps/api/scripts/stripe-setup.mjs`, `apps/api/__tests__/stripeSetupCommand.test.ts` |
| 4 | `docs: mention the portal limit of one price per product and interval` | `docs/PAYMENTS.md` |
| 5 | `docs(features): stripe-catalog-setup` | `docs/features/stripe-catalog-setup/review/review.md`, `docs/features/stripe-catalog-setup/STATE.md` |

Título de PR sugerido: `feat(api): create the Stripe catalog from the kickoff`.

Commits realizados:

- `b9d92bda` style(payments): keep the env note next to keys
- `79d30f86` fix(api): refuse portal prices sharing product and interval before writing
- `d8ddc771` fix(api): report when plan keys are saved or still missing
- `ddec8a55` docs: mention the portal limit of one price per product and interval

Este arquivo e o `STATE.md` entram no commit seguinte, `docs(features): stripe-catalog-setup`. Todos vão para o remoto na
branch do card.

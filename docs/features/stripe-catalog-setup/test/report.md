# Relatório de QA: catálogo da Stripe criado a partir do kickoff

Nenhum defeito de produção encontrado. O que depende de uma conta Stripe de teste continua sem medição. Nenhuma chamada
foi feita à Stripe real. Branch `feat/stripe-catalog-setup`.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm test` no root, sem `--force`, JDK 21 | 15 de 15 tasks, nenhuma do cache, 3:50 |
| `apps/api` | 188 arquivos, 2907 testes |
| `apps/api` com emuladores (`test:emulator`) | 19 arquivos, 413 testes |
| `apps/app` / `apps/web` | 2004 / 502 testes |
| `packages/payments` | 3 arquivos, 21 testes |
| `packages/internationalization` | 74 testes (o diff não toca em tradução) |
| `pnpm kickoff:test` (fora do CI) | 93 de 93; eram 81 |
| `pnpm --filter api typecheck` e `pnpm --filter @repo/payments typecheck` | 0 erros |
| `pnpm check` | 1529 arquivos, sem erro |
| `next build` da `apps/api`, Node 22.12, credenciais falsas | compilou, `/payments/portal` e `/webhooks/payments` no build |

Testes criados: `scripts/kickoff/__tests__/stripe-setup-cli.test.mjs` (12 casos) e o auxiliar `stripe-redirect.mjs`.
Eles executam o `stripe-setup.mjs` como processo, com o cliente `stripe` real desviado para um servidor HTTP local. O
desvio recusa qualquer outro destino HTTPS.

## Verificar no `/test`

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | Testes novos do comando | confirmado | passam dentro dos 2907 da `apps/api` |
| 2 | Simulação sem escrita, segunda execução sem `POST`, segredo uma vez | confirmado | simulação sem `POST` e arquivo idêntico; `--apply` envia 5 `POST` (produto, dois preços, webhook, portal); a segunda envia zero e responde `Nothing to create.`; `whsec_` aparece uma vez |
| 3 | Aba antiga do formulário | confirmado, com evento de foco disparado por script | chave gravada por fora, `focus`, renomear para "Pro Renomeado", salvar: arquivo mantém `pro_brl_month` |
| 4 | Saídas do CLI no Node 22.12 | confirmado | código 1 sem arquivo, com JSON quebrado, fora do schema, sem chave, com `pk_`, chave real com `--apply` sem a opção e argumento desconhecido; 0 em `simple` e só avulso; zero requisições e sem `ExperimentalWarning` |
| 5 | `next build` da `apps/api` | confirmado | saída 0 com projeto `demo-qa` e chave RSA descartável |
| 6 | Conta nova sem configuração `is_default` | 🔒 | precisa de conta |
| 7 | `--apply`, pagamento e portal com troca de plano | 🔒 | precisa de conta |
| 8 | Atualização do portal mantém os campos não reenviados | 🔒 | a falsa não reproduz a mesclagem da Stripe |
| 9 | Preço arquivado na busca com `active=false` | 🔒 | precisa de conta |
| 10 | `rk_test_` com quatro permissões; portal live sem `business_profile` | 🔒 | precisa de conta |

Do handoff, medi de novo a garantia por tipo: trocar um `case` em `route.ts` gera TS2678 e TS2322, e tirar um item da
lista gera TS2678. Os dois arquivos foram restaurados.

## Critérios de aceite

Em [`criterios-aceite.md`](criterios-aceite.md), com o roteiro manual: 22 ✅, 0 ❌, 4 🔒.

## Formulário do kickoff no navegador

Servidor em `http://localhost:3417` com `KICKOFF_PRODUCT_DIR` temporário. Sem mudança visual no diff, por isso não há
print nem conferência de tema e largura. `agent-browser errors` não listou nada.

| Cenário | Arquivo depois de salvar |
|---------|--------------------------|
| Chave gravada por fora, foco, renomear | "Pro Renomeado" com `pro_brl_month` |
| Controle: o mesmo sem foco | "Pro Sem Foco" sem chave |
| Rascunho com o valor em 59,90, chave gravada por fora, recarregar, renomear | chave mantida, `unitAmount` 5990 |
| Salvar sem renomear e sem foco | chave mantida |

O controle mostra que o foco é o que salva a chave quando há renome. O plano já aceitava o caso de renomear sem a aba
ter recebido foco (seção 2.3).

## Decisões de custo de teste

- Nenhum teste novo com emulador ou app de pé. O comando não toca em Firestore.
- O teste por processo fica em `scripts/kickoff/__tests__` porque importa os arquivos do kickoff. Na `apps/api`, o
  cache do turbo não perceberia mudança neles. Custa cerca de 2 s e não roda no CI.
- `apps/api` (conta, plano, portal, rota) já tinha cobertura dos caminhos de erro. Não acrescentei casos.

## Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| Bloco final de `stripe-setup.mjs` (leitura e gravação reais) | fechada pelo teste por processo |
| Integração com o `assignLookupKeys` real | fechada no mesmo teste |
| `public/app.js` sem teste automatizado | aberta: o kickoff não tem infraestrutura de DOM; medido à mão nesta rodada |
| `pnpm kickoff:test` fora do CI | aberta, fora de escopo (pendência já registrada no backlog) |
| Falha de gravação do arquivo sai como `Stripe request failed: Error EACCES` | aberta, achado 🟢 da revisão |
| 503 no primeiro clique depois de desativar a configuração | aberta, comportamento previsto no plano |
| COP exibido com as casas do `Intl` em `formatPlanPrice.ts` | fora de escopo |

## Pendências de infra

Os itens 6 a 10 precisam de uma conta Stripe em modo de teste, com uma URL pública para o webhook. Por fork que cobra:
rodar o comando no teste e no real e copiar o segredo para `STRIPE_WEBHOOK_SECRET` da `apps/api`.

## Ambiente

Subi o servidor do kickoff na porta 3417 e uma sessão do `agent-browser`; encerrei os dois e a porta ficou livre. Os
testes subiram os próprios emuladores e servidores falsos. Não mexi em processos de outras sessões nem em `.env`
(a `apps/api` só tem `.env.example`). `docs/product/` não existia e continua sem existir. Arquivos temporários em
`/tmp` foram apagados. Nenhum dado criado em serviço externo.

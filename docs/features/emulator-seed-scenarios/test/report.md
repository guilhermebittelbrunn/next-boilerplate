# Relatório de QA: contas de exemplo com assinatura, créditos e equipe

Nenhum defeito de código encontrado. A passada foi encurtada pelo prazo; o que ficou sem medir está marcado.

## Testes

| O que | Resultado |
|-------|-----------|
| `playwright test` (desktop e `mobile`) | 49 passaram, 16,3 min |
| `pnpm --filter e2e test` | 42 passaram. Antes falhou 1 porque eu tinha trocado as portas em `urls.ts`; passou depois de reverter |
| Testes dos pacotes (turbo) | os que terminaram passaram |
| `test:scripts` | 205 passaram |
| Lint | 1968 arquivos, sem erro |
| Suíte do emulador | a passada completa não terminou no prazo; `seedScenarios.emulator.test.ts`, o arquivo desta feature, passou depois, 7/7 |
| Asserção nova do extrato | executada e aprovada |
| `pnpm test` do root | não fechou como um comando só. `apps/app` não teve resultado completo; o diff não toca nela |
| `headerSession.test.tsx` (web) | 3 testes falharam na rodada com a máquina carregada e o arquivo passou sozinho; o diff não toca na web |
| `pnpm --filter api test` | 246 arquivos passaram |
| `pnpm turbo run typecheck` | 16 de 16 tarefas sem erro |

## Verificar no `/test`

| # | Item | Veredito |
|---|------|----------|
| 1 | Suíte E2E inteira | confirmado, 49/49 |
| 2 | Sem conexão com `api.stripe.com` na suíte | confirmado com ressalva. Um preload registrou uma conexão, às 03:17:30, quando eu navegava sem interceptação. Nenhum `GET /payments/*` caiu entre os testes 17 e 20, que abrem a aba. Conexão reaproveitada não geraria registro novo |
| 3 | Acessibilidade do admin e da lista vazia | admin claro e escuro cobertos por `panelSwitch` e `a11yDark`; a conta sorteada não foi variada |
| 4 | Seguir só o `SETUP.md` | parcial: `.env` copiado dos exemplos mais o bloco de cobrança, com portas trocadas. O aviso de atraso foi visto na pilha da suíte, não nessa |
| 5 | Aba de cobrança | confirmado |
| 6 | `/admin` após o seed | confirmado, todos os números |
| 7 | `/organization` | parcial: dono confirmado; membro e revogação não medidos |
| 8 | Variáveis vazias e modo `simple` | parcial: "Cobrança em breve" e avisos confirmados; admin sem seção e aba escondida não medidos |
| 9 | Tempo até o cartão | 2,4 s com internet; sem internet não medido |
| 10 | Exclusão da conta ativa | confirmado: 503 e conta intacta. A API estava com a resolução de `stripe.com` bloqueada, então a recusa por chave inválida (401) não foi observada |
| 11 | Seed duas vezes e recusa | confirmado |

## Observado na tela

- Conta em atraso em 390 px no escuro: `scrollWidth` 390, sem rolagem lateral. Equipe e admin idem.
- O toast da exclusão recusada: "Não conseguimos cancelar a sua assinatura, então a conta não foi excluída."
- A primeira chamada de `/account/deletion` levou 20,7 s, quase tudo compilação do `next dev`.
- `light`, `dark`, mobile e pt-br, en e es vistos por amostra. `/impeccable` não rodou: nenhum `.tsx` mudou.

## Lacunas de teste herdadas

| Lacuna | Situação |
|--------|----------|
| `seed-emulator.mjs` sem teste automatizado | aberta |
| Sem spec E2E de créditos e equipe | fora de escopo |
| Extrato por `listPageByUserId` | fechada |
| `BILLING_BLOCK` contra o `SETUP.md` | fora de escopo |

## Ambiente

Subi emuladores próprios (Auth 9191, Firestore 8181, Storage 9299), api 3102, app 3100 e, pela suíte, web 3101. Não toquei nas portas 8080 e 3002, de outro worktree. `urls.ts` foi restaurado e os arquivos temporários (`firebase.qa.json`, `vitest.qa.config.mts`, `.env` de api e app) removidos. Nada foi a projeto real. Prints em `test/e2e/` (ignorados pelo git).

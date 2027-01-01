# Handoff: contas de exemplo com assinatura, créditos e equipe

O `pnpm seed` cria dez contas. As sete novas cobrem assinatura ativa, em atraso, em teste e cancelada, créditos com
compras e um par dono e membro. Nada foi commitado e o índice do git está vazio.

## Blueprint e arquivos

| Item do plano | Arquivos |
|---------------|----------|
| Dados, gravação e avisos (§10) | `apps/api/scripts/seedScenarios.mjs` (novo) |
| Ligação no script (§11) | `apps/api/scripts/seed-emulator.mjs` |
| Testes (§7, §12) | `apps/api/__tests__/seedScenarios.test.ts`, `apps/api/__tests__/seedScenarios.emulator.test.ts` |
| Cobrança ligada na suíte E2E (§13) | `apps/e2e/support/stackEnv.ts`, `apps/e2e/__tests__/stackEnv.test.ts` |
| Catálogo interceptado e conta em atraso | `apps/e2e/support/paymentsCatalog.ts` (novo), `apps/e2e/support/seedAccounts.ts` |
| Testes E2E | `apps/e2e/tests/billingScenarios.spec.ts` (novo), `apps/e2e/tests/accountSettings.spec.ts` |
| Documentação (§14) | `docs/SETUP.md`, `docs/PAYMENTS.md`, `README.md`, `docs/templates/README.template.md` |

Contrato do SDK, rotas, `error.code`, i18n e `.env.example` não mudaram.

## Desvios do plano

- As linhas de `user@` e `user2@` na saída do seed continuam saindo da contagem (`2 entities, 0 notifications`), sem o
  texto "of another owner" do exemplo do plano.
- `purchaseAccess` é gravado só no perfil de créditos, o único com compra. Conta sem o campo é lida como sem recursos.
- O aviso de equipe desligada compara a variável como a API faz (`trim` e minúsculas), e não com igualdade exata.
- `FEATURE_SWITCHES` substituiu a função `featureSwitches` no `stackEnv.ts`.

## Decisões novas

| Decisão | Tipo |
|---------|------|
| Pacotes semeados com os nomes "50 credits" (R$ 19,00) e "100 credits" (R$ 34,00) | produto |
| A tabela do `SETUP.md` descreve cada conta e avisa que cobrança e equipe precisam ser ligadas | produto |
| Perfil em teste criado no início da janela do mês, antes da fatura zerada do teste | técnica |

## Atalhos deliberados

- O seed grava direto no Firestore e repete o sha256 do id do convite e do cancelamento. Se o formato de um repositório
  mudar, `seedScenarios.emulator.test.ts` é o que avisa; o id do cancelamento não é lido por nenhuma consulta.
- A gravação usa um batch só, com teto de 500 escritas do Firestore. Hoje são poucas dezenas; se as contas crescerem
  muito, dividir.

## Telas e skills de design

Não há tela nova nem alterada, então `hallmark` e as skills de design não se aplicaram.

## Validação

| O que | Comando | Resultado |
|-------|---------|-----------|
| Lint | `pnpm check` | 1966 arquivos, sem erro |
| Typecheck | `pnpm --filter api typecheck`, `pnpm --filter e2e typecheck` | sem erro |
| Unitários da API | `pnpm --filter api test` | 246 arquivos, 3505 testes |
| Unitários do E2E | `pnpm --filter e2e test` | 4 arquivos, 42 testes |
| Scripts | `pnpm test:scripts` | 205 testes |
| Emulador | `vitest run` com o config do emulador apontado para portas próprias (8181 e 9292), banco já semeado, JDK 21 | 30 arquivos, 573 testes; contagem por coleção igual antes e depois |
| Seed duas vezes | `node scripts/seed-emulator.mjs` no emulador próprio, contando cada coleção | mesma contagem nas duas: `user` 10, `creditEntry` 5, `paidInvoice` 5, `subscriptionActivation` 4, `purchase` 2, `organizationMember` 2, `organizationInvitation` 1 |
| Trava | mesmo script sem `FIREBASE_AUTH_EMULATOR_HOST` e com project id `my-real` | "Refusing to seed" nos dois |
| Avisos | script com e sem as quatro variáveis | dois avisos sem elas, nenhum com elas |
| E2E parcial | `playwright test billingScenarios accountSettings --project=chromium` | 9 de 9, incluindo o `setup` |
| Padrão do `page.route` | Chromium do Playwright buscando `/payments/plans?locale=pt-br` | 503 interceptado |
| Segredos | `gitleaks stdin -c .gitleaks.toml` sobre o diff e os arquivos novos | nenhum achado |

O `pnpm --filter api test:emulator` não rodou como está: a porta 8080 tinha o emulador de Firestore de outro worktree,
sem o de Storage, e o script recusa esse estado. A suíte rodou em emuladores próprios, por um config temporário que só
trocava as portas. A E2E parcial também usou portas próprias (3100 a 3102, 8181 e 9191), com `urls.ts` alterado durante
a execução e restaurado. Os emuladores e o config temporário foram removidos.

## A verificar no `/test`

- Suíte E2E inteira (`pnpm e2e`), no desktop e no projeto `mobile`. Só dois specs rodaram.
- Nenhuma conexão com `api.stripe.com` durante a suíte. Repro: observar com `lsof -i` ou o log da `api`.
- Acessibilidade da home do admin com a seção de cobrança, claro e escuro (`panelSwitch`, `a11yDark`), e do estado
  vazio de entidades quando a impersonação cai numa conta nova.
- Aba de cobrança das contas ativa, em teste, cancelada e de créditos: selo, datas, saldo 85, extrato e compras.
- `/admin` com R$ 79,00, Pro 2, Starter 1, quatro contratações, "Muito caro" 1 e a conversão dos dois meses. Os
  números são provados pelos repositórios, não pela tela.
- `/organization` como dono e como membro.
- Variáveis vazias: "Cobrança em breve" na aba e home do admin sem a seção. Modo `simple`: aba escondida.
- Tempo até o cartão aparecer com a chave fictícia sem interceptar o catálogo, com e sem internet.
- Excluir conta com assinatura vigente usando a chave fictícia. O `SETUP.md` diz que a exclusão não se completa, o que
  vem da leitura de `account-erasure.ts` e não foi executado.
- Seguir só o `SETUP.md` num clone sem `.env`.

## Lacunas de teste

- O script `seed-emulator.mjs` não tem teste automatizado além do `setup` da suíte E2E, que só confere que ele termina.
- A aba de créditos e a página de equipe com as contas novas não têm spec E2E, por decisão do plano.

## Pendências

Nenhum bloqueio e nenhuma pendência de infra.

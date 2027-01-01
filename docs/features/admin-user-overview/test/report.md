# QA: ficha do usuário no painel do admin

Rodada de 2026-12-29 na branch `feat/admin-user-overview`, com emulador e prazo curto.

**Resultado: aprovado, sem defeito que peça reimplementação.** Há dois defeitos menores (abaixo) e verificações que
ficaram por fazer, marcadas com 🔒.

## Testes automatizados

| Comando | Resultado |
|---|---|
| `pnpm turbo run test typecheck --concurrency=3 --continue` | 32 de 34 tarefas; falharam `api#test` e `app#test`, detalhados abaixo. Todos os `typecheck` passaram |
| `pnpm --filter api test` (repetido) | 246 arquivos, 3509 testes, todos passaram. Na rodada do turbo os 3509 passaram, mas o Vitest não conseguiu iniciar parte dos processos (`Timeout starting forks runner`) |
| `app` (dentro do turbo) | 2305 de 2306; `entitiesListSelection` estourou 30 s com a máquina carregada |
| `vitest run __tests__/entitiesListSelection.test.tsx` | 11 de 11 isolado. O arquivo não é tocado pela feature |
| `@repo/internationalization` | 108 testes |
| `@repo/sdk` · `@repo/payments` · `web` | 67 · 31 · 592 |
| `pnpm check` | 1990 arquivos, sem erro |

A primeira rodada do turbo também falhou em `@repo/sdk#test` pelo mesmo `Timeout starting forks runner`; passou na
segunda. Não rodei o `pnpm test` da raiz, porque o `test:emulator` usa a porta 8080, ocupada por outro worktree. O diff não
muda consulta, índice nem regra.

### Teste criado

`apps/app/__tests__/userOverviewBlocks.test.tsx`, 13 testes de componente: linha de data por situação da assinatura, saldo
negativo, aviso de lista cortada, `href` da Stripe, bloco de equipe (dono, membro, dono indisponível, nome vazio), título
com nome vazio e cópia em cache diante de `USERS_NOT_FOUND` e de outra falha.

Depois da rodada, repeti a suíte inteira do `app` com a máquina mais livre: 270 arquivos, 2306 testes, todos passaram.

Não criei teste de emulador: nada no diff depende de infra que o mock não prove.

## Verificar no `/test`

| # | Item | Veredito |
|---|---|---|
| 1 | Cobrança preenchida | Confirmado: "Plano Pro QA", R$ 49,90 / mês, "Renova em", "Termina em", "Teste grátis até", saldo -1.250, `href` `/test/customers/cus_qa123` |
| 2 | Arquivar e voltar | Confirmado que não pisca erro. A expectativa de "não encontrado" no botão voltar caiu: a tela usa `replace`, e voltar leva à lista. O endereço antigo mostra "Usuário não encontrado.". Não medi quanto tempo uma ficha em cache fica na tela |
| 3 | Trilha | Recarga, limpar e menu confirmados. A divergência do botão voltar também se confirmou (defeito 1) |
| 4 | "Ver conta" pela ficha | Confirmado: painel comum em modo somente leitura, sem alerta de erro |
| 5 | Editar pela ficha | Confirmado. Limpar o nome não tem efeito (defeito 2) |
| 6 | 390 px | Confirmado: página com 390 px; tabelas de 640 e 699 px rolam em contêiner de 318 px |
| 7 | Toque | Confirmado por simulação: o browser não emula ponteiro grosso, então injetei a mesma regra `::after` do `hit-area`. Em seis linhas, nenhum ponto do `Switch` ou do menu caiu no link |
| 8 | Contraste | Confirmado nos selos, saldo negativo e textos secundários: mínimo 5,34 no claro e 5,15 no escuro. Último acesso aproximado e erro dos eventos 🔒 |
| 9 | Hidratação | Confirmado: console sem aviso após recarregar a ficha |
| 10 | Foco e Tab | Enter abre a ficha pela listagem, e o Tab mostra anel no menu, na barra e no breadcrumb. 🔒 para os links novos dentro da ficha, onde o percurso não chegou |
| 11 | Telas existentes | Listagem (`Switch`, menu, "Ver conta", último acesso) confirmada. 🔒 para os painéis de cobrança e de métodos de login da conta, cobertos só pelos testes que já passavam |
| 12 | Falha dos eventos | 🔒 no browser: a interceptação não pegou a requisição. Coberta por teste |
| 13 | Três idiomas | Confirmado na ficha de membro com nome de 100 caracteres. Em `es` o preço sai como "49,90 BRL / mes", formato do locale |

Do handoff, "a verificar" 1 a 9 estão dentro dos itens acima.

## Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| Cobrança preenchida sem teste de componente | Fechada |
| Bloco de equipe | Fechada |
| Nome vazio cai para o e-mail | Fechada |
| Ficha em cache diante de `USERS_NOT_FOUND` | Fechada |
| `loading.tsx` e prefetch | Aberta, prioridade baixa. As telas abriram sem erro, sem teste dedicado |
| `signInMethodLabel` desconhecido e cor de `subscriptionBadgeVariant` | Aberta, prioridade baixa |

## Defeitos

1. **Trilha depois do botão voltar (menor, follow-up).**
   `ADM/(pages)/audit/(pages)/(home)/AuditListClient.tsx` e `page.tsx`, com `ADM` =
   `apps/app/app/[locale]/(authenticated)/(admin)/admin`. Abrir a trilha pelo menu, filtrar por uma pessoa, ir a Usuários
   e voltar: a URL tem `?userId=`, o select mostra "Todos os usuários" e a lista traz os 13 eventos. Recarregar aplica o
   filtro. Introduzido por esta feature e já aceito na revisão. Não quebra o corte, que pede o link da ficha e a recarga.
2. **Limpar o nome não salva (menor, anterior à feature).** `apps/api/app/(routes)/users/[id]/route.ts:151`. Editar,
   apagar o nome e salvar: a API continua devolvendo o nome antigo. Vale registrar no backlog.

## Design

`/impeccable audit` e `critique` **não foram executados**, nem o `sloplint` renderizado: o tempo foi para os fluxos. Não há
nota por dimensão. O que medi à mão está nos itens 6 a 10. Animação e `prefers-reduced-motion` também não foram
conferidos; o diff não adiciona animação.

Na ficha, o nome no `h1` é o elemento que vence a tela.

Sugestão (P3): o link do nome na listagem tem 16 px de altura, 28 px com a área ampliada. Passa o mínimo de 24 px, mas é
pequeno para o dedo.

## Evidências

Vistas na ficha: Ana (dona, assinatura ativa, 3 compras), membro em teste, término agendado sem nome de plano, pessoa sem
nome e sem compras, e o próprio admin. API: 401, 403 e 404 com os códigos esperados. Os prints ficam em `test/e2e/`
(ignorados pelo git). Sete foram enviados ao board: listagem e trilha filtrada em claro e escuro, ficha no celular escuro e
ficha em escuro e claro.

## Ambiente

Subi emuladores próprios (auth 9319, firestore 8310, storage 9419, UI 4121, hub 4421, logging 4521), `api` em 3112 e `app`
em 3110, com configuração temporária fora do repositório. Encerrei por PID e o `lsof` não mostrou nada escutando nessas
portas. Não toquei nas portas 3000, 3002 e 8080. Usei a sessão `qa-admin-user-overview` do `agent-browser` e fechei só
ela. Ficaram os logs e scripts em `/tmp/qa-auo.U4Fb`.

## Dados de QA

Só no emulador, descartados com ele: as três contas do seed, `qa-admin-user-overview-ends@example.com`,
`qa-admin-user-overview-archive@example.com` e uma conta sem nome em `example.com`, além de assinaturas, compras, saldo,
equipe e eventos fictícios. Nada em projeto real.

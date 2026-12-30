# Saber quando o e-mail não chegou: relatório de QA

2026-12-30, branch `feat/email-delivery-status`. Nenhum defeito encontrado. Nada foi testado contra o Resend nem contra um
projeto Firebase real: os fluxos rodaram com emuladores, contas fictícias e um servidor local no lugar do provedor. O
resultado por critério está em `test/criterios-aceite.md`.

## Testes automatizados

`pnpm test:changed`, uma vez, com `JAVA_HOME` no JDK 21. Saiu com 0.

| Bloco, na ordem do plano do comando | Arquivos | Testes |
|---|---|---|
| `@repo/email` | 5 | 85 |
| `@repo/internationalization` | 7 | 39 |
| `@repo/sdk` | 2 | 8 |
| `api` | 36 | 580 |
| `app` | 11 | 110 |
| Scripts (`vercel-provision`, `production-smoke`, `env-doctor`) | | 47, 72 e 49 |
| Emulador, suíte inteira | 30 | 587 |

Ficou para o CI, nas palavras do comando: "consumidores do que mudou em pacotes (@repo/analytics, @repo/auth,
@repo/design-system, @repo/email, @repo/sdk, @repo/shared, api, app, e2e, web)". Também ficam para o CI a suíte completa e o
`pnpm e2e`. Não usei `--consumers`: o pacote `email` ganhou funções novas sem mudar as existentes.

Depois da rodada mudei só constantes no teste de emulador novo e o executei de novo sozinho
(`pnpm test:emulator __tests__/emailDeliveryIssue.emulator.test.ts`, saída 0). Rodei à parte
`firestoreRetention.test.ts` e `accountEmailRoute.test.ts` (36 testes, todos passaram). `typecheck` de `api` e `app` saiu
com 0 e `pnpm check` conferiu 1982 arquivos sem erro.

### Testes criados ou ampliados

| Arquivo | O que prova |
|---|---|
| `apps/api/__tests__/emailDeliveryIssue.emulator.test.ts` (novo, 5 testes) | documento sem endereço, repetição sem gravação, `expiresAt` a 365 dias, ordem com `createdAt` preservado, dois eventos simultâneos, expurgo pelo mesmo id, documento vencido |
| `apps/app/__tests__/commonLayoutByAppLayout.test.tsx` | o aviso está montado nos dois layouts, entre a faixa de confirmação e a página, e não aparece no `/admin` |
| `apps/api/__tests__/emailDeliveryIssues.test.ts` | motivo desconhecido no banco conta como sem problema |

Custo: o arquivo de emulador é o único caro. A transação, a corrida entre eventos, o `updateTime` sem mudança e o
`Timestamp` gravado só existem no Firestore. As demais rotas tocadas (webhook, conta, usuários, convites, exclusão,
exportação, lembrete) já tinham teste com mock, e por isso não ganharam outro. A regra de acesso da coleção nova já é
coberta por `firestoreRules.emulator.test.ts`, que descobre as coleções pelos repositórios e passou na suíte de emulador.

## Lista "Verificar no /test"

| # | Item | Veredito | Medição |
|---|---|---|---|
| 1 | Troca de e-mail com o endereço atual marcado | confirmado localmente; contra o Resend, 🔒 | o servidor local recebeu o aviso ao endereço atual e o link ao novo; o aviso continuou antes de abrir o link e sumiu depois de entrar com o novo |
| 2 | Transação de `apply` | confirmado | repetição não regravou; `email.delivered` antigo manteve `bounced`; o novo zerou `reason` |
| 3 | Exclusão de conta não confirmada | confirmado | cadastro novo, devolução, `POST /account/deletion` 200, documento sumiu. A conta confirmada também |
| 4 | Emulador | confirmado | 30 arquivos, 587 testes |
| 5 | Aviso no painel | confirmado | ver "Fluxos e medidas" |
| 6 | Conta só social, impersonação, `PUT /account` | confirmado | link "Ver e-mail da conta"; botão de troca desabilitado na impersonação; aviso continuou depois de salvar |
| 7 | Convite | confirmado | outra mensagem e reclamação não marcaram; a mensagem do convite marcou; o reenvio tirou o selo; a falha do reenvio o trouxe de volta |
| 8 | Lista `/admin/users` | confirmado | três motivos nos três idiomas; a busca `social@` deixou 1 linha |
| 9 | Modo sem segredo | confirmado | webhook 503 `EMAIL_NOT_CONFIGURED`; `GET /account` e `GET /users` sem o campo; painel e convites sem marca, com 4 documentos gravados |

## Fluxos e medidas

Webhook contra a API local, com segredo de teste gerado na hora:

- válido: 200. Temporário (`Transient`): 200 sem documento; `Undetermined` e a falta do bloco `bounce` estão no teste do
  schema, não foram enviados à API. Assinatura de outra chave, sem cabeçalhos, 10 minutos atrasado e
  corpo diferente do assinado: 400. Corpo de 270 000 bytes: 413;
- assinado sem `data`: 200 e linha `webhook-malformed` no log;
- emulador do Firestore desligado: 500 `EMAIL_WEBHOOK_HANDLER_FAILED` e linha `webhook-handler-failed`. A resposta levou
  3 min 45 s, o tempo das tentativas do SDK do Firestore. Não medi o tempo limite do Resend; como ele repete o que não recebe 2xx, o evento deve voltar;
- 80 chamadas seguidas sem assinatura: 80 respostas 400, nenhum 429;
- os logs da API não trazem nenhum endereço.

Lembrete a inativos (`GET /cron/reengagement`): `scanned: 2, sent: 1, skipped: 1`. A conta marcada não recebeu e-mail e
continuou sem `reengagementSentAt`; a outra recebeu.

Aviso no painel:

| Medida | Claro | Escuro |
|---|---|---|
| Contraste do título | 6,3 | 9,53 |
| Contraste do texto | 17,76 | 16,31 |
| Contraste do link | 6,44 | 7,29 |

Altura de 118 px a 1440 e 140 px a 390; com um endereço de 96 caracteres, 209 px, com quebra de linha e sem estouro. Título
inteiro nos três idiomas e nos dois tamanhos. Rolagem horizontal da página: 0. Com o aviso do admin ligado, ele fica em cima
e os dois convivem. O foco por Tab chega ao link com anel de 3 px. Não há animação. Quando a conta carrega, o conteúdo desce
a altura da faixa mais 16 px; o CLS medido uma vez no início, em servidor de desenvolvimento, foi 0,07.

Selos: contraste 5,39 no claro e 7,17 no escuro, 22 px de altura. A 390 px as tabelas rolam dentro da caixa (926 px em
358 px no admin, 427 px em 358 px nos convites).

Cobertura das combinações: pt-br em claro e escuro, a 390 e 1440 px; en e es em claro, o aviso a 390 px e os selos a
1440 px. O layout `single` foi conferido em claro, nos dois tamanhos, em pt-br.

O que vence cada tela: no início e em `/organization` com marca, a faixa de aviso é a primeira leitura (topo, título na cor
de alerta); em `/admin/users`, o título da página, com os selos como sinal secundário na coluna de e-mail.

Prints em `test/e2e/` (ignorados pelo git) e 9 deles enviados ao board.

## Lacunas herdadas

| Lacuna | Situação |
|---|---|
| Aviso montado nos dois layouts sem teste | fechada |
| `apply` do repositório sem teste | fechada |
| `purgeByEmail` apaga o mesmo id que `apply` grava | fechada |
| Mapper com `reason` desconhecido | fechada |
| Exclusão de conta não confirmada | fechada na revisão; confirmada em execução aqui |
| Resend real (formato, supressão, troca de e-mail) e TTL publicada | aberta: depende de infraestrutura |

## Impeccable

`/impeccable audit` nos três arquivos de tela. Sem tela nova, não rodei `critique`. O detector leu só o código (ele avisa
que não roda as regras de página renderizada), sem achado; contraste, foco e estouro vêm das medidas acima.

| Dimensão | Nota | Observação |
|---|---|---|
| Acessibilidade | 4 | região nomeada, ícone escondido do leitor, contraste acima de 4,5, foco visível |
| Performance | 3 | a faixa entra depois que a conta carrega |
| Tema | 4 | só tokens, os dois temas conferidos |
| Responsivo | 3 | link com 20 px de altura |
| Integridade | 4 | repete a forma do aviso do admin |

Total 18/20, sem P0 nem P1.

### Sugestões de design

- P3: o link do aviso tem 20 px de altura. Passa na regra de espaçamento do WCAG 2.5.8, porque não há outro alvo perto, mas é
  pequeno para o dedo. A classe é a mesma do aviso do admin (`AnnouncementBanner.tsx:34`).

O `sloplint` do `hallmark` saiu com 0 `FAIL`; a parte renderizada dele não rodou por falta do `puppeteer-core`.

## Ambiente

Subi, em portas fora do padrão porque a máquina é dividida: `api` 3102, `app` 3100, emuladores de Auth 9299 e Firestore
8280, e um servidor local de envio na 3190. Não reutilizei nada. A `app` foi reiniciada com `NEXT_PUBLIC_APP_LAYOUT=single`,
a `api` sem o segredo, e o emulador foi religado depois do teste de falha. No fim derrubei os processos pelos PIDs, encerrei
dois `next-server` filhos que ainda seguravam a 3100 e a 3102 e conferi as portas livres. A pasta temporária, com o segredo
de teste, foi apagada. Nenhum `.env` foi criado e nenhum dado saiu dos emuladores.

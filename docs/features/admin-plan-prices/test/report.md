# Teste: editar o preço dos planos pelo admin

Nenhum defeito bloqueante. A troca de preço funciona de ponta a ponta nos emuladores, contra uma Stripe falsa.
Ficaram três defeitos pequenos de interface. Nada foi medido contra a Stripe de verdade.

## Como foi medido

Subi `api`, `app` e `web` nas portas 3412, 3410 e 3411, com emuladores próprios (Auth 9399, Firestore 8380,
Storage 9499) e o seed do projeto `demo-next-boilerplate`.

A Stripe era um servidor HTTP falso em `127.0.0.1:3499`, num diretório temporário. Um preload do Node, carregado
só no processo da API, desviava `api.stripe.com` para ele. Nenhum código de produção mudou. O falso imita listagem,
criação com chave de idempotência, arquivamento, `default_price` e portal, e permite injetar falha por operação.

Por isso, o resultado vale para o código da `api` e das telas. Ele não prova como a Stripe real se comporta.

## Testes automatizados

| Comando | Resultado |
|---------|-----------|
| `pnpm test:changed` | tudo passou |
| `@repo/internationalization` | 39 testes |
| `@repo/sdk` | 36 testes |
| `@repo/shared` | 44 testes |
| `api` | 1881 testes em 108 arquivos |
| `app` | 1167 testes em 131 arquivos |
| testes de `scripts/` | passaram |
| `pnpm --filter {app,api,web,@repo/sdk,@repo/shared,@repo/internationalization} typecheck` | sem erro |
| `pnpm check` | 2192 arquivos, sem erro |

Ficou para o CI, segundo o comando: "consumidores do que mudou em pacotes (@repo/analytics, @repo/auth,
@repo/design-system, @repo/email, @repo/sdk, @repo/shared, api, app, e2e, web)". A suíte completa, o E2E e o
`test:emulator` não rodaram; o diff não tem consulta nem regra nova.

Casos novos:

- `apps/api/__tests__/planPrice.test.ts`: volta ao valor anterior; preço avulso e produto arquivado (404);
  ordenação e produto arquivado na listagem; falha da Stripe na listagem; falta de permissão nas etapas `default` e
  `archive`.
- `apps/api/__tests__/accountActivity.test.ts`: um evento de preço não leva nome nem valores para a atividade da
  conta.

Nenhum teste da faixa cara foi criado. O que o diff muda (rotas, função de troca, telas) já é provado com mocks; a
integração entre eles foi conferida na passada manual.

| Módulo tocado | Cobertura |
|---------------|-----------|
| Função de troca e rotas | `planPrice.test.ts`, `planPriceRoutes.test.ts` |
| Auditoria | `auditEventMapper.test.ts`, `auditLevel.test.ts`, `accountActivity.test.ts` |
| Tela, menu e trilha | `planPrices.test.tsx`, `adminPricesRoute.test.ts`, `auditListFiltersSurvive.test.tsx` |
| Aba de cobrança e checkout | `accountBillingPanel.test.tsx`, `usePaymentsMutations.test.tsx` |
| Moeda e SDK | `currencyMinorUnit.test.ts`, `formatPlanPrice.test.ts`, `planPriceAction.test.ts` |

## Verificar no `/test`

| # | Item | Veredito | O que foi observado |
|---|------|----------|---------------------|
| 1 | Diálogo depois de recusa | Confirmado | Com o arquivamento recusado por permissão, o diálogo virou "Concluir a troca de Pro" sem fechar. O foco ficou dentro dele, no contêiner, e não no botão |
| 2 | Foco ao fechar | Confirmado, com uma ressalva | Depois do sucesso, foco em "Alterar preço: Pro" da linha nova. Depois de um 409 em que a linha some, o foco vai para o `body` |
| 3 | Clique duplo, Enter, Esc | Confirmado | Com a criação atrasada, três Enter e dois cliques geraram um `POST` de preço. Botões desabilitados, `aria-busy`, e Esc não fechou |
| 4 | Telas, temas, larguras, idiomas | Confirmado nas combinações abaixo | Lista, vazio, erro, desligado e troca incompleta nos três idiomas em 1440 px no claro. No escuro: lista, troca incompleta, diálogo, desligado e catálogo regional. Em 390 px: lista nos três idiomas, vazio e diálogo. A página não rola na horizontal (390/390); a tabela rola (358 de 762 px) e o botão fica em 246 a 358 px. O estado de erro não foi visto no escuro nem em 390 px |
| 5 | Nome longo e valor 99999999 | Confirmado | Nome de 82 caracteres quebra em linha na tabela, no diálogo e na trilha; R$ 999.999,99 fica numa linha na tabela |
| 6 | Item no menu | Confirmado | Presente com cobrança; ausente sem as chaves e em `simple`, onde a URL dá "Página não encontrada" |
| 7 | `curl` no `GET` e no `PUT` | Confirmado contra o falso; 🔒 Stripe real | 401 `AUTH_INVALID_TOKEN`, 403 `ADMIN_FORBIDDEN`, 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` sem nenhuma escrita, 400 `VALIDATION_FAILED` em sete corpos inválidos, 503 `PAYMENTS_PROVIDER_PERMISSION_DENIED` para 401 e 403 do provedor. A mensagem do falso não apareceu no log nem nas respostas |
| 8 | Trilha e atividade | Confirmado na trilha | Evento novo: "R$ 49,90 / mês → R$ 59,90 / mês". Evento semeado sem `priceChange`: `unitAmount`. Na atividade não há o que ver na tela (a conta admin não tem essa aba), então a regra ficou coberta por teste |
| 9 | Aba de cobrança e checkout | Confirmado | Assinante com `priceId` fora do catálogo vê "Pro" e R$ 79,00 / mês nos três idiomas. O checkout do preço trocado mostrou "Este plano não está mais disponível" e a lista passou a R$ 59,90 |

Afirmações do handoff: foco no campo ao abrir, foco no botão ao abrir "Concluir troca", Enter envia e teclado
decimal foram confirmados. As casas decimais das outras moedas têm teste unitário, mas só BRL foi visto em tela, e
a lista da Stripe continua 🔒.

## Critérios de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Item "Preços" no menu | PASS | manual, unit |
| Lista de planos | PASS | manual, unit |
| Estados da tela | PASS | manual, componente |
| Diálogo de confirmação | PASS | manual, componente |
| Validação do valor | PASS | manual, rota, componente |
| Troca do preço | PASS contra o falso | manual, unit |
| Assinantes antigos | PASS contra o falso (a renovação é 🔒) | manual, componente |
| Portal do cliente | PASS contra o falso | manual, unit |
| Troca incompleta | PASS contra o falso | manual, unit |
| Clique duplo e concorrência | PASS contra o falso | manual, unit |
| Preços que a tela não altera | PASS | manual, unit |
| Autorização | PASS | `curl`, rota, manual |
| Cobrança desligada na API | PASS | `curl`, rota |
| Erros sem texto do provedor | PASS contra o falso | `curl`, unit |
| Auditoria | PASS | manual, unit |
| Checkout com lista velha | PASS | manual, hook |
| Idiomas | PASS | manual, paridade |
| Tema, celular e teclado | PASS com ressalvas (defeitos 1 e 2, sugestão A) | manual |
| Comportamento na Stripe real | não coberto 🔒 | precisa de conta de teste |

## Outras evidências

- Duas trocas simultâneas com valores diferentes: um 200 e um 409 `PAYMENTS_PLAN_PRICE_CHANGED`, um preço ativo.
- Volta de 59,90 para 49,90: terceiro preço ativo, dois arquivados, `lookup_key` e portal no terceiro.
- Landing em `/pt-br/pricing` mostrou R$ 59,90 depois da troca.
- Portal com atualização falhando: a troca conclui e aparece "Confira o portal do cliente".
- Contraste medido em `/admin/prices`: de 5,57 a 17,76 no claro e de 6,84 a 16,31 no escuro.
- Anel de foco de 3 px no botão da linha. O Tab circula entre campo, "Cancelar" e "Alterar preço".
- Com `prefers-reduced-motion`, o diálogo não mantém animação de escala; a regra global zera escala e deslocamento.
- No celular o campo tem 16 px de fonte (sem zoom no iOS) e `inputmode="decimal"`.
- Console sem erro. Um aviso de `Select` passando de não controlado a controlado apareceu na passada pelo admin,
  sem relação identificada com o diff.

## Defeitos

| # | Sev. | Onde | Reprodução | Efeito |
|---|------|------|------------|--------|
| 1 | P2 | `apps/app/.../prices/(pages)/(home)/PlanPricesClient.tsx:86` | Abrir o diálogo, arquivar o preço por fora, confirmar | O 409 fecha o diálogo, a linha some e o foco vai para o `body`. Quem usa teclado volta ao começo da página |
| 2 | P3 | `apps/app/.../prices/(components)/PlanPriceDialog.tsx:123` | Recusa que deixa a troca pela metade com o diálogo aberto | O foco fica no contêiner do diálogo; Enter não conclui antes de um Tab |
| 3 | P3 | `apps/app/.../prices/(pages)/(home)/loading.tsx:7` | Navegar até "Preços" pelo menu com a API lenta | O esqueleto desenha um campo de busca que a tela não tem, e o conteúdo se rearranja ao chegar |

## Interface

`/impeccable audit`, leitura do código e medição na tela. O detector rodou só sobre o código (a rota exige login),
sem achado listado, e ele mesmo avisa que assim a contagem fica incompleta.

| Dimensão | Nota | Observação |
|----------|------|------------|
| Acessibilidade | 3/4 | Rótulos, foco e contraste certos; defeitos 1 e 2 |
| Performance | 4/4 | Sem animação própria, sem dependência nova |
| Tema | 4/4 | Só tokens; claro e escuro medidos |
| Responsivo | 3/4 | Sem rolagem da página; alvo de 32 px e diálogo cortado em tela baixa |
| Integridade | 4/4 | Reaproveita os componentes do painel |

Nenhum P0 ou P1.

Crítica da tela nova, feita neste contexto, sem o fluxo de dois avaliadores da skill: na tabela vence a coluna de
valor (mono, alinhada à direita); no diálogo vence o título, seguido da linha "De → para". Os planos bloqueados
explicam o motivo onde o botão estaria.

`sloplint --scope app` nos dois componentes: 2 `FAIL 26a` e 4 `REFLEX 26b`. O `FAIL` de foco foi derrubado pela
medição do anel de 3 px. O modo renderizado não rodou, porque a rota exige sessão.

`mobile-native` e `break-ui` foram aplicados como roteiro (alvo de toque, teclado, nome longo, valor grande, lista
vazia). `seo-audit` e `ai-seo` não se aplicam: o diff não toca a `apps/web`.

### Sugestões de design

- **A (P2, componente compartilhado):** `packages/design-system/components/ui/alert-dialog.tsx:64` não limita a
  altura nem rola. Numa janela de 390 × 420 px, o diálogo ficou de -55 a 475 px, com título e botões cortados.
- **B (P3):** os botões das linhas têm 32 px de altura no celular. Passa o mínimo de 24 px da WCAG, abaixo dos 44
  recomendados.

## Lacunas

| Lacuna herdada | Veredito |
|----------------|----------|
| Troca incompleta pela tela contra a API real | Fechada na passada manual, com a Stripe falsa. Sem teste automatizado |
| Corrida entre dois admins só na Stripe falsa | Continua aberta para a Stripe real |
| Volta ao valor anterior em sequência | Fechada (teste e `curl`) |
| `PUT` com preço avulso ou produto arquivado | Fechada |
| `listPlanPrices`: ordenação, produto arquivado, falha | Fechada |
| Permissão em `default` e `archive` | Fechada |

Também não foram cobertos: a Stripe real (item 12 do `docs/PRE-PRODUCTION.md`), iPhone ou Android físicos e leitor
de tela.

## Ambiente

Subi os emuladores, a Stripe falsa, `api`, `app` e `web`, e reiniciei `api` e `app` para medir cobrança desligada,
`simple` e catálogo regional. Não reutilizei nenhum serviço. Derrubei tudo pelos grupos de processo que criei e
conferi que as portas ficaram livres. O diretório temporário foi apagado.

Os dados alterados viviam só nos emuladores. As capturas estão em `test/e2e/`, que o git ignora, e doze delas foram
enviadas ao board. Só aparecem contas do seed.

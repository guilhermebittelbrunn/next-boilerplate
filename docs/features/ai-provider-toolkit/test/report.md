# QA: ai-provider-toolkit

Nenhum critério falhou. 22 passaram e 7 ficaram sem verificação, todos por falta de infra externa, de outro browser ou de uma passada específica na tela. Há um comportamento de teclado que vale corrigir, sem bloquear (D1).

Critérios e roteiro manual: [`criterios-aceite.md`](criterios-aceite.md). Branch: `feat/ai-provider-toolkit`.

## Gates e testes

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test` (antes dos testes novos) | 30 de 30 tasks, sem cache. api 2890, app 2016, web 502, design-system 311, auth 282, email 260, shared 135, internationalization 74, sdk 48 |
| Suíte de emulador da API (`vitest.emulator.config.mts` apontando para emuladores próprios) | 20 arquivos, 432 testes passando |
| `pnpm check` (com os testes novos) | 1541 arquivos, nenhuma correção |
| Os seis arquivos com casos novos | passando: 70 na API (4 arquivos), 7 no hook do app, 49 no pacote `sdk` inteiro |
| `pnpm turbo run lint typecheck test --continue` (rodada final) | ver "Rodada final" abaixo |
| `next build` da API, sem e com `AI_*` | saída 0 nos dois |

Não rodei `pnpm test` literalmente. A porta 8080 tinha um emulador de outro processo, sem o de Storage, e o `emulator-tests.mjs` recusa essa combinação. Rodei as duas metades separadas, a de emulador com uma cópia temporária da configuração em outras portas, removida no fim. Sem `--force`.

### Rodada final

29 de 30 tasks. A única falha foi um teste de `apps/web` que a feature não toca (`headerSession.test.tsx`, "logado no single"), que não achou o botão do menu com a máquina ocupada. Rodei `pnpm --filter web test` em seguida: 55 arquivos, 502 testes passando. Lint e typecheck passaram em todos os workspaces.

### Casos novos

| Arquivo | Caso |
|---|---|
| `apps/api/__tests__/aiProvider.test.ts` | erro depois do `finish_reason`; `content_filter` antes e depois do texto |
| `apps/api/__tests__/aiGeneration.test.ts` | prazo vencido depois do primeiro texto |
| `apps/api/__tests__/aiGenerationsRoute.test.ts` | saldo curto não conta no teto nem debita |
| `apps/api/__tests__/accountErasure.test.ts` | falha em `aiUsage` com o perfil já apagado |
| `apps/app/__tests__/aiGenerationHook.test.tsx` | novo início ignorado por 500 ms e liberado depois |
| `packages/sdk/__tests__/aiAction.test.ts` | `availability()` |

Todos na faixa barata (mock ou servidor HTTP local). Nenhum teste novo de emulador: o contador `aiUsage` já tinha o `aiUsage.emulator.test.ts`, que passou.

## Verificar no `/test` (lista da revisão)

| # | Veredito | O que foi medido |
|---|---|---|
| 1 | confirmado | `next start`, provedor com 10 s de espera, abort em 2 s: extrato com débito e devolução, saldo 20, conexão do provedor fechada, log `status=cancelled` |
| 2 | confirmado | Um débito, sem devolução; conexão fechada antes do fim. Na tela, texto parcial e "Geração interrompida por você." |
| 3 | confirmado | Três 402 com saldo 0, sem documento em `aiUsage` e sem lançamento no extrato; depois do crédito, 200 |
| 4 | confirmado | Um 200 e um 402, saldo 0, uma chamada no provedor. O contador foi a 2 |
| 5 | confirmado | Socket derrubado depois de `finish_reason: "stop"`: evento `done` |
| 6 | confirmado | Antes do texto, 503 `AI_PROVIDER_FAILED` e devolução; depois, `AI_RESPONSE_INTERRUPTED`, texto e débito mantidos |
| 7 | confirmado | Clique programático 100 ms depois do fim: resposta mantida, nenhuma requisição nova. Clique seguinte, segundos depois: uma requisição |
| 8 | confirmado no Chrome; Firefox e Safari 🔒 | Preflight com `authorization,x-request-role,x-request-user-id,x-role,x-user-id,x-user-role,x-user-timezone`, sem `user-agent`. Texto crescendo de "trecho 4" a "trecho 9" |
| 9 | confirmado | Queda: `interrupted`. Corte: `truncated` e aviso na tela. 500: 503 e devolução, `providerStatus=500`. Sem `usage`: `completed` sem contagem de tokens |
| 10 | confirmado | Marcador no texto, devolvido no corpo do erro 500: 0 ocorrências no log. Chave: 0 ocorrências |
| 11 | confirmado | 200, 200, 429 `AI_DAILY_LIMIT_REACHED`, `Retry-After: 43684`, dois débitos |
| 12 | confirmado | Botão desabilitado, "Você está vendo a conta de outra pessoa, então não é possível gerar.", `POST` 403, envio forçado do formulário sem chamada ao provedor |
| 13 | confirmado | `GET` com `enabled: false`, `POST` 503, tela sem seção, sem campo e sem "Integrações" |
| 14 | confirmado | Os dois builds passam. Em modo produção a API exige `FIREBASE_ADMIN_*`, como antes desta feature; usei uma chave descartável gerada em `/tmp` |
| 15 | confirmado | Navegação dentro do app e recarga: conexão fechada no provedor. Ver a ressalva em "Observações" |
| 16 | confirmado, com D1 | Foco permanece no botão; status "Gerando…", "Resposta concluída.", "Geração interrompida por você."; duplo clique com uma requisição |
| 17 | confirmado | Ver "O que foi visto na tela" |
| 18 | fechado | Casos da tabela acima |

Itens a mais do handoff: o link de cobrança aparece com saldo zero e o provedor não é chamado (confirmado); saldo atualizado na tela logo após parar (🔒, o playground não mostra saldo).

## Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| Suíte de emulador inteira | fechada (432 testes) |
| `maxDuration` e `after()` sem build nem deploy | build fechado; deploy continua aberto |
| Nenhum E2E do fluxo | fora de escopo: exigiria provedor falso no CI |
| `aiProvider`, rota, hook, expurgo, prazo depois do texto, `availability()` | fechadas |
| Seção e grupo do playground só com `enabled: true` | continua aberta como teste automatizado; verificado no navegador |

## Defeitos

**D1. Manter Enter no botão alterna Gerar e Parar** (baixa, não bloqueia)
`apps/app/app/[locale]/(authenticated)/(common)/(pages)/playground/(components)/AiExample.tsx:112-123`

O `onClick` para quando `event.detail <= 1`, e o clique gerado por teclado tem `detail` 0. Repro: foco no botão, seis toques de Enter com 250 ms de intervalo. Resultado medido: três requisições ao provedor, cada uma parada pelo toque seguinte. Com a tecla segurada a repetição é bem mais rápida; isso é inferência, porque o `agent-browser` não reproduz o auto-repeat. Cada início conta no teto diário. Correção possível: ignorar o `keydown` repetido (`event.repeat`) no botão.

## Observações

- No item 4, a requisição recusada na corrida também conta no teto diário. A regra "saldo curto não conta" vale para quem já não tinha saldo na leitura.
- Numa única tentativa, saí da tela por um link para um endereço fora do ar e o provedor terminou o stream. A causa provável é o Chrome manter a página no cache de voltar/avançar, mas não confirmei. O crédito não muda, porque o primeiro texto já tinha chegado.
- O alerta de erro termina com "(Código do erro: <uuid>)". É o padrão do repo.

## O que foi visto na tela

Chrome, 1280×800 e 390×844, app em `next dev`, API em `next start`, provedor falso.

- Ganha a tela a área de resposta, com a ação "Gerar resposta".
- Estados vistos: inicial, recebendo, concluída, cortada, parada, interrompida, falha antes do texto, sem créditos, personificando, desligado.
- Contraste na área de resposta: claro 5,66 (rótulo), 16,57 (texto), 5,62 (nota); escuro 6,91 e 15,36.
- 390 px: sem rolagem horizontal; palavra de 500 caracteres quebra; botão com 36 px de altura; link "Comprar créditos" com 20 px.
- Resposta de 61 parágrafos: a área cresce até 2776 px no celular, sem rolagem própria (atalho registrado no handoff).
- Marcação HTML e Markdown do modelo aparece como texto; nenhum `img` é criado.
- Idiomas: fluxo completo em pt-br; resposta longa e queda em en; sem créditos em es.
- Sem animação no diff, então não há o que medir de `prefers-reduced-motion`.

## Impeccable

`audit` pelo roteiro de `reference/audit.md` e `impeccable detect` nos dois arquivos da tela (resultado `[]`). `critique` não rodou: a mudança é uma seção dentro do playground, que já existia. O `sloplint` rodou só em modo estático (0 FAIL, 2 REFLEX dos estados que o `Button` já traz); o modo renderizado não passa do login.

| Dimensão | Nota | Base |
|---|---|---|
| Acessibilidade | 3 | rótulo, foco, status e alerta presentes; D1 |
| Performance | 4 | sem dependência nova e sem animação |
| Tema | 4 | só tokens; claro e escuro medidos |
| Responsivo | 3 | sem estouro; alvos abaixo de 44 px |
| Integridade | 4 | repete a composição do playground |

Sem P0 nem P1.

### Sugestões de design

- P2: D1.
- P3: link "Comprar créditos" com 20 px de altura. Passa no mínimo de 24 px do WCAG 2.5.8 pela regra de espaçamento, mas fica pequeno no toque.
- P3: resposta longa empurra o botão para fora da tela no celular; uma altura máxima com rolagem resolveria.

## Decisões tomadas sem pergunta

| Decisão | Regra |
|---|---|
| D1 fica como defeito baixo e a etapa fecha como `done` | menor impacto: exige segurar ou repetir Enter, e nenhum critério da spec falha |
| Suíte de emulador em portas próprias, sem tocar na 8080 | instrução da etapa |
| Cobrança ligada com chaves Stripe falsas para medir débito | menor impacto: a rota só lê saldo, nada chama a Stripe |
| `critique` não executado | a regra pede em tela nova ou reformulada |

## Ambiente

Subi e derrubei por PID:

- emuladores Auth 9499, Firestore 8580, Storage 9599 (hub 4480, log 4580, websocket 9580);
- API em `next start`, primeiro em 3602 e depois em 3603 atrás de um proxy em 3602 que registrava o preflight;
- app em `next dev` na 3600;
- provedor falso em 3699;
- sessão `qaaipt` do `agent-browser`.

Conferi as portas depois: todas livres. A 8080 (PID 29249) não era minha e ficou como estava. Não criei `.env` no worktree. Configuração, chave descartável e logs ficaram em `/tmp/qa-aipt`. Sobraram os diretórios `.next` do build.

Dados: só as contas do seed, nos emuladores, que morreram com o processo. Nenhuma conta em projeto real.

## Evidências

Nove prints em `test/e2e/` (ignorado pelo git), enviados ao board: vazio, recebendo, parada e interrompida no claro; interrompida e concluída no escuro; resposta longa em inglês a 390 px; sem créditos em espanhol a 390 px no escuro; personificação.

## Pendências de infra

1. `AI_API_KEY` e `AI_MODEL` (e `AI_BASE_URL`, se não for o AI Gateway) no projeto da API.
2. Orçamento máximo no painel do provedor.
3. Testar `supportsCancellation` num preview (`docs/PRE-PRODUCTION.md`, item 26).
4. `ARCJET_KEY`.
5. Política de privacidade e lista de suboperadores com o provedor escolhido.
6. Opcional: `AI_CREDIT_COST` e `AI_DAILY_LIMIT`.

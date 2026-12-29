# Revisão: ai-provider-toolkit

Nada bloqueia a etapa de teste. A revisão corrigiu cinco defeitos, todos de comportamento em falha ou corrida. Os testes
unitários dos workspaces tocados passaram depois das correções; nenhum caso novo cobre as regras corrigidas.

- **Escopo:** `git diff origin/main...HEAD`, 55 arquivos, mais as correções no working tree.
- **Branch:** `feat/ai-provider-toolkit`, reutilizada, nomeada pelo board, base `main`. O nome passa no regex do padrão.
- **Corte de MVP:** os seis itens da spec estão no código. A única divergência é a já registrada no plano: `fetch` nativo
  no lugar do AI SDK.
- **Método:** leitura do diff, `/code-review`, `security-audit` em modo de orientação, `web-design-guidelines` e o
  `sloplint` estático. O produto não foi executado.

## Achados

| Sev. | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `apps/api/app/(routes)/ai/generations/route.ts:60-66` | Quem estava sem saldo gastava o teto diário em recusas 402. Depois de comprar créditos, recebia 429 até o dia UTC seguinte. | corrigido |
| 🟡 | `apps/api/(shared)/lib/ai-provider.ts:122` | Se a conexão caísse, vencesse o prazo ou viesse um chunk inválido depois do `finish_reason`, a resposta completa era mostrada como interrompida. | corrigido |
| 🟡 | `apps/api/(shared)/lib/ai-provider.ts:71` | Resposta barrada por `content_filter` no meio aparecia como "Resposta concluída". | corrigido |
| 🟡 | `useAiGeneration.tsx:41-46` (playground) | O botão Parar vira Gerar no instante em que a resposta termina. Um clique atrasado em Parar apagava a resposta e pagava outra geração. | corrigido |
| 🟡 | `apps/api/(shared)/lib/account-erasure.ts:251-256` | Uma falha ao apagar `aiUsage` impedia `purgeProfile`. A conta de login saía e o perfil com dados pessoais ficava. | corrigido |
| 🟡 | `apps/api/vercel.json` | Na Vercel, sem `supportsCancellation`, parar antes do primeiro texto pode ser cobrado. | mantido: decisão 15 do plano, `PRE-PRODUCTION.md` item 26 |
| 🟢 | `packages/shared/utils/helpers/serverSentEvents.ts:32` | O buffer de uma linha sem quebra não tem limite de tamanho. | mantido: a origem é o provedor que o operador configurou ou a própria API, e a leitura na API termina em 60 s |
| 🟢 | `apps/api/(shared)/lib/ai-base-url.ts:16-20` | URL com `?query` ou `usuario:senha@` passa na validação e falha em toda chamada. O log mostra só `status=failed`. | mantido: falha fechada, sem vazar a chave |
| 🟢 | `AiExample.tsx:109-128` | Segurar Enter no botão pode alternar Gerar e Parar pela repetição do teclado. | vai para o `/test` |

## Correções aplicadas

- `apps/api/app/(routes)/ai/generations/route.ts`: lê o saldo antes de contar a tentativa. O débito em transação continua
  decidindo quando há concorrência. Com cobrança ligada, custa uma leitura a mais por geração.
- `apps/api/(shared)/lib/ai-provider.ts`: um erro depois do `finish_reason` encerra a resposta como concluída, com o
  `usage` que já tiver chegado. `content_filter` passa a ser falha: antes do texto devolve o crédito com
  `AI_PROVIDER_FAILED`; depois, mantém o débito e avisa com `AI_RESPONSE_INTERRUPTED`.
- `apps/api/(shared)/lib/account-erasure.ts`: `aiUsage` sai depois do perfil.
- `useAiGeneration.tsx`: ignora um novo início por 500 ms depois que a geração termina ou falha sozinha. Parar e gerar de
  novo continua imediato.
- `docs/SETUP.md` e `docs/PAYMENTS.md`: regras de teto e de débito atualizadas.

Dois testes foram ajustados, sem caso novo: `accountErasure.test.ts` (nova ordem do expurgo; saiu a asserção que exigia
`aiUsage` antes do perfil) e `aiGenerationsRoute.test.ts` (mock de `getBalance`).

## Raio de impacto

- `packages/sdk/src/client/base.ts`: `request` não mudou. `requestStream` é novo e só `AiActions` o usa. O `Client` ganhou
  `ai`, então `apps/web` carrega o recurso sem usar.
- `requestStream` usa a mesma instância do axios: cabeçalhos, interceptors e `validateStatus` são os mesmos. O adaptador
  `fetch` usa `credentials: "same-origin"`, equivalente ao XHR sem `withCredentials`. Não há renovação de token em 401 em
  nenhum dos dois caminhos.
- `setInterceptorError` não tem chamador. Se alguém o registrar, o corpo do 401 de uma requisição em stream chega a ele
  ainda sem ler.
- `packages/shared`: `LogScope` ganhou `ai` e há um helper novo. Nenhum consumidor existente é afetado.
- `apps/api/proxy.ts`: só o caminho novo muda de orçamento.

## Segurança

Nenhuma falha confirmada nas fronteiras tocadas:

- A chave vai só para o host configurado, com `redirect: "error"`. Não aparece em log nem em resposta.
- O corpo de erro do provedor é descartado. O log leva modelo, tokens, duração, `requestId` e status.
- O contador usa o id do perfil resolvido no guard; nada do corpo escolhe a pessoa. Personificação é recusada antes de
  contar ou debitar.
- O teto é lido e gravado na mesma transação.
- O texto do modelo é renderizado como texto puro.
- `aiUsage` sai na exclusão da conta. Fica fora da exportação por decisão do plano, registrada em `ROPA.md`.

## Interface

- `sloplint` refeito em `AiExample.tsx` e `page.tsx`: 0 FAIL, 2 REFLEX e 0 WARN em cada. Os REFLEX são do estado que o
  `Button` do design system já traz.
- O par `muted-foreground` sobre `muted` tem teste de contraste no design system. A área da resposta usa `bg-muted/50`,
  que o teste não mede.
- O handoff responde o gate de seis perguntas e lista as skills de design.

## Verificar no `/test`

Os casos de provedor precisam de um provedor falso fora do repositório, em `AI_BASE_URL=http://localhost:<porta>/v1`.

| # | O quê | Repro |
|---|---|---|
| 1 | Parar antes do primeiro texto estorna | `build` e `start` da API, provedor que demora 10 s, parar, conferir saldo, par débito e devolução no extrato e conexão fechada no provedor |
| 2 | Parar no meio mantém o débito e corta o provedor | Provedor em conta-gotas, parar depois do primeiro trecho, conferir um débito e o socket fechado |
| 3 | Saldo zero não gasta o teto | `AI_CREDIT_COST=1`, `AI_DAILY_LIMIT=2`, saldo 0: três recusas 402, creditar, gerar. Esperado: 200, sem `aiUsage` antes da primeira geração |
| 4 | Saldo para uma, duas requisições simultâneas | Dois `POST` em paralelo com saldo 1. Esperado: um 200, um 402, saldo 0, uma chamada no provedor |
| 5 | Cauda perdida depois do `finish_reason` | Provedor manda texto e `finish_reason: "stop"` e derruba o socket. Esperado: "Resposta concluída" |
| 6 | `content_filter` antes e depois do texto | Antes: 503 e estorno. Depois: aviso de interrompida, texto mantido e débito mantido |
| 7 | Clique em Parar no instante do fim | Provedor que termina em tempo conhecido, clicar até 500 ms depois. Esperado: resposta mantida e nenhuma requisição nova. Depois de 500 ms, gerar funciona |
| 8 | Stream no navegador e preflight | Aba de rede em Chrome e em Firefox ou Safari: `Access-Control-Request-Headers` sem `user-agent` e texto crescendo |
| 9 | Queda no meio, corte por tamanho, 500 e falta de `usage` | Variar o provedor falso e conferir tela e linha `[ai] generation` |
| 10 | Log sem conteúdo | Enviar um marcador no texto, fazer o provedor devolvê-lo no erro e buscar os dois no stdout |
| 11 | Teto diário | `AI_DAILY_LIMIT=2`, terceira geração com 429 `AI_DAILY_LIMIT_REACHED` e `Retry-After` |
| 12 | Personificação | Botão desabilitado, nota de leitura e `POST` direto com 403 |
| 13 | Recurso desligado | Sem as variáveis: `playground` sem seção e sem item de navegação, `GET` com `enabled: false`, `POST` com 503 |
| 14 | Build | `next build` da API com e sem as variáveis de IA |
| 15 | Sair da página durante a geração | Navegar e conferir a conexão fechada no provedor |
| 16 | Teclado e leitor de tela | Foco no botão ao alternar, status anunciado, clique duplo com uma requisição e Enter segurado |
| 17 | Aparência | Claro, escuro, 390 px, três idiomas, palavra de 500 caracteres, resposta longa e contraste sobre `bg-muted/50` |
| 18 | Regras corrigidas sem teste | Escrever os casos listados em "Lacunas de teste", novas |

Não dá para medir localmente: cancelamento na Vercel, provedor real e bloqueio do Arcjet.

## Lacunas de teste

Herdadas do handoff:

| Lacuna | Situação |
|---|---|
| Suíte de emulador inteira | continua aberta: CI ou porta 8080 livre |
| `maxDuration` e `after()` sem build nem deploy | continua aberta: item 14 acima e preview. A documentação da Vercel, lida em 2026-12-23, permite 300 s em todos os planos com Fluid, então 90 s cabe |
| Nenhum E2E do fluxo | fora de escopo: exigiria provedor falso no CI |

Novas:

- `aiProvider.test.ts`: erro depois do `finish_reason`; `content_filter` antes e depois do texto.
- `aiGenerationsRoute.test.ts`: saldo insuficiente responde 402 sem chamar `consume` nem `debit`.
- `aiGenerationHook.test.tsx`: início ignorado nos 500 ms seguintes ao fim e liberado depois.
- `accountErasure.test.ts`: falha em `aiUsage` com o perfil já apagado.
- `playground`: seção e grupo de navegação presentes só com `enabled: true`. `AiActions.availability()` também não tem
  teste.
- `aiGeneration.test.ts`: prazo vencido depois do primeiro texto.

## Decisões

| Decisão | Regra | Produto |
|---|---|---|
| Recusa por falta de saldo não conta no teto diário. O teto continua antes do débito. | `repo_pattern` (`entity` confere o saldo antes do teto do plano) | sim |
| Tentativa que chegou ao provedor e foi estornada continua contando | plano, decisão 6 | sim |
| Resposta barrada pelo filtro do provedor é interrupção, com a regra de débito já existente | `least_impact` | sim |
| Erro depois do `finish_reason` não invalida a resposta | `spec` (só falha antes da resposta devolve, e aqui ela está inteira) | não |
| Novo início ignorado por 500 ms após o fim | `least_impact` | não |
| `aiUsage` apagado depois do perfil | `least_impact` | não |

Nenhuma decisão ficou em aberto.

## Fora do escopo

- `apps/api/(shared)/lib/account-erasure.ts:252`: o token de descadastro sai antes do perfil e tem o mesmo problema de
  ordem. Já estava em `main`.
- Referências de linha para `apps/api/proxy.ts` em `INCIDENT-RESPONSE.md`, `ROPA.md`, `SECURITY.md` e `SUBPROCESSORS.md`
  apontam para linhas erradas. Já estavam erradas em `main`.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1541 arquivos, nenhuma correção (antes e depois) |
| `typecheck` em `api`, `app`, `@repo/sdk`, `@repo/shared`, `@repo/internationalization` | saída 0 em todos (antes e depois) |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes passando. Não repetido: as correções não tocam i18n |
| `pnpm --filter api test` | 188 arquivos, 2890 testes passando, depois das correções |
| `pnpm --filter app test` | 224 arquivos, 2016 testes passando, depois das correções |
| `pnpm --filter @repo/sdk test` e `@repo/shared test` | 48 e 135 testes passando |
| `build`, `test:emulator` e E2E | não rodados nesta etapa |

## Plano de commits

1. `fix(api): judge an ai answer by its finish reason`
   - `apps/api/(shared)/lib/ai-provider.ts`
2. `fix(api): check the balance before counting an ai attempt`
   - `apps/api/app/(routes)/ai/generations/route.ts`
   - `apps/api/__tests__/aiGenerationsRoute.test.ts`
3. `fix(api): erase the profile before the ai usage counter`
   - `apps/api/(shared)/lib/account-erasure.ts`
   - `apps/api/__tests__/accountErasure.test.ts`
4. `fix(app): ignore a restart right after an ai answer ends`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/playground/(hooks)/useAiGeneration.tsx`
5. `docs: update ai daily limit and debit rules`
   - `docs/SETUP.md`
   - `docs/PAYMENTS.md`
6. `docs(features): ai-provider-toolkit`
   - `docs/features/ai-provider-toolkit/review/review.md`
   - `docs/features/ai-provider-toolkit/STATE.md`

Título de PR sugerido: `feat: add optional ai generation toolkit`.

## Commits realizados

Enviados ao remoto na branch `feat/ai-provider-toolkit`, junto com o commit `docs(features): ai-provider-toolkit`.

- `83a2706c` fix(api): judge an ai answer by its finish reason
- `6b1101d0` fix(api): check the balance before counting an ai attempt
- `659e7702` fix(api): erase the profile before the ai usage counter
- `eded9206` fix(app): ignore a restart right after an ai answer ends
- `d0b1f294` docs: update ai daily limit and debit rules

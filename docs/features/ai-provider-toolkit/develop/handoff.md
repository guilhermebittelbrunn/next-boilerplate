# Handoff: ai-provider-toolkit

Base opcional de IA generativa. Sem `AI_API_KEY` e `AI_MODEL` o recurso fica desligado. Nenhuma dependência nova, lockfile e `apps/api/vercel.json` sem mudança. Nada foi commitado nem preparado no índice.

## Blueprint para arquivos

`APP` abaixo é `apps/app/app/[locale]/(authenticated)/(common)/(pages)/playground`.

| Parte | Arquivos |
|-------|----------|
| Leitor de SSE e escopo de log | `packages/shared/utils/helpers/{serverSentEvents,index,log}.ts`, `packages/shared/__tests__/serverSentEvents.test.ts` |
| Contrato e transporte | `packages/sdk/src/types/ai/{ai,index}.ts`, `types/index.ts`, `actions/ai/action.ts`, `client/{base,index}.ts`, `__tests__/aiAction.test.ts` |
| Configuração e provedor | `apps/api/env.ts`, `.env.example`, `instrumentation.ts`, `(shared)/lib/{ai-base-url,ai-config,ai-provider}.ts`, testes `aiConfig`, `aiProvider`, `instrumentation` |
| Teto diário e expurgo | `(shared)/mappers/ai-usage.mapper.ts`, `(shared)/repositories/ai-usage.repository.ts`, `(shared)/lib/account-erasure.ts`, testes `accountErasure` e `aiUsage.emulator` |
| Rota e rate limit | `app/(routes)/ai/generations/route.ts`, `(shared)/lib/ai-generation.ts`, `(shared)/validation/ai.schema.ts`, `proxy.ts`, testes `aiGeneration`, `aiGenerationsRoute`, `corsOrigin` |
| Exemplo no app | `APP/page.tsx`, `APP/(components)/AiExample.tsx`, `APP/(hooks)/{useAiGeneration,useFindAiAvailability}.tsx`, `APP/(validations)/aiExampleFormSchema.ts`, `shared/lib/queryKeys.ts`, testes `aiExample` e `aiGenerationHook` |
| i18n | `translations/apps/app/pages/common/{playground,account}.ts`, `translations/packages/shared/utils.ts` |
| Documentos | `docs/{SETUP,PAYMENTS,SECURITY,SUBPROCESSORS,ROPA,PRE-PRODUCTION,INCIDENT-RESPONSE}.md` |

## Contrato

- `AiActions.availability()` faz `GET /ai/generations`. `AiActions.generate(body, { signal, onText })` faz o `POST` e lê o stream. Os dois consumidores estão no playground do app.
- Tipos novos: `AiAvailabilityDTO`, `AiGenerationRequest`, `AiGenerationEvent`, `AiGenerationOptions`, `AiGenerationOutcome`, além de `AI_PROMPT_MAX_LENGTH` (4000) e `AI_RESPONSE_INTERRUPTED`.
- `client/base.ts` ganhou `requestStream` (adapter `fetch`, sem `User-Agent`) e `restoreJsonErrorBody`, que devolve o `error.code` quando o erro chega numa request em modo stream. O `request` existente não mudou de assinatura.
- O `POST` passa por guard, configuração (503), Zod, teto diário (429 com `Retry-After`), `chargeCredits` com razão `aiGeneration` (402) e provedor (503). O SDK só resolve a cobrança depois do primeiro texto, então falha antes disso estorna.

## Códigos de erro novos

`AI_NOT_CONFIGURED`, `AI_PROVIDER_FAILED`, `AI_DAILY_LIMIT_REACHED` e `AI_RESPONSE_INTERRUPTED`, nos três idiomas em `apiErrors`. A razão de extrato `aiGeneration` entrou nos três idiomas em `account.ts`.

## Desvios do plano

- `ai-base-url.ts` é arquivo a mais: o `instrumentation.ts` valida a URL sem importar `@/env`.
- Tipos do SDK em `ai/ai.ts` mais `ai/index.ts`, como os outros recursos.
- Um botão só para Gerar e Parar, para o foco não se perder na troca. O segundo clique de um clique duplo é ignorado (`event.detail > 1`).
- O `catch` da rota só trata `AiProviderError`, porque `openAiGeneration` converte para ele toda falha anterior ao texto.
- `SECURITY.md` recebeu também `/waitlist`, `/waitlist/leave` e `/email-preferences/unsubscribe`, que faltavam na lista de rate limit estrito.

## Decisões tomadas nesta etapa

As decisões da seção 11 do plano foram mantidas. As novas:

| Decisão | Tipo | Regra usada |
|---------|------|-------------|
| Seção de IA no fim do playground e grupo "Integrações" por último na navegação, só com o recurso ligado | produto, visível | menor impacto |
| Textos novos da tela nos três idiomas (ex.: "Gerar resposta", "Parar geração", "Integrações") | produto, nome visível | padrão do repo (verbo e objeto, `DESIGN.md`) |
| Um botão alternando entre Gerar e Parar | técnica | menor impacto |
| `ai-base-url.ts` separado | técnica | menor impacto |

## Atalhos deliberados

- `readServerSentData` separa linhas por LF e CRLF. CR sozinho não é reconhecido. Rever se algum provedor usar CR.
- Ao parar, o app invalida o saldo na hora e pode buscar antes de a API gravar o estorno. O número fica velho até a próxima busca. Se incomodar, invalidar de novo com atraso.
- A área de resposta não tem altura máxima.
- Sem o arquivo de prévia dos oito estados que a `hallmark` emite no escopo de componente: o `DESIGN.md` é o sistema travado.

## Hallmark

- Escopo: componente dentro de tela de app. Sistema: `docs/DESIGN.md`, travado. Sem sorteio de tema, scaffold, `tokens.css`, carimbo ou log.
- O que ganha a tela: a área de resposta e a ação primária "Gerar resposta".
- Estados: inicial, esperando, recebendo, concluída, cortada, parada, interrompida, falha antes do texto, sem créditos, personificando. Nenhuma animação.
- `sloplint` estático em `AiExample.tsx` (`--scope component`) e `page.tsx` (`--scope app`): 0 FAIL, 2 REFLEX e 0 WARN em cada. O único FAIL (26a, link de cobrança sem `:focus-visible`) foi corrigido. Os REFLEX (26b, `:active` e `:disabled`) ficam dispensados: o `Button` do design system já traz `pressable`, anel de foco e estilo de desabilitado.

## Skills de design

| Skill | O que mudou ou por que ficou de fora |
|-------|--------------------------------------|
| `hallmark` | Anel de foco no link de cobrança |
| `web-design-guidelines` (regras lidas do arquivo) | `aria-hidden` no ícone do erro e `autoComplete="off"` no campo |
| `break-ui` (lida, aplicada só por leitura de código) | `break-words`, `min-w-0` e `max-h-60` no textarea. Sem tela renderizada |
| `thinkui-anti-slop` | Gate abaixo |
| `emil-design-eng` (só as regras de press) | Nada: o `Button` já é pressionável |
| `anti-ui-slop` (só o começo, sem os playbooks) | Nada |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | Puladas: a direção veio da seção 5.2 do plano e a seção repete a composição do playground |
| Skills de movimento | Puladas: não há animação no diff |
| `ask-sonner`, `pick-ui-library` | Puladas: sem toast e sem biblioteca nova |
| `mobile-native` | Não rodada. Conferir 390 px no `/test` |
| `vercel-react-best-practices` | Não invocada |

Gate da seção 5 do `DESIGN.md`:

1. Específico: é o exemplo do boilerplate dentro do playground (leitura do plano).
2. Evidência: ThinkUI e Uizze pulados, sem chave.
3. Estados: cobertos por `aiExample.test.tsx` e `aiGenerationHook.test.tsx` em jsdom. Nenhum foi visto renderizado.
4. Conteúdo: sem nome ou número inventado (leitura dos dicionários).
5. Hierarquia: a resposta e a ação "Gerar resposta" (leitura do código).
6. Limites: nada foi aberto num browser.

Também não invoquei `/new-api-route`, `/i18n-sync` e `/write-tests`. Segui os padrões do repo direto.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck test` | 30 de 30 tasks. A rodada sem cache levou 4min24s |
| Testes nessa rodada | api 2890 (188 arquivos), app 2016 (224), web 502 (55), sdk 48 (8), shared 135 (9), internationalization 74 (8), todos passando |
| `pnpm check` | 1541 arquivos, nenhuma correção |
| `aiUsage.emulator.test.ts` | 3 de 3, num emulador de Firestore próprio em outra porta, com JDK 21 |

A suíte `pnpm --filter api test:emulator` inteira não rodou: a porta 8080 já tinha um emulador que não era meu, sem o de Storage, e não mexi nele. `next build` não rodou. Não fiz smoke: nenhum servidor foi subido.

Testes existentes que mudaram, só com casos e mocks a mais: `accountErasure` (ordem do expurgo agora inclui `aiUsage` antes de `profile`), `corsOrigin` e `instrumentation`.

## A verificar no `/test`

Nada disto foi medido com o produto rodando. Para os casos de provedor, subir um provedor falso fora do repositório e apontar `AI_BASE_URL=http://localhost:<porta>/v1`.

| O quê | Repro sugerido |
|-------|----------------|
| Stream no browser e preflight sem `user-agent` em `Access-Control-Request-Headers` | Gerar em Chrome e Firefox ou Safari e olhar a aba de rede |
| Parar antes do primeiro texto estorna | Provedor falso lento, `next start`, parar e conferir saldo e extrato |
| Parar no meio mantém o débito | Provedor falso em conta-gotas, parar depois do primeiro trecho |
| Saldo atualizado logo após parar | Olhar o saldo sem recarregar |
| Saldo zero mostra o link de cobrança e o provedor não é chamado | Log do provedor falso |
| Falha, queda no meio, resposta cortada e resposta sem `usage` | Variar o provedor falso |
| Teto diário | `AI_DAILY_LIMIT=2`, terceira geração devolve 429 com `Retry-After` |
| Personificação | Botão desabilitado e aviso de somente leitura |
| Recurso desligado | Playground igual ao de hoje e API respondendo o código esperado |
| Sair da página fecha a conexão no provedor | Navegar durante a geração e olhar o log do provedor falso |
| Light, dark, 390 px, três idiomas | Incluir palavra de 500 caracteres e resposta longa |
| Leitor de tela e foco | Anúncio de status e foco no botão ao trocar Gerar por Parar |
| Clique duplo em Gerar | Uma request só |
| `impeccable audit` no `/playground` | Previsto no plano |

Não dá para observar localmente: cancelamento na Vercel, provedor real e bloqueio do Arcjet.

## Lacunas de teste

- A suíte de emulador completa (inclui `accountErasureStorage.emulator.test.ts`) fica para o CI ou para uma porta 8080 livre.
- `maxDuration` e `after()` da rota não passaram por build nem por deploy.
- Nenhum E2E cobre o fluxo.

## Pendências de infra

1. Criar a chave no provedor e definir `AI_API_KEY` e `AI_MODEL` no projeto da API na Vercel, mais `AI_BASE_URL` se não for o AI Gateway.
2. Configurar um orçamento máximo no painel do provedor.
3. Testar o trecho `supportsCancellation` num deploy de preview (`docs/PRE-PRODUCTION.md`, item 26).
4. Definir `ARCJET_KEY`.
5. Atualizar a política de privacidade e a lista de suboperadores com o provedor escolhido.
6. Opcional: `AI_CREDIT_COST` (com billing ligado) e `AI_DAILY_LIMIT`.

Nenhum índice nem regra do Firestore para publicar.

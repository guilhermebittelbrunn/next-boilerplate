# Relatório de QA: chaves de recurso ligadas pelo admin (2ª rodada)

Passada de 2026-12-23 na branch `feat/runtime-feature-flags`, depois do retrabalho, com `api`, `app` e emuladores próprios.

**Veredito: aprovado.** O defeito P2 da 1ª rodada (pessoa escolhida e não adicionada ficava de fora com "Chave salva.") não se reproduz. O aviso do `Select` sumiu da tela de chaves. Não há P0, P1 nem P2 aberto. Dos 20 critérios, 19 passaram e 1 não foi verificado (várias instâncias da API).

## Observações (nenhuma bloqueia)

| Severidade | Onde | O que foi visto |
|---|---|---|
| P3 | `FeatureFlagForm.tsx` (`fieldset disabled` e `Footer` com `isLoading`) | Depois de salvar, o foco cai no `body`. O botão que tinha o foco é desabilitado durante o envio, o mesmo mecanismo do botão com `loading` do design system |
| P3 | lista de contas em `/admin/feature-flags` | `impeccable detect` aponta "card dentro de card" na lista com borda dentro da seção |
| a observar | servidor de desenvolvimento do `app` | Depois de reiniciar o `next dev` reaproveitando `.next/dev`, toda carga de `/admin/feature-flags` registrou `RangeError: Maximum call stack size exceeded` no SSR e caiu para renderização no cliente. As outras telas do admin não. Apagando `.next/dev` o erro sumiu (3 cargas), e no build de produção não ocorreu (log sem o erro, HTML do servidor com o conteúdo). A causa não foi identificada |
| fora do diff | seletor de personificação | Em desenvolvimento, o console mostra o aviso de controlado e não controlado do Radix. `PanelNavbarControls` passa `undefined` |
| fora do diff | erro inesperado da API | A tela mostra "500 - Internal Server Error" quando o código do erro não está em `apiErrors` |

A 1ª rodada registrou `ERR_TOO_MANY_REDIRECTS` no admin com a API parada. Não remedi: desta vez a falha da listagem foi simulada por um proxy que devolvia 500 só nessa rota.

## Itens de "Verificar no /test" (2ª revisão)

| # | Item | Veredito e medição |
|---|---|---|
| 1 | Critério reprovado com o `Select` real | **confirmado**. Sem `PUT`, mensagem de escolha pendente e foco no seletor. Depois de "Adicionar" e "Salvar", `PUT` 200 e a pessoa vê a seção |
| 2 | Limpar e escolher de novo | **confirmado**, com clique e com busca mais Enter |
| 3 | Troca de modo | **confirmado**. O nome continua no seletor; salvar em "Desligada" envia `{"mode":"off"}` |
| 4 | Sair com escolha pendente | **confirmado**. Aparece "Sair sem salvar?"; depois de limpar, não aparece |
| 5 | Console da tela de chaves | **confirmado** em desenvolvimento: nenhum aviso de controlado ao escolher, limpar e adicionar |
| 6 | Regressão do `Select` | **confirmado** o comportamento em entidade (criar e editar), filtros da auditoria e personificação. Parte foi medida no build de produção, que não emite avisos do React |
| 7 | Layout da linha do seletor | **confirmado**. Em 390 px os três controles empilham com 318 px; em 1440 px ficam na mesma linha |
| 8 | 100 contas | **confirmado**. "Adicionar" desabilitado, envio recusado com escolha pendente, "Limpar escolha" libera |
| 9 | Texto em es | **confirmado** |
| 10 | `impeccable audit` e `critique` | **rodaram**, ver abaixo |

## "A verificar" do handoff e itens da 1ª revisão

| Item | Veredito |
|---|---|
| Transação do `save` no Firestore | confirmado no emulador: três modos, `createdAt` estável, `updatedAt` igual quando nada muda |
| Prazo de um minuto | confirmado com uma instância (29 s, 38 s e 20 s na aba; cerca de 1 s na API). Várias instâncias: 🔒 |
| Liberação por organização | confirmado |
| Prefetch e `loading.tsx` | confirmado: esqueleto na navegação interna e HTML do servidor com o conteúdo no build de produção |
| Foco depois de "Adicionar" e "Remover" | confirmado |
| E-mail longo e rolagem com 100 contas | confirmado |
| Alvo de toque do "Remover" | confirmado: 32 px visíveis e 44 px de área em ponteiro grosso (Playwright emulando Pixel 7) |
| Correção do erro ao adicionar | confirmado |
| Correção do cache | confirmado pelo teste do hook; medição no browser só na 1ª rodada |
| API sem responder | confirmado no painel comum e na tela do admin |
| Personificação | confirmado |

## Impeccable

`context` pediu a escolha do alvo e o contrato usado foi `docs/DESIGN.md`. O repo não tem `PRODUCT.md`. Nenhum arquivo de snapshot foi gravado. `critique` rodou num só contexto, sem subagentes (modo degradado que a própria skill prevê para execução delegada).

| Dimensão | `/admin/feature-flags` | Seção do playground |
|---|---|---|
| Acessibilidade | 3 (foco perdido ao salvar) | 4 |
| Performance | 3 (até 200 leituras por chave cheia, atalho registrado no handoff) | 4 |
| Tema | 4 | 4 |
| Responsivo | 4 | 3 (botão com 36 px, padrão do design system) |
| Integridade | 4 | 4 |
| Total | 18/20 | 19/20 |

Heurísticas de Nielsen para a tela nova: 34/40. As notas mais baixas são atalhos para quem usa muito (2) e ajuda, recuperação de erro e estado do sistema (3 cada). O que vence a tela é o modo marcado de cada chave.

Detector: na tela de chaves, `overused-font` (Geist é a fonte do contrato, falso positivo) e `nested-cards` (P3 acima). Na tela do playground os `nested-cards` vêm das seções que já existiam. `sloplint` sem renderização: 2 `FAIL` e 4 `REFLEX`, os mesmos do handoff; o anel de foco foi visto na tela, o que derruba o 26a.

Outras lentes: não há animação no diff (nenhum `animationName` no formulário), então `animation-performance` e `review-animations` não se aplicam. `apps/web` não foi tocada.

## Testes

| Comando | Resultado |
|---|---|
| `pnpm test` (raiz) | falhou só em `api#test:emulator`: "must be either both running or both stopped" (8080 ocupada por outra sessão, 9199 livre). O turbo interrompeu o restante |
| `pnpm turbo run lint typecheck test --continue` | 30 de 30, antes e depois dos testes novos |
| suíte de emulador da `api`, com cópia temporária da configuração nas portas 8180 e 9299 | 19 arquivos, 429 testes |
| `app` (`vitest run`) e `tsc --noEmit` | 228 arquivos, 2026 testes; sem erro de tipo |
| `api` | 190 arquivos, 2883 testes |
| `design-system`, `sdk`, `internationalization` | 312, 45 e 74 testes |
| `pnpm check` | 1557 arquivos, sem erro |

### Testes novos (faixa barata)

- `apps/app/__tests__/featureFlagSection.test.tsx`: a seção diz que a rota respondeu e avisa com o texto de `FEATURE_DISABLED` quando a API recusa.
- `apps/app/__tests__/featureFlagsClient.test.tsx`: a pessoa escolhida continua no campo quando o admin passa por outro modo.

Nenhum teste de faixa cara foi criado. A transação do `save` foi conferida no emulador e as rotas já têm teste com mock.

### Lacunas herdadas

| Lacuna | Situação |
|---|---|
| Hook `useUpdateFeatureFlag` | fechada |
| Mensagem some ao adicionar ou limpar | fechada |
| `FeatureFlagSection` | fechada nesta rodada |
| Escolha pendente ao trocar de modo | fechada nesta rodada |
| `useListFeatureFlags` | aberta, prioridade baixa: é um `useQuery` sem regra própria; a tela foi medida no browser |
| `page.tsx` do admin | aberta, prioridade baixa: segue o padrão das outras páginas |
| Campo de contas com o `Select` real, incluindo o `""` ao limpar | aberta como teste automatizado; medido no browser |
| Repositório com emulador | fora de escopo como teste automatizado; coberto à mão |

## Ambiente

Subidos por esta passada, no projeto demo: emuladores `auth` (9399), `firestore` (8180) e `storage` (9299), com hub 4420 e logging 4520; `api` (3122); `app` (3120, primeiro `next dev` e depois `next build` com `next start`); e um proxy temporário (3124) para simular falha, lista vazia e lentidão. Todos derrubados e portas conferidas como livres. A 8080, de outra sessão, não foi tocada. Apaguei a configuração temporária, o proxy e o `apps/app/.next`.

Contas só no emulador, que morreram com ele: as do seed, 100 contas `qa-ff-*@example.com` e `qa-runtime-feature-flags-*@example.com`. Nenhum projeto Firebase real.

Os prints ficam em `test/e2e/`, fora do git. Foram enviados 9 ao board: admin (claro, escuro, 390 px em es e em pt-br, erro de carga) e playground (claro, escuro, 390 px claro e escuro).

Pendências de infraestrutura: nenhuma.

# Relatório de teste: enviar ao navegador só o idioma e o app em uso

Segunda rodada, em `afcfd39c`, depois do retrabalho. O defeito da primeira rodada está corrigido: nos apps `app` e
`web`, o nome de produto longo na tela `global-error` sem textos quebra linha e não passa da largura em 390 nem em
320 px. Os 18 critérios estão aprovados.

## Verificar no `/test` (lista da revisão)

| # | Veredito | Medição |
|---|----------|---------|
| 1 | confirmado | "Plataforma de Agendamentos Inteligentes do Brasil" em 390 px: link em x = 24 com 342 px de largura e 63 px de altura, 2 linhas, `text-align: center`, `scrollWidth` 390. Em 320 px: 272 px, 2 linhas, `scrollWidth` 320 |
| 2 | confirmado | 60 letras sem espaço: 342 px e 2 linhas em 390; 272 px, 86 px de altura e 3 linhas em 320. Sem rolagem horizontal |
| 3 | confirmado | Nome padrão (`next-boilerplate`): 164 x 44 px, 1 linha |
| 4 | confirmado | Tab leva ao link, `:focus-visible` verdadeiro, anel de 3 px nos dois temas; no print com duas linhas o anel aparece inteiro |
| 5 | confirmado | Cartão com textos: link "início" com 294 x 44 px em 390, 224 px em 320, 1 linha, sem rolagem |
| 6 | confirmado | Em `HEAD`, antes dos testes novos: app 2017 e web 509 passam |

Os valores valem igualmente para `app` e `web`, em claro e escuro. Em 1280 px os três nomes ficam em uma linha
(164, 414 e 537 px). O link traz `translate="no"`; o do cartão não muda.

Em `en` e `es`, a 390 px, o cartão mostra os textos do idioma, `lang` e `href` corretos e `scrollWidth` 390. Com a
busca abortada, aparece "500" e o nome do produto com `lang` do idioma.

Como forcei a tela: um worktree temporário em `/tmp` com um componente de cliente que lança erro durante o render do
root layout, antes do `LocaleProvider` (ramo sem textos) ou dentro dele (cartão), e um build de produção por nome de
produto. O erro nasce no navegador; a revisão sugeria um `throw` no próprio layout. A tela medida é a mesma, porque o
`global-error` substitui o root layout. No `agent-browser`, o padrão `**/api/dictionary/**` não interceptou o pedido;
a URL exata interceptou.

## Itens "A verificar" do handoff

Os três do retrabalho são os itens 1 a 3 acima, todos confirmados. Dos onze anteriores:

| Item | Veredito | Rodada |
|------|----------|--------|
| 1. Troca no painel logado | confirmado: menu lateral, título, breadcrumb e `lang` mudam no mesmo documento | segunda (menu da conta e banner de cookies na primeira) |
| 2. Preferências e onboarding | confirmado | primeira no navegador |
| 3. Rota de textos bloqueada | confirmado: carga completa em `/en` | segunda |
| 4. Voltar e Avançar | confirmado | primeira |
| 5. Toast de erro da API | confirmado | primeira |
| 6. `global-error` | confirmado | segunda |
| 7. 404 | confirmado | primeira |
| 8. Impersonação e troca de painel | confirmado | primeira |
| 9. Layout `single` | confirmado | primeira |
| 10. Bytes na rede e RSC | confirmado | primeira |
| 11. Console sem erro | confirmado no dashboard e na landing | segunda |

Impossível de medir sem infra externa: `ETag` e cache das rotas de texto na Vercel. No `next start`, `app` e `web`
respondem 200 com `cache-control: s-maxage=31536000` em `pt-br`, `en` e `es`, sem `ETag`, e 404 em `fr`.

## Critérios de aceite

O status por item está em [`criterios-aceite.md`](criterios-aceite.md): 18 ✅, 0 ❌, 0 🔒.

Medidos agora: 3, 4, 5, 6, 11 e 12, mais o "depois" do 16 e a ausência de espanhol nos `.js` da home (critério 1). O
restante vem da primeira rodada, sobre o código de `f6727493`. Desde então, em `apps/` e `packages/`, mudaram os dois
`global-error.tsx` e arquivos de teste.

- Landing: o seletor leva a `/es` e a `/en` no mesmo documento. Em 390 px, `/pt-br`, `/en` e `/es` têm `scrollWidth`
  390.
- Painel: o seletor leva a `/es` e `/en` sem recarga, com pedidos a `/api/dictionary/app/{es,en}` respondendo 200. Em
  390 px a troca para `es` também funciona.
- Página prerenderizada: `500.html` de `app` e `web` continua sendo a tela embutida do Next
  ("500: This page couldn’t load").

## Peso

Medição da primeira rodada:

Builds de produção de `origin/main` (`766163d1`) e da branch, mesmas variáveis, gzip 9, KB de 1.000 bytes.

| Página | JS antes | JS depois | HTML antes | HTML depois | Líquido |
|--------|---------:|----------:|-----------:|------------:|--------:|
| landing `/pt-br` | 391,1 | 308,4 | 19,0 | 29,4 | -72,3 |
| landing `/en` | 391,1 | 308,4 | 18,7 | 28,6 | -72,8 |
| landing `/es` | 391,1 | 308,4 | 19,1 | 29,7 | -72,1 |
| dashboard com sessão | 444,9 | 371,7 | 12,1 | 33,7 | -51,6 |
| login da app | 426,8 | 354,7 | 8,3 | 29,8 | -50,6 |

Na rede, com o prefetch da home (bytes codificados pelo servidor): JS de 396,8 para 314,9 KB, documento de 19,1 para
29,4 KB e RSC com cerca de 9,8 KB a mais. Líquido de -61,8 KB, acima do mínimo de 25 KB.

O RSC completo do dashboard, que um `router.refresh()` baixa, subiu de 4,0 para 24,5 KB. Com o JavaScript em cache,
cada carga também fica maior pelo HTML (+10,4 KB na landing, +21,6 KB no dashboard). O plano já aceitava esse custo.

Na segunda rodada, a home em `pt-br`, `en` e `es` mediu 308,2 KB de JS e 29,4, 28,6 e 29,7 KB de HTML, sem nenhum
arquivo com espanhol. O retrabalho não mudou o peso.

## Testes e gates

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck test` (em `HEAD`, 0 de 30 em cache) | 30 de 30 tarefas; app 2017, web 509 |
| `pnpm test` (raiz, com os testes novos, JDK 21, sem `--force`, 12 de 15 em cache) | 15 de 15: app 2021, api 2836, api em emulador 413, web 510, design-system 311, auth 282, email 260, shared 131, internationalization 84, next-config 80, security 65, analytics 58, sdk 41, e2e unitários 41, payments 19 |
| `pnpm turbo run lint typecheck test` (com os testes novos) | 30 de 30 |
| `pnpm --filter @repo/internationalization test` | 84, com a paridade |
| `pnpm check` | 1540 arquivos, sem erro |

`pnpm e2e` (Playwright) não rodou; fica com o CI.

Testes acrescentados nesta rodada, todos na faixa barata:

- `apps/app` e `apps/web`, `globalErrorDictionary.test.tsx`: o nome do produto tem `translate="no"`.
- `apps/app/__tests__/localeProviderLoad.test.tsx`: se a busca falha, a tela mantém os textos que já tinha.
- `apps/app/__tests__/accountPreferencesForm.test.tsx` e `onboardingClient.test.tsx`: a tela só navega quando
  `navigateInLocale` libera.

Nenhum teste de emulador novo: o retrabalho muda classes de CSS e um atributo.

| Lacuna herdada | Situação |
|----------------|----------|
| Preferências e onboarding com idioma não carregado | fechada |
| Falha da busca no `LocaleProvider` | fechada |
| Dois cliques seguidos, segmento não registrado, `useStandaloneDictionary` no servidor, raízes do teste de grafo | fechadas na primeira rodada |
| Quebra de linha do nome longo em teste automatizado | fora de escopo no Vitest, porque o jsdom não mede layout; medida no navegador |

## Interface

Só o `global-error` mudou no retrabalho. Impeccable `audit` nos dois arquivos:

| Acessibilidade | Performance | Tema | Responsivo | Integridade |
|---:|---:|---:|---:|---:|
| 3 | 4 | 4 | 4 | 4 |

Nenhum P0 ou P1. O responsivo subiu de 2 para 4 com o defeito corrigido. O `detect` da skill rodou só por expressão
regular nos `.tsx` e não achou nada; a varredura da página renderizada pela skill não rodou. O `sloplint` repete 2
`FAIL` 26a e 4 `REFLEX` 26b, dispensados porque foco, press e disabled vêm de `buttonVariants`. Não há animação nova.
O elemento que vence a tela é o "500".

## Observações

- Da primeira rodada, sem nova medição: ao salvar outro idioma nas preferências, o toast "Preferências atualizadas."
  sai no idioma anterior. Pela leitura do código, `main` faz o mesmo.
- Atualizar `apps/app/CLAUDE.md`, `AGENTS.md` e a skill `i18n-sync` continua pendente; o texto sugerido está no handoff.

## Evidências

Os prints ficam em `test/e2e/`, que o git ignora. Enviei 12 ao board, em claro e escuro: `global-error` sem textos na
`web` (nome longo) e na `app` (nome sem espaços), o cartão com textos, o seletor de idioma, a landing e o dashboard.

## Ambiente

Subi emuladores (9099, 8080, 9199, 4001, 4400, 4500, 9150), `app` em 3310, `web` em 3311, `api` em 3312 (`next dev`) e,
para o `global-error`, servidores em 3313 e 3314. As variáveis vieram dos `.env.example`, só no processo. O `kill` no
`pnpm` não encerrou os emuladores, e encerrei o processo do `firebase-tools` deste worktree pelo PID. Todas essas
portas ficaram livres. A 3103, de outra sessão, não foi tocada. Removi o worktree temporário. Entrei com a conta
fictícia do seed (`user@example.com`), e os dados sumiram com o emulador.

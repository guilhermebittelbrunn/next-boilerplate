# Relatório de teste: enviar ao navegador só o idioma e o app em uso

A divisão por idioma e por app funciona no build de produção, e o ganho na home da landing passa do mínimo de 25 KB.
Um critério falha: na tela `global-error` sem textos, um nome de produto longo passa da largura em 390 px. Por isso a
etapa fica `blocked`.

## Defeito

**`apps/web/app/global-error.tsx` e `apps/app/app/global-error.tsx`, link com `getBrand().name` (ramo sem textos).**
Com `NEXT_PUBLIC_APP_NAME="Plataforma de Agendamentos Inteligentes do Brasil"` em viewport de 390 px, o link mede
414 px, começa em x = -12 e usa `white-space: nowrap`. O documento vai a 402 px nos dois apps, e o print escuro mostra
o botão cortado nas duas bordas. É defeito do código desta branch. Severidade baixa: exige layout raiz quebrado, busca
de textos falhando e nome longo.

Correção sugerida: acrescentar `h-auto max-w-full whitespace-normal` à `className` do `buttonVariants`. Apliquei as três
propriedades no DOM da landing e o link passou a 342 px, sem rolagem horizontal.

## Critérios de aceite

| # | Critério | Status | Como foi verificado |
|---|----------|--------|---------------------|
| 1 | Um idioma só | ✅ | Home em `pt-br`: 28 arquivos (HTML, JS e RSC) sem nenhuma das 481 frases exclusivas de `en`/`es`. Em `en` e `es`, a única frase de outro idioma é a fixa de `formattedError.ts`. Painel: HTML do `pt-br` com 0 de 962, e nenhum `.js` do dashboard contém "No se pudo" |
| 2 | Um app só | ✅ | Landing: 0 frases do painel nos três idiomas. Painel: 0 de 93 da landing no HTML |
| 3 | Rota de textos | ✅ | `app` e `web` respondem 200 com `cache-control: s-maxage=31536000`; `/fr` responde 404 |
| 4 | Seletor do painel | ✅ | Menu lateral, breadcrumb, títulos e `aria-label` da barra mudam sem recarga; conferido também em 390 px |
| 5 | Seletor da landing | ✅ | `/pt-br` para `/es` sem recarga, com `lang` e `h1` em espanhol |
| 6 | Falha no download | ✅ | Com o pedido de `es` abortado, carga completa em `/es` |
| 7 | Último clique | ✅ | `es` atrasado 4 s, falhando e concluindo, depois English: termina em `/en` |
| 8 | Preferências e onboarding | ✅ | As duas telas levam a `/es` sem recarga; Voltar e Avançar nas preferências acompanham a URL |
| 9 | Erros da API | ✅ | Senha errada em `pt-br`, `en` e `es` na app e em `es` na landing; e-mail em uso com código de erro em `pt-br` e `es` |
| 10 | Componentes compartilhados | ✅ | Tabela de usuários do admin em espanhol, com busca e cabeçalhos |
| 11 | Tela de erro global | ❌ | Ver "Defeito". O cartão com textos e o "500" com nome padrão funcionam |
| 12 | Página prerenderizada | ✅ | Ver o item 5 da lista da revisão |
| 13 | 404, impersonação, troca de painel | ✅ | 404 em `es` na landing e na app; admin atuando como `user@example.com`, troca de idioma e volta ao admin, sem erro no console. O bloqueio de usuário comum ficou com a suíte |
| 14 | Deploy no meio da sessão | ✅ | Documento aberto, servidor trocado por build com outro `BUILD_ID`: troca para English fez carga completa, sem erro |
| 15 | Layout `single` | ✅ | `next dev` da web com `APP_ZONE_URL`: `/api/dictionary/app/es` respondeu 200 com a fatia `app` |
| 16 | Ganho de peso | ✅ | Ver "Peso" |
| 17 | Teste de grafo | ✅ | Reintroduzi o import em `client.ts` e em `formattedError.ts`: o teste falhou na web e na app nos quatro casos; arquivos restaurados |
| 18 | Banner de cookies | ✅ | Com `NEXT_PUBLIC_GA_MEASUREMENT_ID` fictício, o banner fica em português depois de trocar para English, sem quebrar |

Total: 17 ✅, 1 ❌, 0 🔒.

## Itens "Verificar no /test" da revisão

| # | Veredito | Observação |
|---|----------|------------|
| 1 | confirmado | Sem texto antigo no menu, barra, breadcrumb e menu da conta |
| 2 | confirmado | Falha tardia e sucesso tardio |
| 3 | confirmado | Carga completa |
| 4 | confirmado | Preferências e onboarding |
| 5 | derrubado | `500.html` e `_global-error.html` são a tela embutida do Next ("This page couldn’t load") nos dois apps, tanto nesta branch quanto em `main`. O componente do repo não é prerenderizado, então não há "500 e depois cartão" nem hidratação dele a conferir. `500.html` não foi aberto no navegador |
| 6 | confirmado, com defeito | Forcei o erro num worktree temporário. Com textos: cartão. Sem textos e com a busca abortada: "500" e nome do produto. Nome longo estoura em 390 px |
| 7 | confirmado | |
| 8 | confirmado | Carga completa, sem tela de erro |
| 9 | confirmado em parte | Status, `Cache-Control` e 404 certos; `single` responde. A rota não envia `ETag` no `next start`; na Vercel não medi |
| 10 | confirmado | O banner fica no idioma anterior até a próxima carga |
| 11 | confirmado | Zero texto em espanhol nas páginas `pt-br`; pesos abaixo |
| 12 | confirmado | |

Os itens "A verificar" do handoff são os mesmos, mais o console sem erro de hidratação: nas telas logadas percorridas
não apareceu erro. O único erro registrado veio das telas em que forcei a falha.

## Peso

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

## Testes e gates

| Comando | Resultado |
|---------|-----------|
| `pnpm test` (raiz, sem `--force`, 0 de 15 em cache, JDK 21) | 15 de 15 tarefas: app 2017, api 2836, api em emulador 413, web 509, design-system 311, auth 282, email 260, shared 131, internationalization 82, next-config 80, security 65, analytics 58, sdk 41, e2e unitários 41, payments 19 |
| `pnpm --filter @repo/internationalization test` | 84, com a paridade e os dois testes novos dessa pasta |
| `pnpm check` | 1540 arquivos, sem erro |
| `pnpm turbo run typecheck` (app, web, internationalization, shared) | sem erro |

`pnpm e2e` (Playwright) não rodou; fica com o CI.

Testes criados, todos na faixa barata:

- `apps/app/__tests__/localeNavigation.test.ts`: dois cliques seguidos, com sucesso e falha fora de ordem.
- `apps/app/__tests__/localeProviderLoad.test.tsx`: segmento sem textos é buscado e aplicado.
- `packages/internationalization/__tests__/standaloneDictionary.test.ts`: `null` no servidor com o registro cheio.
- `packages/internationalization/__tests__/clientImportGraph.test.ts`: componente de cliente montado só por arquivo de
  servidor.

Nenhum teste de emulador novo: a mudança não toca consulta, regra nem sessão.

| Lacuna herdada | Situação |
|----------------|----------|
| Preferências e onboarding com idioma não carregado | aberta como teste de componente; o comportamento passou no navegador |
| Dois cliques seguidos | fechada |
| Efeito do `LocaleProvider` com segmento não registrado | fechada |
| `useStandaloneDictionary` no servidor | fechada |
| `findTranslationImports` com app de exemplo | fechada |

## Interface

O diff muda o visual de uma tela só, o estado sem textos do `global-error`. As demais telas ficam iguais.

Impeccable `audit` nos dois `global-error.tsx`: o lançador não rodou (usei um `timeout` que não existe neste macOS e não
insisti), então li o código, seguindo o fallback da skill.

| Acessibilidade | Performance | Tema | Responsivo | Integridade |
|---:|---:|---:|---:|---:|
| 3 | 4 | 4 | 2 | 4 |

O achado de responsivo é o defeito acima, medido. O `sloplint` repete os `FAIL` 26a (um por arquivo), dispensados porque
o foco vem de `buttonVariants`. Não houve animação nova. O elemento que vence a tela é o "500".

## Sugestões e observações

- Ao salvar outro idioma nas preferências, o toast "Preferências atualizadas." sai no idioma anterior, sobre a tela já
  no idioma novo. Pela leitura do código, o texto é capturado antes da navegação, como em `main`; não medi em `main`.
- A rota `/api/dictionary/*` só declara `s-maxage`, sem `ETag` no `next start`. O navegador baixa o arquivo de novo em
  cada documento que trocar de idioma.

## Evidências

Os prints ficam em `test/e2e/` (ignorado pelo git). Enviei 12 ao board: landing, dashboard, dashboard em 390 px e os
estados do `global-error`, em claro e escuro.

## Ambiente

Subi emuladores (9099, 8080, 9199, 4001), api em 3212, app em 3210, web em 3211 e, para comparar e forçar erros,
servidores temporários em 3213 a 3216. Derrubei todos por PID ou porta que eu mesmo abri e conferi as portas livres. A
3103, de outra sessão, não foi tocada. Removi o worktree temporário usado no build de `main`. Os dados criados (seed e a
conta `qa-client-dictionary@example.com`) sumiram com o emulador.

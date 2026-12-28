# QA: enviar feedback de dentro do painel

**Resultado:** aprovado, sem defeito que bloqueie. Ficaram quatro sugestões P2 de interface.
Critérios: 19 ✅, 0 ❌, 3 🔒 (`criterios-aceite.md`, com o roteiro manual).

## Gates

| Comando | Resultado |
|---|---|
| `pnpm turbo run test typecheck` (antes dos testes novos) | 29 de 29 tarefas; web 502, design-system 311, auth 282, email 261, shared 128, i18n 74, next-config 78, security 65, analytics 58, sdk 43, e2e 41, payments 19 |
| `pnpm --filter api exec vitest run` (depois) | 190 arquivos, 2867 testes |
| `pnpm --filter app exec vitest run` (depois) | 227 arquivos, 2025 testes |
| Suíte de emulador, portas alternativas | 19 arquivos, 429 testes; o arquivo novo, à parte, 2 testes |
| `pnpm check` | 1553 arquivos, sem erro |
| Typecheck de `api` e `app` | verde |

O `pnpm test` literal não rodou: o `test:emulator` sonda a 8080, ocupada por outra sessão, e recusa quando só
metade dos emuladores responde. Rodei as duas metades em separado. Um arquivo temporário do Vitest apontou a
suíte de emulador para 8180 e 9298 e foi apagado.

## Testes criados

| Arquivo | O que cobre |
|---|---|
| `apps/api/__tests__/feedbackRepository.emulator.test.ts` | corrida no último envio do dia, `quotaKey` fora do DTO, corte da exportação, expurgo |
| `apps/api/__tests__/feedbackNotice.test.ts` | aviso sem nome e sem e-mail |
| `apps/api/__tests__/feedbackRoutes.test.ts` (ampliado) | permissões, `PUT` com 404 em corrida e status inválido |
| `apps/api/__tests__/accountExportRoute.test.ts` (ampliado) | exportação com envio |
| `apps/app/__tests__/adminFeedbackRoute.test.ts` | `notFound`, item do menu, prefetch |
| `apps/app/__tests__/adminFeedbackList.test.tsx` (ampliado) | troca de filtro e estado de erro |

Custo: só o teste de repositório usa emulador, porque mock não prova a transação nem a serialização do
Firestore. As rules já são cobertas pela descoberta de coleções de `firestoreRules.emulator.test.ts`, e o
índice por `firestoreIndexes.test.ts`.

## Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| `page.tsx` do admin e item do `routes.tsx` | fechada |
| Exportação com envios reais | fechada |
| `FeedbackMessage` no jsdom | fora de alcance; "Ver mais" e "Ver menos" conferidos no browser |
| Permissão nas rotas | fechada |
| `findAllByUserId` (`truncated`) e `purgeAllByUserId` | fechada |
| `PUT` com 404 em corrida e status inválido | fechada |
| Troca do filtro e erro na lista | fechada |
| Aviso para conta sem nome ou e-mail | fechada |

## Verificar no `/test`

| # | Item | Veredito e medida |
|---|---|---|
| 1 | Foco e clique | confirmado: foco na `textarea`; volta a "Abrir menu do perfil" em Cancelar, Esc e envio; `pointerEvents` vazio |
| 2 | Primeiro clique lento | confirmado que há espera sem retorno visual: com o servidor da app congelado, o menu fica aberto, sem indicador; o diálogo abre depois, com foco na mensagem. Tempo em produção: impossível de medir aqui |
| 3 | Página gravada | confirmado em `split` e `single`: `/entities` |
| 4 | Teto em corrida | confirmado: um `201`, um `429` com `Retry-After`, 10 documentos |
| 5 | Sem e-mail | confirmado |
| 6 | Personificação | confirmado |
| 7 | Permissão | confirmado |
| 8 | Duplo clique | confirmado para clique real; dois `click()` no mesmo instante gravam dois |
| 9 | Admin | confirmado; ao resolver ou reabrir pelo teclado, o foco cai no `body`, em "Abertas" e em "Todas" |
| 10 | Prefetch | confirmado: só o `GET` do servidor |
| 11 | Titular | confirmado: exportação sem `quotaKey`, exclusão com `count=9` |
| 12 | Desligado | confirmado; arquivo restaurado com `git checkout` |
| 13 | Excesso a 390 px | confirmado: `scrollWidth` da página 390; diálogo rola; erro de 2.000 aparece. Temas claro e escuro, três idiomas |
| 14 | Filtro e esqueleto | confirmado: rótulo abre o campo; filtro do esqueleto com 62 px. A tabela do esqueleto fica 5 px abaixo, pelo espaçamento do `Table` |
| 15 | Testes sem `cleanup` | confirmado |

Os itens "a verificar" do handoff são os mesmos desta lista. Do gate de design, os estados estão confirmados.
No diálogo vence o campo de mensagem; na tela, a coluna de mensagem.

## Sugestões de design (P2, não bloqueiam)

1. Foco perdido depois de resolver ou reabrir (WCAG 2.4.3). O botão desabilita durante a chamada e a linha
   pode sair. Vale mover o foco para a linha seguinte ou para o filtro.
2. A 1280 px a tabela mede 1243 px num espaço de 951, e "Situação" e "Ações" só aparecem rolando para o lado.
   Continua assim a 1440 px (1111). A auditoria também rola (1025), mas menos. Vale estreitar "Quando",
   "Pessoa" ou "Mensagem".
3. O primeiro clique em "Enviar feedback" não dá retorno enquanto o chunk carrega.
4. "Ver mais" tem 20 px de altura; os demais controles, 36 px, como no resto do painel.

## Impeccable e outras lentes

Fiz a auditoria à mão com as medidas do browser. Não segui o roteiro completo de `audit` nem rodei o
`critique`, por prazo.

| Dimensão | Nota (0 a 4) | Base |
|---|---|---|
| Acessibilidade | 3 | nomes e foco do diálogo corretos; foco perdido na lista |
| Performance | 3 | prefetch sem repetição; chunk sem retorno visual |
| Tema | 4 | contraste de 6,0 a 9,5 nos textos medidos, claro e escuro |
| Responsivo | 3 | sem estouro a 390 px; colunas escondidas no desktop |
| Anti-padrões | 4 | `impeccable detect` não listou achado (só regex) |

`sloplint` estático no diálogo: 0 FAIL, 2 REFLEX (os mesmos já dispensados). O modo renderizado não rodou,
porque as telas exigem login. `break-ui` parcial: nome e e-mail longos, 2.000 caracteres, página de 512,
lista vazia e 26 registros. `animation-performance`, `review-animations`, `seo-audit` e `ai-seo` não se
aplicam (sem animação nova nem página pública).

## Ambiente

Subi emuladores próprios (auth 9398, Firestore 8180 com websocket 9160, storage 9298, hub 4410, logging 4510),
`api` na 3202 e `app` na 3200, com as variáveis de e-mail vazias. Todas as portas foram liberadas. A 8080, de
outra sessão, não foi usada nem derrubada. Contas só do seed; os dados morreram com o emulador.

No headless a aba fica `hidden`, e o React Query pausa a nova tentativa; a tabela mostra o vazio até a aba
ficar visível. Para ver o estado de erro, forcei `visibilityState` para `visible`.

Os screenshots em `test/e2e/` são ignorados pelo git. Foram para o board o diálogo e a lista do admin, em tema
claro e escuro.

## O que continua sem verificação

Publicação do índice `feedback(status, createdAt desc)`, envio real de e-mail, tempo do primeiro clique em
produção, `prefers-reduced-motion`, foco visível por Tab e aparelho físico.

Infra pendente: publicar o índice no projeto de referência e em cada fork; definir o prazo de guarda do
feedback na `ROPA.md`.

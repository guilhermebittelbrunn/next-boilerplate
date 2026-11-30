# Relatório do `/test`: desfazer exclusão no recurso de referência

Rodada autônoma do `/cycle`, 2026-11-30. Branch `guilhermebittelbrunn/claude-cycle-sequential-specs` (não
protegida; nome fora do padrão, decisão em aberto no `review/review.md`). Nada foi commitado nem criado
como branch nesta etapa.

Resultado final (rodada 2): 22 critérios, 18 ✅, 0 ❌, 4 🔒. Na rodada 1 o foco invisível no botão "Desfazer"
reprovou; a correção no `Toaster` foi remedida na rodada 2 (seção no fim). Suítes verdes.

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm test` (raiz, com cache, `JAVA_HOME` no openjdk@21) | 15/15 tasks, 11 do cache. `api` 165 arquivos / 2528 testes, `api:test:emulator` 15 / 345, `app` 178 / 1645, `@repo/design-system` 16 / 252, `@repo/sdk` 6 / 35, `@repo/internationalization` 7 / 67 (paridade), `web` 39 / 355, `e2e` 4 / 41, demais pacotes verdes |
| `pnpm --filter api exec vitest run __tests__/baseRepository.test.ts -t restore` | 19 testes, todos passaram |
| `pnpm --filter api test` (depois do teste novo) | 165 arquivos / 2530 testes, todos passaram |
| `pnpm --filter api typecheck` | ok |
| `pnpm exec biome check apps/api/__tests__/baseRepository.test.ts` | sem ajuste |

O `pnpm test` da raiz rodou antes do teste novo. Depois dele só a suíte da `api` mudou, e ela foi
remedida inteira; os demais gates (`pnpm check`, typecheck dos outros workspaces) não foram tocados e
valem os números do `review/review.md`.

Teste criado: em `apps/api/__tests__/baseRepository.test.ts`, um `it.each` em `BaseRepository.restore`
que prova que `restore("a/b")` e `restore("__reserved__")` devolvem `false` sem chamar `collection`.

## Decisões de custo de teste

- `BaseRepository.restore` com id inválido: unitário com `db` fake basta, porque a regra é recusar antes de
  qualquer chamada ao Firestore. Nenhum teste da faixa cara criado.
- Rota `entities/[id]/restore`: `entitiesRouteRestore.test.ts` e `entitiesRouteImpersonation.test.ts` já
  cobrem 200, 200 sem escrita, 404 e 403 com repositório e guard mockados. Não acrescentei cenário.
- Semântica do `deletedAt: null` contra consultas reais: já coberta no emulador por
  `organizationScope.emulator.test.ts` (o objeto do teste é a igualdade do Firestore). Rodou verde no
  `pnpm test`.
- `useAlert` e `useEntityCrud`: testes de hook do `/develop` cobrem a chamada ao Sonner e a invalidação. O
  comportamento do `Toaster` real ficou para o navegador.

## Verificar no `/test` (lista do `review.md`)

1. **Duração e teclado do aviso com ação: confirmado.** Um `MutationObserver` na página registrou o aviso
   aparecendo em 11 211 ms e recebendo `data-removed` em 19 221 ms: 8 010 ms. Com o mouse sobre o aviso
   por 11,5 s ele continuou na tela; ao tirar o mouse, fechou 8 s depois. Alt+T pôs o foco na lista de
   avisos (`OL`); três Tabs passaram pelo aviso, pelo botão de fechar e pelo "Desfazer"; Enter disparou
   `POST /entities/KofGojUYi6JvB0Anjm0G/restore` 200 e o aviso "Entidade restaurada.". O aviso ficou mais
   de 21 s na tela com o foco dentro dele, então o foco pausa o tempo.
2. **Restaurar com a lista desmontada: confirmado, com ressalva.** Excluí um registro, naveguei pelo
   menu lateral para o Playground (navegação no cliente, sem recarregar a página) e cliquei em
   "Desfazer" lá: o aviso "Entidade restaurada." apareceu, e ao voltar para Entidades o registro estava
   na lista. O painel inicial mostrou "Entidades 5 / Ativas 4", igual a `GET /entities/summary`. A
   ressalva: o link "Início" da trilha de navegação faz recarga completa em `next dev` (pedido
   `Document` para `/pt-br`), e a recarga leva o aviso junto. Não conferi em build de produção; ver
   observações.
3. **Contraste e largura do botão de ação: contraste confirmado, foco derrubado.** Texto do botão contra
   o fundo dele: 15,39:1 no escuro e 17,76:1 no claro. Em 390 px o aviso tem 358 px (16 a 374), o botão
   fica dentro e não há rolagem horizontal, em en/claro e es/escuro. O indicador de foco do botão, por
   outro lado, é o anel padrão do Sonner: `outline: none` e `box-shadow: rgba(0,0,0,0.392) 0 0 0 2px`.
   No escuro o anel some contra o fundo do aviso; no claro dá cerca de 2,8:1. Ver defeito 1.
4. **Rota forçada por `curl`: confirmado.** Registro excluído de outra organização: 404
   `ENTITY_NOT_FOUND`, `deletedAt` e `updatedAt` iguais aos de antes. Personificação (token do admin com
   `x-request-user-id` da conta comum; o `GET /entities` respondeu 200 com a lista dela): 403
   `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, registro continuou excluído. Registro ativo: 200
   `{ data: { id } }` e `updatedAt` igual antes e depois (`2026-11-30T04:04:40.789Z`).
5. **Documento apagado de vez: confirmado.** Apaguei o documento pela API REST do emulador com o aviso
   aberto e cliquei em "Desfazer": `POST .../restore` 404 e aviso de erro "Entidade não encontrada.
   (Código do erro: …)" em pt-br e "Entidad no encontrada. (Código del error: …)" em es.

## Critérios de aceite

| # | critério | status | meio |
|---|----------|--------|------|
| 1 | Aviso de exclusão oferece "Desfazer" | ✅ | e2e pt-br, en, es |
| 2 | Desfazer devolve o registro como estava | ✅ | e2e + emulador (`organizationScope.emulator.test.ts`) + unit |
| 3 | Aviso com ação dura 8 s | ✅ | e2e (8 010 ms medidos) + unit `useAlert` |
| 4 | Mouse pausa o tempo | ✅ | e2e |
| 5 | Teclado alcança e aciona; foco pausa | ✅ | e2e |
| 6 | Foco visível no "Desfazer" | ✅ (❌ na rodada 1) | e2e (estilo computado + captura), rodada 2 |
| 7 | Contraste do botão de ação | ✅ | e2e (15,39:1 escuro, 17,76:1 claro) |
| 8 | Cabe em 390 px nos três idiomas | ✅ | e2e en e es em 390 px; pt-br renderizado só em 1280 px, com textos mais curtos que os do es |
| 9 | Restaurar depois de sair da lista | ✅ | e2e (Playground) + hook |
| 10 | Contadores do painel | ✅ | e2e + `curl` summary + hook |
| 11 | Documento apagado de vez, erro traduzido | ✅ | e2e pt-br e es; en pela paridade de `apiErrors` |
| 12 | Outra organização: 404 sem escrita | ✅ | `curl` + rota |
| 13 | Id inexistente ou inválido: 404 | ✅ | `curl` (`doesNotExist123`, `a%2Fb`) + unit novo |
| 14 | Personificação: 403 | ✅ | `curl` + rota |
| 15 | Sem sessão: 401 | ✅ | `curl` (`AUTH_INVALID_TOKEN`) |
| 16 | Ativo e repetição: 200 sem escrita | ✅ | `curl` (`updatedAt` igual) + rota |
| 17 | Sem prazo no servidor | ✅ | `curl` (restaurado 3 min depois da exclusão) |
| 18 | Avisos sem ação inalterados | ✅ | unit `useAlert` |
| 19 | Personificação não vê "Excluir" | 🔒 | não percorrido no navegador |
| 20 | Vários avisos empilhados | 🔒 | medição pelo navegador sem resultado confiável |
| 21 | Movimento reduzido | 🔒 | não medido |
| 22 | Restaurar com plano vencido | 🔒 | não exercitado |

## Defeitos

### 1. Foco invisível no botão "Desfazer" (🟡, corrigido no `/review` e remedido na rodada 2)

Repro: tema escuro, `/pt-br/entities`, excluir um registro, Alt+T, Tab três vezes. O "Desfazer" recebe o
foco (`document.activeElement.innerText === "Desfazer"`), mas o estilo computado é `outline: none` com
`box-shadow: rgba(0, 0, 0, 0.392) 0 0 0 2px`. No escuro o anel preto translúcido fica sobre o fundo escuro
do aviso e não se vê na captura ampliada; no claro vira um cinza perto de `#9b9b9b` sobre branco, cerca de
2,8:1, abaixo dos 3:1 do WCAG 1.4.11. O `docs/DESIGN.md` pede `focus-visible:ring-[3px] ring-ring/40`.

Causa: o `Toaster` em `packages/design-system/components/ui/sonner.tsx` não define
`toastOptions.classNames.actionButton`, e esta feature é a primeira a pôr botão de ação no aviso.
Correção sugerida: acrescentar `actionButton` com as classes de foco do padrão (`focus-visible:ring-[3px]
focus-visible:ring-ring/40`, mais o `pressable`) e remedir nos dois temas.

Efeito na D7: o tempo não é problema para quem usa teclado (o foco pausa o aviso), mas sem foco visível a
pessoa não vê onde está. Manter o diálogo de confirmação continua certo até isso ser corrigido.

## Lacunas herdadas

| lacuna | veredito |
|--------|----------|
| Nenhum teste renderiza o `Toaster` real com ação | Continua aberta como teste automatizado; o comportamento foi medido no navegador nesta rodada |
| Restaurar com a lista desmontada sem teste automatizado | Continua aberta como teste; medida no navegador (item 2) |
| `restore` com id inválido sem caso em `baseRepository.test.ts` | Fechada aqui |

## Observações fora do escopo

- O botão de fechar do aviso tem `aria-label="Close toast"` em inglês nos três idiomas. O `closeButton` do
  `Toaster` é anterior a esta feature.
- O link "Início" da trilha de navegação faz recarga completa da página em `next dev`, e a recarga
  descarta avisos abertos. Os links do menu lateral navegam no cliente. Não conferido em build de
  produção.
- Em 390 px o selo de dev tools do Next cobre o canto esquerdo do aviso. Só existe em `next dev`.
- O desktop foi medido em 1280 px, não em 1440 px.

## Gate de 6 perguntas sobre o aviso com "Desfazer"

1. Específico: o aviso usa o Sonner tematizado; o que é do produto é o texto e o rótulo do botão.
2. Evidência: nenhuma referência ThinkUI/Uizze consultada; passo pulado.
3. Estados: sucesso, restaurado e erro vistos com dados reais; vários avisos empilhados não.
4. Conteúdo: rótulos vêm do dicionário nos três idiomas; nada de texto de exemplo.
5. Hierarquia: dentro do aviso vence o botão "Desfazer", o único bloco de cor invertida (claro no tema
   escuro, escuro no claro). A mensagem vem logo depois.
6. Limites: foco do botão reprovado na rodada 1 e aprovado na rodada 2; movimento reduzido, avisos empilhados e 1440 px não medidos.

## Ambiente do e2e

Todas as portas (3000 a 3003, 9099, 8080, 4001, 9199, 4000, 4400, 4500) estavam livres. Subi
`pnpm emulators` (openjdk@21 só no subshell), `next dev` da `api` em 3002 e do `app` em 3000, com o
ambiente montado a partir do `.env.example` e do bloco de emulador, como faz o `apps/e2e`. Nenhuma env do
usuário foi alterada. Rodei o seed do emulador. No fim matei os processos que subi por PID (os servidores
`next` e o `firebase` com SIGINT) e confirmei todas as portas vazias. Apaguei o `firestore-debug.log` que o
emulador gerou na raiz.

## Dados de QA

Tudo no emulador (projeto `demo-next-boilerplate`), descartado ao derrubar o processo. Nenhuma conta
criada em projeto real.

- Contas do seed: `user@example.com` (dona da organização), `admin@example.com` (personificação). A senha é
  a do seed do emulador, documentada no `docs/SETUP.md`. Não criei conta `qa-undo-delete@example.com`: o
  seed já trazia as duas contas necessárias e o emulador não acumula conta.
- Entidades "QA undo-delete 1" a "QA undo-delete 12" na organização do `user@example.com`, e o documento
  `qaUndoDeleteOtherOrg` (organização fictícia `qaUndoDeleteOtherOrgId`, excluído) criado direto no
  emulador.

## Evidências

Capturas em `docs/features/undo-delete/test/e2e/` (ignoradas pelo `.gitignore`; o texto acima é a prova):
`01-toast-dark-desktop.png`, `02-focus-desfazer-dark.png`, `03-toast-light-desktop.png`,
`04-focus-desfazer-light.png`, `05-toast-en-light-390.png`, `06-toast-es-dark-390.png`. Nenhuma mostra
pessoa real; os nomes na lista são do seed.

## Rodada 2: foco do botão "Desfazer"

O `/review` acrescentou `toastOptions.classNames.actionButton` em
`packages/design-system/components/ui/sonner.tsx`: `pressable`, transição só de `transform` e
`box-shadow`, e `focus-visible:ring-[3px]! focus-visible:ring-ring`. Remedi o item 6 nos dois temas, em
`/pt-br/entities` a 1280 px, com a mesma montagem de ambiente da rodada 1.

| medida | escuro | claro |
|--------|--------|-------|
| foco por Alt+T e três Tabs | "Desfazer", `:focus-visible` verdadeiro | "Desfazer", `:focus-visible` verdadeiro |
| anel no `box-shadow` computado | `0 0 0 3px lab(66.77 -1.02 -45.90)`, igual ao `--ring` do tema | `0 0 0 3px lab(39.06 12.83 -59.69)`, igual ao `--ring` do tema |
| anel contra o fundo do aviso | 6,88:1 (rgb 112,166,245 sobre 25,28,33) | 6,44:1 (rgb 37,89,191 sobre branco) |
| anel contra o próprio botão | 2,24:1 | 2,76:1 |
| Enter com o foco no botão | `POST .../restore` 200, "Entidade restaurada." | `POST .../restore` 200, "Entidade restaurada." |

O critério de 3:1 é contra o fundo adjacente do aviso, e os dois temas passam com folga. Nas capturas
ampliadas o anel azul aparece em volta do botão claro (tema escuro) e do botão escuro (tema claro).

Clique de mouse, no tema claro: com o botão pressionado, `:active` verdadeiro, foco no botão,
`:focus-visible` falso, nenhum anel no `box-shadow` e `transform: matrix(0.97, 0, 0, 0.97, 0, 0)`. Ao
soltar, a restauração respondeu 200. O clique de mouse não foi repetido no escuro; a regra de foco não
depende do tema.

Gates da rodada 2, com cache: `pnpm --filter @repo/design-system test` deu 16 arquivos / 252 testes ok.
`pnpm --filter app test` deu 178 arquivos / 1645 testes nas três execuções; a primeira terminou com
`ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL` mesmo com todos os testes passando, e as duas seguintes saíram com
código 0. Não achei a causa da primeira saída; fica registrada como intermitente.

Ambiente: portas livres de novo; subi emulador, `api` e `app`, rodei o seed, e no fim matei por PID os
processos que subi e confirmei as portas 3000 a 3003, 9099, 8080, 4001, 9199, 4000, 4400 e 4500 vazias.
Dados: só o seed do emulador; "Joana Ribeiro" foi excluída e restaurada três vezes. Capturas
`07-r2-focus-dark.png` e `08-r2-focus-light.png` em `test/e2e/` (ignoradas pelo git).

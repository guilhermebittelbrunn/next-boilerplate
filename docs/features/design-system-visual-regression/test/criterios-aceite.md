# Critérios de Aceite (Checklist)

Status de cada item: ✅ passou, ❌ falhou, 🔒 não verificado. Terceira rodada, 2026-12-31, num Mac com load entre 3 e 8.
Quando a medida é de uma rodada anterior, o item diz qual. O detalhe de cada uma está no `report.md`.

- [x] ✅ **1. O comando compara as seções nas três variações e não deixa nada de pé**
  `pnpm visual` sobe contêiner, emuladores e apps, roda o `setup` e termina com 81 comparações (27 seções em `light`,
  `dark` e `mobile`). Terminou com saída 0, 85 testes passando (4 de `setup` e 81 capturas), em 502 s. Depois não havia
  contêiner do Playwright nem processo nas portas 3000, 3001, 3002, 3030, 8080, 9099, 9199 e 4001.

- [x] ✅ **2. Mudar o raio dos botões num token aponta as seções com botão**
  Trocar `--radius-md` por `calc(var(--radius) - 8px)` faz o comando falhar nas seções com botão, e `ds-badge`, que usa
  `rounded-full`, continua passando. Medido na primeira rodada, no recorte `light` com `ds-button`, `footer`,
  `page-form-footer` e `ds-badge`.

- [x] ✅ **3. A borda que some no escuro é acusada**
  Com `--border` igual a `--card` só no bloco `.dark`, falharam 13 seções do projeto `dark`, além de `typography`, que
  tinha outra mudança na mesma execução. Em `light` e `mobile` nenhuma outra seção falhou. A diferença de `ds-card`
  marca o contorno do cartão e as linhas divisórias.

- [x] ✅ **4. Cinco execuções sem mudança não acusam diferença**
  Cinco `pnpm visual` seguidos terminaram com saída 0: 502, 495, 503, 510 e 519 s. Foram 405 comparações sem diferença.

- [x] ✅ **5. A falha nomeia a seção e mostra antes, depois e diferença**
  Cada falha traz a variação e o id da seção no terminal, e `visual-results/` recebe os arquivos `-expected`, `-actual`
  e `-diff`. O relatório HTML é gerado com as imagens (primeira rodada). O `visual:report` não foi aberto num navegador.

- [x] ✅ **6. O comando de atualizar regrava só o que mudou**
  Com o token de raio alterado, `--update-snapshots=changed` regravou só os três PNG das seções que tinham falhado
  (primeira rodada). O `visual:update` sem mudança nenhuma não foi executado; as cinco comparações sem diferença indicam
  que ele não teria o que regravar.

- [x] ✅ **7. As referências estão versionadas no git comum**
  Os 81 PNG estão no git, somam 1.896 KB e não passam por filtro de LFS. A exibição na aba de arquivos da PR só se
  confere com a PR aberta.

- [x] ✅ **8. Um problema numa seção não acusa as outras**
  Uma linha a mais em `typography` fez falhar essa seção nas três variações (no claro, de 951x315 para 951x359). As
  outras 26 passaram em `light` e em `mobile`.

- [x] ✅ **9. Seção nova entra sozinha**
  Uma `PlaygroundSection` com id `qa-probe` falhou nas três variações com "A snapshot doesn't exist", sem editar
  `apps/e2e` (segunda rodada). A execução grava o PNG novo em `references/`; apague o arquivo se a seção for descartada.

- [ ] 🔒 **10. As referências geradas num Mac passam no CI**
  O job `visual` da PR termina com `changed=0` e cabe nos 25 minutos. Só se mede com a PR aberta.

- [x] ✅ **11. Uma PR que só toca a API não roda a comparação**
  A expressão do `changes` dá `false` para rota da API, SDK, `pnpm-lock.yaml`, teste do design system e `apps/web`, e
  `true` para `globals.css`, o `page.tsx` do playground e uma referência. Os 10 testes de `visualCiFilter` passaram
  depois do merge da `main`. O job pulado de verdade só se vê numa PR.

- [x] ✅ **12. A diferença avisa e não bloqueia**
  `report.mjs` sobre uma execução real com 16 capturas diferentes saiu com 0, gravou `changed=14` e listou as 14 seções.
  O check `visual changed, see the report` só se vê numa PR.

- [x] ✅ **13. Comparação que não rodou não passa por verde**
  `report.mjs` sai com 1 e sem saídas quando não há `results.json` ou quando um teste não chegou a comparar (testes
  unitários, 2026-12-31). Com o daemon do Docker inacessível, o comando sai com 1 e mostra
  `failed to connect to the docker API` (primeira rodada).

- [ ] 🔒 **14. A suíte E2E e o gate não mudam**
  `apps/e2e/tests/`, `apps/e2e/support/`, a config base e o `firebase.json` não têm diferença para `origin/main`, e o
  `--list` devolve 47 testes em 11 arquivos. A linha completa do gate, com `test`, fica para o job `verify` da PR.

- [x] ✅ **15. O CI segue sem permissão de escrita**
  O `ci.yml` mantém `permissions: contents: read`, sem bloco próprio nos jobs novos e sem `secrets.` neles. O merge da
  `main` só mudou o teto de tempo de outros três jobs.

- [x] ✅ **16. O roteiro do fork explica como refazer as referências**
  `docs/FORKING.md` traz o `pnpm visual:update` depois da troca de cor, `packages/CLAUDE.md` traz a comparação depois do
  `bump-ui` e o `docs/SETUP.md` descreve nove jobs e o que fazer sem Docker (segunda rodada).

## Roteiro de teste manual

Pré-requisitos: Docker ligado, JDK 21 no `JAVA_HOME`, portas 3000, 3001, 3002, 3030, 8080 e 9099 livres. Se a 3030
estiver ocupada, use `VISUAL_BROWSER_PORT` com outra porta e a mesma porta no `docker ps`.

1. Rode `pnpm visual`. Esperado: 85 testes passando, em cerca de 9 minutos num Mac sem outra carga pesada.
2. Rode `docker ps --filter publish=3030`. Esperado: lista vazia.
3. Rode `pnpm visual` de novo e interrompa com `Ctrl+C` no meio. Esperado: o contêiner some em poucos segundos. Confira
   também `lsof -ti tcp:3000` (e 3001, 3002, 8080, 9099); se sobrar processo, encerre pelo PID.
4. Em `packages/design-system/styles/globals.css`, troque `--radius-md` para `calc(var(--radius) - 8px)` e rode
   `pnpm --filter e2e visual --project=light -g "ds-button|footer|ds-badge"`. Esperado: falham `ds-button`, `footer` e
   `page-form-footer`; `ds-badge` passa.
5. Rode `pnpm --filter e2e visual:report` e abra a falha de `ds-button`. Esperado: antes, depois e diferença.
6. Desfaça a mudança com `git checkout`.
7. Em `.dark`, iguale `--border` a `--card` e rode `pnpm visual`. Esperado: só o projeto `dark` falha nas seções com
   borda. Desfaça.
8. Acrescente um parágrafo em `typography` e uma `PlaygroundSection` com id novo, e rode `pnpm visual`. Esperado: falham
   `typography` e a seção nova, esta com `A snapshot doesn't exist`. Desfaça.
9. Com a PR aberta, confira o job `visual`: tempo abaixo de 25 min e `changed=0`.

# Critérios de Aceite (Checklist)

Status de cada item: ✅ passou, ❌ falhou, 🔒 não verificado. Segunda rodada, 2026-12-29, num Mac com load entre 15 e 80.
O que foi observado em cada um está no `report.md`.

- [ ] 🔒 **1. O comando compara as seções nas três variações e não deixa nada de pé**
  `pnpm visual` sobe contêiner, emuladores e apps, roda o `setup` e termina verde com 81 comparações (27 seções em
  `light`, `dark` e `mobile`). Ao final não sobra contêiner nem porta ocupada. A comparação completa não terminou: 21
  capturas passaram sem diferença antes de eu interromper. O contêiner saiu em 3 s e a execução seguinte começou.

- [x] ✅ **2. Mudar o raio dos botões num token aponta as seções com botão**
  Trocar `--radius-md` por `calc(var(--radius) - 8px)` faz o comando falhar nas seções com botão, e `ds-badge`, que usa
  `rounded-full`, continua passando. Medido na primeira rodada, no recorte `light` com `ds-button`, `footer`,
  `page-form-footer` e `ds-badge`. A correção posterior não mexeu na captura nem nos limites de comparação.

- [ ] 🔒 **3. A borda que some no escuro é acusada**
  Igualar `--border` a `--card` só no bloco `.dark` faz falhar seções do projeto `dark` e nenhuma de `light` ou
  `mobile`. A mudança foi aplicada, mas as capturas de `ds-card` foram cortadas pelo teto de tempo e `typography` tinha
  outra mudança junto, então não há medida.

- [ ] 🔒 **4. Cinco execuções sem mudança não acusam diferença**
  Cinco `pnpm visual` seguidos terminam verdes. Nenhuma execução completa terminou, então não há medida de alarme falso
  sobre as 81 imagens. Com a máquina carregada, uma execução completa leva mais de 30 minutos.

- [x] ✅ **5. A falha nomeia a seção e mostra antes, depois e diferença**
  Cada falha traz a variação e o id da seção no terminal. `visual-results/` recebe os arquivos `-expected`, `-actual` e
  `-diff`, e o relatório HTML é gerado com as imagens. Medido na primeira rodada; o `visual:report` não foi aberto num
  navegador.

- [x] ✅ **6. O comando de atualizar regrava só o que mudou**
  Com o token de raio alterado, `--update-snapshots=changed` regravou só os três PNG das seções que tinham falhado e
  deixou o de `ds-badge` intacto. Medido na primeira rodada. O update sem mudança nenhuma, sobre as 81 imagens, não foi
  feito.

- [x] ✅ **7. As referências estão versionadas no git comum**
  Os 81 PNG estão no git, somam 1.896 KB e não passam por filtro de LFS. A exibição na aba de arquivos da PR só se
  confere com a PR aberta.

- [ ] 🔒 **8. Um problema numa seção não acusa as outras**
  Aumentar a altura de `typography` faz falhar só `typography`. Ela falhou nas três variações, com 44 px a mais de
  altura. A seção de controle (`ds-card`) foi cortada pelo teto de tempo, então falta provar que as outras passam.

- [x] ✅ **9. Seção nova entra sozinha**
  Uma `PlaygroundSection` com id `qa-probe` falhou nas três variações com "A snapshot doesn't exist", sem editar
  `apps/e2e`. A execução grava o PNG novo em `references/`; apague o arquivo se a seção for descartada.

- [ ] 🔒 **10. As referências geradas num Mac passam no CI**
  O job `visual` da PR termina com `changed=0` e cabe nos 25 minutos. Só se mede com a PR aberta.

- [x] ✅ **11. Uma PR que só toca a API não roda a comparação**
  A expressão do `changes` dá `false` para rota da API, SDK, `pnpm-lock.yaml`, teste do design system e `apps/web`, e
  `true` para `globals.css`, o `page.tsx` do playground e uma referência. O job pulado de verdade só se vê numa PR.

- [x] ✅ **12. A diferença avisa e não bloqueia**
  `report.mjs` sobre um `results.json` com diferença sai com 0 e grava `changed` e os ids em `sections`. O check
  `visual changed, see the report` só se vê numa PR.

- [x] ✅ **13. Comparação que não rodou não passa por verde**
  `report.mjs` sai com 1 e sem saídas quando não há `results.json` ou quando um teste não chegou a comparar. Com o daemon
  do Docker inacessível, o comando sai com 1 e mostra `failed to connect to the docker API` (primeira rodada).

- [ ] 🔒 **14. A suíte E2E e o gate não mudam**
  O diff não toca `apps/e2e/tests/` nem a config base. `pnpm check`, o typecheck e os testes do `e2e` e os testes de
  `scripts/` passaram. O `pnpm test` completo não rodou nesta rodada.

- [x] ✅ **15. O CI segue sem permissão de escrita**
  O `ci.yml` mantém `permissions: contents: read`, sem bloco próprio nos jobs novos e sem `secrets.`.

- [x] ✅ **16. O roteiro do fork explica como refazer as referências**
  `docs/FORKING.md` traz o `pnpm visual:update` depois da troca de cor, `packages/CLAUDE.md` traz a comparação depois do
  `bump-ui` e o `docs/SETUP.md` descreve nove jobs e o que fazer sem Docker.

## Roteiro de teste manual

Pré-requisitos: Docker ligado, JDK 21 no `JAVA_HOME`, portas 3000, 3001, 3002, 3030, 8080 e 9099 livres. Se a 3030
estiver ocupada, use `VISUAL_BROWSER_PORT` com outra porta e a mesma porta no `docker ps`.

1. Rode `pnpm visual --workers=3`. Esperado: 81 capturas sem diferença. Reserve mais de 30 minutos.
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

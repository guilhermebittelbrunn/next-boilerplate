# Critérios de Aceite (Checklist)

Status de cada item: ✅ passou, ❌ falhou, 🔒 não verificado. A medição é de 2026-12-29, num Mac com load entre 40 e 70.
O que foi observado em cada um está no `report.md`.

- [ ] ❌ **1. O comando compara as seções nas três variações e não deixa nada de pé**
  `pnpm visual` sobe contêiner, emuladores e apps, roda o `setup` e termina verde com 81 comparações (27 seções em
  `light`, `dark` e `mobile`). Ao final não sobra contêiner nem porta ocupada. Falhou na segunda parte: o contêiner do
  navegador continua de pé depois de qualquer execução que capturou algo. A comparação completa não foi terminada.

- [x] ✅ **2. Mudar o raio dos botões num token aponta as seções com botão**
  Trocar `--radius-md` por `calc(var(--radius) - 8px)` faz o comando falhar nas seções com botão, e `ds-badge`, que usa
  `rounded-full`, continua passando. Medido no recorte `light` com `ds-button`, `footer`, `page-form-footer` e
  `ds-badge`. As demais seções com botão não entraram no recorte.

- [ ] 🔒 **3. A borda que some no escuro é acusada**
  Igualar `--border` a `--card` só no bloco `.dark` faz falhar seções do projeto `dark` e nenhuma de `light` ou
  `mobile`. Não executado por falta de tempo.

- [ ] ❌ **4. Cinco execuções sem mudança não acusam diferença**
  Cinco `pnpm visual` seguidos terminam verdes. Falhou: a segunda execução para com
  `http://127.0.0.1:<porta>/ is already used` porque o contêiner anterior segue vivo. Rodadas completas feitas: zero.

- [x] ✅ **5. A falha nomeia a seção e mostra antes, depois e diferença**
  Cada falha traz a variação e o id da seção no terminal. `visual-results/` recebe os arquivos `-expected`, `-actual` e
  `-diff`, e o relatório HTML é gerado com as imagens em `data/`. O `visual:report` não foi aberto num navegador.

- [x] ✅ **6. O comando de atualizar regrava só o que mudou**
  Com o token alterado, `--update-snapshots=changed` regravou só os três PNG das seções que tinham falhado e deixou o de
  `ds-badge` intacto. Uma execução do update sem mudança nenhuma, sobre as 81 imagens, não foi feita.

- [x] ✅ **7. As referências estão versionadas no git comum**
  Os 81 PNG estão no git, somam 1.896 KB e não há `.gitattributes` de LFS. A exibição na aba de arquivos da PR é 🔒 até
  a PR abrir.

- [ ] 🔒 **8. Um problema numa seção não acusa as outras**
  Aumentar a altura de `typography` faz falhar só `typography`. Não executado por falta de tempo.

- [ ] 🔒 **9. Seção nova entra sozinha**
  Uma `PlaygroundSection` com id novo faz o comando falhar com "A snapshot doesn't exist" para esse id, sem editar
  `apps/e2e`. Não executado por falta de tempo.

- [ ] 🔒 **10. As referências geradas num Mac passam no CI**
  O job `visual` da PR termina com `changed=0`. Só se mede com a PR aberta.

- [x] ✅ **11. Uma PR que só toca a API não roda a comparação**
  A expressão do `changes` dá `false` para rota da API, SDK, `pnpm-lock.yaml`, teste do design system e `apps/web`, e
  `true` para `globals.css`, o `page.tsx` do playground e uma referência. O job pulado de verdade é 🔒 até existir PR.

- [x] ✅ **12. A diferença avisa e não bloqueia**
  `report.mjs` sobre um `results.json` com diferença sai com 0 e grava `changed=3` e os ids em `sections`. O check
  `visual changed, see the report` é 🔒 até existir PR.

- [x] ✅ **13. Comparação que não rodou não passa por verde**
  `report.mjs` sai com 1 e sem saídas quando não há `results.json` ou quando um teste não chegou a comparar. Com o daemon
  do Docker inacessível, o comando sai com 1 e mostra `failed to connect to the docker API`.

- [ ] 🔒 **14. A suíte E2E e o gate não mudam**
  O diff não toca `apps/e2e/tests/` nem a config base, e `playwright test --list` devolve 47 testes em 11 arquivos.
  No gate completo, lint e typecheck passaram, e três tasks de teste falharam por tempo esgotado com a máquina
  carregada. Falta uma rodada verde (números no `report.md`).

- [x] ✅ **15. O CI segue sem permissão de escrita**
  O `ci.yml` mantém `permissions: contents: read`, sem bloco próprio nos jobs novos e sem `secrets.`.

- [x] ✅ **16. O roteiro do fork explica como refazer as referências**
  `docs/FORKING.md` traz o `pnpm visual:update` depois da troca de cor, `packages/CLAUDE.md` traz a comparação depois do
  `bump-ui` e o `docs/SETUP.md` descreve nove jobs e o que fazer sem Docker.

## Roteiro de teste manual

Pré-requisitos: Docker ligado, JDK 21 no `JAVA_HOME`, portas 3000, 3001, 3002, 3030, 8080 e 9099 livres.

1. Rode `pnpm visual`. Esperado: 81 capturas sem diferença. Depois rode `docker ps --filter publish=3030`; o esperado é
   lista vazia. Hoje o contêiner aparece.
2. Rode `pnpm visual` de novo, sem limpar nada. Esperado: começa normalmente. Hoje falha por porta ocupada.
3. Em `packages/design-system/styles/globals.css`, troque `--radius-md` para `calc(var(--radius) - 8px)` e rode
   `pnpm --filter e2e visual --project=light -g "ds-button|footer|ds-badge"`. Esperado: falham `ds-button`, `footer` e
   `page-form-footer`; `ds-badge` passa.
4. Rode `pnpm --filter e2e visual:report` e abra a falha de `ds-button`. Esperado: antes, depois e diferença.
5. Desfaça a mudança com `git checkout`.
6. Em `.dark`, iguale `--border` a `--card` e rode `pnpm visual`. Esperado: só o projeto `dark` falha. Desfaça.
7. Acrescente um parágrafo em `typography` e rode `pnpm visual`. Esperado: só `typography` falha. Desfaça.
8. Com a PR aberta, confira o job `visual`: tempo abaixo de 25 min e `changed=0`.

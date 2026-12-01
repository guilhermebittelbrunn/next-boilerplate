# Relatório de QA: menu lateral do celular e foco do diálogo de alterações não salvas

Branch `fix/cycle-backlog-2026-12-01` (não protegida). Escopo: `packages/design-system/components/ui/sidebar.tsx`,
`apps/app/shared/providers/UnsavedChangesProvider.tsx`, `apps/app/shared/components/ui/Sidebar.tsx` e os três
arquivos de teste da tarefa. O resto do working tree é de outras tarefas da rodada.

Veredito: aprovado. 10 de 10 critérios ✅, nenhum defeito de produção encontrado.

## Cobertura

| comando | resultado |
|---------|-----------|
| `npx vitest run __tests__/sidebarMobileCloseOnNavigate.test.tsx __tests__/unsavedDialogFocusOpener.test.tsx __tests__/unsavedChangesGuard.test.tsx` (na `apps/app`) | 3 arquivos / 29 testes (7 + 2 + 20) |
| `pnpm turbo run test typecheck --filter=app --filter=@repo/design-system` | 11/11 tasks; `app` 189 arquivos / 1715 testes; `design-system` 16 / 252; typecheck ok |
| `pnpm test` (raiz, com `JAVA_HOME=/opt/homebrew/opt/openjdk@21`) | 15/15 tasks, 12 do cache; `api` 2587, `api:test:emulator` 348, `app` 1715, `web` 355, `e2e` 41, `design-system` 252, i18n 67 |

Sem `--force`: o cache não deu motivo de suspeita. O `pnpm check` foi medido no `/review` (1340 arquivos) e esta
etapa não mexeu em código nem em teste. Nenhum teste novo: os 19 casos do develop cobrem o que o jsdom alcança, e o
que falta depende de navegador real (animação de saída do `Sheet`, foco por `pointermove`, tooltip com hover).

## Critérios de aceite

| # | critério | status | meio |
|---|----------|--------|------|
| 1 | Item do menu fecha o menu no celular, com formulário limpo | ✅ | componente + e2e |
| 2 | "Sair sem salvar" fecha o menu no celular | ✅ | componente + e2e |
| 3 | "Continuar editando" mantém o menu aberto | ✅ | componente + e2e |
| 4 | Abrir o grupo do menu não fecha o menu | ✅ | e2e (grupo) + leitura do `link.js` do Next (Ctrl/Cmd+clique) |
| 5 | Fechar o menu do celular devolve o foco ao botão do menu | ✅ | componente + e2e |
| 6 | Foco depois do diálogo aberto pelo menu do perfil | ✅ | componente + e2e |
| 7 | Foco depois do diálogo aberto pelo menu do celular | ✅ | e2e com registro de tempo |
| 8 | Origem ainda presente recebe o foco, como hoje | ✅ | componente + e2e |
| 9 | Desktop sem regressão | ✅ | e2e |
| 10 | Temas, idiomas e larguras | ✅ | e2e |

O texto completo, no formato §9.1, está em `criterios-aceite.md`.

## Decisões de custo de teste

- `UnsavedChangesProvider.tsx` e `Sidebar.tsx`: nenhum teste novo. `unsavedChangesGuard.test.tsx` (20),
  `sidebarMobileCloseOnNavigate.test.tsx` (7) e `unsavedDialogFocusOpener.test.tsx` (2) cobrem o `onProceed`, o
  alvo de foco e o Escape, e o handoff registra a checagem de mutação de cada trecho.
- `sidebar.tsx` (design-system): o tooltip recolhido no desktop não tem teste. No jsdom o hover do Radix Tooltip não
  reproduz o atraso nem o portal com fidelidade; medi no browser (item 5).
- Nenhum teste da faixa cara.

## Verificar no `/test`

1. **Reexecutar os dois testes que a revisão editou: confirmado.** `sidebarMobileCloseOnNavigate` 7/7 e
   `unsavedDialogFocusOpener` 2/2, e `unsavedChangesGuard` 20/20 junto. Sem o `cleanup` duplicado nada vazou entre
   casos.
2. **390 px, formulário limpo, folha e subitem fecham o `Sheet`: confirmado.** "Entidades" levou a
   `/pt-br/entities` e o `[data-slot="sidebar"][data-mobile="true"]` virou `null`. O subitem "Perfil" levou a
   `/pt-br/account?tab=profile` e fechou. Já nessa URL, um novo toque em "Perfil" também fechou o `Sheet`.
3. **390 px, formulário alterado, "Sair sem salvar": confirmado.** Em es dark, com o nome do perfil editado, tocar
   em "Equipo" abriu o diálogo por cima do `Sheet`. Um duplo clique em "Salir sin guardar" levou `history.length` de
   5 para 6 (uma navegação) e a URL para `/es/organization`. Registrei o estado a cada 10 ms: o `Sheet` desmontou
   cerca de 270 ms depois do clique, o diálogo 30 ms depois dele, e o foco saiu do botão do diálogo direto para o
   botão do menu (`data-sidebar="trigger"`), sem passar por nenhum link do `Sheet`.
4. **"Continuar editando" a partir do `Sheet`: confirmado.** "Seguir editando" fechou o diálogo, o `Sheet` continuou
   aberto, a URL não mudou e o foco ficou no link "Equipo".
5. **Desktop com o menu recolhido: confirmado.** Recolhido pelo botão do menu (`sidebar_state=false`), o hover em
   "Equipe" mostrou o tooltip "Equipe" à direita do ícone. Por teclado, o `Tab` até "Entidades" mostrou o tooltip
   "Entidades" com anel de foco, e um Escape removeu o tooltip, com o foco mantido no link.
6. **Escape no teclado a 390 px: confirmado.** Em en light, `Tab` até "Toggle sidebar", Enter abriu o `Sheet` sem
   nenhum `[data-slot="tooltip-content"]` montado, e um único Escape fechou o `Sheet` com o foco no botão do menu e
   anel visível. Com o formulário alterado, o fluxo completo por teclado ("Entities", Enter, Escape no diálogo,
   Enter, Tab até "Leave without saving", Enter) terminou em `/en/entities` com o foco no botão do menu.
7. **Desktop, "Minha conta" e notificação, "Continuar editando": confirmado.** Com mouse (hover e clique, o caminho
   do `pointermove`), "Minha conta" no menu do perfil abriu o diálogo e "Continuar editando" pôs o foco em "Abrir
   menu do perfil". Pelo sino, o link "Pagamento pendente" abriu o diálogo e o foco voltou a "Notificações (não
   lidas: 12)". Este passo usou a conta `user@example.com` do seed, porque a conta nova só tinha a notificação de
   boas-vindas, que não tem link.
8. **Anel de foco: confirmado.** `:focus-visible` foi verdadeiro no botão do menu depois do Escape por teclado
   (anel azul visível no print a 390 px) e falso depois de navegar por toque, de "Seguir editando" por toque e de um
   toque fora do `Sheet` numa página recém-carregada. Um caso de borda: no desktop, depois de digitar no campo e
   usar o mouse no menu do perfil, o gatilho recebeu o foco com `:focus-visible` verdadeiro. É a heurística do
   Chrome para foco programático depois de foco por teclado (o campo de texto), não algo que este diff controla.
9. **Painel admin a 390 px: confirmado.** Com `admin@example.com` do seed, em dark: "Usuários" fechou o `Sheet` e
   levou a `/pt-br/admin/users`, um segundo toque na mesma URL também fechou, e com o formulário de "Minha conta"
   alterado, "Auditoria" e "Sair sem salvar" levaram a `/pt-br/admin/audit` com o foco no botão do menu.

## Evidências e2e

A prova é o texto acima, medido com `document.activeElement` (tag, `data-sidebar`, texto, `:focus-visible`), a
presença do `[data-slot="sidebar"][data-mobile="true"]` e do `role="alertdialog"`, e a URL. Os prints em
`test/e2e/` são descartados pelo `.gitignore`: `01` não foi gravado (a pasta ainda não existia),
`02-dialogo-sobre-sheet-es-dark-390.png`, `03-sair-sem-salvar-es-dark-390.png`,
`04-escape-foco-trigger-en-light-390.png`, `05-foco-perfil-desktop.png`, `06-tooltip-recolhido-hover.png`,
`07-admin-390-dark-fecha.png`.

Observações fora do diff:

- O `Sheet` aberto por clique põe o foco inicial no botão "Configurações" (o grupo expandido), não no primeiro link.
  Comportamento anterior a esta tarefa.
- O console do dev server mostra "Encountered a script tag while rendering React component" no painel admin. Não
  vem dos arquivos desta tarefa.

## Ambiente do e2e

Todas as portas estavam livres no início (3000, 3001, 3002, 3003, 9099, 8080, 4001, 9199, 4400), então nada do
usuário foi reutilizado. Subi `pnpm emulators` (JDK 21), rodei o seed da `api` e subi `api` (3002) e `app` (3000)
com o ambiente de emulador de `apps/e2e/support/stackEnv.ts`, sem Resend. No fim matei os três pelos PIDs
guardados e conferi 3000, 3002, 9099, 8080, 4001, 9199, 4400, 4500 e 9150 vazias. O `pnpm test` da raiz subiu e
derrubou o próprio emulador depois, e as portas seguiram livres.

Nenhuma rota ou página de debug foi criada; os scripts de apoio ficaram fora do repositório.

## Lacunas

- Tooltip do menu recolhido no desktop: fechada por medição no browser (item 5); continua sem teste automatizado,
  pelo motivo dado em "Decisões de custo de teste".
- Ctrl/Cmd+clique: fechada por leitura do `link.js` do Next instalado (`isModifiedEvent` retorna antes do
  `onNavigate`); não medida no browser.
- Layout admin: fechada por medição no browser (item 9).

## Estado de dev alterado

Nada em projeto Firebase real. A conta `qa-app-shell-nav-and-focus@example.com` existiu só no emulador e morreu com
o processo, assim como as contas de seed usadas (`user@example.com`, `admin@example.com`, senha pública documentada
em `docs/SETUP.md`). Nenhuma senha da conta de QA foi gravada. Nada vai para `docs/PRE-PRODUCTION.md`.

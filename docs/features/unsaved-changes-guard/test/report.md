# Relatório do `/test`: aviso de alterações não salvas

Rodada dentro de um `/cycle` autônomo, na branch `guilhermebittelbrunn/claude-cycle-sequential-specs` (não
protegida). O app rodou em `next dev` contra os emuladores do Firebase, com storage ligado. Nenhum item
falhou em dev, então não houve motivo para conferir em `next build && start`.

Resultado: 11 itens da lista "Verificar no `/test`" confirmados, 1 com parte não observável (a caixa nativa
do `beforeunload`), nenhum derrubado. Nenhum defeito de produção desta feature.

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm exec vitest run __tests__/accountFormsUnsavedGuard.test.tsx` (em `apps/app`) | 6/6 (teste novo) |
| `pnpm --filter app test` | 181 arquivos, 1665 testes, todos passando |
| `pnpm test` (raiz, com cache, JDK 21 no `PATH`) | 15/15 tasks; `api` 2530, `api:test:emulator` 345, `web` 355, `@repo/internationalization` 67 (paridade), demais pacotes verdes |
| `pnpm --filter app typecheck` | sem erro |
| `pnpm exec biome check apps/app/__tests__/accountFormsUnsavedGuard.test.tsx` | sem correção pendente |

O primeiro `pnpm test` da raiz depois de derrubar o ambiente do e2e falhou em `api:test:emulator`, e o turbo
interrompeu o `app:test` junto. Rodei de novo sem mudar nada e passou 15/15. A causa provável é o emulador
Java ainda liberando as portas logo após o `SIGINT`, mas não guardei o log daquela execução; fica registrado
como falha transitória de causa não confirmada. O `pnpm check` completo não foi refeito: o `/review` mediu
1321 arquivos limpos e eu só acrescentei um arquivo de teste, conferido isoladamente.

### Teste criado

`apps/app/__tests__/accountFormsUnsavedGuard.test.tsx` renderiza `AccountProfileForm` e
`AccountPreferencesForm` dentro do `UnsavedChangesProvider` e lê o `onNavigate` de um link de prova:

- perfil abre limpo quando a conta chega, sem storage e com `HookFormImageUpload` montado;
- editar o nome bloqueia, e a conta salva voltando do servidor (o refetch) libera;
- salvar com a mutation sem efeito (erro) mantém o bloqueio;
- preferências abrem limpas e continuam limpas depois de um novo objeto de conta igual;
- trocar o tema bloqueia.

Prova de que o teste mede algo: com `useUnsavedChangesGuard(false)` no lugar de
`useUnsavedChangesGuard(form.formState.isDirty)` em `AccountProfileForm.tsx`, 2 dos 6 casos falharam. O
arquivo foi restaurado em seguida e o diff dele voltou a ser só o desta feature.

## Decisões de custo de teste

- Nenhum teste da faixa cara. A feature não toca Firestore, rules nem sessão.
- Formulários de conta: componente com provider (faixa barata), porque o comportamento é só React Hook Form
  e contexto.
- `Sidebar`, `ProfileDropdown` e `NotificationItem`: sem teste novo. No jsdom o `Link` não chama
  `onNavigate` sem `AppRouterContext`, e montar o router do Next no teste custaria mais que o que prova. A
  ligação foi medida no navegador (itens 1, 8, 9 e 11).
- Provider e hook: já cobertos por `unsavedChangesGuard.test.tsx` (10 casos) e
  `entityFormUnsavedGuard.test.tsx` (4 casos), rodados na suíte.

## Critérios de aceite

Status por item de `test/criterios-aceite.md`:

| critério | status | meio |
|----------|--------|------|
| Menu com formulário alterado abre o diálogo | PASS | e2e |
| Sair sem salvar navega uma vez | PASS | e2e |
| Formulário limpo ou salvo não avisa | PASS | e2e + componente |
| Recarregar e fechar a aba | PASS no mecanismo; caixa nativa não observada | e2e (listener) |
| Voltar do formulário de entity | PASS | e2e + componente |
| Outras saídas por link | PASS | e2e |
| Área admin | PASS | e2e |
| Abrir em nova aba não bloqueia | PASS | e2e (clique sintético) |
| Copy e tema | PASS (light em 390 px não capturado) | e2e |
| Menu lateral no celular | PASS | e2e |
| Troca de idioma fica fora do aviso | PASS (comportamento previsto pela D4) | e2e |

## Verificar no `/test`

1. **`Link` real do Next intercepta: confirmado.** Em `/pt-br/entities/edit/<id>` com o nome trocado para
   "Acme Franchise QA", clicar em "Playground" no menu abriu `alertdialog` "Sair sem salvar?" e a URL ficou
   na edição. "Continuar editando" fechou, o campo seguiu "Acme Franchise QA" e o foco voltou ao link
   "Playground". Esc teve o mesmo efeito. "Sair sem salvar" (pelo "Voltar") levou a `/pt-br/entities`, sem
   segundo diálogo, e um `beforeunload` sintético depois disso saiu com `defaultPrevented: false`.
2. **Aviso falso ao abrir: confirmado, nenhum aviso.** Com o emulador de storage ligado (campos "Foto" e
   "Foto de perfil" com upload), abrir editar entity, criar entity, perfil e preferências sem tocar em nada e
   clicar no menu navegou direto nos quatro casos.
3. **Perfil depois de salvar: confirmado.** Salvar com sucesso mostrou "Perfil atualizado." e o menu navegou
   sem diálogo (medido duas vezes). Para o erro, troquei dentro da página a URL do `PUT /account` por uma
   porta fechada: apareceu "Um erro inesperado aconteceu" e o menu abriu o diálogo com "QA Unsaved 3" no
   campo.
4. **Preferências: confirmado.** Salvar "Claro" no mesmo idioma voltou a `/pt-br/account?tab=preferences`,
   o `beforeunload` saiu sem `defaultPrevented` e o menu navegou sem diálogo. Salvar trocando para English
   levou a `/en/account?tab=preferences` sem diálogo.
5. **Troca de idioma com formulário alterado: confirmado como a leitura previa.** Com o tema trocado para
   "Dark" em preferências (en), escolher Español no seletor navegou sem diálogo para
   `/es/account?tab=profile` e a edição sumiu. A aba também voltou para "Perfil". É o caso que a decisão D4
   deixou fora do corte.
6. **Aviso nativo: mecanismo confirmado, caixa não observável.** O `agent-browser` aceita `beforeunload`
   sozinho (`dialog status` respondeu "No dialog is currently open" durante o reload). Medi com um listener
   registrado depois do da página, gravando em `sessionStorage`: F5 com alteração deu
   `defaultPrevented: true`; F5 sem alteração deu `false`; clique no breadcrumb "Entidades" (um `<a>` comum,
   navegação completa) com alteração deu `true`. A exibição da caixa pelo navegador fica 🔒.
7. **Mobile: confirmado, com observação.** Em 390 × 844, dark, es: com o perfil alterado, tocar em "Equipo"
   no `Sheet` abriu o `alertdialog` por cima do menu (os dois com `z-index` 50; o diálogo vem depois no DOM e
   fica na frente), com foco em "Seguir editando". "Seguir editando" fechou só o diálogo e o `Sheet` seguiu
   aberto. "Salir sin guardar" navegou para `/es/entities` e o `Sheet` continuou aberto. Isso não vem desta
   feature: tocar num item com o formulário limpo também deixa o `Sheet` aberto depois de navegar
   (`/es/playground`, `dialog:open`), e o diff do `Sidebar.tsx` só acrescenta `onNavigate`.
8. **Notificação: confirmado.** Com o perfil alterado, abrir o sino e clicar em "Pagamento pendente" abriu o
   diálogo e a URL ficou em `?tab=profile`. O popover do sino fechou. Ao escolher ficar, o contador passou de
   "não lidas: 13" para "não lidas: 12": a notificação ficou lida, como o plano aceitou.
9. **Link da própria página: confirmado.** Em preferências com o tema alterado, "Minha conta" no menu do
   perfil (que aponta para `/account` sem `tab`) abriu o diálogo. No perfil alterado, o subitem "Perfil" do
   menu lateral, com a mesma URL da página (`/pt-br/account?tab=profile`), também abriu. A UI não tem link
   para `/entities/create` a partir da própria tela de criação, então essa variante não tem como ser
   percorrida.
10. **Ctrl/Cmd+clique: confirmado.** Disparei no link "Playground" um `click` com `metaKey` e `ctrlKey`
    (evento sintético, não tecla física). Abriu uma aba nova em `/pt-br/playground`; na aba original não houve
    diálogo, a URL ficou na edição e o campo seguiu "Acme Franchise QA".
11. **Admin: confirmado.** Com a conta admin, em `/pt-br/admin/account?tab=profile` limpo, "Usuários" navegou
    direto. Com o nome trocado para "QA Admin", "Auditoria" abriu o diálogo; "Sair sem salvar" levou a
    `/pt-br/admin/audit`.
12. **Copy e tema: confirmado.** Textos lidos do `alertdialog`:
    - pt-br: "Sair sem salvar?" / "As alterações feitas neste formulário ainda não foram salvas e serão
      perdidas." / "Continuar editando" / "Sair sem salvar";
    - en: "Leave without saving?" / "Your changes to this form have not been saved and will be lost." /
      "Keep editing" / "Leave without saving";
    - es: "¿Salir sin guardar?" / "Los cambios en este formulario aún no se han guardado y se perderán." /
      "Seguir editando" / "Salir sin guardar".

    Em todas as aberturas o foco inicial ficou no botão de ficar. No light (en) o botão de sair é vermelho
    sólido com texto branco. No dark (pt-br e es) é tonal: texto `lab(63 54 27)` sobre fundo vermelho a 15%
    em cima do cartão `lab(10 …)`, contraste estimado perto de 5:1. Em 390 px os botões empilham, com o
    destrutivo em cima e largura cheia. Light em 390 px não foi capturado.

### Gate de design (pergunta 5)

O título do diálogo vence a tela, seguido do botão destrutivo, a única cor forte sobre o fundo esmaecido. O
foco começa no botão neutro, então quem aperta Enter sem ler continua no formulário.

### Observação de acessibilidade (🟢, sem bloqueio)

Quando o diálogo abre a partir de um item que some ao fechar (o "Minha conta" do `DropdownMenu`), o foco
volta para `BODY`. O `handleCloseAutoFocus` só devolve o foco se a origem ainda estiver no documento, e nesse
caso o Radix não tem para onde mandá-lo. O review já tinha lido esse caminho; aqui ficou medido.

### Achado fora do escopo

O `Sheet` do menu lateral no celular não fecha ao navegar, com ou sem formulário alterado. É anterior a esta
feature e cabe como achado de backlog em `apps/app/shared/components/ui/Sidebar.tsx`.

## Lacunas herdadas

- **Formulários de conta sem teste com provider: fechada aqui**, com `accountFormsUnsavedGuard.test.tsx`
  (6 casos).
- **`Sidebar`, `ProfileDropdown` e `NotificationItem` sem teste que dispare o `onNavigate` pelo `Link`:
  fechada no navegador** (itens 1, 8, 9, 11). Como teste automatizado, **continua aberta**: no jsdom o `Link`
  precisa do router do Next para chegar ao `onNavigate`.
- **Nenhum E2E novo: fora de escopo**, como o plano decidiu. Se entrar, o lugar é `apps/e2e/tests`.

## Ambiente do e2e

Todas as portas estavam livres no início (3000, 3001, 3002, 3003, 8080, 9099, 9199, 4001), então subi e
derrubei tudo:

- `pnpm emulators` (auth, firestore, storage; projeto `demo-next-boilerplate`), com `JAVA_HOME` do
  `openjdk@21` só no shell daquele comando;
- seed com `apps/api/scripts/seed-emulator.mjs`;
- `next dev` da `api` (3002) e do `app` (3000), com o ambiente montado por `buildStackEnv` de `apps/e2e`,
  o mesmo da suíte Playwright, que zera as chaves de projeto real.

No fim, fechei o navegador, matei os PIDs que guardei e mandei `SIGINT` ao emulador. As portas 3000, 3002,
4001, 4400, 4500, 8080, 9099, 9150 e 9199 voltaram vazias. Nenhuma variável de ambiente do usuário foi
alterada; os arquivos de ambiente temporários ficaram fora do repositório.

## Dados de QA

Usei as contas do seed do emulador (`user@example.com` e `admin@example.com`). A senha delas está em
`docs/SETUP.md` e só existe no emulador. Nenhuma conta foi criada em projeto real e nada entra no
`PRE-PRODUCTION.md`.

O que mudou no emulador, e some no próximo seed: entity `qa-unsaved-guard` criada; nome de exibição do usuário
comum salvo como "QA Unsaved 2"; preferências dele salvas como tema claro e idioma English; uma notificação
marcada como lida. Os prints em `test/e2e/` (01 a 06) são descartados pelo `.gitignore` e não mostram dado de
pessoa real.

## Estado do pipeline

O `STATE.md` chegou com `review = in-progress`. Não há commit da feature (o `/cycle` não commita), então o
gate aberto do `/review` é esperado nesta rodada; fica registrado para quem commitar fechar a linha do
`review`.

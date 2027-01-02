# QA: lista de usuários do admin em páginas

Resultado: aprovado, sem defeito bloqueante. Achei três defeitos de acabamento no seletor novo (P3). Dois critérios
ficam sem medição: o erro de índice ausente na tela, com a publicação dos índices, e o anúncio por leitor de tela real.

Branch `feat/admin-users-pagination`, rodada em 2027-01-01.

## Testes automatizados

| comando | resultado |
|---------|-----------|
| `pnpm test:changed --dry-run` | 48 arquivos desde `origin/main`, com a suíte do emulador |
| `pnpm test:changed --consumers` (JDK 21) | saída 0 |
| `pnpm --filter <app, api, web, e2e, @repo/sdk, @repo/internationalization> typecheck` | sem erro |
| `pnpm check` | 2184 arquivos, sem erro |
| `pnpm --filter app exec vitest run userPicker` (depois de um ajuste de lint no teste) | 13 testes |

Usei `--consumers` porque o retorno de `apiClient.user.list` mudou.

| pacote | testes |
|--------|--------|
| `api` | 3021 |
| `app` | 1903 |
| `web` | 440 |
| `@repo/email` | 360 |
| `@repo/design-system` | 46 |
| `@repo/internationalization` | 39 |
| `@repo/sdk` | 33 |
| `@repo/shared` | 3 |
| emulador (`api`) | 680, em 38 arquivos |

Os pacotes de `scripts/` também passaram; `analytics`, `auth` e `e2e` saíram com sucesso sem imprimir contagem. A suíte
completa, o `pnpm e2e` (inclusive `panelSwitch` e `a11yDark`) e a cobertura ficam para o CI.

### Testes criados

| arquivo | o que prova |
|---------|-------------|
| `apps/app/__tests__/usersListSearch.test.tsx` (5) | a tela filtra o termo parcial localmente, manda só o e-mail completo ao servidor, mostra o aviso enquanto há páginas e escolhe o texto de vazio |
| `apps/app/__tests__/usersPagePrefetch.test.tsx` (2) | o prefetch hidrata uma página sob a chave que a lista lê, e não busca nada durante a personificação |
| `apps/app/__tests__/userPicker.test.tsx` (+1) | só a pessoa escolhida tem `aria-checked` |
| `apps/api/__tests__/usersRoute.test.ts` (+1) | cursor de registro apagado responde `400 PAGINATION_CURSOR_INVALID` |

Nenhum teste novo da faixa cara. A ordenação real, o empate e o filtro por tipo já estavam em
`userListPage.emulator.test.ts`; o resto é decisão de tela ou de rota, que o mock prova.

### Lacunas herdadas

| lacuna | veredito |
|--------|----------|
| `page.tsx` com o prefetch | fechada |
| `UsersListClient`: busca por e-mail, aviso e página vazia | fechada |
| `UserPicker` real dentro da auditoria, das flags e do topo | aberta no automatizado. Os três foram percorridos no navegador |
| `aria-checked` | fechada |
| cursor de documento inexistente | fechada |

## Lista "Verificar no /test"

| item | veredito | o que medi |
|------|----------|------------|
| 1. Salto da lista no seletor | derrubado o salto; confirmado um efeito menor | com 302 itens, `scrollTop` 14168 antes e depois da última página, por clique e por Enter; com falha na carga, ficou em 2604. O destaque do teclado se perde, e a próxima seta volta ao topo (D2) |
| 2. Requisição a mais na troca de pessoa | confirmado | um `GET /users?limit=20&type=common` depois da escolha por teclado, ou um com `email=` quando a escolha veio da busca. Nome e dados na tela eram da pessoa nova |
| 3. Personificação salva | confirmado | cookie `qa-uid-old` e nome mantidos no recarregamento. Com o localStorage apagado: `qa-uid-o`, depois `QA Conta Antiga` |
| 4. Ida ao painel comum sem escolha | confirmado | rede normal: uma requisição. API parada: toast "Um erro inesperado aconteceu", continua no admin. Sem usuário comum: toast "Ainda não há usuário comum para acompanhar. Crie ou convide um primeiro.", depois de 16 páginas vazias. Em `single`: uma requisição e cai em `/dashboard`. API parada e base sem comuns foram medidas só em `split` |
| 5. Pessoa arquivada | confirmado | `403` (com uma repetição), texto traduzido, volta ao admin sem cookie de personificação |
| 6. Página curta | confirmado | apaguei no Auth as 20 contas comuns mais novas: o seletor mostrou o texto de página vazia e "Carregar mais"; a lista mostrou 2 convites, 1 admin e o botão |
| 7. Sem `GET /users` ao abrir | confirmado | nenhum em `/admin`, `/admin/audit`, `/admin/feature-flags` e área comum; em `/admin/users`, só o do servidor |
| 8. Teclado e leitor de tela | teclado confirmado; leitor de tela 🔒 | Escape fecha só o de dentro no popover do celular, foco volta ao gatilho com anel de 3 px; axe com o seletor aberto sem violação nele |
| 9. Ativar e desativar na segunda página | confirmado | `PUT` 200 sem recarregar; recusa `404` desfaz e mostra "Usuário não encontrado."; durante um "Carregar mais", a página em curso é descartada e o botão volta a funcionar |
| 10. Erro e "Tentar de novo" | confirmado | lista, seletor (primeira carga e "Carregar mais"). Na lista, a falha ao carregar mais troca a tabela pelo erro, como em `entities` |
| 11. Visual | confirmado, menos o teclado virtual 🔒 | claro, escuro, 390 e 1440 px, 3 idiomas; o gatilho tem a mesma altura (36 px) e o mesmo topo do `Select` de ambiente. O navegador sem interface não abre teclado virtual |
| 12. `pnpm e2e` | 🔒 | não rodei; fica para o CI |

A publicação dos índices continua não verificada. Os itens "a verificar" do `handoff.md` são os mesmos desta tabela; o
de e-mail com forma estranha (`a..b@x.com`) foi confirmado: `400` e "Dados inválidos".

## Critérios de aceite

Texto completo e roteiro manual em `criterios-aceite.md`.

| critério | status | meio |
|----------|--------|------|
| Uma página, mais nova primeiro | PASS | navegador, log de consultas, emulador |
| "Carregar mais" sem repetir nem pular | PASS | navegador |
| Uma chamada ao Auth por página | PASS | proxy no emulador do Auth, unit |
| Perfil sem conta não encerra a lista | PASS | navegador, unit |
| Filtro por tipo na consulta | PASS | `curl` na API, emulador |
| E-mail completo encontra qualquer pessoa | PASS | navegador, `curl` |
| Painel comum só acha usuário comum | PASS | navegador, `curl` |
| Aviso do alcance da busca | PASS | navegador, componente |
| Nada busca antes de abrir o seletor | PASS | navegador |
| Personificação salva fora da página | PASS | navegador |
| Nome com localStorage limpo | PASS | navegador |
| Painel comum sem escolha salva | PASS | navegador |
| Pessoa arquivada | PASS | navegador |
| Filtro da auditoria mostra quem está filtrado | PASS | navegador |
| Feature flag para qualquer conta comum | PASS, com ressalva pré-existente | navegador |
| Ativar e desativar em qualquer página | PASS | navegador; `SESSIONS_NOT_REVOKED` só por teste |
| Convites no topo | PASS | navegador |
| Índice ausente | 🔒 | rota e teste estático passam; tela e publicação não medidas |
| Teclado e toque | PASS | navegador |
| Leitor de tela | 🔒 | só atributos e axe |
| Só administrador lê a lista | PASS | `curl` |
| Cursor inválido | PASS | `curl`, rota |
| Tema e largura | PASS | navegador, axe |

## Medidas dos sinais de pronto da spec

O banco tinha 310 perfis.

- Abrir `/admin/users`: uma consulta em `user` com `limit=21` (21 documentos) e um `accounts:lookup` com 20
  identificadores. As demais leituras de perfil são de um documento, feitas pelos guards.
- Abrir a auditoria sem tocar no seletor: nenhuma consulta à lista.
- Conta antiga escolhida pelo e-mail continua depois do recarregamento.

## Defeitos desta entrega

Nenhum P0 ou P1.

**D1 (P3). A seta do gatilho fica colada no texto.** `apps/app/shared/components/ui/UserPicker.tsx:264-290`. O `Button`
embrulha os filhos num `div`, então o `justify-between` não tem efeito. Repro: `/admin/audit` ou o formulário de flags,
comparar com o `Select` "Nível" ao lado. Em 390 px sobram 173 px à direita da seta. Nomes longos truncam direito.

**D2 (P3). O destaque do teclado se perde ao carregar a última página.** `UserPicker.tsx:314`. Repro: com o seletor
aberto, End e Enter em "Carregar mais" na penúltima página, depois seta para baixo: o destaque vai para o primeiro item
e a lista volta ao topo. A tela não salta no momento da carga. Na falha da carga, o destaque também vai ao primeiro item.

**D3 (P3). O foco cai no `body` depois de "Tentar de novo" no seletor.** `UserPicker.tsx`, `UserPickerStatus`: o botão
sai da tela quando a carga dá certo. Observado com clique; Escape e reabrir recuperam.

## Fora do escopo desta tarefa

- Em 390 px, na área comum, os ícones de notificação e idioma são desenhados por cima do rótulo do controle compacto do
  topo. As classes do gatilho em `PanelNavbarControls.tsx` são as mesmas de `main`; não renderizei `main` para comparar.
- Com o localStorage apagado, o aviso de somente leitura mostra o começo do uid enquanto o topo mostra o nome
  (`apps/app/shared/components/ui/ImpersonationReadOnlyNotice.tsx`, que não mudou).
- Em feature flags, a conta já salva volta a aparecer nas opções, porque o filtro olha só o que foi adicionado na edição
  (`FeatureFlagAccountsField.tsx`, mesma regra de antes). Não testei adicionar de novo.
- A home do admin ainda faz uma consulta em `user` que leu 306 documentos (`limit=2001`), de um dos resumos. A spec
  trata da lista e do seletor, mas o custo que cresce com a base continua ali.

## Impeccable e outras lentes

`detect` nos cinco arquivos de tela: nenhum achado. A auditoria não foi salva no armazenamento da skill e a crítica foi
feita na própria sessão, sem subagentes. O projeto não tem `PRODUCT.md`.

| tela | A11y | Desempenho | Tema | Responsivo | Integridade | o que vence a tela |
|------|------|------------|------|------------|-------------|--------------------|
| `/admin/users` | 4 | 4 | 4 | 3 | 4 | a tabela |
| `/admin/audit` | 3 | 4 | 4 | 3 | 3 | a tabela, com os filtros acima |
| formulário de flags | 3 | 4 | 4 | 3 | 3 | o botão "Salvar" |
| seletor do topo | 3 | 4 | 4 | 3 | 3 | o campo de busca |

Os pontos perdidos são D1, D2, D3 e a sobreposição no topo em 390 px.

Crítica do `UserPicker`: a hierarquia está clara (busca, aviso de alcance, lista) e os estados dizem o que fazer. O
ruído é a seta fora do lugar (D1) e, no erro, o código longo ocupando duas linhas dentro de um popover estreito, formato
que o resto do app também usa.

Sugestões de design (P2 e P3):

- Em 390 px, o popover de 359 px começa em 31 px e encosta na borda direita (termina em 389,8).
- Na lista, falha ao carregar mais esconde as linhas já carregadas. É atalho registrado no `handoff.md`.

Outras lentes: nome de 80 caracteres e e-mail sem quebra truncam sem estourar; a entrada do popover dura 150 ms e, com
`prefers-reduced-motion`, o CSS global zera deslocamento e escala. O `sloplint` deu o `FAIL` 26a já conhecido, falso
positivo (o anel de foco foi medido); a camada renderizada não rodou por falta de `puppeteer-core`. `apps/web` não foi
tocada.

## Evidências

Prints em `test/e2e/` (ignorado pelo git): 12 enviados ao board, claro e escuro para a lista, a auditoria, as flags e o
seletor do topo, mais quatro de celular e conta arquivada.

## Ambiente

Subi, todos em portas que estavam livres:

- emuladores de Auth, Firestore e Storage, projeto `demo-next-boilerplate` (9099, 8080, 9199, UI em 4001);
- API na 3002 e app na 3000, com o ambiente montado a partir do `.env.example` e apontado ao emulador. Reiniciei os
  dois durante a rodada (API parada de propósito; app em `NEXT_PUBLIC_APP_LAYOUT=single`);
- um proxy na 9598 entre a API e o emulador do Auth, para contar os lotes, e um preload que registrou o tamanho das
  consultas. Os dois ficaram fora do repositório. A 9599 estava ocupada por outro processo, em que não mexi.

Não reutilizei servidor de ninguém. Derrubei tudo por PID e conferi que nenhuma dessas portas ficou escutando. Usei uma
sessão própria do `agent-browser` e fechei só ela.

## Dados de QA

Só no emulador, e sumiram com ele: a seed do repo mais `qa-pessoa-001` a `qa-pessoa-296`, `qa-antiga`,
`qa-admin-antigo`, `qa-arquivada`, `qa-sem-auth` e os convites `qa-convite` e `qa-convite-vencido`, todos
`@example.com`. Nenhuma conta foi criada em projeto real. Nada entra no `PRE-PRODUCTION.md`.

## Pendências

- Publicar os dois índices de `user` antes do merge e subir API e app juntos (`PRE-PRODUCTION.md` §1.18).

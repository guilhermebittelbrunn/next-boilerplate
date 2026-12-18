# Relatório de QA: atalho "Ver conta" na lista de usuários do admin

Passo 5 do `/cycle`, rodada autônoma, branch `feat/app-layout-single-domain` (não protegida). Diff testado: working
tree contra `3144287`. Rodei a suíte, construí e subi o app nos dois modos com build de produção (`next build` +
`next start`) e percorri o fluxo com o `agent-browser`. Não criei nem alterei arquivo de teste.

Placar: 15 critérios, 12 ✅, 3 ❌. Os três ❌ têm causa fora do diff e se repetem pelo seletor de Ambiente, sem o
atalho; estão descritos com repro em §6.

## 1. Cobertura de testes

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter app test` | 222 arquivos, 2004 testes, todos passando (inclui `usersListViewAccount.test.tsx` depois da correção do `/review`) |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes passando (paridade pt-br/en/es) |
| `pnpm --filter app typecheck` | sai 0 |
| `pnpm turbo run test` | 14 tarefas, 14 com sucesso, 3 vindas do cache, 2 min 2 s. Por workspace: api 2836, app 2004, web 502, design-system 311, auth 282, email 260, shared 128, next-config 77, internationalization 74, security 65, analytics 58, sdk 41, e2e 41, payments 19 |
| `next build` de `apps/app` e `apps/web`, `split` e `single` | os quatro saem 0 |
| `pnpm e2e` | não rodou: a porta 8080 está ocupada pelo emulador de outra sessão (PID 29249) |
| `pnpm check` | não remedido: não mexi em arquivo; vale o número do `/review` (1516 arquivos, sem erro) |

Rodei sem `--force`. Nenhum teste novo: os dois arquivos do `/develop` cobrem a regra de rótulo e o item (cookies,
store, cache descartado, um `push` só, linhas com e sem o item), e o que faltava só se mede no navegador (menu real do
Radix, auditoria gravada, destino), coberto em §4.

### Decisões de custo de teste

| Módulo tocado | Decisão |
|---------------|---------|
| `shared/lib/impersonationTarget.ts` | Unitário existente (`impersonationTarget.test.ts`, 4 casos) basta: função pura. |
| `UsersListClient.tsx` | Teste de componente existente (`usersListViewAccount.test.tsx`, 7 casos) cobre a regra das linhas e o efeito no store. O menu real e o fechamento no `onSelect` foram medidos no navegador, nos dois modos. |
| `PanelNavbarControls.tsx` | Teste existente de `panelNavbarControls` passa; a troca é mecânica (mesma regra de rótulo). |
| Auditoria `impersonation.session` | Nenhum teste da faixa cara criado. O guard e o `recordImpersonationSession` já têm teste na API, e o elo cliente → header → guard → Firestore foi lido no Firestore do emulador nesta passada (§4). Um teste de emulador repetiria o que o e2e manual já provou e o diff não toca a API. |

## 2. Critérios de aceite, item a item

| # | Critério | Status | Meio |
|---|----------|--------|------|
| 1 | "Ver conta" só em linha comum | ✅ | e2e (split e single) + componente |
| 2 | Usuário desativado | ✅ | e2e (split) |
| 3 | Home do usuário no `split` | ✅ | e2e |
| 4 | Home do usuário no `single` | ✅ | e2e |
| 5 | Seletor com a pessoa na chegada | ✅ | e2e (linha do tempo do DOM) + componente |
| 6 | Estado idêntico ao do seletor | ✅ | e2e (comparação lado a lado) |
| 7 | Somente leitura na chegada | ✅ | e2e + `curl` com os headers da sessão |
| 8 | Auditoria | ✅ | Firestore do emulador + tela de auditoria |
| 9 | Clique repetido | ✅ | e2e (`history.length`) + componente |
| 10 | Voltar no navegador | ❌ pré-existente | e2e (§6, D1) |
| 11 | Alvo que deixou de ser válido | ❌ pré-existente | e2e (§6, D2) |
| 12 | Ir ao site encerra a impersonação | ✅ | e2e (split e single) |
| 13 | Texto nos três idiomas | ✅ | e2e + paridade |
| 14 | Teclado e foco | ✅ | e2e (split e single) |
| 15 | Tema e responsivo | ❌ pré-existente no `split` a 390 px; ✅ no `single` e no menu | e2e (§6, D3) |

## 3. Verificar no `/test` (lista do `review.md`)

1. **Auditoria ponta a ponta.** Confirmado. Depois do atalho no `split`, o Firestore do emulador passou a ter um
   documento `auditEvent` com `action = impersonation.session`, `actorLabel = admin@example.com`, `targetLabel =
   user@example.com`, `targetUserId` igual ao id do perfil da pessoa e id
   `imp_<uid do admin>_<reference_id da pessoa>_<início da janela>`. Repeti o atalho para a mesma pessoa 5 minutos
   depois (agora pelo clique) e o total continuou em 1. No `single`, outro atalho para a mesma pessoa 1 minuto depois
   do primeiro da janela seguinte também não criou linha. A tela `/admin/audit` lista as três sessões como "Acesso à
   conta de outro usuário", nível "Sensível", autor `admin@example.com`. Ressalva: a janela é alinhada ao relógio
   (`windowEndsAt` 01:45 e 02:00 UTC), não conta 15 minutos a partir do primeiro acesso. Vale igual para o seletor.
2. **Somente leitura na chegada.** Confirmado nos dois modos. Em `/entities`, aviso "Modo somente leitura" com
   "Atuando como: user@example.com", botão "Novo" e os quatro switches desligados. Com os headers de uma request real da
   sessão: `POST /entities` → 403 `{"error":{"code":"AUTH_REQUEST_IMPERSONATION_READ_ONLY"}}`; `DELETE
   /entities/<id>` → 403 com o mesmo código; `GET /entities?limit=1` → 200.
3. **Destino e navegação única.** Confirmado. `split`: URL final `http://localhost:3000/pt-br`, `history.length` de 3
   para 4 (e de 5 para 6 na repetição). `single`: URL final `http://localhost:3001/pt-br/dashboard`, de 3 para 4; a
   única requisição de documento foi o RSC de `/pt-br/dashboard`, sem visita a `/pt-br` e sem requisição do navegador
   à porta 3000.
4. **Cookies.** Confirmado. Depois do clique, `bp:panel-request-role=common` e `bp:impersonate-firebase-uid` com o
   `reference_id` da pessoa (conferido contra o documento `user` no emulador), nos dois modos.
5. **Seletor no primeiro paint.** Confirmado. A linha do tempo do DOM mostra o gatilho com o nome da pessoa ainda em
   `/admin/users` (1076 ms), a rota mudando para `/pt-br` com o nome já lá (1338 ms) e só depois a resposta de
   `/users?type=common` (1377 ms). No `single`, com o nome "Maria Aparecida dos Santos Albuquerque Figueiredo de
   Oliveira Bragança", o gatilho compacto do `TopNavbar` trunca em "Maria Aparecida dos Sant…" a 1440 px e em "Maria
   Apar…" a 390 px, sem invadir os botões vizinhos (gatilho 71 a 227 px, sino a partir de 235 px). No `split` a 390 px
   há sobreposição, que não depende do atalho (§6, D3).
6. **Menu real.** Confirmado nos dois modos. Linha comum: Editar, Ver conta, separador, Arquivar. Linha do próprio
   admin: só Editar. Linha de outro admin (conta de QA criada no emulador): Editar, separador, Arquivar. O menu fecha ao
   escolher o item (nenhum `[role=menu]` no DOM depois).
7. **Teclado.** Confirmado nos dois modos. Tab a partir do switch "Ativo" da linha leva ao gatilho "Mais ações"
   (`:focus-visible`), Enter abre com foco em "Editar", seta para baixo foca "Ver conta", Enter navega com o mesmo
   resultado do clique.
8. **Usuário desativado.** Confirmado. Com "Ativo" desligado em `user2@example.com`, o menu mantém "Ver conta" e o
   atalho abre a home com "Entidades 2, Ativas 2", sem erro, e grava a sessão na auditoria.
9. **"Pisca" da lista.** Confirmado e igual ao seletor. Entre o clique e a navegação a tabela esvazia (esqueleto) e,
   quando a rota demora, volta por cerca de 180 ms só com as duas linhas comuns, sem a do admin, antes de sair. Medido
   pelo seletor de Ambiente na mesma tela: mesma sequência (3 linhas, 0, 2, navegação).
10. **Visual.** Confirmado para o item. Escuro: texto 15,39:1 e ícone 6,91:1 sobre o fundo do menu. Claro: texto
    17,76:1 e ícone 6,02:1. Item com 32 px de altura e 168 px de largura a 1440 px; a 390 px o menu abre ancorado no
    gatilho (35 a 211 px) e a página não rola na horizontal (`scrollWidth` 390). Rótulo "Ver conta", "View account" e
    "Ver cuenta" nos três idiomas. Perguntas 2 e 3 do gate em §5.

## 4. Evidências e2e

Tudo medido em build de produção. Screenshots em `test/e2e/` (descartados pelo `.gitignore`; o texto é a prova).

- `split`, admin em `/pt-br/admin/users`, tema do sistema (escuro): menu da linha comum com os quatro itens
  (`01-split-menu-comum-dark.png`); foco por teclado em "Ver conta" (`02`).
- Chegada: Ambiente "Painel do usuário", "Atuando como" `user@example.com`, gráfico com 4 entidades (2, 1, 1), os dados
  da pessoa (`03`).
- Voltar no navegador: fica em `/pt-br/admin/users` com o layout admin e os controles em modo comum (`04`, §6 D1).
- `/entities` em somente leitura (`05`); usuário desativado (`06`); nome longo a 1440 px, gatilho truncado (`07`).
- Claro a 1440 px (`08`), claro a 390 px em inglês (`09`), escuro a 390 px em espanhol (`10`), chegada a 390 px em
  espanhol com nome longo (`11`) e com rótulo curto (`12`), os dois com a sobreposição de D3.
- `single`: menu (`13`), chegada a 1440 px com `TopNavbar` e gatilho compacto truncado (`14`), chegada a 390 px com
  nome longo sem sobreposição (`15`), alvo arquivado em outra aba (`16`, §6 D2).
- "Ver o site" no `split` abre a landing em outra aba e leva a aba do painel para `/pt-br/admin`, com
  `bp:panel-request-role=admin` e sem `bp:impersonate-firebase-uid`. "Voltar ao site" no `single` leva a `/pt-br` com
  o mesmo estado de cookies. Nos dois, voltar à lista e usar "Ver conta" de novo entra na pessoa.
- `prefers-reduced-motion`: com a preferência ligada, o menu fica com `--tw-enter-scale: 1` e
  `--tw-enter-translate-y: 0` (só o fade de 150 ms); sem ela, `0.95` e `-0.5rem`.

## 5. Impeccable e gate de design

`/impeccable audit` em `UsersListClient.tsx` (só leitura; sem `PRODUCT.md`, contrato em `docs/DESIGN.md`). Detector:
`[]`. `sloplint` estático do `hallmark`: 0 FAIL, 0 REFLEX, 0 WARN. O `sloplint` renderizado não rodou porque a rota
exige login e o script não autentica; contraste e overflow foram medidos com o `agent-browser` acima. Não gravei a
cópia do relatório que a skill sugere, para não criar arquivo no projeto.

| Dimensão | Nota | Achado principal |
|----------|------|------------------|
| Acessibilidade | 3 | Item com nome acessível pelo texto, ícone `aria-hidden`, teclado e foco do Radix; contraste medido acima de AA |
| Performance | 3 | Sem animação nova; o `resetQueries` refaz a lista do admin já no contexto comum antes de sair, uma request descartada (o "pisca") |
| Tema | 4 | Só tokens; os dois temas medidos |
| Responsivo | 3 | Item com 32 px de altura no toque (acima dos 24 px do WCAG 2.5.8, abaixo dos 44 px recomendados) |
| Integridade | 4 | Item no mesmo formato dos outros `ActionsMenu` do repo |
| Total | 17/20 | Bom |

P0/P1 na lista: nenhum. P1 confirmado na tela de chegada, fora do diff: D3 (§6).

Gate de 6 perguntas, as que dependiam de render:

- Pergunta 2 (evidência): a posição entre Editar e Arquivar segue os outros `ActionsMenu` do repo; nenhuma referência
  externa foi consultada.
- Pergunta 3 (estados): o item não tem estado de dado próprio. Na lista, o esqueleto aparece no instante da troca de
  sujeito; na chegada, o erro de carga com "Tentar de novo" aparece quando o alvo é inválido (D2).
- Pergunta 5 (o que vence a tela): na lista, a tabela; dentro do menu, "Arquivar" continua isolado pelo separador e em
  vermelho, "Ver conta" fica no grupo neutro. Na chegada, o aviso "Modo somente leitura" com o nome da pessoa.

Sugestões de design (P2/P3, não bloqueiam):

- P2: itens do `DropdownMenuItem` com 32 px de altura no mobile. Vale para todos os menus de ação, não só este.
- P2: a 390 px o gatilho "Mais ações" fica fora da área visível da tabela até rolar na horizontal; quem usa o atalho
  no celular precisa rolar a tabela primeiro.
- P3: o menu abre com fade de 150 ms também quando aberto por Enter. É o comportamento de todo `ActionsMenu`.

## 6. Defeitos encontrados (fora do diff, com repro)

Nenhum vem do código desta feature. Os três se reproduzem pelo seletor de Ambiente, sem o atalho.

**D1. Voltar no navegador não devolve à área comum.** Repro (`split`, build de produção): entrar pelo atalho, clicar
em voltar. A URL vira `/pt-br/admin/users` e a tela mostra a barra lateral do admin com Ambiente "Painel do usuário" e
"Atuando como" preenchido, listando só as duas contas comuns. Ficou assim por mais de 5 s. Recarregar redireciona para
`/pt-br` (307 por `curl`). Causa provável: o redirect está no layout de servidor do admin e o voltar usa o cache do
roteador do cliente, sem nova renderização. Repeti pelo seletor de Ambiente a partir de `/admin/users` e o voltar deu o
mesmo resultado. Severidade baixa. Sugestão: checar `isImpersonatingSnapshot` também no cliente do layout admin, ou
navegar com `replace` ao entrar no painel comum. Fica para o dono do `AuthRequestPanelContext`.

**D2. Alvo inválido não cai no primeiro usuário comum.** Repro (`single`): abrir `/admin/users` em duas abas; na
segunda, arquivar `user2@example.com`; na primeira, ainda com a lista antiga, "Ver conta" em `user2`. A navegação
acontece, todas as requests da home voltam 403 `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID` (inclusive
`/users?type=common`), a home mostra "Usuário inválido para atuação" com "Tentar de novo", e o seletor continua em
`user2@example.com` com essa única opção na lista. O admin sai pelo Ambiente → Administração. O plano esperava que o
seletor passasse ao primeiro usuário comum; a regra existente (`resolveImpersonationTarget`) só escolhe o primeiro
quando não há alvo salvo, e a própria lista de opções falha com o alvo inválido no header. O mesmo estado aparece com o
seletor quando o alvo salvo é arquivado em outra aba. Severidade baixa (caso de borda, saída disponível).

**D3. No `split`, a 390 px, o gatilho do painel invade o sino e o botão de idioma.** Repro (`split`, build de
produção, viewport 390 × 844): admin atuando como qualquer pessoa, em qualquer tela comum. O gatilho ocupa de 64 a
279 px; o sino fica em 195 a 231 px e o idioma logo depois, por cima do texto do gatilho. Medido com o nome longo e com
`user2@example.com` (gatilho 64 a 274 px), então não depende do tamanho do nome. Causa provável: o gatilho móvel usa
`max-w-[55vw]` e não encolhe dentro do grupo da esquerda (`PanelNavbarControls.tsx`, bloco que não é `compact`). A
classe veio do commit `5413b270`, que já está em `origin/main`; o diff desta feature não mexe nesse bloco. No
`single` o gatilho compacto (`max-w-[min(40vw,16rem)]`) não sobrepõe. Severidade P1 de layout para o admin no
celular. Sugestão: limitar a largura pelo espaço livre (`min-w-0`/`shrink` no botão) em vez de `55vw`.

## 7. Lacunas herdadas

| Lacuna (handoff/review) | Veredito |
|-------------------------|----------|
| Nenhum teste prova a auditoria ponta a ponta a partir do atalho | Fechada nesta passada pela leitura do Firestore do emulador e da tela de auditoria (§3, item 1). Continua sem teste automatizado, por decisão de custo (§1). |
| Clique real no `DropdownMenuItem` e fechamento do menu | Fechada no navegador, nos dois modos, por clique e por teclado. |

## 8. Ambiente do e2e

Portas checadas com `lsof` antes de subir. Todas livres, exceto a 8080 (emulador de outra sessão, PID 29249, não
tocado e ainda de pé no fim).

| O que subi | Porta | Como terminou |
|---|---|---|
| Emuladores Auth/Firestore/Storage pela config do scratchpad, JDK 21 Zulu, depois `pnpm seed` | 9099, 8085, 9199, 4001, 4401, 4501, 9151 | `SIGINT` no PID, portas livres |
| `api` com `next dev` (`split`, depois `single` com `CORS_ORIGIN=http://localhost:3001`) | 3002 | derrubada pelo PID |
| `app` com `next start` (build `split`, depois build `single`) | 3000 | derrubado pelo PID |
| `web` com `next start` (build `split`, depois build `single` com `APP_ZONE_URL=http://localhost:3000`) | 3001 | derrubado pelo PID |
| Sessões `agent-browser` `qa-auvs` e `qa-auvs-single` | n/a | fechadas |

Nada foi reaproveitado do usuário. As variáveis foram passadas na linha de comando; os `apps/*/.env` não foram
editados. Estado do `.next`: `apps/app/.next` e `apps/web/.next` ficaram com o build `single` desta passada
(`NEXT_PUBLIC_APP_LAYOUT=single`, `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` em `http://localhost:3001`),
sobrescrevendo o build `split` que havia. `apps/api/.next` tem só o cache de `next dev`.

## 9. Estado de dev alterado e dados de QA

Tudo no emulador, que morreu com o processo. Nenhum projeto Firebase real foi tocado e nada vai para
`docs/PRE-PRODUCTION.md`.

- Contas do seed (`admin@example.com`, `user@example.com`, `user2@example.com`); senha em `docs/SETUP.md`.
- `user@example.com` ganhou o nome "Maria Aparecida dos Santos Albuquerque Figueiredo de Oliveira Bragança" para o
  caso de nome longo.
- `user2@example.com` foi desativado e depois arquivado (D2).
- Conta criada no emulador: `qa-admin-user-view-shortcut@example.com`, promovida a administrador para o caso "linha de
  outro admin".
- Tema `dark` e idioma `es` ficaram nos cookies das sessões do navegador, já fechadas.

## 10. Cross-check

| Eixo | Coberto |
|------|---------|
| `split` × `single` | os dois, em build de produção |
| comum × admin × admin personificando | admin e admin personificando; usuário comum não chega à lista (guard do layout admin, fora do diff) |
| claro × escuro | os dois |
| 1440 × 390 px | os dois |
| pt-br × en × es | os três no rótulo do item; a chegada em pt-br e es |
| `apps/app` × `apps/web` | a landing só aparece na saída ("Ver o site"/"Voltar ao site") |
| `subscription` × `simple` | não se aplica: o atalho não depende de plano |

## 11. Roteiro manual

1. Subir os emuladores e rodar `pnpm seed`.
2. Subir API, app e web (no `single`, `NEXT_PUBLIC_APP_LAYOUT=single` nos três e `APP_ZONE_URL` na web).
3. Entrar com `admin@example.com` e abrir `/pt-br/admin/users`. Esperado: "Ver conta" só nas linhas "Usuário".
4. "Ver conta" em `user@example.com`. Esperado: `/pt-br` (`split`) ou `/pt-br/dashboard` (`single`), "Atuando como"
   com a pessoa, gráfico com 4 entidades.
5. Abrir Entidades. Esperado: aviso de somente leitura, "Novo" e switches desligados.
6. Ambiente → Administração → Auditoria. Esperado: uma linha "Acesso à conta de outro usuário" com o admin e a pessoa.
7. Repetir os passos 3 e 4 antes da próxima virada de quarto de hora. Esperado: a auditoria continua com uma linha.
8. Repetir 3 e 4 pelo teclado (Tab, Enter, seta, Enter). Esperado: mesmo resultado.

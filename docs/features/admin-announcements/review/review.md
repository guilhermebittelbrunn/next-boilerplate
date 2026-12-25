# Revisão: avisos do admin no painel

Duas rodadas, as duas em 2026-12-23. A 2ª vem primeiro; o registro da 1ª está inteiro, sem edição, logo depois.

## 2ª rodada: correção do D1 e testes do QA

Li `git diff f4bdc441..HEAD` (5 commits, 9 arquivos) e reli o código da branch contra `docs/review-checklist.md`. Nada
bloqueante. A correção do D1 está certa. O mesmo remonte também atrapalhava o fim do prazo, e isso foi corrigido aqui, no
working tree.

### Branch

`feat/admin-announcements`, nomeada pelo board e mantida. Regex de validação: `branch OK`.

### Achados

#### 🔴 Bloqueante

Nenhum.

#### 🟡 Atenção

- `apps/app/shared/components/announcements/AnnouncementBanner.tsx:122` (linha 119 antes da correção): o temporizador partia
  sempre do `expiresInMs` recebido. Quando o roteador remonta um layout guardado, que é o que causou o D1, a contagem
  recomeçava do valor antigo. Um aviso vencido voltaria com o botão voltar, e um perto do fim ficaria além do prazo.
  Critério afetado: "O aviso some sozinho no fim". Achei lendo o código e reproduzi depois num teste descartável
  (ver Gates). **Corrigido, sem teste versionado.**
- `apps/app/__tests__/announcementBanner.test.tsx:138`: o teste do `single` tinha "panel path" no nome e usa `/pricing`, que
  é da landing. O `href` esperado é o mesmo com `<a>` e com `Link`, então apagar o desvio do `single` não o faria falhar. O
  `test/report.md` o lista como prova desse caminho. **Nome corrigido; a lacuna continua aberta.**

#### 🟢 Sugestão / nit

- `apps/app/__tests__/announcementScreens.test.tsx:122`: `afterEach(cleanup)` repetia o que o `vitest.setup.ts` já faz
  (checklist §6). **Removido.**
- `apps/app/__tests__/announcementBanner.test.tsx:92`: o teste de hidratação não confere se o HTML do servidor tinha a faixa
  antes de hidratar. Mantido: sem a correção do D1 ele falha.
- `develop/handoff.md:3` dizia que a correção do D1 estava sem commit, e `test/criterios-aceite.md:110` trazia "Aviso
  modificado", rótulo do espanhol. Em português é "Aviso alterado". **Corrigidos.**

#### ✅ OK: a correção do D1

| Ponto | O que o código faz |
|-------|--------------------|
| Hidratação | `getServerSnapshot` devolve `false`, igual ao HTML do servidor. O React relê o cookie logo depois e tira a faixa, sem divergência |
| Leitura no render | passa por `useSyncExternalStore` e devolve um booleano, então não entra em laço de renderização |
| Texto alterado | a `dismissKey` inclui os três textos. Chave nova não está no cookie, e o `key` do layout recria o componente: a faixa reaparece |
| Troca de um aviso por outro | mesmo `key`; o estado "fechado" de um não passa para o outro |
| Foco e leitor de tela | "fechado" é conferido antes do cookie, então o clique ainda mostra "Aviso fechado" com foco. No remonte não há confirmação nem mudança de foco |
| Cookie bloqueado no navegador | o clique fecha a faixa nesta montagem; ela volta no remonte e na recarga |
| Testes | os dois do D1 falhariam sem a correção: a região continuaria na tela |

Os testes de limpeza do cache agora passam por `POST`, `PUT` e `end` de verdade. Sem `resetActiveAnnouncementCache()` em
`publishAnnouncementChange`, a consulta seria chamada uma vez, e eles esperam duas.

Segurança (`security-audit`, modo de orientação, só leitura), sem achado: as cinco operações de gestão usam
`requireAdminApi` e `active` usa `requireCommonPanelApi`; o link passa pelo mesmo `parseLinkTarget` na gravação e na
exibição; quem adultera o cookie só muda a própria tela; `active` não devolve id. `web-design-guidelines`: nada novo além
do aviso de alterações não salvas, já fora de escopo.

### Correções aplicadas

| Arquivo | Mudança |
|---------|---------|
| `apps/app/shared/components/announcements/AnnouncementBanner.tsx` | o prazo é calculado uma vez por leitura do servidor e guardado num `WeakMap`; remontar usa o que resta, e aviso vencido não é desenhado |
| `apps/app/__tests__/announcementBanner.test.tsx` | nome do teste do `single` |
| `apps/app/__tests__/announcementScreens.test.tsx` | sem o `cleanup` repetido |
| `develop/handoff.md`, `test/criterios-aceite.md` | as duas frases erradas |

O `WeakMap` depende de o Next devolver o mesmo objeto de props ao remontar. O `layout-router` do Next 16.4.6 renderiza de
novo o nó guardado (`renderTree.data.rsc`), o que aponta para isso. Se não valer, o comportamento é o de antes da
correção. O prazo usa só a diferença entre duas leituras do relógio do navegador, então relógio errado não corta a janela.

### Raio de impacto

A 2ª rodada não toca `packages/*`. No conjunto da branch: `packages/sdk` ganha o recurso `announcement` e quatro valores de
enum, com os mapas exaustivos de `AuditAction` atualizados; `packages/shared` só acrescenta `linkTarget`;
`packages/design-system` só muda um teste. `AnnouncementBanner` tem um consumidor, o layout comum.

### 👁 Verificar no `/test`

1. **D1.** Em `/pt-br` com aviso no ar: ir a "Entidades", fechar, trocar para "English", voltar no navegador duas vezes. A
   faixa não volta. Repetir fechando em `/en`, e em `single`. Olhar se ela pisca e se há aviso de hidratação no console.
2. **Fim do prazo no remonte.** Aviso com fim em 2 minutos. Abrir `/pt-br`, trocar para inglês, esperar o fim e voltar no
   navegador: a faixa não aparece. Repetir voltando 30 s antes do fim: ela sai no horário, sem ganhar mais 2 minutos.
3. **"Fechar vale para aquele navegador" (❌).** Remedir o critério inteiro: recarregar, navegar, trocar de idioma, voltar;
   outro navegador ainda mostra; fechar um segundo aviso não traz o primeiro.
4. **Texto novo reaparece.** Fechar, o admin editar só o fim, recarregar: segue fechada. Editar o texto, recarregar:
   reaparece. A rodada anterior não mediu isso no navegador.
5. **Foco ao fechar.** Tab, Enter e `document.activeElement` em "Aviso fechado". A ordem das saídas do componente mudou.
6. **"Painel com a API inteira fora do ar" (❌).** Repetir com a API parada na branch e em `origin/main`. Laço igual nas duas
   confirma que é anterior à feature; hoje isso é só atribuição.
7. **"Rótulos na atividade da conta" (🔒).** No emulador, publicar, editar e encerrar como admin, mudar o `type` desse perfil
   para `common` e abrir a atividade em `/account`. A rota filtra pelo id de quem agiu, então as três frases devem aparecer.
8. **Link interno no `single`.** Com `/pricing` no aviso, clicar em "Saiba mais": carga completa até a landing, sem 404. Pede
   o rewrite entre zonas de pé. Se não der para subir, deixar 🔒.
9. **Suíte.** Rodar os testes do `app`: os arquivos da faixa e das telas mudaram depois da última execução.

### Lacunas de teste

| Item | Veredito |
|------|----------|
| Remontar depois do fim, com o mesmo objeto de props | aberta. Renderizar, desmontar, avançar o relógio além de `expiresInMs`, renderizar com o mesmo objeto e esperar que não haja região. Outro caso com metade do prazo |
| Desvio do `single` para caminho da landing | aberta. Precisa distinguir `<a>` de `Link`, por exemplo com `next/link` mockado |
| Troca de `dismissKey` sem remontar | fora de escopo; o layout sempre passa `key` |
| Lista, formulário, edição, consulta no emulador, limpeza do cache, `GET` da lista e por id | fechadas pelo QA; conferi os testes por leitura |
| Teste de `apps/web` que falhou uma vez | aberta, sem nome; não repetiu |
| Aviso de alterações não salvas | fora de escopo |

### Decisões

| Decisão | Regra | Tipo |
|---------|-------|------|
| Corrigir aqui o prazo no remonte, em vez de devolver ao `/develop` | `policy` (§3, defeito no caminho e na raiz) | técnica |
| Contar pela diferença de tempo, sem comparar `endsAt` com o relógio do navegador | `repo_pattern` (o comentário de `expiresInMs`) | técnica |
| Manter `useSyncExternalStore` no lugar do `useLayoutEffect` sugerido pelo QA | `repo_pattern` (`useMediaQuery`, `packages/analytics/provider.tsx`) | técnica |
| Laço com a API fora do ar fica fora desta feature | `spec` (fora do corte, E25) | produto |

Infra: nenhuma variável, índice, regra ou serviço.

### Gates

| Comando | Resultado |
|---------|-----------|
| `typecheck` de `app`, `api`, `@repo/sdk`, `@repo/shared`, `@repo/internationalization`, `@repo/design-system` | sem erro nos seis; `app` repetido depois das correções |
| `pnpm check` | 1565 arquivos, sem erro, repetido depois das correções |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |

Antes dos commits, os dois arquivos de teste alterados passaram: 18 testes em `announcementBanner.test.tsx` e
`announcementScreens.test.tsx`. Um teste descartável, já apagado, remontou a faixa com o mesmo objeto de props, uma vez
depois do fim e outra com metade do prazo. A versão anterior falhou nos dois casos e a corrigida passou. Ele não prova que
o Next devolve o mesmo objeto; isso é o item 2 da lista do `/test`.

A suíte inteira do `app` e a da `api` não rodaram, e ninguém abriu o produto. A skill `/code-review` não rodou; a leitura foi manual. A
varredura por segredo e e-mail em `docs/features/admin-announcements` não achou nada: "senha" só aparece em exemplo de URL
recusada.

### Plano de commits

1. `fix(app): keep an expired announcement hidden after remount`:
   `apps/app/shared/components/announcements/AnnouncementBanner.tsx`
2. `test(app): tidy announcement tests`: `apps/app/__tests__/announcementBanner.test.tsx`,
   `apps/app/__tests__/announcementScreens.test.tsx`
3. `docs(features): record admin-announcements second review`: `review/review.md`, `STATE.md`, `develop/handoff.md` e
   `test/criterios-aceite.md`, em `docs/features/admin-announcements/`

Commits realizados, com push para `origin/feat/admin-announcements` junto do commit de documentação:

- `9a7855aa` fix(app): keep an expired announcement hidden after remount
- `9f14c970` test(app): tidy announcement tests

## 1ª rodada

Revisão por leitura de `origin/main...HEAD` (80 arquivos, 16 commits), contra `docs/review-checklist.md`, em 2026-12-23.
Nada bloqueante. A implementação cobre os seis itens do corte da spec, sem desvio de escopo.

## Branch

`feat/admin-announcements`, nomeada pelo board e mantida. Passou no regex de validação (`branch OK`). Fica sem `project`
porque o diff toca vários apps.

## Achados

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `apps/api/(shared)/mappers/announcement.mapper.ts:49`: `toPersistence` repassava a entrada inteira (regra: checklist §1,
  whitelist de chaves). Nenhum código chama o método hoje. **Corrigido.**
- `docs/ROPA.md:139`: a frase das ações auditadas ficou quebrada, com "aviso do painel" solto depois do parêntese.
  **Corrigido.**
- `apps/api/__tests__/announcementRoutes.test.ts`, "serves the cached winner until a write clears it": o teste chama
  `resetActiveAnnouncementCache()` direto e nenhuma escrita. Apagar a limpeza de `publishAnnouncementChange` não o faria
  falhar. No código a limpeza existe nas três escritas (`announcement-write.ts:42`). **Aberto**, na lista de lacunas.

### 🟢 Sugestão / nit

- `apps/app/shared/components/announcements/AnnouncementBanner.tsx:34`: o link tinha o anel de foco e também o contorno
  nativo. Os outros links do painel usam `outline-none` com o anel. **Corrigido.**
- `docs/SUBPROCESSORS.md:33` sem a linha do repositório, e `docs/PRE-PRODUCTION.md:592` com quebra fora da largura.
  **Corrigidos.**
- `AnnouncementBanner.tsx:92`: se o prazo vence com a aba aberta e o admin o estende sem mudar o texto, a chave do React é a
  mesma e a faixa continua oculta até recarregar a página. Mantido: o plano já prevê que aba aberta só conhece novidade ao
  recarregar.
- `EditAnnouncementClient.tsx:106`: o "Voltar" do aviso encerrado usa `router.back()`. Quem abriu a URL direto não tem
  histórico, e o botão não leva à lista. O breadcrumb leva. Mantido, é o comportamento do `Container`.

### ✅ OK

| Ponto | O que o código faz |
|-------|--------------------|
| Guards | as cinco operações de gestão usam `requireAdminApi`; `active` usa `requireCommonPanelApi`. Escrita sob personificação é recusada no guard |
| Rota estática | `active/route.ts` vence `[id]`, e só exporta `GET` |
| Link | API, formulário e faixa usam o mesmo `parseLinkTarget`. `\`, espaço, tab e quebra de linha caem antes do parse; `//` é conferido depois de resolver os segmentos com ponto; credencial e esquema diferente de `https` são recusados. Tirar o idioma do caminho não cria `//` |
| Resposta de `active` | só `dismissKey`, `level`, `text`, `locale`, `linkUrl` e `endsAt` |
| Cookie | aceita só `^[0-9a-f]{16}$`, até dez chaves (cerca de 170 caracteres), `SameSite=Lax`, `path=/`, `Secure` em https. Quem o adultera só esconde ou reexibe o aviso para si |
| Trilha | três ações `SENSITIVE`, com nomes de campos e sem texto nem link. Contagem de 26. `recordAuditEvent` não lança |
| Cache | guarda candidatos; a janela é avaliada a cada pedido; falha é descartada; escrita limpa a instância que atendeu. Os testes zeram o cache no `beforeEach` |
| Falha na leitura | `resolveActiveAnnouncement` captura tudo. O timeout de 1 s do axios 1.21.1 também cobre a fase de conexão |
| Prioridade | nível, `startsAt`, `createdAt`, id |
| Edição parcial | texto padrão e janela conferidos no registro mesclado; só os campos alterados são gravados, então editar não desfaz um encerramento simultâneo |
| Encerrar | vale para agendado; repetir devolve `409 ANNOUNCEMENT_ENDED` |
| Fuso | o formulário converte no fuso do navegador, que é o mesmo da dica depois da montagem. O início é preenchido em `useEffect`, sem divergência de hidratação |
| Firestore | filtro e ordenação em `endsAt`, e lista por `createdAt` + id: índice automático nos dois casos. As regras negam tudo ao cliente, inclusive a coleção nova |
| Layouts | faixa acima da de e-mail em `split` e `single`; no `single`, caminho fora da zona do painel usa `<a>` |
| Estados | lista e formulário têm carregando, erro com nova tentativa e vazio; a busca sem resultado é da `Table` |
| i18n | chaves nos três idiomas, `apiErrors` incluído; cookie declarado na política |
| `docs/SECURITY.md` | recontei: 82 rotas, 57 com guard, 25 sem |

`sloplint` estático na faixa: 1 `FAIL` (26a) e 2 `REFLEX` (26b), como no handoff. O `FAIL` é falso positivo: o link tem
`focus-visible:ring-[3px]` e o botão herda o anel do design system. O handoff responde o gate de seis perguntas e lista as
skills que rodaram.

### 👁 Verificar no `/test`

1. **Consulta no Firestore real (maior risco).** Publicar pela interface com início agora e fim em uma hora, e recarregar o
   painel de uma pessoa comum em até 30 s. A faixa tem de aparecer. Se as datas forem gravadas com tipo errado, ela some
   sem erro.
2. **Escrita limpa o cache.** Com a faixa no ar, encerrar pela lista e recarregar o painel da pessoa em seguida, sem esperar
   os 30 s. Com um processo só, ela some no primeiro carregamento. Repetir editando o texto.
3. **HTML do servidor, `split` e `single`.** `curl` da home com o cookie de sessão e procurar o texto. No navegador, medir
   deslocamento de layout e conferir o console sem aviso de hidratação.
4. **Fechar pelo teclado.** Tab até o botão, Enter, e ler `document.activeElement` ("Aviso fechado"). Depois recarregar,
   navegar, trocar de idioma e usar o botão voltar do navegador: a faixa não volta.
5. **API parada e API lenta.** Derrubar a `api` e abrir o painel. Depois atrasar só `/announcements/active` em 5 s e medir o
   tempo até o HTML, com e sem o atraso: diferença de até 1 s, sem aviso e sem erro.
6. **Fim com a aba aberta.** Fim em 2 minutos; a faixa sai sozinha, e uma recarga não a traz de volta.
7. **Personificação.** O admin personifica uma pessoa e vê o mesmo aviso. Criar aviso nesse estado responde
   `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`.
8. **Fuso.** Com o navegador em `America/Sao_Paulo`, criar das 10:00 às 11:00 e conferir a dica, a lista e a edição com os
   mesmos horários. Repetir a leitura com o navegador em `Asia/Tokyo`: 22:00 e 23:00.
9. **Formulário.** Erro de janela sob a data de fim, texto padrão vazio, `//host` e `http://` no link, clique duplo em
   salvar (um aviso só), id inexistente.
10. **Aviso encerrado pela URL.** Campos desabilitados, inclusive nível e calendário, sem salvar. Clicar em "Voltar" numa aba
    sem histórico e registrar o que acontece.
11. **Lista.** Encerrar com confirmação e ver para onde vai o foco quando a linha perde o menu; mais de 20 avisos; vazio;
    390 px.
12. **Trilha.** Os três eventos em `/admin/audit` e na atividade da conta, sem texto nem link.
13. **Visual.** Claro, escuro, 390 px e três idiomas; 200 caracteres sem espaço; faixa junto da de e-mail não confirmado;
    anel de foco único no link; `impeccable audit` na home com faixa, na lista e no formulário.

## Correções aplicadas

| Arquivo | Mudança |
|---------|---------|
| `apps/api/(shared)/mappers/announcement.mapper.ts` | `toPersistence` com lista de chaves permitidas |
| `apps/app/shared/components/announcements/AnnouncementBanner.tsx` | `outline-none` no link, que já tem anel de foco |
| `docs/ROPA.md` | frase das ações auditadas |
| `docs/PRE-PRODUCTION.md` | quebra de linha |
| `docs/SUBPROCESSORS.md` | linha do repositório de avisos |

Nenhuma muda comportamento coberto por teste.

## Raio de impacto

- `packages/sdk`: recurso novo no `Client` e dois enums maiores. Os consumidores exaustivos de `AuditAction` (nível, rótulos
  da trilha, atividade da conta) foram atualizados, e o typecheck passa. `AuditTargetType` não tem rótulo na interface.
- `packages/shared`: só acrescenta `linkTarget`. O validador de redirecionamento do login não mudou.
- `packages/design-system`: só dois pares no teste de contraste.
- Layout comum: toda abertura do painel faz mais um pedido à API, em paralelo com o da sessão e com teto de 1 s.

## Decisões

| Decisão | Regra | Tipo |
|---------|-------|------|
| `toPersistence` com lista de chaves, mesmo sem uso hoje | repo_pattern | técnica |
| `outline-none` no link da faixa | repo_pattern | técnica |
| `FAIL` do `sloplint` dispensado como falso positivo | repo_pattern | técnica |
| Prazo estendido depois do vencimento só reaparece ao recarregar a aba | least_impact | produto |
| "Voltar" do aviso encerrado continua com `router.back()` | repo_pattern | produto |
| "Encerrar" continua com ícone de lixeira e confirmação "Sim / Não" | least_impact | produto |

## Lacunas de teste e pendências

| Item | Origem | Veredito |
|------|--------|----------|
| Lista, formulário e edição sem teste de componente | handoff | continua aberta |
| Consulta do repositório sem teste no emulador | handoff | continua aberta; o item 1 do `/test` mede o comportamento |
| Limpeza do cache por `POST`, `PUT` e `end` sem teste | revisão | aberta; trocar o reset direto por uma escrita real no teste existente |
| `GET /announcements` e `GET /announcements/[id]` sem teste de rota | revisão | aberta |
| Formulário sem aviso de alterações não salvas | handoff | fora de escopo; o formulário de usuários também não tem |
| Teste de `apps/web` que falhou uma vez em paralelo, sem nome registrado | handoff | continua aberta; não rodei a suíte. Se repetir no `/test`, anotar o nome |
| Ações em `SENSITIVE_ACTION_COUNT` se outra branch entrar antes | handoff | sem efeito hoje; vale no próximo merge da base |
| `CHANGELOG.md` | handoff | fora de escopo; é do `/spec --close` |

Infra: nenhuma variável, índice, regra ou serviço.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run typecheck` | 15/15; depois das correções, `api` e `app` 2/2 |
| `pnpm check` | 1563 arquivos, sem erro, repetido depois das correções |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |

Antes dos commits, `pnpm turbo run lint typecheck` passou em 16/16, e os testes dos arquivos corrigidos também:
`announcementMapper` e `announcementRoutes` (20) na `api`, `announcementBanner` (8) no `app`.

Não rodei a suíte completa, `test:emulator`, E2E nem build, e não abri o app. As skills `/code-review` e
`vercel-react-best-practices` também não rodaram; a leitura foi manual. A varredura por segredo no diff só achou e-mails
de fixture em `example.com`.

## Plano de commits

1. `fix(api): whitelist persisted announcement fields`: `apps/api/(shared)/mappers/announcement.mapper.ts`
2. `fix(app): keep a single focus ring on the announcement link`:
   `apps/app/shared/components/announcements/AnnouncementBanner.tsx`
3. `docs: fix announcement entries in the compliance docs`: `docs/ROPA.md`, `docs/PRE-PRODUCTION.md`,
   `docs/SUBPROCESSORS.md`
4. `docs(features): record admin-announcements review`: `docs/features/admin-announcements/review/review.md`,
   `docs/features/admin-announcements/STATE.md`

Commits realizados:

- `f32d34de` `fix(api): whitelist persisted announcement fields`
- `757be396` `fix(app): keep a single focus ring on the announcement link`
- `2095203d` `docs: fix announcement entries in the compliance docs`
- este arquivo e o `STATE.md`, em `docs(features): record admin-announcements review`

Os quatro vão para `origin/feat/admin-announcements` no fim da etapa.

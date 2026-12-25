# Teste: avisos do admin no painel

Duas rodadas em 2026-12-23, na branch `feat/admin-announcements`, com emuladores do Firebase e contas do seed, sem ninguém
acompanhando. A 2ª vem primeiro; o registro da 1ª segue inteiro depois.

## 2ª rodada

**Resultado: `done`.** O D1 e o prazo no remonte estão corrigidos, em `next dev` e em build de produção. Critérios: 19 ✅,
1 ❌, 0 🔒. O ❌ é o laço de redirecionamento com a API inteira fora do ar, que `origin/main` também tem.

### Verificar no `/test` (lista da 2ª revisão)

| # | Item | Veredito | O que medi |
|---|------|----------|------------|
| 1 | D1 | confirmado | `split`: fechar em "Entidades", trocar de idioma e voltar duas vezes, nos sentidos pt-br → en e en → pt-br, sem a faixa. `single`: pt-br → en, igual. Build de produção (`single`): igual. Lendo a 100 ms do voltar, a faixa já não estava. Sem erro no console |
| 2 | Fim do prazo no remonte | confirmado | aviso de 120 s: visível em t+7 e, depois de trocar para inglês, em t+14; voltando em t+91 ainda visível; em t+126 ausente, sem ganhar mais 120 s. Avançar, voltar e recarregar não a trouxeram. Build de produção: visível em t+103, ausente em t+127 |
| 3 | Fechar vale para aquele navegador | confirmado | recarregar, navegar, trocar de idioma e voltar não trazem a faixa; outra conta em outro navegador a vê; fechar um segundo aviso deixa as duas chaves no cookie e o primeiro não volta |
| 4 | Texto novo reaparece | confirmado | editar só o fim, depois só nível e link: segue fechada. Editar o texto em espanhol: reaparece em `/pt-br` |
| 5 | Foco ao fechar | confirmado | 11 Tabs até "Fechar aviso" (36 × 36 px, anel de 3 px, sem `outline`); Enter leva o foco ao `<p>` "Aviso fechado" |
| 6 | API inteira fora do ar | confirmado como anterior à feature | branch: `/pt-br` 307 → `/pt-br/sign-in` 307 → `/pt-br`, `ERR_TOO_MANY_REDIRECTS`. `app` de `origin/main` (extraído em `/tmp`, mesma sessão): a mesma sequência |
| 7 | Rótulos na atividade da conta | confirmado | perfil do admin mudado para `common` no emulador; em "Segurança" aparecem as frases de publicar, alterar e encerrar em pt-br, en e es, sem texto nem link do aviso. Perfil devolvido a `admin` |
| 8 | Link da landing no `single` | confirmado | com `web` e rewrite de pé, "Saiba mais" com `/pricing` fez carga completa (a marca em `window` sumiu) e abriu `/pt-br/pricing`, 200, título "Preços" |
| 9 | Suíte | confirmado | ver a tabela abaixo |

O que o handoff marcava como "a verificar" está coberto pelos itens acima e pela tabela da 1ª rodada.

### Observação: SSR da lista no `next dev` com `single`

`/{idioma}/admin/announcements` respondeu 200 com `RangeError: Maximum call stack size exceeded` no render do servidor, 7
vezes no `next dev` com `NEXT_PUBLIC_APP_LAYOUT=single`, com a lista vazia e com itens. O navegador assume a renderização e
a tela aparece; o selo "1 Issue" do Next é o único sinal. A falha é intermitente: depois de reiniciar o servidor, o primeiro
pedido falhou e o segundo não. Usuários, auditoria, início e criação de aviso renderizaram.

Não reproduzi em `next build` + `next start` no `single` (11 pedidos à lista, nos três idiomas, vazia e com um item, zero
erro) nem em `next dev` no `split` (2 pedidos). Não fiz build do `split`. A pilha veio toda como "ignore-listed frames", e
não achei a causa. Pela regra da política do ciclo sobre comportamento de `next dev`, não trato como defeito de entrega.
Fica como follow-up P3.

### Testes e comandos

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck test` (raiz, sem `--force`, 0 de 30 em cache) | 30/30; app 2050 (228 arquivos), api 2899 (190), web 502, design-system 313, auth 282, email 260, shared 149, next-config 78, i18n 74, security 65, analytics 58, e2e 41, sdk 41, payments 19 |
| `test:emulator` da `api`, JDK 21, portas próprias | 20 arquivos, 431 testes |
| `pnpm check` | 1565 arquivos, sem erro |

`app`, `api`, i18n e os typechecks rodaram dentro da linha do turbo. Não rodei o `pnpm test` literal: a 8080 estava com o
emulador de outro worktree e o script lê as portas do `firebase.json`. Usei uma cópia temporária da configuração do Vitest
apontando para as minhas portas, apagada em seguida. `pnpm e2e` não rodou.

### Testes criados

Em `apps/app/__tests__/announcementBanner.test.tsx`: aviso vencido não volta no remonte; o remonte mantém o prazo
original; link do painel navega no cliente; caminho da landing no `single` usa carga completa. Com o `WeakMap` e o desvio
do `single` retirados do componente, três deles falham; com o código atual, os 14 do arquivo passam. Nenhum teste novo da
faixa cara.

### Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| Remontar depois do fim com o mesmo objeto de props | fechada |
| Desvio do `single` para caminho da landing | fechada, em teste e no navegador |
| Componente sem teste para D1 | fechada na correção |
| Troca de `dismissKey` sem remontar | fora de escopo |
| Teste de `apps/web` que falhou uma vez | aberta sem nome; não repetiu (502 de 502) |
| Aviso de alterações não salvas | fora de escopo |
| `SENSITIVE_ACTION_COUNT` se outra branch entrar antes | sem efeito hoje |
| `CHANGELOG.md` | fora de escopo (`/spec --close`) |

### Evidências

- Faixa, claro: contraste do título 6,3, do texto 17,76, do link 6,44. Escuro: 9,53, 16,31 e 7,29. Iguais em pt-br, en e es.
- 390 px: faixa de 118 px de altura, sem rolagem horizontal, deslocamento de layout 0 no `single`. 200 caracteres sem espaço:
  sem rolagem em 320, 390 e 1280 px (253, 207 e 116 px de altura). Sem texto em inglês, `/en` mostra o português com
  `lang="pt-br"`.
- O HTML servido no `single` traz o texto do aviso.
- Lista: vazia, "Nenhum aviso publicado." com "Criar aviso"; com a API derrubada, "Não foi possível carregar os avisos." e
  "Tentar de novo", que recupera as linhas. Em 390 px a tabela rola dentro do quadro (892 px em 358) e a página não.
- Formulário: "Salvar" vazio mostra "Escreva o texto no idioma padrão."; campos com 16 px no celular. Encerrado: nenhum
  controle habilitado e sem "Salvar".
- Auditoria: "Aviso publicado", "Aviso alterado" e "Aviso encerrado", com nomes de campos e sem conteúdo.
- Enviei 12 prints ao board: faixa, lista, criar, encerrado, auditoria e atividade da conta, cada um em claro e escuro.

Não remedi nesta rodada: API do aviso lenta, personificação, fuso, clique duplo, recusa de links na tela e paginação acima
de 20. As correções não tocam esses caminhos, e valem as medições da 1ª rodada.

### Impeccable

Rodei `impeccable detect` sobre a faixa e as telas de aviso (16 arquivos): sem achado. Ele só fez a leitura por regex, sem
as regras de página renderizada. A marcação não mudou desde a 1ª rodada, então mantive as notas (faixa 19/20, lista e
formulário 18/20, sem P0 ou P1) sem refazer o `audit` completo nem o `critique`. O `sloplint` repetiu o falso positivo 26a e
o 26b; o modo renderizado não roda nesta máquina (falta `puppeteer-core`). Sugestões P3 da 1ª rodada continuam abertas.

### Ambiente

- Subi: emuladores Auth 9599, Firestore 8580, Storage 9699 (hub 4610, logging 4710), `api` 3202, `app` 3200 (`split`,
  `single`, `app` de `origin/main` e build de produção) e `web` 3201.
- Não reutilizei serviço. As portas ocupadas por outros worktrees (8080, 8380, 3102, 3103) ficaram como estavam.
- Derrubei tudo o que subi; as portas acima ficaram livres. Fechei só as minhas três sessões do `agent-browser` e apaguei a
  pasta temporária.
- Ficou um build de produção em `apps/app/.next` (ignorado pelo git), com as variáveis do emulador.
- Os dados viveram só no emulador. Nenhuma conta em projeto real.

### Decisões

| Decisão | Regra |
|---------|-------|
| Fechar o `test` como `done` com o ❌ do laço, que é anterior à feature e está fora do corte | spec |
| Tratar o `RangeError` do `next dev` como follow-up, sem pedir retrabalho | policy (§4, `next dev` não é produção) |
| Comparar com `origin/main` por cópia em `/tmp`, sem criar worktree | least_impact |

### Follow-ups

1. Card para o laço de redirecionamento com a API fora do ar.
2. P3: achar a causa do `RangeError` no SSR da lista com `next dev` em `single`.
3. Pendências de infra: nenhuma.

## 1ª rodada

**Resultado: `blocked`.** Um defeito de código: a faixa fechada volta quando a pessoa usa o botão voltar do navegador depois
de trocar de idioma. Os testes passam.

## Defeito

### D1 (P2): o aviso fechado reaparece

- **Onde:** `apps/app/shared/components/announcements/AnnouncementBanner.tsx:92`. O estado "fechado" mora só no `useState`, e
  o componente não relê o cookie ao montar.
- **Passos:** entrar como pessoa comum em `/pt-br` com um aviso no ar; ir a "Entidades"; fechar; trocar para "English" no
  menu de idioma; clicar em voltar no navegador.
- **Observado:** em `/pt-br/entities` e depois em `/pt-br` a faixa volta, com o cookie `bp:dismissed-announcements` já
  gravado. Recarregar a página a remove. Reproduzi em `split` e em `single`, inclusive fechando já em `/en`.
- **Causa provável:** o roteador do Next reaproveita o layout guardado do idioma anterior, cujas props ainda trazem o aviso,
  e o componente remonta com o estado inicial.
- **Correção sugerida:** ao montar, conferir `parseDismissedAnnouncements(getCookie(...))` contra `announcement.dismissKey`
  (em `useLayoutEffect`, para não piscar) e não desenhar a faixa. O teste de componente correspondente é renderizar com a
  chave já no cookie e esperar que não haja região. Não o escrevi para não deixar a suíte vermelha.

O handoff registrava isso como atalho ("pode reaparecer até a próxima leitura do servidor"). Ele contraria o critério
"Fechar vale para aquele navegador".

## Verificar no `/test`

| # | Item | Veredito | O que medi |
|---|------|----------|------------|
| 1 | Consulta no Firestore | confirmado no emulador; projeto real impossível sem infra externa | `startsAt` e `endsAt` gravados como `timestampValue`; o aviso criado pela tela apareceu no painel |
| 2 | Escrita limpa o cache | confirmado | editar pela tela e encerrar pela lista refletiram na recarga seguinte, sem esperar 30 s |
| 3 | HTML do servidor, `split` e `single` | confirmado | `curl` com cookie de sessão traz o texto nos dois arranjos; deslocamento de layout 0,0002; nenhum aviso de hidratação no console em `split` |
| 4 | Fechar pelo teclado | **derrubado** em parte | Tab chega a "Fechar aviso" (36 × 36 px, anel de 3 px), Enter leva o foco a "Aviso fechado"; recarregar, navegar e trocar de idioma não trazem a faixa; o botão voltar traz (D1) |
| 5 | API parada e lenta | confirmado para a leitura do aviso | HTML em 0,17 a 0,23 s normal; 1,08 a 1,11 s com `active` atrasada 5 s; 0,13 a 0,18 s com a conexão derrubada; sem faixa e sem toast. Com a API inteira parada, ver "Fora do escopo desta feature" |
| 6 | Fim com a aba aberta | confirmado | a faixa saiu sem recarregar e não voltou na recarga |
| 7 | Personificação | confirmado | o admin em "Painel do usuário" vê a faixa; `POST` nesse estado dá `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` |
| 8 | Fuso | confirmado | criado 10:00 a 11:00 em `America/Sao_Paulo`; em `Asia/Tokyo` a lista e a edição mostram 22:00 e 23:00 |
| 9 | Formulário | confirmado | erro de janela sob a data de fim; texto vazio; `//`, `http://`, `javascript:`, `mailto:`, credencial e `\` recusados; clique duplo e Enter repetido geram um `POST`; id inexistente mostra "Aviso não encontrado" |
| 10 | Encerrado pela URL | confirmado | nível, textos, link, datas e horas desabilitados; sem "Salvar". Em aba sem histórico, "Voltar" não faz nada; o breadcrumb funciona |
| 11 | Lista | confirmado | confirmação "Sim / Não"; depois de encerrar o foco fica num campo (`INPUT`), não no `body`; 20 linhas e mais 5 em "Carregar mais"; vazio e busca sem resultado; em 390 px a tabela rola dentro do próprio quadro (910 px em 358 px) e a página não |
| 12 | Trilha | confirmado em `/admin/audit`; atividade da conta não verificável pela tela | rótulos nos três idiomas; nenhum texto ou link nos eventos. O `/admin/account` não tem a lista de atividade |
| 13 | Visual | confirmado | ver "Impeccable" e "Evidências" |

Do handoff, o único item a mais era o atalho do cookie, confirmado como D1.

Uma observação sobre o item 9: três `click()` disparados no mesmo tick por script criaram três avisos. Nenhum gesto de
pessoa produz isso, e os dois gestos reais criaram um só.

## Fora do escopo desta feature

Com o processo da API parado, `/pt-br` responde 307 para `/pt-br/sign-in`, que responde 307 para `/pt-br`, e o navegador
mostra `ERR_TOO_MANY_REDIRECTS`. O diff não toca proxy, sessão nem os redirecionamentos, então atribuo o laço ao que já
existia (não rodei a `main` para comparar). A spec liga o assunto à decisão estacionada E25 (API fora do ar). Vale um card
próprio.

## Cobertura e comandos

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter app test` (antes dos testes novos) | 227 arquivos, passou |
| `pnpm --filter api test` (antes dos testes novos) | 190 arquivos, passou |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `pnpm turbo run lint typecheck test` (raiz, sem `--force`, 0 de 30 em cache) | 30/30; app 2045, api 2899, web 502, design-system 313, auth 282, email 260, shared 149, next-config 78, i18n 74, security 65, analytics 58, e2e 41, sdk 41, payments 19 |
| `test:emulator` da `api`, JDK 21, portas próprias | 20 arquivos, 431 testes |
| `pnpm --filter app typecheck`, `pnpm --filter api typecheck` | passou |
| `pnpm check` | 1565 arquivos, sem erro |

Não rodei o comando literal `pnpm test`: ele lê as portas do `firebase.json`, e a 8080 estava ocupada pelo emulador de outro
worktree. Rodei as duas metades em separado. Para o `test:emulator` usei uma cópia temporária da configuração do Vitest
apontando para as minhas portas, apagada em seguida. Não rodei `pnpm e2e` nem `pnpm build`.

### Testes criados

| Arquivo | O que prova |
|---------|-------------|
| `apps/app/__tests__/announcementScreens.test.tsx` (novo) | lista (ações só nos não encerrados, vazio, erro), edição (só leitura, envio, não encontrado), criação vazia |
| `apps/app/__tests__/announcementBanner.test.tsx` | caminho fora da zona do painel no `single` |
| `apps/api/__tests__/announcementRoutes.test.ts` | `GET` da lista e por id, com 404, cursor e 403; criar, editar e encerrar limpam o cache |
| `apps/api/__tests__/announcementActiveQuery.emulator.test.ts` (novo) | consulta `endsAt > agora` contra o Firestore e datas devolvidas em ISO |

O teste de emulador é o único caro. Ele se justifica porque o Firestore ordena por tipo antes de valor: uma data gravada
como texto sairia da consulta sem erro, e o repositório mockado não mostra isso.

## Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| Lista, formulário e edição sem teste de componente | fechada |
| Consulta do repositório sem teste no emulador | fechada |
| Limpeza do cache por `POST`, `PUT` e `end` | fechada |
| `GET /announcements` e `GET /announcements/[id]` | fechada |
| Aviso de alterações não salvas | fora de escopo |
| Teste de `apps/web` que falhou uma vez | aberta sem nome; não repetiu (502 de 502) |
| `SENSITIVE_ACTION_COUNT` se outra branch entrar antes | sem efeito hoje |
| `CHANGELOG.md` | fora de escopo (`/spec --close`) |
| Componente sem teste para D1 | aberta, junto da correção |

## Critérios de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Publicar um aviso sem deploy | ✅ | e2e |
| Texto do idioma padrão obrigatório | ✅ | unit, rota, API real, e2e |
| Texto no idioma de cada pessoa | ✅ | e2e |
| Janela de exibição e fuso | ✅ | API real, e2e |
| O aviso some sozinho no fim | ✅ | e2e, unit |
| Encerrar antes do prazo | ✅ | e2e, API real |
| Aviso encerrado só para leitura | ✅ | e2e, componente |
| Um aviso por vez | ✅ | unit, API real |
| Fechar vale para aquele navegador | ❌ | e2e (D1) |
| Texto novo reaparece, prazo novo não | ✅ | chave medida na API real e unit; não repeti "fechar, editar o texto, ver voltar" no navegador |
| Link seguro | ✅ | unit, API real, e2e. No `single`, a navegação até a landing ficou sem medir: não subi o rewrite entre zonas |
| Falha na leitura do aviso não afeta o painel | ✅ | e2e com atraso e conexão derrubada |
| Painel com a API inteira fora do ar | ❌ | e2e; laço anterior à feature |
| Sem salto de layout nos dois arranjos | ✅ | e2e a 320, 390 e 1280 px |
| Faixa acessível | ✅ | e2e, medição de contraste |
| Só o admin gerencia | ✅ | rota e API real (401, 403) |
| Trilha de auditoria | ✅ | e2e, emulador |
| Rótulos na atividade da conta | 🔒 | dicionário e typecheck; o admin não alcança a tela |
| Lista do admin | ✅ | e2e, componente |
| Cookie declarado | ✅ | política servida pela `web` nos três idiomas, `PRE-PRODUCTION.md`, unit |

17 ✅, 2 ❌, 1 🔒. Dos dois ❌, só "Fechar vale para aquele navegador" é desta feature.

## Evidências e2e

- Contraste na faixa, claro: título e ícone 6,3, texto 17,76, link 6,44. Escuro: 9,53, 16,31 e 7,29.
- Foco por teclado: um anel de 3 px no link e no botão de fechar, sem `outline` somado.
- 200 caracteres sem espaço: `scrollWidth` igual à largura em 320, 390 e 1280 px. A faixa ocupa 322 de 844 px no celular.
- Faixa junto da de e-mail não confirmado: a do aviso vem em cima.
- Lista com a API do aviso derrubada: "Não foi possível carregar os avisos." e "Tentar de novo", que recupera as 20 linhas.
- Carregamento da lista com 5 s de atraso: esqueleto, sem linhas.
- Salvar um aviso sem mudar nada pela tela: a contagem de eventos da trilha não mudou.
- Prints em `test/e2e/` (ignorados pelo git). Enviei 12 ao board: lista, criar, editar e trilha em claro e escuro, faixa em
  claro e escuro e dois no celular.

## Impeccable

`audit` feito por leitura e medição no navegador. O detector (`impeccable detect`) voltou sem achados. Não há `PRODUCT.md`
nem `docs/product/` preenchido como contexto; usei `docs/DESIGN.md` como contrato. Não gravei o relatório da skill no
projeto. A revisão das telas novas no formato `critique` foi só minha, sem os subagentes que a skill prevê, e sem nota.

| Tela | A11y | Performance | Tema | Responsivo | Integridade | Total |
|------|------|-------------|------|------------|-------------|-------|
| Faixa | 4 | 4 | 4 | 3 | 4 | 19/20 |
| Lista | 3 | 4 | 4 | 3 | 4 | 18/20 |
| Criar e editar | 3 | 4 | 4 | 3 | 4 | 18/20 |

Sem P0 ou P1.

O `sloplint` estático deu 1 `FAIL` (26a) e 2 `REFLEX` na faixa e na lista. O `FAIL` é falso positivo, pelo anel medido
acima. O modo renderizado não rodou porque não há `puppeteer-core` na máquina.

### Sugestões de design

- P2: D1, descrito acima.
- P3: quando só um campo da linha tem erro, a data e a hora de fim desalinham em 13 a 14 px.
- P3: o texto tem `maxLength` de 200 e nenhum contador; quem colar um texto maior não vê que ele foi cortado.
- P3: "Voltar" do aviso encerrado não faz nada quando não há histórico.
- P3: texto longo deixa as linhas da lista muito altas no celular.
- P3: o botão "Mais ações" mede 32 px e o link "Saiba mais" 20 px de altura. Passam na regra de 24 px por espaçamento; o
  botão vem do design system.

Não há animação no diff, então as skills de movimento não se aplicam. Teclado virtual cobrindo campo, aparelho real e o
limite de 7 dias do Safari para cookie gravado por script ficaram sem verificação.

## Cross-check

| Eixo | Conferido |
|------|-----------|
| `app` × `web` | a `web` só muda a política de privacidade (200 e cookie listado nos três idiomas) |
| Comum × admin × personificação | os três, na tela ou na API |
| `subscription` × `simple` | só `subscription`; o diff não lê o modo de produto |
| `split` × `single` | `split` completo; `single` com publicar, fechar, link e D1 |
| Celular × desktop | 320, 390 e 1280 px |
| Claro × escuro | os dois |
| Idiomas | pt-br, en, es |

## Ambiente

- Subi: emuladores Auth 9399, Firestore 8380 e Storage 9499 (configuração em `/tmp`), `api` 3102, `app` 3100 (`split`, depois
  `single`), `web` 3101 e um proxy 3103 para atrasar ou derrubar respostas.
- Não reutilizei serviço nenhum. A 8080 e a 9150 eram de outro worktree e continuaram de pé.
- Derrubei tudo o que subi; as portas acima e as auxiliares 4600, 4700 e 9350 ficaram livres. Fechei só as minhas sessões do
  `agent-browser`.
- Os dados viveram só no emulador e se foram com ele. Nenhuma conta em projeto real.

## Follow-ups

1. Corrigir D1 e acrescentar o teste (volta para o `/develop`).
2. Card para o laço de redirecionamento com a API fora do ar.
3. Pendências de infra da feature: nenhuma.

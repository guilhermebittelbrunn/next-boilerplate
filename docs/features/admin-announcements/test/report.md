# Teste: avisos do admin no painel

QA em 2026-12-23, na branch `feat/admin-announcements`, com emuladores do Firebase e contas do seed. Ninguém acompanhou a
rodada.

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

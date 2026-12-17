# Relatório de QA: lista de espera na landing (`prelaunch-waitlist`)

Rodada autônoma do `/cycle`, 2026-12-17. Branch `guilhermebittelbrunn/spec-passive-income-systems` (não protegida;
o nome fora do padrão já é pendência registrada pelo `/review`). Nenhum commit, nenhuma branch criada, nenhum arquivo
de teste novo. O working tree também carrega `kickoff-market-fields` e a triagem de `specs/`; nada disso entrou aqui.

Resultado: 23 critérios aprovados, nenhum reprovado, 4 não verificáveis neste ambiente. Nenhum defeito de produção.
O único gate vermelho é o `api#test:emulator` do `pnpm test` da raiz, por causa do ambiente (ver Cobertura).

## Cobertura

| Comando | Resultado |
|---|---|
| `pnpm test` (raiz) | falhou só em `api#test:emulator`: um emulador do Firestore de outro worktree (PID 29249, órfão desde 11/12, `--rules` apontando para `~/.agent-board-runner/worktrees/...`) ocupa a 8080 sem o Storage, e o script recusa rodar com só um dos dois de pé. O processo não é desta rodada e não foi tocado |
| `pnpm turbo run test --continue` | 14 de 14 tarefas verdes (13 do cache): `api` 171 arquivos / 2642 testes, `app` 203 / 1805, `web` 49 / 451, `@repo/email` 8 / 247, `@repo/sdk` 6 / 35, `@repo/internationalization` 8 / 74 (paridade), mais `auth` 266, `design-system` 309, `shared` 125, `security` 65, `analytics` 55, `next-config` 39, `payments` 19, `e2e` 41 |
| suíte do emulador da `api` contra emuladores próprios (Firestore 8180, Storage 9399, Auth 9299), com cópia temporária do `vitest.emulator.config.mts` apontando para essas portas, apagada depois | 16 arquivos / 364 testes passando. É a mesma suíte do `test:emulator`; só as portas mudaram |
| `pnpm turbo run typecheck --filter=api --filter=app --filter=web --filter=@repo/email --filter=@repo/sdk` | 5 de 5 verdes (cache) |

`pnpm check` não foi remedido: o `/review` mediu e esta rodada não alterou nenhum arquivo de código. Sem `--force`;
não houve motivo para desconfiar do cache.

Testes novos: nenhum. Ver "Decisões de custo de teste".

## Verificar no `/test` (lista do `review.md`)

1. **Página de saída e GA4: confirmado.** Com consentimento aceito e um ID de medição falso na web, o `collect` do
   `page_view` saiu com `dl=http://localhost/pt-br/waitlist/leave`, sem `token=`. O Vercel Analytics (modo debug)
   registrou `[view] http://localhost:3001/pt-br/waitlist/leave`, também sem query. Medido em `next dev`; no build de
   produção a ordem entre o efeito e o `gtag.js` não foi medida.
2. **Reload da página de saída: confirmado.** Depois do `replaceState`, a URL ficou `/pt-br/waitlist/leave` e o reload
   mostrou "Link incompleto". O fluxo 8 reescrito também passou: clicar em "Leave the list" mostrou "You left the
   list"; reabrir o mesmo link em es e clicar de novo mostrou "Saliste de la lista"; o documento sumiu uma vez só.
3. **Consultas reais contra o emulador: confirmado.** `count()` total e `count()` com `createdAt >=` devolveram 3/3,
   depois 2/2 após uma saída; `orderBy("createdAt", "desc")` ordenou o CSV da mais recente para a mais antiga;
   `where("tokenHash", "==")` encontrou e apagou o documento. Nenhuma consulta pediu índice composto.
4. **Deduplicação ponta a ponta: confirmado.** `qa-waitlist@example.com` e depois `  QA-Waitlist@Example.com ` (pela
   API e pelo formulário em es) deram a mesma resposta e a mesma tela; ficou um documento só, e o log da API mostra um
   único `[email] skipped` por endereço novo.
5. **Modo ligado só na web: confirmado.** API respondeu `503 WAITLIST_UNAVAILABLE`; o formulário mostrou "A lista de
   espera não está aberta no momento.", "The waitlist is not open right now." e "La lista de espera no está abierta
   en este momento.".
6. **Header no modo ligado: confirmado.** Desktop: o link leva a `/pt-br#waitlist`, a página rola até o formulário
   (topo em 166 px) e o Tab seguinte cai no campo de e-mail. O foco em si fica no link clicado; quem cai no formulário
   é o ponto de partida da navegação sequencial. Móvel (390 px): o botão fica na barra do header, fora do menu; com o
   menu aberto, o clique fecha o menu (`aria-expanded="false"`) e rola até o formulário.
7. **Anel de foco do link da política: confirmado.** `:focus-visible` com `outline: auto 1px` na cor do acento,
   deslocamento de 1 px; visível no recorte em claro e em escuro.
8. **CSV no Excel ou Numbers: 🔒.** Os bytes foram conferidos: começa com `EF BB BF`, linhas em CRLF, cabeçalho com
   "inscrição" legível em UTF-8 e a célula `'+qa-waitlist@example.com`. Abrir no Excel ou no Numbers não foi possível
   nesta rodada.
9. **Salto de layout da seção do admin: confirmado sem salto.** Com a API desligada e zero inscritos, a seção não
   aparece e o CLS do início do admin foi 0,0002 (o mesmo valor com a seção visível). O caminho "sem prefetch" não se
   reproduziu: o prefetch roda no servidor em todo carregamento da página, inclusive vindo de outra rota do admin.
10. **Entrega real do e-mail e rate limit: 🔒.** Sem Resend, a API registra `[email] skipped
    template=waitlist-confirmation reason=not-configured locale=<idioma>`, sem e-mail nem token. Sem `ARCJET_KEY`,
    não há limite para medir.

## Critérios de aceite com status

O quadro completo está em `test/criterios-aceite.md`. Meio de verificação de cada item:

| Critério | Status | Meio |
|---|---|---|
| Modo ligado troca os chamados de cadastro | PASS | e2e (snapshot com `href` de todos os links, pt-br/en/es) |
| Modo desligado mantém a landing de antes | PASS | e2e (web reiniciada com a variável vazia) + `prelaunchCta.test.tsx`, `pricingPage.test.tsx` |
| Inscrição válida grava e foca o sucesso | PASS | e2e + leitura do documento no emulador |
| Consentimento ausente/falso bloqueia | PASS | e2e (en, zero requisição) + rota (curl: 400) |
| E-mail inválido ou só espaços | PASS | e2e (es, zero requisição) + rota (curl: 400) |
| Reinscrição não revela existência | PASS | e2e + rota + emulador |
| Honeypot | PASS | rota (curl: 200, nenhum documento) |
| E-mail com `+` aceito e seguro no CSV | PASS | rota + CSV baixado |
| `WAITLIST_UNAVAILABLE` nos 3 idiomas | PASS | e2e (API reiniciada desligada) |
| Saída com token válido | PASS | e2e (token plantado no emulador) |
| Saída repetida e token desconhecido | PASS | e2e + rota (curl: 200, 400, 405) |
| Token sai da URL; reload | PASS | e2e |
| Page view sem token | PASS | e2e (requisições de rede + console) |
| Saída com modo desligado | PASS | e2e + rota |
| Duplo clique | PASS | e2e (`dblclick`: 1 POST de saída, 1 GET de exportação) |
| Seção do admin | PASS | e2e (pt-br claro/escuro desktop, en claro, es escuro 390 px) |
| Exportação CSV | PASS | e2e (download em pt-br e es) |
| CSV no Excel/Numbers | 🔒 | manual |
| Modo desligado com inscritos | PASS | e2e |
| Seção some sem inscritos, sem salto | PASS | e2e (CLS) |
| Rotas do admin exigem admin | PASS | rota (curl com token do emulador: 401, 403, 200) |
| Admin personificando | 🔒 não coberto | — |
| Header desktop e menu móvel | PASS | e2e |
| Anel de foco do link | PASS | e2e |
| Contraste | PASS | e2e (medição por script) |
| Entrega real do e-mail | 🔒 | exige Resend |
| Rate limit | 🔒 | exige `ARCJET_KEY` |

## Decisões de custo de teste

- **Rotas `waitlist`, `waitlist/leave`, `summary`, `export`**: os testes com repositório mockado
  (`waitlistRoutes.test.ts`, `waitlistAdminRoutes.test.ts`) já cobrem status, `error.code`, guard, honeypot e o
  modo degradado. As consultas reais (contagem, `orderBy`, `where` por hash) foram medidas uma vez contra o emulador
  nesta passada. Não criei teste de emulador permanente: nenhuma consulta depende de índice composto nem de regra de
  segurança, e o repositório usa só `count()`, `orderBy` e `where` simples do `BaseRepository`.
- **Header no modo ligado**: percorrido no browser (desktop e menu móvel). Não criei o teste jsdom: o comportamento
  que importa (rolagem, foco depois da navegação por âncora, fechar o menu) só existe com página de verdade.
- **Página `waitlist/leave/page.tsx`**: percorrida no browser com token, sem token e após reload; o `noindex` já está em
  `sitemap.test.ts`.
- **CSV e template de e-mail**: `buildCsv.test.ts` e os testes do template já cobrem; o download real conferiu bytes.

## Lacunas herdadas

| Lacuna (handoff / review) | Veredito |
|---|---|
| Header no modo ligado sem teste unitário | **Fechada aqui** no browser; o teste jsdom saiu de escopo (ver acima) |
| Repositório contra Firestore real ou emulador | **Fechada aqui** por medição; sem teste permanente, como o `/review` recomendou |
| `waitlist/leave/page.tsx` além do metadata | **Fechada aqui** no browser |
| Ordem GA4 × `replaceState` | **Fechada aqui** em `next dev`; build de produção continua aberto, baixo risco |
| CSV no Excel/Numbers | **Continua aberta** (🔒) |
| Entrega do e-mail e rate limit | **Continua aberta** (🔒, infra externa) |
| Salto de layout sem prefetch | **Fechada aqui**: CLS 0,0002; o caso sem prefetch não ocorre no fluxo normal |
| `api#test:emulator` falhando no `pnpm test` da raiz | **Continua aberta** no `pnpm test` desta máquina por causa do emulador alheio na 8080; a suíte em si passou (364 testes) contra emuladores próprios |

## Evidências e2e

Stack subida com `next dev` em 3000/3001/3002 e emuladores próprios em portas alternativas, com `ARCJET_KEY` vazia e
sem Resend. Conta de admin: a semente do emulador (`admin@example.com`, senha publicada em `docs/SETUP.md`, existe só
no emulador). Inscrições de QA: `qa-waitlist@example.com`, `qa-waitlist-2@example.com`, `+qa-waitlist@example.com`.

- Home pt-br, modo ligado, desktop escuro: `h1` "Monorepo Next.js para quem lança MVPs em série" vence a tela; abaixo,
  "Entre na lista de espera", campo "E-mail" com placeholder `voce@exemplo.com`, caixa de consentimento com o link
  "Política de Privacidade" e o botão "Entrar na lista", que é o único acento do hero.
- Home es, claro: depois do envio, "Tu correo está en la lista" com o texto "Te avisaremos cuando abramos. Si el correo
  es nuevo, en unos instantes llega una confirmación con el enlace para salir."; o foco vai para esse título.
- `/pricing` pt-br, claro: cartão "Entre na lista de espera" abaixo do título "Preços"; abaixo, "Planos em breve" (sem
  Stripe local, não há plano para medir a troca do CTA de plano, que fica coberta por `pricingPage.test.tsx`).
- Mobile 390 px, escuro: sem rolagem horizontal (`scrollWidth` 375 com barra de rolagem); botão "Entrar na lista" do
  formulário com 343 × 44 px; campo de e-mail 343 × 36 px com fonte de 16 px (o iOS não dá zoom); checkbox 16 × 16 px
  dentro de um rótulo clicável; botão do header 116 × 32 px.
- Admin pt-br escuro, 1440 px: "Lista de espera", "Inscritos 3", "Últimos 7 dias 3", botão "Exportar CSV"; o número
  de inscritos vence a seção. Em es, 390 px: botão 148 × 36 px, sem rolagem horizontal.
- Admin com a API desligada e inscritos: aviso "A lista está fechada para novas inscrições. Quem já entrou continua
  aqui até sair ou até a lista ser apagada.", contraste de 7,32:1 no escuro.
- Contraste mínimo medido: formulário 5,76:1 (claro) e 7,78:1 (escuro); página de saída 6,02:1 e 7,32:1; seção do
  admin 5,76:1 e 7,32:1.
- Evento `generate_lead` do envio: `en=generate_lead&ep.form=waitlist`, sem e-mail.

Prints de apoio em `test/e2e/` (`01-home-hero-light-desktop.png` a `17-home-off-light.png`, mais `crop-dark.png` e
`crop-light.png` do anel de foco). O `.gitignore` descarta a pasta; o texto acima é a evidência.

## Impeccable

`impeccable detect` nas URLs servidas (home, `/pricing`, `/waitlist/leave`) e nos quatro `.tsx` do diff. O launcher
rodou; o projeto não tem `PRODUCT.md`, então o contexto usado foi o `docs/DESIGN.md`. A rota do admin exige sessão e
não foi escaneada pelo detector; foi medida com o `agent-browser`.

| Tela | Acessibilidade | Performance | Tema | Responsivo | Integridade |
|---|---|---|---|---|---|
| Formulário (home e `/pricing`) | 3 | 4 | 4 | 3 | 3 |
| Página de saída | 4 | 4 | 4 | 4 | 4 |
| Seção do admin | 4 | 4 | 4 | 3 | 4 |

Achados do detector: `overused-font` (Geist) em todas as páginas e `nested-cards` duas vezes na home. Os dois são do
sistema de design e do mock do hero que já existiam, não deste diff. Nenhum P0/P1.

### Sugestões de design (P2/P3, não bloqueiam)

- **P2, alvo de toque**: checkbox de consentimento com 16 × 16 px e link da política com 16 px de altura, colados no
  rótulo. O rótulo inteiro marca a caixa, então o alvo efetivo é maior, mas tocar perto do link pode abrir a política
  em vez de marcar. Vem do `Checkbox` do design system.
- **P3, erro em dobro**: no `WAITLIST_UNAVAILABLE`, a mesma mensagem aparece no alerta inline e num toast, os dois com o
  "Código do erro" (id da requisição). Em 390 px o toast cobre o botão de envio por alguns segundos. É o padrão do
  formulário de contato, que o handoff diz ter seguido.
- **P3, copy**: no `/pricing` em modo de pré-lançamento, o subtítulo continua "Assine pelo painel. Pagamento, troca de
  plano e cancelamento passam pelo portal da Stripe.", logo acima de um formulário que diz "Ainda não abrimos".
- **P3**: botão "Entrar na lista" do header com 32 px de altura no celular, abaixo dos 44 px recomendados. É o tamanho
  do botão "Cadastrar" que ele substitui.

As outras lentes da passada: nada novo anima (a troca formulário → sucesso é instantânea), então
`animation-performance` e `review-animations` não tinham o que medir. O `sloplint` em modo renderizado não rodou: na
hora em que a web estava com o modo ligado, a passada já tinha coberto contraste e overflow por medição direta.
`seo-audit` e `ai-seo` não rodaram; a única página pública nova é `noindex`.

## Ambiente do e2e

- Portas 3000, 3001, 3002, 9099 e 4001 estavam livres. A 8080 estava ocupada pelo emulador de Firestore de outro
  worktree (PID 29249), que não foi tocado.
- Subi emuladores próprios (Auth 9299, Firestore 8180, Storage 9399, hub 4410, logging 4510, websocket 9250, sem UI)
  com uma cópia do `firebase.json` no scratchpad da sessão, e `api`, `app` e `web` com `next dev` nas portas padrão,
  com variáveis vindas de arquivos de env no scratchpad (nenhum `.env` do repo foi criado nem alterado). A API e a web
  foram reiniciadas uma vez cada para medir os modos desligados.
- Teardown: os cinco processos encerrados pelo PID guardado; 3000, 3001, 3002, 9299, 8180, 9399, 4410, 4510 e 9250
  conferidas livres no fim. O browser do `agent-browser` (sessão `qawl`) foi fechado.

## Estado de dev alterado

Nenhum projeto Firebase real foi tocado e nenhuma conta foi criada. Os documentos `waitlistEntry` de QA viveram só no
emulador próprio, foram apagados no fim da passada, e o emulador foi encerrado. Para o teste do GA4 a web rodou com o ID
de medição falso `G-QATEST0000`; o bloqueio de rede do `agent-browser` não pegou e os `collect` chegaram ao
`google-analytics.com` com esse ID falso e URLs de `localhost`, sem dado pessoal.

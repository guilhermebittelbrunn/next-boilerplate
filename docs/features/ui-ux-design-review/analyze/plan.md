# Plano: revisão de UI/UX e performance do front-end do core

Spec de origem: `specs/features/ui-ux-design-review.md`, com a ampliação de escopo de 2026-12-02. O problema, a
evidência e o corte de MVP vêm dela. Este plano junta as duas passadas do `/analyze`: a primeira (achados G# e M#,
lotes 1 a 5 originais, decisões da seção 10) e o pente fino em quatro frentes, cujos relatórios completos ficam como
anexos:

- [`sweep-app.md`](sweep-app.md): painel (`apps/app`), achados A01 a A35;
- [`sweep-web.md`](sweep-web.md): landing (`apps/web`), achados W01 a W33;
- [`sweep-ds.md`](sweep-ds.md): `packages/design-system`, achados D01 a D25, com a tabela de contraste dos tokens;
- [`sweep-perf.md`](sweep-perf.md): performance do front-end, achados P01 a P16, com o JavaScript inicial por rota.

Os achados novos desta consolidação, das três skills que nenhuma frente tinha rodado, levam o prefixo X (seção 0.2).

Não é um slice SDK → API → app. É uma passada de qualidade sobre telas que já existem. Por isso a Etapa 2 é a lista
consolidada de achados e os lotes de correção, no lugar do blueprint de contrato.

## 0. Como o levantamento foi feito

Tudo por leitura de código e ferramenta estática. Nenhum app subiu, nenhum browser abriu, nenhuma captura foi feita.
A única execução foi o build de produção dos dois apps, para medir o JavaScript de cada rota (`sweep-perf.md` §1). O
que só se prova renderizando está na seção 6, para o `/test`.

### 0.1 Instrumentos

| Instrumento | Onde rodou | Saída |
|---|---|---|
| `hallmark` (sloplint estático, `docs/DESIGN.md` travado) | as três pastas, escopos `app`, `page` e `component` | linha de base na spec; classificação nos anexos e na seção 3.3 |
| `impeccable` (`audit`, `critique`, só leitura) | as três pastas | 0 achados do detector (sem as regras que exigem render); nota por dimensão lida do código |
| `web-design-guidelines` (snapshot `434b7f9`) | as três pastas | achados G, M, A, W, D |
| `anti-ui-slop`, `thinkui-anti-slop` (gate da seção 5) | por tela | pergunta 2 pulada em todas: sem chave do ThinkUI nem do Uizze |
| `frontend-design`, `ui-ux-pro-max` | as três pastas | direção mantida (é o contrato); achados de hierarquia, estados e alvo |
| `emil-design-eng`, `find-animation-opportunities`, `animation-performance`, `animation-vocabulary`, `improve-animations` | as três pastas | anexos |
| `break-ui`, `mobile-native`, `ask-sonner` | as três pastas, por raciocínio, sem fixture | anexos |
| `vercel-react-best-practices` | front-end inteiro + build de produção | `sweep-perf.md` |
| `seo-audit`, `ai-seo`, `copywriting` | `apps/web` | `sweep-web.md` |
| `design-taste-frontend-v1`, `review-animations`, `pick-ui-library` | as três pastas, nesta consolidação | seção 0.2 |

Fatos que mudam a classificação de vários achados:

- O `lucide-react` 0.548.0 põe `aria-hidden="true"` sozinho em ícone sem filho e sem prop de acessibilidade
  (`node_modules/lucide-react/dist/esm/Icon.js:32`). Ícone lucide sem `aria-hidden` explícito não é defeito aqui.
- O bloco `@media (prefers-reduced-motion: reduce)` de `packages/design-system/styles/globals.css:269-286` zera escala,
  deslocamento e rotação do `animate-in`/`animate-out`, o `scroll-behavior` e o `scale` do `.pressable`. Ele não cobre
  `animate-spin`, `animate-caret-blink`, os keyframes do acordeão (`globals.css:166-178`), `active:scale-*` fora do
  `.pressable` nem transições declaradas no componente.
- O anel de foco do contrato (`ring-ring/40`) fica em 1,90:1 sobre `--card` no claro e 2,20:1 no escuro. O WCAG 1.4.11
  pede 3:1. O alfa mínimo é 0,65 no claro e 0,55 no escuro (`sweep-ds.md`, "Contraste dos tokens").
- `packages/design-system/components/ui/navigation-menu.tsx` só é usado pelo cabeçalho da landing, com
  `viewport={false}` e só links (`apps/web/app/[locale]/components/header/index.tsx:14-19, 178-202`). O viewport, onde
  mora o `origin-top-center` inválido (M20), nunca aparece.

### 0.2 As três skills que faltavam

Elas têm `disable-model-invocation: true`. Não foram carregadas pela Skill tool: o `SKILL.md` de cada uma (e o
`STANDARDS.md` da `review-animations`) foi lido e o procedimento aplicado à mão sobre `apps/app`, `apps/web` e
`packages/design-system`.

**`design-taste-frontend-v1`.** Os mostradores padrão da skill (8, 6, 4) dão lugar aos do contrato (`docs/DESIGN.md`
§2: painel 3/3/6, landing 6/4/3). As proibições da seção 7 da skill foram conferidas com `grep` e leitura:

| Proibição | O que foi olhado | Resultado |
|---|---|---|
| Emoji em código, texto ou `alt` | busca Unicode em `apps/app`, `apps/web`, `packages/design-system/components` e nos dicionários | só as bandeiras de `LanguageSwitcher.tsx:18-20` (G1) |
| `h-screen` em vez de `dvh` | busca em `.tsx` | nenhum; `min-h-screen` só no `global-error.tsx` do painel (A14) |
| Violeta, neon, gradiente em texto, preto puro | busca por `purple`, `violet`, `indigo`, `bg-clip-text`, `#000` | nada; o preto que sobra é o véu `bg-black/40` dos overlays, já em D21 |
| Matemática de largura com `calc` em flex | busca por `w-[calc(` | nada |
| Hero centrado com variação acima de 4 | `hero.tsx:16-33` | alinhado à esquerda, com a figura ao lado, como o contrato pede |
| Fileira de três cartões iguais | grades da landing e do painel | `pricing/page.tsx:56` tem três colunas em `xl`, mas é comparação de planos, não fileira de recursos; `inherits.tsx:29` usa 6 colunas desiguais; `MetricStrip` usa linha, não cartão |
| Fonte Inter, serifa no painel | `lib/fonts.ts` | Geist Sans e Mono |
| Nome genérico, número redondo, palavra de enchimento | dicionários da landing | nada; "Entidade 1" a "4" da figura já estão dispensados (`sweep-web.md`) |
| Carregamento com spinner solto | uso de `Spinner` fora dos primitivos | só `AuthPending.tsx:16` e `FullScreenLoader.tsx:17`, em espera sem forma conhecida; as telas com dados usam esqueleto |
| Avatar genérico | fallbacks de imagem | **X06**: o estado de erro do `ResponsiveImage` desenha uma silhueta de pessoa (`responsive-image.tsx:50`), enquanto o `RecordAvatar` usa iniciais (`RecordAvatar.tsx:16-33`) |

**`review-animations`.** Inventário de tudo que anima nas três pastas, medido contra os dez padrões e o `STANDARDS.md`.

| Before | After | Why |
|---|---|---|
| `mode-toggle.tsx:36-37`: ícone escondido com `scale-0` (sol no escuro, lua no claro) | estado escondido em `scale-75 opacity-0`, transição de `transform` e `opacity` | Nada nasce de `scale(0)`; a partir de 0,9 a 0,97 com opacidade (**X01**) |
| `sidebar.tsx:254, 265, 443`: `ease-linear` no recolher | `ease-(--ease-in-out)` | `linear` é para movimento constante; algo que já está na tela e muda de tamanho usa `--ease-in-out` (contrato §3). A duração de 200 ms fica, decisão 2 (**X02**) |
| `select/components/select.tsx:64`: conteúdo do `Select` sem curva | `ease-out duration-(--duration-fast)` | É a única superfície flutuante sem a curva do contrato; cai no `ease` padrão do `tw-animate-css` (**X03**) |
| `apps/web/.../header/index.tsx:286`: painel mobile com `duration-200` sem curva | `ease-out` (o token `--ease-out`) | Mesmo caso: entrada com `ease` padrão (**X04**) |
| `dialog.tsx:64`, `alert-dialog.tsx:64`: entrada e saída com `--duration-base` | saída com `--duration-fast` | Padrão 9: a resposta do sistema fecha mais rápido do que abre (**X05**) |

Veredito da skill, por nível de impacto:

1. Quebra de sensação: animação em ação de teclado no Ctrl/⌘+B da sidebar (dispensada pela decisão 2); `scale(0)` no
   `mode-toggle` (X01).
2. Simplificação: nada a remover além do que o contrato já tira com movimento reduzido.
3. Performance: largura, `left` e `margin` da sidebar (G9 a G12, mantidas pela decisão 2). A altura do acordeão (G8)
   é a exceção documentada pelo `STANDARDS.md` (altura medida); o defeito de G8 continua sendo a falta de movimento
   reduzido, não o custo.
4. Interrupção e tempo: X05. O `pressable` (140 ms, `--ease-out`, 0,97) e o sheet (abre em 300 ms, fecha em 200 ms,
   `--ease-drawer`) estão dentro do padrão.
5. Origem e coesão: popover, dropdown, tooltip e select usam `origin-(--radix-…)`; o diálogo fica centrado, como deve;
   o tooltip pula a animação em `instant-open` (`tooltip.tsx:45`). X02, X03, X04.
6. Acessibilidade: G2 a G8, G15 e M14 (movimento sem `prefers-reduced-motion`).

Decisão: **Block** no estado atual. Com os lotes 1 a 4 e X01 aplicados, vira **Approve**; X02 a X05 ficam como
polimento.

Sem achado: entrada do hero (560 ms, autorizada pelo contrato §2 para marketing, com variante reduzida em
`styles.css:67-71`), fade de 300 ms da imagem do `ResponsiveImage`, polegar do `switch` (só `transform`), barra do
onboarding (`progress.tsx:24`), `animate-pulse` do esqueleto (já com `motion-reduce:animate-none`).

**`pick-ui-library`.** Dependências declaradas em `packages/design-system`, `apps/app` e `apps/web` contra a lista
curada:

| Tarefa | Lista curada | No repositório | Resultado |
|---|---|---|---|
| Toast, drawer, paleta de comandos, OTP, gráfico, tema, classes | Sonner, Vaul, cmdk, input-otp, recharts, next-themes, clsx/cva | os mesmos | nada |
| Estado global | zustand | `apps/app/shared/stores/panelStore.ts` | nada |
| Primitivos acessíveis | base-ui | Radix em quase tudo; `@base-ui/react` só no `combobox` (sem consumidor) e no olho da senha | a skill manda não trocar sem pedido; registrado em D15 |
| Ícone de marca (Google) | fora da lista | `react-icons` por um único ícone, nos dois apps | SVG inline (W32, M21) |
| Busca difusa | fora da lista | `fuse.js` em `apps/app/package.json:27`, sem nenhum `import` | **X07**: remover |
| Datas | fora da lista | `date-fns` em `apps/web/package.json:27`, sem `import` na `apps/web` (o uso é do design system) | **X08**: remover da `apps/web` |
| Ícones duplicados | `lucide-react` (contrato) | `@radix-ui/react-icons` no `mode-toggle` e na `apps/web`; `react-moveable` sem uso | D15, W32 |

`embla-carousel-react` e `react-resizable-panels` servem a primitivos sem consumidor (`carousel`, `resizable`), mas
voltam a cada `pnpm bump-ui --all`. Ficam; o custo de bundle some com P01.

## 1. Etapa 1: produto

- **Objetivo**: tirar do core os defeitos que todo fork herda nas telas que já existem, em acessibilidade, movimento,
  estados de tela e performance do front-end; trocar a bandeira do seletor de idioma do painel pelo nome do idioma; e
  fechar o `"use server"` do dicionário (seção 11), que o usuário decidiu corrigir dentro desta feature.
- **Corte de MVP (da spec)**: levantamento com todas as skills (feito); correção dos graves; seletor sem bandeira;
  pente fino de performance; passada do `/test` com nota antes e depois. O corte final ficou na **opção B**: graves,
  médios e a landing estática (seção 5.1, decisões da seção 10). Só os baixos viram tarefa direta (seção 7).
- **Fora de escopo (da spec)**: marca, paleta, fonte, redesenho da landing, tela nova, animação nova sem achado que a
  justifique, estrutura de navegação do painel. Por isso W09 (trocar a figura do hero pela captura real) vai para o
  backlog, e o vidro das barras fixas fica (dispensado, seção 3.3).
- **Apps e pacotes impactados**: `packages/internationalization` (lote 0 e chaves novas), `packages/design-system`,
  `packages/auth` (lote 6), `packages/analytics` (lote 17), `apps/app`, `apps/web`, `docs/DESIGN.md` (lote 2) e
  `docs/SETUP.md` (lote 16). `apps/api`, `packages/sdk`, Firestore, env nova: N/A.
- **Área do painel**: comum e admin compartilham `Sidebar`, `Navbar`, `LanguageSwitcher`, `LoadErrorState` e o
  `Container`; a correção vale para os dois. Modo de produto (`subscription` × `simple`): indiferente.
- **Impersonação**: A06, A15 e A32 tratam da tela sob impersonação; nenhum lote muda o que a API permite.
- **Seletor de idioma da `apps/web`**: já não tem bandeira
  (`apps/web/app/[locale]/components/header/language-switcher.tsx:16-20`) e é a referência para o do painel.
- **Mudança de comportamento que o usuário vai notar (lote 17)**: com o `AuthProvider` só na entrada e no cadastro, o
  cabeçalho da landing deixa de mostrar "Painel" e "Sair" para quem tem sessão, e o contato deixa de preencher o e-mail
  da conta. A seção 5, lote 17, descreve o que fica no lugar.

## 2. Leitura por superfície

Nota 0 a 4 por dimensão, lida do código, com os achados das quatro frentes. É a linha de base estática; a nota que
vale para a spec ("não cai, sobe onde houve correção") é a que o `/test` mede renderizando.

| Superfície | A11y | Perf | Tema | Responsivo | Integridade | Achados que pesam |
|---|---|---|---|---|---|---|
| Painel comum | 2 | 2 | 4 | 3 | 3 | anel de foco abaixo de 3:1 (C16); bundle de 655 KB gzip por rota (C17); erro de página sem "Tentar de novo" (C23) |
| Admin | 2 | 2 | 4 | 2 | 3 | select de impersonação sem nome (C15); navbar a 390 px pinta a versão desktop antes (C27); C16, C17 |
| Autenticação `apps/app` | 3 | 3 | 4 | 3 | 3 | sem seletor de idioma (C28); convite com erro de rede parece convite inválido (C24) |
| Autenticação `apps/web` | 2 | 2 | 4 | 3 | 3 | `autocomplete` (C13, C14); erro só em toast (C42); Firebase no bundle (C18) |
| Landing (home, preços, legais) | 3 | 2 | 4 | 3 | 3 | toda página dinâmica (C19); 387 KB gzip na home, com Firebase (C18); CTA do topo aparece depois (C18) |
| Design system | 2 | 3 | 3 | 3 | 3 | C16, `--input` a 1,44:1 (C49), movimento sem `prefers-reduced-motion` (C04 a C09) |

O gate da seção 5 por tela está nos anexos (`sweep-app.md` §2, `sweep-web.md` "Leitura por página"). Resumo: pergunta
1 genérica de propósito (é o core do boilerplate); pergunta 2 pulada (sem chave); a pergunta 3 (estados) é a que mais
reprova, no painel; a pergunta 5 (hierarquia) reprova só em Preços (C48); a 6 vai inteira para o `/test`.

## 3. Achados consolidados

Severidade: 🔴 grave, 🟡 médio, 🟢 baixo. Quando o mesmo problema apareceu em duas frentes, virou um item só, com a
severidade mais alta e todos os IDs de origem. Frente: `app`, `web`, `ds`, `perf`, `i18n`, `deps`, ou mais de uma; na contagem, item com duas frentes conta pela primeira, salvo C21, C43, C65 e C83, que contam em "várias".

Coluna "Onde (ui)", só para arquivo de `packages/design-system/components/ui/`, usando as saídas da seção 4: `css`
(`globals.css`, sobrevive ao `bump-ui`), `próprio` (fora do registro do shadcn), `uso` (corrige no consumidor),
`prim+div` (arquivo do registro: corrige no primitivo e entra no teste de guarda e na tabela de divergências).
Coluna "/test": "sim" quando só se confirma renderizando.

### 3.1 Contagem

| Severidade | ds | app | web | perf | várias frentes, i18n ou deps | Total |
|---|---|---|---|---|---|---|
| 🔴 | 10 | 4 | 2 | 3 | 0 | 19 |
| 🟡 | 8 | 12 | 13 | 5 | 2 | 40 |
| 🟢 | 19 | 19 | 19 | 8 | 4 | 69 |
| Total | 37 | 35 | 34 | 16 | 6 | 128 |

155 achados de origem (38 da primeira passada, 35 + 33 + 25 + 16 das frentes, 8 X) viraram 128: 26 se fundiram com
outro e D24 passou para dispensado. Dos 8 X, X01 se juntou a C12, X07 e X08 a C70; os outros cinco são itens próprios.

### 3.2 Tabela

| ID | Origem | Arquivo:linha | Frente | Sev. | Problema | Correção | Onde (ui) | /test |
|---|---|---|---|---|---|---|---|---|
| C01 | G1 | `apps/app/shared/components/ui/LanguageSwitcher.tsx:18-20, 75, 102` | app | 🔴 | Bandeira em emoji para idioma; leitor de tela lê "bandeira: Brasil" | Ícone `Languages` e endônimo com `lang` (lote 7) | | sim |
| C02 | G2 | `apps/app/shared/components/ui/LoadErrorState.tsx:44` | app | 🔴 | `animate-spin` sem movimento reduzido | `motion-reduce:[animation-duration:3s]` (lote 7) | | sim |
| C03 | G3 | `apps/app/shared/components/ui/ScrollToTopButton.tsx:36` | app | 🔴 | `scrollTo` suave em JS ignora o movimento reduzido | `behavior` pelo `matchMedia` (lote 7) | | sim |
| C04 | G4 | `packages/design-system/components/ui/spinner.tsx:14` | ds | 🔴 | Spinner do `Button` sem movimento reduzido | 3 s por volta (lote 1) | css | sim |
| C05 | G5 | `packages/design-system/components/ui/sonner.tsx:28` | ds | 🔴 | Spinner do toast de carregamento | idem | css | sim |
| C06 | G6 | `packages/design-system/components/ui/table.tsx:109` | ds | 🔴 | Spinner do "Atualizar" da tabela | idem | css | sim |
| C07 | G7 | `packages/design-system/components/ui/input-otp.tsx:65` | ds | 🔴 | Caret piscando sem movimento reduzido | `animation: none` (lote 1) | css | sim |
| C08 | G8 | `packages/design-system/components/ui/accordion.tsx:56`, `styles/globals.css:166-178` | ds | 🔴 | Keyframe de altura sem movimento reduzido (FAQ da landing) | `animation: none` (lote 1) | css | sim |
| C09 | G9, G10, G11, G12 | `packages/design-system/components/ui/sidebar.tsx:254, 265, 443, 512` | ds | 🔴 | Transições de largura, `left`, `margin` e `padding` e `active:scale` sem movimento reduzido | `motion-reduce:transition-none` e `motion-reduce:active:scale-100`; transição mantida (decisão 2) (lote 4) | prim+div | sim |
| C10 | G13 | `packages/design-system/components/ui/tabs.tsx:84` | ds | 🔴 | `TabsContent` focável sem indicador (WCAG 2.4.7) | anel no `focus-visible` (lote 4) | prim+div | sim |
| C11 | G14 | `packages/design-system/components/ui/responsive-image.tsx:50` | ds | 🔴 | `<svg>` do erro sem nome; o `alt` some com a imagem (WCAG 1.1.1) | `role="img"` + `aria-label={alt}` (lote 3) | próprio | sim |
| C12 | G15, X01 | `packages/design-system/components/ui/mode-toggle.tsx:36-37` | ds | 🔴 | Sol e lua giram e escalam sem movimento reduzido, e o escondido fica em `scale(0)` | `scale-75 opacity-0` no escondido, transição de `transform` e `opacity`, `motion-reduce:transition-none` (lote 3) | próprio | sim |
| C13 | G16 | `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx:101-120` | web | 🔴 | E-mail e senha sem `autocomplete` (WCAG 1.3.5) | `email`, `current-password`, `spellCheck={false}` (lote 14) | | sim |
| C14 | G17 | `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx:137-174` | web | 🔴 | E-mail, senha e confirmação sem `autocomplete` | `email`, `new-password` (lote 14) | | sim |
| C15 | A06 | `apps/app/shared/components/ui/PanelNavbarControls.tsx:234-247, 274-281` | app | 🔴 | `Select` de impersonação sem nome acessível; com valor, o leitor anuncia só o nome do usuário | `aria-label={navbarCopy.actingAsUserLabel}` nos dois `Select` (chave já existe, "Atuando como") (lote 7) | | sim |
| C16 | D01, M11, D02 | `button.tsx:8`, `action-menu.tsx:173`, `dialog.tsx:73`, `hookformInputPassword.tsx:99`, os primitivos de M11, `styles/globals.css:205` | ds | 🔴 | Anel de foco `ring-ring/40` a 1,90:1 (claro) e 2,20:1 (escuro); `/50` e o `outline-ring/50` também abaixo de 3:1 (WCAG 1.4.11). A M11 da primeira passada padronizaria em `/40` e fixaria a falha | Regra global no `globals.css` que leva o anel a 70 % em `:focus-visible`, `outline-ring` sólido, `docs/DESIGN.md` §4 atualizado, M11 cancelada (lote 2, decisão 6) | css | sim |
| C17 | P01 | `apps/app/shared/components/ui/PanelNavbarControls.tsx:4` e mais 7 imports do barrel (`sweep-perf.md` P01) | perf | 🔴 | Import do barrel `components/ui` leva `recharts`, `cmdk`, `vaul` e `react-day-picker` a toda rota do painel (~245 KB gzip) | Import pelo caminho do arquivo + regra de lint contra o barrel em `apps/*` (lote 8) | | sim (build) |
| C18 | P02, W01 | `apps/web/app/[locale]/layout.tsx:43`, `packages/design-system/index.tsx:51-62`, `packages/auth/provider.tsx:202, 269-290`, `apps/web/.../header/index.tsx:57, 210-260` | perf, web | 🔴 | Toda página da landing monta o `AuthProvider`: Firebase, axios e React Query (112 KB gzip) e um `POST /api/auth/custom-token` por visita. "Entrar" e "Criar conta" só aparecem quando `loading` vira `false`, e empurram o cabeçalho (CLS) | Parte barata: links de visitante desde o primeiro paint (lote 15). Parte estrutural: auth fora do caminho crítico da landing (lote 17, decisão 12) | | sim |
| C19 | P03 | `apps/web/app/[locale]/layout.tsx:29-32`, `packages/internationalization/server.ts:24-37`, `packages/analytics/server.ts:15-30` | perf | 🔴 | `getDictionary()` e `resolveConsentBootstrap()` leem `headers()`/`cookies()` e tornam toda a landing dinâmica | `getTranslations(locale)` pelos `params`, `generateStaticParams`, consentimento lido no cliente (lote 17, decisão 12) | | sim |
| C20 | M1 | `sign-in-form-client.tsx:136-145`, `sign-up-form-client.tsx:189-201` | web | 🟡 | Divisor "ou" em caixa alta a 12 px, linha sem `aria-hidden` | markup do `AuthDivider` do painel (lote 14, arquivo já tocado) | | sim |
| C21 | A01, W03 | `apps/app/app/layout.tsx:69-74`, `apps/web/app/[locale]/layout.tsx:36` | app, web | 🟡 | `scroll-smooth` sem `data-scroll-behavior="smooth"`: o Next 16.4.6 não desliga a rolagem suave na troca de rota | `data-scroll-behavior="smooth"` no `<html>` dos dois apps (lotes 11 e 16) | | sim |
| C22 | A21, D08 | `packages/design-system/components/ui/table.tsx:314` | ds | 🟡 | Busca da tabela em `text-sm` no celular: zoom do iOS em toda lista | `text-base md:text-sm` (lote 5) | próprio (nome do registro, já anotado) | sim (iPhone) |
| C23 | M2, M3, A02, A03 | `Container.tsx:122-136`; `UsersListClient.tsx:24, 221-227`; `AccountSessionsPanel.tsx:133-135`; `OrganizationMembersTable.tsx:143-145`; `OrganizationInvitationsTable.tsx:108-110`; `AccountPurchasesSection.tsx:130` | app | 🟡 | Erro de carga vira lista vazia ou só mensagem, sem "Tentar de novo", em sete telas e cinco tabelas | `onRetry`/`retrying` no `Container`; `LoadErrorState` no lugar do `emptyText` de erro (lote 10) | | sim |
| C24 | A19 | `(unauthenticated)/invite/components/InvitationAcceptance.tsx:84-115` | app | 🟡 | Falha de rede no convite aparece como convite inválido | ramo de falha de carga com `refetch` (lote 10) | | sim |
| C25 | A04 | `apps/app/shared/components/ui/Sidebar.tsx:87-135` | app | 🟡 | Sidebar recolhida: "Conta" abre submenu invisível | no modo ícone, `DropdownMenu` lateral com os subitens (lote 11) | | sim |
| C26 | A05 | `account/(components)/AccountTabs.tsx:76-86, 129-133, 161-172` | app | 🟡 | Trocar de seção da conta descarta edição sem confirmar | `selectTab` passa pelo `useUnsavedChangesGuard` (lote 11) | | sim |
| C27 | A07 | `PanelNavbarControls.tsx:190-254`, `packages/design-system/hooks/useMobile.ts:6,18` | app | 🟡 | A 390 px o navbar do admin pinta a versão desktop e troca; `Select` dentro de `DropdownMenu` | ramos por classe (`md:hidden`/`hidden md:flex`) e `Popover` no lugar do menu (lote 11) | | sim |
| C28 | A08 | `(unauthenticated)/layout.tsx:22-38`, `OnboardingClient.tsx:144-153`, `ConfirmEmailClient.tsx:264` | app | 🟡 | Autenticação e onboarding sem seletor de idioma | `LanguageSwitcher icon` ao lado do `ModeToggle` (lote 11, depois do lote 7) | | sim |
| C29 | A10 | `apps/app/shared/components/ui/ProfileDropdown.tsx:58-69` | app | 🟡 | Gatilho do avatar sem `pressable`, sem hover, foco no contorno nativo | `asChild` com `Button variant="ghost"` (lote 11) | | sim |
| C30 | A12 | `apps/app/shared/components/ui/NotFoundPage.tsx:25-27` | app | 🟡 | 404 sem `h1` (`CardTitle` é `div`) | `<h1>` no título (lote 10) | | |
| C31 | A13 | `apps/app/app/` (só `global-error.tsx`) | app | 🟡 | Erro de render derruba o shell inteiro | `error.tsx` em `(common)/(pages)` e `(admin)/admin/(pages)` com `LoadErrorState` (lote 10) | | sim |
| C32 | A15 | `CommonHomeClient.tsx:146`, `PanelNavbarControls.tsx:190-207` | app | 🟡 | Sob impersonação, início sem aviso de somente leitura; a 390 px o impersonado fica escondido | `ImpersonationReadOnlyNotice` no início; nome truncado no gatilho mobile (lote 11) | | sim |
| C33 | A20 | `onboarding/(components)/OnboardingClient.tsx:45-51, 154-177` | app | 🟡 | Ao avançar de etapa o foco cai no `body` | focar o `h2` da etapa (lote 11) | | sim |
| C34 | M4 | `sign-up-form-client.tsx:176-185` | web | 🟡 | Submit do cadastro sem `loading` | `loading={isSubmitting}` (lote 16) | | sim |
| C35 | M5, W04 | `apps/web/.../header/language-switcher.tsx:41-50, 65-102` | web | 🟡 | Nome acessível sem o texto visível; idioma atual sem marca; troca perde `?redirect=`; itens não são links | `DropdownMenuRadioGroup`, `Link` com `hrefLang` e query preservada (lote 16) | | sim |
| C36 | M6 | `apps/web/.../header/index.tsx:284-351` | web | 🟡 | Menu mobile continua aberto quando o foco sai (WCAG 2.4.11) | fechar no `focusout` para fora (lote 16) | | sim |
| C37 | M7 | `packages/design-system/components/ui/sheet.tsx:79` | ds | 🟡 | Fechar do sheet com `focus:ring-2`, sem `pressable` | anel do contrato e `pressable` (lote 5) | prim+div | sim |
| C38 | M8 | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/playground/page.tsx` | app | 🟡 | Cerca de 115 textos fixos em pt-br e `toLocaleString("pt-BR")` (:330) | dicionário nos três idiomas (lote 12) | | |
| C39 | W02 | `apps/web/.../(home)/components/hero.tsx:36-38`, `cta.tsx:30-32` | web | 🟡 | "Criar conta" leva à entrada do painel; três destinos para a mesma ação | cadastro do painel com `NEXT_PUBLIC_APP_URL`, senão o da landing (lote 16, decisão 10) | | sim |
| C40 | W05 | `apps/web/.../header/index.tsx:180-202, 296-306` | web | 🟡 | Menu sem `aria-current` nem estilo de ativo | `aria-current="page"` e `text-foreground` (lote 16) | | sim |
| C41 | W06 | `apps/web/.../contact/components/contact-form-client.tsx:92-103` | web | 🟡 | Sucesso do contato não é anunciado; foco no `body` | foco no título do sucesso (lote 16) | | sim |
| C42 | W07 | `contact-form-client.tsx:62-63`, `sign-up-form-client.tsx:52-53`, `packages/auth/provider.tsx:530-531` | web | 🟡 | Erro de envio só em toast | `form.setError("root")` com `role="alert"` acima do botão (lote 16) | | sim |
| C43 | W08, A14, W30 | `apps/web/app/global-error.tsx:31-46`, `apps/app/app/global-error.tsx:31-47` | web, app | 🟡 | Erro global sem instrução nem saída; `min-h-screen`; sombra fora dos tokens | descrição + link para o início; `min-h-dvh`; `Card` sem sobrescrever (lotes 10 e 16) | | sim |
| C44 | W09 | `apps/web/.../(home)/components/product-preview.tsx:20-119` | web | 🟡 | Figura do hero montada à mão; a captura real existe em `public/showcase/` | fora do corte (redesenho); backlog | | |
| C45 | W10 | `packages/seo/metadata.ts:18-31`, `apps/web/shared/lib/seo.ts:37-47` | web | 🟡 | `metadataBase` e sitemap de origens diferentes fora da Vercel | `new URL(getWebBaseUrl())` (lote 16) | | sim |
| C46 | W11 | `apps/web/app/[locale]/(home)/page.tsx:43` | web | 🟡 | Logo do JSON-LD aponta para `/icon.png`, que dá 404 | ícone em `public/` ou caminho gerado (lote 16) | | sim |
| C47 | W12 | `apps/web/proxy.ts:89-96` | web | 🟡 | Com Arcjet, robôs de IA recebem 403 e o `robots.txt` libera tudo | liberar `CATEGORY:AI` e documentar no `docs/SETUP.md` (lote 16, decisão 9) | | |
| C48 | W19, M19 | `pricing/components/plan-card.tsx:72-81`, `contact-plan-card.tsx:41-50` | web | 🟡 | Todos os CTAs de preço em `outline` e com o mesmo texto | planos em estilo primário, "Falar com a equipe" em `outline`; nome do plano em sr-only (lote 16) | | sim |
| C49 | D03 | `packages/design-system/styles/globals.css:34, 90` | ds | 🟡 | `--input` a 1,44:1 contra `--card`: borda de campo, checkbox e trilho do switch | trilho do switch e borda do checkbox no primitivo; borda dos campos medida no `/test` (lote 5, decisão 7) | prim+div | sim |
| C50 | D04, D05, D06, D19 | `packages/design-system/components/ui/label.tsx:19, 22, 27` | ds | 🟡 | Cinza cru do Tailwind; asterisco com classe inexistente e lido em voz alta; `mb-1.5` somando ao `gap`; `bump-ui` quebra sete arquivos que usam `invalid`/`required` | tokens, `<span aria-hidden className="text-destructive">`, sem `mb`; guarda no lote 4, correção no lote 5 (decisão 8) | prim+div | sim |
| C51 | D07 | `packages/design-system/components/form/hookform/hookformInputPassword.tsx:77-107` | ds | 🟡 | Senha longa corre sob o ícone do olho | `pr-10` no `Input` (lote 5) | próprio | sim |
| C52 | D09 | `packages/design-system/components/ui/select/index.tsx:304` | ds | 🟡 | Busca do `Select` sem nome acessível (usada em `AuditFilters.tsx:100`) | `aria-label` (lote 5) | próprio | |
| C53 | D10 | `packages/design-system/components/ui/mode-toggle.tsx:41-47` | ds | 🟡 | Menu de tema sem marcar o ativo | `DropdownMenuRadioGroup` (lote 5) | próprio | sim |
| C54 | D11, A35 | `switch.tsx:28`, `checkbox.tsx:14`, `radio-group.tsx:28`, `button.tsx:26, 30-32`; `EntitiesListClient.tsx:112-133`, `UsersListClient.tsx:135-158` | ds | 🟡 | Alvos de 14 a 18 px, dependentes da exceção de espaçamento do WCAG 2.5.8 | utilitário `hit-area` no `globals.css`, aplicado no uso e nos arquivos próprios (lote 5) | css + uso | sim |
| C55 | P04 | `packages/internationalization/client.ts:5, 21-29`, `translations/global.ts:5-21` | perf | 🟡 | Dicionário dos três idiomas e dos dois apps no cliente | spec própria (seção 7.3) | | sim (build) |
| C56 | P05 | `entities/(pages)/(home)/page.tsx:20-29` e mais 7 páginas; `apps/app/lib/server/panelSnapshot.ts:23-47` | perf | 🟡 | Duas idas em série à API antes do HTML de cada página do painel | `mayBeImpersonating()` só pelo cookie; prefetch em paralelo (lote 9) | | sim |
| C57 | P06 | `admin/(pages)/users/(pages)/edit/[id]/page.tsx:1, 35` | perf | 🟡 | Edição de usuário busca no cliente depois de hidratar | prefetch no servidor + `EditUserClient` (lote 13) | | sim |
| C58 | P07 | `responsive-image.tsx:83`, `RecordAvatar.tsx:42-48`, `EntitiesListClient.tsx:68` | perf | 🟡 | `sizes` de `100vw` num avatar de 36 px; `unoptimized` na lista | `sizes` pela largura; tirar `unoptimized` se não houver motivo (lote 13) | próprio | sim |
| C59 | P08 | `packages/auth/provider.tsx:561-571` | perf | 🟡 | Valor do `AuthContext` novo a cada render; 60 consumidores re-renderizam | separar estado de ações, `useMemo` (lote 6) | | |
| C60 | M9 | `packages/design-system/components/ui/command.tsx:31-32` | ds | 🟢 | Título e descrição em inglês fixo; sem consumidor | backlog | prim+div | |
| C61 | M10 | `packages/design-system/components/ui/combobox.tsx:33, 43, 72-82, 268` | ds | 🟢 | Botões de ícone sem rótulo, botão dentro de botão; sem consumidor | backlog | prim+div | |
| C62 | M12 | `packages/design-system/components/ui/button.tsx:7` | ds | 🟢 | Sombra com `oklch` literal | backlog | prim+div | |
| C63 | M13 | `apps/web/app/[locale]/components/cookiePreferencesButton.tsx:20` | web | 🟢 | `<button>` cru sem `pressable` | backlog (o foco melhora com C16) | | |
| C64 | M14 | `switch.tsx:38`, `accordion.tsx:36, 43`, `navigation-menu.tsx:78`, `apps/app/shared/components/ui/Sidebar.tsx:99` | ds | 🟢 | Rotação de chevron e polegar sem `motion-reduce:` | backlog | prim+div | |
| C65 | M15 | `apps/app/styles.css:1`, `apps/web/app/[locale]/styles.css:1` | app, web | 🟢 | Sem `overflow-x: clip` | só se o `/test` medir estouro a 390 px | | sim |
| C66 | M16 | `OnboardingClient.tsx:147, 171`, `ConfirmEmailClient.tsx:267` | app | 🟢 | `h1` menor que o `h2` logo abaixo | backlog | | |
| C67 | M17 | `admin/(pages)/audit/(components)/AuditFilters.tsx:45` | app | 🟢 | Filtro de usuário sem carregando nem erro | backlog | | |
| C68 | M18 | `packages/internationalization/translations/components/ui/select.ts:3, 7, 11` | i18n | 🟢 | "Buscar..." com três pontos | backlog | | |
| C69 | M20 | `packages/design-system/components/ui/navigation-menu.tsx:113` | ds | 🟢 | `origin-top-center` inexistente; o viewport não aparece em nenhuma tela (seção 0.1) | backlog | prim+div | |
| C70 | M21, W32, D15, X07, X08 | `apps/web/package.json:15, 27, 28`, `apps/app/package.json:27`, `packages/design-system/package.json`, `mode-toggle.tsx:3`, `apps/web/app/[locale]/styles.css:3-38` | deps | 🟢 | `react-moveable`, `fuse.js` e `date-fns` (na `apps/web`) sem uso; `@radix-ui/react-icons` e `react-icons` por um ícone cada; CSS `.shiki` morto; `FcGoogle` sem `aria-hidden` | backlog | próprio | |
| C71 | A09 | `apps/app/shared/components/ui/ProfileDropdown.tsx:110` | app | 🟢 | "Sair" sem estado pendente | backlog | | sim |
| C72 | A11 | `ProfileDropdown.tsx:53-54` | app | 🟢 | Iniciais por `slice(0, 2)` | `initialsOf` do `RecordAvatar`; backlog | | |
| C73 | A16 | `EntitiesListClient.tsx:151-153, 171-176`, `UsersListClient.tsx:192-194, 212-215`, `CommonHomeClient.tsx:144-148` | app | 🟢 | Navegação por `router.push` em `<button>` | backlog | | |
| C74 | A17 | `admin/(pages)/audit/(pages)/(home)/AuditListClient.tsx:28` | app | 🟢 | Filtros fora da URL | backlog | | |
| C75 | A18 | `OrganizationInvitationsTable.tsx`, `InviteMemberForm.tsx:66-67` | app | 🟢 | "Reenviar" põe o "Convidar" em carregamento | backlog | | sim |
| C76 | A22 | `UsersListClient.tsx:56-67` | app | 🟢 | "Aproximado" só por itálico e `title` | backlog | | |
| C77 | A23 | `UsersListClient.tsx:135-158` | app | 🟢 | Motivo do switch desabilitado só em `title` | backlog | | |
| C78 | A24 | `admin/(pages)/(components)/BillingRevenueCard.tsx:51-59` | app | 🟢 | Receita pode quebrar no meio; fallback com valor cru | backlog | | sim |
| C79 | A25 | `RecentActivationsCard.tsx:65`, `BillingPlansCard.tsx:57`, `AccountSessionsPanel.tsx:54` | app | 🟢 | Metadados unidos por " · " | backlog | | |
| C80 | A26 | `OrganizationMembersTable.tsx:61`, `OrganizationInvitationsTable.tsx:41` | app | 🟢 | `break-all` no e-mail | backlog | | sim |
| C81 | A27 | `EntityFormFields.tsx:114-127, 189-191`, `UserFormFields.tsx:42-44, 76-78, 90-93` | app | 🟢 | Placeholder repete o rótulo | backlog | | |
| C82 | A28 | `admin/(pages)/users/(pages)/create/page.tsx:45-90`, `UserFormFields.tsx:39-47` | app | 🟢 | Formulário de usuário sem guarda de alteração e sem `spellCheck={false}` | backlog | | |
| C83 | A29, D20 | `SettingsSection.tsx:47-49`; `badge.tsx:7`, `alert.tsx:40`, `dialog.tsx:132`, `card.tsx:33` | app, ds | 🟢 | `leading-none` em título que quebra; badge e título de alerta cortados | `leading-tight` e `truncate` no uso; backlog | uso | sim |
| C84 | A30 | `apps/app/shared/components/ui/Sidebar.tsx:169-173` | app | 🟢 | Nome da marca some no sheet mobile | backlog | | sim |
| C85 | A31 | `apps/app/shared/components/ui/Header.tsx:31-43` | app | 🟢 | A 390 px o nome da página aparece duas vezes | backlog | | sim |
| C86 | A32 | `apps/app/shared/components/ui/Container.tsx:33-44` | app | 🟢 | Esqueleto muda de forma sob impersonação | backlog | | sim |
| C87 | A33 | `PageBreadcrumb.tsx`, `ScrollToTopButton.tsx:31-35` | app | 🟢 | Dois componentes só no playground; o botão cobriria a barra fixa | backlog | | |
| C88 | A34 | `packages/design-system/lib/themeColor.ts`, `apps/app/app/layout.tsx:75-77` | app | 🟢 | `theme-color` segue o sistema, não o tema escolhido | backlog | | sim |
| C89 | W13 | `apps/web/.../header/index.tsx:148-174` | web | 🟢 | Nome de marca longo empurra o menu para fora | backlog | | sim |
| C90 | W14 | `apps/web/.../header/index.tsx:285-287` | web | 🟢 | Painel mobile sem altura máxima nem rolagem | backlog | | sim |
| C91 | W15 | `sign-in-form-client.tsx:81`, `sign-up-form-client.tsx:118` | web | 🟢 | `vh` em vez de `svh` | backlog | | sim |
| C92 | W16 | `apps/web/app/[locale]/components/footer.tsx:38` | web | 🟢 | `pb-96` fixo para o banner de cookies | medir no `/test` antes | | sim |
| C93 | W17 | títulos e parágrafos da landing (`sweep-web.md` W17) | web | 🟢 | Sem `text-balance`/`text-pretty` | backlog | | sim |
| C94 | W18 | `contact-form-client.tsx:121-127` | web | 🟢 | E-mail do contato sem `spellCheck={false}` | backlog | | |
| C95 | W20 | `pricing/page.tsx:49-51` | web | 🟢 | `<title>` de Preços curto e igual em todo fork | decisão de copy do fork; backlog | | |
| C96 | W21 | `pricing/components/plan-card.tsx:50` | web | 🟢 | Preço em Geist Sans; o contrato pede Mono | backlog | | sim |
| C97 | W22 | `translations/components/header/index.ts`, `translations/apps/web/pages/signIn`, `signUp` | web | 🟢 | Três nomes para criar conta; "Sign In" em caixa de título; "Email" em pt-br e es | backlog | | |
| C98 | W23 | `hero.tsx:40, 50`, `cta.tsx:34, 44`, `translations/apps/web/pages/cta` | web | 🟢 | Chaves `primaryCta`/`secondaryCta` invertidas | backlog | | |
| C99 | W24 | `sign-in-form-client.tsx:172-185` | web | 🟢 | "Esqueci minha senha" longe do campo | backlog | | sim |
| C100 | W25 | `sign-up-form-client.tsx:150-161` | web | 🟢 | Mínimo de 8 caracteres só depois do erro | backlog | | |
| C101 | W26 | `sign-up-form-client.tsx:176-186` | web | 🟢 | Cadastro sem aviso de termos e privacidade | frase com dois links, sem checkbox (lote 14, decisão 11) | | |
| C102 | W27 | `apps/web/app/sitemap.ts:26-33` | web | 🟢 | Sitemap sem `x-default` | backlog | | |
| C103 | W28 | `legal/components/legal-document.tsx:28-35`, `pricing/page.tsx` | web | 🟢 | Legais sem data; preço sem dados estruturados; sem `llms.txt` | backlog | | |
| C104 | W29 | `legal/components/legal-document.tsx:45, 55` | web | 🟢 | `text-foreground/80` fora dos tokens | backlog | | sim |
| C105 | W31, P16 | `Navbar.tsx:23`, `Footer.tsx:52`, `Container.tsx:102`, `PageFormFooter.tsx:30`, `apps/web/.../header/index.tsx:135` | perf | 🟢 | `backdrop-blur-md` em barras fixas durante a rolagem | medir no `/test` em celular | | sim |
| C106 | W33 | `apps/web/.../(home)/components/hero.tsx:53-59` | web | 🟢 | Terceiro bloco de texto no hero | medir acima da dobra em 1280 × 800 | | sim |
| C107 | D12 | `packages/design-system/components/ui/sidebar.tsx:155` | ds | 🟢 | `delayDuration={0}` sobrescreve o atraso do provedor raiz | tirar a prop (carona do lote 4) | prim+div | sim |
| C108 | D13 | `packages/design-system/hooks/useAlert.ts:16-31` | ds | 🟢 | Toast sem `id` empilha a mesma falha; erro some em 4 s | backlog | próprio | |
| C109 | D14 | `button.tsx:76-88` | ds | 🟢 | `<div>` dentro de `<button>` | backlog | prim+div | |
| C110 | D16 | `textarea.tsx:11`, `select/components/select.tsx:39`, `checkbox.tsx:14`, `radio-group.tsx:28`, `switch.tsx:28` | ds | 🟢 | Hover diferente em cada campo | backlog | próprio / prim+div | |
| C111 | D17 | `form/hookform/*.tsx` | ds | 🟢 | Envio deixa uns campos `readOnly`, outros `disabled` | backlog | próprio | |
| C112 | D18 | `select/index.tsx:391-399` | ds | 🟢 | `Select` horizontal sem nome acessível | backlog | próprio | |
| C113 | D21 | `dialog.tsx:41`, `alert-dialog.tsx:43`, `sheet.tsx:39`, `drawer.tsx:38`, `button.tsx:15`, `cookie-consent.tsx:118`, `globals.css:30, 86` | ds | 🟢 | Cores fora dos tokens; `--destructive-foreground` igual a `--destructive` | backlog | css / próprio | |
| C114 | D22 | `select/components/select.tsx:46, 64`, `native-select.tsx:28` | ds | 🟢 | Borda dupla na lista; chevron a 2,14:1 | backlog | próprio | sim |
| C115 | D23 | `form/hookform/hookformSwitch.tsx:20-29, 49-80` | ds | 🟢 | `HookFormSwitch` sem `controllerProps` | backlog | próprio | |
| C116 | D25 | `button.tsx:75-82` | ds | 🟢 | Rótulo e spinner trocam no mesmo quadro | backlog, opcional | prim+div | |
| C117 | P09 | `apps/web/.../header/index.tsx:56, 207` | perf | 🟢 | Rótulo do idioma em ≥ 1280 px só depois da hidratação | `hidden xl:inline` (carona do lote 15) | | sim |
| C118 | P10 | `apps/app/next.config.ts:21-38` | perf | 🟢 | `images` sobrescrito perde AVIF | `...config.images` (lote 8, uma linha) | | |
| C119 | P11 | `packages/design-system/lib/fonts.ts:2-8` | perf | 🟢 | Geist Mono pré-carregada em toda página | backlog | | sim |
| C120 | P12 | `apps/web/shared/lib/planCatalog.ts:37-55` | perf | 🟢 | Catálogo buscado a cada visita | backlog | | |
| C121 | P13 | `packages/analytics/provider.tsx:133-143`, `NotificationsBell.tsx:15` | perf | 🟢 | Banner de cookies e lista de notificações no bundle de toda página | backlog, depois de C17 | | sim (build) |
| C122 | P14 | `(common)/layout.tsx:40-50`, `(admin)/admin/layout.tsx:37-42` | perf | 🟢 | `secure()` do Arcjet em série com o snapshot | backlog | | |
| C123 | P15 | `packages/design-system/styles/globals.css:3` | perf | 🟢 | `@source` gera todas as classes do pacote | só medir | | sim |
| C124 | X02 | `packages/design-system/components/ui/sidebar.tsx:254, 265, 443` | ds | 🟢 | `ease-linear` num recolher | `ease-(--ease-in-out)` (carona do lote 4) | prim+div | sim |
| C125 | X03 | `packages/design-system/components/ui/select/components/select.tsx:64` | ds | 🟢 | Lista do `Select` sem a curva do contrato | `ease-out duration-(--duration-fast)`; backlog | próprio | |
| C126 | X04 | `apps/web/app/[locale]/components/header/index.tsx:286` | web | 🟢 | Painel mobile sem a curva do contrato | `ease-out`; backlog | | |
| C127 | X05 | `dialog.tsx:64`, `alert-dialog.tsx:64` | ds | 🟢 | Saída do diálogo com a mesma duração da entrada | saída em `--duration-fast`; backlog | prim+div | |
| C128 | X06 | `packages/design-system/components/ui/responsive-image.tsx:50` | ds | 🟢 | Silhueta genérica no erro de imagem; o `RecordAvatar` usa iniciais | backlog; decidir junto do C11 se a imagem for avatar | próprio | |

### 3.3 Falsos positivos e dispensados

Os da primeira passada continuam valendo; os novos estão nos anexos (`sweep-app.md` §4, `sweep-web.md` "Falsos
positivos", `sweep-ds.md` "Falsos positivos"). Os que mudam o `/test`:

| Achado | Onde | Classificação | Motivo |
|---|---|---|---|
| hallmark 20 (carimbo) | `apps/app/app/styles.css:1`, `apps/web/app/[locale]/styles.css:1` | dispensado pelo contrato | `docs/DESIGN.md` §1 |
| hallmark 10a (transição de largura) | `sidebar.tsx:254, 265, 512` | dispensado (decisão 2) | recolher animado fica, desligado por `motion-reduce` |
| hallmark 27 | `select/components/select.tsx:61` | falso positivo | o `globals.css` já zera zoom e deslize; não apareceu no sloplint da segunda passada |
| hallmark 67 (atalho espaçado) | `command.tsx:161`, `context-menu.tsx:230`, `dropdown-menu.tsx:189`, `menubar.tsx:203` | dispensado | glifo de tecla, sem consumidor |
| hallmark 4 (cartão em cartão) | divisor da entrada e do cadastro da landing | falso positivo | some com C20 |
| hallmark 29 (vidro) | barras fixas e overlays | dispensado (fora do corte) | escolha visual; o custo de quadro fica em C105 |
| hallmark 48 no bloco `.dark` | `globals.css:71-110` | falso positivo | é a definição dos tokens do tema escuro |
| REFLEX 7b e 22 | `globals.css:17, 19, 153, 155` | dispensado pelo contrato | cartão branco puro no claro é decisão do §2 |
| hallmark 26a/26b em 12 arquivos do painel | `sweep-app.md` §4 | falso positivo | os controles vêm de primitivos com anel e estados |
| D24 (oito estados) | `button.tsx`, `input.tsx` | dispensado | sucesso por toast é coerente com o produto |
| Entrada do hero de 560 ms | `apps/web/app/[locale]/styles.css:57-71` | dispensado | contrato §2 e `review-animations` aceitam duração maior em marketing |
| Altura animada no acordeão | `globals.css:166-178` | exceção da `review-animations` | altura medida; o defeito de C08 é só o movimento reduzido |

## 4. Onde corrigir: primitivo, globals.css ou uso (o risco do `bump-ui`)

`pnpm bump-ui` roda `npx shadcn@latest add --all --overwrite -c packages/design-system` (`package.json:30`). Arquivo de
`components/ui/` com nome do registro volta ao upstream; arquivo próprio não é tocado. O `globals.css` é do projeto (o
`shadcn add` só mescla variáveis nele). As divergências que já existem (`button.tsx` com `pressable` e `loading`, i18n em
`sidebar`, `dialog`, `sheet`, `sonner`, `spinner`) são protegidas hoje só por teste de comportamento
(`__tests__/componentCopy.test.tsx`), e nada registra a lista.

Regra para escolher, por item:

1. **`globals.css`** quando uma regra cobre vários primitivos de uma vez: C04 a C08 (movimento reduzido), C16 (anel e
   contorno), C54 (utilitário `hit-area`).
2. **Arquivo próprio** quando o arquivo está fora do registro: C11, C12, C51, C52, C53, C58 e os 🟢 marcados `próprio`.
3. **Primitivo + divergência** quando a correção é uma classe declarada no componente do registro e contornar no uso
   deixaria a próxima tela com o mesmo defeito: C09, C10 (lote 4), C37, C49, C50 (lote 5). Cada arquivo entra no teste de
   guarda e na tabela.
4. **Uso** quando o defeito depende do conteúdo: C83 (título que quebra, badge longo).

Registro da divergência (decisão 1 da seção 10): teste de guarda
`packages/design-system/__tests__/shadcnDivergences.test.ts`, que lê o texto do arquivo com `readFileSync` como o
`themeContrast.test.ts`, e a tabela "Divergências do shadcn" em `packages/CLAUDE.md`, na seção `@repo/design-system`. A
tabela começa com `sidebar.tsx` e `tabs.tsx` no lote 4, cita as divergências que já existem e o `table.tsx` (um
`DataTable` próprio salvo com o nome `table` do registro: um `bump-ui` troca o arquivo inteiro; o risco fica
registrado, não é deste plano resolver). Pela decisão 8, `label.tsx` entra já no lote 4, só no teste.

## 5. Lotes de correção

Ordem por dependência: segurança (lote 0) → design system → `packages/auth` → `apps/app` → `apps/web` → i18n → docs, e
por último o lote 17, que mexe na arquitetura da landing e é o de maior risco. Cada lote diz se é **graves** ou
**médios**; o corte escolhido (B) leva os dois. Itens 🟢 só entram como carona, quando mexem na mesma linha que um item
do lote já altera (C107, C117, C118, C124).

### 5.1 Corte escolhido: opção B

| | Opção B (escolhida) | Opção A (descartada) |
|---|---|---|
| Lotes | 18: lote 0 (segurança), 1 a 16, e 17 (landing estática) | 9 lotes de graves e performance de alto ganho |
| Itens | 19 🔴 + 38 🟡 + `"use server"` + 4 caronas 🟢; fora só C44 (redesenho) e C55 (spec própria) | 19 🔴 + C56 + C20 + 4 caronas |
| Arquivos | cerca de 150, incluindo testes, os três dicionários e os dois docs | cerca de 45 |
| Esforço | 14 a 16 dias de desenvolvimento: lotes 0 a 16 em 10 a 12, lote 17 em 3 a 4 | 4 a 5 dias |
| O que fica fora | os 🟢 (T8 a T19), C44 e a spec do dicionário por idioma (C55) | os médios, como tarefas T1 a T7 |

O esforço é estimativa de leitura de código. O lote 12 (playground, cerca de 115 textos) responde por 1 dia; o lote 17,
pelo maior risco, porque muda o provedor do design system, o consentimento de cookies e o cabeçalho da landing ao mesmo
tempo.

### Lote 0: dicionário do servidor sem Server Actions (segurança, fora de UI: seção 11)

Escopo de commit: `internationalization`. Primeiro na ordem, por ser segurança.

Arquivos: `packages/internationalization/server.ts`, `packages/internationalization/package.json` (dependência
`server-only`, como em `packages/design-system/package.json:31`), `packages/internationalization/vitest.config.mts` e
`apps/web/vitest.config.mts` (alias de `server-only` para um módulo vazio, porque o pacote lança fora da condição
`react-server`), `packages/internationalization/__tests__/serverOnly.test.ts` (novo), `pnpm-lock.yaml`.

```diff
-"use server";
+import "server-only";

 import { cookies, headers } from "next/headers";
@@
-// biome-ignore lint/suspicious/useAwait: módulo "use server": o Next exige que toda função exportada seja async, mesmo quando o corpo é síncrono.
-export async function getTranslations(locale: Locale) {
-    return globalTranslations[locale];
+// biome-ignore lint/suspicious/useAwait: os 130+ chamadores fazem `await`; manter a assinatura async evita mexer em todos.
+export async function getTranslations(locale: Locale) {
+    return globalTranslations[isSupportedLocale(locale) ? locale : resolveLocale(undefined)];
 }
```

As assinaturas continuam `async`, então nenhum chamador muda. O `getTranslations` deixa de indexar o objeto com entrada
não validada: locale fora da lista cai no padrão (`resolveLocale`). Os dez testes da `apps/web` que importam o módulo,
direto ou por uma página, passam pelo alias do `vitest.config.mts`, sem editar cada um; os pacotes que já testam
código `server-only` usam `vi.mock("server-only", () => ({}))` (ex.: `packages/auth/__tests__/sessionOrigin.test.ts:22`),
e o alias faz o mesmo no escopo da suíte.

Teste de guarda (leitura de arquivo): reprova se `server.ts` tiver a diretiva `"use server"` ou perder o
`import "server-only"`; e `getTranslations("__proto__")` devolve o dicionário do idioma padrão.

```markdown
- [ ] **Dicionário do servidor não vira endpoint**
  Depois de `pnpm --filter app build` e `pnpm --filter web build`, nenhum `server-reference-manifest.json` em
  `apps/*/.next/server` cita `packages/internationalization/server.ts`. As páginas dos dois apps continuam
  renderizando no idioma da URL, e `pnpm --filter @repo/internationalization test` e `pnpm --filter web test` passam.

- [ ] **Locale inválido não indexa o objeto**
  `getTranslations` com um valor fora de `pt-br`, `en` e `es` devolve o dicionário do idioma padrão, sem erro.

### Lote 1: movimento reduzido no `globals.css` (graves: C04 a C08)

Arquivos: `packages/design-system/styles/globals.css` (bloco de `:269`), `packages/design-system/__tests__/reducedMotion.test.ts` (novo).

```css
@media (prefers-reduced-motion: reduce) {
    /* regras atuais mantidas */
    .animate-spin {
        animation-duration: 3s !important;
    }
    .animate-caret-blink,
    [data-slot="accordion-content"] {
        animation: none !important;
    }
}
```

O spinner continua girando, a um terço da velocidade (decisão 3): o `animate-spin` dá uma volta por segundo; com 3 s
fica em 120°/s, ainda mostra andamento e corta o movimento rápido contínuo. Só a duração muda. O caret do OTP fica
fixo (o quadrado ativo segue marcado pelo anel de `input-otp.tsx:55`) e o acordeão abre sem animar a altura.

Teste: leitura do `globals.css`, sem render. Confere `animation-duration: 3s` em `.animate-spin` e `animation: none` nos
outros dois seletores dentro do bloco.

```markdown
- [ ] **Spinner gira a um terço da velocidade com movimento reduzido**
  Com `prefers-reduced-motion: reduce` emulado, o ícone do `Button` em carregamento, o do toast de carregamento,
  o do "Atualizar" da tabela e o do `LoadErrorState` continuam girando, com `animation-duration` computado de `3s`.
  Sem a preferência, o valor é `1s`. Em nenhum dos dois casos o `animation-name` é `none`. O botão em carregamento
  mantém `aria-busy="true"` e o `Spinner`, `role="status"`.

- [ ] **Caret do código de segundo fator fixo com movimento reduzido**
  Com a preferência emulada, o caret em `/{locale}/sign-in/second-factor` fica visível e parado
  (`animation-name: none`), e o quadrado ativo continua marcado pelo anel. Sem a preferência, pisca como antes.

- [ ] **FAQ da landing abre sem animar altura com movimento reduzido**
  Com a preferência emulada, abrir e fechar uma pergunta troca o conteúdo de uma vez (`animation-name: none`). Sem a
  preferência, a animação de 200 ms continua. Abrir duas perguntas seguidas e fechar no meio não deixa conteúdo
  cortado.
```

### Lote 2: anel de foco com 3:1 (graves: C16)

Decisão 6 (seção 10): regra global a 70 % no `globals.css`.

Arquivos: `packages/design-system/styles/globals.css`, `docs/DESIGN.md` (§4, "Foco visível sempre"),
`packages/design-system/__tests__/themeContrast.test.ts` (estende).

```diff
 @layer base {
   * {
-    @apply border-border outline-ring/50;
+    @apply border-border outline-ring;
   }
 }
+
+/* O anel translúcido do Tailwind fica abaixo de 3:1 contra o cartão (WCAG 1.4.11); 70 % passa nos dois temas. */
+:focus-visible:not([aria-invalid="true"]) {
+  --tw-ring-color: color-mix(in oklab, var(--ring) 70%, transparent);
+}
```

A regra fica fora de `@layer`, então vence a utilidade `focus-visible:ring-ring/40` (camada `utilities`) sem
`!important`, e alcança todo primitivo do registro sem tocar nenhum deles. Campo inválido mantém o anel vermelho. A
largura (3 px) não muda; só o alfa sobe de 25 a 50 % para 70 %. A M11 da primeira passada sai da fila: padronizar a
classe deixa de ter efeito.

`docs/DESIGN.md`, §4, hoje em `docs/DESIGN.md:162-164`:

```diff
-- **Foco visível sempre.** `focus-visible:ring-[3px] ring-ring/40` no padrão. `outline-none` só com
-  essa troca. Barra fixa não cobre o campo focado (ver `data-sticky-action-bar` no
-  [`apps/app/CLAUDE.md`](../apps/app/CLAUDE.md)).
+- **Foco visível sempre.** `focus-visible:ring-[3px]` no padrão. A cor do anel vem do `globals.css`, que
+  leva o `--ring` a 70 % em todo `:focus-visible`: é o mínimo que passa 3:1 contra o cartão e o fundo nos
+  dois temas (WCAG 1.4.11). Não baixe o alfa na classe; um `ring-ring/40` no componente é sobrescrito. O
+  contorno nativo (`outline-ring`) é sólido. `outline-none` só com essa troca. Barra fixa não cobre o campo
+  focado (ver `data-sticky-action-bar` no [`apps/app/CLAUDE.md`](../apps/app/CLAUDE.md)).
```

Teste: o `themeContrast.test.ts` ganha o par anel (`--ring` a 70 % sobre `--card` e `--background`) com mínimo de 3:1 nos
dois temas, e uma leitura do `globals.css` que reprova se a regra sumir ou o alfa cair abaixo de 65 %.

```markdown
- [ ] **Anel de foco com contraste de 3:1 nos dois temas**
  Navegando por Tab em `/{locale}/entities`, `/{locale}/account` e `/{locale}/sign-in` (painel e landing), o anel
  de 3 px de botões, gatilhos de menu, fechar de diálogo, olho da senha, abas e campos aparece com
  `box-shadow` em cor `--ring` a 70 %, em claro e em escuro. O contraste medido do anel contra o fundo do cartão é de
  pelo menos 3:1 nos dois temas. Clicar com o mouse não desenha o anel. Campo com erro, focado por teclado, mantém o
  anel vermelho.

- [ ] **Contorno nativo sólido**
  O `CookiePreferencesButton` da landing e links sem anel próprio, focados por Tab, mostram o contorno na cor
  `--ring` sem transparência.

- [ ] **Contrato atualizado**
  O §4 do `docs/DESIGN.md` descreve o anel de 3 px com o alfa garantido pelo `globals.css`, e não cita mais
  `ring-ring/40` como padrão.
```

### Lote 3: primitivos próprios do design system (graves: C11, C12)

Arquivos: `responsive-image.tsx`, `mode-toggle.tsx`, `__tests__/responsiveImage.test.tsx` (novo).

```diff
@@ responsive-image.tsx:50
-                    <svg
-                        className="w-6 h-6"
+                    <svg
+                        aria-label={alt}
+                        className="w-6 h-6"
+                        role="img"
@@ mode-toggle.tsx:36-37
-          <SunIcon className="dark:-rotate-90 h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-transform duration-200 ease-out dark:scale-0" />
-          <MoonIcon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-transform duration-200 ease-out dark:rotate-0 dark:scale-100" />
+          <SunIcon className="dark:-rotate-90 h-[1.2rem] w-[1.2rem] rotate-0 scale-100 opacity-100 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none dark:scale-75 dark:opacity-0" />
+          <MoonIcon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-75 opacity-0 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none dark:rotate-0 dark:scale-100 dark:opacity-100" />
```

Teste (jsdom, já é o ambiente do pacote): renderiza o `ResponsiveImage` com `src` e `alt`, dispara `error` na `<img>` e
espera `getByRole("img", { name: alt })` no `svg`.

```markdown
- [ ] **Imagem que falha mantém o nome acessível**
  Quando o `ResponsiveImage` não carrega a foto (URL quebrada, host fora da lista), o ícone no lugar é exposto como
  imagem com o mesmo `alt`. Sem `src`, não renderiza nada, como hoje. Com a imagem carregada, nada muda.

- [ ] **Troca de tema sem escala zero e sem rotação com movimento reduzido**
  Sem a preferência, alternar claro e escuro troca sol e lua em 200 ms, e o ícone que sai termina em
  `opacity: 0` e `scale(0.75)`, nunca em `scale(0)`. Com a preferência emulada, a troca é instantânea, sem girar nem
  escalar.
```

### Lote 4: `sidebar.tsx`, `tabs.tsx` e o teste de guarda (graves: C09, C10; caronas C107, C124; guarda de C50)

Arquivos: `sidebar.tsx`, `tabs.tsx`, `__tests__/shadcnDivergences.test.ts` (novo), `packages/CLAUDE.md`.

```diff
@@ sidebar.tsx:155
-      <TooltipProvider delayDuration={0}>
+      <TooltipProvider>
@@ :254 sidebar-gap
-          "relative w-(--sidebar-width) bg-transparent transition-[width] duration-200 ease-linear",
+          "relative w-(--sidebar-width) bg-transparent transition-[width] duration-200 ease-(--ease-in-out) motion-reduce:transition-none",
@@ :265 sidebar-container
-          "… transition-[left,right,width] duration-200 ease-linear md:flex",
+          "… transition-[left,right,width] duration-200 ease-(--ease-in-out) motion-reduce:transition-none md:flex",
@@ :443 group-label
-  … transition-[margin,opacity] duration-200 ease-linear …
+  … transition-[margin,opacity] duration-200 ease-(--ease-in-out) motion-reduce:transition-none …
@@ :512 sidebarMenuButtonVariants
-  … transition-[width,height,padding,background-color,color] duration-150 … active:scale-[0.98] …
+  … transition-[width,height,padding,background-color,color] duration-150 motion-reduce:transition-none … active:scale-[0.98] motion-reduce:active:scale-100 …
@@ tabs.tsx:84
-      className={cn("flex-1 outline-none", className)}
+      className={cn("flex-1 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40", className)}
```

Tirar o `delayDuration={0}` devolve à sidebar o atraso de 400 ms no primeiro tooltip e o `skipDelayDuration` de 300 ms
nos seguintes, que o provedor raiz já define (`packages/design-system/index.tsx:57`). O alfa do anel do `tabs.tsx` vem
do lote 2.

Dispensa (decisão 2): a regra 10a da `hallmark` e os itens "anime só `transform` e `opacity`" e "nada anima em ação de
teclado" do `docs/DESIGN.md` ficam dispensados nas quatro classes do `sidebar.tsx`. O sloplint continua apontando os
três FAIL 10a; eles entram na lista de dispensados do `/test`.

Teste de guarda: no `sidebar.tsx`, reprova se uma das quatro classes com transição aparecer sem
`motion-reduce:transition-none`, se o botão do menu perder `motion-reduce:active:scale-100` ou se o `delayDuration={0}`
voltar; no `tabs.tsx`, se o `TabsContent` perder `focus-visible:ring-[3px]`; no `label.tsx` (decisão 8),
se a assinatura perder `invalid` ou `required`. A mensagem de falha nomeia o arquivo e o que restaurar.

```markdown
- [ ] **Sidebar recolhe animada, e instantânea com movimento reduzido**
  No painel comum e no admin, a 1440 px, recolher pela `Navbar`, pelo trilho e por Ctrl/⌘+B anima até o modo ícone
  em cerca de 200 ms, com a curva `--ease-in-out`. Com `prefers-reduced-motion: reduce`, os três gatilhos levam ao
  modo ícone de uma vez: `sidebar-gap`, `sidebar-container`, rótulo do grupo e botão do menu com
  `transition-property: none`. Recolher e expandir em sequência rápida não deixa largura intermediária. A 390 px a
  sidebar continua abrindo como sheet.

- [ ] **Botão do menu lateral não encolhe com movimento reduzido**
  Sem a preferência, pressionar um item encolhe para 98 %. Com ela, só a cor de fundo muda.

- [ ] **Tooltip da sidebar recolhida com atraso no primeiro**
  Com a sidebar em modo ícone, o primeiro tooltip abre depois de cerca de 400 ms parado sobre o ícone; ao passar
  para o ícone vizinho logo em seguida, o próximo abre sem atraso.

- [ ] **Painel de aba com foco visível**
  Em `/{locale}/account`, a 1440 px, Tab até a lista de seções e mais um Tab levam o foco ao painel da aba ativa,
  que mostra o anel de 3 px em claro e em escuro. Clicar numa aba não desenha o anel. A 390 px o painel segue com o
  mesmo anel quando focado por teclado.

- [ ] **Divergência do shadcn protegida por teste**
  Voltar o `sidebar.tsx`, o `tabs.tsx` ou o `label.tsx` ao texto do upstream faz `pnpm --filter @repo/design-system test` falhar
  com mensagem que nomeia o arquivo e a classe. A tabela de `packages/CLAUDE.md` lista os arquivos com o motivo.
```

### Lote 5: médios do design system (médios: C22, C37, C49, C50, C51, C52, C53, C54)

Arquivos: `table.tsx:314`, `sheet.tsx:79`, `switch.tsx:28`, `checkbox.tsx:14`, `globals.css` (utilitário de C54),
`label.tsx`, `hookformInputPassword.tsx`, `select/index.tsx:304`, `mode-toggle.tsx:41-47`, o teste de guarda e a
tabela de `packages/CLAUDE.md`, mais o uso do `hit-area` em `EntitiesListClient.tsx` e `UsersListClient.tsx` (commit
da `apps/app`).

- C22: `text-base md:text-sm` na busca da tabela.
- C37: fechar do sheet com `focus-visible:ring-[3px] focus-visible:ring-ring/40` e `pressable`, no lugar de
  `focus:ring-2 focus:ring-offset-2`.
- C49 (decisão 7): só o trilho do switch desligado e a borda do checkbox ficam com 3:1 contra o cartão, no primitivo,
  com divergência registrada. Ponto de partida: `data-[state=unchecked]:bg-muted-foreground/40` no trilho (a cor
  exata sai da medição com o script de contraste do teste, mínimo 3:1 nos dois temas) e `border-muted-foreground/60`
  no checkbox. O `--input` não muda; a borda dos campos de texto é medida no `/test` (seção 6) e decidida depois.
- C50: `text-foreground` no lugar de `text-gray-700 dark:text-gray-400`; asterisco
  `<span aria-hidden="true" className="text-destructive">*</span>`; sem `mb-1.5`, com o espaçamento vindo do contêiner.
  A guarda do `label.tsx` já entrou no lote 4.
- C51: `pr-10` no `Input` da senha.
- C52: `aria-label={resolvedSearchPlaceholder}` na busca do `Select`.
- C53: `DropdownMenuRadioGroup value={theme}` com `DropdownMenuRadioItem`.
- C54: `@utility hit-area` no `globals.css` (pseudo-elemento `::after` com `inset` negativo sob
  `@media (pointer: coarse)`), aplicado ao switch das duas tabelas e ao `Checkbox` solto.

Testes: o guarda passa a vigiar `sheet.tsx`, `switch.tsx` e `checkbox.tsx`; `themeContrast.test.ts` ganha o trilho do
switch desligado e a borda do checkbox contra `--card`, mínimo 3:1; componente para o asterisco do `Label` (`getByText("*")`
com `aria-hidden`).

```markdown
- [ ] **Busca da tabela sem zoom no iPhone**
  Em `/{locale}/entities` num iPhone, focar a busca não dá zoom na página. A 1440 px a busca continua a 14 px.

- [ ] **Rótulo de campo nos tokens e asterisco silencioso**
  Num formulário com `TextareaInput` ou `DateInput` obrigatório, o asterisco aparece em `--destructive` e o leitor de
  tela não lê "asterisco". A distância entre rótulo e campo é a mesma no `Input`, no `Textarea` e no `Select`.

- [ ] **Senha longa não passa por baixo do olho**
  Com uma senha de 40 caracteres, visível ou não, o texto termina antes do botão de mostrar.

- [ ] **Busca do Select e menu de tema com nome e estado**
  A busca do filtro de usuário da auditoria tem nome acessível igual ao placeholder. O menu de tema marca Claro,
  Escuro ou Sistema como selecionado (`aria-checked="true"`) conforme o tema ativo.

- [ ] **Fechar do sheet com o anel do contrato**
  A 390 px, abrir a sidebar e dar Tab até o fechar mostra o anel de 3 px; pressionar encolhe.

- [ ] **Alvo de toque dos controles pequenos**
  A 390 px, com ponteiro grosso, a área clicável do switch das listas de entidades e de usuários tem pelo menos
  24 × 24 px medida no elemento, sem mudar o tamanho visível.

- [ ] **Switch desligado e checkbox visíveis**
  Em claro e em escuro, o trilho do switch desligado e a borda do checkbox vazio têm contraste de pelo menos 3:1
  contra o cartão. A borda dos campos de texto não muda neste lote.
```

### Lote 6: contexto de auth estável (médios: C59)

Arquivo: `packages/auth/provider.tsx:561-571` e um teste em `packages/auth/__tests__/`.

Separar o valor do contexto em estado (`user`, `loading`, `accessToken`) e ações, cada um com `useMemo`; as mutations
expostas como funções estáveis. A assinatura de `useAuth()` não muda, então os 60 chamadores do `apps/app` não são
tocados. Teste: um consumidor que só lê ações conta renders; renovar o token não o re-renderiza.

```markdown
- [ ] **Renovação de token não re-renderiza o painel inteiro**
  No React DevTools Profiler, com o painel aberto, forçar a renovação do token re-renderiza só os componentes que
  leem `user` ou `accessToken`. Entrar, sair e trocar de conta continuam funcionando nos dois apps.
```

### Lote 7: componentes compartilhados da `apps/app` (graves: C01, C02, C03, C15)

Arquivos: `LanguageSwitcher.tsx`, `LoadErrorState.tsx`, `ScrollToTopButton.tsx`, `PanelNavbarControls.tsx`, e os testes
`__tests__/sharedComponentCopy.test.tsx`, `__tests__/loadErrorState.test.tsx`, `__tests__/scrollToTopButton.test.tsx`
(novo).

`LanguageSwitcher.tsx`, espelhando a versão da `apps/web`:

```diff
-import { Check } from "lucide-react";
+import { Check, Languages } from "lucide-react";
 const languages = [
-    { label: "Português", value: "pt-br", flag: "🇧🇷" },
-    { label: "English", value: "en", flag: "🇬🇧" },
-    { label: "Español", value: "es", flag: "🇪🇸" },
+    { label: "Português", value: "pt-br" },
+    { label: "English", value: "en" },
+    { label: "Español", value: "es" },
 ];
@@ gatilho
-                        "bg shrink-0 rounded-full text-foreground",
+                        "shrink-0 rounded-full text-foreground",
-                    <span className="text-lg">{currentLanguage.flag}</span>
+                    <Languages className="size-4" />
                     {!icon && showLabel && (
-                        <span className="hidden md:inline">
+                        <span className="hidden md:inline" lang={currentLanguage.value}>
-                    {/* <Languages className="h-4 w-4 md:hidden" /> */}
@@ itens
-                    .map(({ label, value, flag }) => (
+                    .map(({ label, value }) => (
-                                    <span className="text-lg">{flag}</span>
-                                    <span>{label}</span>
+                                    <span lang={value}>{label}</span>
```

Os nomes ficam no próprio idioma e fora do dicionário, como na `apps/web`; o nome acessível do gatilho continua vindo
de `components.languageSwitcher.trigger`.

`LoadErrorState.tsx:44`: `cn(retrying && "animate-spin motion-reduce:[animation-duration:3s]")`. O lote 1 já cobriria;
a classe local repete o valor para o sloplint sair limpo no arquivo.

`ScrollToTopButton.tsx:36`:

```diff
-            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
+            onClick={() =>
+                window.scrollTo({
+                    top: 0,
+                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
+                        ? "auto"
+                        : "smooth",
+                })
+            }
```

`PanelNavbarControls.tsx`: `aria-label={navbarCopy.actingAsUserLabel}` nos dois `Select` de impersonação (`:247` e
`:274-281`). A chave já existe nos três idiomas ("Atuando como", "Acting as", "Actuando como"), então o leitor anuncia
"Atuando como, <nome>". Sem chave nova.

Testes: no seletor, o gatilho não contém emoji de bandeira (regex `\p{Regional_Indicator}`) e cada item tem `lang`
igual ao `value`; no `LoadErrorState`, a classe com `3s` quando `retrying`; no `ScrollToTopButton`, `matchMedia`
mockado com `true` e `false` e `scrollTo` chamado com `"auto"` e `"smooth"`; no navbar, os dois `Select` com nome
acessível que contém "Atuando como". Nível: componente.

```markdown
- [ ] **Seletor de idioma do painel sem bandeira**
  No `Navbar` do painel comum e do admin, o gatilho mostra o ícone de idiomas, sem emoji. O menu lista "Português",
  "English" e "Español", cada um com `lang` correspondente, e o atual tem o visto. O leitor anuncia "Trocar idioma",
  "Switch language" ou "Cambiar idioma" e não lê "bandeira". Trocar continua levando à mesma rota no novo locale e
  gravando o cookie `x-locale`.

- [ ] **"Voltar ao topo" respeita movimento reduzido**
  Sem a preferência, rola suave até o topo. Com ela emulada, o salto é imediato.

- [ ] **Ícone de "Tentar de novo" mais lento com movimento reduzido**
  Numa tela com erro de carga, o ícone gira com `animation-duration` de `1s`; com a preferência, `3s`. O botão fica
  desabilitado até a resposta, como hoje.

- [ ] **Select de impersonação com nome**
  No navbar do admin, a 1440 px e a 390 px, o leitor de tela anuncia "Atuando como" (pt-br), "Acting as" (en) ou
  "Actuando como" (es) seguido do usuário escolhido, ou do placeholder quando vazio.
```

### Lote 8: bundle do painel (graves: C17; carona C118)

Arquivos: os 8 consumidores do barrel (`PanelNavbarControls.tsx`, `EntitiesListClient.tsx`, `UsersListClient.tsx`,
`AuditListClient.tsx`, `AccountSessionsPanel.tsx`, `AccountActivityPanel.tsx`, `OrganizationMembersTable.tsx`,
`OrganizationInvitationsTable.tsx`), `biome.jsonc`, `apps/app/next.config.ts`.

```diff
-import { Select } from "@repo/design-system/components/ui";
+import { Select } from "@repo/design-system/components/ui/select";
-import { ActionsMenu, Table } from "@repo/design-system/components/ui";
+import { ActionsMenu } from "@repo/design-system/components/ui/action-menu";
+import { Table } from "@repo/design-system/components/ui/table";
```

No `biome.jsonc`, `noRestrictedImports` para `@repo/design-system/components/ui` (o caminho exato, sem subcaminho)
dentro de `apps/**`, com mensagem dizendo para importar pelo arquivo. A regra é o que impede a volta; o barrel continua
existindo para o playground e para testes. No `next.config.ts`:
`images: { ...config.images, remotePatterns: [...] }`, para manter `formats: ["image/avif", "image/webp"]` do config
compartilhado (`packages/next-config/index.ts:7-9`).

Sem Vitest novo: a prova é o build e o script da seção 6.

```markdown
- [ ] **Rota do painel sem gráfico, paleta e calendário no bundle inicial**
  Depois de `pnpm --filter app build`, o script `firstload.mjs` mostra as páginas do painel comum e do admin com JS
  inicial abaixo de 450 KB gzip (hoje 649 a 671 KB). `/entities` e `/admin/users` não carregam os chunks de
  `recharts`, `cmdk`/`vaul` nem `react-day-picker`. A home do painel e a do admin carregam `recharts` só no chunk
  dinâmico do gráfico. Um import novo do barrel em `apps/` faz `pnpm check` falhar.

- [ ] **Imagens do painel em AVIF**
  Um avatar otimizado da lista de entidades, num navegador que aceita AVIF, chega com `content-type: image/avif`.
```

### Lote 9: cascata do painel (graves por ganho: C56)

Arquivos: `apps/app/lib/server/panelSnapshot.ts` (ou `shared/lib/panelState.ts`), as 8 páginas de `sweep-perf.md` P05,
`__tests__/mayBeImpersonating.test.ts` (novo).

Helper `mayBeImpersonating()` que só lê o cookie de impersonação. Sem o cookie, a página dispara o prefetch em paralelo
com o `/auth/me` do layout; com o cookie, segue o caminho de hoje (`isImpersonating()`), que confirma pela sessão. A
decisão de autorização não muda: o prefetch sob impersonação continua dependendo do `isImpersonating()` real, e a API
continua aplicando o guard. Teste: o helper com e sem cookie (`vi.mock` de `next/headers`).

```markdown
- [ ] **Página do painel sem ida em série à API**
  Na aba Rede do servidor (log da API com `requestId`), carregar `/{locale}/entities` sem impersonação mostra a
  busca da lista começando antes do `/auth/me` terminar. Impersonando, a lista mostrada é a do usuário impersonado,
  como hoje, e o aviso de somente leitura continua.
```

### Lote 10: estados de erro do painel (médios: C23, C24, C30, C31, C43 na `apps/app`)

Arquivos: `Container.tsx`, `EntitiesListClient.tsx`, `EditEntityClient.tsx`, `OrganizationClient.tsx`, `AccountClient.tsx`,
`AdminAccountClient.tsx`, `admin/(pages)/users/(pages)/edit/[id]/page.tsx`, `OnboardingClient.tsx`, `UsersListClient.tsx`,
`AccountSessionsPanel.tsx`, `OrganizationMembersTable.tsx`, `OrganizationInvitationsTable.tsx`,
`AccountPurchasesSection.tsx`, `InvitationAcceptance.tsx`, `NotFoundPage.tsx`, `(common)/(pages)/error.tsx` e
`(admin)/admin/(pages)/error.tsx` (novos), `apps/app/app/global-error.tsx`; testes de componente para `Container` com
`onRetry` e para o ramo de falha do convite.

`Container` ganha `onRetry` e `retrying`, repassados ao `LoadErrorState`; cada tela passa o `refetch` da query. As
tabelas trocam o `emptyText` de erro por `LoadErrorState` com `onRetry`. O convite ganha um ramo para erro sem código
de convite. Os dois `error.tsx` usam `LoadErrorState` com `reset` como `onRetry`. O `global-error.tsx` ganha descrição
e link para o início (chaves novas, lote de i18n) e `min-h-dvh`.

```markdown
- [ ] **Toda tela com dados oferece "Tentar de novo"**
  Com a rota da API bloqueada, entidades (lista e edição), organização (membros e convites), conta (sessões e
  compras), admin (usuários, edição de usuário) e onboarding mostram o erro com "Tentar de novo"; com a API de volta,
  o botão recarrega sem recarregar a página. Nenhuma lista mostra "vazio" quando a carga falhou.

- [ ] **Convite com falha de rede não parece convite inválido**
  Com a API fora, abrir `/{locale}/invite?token=…` mostra título de falha de carga e "Tentar de novo"; com um token
  realmente inválido, a tela de convite inválido continua.

- [ ] **Erro de render mantém o shell**
  Forçando uma exceção de render numa tela do painel comum e numa do admin, sidebar e navbar continuam na tela, com
  o erro no conteúdo e "Tentar de novo".

- [ ] **404 e erro global com estrutura**
  A 404 do painel tem um `h1`. O erro global diz o que fazer e oferece o início, nos três idiomas.
```

### Lote 11: navegação, foco e impersonação do painel (médios: C21 na `apps/app`, C25 a C29, C32, C33)

Arquivos: `apps/app/app/layout.tsx`, `apps/app/shared/components/ui/Sidebar.tsx`, `AccountTabs.tsx`,
`PanelNavbarControls.tsx`, `(unauthenticated)/layout.tsx`, `OnboardingClient.tsx`, `ConfirmEmailClient.tsx`,
`ProfileDropdown.tsx`, `CommonHomeClient.tsx`; testes de componente para `AccountTabs` (guarda chamado) e
`OnboardingClient` (foco no `h2`).

Depende do lote 7 (o `LanguageSwitcher` sem bandeira entra na autenticação). C27 troca o `useIsMobile` por classes, o que
também tira o salto de hidratação.

```markdown
- [ ] **Troca de rota sem rolagem animada**
  Rolar `/{locale}/entities` até o fim e abrir "Editar": a nova página começa no topo sem animação. Um link de
  âncora na mesma página continua rolando suave.

- [ ] **"Conta" funciona com a sidebar recolhida**
  A 1440 px, com a sidebar em ícones, clicar em "Conta" abre um menu ao lado com os subitens, que navegam.

- [ ] **Troca de seção da conta pede confirmação**
  Editar o nome em Perfil e trocar para Segurança pela aba ou pelo seletor mobile abre o diálogo de alteração não
  salva; "Cancelar" mantém a edição.

- [ ] **Navbar do admin estável a 390 px**
  Recarregar `/{locale}/admin` a 390 px não mostra os dois `Select` de desktop antes do menu compacto; o seletor de
  ambiente e o de usuário abrem e funcionam dentro do `Popover`. Impersonando, o gatilho compacto mostra o nome do
  impersonado truncado, e o início mostra o aviso de somente leitura.

- [ ] **Autenticação com seletor de idioma**
  Entrada, cadastro, recuperação, convite, onboarding e confirmação de e-mail têm o seletor ao lado do tema, sem
  bandeira.

- [ ] **Avatar do navbar com foco e press**
  Tab até o avatar mostra o anel de 3 px em claro e escuro; pressionar encolhe.

- [ ] **Foco segue a etapa do onboarding**
  Ao avançar, o foco vai para o título da etapa nova, e o leitor de tela o anuncia.
```

### Lote 12: playground traduzido (médios: C38)

Arquivos: `playground/page.tsx` e `packages/internationalization/translations/apps/app/pages/common/playground.ts`
(novo, três idiomas). `toLocaleString("pt-BR")` (:330) passa a usar o locale ativo.

```markdown
- [ ] **Playground nos três idiomas**
  `/en/playground` e `/es/playground` não mostram texto em português; os números saem no formato do locale.
```

### Lote 13: dados e imagens do painel (médios: C57, C58)

Arquivos: `admin/(pages)/users/(pages)/edit/[id]/page.tsx` e `EditUserClient.tsx` (novo), `responsive-image.tsx:83`,
`RecordAvatar.tsx:42-48`, `EntitiesListClient.tsx:68`.

A edição de usuário repete o padrão de `entities/(pages)/edit/[id]/page.tsx:18-37` (prefetch + `HydrationBoundary`). O
`ResponsiveImage` passa `sizes` igual à largura quando `width` vier. O `unoptimized` da lista sai se o motivo for só o
emulador; se for URL assinada que expira, o motivo fica registrado no handoff e o item volta para o backlog.

```markdown
- [ ] **Edição de usuário preenchida no primeiro paint**
  Abrir `/{locale}/admin/users/edit/<id>` não faz a busca do usuário no navegador depois de carregar; o formulário
  já chega preenchido.

- [ ] **Avatar da lista baixa miniatura**
  Na lista de entidades com foto, cada avatar transfere menos de 10 KB.
```

### Lote 14: entrada e cadastro da `apps/web` (graves: C13, C14; C20 e C101 no mesmo arquivo)

Arquivos: `sign-in-form-client.tsx`, `sign-up-form-client.tsx`.

- entrada: `email` (:101) com `autoComplete="email"` e `spellCheck={false}`; `password` (:111) com
  `autoComplete="current-password"`;
- cadastro: `email` (:137) com `autoComplete="email"` e `spellCheck={false}`; `password` (:150) e
  `confirmPassword` (:163) com `autoComplete="new-password"`;
- divisor nos dois, com o markup do `AuthDivider` do painel, sem importar entre apps:

```tsx
<div className="flex items-center gap-3 text-muted-foreground text-xs">
    <span aria-hidden className="h-px flex-1 bg-border" />
    <span>{dictionary.apps.web.pages.signIn.orContinueWith}</span>
    <span aria-hidden className="h-px flex-1 bg-border" />
</div>
```

- aviso de termos no cadastro (decisão 11), acima do botão, sem checkbox:

```tsx
<p className="text-muted-foreground text-xs text-pretty">
    {signUpCopy.termsNotice.before}{" "}
    <Link className={authLinkClassName} href={`/${locale}/legal/terms`}>
        {legalCopy.terms.meta.title}
    </Link>{" "}
    {signUpCopy.termsNotice.between}{" "}
    <Link className={authLinkClassName} href={`/${locale}/legal/privacy`}>
        {legalCopy.privacy.meta.title}
    </Link>
    {signUpCopy.termsNotice.after}
</p>
```

O nome dos links reaproveita o título das páginas legais (`apps.web.pages.legal.terms.meta.title` e
`apps.web.pages.legal.privacy.meta.title`), então só a frase em volta é chave nova (lista na seção "i18n"). A classe de
link segue a que os outros links do formulário da landing já usam.

Sem Vitest: a suíte da `apps/web` roda em `node`; o `/test` confere os atributos no DOM.

```markdown
- [ ] **Entrada da landing com autocomplete**
  Em `/pt-br/sign-in`, `/en/sign-in` e `/es/sign-in`, o e-mail tem `autocomplete="email"` e `spellcheck="false"`,
  e a senha `autocomplete="current-password"`. O gerenciador de senhas oferece a credencial salva. Mostrar e
  ocultar a senha não envia o formulário.

- [ ] **Cadastro da landing com autocomplete**
  E-mail com `autocomplete="email"`, senha e confirmação com `autocomplete="new-password"`, nos três idiomas.

- [ ] **Divisor "ou" em caixa de frase**
  "Ou continue com", "Or continue with" e "O continuar con" em caixa de frase a 12 px, entre duas linhas que o
  leitor de tela ignora; em claro e escuro sem faixa de fundo cortando; a 390 px sem quebra.

- [ ] **Aviso de termos no cadastro**
  Acima do botão, nos três idiomas, a frase diz que criar a conta é concordar com os termos e a política, com os
  links "Termos de Uso" e "Política de Privacidade" (pt-br), "Terms of Service" e "Privacy Policy" (en),
  "Términos de Servicio" e "Política de Privacidad" (es), que abrem `/{locale}/legal/terms` e
  `/{locale}/legal/privacy`. Não há checkbox, e o botão não depende de nenhum aceite para enviar. Tab passa pelos dois
  links antes do botão, e os dois têm o anel de foco do contrato.
```

### Lote 15: cabeçalho da landing sem salto (graves: parte de C18; carona C117)

Arquivo: `apps/web/app/[locale]/components/header/index.tsx`, e `apps/web/__tests__/clientLayoutAuthHeader.test.tsx`
(ajuste).

Enquanto `loading`, o cabeçalho mostra os links de visitante (o caso comum na landing) em vez de nada; com sessão
confirmada, troca por "Painel" e "Sair" no mesmo espaço. O rótulo do seletor de idioma em ≥ 1280 px passa a
`hidden xl:inline` em vez do `useIsLargeDesktop()`. Teste (jsdom no arquivo, como o existente): com `loading: true`, os
links "Entrar" e "Criar conta" estão no DOM.

```markdown
- [ ] **CTA do cabeçalho no primeiro paint**
  Recarregando `/pt-br` como visitante, com cache limpo, a 390 px e a 1440 px, "Entrar" e "Criar conta" estão no
  HTML do servidor e o CLS do cabeçalho é 0. Com sessão aberta, os botões trocam por "Painel" e "Sair" sem empurrar
  o seletor de idioma nem o tema. Acima de 1280 px, o rótulo do idioma está no HTML do servidor.
```

### Lote 16: UX da landing (médios: C21 na `apps/web`, C34, C35, C36, C39, C40, C41, C42, C43 na `apps/web`, C45 a C48)

Arquivos: `apps/web/app/[locale]/layout.tsx`, `sign-up-form-client.tsx`, `header/language-switcher.tsx`,
`header/index.tsx`, `hero.tsx`, `cta.tsx`, `contact-form-client.tsx`, `sign-in-form-client.tsx`,
`apps/web/app/global-error.tsx`, `packages/seo/metadata.ts`, `(home)/page.tsx` (ou o ícone em `public/`),
`apps/web/proxy.ts`, `apps/web/__tests__/proxyBotProtection.test.ts`, `pricing/components/plan-card.tsx`,
`contact-plan-card.tsx`, `apps/web/shared/lib/pricingCta.ts`, e `docs/SETUP.md` (commit `docs`).

- C39 (decisão 10): um helper só para "criar conta", ao lado do `resolvePlanCtaHref` em `pricingCta.ts`: com
  `NEXT_PUBLIC_APP_URL`, `${appUrl}/${locale}/sign-up` (o cadastro do painel); sem ela, `/${locale}/sign-up` da landing.
  Hero, bloco final e cabeçalho passam a usar o helper.
- C47 (decisão 9): `"CATEGORY:AI"` entra na lista de `secure()` em `apps/web/proxy.ts:94-97`, com o mesmo formato
  dos outros três e conferido na página de categorias do Arcjet citada no comentário da linha 94. O
  `proxyBotProtection.test.ts` passa a esperar as quatro categorias. Em `docs/SETUP.md`, seção "Arcjet":

  ```markdown
  Com a `ARCJET_KEY`, a landing bloqueia robôs e deixa passar quatro categorias: buscadores, prévias de link,
  monitoramento e robôs de IA (`CATEGORY:AI`), para a landing poder ser lida e citada por assistentes de IA, como o
  `robots.txt` já permite. Para bloquear os robôs de IA, tire `"CATEGORY:AI"` da lista em `apps/web/proxy.ts` e
  acrescente as regras correspondentes ao `robots.txt`.
  ```
- C21, C34, C35, C36, C40 a C43, C45, C46, C48: como na tabela da seção 3.2.

Testes em `node`: o helper de "criar conta" (função pura, com e sem `NEXT_PUBLIC_APP_URL`), a lista do Arcjet, o
`metadataBase` (já há teste de metadata) e, com jsdom no arquivo, o menu mobile fechando no `focusout`.

```markdown
- [ ] **Troca de rota da landing sem rolagem animada**
  Clicar em "Preços" no rodapé da home abre a página no topo sem animar.

- [ ] **"Criar conta" leva ao cadastro**
  Com `NEXT_PUBLIC_APP_URL` definido, o CTA do hero, o do bloco final e o do cabeçalho abrem
  `${NEXT_PUBLIC_APP_URL}/{locale}/sign-up`; sem a variável, os três abrem `/{locale}/sign-up` da landing.

- [ ] **Seletor de idioma da landing acessível e com a query**
  O nome acessível do gatilho contém o texto visível; o idioma atual está marcado como selecionado; em
  `/pt-br/sign-in?redirect=…`, trocar para `en` mantém o `redirect`. Os itens abrem em nova aba com Ctrl/⌘+clique.

- [ ] **Menu da landing marca a página e fecha quando o foco sai**
  Em `/pricing`, o item "Preços" tem `aria-current="page"`. A 390 px, com o menu aberto, Tab até o fim do menu e mais
  um Tab fecham o painel.

- [ ] **Erro de envio fica no formulário**
  Senha errada na entrada, e-mail já usado no cadastro e falha no contato mostram a mensagem acima do botão, com
  `role="alert"`, e ela continua lá depois que o toast fecha. Cadastro mostra o spinner no botão durante o envio.

- [ ] **Sucesso do contato anunciado**
  Enviar o contato com leitor de tela anuncia o sucesso, e o foco vai para o título da mensagem.

- [ ] **Erro global da landing com saída**
  Forçando um erro no layout, a tela diz o que fazer e tem link para o início, nos três idiomas.

- [ ] **Canonical e logo na mesma origem**
  Com `NEXT_PUBLIC_WEB_URL` definido e sem a variável da Vercel, `<link rel="canonical">` e o sitemap usam a mesma
  origem; `curl -I` no logo do JSON-LD responde 200.

- [ ] **Robôs de IA liberados com Arcjet**
  `pnpm --filter web test` confirma `CATEGORY:AI` na lista do `secure()`. O `docs/SETUP.md` explica a liberação e como
  desfazer. (Sem `ARCJET_KEY` no ambiente de QA, o comportamento contra um robô real não é medido.)

- [ ] **Preços com uma ação que vence**
  Em `/pt-br/pricing` a 1440 px, os CTAs de plano são primários e o "Falar com a equipe" é `outline`; o nome
  acessível de cada CTA inclui o nome do plano.
```

### Lote 17: landing estática e sem Firebase no caminho crítico (graves: C18 parte estrutural, C19). Último, por risco

Decisão 12 (seção 10). Entra nesta feature, contra a recomendação de abrir spec própria. Vai por último para que tudo
antes dele já esteja medido e commitado; se ele travar, os lotes 0 a 16 seguem sem ele.

Três frentes, nesta ordem de commit: `packages/design-system` (provedor), `packages/analytics` (consentimento),
`apps/web` (layout, páginas, cabeçalho).

**1. Provedor sem auth na landing.** Hoje o `DesignSystemProvider` sempre monta o `AuthProviderWithAlerts`
(`packages/design-system/index.tsx:32, 51-62`), com o `Toaster` e o `TooltipProvider` dentro dele.

- `DesignSystemProvider` ganha `auth?: boolean` (padrão `true`, então a `apps/app` não muda). Com `auth={false}`,
  monta só `ThemeProvider`, `TooltipProvider` e `Toaster`.
- `AuthProviderWithAlerts` passa a ser exportado para os segmentos que precisam dele.
- `apps/web/app/[locale]/layout.tsx` usa `auth={false}`. Layouts novos em `sign-in/layout.tsx` e `sign-up/layout.tsx`
  montam `AuthProviderWithAlerts` e o `ClientLayout` (que põe o token no `apiClient`); o `ClientLayout` sai do layout
  raiz.
- O `AuthProvider` fica só nesses dois segmentos. Duas consequências, aceitas com a decisão:
  - o cabeçalho deixa de ler `useAuth()` e mostra sempre "Entrar" e "Criar conta" (o estado do lote 15). Quem já tem
    sessão e clica em "Entrar" é levado ao painel: o `sign-in-form-client.tsx:71-73`, que hoje manda o usuário logado
    para `/${locale}` da landing, passa a mandar para `${NEXT_PUBLIC_APP_URL}/${locale}` quando a variável existe. "Sair"
    continua no painel;
  - o contato deixa de preencher o e-mail da conta (`contact-form-client.tsx:37, 49-54`); o campo começa vazio para
    todos. O `contactFormPrefill.test.tsx` sai, e um teste novo confere que o contato renderiza sem `AuthProvider`.
- O `QueryProvider` continua no layout raiz (o contato usa `useMutation`).

**2. Consentimento lido no navegador.** Hoje o servidor lê o cookie `bp:cookie-consent`
(`packages/analytics/server.ts:15-30`), monta o script do consent mode com o estado (`consent.ts:79-101`) e entrega o
`snapshot` ao `AnalyticsProvider`. Página estática não tem cookie no servidor, então:

- `server.ts` ganha `resolveConsentConfig()`, a parte sem cookie (`consentable`, `gaMeasurementId`, `cookieDomain`,
  `secure`), lida do ambiente no build. `resolveConsentBootstrap()` continua para a `apps/app`, que não muda.
- `consent.ts` ganha `buildConsentModeBootstrapScript()`: um script inline, sem estado embutido, que no parse do
  documento lê `document.cookie`, interpreta o valor com as mesmas regras do `parseConsent` (versão `v1`, formato
  atual), empilha o `gtag('consent','default',…)` com `analytics_storage` `granted` só se houver aceite e
  `wait_for_update` só se não houver decisão, e marca `document.documentElement.dataset.cookieConsent` como `decided`
  ou `pending`. Os três sinais de publicidade continuam `denied`. A CSP atual aceita script inline sem nonce
  (`packages/security/middleware.ts:9, 92-93`), então o HTML estático não precisa de nonce por requisição.
- `AnalyticsProvider` aceita `consent.snapshot` opcional. Sem ele, lê o cookie com `useSyncExternalStore`, com
  `getServerSnapshot` devolvendo "desconhecido". Enquanto desconhecido: nenhum banner e nenhum script de medição.
  Depois da hidratação: banner só se não houver decisão; `VercelAnalytics` e `GoogleAnalytics` só com
  `decided && analytics`, como hoje. Quem já decidiu não vê o banner piscar, porque ele nunca é renderizado antes de o
  cookie ser lido; quem não decidiu vê o banner logo depois da hidratação (fixo na tela, sem deslocar conteúdo).
- O botão "Preferências de cookies" do rodapé e o diálogo de preferências continuam funcionando: o `decide` grava o
  cookie e chama `gtag('consent','update')` como hoje.
- A parte 5 do `/deliver` (`docs/delivery/05-legal-policies.md`) confere cookies e banner. Nenhum cookie novo entra, e a
  lista de cookies da Política de Privacidade (`translations/apps/web/pages/legal/index.ts:53`) continua correta.

**3. Páginas estáticas.**

- `apps/web/app/[locale]/layout.tsx`: `export const generateStaticParams = () => locales.map((locale) => ({ locale }))`;
  o `lang` vem do `locale` dos `params` (já validado por `ensureSupportedLocale`), sem `getDictionary()`; o consentimento
  vem de `resolveConsentConfig()`.
- As páginas e componentes de servidor da home (`(home)/page.tsx` e os sete de `(home)/components/`), o `footer.tsx` e as
  duas páginas legais trocam `getDictionary()` por `getTranslations(locale)`, com o `locale` recebido dos `params` e
  repassado por prop.
- Continuam dinâmicas, de propósito: `pricing` (país por IP, `pricing/page.tsx:37`), `sign-in` (cookie do último método,
  `sign-in/page.tsx:22`) e `not-found` (não recebe `params`). `contact` e `sign-up` podem sair estáticas se nada mais
  ler cabeçalho; o build diz.

Arquivos: `packages/design-system/index.tsx`; `packages/analytics/server.ts`, `consent.ts`, `provider.tsx`;
`apps/web/app/[locale]/layout.tsx`, `clientLayout.tsx`, `sign-in/layout.tsx` e `sign-up/layout.tsx` (novos),
`sign-in-form-client.tsx`, `contact-form-client.tsx`, `components/header/index.tsx`, `components/footer.tsx`,
`(home)/page.tsx` e os sete componentes de `(home)/components/`, `legal/privacy/page.tsx`, `legal/terms/page.tsx`. Testes:
`packages/analytics/__tests__/consentBootstrapScript.test.ts` (novo: roda o script em `node:vm` com `document.cookie`
falso nos três estados e compara com `parseConsent`), um teste do `AnalyticsProvider` sem `snapshot` (jsdom: nada de
banner nem medição antes de ler o cookie), e na `apps/web` os ajustes de `rootLayoutAuthProvider.test.tsx` (agora
confere que o layout raiz não monta `AuthProvider` e que os dois segmentos montam), `clientLayoutAuthHeader.test.tsx` e
`contactFormPrefill.test.tsx` (removido). Cerca de 27 arquivos.

```markdown
- [ ] **Rotas da landing saem estáticas no build**
  `pnpm --filter web build` marca `/[locale]`, `/[locale]/legal/privacy` e `/[locale]/legal/terms` como estáticas
  (`●`, com os três idiomas pré-gerados). `pricing` continua dinâmica (`ƒ`). Cada página estática abre no idioma da
  URL nos três idiomas, com o `lang` certo no `<html>`.

- [ ] **Nenhum script de terceiro antes do aceite**
  Como visitante novo em `/pt-br`, com medição configurada (`NEXT_PUBLIC_GA_MEASUREMENT_ID` de teste) e cache limpo,
  a aba Rede não mostra nenhuma requisição a `googletagmanager.com`, `google-analytics.com` nem ao script do Vercel
  Analytics antes de clicar em "Aceitar". Depois de "Recusar", continua sem nenhuma. Depois de "Aceitar", o
  `gtag('consent','update')` sai com `analytics_storage: granted` e a tag carrega. Recarregar a página depois de
  aceitar carrega a tag já com `analytics_storage: granted` no `consent default`.

- [ ] **Banner sem piscar para quem já decidiu**
  Com o cookie de consentimento gravado (aceite ou recusa), recarregar `/pt-br`, `/en` e `/es` não mostra o banner em
  nenhum quadro (gravação da carga). Sem o cookie, o banner aparece depois da hidratação sem deslocar o conteúdo
  (CLS 0). O botão "Preferências de cookies" do rodapé abre o diálogo e salvar muda o cookie.

- [ ] **Landing sem Firebase para o visitante**
  Como visitante em `/pt-br`, a aba Rede não mostra `POST /api/auth/custom-token` nem o chunk do `firebase/auth` no
  carregamento. O JS inicial da home medido pelo `firstload.mjs` fica menor que o "antes" da worktree de `main` em
  pelo menos o tamanho do chunk do `firebase/auth` medido no "antes"; os dois valores vão para o `report.md`.

- [ ] **Entrada e cadastro continuam com sessão**
  Em `/pt-br/sign-in`, entrar com e-mail e senha e com o Google leva ao painel como hoje; em `/pt-br/sign-up`, o
  cadastro cria a conta. Quem já tem sessão e abre `/pt-br/sign-in` vai para o painel quando `NEXT_PUBLIC_APP_URL`
  existe.

- [ ] **Contato sem sessão**
  `/pt-br/contact` renderiza e envia sem `AuthProvider`; o campo de e-mail começa vazio.
```

### i18n (commit único depois dos apps)

Chaves novas, nos três idiomas, com paridade conferida pela skill `/i18n-sync`:

| Lote | Chave | pt-br | en | es |
|---|---|---|---|---|
| 14 | `apps.web.pages.signUp.termsNotice.before` | "Ao criar a conta, você concorda com os" | "By creating an account, you agree to the" | "Al crear la cuenta, aceptas los" |
| 14 | `apps.web.pages.signUp.termsNotice.between` | "e a" | "and the" | "y la" |
| 14 | `apps.web.pages.signUp.termsNotice.after` | "." | "." | "." |
| 16 | `apps.web.pages.error.description` | "Tente de novo. Se continuar, volte para a página inicial." | "Try again. If it keeps happening, go back to the home page." | "Inténtalo de nuevo. Si sigue pasando, vuelve a la página de inicio." |
| 10 | descrição e link do erro global do painel, no módulo de onde o `apps/app/app/global-error.tsx` já lê o título | mesma frase da linha acima | idem | idem |
| 10 | título e descrição de falha de carga do convite, no módulo de cópia do `InvitationAcceptance.tsx` | a definir no `/develop`, no tom do `LoadErrorState` | | |
| 12 | `apps.app.pages.common.playground.*` (módulo novo) | os cerca de 115 textos do playground | | |

Os links do aviso de termos usam `apps.web.pages.legal.terms.meta.title` e `apps.web.pages.legal.privacy.meta.title`, que
já existem. O rótulo do link do erro global da landing reaproveita `notFound.goHome`. O lote 7 (C15) não precisa de chave
nova: usa `navbar.actingAsUserLabel`.

## 6. O que o `/test` mede

Telas, cada uma em claro e escuro, a 390 px e a 1440 px, em pt-br, en e es:

| Tela | Rota | O que medir | Lotes |
|---|---|---|---|
| Lista de entidades | `/{locale}/entities` | sidebar (botão, trilho, Ctrl/⌘+B, tooltip), seletor sem bandeira, "Tentar de novo", spinner do `Button`, anel de foco, busca sem zoom, troca de rota no topo, switch desligado e alvo de toque | 1, 2, 4, 5, 7, 8, 10, 11 |
| Conta | `/{locale}/account` | anel no painel da aba, seletor a 390 px, confirmação ao trocar de seção, títulos em es a 390 px | 2, 4, 11 |
| Organização | `/{locale}/organization` | erro com "Tentar de novo" nas duas tabelas | 10 |
| Admin, usuários e edição | `/{locale}/admin/users`, `/{locale}/admin/users/edit/<id>` | select de impersonação com nome, navbar a 390 px, miniatura com URL quebrada, edição preenchida no primeiro paint | 3, 7, 11, 13 |
| Admin, início | `/{locale}/admin` | navbar estável a 390 px; impersonando, nome e aviso | 7, 11 |
| Segundo fator | `/{locale}/sign-in/second-factor` | caret com movimento reduzido | 1 |
| Autenticação do painel e onboarding | `/{locale}/sign-in`, `/{locale}/onboarding`, `/{locale}/invite?token=…` | seletor de idioma, foco no onboarding, convite com API fora | 10, 11 |
| Landing, home | `/{locale}` | FAQ com e sem movimento reduzido, troca de tema, cabeçalho no primeiro paint, banner de cookies nos três estados, rede como visitante antes e depois do aceite, rolagem na troca de rota | 1, 3, 15, 16, 17 |
| Entrada e cadastro da landing | `/{locale}/sign-in`, `/{locale}/sign-up` | `autocomplete`/`spellcheck`, divisor, gerenciador de senhas, erro no formulário, aviso de termos, sessão funcionando, logado vai ao painel | 14, 16, 17 |
| Preços, contato e legais | `/{locale}/pricing`, `/{locale}/contact`, `/{locale}/legal/privacy` | CTA primário, nome com o plano, sucesso anunciado, contato sem sessão, legais estáticas | 16, 17 |

Estados e como produzir:

- **Movimento reduzido**: emular `prefers-reduced-motion: reduce` no `agent-browser` e ler o estilo computado:
  `animation-duration` dos spinners (`1s` sem, `3s` com), `animation-name` do caret e do acordeão,
  `transition-property` das quatro peças da sidebar, a transição do `mode-toggle`.
- **Erro de carga**: bloquear a rota da API (ou derrubar a API) para cair no `LoadErrorState`.
- **Erro de render**: um parâmetro de dev que faça uma tela lançar no render, removido depois; se não houver jeito
  sem editar código, registrar como não produzido.
- **Erro de imagem**: usuário de dev com foto num host inexistente.
- **Toast de carregamento**: ação que use `toast.loading`, se houver; senão, registrar que não foi produzido.
- **Impersonação**: entrar como admin e impersonar um usuário comum.
- **Consentimento**: medição configurada com um `NEXT_PUBLIC_GA_MEASUREMENT_ID` de teste no build da landing (a
  medição fica desligada sem ele, `resolveConsentable`); três estados de cookie (sem decisão, aceito, recusado),
  limpando o cookie entre um e outro.

Medições com valor, para o `report.md`:

- contraste do anel de foco (botão, aba, campo) contra `--card` e `--background`, nos dois temas: mínimo 3:1;
- contraste do trilho do switch desligado e da borda do checkbox contra o cartão: mínimo 3:1 (lote 5);
- **borda dos campos de texto** (`--input` sobre `--card`, hoje 1,44:1 no claro e 1,43:1 no escuro, `sweep-ds.md`) em
  `Input`, `Textarea` e gatilho do `Select`, nos dois temas, com uma captura descrita em texto de como o campo vazio
  aparece num formulário real (rótulo, placeholder e borda). O `/test` não muda nada: o resultado vai para a decisão
  de escurecer ou não o `--input` (decisão 7), registrada como tarefa no backlog se a borda for o único sinal do
  campo;
- contraste do texto do divisor "ou" (`--muted-foreground` sobre `--card`) a 12 px;
- alvo de toque do gatilho do seletor de idioma (36 px), do switch das tabelas e do olho da senha a 390 px, contra os
  24 px do critério 2.5.8;
- estouro horizontal a 390 px nas telas da tabela, para decidir C65;
- a reserva `pb-96` do rodapé com o banner de cookies aberto em es a 390 px (C92);
- título, frase e CTAs do hero acima da dobra em 1280 × 800 nos três idiomas (C106);
- quadros perdidos rolando uma lista longa a 390 px com CPU 4x mais lenta, com `backdrop-blur` (C105); gravação em
  celular real se houver.

Performance e build:

- **Estático ou dinâmico**: a saída de `pnpm --filter web build` na worktree de `main` e na branch, lado a lado no
  `report.md`. Esperado: `/[locale]`, `/[locale]/legal/privacy` e `/[locale]/legal/terms` passam de `ƒ` para `●`;
  `pricing` e `sign-in` ficam `ƒ`. A mesma saída para `pnpm --filter app build`, que não deve mudar de tipo.
- **JavaScript por rota**: `node docs/features/ui-ux-design-review/analyze/firstload.mjs apps/<app>/.next` depois dos
  dois builds, na worktree de `main` e na branch. O `report.md` traz as duas tabelas lado a lado para a landing (home,
  preços, contato, legais, entrada, cadastro) e para o painel. Um segundo argumento (trecho da rota) lista os chunks da
  rota; usar em `/[locale]/(home)/page` para provar que o chunk do `firebase/auth` saiu. O script soma `rootMainFiles`
  com os `entryJSFiles` do manifesto de cada página e comprime com gzip; a Vercel serve Brotli, então vale a
  comparação, não o número absoluto.
- **Server Actions**: depois dos builds, nenhum `server-reference-manifest.json` cita
  `packages/internationalization/server.ts` (lote 0).
- **Lighthouse mobile** (`pnpm lighthouse`, build de produção) em `/pt-br`, `/pt-br/pricing` e `/pt-br/sign-in`, antes
  (worktree de `main`) e depois: Performance, LCP com o elemento de LCP, CLS, TBT e TTFB.
- **LCP**: confirmar que o elemento é o `h1` do hero e quanto ele espera pela Geist (C119).
- **CLS** do cabeçalho da landing a 390 px e 1440 px, recarregando como visitante (lote 15), e do banner de cookies
  (lote 17).
- **INP**: abrir e fechar a sidebar do painel e o menu mobile da landing com CPU 4x mais lenta.
- **Rede da landing como visitante**: contar as requisições depois do carregamento, antes e depois do aceite de
  cookies. Hoje aparece `POST /api/auth/custom-token` em toda página; com o lote 17, nenhuma requisição de sessão nem
  de medição antes do aceite.
- **Rede do painel**: `/admin/users/edit/<id>` (lote 13) e `/entities` sem requisição da lista no carregamento.

Nota do `impeccable audit` antes e depois (decisão 4): o `/test` cria uma `git worktree` de `main` fora do
repositório, sobe os apps dela e roda o `impeccable audit` renderizado nas telas da tabela acima, nos dois temas e nas
duas larguras; depois mede as mesmas telas na branch. O `report.md` traz as notas lado a lado; a seção 2 fica como
referência. A mesma worktree serve para o build "antes" (estático/dinâmico e `firstload.mjs`) e para o Lighthouse
"antes". A worktree e os serviços que ela subiu são removidos no fim.

`sloplint` estático nos arquivos tocados, depois da correção: zero FAIL, exceto o carimbo (20) e os três 10a de
`sidebar.tsx` (:254, :265, :512), dispensados na seção 3.3.

## 7. O que fica fora do corte

### 7.1 Tarefas diretas para o `BACKLOG.md` (esforço P)

Com o corte B, só os baixos viram tarefa. A numeração começa em T8 porque T1 a T7 eram os médios, que entraram nos
lotes (decisão 5).

- **T8 Design system: consistência de estados.** Hover igual em `Textarea`, `SelectTrigger`, `Checkbox`, `Radio` e
  `Switch` (C110); um comportamento só no envio dos `HookForm*` (C111); `controllerProps` no `HookFormSwitch` (C115);
  `Select` horizontal com `aria-labelledby` (C112); `<span>` no lugar de `<div>` dentro do `Button` (C109); `id` e
  duração de erro no `useAlert` (C108).
- **T9 Design system: tokens e superfícies.** Sombra do `button.tsx` em token (C62); véu dos overlays, `text-white` do
  destrutivo e `shadow-overlay` no banner de cookies, e o significado de `--destructive-foreground` (C113); lista do
  `Select` com `rounded-lg`, sem borda, chevron sem `opacity-50` (C114).
- **T10 Design system: movimento fino.** `motion-reduce:transition-none` em chevrons e no polegar do switch (C64);
  `ease-out` na lista do `Select` (C125) e no painel mobile da landing (C126); saída do diálogo em `--duration-fast`
  (C127); `transition-opacity` entre rótulo e spinner do `Button` (C116, opcional).
- **T11 Primitivos sem consumidor e dependências.** Rótulos do `combobox.tsx` e o botão aninhado (C61); título do
  `command.tsx` do dicionário (C60); `origin-top-center` (C69); remover `react-moveable`, `fuse.js`, `date-fns` da
  `apps/web` e o CSS `.shiki`; sol e lua do lucide no lugar de `@radix-ui/react-icons`; "G" do Google em SVG inline
  com `aria-hidden` no lugar de `react-icons` (C70).
- **T12 Painel: tabelas e listas.** Links em vez de `router.push` (C73); filtros da auditoria na URL (C74); "aprox."
  visível no último acesso (C76); motivo do switch desabilitado visível (C77); receita sem quebra e sem valor cru
  (C78); metadados sem " · " (C79); `[overflow-wrap:anywhere]` no e-mail (C80); placeholders com exemplo (C81);
  guarda de alteração e `spellCheck={false}` no formulário de usuário (C82); filtro de usuário da auditoria com
  carregando e erro (C67).
- **T13 Painel: shell e feedback.** "Sair" com estado pendente (C71); iniciais pelo `initialsOf` (C72); reenviar
  convite com estado próprio (C75); marca na sidebar por classe (C84); `Header` sem repetir o título a 390 px (C85);
  esqueleto por prop no `Container` (C86); `PageBreadcrumb` e `ScrollToTopButton` sem consumidor (C87); `theme-color`
  pelo tema escolhido (C88); `h1` do onboarding e da confirmação maior que o `h2` (C66).
- **T14 Títulos que quebram.** `leading-tight` no `SettingsSection` e nos títulos de diálogo e cartão que quebram;
  `truncate` e `title` no badge; alerta sem `line-clamp-1` onde o título é a mensagem (C83); `text-balance` e
  `text-pretty` na landing (C93).
- **T15 Landing: cabeçalho e celular.** Nome de marca longo com `truncate` (C89); painel mobile com altura máxima e
  rolagem (C90); `svh` na entrada e no cadastro (C91); `pressable` no `CookiePreferencesButton` (C63); `pb-96` só se o
  `/test` medir cobertura (C92).
- **T16 Landing: formulários e copy.** `spellCheck={false}` no contato (C94); nomes únicos para criar conta, "Sign
  in" e rótulo "E-mail"/"Correo electrónico" (C97); chaves `signUpCta`/`contactCta` (C98); "Esqueci minha senha" sob
  o campo (C99); texto de apoio do mínimo de senha (C100).
- **T17 Landing: SEO e conteúdo.** `x-default` no sitemap (C102); data de atualização das legais, oferta estruturada e
  `llms.txt` como opcionais (C103); `text-foreground/80` das legais em token (C104); preço em Geist Mono ou exceção no
  contrato (C96); `<title>` de Preços como decisão do fork, documentada (C95); terceiro bloco do hero conforme a
  medição (C106).
- **T18 Performance fina.** Geist Mono sem preload (C119); cache do catálogo de preços (C120); `next/dynamic` no banner
  de cookies e na lista de notificações (C121); `secure()` em paralelo com o snapshot (C122); `@source` da landing e
  `backdrop-blur` só se o `/test` medir custo (C123, C105).
- **T19 Pequenos.** "Buscar…" com reticência de um caractere nos três idiomas (C68); `overflow-x: clip` só se houver
  estouro medido (C65); fallback do `ResponsiveImage` com iniciais quando a imagem for avatar (C128).

Mais uma, condicionada à medição do `/test`: **borda dos campos de texto com 3:1** (C49, parte do `--input`), se o
`/test` mostrar que a borda é o único sinal do campo vazio num formulário real.

### 7.2 Fora do corte por regra da spec

- **Figura do hero com a captura real** (C44): trocar o `product-preview.tsx` por `apps/web/public/showcase/showcase.jpg`
  com `next/image`. É redesenho da landing; vai ao backlog como tarefa P separada.

### 7.3 Spec própria sugerida

- **Dicionário por idioma e por app no cliente** (C55, P04): o `client.ts` do i18n importa os três idiomas de todos os
  apps; o layout do servidor passaria só a fatia do idioma ativo ao `LocaleProvider`, com `apps.web` e `apps.app` em
  entry points separados. Estimativa de ganho: ~45 KB gzip na landing e ~40 KB no painel. Mexe em mais de 130
  chamadores de `getDictionary()`, por isso spec e não tarefa. O lote 17 já troca os chamadores de servidor da landing
  por `getTranslations(locale)`, o que reduz o trabalho dessa spec na `apps/web`.

## 8. Ordem de implementação e de commit

Um commit por pacote e por assunto. A ordem do repositório (DS → app → web → i18n → docs) vale para os lotes 1 a 16; o
lote 0 vem antes de tudo por ser segurança, e o lote 17 depois de tudo por risco.

1. `packages/internationalization`: lote 0 (`fix(internationalization)`), com o alias de `server-only` no
   `apps/web/vitest.config.mts` no mesmo commit, para a suíte da `apps/web` continuar verde.
2. `packages/design-system`: lote 1; lote 2 (com o trecho do `docs/DESIGN.md`, ou o `docs` em commit separado a critério
   do `/review`); lote 3; lote 4 (com `packages/CLAUDE.md`); lote 5.
3. `packages/auth`: lote 6.
4. Raiz: a regra do `biome.jsonc` do lote 8 (`chore`), antes dos imports da `apps/app`.
5. `apps/app`: lotes 7, 8, 9, 10, 11 (com o `hit-area` do lote 5 nas tabelas), 12, 13.
6. `apps/web`: lotes 14, 15, 16.
7. `packages/internationalization`: as chaves novas (seção "i18n").
8. `docs`: `docs/SETUP.md` (Arcjet, lote 16).
9. Lote 17, nesta ordem: `packages/design-system` (provedor), `packages/analytics` (consentimento), `apps/web` (layout,
   segmentos, páginas, cabeçalho, contato e testes).
10. `docs(features): ui-ux-design-review`.

Gates: `pnpm check`, `pnpm --filter @repo/internationalization test`, `pnpm --filter @repo/design-system test`,
`pnpm --filter @repo/analytics test`, `pnpm --filter @repo/auth test`, `pnpm --filter app test`,
`pnpm --filter web test`, `pnpm turbo run typecheck`, o sloplint estático nas três pastas, e os dois builds com o
`firstload.mjs` e a leitura dos `server-reference-manifest.json`.

`packages/design-system/components/ui/` está fora do Biome (`biome.jsonc:48`): o `pnpm check` não formata as mudanças
dos lotes 4 e 5 nesses arquivos. Manter o estilo de cada arquivo.

## 9. Referências não lidas

- `docs/product/`: não existe neste repositório; o `impeccable` rodou sem contexto de produto.
- Telas reais do ThinkUI e do Uizze: sem MCP conectado; pergunta 2 do gate pulada.
- Página de categorias de robôs do Arcjet (`https://docs.arcjet.com/bot-protection/identifying-bots`, citada em
  `apps/web/proxy.ts:94`): não aberta nesta passada. O `/develop` confere o nome exato `CATEGORY:AI` lá.
- Derivação do ID de Server Action no Next 16.4.6: não confirmada (seção 11). Deixa de importar com o lote 0.

## 10. Decisões (2026-12-02)

As quatro primeiras são da primeira passada; as nove seguintes respondem às perguntas da consolidação.

| # | Pergunta | Decisão | Alternativa descartada |
|---|---|---|---|
| 1 | Como registrar a divergência do shadcn | Teste de guarda `packages/design-system/__tests__/shadcnDivergences.test.ts`, que lê o texto do arquivo com `readFileSync`, mais a tabela "Divergências do shadcn" em `packages/CLAUDE.md` (seção 4) | Só a tabela, sem teste: o `bump-ui` voltaria o código sem aviso |
| 2 | Recolher da sidebar | Manter a transição de cerca de 200 ms e desligá-la só com `motion-reduce:transition-none`. A regra 10a da `hallmark` e os itens "anime só `transform` e `opacity`" e "nada anima em ação de teclado" do `docs/DESIGN.md` ficam dispensados nas quatro classes do `sidebar.tsx`, porque recolher animado é a affordance esperada. O teste de guarda vigia o `motion-reduce`. A correção do foco do `tabs.tsx` segue igual (lote 4) | Tirar as transições de `width`, `left`, `margin` e `padding` e recolher de uma vez |
| 3 | Spinner com movimento reduzido | Girar mais devagar: `animation-duration: 3s` no `.animate-spin`. Caret do OTP e acordeão ficam com `animation: none` (lote 1) | Parar a rotação com `animation: none` |
| 4 | Nota "antes" do `impeccable` | O `/test` mede a "antes" renderizada numa `git worktree` de `main`, só nas telas da seção 6 | Usar a linha de base estática da seção 2 como "antes" |
| 5 | Corte | Opção B: graves e todos os médios, mais os lotes 0 e 17 (18 lotes) | Opção A: só graves e performance de alto ganho, com os médios em tarefas T1 a T7 |
| 6 | Anel de foco (C16) | Regra global no `globals.css` que leva o anel a 70 % em `:focus-visible`, `outline-ring` sólido e o §4 do `docs/DESIGN.md` reescrito no mesmo lote (lote 2). A M11 sai da fila | `ring-ring/70` editado em cerca de 20 primitivos do registro; `ring-2 ring-ring` sólido com offset |
| 7 | Borda dos controles (C49) | Só o trilho do switch desligado e a borda do checkbox, no primitivo com divergência (lote 5). A borda dos campos de texto é medida no `/test` e decidida depois | Escurecer o `--input` para todos os campos agora; manter tudo e registrar exceção |
| 8 | `label.tsx` no teste de guarda | Sim, só a guarda, no lote 4; a correção do componente fica no lote 5 | Deixar a guarda para o lote 5 |
| 9 | Robôs de IA com Arcjet (C47) | Liberar `CATEGORY:AI` na landing e documentar no `docs/SETUP.md` como bloquear (lote 16) | Liberar só robôs de busca e citação por nome; manter o bloqueio e alinhar o `robots.txt` |
| 10 | Destino do "Criar conta" (C39) | Cadastro do painel quando existe `NEXT_PUBLIC_APP_URL`, senão `/sign-up` da landing, para hero, bloco final e cabeçalho (lote 16) | Sempre o `/sign-up` da landing |
| 11 | Aviso de termos (C101) | Entra no core: frase com dois links, sem checkbox, nos três idiomas, no lote 14 | Deixar para o fork |
| 12 | Landing estática e sem Firebase (C18 parte estrutural, C19) | Lote 17 dentro desta feature, último na ordem por risco: `AuthProvider` só em entrada e cadastro, consentimento lido no navegador, `generateStaticParams` dos três idiomas. A recomendação era spec própria | Spec própria, junto com o dicionário por idioma |
| 13 | `"use server"` do i18n (seção 11) | Commit dentro desta feature, como lote 0, primeiro na ordem, escopo `internationalization`. A recomendação era PR próprio fora da feature | PR próprio fora da feature; só backlog |

A troca de `ease-linear` por `--ease-in-out` na sidebar (C124) não mexe na decisão 2: a duração e a transição ficam.

## 11. Fora do escopo de UI: segurança

**`"use server"` no módulo de dicionário do servidor.** `packages/internationalization/server.ts:1` declara
`"use server"`. Com isso o Next registra `getDictionary` e `getTranslations` como Server Actions: os manifestos do build
desta passada listam as duas, com ID, em `apps/app/.next/server/app/page/server-reference-manifest.json` e em
`apps/web/.next/server/app/route/server-reference-manifest.json` (e nas demais páginas que importam o módulo). Uma
Server Action responde a `POST` com o cabeçalho `Next-Action: <id>` em qualquer rota cuja página a registra. A
intenção do módulo era `server-only`: o comentário em `server.ts:19` mostra que as funções viraram `async` só para
satisfazer a regra do `"use server"`.

O que limita o dano, conferido nesta passada:

- nenhum arquivo `"use client"` importa `@repo/internationalization/server` (34 importadores, todos de servidor), e os
  dois IDs não aparecem em `apps/*/.next/static` (busca nos chunks do cliente): o navegador não recebe o ID;
- o que as funções devolvem é o dicionário de UI, que já vai inteiro para o cliente pelo `client.ts` (C55);
- `getTranslations(locale)` indexa `globalTranslations[locale]` com entrada do chamador, sem validar.

Não foi confirmado como o Next 16.4.6 deriva o ID (se é previsível a partir do caminho do arquivo e do nome da
exportação). Sem essa confirmação, o endpoint conta como exposto.

Severidade: 🟡 média. Endpoint público não intencional, sem dado sensível na resposta, com entrada não validada e
custo de serializar um idioma inteiro por chamada.

Correção: lote 0, dentro desta feature e primeiro na ordem de commit (decisão 13).

## Perguntas em aberto

Nenhuma. As nove perguntas da consolidação foram respondidas em 2026-12-02 (seção 10, decisões 5 a 13).

Uma consequência da decisão 12 foi levada ao usuário e aceita em 2026-12-02, sem cookie novo (a alternativa
descartada era um cookie leve, não HttpOnly, só para o cabeçalho saber que há sessão, o que pediria atualizar a lista
de cookies da Política de Privacidade). O `/review` e o `/test` conferem o comportamento: com o `AuthProvider` só na entrada e no cadastro, o cabeçalho da landing deixa de mostrar "Painel" e "Sair"
para quem tem sessão (quem clica em "Entrar" logado vai ao painel), e o contato deixa de preencher o e-mail da conta.

O lote 15 troca os botões de visitante por "Painel" e "Sair" quando a sessão é confirmada. Esse comportamento vale
só até o lote 17, que tira o `AuthProvider` da landing: depois dele o cabeçalho mostra sempre os links de visitante.
O `/test` mede o estado final, com os dois lotes aplicados.

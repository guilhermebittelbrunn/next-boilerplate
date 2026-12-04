# Pente fino de UI/UX: landing (`apps/web`)

Frente paralela do `/analyze` da feature `ui-ux-design-review`, escopo `apps/web`: home e seções, cabeçalho,
rodapé, preços, contato, páginas legais, entrada e cadastro, 404, erro global e botão de preferências de cookies.
Performance (bundle, RSC, imagens) é de outra frente e só aparece aqui quando também é problema de UX.

Os achados já registrados no `analyze/plan.md` não se repetem. Quando um achado novo encosta num existente, a
tabela cita o ID (G8, G16, G17, M1, M4, M5, M6, M13, M15, M19, M21).

## Método

- Leitura de todos os `.tsx`/`.ts` de `apps/web/app/[locale]/**`, de `apps/web/app/global-error.tsx`, `sitemap.ts`,
  `robots.ts`, `route.ts`, `proxy.ts`, `shared/lib/*`, e dos dicionários de `translations/apps/web/**` e
  `translations/components/header`. Também `packages/seo/metadata.ts` e `packages/auth/provider.tsx`, porque a
  landing depende deles para título, canonical, sessão e erros.
- `sloplint` da `hallmark`, estático, da raiz: `node .claude/skills/hallmark/scripts/sloplint.mjs apps/web/app --scope page`
  (sem `--render`, sem `--url`, sem gravar arquivo). Resultado: 7 FAIL, 2 REFLEX, 1 WARN em 36 arquivos, igual à
  linha de base da spec. Todos já estão no plano (M1, M13, M15, hallmark 4, 20 e 29 na seção 3.3). Nenhum achado
  novo saiu do lint; os desta tabela vieram das outras skills.
- Nada foi renderizado. Sem app de pé, sem `agent-browser`, sem screenshot. Tudo que depende de render está marcado
  "medir no /test".
- `impeccable audit`/`critique`: o lançador não rodou (ele baixa o motor na primeira execução, e esta frente não
  usa rede). A leitura seguiu o `reference/audit.md` direto no código, como a própria skill prevê sem lançador.
- Três skills pedidas não puderam ser carregadas pela Skill tool porque só rodam chamadas pelo usuário:
  `design-taste-frontend-v1`, `review-animations` e `pick-ui-library`. Não reproduzi o fluxo delas. Os mostradores
  da Taste já estão fixados na seção 2 do `docs/DESIGN.md` (landing: variação 6, movimento 4, densidade 3) e foram
  usados como contrato, não como skill. Se o usuário quiser a leitura delas, precisa rodar `/design-taste-frontend-v1`,
  `/review-animations` e `/pick-ui-library` por conta própria.
- Sem chave do ThinkUI nem do Uizze: a pergunta 2 do gate (evidência) ficou pulada em todas as páginas.

## Achados

Severidade: 🔴 grave, 🟡 médio, 🟢 baixo. Nenhum achado novo desta frente chegou a 🔴: os graves da landing (G8,
G16, G17) já estão nos lotes.

| ID | Arquivo:linha | Skill | Sev. | Problema | Correção sugerida | Medir no /test |
|---|---|---|---|---|---|---|
| W01 | `apps/web/app/[locale]/components/header/index.tsx:210-260` + `packages/auth/provider.tsx:202` | web-design-guidelines, ui-ux-pro-max (`content-jumping`) | 🟡 | Os botões "Entrar" e "Cadastrar" só renderizam com `!loading`, e o provider começa com `loading = true`. O HTML do servidor e a primeira pintura saem sem a ação principal do cabeçalho; quando o Firebase responde, os botões aparecem e empurram o seletor de idioma e o tema para a esquerda | Renderizar o estado anônimo enquanto carrega (visitante sem sessão é o caso comum na landing) ou reservar a largura dos botões com um espaço invisível do mesmo tamanho | Sim: CLS do cabeçalho em 390 px e 1440 px, com cache limpo |
| W02 | `apps/web/app/[locale]/(home)/components/hero.tsx:36-38`, `cta.tsx:30-32` | copywriting, frontend-design | 🟡 | "Criar conta" aponta para a raiz do `NEXT_PUBLIC_APP_URL` quando ele existe. O proxy do painel manda o anônimo para `/sign-in` (`apps/app/proxy.ts:266`), então o botão promete cadastro e entrega a tela de entrada. Na mesma página, o cabeçalho leva ao `/sign-up` da landing e os cartões de preço ao `/sign-up` do painel (`shared/lib/pricingCta.ts`): três destinos para a mesma ação | Montar o link como `${appUrl}/${locale}/sign-up` (o mesmo cálculo do `resolvePlanCtaHref`) ou usar sempre o `/sign-up` da landing; escolher um destino só para todos os "criar conta" | Sim: com `NEXT_PUBLIC_APP_URL` definido, clicar no CTA do hero e conferir que abre o cadastro |
| W03 | `apps/web/app/[locale]/layout.tsx:36` | emil-design-eng, animation-vocabulary | 🟡 | `scroll-smooth` no `<html>` com Next 16.4.6 e sem `data-scroll-behavior="smooth"`. Sem esse atributo o Next não desliga a rolagem suave na troca de rota, então um link do rodapé rola a página inteira animada até o topo em vez de saltar (uma *page transition* que ninguém desenhou). O movimento reduzido já está coberto (`globals.css:281`) | Adicionar `data-scroll-behavior="smooth"` ao `<html>`, ou tirar o `scroll-smooth` (o link de pular conteúdo não precisa dele) | Sim: clicar em "Preços" no rodapé da home e observar a rolagem |
| W04 | `apps/web/app/[locale]/components/header/language-switcher.tsx:41-50, 86-102` | web-design-guidelines (Navigation & State) | 🟡 | Trocar o idioma monta a URL só com o `pathname`: some o `?redirect=` da entrada (lido em `packages/auth/provider.tsx:110`), e a pessoa que veio de um link protegido perde o destino. Os itens são `DropdownMenuItem` com `onClick` + `router.push`, não links: sem Ctrl/Cmd+clique e sem `hreflang` no DOM. Diferente do M5, que trata do nome acessível | `DropdownMenuItem asChild` com `<Link href hrefLang lang>` e a query atual preservada (`useSearchParams`) | Sim: em `/pt-br/sign-in?redirect=...`, trocar para `en` e conferir a query |
| W05 | `apps/web/app/[locale]/components/header/index.tsx:180-202, 296-306` | ui-ux-pro-max (`nav-state-active`), web-design-guidelines | 🟡 | Os links do menu (barra e painel mobile) não marcam a página atual: sem `aria-current="page"` e sem estilo de ativo. A seção 3 do contrato reserva o `--primary` para o item ativo do menu | `aria-current="page"` quando `usePathname()` bate com o `href`, e `text-foreground` (ou o acento) no ativo | Sim: leitor de tela anuncia "página atual" em `/pricing` |
| W06 | `apps/web/app/[locale]/contact/components/contact-form-client.tsx:92-103` | web-design-guidelines (Accessibility), find-animation-opportunities | 🟡 | No envio com sucesso o formulário (com o botão focado) desmonta e o `<output>` nasce junto com o conteúdo. Região viva criada já preenchida costuma não ser anunciada, e o foco cai no `<body>` | Manter um contêiner `aria-live="polite"` montado desde o início, ou mover o foco para o título do sucesso (`tabIndex={-1}`). Opcional: entrada do bloco com opacidade, 200 ms, `var(--ease-out)`, via `@starting-style` | Sim: enviar com leitor de tela e conferir o anúncio e o foco |
| W07 | `contact-form-client.tsx:62-63`, `sign-up/components/sign-up-form-client.tsx:52-53`, `packages/auth/provider.tsx:530-531` (entrada) | ask-sonner, ui-ux-pro-max (`error-placement`) | 🟡 | Erro de envio (senha errada, e-mail já usado, limite de tentativas, contato que falhou) aparece só em toast. O toast some sozinho e fica longe do botão; a pessoa precisa agir em cima dele | Erro do envio também dentro do formulário, acima do botão, com `role="alert"` (`form.setError("root")` + mensagem do `FormMessage`). O toast pode continuar como reforço | Sim: senha errada na entrada; o erro continua visível depois que o toast fecha |
| W08 | `apps/web/app/global-error.tsx:31-46` + `translations/apps/web/pages/error/index.ts` | frontend-design (escrita), impeccable audit | 🟡 | A tela de erro global tem só o título "Ops, algo deu errado" e "Tentar novamente": não diz o que fazer se a nova tentativa falhar, não tem saída para o início e não define `<title>`. A seção 4 do contrato pede que a mensagem de erro diga o que fazer | Acrescentar descrição e link para o início. Copy: pt-br "Tente de novo. Se continuar, volte para a página inicial." · en "Try again. If it keeps happening, go back to the home page." · es "Inténtalo de nuevo. Si sigue pasando, vuelve a la página de inicio." O rótulo do link reaproveita `notFound.goHome` | Sim: forçar um erro no layout e ver a tela nos 3 idiomas |
| W09 | `apps/web/app/[locale]/(home)/components/product-preview.tsx:20-119` | hallmark (piso 11, regra 47a), impeccable critique | 🟡 | A figura do hero é uma janela de app e um terminal montados à mão em `div`. O repositório já tem a captura real do produto em `apps/web/public/showcase/showcase.jpg` (gerada por `pnpm --filter e2e showcase`), sem uso na landing | Fora do corte (spec: "redesenhar a landing" está fora). Backlog: trocar a figura pela captura real com `next/image`. Peso e formato da imagem ficam com a frente de performance | Não |
| W10 | `packages/seo/metadata.ts:18-31` vs `apps/web/shared/lib/seo.ts:37-47, 88` | seo-audit | 🟡 | O `metadataBase` sai só de `VERCEL_PROJECT_PRODUCTION_URL`, enquanto sitemap, JSON-LD e imagem OG usam `getWebBaseUrl()`, que prefere `NEXT_PUBLIC_WEB_URL`. Canonical e `hreflang` são relativos, então fora da Vercel (ou com domínio próprio diferente da URL de produção da Vercel) eles resolvem para outra origem, ou para `localhost`, e discordam do sitemap | `metadataBase: new URL(getWebBaseUrl())` no `buildLocaleMetadata`, para uma origem só | Sim: subir com `NEXT_PUBLIC_WEB_URL` definido e sem a variável da Vercel; ler `<link rel="canonical">` |
| W11 | `apps/web/app/[locale]/(home)/page.tsx:43` | seo-audit | 🟡 | O logo do JSON-LD `Organization` cai em `${baseUrl}/icon.png` quando não há `logoUrl`. O ícone mora em `app/[locale]/icon.png` e o Next serve em `/-/icon…` (`proxy.ts:75-79`); `/icon.png` passa pelo redirecionamento de idioma e termina no `[...rest]`, que responde 404 | Copiar o ícone para `apps/web/public/` ou apontar o fallback para o caminho que o Next gera | Sim: `curl -I` em `/icon.png` |
| W12 | `apps/web/proxy.ts:89-96` | ai-seo | 🟡 | Com `ARCJET_KEY` definida, a lista de bots liberados é só busca, prévia de link e monitoramento. Robôs de IA que citam fontes (GPTBot, ClaudeBot, PerplexityBot) recebem 403, então a landing não aparece como fonte nessas respostas. O `robots.txt` libera tudo, e os dois sinais se contradizem | Decisão do fork (ver "Perguntas"). Recomendação: liberar a categoria de IA do Arcjet ou documentar o bloqueio no `docs/SETUP.md` | Não (depende de chave do Arcjet) |
| W13 | `apps/web/app/[locale]/components/header/index.tsx:148-174` | break-ui, mobile-native | 🟢 | O nome da marca tem `whitespace-nowrap` sem `min-w-0` nem `truncate`. Um `NEXT_PUBLIC_APP_NAME` longo, comum num fork, empurra o botão do menu para fora da tela a 390 px e a 320 px | `min-w-0` no link e `truncate` no `<p>` | Sim: nome de 30 caracteres a 320 px |
| W14 | `apps/web/app/[locale]/components/header/index.tsx:285-287` | mobile-native | 🟢 | O painel do menu mobile não tem altura máxima nem rolagem própria. Em paisagem (844 × 390), com sessão aberta (painel, sair, idioma e tema), ele passa da tela; como o cabeçalho é `sticky`, o fim do painel fica inalcançável | `max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain` no painel | Sim: paisagem com sessão |
| W15 | `sign-in/components/sign-in-form-client.tsx:81`, `sign-up/components/sign-up-form-client.tsx:118` | mobile-native | 🟢 | `min-h-[calc(100vh-20rem)]`: no celular o `vh` é a viewport com a barra do navegador recolhida, e o cartão começa deslocado para baixo | `svh` no lugar de `vh` | Sim: 390 px em Safari iOS |
| W16 | `apps/web/app/[locale]/components/footer.tsx:38` | break-ui, mobile-native | 🟢 | O rodapé compensa o banner de cookies com `pb-96` fixo (384 px). Em espanhol a 390 px o banner pode passar disso e cobrir os últimos links, inclusive "Preferências de cookies" | Medir antes de mudar. Se cobrir, ler a altura real do banner numa variável CSS e usar no `padding-bottom` | Sim: es, 390 px, banner aberto, rolar até o fim |
| W17 | `hero.tsx:24`, `cta.tsx:17`, `faq.tsx:29`, `inherits.tsx:19`, `quality.tsx:18`, `steps.tsx:20`, `contact-form-client.tsx:154`, `pricing/page.tsx:49`, `not-found.tsx:24`, `legal/components/legal-document.tsx:29` | web-design-guidelines (Typography), contrato seção 2 | 🟢 | Os títulos usam `tracking-tight`, mas nenhum tem `text-balance`, e os parágrafos não têm `text-pretty`. O contrato pede os dois | `text-balance` nos `h1`/`h2`, `text-pretty` nos parágrafos de apoio | Sim: viúva no título do hero em es a 390 px |
| W18 | `apps/web/app/[locale]/contact/components/contact-form-client.tsx:121-127` | web-design-guidelines (Forms) | 🟢 | E-mail do contato sem `spellCheck={false}` (entrada e cadastro já estão no G16/G17) | `spellCheck={false}` | Não |
| W19 | `pricing/components/plan-card.tsx:72-81`, `contact-plan-card.tsx:41-50` | copywriting, thinkui-anti-slop (pergunta 5), contrato seção 2 | 🟡 | Todos os CTAs da página de preços são `outline`, inclusive o "Sob medida". Nenhum elemento vence a tela, e quem compara não sabe por onde começar. Complementa o M19 (mesmo texto em todos os links) | CTA dos planos no estilo padrão (primário) e "Falar com a equipe" em `outline`. Não inventar "mais popular": o catálogo não tem esse campo | Sim: hierarquia em 1440 px |
| W20 | `pricing/page.tsx:49-51` | copywriting, seo-audit | 🟢 | O `h1` reaproveita o rótulo do menu ("Preços") e o `<title>` vira "Preços \| Marca": curto e igual em toda landing feita a partir do boilerplate | Decisão de copy do fork. O `h1` pode continuar "Preços"; o `<title>` ganharia a frase da `description`. Sem copy nova aqui | Não |
| W21 | `pricing/components/plan-card.tsx:50` | contrato seção 2 | 🟢 | O preço usa `tabular-nums` na Geist Sans. O contrato pede Geist Mono com `tabular-nums` para número que se compara, incluindo preço | `font-mono` no preço, ou registrar a exceção no `docs/DESIGN.md` se o preço grande em mono não agradar | Sim: comparar os cartões lado a lado |
| W22 | `translations/components/header/index.ts:11-12, 29-30, 47-48`; `translations/apps/web/pages/signIn/index.ts:8, 32, 56` e `signUp` | frontend-design (escrita), copywriting | 🟢 | A mesma ação tem três nomes: "Cadastrar" no cabeçalho, "Criar conta" no hero e no botão do cadastro. Em inglês o cabeçalho usa "Sign In"/"Sign Up" em caixa de título, e o resto da interface usa caixa de frase. O rótulo do campo é "Email" nos três idiomas, inclusive em pt-br (o resto do texto usa "e-mail") e em es | Cabeçalho: pt-br "Criar conta" · en "Create account" · es "Crear cuenta"; en "Sign in" no lugar de "Sign In". Rótulo do campo: pt-br "E-mail" · en "Email" · es "Correo electrónico" | Não |
| W23 | `hero.tsx:40, 50`, `cta.tsx:34, 44` + `translations/apps/web/pages/cta/index.ts` | leitura | 🟢 | As chaves estão invertidas: `primaryCta` ("Falar com a equipe") vai no botão fantasma e `secondaryCta` ("Criar conta") no botão primário. Quem faz o fork troca o texto errado | Renomear para `signUpCta` e `contactCta` nos 3 idiomas e nos dois usos | Não |
| W24 | `sign-in/components/sign-in-form-client.tsx:172-185` | ui-ux-pro-max (Forms), emil-design-eng | 🟢 | "Esqueci minha senha" fica no rodapé do cartão, depois do botão do Google, longe do campo de senha onde a pessoa percebe que esqueceu | Link logo abaixo do campo de senha, alinhado à direita | Sim: ordem do Tab |
| W25 | `sign-up/components/sign-up-form-client.tsx:150-161` | ui-ux-pro-max (`input-helper-text`), break-ui | 🟢 | O mínimo de 8 caracteres (`signUp.validation.passwordMin`) só aparece depois do erro | Texto de apoio fixo sob a senha. Copy: pt-br "Use pelo menos 8 caracteres." · en "Use at least 8 characters." · es "Usa al menos 8 caracteres." | Não |
| W26 | `sign-up/components/sign-up-form-client.tsx:176-186` | copywriting | 🟢 | O cadastro não menciona Termos de uso nem Política de privacidade perto do botão, e as duas páginas existem (`legal/terms`, `legal/privacy`) | Decisão de produto (ver "Perguntas"). Copy proposta: pt-br "Ao criar a conta, você concorda com os Termos de uso e a Política de privacidade." · en "By creating an account, you agree to the Terms of use and the Privacy policy." · es "Al crear la cuenta, aceptas los Términos de uso y la Política de privacidad." Os nomes dos links devem bater com `legal.*.meta.title` | Não |
| W27 | `apps/web/app/sitemap.ts:26-33` | seo-audit | 🟢 | O `<head>` declara `x-default` (`seo.ts:83`), o sitemap não. Os dois conjuntos de `hreflang` discordam | `"x-default": ${baseUrl}/${getDefaultLocale()}${route.path}` nas `alternates` do sitemap | Não |
| W28 | `legal/components/legal-document.tsx:28-35`; `pricing/page.tsx` | ai-seo, seo-audit | 🟢 | Páginas legais sem data de atualização (prática comum e sinal de recência para quem cita). Preços sem dados estruturados de oferta; sem `llms.txt` | Campo `updatedAt` por documento no dicionário, exibido com `Intl.DateTimeFormat`. Schema de oferta e `llms.txt` ficam no backlog como opcionais, porque o conteúdo é de cada fork | Não |
| W29 | `legal/components/legal-document.tsx:45, 55` | impeccable audit (tema), contrato seção 3 | 🟢 | Corpo do texto legal em `text-foreground/80`, cor derivada por opacidade fora dos tokens. O teste de contraste do design system não cobre esse par | `text-foreground` ou `text-muted-foreground` | Sim: contraste no escuro |
| W30 | `apps/web/app/global-error.tsx:32` | impeccable audit (tema) | 🟢 | Cartão do erro global com `shadow-sm` e `border-border/80`, fora das três elevações do contrato (`--shadow-card`) | Usar o `Card` sem sobrescrever sombra e borda | Não |
| W31 | `apps/web/app/[locale]/components/header/index.tsx:135` | animation-performance | 🟢 | `backdrop-blur-md` (12 px) num cabeçalho `sticky` refaz o desfoque a cada quadro de rolagem. Está abaixo do teto de 20 px; o efeito visual já foi dispensado (hallmark 29, seção 3.3 do plano), aqui o ponto é só custo em celular fraco | Medir antes. Se cair quadro, trocar por fundo sólido `bg-background` | Sim: gravação de rolagem em celular intermediário (não em emulação) |
| W32 | `apps/web/package.json:15, 28`; `apps/web/app/[locale]/styles.css:3-38` | pick-ui-library (não invocada; só evidência) | 🟢 | `@radix-ui/react-icons` declarado e sem uso na `apps/web`; `react-icons` usado só pelo `FcGoogle` nos dois formulários, ao lado do `lucide-react` que o contrato fixa; CSS `.shiki` sem nenhum uso de shiki na `apps/web` | Remover a dependência sem uso e o CSS morto; o "G" do Google pode virar SVG inline com `aria-hidden` (fecha também o M21). Peso de bundle é da frente de performance | Não |
| W33 | `apps/web/app/[locale]/(home)/components/hero.tsx:53-59` | hallmark (pisos 12 e 13) | 🟢 | O hero tem um terceiro bloco de texto (o fato de rodar offline). O piso da `hallmark` quer título, uma frase e as ações, e tudo visível em 1280 × 800 | Manter o fato (é prova verificável, não enfeite) se o `/test` confirmar título, frase e CTAs acima da dobra em 1280 × 800; caso contrário, mover o fato para baixo dos botões em texto menor | Sim: 1280 × 800 nos 3 idiomas |

## Falsos positivos e dispensados

| Achado | Onde | Motivo |
|---|---|---|
| Entrada do hero com 560 ms + 120 ms de atraso | `apps/web/app/[locale]/styles.css:57-65` | Passa do teto de 500 ms da seção 3, mas a seção 2 autoriza "uma entrada única do hero" na landing e o `emil-design-eng` aceita duração maior em marketing. Só `transform` e `opacity`, com variante de movimento reduzido (`styles.css:67-71`) e o truque do `0.01` para não atrasar o LCP |
| Painel mobile entra com `slide-in-from-top-1` e sai sem animação | `header/index.tsx:285-287` | Saída instantânea é mais rápida que a entrada, como o `emil-design-eng` pede. Abrir pelo teclado também anima, mas é um menu de navegação aberto poucas vezes, não um atalho repetido |
| "Entidade 1" a "Entidade 4" na figura do hero | `translations/apps/web/pages/home/home.ts` (preview) | A legenda diz "dados ilustrativos" e os nomes não fingem ser clientes reais. Pergunta 4 do gate: limpo |
| Seta colada ao texto do CTA (hallmark 63) | `hero.tsx:41`, `cta.tsx:35`, `plan-card.tsx:80`, `contact-plan-card.tsx:49`, `contact-form-client.tsx:142` | O ícone é `lucide` com `aria-hidden`, dentro de um botão; o contrato não proíbe e a spec deixa redesenho fora do corte |
| Selo "Último usado" dentro do botão | `sign-in/components/LastUsedBadge.tsx:10` | Entra no nome acessível do botão ("Entrar Último usado"), o que é informação útil, não ruído |
| "Title Case" nos títulos (web-design-guidelines) | todos | Regra do estilo Chicago em inglês. O repositório usa caixa de frase nos três idiomas; só o W22 trata do inglês que fugiu disso |
| Contato some quando a API não está configurada | `contact/page.tsx:20-23` | Estado "indisponível" com título e explicação; é o vazio honesto, não um erro |
| Preços mostra "Planos em breve" quando o catálogo falha | `shared/lib/planCatalog.ts:33-55` | Escolha deliberada e comentada: nunca exibir preço que a Stripe não confirmou. O `logEvent` registra a falha |

## Leitura por página (impeccable audit + gate da seção 5)

Nota de 0 a 4, lida do código; a que vale é a medida pelo `/test`. A linha "Landing" do plano (17/20) continua de
pé; aqui ela se abre por página.

| Página | A11y | Perf | Tema | Responsivo | Integridade | Peso |
|---|---|---|---|---|---|---|
| Home | 3 | 3 | 4 | 3 | 3 | FAQ (G8), CTA com destino trocado (W02), figura montada à mão (W09) |
| Cabeçalho e rodapé | 3 | 3 | 4 | 3 | 3 | botões que aparecem depois (W01), sem página atual (W05), menu sem rolagem (W14) |
| Preços | 3 | 3 | 4 | 3 | 3 | nenhum CTA vence (W19), links iguais (M19) |
| Contato | 3 | 4 | 4 | 4 | 4 | sucesso sem anúncio (W06), erro só em toast (W07) |
| Entrada e cadastro | 2 | 3 | 4 | 3 | 3 | `autocomplete` (G16, G17), erro só em toast (W07) |
| Legais | 4 | 4 | 3 | 4 | 3 | cor por opacidade (W29), sem data (W28) |
| 404 | 4 | 4 | 4 | 4 | 4 | nada |
| Erro global | 3 | 4 | 3 | 4 | 2 | sem instrução nem saída (W08) |

Gate da seção 5, uma linha por pergunta:

| Pergunta | Home | Preços | Contato | Entrada/cadastro | Legais, 404, erro |
|---|---|---|---|---|---|
| 1. Específico | Sim: o h1, o fato offline e os gates do CI são deste boilerplate | Genérico; os planos vêm da Stripe do fork | Genérico de propósito | Genérico de propósito | Genérico de propósito |
| 2. Evidência | Pulado (sem chave) | Pulado | Pulado | Pulado | Pulado |
| 3. Estados | Sem dado remoto | Vazio e falha cobertos (mesmo estado, de propósito) | Indisponível, enviando, sucesso e erro cobertos; erro só em toast (W07) | Indisponível e carregando cobertos; erro só em toast (W07) | Erro global sem saída (W08) |
| 4. Conteúdo | Limpo; dados da figura rotulados como ilustrativos | Limpo; nenhum "mais popular" inventado | Limpo | "Email" em pt-br e es (W22) | Limpo |
| 5. Hierarquia | O h1 vence; o CTA primário é o "Criar conta" | Nada vence (W19) | O h1 vence; o cartão do formulário segura a ação | O cartão vence | O h1 vence |
| 6. Limites | Nada renderizado; dobra de 1280 × 800, CLS e 390 px vão para o `/test` | Idem | Idem | Idem | Idem |

## Por skill

- **anti-ui-slop** (`reference/audit.md`): hierarquia e estados por página, ordenados por impacto. Saíram W01, W02,
  W06, W07, W08 e W19.
- **frontend-design**: direção fixada pelo contrato (cobalto, Geist, cartão com sombra fina). Não propõe troca de
  marca, que está fora do corte. Achou o nome da mesma ação mudando no caminho (W22) e o erro global sem direção (W08).
- **ui-ux-pro-max**: checklist de prioridades 1 a 9. Saíram W01 (`content-jumping`), W05 (`nav-state-active`),
  W07 (`error-placement`), W24 e W25 (formulários).
- **design-taste-frontend-v1**: não rodou (só por invocação do usuário). Os mostradores da seção 2 do contrato
  serviram de régua: a home respeita a densidade 3 (uma ideia por bloco) e o movimento 4 (uma entrada no hero,
  nada no scroll).
- **thinkui-anti-slop**: gate de 6 perguntas por página, na tabela acima. Pergunta 2 pulada (sem chave). Pergunta 5
  reprovou só em Preços (W19).
- **web-design-guidelines** (`references/command.md` fixado): W03, W04, W05, W06, W17, W18. O resto da lista
  (rótulos, `alt`, `outline-none`, `transition-all`, `user-scalable`, `color-scheme`, `theme-color` por esquema em
  `packages/design-system/lib/themeColor.ts`, `touch-action` e `tap-highlight` no `globals.css:218, 251`) passou.
- **hallmark** (audit, escopo page, `docs/DESIGN.md` travado, sem sorteio e sem scaffold): `sloplint` sem achado
  novo. Pisos lidos à mão: W09 (janela desenhada, piso 11) e W33 (pisos 12 e 13). Os pisos 1 (cor por token),
  2 (`transition-all`) e 7 (movimento reduzido) passaram na `apps/web`, fora o G8 já registrado.
- **impeccable** (`audit` e `critique`, só leitura, sem lançador): notas por página acima; W29 e W30 no tema,
  W09 na integridade.
- **copywriting**: hero específico e sem número inventado; problemas no destino do CTA (W02), na falta de vencedor
  em Preços (W19), no `<title>` de Preços (W20), nas chaves trocadas (W23) e no aviso de termos (W26). Nenhuma copy
  nova traz número, depoimento ou logo.
- **seo-audit**: `hreflang` com autorreferência e `x-default` no `<head>`, canonical por idioma, entrada e cadastro
  com `noindex, follow` (correto: rastreáveis, fora do índice), `robots.txt` com sitemap, 404 com status certo.
  Problemas: W10, W11, W27, W20.
- **ai-seo**: o primeiro parágrafo da home define o produto, o FAQ tem respostas curtas e `FAQPage`. Problemas: W12
  (robôs de IA bloqueados com Arcjet) e W28 (recência e oferta estruturada).
- **emil-design-eng**: press nos botões vem do primitivo (`pressable`); os links de texto não precisam. W03 é o
  único movimento sem dono. Hero e menu mobile estão dispensados (tabela de falsos positivos).
- **find-animation-opportunities**: uma oportunidade sobreviveu ao filtro, a entrada do bloco de sucesso do contato
  (W06: raro, evita troca brusca, 200 ms, `var(--ease-out)`, só opacidade no movimento reduzido). Rejeitados: botões
  de sessão aparecendo (a correção é reservar espaço, não animar), saída do menu mobile (já é instantânea e deve
  continuar), troca de idioma (é navegação), hover dos cartões de preço (conteúdo de leitura).
- **review-animations**: não rodou (só por invocação do usuário).
- **animation-performance**: hero e menu animam só `transform` e `opacity`, compostos pela GPU. Único ponto é o
  desfoque do cabeçalho em rolagem (W31), que precisa de gravação em aparelho real.
- **animation-vocabulary**: hero = *slide in* + *fade in* com *delay* de 120 ms na figura (*orchestration* de dois
  elementos, *fill mode* `both`); menu mobile = *slide in* + *fade in*, sem *exit*; FAQ = *accordion/collapse*
  (G8); troca de rota = *page transition* involuntária por rolagem suave (W03).
- **break-ui** (raciocínio, sem render): nome de marca longo (W13), banner de cookies alto em es (W16), viúva em
  título (W17). Aguentaram: `code` dos passos (`NEXT_PUBLIC_APP_NAME` cabe a 390 px), `pre` do CI com
  `break-words`, colunas da figura com `truncate` e `minmax(0, …)`, nomes de plano e itens de recurso (quebram por
  palavra), preço longo em reais (quebra no espaço).
- **mobile-native** (390 px, sem aparelho): W14, W15, W16. Campos a 16 px no celular (`input.tsx:23`,
  `text-base md:text-sm`), `touch-action: manipulation` e `tap-highlight` transparente já no `globals.css`,
  `theme-color` por esquema. Os links do rodapé têm cerca de 20 px de altura com 10 px de espaço: passam no 2.5.8
  pela exceção de espaçamento, mas ficam abaixo dos 44 px que a skill recomenda; medir no `/test` antes de mexer.
- **ask-sonner**: um `Toaster` só, via `DesignSystemProvider`. O problema é o uso: erro de formulário só em toast
  (W07).
- **pick-ui-library**: não rodou (só por invocação do usuário). A redundância que motivaria a skill está no W32,
  registrada como evidência.

## Perguntas para o orquestrador

1. **Robôs de IA (W12).** Com Arcjet ligado, liberar a categoria de IA para a landing poder ser citada?
   Recomendação: liberar na landing e documentar no `docs/SETUP.md`, deixando o bloqueio como escolha do fork.
2. **Destino único do "Criar conta" (W02).** Cadastro do painel (`${appUrl}/${locale}/sign-up`) ou o da landing?
   Recomendação: o do painel quando `NEXT_PUBLIC_APP_URL` existir, igual ao `resolvePlanCtaHref`, para o cadastro
   cair direto no app.
3. **Aviso de termos no cadastro (W26).** Entra no core? Recomendação: sim, só o texto com os dois links, sem
   checkbox (o aceite por checkbox é decisão jurídica de cada fork).
4. **Corte.** Recomendação: W01, W02, W03 e W08 no lote 5 (arquivos já tocados ou correção de uma linha); W04 a
   W07, W10, W11 e W19 como tarefas diretas de esforço P; os 🟢 no backlog, com W13, W14, W16 e W33 só depois da
   medição do `/test`.

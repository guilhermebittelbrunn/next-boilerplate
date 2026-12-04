# Pente fino do design system (`packages/design-system`)

Frente 1 de 4 da ampliação de escopo da spec `ui-ux-design-review` (2026-12-02). As outras três cobrem o painel,
a landing e a performance. Este arquivo complementa o `plan.md`: achado que já está nas seções 3.1, 3.2 e 3.3 do
plano aparece aqui só pelo ID dele (G#, M#), sem ser repetido.

## Método

Tudo por leitura de código e ferramenta estática. Nenhum app subiu, nenhum browser abriu, nenhuma captura foi feita.
O que depende de tela renderizada está marcado "medir no /test".

| Instrumento | Como rodou | Saída |
|---|---|---|
| Leitura | `styles/globals.css`, `index.tsx`, `providers/theme.tsx`, `hooks/useAlert.ts`, os nove `HookForm*`, `table.tsx`, `button.tsx`, `input.tsx`, `textarea*.tsx`, `label.tsx`, `form.tsx`, `select/**`, `switch`, `checkbox`, `radio-group*`, `date-input`, `tooltip`, `popover`, `dialog`, `sheet`, `dropdown-menu`, `sonner`, `spinner`, `skeleton`, `badge`, `empty`, `mode-toggle`, `action-menu`, `card`, `alert`, `cookie-consent`, `package.json` | Achados D01 a D25 |
| Contraste | Script Node no scratchpad da sessão, com a mesma conversão OKLCH → sRGB linear do `__tests__/themeContrast.test.ts` e mistura de alfa em sRGB codificado, como o browser faz | Tabela "Contraste dos tokens" |
| `hallmark` sloplint | `node .claude/skills/hallmark/scripts/sloplint.mjs packages/design-system --scope component`, da raiz, estático, sem `--render` e sem `--url`. Nenhum arquivo gravado na raiz | 53 FAIL, 4 REFLEX, 5 WARN em 94 arquivos. Classificação em "Falsos positivos" |
| `impeccable` | `scripts/impeccable context --target packages/design-system` e `detect packages/design-system/components packages/design-system/styles --json` | Contexto carregado com `docs/DESIGN.md` como contrato; sem `PRODUCT.md`. Detector: `[]`, zero achados. Sem página renderizada as regras de contraste e texto pequeno do detector não rodam |
| Uso dos primitivos | `grep` dos imports em `apps/` e `packages/`, fora do playground e dos testes | Peso de cada achado (primitivo sem consumidor cai de severidade) |

Três skills pedidas não carregam pela Skill tool, porque são marcadas só para invocação pelo usuário:
`design-taste-frontend-v1`, `review-animations` e `pick-ui-library`. Não reproduzi o roteiro delas por outro
caminho. O que cada uma cobriria ficou registrado na seção "Por skill", e quem quiser rodar chama pelo nome.

## Achados

Severidade: 🔴 grave, 🟡 médio, 🟢 baixo. "Onde corrigir" usa as três saídas da seção 4 do plano:
`globals.css` (sobrevive ao `bump-ui`), uso (no consumidor, sobrevive), arquivo próprio (fora do registro do
shadcn, o `bump-ui` não toca) e primitivo + divergência (arquivo do registro: corrigir exige entrar no
`shadcnDivergences.test.ts` e na tabela de `packages/CLAUDE.md`).

| ID | Arquivo:linha | Skill | Sev. | Problema | Correção sugerida | Onde corrigir |
|---|---|---|---|---|---|---|
| D01 | `button.tsx:8`, `action-menu.tsx:173`, `dialog.tsx:73`, `hookformInputPassword.tsx:99`, e os primitivos de M11 | web-design-guidelines, ui-ux-pro-max (`focus-states`), contraste | 🔴 | O anel de foco do contrato, `ring-ring/40`, fica em 1,90:1 contra `--card` no claro e 2,20:1 no escuro. O WCAG 1.4.11 pede 3:1 para o indicador de foco. Os campos passam porque também trocam a borda para `--ring` sólido (6,46:1); botão, gatilho de menu, fechar do diálogo e o olho da senha só têm o anel. A M11 do plano padroniza tudo em `/40`, o que fixaria a falha nos primitivos que hoje estão em `/50` (2,29:1, também abaixo) | O alfa mínimo para 3:1 é 0,65 no claro e 0,55 no escuro. Duas saídas: trocar o contrato para `ring-ring/70` (ou `ring-2 ring-ring` com `ring-offset-2 ring-offset-background`) e rever a M11 antes de executá-la; ou, sem tocar os primitivos, uma regra em `globals.css` que force `--tw-ring-color: var(--ring)` em `:focus-visible`. Decisão de contrato: ver "Perguntas" no retorno | `docs/DESIGN.md` §4 + `globals.css` (opção que sobrevive) ou primitivo + divergência; medir no /test |
| D02 | `styles/globals.css:205` | web-design-guidelines | 🟡 | `* { @apply outline-ring/50 }` define o contorno padrão a 50 %: 2,29:1 no claro, 2,74:1 no escuro. Vale para todo elemento que cai no foco nativo do browser (links, `<summary>`, o `<button>` do `CookiePreferencesButton`, M13) | `outline-ring` sólido no `@layer base` | `globals.css` |
| D03 | `styles/globals.css:34, 90` | ui-ux-pro-max (`color-accessible-pairs`), mobile-native | 🟡 | `--input` contra `--card`: 1,44:1 no claro, 1,43:1 no escuro. É a borda do campo, a borda do `Checkbox` e o trilho do `Switch` desligado (no claro o polegar é `--background`, quase branco, sobre cartão branco). O controle desligado mal aparece; o WCAG 1.4.11 pede 3:1 para o limite do componente quando ele é o que o identifica | Escurecer `--input` resolve os três de uma vez. 3:1 pede L ≈ 0,66 no claro e 0,50 no escuro, o que muda o peso visual dos campos. Alternativa menor: só o trilho do switch com `data-[state=unchecked]:bg-muted-foreground/40` | `globals.css` (sobrevive); medir no /test |
| D04 | `components/ui/label.tsx:22` | hallmark (piso 1, regra 48), DESIGN.md §3 | 🟡 | `text-gray-700 dark:text-gray-400`: cor da paleta crua do Tailwind, fora dos tokens. O contraste passa (10,3:1 e 6,96:1), mas um fork que troca a marca não mexe nesse cinza. O sloplint não pega classe de cor, só literal | `text-foreground` (ou `text-muted-foreground`, se a intenção é rótulo recuado) | primitivo + divergência (`label` está no registro do shadcn) |
| D05 | `components/ui/label.tsx:27` | web-design-guidelines, break-ui | 🟡 | O asterisco de obrigatório usa `text-error-500`, classe que não existe neste tema, então sai na cor do texto. Também não tem `aria-hidden`, e o leitor de tela lê "asterisco". `TextareaInput`, `DateInput`, `RadioGroupInput` e `ImageUploadInput` passam por aqui; `HookFormInput`, `HookFormInputPassword` e `HookFormSelect` desenham o próprio `<span aria-hidden className="text-destructive"> *</span>`. Resultado: dois asteriscos diferentes no mesmo formulário | `<span aria-hidden="true" className="text-destructive">*</span>`, igual ao dos `HookForm*` | primitivo + divergência |
| D06 | `components/ui/label.tsx` (arquivo inteiro) | pick-ui-library (raciocínio), plano §4 | 🟡 | `label` tem nome do registro. Um `bump-ui` troca o arquivo pelo `Label` do Radix, que não aceita `invalid` nem `required`: `input.tsx`, `form.tsx`, `switch.tsx`, `date-input.tsx`, `textarea-input.tsx`, `radio-group-input.tsx` e `select/index.tsx` deixam de compilar. O plano registrou o mesmo risco só para `table.tsx` | Entrar na tabela "Divergências do shadcn" e no teste de guarda (`label.tsx` mantém `invalid` e `required` na assinatura) | tabela + `shadcnDivergences.test.ts` |
| D07 | `form/hookform/hookformInputPassword.tsx:77-107` | break-ui, mobile-native | 🟡 | O `Input` da senha não reserva espaço à direita para o botão de mostrar (`size-7` em `right-1.5`). Senha longa, ou a senha visível depois de clicar no olho, corre por baixo do ícone. O alvo do botão tem 28 px: passa no mínimo de 24 px do WCAG 2.5.8, abaixo dos 44 px da `mobile-native` | `pr-10` no `Input` desse componente; alvo de toque ampliado com pseudo-elemento sob `@media (pointer: coarse)` | arquivo próprio |
| D08 | `components/ui/table.tsx:314` | mobile-native (§4) | 🟡 | A busca da tabela usa `text-sm` fixo (14 px). No iOS o Safari dá zoom ao focar campo com menos de 16 px e não volta. O `Input` do pacote já faz `text-base md:text-sm`; a busca da tabela é um `<input>` próprio e ficou de fora | `text-base md:text-sm` | arquivo próprio no nome do registro (risco já anotado no plano §4); medir no /test a 390 px |
| D09 | `components/ui/select/index.tsx:304` | web-design-guidelines | 🟡 | O campo de busca do `Select` com `searchable` só tem `placeholder`, sem `aria-label` nem `<label>` (WCAG 3.3.2, 4.1.2). Consumidor real: `AuditFilters.tsx:100` | `aria-label={resolvedSearchPlaceholder}` ou rótulo do dicionário | arquivo próprio |
| D10 | `components/ui/mode-toggle.tsx:41-47` | web-design-guidelines | 🟡 | O menu de tema lista Claro, Escuro e Sistema sem marcar qual está ativo: nem visto, nem `aria-checked`. Quem abre não sabe se está em "Sistema" ou em "Escuro" | `DropdownMenuRadioGroup` com `value={theme}` e `DropdownMenuRadioItem` | arquivo próprio |
| D11 | `switch.tsx:28`, `checkbox.tsx:14`, `radio-group.tsx:28`, `button.tsx:26, 30-32`, `table.tsx:329` | mobile-native, ui-ux-pro-max (`touch-target-size`), hallmark (app screens: alvo de 44 px) | 🟡 | Alvos abaixo de 24 px: `Switch` padrão com 18 px de altura (`h-[1.15rem]`) e `sm` com 14 px; `Checkbox` e `RadioGroupItem` com 16 px; `Button` `xs` e `icon-xs` com 24 px (o limpar da busca). Dependem da exceção de espaçamento do WCAG 2.5.8. No `RadioGroupInput` o `<label>` envolve o item e o alvo cresce; no `Checkbox` solto, não | Utilitário `hit-area` em `globals.css` (pseudo-elemento `::after` com `inset` negativo sob `@media (pointer: coarse)`) aplicado nos arquivos próprios; nos do registro, só por divergência | `globals.css` + uso; medir no /test a 390 px |
| D12 | `components/ui/sidebar.tsx:155` | emil-design-eng (tempo de tooltip) | 🟢 | `TooltipProvider delayDuration={0}` dentro da sidebar sobrescreve o `delayDuration={400} skipDelayDuration={300}` do provedor raiz (`index.tsx:57`). Com a sidebar recolhida, passar o mouse pelo trilho de ícones abre um tooltip atrás do outro. O padrão certo é atraso no primeiro e instantâneo nos seguintes, que o provedor raiz já dá | Tirar o `delayDuration={0}` | primitivo + divergência; entra junto do lote 3, que já mexe no arquivo |
| D13 | `hooks/useAlert.ts:16-31` | ask-sonner | 🟢 | Nenhum toast leva `id`, então a mesma falha repetida empilha cópias (o `onError` do `AuthProvider` em `index.tsx:34` é um caso). Erro sem ação some em 4 s, o padrão do Sonner, mesmo com mensagem longa. O hook não expõe `loading` nem `promise`, então o ícone de carregamento do Toaster (G5) só aparece para quem importa `toast` direto | `id` opcional em `AlertOptions` e repasse ao `toast`; duração maior para `error`; `promiseAlert` se algum fluxo precisar | arquivo próprio |
| D14 | `components/ui/button.tsx:76-88` | web-design-guidelines | 🟢 | `<div>` dentro de `<button>`. O conteúdo permitido do botão é só de fraseado; o browser tolera, o validador reprova | `<span>` com as mesmas classes | primitivo + divergência (o `button.tsx` já diverge) |
| D15 | `package.json` (deps), `mode-toggle.tsx:3`, `hookformInputPassword.tsx:1` | pick-ui-library (raciocínio, skill não carregou) | 🟢 | `react-moveable` está nas dependências e não tem nenhum import no monorepo. `@radix-ui/react-icons` serve só ao sol e à lua do `mode-toggle`, quando o contrato fixa `lucide-react` (§4, Bibliotecas). `@base-ui/react` entra só pelo `combobox.tsx`, sem consumidor, e pelo botão do olho da senha, que é um `<button type="button">` sem estilo próprio | Tirar `react-moveable`; trocar `SunIcon`/`MoonIcon` pelos do lucide e tirar `@radix-ui/react-icons`; o `@base-ui/react` fica enquanto o `combobox` existir | `package.json` + arquivos próprios |
| D16 | `textarea.tsx:11`, `select/components/select.tsx:39`, `checkbox.tsx:14`, `radio-group.tsx:28`, `switch.tsx:28` | hallmark (oito estados), web-design-guidelines | 🟢 | Hover diferente em cada campo da mesma família: `Input` escurece a borda (`hover:border-foreground/20`), `Textarea` não tem hover, o gatilho do `Select` só tem hover no escuro (`dark:hover:bg-input/50`), o `DateInput` herda o `hover:bg-accent` do botão. `Checkbox`, `Radio` e `Switch` não têm hover | Mesmo `hover:border-foreground/20` no `Textarea` e no `SelectTrigger`; hover de borda nos três controles | `select/components/select.tsx` é arquivo próprio; os demais, primitivo + divergência ou aceitar |
| D17 | `form/hookform/*.tsx` | hallmark (estados), ui-ux-pro-max (`read-only-distinction`) | 🟢 | Durante o envio, `HookFormInput`, `HookFormInputPassword` e `HookFormInputOTP` ficam `readOnly`; `HookFormDateInput`, `HookFormImageUpload`, `HookFormRadioGroup`, `HookFormSelect`, `HookFormSwitch` e `HookFormTextarea` ficam `disabled`. No mesmo formulário, uns campos desbotam a 50 % e perdem o foco, outros ficam iguais. O teste `hookformSubmitReadOnly.test.tsx` cobre só os dois primeiros | Escolher um comportamento. `readOnly` preserva o foco (motivo do teste existente); os compostos que não têm `readOnly` nativo podem receber `aria-disabled` sem desbotar | arquivos próprios |
| D18 | `components/ui/select/index.tsx:391-399` | web-design-guidelines | 🟢 | Com `orientation="horizontal"`, o rótulo é um `<span>` sem ligação com o gatilho e o `aria-label` do gatilho fica `undefined` porque `label` existe. O combobox fica sem nome acessível. Sem consumidor fora do playground | `id` no `<span>` e `aria-labelledby` no `SelectTrigger` | arquivo próprio |
| D19 | `components/ui/label.tsx:19`, `form.tsx:79`, `select/index.tsx:388` | frontend-design (ritmo), ui-ux-pro-max (`spacing-scale`) | 🟢 | O `Label` traz `mb-1.5` e o `FormItem` já tem `gap-2`: 14 px entre rótulo e campo. No `Select` vertical o contêiner usa `gap-1.5`, dá 12 px; o `HookFormSwitch` passa `mb-0`. Três distâncias para o mesmo par rótulo-campo | Tirar o `mb-1.5` do `Label` e deixar o espaçamento com o contêiner | primitivo + divergência (junto de D04 e D05) |
| D20 | `badge.tsx:7`, `alert.tsx:40`, `dialog.tsx:132`, `card.tsx:33` | break-ui | 🟢 | `Badge` com `whitespace-nowrap overflow-hidden` corta o texto sem reticências (status traduzido longo). `AlertTitle` com `line-clamp-1` esconde o resto do título sem caminho para lê-lo. `DialogTitle` e `CardTitle` com `leading-none`: título que quebra em duas linhas a 390 px encosta uma linha na outra | No uso: `leading-tight` nos títulos que podem quebrar; `truncate` + `title` no badge; tirar o clamp do alerta onde o título é a mensagem | uso (sobrevive); medir no /test com copy em es, que é a mais longa |
| D21 | `dialog.tsx:41`, `alert-dialog.tsx:43`, `sheet.tsx:39`, `drawer.tsx:38`, `button.tsx:15`, `slider.tsx:56`, `cookie-consent.tsx:118`, `globals.css:30, 86` | hallmark (48), DESIGN.md §3 | 🟢 | Cor fora dos tokens em classe: o véu `bg-black/40` dos quatro overlays, `text-white` no botão destrutivo, `bg-white` no polegar do `Slider` (sem consumidor), `shadow-lg` no banner de cookies no lugar de `shadow-overlay`. Além disso, `--destructive-foreground` tem o mesmo valor de `--destructive` nos dois temas: é cor de texto sobre fundo neutro, não texto sobre o vermelho. Um fork que use `text-destructive-foreground` num botão vermelho fica com texto invisível | Token `--overlay` para o véu (exige divergência nos quatro); `cookie-consent` com `shadow-overlay` (arquivo próprio); documentar no `globals.css` o que `--destructive-foreground` significa, ou renomear | `globals.css` + arquivo próprio; overlays: aceitar até haver outra razão para mexer |
| D22 | `select/components/select.tsx:46, 64`, `native-select.tsx:28` | frontend-design, contraste | 🟢 | O conteúdo do `Select` usa `rounded-md` e `border` além do `shadow-popover`, que já desenha um anel de 1 px. `Popover` e `DropdownMenu` usam `rounded-lg` e só a sombra. A lista do select fica com borda dupla e raio menor que as outras superfícies flutuantes. O chevron do gatilho com `opacity-50` sobre `--muted-foreground` fica em 2,14:1 (claro) e 2,76:1 (escuro), e é o único sinal visual de que aquilo abre uma lista | `rounded-lg`, tirar `border`; chevron sem `opacity-50` | arquivo próprio (`select/components`); `native-select`: primitivo + divergência |
| D23 | `form/hookform/hookformSwitch.tsx:20-29, 49-80` | leitura | 🟢 | `HookFormSwitch` não aceita nem repassa `controllerProps`, ao contrário dos outros oito. Regra de validação por campo (`rules`) não chega ao `FormField` | Mesmo `controllerProps` dos demais | arquivo próprio |
| D24 | `button.tsx`, `input.tsx` | hallmark (oito estados) | 🟢 | Dos oito estados, o `Button` não tem "sucesso" e o `Input` não tem "carregando" nem "sucesso". O painel confirma sucesso por toast, então a falta é coerente com o produto | Registrar como decisão, sem mudar | nenhum |
| D25 | `button.tsx:75-82` | find-animation-opportunities | 🟢 | Ao entrar em carregamento, o rótulo vai a `opacity-0` e o spinner aparece no mesmo quadro. Frequência ocasional (envio de formulário), propósito "evitar troca brusca" | `transition-opacity` de 150 ms com `--ease-out` no rótulo e no spinner; com movimento reduzido fica só a opacidade, que o contrato mantém | primitivo + divergência; opcional |

Contagem: 🔴 1, 🟡 10, 🟢 14.

## Contraste dos tokens

Pares que o `themeContrast.test.ts` ainda não cobre. Texto pede 4,5:1; anel, borda e indicador de estado pedem
3:1 (WCAG 1.4.11). Alfa misturado em sRGB codificado sobre a superfície indicada.

| Tema | Par | Razão | Mínimo | Situação |
|---|---|---|---|---|
| claro | `--popover-foreground` / `--popover` | 17,72 | 4,5 | passa |
| claro | `--secondary-foreground` / `--secondary` | 14,04 | 4,5 | passa |
| claro | `--accent-foreground` / `--accent` | 15,09 | 4,5 | passa |
| claro | `--muted-foreground` / `--accent` (linha em hover, item focado) | 5,11 | 4,5 | passa |
| claro | `--muted-foreground` / `--popover` | 6,00 | 4,5 | passa |
| claro | `--muted-foreground` / `--sidebar-accent` | 4,88 | 4,5 | passa, com pouca folga |
| claro | `--sidebar-primary-foreground` / `--sidebar-primary` | 6,19 | 4,5 | passa |
| claro | `--background` / `--foreground` (tooltip invertido) | 16,97 | 4,5 | passa |
| claro | `--destructive`, `--success`, `--warning` / `--card` | 6,35 / 6,19 / 6,27 | 4,5 | passa |
| claro | `--muted-foreground` / `--muted` a 60 % sobre `--card` (cabeçalho da tabela) | 5,55 | 4,5 | passa |
| claro | `text-gray-700` do `Label` / `--card` | 10,31 | 4,5 | passa (D04 é de token, não de contraste) |
| claro | branco / `--destructive` (botão destrutivo) | 6,35 | 4,5 | passa |
| escuro | `--popover-foreground` / `--popover` | 15,45 | 4,5 | passa |
| escuro | `--muted-foreground` / `--accent` | 6,07 | 4,5 | passa |
| escuro | `--muted-foreground` / `--input` a 20 % sobre `--card` (placeholder) | 6,89 | 4,5 | passa |
| escuro | `--sidebar-primary-foreground` / `--sidebar-primary` | 7,56 | 4,5 | passa |
| escuro | `text-gray-400` do `Label` / `--card` | 6,96 | 4,5 | passa |
| escuro | `--destructive` / `--destructive` a 15 % sobre `--popover` (botão destrutivo num diálogo) | 4,79 | 4,5 | passa, com pouca folga |
| escuro | `Badge` a 15 %: primary / success / warning / destructive sobre `--card` | 5,68 / 6,35 / 7,12 / 5,11 | 4,5 | passa. O teste cobre só 10 %; o escuro usa 15 % |
| claro | `--ring` a 40 % sobre `--card` (anel de foco do contrato) | 1,90 | 3 | **reprova** (D01) |
| claro | `--ring` a 50 % sobre `--card` | 2,29 | 3 | **reprova** (D01, D02) |
| claro | `--ring` a 25 % / 30 % sobre `--card` (campos, busca da tabela) | 1,47 / 1,60 | 3 | reprova o anel; o campo passa pela borda `--ring` sólida (6,46) |
| escuro | `--ring` a 40 % / 50 % sobre `--card` | 2,20 / 2,74 | 3 | **reprova** (D01, D02) |
| claro | `--ring` sólido / `--card` | 6,46 | 3 | passa |
| claro | `--input` / `--card` (borda do campo, checkbox, trilho do switch) | 1,44 | 3 | **reprova** (D03) |
| escuro | `--input` / `--card` | 1,43 | 3 | **reprova** (D03) |
| escuro | `--input` a 80 % / `--card` (trilho do switch desligado) | 1,31 | 3 | **reprova** (D03) |
| claro / escuro | `--border` / `--card` (divisórias) | 1,29 / 1,24 | não se aplica | divisória decorativa; não identifica controle |
| claro / escuro | chevron `--muted-foreground` a 50 % / `--card` | 2,14 / 2,76 | 3 | **reprova** (D22) |
| claro / escuro | `--destructive` a 20 % (anel de campo inválido) / `--card` | 1,41 / 1,34 | 3 | o campo inválido passa pela borda `--destructive` sólida e pela mensagem |

Mínimo de alfa do `--ring` para 3:1: 0,65 no claro, 0,55 no escuro, sobre `--card` e sobre `--background`.

## Falsos positivos e dispensados

Só o que é novo nesta passada; o resto está na seção 3.3 do plano.

| Achado | Onde | Classificação | Motivo |
|---|---|---|---|
| sloplint 48 (40 FAIL) | `globals.css:71-110` | falso positivo | O lint trata só `:root` e `@theme` como bloco de token. O bloco `.dark` é a definição dos tokens do tema escuro, não uso solto. O piso 1 da `hallmark` aceita "a declared theme block" |
| sloplint REFLEX 7b e 22 | `globals.css:17, 19, 153, 155` | dispensado pelo contrato | `--card` e `--popover` brancos puros no claro são decisão do `docs/DESIGN.md` §2 ("cartão é branco sobre um fundo levemente acinzentado") |
| sloplint 10a no acordeão | `globals.css:171-183` | já registrado | G8 |
| sloplint 10a na sidebar | `sidebar.tsx:251, 262, 511` (o plano cita 254, 265, 512) | dispensado | Decisão 2 do plano. A numeração mudou três linhas desde a primeira passada |
| sloplint 20, 33, 67, 29, 48 do `button.tsx` | vários | já registrados | Plano 3.3, G14, M12 |
| `select.tsx:61` (regra 27) | `select/components/select.tsx` | não apareceu | O sloplint desta rodada não aponta mais; o plano já o tinha como falso positivo |
| Skeleton sem movimento reduzido | `skeleton.tsx:7` | falso positivo | Já tem `motion-reduce:animate-none` |
| `outline-hidden` no item de menu e de select | `dropdown-menu.tsx:79`, `select.tsx:111` | falso positivo | O foco do item é o fundo `focus:bg-accent` (5,11:1 do texto apagado sobre ele); o Radix move o foco por seta, sem anel |
| Toaster sem `theme` | `sonner.tsx:39` | falso positivo | Recebe `resolvedTheme` (ou `forcedTheme`) do `next-themes`, o caminho que a `ask-sonner` recomenda; montado uma vez em `index.tsx:60` |
| Mensagem de erro sem `aria-live` | `form.tsx:145-164` | falso positivo | O campo aponta para a mensagem por `aria-describedby` e o RHF foca o primeiro campo inválido no envio; `hookformAria.test.tsx` cobre os oito |

## Onde corrigir, em resumo

- Sobrevive ao `bump-ui` sem registro: D02, D03, a saída B de D01 e o utilitário de D11, todos no `globals.css`;
  D20 no uso.
- Arquivo próprio: D07, D08, D09, D10, D13, D15, D17, D18, D22 (parte), D23.
- Pede divergência registrada: D04, D05, D06 e D19 no `label.tsx` (que precisa entrar na tabela e no teste de
  guarda de qualquer jeito); D12 no `sidebar.tsx`, junto do lote 3; D14 e D25 no `button.tsx`; a saída A de D01.

## Por skill

| Skill | O que achou |
|---|---|
| `anti-ui-slop` | Roteiro de auditoria aplicado ao pacote: superfície de operação, estados por componente e passada de pior caso. Achados D16, D17, D24. Sem MCP do Uizze: nenhuma referência de tela real consultada |
| `frontend-design` | O sistema é coerente com a direção do contrato (neutro frio, acento único, Geist). Quebras de coerência: raio e borda da lista do select (D22), espaçamento rótulo-campo em três valores (D19), cor crua no `Label` (D04) |
| `ui-ux-pro-max` | Regras de prioridade 1 e 2: anel de foco (D01), contraste não textual (D03), alvo de toque (D11), rótulo de campo (D09), distinção entre somente leitura e desabilitado (D17). Escala tipográfica (12, 14, 16, 18) e escala de raio (8, 10, 12, 16, 20) sem achado |
| `design-taste-frontend-v1` | Não carregou: só por invocação do usuário. Os mostradores do painel já estão no `docs/DESIGN.md` §2 |
| `web-design-guidelines` | D01, D02, D05, D09, D10, D14, D18; a busca da tabela já tem `spellCheck={false}` e `autoComplete="off"`, o `Spinner` tem `role="status"` e rótulo do dicionário |
| `hallmark` (audit, escopo component) | Sloplint: 53 FAIL, 4 REFLEX, 5 WARN; todos já registrados ou falsos positivos (tabela acima). Oito estados: D16 (hover), D17 (envio), D24 (sucesso e carregamento). Piso 1 (tokens): D04, D21 |
| `impeccable` (audit) | Detector estático sem achados. Leitura de código: a nota de acessibilidade do design system cai de 3 para 2 na escala do plano §2, por D01 e D03; as outras dimensões ficam como estão. A nota que vale é a renderizada do /test |
| `emil-design-eng` | Press: `pressable` em `button.tsx`, `action-menu.tsx`, fechar do diálogo e olho da senha; o fechar do sheet sem press é M7. Origem: popover, dropdown, tooltip e select usam `origin-(--radix-…)`; diálogo centrado, como deve. Tooltip: D12. Diálogo entra e sai com a mesma duração (`--duration-base`); a saída poderia ser mais curta, sem severidade |
| `review-animations` | Não carregou: só por invocação do usuário |
| `animation-performance` | Nenhuma causa nova de quadro perdido além de G8 a G12 (altura do acordeão e largura da sidebar, propriedades de layout). Desfoque de 2 px nos overlays é barato. Nenhum `transition-all` no pacote |
| `find-animation-opportunities` | Uma oportunidade: D25. Rejeitados: entrada da mensagem de erro do campo (animar altura é layout e o erro deve aparecer na hora); troca de página da tabela (dado que a pessoa lê); abrir menu e select por teclado (ação de teclado, frequente); entrada das linhas da tabela (contrato proíbe stagger em lista com dados) |
| `animation-vocabulary` | Vocabulário usado nesta tabela: "origin-aware" para popover, "press feedback" para `pressable`, "crossfade" em D25 |
| `improve-animations` | Só relatório, sem plano em `plans/`. Tokens de curva e duração já existem e são usados; os achados de alto impacto do pacote (G8 a G12, G4 a G7) estão nos lotes do plano. O que sobra é D12 e D25, ambos baixos |
| `ask-sonner` | Toaster montado uma vez, tema ligado ao `next-themes`, ícones trocados pelo lucide, botão de ação com anel cheio. Achado: D13 (sem `id`, sem `promise`, erro de 4 s) |
| `pick-ui-library` | Não carregou: só por invocação do usuário. Pelo raciocínio de dependência redundante: D15 |
| `mobile-native` | `globals.css` já tem `-webkit-tap-highlight-color`, `touch-action: manipulation`, `min-h-[100dvh]` e `Input` com 16 px no celular. Achados: D08 (zoom do iOS na busca), D11 (alvos), D07 (alvo do olho). `overscroll-behavior` e `theme-color` são do app, fora deste escopo |
| `break-ui` (raciocínio) | Senha longa sob o ícone (D07); badge e título de alerta cortados, títulos com `leading-none` (D20). Célula de tabela sem quebra: o contêiner tem `overflow-x-auto`, então a tabela rola em vez de vazar, e a opção do `Select` trunca com `title`. Erro longo no `FormMessage` quebra normalmente (`<p>` sem `nowrap`). O que precisa de tela vai para o /test com copy em es |

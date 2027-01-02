# Packages (`packages/*`)

Regras de escopo para os pacotes compartilhados `@repo/*`. O Claude carrega este arquivo automaticamente ao trabalhar em `packages/`. Veja também o [`CLAUDE.md`](../CLAUDE.md) raiz e o [`AGENTS.md`](../AGENTS.md). Princípio mestre: **genérico no pacote, específico no app** — não codifique fluxos/entidades/copy de um único produto aqui, salvo pacotes de integração (`auth`, `email`, `payments`).

## Dependências

- Pacotes **não** devem depender de `apps/*`.
- Evite ciclos: se dois pacotes precisam um do outro, extraia tipos/utilitário mínimo para `@repo/shared` ou inverta a dependência.

## `@repo/sdk`

- Funções por recurso (ex.: `actions/<recurso>/...`) com tipos exportados do mesmo módulo. Registre a action no `Client` (`src/client/index.ts`).
- Sem hooks React com estado pesado aqui, salvo thin wrappers se já for padrão do repo.
- Erros: propagar de forma que o app possa mapear para toast/i18n sem acoplar strings de produto no SDK.

## `@repo/design-system`

- Componentes presentacionais; variantes via props e tokens CSS existentes. **Sem fetch, sem session** — quem compõe dados é o app.
- Visual e movimento seguem [`docs/DESIGN.md`](../docs/DESIGN.md): tokens de `styles/globals.css` (cor, `shadow-card`/`shadow-popover`/`shadow-overlay`, `ease-out`/`ease-drawer`, `--duration-*`), utilitário `pressable` em todo clicável, superfície flutuante com origem no gatilho, nunca `transition-all`. Mexeu em cor, rode o teste de contraste (`pnpm --filter @repo/design-system test`).
- Bibliotecas fixas: toast é Sonner (via `useAlert()`), menus/diálogos são Radix/Base UI, drawer é Vaul, paleta de comandos é cmdk, gráfico é recharts. antd e react-toastify saíram do stack; não volte com eles. Lib nova passa pela skill `pick-ui-library`.

### Divergências do shadcn

`pnpm bump-ui` sobrescreve todo arquivo de `components/ui/` que tem nome de componente do registro do shadcn. As
correções abaixo moram dentro desses arquivos e voltariam ao texto do upstream sem aviso. Por isso cada uma tem uma
guarda em `__tests__/shadcnDivergences.test.ts`, que lê o arquivo e falha nomeando o que restaurar. Depois de um
`bump-ui`, rode `pnpm --filter @repo/design-system test` e reaplique o que a guarda apontar. Correção que cabe no
`globals.css` (movimento reduzido, cor do anel de foco, `hit-area`) vai para lá e não entra nesta lista.

As guardas só cobrem o que está na tabela. Depois do teste, rode `pnpm visual` (Docker ligado) para ver quais seções
do playground mudaram de aparência; o `table.tsx` aparece em `ds-table`. Restaure o que não era para mudar e rode
`pnpm visual:update` para o que for intencional.

| Arquivo | O que diverge | Por quê | Guarda |
|---|---|---|---|
| `sidebar.tsx` | `motion-reduce:transition-none` nas quatro transições do recolher, `ease-(--ease-in-out)` no lugar de `ease-linear`, `motion-reduce:active:scale-100` no botão do menu, `TooltipProvider` com `delayDuration={400} skipDelayDuration={300}` | movimento reduzido (WCAG 2.3.3); o `TooltipProvider` do registro começa em 0 ms e anularia o atraso do provedor raiz | `shadcnDivergences.test.ts` |
| `sidebar.tsx` | sheet mobile sem o `[&>button]:hidden` do registro, com `[&_[data-sidebar=header]]:pr-10` | o fechar do `sheet.tsx` fica visível e alcançável por Tab (WCAG 2.1.1); o recuo impede o cabeçalho de passar por baixo dele | `shadcnDivergences.test.ts` |
| `tabs.tsx` | `TabsContent` com `rounded-md focus-visible:ring-[3px]` | o painel da aba recebe foco por Tab e precisa de indicador (WCAG 2.4.7) | `shadcnDivergences.test.ts` |
| `label.tsx` | `Label` próprio com as props `invalid` e `required`, cor por token e asterisco com `aria-hidden` | sete inputs compostos passam `invalid`/`required`; o leitor de tela não deve ler "asterisco" | `shadcnDivergences.test.ts`, `label.test.tsx` |
| `sheet.tsx` | fechar com `pressable` e `focus-visible:ring-[3px]` | anel e press do contrato (`docs/DESIGN.md` §4) | `shadcnDivergences.test.ts` |
| `switch.tsx` | trilho desligado em `bg-muted-foreground/70` | o `bg-input` do registro ficava a 1,4:1 contra o cartão; 70 % passa 3:1 nos dois temas (WCAG 1.4.11) | `shadcnDivergences.test.ts`, `themeContrast.test.ts` |
| `checkbox.tsx` | borda vazia em `border-muted-foreground/70` | mesmo motivo do switch | `shadcnDivergences.test.ts`, `themeContrast.test.ts` |
| `checkbox.tsx` | `MinusIcon` e fundo `--primary` no estado parcial | o registro desenha o mesmo ícone de marcado no parcial, sem fundo, e a caixa de cabeçalho da tabela precisa distinguir os dois | `shadcnDivergences.test.ts` |
| `select/components/select.tsx`, `native-select.tsx` | hover no escuro em `dark:hover:bg-input/30` no lugar do `/50` do registro | com o `--input` a 3:1, o `/50` deixa o placeholder a 4,22:1 sob o mouse; `/30` mantém 5,41:1 (WCAG 1.4.3) | `shadcnDivergences.test.ts` |
| `button.tsx` | `pressable` e a prop `loading` com `Spinner` | press do contrato e estado de envio | `shadcnDivergences.test.ts` (`pressable` e `data-variant`), `button.test.tsx` (`loading`) |
| `button.tsx`, `badge.tsx` | variante destrutiva com `focus-visible:ring-destructive/70` | a regra global do anel exclui `data-variant="destructive"`; os 20 a 40 % do registro ficam abaixo de 3:1 | `themeContrast.test.ts` |
| `sidebar.tsx`, `dialog.tsx`, `sheet.tsx`, `sonner.tsx`, `spinner.tsx` | textos de UI lidos do dicionário | regra de i18n do repo | `componentCopy.test.tsx` |
| `table.tsx` | o arquivo inteiro é um `DataTable` próprio salvo com o nome `table` do registro | risco conhecido: um `bump-ui` troca o arquivo todo; renomear fica fora desta lista | `tablePagination.test.tsx` (parcial) |

### Inputs compostos (`components/ui/`)

- **Nomes**: `TextareaInput`, `RadioGroupInput`, `DateInput` — **sem** prefixo `Labeled`. `RadioGroupInput` exporta **`RadioOption`** (`value` + `label`) no mesmo módulo.
- **Label**: prop **`label` opcional**; renderizar `Label` só se existir (`htmlFor` + `id` quando aplicável), no mesmo espírito de `input.tsx`.
- **Validação na UI**: prop **`error`** (string), alinhada ao `Input`, **não** `errorMessage`.
- **`DateInput`**: **`Popover`** + **`Calendar`** + trigger (`Button`); valor string **`YYYY-MM-DD`**. Não usar `<input type="date">` nativo como padrão.
- **`Switch`**: prop opcional **`label`** ao lado do toggle (`Label` + `id`/`htmlFor`).

### React Hook Form (`components/form/hookform/`)

- Componentes **`HookForm*`** estendem o UI base com `Omit<…>` sobre props que o controller gere (`value`, `onChange`, `error`, …); repassar **`{...rest}`**.
- Todo **`HookForm*`** usa **`FormField`** (nunca `Controller` direto) e envolve o controle focável em **`FormControl`**; componente composto repassa `aria-describedby` a esse controle. É o que liga o campo à mensagem de erro no leitor de tela.
- **`HookFormSwitch`**: um único **`Switch`** dentro de **`FormControl`**; **`FormLabel`** opcional ao lado; sem aninhar dois `Switch` nem `switchSlot`. **`FormDescription`** / **`FormMessage`** quando necessário.

### Barrel `components/ui/index.ts`

- Qualquer componente ou tipo novo em `components/ui/*.tsx` deve ser **reexportado** em `components/ui/index.ts`.

## `@repo/internationalization`

- Chaves estáveis (`ui.table.empty`); valores em pt-br/en/es como exemplos neutros.
- Exportar apenas o necessário para apps; não importar rotas Next.

## Novos pacotes

- `package.json` com `"private": true` se for interno.
- Estender `@repo/typescript-config` como nos demais pacotes.
- README só se for pacote publicável ou integração complexa; caso contrário, comentários breves no código bastam.

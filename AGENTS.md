# Orientação para agentes (IA e contribuidores)

Este repositório é um **boilerplate full stack** em monorepo (`pnpm` + `turbo`). Forks devem manter o mesmo padrão arquitetural; evite regras de negócio ou domínio único dentro de pacotes compartilhados.

## Onde vive cada coisa

| Área | Caminho | Papel |
|------|---------|--------|
| App Next (UI, rotas, marketing/admin) | `apps/app/` | Consome `@repo/sdk`, `@repo/design-system`, `@repo/internationalization`, `@repo/auth`. |
| API Next (rotas HTTP) | `apps/api/` | Orquestração HTTP, validação na borda, uso de pacotes `@repo/*`. |
| Cliente HTTP e tipos de API | `packages/sdk/` | Única porta de chamada à API a partir do front. |
| UI compartilhada e tema | `packages/design-system/` | Componentes genéricos; sem fluxo de negócio de produto. |
| Traduções | `packages/internationalization/` | Chaves estáveis; textos de exemplo neutros. |
| Auth, e-mail, pagamentos, etc. | `packages/auth`, `packages/email`, `packages/payments`, … | Integrações reutilizáveis; configuráveis por env. |

## Princípios (resumo)

1. **Genérico no pacote, específico no app** — domínio do produto fica em `apps/*` ou em um pacote claramente nomeado ao domínio, não misturado em `@repo/sdk` / design-system.
2. **SDK como fachada** — o front não chama `fetch`/axios direto para a API da aplicação; usa ações/funções do `@repo/sdk`.
3. **i18n em dois lados** — mensagens de API alinhadas a locale quando fizer sentido; UI sempre via pacote de internacionalização.
4. **Responsivo e tema** — layout e componentes base devem funcionar em mobile e desktop; dark mode via design system / tokens existentes.

## Convenções de implementação

- **Locale no app**: para resolver locale atual, prefira `getDictionary()` (client/server) ou `getDictionaryForLocale(...)` quando a rota já fornece `[locale]`. Esses helpers já aplicam fallback/default. O do servidor segue o segmento `[locale]` da URL, que o proxy repassa no header `x-request-locale`, e só cai no cookie `x-locale` quando o header falta; o do client lê o segmento `[locale]` pelo `LocaleProvider` dos root layouts (cookie só sem provider) e, no servidor, só pode ser chamado durante o render. Componente client que fica montado numa troca de idioma (acima do segmento `[locale]`, como o `AuthProvider`) usa `useDictionary()`, que re-renderiza quando o idioma muda.
- **Nomenclatura de arquivos**: componentes React em **TitleCase** (ex.: `PanelNavbarControls.tsx`); hooks em **camelCase** (ex.: `useListUsers.ts`).

## Regras por escopo (`CLAUDE.md` aninhados)

As regras acionáveis por área vivem em `CLAUDE.md` aninhados, **carregados automaticamente** pelo Claude Code ao trabalhar em cada pasta (equivalente nativo às antigas regras por glob do Cursor). A regra núcleo (fork-friendly, anti-padrões) está no [`CLAUDE.md`](CLAUDE.md) raiz, sempre carregado.

- `apps/app` (rotas, UI, hooks, i18n front, nomenclatura, CRUD): [`apps/app/CLAUDE.md`](apps/app/CLAUDE.md).
- `apps/web` (landing, SEO, i18n front): [`apps/web/CLAUDE.md`](apps/web/CLAUDE.md).
- `apps/api` (rotas, guards, repos, `error.code`/i18n): [`apps/api/CLAUDE.md`](apps/api/CLAUDE.md).
- `packages/*` (SDK, design system, i18n): [`packages/CLAUDE.md`](packages/CLAUDE.md).

Para **inputs compostos, `Switch`, `DateInput` e `HookForm*`**, use a secção **Design system — inputs e formulários (RHF)** neste ficheiro e as subsecções de `@repo/design-system` em [`packages/CLAUDE.md`](packages/CLAUDE.md).

## Padrões API e app (CRUD, cache, auth)

- **Recurso novo da organização** começa por `pnpm crud` (perguntas no terminal ou `--args <arquivo.json>`). Feito à mão, ele também precisa entrar em `apps/api/(shared)/lib/organization-records.ts`, senão fica fora da exclusão e da exportação de conta.

### API (`apps/api`)

- **JSON do body**: use `parseRequestJson` em `apps/api/(shared)/lib/parse-request-json.ts` em POST/PUT em vez de repetir `try { await req.json() }`.
- **PATCH parcial**: use `omitUndefined` em `apps/api/(shared)/lib/omit-undefined.ts` para montar o objeto de atualização a partir do body validado (remove chaves com valor `undefined` e preserva campos não enviados pelo front).
- **Mappers Firestore → DTO**: quando não der para evitar normalização (ex.: `Timestamp` → ISO), crie `apps/api/(shared)/mappers/<recurso>.mapper.ts` com uma classe que estende `Mapper<Entity, DTO>` (`MapperInterface` + `Mapper` em `apps/api/(shared)/mappers/`). Não há camada “domain”: `Entity` é o documento persistido com `id`; `DTO` é o tipo do `@repo/sdk`. Implemente `toDTO` e `toPersistence` (parcial com `AllOptional` de `@repo/shared/utils`). Reutilize `stringIfExists` e `normalizeFirestoreInstant` de `@repo/shared/utils` para strings opcionais e datas. Exporte uma instância única (ex.: `entityMapper`).
- **Repositórios com mapper**: estenda `BaseRepository<DTO>` e passe o mapper como 3.º argumento do `super` (`super(db, "entity", entityMapper)`). Repositórios sem mapper (ex.: `OrganizationRepository`) continuam com `super(db, "tabela")` apenas. Com mapper, `create` e `findById` devolvem o DTO já normalizado. `findById` devolve `null` para um id que o Firestore recusaria como caminho (com `/`, reservado como `__x__`, `.`/`..` ou acima de 1 500 bytes UTF-8), então a rota responde o seu 404 em vez de 500.
- **Params `[id]`**: use `resolveIdFromContext` de `apps/api/(shared)/lib/resolve-route-id.ts` e tipagem `RouteIdParamsContext` nos handlers; passe o genérico do guard (`requireAdminApi<RouteIdParamsContext>`, `requireCommonPanelApi<RouteIdParamsContext>`).
- **PUT**: quando o contrato for “fire-and-forget” no servidor, responda só `{ data: { id } }` para o cliente refetch se precisar do registo completo (evita segunda leitura na API).
- **Edição sobre versão antiga**: o `PUT` aceita `expectedUpdatedAt` (o `updatedAt` recebido no `GET`). Se o registro mudou, responde 409 `RECORD_CHANGED` sem gravar; sem o campo, grava por cima. A resposta não devolve o `updatedAt` novo.

### App (`apps/app`)

- **Datas na UI**: `formatDisplayDateTime` em `apps/app/shared/lib/formatDisplayDateTime.ts` — locale vem de `getDictionary()`; o instante continua no fuso do navegador.
- **Hooks de dados**: no mesmo ficheiro, exporte uma função que chama o SDK (ex.: `findEntityById`, `fetchEntitiesList`) com validação de parâmetros (`undefined` quando faltam inputs) e o hook `useQuery` com `enabled` coerente com esses parâmetros.
- **Mutations de toggle de estado**: em CRUDs com coluna `enabled`, exponha `toggleEntityStatusMutation` que faz `PUT` só com `enabled`, **sem** `invalidateQueries`; quando a API devolver só `{ id }`, atualize o cache com `queryClient.setQueryData` (merge de `enabled` na lista e na query por id). No sucesso, `removeQueries({ queryKey: detail(id), type: "inactive" })`: a cópia em cache ainda tem a versão anterior à escrita, e a próxima edição daria conflito falso.
- **Contrato visual**: telas seguem [`docs/DESIGN.md`](docs/DESIGN.md). O `Container` não desenha painel de fundo; quem precisa de superfície usa `Card`, `SettingsSection` ou `bg-card shadow-card rounded-xl`.
- **Listagens com foto**: use `ResponsiveImage` de `@repo/design-system/components/ui/responsive-image` para miniaturas em tabelas.
- **Coluna `enabled` em listas**: renderize um `Switch` controlado que dispara a mutation de toggle (não só texto Sim/Não).
- **Impersonação admin**: ao mudar o utilizador visualizado em `PanelNavbarControls`, após `setImpersonatedUser` faça `window.location.reload()` para garantir que todos os dados e pedidos em curso usam o novo contexto.
- **Pós-login (admin vs comum)**: `AppDesignProvider` passa `resolveDefaultPostLoginPath` ao design system; Google/sign-up usam `resolveAppPostLoginPath` para alinhar com a mesma regra (ex.: admin → `/{locale}/admin` quando não há query `redirect`).
- **Campos de formulário complexos**: ver a secção **Design system — inputs e formulários (RHF)** mais abaixo neste ficheiro.

## Design system — visual e movimento

O contrato visual (tokens, elevação, curvas, regras de componente, estados obrigatórios e o gate antes
de "pronto") está em [`docs/DESIGN.md`](docs/DESIGN.md). O essencial para quem mexe no pacote:

- **Tokens, nunca valor.** Cor, raio, sombra e curva vêm de `styles/globals.css`: `shadow-card`,
  `shadow-popover`, `shadow-overlay`, `ease-out`, `ease-in-out`, `ease-drawer`, `--duration-press`,
  `--duration-fast`, `--duration-base`. O teste `__tests__/themeContrast.test.ts` reprova par de texto
  abaixo de 4,5:1 nos dois temas.
- **`pressable`** é o utilitário de press (escala 0,97 no `:active`, some com reduced motion). Todo
  componente clicável novo usa.
- **Superfície flutuante** (menu, popover, select, tooltip) nasce do gatilho
  (`origin-(--radix-…-transform-origin)`), entra com `ease-out` e usa `shadow-popover`. Diálogo e sheet
  usam `shadow-overlay`. Nada de `transition-all`.
- **Sem antd e sem react-toastify.** `Table` é HTML semântico com busca, atualizar, paginação no
  cliente, esqueleto e estado vazio próprios; `ActionsMenu` é `DropdownMenu` + `AlertDialog` do Radix;
  toast só por `useAlert()`, que chama o Sonner. Lib nova passa antes pela skill `pick-ui-library`.
- **`Badge`** tem variantes tonais `default`, `secondary`, `destructive`, `success`, `warning`,
  `outline`. Status sempre com texto, nunca só cor.

## Design system — inputs e formulários (RHF)

Pacote: `packages/design-system/`. Caminho base: `packages/design-system/components/ui/` (primitivos) e `packages/design-system/components/form/hookform/` (ligações ao React Hook Form).

### Nomes e simplicidade

- **Sem prefixo `Labeled`**: os compostos genéricos chamam-se `TextareaInput`, `RadioGroupInput`, `DateInput`. O texto simples continua no `Input` (`components/ui/input.tsx`).
- **`RadioGroupInput`** exporta o tipo auxiliar **`RadioOption`** (`{ value: string; label: string }`) no mesmo ficheiro (`radio-group-input.tsx`).

### Label e erros (padrão alinhado ao `Input`)

- **`label` opcional** em `TextareaInput`, `RadioGroupInput`, `DateInput`: só renderizar o componente `Label` quando `label` estiver definido, com `htmlFor={id}` quando o controlo expuser `id` (como em `Input`).
- No **`RadioGroupInput`** o grupo é um `div role="radiogroup"`, que `htmlFor` não rotula: o `Label` recebe um `id` e o grupo aponta para ele com `aria-labelledby`. Composto de grupo novo segue o mesmo caminho.
- **Prop de erro**: usar **`error`** (string opcional) nos compostos acima, **não** `errorMessage`, para alinhar com `Input` (`error`).

### Data (`DateInput`)

- **`DateInput`** (`date-input.tsx`): calendário com **`Popover`** (Radix) + **`Calendar`** (react-day-picker) e botão de gatilho; valor controlado em string **`YYYY-MM-DD`**. Evitar `<input type="date">` nativo para manter UX e estilo consistentes com o resto do design system.
- **`HookFormDateInput`** repassa `value` / `onChange` / `onBlur` / `ref` ao `DateInput` (o `onChange` recebe a string da data, não evento de `<input>`).
- Com valor, o calendário abre no mês da data. `captionLayout="dropdown"` liga os seletores de mês e ano (usado na data de nascimento de `entity`); sem `startMonth`/`endMonth` o ano vai de cem anos atrás ao fim do ano corrente, então campo de data futura com seletor precisa passar `endMonth`.

### Switch

- **`Switch`** (`switch.tsx`): prop opcional **`label`** (conteúdo ao lado do toggle), com associação **`htmlFor` / `id`** estável (`useId`).
- **`HookFormSwitch`**: não duplicar `Switch` nem usar `switchSlot` / linhas antigas tipo “row”. Usar **`FormLabel`** (opcional) + **`FormControl`** + um único **`Switch`**, com **`FormDescription`** / **`FormMessage`** quando fizer sentido (ex.: `description` com classe `sr-only` para a11y). O `Slot` do `FormControl` deve continuar a envolver **apenas** o controlo switch (sem wrapper extra que roube o `id` do item do formulário).

### Novos componentes em `components/ui`

- Sempre **reexportar** componentes e tipos novos em **`packages/design-system/components/ui/index.ts`** (os testes do pacote usam o barrel). Nos apps, importe pelo arquivo do componente (`@repo/design-system/components/ui/select`): o `noRestrictedImports` do `biome.jsonc` reprova o barrel em `apps/**`, porque ele leva recharts, cmdk, vaul e react-day-picker para toda rota.

### Variantes `HookForm*`

- Nome **`HookForm` +** nome do controlo (`HookFormTextarea`, `HookFormRadioGroup`, `HookFormDateInput`, `HookFormSwitch`, …).
- **Props**: `Omit<PropsDoComponenteBase, chavesGeridasPeloRHF | "error" | …>` conforme o caso; fundir com `control?`, `name`, `hidden?`, etc.; repassar **`{...rest}`** ao componente base.
- **`hidden`**: quando `true`, o componente pode devolver fragmento vazio (`<></>`) sem registar campo visível (padrão já usado nos hookforms).
- **`FormField`, nunca `Controller` direto**, e o elemento focável dentro de **`FormControl`**. Sem o contexto do `FormField`, o `FormControl` não acha o erro do campo e publica `aria-invalid="false"` com um `aria-describedby` que não aponta para a mensagem. Composto (`DateInput`, `Select`, `ImageUploadInput`) repassa `aria-describedby` (e `aria-invalid`, quando não o calcula sozinho) ao elemento que recebe o foco. Os testes em `packages/design-system/__tests__/hookformAria.test.tsx` cobrem os oito `HookForm*`.

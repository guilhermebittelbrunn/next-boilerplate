# Handoff: dados da empresa nas páginas legais

Rodada sem ninguém no teclado, dentro de um ciclo. Nada foi commitado.

## Blueprint e arquivos

| Item | Arquivos |
|------|----------|
| 1. `next-config` | `packages/next-config/legal-details.ts` (novo), `brand.ts` (exporta `toEmail` e `toHttpsUrl`), `keys.ts` (oito chaves) |
| 2. i18n | `packages/internationalization/translations/apps/web/pages/legal/index.ts` (`updatedAt`, `company.*`, `dpo.*` em pt-br, en e es) |
| 3. `web` | `apps/web/shared/lib/legalFacts.ts` (novo), `app/[locale]/legal/components/legal-document.tsx`, `legal/privacy/page.tsx`, `legal/terms/page.tsx`, `.env.example` |
| 4. docs | `FORKING.md`, `SETUP.md`, `PRE-PRODUCTION.md`, `delivery/05-legal-policies.md`, `INCIDENT-RESPONSE.md`, `ROPA.md` |
| 5. testes | `packages/next-config/__tests__/legalDetails.test.ts`, `apps/web/__tests__/legalPages.test.tsx` |

## Contrato

SDK, API e `apps/app` não mudaram. O contrato novo é `getLegalDetails()` em `@repo/next-config/legal-details`, consumido só pelas duas páginas legais. Não há código de erro novo nem entrada em `apiErrors`.

## Desvios do plano

1. `toContactPoint` testa a URL `https` antes do e-mail. Na ordem do plano, `https://example.com/@dpo.team` casava com a regex de e-mail e virava `mailto:`. O teste cobre o caso.
2. O `<div>` de cada par ganhou `grid-cols-1`, e o `<dt>` ganhou `min-w-0 break-words`: o tipo do documento é texto livre e também pode ser longo.
3. A subseção do `FORKING.md` é um `####` dentro da 3.3, para não renumerar a 3.4.
4. O `05-legal-policies.md` ganhou a frase em 5.1, 5.2, 5.7 e 5.11. Critérios e gravidades não mudaram, e nenhum marcador `[FORK]` saiu do ROPA nem do roteiro de incidente.

## Atalhos deliberados

Nenhum.

## Componente novo (`hallmark`)

Escopo de componente, com `docs/DESIGN.md` travado. Sem sorteio de tema, `scaffold`, `tokens.css`, carimbo, log ou arquivo de preview dos oito estados.

- Forma: `section` > `h2` > `dl`, com a mesma classe de título das seções vizinhas.
- Layout: rótulo acima do valor no celular; duas colunas (`10rem` e o resto) a partir de `sm`.
- Cor: `text-muted-foreground` no rótulo, `text-foreground/80` no valor, `text-primary` no link.
- Sem cartão, borda, ícone ou animação.

`node .claude/skills/hallmark/scripts/sloplint.mjs <3 .tsx> --scope component`: 0 `FAIL`, 0 `REFLEX`, 0 `WARN`.

## Skills de design

| Skill | O que mudou |
|-------|-------------|
| `hallmark` | Nada no código; lint limpo |
| `web-design-guidelines` | Revisão do componente. Conferi quebra de texto longo, `<time>`, `Intl` e o foco global de `globals.css`. Sem mudança além do item 2 dos desvios |
| `break-ui` | Só o `SKILL.md`, como lista de casos. Rodei o smoke com endereço, razão social e e-mail longos e nome com acento, sem o botão "pior caso" (página estática, dado vem de env) |
| `anti-ui-slop` | Só o `SKILL.md`. Manteve o sistema visual da página; a evidência paga (Uizze) foi pulada, sem chave |
| `thinkui-anti-slop` | Gate abaixo. A etapa de evidência foi pulada, sem chave |
| `emil-design-eng`, `mobile-native` | Consultadas por busca no `SKILL.md`, sem carregar a skill. Nenhuma mudança: o único clicável é link de texto, em que `scale` não se aplica a elemento inline, e o link de canal que já existia também não usa `pressable` |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | Puladas: a seção repete o padrão das que já estão na página |
| Skills de movimento, `ask-sonner`, `pick-ui-library` | Puladas: não há animação, toast nem biblioteca nova |

Gate da seção 5 do `DESIGN.md`:

1. Específico: não muito. É um bloco de identificação legal, igual em qualquer produto por natureza.
2. Evidência: nenhuma referência externa (sem chave de ThinkUI ou Uizze).
3. Estados: vazio coberto por teste; excesso medido no smoke; carregando e erro não existem em página estática.
4. Conteúdo: nomes de exemplo só em testes. Nenhum no markup.
5. Hierarquia: o `h1` continua maior que os `h2` novos (classes inalteradas); a olho, a verificar no `/test`.
6. Limites: tema escuro, contraste, `en` e `es` renderizados e build de produção não foram medidos.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1520 arquivos, sem correção pendente |
| `pnpm turbo run typecheck --filter=web --filter=@repo/next-config --filter=@repo/internationalization` | 3 de 3 |
| `pnpm turbo run test` com os mesmos filtros | 9 tarefas de 9 (as dependências entram): `web` 524 testes, `next-config` 94, `internationalization` 74, com a paridade |
| `legalPages.test.tsx` sem `timeZone: "UTC"` | o caso "keeps the calendar day in pt-br" falha, então o `vi.stubEnv("TZ")` tem efeito |

Smoke único, com `next dev -p 3001` e variáveis fictícias, só em `/pt-br/legal/privacy`. A porta estava livre antes e ficou livre depois; matei só os processos que subi. Sem screenshot.

- `curl`: 200, dois `<dl>`, `<time dateTime="2026-03-01">1 de março de 2026</time>`.
- `agent-browser eval` em 320, 390 e 1440 px: `scrollWidth` igual a `clientWidth`, nenhum `dt`, `dd` ou link passando da borda, e grade de uma coluna no celular e `160px 554px` em 1440.

## A verificar no `/test`

- Sem variável nenhuma, o `<article>` das seis páginas é igual ao da `main`. O Vitest só prova que não há `<dl>`, `<time>` nem os títulos novos.
- Dados completos nas seis páginas renderizadas, em claro e escuro, 390 e 1440 px. No smoke só vi pt-br.
- Contraste de rótulo e valor em 4,5:1 nos dois temas.
- `pnpm --filter web build`: as duas rotas saem estáticas e os valores aparecem no HTML servido.
- Só o nome do encarregado: o link do bloco leva ao formulário no idioma da página.
- `/impeccable audit` na política com o cenário completo.

## Lacunas de teste

Nenhum teste cobre layout nem o build estático. As combinações parciais ficam no Vitest.

## Pendências

- A Resolução CD/ANPD 18/2024 segue sem conferência em fonte oficial. Nenhum texto entregue cita "nome completo" como exigência dela.
- Fork: preencher as variáveis no projeto da landing e fazer deploy.

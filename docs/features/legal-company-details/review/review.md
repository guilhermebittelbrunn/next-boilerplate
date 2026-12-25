# Revisão: dados da empresa nas páginas legais

Diff `origin/main...HEAD`, já commitado, mais uma correção feita aqui. Rodada sem ninguém no teclado, dentro de um
ciclo. Nenhum achado bloqueia a entrega.

## Branch

`feat/legal-company-details`, reutilizada, com base em `origin/main`. O nome vem do board e passa no regex do
padrão (`branch OK: feat/legal-company-details`).

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `packages/next-config/legal-details.ts:55` | `toEmail` aceita qualquer `x@y.z` sem espaço. `mailto:dpo@example.com` virava `mailto:mailto:dpo@example.com`, e `http://example.com/@dpo.team` virava `mailto:http://example.com/@dpo.team`. O link do encarregado saía quebrado, contra o critério "o contato só vira link quando é seguro" | Corrigido |
| 🟢 | `apps/web/__tests__/legalPages.test.tsx:168` | `NEXT_PUBLIC_TERMS_UPDATED_AT` nunca é preenchida num teste de página. Se os termos deixassem de passar a data, a suíte continuaria verde | Lacuna para o `/test` |
| 🟢 | `apps/web/shared/lib/privacyContact.ts:18` | `NEXT_PUBLIC_PRIVACY_CONTACT` só com espaços publica um link vazio, que agora também pode aparecer no bloco do encarregado. Já era assim na `main` | Fora do escopo, registrado |

`security-audit` em modo de orientação, só no contato que vira `href`: nenhum achado. O valor vem de quem opera o
fork, não de visitante. `javascript:` e `http:` não geram link, o React escapa o texto e a página não ganhou outra
entrada.

`web-design-guidelines` em `legal-document.tsx`: `<dl>` e `<time>` corretos, um `h1` seguido de `h2`, quebra de texto
longo presente, data com `Intl`, foco vindo do `globals.css`. O link não tem estado de hover próprio, como o link de
canal que já existia na página. O `sloplint` deu 0 `FAIL`, 0 `REFLEX` e 0 `WARN` nos três `.tsx`.

## Correções aplicadas

`packages/next-config/legal-details.ts`: o contato só é tratado como e-mail se não tiver `:`, `/` nem `?`.

| Valor | Antes | Depois |
|---|---|---|
| `dpo@example.com` | `mailto:` | `mailto:` |
| `https://example.com/@dpo.team` | link `https` | link `https` |
| `mailto:dpo@example.com` | `mailto:mailto:…` | texto |
| `http://example.com/@dpo.team` | `mailto:http://…` | texto |
| `dpo@example.com?bcc=x` | `mailto:` com cabeçalho extra | texto |

O comentário sobre a ordem entre URL e e-mail saiu, porque a ordem deixou de importar.

## Raio de impacto

- `keys.ts` é estendido pelo `env.ts` de `app`, `web` e `api`. As oito chaves são opcionais e o arquivo usa
  `skipValidation: true`, então variável ausente, vazia ou inválida não derruba build nem boot. Nenhum código lê as
  chaves novas por `env`: `getLegalDetails()` lê `process.env` direto, como `getBrand()`.
- `brand.ts` só passou a exportar `toEmail` e `toHttpsUrl`. O corpo das duas não mudou, e quem usa `getBrand()`
  (`app`, `web`, `api`, `email`, `seo`) não é afetado.
- Só as duas páginas legais consomem `getLegalDetails()`.
- As variáveis têm prefixo `NEXT_PUBLIC_`, que o turbo inclui sozinho no hash do build de um app Next. Não precisam
  entrar no `turbo.json`.

## Corte da spec

| Item | Situação no código |
|---|---|
| Uma configuração guarda os dados | Atendido, `legal-details.ts` |
| "Quem somos" nas duas páginas, com o nome do produto | Atendido. O nome só entra se `NEXT_PUBLIC_APP_NAME` estiver definida |
| "Encarregado" só quando preenchido | Atendido. Exige o nome; sem contato, usa o canal de privacidade |
| Campo vazio não aparece | Atendido, `legalFacts.ts:34` |
| Data da última atualização nas duas páginas | Atendido, uma variável por documento |
| Guias apontam para a configuração | Atendido. As âncoras citadas existem, e o item 5.11 continua pedindo o rodapé |
| Sem nenhum campo, páginas como hoje | Atendido pela leitura: `facts` e `updated` ficam nulos e não geram nó nenhum. Falta comparar o HTML |

## Afirmações do handoff

| Afirmação | Veredito |
|---|---|
| Testar a URL antes do e-mail resolve o `mailto:` errado | Derrubada. Só cobria `https`; corrigido aqui |
| Encarregado sem contato leva ao formulário no idioma da página | Confirmada lendo `privacyContact.ts:19` e `legalFacts.ts:47` |
| Nenhum `[FORK]` saiu do ROPA nem do roteiro de incidente | Confirmada no diff |
| Quebra de texto longo em 320, 390 e 1440 px | Medida pelo `/develop` só em pt-br e só na política; vai para a lista abaixo |

## Verificar no `/test`

1. Sem variável nenhuma, o `<article>` das seis páginas é igual ao da `main`. Repro: build e start das duas versões
   com as oito variáveis vazias, `curl` de cada rota e `diff` do trecho `<article>`.
2. No build de produção, `/[locale]/legal/privacy` e `/[locale]/legal/terms` saem estáticas e com os valores no HTML.
   Repro: `pnpm --filter web build` com dados fictícios, conferir o marcador das rotas na saída e dar `curl` depois do
   `start`.
3. Build com valores inválidos passa e nada deles aparece. Repro: datas `2026-02-30` e `01/03/2026`, e contato
   `mailto:dpo@example.com`, que deve sair como texto, sem `href`.
4. Seis páginas com dados completos, em claro e escuro, a 390 e 1440 px. Conferir rótulos no idioma da URL, a ordem
   dos blocos e se o `h1` continua dominante.
5. Endereço com mais de 150 caracteres, e-mail longo sem quebra e tipo de documento longo, em 320 e 390 px:
   `scrollWidth` igual a `clientWidth`, também nos termos e em `en` e `es`.
6. Contraste de rótulo, valor, link e linha de data em 4,5:1 ou mais nos dois temas.
7. Navegação por teclado até o link do encarregado, com o foco visível.

## Lacunas de teste

| Lacuna | Veredito |
|---|---|
| Contato `mailto:…`, `http://…/@x`, `exemplo.com/@x` e `dpo@example.com?bcc=x` sem `href` | Aberta. Acrescentar ao `it.each` de `legalDetails.test.ts:67` |
| Data dos termos aparece nos termos e não na política | Aberta |
| Contato em texto (telefone) sai sem `<a>` na página | Aberta. Hoje só a função é testada |
| Ordem dos blocos: "Quem somos", encarregado, texto, canal | Aberta em parte. O teste só compara os dois primeiros |
| Aviso de modelo continua com todos os campos preenchidos | Aberta |
| Layout e build estático (herdada do handoff) | Aberta, mas fora do Vitest: itens 2, 4 e 5 da lista acima |

## Decisões tomadas

| Decisão | Alternativa descartada | Regra | Produto |
|---|---|---|---|
| Corrigir em `toContactPoint` | Apertar a regex de `toEmail`, que mudaria o e-mail de suporte em todos os apps | `least_impact` | não |
| Contato com `mailto:` aparece como texto | Remover o prefixo e montar o link; a documentação pede só o e-mail | `least_impact` | não |

## Gates

| Comando | Resultado |
|---|---|
| `pnpm --filter <ws> typecheck` em `web`, `app`, `api`, `@repo/next-config`, `@repo/internationalization`, `@repo/email` e `@repo/seo` | 7 de 7 com saída 0 |
| `pnpm check` | 1520 arquivos, nenhuma correção |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes, com a paridade |

As outras suítes não rodaram depois da correção. O `/test` precisa rodar `@repo/next-config` e `web`.

## Pendências

- Fork: preencher as variáveis no projeto da landing e fazer deploy. Já está no `PRE-PRODUCTION.md`.
- A Resolução CD/ANPD 18/2024 continua sem conferência em fonte oficial. Nenhum texto entregue depende dela.
- Fora do escopo: aplicar `trim` em `NEXT_PUBLIC_PRIVACY_CONTACT` e recusar `mailto:` em
  `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, que passa pela mesma regex.

## Plano de commits

1. `fix(next-config): keep malformed DPO contacts from becoming mailto links`
   - `packages/next-config/legal-details.ts`
2. `docs(features): review legal-company-details`
   - `docs/features/legal-company-details/review/review.md`
   - `docs/features/legal-company-details/STATE.md`

Commits realizados:

- `b318d843` fix(next-config): keep malformed DPO contacts from becoming mailto links
- `docs(features): review legal-company-details`, o commit que traz este arquivo

Os dois vão para `origin/feat/legal-company-details` no fim da revisão.

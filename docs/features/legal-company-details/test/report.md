# QA: dados da empresa nas páginas legais

Branch `feat/legal-company-details`, rodada sem ninguém no teclado. Resultado: aprovado, sem defeito na entrega.
Nenhum código de produção mudou nesta etapa.

## Verificar no `/test` (lista da revisão)

Medido no build de produção (`next build` e `next start -p 3001`) com dados fictícios.

| Item | Veredito | O que observei |
|---|---|---|
| 1. Sem variável, `<article>` igual ao da `main` | Confirmado | Troquei os três `.tsx` de `legal/` pela versão de `origin/main`, fiz o build, restaurei e refiz. Os seis `<article>` são iguais byte a byte |
| 2. Rotas estáticas com os valores no HTML | Confirmado | As seis saem como `●` (SSG) e o `curl` traz empresa, encarregado e `<time>` |
| 3. Valores inválidos não quebram o build nem aparecem | Confirmado | `2026-02-30` e `01/03/2026`: build passa, nenhum `<time>`. `mailto:dpo@example.com` sai como texto, sem `href` |
| 4. Seis páginas completas, claro e escuro, 390 e 1440 px | Confirmado | 24 medições: rótulos no idioma da URL, blocos na ordem, `h1` de 36 px (390) e 48 px (1440) contra `h2` de 20 px |
| 5. Valores longos em 320 e 390 px | Confirmado | Política e termos, três idiomas, dois temas: `scrollWidth` igual a `clientWidth`, nenhum elemento do `article` passando da borda. Também em 1440 px (`en`) |
| 6. Contraste de 4,5:1 ou mais | Confirmado | Claro: rótulo 5,76, valor 9,17, link 6,16, data 5,76. Escuro: 7,81, 11,11, 7,78, 7,81 |
| 7. Foco visível no link do encarregado | Confirmado | Décimo Tab na política em 1440 px, `outline auto` na cor primária |

Do handoff: só o nome do encarregado, sem contato, leva a `/pt-br/contact` (confirmado no build). Com
`NEXT_PUBLIC_PRIVACY_CONTACT` preenchida nesse cenário, a cobertura é só a do teste unitário. O `impeccable audit`
está mais abaixo.

## Cenários de preenchimento

| Cenário | Observado |
|---|---|
| Completo | Política: "Quem somos" (4 linhas), encarregado (2), datas. Termos: "Quem somos" e a própria data |
| Só nome do encarregado e data dos termos | Política com o bloco do encarregado e link do formulário, sem "Quem somos" e sem data. Termos só com a data |
| Encarregado com `mailto:`, número sem tipo, endereço só com espaços | Rótulo "Documento", sem linha de endereço, contato em texto |
| Razão social, tipo sem número e contato sem nome | Só a razão social; nenhum bloco de encarregado |
| Longos e datas inválidas, sem `NEXT_PUBLIC_APP_NAME` | Sem linha "Produto" no bloco, sem data, e-mail longo vira link e quebra em linhas |
| Nenhum | Igual à `main` |

## Testes

| Comando | Resultado |
|---|---|
| `pnpm --filter web exec vitest run __tests__/legalPages.test.tsx` | 27 de 27 |
| `pnpm --filter web test` | 56 arquivos, 529 testes |
| `pnpm --filter @repo/next-config test` | 4 arquivos, 98 testes |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes, com a paridade |
| `pnpm test` (root) | Saída 1: só `api#test:emulator`, porque o `PATH` apontava para um Java anterior ao 21. `app` e as demais suítes passaram (`api` unitária: 184 arquivos, 2836 testes) |
| `JAVA_HOME=/opt/homebrew/opt/openjdk@21 pnpm --filter api test:emulator` | 19 arquivos, 413 testes |
| `pnpm turbo run test` | 14 de 14 (13 do cache) |
| `pnpm --filter web typecheck` e `pnpm --filter @repo/next-config typecheck` | Saída 0 |
| `pnpm check` | 1520 arquivos, nenhuma correção |

Criados nesta etapa:

- `packages/next-config/__tests__/legalDetails.test.ts`: quatro contatos que não podem virar link.
- `apps/web/__tests__/legalPages.test.tsx`: aviso de modelo com tudo preenchido, ordem dos quatro blocos, contato
  em texto sem `<a>` e data dos termos sem data na política.

Não criei teste de emulador: a mudança não toca Firestore, rules nem sessão. Layout e build estático ficaram na
passada de browser, que o Vitest não substitui.

## Critérios de aceite

Texto completo e roteiro manual em `criterios-aceite.md`.

| Critério | Status | Meio |
|---|---|---|
| Sem campo, como antes | ✅ | build comparado com a `main`, unit |
| "Quem somos" nas duas páginas e três idiomas | ✅ | e2e, unit |
| Nome do produto só quando configurado | ✅ | unit, e2e |
| Campo vazio não aparece | ✅ | unit, e2e |
| Documento com rótulo livre | ✅ | unit, e2e |
| Encarregado só na política e só com nome | ✅ | unit, e2e |
| Sem contato, canal de privacidade | ✅ | unit, e2e (formulário) |
| Contato só vira link quando é seguro | ✅ | unit, e2e (`mailto:`) |
| Sem encarregado, nenhum bloco vazio | ✅ | unit, e2e |
| Data por documento | ✅ | unit, e2e |
| Ordem e hierarquia | ✅ | unit, e2e |
| Aviso de modelo continua | ✅ | unit, e2e |
| Responsivo com valores longos | ✅ | e2e |
| Contraste e tema | ✅ | e2e |
| Teclado | ✅ | e2e |
| Páginas estáticas | ✅ | saída do build, `curl` |
| Guias apontam para a configuração | ✅ | leitura do diff |

## Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| Contatos `mailto:`, `http://…/@x`, `example.com/@x` e `?bcc=` sem `href` | Fechada com teste |
| Data dos termos só nos termos | Fechada com teste |
| Contato em texto sai sem `<a>` na página | Fechada com teste |
| Ordem dos quatro blocos | Fechada com teste |
| Aviso de modelo com tudo preenchido | Fechada com teste |
| Layout e build estático | Fechada por medição; continua sem teste automatizado |
| `NEXT_PUBLIC_PRIVACY_CONTACT` só com espaços gera link vazio | Continua aberta, fora do escopo: já era assim na `main`. Confirmado por leitura em `apps/web/shared/lib/privacyContact.ts`, não medido |
| Resolução CD/ANPD 18/2024 sem conferência em fonte oficial | Continua aberta; nenhum texto entregue depende dela |

## Impeccable (audit)

Feito como leitura de código mais as medições acima e o `impeccable detect` sobre as duas rotas em `pt-br`. Não
gravei o relatório no armazenamento da skill, para não escrever no projeto. `impeccable detect` nos arquivos não
achou nada. `sloplint` com `--url`: 0 `FAIL`, 0 `REFLEX`, 0 `WARN`; a camada renderizada dele não rodou por
falta do `puppeteer-core`.

| Dimensão (0 a 4) | Política | Termos |
|---|---|---|
| Acessibilidade | 4 | 4 |
| Performance | 4 | 4 |
| Tema | 4 | 4 |
| Responsivo | 3 | 4 |
| Integridade | 3 | 3 |

Total: 18/20 na política, 19/20 nos termos. Nenhum P0 ou P1. O `h1` domina as duas telas.

### Sugestões de design

Nenhuma bloqueia, e as duas primeiras já existiam antes da mudança.

- P2: os parágrafos do texto legal têm cerca de 94 caracteres por linha em 1440 px (o detector sugere menos de 80).
- P3: em 320 px, com o nome de produto padrão `next-boilerplate`, o botão de cadastro do cabeçalho cobre o fim do
  nome. O cabeçalho não está no diff. Visto no print, sem rolagem horizontal.
- P3: o link de e-mail do encarregado tem 19 px de altura. Passa na WCAG 2.5.8 pelo espaçamento entre linhas.
- O detector também marca a fonte Geist como comum demais. É a fonte do design system.

## Evidências

Prints em `test/e2e/` (ignorados pelo git). Enviei quatro ao board: privacidade e termos, claro e escuro, 1440 px,
cenário completo. O diff não acrescenta animação nessas telas, então `prefers-reduced-motion` não se aplica.

## Ambiente

- Portas 3000 a 3003 livres no começo. Subi só a `web` em 3001, uma instância por cenário, e derrubei cada uma
  pelo PID. A 3001 terminou sem processo ouvindo.
- O `test:emulator` subiu os próprios emuladores e os encerrou; 8080, 9099 e 9199 ficaram livres.
- Não reutilizei serviço do usuário. Variáveis passadas por ambiente, sem arquivo `.env`.
- Apaguei `apps/web/.next`, que eu mesmo gerei com os dados fictícios.
- Nenhuma conta ou dado criado em projeto Firebase.

## Pendências

- Fork: preencher as variáveis no projeto da landing de produção e fazer deploy (já está no
  `PRE-PRODUCTION.md`).

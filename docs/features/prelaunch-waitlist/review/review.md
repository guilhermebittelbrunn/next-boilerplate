# Revisão: lista de espera na landing (`prelaunch-waitlist`)

Rodada autônoma do `/cycle`, 2026-12-16. Revisão por leitura de código mais os gates estáticos. Nenhum app subiu e
nenhum browser foi aberto. O working tree também tem a feature `kickoff-market-fields` e a triagem do backlog
(`specs/*`); esses arquivos ficaram fora desta revisão e do plano de commits abaixo.

## Branch

- Branch atual: `guilhermebittelbrunn/spec-passive-income-systems`, reutilizada. O usuário pediu que todas as specs da
  rodada fiquem nela, então nenhuma branch foi criada nem trocada.
- Regex de validação do nome: **inválida** (prefixo `guilhermebittelbrunn/` e `spec-` no lugar de `<type>/`). A
  renomeação para `feat/passive-income-systems` já está registrada como pendência da rodada e continua em aberto.

## Achados

| Severidade | `arquivo:linha` | Problema | Ação |
|---|---|---|---|
| 🟡 | `apps/web/app/[locale]/waitlist/leave/leave-waitlist-client.tsx:26-30` | O `history.replaceState` tira o token da URL assim que a página monta. Recarregar antes de clicar mostra "Link incompleto". O fluxo 8 do plano ("recarregar e clicar de novo dá a mesma tela") não vale mais como escrito: depois do reload a pessoa precisa abrir o link do e-mail outra vez. A copy de `leave.invalid` já orienta isso. | Mantido. O `/test` ajusta o critério (ver "Verificar no `/test`") |
| 🟡 | `docs/features/prelaunch-waitlist/develop/handoff.md` (tabela de skills) | `web-design-guidelines` e `copywriting` não rodaram no `/develop`. | `web-design-guidelines` rodou aqui nos `.tsx` novos (resultado abaixo). `copywriting` não rodou: a copy é funcional (formulário, saída, admin), sem headline nova de marketing além do CTA de pré-lançamento |
| 🟢 | `apps/web/app/[locale]/components/waitlist/waitlist-form-client.tsx:141-147` | Campo de e-mail sem `spellCheck={false}` (Web Interface Guidelines: desligar corretor em e-mail). | Corrigido |
| 🟢 | `packages/internationalization/translations/packages/email/index.ts` (`en.waitlistConfirmation.body`) | "We kept your email" soava estranho para um cadastro recém-feito. | Trocado por "We saved your email" |
| 🟢 | `apps/api/app/(routes)/waitlist/route.ts:44-74` | Qualquer pessoa pode inscrever o e-mail de outra, que recebe uma confirmação. É o custo do opt-in simples que a spec escolheu (confirmação dupla está fora do corte). O id por hash limita a um e-mail por endereço, e o rate limit `strict` vale com `ARCJET_KEY`. | Registrado, sem mudança |
| ✅ | `apps/api/app/(routes)/waitlist/route.ts:27`, `:64-72` | Mesmo status e corpo para novo, repetido e honeypot; o envio vai para `after()`, então o tempo de resposta não depende do provedor. O `create()` e o `ALREADY_EXISTS` custam uma escrita cada. | OK |
| ✅ | `apps/api/(shared)/lib/waitlist.ts:16-35` | Token de 32 bytes, só o hash sha256 é gravado; a saída responde igual para token conhecido e desconhecido (`leave/route.ts:22-26`). | OK |
| ✅ | `apps/api/(shared)/mappers/waitlist-entry.mapper.ts:16-26` | `toDTO` não devolve `tokenHash` nem id; a exportação sai sem a credencial. | OK |
| ✅ | `apps/api/app/(routes)/waitlist/{summary,export}/route.ts` | `requireAdminApi` nas duas rotas do admin; a UI só existe em `(admin)`. | OK |
| ✅ | `apps/api/proxy.ts:110-124` | `/waitlist` (só POST) e `/waitlist/leave` no orçamento estrito; `/waitlist/summary` e `/waitlist/export` ficam fora pela comparação exata. | OK |
| ✅ | `apps/app/shared/lib/buildCsv.ts:7-12` | Célula que começa com `=`, `+`, `-`, `@`, tab ou CR ganha `'`; aspas RFC 4180; BOM. O Zod aceita e-mail começando com `+` e `-`, então o caso existe. | OK |
| ✅ | `packages/security/middleware.ts` (nosecone) | O `Referrer-Policy` padrão do nosecone é `no-referrer`, então o token na query da página de saída não vaza por `Referer` para fontes ou scripts de terceiros. | OK |
| ✅ | `apps/api/env.ts`, `apps/web/env.ts` | Variáveis com `\|\| undefined` no `runtimeEnv`: string vazia conta como ausência, como manda a política. | OK |
| ✅ | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/page.tsx:27-30` | Prefetch com a mesma `queryKey` do hook, dentro do bloco `isImpersonating`, com `getServerApiClient`. | OK |

Nada bloqueante.

### `web-design-guidelines` nos `.tsx` novos

`waitlist-form-client.tsx`, `leave-waitlist-client.tsx`, `waitlist/leave/page.tsx`, `WaitlistSection.tsx`:

- Rótulos ligados por `FormLabel`/`FormControl`; erro de campo por `FormMessage`; erro de API com `role="alert"`.
- Título de sucesso com `tabIndex={-1}` e foco programático, nos dois fluxos.
- Honeypot com `aria-hidden`, `tabIndex={-1}` e `autoComplete="off"`.
- Botões com `loading` e `disabled` durante o envio, mais trava por `useRef` contra duplo envio.
- A ação destrutiva da saída exige clique explícito numa página própria; nada apaga em `GET`.
- Ícones decorativos com `aria-hidden`.
- Faltava só o `spellCheck={false}` no e-mail, já corrigido.

O que depende de render (anel de foco do link da política dentro do rótulo, alvo de toque em 390 px, contraste do
aviso de fechada no escuro) vai para o `/test`.

### Corte de MVP da spec

Os sete itens do corte estão no código ou na documentação: formulário com consentimento nos três idiomas, gravação
com versão do texto e origem, deduplicação sem revelar existência, rate limit, e-mail com link de saída que apaga o
registro, `generate_lead` sem dado pessoal, contagem e CSV no admin, Payment Link no `FORKING.md` e registro 13 na
`ROPA.md`. O CSV leva também a coluna "origem", que a spec não pedia; não conflita com nada.

## Correções aplicadas

- `apps/web/app/[locale]/components/waitlist/waitlist-form-client.tsx`: `spellCheck={false}` no `HookFormInput` de
  e-mail.
- `packages/internationalization/translations/packages/email/index.ts`: corpo do e-mail em inglês passa de "We kept
  your email" para "We saved your email".

## Raio de impacto

- `@repo/sdk`: recurso novo `apiClient.waitlist`; nenhum tipo existente mudou. Consumidores: `apps/web` (formulário
  e saída) e `apps/app` (seção do admin).
- `downloadTextFile` ganhou um terceiro parâmetro opcional com o padrão anterior. O único chamador antigo,
  `AccountRecoveryCodes.tsx`, segue igual.
- `headerTranslations.joinWaitlist` e `apiErrors.WAITLIST_UNAVAILABLE` são chaves novas; nenhuma chave existente
  mudou de valor.
- Header, hero, CTA e `/pricing` só mudam com `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"`. Com a variável vazia,
  o markup é o de antes (coberto por `prelaunchCta.test.tsx` e `pricingPage.test.tsx`).
- `AdminHomeClient` ganhou `WaitlistSection` para todo fork. Ela some quando a API diz `enabled: false, total: 0`,
  mas aparece como esqueleto enquanto o resumo carrega sem prefetch.

## Verificar no `/test`

1. Página de saída e GA4. O handoff diz que o token sai da URL antes do page view. O `GoogleAnalytics` do
   `@next/third-parties` carrega `afterInteractive` e o efeito do `replaceState` roda depois da hidratação; a ordem
   entre os dois não se decide lendo código. Repro: consentimento de analytics aceito, abrir
   `/<idioma>/waitlist/leave?token=x`, conferir no painel de rede se o `collect` do GA leva `dl=` com `token=`.
2. Recarregar a página de saída: depois do `replaceState`, o reload mostra "Link incompleto". Reescrever o fluxo 8 do
   plano assim: clicar em "Sair da lista", ver "Você saiu da lista", abrir o mesmo link de novo e clicar outra vez,
   esperando a mesma tela e o total do admin sem cair duas vezes.
3. Consultas reais do repositório contra o emulador: `count()` com `createdAt >=`, `orderBy("createdAt", "desc")`
   e `where("tokenHash", "==")`. Os testes de rota mockam o repositório. Repro: inscrever
   `qa-waitlist@example.com`, abrir `/admin`, exportar, sair pelo token gravado.
4. Deduplicação de ponta a ponta: inscrever `qa-waitlist@example.com` e depois ` QA-Waitlist@Example.com `, esperar
   a mesma mensagem de sucesso e total 1 no admin.
5. Modo ligado só na web: o envio mostra "A lista de espera não está aberta no momento." nos três idiomas.
6. Header no modo ligado, desktop e menu móvel: "Entrar na lista" leva a `/<idioma>#waitlist` e o foco cai no
   formulário. Não há teste unitário do header nesse modo.
7. Anel de foco do link da política dentro do rótulo do consentimento, claro e escuro.
8. CSV no Excel ou Numbers: acentos legíveis (BOM) e um e-mail `+qa@example.com` aparecendo como texto.
9. Salto de layout da seção do admin num fork que nunca ligou o modo (prefetch ativo e sem ele).
10. 🔒 Entrega real do e-mail e clique no link dentro da caixa de entrada (exige Resend). Rate limit de 20 por minuto
    (exige `ARCJET_KEY`).

## Lacunas de teste

Vereditos sobre as lacunas do handoff:

- Header no modo ligado (só `waitlistHref` testado): **continua aberta**. Fica com o `/test` no browser (item 6
  acima); um teste jsdom no padrão de `headerMobileMenu.test.tsx` seria o nível mais barato se o QA quiser fechar.
- Repositório contra Firestore real ou emulador: **continua aberta**, coberta pelo item 3 acima. Não justifica
  teste de emulador permanente: nenhuma consulta depende de índice composto.
- `waitlist/leave/page.tsx` além do metadata: **continua aberta**, baixo risco. A página só repassa `token` quando é
  string; um caso `token=a&token=b` vira "Link incompleto", o que é aceitável.

Nenhuma lacuna nova encontrada nesta revisão.

## Decisões em aberto

- Nome da branch fora do padrão (pendência da rodada, já registrada). Recomendação: renomear para
  `feat/passive-income-systems` antes do push, como já combinado.
- Fluxo 8 do plano contra o `replaceState` (item 2 acima). Recomendação: manter o `replaceState` e ajustar o
  critério, porque proteger o token vale mais que sobreviver a um reload.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | `Checked 1422 files`, nenhuma correção |
| `pnpm turbo run typecheck --filter=api --filter=app --filter=web --filter=@repo/email --filter=@repo/sdk` | 5 de 5 tarefas verdes |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes passando (paridade ok) |

A suíte Vitest dos apps não rodou aqui; o número do handoff vale até o `/test`. As duas correções não mudam
nenhuma asserção que eu tenha encontrado (nenhum teste congela "We kept" nem os props do input).

## Plano de commits

Ordem pedida para a rodada: sdk, api, web, app, i18n, email, docs, artefatos. Cada commit isolado pode não compilar
sozinho (a api importa o template de e-mail e as chaves de i18n), porque a ordem coloca i18n e e-mail depois; o
conjunto compila.

1. `feat(sdk): add waitlist actions and types`
2. `feat(api): add waitlist entry storage and confirmation helpers`
3. `feat(api): add public waitlist join and leave routes`
4. `feat(api): add admin waitlist summary and export routes`
5. `feat(web): add waitlist form and pre-launch switch`
6. `feat(web): swap sign-up calls to action in pre-launch mode`
7. `feat(web): add waitlist leave page`
8. `feat(app): add csv builder and mime type to text download`
9. `feat(app): add waitlist section to admin home`
10. `feat(internationalization): add waitlist copy and WAITLIST_UNAVAILABLE`
11. `feat(email): add waitlist confirmation template`
12. `docs: document the pre-launch waitlist` (`docs/FORKING.md` só com os hunks da tabela "Produto" e da seção
    "Ligar a lista de espera", via `git add -p`)
13. `docs(features): prelaunch-waitlist`

A lista exata de arquivos por commit está no retorno ao orquestrador.

Commits realizados: _(preenchido pelo orquestrador)_

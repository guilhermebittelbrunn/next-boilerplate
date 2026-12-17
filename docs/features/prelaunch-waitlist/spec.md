---
id: prelaunch-waitlist
title: Lista de espera na landing, com consentimento registrado e contagem no admin
status: done
value: alto
effort: M
audience: produto
area: [apps/web, apps/api, apps/app, packages/sdk, packages/internationalization, packages/analytics, docs]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/client/index.ts, apps/web/env.ts, firestore.indexes.json]
feature: prelaunch-waitlist
updated: 2026-12-17
---

# Lista de espera na landing, com consentimento registrado e contagem no admin

> **Resumo**
> - **O quê:** a landing ganha um modo de pré-lançamento em que o chamado principal deixa de ser "criar conta" e passa
>   a ser "entrar na lista de espera"; o e-mail é guardado com o registro do consentimento, a pessoa pode sair da lista
>   pelo link do e-mail, e o admin vê quantos entraram e exporta a lista no lançamento.
> - **Por quê:** num portfólio de forks, toda ideia precisa de um sinal real e barato antes de alguém construir o app; a
>   lista de espera é esse sinal, e hoje a landing só tem cadastro e formulário de contato.
> - **Status:** `done` (fechada na branch em 2026-12-17; em `main` pela PR #96, `39ea92b`) · valor alto · esforço M · produto
> - **Próximo passo:** nenhum. O `/spec --sync` de 2026-12-17 confirmou o merge e o CI verde nos seis jobs

## Problema

O plano de quem mantém vários forks põe a landing no ar antes do app, para medir interesse. Hoje o fork que quer isso
tem duas saídas ruins: mandar para o cadastro (que cria conta num app que ainda não faz nada) ou usar o formulário de
contato, que só envia e-mail ao suporte e não guarda ninguém. Sem uma lista, o fork não sabe quantas pessoas pediram
acesso nem tem como avisá-las no lançamento. Uma lista feita às pressas em cada fork tende a sair sem registro de
consentimento e sem saída para o titular, o que a LGPD exige.

**Por que o descarte anterior foi revisto.** O `AUDIT.md` descartou "Waitlist / captura de lead" com prevalência 2 de
10 e o motivo "decisão do fork". A prevalência não mudou (2 de 10 no benchmark de 2026-08-21, conferido de novo nesta
rodada). Mudou o uso: este core passou a gerar um portfólio de forks em que a validação vem antes de qualquer código de
domínio, e a lista de espera é a primeira tarefa de cada fork. Uma decisão que todo fork toma da mesma forma deixa de
ser decisão do fork.

## O que já existe no repo

- `apps/api/app/(routes)/contact/route.ts:14-51`: rota pública que valida com Zod e envia e-mail pela Resend; não grava
  nada no Firestore (confirmado em `docs/ROPA.md`, entrada 5).
- `apps/api/proxy.ts:63-65`, `:105` e `packages/security/index.ts:11`, `:17`: rate limit estrito da Arcjet (20 por 60 s
  por IP) nas rotas públicas, ativo só com `ARCJET_KEY`. Não há honeypot nem captcha em lugar nenhum.
- `packages/analytics/events.ts:1-4`: eventos `sign_up` e `generate_lead`, este disparado pelo formulário de contato
  (`apps/web/app/[locale]/contact/components/contact-form-client.tsx:58`).
- `apps/web/app/[locale]/(home)/components/cta.tsx:30-48` e `apps/web/shared/lib/pricingCta.ts:16-32`: os chamados da
  home e da `/pricing` levam ao cadastro; não há modo de pré-lançamento.
- `packages/next-config/product-mode.ts:12-25`: único interruptor de produto (`subscription`/`simple`).
- Home do admin com seções de resumo (`BillingInsightsSection.tsx`, `UserActivitySection.tsx`) onde cabe uma contagem.
- `docs/ROPA.md`: 13 entradas; nenhuma para lista de espera. O registro de consentimento no servidor foi deixado fora
  de `cookie-consent`.
- **Lacuna:** guardar o interessado com prova de consentimento, deixar sair, contar e exportar, e trocar o chamado da
  landing enquanto o app não abre.

## Evidência de mercado

- Nota: [`reference/research/portfolio-validation-and-monetization.md`](../../../specs/reference/research/portfolio-validation-and-monetization.md)
- Prevalência: 2 de 10 starters. A Makerkit entrega como plugin opcional, instalado pela CLI, com aprovação e e-mail ao
  aprovado. É recurso de nicho entre starters; a justificativa aqui é o uso em portfólio, não a prevalência.
- Obrigação: LGPD art. 7º, I (consentimento), art. 8º, caput e § 2º (o controlador prova o consentimento), § 5º
  (revogação a qualquer momento) e art. 16 (eliminação ao fim do tratamento).
- Fontes: <https://makerkit.dev/docs/next-supabase-turbo/plugins/waitlist-plugin> ·
  <https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm>

## Proposta — corte de MVP

- [ ] Com o modo de pré-lançamento ligado, a home e a `/pricing` trocam o chamado de cadastro por um formulário de
      lista de espera (e-mail e uma caixa de consentimento não marcada, com link para a política de privacidade), nos
      três idiomas. Desligado, a landing fica como hoje.
- [ ] A API guarda e-mail, idioma, data, a versão do texto aceito e a origem (página), aceita o mesmo e-mail duas vezes
      sem duplicar e sem revelar que ele já estava na lista, e passa pelo rate limit público que já existe.
- [ ] A pessoa recebe um e-mail de confirmação com um link para sair da lista; ao sair, o registro é apagado.
- [ ] O envio bem-sucedido dispara o evento de lead que já existe no analytics, sem dado pessoal.
- [ ] A home do admin mostra o total de inscritos e os dos últimos 7 dias; o admin exporta a lista (e-mail, idioma,
      data) em CSV para o aviso de lançamento.
- [ ] O `docs/FORKING.md` explica como usar um Payment Link da Stripe no lugar do botão para quem quiser pré-venda.
- [ ] A ROPA ganha a entrada da lista de espera, com base legal, campos, retenção e a regra de apagar a lista quando o
      produto abre ou desiste.

### Fora do corte

- **Pré-venda.** Cobrar antes do app existir exige checkout sem conta, vínculo do pagamento ao e-mail e resgate no
  cadastro, ou cartão salvo para cobrar depois (modo `setup` do Checkout). Decidido na triagem de 2026-12-04: vira spec
  própria só quando um fork medir que a lista não basta. Até lá, o caminho sem código é um Payment Link da Stripe no
  lugar do botão, e este corte o documenta no `FORKING.md`.
- Aprovar inscritos e converter em conta automaticamente: o aviso de lançamento é um e-mail; a pessoa se cadastra pelo
  fluxo normal.
- Ranking, indicação e posição na fila.
- Confirmação dupla obrigatória para entrar na lista (o e-mail de confirmação existe, mas não condiciona a inscrição).
- Envio de campanha pelo admin: exportar basta no MVP.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | recurso novo de lista de espera (inscrever, sair, resumo e exportação do admin) |
| `apps/api` | rota pública com validação e rate limit, rota de saída por token, rotas de admin; coleção nova |
| `apps/app` | contagem na home do admin e exportação |
| `apps/web` | formulário, troca do chamado no modo de pré-lançamento, página de saída da lista |
| `packages/*` | e-mail de confirmação (`@repo/email`), textos nos três idiomas, reuso do evento de lead |
| Infra/env | uma variável opcional que liga o modo; índice por data para a contagem |

## Riscos e trade-offs

- A rota é pública e grava no banco: sem `ARCJET_KEY`, só a validação protege contra enchimento. Um honeypot barato no
  formulário ajuda; captcha arrasta serviço externo e fica fora.
- O e-mail de confirmação gasta cota da Resend por inscrito; um ataque que passe o rate limit vira custo de envio.
- Guardar a versão do texto aceito exige que o texto tenha versão. Mudou o texto, muda a versão, e a lista antiga
  continua com a versão que aceitou.
- Fork que nunca liga o modo herda uma coleção vazia e uma rota que responde "indisponível". Custo baixo, mas existe.

## Sinais de pronto

- Com o modo ligado, a home mostra o formulário de lista de espera nos três idiomas, e o cadastro some do chamado.
- Inscrever o mesmo e-mail duas vezes mostra a mesma mensagem e deixa um registro só.
- O link do e-mail de confirmação apaga o registro.
- O admin vê o número subir e baixa um CSV com quem entrou.

## Decisões

Tomadas pelo usuário na triagem de 2026-12-04.

- **Pré-venda fica fora desta spec.** O caminho documentado é um Payment Link da Stripe no lugar do botão. Vira spec
  própria só quando um fork medir que a lista de espera não basta.
- **Confirmação dupla não condiciona a inscrição.** O e-mail de confirmação vai com o link para sair da lista, e a
  pessoa conta como inscrita na hora.
- **O modo de pré-lançamento liga por variável de ambiente opcional**, como o resto do core. Sem a variável, a landing
  fica como hoje.

## Conferência da entrega

Conferida no working tree da branch em 2026-12-17, item por item do corte, contra o código. O
[`test/report.md`](test/report.md) serviu de pista; a evidência abaixo é do código.

| Item do corte | Evidência |
|---------------|-----------|
| Modo de pré-lançamento troca o chamado de cadastro na home e na `/pricing`, com e-mail e caixa de consentimento desmarcada e link para a política, nos três idiomas; desligado, a landing fica como antes | `apps/web/shared/lib/prelaunch.ts:6-7` (só `"true"` liga); `apps/web/env.ts:25`; `apps/web/app/[locale]/(home)/components/hero.tsx:37-38`; `apps/web/app/[locale]/(home)/components/cta.tsx:14-47`; `apps/web/app/[locale]/pricing/page.tsx:46-71`; `apps/web/app/[locale]/components/waitlist/waitlist-form-client.tsx:58` (`consent: false` por padrão), `:151-178` (caixa e link para `/legal/privacy`); textos em `packages/internationalization/translations/apps/web/pages/waitlist/index.ts` |
| A API guarda e-mail, idioma, data, versão do texto aceito e origem; não duplica nem revela inscrição repetida; passa pelo rate limit público | `apps/api/app/(routes)/waitlist/route.ts:53-60` (campos gravados), `:23-27` e `:74` (mesma resposta para e-mail novo, repetido e robô); `apps/api/(shared)/lib/waitlist.ts:12` (`WAITLIST_CONSENT_VERSION`), `:27` (id pelo hash do e-mail normalizado); `apps/api/(shared)/repositories/waitlist-entry.repository.ts:32-48` (`create()` que devolve `already-joined`); `apps/api/proxy.ts:110-111`, `:124` (POST de `/waitlist` e `/waitlist/leave` no limite estrito) |
| E-mail de confirmação com link para sair; ao sair, o registro é apagado | `apps/api/app/(routes)/waitlist/route.ts:64-71` (envio depois da resposta, só para e-mail novo); `apps/api/(shared)/lib/waitlist.ts:37-40` (link `/<idioma>/waitlist/leave?token=`), `:51-66`; `packages/email/templates/waitlist-confirmation.tsx:51`; `apps/api/app/(routes)/waitlist/leave/route.ts:11-23`; `waitlist-entry.repository.ts:54-66` (busca pelo hash do token e `purge`); página `apps/web/app/[locale]/waitlist/leave/` |
| O envio bem-sucedido dispara o evento de lead sem dado pessoal | `apps/web/app/[locale]/components/waitlist/waitlist-form-client.tsx:81` (`generate_lead` com `{ form: "waitlist" }`) |
| Home do admin mostra o total e os últimos 7 dias; exportação em CSV | `apps/api/app/(routes)/waitlist/summary/route.ts:5-6` e `apps/api/app/(routes)/waitlist/export/route.ts:4`, ambas com `requireAdminApi`; `waitlist-entry.repository.ts:69-88` (contagens e lista ordenada por `createdAt`); `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/AdminHomeClient.tsx:91`; `.../(components)/WaitlistSection.tsx:37-79`; `.../(hooks)/useWaitlistExport.tsx:11-44`; SDK em `packages/sdk/src/actions/waitlist/action.ts:20-56`, registrado em `packages/sdk/src/client/index.ts:45` |
| `FORKING.md` explica o Payment Link da Stripe para pré-venda | `docs/FORKING.md:622-641` ("Ligar a lista de espera"), variável na tabela em `:534` |
| ROPA com a entrada da lista de espera, base legal, campos, retenção e regra de apagar no lançamento ou na desistência | `docs/ROPA.md:211-224` (registro 13) |

**Placar do `/test`:** 23 critérios aprovados, nenhum reprovado, 4 não verificáveis neste ambiente: CSV aberto no
Excel ou no Numbers (os bytes foram conferidos: BOM, CRLF e a neutralização de fórmula), admin personificando um
usuário comum, entrega real do e-mail pela Resend com clique no link e o rate limit da Arcjet. Detalhe em
[`test/criterios-aceite.md`](test/criterios-aceite.md) e [`test/report.md`](test/report.md). O `api#test:emulator` do
`pnpm test` da raiz falhou só por um emulador de outro worktree na porta 8080; a mesma suíte passou (364 testes) contra
emuladores próprios.

**Deriva.** Três diferenças, nenhuma contra o objetivo da spec:

- A spec previa "índice por data para a contagem" em infra. Não foi preciso: as contagens e a exportação usam o índice
  de campo único em `createdAt`, que o Firestore cria sozinho, e o `firestore.indexes.json` não mudou. A spec estava
  imprecisa; o restante dela continua valendo.
- O botão do header também troca o "Criar conta" pela lista de espera
  (`apps/web/app/[locale]/components/header/index.tsx:60-62`, `:238-239`). A spec citava só a home e a `/pricing`, mas
  o header é um chamado de cadastro como os outros, e o item pedia que o chamado sumisse.
- O formulário ganhou um campo-isca contra robôs (`waitlist-form-client.tsx:193`, tratado em `route.ts:44-47`), que a
  spec sugeria nos riscos sem pôr no corte.

**Pendências de infra:** [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), item 22. A variável
`NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` tem de valer `"true"` na `apps/api` e na `apps/web`, com deploy novo das duas;
o e-mail depende da Resend com domínio verificado e de `NEXT_PUBLIC_WEB_URL` na `apps/api`; o limite por IP depende de
`ARCJET_KEY`; no lançamento, a coleção `waitlistEntry` é exportada e apagada. O envio real do e-mail ainda não rodou em
nenhum ambiente.

**Branch:** `guilhermebittelbrunn/spec-passive-income-systems`. **PR:** #96, mergeada em 2026-12-17 como `39ea92b`, CI verde nos seis jobs no SHA de merge (`gh run 50060554069`).

---
topic: end-user-experience-gaps
question: Que funcionalidades sentidas pela pessoa usuária final de um MVP ainda faltam ao core e têm sustentação de mercado, depois de 46 specs entregues?
lens: produto
panel: [next-forge, makerkit, supastarter, shipfast, open-saas, nextjs-saas-starter, saas-ui]
reference: [clerk, better-auth, nextjs-docs, nngroup, mdn, shadcn-ui, google-workspace]
collected: 2026-11-29
revalidate_after: 2027-05-29
confidence: média
---

# Lacunas de experiência da pessoa usuária final

## Resposta curta

Os starters do painel quase não entregam funcionalidade de produto além de auth, cobrança, organizações e
notificações, e o core já tem as quatro. O que resta com sustentação vem menos de prevalência entre starters e mais de
dois outros tipos de fonte: provedores de autenticação que transformaram um detalhe em padrão (o selo "último método
usado" do Clerk e do Better Auth) e guias de interface com recomendação explícita (desfazer em vez de confirmar, na
NN/g; aviso de alterações não salvas, no MDN e na documentação do Next.js). Uma referência do painel, o
`nextjs/saas-starter` da Vercel, mostra à própria pessoa o histórico das ações dela.

Esta nota não muda as medições da [`saas-starter-feature-benchmark.md`](saas-starter-feature-benchmark.md); ela cobre
temas que aquela nota não mediu.

## Prevalência

Painel: next-forge, Makerkit, Supastarter, ShipFast, Open SaaS, `nextjs/saas-starter`, Saas UI. Lidos nesta rodada:
página de features da Makerkit, introdução da documentação do Supastarter, introdução da documentação do Open SaaS e
README do `nextjs/saas-starter`. next-forge, ShipFast e Saas UI não foram relidos; valem os números da nota de
benchmark.

| tema | quem entrega | fonte |
|------|--------------|-------|
| Histórico de atividade visível para a própria pessoa | 1 de 4 lidos: `nextjs/saas-starter` ("Activity logging system for any user events"; a página lista entrar, sair, trocar senha, atualizar conta, convidar e remover membro, aceitar convite) | README e `app/(dashboard)/dashboard/activity/page.tsx` do repositório |
| Selo "último método usado" no login | 0 de 4 starters; 2 de 2 provedores de referência: Clerk (no componente de login desde o changelog de 2025-09-12, ligado por padrão em aplicação nova) e Better Auth (plugin `last-login-method`) | changelog do Clerk; doc do plugin |
| Desfazer exclusão | 0 de 4 starters (eles não trazem CRUD de domínio); NN/g recomenda desfazer acima de confirmação | artigo da NN/g, revisado em 2026-08-07 |
| Aviso de alterações não salvas | 0 de 4 starters; o Next.js documenta o bloqueio de navegação com `onNavigate` (desde a 15.3.0) usando formulário com alterações como exemplo; o MDN descreve o `beforeunload` para o mesmo fim | doc do `Link`, atualizada em 2026-11-18; MDN |
| Ordenação por coluna nas listagens | 0 de 4 starters medidos; o guia de Data Table do shadcn/ui, base do design system, traz ordenação como uma das cinco seções | guia do shadcn/ui |
| Notificações de eventos da equipe | Makerkit diz que as notificações in-app funcionam para conta pessoal e de equipe; quais eventos geram notificação não foi confirmado | doc de notificações da Makerkit |
| Preferências de notificação por categoria e canal | 0 de 4 lidos mencionam | Makerkit, Supastarter, Open SaaS, `nextjs/saas-starter` |
| App instalável (PWA) | 0 de 4 lidos mencionam | idem |
| Changelog para o usuário | 1 de 4: Supastarter tem página de changelog na landing (marketing, não dentro da app) | doc do Supastarter |
| Widget de feedback | 1 de 4 como plugin pago à parte (Makerkit: "testimonials, feedback, roadmap, waitlist"); o Supastarter tem receita de como construir um, fora do produto | página de features da Makerkit; doc do Supastarter |

## O que o mercado trata como o mínimo

- No login com vários métodos, indicar qual a pessoa usou da última vez. O Clerk liga isso por padrão em aplicação
  nova e restringe o selo ao login (não ao cadastro).
- Para exclusão de rotina, oferecer desfazer em vez de pedir confirmação a cada vez. A NN/g diz que confirmação
  demais faz a pessoa clicar sem ler, e que vale "go to great lengths to provide undo".
- Avisar antes de sair de um formulário com alterações, e só enquanto houver alterações. O MDN recomenda registrar o
  `beforeunload` só nessa condição e removê-lo depois.

## O que é opcional / avançado

- Preferências de notificação por categoria e canal, digest e push. Sem e-mail não transacional no core, não há o
  que preferir.
- PWA com service worker e modo offline. O manifest basta para instalar (HTTPS + manifest, segundo o Next.js); offline
  pede Serwist ou o `useOffline` experimental.
- Histórico com IP e dispositivo. O `nextjs/saas-starter` mostra IP; no core isso esbarra numa decisão já registrada
  (IP muda a natureza jurídica do dado, Marco Civil art. 5º, VIII, ver `user-activity-tracking`).

## Obrigações e requisitos externos

- Descadastro com um clique (RFC 8058): o Google exige de quem manda mais de 5.000 mensagens por dia, e só para
  mensagens de marketing e de inscrição. Não se aplica a e-mail transacional, que é tudo o que o core envia hoje.
- Nenhuma obrigação legal encontrada para os demais temas.

## Armadilhas conhecidas

- `beforeunload` não dispara de forma confiável em celular (MDN), e o `onNavigate` do `Link` só cobre navegação
  pelo cliente no mesmo domínio: não cobre `router.push` nem o botão voltar.
- Ordenar pelo servidor no Firestore exclui documentos sem o campo ordenado e, combinado com filtro de desigualdade,
  obriga a primeira ordenação a ser no mesmo campo (doc do Firestore). Cada ordenação nova por organização pede índice
  composto.
- Desfazer depende de o registro excluído continuar recuperável por alguns segundos; exclusão definitiva não se
  desfaz.

## Custo herdado por todo fork

Zero em serviço pago e em variável obrigatória para os temas recomendados. A ordenação acrescenta índices compostos
ao `firestore.indexes.json`, que o fork publica junto com os outros.

## Fontes

- <https://makerkit.dev/features>: lista de features, plugins de feedback e roadmap, notificações em tempo real
- <https://makerkit.dev/docs/next-supabase-turbo/notifications/notifications-configuration>: sino e tempo real por
  variável; nada sobre preferências
- <https://makerkit.dev/docs/tanstack-supabase/notifications>: notificações para conta pessoal e de equipe
- <https://supastarter.dev/docs/nextjs>: changelog na landing, receita de widget de feedback, sem notificações
- <https://docs.opensaas.sh/>: features do Open SaaS, sem notificações
- <https://github.com/nextjs/saas-starter>: "Activity logging system for any user events"
- <https://github.com/nextjs/saas-starter/blob/main/app/(dashboard)/dashboard/activity/page.tsx>: os eventos que a
  página mostra
- <https://clerk.com/changelog/2025-09-12-last-used-sign-in>: selo de último método no login
- <https://clerk.com/docs/guides/development/custom-flows/authentication/last-authentication-strategy>: o mesmo em
  fluxo próprio
- <https://www.better-auth.com/docs/plugins/last-login-method>: plugin que guarda o último método em cookie ou no
  banco
- <https://www.nngroup.com/articles/confirmation-dialog/>: desfazer acima de confirmação; confirmação demais é
  ignorada
- <https://nextjs.org/docs/app/api-reference/components/link>: `onNavigate` e o exemplo de bloqueio com alterações
  não salvas
- <https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event>: uso do `beforeunload` e a falta de
  confiabilidade em celular
- <https://ui.shadcn.com/docs/components/data-table>: ordenação, filtro, visibilidade e seleção no guia de tabela
- <https://firebase.google.com/docs/firestore/query-data/order-limit-data>: limites do `orderBy`
- <https://nextjs.org/docs/app/guides/progressive-web-apps>: manifest e HTTPS bastam para instalar (atualizada em
  2026-07-30)
- <https://support.google.com/a/answer/81126?hl=en>: descadastro com um clique só para remetente em massa e mensagem
  de marketing

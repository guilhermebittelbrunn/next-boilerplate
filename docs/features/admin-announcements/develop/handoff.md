# Handoff: avisos do admin no painel

O blueprint do plano está implementado e commitado. A correção do D1 (seção abaixo) está no working tree,
sem commit. O `/develop` não abriu o app em browser: o comportamento de tela que ele não mediu está na lista
"A verificar no `/test`".

## Correção do D1: aviso fechado que reaparecia

`AnnouncementBanner.tsx` passou a ler o cookie ao renderizar, com `useSyncExternalStore`, e não desenha a
faixa se a `dismissKey` já estiver lá. Na hidratação vale o valor do servidor (`false`), e a releitura
acontece em seguida. Num mount só no cliente, o cookie é lido já no primeiro render. Troca de `dismissKey`
sem remontar também consulta o cookie de novo. O estado "fechado" do clique continua igual, com o foco em
"Aviso fechado"; a faixa escondida pelo cookie não mostra essa confirmação nem move o foco.

A sugestão do QA era um `useLayoutEffect`. A leitura durante o render dispensa o estado extra e não precisa
ser refeita quando a chave muda.

| Afirmação | Instrumento |
|---|---|
| Montar com a chave no cookie não desenha a região nem a confirmação | `announcementBanner.test.tsx`, "stays closed when it mounts again with the same props" |
| Hidratar o HTML do servidor com o cookie gravado não gera erro recuperável e remove a faixa | mesmo arquivo, "hydrates the server markup before honouring the cookie" (`renderToString` + `hydrate`) |
| Os dois testes falham sem a correção | `vitest run` do arquivo antes da mudança: 2 falhas, 9 passando; depois: 11 passando |
| O foco após fechar pelo botão não mudou | mesmo arquivo, "closing writes the cookie and moves focus to the confirmation" |

Sem teste: a troca de `dismissKey` sem remontar (o layout já passa `key={announcement.dismissKey}`) e o botão
voltar no navegador. Gates desta rodada: `pnpm --filter app typecheck` sem erro, `pnpm --filter app test`
com 228 arquivos e 2047 testes, `pnpm check` sem erro em 1565 arquivos.

## Blueprint e arquivos

| Item | Arquivos |
|---|---|
| 10.1 contrato | `packages/sdk/src/types/announcement/{announcement,index}.ts`, `actions/announcement/action.ts`, `client/index.ts`, `types/index.ts`, `types/audit/audit.ts` |
| 10.2 link | `packages/shared/utils/helpers/linkTarget.ts` e `index.ts`; `__tests__/linkTarget.test.ts` |
| 10.3 persistência | `apps/api/(shared)/{mappers/announcement.mapper,repositories/announcement.repository,validation/announcement.schema,lib/announcement-status}.ts` |
| 10.3 aviso no ar | `lib/active-announcement.ts`, `lib/active-announcement-cache.ts`, `app/(routes)/announcements/active/route.ts` |
| 10.3 gestão | `lib/announcement-write.ts`, `app/(routes)/announcements/{route,[id]/route,[id]/end/route}.ts`, `lib/audit-level.ts` |
| 10.4 faixa | `apps/app/lib/server/activeAnnouncement.ts`, `shared/lib/dismissedAnnouncements.ts`, `shared/components/announcements/AnnouncementBanner.tsx`, layout comum |
| 10.5 admin | `(admin)/admin/(pages)/announcements/**`, `paths.ts`, `routes.tsx`, `panelTitles.ts`, `queryKeys.ts`, `pagination.ts` |
| 10.6 i18n | `pages/admin/{announcements,index,routes/index,auditTrail}.ts`, `pages/common/account.ts`, `shared/{announcement,index}.ts`, `packages/shared/utils.ts`, `web/pages/legal/index.ts` |
| 10.7 documentos | `README.md`, `docs/{SECURITY,PRE-PRODUCTION,SUBPROCESSORS,ROPA,GLOSSARY}.md` |

## Contrato

`apiClient.announcement.{list,findById,create,update,end,active}`. Só `active` tem timeout (1 s). Consomem: as
telas do admin (as cinco primeiras) e `resolveActiveAnnouncement` (`active`). Os enums `AuditAction` (+3) e
`AuditTargetType` (+1) cresceram.

Códigos novos, com entrada em `apiErrors` nos três idiomas: `ANNOUNCEMENT_NOT_FOUND` (404),
`ANNOUNCEMENT_ENDED` (409), `ANNOUNCEMENT_WINDOW_INVALID` (400).

## Desvios do plano

- `lib/announcement-write.ts` não estava na árvore: junta as recusas 404, 409 e de janela e o par
  "limpar cache + gravar na trilha" das três rotas de escrita.
- A API aceita `messages` sem alguma chave de idioma: no `POST` vira `null`, no `PUT` mantém o valor.
- Na edição, o formulário reenvia o `defaultLocale` gravado no aviso, não o padrão atual do fork. Com o
  padrão trocado, reenviar o novo poderia ser recusado por falta de texto naquele idioma.
- O aviso encerrado ganhou o botão "Voltar" (`showGoBack`), porque sem o `Footer` a tela ficava sem saída
  além do breadcrumb.
- `docs/SECURITY.md`: além de recontar (82 rotas, 57 com guard, 25 sem, medidos com os comandos do próprio
  texto), a tabela ganhou as quatro rotas públicas que faltavam (lista de espera ×2, descadastro, cron).
- Em `themeContrast.test.ts` entraram os pares `warning` sobre `card` nos dois temas; passam.

## Atalhos deliberados

- "Encerrar" usa o item destrutivo do `ActionsMenu`: ícone de lixeira e confirmação "Sim / Não". Trocar se o
  componente ganhar ícone configurável.
- O formulário não avisa sobre alterações não salvas, como o de usuários do admin.
- Uma aba aberta só conhece aviso novo ao recarregar (previsto no plano).
- O relógio do cache é por processo: outra instância pode servir a versão anterior por até 30 s.

## Componente novo (`hallmark`, escopo de componente)

Escolhas: `Alert` do design system com `role="region"`; ícone e palavra do nível, `text-warning` só neles; texto
em `text-foreground`, que é o elemento que vence; link com rótulo fixo; fechar `ghost` de 36 px no canto;
nenhuma animação; `docs/DESIGN.md` como sistema, sem tema, scaffold, carimbo ou log.

`sloplint` (estático): faixa com `--scope component` e os 14 `.tsx` do admin com `--scope app`, cada rodada com
1 `FAIL` (26a, sem `focus-visible`) e 2 `REFLEX` (26b, sem `:active`/`:disabled`). Dispensados: o mesmo trio
sai em `EmailNotVerifiedNotice`, `LoadErrorState` e `UsersListClient`, que já estão em produção, e o anel vem
do `globals.css` e dos componentes do design system. O link da faixa recebeu classes `focus-visible` mesmo
assim; o lint continuou acusando, então ele não lê essa variante do Tailwind.

## Skills de design

| Skill | O que mudou ou por que ficou de fora |
|---|---|
| `hallmark` | escolhas acima; anel de foco explícito no link |
| `web-design-guidelines` | campo de link com `autoComplete="off"` e `spellCheck={false}` |
| `break-ui` | só análise estática, sem o alternador de dados: texto de 200 caracteres sem espaço (`overflow-wrap:anywhere` na faixa e na tabela) e prazo além do limite do `setTimeout` (coberto por teste) |
| `emil-design-eng` | `pressable` no link e no fechar; nenhuma animação |
| `anti-ui-slop` | estados da lista e do formulário conforme o plano; sem mudança extra; sem consulta à Uizze |
| `thinkui-anti-slop` | gate abaixo; sem chave, evidência pulada |
| `design-taste-frontend-v1` | só a seção de "tells" proibidos, lida; nada a mudar (os ícones seguem `lucide-react`, do contrato) |
| `frontend-design`, `ui-ux-pro-max` | puladas: a direção já estava fechada no plano e no contrato |
| skills de movimento | puladas: não há animação no diff |
| `ask-sonner`, `pick-ui-library` | puladas: toast só por `useAlert()`, nenhuma biblioteca nova |
| `mobile-native` | não rodada: nenhum gesto ou layout de viewport novo; alvo de toque e teclado a conferir no `/test` |

Gate: (1) específico: o aviso segue o idioma e o nível do produto, mas o visual é o do painel; (2) evidência:
passo pulado; (3) estados: implementados, não vistos; (4) conteúdo: nenhum dado de exemplo no markup;
(5) hierarquia: o texto do aviso na faixa, a tabela na lista; (6) limites: nada foi renderizado.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test` | 30/30 tarefas; api 2891, app 2037, web 502, design-system 313, shared 149, i18n 74, sdk 41 testes |
| `pnpm check` | sem erros |

Na primeira rodada completa, um teste de `apps/web` falhou (1 de 502) com tudo rodando em paralelo; sozinho e
na rodada seguinte passou. O nome do teste não ficou no log. `pnpm test:emulator` não rodou: regras e índices
não mudaram. Nenhum servidor foi iniciado.

## A verificar no `/test`

Fluxos F1 a F11, temas, larguras, idiomas e arranjos da seção 8 do plano. O que só a tela ou o Firestore real
respondem:

1. A consulta `where endsAt > agora` + `orderBy endsAt` acha o aviso criado pela interface (datas gravadas como
   `Date`). Repro: publicar e recarregar o painel comum em até 30 s.
2. A faixa vem no HTML do servidor, em `split` e `single`, sem salto. Repro: `curl` da home com o cookie de
   sessão, procurando o texto.
3. Fechar pelo teclado: foco em "Aviso fechado", sem voltar ao recarregar, navegar, trocar idioma ou usar o
   botão voltar. O botão voltar depois de trocar de idioma (D1) não foi medido no browser. Repro: os passos do
   D1 no `test/report.md`, em `split` e `single`, olhando também se a faixa pisca antes de sumir.
4. Personificação: o admin vê o aviso da pessoa. Só a montagem dos cabeçalhos tem teste.
5. API fora do ar e API lenta: o painel abre em até 1 s a mais, sem aviso e sem erro sobre ele.
6. Formulário: hora e data lado a lado, calendário, dica de fuso, erro de janela sob a data de fim, clique duplo
   em salvar, aviso encerrado inteiro desabilitado (`fieldset`), id inexistente.
7. Lista: confirmação de encerrar, foco depois de a linha perder o menu, "carregar mais" acima de 20, vazio
   com botão de criar, 390 px.
8. Trilha em `/admin/audit` e na atividade da conta, sem texto nem link do aviso.
9. Contraste e botão de 36 px no celular; `impeccable audit` na home com faixa, na lista e no formulário.

## Lacunas de teste

- Sem teste de componente para a lista, o formulário e a tela de edição.
- A consulta do repositório não tem teste contra o emulador.

## Pendências

Nenhuma de infra: sem variável, índice, regra ou serviço. O `CHANGELOG.md` fica para o `/spec --close`. Se
`feat/runtime-feature-flags` ou `feat/background-job-queue` entrarem antes, some as ações em
`SENSITIVE_ACTION_COUNT`.

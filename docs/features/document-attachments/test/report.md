# Anexos de documentos: relatório de QA

23/12/2026, branch `feat/document-attachments`. Resultado: nenhum defeito P0 ou P1 e nenhum critério reprovado. 17
critérios verificados e 8 não verificados, a maior parte por depender de bucket real. A lista está em
[`criterios-aceite.md`](criterios-aceite.md).

## Testes

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test` (sem `--force`) | 30/30. api 2902, app 2019, web 502, design-system 322, auth 282, email 260, shared 128, sdk 45 |
| Suíte de emulador da api, portas próprias | 20 arquivos, 420 testes |
| `pnpm --filter @repo/internationalization test` | 74 |
| `pnpm check` | 1543 arquivos, sem erro |
| `pnpm test` (root) | **rc=1** por ambiente: `api#test:emulator` recusa rodar porque há um Firestore de outro worktree na 8080 sem Storage |

O `pnpm test` do root não passa nesta máquina enquanto a 8080 estiver ocupada. As duas metades dele passaram separadas:
`turbo run test` e a suíte de emulador com uma configuração temporária, já apagada.

### Testes criados

| Arquivo | O que prova |
|---|---|
| `apps/api/__tests__/attachmentsLib.test.ts` | cópia que some depois do 412 vira `ATTACHMENT_UPLOAD_FAILED` |
| `apps/api/__tests__/attachmentRoutes.test.ts` | saldo de crédito insuficiente apaga o que a requisição criou |
| `apps/api/__tests__/attachments.emulator.test.ts` | `updateWithAttachments` não toca registro de outra organização nem excluído |
| `apps/app/__tests__/entityAttachmentsForm.test.tsx` | campo travado durante a criação |
| `packages/design-system/__tests__/attachmentsInput.test.tsx` | `$&` no nome não quebra o nome acessível |

Só o teste de emulador é da faixa cara: ele prova o predicado dentro da transação real, que a rota com repositório
simulado não alcança.

### Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| Cópia que some (achado 1), `$&` (achado 3), campo travado (achado 2) | fechadas |
| `updateWithAttachments` de outra organização ou excluído | fechada |
| Crédito insuficiente no `POST /entities` | fechada |
| Exportação com anexos | medida no app (200, nome e tipo presentes); continua sem teste automatizado |
| `runAccountErasure` com anexo pendente | aberta. A varredura por prefixo passa no emulador |
| E2E Playwright | fora de escopo, como no plano |

## Lista "Verificar no /test"

| # | Item | Veredito |
|---|---|---|
| 1 | PDF grande, JPEG com GPS, PNG; salvar, reabrir, baixar | confirmado. PDF de 6 MB; o JPEG no Storage não tem o marcador de GPS |
| 2 | `POST` ao bucket sem `Authorization`/`x-*`, sem bloqueio de CSP | confirmado no emulador. Só `Accept`; campos `key`, `Content-Type`, `success_action_status`, `file`; nenhuma violação de CSP. O caminho do bucket real 🔒 |
| 3 | Baixar com formulário sujo | confirmado. Sem diálogo, nome preservado, aba aberta no Chromium. Safari 🔒 |
| 4 | Remover um, acrescentar outro | confirmado na listagem do emulador |
| 5 | Refetch não descarta alteração | confirmado com ressalva: disparei `focus` e `visibilitychange` e o valor ficou, mas não conferi se saiu um `GET`. O teste jsdom cobre o refetch. Salvar voltou à lista sem aviso |
| 6 | Recusas em 3 idiomas, 12 de uma vez | confirmado. O limite foi medido com 9 e depois 4 (entrou 1, ficaram 3 de fora), em pt-br |
| 7 | Outra organização | confirmado: 404 no `GET` e no `PUT` do registro alheio, 400 `ATTACHMENT_INVALID` ao ligar o id alheio |
| 8 | Rede lenta e Enter repetido | confirmado: um `POST`, campo, remover e salvar travados. Atraso simulado de 3 s |
| 9 | Décimo arquivo pelo teclado | parcial. `document.activeElement` vira `body` quando o botão desabilita, mas o Tab seguinte vai para a primeira linha, sem voltar ao topo |
| 10 | Arraste, cancelar, offline | confirmado. Sem piscar ao passar pelo filho, soltar fora não navega, cancelar libera Salvar, repetir funciona |
| 11 | Personificação e sem bucket | confirmado (números nos critérios) |
| 12 | Leitor de tela | a região `aria-live` recebe um texto de início com as recusas e um por arquivo concluído. Leitor real 🔒 |
| 13 | 390 e 1440 px, temas, idiomas, pior caso | confirmado. Overflow 0, botões de 44 px com toque emulado, nome de 200 caracteres truncado |
| 14 | Salvar 10 anexos | cerca de 1,7 s no emulador. Bucket real 🔒 |

**🔒 só em bucket real:** recusa por tamanho e por policy vencida ou alterada, CORS, 412 na segunda cópia, nome original
no download, expiração do `.pending`, Safari e Firefox, tempo da conferência contra os 60 s.

## Auditoria das telas (`impeccable`, roteiro de `audit`)

Segui o `reference/audit.md` e medi no navegador. O detector rodou sobre os quatro `.tsx` do diff e devolveu `[]`. Não
rodei `critique`, o `sloplint` renderizado (as telas exigem login) nem as skills de animação (o diff não cria movimento).

| Dimensão | Criação e edição |
|---|---|
| Acessibilidade | 3 de 4 (foco no limite) |
| Performance | 4 de 4 |
| Tema | 4 de 4 |
| Responsivo | 4 de 4 |
| Integridade | 4 de 4 |

Contraste medido, claro / escuro: dica 6,02 / 7,32; erro 6,38 / 6,28; tamanho 6,02 / 7,32; borda tracejada 3,37 / 3,29.
A barra de progresso tem `aria-label` e `aria-valuenow`. Quem vence a tela continua sendo o botão Salvar, o único
preenchido; a área de anexos usa borda tracejada e botão `outline`.

**P0 e P1:** nenhum.

### Sugestões de design (não bloqueiam)

1. P3. Arquivo recusado pelo servidor por conteúdo (`.exe` como `.pdf`) oferece "Tentar de novo", que sempre vai falhar
   (`packages/design-system/components/ui/attachments-input.tsx`, o `catch` de `send` marca `refused: false`).
2. P3. Ao anexar o décimo arquivo pelo teclado, o foco sai do botão desabilitado para o `body`.
3. P3. Com `prefers-reduced-motion`, o indicador da barra ainda declara transição de 240 ms em `transform`. O `Progress`
   já existia.

### Observação sem causa confirmada

Arquivo entregue ao campo no instante em que a página termina de carregar respondeu 401 ("Sessão inválida ou expirada")
em 4 de 4 recargas automatizadas. Esperando 3 s, não aconteceu. Minha hipótese é que o pedido sai antes de o Firebase
restaurar a sessão no cliente, o que valeria também para a foto; não investiguei nem testei o "Tentar de novo" nesse
caso. Com o seletor de arquivos nativo é difícil uma pessoa chegar nessa janela.

## Evidências

Prints em `test/e2e/` (ignorados pelo git). Enviei 8 ao board: criação com erro e edição, claro e escuro; edição em
390 px, claro e escuro; arraste e personificação em claro.

## Ambiente

- Subi: emuladores de Auth (9299), Firestore (8285, websocket 9250) e Storage (9399), hub 4600, logging 4700, com config
  temporária fora do repo; `api` na 3302 e `app` na 3300, reiniciados uma vez sem Storage e outra com ele.
- Reutilizei: nada. Não toquei no processo da 8080 nem nos emuladores de outros worktrees que já estavam na máquina.
- Derrubei: tudo o que subi, por PID ou pela porta que abri. As portas 3300, 3302, 9299, 8285, 9399, 4600, 4700 e 9250
  ficaram livres.
- Dados: contas do seed do emulador, apagadas junto com ele. Nada em projeto Firebase real.

## Cross-check

`apps/web` não muda. Admin sem personificação não tem a tela de `entity`. Modo `simple` não foi exercitado; o campo não
depende do modo. Members ligado, `subscription`.

## Follow-ups

- Passar a lista de bucket real (`docs/PRE-PRODUCTION.md` §6) antes de um fork aceitar documento de cliente.
- Configurar CORS e `storage.lifecycle.json` em cada ambiente.
- Automatizar exportação e expurgo de conta com anexos.
- Avaliar as três sugestões P3 e o 401 na carga da página.
- O fechamento da spec continua pendente, e ela não está no `BACKLOG.md`.

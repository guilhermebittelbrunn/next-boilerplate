# Critérios de Aceite (Checklist)

Feature: `admin-user-view-shortcut`. O status de cada item, com o meio que o comprovou, está em
[`report.md`](report.md) §2. Os critérios valem para `NEXT_PUBLIC_APP_LAYOUT=split` e `=single`.

- [ ] **"Ver conta" aparece só em linhas de usuário comum**
  Na lista `/admin/users`, o menu de ações de toda linha com tipo "Usuário" mostra, nesta ordem, "Editar", "Ver
  conta", um separador e "Arquivar". A linha do próprio admin logado mostra só "Editar". A linha de outro
  administrador mostra "Editar", o separador e "Arquivar", sem "Ver conta". A regra depende só do tipo da linha e
  vale no primeiro render, sem esperar request.

- [ ] **Usuário desativado mostra a ação e o atalho funciona**
  Uma linha comum com o switch "Ativo" desligado continua com "Ver conta". O atalho abre a área da pessoa sem erro,
  com os dados dela, porque a API só recusa alvo admin e alvo arquivado. Quem ainda não confirmou o e-mail segue a
  mesma regra, já que o guard dispensa essa exigência quando o admin personifica.

- [ ] **O atalho abre a home do usuário no `split`**
  Com a flag ausente ou `split`, escolher "Ver conta" leva a `/{locale}` (ex.: `/pt-br`) numa navegação só, sem passar
  por `/admin` de novo. Os cookies `bp:panel-request-role` e `bp:impersonate-firebase-uid` ficam com `common` e o
  `reference_id` da pessoa da linha.

- [ ] **O atalho abre a home do usuário no `single`**
  Com `NEXT_PUBLIC_APP_LAYOUT=single`, o mesmo clique leva a `/{locale}/dashboard` no mesmo host da landing, com o
  `TopNavbar` da área comum. Os cookies ficam iguais aos do `split`. A landing em `/{locale}` não é visitada no
  caminho e nenhuma requisição do navegador vai direto à porta da zona do app.

- [ ] **O seletor mostra a pessoa escolhida na chegada**
  Ao chegar, o seletor "Atuando como" (no `single`, o gatilho compacto) mostra o nome da pessoa da linha clicada antes
  de a lista de usuários do seletor responder. Sem nome de exibição mostra o e-mail; sem os dois, os 8 primeiros
  caracteres do identificador, a mesma regra que o seletor usa.

- [ ] **Estado idêntico ao do seletor**
  Entrar pelo atalho ou pelo seletor (Ambiente "Painel do usuário"/"Área do usuário" e a mesma pessoa em "Atuando
  como") produz os mesmos cookies, o mesmo nome no seletor e as mesmas telas. O cache do sujeito anterior é
  descartado nos dois caminhos, inclusive o efeito visível na lista do admin entre o clique e a chegada.

- [ ] **Somente leitura na chegada**
  Na área da pessoa, `/entities` mostra o aviso "Modo somente leitura" com "Atuando como: <pessoa>", o botão "Novo"
  desligado e os switches desligados. Uma escrita forçada pela rede (`POST /entities`, `DELETE /entities/:id`) com os
  headers da sessão volta 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, enquanto o `GET` com os mesmos headers volta
  200.

- [ ] **Acesso registrado na auditoria**
  O primeiro acesso depois do atalho grava um evento `impersonation.session` com o admin como autor e a pessoa como
  alvo, visível na tela de auditoria como "Acesso à conta de outro usuário" (nível "Sensível"). Repetir o atalho para a
  mesma pessoa dentro da mesma janela de 15 minutos não cria linha nova. A janela é alinhada ao relógio (00, 15, 30 e
  45 minutos de cada hora), então dois acessos com menos de 15 minutos de distância que atravessam a virada da janela
  geram duas linhas, o mesmo que acontece com o seletor.

- [ ] **Clique repetido não dispara duas trocas**
  O menu fecha ao escolher o item, então não há como clicar duas vezes no mesmo "Ver conta". O histórico do navegador
  ganha uma entrada só, e nenhum `router.refresh` acompanha o `push`.

- [ ] **Voltar no navegador depois do atalho**
  O botão "voltar" leva a `/admin/users`, e o layout do admin manda o admin de volta à área comum enquanto a
  impersonação estiver ativa. Recarregar `/admin/users` nesse estado devolve 307 para a home comum.

- [ ] **Alvo que deixou de ser válido**
  Se a pessoa foi arquivada ou promovida a admin em outra aba depois de a lista carregar, o clique ainda navega e a
  API responde 403 `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID`. O seletor passa ao primeiro usuário comum, pela regra
  de nunca ficar vazio, e o nome no seletor é sempre o da pessoa cujos dados estão na tela.

- [ ] **Ir ao site encerra a impersonação**
  Depois de entrar pelo atalho, "Ver o site" (`split`) ou "Voltar ao site" (`single`) apaga o alvo e devolve o admin
  ao painel admin. Voltar à lista e usar "Ver conta" de novo entra na pessoa escolhida.

- [ ] **Texto nos três idiomas**
  O item mostra "Ver conta" em pt-br, "View account" em en e "Ver cuenta" em es, lido do dicionário. O teste de
  paridade passa e nenhuma string fica solta no JSX.

- [ ] **Teclado e foco**
  Com o teclado (Tab até o gatilho da linha, Enter, seta para baixo, Enter), o atalho tem o mesmo resultado do
  clique. O item focado ganha o fundo de destaque do `DropdownMenuItem`. Sob `prefers-reduced-motion` o menu perde
  escala e deslocamento e fica só o fade de opacidade.

- [ ] **Tema e responsivo**
  Em claro e escuro, a 1440 px e a 390 px, o item tem ícone e texto legíveis (texto acima de 4,5:1, ícone acima de
  3:1), sem corte, e o menu abre ancorado no gatilho da linha, sem rolagem horizontal da página. A home de chegada não
  quebra com nome de exibição longo no seletor, nos dois modos.

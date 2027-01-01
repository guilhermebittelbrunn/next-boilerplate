---
id: account-switch-tab-sync
title: Atualizar as outras abas quando a pessoa sai ou troca de conta
status: proposed
value: médio
effort: P
audience: produto
area: [packages/auth, packages/internationalization, apps/app]
mode: ambos
depends_on: []
contends_on: [packages/auth/provider.tsx, apps/app/shared/providers/AuthRequestPanelContext.tsx]
feature: "-"
updated: 2027-01-01
---

# Atualizar as outras abas quando a pessoa sai ou troca de conta

> **Resumo**
> - **O quê:** quando a conta muda em uma aba do painel, as outras descartam os dados da conta anterior e recarregam
>   com a atual, ou voltam ao login.
> - **Por quê:** hoje a aba antiga mantém na tela os dados de quem saiu. Se outra pessoa entrou, a API recusa toda ação
>   feita nessa aba, sem explicação útil.
> - **Status:** `proposed` · valor médio · esforço P · produto
> - **Próximo passo:** aguardando triagem

## Problema

Num computador compartilhado, a pessoa A deixa duas abas abertas e sai em uma delas. A outra continua mostrando as
listas, o saldo e os dados de A. Se a pessoa B entra no mesmo navegador, a aba esquecida ainda exibe o que era de A, e
cada clique termina em erro de permissão. O mesmo ocorre com quem alterna entre a conta pessoal e a de trabalho.

## O que já existe no repo

- Ao sair, a própria aba limpa o cache. O comentário no código diz o motivo: a próxima pessoa não pode ver os dados da
  anterior (`packages/auth/provider.tsx:634`). A limpeza (`packages/auth/provider.tsx:636`) vale só para essa aba.
- O ouvinte de sessão (`packages/auth/provider.tsx:469`) troca o usuário a cada aviso do Firebase
  (`packages/auth/provider.tsx:473`), sem comparar com o anterior e sem limpar o cache. Numa aba que já teve sessão, a
  perda dela apenas zera o token (`packages/auth/provider.tsx:453-455`): a tela fica onde está.
- O identificador enviado à API vem da primeira carga da página
  (`apps/app/shared/providers/AuthRequestPanelContext.tsx:127`), enquanto o token acompanha a conta atual (`:146`).
- A API compara os dois e responde 403 `AUTH_REQUEST_USER_ID_MISMATCH`
  (`apps/api/(shared)/lib/auth-request-context.ts:103-106`). Por isso nada é gravado na conta errada: o defeito é de
  exibição e de uso. O texto que a pessoa lê é "Contexto da requisição inválido."
  (`packages/internationalization/translations/packages/shared/utils.ts:12`).
- A troca de pessoa na impersonação já descarta os dados anteriores e recarrega a tela
  (`apps/app/shared/providers/AuthRequestPanelContext.tsx:188`). Ela muda o alvo no painel, e o usuário do Firebase
  continua sendo o admin.
- Sessão expirada ou encerrada pelo servidor já avisa e leva ao login com o caminho de volta
  (`packages/auth/provider.tsx:382-398`).
- Quem chega ao login do painel já com sessão é levado à área autenticada
  (`apps/app/shared/hooks/useSignedInRedirect.ts:60`).
- **Lacuna:** nenhuma aba reage quando a conta muda em outra. Uma busca por `BroadcastChannel` e por ouvinte de
  `storage` em `apps/` e `packages/` não encontra nada.

O cenário foi deduzido da leitura do código, reconferida em 2027-01-01. Ninguém o reproduziu em navegador ainda.

## Evidência de mercado

- **Prevalência:** não medida.
- **Fontes** (consultadas em 2026-12-24):
  - [Firebase, persistência do estado de autenticação](https://firebase.google.com/docs/auth/web/auth-state-persistence):
    na persistência `local`, a entrada feita em uma aba é detectada e sincronizada em todas. O provedor já entrega o
    aviso; falta o app agir.

## Proposta — corte de MVP

- [ ] Se a conta atual muda de uma pessoa para outra, a aba descarta os dados em cache e recarrega a página inteira da
      área autenticada com a nova conta.
- [ ] Se a sessão acaba em outra aba do painel, esta vai para o login e guarda o caminho de volta quando for seguro.
- [ ] Renovação de token da mesma conta não limpa nada nem recarrega.
- [ ] A impersonação do admin em uma aba não é confundida com troca de conta.
- [ ] A pessoa vê uma mensagem curta explicando por que a tela mudou, nos três idiomas.

A recarga é da página inteira porque o identificador enviado à API nasce no servidor. Atualizar só os dados deixaria o
identificador antigo na aba, e a API continuaria recusando.

### Fora do corte

- Várias contas ativas ao mesmo tempo no navegador.
- Preservar formulário não salvo de quem saiu: os dados são da conta anterior.
- Derrubar sessões em outros dispositivos, que já existe na tela de sessões.
- Sincronizar tema ou idioma entre abas.
- Reagir na hora à saída feita pelo cabeçalho da landing. Ela apaga o cookie pelo servidor sem carregar o Firebase
  (`apps/web/shared/lib/landingSession.ts:31`), então a aba do painel não recebe o aviso e segue o caminho atual de
  sessão encerrada. Cobrir isso pede outro mecanismo, ainda mais com landing e painel em domínios diferentes.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum; a recusa atual continua como proteção |
| `apps/app` | reação à troca de conta e à perda de sessão na área autenticada |
| `apps/web` | sem tela nova; conferir que o login e o cadastro da landing, que usam o mesmo provedor de sessão, não entram em laço de recarga |
| `packages/*` | `auth` detecta a troca; `internationalization` recebe a mensagem |
| Infra/env | nenhuma |

## Riscos e trade-offs

- O estado de sessão passa por um instante vazio enquanto a página carrega. Tratar esse instante como saída mandaria
  gente logada para o login. É o principal cuidado da implementação.
- Quem sai encerra a sessão no Firebase primeiro e só depois apaga o cookie compartilhado
  (`packages/auth/provider.tsx:629-633`). Uma aba que já teve sessão não tenta recuperá-la pelo cookie, mas uma página
  recém-carregada tenta (`packages/auth/provider.tsx:457-458`). Se a outra aba recarregar nesse intervalo, pode readotar
  a sessão de quem acabou de sair. O teste precisa medir isso com duas abas.
- Pela leitura, o Firebase troca de usuário antes de o cookie da nova conta existir
  (`packages/auth/provider.tsx:498-505`), e a conta com verificação em duas etapas fica nesse estado até o código ser
  aceito. Recarregar a outra aba cedo demais a mandaria ao login ou à tela do código.
- O caminho de volta guardado é da conta anterior. Se outra pessoa entrar, pode apontar para um registro que ela não
  pode ver.
- Recarregar descarta o formulário aberto na aba antiga. Como a API já recusaria o envio, não há perda nova.
- Sessão encerrada pelo servidor, e não por outra aba, segue o caminho atual e precisa continuar funcionando, sem
  mensagem duplicada.

## Sinais de pronto

- Com duas abas do painel abertas, sair em uma leva a outra ao login sem nenhum dado da conta anterior na tela.
- Entrar com a conta B em uma aba faz a aba que era de A mostrar os dados de B, e a primeira ação funciona. Vale também
  quando B usa verificação em duas etapas.
- A aba que saiu não volta sozinha para a conta anterior.
- Um teste prova que a renovação de token da mesma conta não limpa o cache.
- A impersonação continua funcionando com duas abas abertas.

## Perguntas em aberto

Nenhuma.

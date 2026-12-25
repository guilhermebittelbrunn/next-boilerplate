# Critérios de aceite: ai-provider-toolkit

Status: ✅ verificado · ❌ falhou · 🔒 não verificável sem infra externa ou fora do alcance desta rodada.

## Critérios

**✅ 1. Sem as variáveis, o recurso fica desligado**
Sem `AI_API_KEY` e `AI_MODEL`, o playground não mostra a seção "Geração com IA" nem o item na navegação dele, o `GET /ai/generations` responde `{ enabled: false }` e o `POST` responde 503 `AI_NOT_CONFIGURED`. Meio: API e navegador.

**✅ 2. Com as variáveis, o exemplo aparece**
O playground mostra a seção no fim da página e o grupo "Integrações" na navegação. Meio: navegador.

**✅ 3. A resposta chega aos poucos**
O texto cresce na tela enquanto o provedor envia, o campo fica desabilitado e o botão vira "Parar geração". Ao fim, o leitor de tela recebe "Resposta concluída.". Meio: navegador.

**✅ 4. Parar antes do primeiro texto não cobra**
O extrato fica com um débito e uma devolução, o saldo volta ao valor anterior e a conexão com o provedor fecha. Meio: API em `next start`.

**✅ 5. Parar no meio mantém o débito**
Fica um débito sem devolução, o provedor é cortado, o texto recebido continua na tela com "Geração interrompida por você." e o foco permanece no botão. Meio: API e navegador.

**✅ 6. Sem saldo, nada é consumido**
A API responde 402 `CREDITS_INSUFFICIENT`, o provedor não é chamado, o teto diário não conta a tentativa e a tela oferece "Comprar créditos" apontando para `/{idioma}/account?tab=billing`. Meio: API, navegador e teste de rota.

**✅ 7. Duas requisições com saldo para uma**
Uma responde 200 e a outra 402, o saldo termina em 0 e o provedor recebe uma chamada. A recusada conta no teto diário (ver `report.md`). Meio: API.

**✅ 8. Teto diário**
Com `AI_DAILY_LIMIT=2`, a terceira geração responde 429 `AI_DAILY_LIMIT_REACHED` com `Retry-After` até o próximo dia UTC e não debita. Meio: API.

**🔒 9. Mensagem do teto diário na tela**
A mensagem existe nos três idiomas (paridade testada), mas nenhuma passada de navegador a exibiu.

**✅ 10. Falha antes do primeiro texto devolve o crédito**
Erro 500 do provedor e filtro de conteúdo antes do texto respondem 503 `AI_PROVIDER_FAILED` com débito devolvido. Meio: API e navegador.

**✅ 11. Falha depois do texto avisa e mantém o que chegou**
Queda de conexão e filtro no meio mostram "A resposta foi interrompida antes do fim", preservam o texto e mantêm o débito. Meio: API e navegador.

**✅ 12. Fim de resposta tratado conforme o provedor**
Cauda perdida depois do `finish_reason` conta como concluída, corte por tamanho mostra "Resposta cortada no limite de tamanho." e resposta sem `usage` conclui normalmente. Meio: API e navegador.

**✅ 13. Prazo de 60 segundos**
Vencido o prazo, antes ou depois do primeiro texto, a geração encerra com `status=timeout` no log. Meio: teste unitário.

**✅ 14. Validação da entrada**
Texto só com espaços ou com mais de 4000 caracteres responde 400 `VALIDATION_FAILED`. Meio: API e testes de rota e de componente.

**✅ 15. Autorização**
Sem token a API responde 401; admin fora do contexto recebe 403; admin personificando vê o botão desabilitado, a nota de somente leitura, e o `POST` responde 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` sem chamar o provedor. O perfil que paga vem do guard, nunca do corpo. Meio: API, navegador e teste de rota.

**✅ 16. Nada sensível no log**
O texto da pessoa, o corpo de erro do provedor e a chave não aparecem no stdout da API. Meio: API com marcador.

**✅ 17. Cliques repetidos não geram cobrança extra**
Duplo clique em Gerar dispara uma requisição. Um clique 100 ms depois do fim não apaga a resposta nem dispara outra; depois de 500 ms, gera. Meio: navegador e teste de hook.

**✅ 18. Sair da tela fecha a conexão**
Navegar pelo app ou recarregar durante a geração encerra a conexão com o provedor. Meio: navegador.

**✅ 19. Três idiomas**
pt-br, en e es exibem rótulos e erros traduzidos, sem chave crua. Meio: navegador e teste de paridade.

**✅ 20. Claro, escuro e 390 px**
Sem rolagem horizontal, inclusive com uma palavra de 500 caracteres; texto da área de resposta com contraste entre 5,6:1 e 16,6:1; campo com fonte de 16 px no celular. Meio: navegador.

**✅ 21. Teclado**
Tab leva do campo ao botão, com anel de foco visível, e o foco não se perde na troca entre Gerar e Parar. Meio: navegador.

**✅ 22. Build com e sem IA**
`next build` da API passa nos dois casos. Meio: comando.

**✅ 23. Exclusão de conta apaga o contador**
`aiUsage` sai depois do perfil, e uma falha nele não impede o expurgo do perfil. Meio: testes unitários e de emulador.

**🔒 24. Firefox e Safari**
Só Chrome foi medido.

**🔒 25. Leitor de tela real**
O texto anunciado foi lido no DOM; nenhum leitor foi usado.

**🔒 26. Saldo exibido logo após parar**
O playground não mostra saldo. A invalidação da consulta está coberta por teste de hook e o saldo gravado foi conferido no emulador.

**🔒 27. Cancelamento na Vercel**
Exige deploy de preview (`docs/PRE-PRODUCTION.md`, item 26).

**🔒 28. Provedor real**
Todas as chamadas foram a um provedor falso local.

**🔒 29. Limite de requisições do Arcjet**
Exige `ARCJET_KEY`.

## Roteiro de teste manual

Pré-requisitos: emuladores com seed (`pnpm emulators` e `pnpm seed`), um provedor que fale Chat Completions em SSE em `localhost`, a API com `AI_API_KEY`, `AI_MODEL` e `AI_BASE_URL`, e o app. Entre com a conta comum do seed. Para os passos de crédito, ligue a cobrança (modo `subscription` com chaves Stripe de teste) e defina `AI_CREDIT_COST=1`.

| # | Passo | Resultado esperado |
|---|---|---|
| 1 | Abra `/pt-br/playground` e vá até "Geração com IA" | Campo "Seu texto", botão "Gerar resposta" e a área "A resposta aparece aqui." |
| 2 | Clique em "Gerar resposta" com o campo vazio | Erro no campo, nenhuma requisição |
| 3 | Escreva um texto e gere | O texto cresce aos poucos e o botão vira "Parar geração" |
| 4 | Gere de novo e clique em "Parar geração" depois do primeiro trecho | Texto mantido, "Geração interrompida por você.", um crédito a menos |
| 5 | Faça o provedor devolver erro 500 | "Não foi possível gerar a resposta agora." e saldo igual |
| 6 | Faça o provedor derrubar a conexão no meio | "A resposta foi interrompida antes do fim." com o texto parcial |
| 7 | Zere o saldo e gere | "Você não tem créditos suficientes." e o link "Comprar créditos" |
| 8 | Reinicie a API com `AI_DAILY_LIMIT=2` e gere três vezes | A terceira mostra a mensagem de teto diário |
| 9 | Entre como admin e personifique a conta comum | Botão desabilitado e nota de somente leitura |
| 10 | Repita 1 a 3 em `/en` e `/es`, no tema escuro e a 390 px | Sem rolagem horizontal e sem texto em outro idioma |
| 11 | Reinicie a API sem `AI_API_KEY` e recarregue | A seção e o item de navegação somem |

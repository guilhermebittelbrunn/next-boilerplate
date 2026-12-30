# Critérios de aceite: enviar feedback de dentro do painel

Status: ✅ verificado nesta etapa, ❌ falhou, 🔒 não verificado.

## Envio

1. ✅ **A pessoa comum envia do menu do perfil.**
   "Enviar feedback" abre um diálogo com tipo e mensagem, e o envio grava o registro e mostra "Feedback enviado. Obrigado!". (e2e)

2. ✅ **A tela avisa o que vai junto e grava só o caminho.**
   De `/pt-br/entities?x=1#y`, o documento tem `page: "/entities"`, nos layouts `split` e `single`. (e2e)

3. ✅ **O foco acompanha o diálogo.**
   Aberto pelo teclado, o foco vai para a mensagem. Cancelar, Esc e o envio devolvem o foco ao botão do menu e a página volta a aceitar clique. (e2e)

4. ✅ **Mensagem vazia ou acima de 2.000 caracteres não é enviada.**
   O campo fica com `aria-invalid` e mostra o erro. (e2e, unit)

5. ✅ **Um duplo clique grava um registro.**
   Duplo clique real e dois cliques com 50 ms de intervalo gravaram um documento. Dois `click()` por script no mesmo instante gravaram dois, o que um usuário não consegue fazer com o mouse. (e2e)

6. ✅ **O teto é de 10 envios por dia, inclusive em corrida.**
   Com 9 no dia, dois `POST` paralelos dão um `201` e um `429 FEEDBACK_LIMIT_REACHED` com `Retry-After`. A tela mostra "Você chegou ao limite de envios de hoje" e mantém o rascunho. (e2e, emulador)

7. ✅ **Sem variável de e-mail, o envio funciona.**
   `201`, registro na lista do admin e nenhuma linha de envio no log da API. (e2e)

8. ✅ **O aviso ao suporte funciona com conta sem nome ou sem e-mail.**
   Sem nome, usa o endereço. Sem endereço, usa o id do perfil e não define `replyTo`. (unit; envio real não testado)

## Autorização

9. ✅ **Quem personifica não envia.**
   O diálogo mostra "Modo somente leitura", o botão fica desabilitado e o `POST` direto responde `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`. (e2e)

10. ✅ **Cada papel faz só o seu.**
    Usuário comum recebe `403 ADMIN_FORBIDDEN` no `GET` e no `PUT`. Admin sem personificar recebe `403 COMMON_PANEL_FORBIDDEN` no `POST` e não vê o item no menu. (e2e, rota)

## Admin

11. ✅ **A lista pagina e filtra.**
    Com 26 registros, abre com 20 e "Carregar mais" completa. "Abertas" e "Resolvidas" consultam com `status`. (e2e)

12. ✅ **Resolver e reabrir atualizam a lista e avisam.**
    "Feedback marcado como resolvido." e "Feedback reaberto.". Registro inexistente responde `404 FEEDBACK_NOT_FOUND`. (e2e, rota)

13. ✅ **Vazio, erro e carregando têm tela própria.**
    "Nenhum feedback por aqui."; com a API fora, "Um erro inesperado aconteceu" e "Tentar de novo", com o filtro ainda na tela; no carregamento, esqueleto com o filtro na altura do campo real (62 px). (e2e)

14. ✅ **A primeira página vem do servidor.**
    Abrir a tela gera um `GET /feedback?limit=20`, feito pelo servidor. (e2e)

15. ✅ **O filtro tem nome acessível.**
    A árvore mostra o `combobox` "Situação", e clicar no rótulo abre o campo. (e2e)

## Dados da pessoa e chave de desligar

16. ✅ **A exportação inclui o feedback.**
    10 itens, `truncated: false`, sem `quotaKey`. (e2e, rota, emulador)

17. ✅ **Excluir a conta apaga os envios.**
    O log traz `step=feedback status=done count=9` e os documentos somem. (e2e)

18. ✅ **`isFeedbackEnabled` em `false` esconde o recurso.**
    Menus sem o item, tela do admin em "Página não encontrada" e `POST` em `503 FEEDBACK_UNAVAILABLE`. (e2e, unit)

## Apresentação

19. ✅ **Três idiomas, dois temas e 390 px sem estouro da página.**
    Com 2.000 caracteres sem espaço e página de 512, o diálogo rola e os botões ficam alcançáveis. A tabela rola dentro dela mesma. (e2e)

20. 🔒 **`prefers-reduced-motion`, foco visível por Tab e resposta ao press.**
    Não medidos. O diff não cria animação e usa os componentes do design system.

21. 🔒 **Índice composto publicado.**
    O emulador não exige índice. O teste confere a declaração em `firestore.indexes.json`; a publicação depende do projeto real.

22. 🔒 **Espera do primeiro clique em rede lenta de produção.**
    Só medida em dev (ver o relatório).

## Roteiro manual

Ambiente: emuladores com seed (`docs/SETUP.md`), `api` e `app` de pé.

| Passo | Entrada | Resultado esperado |
|---|---|---|
| 1 | Como usuário comum, em Entidades, menu do perfil, "Enviar feedback" | Diálogo com foco na mensagem e página `/entities` |
| 2 | Enviar vazio | "Escreva a mensagem." |
| 3 | Colar 2.001 caracteres e enviar | Aviso de limite de 2.000 |
| 4 | Digitar texto, Cancelar, reabrir | O texto continua lá |
| 5 | Enviar | Toast de sucesso, diálogo fechado |
| 6 | Enviar até a 11ª no mesmo dia (UTC) | Toast de limite, texto mantido |
| 7 | Como admin, abrir Feedback | O envio do passo 5 no topo ou abaixo dos mais novos, como "Aberto" |
| 8 | Filtrar "Abertas", "Marcar como resolvido" | Linha sai e aparece em "Resolvidas" |
| 9 | "Reabrir" | Volta a "Abertas" |
| 10 | Personificar um usuário e abrir o diálogo | Aviso de somente leitura, envio desabilitado |
| 11 | Parar a API e trocar o filtro | Estado de erro com "Tentar de novo" |
| 12 | Excluir a conta que enviou | Registros somem da lista |

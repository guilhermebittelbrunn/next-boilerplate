---

### Observação

Quando uma tela quebrava no navegador, a pessoa via a mensagem de erro e o time não ficava sabendo, porque só as falhas do servidor chegavam ao coletor. O primeiro aviso costumava ser o cliente reclamando.

Agora a falha de tela no navegador chega ao mesmo coletor, com o app e a página em que aconteceu, sem os parâmetros da URL. A mesma falha na mesma página é enviada uma vez a cada 10 minutos por instância, então uma tela que quebra a cada recarga não lota o coletor. Sem o coletor configurado, nada é enviado e a tela se comporta como antes.

⚠️ **CTO e QA:** cadastrar `SENTRY_DSN` na Vercel nos projetos de `app`, `web` e `api`, e fazer um deploy novo de `app` e `web`, porque o valor entra no build. Cadastrar também `ARCJET_KEY` na `api`; sem ela o limite vale só por instância. Conferir no coletor real um evento de Firefox e Safari, que não foram testados.

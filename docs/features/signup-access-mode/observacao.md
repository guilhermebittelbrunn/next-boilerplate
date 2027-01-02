---

### Observação

Qualquer pessoa com o endereço da página de cadastro criava conta no produto, mesmo em pré-lançamento ou beta fechado. A landing escondia o botão, mas a página continuava aberta.

Agora cada produto escolhe um de três modos. No aberto, que é o padrão, nada muda. No modo com convite, só cria conta quem foi convidado com aquele e-mail. No fechado, ninguém cria conta por esse caminho. A regra vale para e-mail e senha e para login com Google. Exemplo: no modo com convite, um e-mail sem convite recebe a recusa na hora, sem conta nova. Quem já tem conta entra em qualquer modo.

⚠️ **Quem publica o produto:** no projeto da API na Vercel, definir `SIGNUP_ACCESS_MODE` como `invite` ou `closed` e refazer o deploy. Com convite, configurar também Resend, `NEXT_PUBLIC_APP_URL` e `ARCJET_KEY`; sem eles os convites não saem.

---

### Observação

Até agora, para cadastrar alguém, o admin inventava uma senha e a repassava por fora do produto. Ele continuava sabendo a senha da pessoa, e nada obrigava a troca.

Com o e-mail configurado, o cadastro pede só nome, e-mail e tipo de acesso. A pessoa recebe um link de 7 dias, que vale uma vez, escolhe a própria senha e já entra no painel. Os convites pendentes aparecem na lista com as ações de reenviar, que invalida o link anterior, e cancelar, que faz o link parar de funcionar na hora. Sem e-mail configurado, o cadastro com senha segue como antes.

⚠️ **Time de infraestrutura:** publicar a expiração automática dos convites no Firestore (`firebase deploy --only firestore:indexes`) e, no projeto da API na Vercel, preencher o envio de e-mail (`RESEND_FROM`, `RESEND_TOKEN`), o endereço público do painel (`NEXT_PUBLIC_APP_URL`) e a chave do serviço antirrobô (`ARCJET_KEY`).

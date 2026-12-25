---

### Observação

Até aqui o produto saía sempre em português, inglês e espanhol: seletor, preferências, cadastro, buscadores e e-mails seguiam a mesma lista fixa. Quem quisesse lançar só em português teria de mexer no código.

Agora os idiomas publicados ficam numa única configuração. Com só português no ar, `/en/pricing?utm_source=x` leva para `/pt-br/pricing?utm_source=x`, com a campanha preservada. Seletor e etapa de idioma no cadastro somem, e e-mails e cobrança saem em português mesmo quando pedem outro idioma. Quem tinha inglês salvo continua com esse registro, mas vê o produto em português. A landing também passa a manter os parâmetros de campanha ao trocar de idioma. Sem a configuração, os três seguem no ar.

⚠️ **Quem publica na Vercel:** definir `NEXT_PUBLIC_LAUNCH_LOCALES` com o mesmo valor nos projetos de api, app e web. Se a lista não tiver português, definir também `NEXT_PUBLIC_DEFAULT_LOCALE` na api.

# Critérios de Aceite (Checklist)

Status: ✅ verificado nesta rodada, ❌ falhou, 🔒 não verificado (o motivo vem no texto). Nenhum critério falhou.

- [x] **Vários arquivos por clique ou arraste** ✅
  Na criação e na edição, a pessoa escolhe ou solta vários arquivos de uma vez, e cada um aparece com nome, tamanho e
  progresso próprios. Os envios acontecem um por vez, e o término de um não apaga os outros. Soltar um arquivo fora da
  área não tira a pessoa da página. Verificado com arraste real e sintético no Chromium.

- [x] **Teclado, celular e leitor de tela** ✅
  Escolher, cancelar, repetir e remover funcionam pelo teclado. Depois de remover, o foco vai para o próximo item ou para o
  botão de escolher. Em 390 px nada transborda, o texto de arraste some em tela de toque e os botões têm 44 px. Conclusão e
  erro aparecem uma vez cada na região `aria-live`. Nenhum leitor de tela real foi usado.

- [ ] **Tipos, tamanho e quantidade num lugar só** 🔒
  O campo aceita PDF, JPEG, PNG e WebP, até 20 MB por arquivo e 10 por registro, e os textos mostram esses números. Mudar
  `attachmentPolicy.ts` e salvar um registro acima de um teto reduzido não foi exercitado.

- [x] **Envio direto ao bucket** ✅
  Um PDF de 6 MB é enviado, salvo, reaberto e baixado. O `POST` vai ao endereço do Storage só com o cabeçalho `Accept`, sem
  `Authorization` nem `x-*`.

- [ ] **A autorização fixa destino e tamanho** 🔒
  Pedido com tipo fora da lista devolve 415 `ATTACHMENT_TYPE_NOT_ALLOWED`, e com 21 MB devolve 413 `ATTACHMENT_TOO_LARGE`
  (medido). O conteúdo da policy é coberto por teste unitário. A recusa de caminho ou tipo alterado só existe em bucket
  real.

- [ ] **Arquivo acima do teto recusado sem o navegador** 🔒
  Se o objeto existir acima do teto, a confirmação responde 413 e o apaga (teste unitário). A recusa pela policy depende de
  bucket real.

- [x] **Executável com nome de PDF** ✅
  Um binário `MZ` chamado `.pdf` é recusado na confirmação, com a mensagem no idioma da tela ao lado do arquivo, e nada
  fica no bucket. PNG declarado como JPEG e imagem ilegível são cobertos por teste unitário.

- [x] **Imagem sem localização** ✅
  Um JPEG com marcador de GPS no EXIF volta do Storage sem o marcador. A preservação da orientação segue os testes
  existentes da foto.

- [x] **Confirmação repetida** ✅
  Confirmar o mesmo id duas vezes devolve os mesmos dados (teste unitário). Id que nunca foi enviado devolve 404
  `ATTACHMENT_NOT_FOUND` (medido).

- [x] **Nenhum link antes da conferência** ✅
  Arquivo enviado e ainda não salvo não tem botão de baixar. O link só sai para id que está no registro.

- [ ] **Download com o nome original** 🔒
  O clique abre uma aba com a URL assinada e não dispara o aviso de alterações não salvas. O emulador ignora nome e
  `Content-Disposition`, então acentos, aspas, emoji e a validade da URL ficam para o bucket real.

- [x] **Outra organização não baixa nem liga** ✅
  `GET` do anexo devolve 404 `ENTITY_NOT_FOUND`. Mandar o id alheio em `attachments.add`, no `POST` ou no `PUT`, devolve
  400 `ATTACHMENT_INVALID`. `PUT` no registro alheio devolve 404.

- [x] **Remover e salvar apaga do bucket** ✅
  Depois de remover um PNG e salvar, o objeto saiu do emulador e o arquivo novo entrou. Nada é apagado antes do `PUT`.

- [ ] **Falha ao salvar não perde o envio** 🔒
  Não provoquei uma falha de gravação no navegador. Os testes de rota cobrem o que é apagado em cada tipo de recusa.

- [x] **Duas edições ao mesmo tempo** ✅
  Remoção e acréscimo simultâneos valem os dois, e a soma nunca passa de 10. Provado na suíte de emulador.

- [x] **Envio em andamento bloqueia o salvar** ✅
  Com arquivo na fila ou enviando, Salvar fica desabilitado e Enter não envia. Voltar abre "Sair sem salvar?". Cancelar os
  dois envios libera o botão.

- [ ] **Envio abandonado expira** 🔒
  O teste confere que o sufixo `.pending` do `storage.lifecycle.json` é o do código. A exclusão depois de um dia só se vê
  num bucket com a regra aplicada.

- [x] **Falha de rede ou CORS com mensagem útil** ✅
  Com o Storage inacessível (conexão abortada pelo navegador), o item mostra o código `ATTACHMENT_UPLOAD_BLOCKED` e o botão
  de repetir, o console cita o CORS e a repetição conclui o envio. CORS real não foi testado.

- [ ] **Exclusão da conta** 🔒
  A varredura por prefixo, com pendentes, passou no emulador, e a exportação traz os anexos com nome e tipo. O expurgo
  inteiro da conta, com organização em que a pessoa é só membro, não foi executado.

- [x] **Exclusão do registro mantém os anexos** ✅
  `DELETE` devolve 204, o download passa a 404, o restore devolve 200 e o arquivo volta a baixar.

- [x] **Personificação só lê** ✅
  Admin personificando vê a lista e baixa (200). Escolher, remover e salvar ficam desabilitados, e `POST /attachments` e
  `PUT` devolvem 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

- [x] **Sem bucket configurado** ✅
  A seção "Documentos" some, o registro com 10 anexos salva (200) e continua com os 10, e `POST /attachments` devolve 503
  `STORAGE_NOT_CONFIGURED`. Verificado em `next dev`. O build de produção não foi rodado.

- [ ] **A foto não muda** 🔒
  O campo de foto aparece como antes e as suítes existentes passam, mas não enviei foto junto com anexos nesta passada.

- [x] **Textos nos três idiomas** ✅
  Rótulos, dica e recusas renderizados em pt-br, en e es. A paridade das chaves e dos 6 códigos passa no teste de i18n.

- [x] **Documentação sem afirmação antiga** ✅
  `SECURITY.md` registra a falta de antivírus, a ROPA cita documentos anexados e `PRE-PRODUCTION.md` traz os comandos de
  CORS e lifecycle. Nenhum dos três afirma que o navegador nunca fala com o bucket.

## Roteiro manual

Ambiente: emuladores de Auth, Firestore e Storage (`pnpm emulators`, JDK 21), `pnpm --filter api seed`, `api` e `app` em
dev. Entre com a conta comum do seed.

1. Entidades, Novo. Anexe um PDF de 6 MB, um JPEG com GPS e um PNG. Esperado: três linhas sem botão de baixar.
2. Salve e reabra. Esperado: os três com botão de baixar. Baixe cada um.
3. Remova o PNG, acrescente outro PDF, altere o nome e salve. Esperado: volta à lista sem aviso, e o PNG some do Storage.
4. Anexe um `.exe` renomeado para `.pdf`, um PDF de 21 MB, um arquivo vazio e um `.docx`. Esperado: uma mensagem em cada
   linha; repita em en e es.
5. Anexe 12 arquivos. Esperado: 10 linhas, "2 arquivos ficaram de fora por causa do limite." e botão desabilitado.
6. Com a rede lenta, anexe e aperte Enter, depois Voltar. Esperado: nada é salvo e o aviso de saída aparece.
7. Bloqueie o host do Storage no DevTools e anexe. Esperado: `ATTACHMENT_UPLOAD_BLOCKED` e "Tentar de novo".
8. Como admin, personifique o usuário e abra o registro. Esperado: campo travado, download funcionando.
9. Suba `api` e `app` sem as variáveis de Storage. Esperado: sem a seção "Documentos", e salvar mantém os anexos.
10. Só em bucket real: nome original com acento e emoji no download, arquivo acima do teto recusado pelo bucket, policy
    vencida, CORS, expiração do `.pending`, Safari e Firefox.

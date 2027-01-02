# Critérios de Aceite (Checklist)

Status: ✅ medido no `/test`, ❌ falhou, 🔒 não verificado.

- [x] **✅ Um comando na raiz lista sobras e usos não declarados**
  `pnpm unused` lista dependência sem uso, uso não declarado, arquivo e export sem uso, com o caminho de cada item.
  Na árvore da branch sai com 0 e avisa 4 arquivos, 163 exports, 86 tipos e 2 duplicados, em Node 22.13.0 e 22.12.0.

- [x] **✅ Dependência nova sem uso reprova, com o nome do pacote**
  `pnpm --filter web add left-pad` seguido de `turbo run lint` termina em `Failed: //#unused`, com
  `left-pad apps/web/package.json` e a instrução de remoção. Reverter o manifesto e o lockfile devolve o verde.

- [x] **✅ Import de pacote do monorepo sem declaração reprova**
  Um import de `@repo/payments/keys` num arquivo alcançado da `web` reprova como `Unlisted dependencies`, e tirar
  `@repo/seo` do manifesto reprova nos 4 arquivos que o importam. Um arquivo que ninguém importa só aparece como
  arquivo sem uso, e os imports dele não são avaliados. Arquivos de teste também ficam fora desse passe.

- [x] **✅ Export sem uso só avisa**
  Um export novo sem consumidor aparece no aviso com arquivo e linha, e o `turbo run lint` termina com exit 0.

- [x] **✅ O gate distingue "há problema" de "não rodei"**
  Dependência com problema sai com 1 e mostra o que fazer. Configuração ilegível, Knip ausente ou Knip morto por
  sinal saem com 2 e dizem o motivo, sem a instrução de dependência.

- [x] **✅ Dependência de desenvolvimento usada em produção reprova**
  O comando aponta o pacote como não declarado e a mensagem cita `--save-prod`. Sem isso, o `pnpm add` manteria o
  pacote em `devDependencies` e o gate continuaria vermelho.

- [x] **✅ As remoções não quebram testes, tipos, builds nem E2E**
  `pnpm test:changed` escolheu todas as suítes e passou, inclusive os 566 testes de emulador. `typecheck` passou nos
  16 workspaces, `next build` de `web` e `app` terminou com exit 0, `crud:check` passou e o `pnpm e2e` fez 47/47.

- [x] **✅ O CSS não muda com a troca de dependências**
  Os arquivos CSS gerados pelo build de `web` e `app` têm o mesmo hash na branch e na `origin/main`.

- [x] **✅ Login com senha errada mostra um toast de erro traduzido**
  Na `app` e na landing, em pt-br, en e es, aparece um único toast ("Senha incorreta.", "Wrong password.",
  "Contraseña incorrecta.") e a URL continua em `sign-in`.

- [x] **✅ Login com senha certa dispara um toast de sucesso**
  Na landing o toast fica visível nos três idiomas. No painel ele é disparado e a navegação de página inteira
  descarrega a tela cerca de 20 ms depois; a `main` faz o mesmo.

- [x] **✅ Sessão recusada depois do login mostra o toast de erro**
  Com `/api/auth/session` respondendo 500, `app` e landing mostram "Não foi possível iniciar sua sessão. Tente entrar
  novamente." e os equivalentes em en e es, sem sair de `sign-in`.

- [x] **✅ Logout continua encerrando a sessão nos dois apps**
  Sair pelo cabeçalho da landing ou pelo menu do painel leva a rota protegida de volta para o `sign-in`. O logout não
  tem toast, por desenho.

- [ ] **🔒 O job `verify` cabe no teto de 15 minutos com o gate novo**
  Só dá para medir na PR. Localmente o passo levou 3,8 s sem cache.

# Roteiro de teste manual

1. `pnpm unused` na árvore limpa. Esperado: exit 0 e só avisos.
2. `pnpm --filter web add left-pad` e depois `pnpm turbo run lint`. Esperado: `Failed: //#unused`, com `left-pad` na
   saída. Desfazer com `git checkout -- apps/web/package.json pnpm-lock.yaml` e `pnpm install`.
3. Em `apps/web/shared/lib/seo.ts`, acrescentar um import de `@repo/payments/keys` e rodar `pnpm unused`. Esperado:
   `Unlisted dependencies` com o arquivo. Desfazer.
4. Acrescentar `export const semUso = 1;` no mesmo arquivo. Esperado: exit 0, com `semUso` no aviso. Desfazer.
5. `pnpm emulators`, `pnpm seed` e `pnpm dev`. Em `localhost:3000/pt-br/sign-in`, entrar com `user@example.com` e uma
   senha errada. Esperado: toast "Senha incorreta.".
6. Entrar com a senha do seed (`docs/SETUP.md`). Esperado: painel aberto.
7. Menu do perfil, "Sair". Esperado: `sign-in`; abrir `localhost:3000/pt-br` volta para o `sign-in`.
8. Repetir 5 e 6 em `localhost:3001/pt-br/sign-in`. Esperado: o toast de sucesso fica visível na home.
9. Repetir 5 em `en` e `es`, no tema escuro e em 390 px de largura.

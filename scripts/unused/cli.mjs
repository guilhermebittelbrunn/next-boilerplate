import { spawnSync } from "node:child_process";
import path from "node:path";

const knip = path.resolve(import.meta.dirname, "../../node_modules/.bin/knip");

const HOW_TO_FIX = `
Problema de dependência reprova. Para cada linha acima:
  Unused dependencies / devDependencies   tire do package.json indicado
                                          (pnpm --filter <workspace> remove <pacote>).
  Unlisted dependencies                   declare no workspace do arquivo que importa
                                          (pnpm --filter <workspace> add <pacote>; "workspace:*" para @repo/*).
  Unlisted binaries, Unresolved imports   declare o pacote que traz o comando, ou corrija o caminho.
O pacote é carregado pelo nome, sem import? Ensine o knip.jsonc, com o motivo num comentário.
Arquivos e exports sem uso são só aviso.`;

const run = (...args) =>
    spawnSync(knip, ["--no-progress", ...args], { stdio: "inherit" }).status ??
    2;

const status = Math.max(
    run("--files", "--exports", "--no-config-hints"),
    run("--dependencies"),
    // Fora do modo estrito o Knip aceita qualquer pacote do monorepo importado por um
    // workspace privado, declarado ou não.
    run("--strict", "--include", "unlisted", "--no-config-hints")
);
if (status === 1) {
    console.error(HOW_TO_FIX);
}
process.exitCode = status;

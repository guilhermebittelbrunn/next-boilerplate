import { spawnSync } from "node:child_process";
import path from "node:path";

const knip = path.resolve(import.meta.dirname, "../../node_modules/.bin/knip");

const HOW_TO_FIX = `
Problema de dependência reprova. Para cada linha acima:
  Unused dependencies / devDependencies   tire do package.json indicado
                                          (pnpm --filter <workspace> remove <pacote>).
  Unlisted dependencies                   declare no workspace do arquivo que importa
                                          (pnpm --filter <workspace> add <pacote>; "workspace:*" para @repo/*).
                                          Já está em devDependencies? Código de produção pede dependencies
                                          (o mesmo comando com --save-prod).
  Unlisted binaries, Unresolved imports   declare o pacote que traz o comando, ou corrija o caminho.
O pacote é carregado pelo nome, sem import? Ensine o knip.jsonc, com o motivo num comentário.
Arquivos e exports sem uso são só aviso.`;

const run = (...args) => {
    const result = spawnSync(knip, ["--no-progress", ...args], {
        stdio: "inherit",
    });
    if (result.status === null) {
        console.error(
            result.error
                ? `O Knip não iniciou (${result.error.message}). Rode pnpm install.`
                : `O Knip foi interrompido (${result.signal}).`
        );
        process.exit(2);
    }
    return result.status;
};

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

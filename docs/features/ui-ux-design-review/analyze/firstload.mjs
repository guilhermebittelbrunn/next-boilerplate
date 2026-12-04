// JavaScript inicial por rota de um build do Next 16 com Turbopack, que não imprime mais
// a coluna "First Load JS". Soma os rootMainFiles com os entryJSFiles de cada página e
// comprime cada chunk com gzip (aproximação: a Vercel serve Brotli).
// Uso: node firstload.mjs <app>/.next [trecho-da-rota-para-listar-os-chunks]
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const nextDir = process.argv[2];
const routeFilter = process.argv[3];

const buildManifest = JSON.parse(
    fs.readFileSync(path.join(nextDir, "build-manifest.json"), "utf8")
);
const rootFiles = new Set(buildManifest.rootMainFiles);

const sizeOf = (file) => {
    const bytes = fs.readFileSync(path.join(nextDir, file));
    return [bytes.length, zlib.gzipSync(bytes).length];
};

const sumSizes = (files) =>
    [...files].reduce(
        (total, file) => {
            const [raw, gzip] = sizeOf(file);
            return [total[0] + raw, total[1] + gzip];
        },
        [0, 0]
    );

const walk = (dir) =>
    fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((entry) =>
            entry.isDirectory()
                ? walk(path.join(dir, entry.name))
                : [path.join(dir, entry.name)]
        );

const readClientManifest = (file) => {
    const scope = {};
    // O manifesto é um script que atribui globalThis.__RSC_MANIFEST; roda isolado num objeto.
    new Function("globalThis", fs.readFileSync(file, "utf8"))(scope);
    const manifest = scope.__RSC_MANIFEST;
    const route = Object.keys(manifest)[0];
    return { route, entries: manifest[route].entryJSFiles };
};

const print = (line) => process.stdout.write(`${line}\n`);

const BYTES_PER_KB = 1024;
const ROUTE_COLUMN = 70;
const SIZE_COLUMN = 5;

const kb = (bytes) => (bytes / BYTES_PER_KB).toFixed(0);

const shared = sumSizes(rootFiles);
print(`shared(rootMain): raw ${kb(shared[0])}KB gz ${kb(shared[1])}KB`);

const manifests = walk(path.join(nextDir, "server/app")).filter((file) =>
    file.endsWith("page_client-reference-manifest.js")
);

for (const file of manifests) {
    const { route, entries } = readClientManifest(file);
    const files = new Set(rootFiles);
    for (const key of Object.keys(entries)) {
        for (const chunk of entries[key]) {
            files.add(chunk.replace(/^\/?_next\//, ""));
        }
    }
    const existing = [...files].filter((chunk) =>
        fs.existsSync(path.join(nextDir, chunk))
    );
    const [raw, gzip] = sumSizes(existing);
    print(
        `${route.padEnd(ROUTE_COLUMN)} raw ${kb(raw).padStart(SIZE_COLUMN)}KB  gz ${kb(gzip).padStart(SIZE_COLUMN)}KB`
    );
}

if (routeFilter) {
    const match = manifests.find((file) => file.includes(routeFilter));
    if (match) {
        const { entries } = readClientManifest(match);
        const chunks = new Set();
        for (const key of Object.keys(entries)) {
            for (const chunk of entries[key]) {
                chunks.add(chunk);
            }
        }
        print([...chunks].join("\n"));
    }
}

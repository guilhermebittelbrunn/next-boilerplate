import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { createEmptyKickoff } from "../../kickoff/documents.mjs";
import {
    CORE_FIREBASE_PROJECT,
    CORE_PACKAGE_NAME,
    coreRemoteNames,
    isCoreCheckout,
    isCoreRemoteUrl,
    parseRemotes,
} from "../core.mjs";
import {
    APPS,
    buildEnvFile,
    buildPlan,
    envValuesFor,
    fillReadme,
    firebaseDefaultProject,
    firebaseProjectIssue,
    isCoreReadme,
    pendingFeatures,
    quoteEnvValue,
    readmeMarkers,
    renamePackage,
    setEnvValue,
    setFirebaseProject,
} from "../plan.mjs";

const DEMO_PROJECT_LINE = /^NEXT_PUBLIC_FIREBASE_PROJECT_ID="demo-/m;
const FILLED_CREDENTIAL = /^(STRIPE_\w+|RESEND_\w+)="[^"]/m;
const SUPPORT_EMAIL_ROW = /^NEXT_PUBLIC_APP_SUPPORT_EMAIL/;
const SIMPLE_MODE = /"simple"/;

const repoRoot = path.join(import.meta.dirname, "..", "..", "..");
const read = (file) => readFileSync(path.join(repoRoot, file), "utf8");

const kickoffWith = ({ product, features, appLayout, brand } = {}) => {
    const empty = createEmptyKickoff();
    return {
        ...empty,
        product: { ...empty.product, name: "Agendaí", ...product },
        features: { ...empty.features, ...features },
        appLayout: { ...empty.appLayout, ...appLayout },
        brand: { ...empty.brand, ...brand },
    };
};

const CORE_URLS = [
    "https://github.com/guilhermebittelbrunn/next-boilerplate.git",
    "https://github.com/guilhermebittelbrunn/next-boilerplate",
    "https://github.com/guilhermebittelbrunn/next-boilerplate/",
    "https://token@github.com/GuilhermeBittelbrunn/Next-Boilerplate.git",
    "git@github.com:guilhermebittelbrunn/next-boilerplate.git",
    "git@github.com:/guilhermebittelbrunn/next-boilerplate.git",
    "git@github.com-work:guilhermebittelbrunn/next-boilerplate.git",
    "github.com:guilhermebittelbrunn/next-boilerplate",
    "ssh://git@github.com/guilhermebittelbrunn/next-boilerplate.git",
    "git://github.com/guilhermebittelbrunn/next-boilerplate.git",
];
const OTHER_URLS = [
    "https://github.com/example/next-boilerplate.git",
    "git@github.com:guilhermebittelbrunn/next-boilerplate-fork.git",
    "/Users/guilhermebittelbrunn/next-boilerplate",
    "file:///Users/guilhermebittelbrunn/next-boilerplate",
    "../guilhermebittelbrunn/next-boilerplate",
];
const URL_LINE = /^NEXT_PUBLIC_API_URL="http:\/\/localhost:3002"$/m;

describe("core remotes", () => {
    it("recognizes the core by owner and repository", () => {
        for (const url of CORE_URLS) {
            assert.equal(isCoreRemoteUrl(url), true, url);
        }
        for (const url of OTHER_URLS) {
            assert.equal(isCoreRemoteUrl(url), false, url);
        }
    });

    it("refuses on any origin URL and finds the core under any name", () => {
        const remotes = parseRemotes(
            [
                "origin\thttps://github.com/example/produto.git (fetch)",
                `origin\t${CORE_URLS[4]} (push)`,
                `base\t${CORE_URLS[0]} (fetch) [blob:none]`,
                "",
            ].join("\n")
        );
        assert.equal(isCoreCheckout(remotes), true);
        assert.deepEqual(coreRemoteNames(remotes), ["origin", "base"]);
        assert.equal(isCoreCheckout(remotes.slice(2)), false);
    });
});

describe(".env files", () => {
    const envFile = (app, kickoff) =>
        buildEnvFile(read(`apps/${app}/.env.example`), app, kickoff);

    it("only writes keys the examples publish", () => {
        for (const app of APPS) {
            const example = read(`apps/${app}/.env.example`);
            for (const key of Object.keys(envValuesFor(app, kickoffWith()))) {
                assert.match(
                    example,
                    new RegExp(`^${key}=`, "m"),
                    `${app} ${key}`
                );
            }
        }
    });

    it("points split at separate ports", () => {
        const kickoff = kickoffWith();
        assert.equal(
            envValuesFor("api", kickoff).NEXT_PUBLIC_APP_URL,
            "http://localhost:3000"
        );
        assert.equal(envValuesFor("web", kickoff).APP_ZONE_URL, "");
        assert.match(envFile("web", kickoff), URL_LINE);
    });

    it("points single at the public port", () => {
        const kickoff = kickoffWith({ appLayout: { value: "single" } });
        for (const app of ["api", "app"]) {
            assert.equal(
                envValuesFor(app, kickoff).NEXT_PUBLIC_APP_URL,
                "http://localhost:3001"
            );
        }
        assert.equal(
            envValuesFor("web", kickoff).APP_ZONE_URL,
            "http://localhost:3000"
        );
        assert.equal(
            envValuesFor("web", kickoff).NEXT_PUBLIC_APP_URL,
            undefined
        );
    });

    it("turns features into variables", () => {
        const on = kickoffWith({
            features: {
                organizations: true,
                magicLink: true,
                onboarding: false,
            },
        });
        assert.equal(
            envValuesFor("api", on).NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED,
            "true"
        );
        assert.equal(
            envValuesFor("api", on).EMAIL_LINK_SIGN_IN_ENABLED,
            "true"
        );
        assert.equal(envValuesFor("app", on).ONBOARDING_ENABLED, "false");
        const off = kickoffWith();
        assert.equal(envValuesFor("api", off).EMAIL_LINK_SIGN_IN_ENABLED, "");
        assert.equal(envValuesFor("app", off).ONBOARDING_ENABLED, "");
    });

    it("never fills a credential or swaps the emulator project", () => {
        const all = Object.fromEntries(
            Object.keys(createEmptyKickoff().features).map((id) => [id, true])
        );
        for (const app of APPS) {
            const file = envFile(app, kickoffWith({ features: all }));
            assert.match(file, DEMO_PROJECT_LINE);
            assert.doesNotMatch(file, FILLED_CREDENTIAL);
        }
    });

    it("quotes and escapes values", () => {
        assert.equal(quoteEnvValue("Cash$App"), '"Cash\\$App"');
        assert.equal(quoteEnvValue('Say "hi"'), "'Say \"hi\"'");
        assert.equal(quoteEnvValue(`Joe's "x"`), `\`Joe's "x"\``);
        assert.equal(quoteEnvValue("`'\""), "`''\"`");
        assert.equal(quoteEnvValue("a\nb"), '"a b"');
        assert.equal(setEnvValue("A=1\n", "B", "$&"), 'A=1\nB="\\$&"\n');
        assert.equal(setEnvValue('A="1"\n', "A", "$1"), 'A="\\$1"\n');
    });
});

describe("README", () => {
    const template = read("docs/templates/README.template.md");

    it("recognizes the core title with or without the emoji", () => {
        assert.equal(isCoreReadme("<div>\n\n# 🧱 next-boilerplate\n"), true);
        assert.equal(isCoreReadme("# next-boilerplate\n"), true);
        assert.equal(isCoreReadme("# Agendaí\n\n# next-boilerplate\n"), false);
        assert.equal(isCoreReadme(template), false);
    });

    it("fills name, tagline and layout and reports what is left", () => {
        const filled = fillReadme(
            template,
            kickoffWith({
                product: { name: "Agenda $& Cia", tagline: "Marque horários." },
                appLayout: { value: "single" },
            })
        );
        assert.equal(filled.includes("# {{EMOJI}} Agenda $& Cia"), true);
        assert.equal(filled.includes("**Marque horários.**"), true);
        assert.equal(
            filled.includes("http://localhost:3001/pt-br/dashboard"),
            true
        );
        assert.equal(filled.includes("`NEXT_PUBLIC_APP_LAYOUT=single`"), true);
        const markers = readmeMarkers(filled);
        assert.equal(markers.includes("{{EMOJI}}"), true);
        assert.equal(markers.includes("{{ASSIM}}"), false);
        assert.equal(new Set(markers).size, markers.length);
        for (const answered of [
            "{{NOME_DO_PRODUTO}}",
            "{{MODO_DE_USO}}",
            "{{URL_LOCAL_DO_PAINEL}}",
        ]) {
            assert.equal(template.includes(answered), true, answered);
            assert.equal(markers.includes(answered), false, answered);
        }
    });

    it("keeps the tagline marker when there is no tagline", () => {
        const filled = fillReadme(template, kickoffWith());
        assert.equal(
            readmeMarkers(filled).includes(
                "{{Uma frase: o que o produto faz e para quem.}}"
            ),
            true
        );
    });
});

describe("package.json and .firebaserc", () => {
    const source = `{\n  "name": "${CORE_PACKAGE_NAME}",\n  "version": "1.0.0"\n}\n`;

    it("renames only the core name", () => {
        assert.equal(
            renamePackage(source, "Agendaí"),
            source.replace(CORE_PACKAGE_NAME, "agendai")
        );
        assert.equal(renamePackage(source, "日本"), null);
        assert.equal(
            renamePackage('{\n  "name": "acme"\n}\n', "Agendaí"),
            null
        );
    });

    it("validates the project id", () => {
        assert.equal(firebaseProjectIssue("acme-prod-1"), null);
        for (const id of [
            "demo-x-project",
            CORE_FIREBASE_PROJECT,
            "Projeto_1",
            "abc",
            "acme-prod-",
        ]) {
            assert.notEqual(firebaseProjectIssue(id), null, id);
        }
    });

    it("sets the default project and keeps the rest", () => {
        const rc = JSON.stringify({
            projects: { default: CORE_FIREBASE_PROJECT, stage: "s" },
            targets: {},
        });
        const next = setFirebaseProject(rc, "acme-prod");
        assert.deepEqual(JSON.parse(next), {
            projects: { default: "acme-prod", stage: "s" },
            targets: {},
        });
        assert.equal(setFirebaseProject(next, "acme-prod"), null);
        assert.equal(
            firebaseDefaultProject(setFirebaseProject(null, "acme-prod")),
            "acme-prod"
        );
    });
});

describe("pending features", () => {
    it("lists only what is on, plus the support email", () => {
        const off = Object.fromEntries(
            Object.keys(createEmptyKickoff().features).map((id) => [id, false])
        );
        const none = pendingFeatures(kickoffWith({ features: off }));
        assert.equal(none.length, 1);
        assert.match(none[0], SUPPORT_EMAIL_ROW);
        const paid = pendingFeatures(
            kickoffWith({
                features: { ...off, payments: true },
                product: { mode: "simple" },
            })
        );
        assert.deepEqual(
            paid.map((line) => line.split(" ")[0]),
            ["Pagamentos", "Pagamentos", "NEXT_PUBLIC_APP_SUPPORT_EMAIL"]
        );
        assert.match(paid[1], SIMPLE_MODE);
    });
});

describe("plan", () => {
    const source = `{\n  "name": "${CORE_PACKAGE_NAME}"\n}\n`;
    const planFor = (patch = {}, kickoff = kickoffWith()) =>
        buildPlan(
            {
                kickoff,
                apps: Object.fromEntries(
                    APPS.map((app) => [
                        app,
                        { example: null, existingFile: null },
                    ])
                ),
                remotes: [],
                packageJson: source,
                firebaserc: null,
                readme: "# next-boilerplate\n",
                readmeDirty: false,
                readmeTemplate: null,
                specs: null,
                ...patch,
            },
            {}
        );
    const lineFor = (lines, start) =>
        lines.find((line) => line.startsWith(start));

    it("keeps what it cannot build", () => {
        const { changes, kept } = planFor();
        assert.deepEqual(
            changes.map((change) => change.path),
            ["package.json"]
        );
        for (const app of APPS) {
            assert.notEqual(lineFor(kept, `apps/${app} `), undefined, app);
        }
        assert.notEqual(lineFor(kept, "README.md"), undefined);
    });

    it("leaves the name to the person when it has no latin letter", () => {
        const { changes, pending } = planFor(
            {},
            kickoffWith({ product: { name: "日本" } })
        );
        assert.deepEqual(changes, []);
        assert.notEqual(lineFor(pending, "package.json"), undefined);
    });

    it("suggests another remote name when upstream is taken", () => {
        assert.equal(
            lineFor(planFor().pending, "Remoto do core").includes(
                "git remote add upstream "
            ),
            true
        );
        const taken = planFor({
            remotes: [{ name: "upstream", url: OTHER_URLS[0] }],
        });
        assert.equal(
            lineFor(taken.pending, "Remoto do core").includes(
                "git remote add core "
            ),
            true
        );
        const present = planFor({
            remotes: [{ name: "base", url: CORE_URLS[0] }],
        });
        assert.equal(lineFor(present.pending, "Remoto do core"), undefined);
    });

    it("reports empty kickoff fields and an unconfirmed layout", () => {
        const { pending } = planFor();
        assert.equal(
            lineFor(pending, "Campos vazios").endsWith(
                "product.tagline, brand.logoUrl"
            ),
            true
        );
        assert.notEqual(lineFor(pending, "Modo de uso"), undefined);
        const full = planFor(
            {},
            kickoffWith({
                product: { tagline: "Marque." },
                brand: { logoUrl: "https://example.com/logo.png" },
                appLayout: { confirmed: true },
            })
        );
        assert.equal(lineFor(full.pending, "Campos vazios"), undefined);
        assert.equal(lineFor(full.pending, "Modo de uso"), undefined);
    });
});

const isCoreOrigin = () => {
    try {
        return isCoreCheckout(
            parseRemotes(
                execFileSync("git", ["-C", repoRoot, "remote", "-v"], {
                    encoding: "utf8",
                    stdio: ["ignore", "pipe", "ignore"],
                })
            )
        );
    } catch {
        return false;
    }
};

// A fork changes these three on purpose.
describe("core identity", { skip: !isCoreOrigin() }, () => {
    it("matches the constants the command looks for", () => {
        assert.equal(JSON.parse(read("package.json")).name, CORE_PACKAGE_NAME);
        assert.equal(
            firebaseDefaultProject(read(".firebaserc")),
            CORE_FIREBASE_PROJECT
        );
        assert.equal(isCoreReadme(read("README.md")), true);
    });
});

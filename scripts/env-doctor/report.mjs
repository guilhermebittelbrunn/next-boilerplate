const APPS = ["api", "app", "web"];
const STATE_WIDTH = 12;
const LEVEL_WIDTH = 8;

export const counted = (total, word) =>
    `${total} ${word}${total === 1 ? "" : "s"}`;

const issueLines = (issues) => {
    const merged = new Map();
    for (const { name, app, text } of issues) {
        const key = `${name} ${text}`;
        const line = merged.get(key) ?? { name, text, apps: [] };
        line.apps.push(app);
        merged.set(key, line);
    }
    return [...merged.values()].map(
        ({ name, apps, text }) => `  ${name} (${apps.join(", ")}): ${text}`
    );
};

const section = (title, lines) =>
    lines.length ? ["", `${title} (${lines.length})`, ...lines] : [];

const featureLine = ({ label, state, missing }) => {
    const detail = missing.length ? `: falta ${missing.join(", ")}` : "";
    return `  ${state.padEnd(STATE_WIDTH)}${label}${detail}`;
};

/** Returns the text and the totals, which count the merged lines that are shown. */
export const renderReport = ({
    production,
    files,
    issues,
    notices,
    features,
}) => {
    const errors = issueLines(issues.filter((item) => item.level === "erro"));
    const warnings = [
        ...issueLines(issues.filter((item) => item.level === "aviso")),
        ...notices.map((notice) => `  ${notice}`),
    ];
    const lines = [
        `Ambiente de ${production ? "produção" : "desenvolvimento"}`,
        ...APPS.map(
            (app) => `  ${app}  ${files[app].join(", ") || "nenhum arquivo"}`
        ),
        ...section("Erros", errors),
        ...section("Avisos", warnings),
        "",
        "Recursos opcionais",
        ...features.map(featureLine),
        "",
    ];
    return {
        text: `${lines.join("\n")}\n`,
        errors: errors.length,
        warnings: warnings.length,
    };
};

export const renderConnections = (connections) =>
    `${[
        "Conexões",
        ...connections.map(
            ({ service, level, text }) =>
                `  ${level.padEnd(LEVEL_WIDTH)}${service}: ${text}`
        ),
        "",
    ].join("\n")}\n`;

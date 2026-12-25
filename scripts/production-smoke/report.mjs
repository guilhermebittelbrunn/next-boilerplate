const STATUS_ICONS = { pass: "✅", fail: "❌", skip: "🔒" };
const EVIDENCE_LIMIT = 200;
const CONTROL_CHARACTERS = /[\p{Cc}\p{Cf}]/gu;
const WHITESPACE = /\s+/g;
const MARKDOWN_SYNTAX = /[\\|<[`]/g;

/** Evidence quotes what the other side sent, so it cannot reach the terminal or the table raw. */
export const sanitize = (value) =>
    value
        .replace(WHITESPACE, " ")
        .replace(CONTROL_CHARACTERS, "")
        .slice(0, EVIDENCE_LIMIT)
        .replace(MARKDOWN_SYNTAX, "\\$&");

const count = (total, singular, plural) =>
    `${total} ${total === 1 ? singular : plural}`;

const pad = (value) => String(value).padStart(2, "0");

const timestamp = (date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;

export function renderReport({ web, app, api }, rows, now = new Date()) {
    const byStatus = (status) => rows.filter((row) => row.status === status);
    const ids = (list) => [...new Set(list.map((row) => row.id))].join(", ");
    const failed = byStatus("fail");
    const red = failed.filter((row) => row.severity === "🔴");
    const skipped = byStatus("skip");

    return [
        "## Conferência do produto no ar",
        "",
        `${timestamp(now)} · landing ${web} · painel ${app} · API ${api} · ${web === app ? "single" : "split"}`,
        "",
        "| # | Item | Status | Gravidade | Evidência |",
        "|---|------|--------|-----------|-----------|",
        ...rows.map(
            (row) =>
                `| ${row.id} | ${row.title} | ${STATUS_ICONS[row.status]} | ${row.severity} | ${sanitize(row.evidence)} |`
        ),
        "",
        `${rows.length} itens: ${count(byStatus("pass").length, "aprovado", "aprovados")}, ${count(failed.length, "reprovado", "reprovados")} (${red.length} 🔴, ${failed.length - red.length} 🟡), ${count(skipped.length, "não verificado", "não verificados")}.`,
        "",
        ...(red.length ? [`Reprovado 🔴: ${ids(red)}.`] : []),
        ...(skipped.length
            ? [
                  `Não verificado: ${ids(skipped)}. Abra no navegador ou confira pelo roteiro antes de aprovar a entrega.`,
              ]
            : []),
        "",
        "Esta conferência olha de fora, sem login. Ela não cobre cadastro, pagamento, painel dos serviços, as outras coleções do",
        "Firestore, o que uma conta logada consegue ler nele, o App Check, o PageSpeed, nem se o texto das políticas e a imagem",
        "social são os do produto. Tudo aprovado aqui não quer dizer que a entrega está aprovada.",
    ].join("\n");
}

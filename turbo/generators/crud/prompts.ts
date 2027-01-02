import { cancel, confirm, intro, isCancel, select, text } from "@clack/prompts";
import { FIELD_TYPES, type Resource, validateAnswers } from "./answers";
import { LOCALES } from "./names";

async function answer<Value>(question: Promise<Value | symbol>) {
    const value = await question;
    if (isCancel(value)) {
        cancel("Cancelled. Nothing was written.");
        throw new Error("Cancelled");
    }
    return value as Value;
}

const ask = async (message: string, initialValue = "") =>
    (
        (await answer(text({ message, initialValue, defaultValue: "" }))) ?? ""
    ).trim();

/** An empty label is left out, and the generator falls back to the identifier. */
async function askLabels(subject: string) {
    const labels: Record<string, string> = {};
    for (const locale of LOCALES) {
        labels[locale] = await ask(`Label of ${subject} in ${locale}`);
    }
    return labels;
}

async function askOptions() {
    const options: { value: string; labels: Record<string, string> }[] = [];
    while (true) {
        const value = await ask("Option value (leave empty to finish)");
        if (!value) {
            return options;
        }
        options.push({ value, labels: await askLabels(value) });
    }
}

async function askField(name: string) {
    const type = await answer(
        select({
            message: `Type of ${name}`,
            options: FIELD_TYPES.map((value) => ({ value, label: value })),
        })
    );
    const flag = await answer(
        confirm({
            message:
                type === "switch"
                    ? `Should ${name} start on?`
                    : `Is ${name} required?`,
            initialValue: false,
        })
    );
    return {
        name,
        type,
        ...(type === "switch" ? { default: flag } : { required: flag }),
        labels: await askLabels(name),
        ...(type === "select" && { options: await askOptions() }),
    };
}

export async function promptAnswers(): Promise<Resource> {
    intro("New organization resource");
    const singular = await ask("Singular name in camelCase, such as product");
    const plural = await ask("Plural name", `${singular}s`);

    const singularLabels = await askLabels(singular);
    const pluralLabels = await askLabels(plural);
    const labels = Object.fromEntries(
        LOCALES.map((locale) => [
            locale,
            {
                singular: singularLabels[locale],
                plural: pluralLabels[locale],
            },
        ])
    );

    const fields: Awaited<ReturnType<typeof askField>>[] = [];
    while (true) {
        const name = await ask("Field name (leave empty to finish)");
        if (!name) {
            break;
        }
        fields.push(await askField(name));
    }

    return validateAnswers({ singular, plural, labels, fields });
}

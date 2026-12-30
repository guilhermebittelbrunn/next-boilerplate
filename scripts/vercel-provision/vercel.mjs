const API = "https://api.vercel.com";
const TIMEOUT_MS = 30_000;
const MAX_RETRY_SECONDS = 60;
const MS_PER_SECOND = 1000;
const STATUS = {
    ok: 200,
    redirect: 300,
    unauthorized: 401,
    paymentRequired: 402,
    forbidden: 403,
    notFound: 404,
    conflict: 409,
    tooManyRequests: 429,
    clientError: 400,
    serverError: 500,
};
/** The only branch `git.deploymentEnabled` lets each vercel.json deploy. */
export const PRODUCTION_BRANCH = "production";
const SAFE_CODE = /^[\w-]{1,64}$/;

export class ProvisionError extends Error {}

export const createClient = ({ token, team, fetch, wait }) => {
    const send = async (method, path, body) => {
        const url = new URL(path, API);
        if (team) {
            url.searchParams.set("slug", team);
        }
        try {
            const response = await fetch(url.href, {
                method,
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: body && JSON.stringify(body),
                // A redirect would carry the token and the values elsewhere.
                redirect: "error",
                signal: AbortSignal.timeout(TIMEOUT_MS),
            });
            return {
                status: response.status,
                retryAfter: response.headers.get("retry-after"),
                data: await response.json().catch(() => null),
            };
        } catch {
            // The error object may quote the request, token included.
            return { status: 0, data: null };
        }
    };

    return {
        redact: (text) => String(text).replaceAll(token, "[oculto]"),
        request: async (method, path, body) => {
            const first = await send(method, path, body);
            if (first.status !== STATUS.tooManyRequests) {
                return first;
            }
            const seconds = Number(first.retryAfter) || MAX_RETRY_SECONDS;
            await wait(Math.min(seconds, MAX_RETRY_SECONDS) * MS_PER_SECOND);
            return send(method, path, body);
        },
    };
};

const isOk = (status) => status >= STATUS.ok && status < STATUS.redirect;

const safeCode = (code, status) => {
    if (code) {
        return SAFE_CODE.test(code) ? code : "erro";
    }
    return status ? `HTTP ${status}` : "a Vercel não respondeu";
};

// Only for project endpoints: those requests carry no variable value, so the
// message cannot echo one.
const describe = (client, { status, data }) => {
    const code = safeCode(data?.error?.code, status);
    const message = data?.error?.message;
    return message ? `${code}: ${client.redact(message)}` : code;
};

const readProjects = async (client, projects) => {
    const found = [];
    for (const project of projects) {
        const response = await client.request(
            "GET",
            `/v9/projects/${encodeURIComponent(project.name)}`
        );
        if (response.status === STATUS.notFound) {
            found.push({ ...project, existing: null });
        } else if (response.status === STATUS.ok && response.data?.id) {
            found.push({ ...project, existing: response.data });
        } else if (
            response.status === STATUS.unauthorized ||
            response.status === STATUS.forbidden
        ) {
            throw new ProvisionError(
                `A Vercel recusou o token (HTTP ${response.status}): inválido, expirado ou sem acesso ao time. Se os projetos são de um time, informe --team=<slug>. Nada foi alterado.`
            );
        } else {
            throw new ProvisionError(
                `Não foi possível ler o projeto ${project.name} (${describe(client, response)}). Nada foi alterado.`
            );
        }
    }
    return found;
};

const linkedRepo = (link) => `${link.org}/${link.repo}`;

const warnOtherBranch = (name, { productionBranch }, report) => {
    if (productionBranch && productionBranch !== PRODUCTION_BRANCH) {
        report(
            `Aviso: ${name} publica a branch ${productionBranch}, e os vercel.json só liberam a ${PRODUCTION_BRANCH}. Troque em Settings > Environments > Production > Branch Tracking.`
        );
    }
};

const checkExisting = (found, { repo, nodeVersion, report }) => {
    const wrong = [];
    for (const { name, rootDirectory, existing } of found) {
        if (!existing) {
            continue;
        }
        const { link } = existing;
        if (existing.rootDirectory !== rootDirectory) {
            wrong.push(`${name}: a pasta raiz não é ${rootDirectory}`);
        }
        if (!link) {
            report(`Aviso: ${name} não está ligado a um repositório.`);
        } else if (linkedRepo(link).toLowerCase() !== repo.toLowerCase()) {
            wrong.push(`${name}: está ligado a outro repositório`);
        } else {
            warnOtherBranch(name, link, report);
        }
        if (existing.nodeVersion && existing.nodeVersion !== nodeVersion) {
            report(
                `Aviso: ${name} usa um Node diferente de ${nodeVersion}. Ajuste no painel.`
            );
        }
    }
    if (wrong.length > 0) {
        throw new ProvisionError(
            `Projeto existente não confere, então os segredos não foram enviados e nada foi alterado.\n  ${wrong.join("\n  ")}`
        );
    }
};

const creationError = (client, response, { project, repo, created }) => {
    const { status } = response;
    const lines = [
        `Não foi possível criar o projeto ${project.name} (${describe(client, response)}).`,
    ];
    if (status === STATUS.conflict) {
        lines.push(
            "O nome já está em uso. Rode de novo ou confira o time com --team."
        );
    }
    if (status === STATUS.paymentRequired) {
        lines.push("A conta da Vercel tem uma pendência de pagamento.");
    }
    lines.push(
        created.length > 0
            ? `Já criados: ${created.join(", ")}. Nenhuma variável foi enviada.`
            : "Nenhuma variável foi enviada."
    );
    if (status >= STATUS.clientError && status < STATUS.serverError) {
        lines.push(
            `Se o motivo for o repositório: instale o aplicativo da Vercel no GitHub e libere ${repo} em GitHub > Settings > Applications > Vercel > Configure. Depois rode o comando de novo.`
        );
    }
    return new ProvisionError(lines.join("\n"));
};

const createMissing = async (client, found, { repo, nodeVersion, report }) => {
    const ready = [];
    const created = [];
    const failures = [];
    for (const project of found) {
        if (project.existing) {
            report(`${project.name}: já existe, reaproveitado.`);
            ready.push({ ...project, id: project.existing.id });
            continue;
        }
        const response = await client.request("POST", "/v11/projects", {
            name: project.name,
            framework: "nextjs",
            rootDirectory: project.rootDirectory,
            gitRepository: { type: "github", repo },
        });
        if (!(isOk(response.status) && response.data?.id)) {
            throw creationError(client, response, { project, repo, created });
        }
        const { id } = response.data;
        created.push(project.name);
        report(`${project.name}: criado em ${project.rootDirectory}.`);
        const patch = await client.request(
            "PATCH",
            `/v9/projects/${encodeURIComponent(id)}`,
            { nodeVersion }
        );
        if (!isOk(patch.status)) {
            failures.push(
                `${project.name}: o Node ${nodeVersion} não foi fixado (${describe(client, patch)}). Ajuste no painel.`
            );
        }
        const branch = await client.request(
            "PATCH",
            `/v9/projects/${encodeURIComponent(id)}/branch`,
            { branch: PRODUCTION_BRANCH }
        );
        if (!isOk(branch.status)) {
            failures.push(
                `${project.name}: a branch de produção não virou ${PRODUCTION_BRANCH} (${describe(client, branch)}). Confira se ela existe no GitHub e troque em Settings > Environments > Production > Branch Tracking.`
            );
        }
        ready.push({ ...project, id });
    }
    return { ready, failures };
};

/** Never reads `message` or `value` from the response: both can carry a secret. */
const sendVariables = async (client, project) => {
    const keys = project.variables.map((variable) => variable.key);
    if (keys.length === 0) {
        return [];
    }
    const { status, data } = await client.request(
        "POST",
        `/v10/projects/${encodeURIComponent(project.id)}/env?upsert=true`,
        project.variables
    );
    if (!(isOk(status) && Array.isArray(data?.failed))) {
        const code = isOk(status)
            ? "resposta-inesperada"
            : safeCode(data?.error?.code, status);
        return keys.map((key) => ({ project: project.name, key, code }));
    }
    return data.failed.map(({ error }) => {
        const key = error?.envVarKey ?? error?.key;
        return {
            project: project.name,
            key: keys.includes(key) ? key : "(nome não informado)",
            code: safeCode(error?.code),
        };
    });
};

const productionUrl = async (client, project) => {
    const { data } = await client.request(
        "GET",
        `/v9/projects/${encodeURIComponent(project.id)}/domains`
    );
    const domain = data?.domains?.find(
        (item) =>
            item.name.endsWith(".vercel.app") &&
            item.verified &&
            !(item.redirect || item.gitBranch || item.customEnvironmentId)
    );
    return domain ? `https://${domain.name}` : null;
};

export const provision = async ({
    client,
    projects,
    repo,
    nodeVersion,
    layout,
    report,
}) => {
    const found = await readProjects(client, projects);
    const options = { repo, nodeVersion, report };
    checkExisting(found, options);
    const { ready, failures: settings } = await createMissing(
        client,
        found,
        options
    );

    const failures = [];
    for (const project of ready) {
        const failed = await sendVariables(client, project);
        const sent = Math.max(project.variables.length - failed.length, 0);
        report(`${project.name}: ${sent} variáveis enviadas.`);
        failures.push(...failed);
    }

    const panel =
        layout === "single" && ready.find((item) => item.app === "app");
    const appUrl = panel ? await productionUrl(client, panel) : undefined;
    return { settings, failures, appUrl };
};

export const createEnv = ({ extends: inherited = [], server, client }) => ({
    declared: [
        ...inherited.flatMap((entry) => entry.declared ?? []),
        { ...server, ...client },
    ],
});

export const env = new Proxy(
    {},
    { get: (_target, name) => process.env[name] || undefined }
);

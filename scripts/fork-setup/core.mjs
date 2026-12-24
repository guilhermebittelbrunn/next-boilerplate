export const CORE_PACKAGE_NAME = "next-forge";
export const CORE_README_TITLE = "next-boilerplate";
export const CORE_FIREBASE_PROJECT = "next-boilerplate-576d0";
export const CORE_REPOSITORY = "guilhermebittelbrunn/next-boilerplate";
export const CORE_REPOSITORY_URL = `https://github.com/${CORE_REPOSITORY}.git`;

const URL_REMOTE = /^(?:https?|ssh|git):\/\/[^/\s]+\/(.+)$/i;
const SCP_REMOTE = /^(?:[^/@\s]+@)?[^:/\s]{2,}:\/?(?!\/)(.+)$/;
const REMOTE_LINE = /^(\S+)\t(.+?) \((?:fetch|push)\)/;
const TRAILING_SLASHES = /\/+$/;
const GIT_SUFFIX = /\.git$/i;

/** A local path or `file://` is never the core, even when the folder has the same name. */
export const isCoreRemoteUrl = (url) => {
    const match = URL_REMOTE.exec(url) ?? SCP_REMOTE.exec(url);
    if (!match) {
        return false;
    }
    const repository = match[1]
        .replace(TRAILING_SLASHES, "")
        .replace(GIT_SUFFIX, "")
        .toLowerCase();
    return repository === CORE_REPOSITORY;
};

/** Output of `git remote -v` */
export const parseRemotes = (stdout) =>
    stdout.split("\n").flatMap((line) => {
        const match = REMOTE_LINE.exec(line);
        return match ? [{ name: match[1], url: match[2] }] : [];
    });

export const isCoreCheckout = (remotes) =>
    remotes.some(({ name, url }) => name === "origin" && isCoreRemoteUrl(url));

export const coreRemoteNames = (remotes) => [
    ...new Set(
        remotes
            .filter(({ url }) => isCoreRemoteUrl(url))
            .map(({ name }) => name)
    ),
];

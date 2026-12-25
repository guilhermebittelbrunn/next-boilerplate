export const USER_AGENT = "production-smoke/1.0";

const TIMEOUT_MS = 15_000;
const ERROR_CODE = /^[A-Z0-9_]+$/;

const errorCode = (error) => {
    if (error.name === "TimeoutError") {
        return "TIMEOUT";
    }
    const code = error.cause?.code;
    return ERROR_CODE.test(code) ? code : "FETCH_FAILED";
};

const send = async (url, { method, headers, readBody }, timeoutMs) => {
    const response = await fetch(url, {
        method,
        headers: { "user-agent": USER_AGENT, ...headers },
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
    });
    let body = "";
    if (readBody(response.status)) {
        body = await response.text();
    } else {
        await response.body?.cancel();
    }
    return {
        status: response.status,
        headers: response.headers,
        body,
        url,
    };
};

/** A network failure or timeout is retried once; an HTTP answer never is. */
export function createClient({ timeoutMs = TIMEOUT_MS } = {}) {
    const cache = new Map();

    return (
        url,
        { method = "GET", headers = {}, readBody = () => true } = {}
    ) => {
        const key = JSON.stringify([method, url, headers]);
        if (!cache.has(key)) {
            const attempt = () =>
                send(url, { method, headers, readBody }, timeoutMs);
            cache.set(
                key,
                attempt()
                    .catch(attempt)
                    .catch((error) => ({ error: errorCode(error), url }))
            );
        }
        return cache.get(key);
    };
}

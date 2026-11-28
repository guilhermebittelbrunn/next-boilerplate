import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

// Next answers HEAD from the GET handler and the proxy answers the OPTIONS preflight,
// so both are accepted even though no route exports them.
const implicitMethods = (allowed: readonly HttpMethod[]) =>
    allowed.includes("GET") ? ["HEAD", "OPTIONS"] : ["OPTIONS"];

export const methodNotAllowed = (allowed: readonly HttpMethod[]) => {
    const allowHeader = [...allowed, ...implicitMethods(allowed)].join(", ");

    return (): Response =>
        Response.json(
            { error: { code: "METHOD_NOT_ALLOWED" } },
            {
                status: HTTP_STATUS.METHOD_NOT_ALLOWED,
                headers: { Allow: allowHeader },
            }
        );
};

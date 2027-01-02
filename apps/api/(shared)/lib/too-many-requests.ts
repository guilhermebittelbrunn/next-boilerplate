import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";

export function tooManyRequests(
    code: string,
    retryAfterSeconds: number
): Response {
    return Response.json(
        { error: { code } },
        {
            status: HTTP_STATUS.TOO_MANY_REQUESTS,
            headers: { "Retry-After": String(retryAfterSeconds) },
        }
    );
}

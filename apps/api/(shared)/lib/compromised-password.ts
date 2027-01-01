import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { passwordCompromisedResponse } from "@/(shared)/validation/password.schema";
import { isCommonPassword } from "./common-passwords";
import { isPwnedPassword } from "./pwned-passwords";

/** The response that refuses a new password, or `null` when it may be saved. */
export async function refuseCompromisedPassword(
    password: string,
    req: Request
): Promise<Response | null> {
    const refused =
        isCommonPassword(password) ||
        (await isPwnedPassword(password, requestIdFrom(req)));
    return refused ? passwordCompromisedResponse() : null;
}

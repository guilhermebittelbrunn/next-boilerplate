/** Same bound the API accepts for the `userId` filter. */
const USER_ID_MAX = 128;

export function parseAuditUserParam(
    value: string | string[] | undefined
): string | undefined {
    if (typeof value !== "string") {
        return;
    }
    const userId = value.trim();
    return userId && userId.length <= USER_ID_MAX ? userId : undefined;
}

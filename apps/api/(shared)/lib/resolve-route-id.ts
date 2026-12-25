/**
 * Next.js App Router context for dynamic `[id]` segments (sync or async `params`).
 */
export type RouteIdParamsContext = {
    params: { id: string } | Promise<{ id: string }>;
};

export async function resolveIdFromContext(
    ctx: RouteIdParamsContext
): Promise<string> {
    const resolvedParams = await ctx.params;
    return resolvedParams.id;
}

export type EntityAttachmentParamsContext = {
    params:
        | { id: string; attachmentId: string }
        | Promise<{ id: string; attachmentId: string }>;
};

export async function resolveAttachmentParamsFromContext(
    ctx: EntityAttachmentParamsContext
): Promise<{ id: string; attachmentId: string }> {
    return await ctx.params;
}

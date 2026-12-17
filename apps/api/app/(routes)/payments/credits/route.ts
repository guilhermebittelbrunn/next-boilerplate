import { creditRepository } from "@/(shared)/repositories/credit.repository";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

/** Read without the provider: it answers with billing off too, as a zero balance. */
export const GET = requireCommonPanelApi(async (_req, ctx) => {
    const balance = await creditRepository.getBalance(ctx.subjectProfile.id);
    return Response.json({ data: { balance } });
});

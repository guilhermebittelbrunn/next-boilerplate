import type { CreditBalanceDTO } from "@repo/sdk/src/types";
import { lowCreditBalance } from "@/(shared)/lib/credits";
import { creditRepository } from "@/(shared)/repositories/credit.repository";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

/** Read without the provider: it answers with billing off too, as a zero balance. */
export const GET = requireCommonPanelApi(async (_req, ctx) => {
    const balance = await creditRepository.getBalance(ctx.subjectProfile.id);
    const minimum = lowCreditBalance();
    return Response.json({
        data: {
            balance,
            low: minimum !== null && balance < minimum,
        } satisfies CreditBalanceDTO,
    });
});

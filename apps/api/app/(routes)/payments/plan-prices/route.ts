import { getStripe } from "@repo/payments";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { isSellingEnabled } from "@/(shared)/lib/billing";
import { listPlanPrices } from "@/(shared)/lib/plan-price";
import { requireAdminApi } from "@/app/(guards)/admin";

export const GET = requireAdminApi(async (req) => {
    const stripe = getStripe();
    if (!(stripe && isSellingEnabled())) {
        return Response.json({ data: { enabled: false, plans: [] } });
    }

    const result = await listPlanPrices(stripe, requestIdFrom(req));
    if (!result.ok) {
        return Response.json(
            { error: { code: result.code } },
            { status: result.status }
        );
    }

    return Response.json({ data: { enabled: true, plans: result.value } });
});

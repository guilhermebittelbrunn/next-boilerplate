import { describe, expect, it, vi } from "vitest";
import PaymentsActions from "../src/actions/payments/action";
import type { Client } from "../src/client/index";

const request = vi
    .fn()
    .mockResolvedValue({ data: { data: { enabled: true } } });
const actions = new PaymentsActions({ request } as unknown as Client);

describe("PaymentsActions plan prices", () => {
    it("lists the prices an admin can change", async () => {
        await expect(actions.listPlanPrices()).resolves.toEqual({
            enabled: true,
        });

        expect(request).toHaveBeenLastCalledWith({
            url: "/payments/plan-prices",
            method: "GET",
        });
    });

    it("puts the new amount under the encoded price id", async () => {
        await actions.updatePlanPrice("price_a/b", { unitAmount: 5990 });

        expect(request).toHaveBeenLastCalledWith({
            url: "/payments/plan-prices/price_a%2Fb",
            method: "PUT",
            data: { unitAmount: 5990 },
        });
    });
});

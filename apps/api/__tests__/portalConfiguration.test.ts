import type { Stripe } from "@repo/payments";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";
import {
    findPortalConfigurationId,
    PORTAL_CONFIGURATION_TTL_MS,
    resetPortalConfigurationCache,
} from "@/(shared)/lib/portal-configuration";

const list = vi.fn();
const stripe = {
    billingPortal: { configurations: { list } },
} as unknown as Stripe;

const OTHER = { id: "bpc_default", metadata: {} };
const OWN = { id: "bpc_own", metadata: { kickoff_portal: "true" } };

let warn: MockInstance<typeof console.warn>;

beforeEach(() => {
    list.mockReset().mockResolvedValue({ data: [OTHER, OWN] });
    resetPortalConfigurationCache();
    warn = vi.spyOn(console, "warn").mockImplementation(() => {
        return;
    });
});

afterEach(() => {
    warn.mockRestore();
    vi.useRealTimers();
});

describe("findPortalConfigurationId", () => {
    it("acha pelo metadado e guarda por uma hora", async () => {
        vi.useFakeTimers();

        expect(await findPortalConfigurationId(stripe)).toBe("bpc_own");
        expect(await findPortalConfigurationId(stripe)).toBe("bpc_own");
        expect(list).toHaveBeenCalledTimes(1);
        expect(list).toHaveBeenCalledWith({ active: true, limit: 100 });

        vi.advanceTimersByTime(PORTAL_CONFIGURATION_TTL_MS);
        await findPortalConfigurationId(stripe);

        expect(list).toHaveBeenCalledTimes(2);
    });

    it("guarda também a ausência", async () => {
        list.mockResolvedValue({ data: [OTHER] });

        expect(await findPortalConfigurationId(stripe)).toBeNull();
        expect(await findPortalConfigurationId(stripe)).toBeNull();
        expect(list).toHaveBeenCalledTimes(1);
    });

    it("não guarda a falha", async () => {
        list.mockRejectedValueOnce(new Error("offline"));

        expect(await findPortalConfigurationId(stripe)).toBeNull();
        expect(await findPortalConfigurationId(stripe)).toBe("bpc_own");
    });
});

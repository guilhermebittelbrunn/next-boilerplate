import { beforeEach, describe, expect, it, vi } from "vitest";
import PaymentsActions from "../src/actions/payments/action";
import type { Client } from "../src/client/index";

const requestMock = vi.fn();
const client = { request: requestMock } as unknown as Client;

beforeEach(() => {
    requestMock.mockReset();
});

describe("PaymentsActions.listCatalog", () => {
    it("lê o catálogo público com prazo, para a landing não esperar uma API travada", async () => {
        const catalog = { enabled: true, plans: [] };
        requestMock.mockResolvedValue({ data: { data: catalog } });

        const result = await new PaymentsActions(client).listCatalog();

        expect(result).toEqual(catalog);
        expect(requestMock).toHaveBeenCalledWith({
            url: "/payments/catalog",
            method: "GET",
            timeout: 5000,
        });
    });
});

describe("PaymentsActions — query de moeda", () => {
    it("repassa idioma e país ao catálogo público", async () => {
        requestMock.mockResolvedValue({
            data: { data: { enabled: true, plans: [] } },
        });

        await new PaymentsActions(client).listCatalog({
            locale: "en",
            country: "US",
        });

        expect(requestMock).toHaveBeenCalledWith({
            url: "/payments/catalog",
            method: "GET",
            params: { locale: "en", country: "US" },
            timeout: 5000,
        });
    });

    it("lista os planos da conta sem query quando nada é informado", async () => {
        requestMock.mockResolvedValue({
            data: { data: { enabled: false, plans: [] } },
        });

        await new PaymentsActions(client).listPlans();
        await new PaymentsActions(client).listPlans({ locale: "es" });

        expect(requestMock).toHaveBeenNthCalledWith(1, {
            url: "/payments/plans",
            method: "GET",
        });
        expect(requestMock).toHaveBeenNthCalledWith(2, {
            url: "/payments/plans",
            method: "GET",
            params: { locale: "es" },
        });
    });
});

const THIRD_CALL = 3;

describe("PaymentsActions — compra avulsa", () => {
    it("lista produtos avulsos, compras e abre o checkout de compra", async () => {
        requestMock
            .mockResolvedValueOnce({
                data: { data: { enabled: true, products: [] } },
            })
            .mockResolvedValueOnce({ data: { data: [] } })
            .mockResolvedValueOnce({ data: { data: { url: "https://x" } } });
        const actions = new PaymentsActions(client);

        await actions.listProducts({ locale: "en" });
        await actions.listPurchases();
        const redirect = await actions.createPurchase({
            priceId: "price_1",
            locale: "en",
        });

        expect(requestMock).toHaveBeenNthCalledWith(1, {
            url: "/payments/products",
            method: "GET",
            params: { locale: "en" },
        });
        expect(requestMock).toHaveBeenNthCalledWith(2, {
            url: "/payments/purchases",
            method: "GET",
        });
        expect(requestMock).toHaveBeenNthCalledWith(THIRD_CALL, {
            url: "/payments/purchases",
            method: "POST",
            data: { priceId: "price_1", locale: "en" },
        });
        expect(redirect).toEqual({ url: "https://x" });
    });
});

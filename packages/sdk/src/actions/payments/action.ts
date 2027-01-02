import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type {
    BillingSummaryDTO,
    CheckoutConfirmationDTO,
    ConfirmCheckoutRequest,
    CreateCheckoutRequest,
    CreatePurchaseRequest,
    CreditBalanceDTO,
    CreditEntryDTO,
    ListPlansQuery,
    OpenPortalRequest,
    PageDTO,
    PageQuery,
    PaymentPlansDTO,
    PaymentProductsDTO,
    PaymentRedirectDTO,
    PlanPricesDTO,
    PurchaseDTO,
    RequestWithdrawalRequest,
    UpdatedPlanPriceDTO,
    UpdatePlanPriceRequest,
    WithdrawalDTO,
    WithdrawalsDTO,
} from "../../types";

/**
 * The landing renders the catalog on every visit, so a slow API has to give up before it
 * holds the page load hostage.
 */
const CATALOG_TIMEOUT_MS = 5000;

const queryParams = (query: ListPlansQuery) =>
    Object.keys(query).length > 0 ? { params: query } : {};

export default class PaymentsActions {
    // biome-ignore lint/style/noParameterProperties: SDK client pattern
    constructor(private readonly client: Client) {
        this.client = client;
    }

    async listPlans(query: ListPlansQuery = {}): Promise<PaymentPlansDTO> {
        const { data } = await this.client.request<Response<PaymentPlansDTO>>({
            url: "/payments/plans",
            method: "GET",
            ...queryParams(query),
        });

        return data.data;
    }

    /** Public: answers without a session, for visitors who have no account yet. */
    async listCatalog(query: ListPlansQuery = {}): Promise<PaymentPlansDTO> {
        const { data } = await this.client.request<Response<PaymentPlansDTO>>({
            url: "/payments/catalog",
            method: "GET",
            ...queryParams(query),
            timeout: CATALOG_TIMEOUT_MS,
        });

        return data.data;
    }

    async createCheckout(
        body: CreateCheckoutRequest
    ): Promise<PaymentRedirectDTO> {
        const { data } = await this.client.request<
            Response<PaymentRedirectDTO>
        >({
            url: "/payments/checkout",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async confirmCheckout(
        body: ConfirmCheckoutRequest
    ): Promise<CheckoutConfirmationDTO> {
        const { data } = await this.client.request<
            Response<CheckoutConfirmationDTO>
        >({
            url: "/payments/checkout/confirm",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async openPortal(
        body: OpenPortalRequest = {}
    ): Promise<PaymentRedirectDTO> {
        const { data } = await this.client.request<
            Response<PaymentRedirectDTO>
        >({
            url: "/payments/portal",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async listProducts(
        query: ListPlansQuery = {}
    ): Promise<PaymentProductsDTO> {
        const { data } = await this.client.request<
            Response<PaymentProductsDTO>
        >({
            url: "/payments/products",
            method: "GET",
            ...queryParams(query),
        });

        return data.data;
    }

    async listPurchases(): Promise<PurchaseDTO[]> {
        const { data } = await this.client.request<Response<PurchaseDTO[]>>({
            url: "/payments/purchases",
            method: "GET",
        });

        return data.data;
    }

    async createPurchase(
        body: CreatePurchaseRequest
    ): Promise<PaymentRedirectDTO> {
        const { data } = await this.client.request<
            Response<PaymentRedirectDTO>
        >({
            url: "/payments/purchases",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async listWithdrawals(): Promise<WithdrawalsDTO> {
        const { data } = await this.client.request<Response<WithdrawalsDTO>>({
            url: "/payments/withdrawals",
            method: "GET",
        });

        return data.data;
    }

    async requestWithdrawal(
        body: RequestWithdrawalRequest
    ): Promise<WithdrawalDTO> {
        const { data } = await this.client.request<Response<WithdrawalDTO>>({
            url: "/payments/withdrawals",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async getCreditBalance(): Promise<CreditBalanceDTO> {
        const { data } = await this.client.request<Response<CreditBalanceDTO>>({
            url: "/payments/credits",
            method: "GET",
        });

        return data.data;
    }

    async listCreditEntries(
        query?: PageQuery
    ): Promise<PageDTO<CreditEntryDTO>> {
        const { data } = await this.client.request<
            Response<PageDTO<CreditEntryDTO>>
        >({
            url: "/payments/credits/entries",
            method: "GET",
            params: {
                ...(query?.limit ? { limit: query.limit } : {}),
                ...(query?.cursor ? { cursor: query.cursor } : {}),
            },
        });

        return data.data;
    }

    async listPlanPrices(): Promise<PlanPricesDTO> {
        const { data } = await this.client.request<Response<PlanPricesDTO>>({
            url: "/payments/plan-prices",
            method: "GET",
        });

        return data.data;
    }

    async updatePlanPrice(
        priceId: string,
        body: UpdatePlanPriceRequest
    ): Promise<UpdatedPlanPriceDTO> {
        const { data } = await this.client.request<
            Response<UpdatedPlanPriceDTO>
        >({
            url: `/payments/plan-prices/${encodeURIComponent(priceId)}`,
            method: "PUT",
            data: body,
        });

        return data.data;
    }

    async summary(): Promise<BillingSummaryDTO> {
        const { data } = await this.client.request<Response<BillingSummaryDTO>>(
            {
                url: "/payments/summary",
                method: "GET",
            }
        );

        return data.data;
    }
}

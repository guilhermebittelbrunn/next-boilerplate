import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type {
    AccountActivityItemDTO,
    AccountConfirmation,
    AccountDataExportDTO,
    AccountDTO,
    AccountEmailChangeRequested,
    AccountOtherSessionsRevoked,
    AccountRecoveryCodesDTO,
    AccountSecondFactorCodeRequest,
    AccountSecondFactorDisabled,
    AccountSecondFactorSetupDTO,
    AccountSecondFactorStatusDTO,
    AccountSessionDTO,
    AdvanceOnboardingRequest,
    ChangeEmailRequest,
    ChangePasswordRequest,
    DeleteAccountRequest,
    EmailsUnsubscribed,
    OnboardingStateDTO,
    PageDTO,
    PageQuery,
    SetPasswordRequest,
    SignInMethodLinkedRequest,
    UnsubscribeEmailsRequest,
    UpdateAccountRequest,
} from "../../types";

export default class AccountActions {
    // biome-ignore lint/style/noParameterProperties: SDK client pattern
    constructor(private readonly client: Client) {
        this.client = client;
    }

    async me(): Promise<AccountDTO> {
        const { data } = await this.client.request<Response<AccountDTO>>({
            url: "/account",
            method: "GET",
        });

        return data.data;
    }

    async update(body: UpdateAccountRequest): Promise<AccountDTO> {
        const { data } = await this.client.request<Response<AccountDTO>>({
            url: "/account",
            method: "PUT",
            data: body,
        });

        return data.data;
    }

    async unsubscribeEmails(
        body: UnsubscribeEmailsRequest
    ): Promise<EmailsUnsubscribed> {
        const { data } = await this.client.request<
            Response<EmailsUnsubscribed>
        >({
            url: "/email-preferences/unsubscribe",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async changePassword(
        body: ChangePasswordRequest
    ): Promise<AccountConfirmation> {
        const { data } = await this.client.request<
            Response<AccountConfirmation>
        >({
            url: "/account/password",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async setPassword(body: SetPasswordRequest): Promise<AccountConfirmation> {
        const { data } = await this.client.request<
            Response<AccountConfirmation>
        >({
            url: "/account/password/set",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    /** The link itself happens in the browser; this only records it once Firebase lists it. */
    async confirmSignInMethodLinked(
        body: SignInMethodLinkedRequest
    ): Promise<AccountConfirmation> {
        const { data } = await this.client.request<
            Response<AccountConfirmation>
        >({
            url: "/account/sign-in-methods/linked",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async unlinkSignInMethod(providerId: string): Promise<void> {
        await this.client.request({
            url: `/account/sign-in-methods/${encodeURIComponent(providerId)}`,
            method: "DELETE",
        });
    }

    async requestEmailChange(
        body: ChangeEmailRequest
    ): Promise<AccountEmailChangeRequested> {
        const { data } = await this.client.request<
            Response<AccountEmailChangeRequested>
        >({
            url: "/account/email",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async exportData(): Promise<AccountDataExportDTO> {
        const { data } = await this.client.request<
            Response<AccountDataExportDTO>
        >({
            url: "/account/export",
            method: "GET",
        });

        return data.data;
    }

    /**
     * Irreversible: the profile, the records and the Firebase Auth account are gone when
     * this resolves. Named apart from `delete` because every other action's `delete`
     * takes an id and issues an HTTP DELETE.
     */
    async deleteAccount(
        body: DeleteAccountRequest
    ): Promise<AccountConfirmation> {
        const { data } = await this.client.request<
            Response<AccountConfirmation>
        >({
            url: "/account/deletion",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    /** `null` means there is nothing left to do: the profile predates the flow. */
    async advanceOnboarding(
        body: AdvanceOnboardingRequest
    ): Promise<OnboardingStateDTO | null> {
        const { data } = await this.client.request<
            Response<OnboardingStateDTO | null>
        >({
            url: "/account/onboarding",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async revokeSessions(): Promise<AccountConfirmation> {
        const { data } = await this.client.request<
            Response<AccountConfirmation>
        >({
            url: "/account/sessions/revoke",
            method: "POST",
        });

        return data.data;
    }

    async listSessions(): Promise<AccountSessionDTO[]> {
        const { data } = await this.client.request<
            Response<AccountSessionDTO[]>
        >({
            url: "/account/sessions",
            method: "GET",
        });

        return data.data;
    }

    async listActivity(
        query?: PageQuery
    ): Promise<PageDTO<AccountActivityItemDTO>> {
        const { data } = await this.client.request<
            Response<PageDTO<AccountActivityItemDTO>>
        >({
            url: "/account/activity",
            method: "GET",
            params: {
                ...(query?.limit ? { limit: query.limit } : {}),
                ...(query?.cursor ? { cursor: query.cursor } : {}),
            },
        });

        return data.data;
    }

    async revokeSession(id: string): Promise<void> {
        await this.client.request({
            url: `/account/sessions/${encodeURIComponent(id)}`,
            method: "DELETE",
        });
    }

    /** Keeps the session making the call. */
    async revokeOtherSessions(): Promise<AccountOtherSessionsRevoked> {
        const { data } = await this.client.request<
            Response<AccountOtherSessionsRevoked>
        >({
            url: "/account/sessions/revoke-others",
            method: "POST",
        });

        return data.data;
    }

    async secondFactorStatus(): Promise<AccountSecondFactorStatusDTO> {
        const { data } = await this.client.request<
            Response<AccountSecondFactorStatusDTO>
        >({
            url: "/account/second-factor",
            method: "GET",
        });

        return data.data;
    }

    async startSecondFactorSetup(): Promise<AccountSecondFactorSetupDTO> {
        const { data } = await this.client.request<
            Response<AccountSecondFactorSetupDTO>
        >({
            url: "/account/second-factor/setup",
            method: "POST",
        });

        return data.data;
    }

    async enableSecondFactor(
        body: AccountSecondFactorCodeRequest
    ): Promise<AccountRecoveryCodesDTO> {
        const { data } = await this.client.request<
            Response<AccountRecoveryCodesDTO>
        >({
            url: "/account/second-factor/enable",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    /** Accepts an authenticator code or an unused recovery code. */
    async disableSecondFactor(
        body: AccountSecondFactorCodeRequest
    ): Promise<AccountSecondFactorDisabled> {
        const { data } = await this.client.request<
            Response<AccountSecondFactorDisabled>
        >({
            url: "/account/second-factor/disable",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    /** Accepts only an authenticator code; every previous recovery code stops working. */
    async regenerateRecoveryCodes(
        body: AccountSecondFactorCodeRequest
    ): Promise<AccountRecoveryCodesDTO> {
        const { data } = await this.client.request<
            Response<AccountRecoveryCodesDTO>
        >({
            url: "/account/second-factor/recovery-codes",
            method: "POST",
            data: body,
        });

        return data.data;
    }
}

import type BaseClient from "../../client/base";
import type { Response } from "../../client/type";
import type {
    OnboardingStateDTO,
    SignupOrigin,
    UserPreferences,
    UserType,
} from "../../types";

/** Only what the front-ends read. A field the API adds to the profile stays out until it is listed here. */
export type AuthMePayload = {
    uid: string;
    type: UserType | null;
    email: string | null;
    preferences: UserPreferences | null;
    onboarding: OnboardingStateDTO | null;
    /** True while a common account must confirm its address by code before using the panel. */
    emailVerificationRequired: boolean;
};

export type SignUpRequest = {
    email: string;
    password: string;
    /** Language of the verification code email. */
    locale?: string;
    signupOrigin?: SignupOrigin;
};

/**
 * Carries no account data: the caller signs in right after with the same credentials.
 * `emailVerificationRequired` reflects the deployment (email delivery configured), not the account.
 */
export type AuthAccountCreated = {
    created: true;
    emailVerificationRequired: boolean;
};

/** `idToken` is the Firebase ID token the provider popup produced, not the provider's own token. */
export type SocialSignInRequest = {
    idToken: string;
    /** Language of the lifecycle emails when this sign-in creates the account. */
    locale?: string;
    /** Ignored unless this sign-in is what creates the account. */
    signupOrigin?: SignupOrigin;
};

/** The session stays the client's own Firebase session; the API only resolves the profile. */
export type SocialSignInResponse = {
    user: AuthMePayload | null;
};

/** Who may create an account on their own. Existing accounts sign in under any of them. */
export type SignUpAccessMode = "open" | "invite" | "closed";

export type SignUpAccess = { mode: SignUpAccessMode; waitlist: boolean };

/** Federated provider ids (`google.com`, `github.com`, `microsoft.com`) the deployment accepts. */
export type SignInProvidersAvailability = { providers: string[] };

export type PasswordResetRequestBody = {
    email: string;
    /** Language of the email. Absent falls back to the fork's default locale. */
    locale?: string;
};

export type EmailLinkSignInAvailability = { enabled: boolean };

export type EmailLinkSignInRequestBody = {
    email: string;
    /** Language of the email. Absent falls back to the fork's default locale. */
    locale?: string;
};

export type PasswordResetConfirmBody = {
    oobCode: string;
    password: string;
};

export type EmailVerificationSendBody = {
    locale?: string;
};

export type EmailVerificationConfirmBody = {
    oobCode: string;
};

export type EmailVerificationCodeStatus = {
    required: boolean;
    pending: boolean;
    expiresAt: string | null;
    resendAvailableAt: string | null;
};

export type EmailVerificationCodeSendBody = {
    /** Language of the email. Absent falls back to the fork's default locale. */
    locale?: string;
};

export type EmailVerificationCodeSent = {
    sent: true;
    expiresAt: string;
    resendAvailableAt: string;
};

export type EmailVerificationCodeConfirmBody = {
    code: string;
};

export type EmailChangeConfirmBody = {
    oobCode: string;
};

/**
 * Deliberately carries no information: a password reset request answers the same
 * way whether or not the address has an account.
 */
export type AuthActionRequested = { requested: true };

export type AuthActionConfirmed = { confirmed: true };

export type AuthSessionStanding = { active: true };

/** Exactly one of the two: the authenticator code, or a single-use recovery code. */
export type AuthSecondFactorVerifyRequest =
    | { code: string; recoveryCode?: never }
    | { recoveryCode: string; code?: never };

export type AuthSecondFactorVerified = { verified: true };

/** The sign-up page waits on this answer before it renders. */
const SIGN_UP_ACCESS_TIMEOUT_MS = 3000;

/**
 * The front-ends ask on the way to writing the session cookie and from their proxy, so a
 * slow API has to give up before it holds a page load hostage.
 */
const SESSION_STANDING_TIMEOUT_MS = 3000;

export default class AuthActions {
    private readonly client: BaseClient;

    constructor(client: BaseClient) {
        this.client = client;
    }

    async me(): Promise<AuthMePayload> {
        const { data } = await this.client.request<Response<AuthMePayload>>({
            url: "/auth/me",
            method: "GET",
        });

        return data.data;
    }

    async signUp(body: SignUpRequest): Promise<AuthAccountCreated> {
        const { data } = await this.client.request<
            Response<AuthAccountCreated>
        >({
            url: "/auth/sign-up",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async signUpAccess(): Promise<SignUpAccess> {
        const { data } = await this.client.request<Response<SignUpAccess>>({
            url: "/auth/sign-up",
            method: "GET",
            timeout: SIGN_UP_ACCESS_TIMEOUT_MS,
        });

        return data.data;
    }

    async signInWithProvider(
        body: SocialSignInRequest
    ): Promise<SocialSignInResponse> {
        const { data } = await this.client.request<SocialSignInResponse>({
            url: "/auth/sign-in/provider",
            method: "POST",
            data: body,
        });

        return data;
    }

    async signInProviders(): Promise<SignInProvidersAvailability> {
        const { data } = await this.client.request<
            Response<SignInProvidersAvailability>
        >({
            url: "/auth/sign-in/provider",
            method: "GET",
        });

        return data.data;
    }

    async requestPasswordReset(
        body: PasswordResetRequestBody
    ): Promise<AuthActionRequested> {
        const { data } = await this.client.request<
            Response<AuthActionRequested>
        >({
            url: "/auth/password/reset-request",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async emailLinkSignInAvailability(): Promise<EmailLinkSignInAvailability> {
        const { data } = await this.client.request<
            Response<EmailLinkSignInAvailability>
        >({
            url: "/auth/sign-in/email-link",
            method: "GET",
        });

        return data.data;
    }

    async requestEmailLinkSignIn(
        body: EmailLinkSignInRequestBody
    ): Promise<AuthActionRequested> {
        const { data } = await this.client.request<
            Response<AuthActionRequested>
        >({
            url: "/auth/sign-in/email-link/request",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async confirmPasswordReset(
        body: PasswordResetConfirmBody
    ): Promise<AuthActionConfirmed> {
        const { data } = await this.client.request<
            Response<AuthActionConfirmed>
        >({
            url: "/auth/password/reset",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async sendEmailVerification(
        body?: EmailVerificationSendBody
    ): Promise<AuthActionRequested> {
        const { data } = await this.client.request<
            Response<AuthActionRequested>
        >({
            url: "/auth/email-verification/send",
            method: "POST",
            data: body ?? {},
        });

        return data.data;
    }

    async confirmEmailVerification(
        body: EmailVerificationConfirmBody
    ): Promise<AuthActionConfirmed> {
        const { data } = await this.client.request<
            Response<AuthActionConfirmed>
        >({
            url: "/auth/email-verification/confirm",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async emailVerificationCodeStatus(): Promise<EmailVerificationCodeStatus> {
        const { data } = await this.client.request<
            Response<EmailVerificationCodeStatus>
        >({
            url: "/auth/email-verification/code",
            method: "GET",
        });

        return data.data;
    }

    /** Answers `{ requested: true }` without sending when the account needs no code. */
    async sendEmailVerificationCode(
        body?: EmailVerificationCodeSendBody
    ): Promise<EmailVerificationCodeSent | AuthActionRequested> {
        const { data } = await this.client.request<
            Response<EmailVerificationCodeSent | AuthActionRequested>
        >({
            url: "/auth/email-verification/code",
            method: "POST",
            data: body ?? {},
        });

        return data.data;
    }

    async confirmEmailVerificationCode(
        body: EmailVerificationCodeConfirmBody
    ): Promise<AuthActionConfirmed> {
        const { data } = await this.client.request<
            Response<AuthActionConfirmed>
        >({
            url: "/auth/email-verification/code/confirm",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async confirmEmailChange(
        body: EmailChangeConfirmBody
    ): Promise<AuthActionConfirmed> {
        const { data } = await this.client.request<
            Response<AuthActionConfirmed>
        >({
            url: "/auth/email-change/confirm",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    /** Answers 401 `AUTH_SESSION_REVOKED` for a session ended from another device. */
    async sessionStanding(): Promise<AuthSessionStanding> {
        const { data } = await this.client.request<
            Response<AuthSessionStanding>
        >({
            url: "/auth/session",
            method: "GET",
            timeout: SESSION_STANDING_TIMEOUT_MS,
        });

        return data.data;
    }

    /** Clears the pending second factor of the session that makes the call. */
    async verifySecondFactor(
        body: AuthSecondFactorVerifyRequest
    ): Promise<AuthSecondFactorVerified> {
        const { data } = await this.client.request<
            Response<AuthSecondFactorVerified>
        >({
            url: "/auth/second-factor/verify",
            method: "POST",
            data: body,
        });

        return data.data;
    }

    async endSession(): Promise<void> {
        await this.client.request({
            url: "/auth/session",
            method: "DELETE",
            timeout: SESSION_STANDING_TIMEOUT_MS,
        });
    }
}

import type { ActionLinkData } from "./templates/action-link";
import type { ContactData } from "./templates/contact";
import type { EmailChangeNoticeData } from "./templates/email-change-notice";
import type { ReengagementData } from "./templates/reengagement";
import type { SecurityAlertData } from "./templates/security-alert";
import type { VerificationCodeData } from "./templates/verification-code";
import type { WaitlistConfirmationData } from "./templates/waitlist-confirmation";
import type { WaitlistLaunchData } from "./templates/waitlist-launch";
import type { WeeklyDigestData } from "./templates/weekly-digest";
import type { WelcomeData } from "./templates/welcome";
import type { WithdrawalConfirmationData } from "./templates/withdrawal-confirmation";

export const welcomePreviewData: WelcomeData = {
    name: "Jane Smith",
    url: "https://app.example.com/dashboard",
};

export const actionLinkPreviewData: ActionLinkData = {
    name: "Jane Smith",
    url: "https://app.example.com/access?token=example-token",
    action: "confirmAccess",
};

export const contactPreviewData: ContactData = {
    name: "Jane Smith",
    email: "jane.smith@example.com",
    message: "I'm interested in your services.",
};

export const emailChangeNoticePreviewData: EmailChangeNoticeData = {
    name: "Jane Smith",
    newEmail: "jane.new@example.com",
};

export const verificationCodePreviewData: VerificationCodeData = {
    name: "Jane Smith",
    code: "048213",
    expiresInMinutes: 10,
};

export const waitlistConfirmationPreviewData: WaitlistConfirmationData = {
    leaveUrl: "https://example.com/pt-br/waitlist/leave?token=example-token",
};

export const waitlistLaunchPreviewData: WaitlistLaunchData = {
    signUpUrl: "https://app.example.com/pt-br/sign-up",
    leaveUrl: "https://example.com/pt-br/waitlist/leave?token=example-token",
};

export const reengagementPreviewData: ReengagementData = {
    name: "Jane Smith",
    appUrl: "https://app.example.com/pt-br",
    unsubscribeUrl:
        "https://example.com/pt-br/email-preferences/unsubscribe?token=example-token",
};

export const securityAlertPreviewData: SecurityAlertData = {
    name: "Jane Smith",
    event: { kind: "newDevice", browser: "Chrome", os: "Windows" },
    occurredAt: "2026-03-14T18:42:00.000Z",
    accountUrl: "https://app.example.com/pt-br/account?tab=security",
    resetPasswordUrl: "https://app.example.com/pt-br/forgot-password",
};

export const weeklyDigestPreviewData: WeeklyDigestData = {
    weekStart: "2026-12-14T00:00:00.000Z",
    weekEnd: "2026-12-21T00:00:00.000Z",
    adminUrl: "https://app.example.com/pt-br/admin",
    signUps: { current: 1284, previous: 977 },
    billing: {
        newSubscriptions: { current: 31, previous: 24 },
        oneTimePurchases: { current: 6, previous: 0 },
        revenue: [
            { currency: "brl", current: 580_000, previous: 410_000 },
            { currency: "jpy", current: 1250, previous: 0 },
        ],
    },
    waitlistEntries: { current: 12, previous: 40 },
};

export const withdrawalConfirmationPreviewData: WithdrawalConfirmationData = {
    name: "Jane Smith",
    kind: "purchase",
    productName: "Pro pack",
    amount: 4900,
    currency: "brl",
    requestedAt: "2026-03-14T18:42:00.000Z",
    billingUrl: "https://app.example.com/pt-br/account?tab=billing",
};

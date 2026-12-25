import type { ActionLinkData } from "./templates/action-link";
import type { ContactData } from "./templates/contact";
import type { EmailChangeNoticeData } from "./templates/email-change-notice";
import type { ReengagementData } from "./templates/reengagement";
import type { SecurityAlertData } from "./templates/security-alert";
import type { VerificationCodeData } from "./templates/verification-code";
import type { WaitlistConfirmationData } from "./templates/waitlist-confirmation";
import type { WelcomeData } from "./templates/welcome";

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

import { render } from "@react-email/components";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { describe, expect, it } from "vitest";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import {
    actionLinkPreviewData,
    contactPreviewData,
    emailChangeNoticePreviewData,
    reengagementPreviewData,
    securityAlertPreviewData,
    verificationCodePreviewData,
    waitlistConfirmationPreviewData,
    waitlistLaunchPreviewData,
    weeklyDigestPreviewData,
    welcomePreviewData,
    withdrawalConfirmationPreviewData,
} from "../preview-data";
import ActionLinkEmail from "../templates/action-link";
import ContactEmail from "../templates/contact";
import EmailChangeNoticeEmail from "../templates/email-change-notice";
import ActionLinkEmailEn from "../templates/previews/action-link.en";
import ActionLinkEmailEs from "../templates/previews/action-link.es";
import ContactEmailEn from "../templates/previews/contact.en";
import ContactEmailEs from "../templates/previews/contact.es";
import EmailChangeNoticeEmailEn from "../templates/previews/email-change-notice.en";
import EmailChangeNoticeEmailEs from "../templates/previews/email-change-notice.es";
import ReengagementEmailEn from "../templates/previews/reengagement.en";
import ReengagementEmailEs from "../templates/previews/reengagement.es";
import SecurityAlertEmailEn from "../templates/previews/security-alert.en";
import SecurityAlertEmailEs from "../templates/previews/security-alert.es";
import VerificationCodeEmailEn from "../templates/previews/verification-code.en";
import VerificationCodeEmailEs from "../templates/previews/verification-code.es";
import WaitlistConfirmationEmailEn from "../templates/previews/waitlist-confirmation.en";
import WaitlistConfirmationEmailEs from "../templates/previews/waitlist-confirmation.es";
import WaitlistLaunchEmailEn from "../templates/previews/waitlist-launch.en";
import WaitlistLaunchEmailEs from "../templates/previews/waitlist-launch.es";
import WeeklyDigestEmailEn from "../templates/previews/weekly-digest.en";
import WeeklyDigestEmailEs from "../templates/previews/weekly-digest.es";
import WelcomeEmailEn from "../templates/previews/welcome.en";
import WelcomeEmailEs from "../templates/previews/welcome.es";
import WithdrawalConfirmationEmailEn from "../templates/previews/withdrawal-confirmation.en";
import WithdrawalConfirmationEmailEs from "../templates/previews/withdrawal-confirmation.es";
import ReengagementEmail from "../templates/reengagement";
import SecurityAlertEmail from "../templates/security-alert";
import VerificationCodeEmail from "../templates/verification-code";
import WaitlistConfirmationEmail from "../templates/waitlist-confirmation";
import WaitlistLaunchEmail from "../templates/waitlist-launch";
import WeeklyDigestEmail from "../templates/weekly-digest";
import WelcomeEmail from "../templates/welcome";
import WithdrawalConfirmationEmail from "../templates/withdrawal-confirmation";

const distinctiveCopy = {
    welcome: (locale: Locale) => emailCopy(locale).welcome.body,
    "action-link": (locale: Locale) =>
        emailCopy(locale).actionLink.actions[actionLinkPreviewData.action].body,
    contact: (locale: Locale) =>
        interpolate(emailCopy(locale).contact.intro, {
            name: contactPreviewData.name,
            email: contactPreviewData.email,
        }),
    "email-change-notice": (locale: Locale) =>
        emailCopy(locale).emailChangeNotice.advice,
    "verification-code": (locale: Locale) =>
        emailCopy(locale).verificationCode.body,
    "waitlist-confirmation": (locale: Locale) =>
        emailCopy(locale).waitlistConfirmation.leaveNote,
    "waitlist-launch": (locale: Locale) =>
        emailCopy(locale).waitlistLaunch.leaveNote,
    reengagement: (locale: Locale) =>
        emailCopy(locale).reengagement.unsubscribeNote,
    "security-alert": (locale: Locale) =>
        emailCopy(locale).securityAlert.advice,
    "weekly-digest": (locale: Locale) => emailCopy(locale).weeklyDigest.utcNote,
    "withdrawal-confirmation": (locale: Locale) =>
        emailCopy(locale).withdrawalConfirmation.cta,
};

type PreviewEntry = {
    template: keyof typeof distinctiveCopy;
    locale: Locale;
    html: () => Promise<string>;
};

const previews: PreviewEntry[] = [
    {
        template: "withdrawal-confirmation",
        locale: "pt-br",
        html: () =>
            render(
                <WithdrawalConfirmationEmail
                    data={withdrawalConfirmationPreviewData}
                    locale="pt-br"
                />
            ),
    },
    {
        template: "withdrawal-confirmation",
        locale: "en",
        html: () => render(<WithdrawalConfirmationEmailEn />),
    },
    {
        template: "withdrawal-confirmation",
        locale: "es",
        html: () => render(<WithdrawalConfirmationEmailEs />),
    },
    {
        template: "security-alert",
        locale: "pt-br",
        html: () =>
            render(
                <SecurityAlertEmail
                    data={securityAlertPreviewData}
                    locale="pt-br"
                />
            ),
    },
    {
        template: "security-alert",
        locale: "en",
        html: () => render(<SecurityAlertEmailEn />),
    },
    {
        template: "security-alert",
        locale: "es",
        html: () => render(<SecurityAlertEmailEs />),
    },
    {
        template: "reengagement",
        locale: "pt-br",
        html: () =>
            render(
                <ReengagementEmail
                    data={reengagementPreviewData}
                    locale="pt-br"
                />
            ),
    },
    {
        template: "reengagement",
        locale: "en",
        html: () => render(<ReengagementEmailEn />),
    },
    {
        template: "reengagement",
        locale: "es",
        html: () => render(<ReengagementEmailEs />),
    },
    {
        template: "waitlist-confirmation",
        locale: "pt-br",
        html: () =>
            render(
                <WaitlistConfirmationEmail
                    data={waitlistConfirmationPreviewData}
                    locale="pt-br"
                />
            ),
    },
    {
        template: "waitlist-confirmation",
        locale: "en",
        html: () => render(<WaitlistConfirmationEmailEn />),
    },
    {
        template: "waitlist-confirmation",
        locale: "es",
        html: () => render(<WaitlistConfirmationEmailEs />),
    },
    {
        template: "waitlist-launch",
        locale: "pt-br",
        html: () =>
            render(
                <WaitlistLaunchEmail
                    data={waitlistLaunchPreviewData}
                    locale="pt-br"
                />
            ),
    },
    {
        template: "waitlist-launch",
        locale: "en",
        html: () => render(<WaitlistLaunchEmailEn />),
    },
    {
        template: "waitlist-launch",
        locale: "es",
        html: () => render(<WaitlistLaunchEmailEs />),
    },
    {
        template: "welcome",
        locale: "pt-br",
        html: () =>
            render(<WelcomeEmail data={welcomePreviewData} locale="pt-br" />),
    },
    {
        template: "welcome",
        locale: "en",
        html: () => render(<WelcomeEmailEn />),
    },
    {
        template: "welcome",
        locale: "es",
        html: () => render(<WelcomeEmailEs />),
    },
    {
        template: "action-link",
        locale: "pt-br",
        html: () =>
            render(
                <ActionLinkEmail data={actionLinkPreviewData} locale="pt-br" />
            ),
    },
    {
        template: "action-link",
        locale: "en",
        html: () => render(<ActionLinkEmailEn />),
    },
    {
        template: "action-link",
        locale: "es",
        html: () => render(<ActionLinkEmailEs />),
    },
    {
        template: "contact",
        locale: "pt-br",
        html: () =>
            render(<ContactEmail data={contactPreviewData} locale="pt-br" />),
    },
    {
        template: "contact",
        locale: "en",
        html: () => render(<ContactEmailEn />),
    },
    {
        template: "contact",
        locale: "es",
        html: () => render(<ContactEmailEs />),
    },
    {
        template: "email-change-notice",
        locale: "pt-br",
        html: () =>
            render(
                <EmailChangeNoticeEmail
                    data={emailChangeNoticePreviewData}
                    locale="pt-br"
                />
            ),
    },
    {
        template: "email-change-notice",
        locale: "en",
        html: () => render(<EmailChangeNoticeEmailEn />),
    },
    {
        template: "email-change-notice",
        locale: "es",
        html: () => render(<EmailChangeNoticeEmailEs />),
    },
    {
        template: "verification-code",
        locale: "pt-br",
        html: () =>
            render(
                <VerificationCodeEmail
                    data={verificationCodePreviewData}
                    locale="pt-br"
                />
            ),
    },
    {
        template: "verification-code",
        locale: "en",
        html: () => render(<VerificationCodeEmailEn />),
    },
    {
        template: "verification-code",
        locale: "es",
        html: () => render(<VerificationCodeEmailEs />),
    },
    {
        template: "weekly-digest",
        locale: "pt-br",
        html: () =>
            render(
                <WeeklyDigestEmail
                    data={weeklyDigestPreviewData}
                    locale="pt-br"
                />
            ),
    },
    {
        template: "weekly-digest",
        locale: "en",
        html: () => render(<WeeklyDigestEmailEn />),
    },
    {
        template: "weekly-digest",
        locale: "es",
        html: () => render(<WeeklyDigestEmailEs />),
    },
];

const allLocales: Locale[] = ["pt-br", "en", "es"];

const otherLocales = (locale: Locale): Locale[] =>
    allLocales.filter((item) => item !== locale);

const UNRESOLVED_PLACEHOLDER =
    /\{(brand|name|email|url|newEmail|minutes|when|method|browser|os|period)\}/;

describe("the preview entries the port 3003 lists", () => {
    it("offers every template in every language", () => {
        expect(previews).toHaveLength(
            Object.keys(distinctiveCopy).length * allLocales.length
        );
    });

    it.each(previews)(
        "$template in $locale renders that language and no other",
        async (entry) => {
            const html = await entry.html();

            expect(html).toContain(
                distinctiveCopy[entry.template](entry.locale)
            );
            expect(html).toContain(`lang="${entry.locale}"`);

            for (const other of otherLocales(entry.locale)) {
                expect(html).not.toContain(
                    distinctiveCopy[entry.template](other)
                );
            }
        }
    );

    it.each(previews)(
        "$template in $locale carries the brand and leaves no placeholder behind",
        async (entry) => {
            const html = await entry.html();

            expect(html).toContain(getBrand().name);
            expect(html).not.toMatch(UNRESOLVED_PLACEHOLDER);
        }
    );
});

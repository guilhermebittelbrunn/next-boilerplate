import { Link, Text } from "@react-email/components";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { emailBrand } from "../brand";
import { ActionButton } from "../components/action-button";
import { EmailLayout } from "../components/layout";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import { securityAlertPreviewData } from "../preview-data";
import type { EmailTemplate } from "../template";

export type SecurityAlertEvent =
    | { kind: "passwordChanged" | "passwordSet" | "passwordReset" }
    | {
          kind: "signInMethodLinked" | "signInMethodUnlinked";
          providerId: string;
      }
    | {
          kind:
              | "secondFactorEnabled"
              | "secondFactorDisabled"
              | "recoveryCodeUsed";
      }
    | { kind: "newDevice"; browser: string; os: string | null };

export type SecurityAlertData = {
    readonly name: string;
    readonly event: SecurityAlertEvent;
    /** ISO instant. */
    readonly occurredAt: string;
    readonly accountUrl?: string;
    readonly resetPasswordUrl?: string;
};

type SecurityAlertEmailProps = {
    readonly locale: Locale;
    readonly data: SecurityAlertData;
};

const METHOD_KEYS = {
    password: "password",
    "google.com": "google",
    "github.com": "github",
    "microsoft.com": "microsoft",
} as const;

const formatWhen = (locale: Locale, iso: string) =>
    new Intl.DateTimeFormat(locale, {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "UTC",
    }).format(new Date(iso));

const bodyOf = (locale: Locale, event: SecurityAlertEvent): string => {
    const { events, methods } = emailCopy(locale).securityAlert;

    if (event.kind === "newDevice") {
        const { body, bodyWithoutOs } = events.newDevice;
        return interpolate(event.os ? body : bodyWithoutOs, {
            browser: event.browser,
            os: event.os ?? "",
        });
    }
    if ("providerId" in event) {
        const key = METHOD_KEYS[event.providerId as keyof typeof METHOD_KEYS];
        return interpolate(events[event.kind].body, {
            method: key ? methods[key] : event.providerId,
        });
    }
    return events[event.kind].body;
};

const SecurityAlertEmail = ({ locale, data }: SecurityAlertEmailProps) => {
    const copy = emailCopy(locale).securityAlert;

    return (
        <EmailLayout
            locale={locale}
            preview={interpolate(copy.events[data.event.kind].preview, {
                brand: getBrand().name,
            })}
        >
            <Text
                className="mt-0 mb-4 font-semibold text-2xl [word-break:break-word]"
                style={{ color: emailBrand.textColor }}
            >
                {interpolate(copy.title, { name: data.name })}
            </Text>
            <Text className="m-0" style={{ color: emailBrand.textColor }}>
                {bodyOf(locale, data.event)}
            </Text>
            <Text
                className="mt-2 mb-0 text-sm"
                style={{ color: emailBrand.mutedTextColor }}
            >
                {interpolate(copy.occurredAt, {
                    when: formatWhen(locale, data.occurredAt),
                })}
            </Text>
            <Text
                className="mt-4 mb-0 font-semibold"
                style={{ color: emailBrand.textColor }}
            >
                {copy.advice}
            </Text>
            {data.accountUrl ? (
                <ActionButton
                    href={data.accountUrl}
                    label={copy.cta}
                    locale={locale}
                />
            ) : null}
            {data.resetPasswordUrl ? (
                <Text
                    className="mt-6 mb-0 text-sm"
                    style={{ color: emailBrand.mutedTextColor }}
                >
                    {copy.lostAccess}{" "}
                    <Link
                        className="underline"
                        href={data.resetPasswordUrl}
                        style={{ color: emailBrand.primaryColor }}
                    >
                        {copy.resetPassword}
                    </Link>
                </Text>
            ) : null}
        </EmailLayout>
    );
};

export const securityAlertEmail: EmailTemplate<SecurityAlertData> = {
    id: "security-alert",
    subject: (copy, data) =>
        interpolate(copy.securityAlert.events[data.event.kind].subject, {
            brand: getBrand().name,
        }),
    render: ({ locale, data }) => (
        <SecurityAlertEmail data={data} locale={locale} />
    ),
};

SecurityAlertEmail.PreviewProps = {
    locale: "pt-br",
    data: securityAlertPreviewData,
} satisfies SecurityAlertEmailProps;

export default SecurityAlertEmail;

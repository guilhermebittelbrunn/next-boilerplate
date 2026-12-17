import { Link, Text } from "@react-email/components";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { emailBrand } from "../brand";
import { ActionButton } from "../components/action-button";
import { EmailLayout } from "../components/layout";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import { reengagementPreviewData } from "../preview-data";
import type { EmailTemplate } from "../template";

export type ReengagementData = {
    readonly name: string;
    readonly appUrl: string;
    /** Page on the landing that turns these reminders off without signing in. */
    readonly unsubscribeUrl: string;
};

type ReengagementEmailProps = {
    readonly locale: Locale;
    readonly data: ReengagementData;
};

const ReengagementEmail = ({ locale, data }: ReengagementEmailProps) => {
    const copy = emailCopy(locale).reengagement;
    const brand = getBrand().name;

    return (
        <EmailLayout
            footerNote={interpolate(copy.footerNote, { brand })}
            locale={locale}
            preview={interpolate(copy.preview, { brand })}
        >
            <Text
                className="mt-0 mb-4 font-semibold text-2xl"
                style={{ color: emailBrand.textColor }}
            >
                {interpolate(copy.title, { name: data.name })}
            </Text>
            <Text className="m-0" style={{ color: emailBrand.mutedTextColor }}>
                {interpolate(copy.body, { brand })}
            </Text>
            <ActionButton
                href={data.appUrl}
                label={interpolate(copy.cta, { brand })}
                locale={locale}
            />
            <Text
                className="mt-6 mb-0 text-sm"
                style={{ color: emailBrand.mutedTextColor }}
            >
                {copy.unsubscribeNote}{" "}
                <Link
                    href={data.unsubscribeUrl}
                    style={{
                        color: emailBrand.primaryColor,
                        textDecoration: "underline",
                    }}
                >
                    {copy.unsubscribeLink}
                </Link>
            </Text>
        </EmailLayout>
    );
};

export const reengagementEmail: EmailTemplate<ReengagementData> = {
    id: "reengagement",
    subject: (copy) =>
        interpolate(copy.reengagement.subject, { brand: getBrand().name }),
    render: ({ locale, data }) => (
        <ReengagementEmail data={data} locale={locale} />
    ),
};

ReengagementEmail.PreviewProps = {
    locale: "pt-br",
    data: reengagementPreviewData,
} satisfies ReengagementEmailProps;

export default ReengagementEmail;

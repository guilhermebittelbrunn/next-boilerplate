import { Link, Text } from "@react-email/components";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { emailBrand } from "../brand";
import { ActionButton } from "../components/action-button";
import { EmailLayout } from "../components/layout";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import { waitlistLaunchPreviewData } from "../preview-data";
import type { EmailTemplate } from "../template";

export type WaitlistLaunchData = {
    readonly signUpUrl: string;
    /** Page on the landing that takes the address off the list without signing in. */
    readonly leaveUrl: string;
};

type WaitlistLaunchEmailProps = {
    readonly locale: Locale;
    readonly data: WaitlistLaunchData;
};

const WaitlistLaunchEmail = ({ locale, data }: WaitlistLaunchEmailProps) => {
    const copy = emailCopy(locale).waitlistLaunch;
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
                {interpolate(copy.title, { brand })}
            </Text>
            <Text className="m-0" style={{ color: emailBrand.mutedTextColor }}>
                {interpolate(copy.body, { brand })}
            </Text>
            <ActionButton
                href={data.signUpUrl}
                label={copy.cta}
                locale={locale}
            />
            <Text
                className="mt-6 mb-0 text-sm"
                style={{ color: emailBrand.mutedTextColor }}
            >
                {copy.leaveNote}{" "}
                <Link
                    href={data.leaveUrl}
                    style={{
                        color: emailBrand.primaryColor,
                        textDecoration: "underline",
                    }}
                >
                    {copy.leaveLink}
                </Link>
            </Text>
        </EmailLayout>
    );
};

export const waitlistLaunchEmail: EmailTemplate<WaitlistLaunchData> = {
    id: "waitlist-launch",
    subject: (copy) =>
        interpolate(copy.waitlistLaunch.subject, { brand: getBrand().name }),
    render: ({ locale, data }) => (
        <WaitlistLaunchEmail data={data} locale={locale} />
    ),
};

WaitlistLaunchEmail.PreviewProps = {
    locale: "pt-br",
    data: waitlistLaunchPreviewData,
} satisfies WaitlistLaunchEmailProps;

export default WaitlistLaunchEmail;

import { Text } from "@react-email/components";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { emailBrand } from "../brand";
import { ActionButton } from "../components/action-button";
import { EmailLayout } from "../components/layout";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import { waitlistConfirmationPreviewData } from "../preview-data";
import type { EmailTemplate } from "../template";

export type WaitlistConfirmationData = {
    /** Page on the landing that removes the address from the list. */
    readonly leaveUrl: string;
};

type WaitlistConfirmationEmailProps = {
    readonly locale: Locale;
    readonly data: WaitlistConfirmationData;
};

const WaitlistConfirmationEmail = ({
    locale,
    data,
}: WaitlistConfirmationEmailProps) => {
    const copy = emailCopy(locale).waitlistConfirmation;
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
                {copy.title}
            </Text>
            <Text className="m-0" style={{ color: emailBrand.mutedTextColor }}>
                {interpolate(copy.body, { brand })}
            </Text>
            <Text
                className="mt-4 mb-0"
                style={{ color: emailBrand.mutedTextColor }}
            >
                {copy.leaveNote}
            </Text>
            <ActionButton
                href={data.leaveUrl}
                label={copy.cta}
                locale={locale}
            />
        </EmailLayout>
    );
};

export const waitlistConfirmationEmail: EmailTemplate<WaitlistConfirmationData> =
    {
        id: "waitlist-confirmation",
        subject: (copy) =>
            interpolate(copy.waitlistConfirmation.subject, {
                brand: getBrand().name,
            }),
        render: ({ locale, data }) => (
            <WaitlistConfirmationEmail data={data} locale={locale} />
        ),
    };

WaitlistConfirmationEmail.PreviewProps = {
    locale: "pt-br",
    data: waitlistConfirmationPreviewData,
} satisfies WaitlistConfirmationEmailProps;

export default WaitlistConfirmationEmail;

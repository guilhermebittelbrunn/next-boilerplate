import { Hr, Text } from "@react-email/components";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { emailBrand } from "../brand";
import { EmailLayout } from "../components/layout";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import { contactPreviewData } from "../preview-data";
import type { EmailTemplate } from "../template";

export type ContactData = {
    readonly name: string;
    readonly email: string;
    readonly message: string;
    readonly feedback?: {
        readonly type: "suggestion" | "problem" | "other";
        readonly page: string;
    };
};

type ContactEmailProps = {
    readonly locale: Locale;
    readonly data: ContactData;
};

const ContactEmail = ({ locale, data }: ContactEmailProps) => {
    const copy = emailCopy(locale).contact;
    const { feedback } = data;

    return (
        <EmailLayout
            footerNote={interpolate(
                feedback ? copy.feedback.footerNote : copy.footerNote,
                { brand: getBrand().name }
            )}
            locale={locale}
            preview={interpolate(copy.preview, { name: data.name })}
        >
            <Text
                className="mt-0 mb-4 font-semibold text-2xl"
                style={{ color: emailBrand.textColor }}
            >
                {interpolate(copy.title, { name: data.name })}
            </Text>
            <Text className="m-0" style={{ color: emailBrand.mutedTextColor }}>
                {interpolate(feedback ? copy.feedback.intro : copy.intro, {
                    name: data.name,
                    email: data.email,
                })}
            </Text>
            <Hr
                className="my-4"
                style={{ borderColor: emailBrand.borderColor }}
            />
            {feedback ? (
                <>
                    <Text
                        className="m-0 text-sm"
                        style={{ color: emailBrand.mutedTextColor }}
                    >
                        {copy.feedback.typeLabel}:{" "}
                        {copy.feedback.types[feedback.type]}
                    </Text>
                    <Text
                        className="mt-1 mb-4 break-all text-sm"
                        style={{ color: emailBrand.mutedTextColor }}
                    >
                        {copy.feedback.pageLabel}: {feedback.page}
                    </Text>
                </>
            ) : null}
            <Text
                className="m-0 font-medium text-sm"
                style={{ color: emailBrand.textColor }}
            >
                {copy.messageLabel}
            </Text>
            <Text
                className="mt-1 mb-0"
                style={{
                    color: emailBrand.mutedTextColor,
                    // The steps of a problem report would otherwise collapse into one line.
                    ...(feedback ? { whiteSpace: "pre-wrap" as const } : {}),
                }}
            >
                {data.message}
            </Text>
        </EmailLayout>
    );
};

export const contactEmail: EmailTemplate<ContactData> = {
    id: "contact",
    subject: (copy, data) =>
        data.feedback ? copy.contact.feedback.subject : copy.contact.subject,
    render: ({ locale, data }) => <ContactEmail data={data} locale={locale} />,
};

ContactEmail.PreviewProps = {
    locale: "pt-br",
    data: contactPreviewData,
} satisfies ContactEmailProps;

export default ContactEmail;
